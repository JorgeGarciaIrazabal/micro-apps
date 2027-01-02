import React, { useEffect, useRef, useState } from 'react';
import { formatArea } from '../core/schema.js';
import {
  ChevronIcon,
  CubeIcon,
  DownloadIcon,
  FileIcon,
  HelpIcon,
  LogoIcon,
  MoonIcon,
  PlanIcon,
  PlusIcon,
  RedoIcon,
  SlidersIcon,
  SplitIcon,
  SunIcon,
  TemplateIcon,
  UndoIcon,
  UploadIcon,
} from './Icons.jsx';

export function TopBar({
  planName,
  onRenamePlan,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  viewMode,
  onChangeViewMode,
  isMobile,
  unit,
  onToggleUnit,
  totalArea,
  theme,
  onToggleTheme,
  inspectorOpen,
  onToggleInspector,
  onOpenTemplates,
  onOpenHelp,
  onNewBlank,
  onImportFile,
  onExportJson,
  onExportSvg,
  onExportPng,
}) {
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState(planName || '');
  const [editingTitle, setEditingTitle] = useState(false);
  const fileMenuRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!editingTitle) {
      setTitleDraft(planName || '');
    }
  }, [planName, editingTitle]);

  useEffect(() => {
    if (!fileMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target)) {
        setFileMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setFileMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [fileMenuOpen]);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== planName) {
      onRenamePlan?.(trimmed);
    } else {
      setTitleDraft(planName || '');
    }
  };

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onImportFile?.(file);
  };

  return (
    <header className="topbar" data-testid="topbar">
      {/* Left: Brand / Title + Templates + File + Borderless History */}
      <div className="topbar-group topbar-left">
        <div className="brand-mark" title="House Studio — 2D & 3D Architectural Designer">
          <span className="brand-icon-wrap">
            <LogoIcon size={16} />
          </span>
          <span className="brand-wordmark">House Studio</span>
        </div>

        <span className="topbar-slash" aria-hidden="true">/</span>

        <input
          type="text"
          data-testid="plan-title-input"
          className="plan-title-input"
          aria-label="Floor plan title"
          value={titleDraft}
          onFocus={(e) => {
            setEditingTitle(true);
            e.target.select();
          }}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setTitleDraft(planName || '');
              setEditingTitle(false);
              e.currentTarget.blur();
            }
          }}
          placeholder="Untitled Floor Plan"
        />

        <button
          type="button"
          className="tb-btn tb-btn-ghost"
          data-testid="open-templates-btn"
          onClick={onOpenTemplates}
          title="Starter Templates Gallery"
        >
          <TemplateIcon size={15} />
          <span className="tb-label">Templates</span>
        </button>

        <div className="dropdown-anchor" ref={fileMenuRef}>
          <button
            type="button"
            className={`tb-btn tb-btn-ghost ${fileMenuOpen ? 'is-open' : ''}`}
            data-testid="file-menu-btn"
            aria-expanded={fileMenuOpen}
            aria-haspopup="menu"
            onClick={() => setFileMenuOpen((o) => !o)}
            title="File & Export Menu"
          >
            <FileIcon size={15} />
            <span className="tb-label">File</span>
            <ChevronIcon size={12} direction={fileMenuOpen ? 'up' : 'down'} className="hide-mobile" />
          </button>

          {fileMenuOpen && (
            <div className="dropdown-menu" role="menu" data-testid="file-menu">
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                data-testid="file-new-blank"
                onClick={() => {
                  setFileMenuOpen(false);
                  onNewBlank?.();
                }}
              >
                <PlusIcon size={15} />
                <span>New Blank Plan</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                data-testid="file-import-json"
                onClick={() => {
                  setFileMenuOpen(false);
                  fileInputRef.current?.click();
                }}
              >
                <UploadIcon size={15} />
                <span>Import JSON…</span>
              </button>
              <div className="dropdown-divider" />
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                data-testid="file-export-json"
                onClick={() => {
                  setFileMenuOpen(false);
                  onExportJson?.();
                }}
              >
                <DownloadIcon size={15} />
                <span>Export Plan (JSON)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                data-testid="file-export-svg"
                onClick={() => {
                  setFileMenuOpen(false);
                  onExportSvg?.();
                }}
              >
                <DownloadIcon size={15} />
                <span>Export 2D Vector (SVG)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                data-testid="file-export-png"
                onClick={() => {
                  setFileMenuOpen(false);
                  onExportPng?.();
                }}
              >
                <DownloadIcon size={15} />
                <span>Export 2D Image (PNG)</span>
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".floorplan.json,.json"
            className="sr-only"
            data-testid="import-file-input"
            onChange={handleFileSelected}
          />
        </div>

        <span className="topbar-sep hide-mobile" aria-hidden="true" />

        <div className="tb-history-group" role="group" aria-label="History">
          <button
            type="button"
            className="tb-icon-btn"
            data-testid="undo-btn"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <UndoIcon size={15} />
          </button>
          <button
            type="button"
            className="tb-icon-btn"
            data-testid="redo-btn"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <RedoIcon size={15} />
          </button>
        </div>
      </div>

      {/* Center: Standalone View Mode Switcher */}
      <div className="topbar-group topbar-center">
        <div className="segmented-control" role="group" aria-label="View mode">
          <button
            type="button"
            data-testid="view-2d"
            className={`seg-btn ${viewMode === '2d' ? 'is-active' : ''}`}
            aria-pressed={viewMode === '2d'}
            onClick={() => onChangeViewMode?.('2d')}
            title="2D Floor Plan View"
          >
            <PlanIcon size={14} />
            <span>2D</span>
          </button>
          {!isMobile && (
            <button
              type="button"
              data-testid="view-split"
              className={`seg-btn ${viewMode === 'split' ? 'is-active' : ''}`}
              aria-pressed={viewMode === 'split'}
              onClick={() => onChangeViewMode?.('split')}
              title="Split 2D + 3D View"
            >
              <SplitIcon size={14} />
              <span>Split</span>
            </button>
          )}
          <button
            type="button"
            data-testid="view-3d"
            className={`seg-btn ${viewMode === '3d' ? 'is-active' : ''}`}
            aria-pressed={viewMode === '3d'}
            onClick={() => onChangeViewMode?.('3d')}
            title="3D Architectural View"
          >
            <CubeIcon size={14} />
            <span>3D</span>
          </button>
        </div>
      </div>

      {/* Right: Area + Unit + Uniform Utility Icons */}
      <div className="topbar-group topbar-right">
        <div className="area-unit-readout">
          <span
            className="total-area-readout tabular-nums"
            data-testid="total-area"
            title="Total habitable area across all floors"
          >
            {formatArea(totalArea, unit)}
          </span>
          <button
            type="button"
            className="unit-chip-btn tabular-nums"
            data-testid="unit-toggle"
            onClick={onToggleUnit}
            title={`Switch units (currently ${unit === 'ft' ? 'feet' : 'meters'})`}
          >
            {unit}
          </button>
        </div>

        <span className="topbar-sep hide-mobile" aria-hidden="true" />

        <button
          type="button"
          className="tb-icon-btn"
          data-testid="theme-toggle"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Studio theme' : 'Switch to Dark Blueprint theme'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
        </button>

        <button
          type="button"
          className="tb-icon-btn"
          data-testid="help-btn"
          onClick={onOpenHelp}
          title="Keyboard Shortcuts & Studio Guide (?)"
          aria-label="Keyboard shortcuts and guide"
        >
          <HelpIcon size={15} />
        </button>

        <button
          type="button"
          className={`tb-icon-btn ${inspectorOpen ? 'is-active' : ''}`}
          data-testid="inspector-toggle"
          aria-pressed={inspectorOpen}
          onClick={onToggleInspector}
          title={inspectorOpen ? 'Hide Inspector' : 'Show Inspector'}
          aria-label="Toggle inspector panel"
        >
          <SlidersIcon size={15} />
        </button>
      </div>
    </header>
  );
}

export default TopBar;
