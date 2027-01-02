import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  STORAGE_KEY,
  THEME_KEY,
  createBlankPlan,
  normalizePlan,
  parseImportedPlan,
} from '../core/schema.js';
import { detectRooms } from '../core/geometry.js';
import { createTemplatePlan } from '../core/templates.js';

const MAX_HISTORY = 60;

function loadInitialPlan() {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return parseImportedPlan(raw);
      }
    } catch {
      // Fall back to default starter template if stored data is absent or corrupted
    }
  }
  return createTemplatePlan('modern-courtyard-villa');
}

function loadInitialTheme() {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return 'light';
}

function floorRoomFingerprint(floor) {
  const wallsKey = (floor.walls || [])
    .map((w) => `${w.id}:${Math.round((w.a?.x || 0) * 1000)},${Math.round((w.a?.y || 0) * 1000)},${Math.round((w.b?.x || 0) * 1000)},${Math.round((w.b?.y || 0) * 1000)}`)
    .join(';');
  const roomsKey = (floor.rooms || [])
    .map((r) => `${r.id}:${r.name || ''}:${r.category || ''}:${r.floorMaterial || ''}:${r.tint || ''}:${Math.round((r.anchor?.x || 0) * 100)},${Math.round((r.anchor?.y || 0) * 100)}`)
    .join(';');
  return `${wallsKey}|${roomsKey}`;
}

export function usePlanStore() {
  const [history, setHistory] = useState(() => ({
    past: [],
    present: loadInitialPlan(),
    future: [],
  }));

  const [selection, setSelection] = useState(null);
  const [tool, setToolState] = useState('select');
  const [toolOptions, setToolOptionsState] = useState({
    doorStyle: 'single-door',
    windowStyle: 'casement-window',
    furnitureType: 'sofa-3seat',
    ghostBelow: true,
  });
  const [viewMode, setViewMode] = useState('2d');
  const [theme, setThemeState] = useState(loadInitialTheme);
  const [storageWarning, setStorageWarning] = useState(null);

  const txRef = useRef({ active: false, basePlan: null });
  const presentRef = useRef(history.present);
  presentRef.current = history.present;

  // Cache detected rooms per floor by structural fingerprint (survives normalizePlan array copies)
  const roomCacheRef = useRef(new Map());

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(THEME_KEY, theme);
      } catch {
        // Ignore quota / privacy mode errors
      }
    }
  }, [theme]);

  useEffect(() => {
    if (txRef.current.active) return;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history.present));
      } catch {
        setStorageWarning('Local browser storage is full or restricted — export JSON to save your work.');
      }
    }
  }, [history.present]);

  // Flush any active in-progress transient edit on page unload so reload never loses edits
  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return undefined;
    const flush = () => {
      if (!txRef.current.active) return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizePlan(presentRef.current)));
      } catch {
        // Ignore unload storage errors
      }
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }, []);

  const setTheme = useCallback((next) => {
    setThemeState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      return resolved === 'dark' ? 'dark' : 'light';
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTool = useCallback((nextTool) => {
    setToolState(nextTool);
  }, []);

  const setToolOptions = useCallback((patchOrUpdater) => {
    setToolOptionsState((prev) => (
      typeof patchOrUpdater === 'function'
        ? patchOrUpdater(prev)
        : { ...prev, ...patchOrUpdater }
    ));
  }, []);

  const commit = useCallback((mutatorOrPlan) => {
    const activeBase = txRef.current.active ? txRef.current.basePlan : null;
    txRef.current = { active: false, basePlan: null };
    setHistory((prev) => {
      const candidate = typeof mutatorOrPlan === 'function'
        ? mutatorOrPlan(prev.present)
        : mutatorOrPlan;
      if (!candidate || candidate === prev.present) {
        return prev;
      }
      const nextPlan = normalizePlan(candidate);
      const undoAnchor = activeBase || prev.present;
      const nextPast = prev.past.length >= MAX_HISTORY
        ? [...prev.past.slice(prev.past.length - MAX_HISTORY + 1), undoAnchor]
        : [...prev.past, undoAnchor];
      return {
        past: nextPast,
        present: nextPlan,
        future: [],
      };
    });
  }, []);

  const beginTransaction = useCallback(() => {
    if (!txRef.current.active) {
      txRef.current = {
        active: true,
        basePlan: presentRef.current,
      };
    }
  }, []);

  const updateTransient = useCallback((mutatorOrPlan) => {
    setHistory((prev) => {
      const candidate = typeof mutatorOrPlan === 'function'
        ? mutatorOrPlan(prev.present)
        : mutatorOrPlan;
      if (!candidate || candidate === prev.present) {
        return prev;
      }
      return {
        ...prev,
        present: candidate,
      };
    });
  }, []);

  const commitTransaction = useCallback(() => {
    const tx = txRef.current;
    if (!tx.active) return;
    txRef.current = { active: false, basePlan: null };

    setHistory((prev) => {
      if (!tx.basePlan || prev.present === tx.basePlan) {
        return prev;
      }
      const normalized = normalizePlan(prev.present);
      const nextPast = prev.past.length >= MAX_HISTORY
        ? [...prev.past.slice(prev.past.length - MAX_HISTORY + 1), tx.basePlan]
        : [...prev.past, tx.basePlan];
      return {
        past: nextPast,
        present: normalized,
        future: [],
      };
    });
  }, []);

  const cancelTransaction = useCallback(() => {
    const tx = txRef.current;
    if (!tx.active) return;
    txRef.current = { active: false, basePlan: null };
    if (tx.basePlan) {
      setHistory((prev) => ({
        ...prev,
        present: tx.basePlan,
      }));
    }
  }, []);

  const undo = useCallback(() => {
    const tx = txRef.current;
    txRef.current = { active: false, basePlan: null };
    setHistory((prev) => {
      if (tx.active && tx.basePlan && prev.present !== tx.basePlan) {
        return {
          past: prev.past,
          present: tx.basePlan,
          future: [normalizePlan(prev.present), ...prev.future].slice(0, MAX_HISTORY),
        };
      }
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    txRef.current = { active: false, basePlan: null };
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY),
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  const loadTemplate = useCallback((templateId) => {
    const nextPlan = createTemplatePlan(templateId);
    commit(nextPlan);
    setSelection(null);
    return nextPlan;
  }, [commit]);

  const importPlanJson = useCallback((jsonText) => {
    const nextPlan = parseImportedPlan(jsonText);
    commit(nextPlan);
    setSelection(null);
    return nextPlan;
  }, [commit]);

  const resetPlan = useCallback((name = 'Untitled Floor Plan') => {
    const blank = createBlankPlan({ name });
    commit(blank);
    setSelection(null);
    return blank;
  }, [commit]);

  const plan = history.present;

  const activeFloorIndex = useMemo(() => {
    const idx = plan.floors.findIndex((f) => f.id === plan.settings.activeFloorId);
    return idx >= 0 ? idx : 0;
  }, [plan.floors, plan.settings.activeFloorId]);

  const activeFloor = plan.floors[activeFloorIndex] || plan.floors[0];
  const lowerFloor = activeFloorIndex > 0 ? plan.floors[activeFloorIndex - 1] : null;

  const detectedRoomsByFloor = useMemo(() => {
    const map = {};
    const cache = roomCacheRef.current;
    const activeIds = new Set();

    for (const floor of plan.floors) {
      activeIds.add(floor.id);
      const key = floorRoomFingerprint(floor);
      let cached = cache.get(floor.id);
      if (!cached || cached.key !== key) {
        cached = { key, detected: detectRooms(floor.walls, floor.rooms) };
        cache.set(floor.id, cached);
      }
      map[floor.id] = cached.detected;
    }

    for (const id of cache.keys()) {
      if (!activeIds.has(id)) cache.delete(id);
    }

    return map;
  }, [plan.floors]);

  const detectedRooms = useMemo(
    () => (activeFloor ? detectedRoomsByFloor[activeFloor.id] || [] : []),
    [activeFloor, detectedRoomsByFloor],
  );

  const totalArea = useMemo(() => {
    let sum = 0;
    for (const floor of plan.floors) {
      const rooms = detectedRoomsByFloor[floor.id] || [];
      for (const room of rooms) {
        if (room.floorMaterial === 'void') continue;
        sum += room.area || 0;
      }
    }
    return Math.round(sum * 100) / 100;
  }, [plan.floors, detectedRoomsByFloor]);

  return {
    plan,
    activeFloor,
    lowerFloor,
    detectedRooms,
    detectedRoomsByFloor,
    totalArea,
    selection,
    setSelection,
    tool,
    setTool,
    toolOptions,
    setToolOptions,
    viewMode,
    setViewMode,
    theme,
    setTheme,
    toggleTheme,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo,
    redo,
    commit,
    beginTransaction,
    updateTransient,
    commitTransaction,
    cancelTransaction,
    loadTemplate,
    importPlanJson,
    resetPlan,
    storageWarning,
    clearStorageWarning: () => setStorageWarning(null),
  };
}

export default usePlanStore;
