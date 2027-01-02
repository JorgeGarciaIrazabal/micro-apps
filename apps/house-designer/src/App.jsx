import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createId } from './core/schema.js';
import { clampOpeningOffset, wallLength } from './core/geometry.js';
import {
  addFloor,
  addFurniture,
  copyExteriorWallsFromFloor,
  deleteFurniture,
  deleteOpening,
  deleteRoomWalls,
  deleteWall,
  moveFurniture,
  moveOpening,
  moveWallSegment,
  setActiveFloor,
  updateFloorInPlan,
  updateSettings,
} from './core/mutations.js';
import { usePlanStore } from './state/usePlanStore.js';
import { downloadFloorplanJson, downloadPng, downloadSvg } from './lib/exportPlan.js';
import { TopBar } from './components/TopBar.jsx';
import { ToolDock } from './components/ToolDock.jsx';
import { FurnitureDrawer } from './components/FurnitureDrawer.jsx';
import { Editor2D } from './components/Editor2D.jsx';
import { Editor3D } from './components/Editor3D.jsx';
import { InspectorPanel } from './components/InspectorPanel.jsx';
import { HelpModal, TemplatesModal } from './components/Modals.jsx';
import { CloseIcon } from './components/Icons.jsx';

function isEditableElement(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

export function App() {
  const {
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
    toggleTheme,
    canUndo,
    canRedo,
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
    clearStorageWarning,
  } = usePlanStore();

  const [viewportWidth, setViewportWidth] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth : 1280
  ));
  const isMobile = viewportWidth < 768;
  const isDesktop = viewportWidth >= 1024;

  const [inspectorOpen, setInspectorOpen] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  ));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [focusRoomReq, setFocusRoomReq] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [splitRatio, setSplitRatio] = useState(0.52);
  const [toast, setToast] = useState(null);

  const [viewOptions3D, setViewOptions3D] = useState({
    cutaway: false,
    showRoof: false,
    showAllFloors: true,
    lighting: 'daylight',
  });

  const stageRef = useRef(null);
  const toastTimerRef = useRef(null);
  const prevViewportWidthRef = useRef(viewportWidth);

  const showToast = useCallback((message, kind = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, kind });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4200);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    if (storageWarning) {
      showToast(storageWarning, 'error');
      clearStorageWarning?.();
    }
  }, [storageWarning, showToast, clearStorageWarning]);

  // Track responsive viewport width, adapt Split -> 2D on mobile, and auto-collapse desktop inspector below 1024px
  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth;
      const prevW = prevViewportWidthRef.current;
      prevViewportWidthRef.current = w;
      setViewportWidth(w);
      if (w < 768 && viewMode === 'split') {
        setViewMode('2d');
      }
      if (prevW >= 1024 && w < 1024) {
        setInspectorOpen(false);
      } else if (prevW < 1024 && w >= 1024) {
        setInspectorOpen(true);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [viewMode, setViewMode]);

  const effectiveViewMode = isMobile && viewMode === 'split' ? '2d' : viewMode;

  // Validate selection exists on active floor so inspector never references deleted elements
  const validSelection = useMemo(() => {
    if (!selection || !activeFloor) return null;
    if (selection.type === 'wall') {
      return (activeFloor.walls || []).some((w) => w.id === selection.id) ? selection : null;
    }
    if (selection.type === 'room') {
      return detectedRooms.some((r) => r.id === selection.id) ? selection : null;
    }
    if (selection.type === 'opening') {
      return (activeFloor.openings || []).some((o) => o.id === selection.id) ? selection : null;
    }
    if (selection.type === 'furniture') {
      return (activeFloor.furniture || []).some((f) => f.id === selection.id) ? selection : null;
    }
    return null;
  }, [selection, activeFloor, detectedRooms]);

  const handleSelect = useCallback((nextSel) => {
    if (!nextSel) {
      setSelection(null);
      return;
    }
    if (nextSel.floorId && activeFloor && nextSel.floorId !== activeFloor.id) {
      updateTransient((prev) => setActiveFloor(prev, nextSel.floorId));
    }
    setSelection({ type: nextSel.type, id: nextSel.id });
  }, [activeFloor, setSelection, updateTransient]);

  const handleChangeViewMode = useCallback((nextMode) => {
    setViewMode(nextMode);
    if (nextMode === '2d' || nextMode === 'split') {
      setFitTrigger((n) => n + 1);
    }
    if (nextMode === '3d') {
      setDrawerOpen(false);
      if (tool === 'furniture') {
        setTool('select');
      }
    }
  }, [setViewMode, tool, setTool]);

  const handleSelectTool = useCallback((nextTool) => {
    setTool(nextTool);
    if (nextTool !== 'furniture' && !isDesktop) {
      setDrawerOpen(false);
    }
  }, [setTool, isDesktop]);

  const handleToggleDrawer = useCallback(() => {
    setDrawerOpen((prev) => {
      const next = !prev;
      if (!next && tool === 'furniture') {
        setTool('select');
      }
      return next;
    });
  }, [tool, setTool]);

  const handleSelectFurnitureType = useCallback((furnitureType) => {
    setToolOptions({ furnitureType });
    setTool('furniture');
    if (!isDesktop) {
      setDrawerOpen(false);
    }
  }, [setToolOptions, setTool, isDesktop]);

  const handlePlaceAtCenter = useCallback((item) => {
    if (!activeFloor || !item) return;
    let targetPt = { x: 6, y: 4 };

    const selRoom = validSelection?.type === 'room'
      ? detectedRooms.find((r) => r.id === validSelection.id)
      : null;

    if (selRoom) {
      targetPt = selRoom.interiorPoint || selRoom.centroid;
    } else if (detectedRooms.length > 0) {
      const largest = [...detectedRooms].sort((a, b) => (b.area || 0) - (a.area || 0))[0];
      targetPt = largest.interiorPoint || largest.centroid;
    } else if ((activeFloor.walls || []).length > 0) {
      let sx = 0;
      let sy = 0;
      let count = 0;
      for (const w of activeFloor.walls) {
        sx += w.a.x + w.b.x;
        sy += w.a.y + w.b.y;
        count += 2;
      }
      if (count > 0) targetPt = { x: sx / count, y: sy / count };
    }

    const newId = createId('furn');
    commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => addFurniture(fl, {
      id: newId,
      type: item.type,
      name: item.label,
      x: targetPt.x,
      y: targetPt.y,
      width: item.width,
      depth: item.depth,
      height: item.height,
      elevation: item.elevation,
      rotation: 0,
      color: item.defaultColor,
    })));
    setSelection({ type: 'furniture', id: newId });
    setTool('select');
    if (!isDesktop) {
      setDrawerOpen(false);
    }
    showToast(`Added ${item.label}`, 'success');
  }, [activeFloor, validSelection, detectedRooms, commit, setSelection, setTool, isDesktop, showToast]);

  const handleDeleteSelection = useCallback(() => {
    if (!validSelection || !activeFloor) return;
    const { type, id } = validSelection;
    if (type === 'wall') {
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => deleteWall(fl, id)));
    } else if (type === 'opening') {
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => deleteOpening(fl, id)));
    } else if (type === 'furniture') {
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => deleteFurniture(fl, id)));
    } else if (type === 'room') {
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => deleteRoomWalls(fl, id)));
    }
    setSelection(null);
  }, [validSelection, activeFloor, commit, setSelection]);

  const handleNudgeSelection = useCallback((dx, dy) => {
    if (!validSelection || !activeFloor) return;
    const { type, id } = validSelection;

    if (type === 'furniture') {
      const item = (activeFloor.furniture || []).find((f) => f.id === id);
      if (!item) return;
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => moveFurniture(fl, id, {
        x: item.x + dx,
        y: item.y + dy,
      })));
      return;
    }

    if (type === 'wall') {
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => moveWallSegment(fl, id, { dx, dy })));
      return;
    }

    if (type === 'opening') {
      const op = (activeFloor.openings || []).find((o) => o.id === id);
      const host = op ? (activeFloor.walls || []).find((w) => w.id === op.wallId) : null;
      if (!op || !host) return;
      const len = wallLength(host);
      if (len < 0.3) return;
      const ux = (host.b.x - host.a.x) / len;
      const uy = (host.b.y - host.a.y) / len;
      const projDelta = dx * ux + dy * uy;
      const delta = Math.abs(projDelta) > 1e-4 ? projDelta : (dx !== 0 ? dx : dy);
      const clamped = clampOpeningOffset(len, op.width, op.offset + delta);
      commit((prev) => updateFloorInPlan(prev, activeFloor.id, (fl) => moveOpening(fl, id, {
        wallId: op.wallId,
        offset: clamped.offset,
      })));
    }
  }, [validSelection, activeFloor, commit]);

  // Global keyboard shortcuts with strict input-focus guard
  useEffect(() => {
    const onKeyDown = (e) => {
      if (templatesOpen || helpOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setTemplatesOpen(false);
          setHelpOpen(false);
        }
        return;
      }

      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if (mod || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'v') {
        e.preventDefault();
        handleSelectTool('select');
      } else if (key === 'r') {
        e.preventDefault();
        handleSelectTool('room');
      } else if (key === 'w') {
        e.preventDefault();
        handleSelectTool('wall');
      } else if (key === 'd') {
        e.preventDefault();
        handleSelectTool('door');
      } else if (key === 'n') {
        e.preventDefault();
        handleSelectTool('window');
      } else if (key === 'f') {
        e.preventDefault();
        handleToggleDrawer();
      } else if (e.key === '?') {
        e.preventDefault();
        setHelpOpen(true);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (validSelection) {
          e.preventDefault();
          handleDeleteSelection();
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (validSelection && validSelection.type !== 'room') {
          e.preventDefault();
          const step = e.shiftKey ? 0.25 : 0.05;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          handleNudgeSelection(dx, dy);
        }
      } else if (e.key === 'Escape') {
        if (drawerOpen) {
          setDrawerOpen(false);
        }
        if (effectiveViewMode === '3d') {
          if (tool !== 'select') setTool('select');
          else setSelection(null);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    undo,
    redo,
    templatesOpen,
    helpOpen,
    handleSelectTool,
    handleToggleDrawer,
    validSelection,
    handleDeleteSelection,
    handleNudgeSelection,
    drawerOpen,
    effectiveViewMode,
    tool,
    setTool,
    setSelection,
  ]);

  const handleImportFile = useCallback(async (file) => {
    try {
      const text = await file.text();
      const loaded = importPlanJson(text);
      setFitTrigger((n) => n + 1);
      showToast(`Imported "${loaded.name}"`, 'success');
    } catch (err) {
      showToast(err?.message || 'Could not import floor plan file.', 'error');
    }
  }, [importPlanJson, showToast]);

  const handleExportJson = useCallback(() => {
    try {
      const filename = downloadFloorplanJson(plan);
      showToast(`Exported ${filename}`, 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to export JSON.', 'error');
    }
  }, [plan, showToast]);

  const handleExportSvg = useCallback(() => {
    try {
      downloadSvg(plan, activeFloor, detectedRooms, theme);
      showToast('Exported 2D SVG floor plan', 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to export SVG.', 'error');
    }
  }, [plan, activeFloor, detectedRooms, theme, showToast]);

  const handleExportPng = useCallback(async () => {
    try {
      const filename = await downloadPng(plan, activeFloor, detectedRooms, theme, 2);
      showToast(`Exported ${filename}`, 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to export PNG.', 'error');
    }
  }, [plan, activeFloor, detectedRooms, theme, showToast]);

  const handleStartSplitDrag = useCallback((e) => {
    e.preventDefault();
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const onMove = (ev) => {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = (ev.clientX - rect.left) / rect.width;
      setSplitRatio(Math.max(0.25, Math.min(0.75, ratio)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, []);

  const handleAddFloor = useCallback(() => {
    setSelection(null);
    commit((prev) => addFloor(prev));
    showToast('Added new floor level', 'success');
  }, [commit, setSelection, showToast]);

  const handleCopyFromLowerFloor = useCallback(() => {
    if (!activeFloor || !lowerFloor) return;
    commit((prev) => copyExteriorWallsFromFloor(prev, activeFloor.id, lowerFloor.id));
    setFitTrigger((n) => n + 1);
    showToast(`Copied exterior walls from ${lowerFloor.name}`, 'success');
  }, [activeFloor, lowerFloor, commit, showToast]);

  const unit = plan?.settings?.unit || 'm';

  return (
    <div className="studio-app" data-theme={theme}>
      <TopBar
        planName={plan.name}
        onRenamePlan={(name) => commit((prev) => ({ ...prev, name, updatedAt: new Date().toISOString() }))}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        viewMode={effectiveViewMode}
        onChangeViewMode={handleChangeViewMode}
        isMobile={isMobile}
        unit={unit}
        onToggleUnit={() => commit((prev) => updateSettings(prev, { unit: unit === 'ft' ? 'm' : 'ft' }))}
        totalArea={totalArea}
        theme={theme}
        onToggleTheme={toggleTheme}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((o) => !o)}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onNewBlank={() => {
          resetPlan('Untitled Floor Plan');
          setFitTrigger((n) => n + 1);
          showToast('Started new blank floor plan', 'info');
        }}
        onImportFile={handleImportFile}
        onExportJson={handleExportJson}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
      />

      <main className="studio-workspace">
        <ToolDock
          tool={tool}
          onSelectTool={handleSelectTool}
          toolOptions={toolOptions}
          onChangeToolOptions={setToolOptions}
          drawerOpen={drawerOpen}
          onToggleDrawer={handleToggleDrawer}
          floors={plan.floors}
          activeFloorId={activeFloor?.id}
          onSelectFloor={(floorId) => {
            setSelection(null);
            updateTransient((prev) => setActiveFloor(prev, floorId));
          }}
          onAddFloor={handleAddFloor}
          settings={plan.settings}
          onUpdateSettings={(patch) => commit((prev) => updateSettings(prev, patch))}
          isMobile={isMobile}
          viewMode={effectiveViewMode}
        />

        <FurnitureDrawer
          open={drawerOpen}
          onClose={() => {
            setDrawerOpen(false);
            if (tool === 'furniture') setTool('select');
          }}
          activeType={toolOptions?.furnitureType}
          isArmed={tool === 'furniture'}
          onSelectFurnitureType={handleSelectFurnitureType}
          onPlaceAtCenter={handlePlaceAtCenter}
          theme={theme}
          unit={unit}
        />

        <div className="canvas-stage" ref={stageRef}>
          {(effectiveViewMode === '2d' || effectiveViewMode === 'split') && (
            <div
              className="viewport-pane viewport-2d"
              style={effectiveViewMode === 'split' ? { width: `${splitRatio * 100}%` } : undefined}
            >
              <Editor2D
                plan={plan}
                activeFloor={activeFloor}
                lowerFloor={lowerFloor}
                detectedRooms={detectedRooms}
                selection={validSelection}
                onSelect={handleSelect}
                tool={tool}
                toolOptions={toolOptions}
                onSetTool={setTool}
                onCommit={commit}
                onBeginTx={beginTransaction}
                onTransient={updateTransient}
                onCommitTx={commitTransaction}
                theme={theme}
                unit={unit}
                focusRoomId={focusRoomReq?.id}
                focusRoomNonce={focusRoomReq?.nonce}
                fitTrigger={fitTrigger}
                modalOpen={templatesOpen || helpOpen}
                inspectorOpen={inspectorOpen}
                onCopyFromLowerFloor={lowerFloor ? handleCopyFromLowerFloor : null}
              />
            </div>
          )}

          {effectiveViewMode === 'split' && (
            <div
              className="split-divider"
              data-testid="split-divider"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize 2D and 3D views"
              onPointerDown={handleStartSplitDrag}
            >
              <span className="split-handle-grip" />
            </div>
          )}

          {(effectiveViewMode === '3d' || effectiveViewMode === 'split') && (
            <div
              className="viewport-pane viewport-3d"
              style={effectiveViewMode === 'split' ? { width: `${(1 - splitRatio) * 100}%` } : undefined}
            >
              <Editor3D
                plan={plan}
                activeFloorId={activeFloor?.id}
                detectedRoomsByFloor={detectedRoomsByFloor}
                selection={validSelection}
                onSelect={handleSelect}
                viewOptions={viewOptions3D}
                onChangeViewOptions={setViewOptions3D}
                onSwitchFloor={(floorId) => updateTransient((prev) => setActiveFloor(prev, floorId))}
                theme={theme}
              />
            </div>
          )}
        </div>

        <InspectorPanel
          open={inspectorOpen}
          onClose={() => setInspectorOpen(false)}
          plan={plan}
          activeFloor={activeFloor}
          detectedRooms={detectedRooms}
          selection={validSelection}
          onSelect={handleSelect}
          onFocusRoom={(roomId) => setFocusRoomReq({ id: roomId, nonce: Date.now() })}
          onStartRoomTool={() => setTool('room')}
          onAddFloor={handleAddFloor}
          onCopyFromLowerFloor={lowerFloor ? handleCopyFromLowerFloor : null}
          onCommit={commit}
          onBeginTx={beginTransaction}
          onTransient={updateTransient}
          onCommitTx={commitTransaction}
          onCancelTx={cancelTransaction}
          unit={unit}
        />

        {/* Tablet/mobile backdrop when drawer or inspector sheet is open */}
        {!isDesktop && (inspectorOpen || drawerOpen) && (
          <div
            className="sheet-backdrop"
            aria-hidden="true"
            onClick={() => {
              setInspectorOpen(false);
              setDrawerOpen(false);
            }}
          />
        )}
      </main>

      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelectTemplate={(templateId) => {
          const loaded = loadTemplate(templateId);
          setFitTrigger((n) => n + 1);
          showToast(`Loaded "${loaded.name}"`, 'success');
        }}
        unit={unit}
        theme={theme}
        currentPlanId={plan.id}
      />

      <HelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        unit={unit}
      />

      {toast && (
        <div
          className={`toast-banner toast-${toast.kind}`}
          data-testid="toast-banner"
          role={toast.kind === 'error' ? 'alert' : 'status'}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
