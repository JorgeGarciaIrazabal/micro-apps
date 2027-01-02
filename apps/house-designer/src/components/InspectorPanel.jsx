import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_WALL_HEIGHT,
  MAX_WALL_THICKNESS,
  MIN_WALL_HEIGHT,
  MIN_WALL_THICKNESS,
  convertDisplayToMeters,
  createId,
  formatArea,
  formatLength,
  metersToDisplay,
  round4,
} from '../core/schema.js';
import { wallLength } from '../core/geometry.js';
import { getStairMetrics, isStairType } from '../core/stairs.js';
import {
  addFurniture,
  deleteFurniture,
  deleteOpening,
  deleteRoomWalls,
  deleteWall,
  removeFloor,
  resizeWallLength,
  splitWallAtPoint,
  updateFloorInPlan,
  updateFurniture,
  updateOpening,
  updateRoomMeta,
  updateSettings,
  updateWall,
} from '../core/mutations.js';
import {
  DOOR_STYLES,
  FLOOR_MATERIALS,
  FURNITURE_COLORS,
  ROOM_CATEGORIES,
  WALL_COLORS,
  WINDOW_STYLES,
  getFloorMaterialInfo,
  getRoomCategoryInfo,
} from '../core/catalog.js';
import { CheckIcon, ChevronIcon, CloseIcon, CopyIcon, FlipIcon, PlusIcon, RotateIcon, TrashIcon } from './Icons.jsx';

function swatchCheckColor(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return '#FFFFFF';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#14181F' : '#FFFFFF';
}

const FRAME_COLORS = [
  { hex: '#2F3542', label: 'Charcoal Aluminum' },
  { hex: '#FFFFFF', label: 'Pure White' },
  { hex: '#64748B', label: 'Slate Grey' },
  { hex: '#8C6239', label: 'Warm Bronze Oak' },
  { hex: '#0F172A', label: 'Matte Black' },
];

const FURNITURE_COLOR_LABELS = {
  '#6B7A8F': 'Slate Blue',
  '#8C6239': 'Warm Walnut',
  '#D8D4CC': 'Oat Linen',
  '#4E5D6C': 'Steel Slate',
  '#B87D5B': 'Terracotta Tan',
  '#374151': 'Charcoal',
  '#6B7F6E': 'Sage Moss',
  '#F8FAFC': 'Soft White',
};

const REAL_FLOOR_MATERIALS = FLOOR_MATERIALS.filter((m) => m.id !== 'void');

function TxSlider({
  label,
  value,
  min,
  max,
  step = 0.01,
  displayValue,
  testId,
  action,
  onBeginTx,
  onTransient,
  onCommitTx,
}) {
  const activeRef = useRef(false);

  const finishTx = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    onCommitTx?.();
  }, [onCommitTx]);

  useEffect(() => () => {
    if (activeRef.current) {
      activeRef.current = false;
      onCommitTx?.();
    }
  }, [onCommitTx]);

  const startTx = () => {
    if (!activeRef.current) {
      activeRef.current = true;
      onBeginTx?.();
    }
  };

  const handlePointerDown = () => {
    startTx();
    const onWinUp = () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      finishTx();
    };
    window.addEventListener('pointerup', onWinUp, { once: true });
    window.addEventListener('pointercancel', onWinUp, { once: true });
  };

  return (
    <label className="insp-field">
      <div className="insp-field-head">
        <span className="insp-label">{label}</span>
        <span className="insp-field-right">
          {action}
          <span className="insp-value tabular-nums">{displayValue}</span>
        </span>
      </div>
      <input
        type="range"
        data-testid={testId}
        className="insp-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={handlePointerDown}
        onFocus={startTx}
        onChange={(e) => {
          if (!activeRef.current) startTx();
          onTransient?.(parseFloat(e.target.value));
        }}
        onPointerUp={finishTx}
        onBlur={finishTx}
      />
    </label>
  );
}

/**
 * Transaction-backed text input: keeps 2D canvas live-synced without trimming spaces
 * mid-typing or flooding undo history with per-keystroke commits.
 */
function TxTextInput({
  value,
  placeholder,
  testId,
  ariaLabel,
  onBeginTx,
  onTransient,
  onCommitTx,
  onCancelTx,
}) {
  const [draft, setDraft] = useState(value || '');
  const focusedRef = useRef(false);
  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value || '');
    }
  }, [value]);

  const finish = useCallback(() => {
    focusedRef.current = false;
    if (dirtyRef.current) {
      dirtyRef.current = false;
      onCommitTx?.();
    }
  }, [onCommitTx]);

  useEffect(() => () => {
    if (dirtyRef.current) {
      dirtyRef.current = false;
      onCommitTx?.();
    }
  }, [onCommitTx]);

  return (
    <input
      type="text"
      data-testid={testId}
      aria-label={ariaLabel}
      className="insp-input"
      placeholder={placeholder}
      value={draft}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        if (!dirtyRef.current) {
          dirtyRef.current = true;
          onBeginTx?.();
        }
        onTransient?.(next);
      }}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.stopPropagation();
          focusedRef.current = false;
          if (dirtyRef.current) {
            dirtyRef.current = false;
            onCancelTx?.();
          }
          setDraft(value || '');
          e.currentTarget.blur();
        }
      }}
    />
  );
}

/**
 * Figma-style compact numeric field with inline prefix (X/Y/W/D/H) & muted unit suffix.
 */
function CompactUnitField({
  prefix,
  ariaLabel,
  meters,
  unit,
  minMeters = 0.1,
  maxMeters = 100,
  stepMeters = 0.05,
  testId,
  onCommitMeters,
}) {
  const formatDraft = useCallback(
    (m) => {
      const val = metersToDisplay(m, unit);
      return Number.isFinite(val) ? val.toFixed(2) : '0.00';
    },
    [unit],
  );

  const [draft, setDraft] = useState(() => formatDraft(meters));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatDraft(meters));
    }
  }, [meters, focused, formatDraft]);

  const commitValue = () => {
    setFocused(false);
    const parsed = parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(formatDraft(meters));
      return;
    }
    const clampedMeters = round4(Math.max(minMeters, Math.min(maxMeters, convertDisplayToMeters(parsed, unit))));
    if (Math.abs(clampedMeters - meters) > 1e-4) {
      onCommitMeters?.(clampedMeters);
    }
    setDraft(formatDraft(clampedMeters));
  };

  return (
    <label className="compact-num-box" title={ariaLabel}>
      {prefix && <span className="compact-num-prefix">{prefix}</span>}
      <input
        type="number"
        data-testid={testId}
        aria-label={ariaLabel}
        className="compact-num-input tabular-nums"
        step={unit === 'ft' ? 0.1 : stepMeters}
        value={draft}
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitValue}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(formatDraft(meters));
            setFocused(false);
            e.currentTarget.blur();
          }
        }}
      />
      <span className="compact-num-unit">{unit === 'ft' ? 'ft' : 'm'}</span>
    </label>
  );
}

function CompactDegreeField({ degrees, testId, onCommitDegrees }) {
  const norm = Math.round(((degrees || 0) % 360 + 360) % 360);
  const [draft, setDraft] = useState(String(norm));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(norm));
  }, [norm, focused]);

  const commitVal = () => {
    setFocused(false);
    const parsed = parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(norm));
      return;
    }
    const next = Math.round(((parsed % 360) + 360) % 360);
    if (next !== norm) {
      onCommitDegrees?.(next);
    }
    setDraft(String(next));
  };

  return (
    <label className="compact-num-box" title="Rotation in degrees">
      <span className="compact-num-prefix">∠</span>
      <input
        type="number"
        data-testid={testId}
        aria-label="Rotation angle in degrees"
        className="compact-num-input tabular-nums"
        step={5}
        value={draft}
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitVal}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          else if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(String(norm));
            setFocused(false);
            e.currentTarget.blur();
          }
        }}
      />
      <span className="compact-num-unit">°</span>
    </label>
  );
}

export function InspectorPanel({
  open,
  onClose,
  plan,
  activeFloor,
  detectedRooms = [],
  selection,
  onSelect,
  onFocusRoom,
  onStartRoomTool,
  onAddFloor,
  onCopyFromLowerFloor,
  onCommit,
  onBeginTx,
  onTransient,
  onCommitTx,
  onCancelTx,
  unit = 'm',
}) {
  if (!open || !plan || !activeFloor) return null;

  const commitFloor = (updater) => {
    onCommit?.((prev) => updateFloorInPlan(prev, activeFloor.id, updater));
  };

  const transientFloor = (updater) => {
    onTransient?.((prev) => updateFloorInPlan(prev, activeFloor.id, updater));
  };

  const selectedWall = selection?.type === 'wall'
    ? (activeFloor.walls || []).find((w) => w.id === selection.id)
    : null;
  const selectedRoom = selection?.type === 'room'
    ? detectedRooms.find((r) => r.id === selection.id)
    : null;
  const selectedOpening = selection?.type === 'opening'
    ? (activeFloor.openings || []).find((o) => o.id === selection.id)
    : null;
  const selectedFurn = selection?.type === 'furniture'
    ? (activeFloor.furniture || []).find((f) => f.id === selection.id)
    : null;

  const floorArea = detectedRooms
    .filter((r) => r.floorMaterial !== 'void')
    .reduce((sum, r) => sum + (r.area || 0), 0);

  const floorIndex = Math.max(0, (plan.floors || []).findIndex((f) => f.id === activeFloor.id));
  const isMultiFloor = (plan.floors || []).length > 1;
  const hasSelection = Boolean(selectedWall || selectedRoom || selectedOpening || selectedFurn);

  const renderHeaderTitle = () => {
    if (selectedWall) return 'Wall';
    if (selectedRoom) return 'Room';
    if (selectedOpening) return selectedOpening.kind === 'window' ? 'Window' : 'Door';
    if (selectedFurn) return 'Furniture';
    return activeFloor.name;
  };

  const renderHeaderSubtitle = () => {
    if (hasSelection) {
      return isMultiFloor
        ? `${activeFloor.name} · EL +${formatLength(activeFloor.elevation || 0, unit)}`
        : activeFloor.name;
    }
    const roomLabel = `${detectedRooms.length} ${detectedRooms.length === 1 ? 'room' : 'rooms'}`;
    if (isMultiFloor) {
      return `${formatArea(floorArea, unit)} · ${roomLabel} · EL +${formatLength(activeFloor.elevation || 0, unit)}`;
    }
    return roomLabel;
  };

  return (
    <aside
      className="inspector-panel"
      data-testid="inspector-panel"
      aria-label="Properties Inspector"
    >
      <div className="insp-header">
        <div className="insp-header-text">
          <div className="insp-header-top">
            {hasSelection && (
              <button
                type="button"
                className="insp-back-btn"
                data-testid="inspector-back-btn"
                onClick={() => onSelect?.(null)}
                title="Back to Floor Overview"
              >
                <ChevronIcon size={12} direction="left" />
                <span>Overview</span>
              </button>
            )}
            <h2 className="insp-title">{renderHeaderTitle()}</h2>
          </div>
          <p className="insp-subtitle tabular-nums">{renderHeaderSubtitle()}</p>
        </div>
        <button
          type="button"
          className="icon-close-btn"
          data-testid="close-inspector-btn"
          onClick={onClose}
          aria-label="Close inspector"
          title="Close Inspector"
        >
          <CloseIcon size={15} />
        </button>
      </div>

      <div className="insp-body">
        {/* IDLE STATE — FLOOR OVERVIEW */}
        {!hasSelection && (
          <>
            <div className="insp-section">
              <div className="insp-section-head">
                <span className="insp-section-title">Rooms</span>
                {onStartRoomTool && (
                  <button
                    type="button"
                    className="insp-inline-action"
                    onClick={onStartRoomTool}
                    title="Draw a new rectangular room (R)"
                  >
                    <PlusIcon size={11} />
                    <span>Add Room</span>
                  </button>
                )}
              </div>
              {detectedRooms.length === 0 ? (
                <div className="insp-empty">
                  <div>
                    {floorIndex > 0
                      ? 'Trace the ghosted floor below or copy its exterior footprint to start this level.'
                      : 'Draw a Room (R) or close a wall loop to calculate room areas automatically.'}
                  </div>
                  {floorIndex > 0 && onCopyFromLowerFloor && (
                    <button
                      type="button"
                      className="insp-secondary-btn"
                      style={{ marginTop: 8, width: '100%' }}
                      onClick={onCopyFromLowerFloor}
                    >
                      <CopyIcon size={13} />
                      <span>Copy Footprint from Below</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="room-breakdown-list">
                  {detectedRooms.map((room) => {
                    const mat = getFloorMaterialInfo(room.floorMaterial);
                    const cat = getRoomCategoryInfo(room.category);
                    const dotColor = mat?.swatch || cat.fillLight;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        data-testid={`room-list-item-${room.id}`}
                        className="room-list-item"
                        onClick={() => {
                          onSelect?.({ type: 'room', id: room.id });
                          onFocusRoom?.(room.id);
                        }}
                      >
                        <span className="room-list-left">
                          <span
                            className="room-list-dot"
                            style={{ backgroundColor: dotColor }}
                            aria-hidden="true"
                          />
                          <span className="room-list-name">{room.name}</span>
                        </span>
                        <span className="room-list-area tabular-nums">
                          {formatArea(room.area, unit)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="insp-section">
              <div className="insp-section-title">Floor &amp; Wall Defaults</div>
              {isMultiFloor && (
                <TxTextInput
                  key={activeFloor.id}
                  testId="floor-name-input"
                  ariaLabel="Floor level name"
                  placeholder="Floor name"
                  value={activeFloor.name}
                  onBeginTx={onBeginTx}
                  onTransient={(val) => transientFloor((fl) => ({ ...fl, name: val }))}
                  onCommitTx={onCommitTx}
                  onCancelTx={onCancelTx}
                />
              )}
              <div className="insp-two-col">
                <div className="insp-mini-col">
                  <span className="insp-mini-label">Ceiling Height</span>
                  <CompactUnitField
                    ariaLabel="Floor ceiling height"
                    testId="default-wall-height-input"
                    meters={activeFloor.height ?? plan.settings.wallHeight}
                    unit={unit}
                    minMeters={MIN_WALL_HEIGHT}
                    maxMeters={MAX_WALL_HEIGHT}
                    stepMeters={0.05}
                    onCommitMeters={(val) => {
                      onCommit?.((prev) => {
                        const updated = updateSettings(prev, { wallHeight: val });
                        return updateFloorInPlan(updated, activeFloor.id, (fl) => ({ ...fl, height: val }));
                      });
                    }}
                  />
                </div>
                <div className="insp-mini-col">
                  <span className="insp-mini-label">Wall Thickness</span>
                  <CompactUnitField
                    ariaLabel="Default wall thickness"
                    testId="default-wall-thickness-input"
                    meters={plan.settings.wallThickness}
                    unit={unit}
                    minMeters={MIN_WALL_THICKNESS}
                    maxMeters={MAX_WALL_THICKNESS}
                    stepMeters={0.01}
                    onCommitMeters={(val) => onCommit?.((prev) => updateSettings(prev, { wallThickness: val }))}
                  />
                </div>
              </div>
            </div>

            {isMultiFloor && (
              <div className="insp-section">
                <button
                  type="button"
                  data-testid="remove-floor-btn"
                  className="insp-danger-btn"
                  onClick={() => {
                    onSelect?.(null);
                    onCommit?.((prev) => removeFloor(prev, activeFloor.id));
                  }}
                >
                  <TrashIcon size={14} />
                  <span>Delete {activeFloor.name}</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* SELECTED WALL */}
        {selectedWall && (() => {
          const len = wallLength(selectedWall);
          const effHeight = selectedWall.height ?? activeFloor.height;
          return (
            <>
              <div className="insp-section">
                <div className="insp-section-title">Dimensions</div>
                <div className="insp-mini-col">
                  <span className="insp-mini-label">Length</span>
                  <CompactUnitField
                    ariaLabel="Wall length"
                    testId="wall-length-input"
                    meters={len}
                    unit={unit}
                    minMeters={0.1}
                    maxMeters={60}
                    stepMeters={0.05}
                    onCommitMeters={(nextLen) => commitFloor((fl) => resizeWallLength(fl, selectedWall.id, nextLen))}
                  />
                </div>

                <TxSlider
                  label="Thickness"
                  testId="wall-thickness-slider"
                  min={MIN_WALL_THICKNESS}
                  max={MAX_WALL_THICKNESS}
                  step={0.01}
                  value={selectedWall.thickness ?? 0.18}
                  displayValue={formatLength(selectedWall.thickness ?? 0.18, unit)}
                  onBeginTx={onBeginTx}
                  onTransient={(val) => transientFloor((fl) => updateWall(fl, selectedWall.id, { thickness: val }))}
                  onCommitTx={onCommitTx}
                />

                <TxSlider
                  label="Height"
                  testId="wall-height-slider"
                  min={0.4}
                  max={MAX_WALL_HEIGHT}
                  step={0.05}
                  value={effHeight}
                  displayValue={formatLength(effHeight, unit)}
                  action={selectedWall.height != null ? (
                    <button
                      type="button"
                      className="insp-reset-link"
                      onClick={() => commitFloor((fl) => updateWall(fl, selectedWall.id, { height: null }))}
                      title="Reset wall height to match floor ceiling height"
                    >
                      Match Floor
                    </button>
                  ) : null}
                  onBeginTx={onBeginTx}
                  onTransient={(val) => transientFloor((fl) => updateWall(fl, selectedWall.id, { height: val }))}
                  onCommitTx={onCommitTx}
                />
              </div>

              <div className="insp-section">
                <div className="insp-section-title">Interior Color</div>
                <div className="swatch-row">
                  {WALL_COLORS.map((c) => {
                    const isActive = (selectedWall.color || '').toUpperCase() === c.hex.toUpperCase();
                    return (
                      <button
                        key={`int-${c.hex}`}
                        type="button"
                        className={`swatch-btn ${isActive ? 'is-active' : ''}`}
                        style={{ backgroundColor: c.hex, color: swatchCheckColor(c.hex) }}
                        title={c.label}
                        aria-label={`Interior color ${c.label}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          if (!isActive) {
                            commitFloor((fl) => updateWall(fl, selectedWall.id, { color: c.hex }));
                          }
                        }}
                      >
                        {isActive && <CheckIcon size={11} strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>

                <div className="insp-section-title insp-subhead">Exterior Color</div>
                <div className="swatch-row">
                  {WALL_COLORS.map((c) => {
                    const isActive = (selectedWall.exteriorColor || '').toUpperCase() === c.hex.toUpperCase();
                    return (
                      <button
                        key={`ext-${c.hex}`}
                        type="button"
                        className={`swatch-btn ${isActive ? 'is-active' : ''}`}
                        style={{ backgroundColor: c.hex, color: swatchCheckColor(c.hex) }}
                        title={c.label}
                        aria-label={`Exterior color ${c.label}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          if (!isActive) {
                            commitFloor((fl) => updateWall(fl, selectedWall.id, { exteriorColor: c.hex }));
                          }
                        }}
                      >
                        {isActive && <CheckIcon size={11} strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="insp-actions-row">
                <button
                  type="button"
                  data-testid="split-wall-btn"
                  className="insp-secondary-btn"
                  disabled={len < 0.3}
                  onClick={() => {
                    const mid = {
                      x: (selectedWall.a.x + selectedWall.b.x) * 0.5,
                      y: (selectedWall.a.y + selectedWall.b.y) * 0.5,
                    };
                    commitFloor((fl) => splitWallAtPoint(fl, selectedWall.id, mid));
                  }}
                >
                  Split Wall
                </button>
                <button
                  type="button"
                  data-testid="delete-selection-btn"
                  className="insp-danger-btn"
                  onClick={() => {
                    commitFloor((fl) => deleteWall(fl, selectedWall.id));
                    onSelect?.(null);
                  }}
                >
                  <TrashIcon size={14} />
                  <span>Delete</span>
                </button>
              </div>
            </>
          );
        })()}

        {/* SELECTED ROOM */}
        {selectedRoom && (
          <>
            <div className="insp-section">
              <div className="insp-section-title">Name</div>
              <TxTextInput
                key={selectedRoom.id}
                testId="room-name-input"
                ariaLabel="Room name"
                placeholder="Room name"
                value={selectedRoom.name}
                onBeginTx={onBeginTx}
                onTransient={(nextName) => transientFloor((fl) => updateRoomMeta(
                  fl,
                  selectedRoom.id,
                  { name: nextName },
                  selectedRoom.interiorPoint || selectedRoom.centroid,
                ))}
                onCommitTx={onCommitTx}
                onCancelTx={onCancelTx}
              />

              <div className="insp-metric-pair tabular-nums">
                <div className="insp-metric-cell">
                  <span className="insp-metric-val">{formatArea(selectedRoom.area, unit)}</span>
                  <span className="insp-metric-lbl">Area</span>
                </div>
                <span className="insp-metric-sep" aria-hidden="true" />
                <div className="insp-metric-cell">
                  <span className="insp-metric-val">{formatLength(selectedRoom.perimeter, unit)}</span>
                  <span className="insp-metric-lbl">Perimeter</span>
                </div>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-section-title">Category</div>
              <div className="insp-select-wrap">
                <select
                  data-testid="room-category-select"
                  aria-label="Room category"
                  className="insp-select"
                  value={selectedRoom.category}
                  onChange={(e) => {
                    if (e.target.value !== selectedRoom.category) {
                      commitFloor((fl) => updateRoomMeta(
                        fl,
                        selectedRoom.id,
                        { category: e.target.value },
                        selectedRoom.interiorPoint || selectedRoom.centroid,
                      ));
                    }
                  }}
                >
                  {ROOM_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <ChevronIcon size={13} direction="down" className="insp-select-chevron" />
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-section-title">Floor Material</div>
              <div className="material-grid">
                {REAL_FLOOR_MATERIALS.map((mat) => (
                  <button
                    key={mat.id}
                    type="button"
                    data-testid={`floor-mat-${mat.id}`}
                    className={`material-btn ${selectedRoom.floorMaterial === mat.id ? 'is-active' : ''}`}
                    onClick={() => {
                      if (selectedRoom.floorMaterial !== mat.id) {
                        commitFloor((fl) => updateRoomMeta(
                          fl,
                          selectedRoom.id,
                          { floorMaterial: mat.id },
                          selectedRoom.interiorPoint || selectedRoom.centroid,
                        ));
                      }
                    }}
                  >
                    <span
                      className="material-swatch"
                      style={{ backgroundColor: mat.swatch }}
                    />
                    <span className="material-label">{mat.label}</span>
                  </button>
                ))}
              </div>

              {(floorIndex > 0 || selectedRoom.floorMaterial === 'void' || selectedRoom.category === 'stairwell') && (
                <button
                  type="button"
                  data-testid="floor-mat-void"
                  className={`material-btn material-void-toggle ${selectedRoom.floorMaterial === 'void' ? 'is-active' : ''}`}
                  onClick={() => {
                    const nextMat = selectedRoom.floorMaterial === 'void'
                      ? (getRoomCategoryInfo(selectedRoom.category)?.defaultMaterial || 'oak')
                      : 'void';
                    commitFloor((fl) => updateRoomMeta(
                      fl,
                      selectedRoom.id,
                      { floorMaterial: nextMat },
                      selectedRoom.interiorPoint || selectedRoom.centroid,
                    ));
                  }}
                >
                  <span className="material-swatch is-void" />
                  <span className="material-label">Open Stairwell Void</span>
                </button>
              )}
            </div>

            <div className="insp-actions-col">
              <button
                type="button"
                data-testid="delete-room-walls-btn"
                className="insp-danger-btn"
                title="Deletes walls exclusive to this room while keeping shared walls intact"
                onClick={() => {
                  commitFloor((fl) => deleteRoomWalls(fl, selectedRoom.id));
                  onSelect?.(null);
                }}
              >
                <TrashIcon size={14} />
                <span>Delete Room</span>
              </button>
            </div>
          </>
        )}

        {/* SELECTED OPENING */}
        {selectedOpening && (() => {
          const styles = selectedOpening.kind === 'window' ? WINDOW_STYLES : DOOR_STYLES;
          const hostWall = (activeFloor.walls || []).find((w) => w.id === selectedOpening.wallId);
          const maxW = hostWall ? Math.max(0.4, wallLength(hostWall) - 0.1) : 4.0;
          const maxH = hostWall ? (hostWall.height ?? activeFloor.height) : activeFloor.height;
          const hasSwing = selectedOpening.kind === 'door'
            && selectedOpening.style !== 'archway'
            && selectedOpening.style !== 'sliding-door';

          return (
            <>
              <div className="insp-section">
                <div className="insp-section-title">Style</div>
                <div className="pill-wrap">
                  {styles.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`opening-style-${st.id}`}
                      className={`insp-chip ${selectedOpening.style === st.id ? 'is-active' : ''}`}
                      onClick={() => {
                        if (selectedOpening.style !== st.id) {
                          commitFloor((fl) => updateOpening(fl, selectedOpening.id, {
                            style: st.id,
                            width: st.defaultWidth,
                            height: st.defaultHeight,
                            sillHeight: st.defaultSill,
                          }));
                        }
                      }}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="insp-section">
                <div className="insp-section-title">Dimensions</div>
                <TxSlider
                  label="Width"
                  testId="opening-width-slider"
                  min={0.4}
                  max={Math.min(4.0, maxW)}
                  step={0.05}
                  value={selectedOpening.width}
                  displayValue={formatLength(selectedOpening.width, unit)}
                  onBeginTx={onBeginTx}
                  onTransient={(val) => transientFloor((fl) => updateOpening(fl, selectedOpening.id, { width: val }))}
                  onCommitTx={onCommitTx}
                />

                <TxSlider
                  label="Height"
                  testId="opening-height-slider"
                  min={0.4}
                  max={Math.max(0.5, maxH - (selectedOpening.sillHeight || 0))}
                  step={0.05}
                  value={selectedOpening.height}
                  displayValue={formatLength(selectedOpening.height, unit)}
                  onBeginTx={onBeginTx}
                  onTransient={(val) => transientFloor((fl) => updateOpening(fl, selectedOpening.id, { height: val }))}
                  onCommitTx={onCommitTx}
                />

                {selectedOpening.kind === 'window' && (
                  <TxSlider
                    label="Sill Height"
                    testId="opening-sill-slider"
                    min={0}
                    max={Math.max(0.2, maxH - 0.4)}
                    step={0.05}
                    value={selectedOpening.sillHeight ?? 0.9}
                    displayValue={formatLength(selectedOpening.sillHeight ?? 0.9, unit)}
                    onBeginTx={onBeginTx}
                    onTransient={(val) => transientFloor((fl) => updateOpening(fl, selectedOpening.id, { sillHeight: val }))}
                    onCommitTx={onCommitTx}
                  />
                )}
              </div>

              {hasSwing && (
                <div className="insp-section">
                  <div className="insp-actions-row">
                    <button
                      type="button"
                      data-testid="flip-swing-btn"
                      className="insp-secondary-btn"
                      onClick={() => commitFloor((fl) => updateOpening(fl, selectedOpening.id, {
                        swingSide: selectedOpening.swingSide === -1 ? 1 : -1,
                      }))}
                    >
                      <FlipIcon size={14} />
                      <span>Flip Swing</span>
                    </button>
                    {selectedOpening.style !== 'double-door' && (
                      <button
                        type="button"
                        data-testid="flip-hinge-btn"
                        className="insp-secondary-btn"
                        onClick={() => commitFloor((fl) => updateOpening(fl, selectedOpening.id, {
                          hingeSide: selectedOpening.hingeSide === -1 ? 1 : -1,
                        }))}
                      >
                        <FlipIcon size={14} />
                        <span>Flip Hinge</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="insp-section">
                <div className="insp-section-title">Frame Color</div>
                <div className="swatch-row">
                  {FRAME_COLORS.map((c) => {
                    const isActive = (selectedOpening.frameColor || '').toUpperCase() === c.hex.toUpperCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        className={`swatch-btn ${isActive ? 'is-active' : ''}`}
                        style={{ backgroundColor: c.hex, color: swatchCheckColor(c.hex) }}
                        title={c.label}
                        aria-label={`Frame color ${c.label}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          if (!isActive) {
                            commitFloor((fl) => updateOpening(fl, selectedOpening.id, { frameColor: c.hex }));
                          }
                        }}
                      >
                        {isActive && <CheckIcon size={11} strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="insp-actions-col">
                <button
                  type="button"
                  data-testid="delete-selection-btn"
                  className="insp-danger-btn"
                  onClick={() => {
                    commitFloor((fl) => deleteOpening(fl, selectedOpening.id));
                    onSelect?.(null);
                  }}
                >
                  <TrashIcon size={14} />
                  <span>Delete {selectedOpening.kind === 'window' ? 'Window' : 'Door'}</span>
                </button>
              </div>
            </>
          );
        })()}

        {/* SELECTED FURNITURE — Compact Figma-style numeric layout */}
        {selectedFurn && (
          <>
            <div className="insp-section">
              <div className="insp-section-title">Item</div>
              <TxTextInput
                key={selectedFurn.id}
                testId="furniture-name-input"
                ariaLabel="Furniture item name"
                placeholder="Item name"
                value={selectedFurn.name}
                onBeginTx={onBeginTx}
                onTransient={(val) => transientFloor((fl) => updateFurniture(fl, selectedFurn.id, { name: val }))}
                onCommitTx={onCommitTx}
                onCancelTx={onCancelTx}
              />
            </div>

            <div className="insp-section">
              <div className="insp-section-title">Position &amp; Rotation</div>
              <div className="insp-two-col">
                <CompactUnitField
                  prefix="X"
                  ariaLabel="X Position"
                  testId="furniture-x-input"
                  meters={selectedFurn.x}
                  unit={unit}
                  minMeters={-100}
                  maxMeters={100}
                  onCommitMeters={(x) => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { x }))}
                />
                <CompactUnitField
                  prefix="Y"
                  ariaLabel="Y Position"
                  testId="furniture-y-input"
                  meters={selectedFurn.y}
                  unit={unit}
                  minMeters={-100}
                  maxMeters={100}
                  onCommitMeters={(y) => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { y }))}
                />
              </div>
              <div className="insp-rot-row">
                <CompactDegreeField
                  degrees={selectedFurn.rotation || 0}
                  testId="furniture-rotation-input"
                  onCommitDegrees={(rotation) => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { rotation }))}
                />
                <button
                  type="button"
                  data-testid="rotate-90-btn"
                  className="insp-secondary-btn insp-rot-btn"
                  title="Rotate 90° clockwise (])"
                  onClick={() => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, {
                    rotation: ((selectedFurn.rotation || 0) + 90) % 360,
                  }))}
                >
                  <RotateIcon size={13} />
                  <span>90°</span>
                </button>
              </div>
            </div>

            {isStairType(selectedFurn.type) && (() => {
              const sm = getStairMetrics(selectedFurn, floorIndex, plan.floors || []);
              return (
                <div className="insp-section">
                  <div className="insp-section-head">
                    <span className="insp-section-title">Floor Connection</span>
                    <span className={`insp-stair-status ${sm.hasUpperFloor ? 'is-linked' : ''}`}>
                      {sm.hasUpperFloor ? `→ ${sm.connectsToFloorName}` : 'No level above'}
                    </span>
                  </div>
                  <div className="insp-metric-pair tabular-nums">
                    <div className="insp-metric-cell">
                      <span className="insp-metric-val">{formatLength(sm.rise, unit)}</span>
                      <span className="insp-metric-lbl">Floor Rise</span>
                    </div>
                    <span className="insp-metric-sep" aria-hidden="true" />
                    <div className="insp-metric-cell">
                      <span className="insp-metric-val">{sm.steps} × {Math.round(sm.riserHeight * 100)} cm</span>
                      <span className="insp-metric-lbl">Risers</span>
                    </div>
                  </div>
                  <div className="insp-actions-row">
                    <button
                      type="button"
                      className="insp-secondary-btn"
                      data-testid="flip-stair-dir-btn"
                      title="Reverse staircase ascent direction (180°)"
                      onClick={() => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, {
                        rotation: ((selectedFurn.rotation || 0) + 180) % 360,
                      }))}
                    >
                      <FlipIcon size={13} />
                      <span>Reverse</span>
                    </button>
                    {!sm.hasUpperFloor && onAddFloor ? (
                      <button
                        type="button"
                        className="insp-secondary-btn"
                        data-testid="stair-add-upper-btn"
                        title="Add upper floor above this staircase"
                        onClick={onAddFloor}
                      >
                        <PlusIcon size={13} />
                        <span>Add Floor</span>
                      </button>
                    ) : (
                      <span className="insp-stair-auto-note">Auto-cuts upper slab</span>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="insp-section">
              <div className="insp-section-title">Dimensions</div>
              <div className="insp-three-col">
                <CompactUnitField
                  prefix="W"
                  ariaLabel="Width"
                  testId="furniture-width-input"
                  meters={selectedFurn.width}
                  unit={unit}
                  minMeters={0.2}
                  maxMeters={Math.max(12, selectedFurn.width)}
                  onCommitMeters={(width) => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { width }))}
                />
                <CompactUnitField
                  prefix="D"
                  ariaLabel="Depth"
                  testId="furniture-depth-input"
                  meters={selectedFurn.depth}
                  unit={unit}
                  minMeters={0.2}
                  maxMeters={Math.max(12, selectedFurn.depth)}
                  onCommitMeters={(depth) => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { depth }))}
                />
                <CompactUnitField
                  prefix="H"
                  ariaLabel="Height"
                  testId="furniture-height-input"
                  meters={selectedFurn.height}
                  unit={unit}
                  minMeters={0.1}
                  maxMeters={Math.max(6, selectedFurn.height)}
                  onCommitMeters={(height) => commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { height }))}
                />
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-section-head">
                <span className="insp-section-title">Finish</span>
                {selectedFurn.color && !FURNITURE_COLORS.some((h) => h.toUpperCase() === selectedFurn.color.toUpperCase()) && (
                  <span className="insp-finish-custom" title={`Custom finish (${selectedFurn.color})`}>
                    <span className="insp-finish-dot" style={{ backgroundColor: selectedFurn.color }} />
                    <span>Custom</span>
                  </span>
                )}
              </div>
              <div className="swatch-row swatch-row-8">
                {FURNITURE_COLORS.map((hex) => {
                  const colorName = FURNITURE_COLOR_LABELS[hex] || hex;
                  const isActive = (selectedFurn.color || '').toUpperCase() === hex.toUpperCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      className={`swatch-btn ${isActive ? 'is-active' : ''}`}
                      style={{ backgroundColor: hex, color: swatchCheckColor(hex) }}
                      title={colorName}
                      aria-label={`Finish ${colorName}`}
                      aria-pressed={isActive}
                      onClick={() => {
                        if (!isActive) {
                          commitFloor((fl) => updateFurniture(fl, selectedFurn.id, { color: hex }));
                        }
                      }}
                    >
                      {isActive && <CheckIcon size={11} strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="insp-actions-row">
              <button
                type="button"
                data-testid="duplicate-furniture-btn"
                className="insp-secondary-btn"
                onClick={() => {
                  const dupId = createId('furn');
                  commitFloor((fl) => addFurniture(fl, {
                    ...selectedFurn,
                    id: dupId,
                    x: selectedFurn.x + 0.35,
                    y: selectedFurn.y + 0.35,
                  }));
                  onSelect?.({ type: 'furniture', id: dupId });
                }}
              >
                <CopyIcon size={13} />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                data-testid="delete-selection-btn"
                className="insp-danger-btn"
                onClick={() => {
                  commitFloor((fl) => deleteFurniture(fl, selectedFurn.id));
                  onSelect?.(null);
                }}
              >
                <TrashIcon size={13} />
                <span>Delete</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

export default InspectorPanel;
