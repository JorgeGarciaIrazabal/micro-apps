import React, { useMemo, useRef, useState } from 'react';
import { formatLength } from '../core/schema.js';
import { FURNITURE_CATALOG, FURNITURE_CATEGORIES } from '../core/catalog.js';
import { FurnitureSymbol2D } from './FurnitureSymbol2D.jsx';
import { CloseIcon, PlusIcon, SearchIcon } from './Icons.jsx';

const SHORT_CAT_LABELS = {
  all: 'All',
  living: 'Living',
  bedroom: 'Bedroom',
  kitchen: 'Kitchen',
  dining: 'Dining',
  bathroom: 'Bath',
  decor: 'Decor',
  office: 'Office',
  utility: 'Stairs & More',
};

export function FurnitureDrawer({
  open,
  onClose,
  activeType,
  isArmed,
  onSelectFurnitureType,
  onPlaceAtCenter,
  theme = 'light',
  unit = 'm',
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const searchRef = useRef(null);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FURNITURE_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q)
        || item.type.toLowerCase().includes(q)
        || item.category.toLowerCase().includes(q);
    });
  }, [query, category]);

  const allCategoryMatchCount = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || category === 'all') return 0;
    return FURNITURE_CATALOG.filter(
      (item) => item.label.toLowerCase().includes(q)
        || item.type.toLowerCase().includes(q)
        || item.category.toLowerCase().includes(q),
    ).length;
  }, [query, category]);

  if (!open) return null;

  return (
    <section
      className="furniture-drawer"
      data-testid="furniture-drawer"
      aria-label="Furniture and Fixtures Catalog"
    >
      <div className="drawer-header">
        <div className="drawer-head-left">
          <h2 className="drawer-title">Catalog</h2>
          <span className="drawer-count tabular-nums">{filteredItems.length}</span>
        </div>
        <button
          type="button"
          className="icon-close-btn"
          data-testid="close-catalog-btn"
          onClick={onClose}
          aria-label="Close catalog"
          title="Close Catalog (Esc)"
        >
          <CloseIcon size={15} />
        </button>
      </div>

      <div className="drawer-search-wrap">
        <div className="drawer-search-box">
          <SearchIcon size={14} className="drawer-search-icon" />
          <input
            ref={searchRef}
            type="search"
            data-testid="catalog-search-input"
            className="drawer-search-input"
            placeholder="Search furniture..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                if (query) {
                  setQuery('');
                } else {
                  e.currentTarget.blur();
                  onClose?.();
                }
              }
            }}
          />
          {query && (
            <button
              type="button"
              className="drawer-search-clear"
              onClick={() => {
                setQuery('');
                searchRef.current?.focus();
              }}
              aria-label="Clear search"
              title="Clear search"
            >
              <CloseIcon size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="drawer-cats-wrap">
        <div className="drawer-cats" role="tablist" aria-label="Furniture categories">
          {FURNITURE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              data-testid={`catalog-cat-${cat.id}`}
              className={`cat-pill ${category === cat.id ? 'is-active' : ''}`}
              onClick={() => setCategory(cat.id)}
            >
              {SHORT_CAT_LABELS[cat.id] || cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="drawer-grid-wrap">
        <div className="drawer-scroll">
          <div className="drawer-grid">
            {filteredItems.length === 0 ? (
              <div className="drawer-empty">
                <div>No items match “{query}”.</div>
                {allCategoryMatchCount > 0 && (
                  <button
                    type="button"
                    className="drawer-empty-btn"
                    onClick={() => setCategory('all')}
                  >
                    Search all categories ({allCategoryMatchCount})
                  </button>
                )}
              </div>
            ) : (
              filteredItems.map((item) => {
                const selected = isArmed && activeType === item.type;
                const span = Math.max(item.width, item.depth) * 1.24;
                const half = span / 2;
                return (
                  <div
                    key={item.type}
                    className={`catalog-tile ${selected ? 'is-active' : ''}`}
                  >
                    <button
                      type="button"
                      data-testid={`catalog-item-${item.type}`}
                      className="catalog-tile-main"
                      onClick={() => onSelectFurnitureType?.(item.type)}
                      title={`Click then place ${item.label} on plan`}
                    >
                      <div className="catalog-tile-preview">
                        <svg
                          viewBox={`${-half} ${-half} ${span} ${span}`}
                          width="42"
                          height="40"
                          aria-hidden="true"
                        >
                          <FurnitureSymbol2D
                            item={{
                              type: item.type,
                              width: item.width,
                              depth: item.depth,
                              color: item.defaultColor,
                            }}
                            selected={selected}
                            theme={theme}
                            px={span / 42}
                          />
                        </svg>
                      </div>
                      <div className="catalog-tile-name">{item.label}</div>
                      <div className="catalog-tile-dims tabular-nums">
                        {formatLength(item.width, unit, 1)} × {formatLength(item.depth, unit, 1)}
                      </div>
                    </button>

                    <button
                      type="button"
                      className="catalog-tile-add"
                      data-testid={`place-center-${item.type}`}
                      onClick={() => onPlaceAtCenter?.(item)}
                      aria-label={`Add ${item.label} to active room`}
                      title={`Quick add ${item.label} to active room`}
                    >
                      <PlusIcon size={12} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default FurnitureDrawer;
