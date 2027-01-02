import React, { useEffect, useRef, useState } from 'react';
import { DOOR_STYLES, WINDOW_STYLES } from '../core/catalog.js';
import {
  CatalogIcon,
  DimensionsIcon,
  DoorIcon,
  EyeIcon,
  GridIcon,
  LayersIcon,
  PlusIcon,
  RoomIcon,
  SelectIcon,
  SnapIcon,
  WallIcon,
  WindowIcon,
} from './Icons.jsx';

export function ToolDock({
  tool,
  onSelectTool,
  toolOptions,
  onChangeToolOptions,
  drawerOpen,
  onToggleDrawer,
  floors,
  activeFloorId,
  onSelectFloor,
  onAddFloor,
  settings,
  onUpdateSettings,
  isMobile,
  viewMode = '2d',
}) {
  const [stylePopover, setStylePopover] = useState(null); // 'door' | 'window' | 'layers' | null
  const dockRef = useRef(null);
  const isPure3D = viewMode === '3d';

  useEffect(() => {
    if (isPure3D) {
      setStylePopover(null);
    }
  }, [isPure3D]);

  useEffect(() => {
    if (!stylePopover) return undefined;
    const onOutside = (e) => {
      if (dockRef.current && !dockRef.current.contains(e.target)) {
        setStylePopover(null);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setStylePopover(null);
    };
    window.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [stylePopover]);

  const activeFloorIndex = Math.max(0, (floors || []).findIndex((f) => f.id === activeFloorId));
  const hasUpperFloor = activeFloorIndex > 0;

  const handleToolClick = (id) => {
    if (id === 'catalog') {
      setStylePopover(null);
      onToggleDrawer?.();
      return;
    }
    if (id === 'door' || id === 'window') {
      if (tool === id) {
        setStylePopover((prev) => (prev === id ? null : id));
      } else {
        setStylePopover(null);
        onSelectTool?.(id);
      }
      return;
    }
    setStylePopover(null);
    onSelectTool?.(id);
  };

  const renderFloorControls = (showGhost = true) => (
    <div className="dock-section-group" role="group" aria-label="Floors">
      {(floors || []).map((fl, idx) => {
        const isCurrent = fl.id === activeFloorId;
        const shortLabel = idx === 0 ? '1F' : `${idx + 1}F`;
        return (
          <button
            key={fl.id}
            type="button"
            data-testid={`floor-tab-${fl.id}`}
            className={`dock-btn dock-floor-btn ${isCurrent ? 'is-floor-active' : ''}`}
            aria-pressed={isCurrent}
            onClick={() => onSelectFloor?.(fl.id)}
            title={`${fl.name} (${fl.elevation.toFixed(1)}m)`}
          >
            <span className="dock-floor-tag">{shortLabel}</span>
            {isMobile && <span className="dock-popover-label">{fl.name}</span>}
          </button>
        );
      })}

      <button
        type="button"
        data-testid="add-floor-btn"
        className="dock-btn dock-floor-btn"
        onClick={() => onAddFloor?.()}
        title="Add Upper Floor"
        aria-label="Add Upper Floor"
      >
        <PlusIcon size={14} />
        {isMobile && <span className="dock-popover-label">Add Floor</span>}
      </button>

      {showGhost && hasUpperFloor && (
        <button
          type="button"
          data-testid="toggle-ghost-below"
          className={`dock-btn dock-toggle-btn ${toolOptions?.ghostBelow !== false ? 'is-toggled' : ''}`}
          aria-pressed={toolOptions?.ghostBelow !== false}
          onClick={() => onChangeToolOptions?.({ ghostBelow: toolOptions?.ghostBelow === false })}
          title="Ghost Lower Floor Underlay"
        >
          <EyeIcon size={15} />
          {isMobile && <span className="dock-popover-label">Ghost Below</span>}
        </button>
      )}
    </div>
  );

  const renderDraftingControls = () => (
    <div className="dock-section-group" role="group" aria-label="Drafting toggles">
      <button
        type="button"
        data-testid="toggle-grid"
        className={`dock-btn dock-toggle-btn ${settings?.showGrid !== false ? 'is-toggled' : ''}`}
        aria-pressed={settings?.showGrid !== false}
        onClick={() => onUpdateSettings?.({ showGrid: settings?.showGrid === false })}
        title="Toggle Architectural Grid"
      >
        <GridIcon size={15} />
        {isMobile && <span className="dock-popover-label">Grid</span>}
      </button>

      <button
        type="button"
        data-testid="toggle-snap"
        className={`dock-btn dock-toggle-btn ${settings?.snapToGrid !== false ? 'is-toggled' : ''}`}
        aria-pressed={settings?.snapToGrid !== false}
        onClick={() => {
          const next = settings?.snapToGrid === false;
          onUpdateSettings?.({ snapToGrid: next, snapToGeometry: next });
        }}
        title="Toggle Grid & Geometry Snap"
      >
        <SnapIcon size={15} />
        {isMobile && <span className="dock-popover-label">Snap</span>}
      </button>

      <button
        type="button"
        data-testid="toggle-dimensions"
        className={`dock-btn dock-toggle-btn ${settings?.showDimensions !== false ? 'is-toggled' : ''}`}
        aria-pressed={settings?.showDimensions !== false}
        onClick={() => onUpdateSettings?.({ showDimensions: settings?.showDimensions === false })}
        title="Toggle Dimension Chains"
      >
        <DimensionsIcon size={15} />
        {isMobile && <span className="dock-popover-label">Dimensions</span>}
      </button>
    </div>
  );

  const tools = [
    { id: 'select', label: 'Select', shortcut: 'V', icon: SelectIcon, testId: 'tool-select' },
    { id: 'room', label: 'Room', shortcut: 'R', icon: RoomIcon, testId: 'tool-room' },
    { id: 'wall', label: 'Wall', shortcut: 'W', icon: WallIcon, testId: 'tool-wall' },
    { id: 'door', label: 'Door (click again for styles)', shortcut: 'D', icon: DoorIcon, testId: 'tool-door', hasMenu: true },
    { id: 'window', label: 'Window (click again for styles)', shortcut: 'N', icon: WindowIcon, testId: 'tool-window', hasMenu: true },
    { id: 'catalog', label: 'Catalog', shortcut: 'F', icon: CatalogIcon, testId: 'tool-catalog' },
  ];

  // In pure 3D mode, hide 2D-only drafting tools and show only a minimal floor switcher
  if (isPure3D) {
    return (
      <aside
        ref={dockRef}
        className={`tooldock ${isMobile ? 'tooldock-mobile' : 'tooldock-desktop'} tooldock-3d-minimal`}
        data-testid="tooldock"
        aria-label="Floor switcher"
      >
        <div className={isMobile ? 'dock-mobile-3d-row' : 'dock-scroll'}>
          {renderFloorControls(false)}
        </div>
      </aside>
    );
  }

  return (
    <aside
      ref={dockRef}
      className={`tooldock ${isMobile ? 'tooldock-mobile' : 'tooldock-desktop'}`}
      data-testid="tooldock"
      aria-label="Drafting tools"
    >
      <div className={isMobile ? 'dock-mobile-row' : 'dock-scroll'}>
        <div className="dock-tools">
          {tools.map((t) => {
            const Icon = t.icon;
            const isCatalogBtn = t.id === 'catalog';
            const isPrimaryActive = isCatalogBtn ? tool === 'furniture' : tool === t.id;
            const isCatalogDrawerTinted = isCatalogBtn && drawerOpen && tool !== 'furniture';
            return (
              <button
                key={t.id}
                type="button"
                data-testid={t.testId}
                className={`dock-btn dock-tool-btn ${isPrimaryActive ? 'is-active' : ''} ${isCatalogDrawerTinted ? 'is-drawer-open' : ''} ${t.hasMenu ? 'has-submenu' : ''}`}
                aria-pressed={isPrimaryActive || isCatalogDrawerTinted}
                onClick={() => handleToolClick(t.id)}
                title={`${t.label} (${t.shortcut})`}
              >
                <Icon size={17} />
                <span className="dock-kbd">{t.shortcut}</span>
                {t.hasMenu && <span className="dock-submenu-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {!isMobile ? (
          <>
            <div className="dock-divider" aria-hidden="true" />
            {renderFloorControls(true)}
            <div className="dock-divider" aria-hidden="true" />
            {renderDraftingControls()}
          </>
        ) : (
          <>
            <div className="dock-divider" aria-hidden="true" />
            <button
              type="button"
              data-testid="mobile-layers-btn"
              className={`dock-btn ${stylePopover === 'layers' ? 'is-active' : ''}`}
              aria-expanded={stylePopover === 'layers'}
              onClick={() => setStylePopover((prev) => (prev === 'layers' ? null : 'layers'))}
              title="Floors & Drafting Options"
            >
              <LayersIcon size={17} />
            </button>
          </>
        )}
      </div>

      {/* Door Style Popover */}
      {stylePopover === 'door' && (
        <div className="dock-popover" data-testid="door-style-popover" role="dialog" aria-label="Door styles">
          <div className="dock-popover-title">Door Style</div>
          <div className="dock-popover-list">
            {DOOR_STYLES.map((st) => {
              const active = (toolOptions?.doorStyle || 'single-door') === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  data-testid={`door-style-${st.id}`}
                  className={`dock-style-item ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    onSelectTool?.('door');
                    onChangeToolOptions?.({ doorStyle: st.id });
                    setStylePopover(null);
                  }}
                >
                  <span>{st.label}</span>
                  <span className="dock-style-meta tabular-nums">{st.defaultWidth.toFixed(1)}m</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Window Style Popover */}
      {stylePopover === 'window' && (
        <div className="dock-popover" data-testid="window-style-popover" role="dialog" aria-label="Window styles">
          <div className="dock-popover-title">Window Style</div>
          <div className="dock-popover-list">
            {WINDOW_STYLES.map((st) => {
              const active = (toolOptions?.windowStyle || 'casement-window') === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  data-testid={`window-style-${st.id}`}
                  className={`dock-style-item ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    onSelectTool?.('window');
                    onChangeToolOptions?.({ windowStyle: st.id });
                    setStylePopover(null);
                  }}
                >
                  <span>{st.label}</span>
                  <span className="dock-style-meta tabular-nums">{st.defaultWidth.toFixed(1)}m</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Floors & Drafting Popover */}
      {isMobile && stylePopover === 'layers' && (
        <div className="dock-popover" data-testid="mobile-layers-popover">
          <div className="dock-popover-title">Floors &amp; Drafting</div>
          <div className="dock-popover-grid">
            {renderFloorControls(true)}
            <div className="dock-divider" aria-hidden="true" />
            {renderDraftingControls()}
          </div>
        </div>
      )}
    </aside>
  );
}

export default ToolDock;
