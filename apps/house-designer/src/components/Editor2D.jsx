import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { clamp, createId, formatArea, formatLength } from '../core/schema.js';
import {
  computeWallPierSegments,
  dist,
  findNearestWallForOpening,
  pointInRoom,
  snapPoint,
  wallLength,
  wallNormal,
} from '../core/geometry.js';
import {
  addFurniture,
  addOpening,
  addRoomRect,
  addWall,
  deleteFurniture,
  deleteOpening,
  deleteWall,
  moveFurniture,
  moveOpening,
  moveWallEndpoint,
  moveWallSegment,
  splitWallAtPoint,
  updateFloorInPlan,
  updateFurniture,
  updateOpening,
} from '../core/mutations.js';
import {
  DOOR_STYLES,
  WINDOW_STYLES,
  getCatalogItem,
  getRoomCategoryInfo,
} from '../core/catalog.js';
import { FurnitureSymbol2D } from './FurnitureSymbol2D.jsx';
import { getStairCutoutSpec, getStairMetrics, isStairType } from '../core/stairs.js';
import {
  CopyIcon,
  FitIcon,
  FlipIcon,
  MinusIcon,
  PlusIcon,
  RoomIcon,
  RotateIcon,
  TrashIcon,
  WallIcon,
} from './Icons.jsx';

function getThemeColors(theme) {
  if (theme === 'dark') {
    return {
      canvasBg: '#0F141C',
      gridMinor: 'rgba(148, 163, 184, 0.075)',
      gridMajor: 'rgba(148, 163, 184, 0.16)',
      origin: 'rgba(56, 189, 248, 0.30)',
      ghostWall: 'rgba(148, 163, 184, 0.28)',
      ghostFurn: 'rgba(148, 163, 184, 0.2)',
      roomStroke: 'rgba(148, 163, 184, 0.20)',
      patternInk: 'rgba(148, 163, 184, 0.09)',
      wallFill: '#243447',
      wallStroke: '#CBD5E1',
      halfWallFill: '#1B2838',
      wallSelected: '#38BDF8',
      doorLeafFill: '#33475E',
      doorStroke: '#CBD5E1',
      doorArc: 'rgba(148, 163, 184, 0.50)',
      windowGlass: 'rgba(125, 211, 252, 0.26)',
      windowGlassLine: '#7DD3FC',
      windowFrame: '#CBD5E1',
      archwayStroke: 'rgba(148, 163, 184, 0.45)',
      dimLine: '#64748B',
      dimText: '#CBD5E1',
      dimBg: 'rgba(15, 20, 28, 0.88)',
      labelText: '#F1F5F9',
      labelSub: '#B8C7D9',
      labelPillBg: 'rgba(15, 20, 28, 0.78)',
      labelPillBorder: 'rgba(148, 163, 184, 0.16)',
      selectAccent: '#38BDF8',
      snapAccent: '#10B981',
      hudBg: '#162030',
      hudBorder: '#38BDF8',
      hudText: '#F8FAFC',
    };
  }
  return {
    canvasBg: '#F4F3EF',
    gridMinor: 'rgba(15, 23, 42, 0.05)',
    gridMajor: 'rgba(15, 23, 42, 0.11)',
    origin: 'rgba(37, 99, 235, 0.22)',
    ghostWall: 'rgba(100, 116, 139, 0.26)',
    ghostFurn: 'rgba(100, 116, 139, 0.18)',
    roomStroke: 'rgba(15, 23, 42, 0.10)',
    patternInk: 'rgba(15, 23, 42, 0.055)',
    wallFill: '#1E293B',
    wallStroke: '#0F172A',
    halfWallFill: '#CBD5E1',
    wallSelected: '#2563EB',
    doorLeafFill: '#F8FAFC',
    doorStroke: '#334155',
    doorArc: 'rgba(71, 85, 105, 0.46)',
    windowGlass: 'rgba(148, 197, 232, 0.30)',
    windowGlassLine: '#475569',
    windowFrame: '#334155',
    archwayStroke: 'rgba(71, 85, 105, 0.42)',
    dimLine: '#94A3B8',
    dimText: '#334155',
    dimBg: 'rgba(244, 243, 239, 0.92)',
    labelText: '#14181F',
    labelSub: '#475569',
    labelPillBg: 'rgba(255, 255, 255, 0.80)',
    labelPillBorder: 'rgba(15, 23, 42, 0.09)',
    selectAccent: '#2563EB',
    snapAccent: '#10B981',
    hudBg: '#14181F',
    hudBorder: '#38BDF8',
    hudText: '#FFFFFF',
  };
}

function horizontalSpanAtY(polygon, y, xRef) {
  if (!polygon || polygon.length < 3) return null;
  const xs = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      const t = (y - a.y) / (b.y - a.y);
      xs.push(a.x + t * (b.x - a.x));
    }
  }
  xs.sort((u, v) => u - v);
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xRef >= xs[i] - 0.05 && xRef <= xs[i + 1] + 0.05) {
      return { left: xs[i], right: xs[i + 1], span: xs[i + 1] - xs[i] };
    }
  }
  return null;
}

function findRoomLabelLayout(room, furniture = []) {
  const poly = room?.polygon || [];
  const basePt = room?.interiorPoint || room?.centroid;
  if (!basePt || poly.length < 3) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const rw = Math.max(0.4, maxX - minX);
  const rh = Math.max(0.4, maxY - minY);

  // Precompute approximate AABB for furniture inside/near this room (skip flat rugs, overhead pendants & wall art)
  const furnBoxes = [];
  for (const f of furniture) {
    if (f.type === 'area-rug' || f.type === 'pendant-light' || f.type === 'wall-art') continue;
    const rad = ((f.rotation || 0) * Math.PI) / 180;
    const c = Math.abs(Math.cos(rad));
    const s = Math.abs(Math.sin(rad));
    const hx = (f.width * c + f.depth * s) * 0.5;
    const hy = (f.width * s + f.depth * c) * 0.5;
    if (f.x + hx < minX || f.x - hx > maxX || f.y + hy < minY || f.y - hy > maxY) continue;
    furnBoxes.push({ x: f.x, y: f.y, hx, hy });
  }

  const candidates = [basePt];
  if (room.centroid && (Math.abs(room.centroid.x - basePt.x) > 0.15 || Math.abs(room.centroid.y - basePt.y) > 0.15)) {
    candidates.push(room.centroid);
  }
  const fracs = [0.24, 0.5, 0.76];
  for (const fx of fracs) {
    for (const fy of fracs) {
      const pt = { x: minX + rw * fx, y: minY + rh * fy };
      if (pointInRoom(pt, room)) {
        candidates.push(pt);
      }
    }
  }

  let best = { pt: basePt, score: -Infinity, span: rw };
  for (const pt of candidates) {
    const hSpan = horizontalSpanAtY(poly, pt.y, pt.x);
    if (!hSpan || hSpan.span < 0.4) continue;
    const edgeClear = Math.min(pt.x - hSpan.left, hSpan.right - pt.x, pt.y - minY, maxY - pt.y);
    let furnClear = 2.0;
    for (const fb of furnBoxes) {
      const dx = Math.abs(pt.x - fb.x) - fb.hx;
      const dy = Math.abs(pt.y - fb.y) - fb.hy;
      const dBox = dx > 0 || dy > 0 ? Math.hypot(Math.max(0, dx), Math.max(0, dy)) : Math.max(dx, dy);
      if (dBox < furnClear) furnClear = dBox;
    }
    const centerDist = Math.hypot(pt.x - basePt.x, pt.y - basePt.y) / Math.max(1, Math.hypot(rw, rh));
    const clearBonus = furnClear >= 0.2 ? 3.0 + Math.min(furnClear, 0.8) : furnClear * 4.0;
    const score = clearBonus + Math.min(edgeClear, 1.0) * 1.4 + Math.min(hSpan.span, 4.0) * 0.25 - centerDist * 0.85;
    if (score > best.score) {
      best = {
        pt: { x: (hSpan.left + hSpan.right) * 0.5 === pt.x ? pt.x : clamp(pt.x, hSpan.left + 0.45, hSpan.right - 0.45), y: pt.y },
        score,
        span: hSpan.span,
      };
    }
  }

  return {
    x: best.pt.x,
    y: best.pt.y,
    availW: Math.max(0.55, best.span - 0.32),
    availH: Math.max(0.55, rh - 0.32),
  };
}

function splitRoomNameLines(name, maxCharsPerLine) {
  const clean = String(name || 'Room').trim();
  if (clean.length <= maxCharsPerLine || !clean.includes(' ')) {
    return [clean];
  }
  const words = clean.split(/\s+/);
  if (words.length === 2) {
    return [words[0], words[1]];
  }
  let bestSplit = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const diff = Math.abs(l1.length - l2.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = i;
    }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

function buildRoomPathD(room) {
  const ringPath = (ring) => (
    !ring || ring.length === 0
      ? ''
      : `M ${ring.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`
  );
  const parts = [ringPath(room.polygon)];
  for (const hole of room.holes || []) {
    parts.push(ringPath(hole));
  }
  return parts.join(' ');
}

function computeFitCamera(floor, viewport) {
  const vw = Math.max(260, viewport.width || 960);
  const vh = Math.max(220, viewport.height || 640);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const w of floor?.walls || []) {
    expand(w.a?.x, w.a?.y);
    expand(w.b?.x, w.b?.y);
  }
  for (const f of floor?.furniture || []) {
    const r = Math.hypot(f.width || 1, f.depth || 1) * 0.5;
    expand((f.x || 0) - r, (f.y || 0) - r);
    expand((f.x || 0) + r, (f.y || 0) + r);
  }

  if (!Number.isFinite(minX)) {
    return { cx: 6, cy: 4, zoom: Math.min(vw, vh) > 500 ? 52 : 34 };
  }

  // Reserve breathing space for left floating ToolDock (desktop/tablet) and bottom HUD
  const isCompact = vw < 480;
  const padLeft = isCompact ? 24 : (vw < 720 ? 74 : 84);
  const padRight = isCompact ? 24 : (vw < 720 ? 28 : 40);
  const padTop = isCompact ? 28 : 44;
  const padBottom = isCompact ? 62 : 64;

  const availW = Math.max(160, vw - padLeft - padRight);
  const availH = Math.max(140, vh - padTop - padBottom);

  const bw = Math.max(2.5, maxX - minX);
  const bh = Math.max(2.5, maxY - minY);
  let zoom = clamp(Math.min((availW * 0.82) / bw, (availH * 0.82) / bh), 14, 110);
  if (Math.abs(zoom - 50) <= 2.2) zoom = 50;
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;

  return {
    cx: midX - (padLeft - padRight) / (2 * zoom),
    cy: midY + (padBottom - padTop) / (2 * zoom),
    zoom,
  };
}

function OpeningGlyph({ opening, wall, colors, selected, hovered = false, px }) {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return null;

  const ux = dx / len;
  const uy = dy / len;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const cx = wall.a.x + ux * opening.offset;
  const cy = wall.a.y + uy * opening.offset;
  const t = wall.thickness || 0.18;
  const w = opening.width;
  const hw = w / 2;

  const isHighlighted = selected || hovered;
  const strokeInk = isHighlighted ? colors.selectAccent : colors.doorStroke;
  const arcStroke = isHighlighted ? colors.selectAccent : colors.doorArc;
  const frameStroke = isHighlighted ? colors.selectAccent : colors.windowFrame;
  const glassLineStroke = isHighlighted ? colors.selectAccent : colors.windowGlassLine;
  const hitH = Math.max(t * 1.9, 20 * px);
  const lineW = Math.max(0.022, 1.2 * px);
  const thinW = Math.max(0.016, 0.95 * px);
  const leafT = Math.max(0.044, t * 0.28);

  return (
    <g transform={`translate(${cx} ${cy}) rotate(${angleDeg})`}>
      {/* Generous invisible pointer hit buffer */}
      <rect
        x={-hw - 0.04}
        y={-hitH * 0.5}
        width={w + 0.08}
        height={hitH}
        fill="transparent"
      />

      {opening.kind === 'window' && (
        <>
          {/* Translucent glass infill & structural outer frame */}
          <rect
            x={-hw}
            y={-t * 0.42}
            width={w}
            height={t * 0.84}
            fill={colors.windowGlass}
            stroke={frameStroke}
            strokeWidth={lineW}
          />
          {/* Jamb end caps */}
          <line x1={-hw} y1={-t * 0.52} x2={-hw} y2={t * 0.52} stroke={frameStroke} strokeWidth={Math.max(0.032, 1.6 * px)} />
          <line x1={hw} y1={-t * 0.52} x2={hw} y2={t * 0.52} stroke={frameStroke} strokeWidth={Math.max(0.032, 1.6 * px)} />
          {/* Double-pane center glass lines */}
          <line x1={-hw} y1={-t * 0.1} x2={hw} y2={-t * 0.1} stroke={glassLineStroke} strokeWidth={thinW} />
          <line x1={-hw} y1={t * 0.1} x2={hw} y2={t * 0.1} stroke={glassLineStroke} strokeWidth={thinW} />
          {(opening.style === 'sliding-window' || opening.style === 'casement-window') && (
            <line x1={0} y1={-t * 0.42} x2={0} y2={t * 0.42} stroke={frameStroke} strokeWidth={lineW} />
          )}
        </>
      )}

      {opening.kind === 'door' && opening.style === 'archway' && (
        <>
          <line
            x1={-hw}
            y1={-t * 0.48}
            x2={hw}
            y2={-t * 0.48}
            stroke={isHighlighted ? colors.selectAccent : colors.archwayStroke}
            strokeWidth={thinW}
            strokeDasharray={`${Math.max(0.08, 4 * px)} ${Math.max(0.06, 3.5 * px)}`}
          />
          <line
            x1={-hw}
            y1={t * 0.48}
            x2={hw}
            y2={t * 0.48}
            stroke={isHighlighted ? colors.selectAccent : colors.archwayStroke}
            strokeWidth={thinW}
            strokeDasharray={`${Math.max(0.08, 4 * px)} ${Math.max(0.06, 3.5 * px)}`}
          />
          <line x1={-hw} y1={-t * 0.52} x2={-hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
          <line x1={hw} y1={-t * 0.52} x2={hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
        </>
      )}

      {opening.kind === 'door' && opening.style === 'sliding-door' && (
        <>
          {/* Outer track rails */}
          <line x1={-hw} y1={-t * 0.44} x2={hw} y2={-t * 0.44} stroke={frameStroke} strokeWidth={thinW} strokeOpacity={0.6} />
          <line x1={-hw} y1={t * 0.44} x2={hw} y2={t * 0.44} stroke={frameStroke} strokeWidth={thinW} strokeOpacity={0.6} />
          <line x1={-hw} y1={-t * 0.52} x2={-hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
          <line x1={hw} y1={-t * 0.52} x2={hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
          {/* Two offset glazed sliding panels */}
          <rect
            x={-hw + 0.02}
            y={-t * 0.28}
            width={hw * 1.06}
            height={t * 0.26}
            fill={colors.windowGlass}
            stroke={strokeInk}
            strokeWidth={lineW}
          />
          <rect
            x={-0.04}
            y={0.02}
            width={hw * 1.04}
            height={t * 0.26}
            fill={colors.windowGlass}
            stroke={strokeInk}
            strokeWidth={lineW}
          />
        </>
      )}

      {opening.kind === 'door' && opening.style === 'double-door' && (() => {
        const s = opening.swingSide === -1 ? -1 : 1;
        const leaf = hw;
        const sweepL = s > 0 ? 1 : 0;
        const sweepR = s > 0 ? 0 : 1;
        return (
          <>
            <line x1={-hw} y1={-t * 0.52} x2={-hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
            <line x1={hw} y1={-t * 0.52} x2={hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
            {/* Architectural door leaf slabs */}
            <rect
              x={-hw}
              y={s > 0 ? 0 : -leaf}
              width={leafT}
              height={leaf}
              fill={colors.doorLeafFill}
              stroke={strokeInk}
              strokeWidth={lineW}
            />
            <rect
              x={hw - leafT}
              y={s > 0 ? 0 : -leaf}
              width={leafT}
              height={leaf}
              fill={colors.doorLeafFill}
              stroke={strokeInk}
              strokeWidth={lineW}
            />
            <path
              d={`M ${-hw + leafT * 0.5} ${s * leaf} A ${leaf} ${leaf} 0 0 ${sweepL} 0 0`}
              fill="none"
              stroke={arcStroke}
              strokeWidth={thinW}
            />
            <path
              d={`M ${hw - leafT * 0.5} ${s * leaf} A ${leaf} ${leaf} 0 0 ${sweepR} 0 0`}
              fill="none"
              stroke={arcStroke}
              strokeWidth={thinW}
            />
          </>
        );
      })()}

      {opening.kind === 'door' && opening.style !== 'archway' && opening.style !== 'sliding-door' && opening.style !== 'double-door' && (() => {
        const s = opening.swingSide === -1 ? -1 : 1;
        const h = opening.hingeSide === -1 ? -1 : 1;
        const hingeX = h === 1 ? -hw : hw;
        const latchX = -hingeX;
        const sweep = h * s > 0 ? 0 : 1;
        const leafX = h === 1 ? -hw : hw - leafT;
        return (
          <>
            <line x1={-hw} y1={-t * 0.52} x2={-hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
            <line x1={hw} y1={-t * 0.52} x2={hw} y2={t * 0.52} stroke={strokeInk} strokeWidth={Math.max(0.032, 1.5 * px)} />
            {/* Architectural door leaf slab */}
            <rect
              x={leafX}
              y={s > 0 ? 0 : -w}
              width={leafT}
              height={w}
              fill={colors.doorLeafFill}
              stroke={strokeInk}
              strokeWidth={lineW}
            />
            <path
              d={`M ${hingeX} ${s * w} A ${w} ${w} 0 0 ${sweep} ${latchX} 0`}
              fill="none"
              stroke={arcStroke}
              strokeWidth={thinW}
            />
          </>
        );
      })()}

      {(selected || hovered) && (
        <rect
          x={-hw - 0.05}
          y={-t * 0.72}
          width={w + 0.1}
          height={t * 1.44}
          rx={0.04}
          fill="none"
          stroke={colors.selectAccent}
          strokeOpacity={selected ? 1 : 0.55}
          strokeWidth={selected ? 1.6 * px : 1.2 * px}
          strokeDasharray={selected ? `${4 * px} ${3 * px}` : undefined}
          pointerEvents="none"
        />
      )}
    </g>
  );
}

export function Editor2D({
  plan,
  activeFloor,
  lowerFloor = null,
  detectedRooms = [],
  selection = null,
  onSelect,
  tool = 'select',
  toolOptions = {},
  onSetTool,
  onCommit,
  onBeginTx,
  onTransient,
  onCommitTx,
  theme = 'light',
  unit = 'm',
  focusRoomId = null,
  focusRoomNonce = 0,
  fitTrigger = 0,
  modalOpen = false,
  inspectorOpen = true,
  onCopyFromLowerFloor = null,
}) {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef(null);
  const svgRef = useRef(null);

  const [viewport, setViewport] = useState({ width: 960, height: 640 });
  const [camera, setCamera] = useState(() => computeFitCamera(activeFloor, { width: 960, height: 640 }));
  const [spacePressed, setSpacePressed] = useState(false);

  // Interactive tool preview & hover states
  const [roomPreview, setRoomPreview] = useState(null); // { start, current }
  const [wallChainStart, setWallChainStart] = useState(null); // { x, y }
  const [wallCursor, setWallCursor] = useState(null); // { x, y }
  const [openingPreview, setOpeningPreview] = useState(null); // { wall, wallId, offset, width, kind, style, swingSide }
  const [furnPreviewPt, setFurnPreviewPt] = useState(null); // { x, y }
  const [furnPreviewRot, setFurnPreviewRot] = useState(0);
  const [hovered, setHovered] = useState(null); // { type, id } | null
  const [dragHud, setDragHud] = useState(null); // { x, y, label, snapped } | null
  const [snapGuides, setSnapGuides] = useState([]);
  const [snapMarker, setSnapMarker] = useState(null);

  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const activeFloorRef = useRef(activeFloor);
  activeFloorRef.current = activeFloor;
  const hasMeasuredRef = useRef(false);
  const userMovedCameraRef = useRef(false);
  const lastFitKeyRef = useRef('');

  const colors = useMemo(() => getThemeColors(theme), [theme]);

  // Observe container size for accurate viewBox & zoom scaling; auto-refit if user hasn't manually panned/zoomed
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        const nextVp = { width: rect.width, height: rect.height };
        setViewport(nextVp);
        if (!hasMeasuredRef.current || !userMovedCameraRef.current) {
          hasMeasuredRef.current = true;
          setCamera(computeFitCamera(activeFloorRef.current, nextVp));
        }
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Auto-fit when plan, activeFloor, or explicit fitTrigger changes
  useEffect(() => {
    const key = `${plan?.id}:${activeFloor?.id}:${fitTrigger}`;
    if (key !== lastFitKeyRef.current) {
      lastFitKeyRef.current = key;
      userMovedCameraRef.current = false;
      setCamera(computeFitCamera(activeFloor, viewport));
    }
  }, [plan?.id, activeFloor, fitTrigger, viewport]);

  // Clear transient tool previews when switching tools or floors
  useEffect(() => {
    setRoomPreview(null);
    setWallChainStart(null);
    setWallCursor(null);
    setOpeningPreview(null);
    setFurnPreviewPt(null);
    setFurnPreviewRot(0);
    setHovered(null);
    setDragHud(null);
    setSnapGuides([]);
    setSnapMarker(null);
  }, [tool, activeFloor?.id, plan?.id]);

  // Center on focused room ONLY when its center sits outside the comfortable inner viewport
  useEffect(() => {
    if (!focusRoomId) return;
    const target = detectedRooms.find((r) => r.id === focusRoomId);
    if (!target) return;
    const pt = target.interiorPoint || target.centroid;
    if (!pt) return;
    const cam = cameraRef.current;
    const halfW = (viewport.width / cam.zoom) * 0.34;
    const halfH = (viewport.height / cam.zoom) * 0.34;
    if (Math.abs(pt.x - cam.cx) <= halfW && Math.abs(pt.y - cam.cy) <= halfH) {
      return;
    }
    userMovedCameraRef.current = true;
    setCamera((prev) => ({ ...prev, cx: pt.x, cy: pt.y }));
  }, [focusRoomId, focusRoomNonce, detectedRooms, viewport.width, viewport.height]);

  // Keyboard handlers (Space pan, Escape/Enter chain exit, [/] rotate)
  useEffect(() => {
    const isEditable = (el) => {
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
    };

    const onKeyDown = (e) => {
      if (modalOpen || isEditable(e.target) || isEditable(document.activeElement)) return;
      if (e.code === 'Space') {
        setSpacePressed(true);
      } else if (e.key === '[' || e.key === ']') {
        const delta = e.key === ']' ? 90 : -90;
        if (tool === 'furniture') {
          e.preventDefault();
          setFurnPreviewRot((prev) => (((prev + delta) % 360) + 360) % 360);
        } else if (tool === 'select' && selection?.type === 'furniture' && activeFloor) {
          const item = (activeFloor.furniture || []).find((f) => f.id === selection.id);
          if (item) {
            e.preventDefault();
            const nextRot = ((((item.rotation || 0) + delta) % 360) + 360) % 360;
            onCommit?.((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => updateFurniture(fl, item.id, { rotation: nextRot })));
          }
        }
      } else if (e.key === 'Escape') {
        if (wallChainStart) {
          setWallChainStart(null);
          setWallCursor(null);
          setSnapGuides([]);
          setSnapMarker(null);
        } else if (roomPreview) {
          setRoomPreview(null);
          setSnapGuides([]);
          setSnapMarker(null);
        } else if (tool !== 'select') {
          onSetTool?.('select');
        } else {
          onSelect?.(null);
        }
      } else if (e.key === 'Enter' && tool === 'wall' && wallChainStart) {
        setWallChainStart(null);
        setWallCursor(null);
        setSnapGuides([]);
        setSnapMarker(null);
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [modalOpen, tool, wallChainStart, roomPreview, selection, activeFloor, onCommit, onSetTool, onSelect]);

  const viewBox = useMemo(() => {
    const vbW = viewport.width / camera.zoom;
    const vbH = viewport.height / camera.zoom;
    return {
      x: camera.cx - vbW / 2,
      y: camera.cy - vbH / 2,
      w: vbW,
      h: vbH,
    };
  }, [viewport, camera]);

  const px = 1 / camera.zoom; // 1 screen pixel in world meters

  const clientToWorld = useCallback((clientX, clientY, cam = cameraRef.current) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const rx = clientX - rect.left - rect.width / 2;
    const ry = clientY - rect.top - rect.height / 2;
    return {
      x: cam.cx + rx / cam.zoom,
      y: cam.cy + ry / cam.zoom,
    };
  }, []);

  const computeSnap = useCallback((rawPt, { orthoFrom = null, excludeWallId = null } = {}) => {
    const walls = excludeWallId
      ? (activeFloor?.walls || []).filter((w) => w.id !== excludeWallId)
      : (activeFloor?.walls || []);
    return snapPoint(rawPt, {
      gridSize: plan?.settings?.gridSize ?? 0.25,
      snapToGrid: plan?.settings?.snapToGrid ?? true,
      snapToGeometry: plan?.settings?.snapToGeometry ?? true,
      walls,
      orthoFrom,
      snapThreshold: Math.max(0.16, 12 / cameraRef.current.zoom),
    });
  }, [activeFloor?.walls, plan?.settings?.gridSize, plan?.settings?.snapToGrid, plan?.settings?.snapToGeometry]);

  const zoomBy = useCallback((factor, anchorClient = null) => {
    userMovedCameraRef.current = true;
    setCamera((prev) => {
      const nextZoom = clamp(prev.zoom * factor, 12, 240);
      if (nextZoom === prev.zoom) return prev;
      if (!anchorClient || !svgRef.current) {
        return { ...prev, zoom: nextZoom };
      }
      const rect = svgRef.current.getBoundingClientRect();
      const dx = anchorClient.clientX - rect.left - rect.width / 2;
      const dy = anchorClient.clientY - rect.top - rect.height / 2;
      const worldX = prev.cx + dx / prev.zoom;
      const worldY = prev.cy + dy / prev.zoom;
      return {
        cx: worldX - dx / nextZoom,
        cy: worldY - dy / nextZoom,
        zoom: nextZoom,
      };
    });
  }, []);

  const handleFit = useCallback(() => {
    userMovedCameraRef.current = false;
    setCamera(computeFitCamera(activeFloor, viewport));
  }, [activeFloor, viewport]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomBy(factor, { clientX: e.clientX, clientY: e.clientY });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const beginPinchIfReady = useCallback(() => {
    if (pointersRef.current.size !== 2) return false;
    userMovedCameraRef.current = true;
    // Safely finish any active single-pointer transaction
    if (gestureRef.current?.hasTx) {
      onCommitTx?.();
    }
    const pts = Array.from(pointersRef.current.values());
    const p1 = pts[0];
    const p2 = pts[1];
    const startDist = Math.max(10, Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY));
    const midClientX = (p1.clientX + p2.clientX) * 0.5;
    const midClientY = (p1.clientY + p2.clientY) * 0.5;
    const startMidWorld = clientToWorld(midClientX, midClientY);
    gestureRef.current = {
      kind: 'pinch',
      startDist,
      startZoom: cameraRef.current.zoom,
      startMidWorld,
    };
    return true;
  }, [clientToWorld, onCommitTx]);

  const startPan = useCallback((e) => {
    userMovedCameraRef.current = true;
    gestureRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCx: cameraRef.current.cx,
      startCy: cameraRef.current.cy,
      moved: false,
    };
  }, []);

  const capturePointer = (pointerId) => {
    try {
      svgRef.current?.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic pointer events in tests that don't register active pointer IDs
    }
  };

  const releasePointer = (pointerId) => {
    try {
      if (svgRef.current?.hasPointerCapture?.(pointerId)) {
        svgRef.current.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const commitFloor = useCallback((floorUpdater) => {
    onCommit?.((prevPlan) => updateFloorInPlan(prevPlan, activeFloor.id, floorUpdater));
  }, [onCommit, activeFloor?.id]);

  const transientFloor = useCallback((floorUpdater) => {
    onTransient?.((prevPlan) => updateFloorInPlan(prevPlan, activeFloor.id, floorUpdater));
  }, [onTransient, activeFloor?.id]);

  const getDoorStyleDefaults = useCallback(() => {
    const id = toolOptions?.doorStyle || 'single-door';
    return DOOR_STYLES.find((s) => s.id === id) || DOOR_STYLES[0];
  }, [toolOptions?.doorStyle]);

  const getWindowStyleDefaults = useCallback(() => {
    const id = toolOptions?.windowStyle || 'casement-window';
    return WINDOW_STYLES.find((s) => s.id === id) || WINDOW_STYLES[0];
  }, [toolOptions?.windowStyle]);

  const handleBackgroundPointerDown = useCallback((e) => {
    if (!activeFloor) return;
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    capturePointer(e.pointerId);

    if (pointersRef.current.size === 2) {
      beginPinchIfReady();
      return;
    }

    // Middle mouse or Space+drag always pans
    if (e.button === 1 || spacePressed) {
      startPan(e);
      return;
    }

    if (e.button !== 0) return;

    const world = clientToWorld(e.clientX, e.clientY);

    if (tool === 'select') {
      startPan(e);
      return;
    }

    if (tool === 'room') {
      const snapped = computeSnap(world);
      const pt = { x: snapped.x, y: snapped.y };
      setRoomPreview({ start: pt, current: pt });
      setSnapGuides(snapped.guides);
      setSnapMarker(snapped.snappedTo ? pt : null);
      gestureRef.current = { kind: 'room-draw', start: pt, current: pt };
      return;
    }

    if (tool === 'wall') {
      if (!wallChainStart) {
        const snapped = computeSnap(world);
        const pt = { x: snapped.x, y: snapped.y };
        setWallChainStart(pt);
        setWallCursor(pt);
        setSnapGuides(snapped.guides);
        setSnapMarker(snapped.snappedTo ? pt : null);
        gestureRef.current = {
          kind: 'wall-drag-or-click',
          start: pt,
          startClientX: e.clientX,
          startClientY: e.clientY,
          moved: false,
        };
      } else {
        const snapped = computeSnap(world, { orthoFrom: wallChainStart });
        const endPt = { x: snapped.x, y: snapped.y };
        if (dist(wallChainStart, endPt) >= 0.08) {
          commitFloor((fl) => addWall(fl, {
            a: wallChainStart,
            b: endPt,
            thickness: plan?.settings?.wallThickness ?? 0.18,
          }));
          setWallChainStart(endPt);
          setWallCursor(endPt);
        }
        gestureRef.current = null;
      }
      return;
    }

    if (tool === 'door' || tool === 'window') {
      const styleInfo = tool === 'door' ? getDoorStyleDefaults() : getWindowStyleDefaults();
      const hit = findNearestWallForOpening(activeFloor, world, styleInfo.defaultWidth, 1.25);
      if (hit) {
        const n = wallNormal(hit.wall);
        const sideDot = (world.x - hit.point.x) * n.x + (world.y - hit.point.y) * n.y;
        const swingSide = sideDot < 0 ? -1 : 1;
        const newId = createId('open');
        commitFloor((fl) => addOpening(fl, {
          id: newId,
          wallId: hit.wallId,
          kind: tool,
          style: styleInfo.id,
          width: styleInfo.defaultWidth,
          height: styleInfo.defaultHeight,
          sillHeight: styleInfo.defaultSill,
          offset: hit.offset,
          swingSide,
        }));
        onSelect?.({ type: 'opening', id: newId });
      }
      return;
    }

    if (tool === 'furniture') {
      const cat = getCatalogItem(toolOptions?.furnitureType);
      if (!cat) return;
      const step = 0.05;
      const pt = plan?.settings?.snapToGrid
        ? { x: Math.round(world.x / step) * step, y: Math.round(world.y / step) * step }
        : world;
      const newId = createId('furn');
      commitFloor((fl) => addFurniture(fl, {
        id: newId,
        type: cat.type,
        name: cat.label,
        x: pt.x,
        y: pt.y,
        width: cat.width,
        depth: cat.depth,
        height: cat.height,
        elevation: cat.elevation,
        rotation: furnPreviewRot,
        color: cat.defaultColor,
      }));
      onSelect?.({ type: 'furniture', id: newId });
    }
  }, [
    activeFloor,
    beginPinchIfReady,
    clientToWorld,
    commitFloor,
    computeSnap,
    furnPreviewRot,
    getDoorStyleDefaults,
    getWindowStyleDefaults,
    onSelect,
    plan?.settings?.snapToGrid,
    plan?.settings?.wallThickness,
    spacePressed,
    startPan,
    tool,
    toolOptions?.furnitureType,
    wallChainStart,
  ]);

  // Element-specific pointer down starters (when tool === 'select' & not panning)
  const startElementGesture = useCallback((e, kind, payload) => {
    if (e.button === 1 || spacePressed) return;
    if (tool !== 'select') return;
    if (e.button !== 0) return;

    e.stopPropagation();
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    capturePointer(e.pointerId);

    if (pointersRef.current.size === 2) {
      beginPinchIfReady();
      return;
    }

    onSelect?.(payload.selectTarget);
    const world = clientToWorld(e.clientX, e.clientY);

    if (kind === 'room') {
      gestureRef.current = { kind: 'room-select' };
      return;
    }

    onBeginTx?.();
    gestureRef.current = {
      kind,
      ...payload,
      startWorld: world,
      startClientX: e.clientX,
      startClientY: e.clientY,
      baseFloor: activeFloor,
      moved: false,
      hasTx: true,
    };
  }, [activeFloor, beginPinchIfReady, clientToWorld, onBeginTx, onSelect, spacePressed, tool]);

  const handlePointerMove = useCallback((e) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    }

    const g = gestureRef.current;

    // Two-finger pinch zoom & pan
    if (g?.kind === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const curDist = Math.max(10, Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY));
      const nextZoom = clamp(g.startZoom * (curDist / g.startDist), 12, 240);
      const midClientX = (p1.clientX + p2.clientX) * 0.5;
      const midClientY = (p1.clientY + p2.clientY) * 0.5;
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect) {
        const dx = midClientX - rect.left - rect.width / 2;
        const dy = midClientY - rect.top - rect.height / 2;
        setCamera({
          cx: g.startMidWorld.x - dx / nextZoom,
          cy: g.startMidWorld.y - dy / nextZoom,
          zoom: nextZoom,
        });
      }
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);

    if (g?.kind === 'pan') {
      const dxPx = e.clientX - g.startClientX;
      const dyPx = e.clientY - g.startClientY;
      if (Math.hypot(dxPx, dyPx) > 3) g.moved = true;
      setCamera((prev) => ({
        ...prev,
        cx: g.startCx - dxPx / prev.zoom,
        cy: g.startCy - dyPx / prev.zoom,
      }));
      return;
    }

    if (g?.kind === 'room-draw') {
      const snapped = computeSnap(world);
      const current = { x: snapped.x, y: snapped.y };
      g.current = current;
      setRoomPreview({ start: g.start, current });
      setSnapGuides(snapped.guides);
      setSnapMarker(snapped.snappedTo ? current : null);
      return;
    }

    if (g?.kind === 'wall-drag-or-click') {
      const dxPx = e.clientX - g.startClientX;
      const dyPx = e.clientY - g.startClientY;
      if (Math.hypot(dxPx, dyPx) > 6) g.moved = true;
      const snapped = computeSnap(world, { orthoFrom: g.start });
      const pt = { x: snapped.x, y: snapped.y };
      setWallCursor(pt);
      setSnapGuides(snapped.guides);
      setSnapMarker(snapped.snappedTo ? pt : null);
      return;
    }

    if (g?.kind === 'wall-endpoint') {
      if (Math.hypot(e.clientX - g.startClientX, e.clientY - g.startClientY) > 2) g.moved = true;
      const targetWall = g.baseFloor.walls.find((w) => w.id === g.wallId);
      const otherEnd = targetWall ? (g.endKey === 'a' ? targetWall.b : targetWall.a) : null;
      const snapped = computeSnap(world, { orthoFrom: otherEnd, excludeWallId: g.wallId });
      const pt = { x: snapped.x, y: snapped.y };
      setSnapGuides(snapped.guides);
      setSnapMarker(snapped.snappedTo ? pt : null);
      if (otherEnd) {
        const len = dist(otherEnd, pt);
        const deg = Math.round((((Math.atan2(pt.y - otherEnd.y, pt.x - otherEnd.x) * 180) / Math.PI) + 360) % 360);
        setDragHud({ x: pt.x, y: pt.y, label: `${formatLength(len, unit)} · ${deg}°`, snapped: Boolean(snapped.snappedTo) });
      }
      transientFloor(() => moveWallEndpoint(g.baseFloor, g.wallId, g.endKey, pt));
      return;
    }

    if (g?.kind === 'wall-segment') {
      if (Math.hypot(e.clientX - g.startClientX, e.clientY - g.startClientY) > 2) g.moved = true;
      let dx = world.x - g.startWorld.x;
      let dy = world.y - g.startWorld.y;
      const baseWall = g.baseFloor.walls.find((w) => w.id === g.wallId);
      // Softly lock drag perpendicular to wall normal so orthogonal rooms stay square (Shift releases)
      if (baseWall && !e.shiftKey) {
        const n = wallNormal(baseWall);
        const proj = dx * n.x + dy * n.y;
        dx = n.x * proj;
        dy = n.y * proj;
      }
      if (plan?.settings?.snapToGrid) {
        const gs = plan.settings.gridSize || 0.25;
        dx = Math.round(dx / gs) * gs;
        dy = Math.round(dy / gs) * gs;
      }
      const deltaMag = Math.hypot(dx, dy);
      if (deltaMag > 0.01 && baseWall) {
        setDragHud({
          x: (baseWall.a.x + baseWall.b.x) * 0.5 + dx,
          y: (baseWall.a.y + baseWall.b.y) * 0.5 + dy,
          label: `Δ ${formatLength(deltaMag, unit)}`,
          snapped: false,
        });
      }
      transientFloor(() => moveWallSegment(g.baseFloor, g.wallId, { dx, dy }));
      return;
    }

    if (g?.kind === 'opening') {
      if (Math.hypot(e.clientX - g.startClientX, e.clientY - g.startClientY) > 2) g.moved = true;
      const op = g.baseFloor.openings.find((o) => o.id === g.openingId);
      if (!op) return;
      const hit = findNearestWallForOpening(g.baseFloor, world, op.width, 1.8);
      if (hit) {
        transientFloor(() => moveOpening(g.baseFloor, g.openingId, {
          wallId: hit.wallId,
          offset: hit.offset,
        }));
      }
      return;
    }

    if (g?.kind === 'furniture-move') {
      if (Math.hypot(e.clientX - g.startClientX, e.clientY - g.startClientY) > 2) g.moved = true;
      let nx = world.x + g.offsetX;
      let ny = world.y + g.offsetY;
      if (plan?.settings?.snapToGrid && !e.shiftKey) {
        const step = 0.05;
        nx = Math.round(nx / step) * step;
        ny = Math.round(ny / step) * step;
      }
      transientFloor(() => moveFurniture(g.baseFloor, g.furnitureId, { x: nx, y: ny }));
      return;
    }

    if (g?.kind === 'furniture-rotate') {
      if (Math.hypot(e.clientX - g.startClientX, e.clientY - g.startClientY) > 2) g.moved = true;
      const item = g.baseFloor.furniture.find((f) => f.id === g.furnitureId);
      if (!item) return;
      const dx = world.x - item.x;
      const dy = world.y - item.y;
      if (Math.hypot(dx, dy) < 0.05) return;
      let deg = ((-Math.atan2(dy, dx) * 180) / Math.PI) - 90;
      deg = ((deg % 360) + 360) % 360;
      let snapped90 = false;
      if (e.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      } else {
        // Magnetic 90 deg snap within 4 deg, else 5 deg precision
        const nearest90 = Math.round(deg / 90) * 90;
        if (Math.abs(deg - nearest90) <= 4) {
          deg = nearest90 % 360;
          snapped90 = true;
        } else {
          deg = Math.round(deg / 5) * 5;
        }
      }
      setDragHud({ x: world.x, y: world.y, label: `${Math.round(deg)}°`, snapped: snapped90 });
      transientFloor(() => updateFurniture(g.baseFloor, g.furnitureId, { rotation: deg }));
      return;
    }

    // Hover previews when no active pointer drag
    if (!g && activeFloor) {
      if (tool === 'wall' && wallChainStart) {
        const snapped = computeSnap(world, { orthoFrom: wallChainStart });
        const pt = { x: snapped.x, y: snapped.y };
        setWallCursor(pt);
        setSnapGuides(snapped.guides);
        setSnapMarker(snapped.snappedTo ? pt : null);
      } else if (tool === 'wall') {
        const snapped = computeSnap(world);
        setWallCursor({ x: snapped.x, y: snapped.y });
        setSnapGuides(snapped.guides);
        setSnapMarker(snapped.snappedTo ? { x: snapped.x, y: snapped.y } : null);
      } else if (tool === 'door' || tool === 'window') {
        const styleInfo = tool === 'door' ? getDoorStyleDefaults() : getWindowStyleDefaults();
        const hit = findNearestWallForOpening(activeFloor, world, styleInfo.defaultWidth, 1.25);
        if (hit) {
          const n = wallNormal(hit.wall);
          const sideDot = (world.x - hit.point.x) * n.x + (world.y - hit.point.y) * n.y;
          setOpeningPreview({ ...hit, kind: tool, style: styleInfo.id, swingSide: sideDot < 0 ? -1 : 1 });
        } else {
          setOpeningPreview(null);
        }
      } else if (tool === 'furniture') {
        const step = 0.05;
        setFurnPreviewPt(
          plan?.settings?.snapToGrid
            ? { x: Math.round(world.x / step) * step, y: Math.round(world.y / step) * step }
            : world,
        );
      }
    }
  }, [
    activeFloor,
    clientToWorld,
    computeSnap,
    getDoorStyleDefaults,
    getWindowStyleDefaults,
    plan?.settings?.gridSize,
    plan?.settings?.snapToGrid,
    tool,
    transientFloor,
    unit,
    wallChainStart,
  ]);

  const handlePointerUp = useCallback((e) => {
    pointersRef.current.delete(e.pointerId);
    releasePointer(e.pointerId);

    const g = gestureRef.current;
    if (!g) return;

    if (g.kind === 'pinch') {
      if (pointersRef.current.size < 2) {
        gestureRef.current = null;
      }
      return;
    }

    gestureRef.current = null;
    setDragHud(null);
    setSnapGuides([]);
    setSnapMarker(null);

    if (g.kind === 'pan') {
      if (!g.moved && tool === 'select' && e.button === 0 && !spacePressed) {
        onSelect?.(null);
      }
      return;
    }

    if (g.kind === 'room-draw') {
      const rw = Math.abs(g.current.x - g.start.x);
      const rh = Math.abs(g.current.y - g.start.y);
      setRoomPreview(null);
      if (rw >= 0.3 && rh >= 0.3) {
        commitFloor((fl) => addRoomRect(fl, {
          x1: g.start.x,
          y1: g.start.y,
          x2: g.current.x,
          y2: g.current.y,
          thickness: plan?.settings?.wallThickness ?? 0.18,
        }));
      }
      return;
    }

    if (g.kind === 'wall-drag-or-click') {
      const world = clientToWorld(e.clientX, e.clientY);
      const snapped = computeSnap(world, { orthoFrom: g.start });
      const endPt = { x: snapped.x, y: snapped.y };
      if (g.moved && dist(g.start, endPt) >= 0.15) {
        commitFloor((fl) => addWall(fl, {
          a: g.start,
          b: endPt,
          thickness: plan?.settings?.wallThickness ?? 0.18,
        }));
        setWallChainStart(endPt);
        setWallCursor(endPt);
      }
      return;
    }

    if (g.hasTx) {
      onCommitTx?.();
    }
  }, [
    clientToWorld,
    commitFloor,
    computeSnap,
    onCommitTx,
    onSelect,
    plan?.settings?.wallThickness,
    spacePressed,
    tool,
  ]);

  const handleDoubleClick = useCallback(() => {
    if (tool === 'wall' && wallChainStart) {
      setWallChainStart(null);
      setWallCursor(null);
      setSnapGuides([]);
      setSnapMarker(null);
    }
  }, [tool, wallChainStart]);

  const handleContextMenu = useCallback((e) => {
    if (tool === 'wall' && wallChainStart) {
      e.preventDefault();
      setWallChainStart(null);
      setWallCursor(null);
      setSnapGuides([]);
      setSnapMarker(null);
    } else if (tool === 'furniture') {
      e.preventDefault();
      setFurnPreviewRot((prev) => (prev + 90) % 360);
    }
  }, [tool, wallChainStart]);

  const handlePointerLeave = useCallback(() => {
    setHovered(null);
    if (!gestureRef.current) {
      setOpeningPreview(null);
      setFurnPreviewPt(null);
      if (!wallChainStart) {
        setWallCursor(null);
        setSnapGuides([]);
        setSnapMarker(null);
      }
    }
  }, [wallChainStart]);

  const wallMap = useMemo(() => {
    const map = new Map();
    for (const w of activeFloor?.walls || []) {
      map.set(w.id, w);
    }
    return map;
  }, [activeFloor?.walls]);

  const openingsByWall = useMemo(() => {
    const map = new Map();
    for (const op of activeFloor?.openings || []) {
      if (!map.has(op.wallId)) map.set(op.wallId, []);
      map.get(op.wallId).push(op);
    }
    return map;
  }, [activeFloor?.openings]);

  const roomLabelLayouts = useMemo(() => {
    const map = new Map();
    const furn = activeFloor?.furniture || [];
    for (const r of detectedRooms) {
      const layout = findRoomLabelLayout(r, furn);
      if (layout) map.set(r.id, layout);
    }
    return map;
  }, [detectedRooms, activeFloor?.furniture]);

  const planExtents = useMemo(() => {
    const walls = activeFloor?.walls || [];
    if (walls.length < 3) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of walls) {
      if (w.a.x < minX) minX = w.a.x;
      if (w.b.x < minX) minX = w.b.x;
      if (w.a.x > maxX) maxX = w.a.x;
      if (w.b.x > maxX) maxX = w.b.x;
      if (w.a.y < minY) minY = w.a.y;
      if (w.b.y < minY) minY = w.b.y;
      if (w.a.y > maxY) maxY = w.a.y;
      if (w.b.y > maxY) maxY = w.b.y;
    }
    if (!Number.isFinite(minX) || maxX - minX < 2 || maxY - minY < 2) return null;
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }, [activeFloor?.walls]);

  const gridSize = plan?.settings?.gridSize || 0.25;
  const gridPatternId = `grid-minor-${uid}`;
  const majorPatternId = `grid-major-${uid}`;
  const woodPatternId = `floor-wood-${uid}`;
  const tilePatternId = `floor-tile-${uid}`;
  const selRoomClipId = `sel-room-clip-${uid}`;
  const showMinorGrid = gridSize * camera.zoom >= 10;

  const selectedWall = selection?.type === 'wall' ? wallMap.get(selection.id) : null;
  const selectedRoom = selection?.type === 'room' ? detectedRooms.find((r) => r.id === selection.id) : null;
  const selectedOpening = selection?.type === 'opening'
    ? (activeFloor?.openings || []).find((o) => o.id === selection.id)
    : null;
  const selectedFurn = selection?.type === 'furniture'
    ? (activeFloor?.furniture || []).find((f) => f.id === selection.id)
    : null;

  const selectedRoomWallSet = useMemo(() => (
    new Set(selectedRoom?.wallIds || [])
  ), [selectedRoom]);

  const cursorStyle = spacePressed
    ? 'grab'
    : tool === 'select'
      ? 'default'
      : 'crosshair';

  const furnGhostCat = tool === 'furniture' ? getCatalogItem(toolOptions?.furnitureType) : null;
  const isEmptyFloor = (activeFloor?.walls?.length || 0) === 0 && (activeFloor?.furniture?.length || 0) === 0;

  // Dynamic graphic scale bar step
  const scaleBar = useMemo(() => {
    const candidates = unit === 'ft'
      ? [
        { meters: 1 / 3.28084, label: '1 ft' },
        { meters: 2 / 3.28084, label: '2 ft' },
        { meters: 5 / 3.28084, label: '5 ft' },
        { meters: 10 / 3.28084, label: '10 ft' },
        { meters: 20 / 3.28084, label: '20 ft' },
      ]
      : [
        { meters: 0.5, label: '0.5 m' },
        { meters: 1, label: '1 m' },
        { meters: 2, label: '2 m' },
        { meters: 5, label: '5 m' },
        { meters: 10, label: '10 m' },
      ];
    for (const c of candidates) {
      const pxW = c.meters * camera.zoom;
      if (pxW >= 54 && pxW <= 130) {
        return { widthPx: Math.round(pxW), label: c.label };
      }
    }
    const fallback = candidates[2];
    return { widthPx: clamp(Math.round(fallback.meters * camera.zoom), 40, 120), label: fallback.label };
  }, [camera.zoom, unit]);

  const renderDimensionSegment = ({
    keyId,
    ax,
    ay,
    bx,
    by,
    nx,
    ny,
    dir,
    offsetDist,
    gapDist,
    label,
    accent = false,
    hideTextIfSmall = true,
  }) => {
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 0.08) return null;
    const ux = (bx - ax) / segLen;
    const uy = (by - ay) / segLen;
    const ox = nx * offsetDist * dir;
    const oy = ny * offsetDist * dir;
    const p1 = { x: ax + ox, y: ay + oy };
    const p2 = { x: bx + ox, y: by + oy };
    let deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    if (deg > 90 || deg < -90) deg += 180;
    const tx = (p1.x + p2.x) * 0.5;
    const ty = (p1.y + p2.y) * 0.5;
    const fontSize = clamp(10 * px, 0.13, 0.28);
    const strokeCol = accent ? colors.selectAccent : colors.dimLine;
    const textCol = accent ? colors.selectAccent : colors.dimText;
    const showText = !hideTextIfSmall || accent || segLen * camera.zoom >= 46;
    const tick = 4.2 * px;
    // 45° architectural slash vector along (ux + nx*dir, uy + ny*dir)
    const sx = (ux + nx * dir) * 0.7071 * tick;
    const sy = (uy + ny * dir) * 0.7071 * tick;
    const pillW = Math.max(fontSize * 3.4, label.length * fontSize * 0.64 + 8 * px);
    const pillH = fontSize * 1.48;

    return (
      <g key={keyId}>
        <line
          x1={p1.x}
          y1={p1.y}
          x2={p2.x}
          y2={p2.y}
          stroke={strokeCol}
          strokeWidth={accent ? 1.3 * px : 0.9 * px}
        />
        {/* Air-gapped witness lines */}
        <line
          x1={ax + nx * gapDist * dir}
          y1={ay + ny * gapDist * dir}
          x2={p1.x + nx * 4 * px * dir}
          y2={p1.y + ny * 4 * px * dir}
          stroke={strokeCol}
          strokeWidth={0.8 * px}
          strokeOpacity={0.75}
        />
        <line
          x1={bx + nx * gapDist * dir}
          y1={by + ny * gapDist * dir}
          x2={p2.x + nx * 4 * px * dir}
          y2={p2.y + ny * 4 * px * dir}
          stroke={strokeCol}
          strokeWidth={0.8 * px}
          strokeOpacity={0.75}
        />
        {/* 45° architectural slash ticks */}
        <line x1={p1.x - sx} y1={p1.y - sy} x2={p1.x + sx} y2={p1.y + sy} stroke={strokeCol} strokeWidth={1.3 * px} />
        <line x1={p2.x - sx} y1={p2.y - sy} x2={p2.x + sx} y2={p2.y + sy} stroke={strokeCol} strokeWidth={1.3 * px} />
        {showText && (
          <g transform={`translate(${tx} ${ty}) rotate(${deg})`}>
            <rect
              x={-pillW * 0.5}
              y={-pillH * 0.5}
              width={pillW}
              height={pillH}
              rx={3 * px}
              fill={colors.dimBg}
            />
            <text
              x={0}
              y={0}
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
              fontSize={fontSize}
              fontWeight={accent ? '600' : '500'}
              fill={textCol}
            >
              {label}
            </text>
          </g>
        )}
      </g>
    );
  };

  // Sort walls so selected/hovered wall renders on top of neighbors
  const orderedWalls = useMemo(() => {
    const walls = activeFloor?.walls || [];
    return [...walls].sort((a, b) => {
      const aPri = (selection?.type === 'wall' && selection.id === a.id) ? 2 : (hovered?.type === 'wall' && hovered.id === a.id ? 1 : 0);
      const bPri = (selection?.type === 'wall' && selection.id === b.id) ? 2 : (hovered?.type === 'wall' && hovered.id === b.id ? 1 : 0);
      return aPri - bPri;
    });
  }, [activeFloor?.walls, selection, hovered]);

  const floorHeight = activeFloor?.height ?? 2.8;
  const activeOpeningForSetback = selectedOpening
    ? { opening: selectedOpening, wall: wallMap.get(selectedOpening.wallId) }
    : ((tool === 'door' || tool === 'window') && openingPreview ? { opening: openingPreview, wall: openingPreview.wall } : null);

  return (
    <div
      ref={containerRef}
      data-testid="editor-2d"
      className="editor-2d"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: colors.canvasBg,
      }}
    >
      <svg
        ref={svgRef}
        data-testid="editor-2d-svg"
        width="100%"
        height="100%"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        style={{
          touchAction: 'none',
          display: 'block',
          width: '100%',
          height: '100%',
          cursor: cursorStyle,
          userSelect: 'none',
        }}
      >
        <defs>
          <pattern
            id={gridPatternId}
            width={gridSize}
            height={gridSize}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`}
              fill="none"
              stroke={colors.gridMinor}
              strokeOpacity={showMinorGrid ? 1 : 0}
              strokeWidth={px}
            />
          </pattern>
          <pattern
            id={majorPatternId}
            width={1}
            height={1}
            patternUnits="userSpaceOnUse"
          >
            <rect width={1} height={1} fill={`url(#${gridPatternId})`} />
            <path
              d="M 1 0 L 0 0 0 1"
              fill="none"
              stroke={colors.gridMajor}
              strokeWidth={1.1 * px}
            />
          </pattern>
          {/* Subtle architectural wood plank & tile hatch patterns */}
          <pattern id={woodPatternId} width="1.2" height="0.22" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="1.2" y2="0" stroke={colors.patternInk} strokeWidth={0.85 * px} />
          </pattern>
          <pattern id={tilePatternId} width="0.55" height="0.55" patternUnits="userSpaceOnUse">
            <path d="M 0.55 0 L 0 0 0 0.55" fill="none" stroke={colors.patternInk} strokeWidth={0.85 * px} />
          </pattern>
          {selectedRoom && (
            <clipPath id={selRoomClipId}>
              <path d={buildRoomPathD(selectedRoom)} clipRule="evenodd" />
            </clipPath>
          )}
        </defs>

        {/* Architectural Grid */}
        {plan?.settings?.showGrid !== false && (
          <g pointerEvents="none">
            <rect
              x={viewBox.x}
              y={viewBox.y}
              width={viewBox.w}
              height={viewBox.h}
              fill={`url(#${majorPatternId})`}
            />
            <line x1={-0.3} y1={0} x2={0.3} y2={0} stroke={colors.origin} strokeWidth={1.2 * px} />
            <line x1={0} y1={-0.3} x2={0} y2={0.3} stroke={colors.origin} strokeWidth={1.2 * px} />
          </g>
        )}

        {/* Lower Floor Ghost Underlay + Architectural Stairwell Arrival Opening */}
        {lowerFloor && toolOptions?.ghostBelow !== false && (
          <g pointerEvents="none" opacity={0.55}>
            {(lowerFloor.furniture || []).filter((item) => !isStairType(item.type)).map((item) => (
              <g
                key={`ghost-f-${item.id}`}
                transform={`translate(${item.x} ${item.y}) rotate(${-item.rotation})`}
                opacity={0.45}
              >
                <rect
                  x={-item.width / 2}
                  y={-item.depth / 2}
                  width={item.width}
                  height={item.depth}
                  fill="none"
                  stroke={colors.ghostFurn}
                  strokeWidth={1.2 * px}
                  strokeDasharray={`${4 * px} ${3 * px}`}
                />
              </g>
            ))}
            {(lowerFloor.walls || []).map((w) => (
              <line
                key={`ghost-w-${w.id}`}
                x1={w.a.x}
                y1={w.a.y}
                x2={w.b.x}
                y2={w.b.y}
                stroke={colors.ghostWall}
                strokeWidth={w.thickness || 0.18}
                strokeDasharray={`${6 * px} ${4 * px}`}
                strokeLinecap="square"
              />
            ))}
          </g>
        )}

        {/* Detected Room Polygons + Subtle Floor Hatch Patterns */}
        <g>
          {detectedRooms.map((room) => {
            const cat = getRoomCategoryInfo(room.category);
            const fill = room.tint || (theme === 'dark' ? cat.fillDark : cat.fillLight);
            const isVoid = room.floorMaterial === 'void';
            const pathD = buildRoomPathD(room);
            const mat = room.floorMaterial;
            const patternUrl = mat === 'oak' || mat === 'walnut' || mat === 'deck'
              ? `url(#${woodPatternId})`
              : (mat === 'tile' || mat === 'terrazzo' || mat === 'slate' ? `url(#${tilePatternId})` : null);

            return (
              <g key={room.id}>
                <path
                  data-room-id={room.id}
                  d={pathD}
                  fill={fill}
                  fillOpacity={isVoid ? 0.5 : 0.96}
                  fillRule="evenodd"
                  stroke={colors.roomStroke}
                  strokeWidth={1 * px}
                  strokeDasharray={isVoid ? `${6 * px} ${4 * px}` : undefined}
                  onPointerDown={(e) => startElementGesture(e, 'room', {
                    selectTarget: { type: 'room', id: room.id },
                  })}
                  onPointerEnter={() => {
                    if (tool === 'select' && !gestureRef.current) setHovered({ type: 'room', id: room.id });
                  }}
                  onPointerLeave={() => {
                    setHovered((prev) => (prev?.type === 'room' && prev.id === room.id ? null : prev));
                  }}
                  style={{ cursor: tool === 'select' ? 'pointer' : undefined }}
                />
                {patternUrl && !isVoid && (
                  <path
                    d={pathD}
                    fill={patternUrl}
                    fillRule="evenodd"
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* Furniture Items (layered: rugs underneath, furniture middle, ceiling pendants & wall art on top) */}
        <g>
          {[...(activeFloor?.furniture || [])]
            .sort((a, b) => {
              const rank = (t) => (t === 'area-rug' ? 0 : (t === 'pendant-light' || t === 'wall-art' ? 2 : 1));
              return rank(a.type) - rank(b.type);
            })
            .map((item) => {
            const isSelected = selection?.type === 'furniture' && selection.id === item.id;
            const isHovered = hovered?.type === 'furniture' && hovered.id === item.id;
            return (
              <g
                key={item.id}
                data-furniture-id={item.id}
                transform={`translate(${item.x} ${item.y}) rotate(${-item.rotation})`}
                onPointerDown={(e) => startElementGesture(e, 'furniture-move', {
                  furnitureId: item.id,
                  offsetX: item.x - clientToWorld(e.clientX, e.clientY).x,
                  offsetY: item.y - clientToWorld(e.clientX, e.clientY).y,
                  selectTarget: { type: 'furniture', id: item.id },
                })}
                onPointerEnter={() => {
                  if (tool === 'select' && !gestureRef.current) setHovered({ type: 'furniture', id: item.id });
                }}
                onPointerLeave={() => {
                  setHovered((prev) => (prev?.type === 'furniture' && prev.id === item.id ? null : prev));
                }}
                style={{ cursor: tool === 'select' ? 'move' : undefined }}
              >
                <FurnitureSymbol2D item={item} selected={isSelected} theme={theme} px={px} />
                {(isSelected || isHovered) && (
                  <rect
                    x={-item.width / 2 - 3.5 * px}
                    y={-item.depth / 2 - 3.5 * px}
                    width={item.width + 7 * px}
                    height={item.depth + 7 * px}
                    rx={3.5 * px}
                    fill="none"
                    stroke={colors.selectAccent}
                    strokeOpacity={isSelected ? 1 : 0.48}
                    strokeWidth={isSelected ? 1.6 * px : 1.15 * px}
                    strokeDasharray={isSelected ? `${4 * px} ${3 * px}` : undefined}
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* Walls — True cutouts around openings + Architectural Slate Poché in Dark Blueprint */}
        <g>
          {orderedWalls.map((wall) => {
            const isSelected = selection?.type === 'wall' && selection.id === wall.id;
            const isHovered = hovered?.type === 'wall' && hovered.id === wall.id;
            const t = wall.thickness || 0.18;
            const len = wallLength(wall);
            if (len < 0.01) return null;
            const ux = (wall.b.x - wall.a.x) / len;
            const uy = (wall.b.y - wall.a.y) / len;
            const wallOpenings = openingsByWall.get(wall.id) || [];
            const piers = computeWallPierSegments(len, wallOpenings);
            const isHalfWall = wall.height != null && wall.height < floorHeight * 0.75;
            const hasStartPier = piers.length > 0 && piers[0].start < 0.02;
            const hasEndPier = piers.length > 0 && piers[piers.length - 1].end > len - 0.02;
            const wallCoreFill = isSelected
              ? colors.wallSelected
              : (isHalfWall ? colors.halfWallFill : colors.wallFill);
            const needsOutline = (theme === 'dark' || isHalfWall) && !isSelected;

            return (
              <g key={wall.id}>
                {/* Full-span hit buffer + E2E [data-wall-id] bounding line */}
                <line
                  data-wall-id={wall.id}
                  x1={wall.a.x}
                  y1={wall.a.y}
                  x2={wall.b.x}
                  y2={wall.b.y}
                  stroke="transparent"
                  strokeWidth={Math.max(t, 14 * px)}
                  strokeLinecap="butt"
                  onPointerDown={(e) => startElementGesture(e, 'wall-segment', {
                    wallId: wall.id,
                    selectTarget: { type: 'wall', id: wall.id },
                  })}
                  onPointerEnter={() => {
                    if (tool === 'select' && !gestureRef.current) setHovered({ type: 'wall', id: wall.id });
                  }}
                  onPointerLeave={() => {
                    setHovered((prev) => (prev?.type === 'wall' && prev.id === wall.id ? null : prev));
                  }}
                  style={{ cursor: tool === 'select' ? 'grab' : undefined }}
                />

                {/* Soft hover / selection outer glow */}
                {(isSelected || isHovered) && (
                  <line
                    x1={wall.a.x}
                    y1={wall.a.y}
                    x2={wall.b.x}
                    y2={wall.b.y}
                    stroke={colors.selectAccent}
                    strokeOpacity={isSelected ? 0.24 : 0.22}
                    strokeWidth={t + 6 * px}
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                )}

                {/* Structural outer outline for Dark Blueprint poché & half-wall parapets */}
                {needsOutline && piers.map((p, idx) => (
                  <line
                    key={`out-${idx}`}
                    x1={wall.a.x + ux * p.start}
                    y1={wall.a.y + uy * p.start}
                    x2={wall.a.x + ux * p.end}
                    y2={wall.a.y + uy * p.end}
                    stroke={colors.wallStroke}
                    strokeWidth={t + 1.8 * px}
                    strokeLinecap="butt"
                    pointerEvents="none"
                  />
                ))}

                {/* Clean miter caps at wall endpoints */}
                {hasStartPier && (
                  <>
                    {needsOutline && (
                      <circle cx={wall.a.x} cy={wall.a.y} r={t * 0.5 + 0.9 * px} fill={colors.wallStroke} pointerEvents="none" />
                    )}
                    <circle cx={wall.a.x} cy={wall.a.y} r={t * 0.5} fill={wallCoreFill} pointerEvents="none" />
                  </>
                )}
                {hasEndPier && (
                  <>
                    {needsOutline && (
                      <circle cx={wall.b.x} cy={wall.b.y} r={t * 0.5 + 0.9 * px} fill={colors.wallStroke} pointerEvents="none" />
                    )}
                    <circle cx={wall.b.x} cy={wall.b.y} r={t * 0.5} fill={wallCoreFill} pointerEvents="none" />
                  </>
                )}

                {/* Pier segments (openings cleanly carved out) */}
                {piers.map((p, idx) => (
                  <line
                    key={`pier-${idx}`}
                    x1={wall.a.x + ux * p.start}
                    y1={wall.a.y + uy * p.start}
                    x2={wall.a.x + ux * p.end}
                    y2={wall.a.y + uy * p.end}
                    stroke={wallCoreFill}
                    strokeWidth={t}
                    strokeLinecap="butt"
                    pointerEvents="none"
                  />
                ))}
              </g>
            );
          })}
        </g>

        {/* Unmistakable Selected & Hovered Room Highlight Overlay (above walls, zero occlusion) */}
        <g pointerEvents="none">
          {hovered?.type === 'room' && (!selectedRoom || selectedRoom.id !== hovered.id) && (() => {
            const hr = detectedRooms.find((r) => r.id === hovered.id);
            if (!hr) return null;
            return (
              <path
                d={buildRoomPathD(hr)}
                fill={colors.selectAccent}
                fillOpacity={theme === 'dark' ? 0.06 : 0.04}
                fillRule="evenodd"
              />
            );
          })()}

          {selectedRoom && (() => {
            const d = buildRoomPathD(selectedRoom);
            return (
              <g data-testid="selected-room-highlight">
                <path
                  d={d}
                  fill={colors.selectAccent}
                  fillOpacity={theme === 'dark' ? 0.13 : 0.075}
                  fillRule="evenodd"
                />
                <path
                  d={d}
                  clipPath={`url(#${selRoomClipId})`}
                  fill="none"
                  stroke={colors.selectAccent}
                  strokeWidth={0.22 + 4.5 * px}
                  strokeLinejoin="miter"
                />
              </g>
            );
          })()}
        </g>

        {/* Openings (Doors & Windows) */}
        <g>
          {(activeFloor?.openings || []).map((op) => {
            const wall = wallMap.get(op.wallId);
            if (!wall) return null;
            const isSelected = selection?.type === 'opening' && selection.id === op.id;
            const isHovered = hovered?.type === 'opening' && hovered.id === op.id;
            return (
              <g
                key={op.id}
                data-opening-id={op.id}
                onPointerDown={(e) => startElementGesture(e, 'opening', {
                  openingId: op.id,
                  selectTarget: { type: 'opening', id: op.id },
                })}
                onDoubleClick={(e) => {
                  if (tool === 'select' && op.kind === 'door' && op.style !== 'archway' && op.style !== 'sliding-door') {
                    e.stopPropagation();
                    commitFloor((fl) => updateOpening(fl, op.id, { swingSide: op.swingSide === -1 ? 1 : -1 }));
                  }
                }}
                onPointerEnter={() => {
                  if (tool === 'select' && !gestureRef.current) setHovered({ type: 'opening', id: op.id });
                }}
                onPointerLeave={() => {
                  setHovered((prev) => (prev?.type === 'opening' && prev.id === op.id ? null : prev));
                }}
                style={{ cursor: tool === 'select' ? 'pointer' : undefined }}
              >
                <OpeningGlyph
                  opening={op}
                  wall={wall}
                  colors={colors}
                  selected={isSelected}
                  hovered={isHovered}
                  px={px}
                />
              </g>
            );
          })}
        </g>

        {/* Architectural Lower-Floor Stairwell Cutouts & Arrival Indicators (visible on upper floors!) */}
        {lowerFloor && (lowerFloor.furniture || []).some((f) => isStairType(f.type)) && (
          <g pointerEvents="none">
            {(lowerFloor.furniture || []).filter((f) => isStairType(f.type)).map((st) => {
              const spec = getStairCutoutSpec(st);
              const sm = getStairMetrics(st, 0, [lowerFloor, activeFloor]);
              const dStr = `M ${spec.polygon.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`;
              const fontSize = clamp(9.5 * px, 0.13, 0.24);
              // Place DN badge cleanly at the top arrival landing edge so it never overlaps the Stairwell room label
              const dnX = sm.topWorld.x - sm.exitDirWorld.x * 0.34;
              const dnY = sm.topWorld.y - sm.exitDirWorld.y * 0.34;
              return (
                <g key={`stair-arrival-${st.id}`} opacity={0.85}>
                  <path
                    d={dStr}
                    fill={theme === 'dark' ? 'rgba(56, 189, 248, 0.08)' : 'rgba(37, 99, 235, 0.06)'}
                    stroke={colors.selectAccent}
                    strokeWidth={1.35 * px}
                    strokeDasharray={`${5 * px} ${3.5 * px}`}
                  />
                  <g transform={`translate(${st.x} ${st.y}) rotate(${-st.rotation})`} opacity={0.55}>
                    <FurnitureSymbol2D item={st} selected={false} theme={theme} px={px} />
                  </g>
                  <g transform={`translate(${dnX} ${dnY})`}>
                    <rect
                      x={-fontSize * 1.45}
                      y={-fontSize * 0.72}
                      width={fontSize * 2.9}
                      height={fontSize * 1.44}
                      rx={3 * px}
                      fill={colors.labelPillBg}
                      stroke={colors.selectAccent}
                      strokeWidth={0.9 * px}
                    />
                    <text
                      x={0}
                      y={0}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontFamily="'JetBrains Mono', ui-monospace, monospace"
                      fontSize={fontSize}
                      fontWeight="700"
                      fill={colors.selectAccent}
                    >
                      DN
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        )}

        {/* Collision-Safe, Width-Constrained Room Labels */}
        {plan?.settings?.showRoomLabels !== false && (
          <g pointerEvents="none">
            {detectedRooms.map((room) => {
              const layout = roomLabelLayouts.get(room.id);
              if (!layout) return null;
              const isSelected = selectedRoom?.id === room.id;
              const isHoveredRoom = hovered?.type === 'room' && hovered.id === room.id;
              const showPill = isSelected || isHoveredRoom;
              const cat = getRoomCategoryInfo(room.category);
              const haloCol = room.tint || (theme === 'dark' ? cat.fillDark : cat.fillLight);
              const baseNameSize = clamp(10.8 * px, 0.14, 0.30);
              const maxChars = Math.max(6, Math.floor((layout.availW * 0.92) / (baseNameSize * 0.56)));
              const lines = splitRoomNameLines(room.name, maxChars);
              const longestLine = Math.max(...lines.map((l) => l.length), 4);
              const fitNameSize = Math.min(baseNameSize, (layout.availW * 0.90) / (longestLine * 0.58));
              const nameSize = clamp(fitNameSize, 0.105, baseNameSize);
              const areaSize = clamp(nameSize * 0.84, 0.09, clamp(9.5 * px, 0.12, 0.24));
              const areaText = formatArea(room.area, unit);
              const showArea = layout.availH >= (lines.length * nameSize * 1.25 + areaSize * 1.5)
                && (areaText.length * areaSize * 0.62) <= layout.availW * 0.96;

              const lineHeight = nameSize * 1.22;
              const contentW = Math.max(
                longestLine * nameSize * 0.58,
                showArea ? areaText.length * areaSize * 0.62 : 0,
              );
              const padX = Math.max(0.08, 6 * px);
              const padY = Math.max(0.06, 4 * px);
              const pillW = Math.min(layout.availW, contentW + padX * 2);
              const textBlockH = lines.length * lineHeight + (showArea ? areaSize * 1.25 : 0);
              const pillH = textBlockH + padY * 2;
              const firstLineY = -textBlockH * 0.5 + nameSize * 0.82;
              const haloStyle = showPill ? undefined : { paintOrder: 'stroke' };

              return (
                <g key={`lbl-${room.id}`} transform={`translate(${layout.x} ${layout.y})`}>
                  {showPill && (
                    <rect
                      x={-pillW * 0.5}
                      y={-pillH * 0.5}
                      width={pillW}
                      height={pillH}
                      rx={Math.max(0.05, 4.5 * px)}
                      fill={colors.labelPillBg}
                      stroke={isSelected ? colors.selectAccent : colors.labelPillBorder}
                      strokeWidth={isSelected ? 1.25 * px : 0.85 * px}
                    />
                  )}
                  <text
                    x={0}
                    y={firstLineY}
                    textAnchor="middle"
                    fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif"
                    fontSize={nameSize}
                    fontWeight="600"
                    fill={isSelected ? colors.selectAccent : colors.labelText}
                    stroke={showPill ? undefined : haloCol}
                    strokeWidth={showPill ? undefined : 3.2 * px}
                    strokeLinejoin="round"
                    style={haloStyle}
                  >
                    {lines.map((lineText, idx) => (
                      <tspan
                        key={idx}
                        x={0}
                        dy={idx === 0 ? 0 : lineHeight}
                      >
                        {idx < lines.length - 1 ? `${lineText} ` : lineText}
                      </tspan>
                    ))}
                  </text>
                  {showArea && (
                    <text
                      x={0}
                      y={firstLineY + (lines.length - 1) * lineHeight + areaSize * 1.25}
                      textAnchor="middle"
                      fontFamily="'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
                      fontSize={areaSize}
                      fontWeight="500"
                      fill={colors.labelSub}
                      stroke={showPill ? undefined : haloCol}
                      strokeWidth={showPill ? undefined : 2.9 * px}
                      strokeLinejoin="round"
                      style={haloStyle}
                    >
                      {areaText}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Architectural Dimension Chains (Screen-Clamped Exterior + Tier-2 Totals + Contextual Selection) */}
        {plan?.settings?.showDimensions !== false && (
          <g pointerEvents="none">
            {(activeFloor?.walls || []).map((wall) => {
              const len = wallLength(wall);
              if (len < 0.75) return null;
              const isWallSelected = selection?.type === 'wall' && selection.id === wall.id;
              const isRoomWall = selectedRoomWallSet.has(wall.id);
              const n = wallNormal(wall);
              const midX = (wall.a.x + wall.b.x) * 0.5;
              const midY = (wall.a.y + wall.b.y) * 0.5;
              const probeR = { x: midX + n.x * 0.35, y: midY + n.y * 0.35 };
              const probeL = { x: midX - n.x * 0.35, y: midY - n.y * 0.35 };
              const rightIn = detectedRooms.some((r) => pointInRoom(probeR, r));
              const leftIn = detectedRooms.some((r) => pointInRoom(probeL, r));
              // Never draw interior shared-wall dimensions on top of room furniture unless that specific wall is selected
              if (rightIn && leftIn && !isWallSelected) return null;

              const dir = rightIn && !leftIn ? -1 : 1;
              const tHalf = (wall.thickness || 0.18) * 0.5;
              const offsetDist = tHalf + Math.max(0.52, 22 * px);

              return renderDimensionSegment({
                keyId: `dim-${wall.id}`,
                ax: wall.a.x,
                ay: wall.a.y,
                bx: wall.b.x,
                by: wall.b.y,
                nx: n.x,
                ny: n.y,
                dir,
                offsetDist,
                gapDist: tHalf + 0.12,
                label: formatLength(len, unit),
                accent: isWallSelected || isRoomWall,
                hideTextIfSmall: !isWallSelected && !isRoomWall,
              });
            })}

            {/* Tier-2 Overall Building Dimensions (Top width + Right depth) */}
            {planExtents && (() => {
              const tier1 = 0.09 + Math.max(0.52, 22 * px);
              const tier2 = tier1 + Math.max(0.56, 24 * px);
              return (
                <>
                  {renderDimensionSegment({
                    keyId: 'dim-overall-w',
                    ax: planExtents.minX,
                    ay: planExtents.minY,
                    bx: planExtents.maxX,
                    by: planExtents.minY,
                    nx: 0,
                    ny: -1,
                    dir: 1,
                    offsetDist: tier2,
                    gapDist: tier1 + 0.14,
                    label: formatLength(planExtents.width, unit),
                    accent: false,
                    hideTextIfSmall: false,
                  })}
                  {renderDimensionSegment({
                    keyId: 'dim-overall-h',
                    ax: planExtents.maxX,
                    ay: planExtents.minY,
                    bx: planExtents.maxX,
                    by: planExtents.maxY,
                    nx: 1,
                    ny: 0,
                    dir: 1,
                    offsetDist: tier2,
                    gapDist: tier1 + 0.14,
                    label: formatLength(planExtents.height, unit),
                    accent: false,
                    hideTextIfSmall: false,
                  })}
                </>
              );
            })()}
          </g>
        )}

        {/* Contextual Jamb Setback Dimensions for Selected or Previewed Opening */}
        {activeOpeningForSetback?.wall && (() => {
          const { opening, wall } = activeOpeningForSetback;
          const len = wallLength(wall);
          if (len < 0.4) return null;
          const ux = (wall.b.x - wall.a.x) / len;
          const uy = (wall.b.y - wall.a.y) / len;
          const n = wallNormal(wall);
          const leftEnd = Math.max(0, opening.offset - opening.width * 0.5);
          const rightStart = Math.min(len, opening.offset + opening.width * 0.5);
          const rightRem = Math.max(0, len - rightStart);
          const tHalf = (wall.thickness || 0.18) * 0.5;
          const setbackOff = tHalf + Math.max(0.32, 16 * px);
          return (
            <g pointerEvents="none">
              {leftEnd >= 0.12 && renderDimensionSegment({
                keyId: 'op-setback-l',
                ax: wall.a.x,
                ay: wall.a.y,
                bx: wall.a.x + ux * leftEnd,
                by: wall.a.y + uy * leftEnd,
                nx: n.x,
                ny: n.y,
                dir: -1,
                offsetDist: setbackOff,
                gapDist: tHalf + 0.06,
                label: formatLength(leftEnd, unit),
                accent: true,
                hideTextIfSmall: false,
              })}
              {rightRem >= 0.12 && renderDimensionSegment({
                keyId: 'op-setback-r',
                ax: wall.a.x + ux * rightStart,
                ay: wall.a.y + uy * rightStart,
                bx: wall.b.x,
                by: wall.b.y,
                nx: n.x,
                ny: n.y,
                dir: -1,
                offsetDist: setbackOff,
                gapDist: tHalf + 0.06,
                label: formatLength(rightRem, unit),
                accent: true,
                hideTextIfSmall: false,
              })}
            </g>
          );
        })()}

        {/* Selected Wall Endpoint Drag Handles (expanded 15px invisible hit target) */}
        {tool === 'select' && selectedWall && (
          <g>
            {(['a', 'b']).map((endKey) => {
              const pt = selectedWall[endKey];
              return (
                <g key={`handle-${selectedWall.id}-${endKey}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={15 * px}
                    fill="transparent"
                    onPointerDown={(e) => startElementGesture(e, 'wall-endpoint', {
                      wallId: selectedWall.id,
                      endKey,
                      selectTarget: { type: 'wall', id: selectedWall.id },
                    })}
                    style={{ cursor: 'pointer' }}
                  />
                  <circle
                    data-testid={`wall-handle-${endKey}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={6.5 * px}
                    fill="#FFFFFF"
                    stroke={colors.selectAccent}
                    strokeWidth={2.2 * px}
                    onPointerDown={(e) => startElementGesture(e, 'wall-endpoint', {
                      wallId: selectedWall.id,
                      endKey,
                      selectTarget: { type: 'wall', id: selectedWall.id },
                    })}
                    style={{ cursor: 'pointer' }}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Selected Furniture Rotation Handle (expanded hit target + rotate cue) */}
        {tool === 'select' && selectedFurn && (
          <g transform={`translate(${selectedFurn.x} ${selectedFurn.y}) rotate(${-selectedFurn.rotation})`}>
            <line
              x1={0}
              y1={-selectedFurn.depth / 2 - 4 * px}
              x2={0}
              y2={-selectedFurn.depth / 2 - 20 * px}
              stroke={colors.selectAccent}
              strokeWidth={1.5 * px}
              pointerEvents="none"
            />
            <circle
              cx={0}
              cy={-selectedFurn.depth / 2 - 26 * px}
              r={15 * px}
              fill="transparent"
              onPointerDown={(e) => startElementGesture(e, 'furniture-rotate', {
                furnitureId: selectedFurn.id,
                selectTarget: { type: 'furniture', id: selectedFurn.id },
              })}
              style={{ cursor: 'grab' }}
            />
            <circle
              data-testid="furniture-rotate-handle"
              cx={0}
              cy={-selectedFurn.depth / 2 - 26 * px}
              r={8 * px}
              fill="#FFFFFF"
              stroke={colors.selectAccent}
              strokeWidth={2 * px}
              onPointerDown={(e) => startElementGesture(e, 'furniture-rotate', {
                furnitureId: selectedFurn.id,
                selectTarget: { type: 'furniture', id: selectedFurn.id },
              })}
              style={{ cursor: 'grab' }}
            />
            <path
              d={`M ${-3.2 * px} ${-selectedFurn.depth / 2 - 26 * px} A ${3.2 * px} ${3.2 * px} 0 1 1 ${2.5 * px} ${-selectedFurn.depth / 2 - 23.6 * px}`}
              fill="none"
              stroke={colors.selectAccent}
              strokeWidth={1.3 * px}
              strokeLinecap="round"
              pointerEvents="none"
            />
          </g>
        )}

        {/* Smart Snap Alignment Guides */}
        {snapGuides.length > 0 && (
          <g pointerEvents="none">
            {snapGuides.map((g, i) => (
              <line
                key={`guide-${i}`}
                x1={g.from.x}
                y1={g.from.y}
                x2={g.to.x}
                y2={g.to.y}
                stroke={colors.snapAccent}
                strokeWidth={1.2 * px}
                strokeDasharray={`${5 * px} ${4 * px}`}
              />
            ))}
          </g>
        )}

        {snapMarker && (
          <g pointerEvents="none">
            <circle
              cx={snapMarker.x}
              cy={snapMarker.y}
              r={6 * px}
              fill="none"
              stroke={colors.snapAccent}
              strokeWidth={1.8 * px}
            />
            <circle cx={snapMarker.x} cy={snapMarker.y} r={2.2 * px} fill={colors.snapAccent} />
          </g>
        )}

        {/* Live Drag HUD (wall endpoint length/angle, wall segment delta, furniture angle) */}
        {dragHud && (() => {
          const badgeW = Math.max(54 * px, (dragHud.label.length * 6.8 + 16) * px);
          const badgeH = 22 * px;
          const bx = clamp(dragHud.x + 12 * px, viewBox.x + 8 * px, viewBox.x + viewBox.w - badgeW - 8 * px);
          const by = clamp(dragHud.y - 28 * px, viewBox.y + 8 * px, viewBox.y + viewBox.h - badgeH - 8 * px);
          return (
            <g pointerEvents="none" transform={`translate(${bx} ${by})`}>
              <rect
                x={0}
                y={0}
                width={badgeW}
                height={badgeH}
                rx={6 * px}
                fill={colors.hudBg}
                stroke={dragHud.snapped ? colors.snapAccent : colors.hudBorder}
                strokeWidth={1.1 * px}
              />
              <text
                x={badgeW / 2}
                y={badgeH * 0.52}
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
                fontSize={10.5 * px}
                fontWeight="600"
                fill={colors.hudText}
              >
                {dragHud.label}
              </text>
            </g>
          );
        })()}

        {/* Tool Live Previews */}
        {tool === 'room' && roomPreview && (() => {
          const x = Math.min(roomPreview.start.x, roomPreview.current.x);
          const y = Math.min(roomPreview.start.y, roomPreview.current.y);
          const w = Math.abs(roomPreview.current.x - roomPreview.start.x);
          const h = Math.abs(roomPreview.current.y - roomPreview.start.y);
          const area = w * h;
          const label = `${formatLength(w, unit)} × ${formatLength(h, unit)} · ${formatArea(area, unit)}`;
          const badgeW = Math.max(92 * px, (label.length * 7.0 + 18) * px);
          const badgeH = 24 * px;
          const bx = clamp(roomPreview.current.x + 12 * px, viewBox.x + 8 * px, viewBox.x + viewBox.w - badgeW - 8 * px);
          const by = clamp(roomPreview.current.y - 30 * px, viewBox.y + 8 * px, viewBox.y + viewBox.h - badgeH - 8 * px);

          return (
            <g pointerEvents="none">
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill={colors.selectAccent}
                fillOpacity={0.14}
                stroke={colors.selectAccent}
                strokeWidth={Math.max(plan?.settings?.wallThickness ?? 0.18, 2 * px)}
                strokeOpacity={0.65}
              />
              {w >= 0.1 && h >= 0.1 && (
                <g transform={`translate(${bx} ${by})`}>
                  <rect
                    x={0}
                    y={0}
                    width={badgeW}
                    height={badgeH}
                    rx={6 * px}
                    fill={colors.hudBg}
                    stroke={colors.hudBorder}
                    strokeWidth={1 * px}
                  />
                  <text
                    x={badgeW / 2}
                    y={badgeH * 0.52}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontFamily="'JetBrains Mono', ui-monospace, monospace"
                    fontSize={11 * px}
                    fontWeight="600"
                    fill={colors.hudText}
                  >
                    {label}
                  </text>
                </g>
              )}
            </g>
          );
        })()}

        {tool === 'wall' && !wallChainStart && wallCursor && (
          <g pointerEvents="none">
            <circle cx={wallCursor.x} cy={wallCursor.y} r={4.5 * px} fill={colors.selectAccent} fillOpacity={0.85} />
          </g>
        )}

        {tool === 'wall' && wallChainStart && wallCursor && (() => {
          const len = dist(wallChainStart, wallCursor);
          const deg = Math.round((((Math.atan2(wallCursor.y - wallChainStart.y, wallCursor.x - wallChainStart.x) * 180) / Math.PI) + 360) % 360);
          const label = `${formatLength(len, unit)} · ${deg}°`;
          const badgeW = Math.max(76 * px, (label.length * 7.0 + 18) * px);
          const badgeH = 24 * px;
          const bx = clamp(wallCursor.x + 12 * px, viewBox.x + 8 * px, viewBox.x + viewBox.w - badgeW - 8 * px);
          const by = clamp(wallCursor.y - 30 * px, viewBox.y + 8 * px, viewBox.y + viewBox.h - badgeH - 8 * px);
          return (
            <g pointerEvents="none">
              <line
                x1={wallChainStart.x}
                y1={wallChainStart.y}
                x2={wallCursor.x}
                y2={wallCursor.y}
                stroke={colors.selectAccent}
                strokeWidth={plan?.settings?.wallThickness ?? 0.18}
                strokeOpacity={0.65}
                strokeLinecap="square"
              />
              <circle cx={wallChainStart.x} cy={wallChainStart.y} r={5 * px} fill={colors.selectAccent} />
              <circle cx={wallCursor.x} cy={wallCursor.y} r={5 * px} fill={colors.selectAccent} />
              {len > 0.05 && (
                <g transform={`translate(${bx} ${by})`}>
                  <rect
                    x={0}
                    y={0}
                    width={badgeW}
                    height={badgeH}
                    rx={6 * px}
                    fill={colors.hudBg}
                    stroke={colors.hudBorder}
                    strokeWidth={1 * px}
                  />
                  <text
                    x={badgeW / 2}
                    y={badgeH * 0.52}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontFamily="'JetBrains Mono', ui-monospace, monospace"
                    fontSize={11 * px}
                    fontWeight="600"
                    fill={colors.hudText}
                  >
                    {label}
                  </text>
                </g>
              )}
            </g>
          );
        })()}

        {(tool === 'door' || tool === 'window') && openingPreview && (
          <g pointerEvents="none" opacity={0.82}>
            <OpeningGlyph
              opening={{
                id: 'preview',
                kind: openingPreview.kind,
                style: openingPreview.style,
                offset: openingPreview.offset,
                width: openingPreview.width,
                swingSide: openingPreview.swingSide ?? 1,
                hingeSide: 1,
              }}
              wall={openingPreview.wall}
              colors={colors}
              selected
              px={px}
            />
          </g>
        )}

        {tool === 'furniture' && furnGhostCat && furnPreviewPt && (
          <g
            pointerEvents="none"
            opacity={0.74}
            transform={`translate(${furnPreviewPt.x} ${furnPreviewPt.y}) rotate(${-furnPreviewRot})`}
          >
            <FurnitureSymbol2D
              item={{
                type: furnGhostCat.type,
                width: furnGhostCat.width,
                depth: furnGhostCat.depth,
                color: furnGhostCat.defaultColor,
              }}
              selected
              theme={theme}
              px={px}
            />
          </g>
        )}
      </svg>

      {/* Non-blocking Empty Canvas Prompt (auto-hides when drawing tools are active) */}
      {isEmptyFloor && tool === 'select' && (
        <div className="empty-canvas-prompt" data-testid="empty-canvas-prompt">
          <div className="empty-canvas-card">
            <h3 className="empty-canvas-title">
              {lowerFloor?.walls?.length ? 'Upper Floor Canvas' : 'Start Your Floor Plan'}
            </h3>
            <p className="empty-canvas-desc">
              {lowerFloor?.walls?.length
                ? 'Trace over the ghosted floor below with Room (R) or Wall (W).'
                : 'Drag a rectangular room or sketch connected walls to build in 2D and 3D.'}
            </p>
            <div className="empty-canvas-actions">
              {lowerFloor?.walls?.length > 0 && onCopyFromLowerFloor ? (
                <button
                  type="button"
                  className="empty-canvas-cta is-primary"
                  data-testid="copy-lower-walls-btn"
                  onClick={onCopyFromLowerFloor}
                >
                  <CopyIcon size={14} />
                  <span>Copy Walls Below</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="empty-canvas-cta is-primary"
                  onClick={() => onSetTool?.('room')}
                >
                  <RoomIcon size={14} />
                  <span>Draw Room (R)</span>
                </button>
              )}
              <button
                type="button"
                className="empty-canvas-cta"
                onClick={() => onSetTool?.(lowerFloor?.walls?.length ? 'room' : 'wall')}
              >
                {lowerFloor?.walls?.length ? <RoomIcon size={14} /> : <WallIcon size={14} />}
                <span>{lowerFloor?.walls?.length ? 'Draw Room (R)' : 'Wall (W)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contextual On-Canvas Quick Action Bar (only when Inspector is closed so desktop/split stay uncluttered) */}
      {(() => {
        const showSelectionBar = !inspectorOpen && !modalOpen && tool === 'select' && !dragHud && Boolean(selectedFurn || selectedOpening || selectedWall);
        const hideZoomForMobileBar = showSelectionBar && viewport.width < 520;
        return (
          <>
            {showSelectionBar && (
              <div
                className="canvas-selection-bar"
                data-testid="canvas-selection-bar"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {selectedFurn && (
                  <>
                    <span className="canvas-sel-name">{selectedFurn.name || 'Item'}</span>
                    <span className="canvas-sel-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="canvas-sel-btn"
                      data-testid="quick-rotate-90"
                      title="Rotate 90° (])"
                      onClick={() => {
                        const nextRot = ((selectedFurn.rotation || 0) + 90) % 360;
                        commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { rotation: nextRot }));
                      }}
                    >
                      <RotateIcon size={13} />
                      <span>90°</span>
                    </button>
                    <button
                      type="button"
                      className="canvas-sel-btn canvas-sel-icon"
                      data-testid="quick-duplicate"
                      title="Duplicate Item"
                      aria-label="Duplicate Item"
                      onClick={() => {
                        const dupId = createId('furn');
                        commitFloor((fl) => addFurniture(fl, {
                          ...selectedFurn,
                          id: dupId,
                          x: selectedFurn.x + 0.4,
                          y: selectedFurn.y + 0.4,
                        }));
                        onSelect?.({ type: 'furniture', id: dupId });
                      }}
                    >
                      <CopyIcon size={13} />
                    </button>
                    <span className="canvas-sel-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="canvas-sel-btn canvas-sel-icon is-danger"
                      data-testid="quick-delete"
                      title="Delete (Del)"
                      aria-label="Delete Item"
                      onClick={() => {
                        commitFloor((fl) => deleteFurniture(fl, selectedFurn.id));
                        onSelect?.(null);
                      }}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </>
                )}

                {selectedOpening && (
                  <>
                    <span className="canvas-sel-name">
                      {selectedOpening.kind === 'window' ? 'Window' : 'Door'}
                    </span>
                    <span className="canvas-sel-meta tabular-nums">{formatLength(selectedOpening.width, unit)}</span>
                    {selectedOpening.kind === 'door' && selectedOpening.style !== 'archway' && selectedOpening.style !== 'sliding-door' && (
                      <>
                        <span className="canvas-sel-sep" aria-hidden="true" />
                        <button
                          type="button"
                          className="canvas-sel-btn"
                          data-testid="quick-flip-swing"
                          title="Flip Swing Direction (or Double-click Door)"
                          onClick={() => commitFloor((fl) => updateOpening(fl, selectedOpening.id, {
                            swingSide: selectedOpening.swingSide === -1 ? 1 : -1,
                          }))}
                        >
                          <FlipIcon size={13} />
                          <span>Swing</span>
                        </button>
                        {selectedOpening.style !== 'double-door' && (
                          <button
                            type="button"
                            className="canvas-sel-btn"
                            data-testid="quick-flip-hinge"
                            title="Flip Hinge Side"
                            onClick={() => commitFloor((fl) => updateOpening(fl, selectedOpening.id, {
                              hingeSide: selectedOpening.hingeSide === -1 ? 1 : -1,
                            }))}
                          >
                            <span>Hinge</span>
                          </button>
                        )}
                      </>
                    )}
                    <span className="canvas-sel-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="canvas-sel-btn canvas-sel-icon is-danger"
                      data-testid="quick-delete"
                      title="Delete (Del)"
                      aria-label="Delete Opening"
                      onClick={() => {
                        commitFloor((fl) => deleteOpening(fl, selectedOpening.id));
                        onSelect?.(null);
                      }}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </>
                )}

                {selectedWall && (
                  <>
                    <span className="canvas-sel-name">Wall</span>
                    <span className="canvas-sel-meta tabular-nums">{formatLength(wallLength(selectedWall), unit)}</span>
                    <span className="canvas-sel-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="canvas-sel-btn"
                      data-testid="quick-split-wall"
                      disabled={wallLength(selectedWall) < 0.3}
                      title="Split Wall at Midpoint"
                      onClick={() => {
                        const mid = {
                          x: (selectedWall.a.x + selectedWall.b.x) * 0.5,
                          y: (selectedWall.a.y + selectedWall.b.y) * 0.5,
                        };
                        commitFloor((fl) => splitWallAtPoint(fl, selectedWall.id, mid));
                      }}
                    >
                      <span>Split</span>
                    </button>
                    <span className="canvas-sel-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="canvas-sel-btn canvas-sel-icon is-danger"
                      data-testid="quick-delete"
                      title="Delete Wall (Del)"
                      aria-label="Delete Wall"
                      onClick={() => {
                        commitFloor((fl) => deleteWall(fl, selectedWall.id));
                        onSelect?.(null);
                      }}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Active tool instruction chip (bottom-center, clears top toasts & drawer) */}
            {tool !== 'select' && (
              <div className="editor-tool-hint" role="status">
                {tool === 'room' && 'Drag to draw room · Esc to cancel'}
                {tool === 'wall' && (wallChainStart ? 'Click next corner · Enter / Esc to finish' : 'Click to start wall · Esc to cancel')}
                {tool === 'door' && 'Click a wall to place door · Esc to finish'}
                {tool === 'window' && 'Click a wall to place window · Esc to finish'}
                {tool === 'furniture' && `Click to place ${furnGhostCat?.label || 'item'} · Right-click or [ ] to rotate · Esc to finish`}
              </div>
            )}

            {/* Architectural Graphic Scale Bar */}
            <div className="editor-scale-bar" aria-hidden="true">
              <span className="editor-scale-label tabular-nums">{scaleBar.label}</span>
              <div className="editor-scale-track" style={{ width: scaleBar.widthPx }} />
            </div>

            {/* Zoom Controls Pill (tucked away on mobile when selection bar occupies the bottom slot) */}
            {!hideZoomForMobileBar && (
              <div className="editor-zoom-pill">
                <button
                  type="button"
                  className="zoom-pill-btn"
                  data-testid="zoom-out"
                  aria-label="Zoom out"
                  title="Zoom out"
                  onClick={() => zoomBy(1 / 1.2)}
                >
                  <MinusIcon size={14} />
                </button>
                <span className="zoom-pill-readout tabular-nums">
                  {Math.round((camera.zoom / 50) * 100)}%
                </span>
                <button
                  type="button"
                  className="zoom-pill-btn"
                  data-testid="zoom-in"
                  aria-label="Zoom in"
                  title="Zoom in"
                  onClick={() => zoomBy(1.2)}
                >
                  <PlusIcon size={14} />
                </button>
                <span className="zoom-pill-sep" aria-hidden="true" />
                <button
                  type="button"
                  className="zoom-pill-btn"
                  data-testid="zoom-fit"
                  aria-label="Fit plan to view"
                  title="Fit plan to view"
                  onClick={handleFit}
                >
                  <FitIcon size={14} />
                </button>
              </div>
            )}
          </>
        );
      })()}
    </div>
  );
}

export default Editor2D;
