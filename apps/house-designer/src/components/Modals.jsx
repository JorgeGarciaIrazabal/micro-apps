import React, { useEffect, useId, useMemo, useRef } from 'react';
import { formatArea, formatLength } from '../core/schema.js';
import { computeWallPierSegments, detectRooms, wallLength } from '../core/geometry.js';
import { getRoomCategoryInfo } from '../core/catalog.js';
import { STARTER_TEMPLATES } from '../core/templates.js';
import { ArrowRightIcon, CheckIcon, CloseIcon, PlusIcon } from './Icons.jsx';

const templatePreviewCache = new Map();

function getTemplatePreviewData(template) {
  if (templatePreviewCache.has(template.id)) {
    return templatePreviewCache.get(template.id);
  }
  const plan = template.build();
  const floorsData = (plan.floors || []).map((floor) => {
    const walls = floor?.walls || [];
    if (walls.length === 0) return { id: floor.id, name: floor.name, empty: true };
    const rooms = detectRooms(walls, floor.rooms || []);
    const openingsByWall = new Map();
    for (const op of floor.openings || []) {
      if (!openingsByWall.has(op.wallId)) openingsByWall.set(op.wallId, []);
      openingsByWall.get(op.wallId).push(op);
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of walls) {
      minX = Math.min(minX, w.a.x, w.b.x);
      minY = Math.min(minY, w.a.y, w.b.y);
      maxX = Math.max(maxX, w.a.x, w.b.x);
      maxY = Math.max(maxY, w.a.y, w.b.y);
    }
    const pad = 0.65;
    return {
      id: floor.id,
      name: floor.name,
      height: floor.height ?? 2.8,
      empty: false,
      vb: `${minX - pad} ${minY - pad} ${Math.max(3, maxX - minX + pad * 2)} ${Math.max(2.5, maxY - minY + pad * 2)}`,
      walls,
      openingsByWall,
      rooms,
    };
  });

  const data = {
    empty: floorsData.every((f) => f.empty),
    floors: floorsData,
  };
  templatePreviewCache.set(template.id, data);
  return data;
}

function FloorSchematicSvg({ floorData, theme }) {
  const isDark = theme === 'dark';
  const wallStroke = isDark ? '#CBD5E1' : '#1E293B';
  const halfStroke = isDark ? '#64748B' : '#94A3B8';
  const winStroke = isDark ? '#38BDF8' : '#0284C7';

  return (
    <svg viewBox={floorData.vb} className="tpl-preview-svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {floorData.rooms.map((r) => {
        const cat = getRoomCategoryInfo(r.category);
        const fill = isDark ? cat.fillDark : cat.fillLight;
        const isVoid = r.floorMaterial === 'void';
        const d = `M ${r.polygon.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`;
        return (
          <path
            key={r.id}
            d={d}
            fill={fill}
            fillOpacity={isVoid ? 0.45 : 0.96}
            stroke={isVoid ? halfStroke : 'none'}
            strokeWidth={isVoid ? 0.08 : 0}
            strokeDasharray={isVoid ? '0.25 0.18' : undefined}
          />
        );
      })}
      {floorData.walls.map((w) => {
        const len = wallLength(w);
        if (len < 0.02) return null;
        const ux = (w.b.x - w.a.x) / len;
        const uy = (w.b.y - w.a.y) / len;
        const ops = floorData.openingsByWall.get(w.id) || [];
        const piers = computeWallPierSegments(len, ops);
        const isHalf = w.height != null && w.height < floorData.height * 0.75;
        const t = Math.max(w.thickness || 0.18, 0.16);

        return (
          <g key={w.id}>
            {piers.map((p, idx) => (
              <line
                key={idx}
                x1={w.a.x + ux * p.start}
                y1={w.a.y + uy * p.start}
                x2={w.a.x + ux * p.end}
                y2={w.a.y + uy * p.end}
                stroke={isHalf ? halfStroke : wallStroke}
                strokeWidth={isHalf ? t * 0.7 : t}
                strokeLinecap="square"
              />
            ))}
            {ops.filter((o) => o.kind === 'window' || o.style === 'sliding-door').map((op) => {
              const s = Math.max(0, op.offset - op.width * 0.5);
              const e = Math.min(len, op.offset + op.width * 0.5);
              return (
                <line
                  key={op.id}
                  x1={w.a.x + ux * s}
                  y1={w.a.y + uy * s}
                  x2={w.a.x + ux * e}
                  y2={w.a.y + uy * e}
                  stroke={winStroke}
                  strokeWidth={t * 0.5}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function TemplatePreviewSvg({ template, theme }) {
  const patternId = useId();
  const previewData = useMemo(() => getTemplatePreviewData(template), [template]);

  if (previewData.empty) {
    return (
      <div className="tpl-blank-preview" aria-hidden="true">
        <svg className="tpl-blank-grid" width="100%" height="100%">
          <defs>
            <pattern id={patternId} width="18" height="18" patternUnits="userSpaceOnUse">
              <path d="M 18 0 L 0 0 0 18" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="0.9" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
        <span className="tpl-blank-plus">
          <PlusIcon size={20} />
        </span>
      </div>
    );
  }

  if (previewData.floors.length > 1) {
    return (
      <div className="tpl-multi-preview">
        {previewData.floors.slice(0, 2).map((fl, idx) => (
          <div key={fl.id} className="tpl-floor-cell">
            <FloorSchematicSvg floorData={fl} theme={theme} />
            <span className="tpl-floor-mini-tag">{idx === 0 ? '1F' : '2F'}</span>
          </div>
        ))}
      </div>
    );
  }

  return <FloorSchematicSvg floorData={previewData.floors[0]} theme={theme} />;
}

function useDialogFocus(open, onClose, cardRef) {
  useEffect(() => {
    if (!open) return undefined;
    const prevFocus = document.activeElement;
    const openedByKeyboard = Boolean(prevFocus && typeof prevFocus.matches === 'function' && prevFocus.matches(':focus-visible'));
    let usedTabInModal = false;
    const card = cardRef.current;
    const focusableSel = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const focusFirst = () => {
      if (openedByKeyboard) {
        const first = card?.querySelector(focusableSel);
        first?.focus();
      } else if (prevFocus && typeof prevFocus.blur === 'function') {
        prevFocus.blur();
      }
    };
    const rafId = requestAnimationFrame(focusFirst);

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
        return;
      }
      if (e.key === 'Tab' && card) {
        usedTabInModal = true;
        const focusables = Array.from(card.querySelectorAll(focusableSel));
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!card.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey, true);
      if ((openedByKeyboard || usedTabInModal) && prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [open, onClose, cardRef]);
}

export function TemplatesModal({ open, onClose, onSelectTemplate, unit = 'm', theme = 'light', currentPlanId }) {
  const cardRef = useRef(null);
  useDialogFocus(open, onClose, cardRef);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      data-testid="templates-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card modal-card-wide" ref={cardRef}>
        <div className="modal-header">
          <div>
            <h2 id="templates-modal-title" className="modal-title">Starter Floor Plans</h2>
            <p className="modal-subtitle">
              Open a furnished architectural blueprint or begin with an empty grid
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            data-testid="close-templates-modal"
            onClick={onClose}
            aria-label="Close templates gallery"
          >
            <CloseIcon size={17} />
          </button>
        </div>

        <div className="templates-grid">
          {STARTER_TEMPLATES.map((tpl) => {
            const isCurrent = currentPlanId === `template-${tpl.id}`;
            const isBlank = tpl.roomsCount === 0;
            return (
              <button
                key={tpl.id}
                type="button"
                data-testid={`template-card-${tpl.id}`}
                className={`template-card ${isCurrent ? 'is-current' : ''} ${isBlank ? 'is-blank' : ''}`}
                onClick={() => {
                  onSelectTemplate?.(tpl.id);
                  onClose?.();
                }}
              >
                <div className={`template-preview-box ${isBlank ? 'is-blank' : ''}`}>
                  <TemplatePreviewSvg template={tpl} theme={theme} />
                </div>

                <div className="template-card-body">
                  <div className="template-card-head">
                    <span className="template-name">{tpl.name}</span>
                    {isCurrent ? (
                      <span className="tpl-badge-current">
                        <CheckIcon size={11} />
                        <span>Current</span>
                      </span>
                    ) : (
                      <ArrowRightIcon size={14} className="template-arrow" />
                    )}
                  </div>
                  <p className="template-desc">{tpl.subtitle}</p>
                  <div className="template-meta tabular-nums">
                    {isBlank ? (
                      <span>Empty canvas · Start from scratch</span>
                    ) : (
                      <>
                        <span>
                          {tpl.floorsCount > 1 ? `${tpl.floorsCount} floors · ` : ''}
                          {tpl.roomsCount} rooms
                        </span>
                        <span>{formatArea(tpl.approxAreaSqm, unit)}</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HelpModal({ open, onClose, unit = 'm' }) {
  const cardRef = useRef(null);
  useDialogFocus(open, onClose, cardRef);

  if (!open) return null;

  const fineNudge = formatLength(0.05, unit, 2);
  const coarseNudge = formatLength(0.25, unit, 2);

  const shortcutGroups = [
    {
      title: 'Drafting Tools',
      items: [
        { keys: ['V'], desc: 'Select & move elements' },
        { keys: ['R'], desc: 'Draw rectangular room' },
        { keys: ['W'], desc: 'Draw connected walls (Enter / Dbl-click to finish)' },
        { keys: ['D'], desc: 'Place door on wall (click D again for styles)' },
        { keys: ['N'], desc: 'Place window on wall (click N again for styles)' },
        { keys: ['F'], desc: 'Toggle furniture & fixtures catalog' },
      ],
    },
    {
      title: 'Editing & Precision',
      items: [
        { keys: ['[', ']'], desc: 'Rotate selected furniture or placement preview ±90°' },
        { keys: ['Dbl-Click'], desc: 'Flip selected door swing direction' },
        { keys: ['Right-Click'], desc: 'Rotate furniture preview 90° or finish wall chain' },
        { keys: ['Shift + Drag'], desc: 'Free wall drag / disable snap / 15° rotation snap' },
        { keys: ['Arrows'], desc: `Nudge selected item ${fineNudge} (Shift: ${coarseNudge})` },
        { keys: ['Del / Backspace'], desc: 'Delete selected wall, opening, or item' },
        { keys: ['Ctrl/Cmd', 'Z'], desc: 'Undo (Shift+Z to Redo)' },
        { keys: ['Esc'], desc: 'Finish active tool, close drawer, or clear selection' },
        { keys: ['?'], desc: 'Open shortcuts & studio guide' },
      ],
    },
  ];

  return (
    <div
      className="modal-backdrop"
      data-testid="help-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card" ref={cardRef}>
        <div className="modal-header">
          <div>
            <h2 id="help-modal-title" className="modal-title">Shortcuts &amp; Studio Guide</h2>
            <p className="modal-subtitle">Precision drafting in 2D with live 3D visualization</p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            data-testid="close-help-modal"
            onClick={onClose}
            aria-label="Close shortcuts guide"
          >
            <CloseIcon size={17} />
          </button>
        </div>

        <div className="help-content">
          {shortcutGroups.map((group) => (
            <div key={group.title} className="help-group">
              <h3 className="help-group-title">{group.title}</h3>
              <div className="help-list">
                {group.items.map((item) => (
                  <div key={item.desc} className="help-row">
                    <span className="help-desc">{item.desc}</span>
                    <span className="help-keys">
                      {item.keys.map((k) => (
                        <kbd key={k} className="kbd-badge">{k}</kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="help-group">
            <h3 className="help-group-title">2D &amp; 3D Navigation Tips</h3>
            <ul className="help-tips">
              <li>
                <strong>2D Canvas:</strong> Drag empty space or hold <em>Space</em> to pan; scroll wheel or pinch to zoom.
              </li>
              <li>
                <strong>Connected Walls:</strong> Drag wall segments perpendicular to resize rooms cleanly; drag endpoints to adjust corners.
              </li>
              <li>
                <strong>3D Viewer &amp; First-Person Walk:</strong> Orbit with left-drag, pan with right-drag, or click <em>Walk</em> to stroll inside with <em>WASD</em>, drag to look, click any floor/stair to glide, climb stairs across floors, and open doors automatically.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
