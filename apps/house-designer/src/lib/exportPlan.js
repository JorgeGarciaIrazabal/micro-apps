import { formatArea, formatLength, serializePlan } from '../core/schema.js';
import { computeWallPierSegments, pointInRoom, wallLength, wallNormal } from '../core/geometry.js';
import { getRoomCategoryInfo } from '../core/catalog.js';
import { renderFurnitureSvgString } from '../components/FurnitureSymbol2D.jsx';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugifyName(name) {
  const base = String(name || 'floor-plan')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'floor-plan';
}

function triggerDownload(blob, filename) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadFloorplanJson(plan) {
  const json = serializePlan(plan);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const filename = `${slugifyName(plan?.name)}.floorplan.json`;
  triggerDownload(blob, filename);
  return filename;
}

function getExportPalette(theme) {
  if (theme === 'dark') {
    return {
      bg: '#0F141C',
      gridMajor: '#1C2636',
      roomStroke: '#2E3B4E',
      wallFill: '#243447',
      wallStroke: '#CBD5E1',
      halfWallFill: '#1B2838',
      doorLeafFill: '#33475E',
      doorInk: '#CBD5E1',
      doorArc: '#6E859E',
      windowGlass: 'rgba(125, 211, 252, 0.28)',
      windowGlassLine: '#7DD3FC',
      windowFrame: '#CBD5E1',
      archwayStroke: '#6E859E',
      dimLine: '#64748B',
      dimText: '#CBD5E1',
      dimBg: '#0F141C',
      labelInk: '#F1F5F9',
      labelSub: '#B8C7D9',
      labelHalo: 'rgba(15, 20, 28, 0.85)',
      titleBg: '#151D29',
      titleBorder: '#2A394E',
      titleText: '#F8FAFC',
      titleMuted: '#94A3B8',
    };
  }
  return {
    bg: '#F4F3EF',
    gridMajor: '#E4E2DA',
    roomStroke: '#D5D1C7',
    wallFill: '#1E293B',
    wallStroke: '#0F172A',
    halfWallFill: '#CBD5E1',
    doorLeafFill: '#F8FAFC',
    doorInk: '#334155',
    doorArc: '#8795A6',
    windowGlass: 'rgba(148, 197, 232, 0.30)',
    windowGlassLine: '#475569',
    windowFrame: '#334155',
    archwayStroke: '#8795A6',
    dimLine: '#94A3B8',
    dimText: '#334155',
    dimBg: '#F4F3EF',
    labelInk: '#14181F',
    labelSub: '#475569',
    labelHalo: 'rgba(255, 255, 255, 0.86)',
    titleBg: '#FFFFFF',
    titleBorder: '#DCE1E8',
    titleText: '#14181F',
    titleMuted: '#5B6472',
  };
}

function computeFloorBounds(floor, detectedRooms) {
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
  for (const r of detectedRooms || []) {
    for (const p of r.polygon || []) expand(p.x, p.y);
  }
  for (const f of floor?.furniture || []) {
    const rad = Math.hypot(f.width || 1, f.depth || 1) * 0.5;
    expand((f.x || 0) - rad, (f.y || 0) - rad);
    expand((f.x || 0) + rad, (f.y || 0) + rad);
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 12, maxY: 8 };
  }
  return { minX, minY, maxX, maxY };
}

function roomPathD(room) {
  const ringToD = (ring) => {
    if (!ring || ring.length === 0) return '';
    return `M ${ring.map((p) => `${p.x.toFixed(4)} ${p.y.toFixed(4)}`).join(' L ')} Z`;
  };
  const parts = [ringToD(room.polygon)];
  for (const hole of room.holes || []) {
    parts.push(ringToD(hole));
  }
  return parts.join(' ');
}

function renderOpeningSvg(op, wall, pal) {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return '';

  const ux = dx / len;
  const uy = dy / len;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const cx = wall.a.x + ux * op.offset;
  const cy = wall.a.y + uy * op.offset;
  const t = wall.thickness || 0.18;
  const w = op.width;
  const hw = w / 2;
  const leafT = Math.max(0.044, t * 0.28);

  const pieces = [];

  if (op.kind === 'window') {
    pieces.push(
      `<rect x="${(-hw).toFixed(4)}" y="${(-t * 0.42).toFixed(4)}" width="${w.toFixed(4)}" height="${(t * 0.84).toFixed(4)}" fill="${pal.windowGlass}" stroke="${pal.windowFrame}" stroke-width="0.024"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${(-hw).toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.windowFrame}" stroke-width="0.032"/>`,
      `<line x1="${hw.toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.windowFrame}" stroke-width="0.032"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.1).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(-t * 0.1).toFixed(4)}" stroke="${pal.windowGlassLine}" stroke-width="0.018"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(t * 0.1).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.1).toFixed(4)}" stroke="${pal.windowGlassLine}" stroke-width="0.018"/>`,
    );
    if (op.style === 'sliding-window' || op.style === 'casement-window') {
      pieces.push(`<line x1="0" y1="${(-t * 0.42).toFixed(4)}" x2="0" y2="${(t * 0.42).toFixed(4)}" stroke="${pal.windowFrame}" stroke-width="0.022"/>`);
    }
  } else if (op.style === 'archway') {
    pieces.push(
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.48).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(-t * 0.48).toFixed(4)}" stroke="${pal.archwayStroke}" stroke-width="0.018" stroke-dasharray="0.08 0.06"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(t * 0.48).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.48).toFixed(4)}" stroke="${pal.archwayStroke}" stroke-width="0.018" stroke-dasharray="0.08 0.06"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${(-hw).toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<line x1="${hw.toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
    );
  } else if (op.style === 'sliding-door') {
    pieces.push(
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.44).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(-t * 0.44).toFixed(4)}" stroke="${pal.windowFrame}" stroke-width="0.016" stroke-opacity="0.6"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(t * 0.44).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.44).toFixed(4)}" stroke="${pal.windowFrame}" stroke-width="0.016" stroke-opacity="0.6"/>`,
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${(-hw).toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<line x1="${hw.toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<rect x="${(-hw + 0.02).toFixed(4)}" y="${(-t * 0.28).toFixed(4)}" width="${(hw * 1.06).toFixed(4)}" height="${(t * 0.26).toFixed(4)}" fill="${pal.windowGlass}" stroke="${pal.doorInk}" stroke-width="0.022"/>`,
      `<rect x="-0.04" y="0.02" width="${(hw * 1.04).toFixed(4)}" height="${(t * 0.26).toFixed(4)}" fill="${pal.windowGlass}" stroke="${pal.doorInk}" stroke-width="0.022"/>`,
    );
  } else if (op.style === 'double-door') {
    const s = op.swingSide === -1 ? -1 : 1;
    const leaf = hw;
    const sweepFlagL = s > 0 ? 1 : 0;
    const sweepFlagR = s > 0 ? 0 : 1;
    const ly = s > 0 ? 0 : -leaf;
    pieces.push(
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${(-hw).toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<line x1="${hw.toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<rect x="${(-hw).toFixed(4)}" y="${ly.toFixed(4)}" width="${leafT.toFixed(4)}" height="${leaf.toFixed(4)}" fill="${pal.doorLeafFill}" stroke="${pal.doorInk}" stroke-width="0.022"/>`,
      `<rect x="${(hw - leafT).toFixed(4)}" y="${ly.toFixed(4)}" width="${leafT.toFixed(4)}" height="${leaf.toFixed(4)}" fill="${pal.doorLeafFill}" stroke="${pal.doorInk}" stroke-width="0.022"/>`,
      `<path d="M ${(-hw + leafT * 0.5).toFixed(4)} ${(s * leaf).toFixed(4)} A ${leaf.toFixed(4)} ${leaf.toFixed(4)} 0 0 ${sweepFlagL} 0 0" fill="none" stroke="${pal.doorArc}" stroke-width="0.018"/>`,
      `<path d="M ${(hw - leafT * 0.5).toFixed(4)} ${(s * leaf).toFixed(4)} A ${leaf.toFixed(4)} ${leaf.toFixed(4)} 0 0 ${sweepFlagR} 0 0" fill="none" stroke="${pal.doorArc}" stroke-width="0.018"/>`,
    );
  } else {
    const s = op.swingSide === -1 ? -1 : 1;
    const h = op.hingeSide === -1 ? -1 : 1;
    const hingeX = h === 1 ? -hw : hw;
    const latchX = -hingeX;
    const sweep = (h * s > 0) ? 0 : 1;
    const leafX = h === 1 ? -hw : hw - leafT;
    const leafY = s > 0 ? 0 : -w;
    pieces.push(
      `<line x1="${(-hw).toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${(-hw).toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<line x1="${hw.toFixed(4)}" y1="${(-t * 0.52).toFixed(4)}" x2="${hw.toFixed(4)}" y2="${(t * 0.52).toFixed(4)}" stroke="${pal.doorInk}" stroke-width="0.032"/>`,
      `<rect x="${leafX.toFixed(4)}" y="${leafY.toFixed(4)}" width="${leafT.toFixed(4)}" height="${w.toFixed(4)}" fill="${pal.doorLeafFill}" stroke="${pal.doorInk}" stroke-width="0.022"/>`,
      `<path d="M ${hingeX.toFixed(4)} ${(s * w).toFixed(4)} A ${w.toFixed(4)} ${w.toFixed(4)} 0 0 ${sweep} ${latchX.toFixed(4)} 0" fill="none" stroke="${pal.doorArc}" stroke-width="0.018"/>`,
    );
  }

  return `<g transform="translate(${cx.toFixed(4)} ${cy.toFixed(4)}) rotate(${angleDeg.toFixed(4)})">${pieces.join('')}</g>`;
}

function renderDimSegmentSvg(ax, ay, bx, by, nx, ny, dir, offsetDist, gapDist, label, pal) {
  const segLen = Math.hypot(bx - ax, by - ay);
  if (segLen < 0.08) return '';
  const ux = (bx - ax) / segLen;
  const uy = (by - ay) / segLen;
  const ox = nx * offsetDist * dir;
  const oy = ny * offsetDist * dir;
  const p1x = ax + ox;
  const p1y = ay + oy;
  const p2x = bx + ox;
  const p2y = by + oy;
  let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  if (angle > 90 || angle < -90) angle += 180;
  const tx = (p1x + p2x) * 0.5;
  const ty = (p1y + p2y) * 0.5;
  const tick = 0.095;
  const sx = (ux + nx * dir) * 0.7071 * tick;
  const sy = (uy + ny * dir) * 0.7071 * tick;
  const pillW = Math.max(0.75, label.length * 0.145 + 0.18);
  const pillH = 0.30;

  return (
    `<line x1="${p1x.toFixed(4)}" y1="${p1y.toFixed(4)}" x2="${p2x.toFixed(4)}" y2="${p2y.toFixed(4)}" stroke="${pal.dimLine}" stroke-width="0.018"/>`
    + `<line x1="${(ax + nx * gapDist * dir).toFixed(4)}" y1="${(ay + ny * gapDist * dir).toFixed(4)}" x2="${(p1x + nx * 0.09 * dir).toFixed(4)}" y2="${(p1y + ny * 0.09 * dir).toFixed(4)}" stroke="${pal.dimLine}" stroke-width="0.014"/>`
    + `<line x1="${(bx + nx * gapDist * dir).toFixed(4)}" y1="${(by + ny * gapDist * dir).toFixed(4)}" x2="${(p2x + nx * 0.09 * dir).toFixed(4)}" y2="${(p2y + ny * 0.09 * dir).toFixed(4)}" stroke="${pal.dimLine}" stroke-width="0.014"/>`
    + `<line x1="${(p1x - sx).toFixed(4)}" y1="${(p1y - sy).toFixed(4)}" x2="${(p1x + sx).toFixed(4)}" y2="${(p1y + sy).toFixed(4)}" stroke="${pal.dimLine}" stroke-width="0.026"/>`
    + `<line x1="${(p2x - sx).toFixed(4)}" y1="${(p2y - sy).toFixed(4)}" x2="${(p2x + sx).toFixed(4)}" y2="${(p2y + sy).toFixed(4)}" stroke="${pal.dimLine}" stroke-width="0.026"/>`
    + `<g transform="translate(${tx.toFixed(4)} ${ty.toFixed(4)}) rotate(${angle.toFixed(2)})">`
    + `<rect x="${(-pillW * 0.5).toFixed(4)}" y="${(-pillH * 0.5).toFixed(4)}" width="${pillW.toFixed(4)}" height="${pillH.toFixed(4)}" rx="0.06" fill="${pal.dimBg}"/>`
    + `<text x="0" y="0.07" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="0.20" font-weight="500" fill="${pal.dimText}">${escapeXml(label)}</text>`
    + '</g>'
  );
}

export function buildStandaloneSvg(plan, floor, detectedRooms = [], theme = 'light') {
  const pal = getExportPalette(theme);
  const unit = plan?.settings?.unit || 'm';
  const bounds = computeFloorBounds(floor, detectedRooms);
  const pad = 2.4;
  const footerH = 1.45;
  const floorHeight = floor?.height ?? 2.8;

  const vbX = bounds.minX - pad;
  const vbY = bounds.minY - pad;
  const vbW = Math.max(8, bounds.maxX - bounds.minX + pad * 2);
  const vbH = Math.max(6, bounds.maxY - bounds.minY + pad * 2 + footerH);

  const pxWidth = 1400;
  const pxHeight = Math.round((pxWidth * vbH) / vbW);

  const totalFloorArea = (detectedRooms || [])
    .filter((r) => r.floorMaterial !== 'void')
    .reduce((acc, r) => acc + (r.area || 0), 0);

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pxWidth}" height="${pxHeight}" viewBox="${vbX.toFixed(3)} ${vbY.toFixed(3)} ${vbW.toFixed(3)} ${vbH.toFixed(3)}">`,
  );

  // Explicit inline background
  parts.push(
    `<rect x="${vbX.toFixed(3)}" y="${vbY.toFixed(3)}" width="${vbW.toFixed(3)}" height="${vbH.toFixed(3)}" fill="${pal.bg}"/>`,
  );

  // 1m Grid lines (respect showGrid setting)
  if (plan?.settings?.showGrid !== false) {
    const gxStart = Math.floor(vbX);
    const gxEnd = Math.ceil(vbX + vbW);
    const gyStart = Math.floor(vbY);
    const gyEnd = Math.ceil(vbY + vbH - footerH);
    const gridLines = [];
    for (let x = gxStart; x <= gxEnd; x += 1) {
      gridLines.push(`<line x1="${x}" y1="${gyStart}" x2="${x}" y2="${gyEnd}" stroke="${pal.gridMajor}" stroke-width="0.018"/>`);
    }
    for (let y = gyStart; y <= gyEnd; y += 1) {
      gridLines.push(`<line x1="${gxStart}" y1="${y}" x2="${gxEnd}" y2="${y}" stroke="${pal.gridMajor}" stroke-width="0.018"/>`);
    }
    parts.push(`<g>${gridLines.join('')}</g>`);
  }

  // Rooms
  const roomSvgs = [];
  for (const room of detectedRooms || []) {
    const cat = getRoomCategoryInfo(room.category);
    const fill = room.tint || (theme === 'dark' ? cat.fillDark : cat.fillLight);
    const isVoid = room.floorMaterial === 'void';
    roomSvgs.push(
      `<path d="${roomPathD(room)}" fill="${escapeXml(fill)}" fill-opacity="${isVoid ? '0.5' : '0.96'}" fill-rule="evenodd" stroke="${pal.roomStroke}" stroke-width="0.02"${isVoid ? ' stroke-dasharray="0.14 0.1"' : ''}/>`,
    );
  }
  parts.push(`<g>${roomSvgs.join('')}</g>`);

  // Furniture (layered: rugs underneath, furniture middle, ceiling pendants & wall art on top)
  const furnSvgs = [];
  const orderedExportFurn = [...(floor?.furniture || [])].sort((a, b) => {
    const rank = (t) => (t === 'area-rug' ? 0 : (t === 'pendant-light' || t === 'wall-art' ? 2 : 1));
    return rank(a.type) - rank(b.type);
  });
  for (const item of orderedExportFurn) {
    const inner = renderFurnitureSvgString(item, { theme, selected: false });
    furnSvgs.push(
      `<g transform="translate(${item.x.toFixed(4)} ${item.y.toFixed(4)}) rotate(${(-item.rotation).toFixed(4)})">${inner}</g>`,
    );
  }
  parts.push(`<g>${furnSvgs.join('')}</g>`);

  // Walls with true carved opening piers, endpoint miters & Dark Blueprint / half-wall poché
  const openingsByWall = new Map();
  for (const op of floor?.openings || []) {
    if (!openingsByWall.has(op.wallId)) openingsByWall.set(op.wallId, []);
    openingsByWall.get(op.wallId).push(op);
  }

  const wallMap = new Map();
  const wallSvgs = [];
  for (const wall of floor?.walls || []) {
    wallMap.set(wall.id, wall);
    const len = wallLength(wall);
    if (len < 0.01) continue;
    const ux = (wall.b.x - wall.a.x) / len;
    const uy = (wall.b.y - wall.a.y) / len;
    const t = wall.thickness || 0.18;
    const piers = computeWallPierSegments(len, openingsByWall.get(wall.id) || []);
    const isHalfWall = wall.height != null && wall.height < floorHeight * 0.75;
    const coreFill = isHalfWall ? pal.halfWallFill : pal.wallFill;
    const needsOutline = theme === 'dark' || isHalfWall;
    const hasStart = piers.length > 0 && piers[0].start < 0.02;
    const hasEnd = piers.length > 0 && piers[piers.length - 1].end > len - 0.02;

    if (needsOutline) {
      for (const p of piers) {
        wallSvgs.push(
          `<line x1="${(wall.a.x + ux * p.start).toFixed(4)}" y1="${(wall.a.y + uy * p.start).toFixed(4)}" x2="${(wall.a.x + ux * p.end).toFixed(4)}" y2="${(wall.a.y + uy * p.end).toFixed(4)}" stroke="${pal.wallStroke}" stroke-width="${(t + 0.036).toFixed(4)}" stroke-linecap="butt"/>`,
        );
      }
      if (hasStart) wallSvgs.push(`<circle cx="${wall.a.x.toFixed(4)}" cy="${wall.a.y.toFixed(4)}" r="${(t * 0.5 + 0.018).toFixed(4)}" fill="${pal.wallStroke}"/>`);
      if (hasEnd) wallSvgs.push(`<circle cx="${wall.b.x.toFixed(4)}" cy="${wall.b.y.toFixed(4)}" r="${(t * 0.5 + 0.018).toFixed(4)}" fill="${pal.wallStroke}"/>`);
    }
    if (hasStart) wallSvgs.push(`<circle cx="${wall.a.x.toFixed(4)}" cy="${wall.a.y.toFixed(4)}" r="${(t * 0.5).toFixed(4)}" fill="${coreFill}"/>`);
    if (hasEnd) wallSvgs.push(`<circle cx="${wall.b.x.toFixed(4)}" cy="${wall.b.y.toFixed(4)}" r="${(t * 0.5).toFixed(4)}" fill="${coreFill}"/>`);
    for (const p of piers) {
      wallSvgs.push(
        `<line x1="${(wall.a.x + ux * p.start).toFixed(4)}" y1="${(wall.a.y + uy * p.start).toFixed(4)}" x2="${(wall.a.x + ux * p.end).toFixed(4)}" y2="${(wall.a.y + uy * p.end).toFixed(4)}" stroke="${coreFill}" stroke-width="${t.toFixed(4)}" stroke-linecap="butt"/>`,
      );
    }
  }
  parts.push(`<g>${wallSvgs.join('')}</g>`);

  // Openings
  const openSvgs = [];
  for (const op of floor?.openings || []) {
    const wall = wallMap.get(op.wallId);
    if (!wall) continue;
    openSvgs.push(renderOpeningSvg(op, wall, pal));
  }
  parts.push(`<g>${openSvgs.join('')}</g>`);

  // Clean architectural room labels with crisp fill-matched halo
  if (plan?.settings?.showRoomLabels !== false) {
    const labelSvgs = [];
    for (const room of detectedRooms || []) {
      const pt = room.interiorPoint || room.centroid;
      if (!pt) continue;
      labelSvgs.push(
        `<g transform="translate(${pt.x.toFixed(4)} ${pt.y.toFixed(4)})">`
        + `<text x="0" y="-0.06" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Inter, sans-serif" font-size="0.26" font-weight="600" fill="${pal.labelInk}" stroke="${pal.labelHalo}" stroke-width="0.06" stroke-linejoin="round" paint-order="stroke">${escapeXml(room.name)}</text>`
        + `<text x="0" y="0.21" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="0.21" fill="${pal.labelSub}" stroke="${pal.labelHalo}" stroke-width="0.055" stroke-linejoin="round" paint-order="stroke">${escapeXml(formatArea(room.area, unit))}</text>`
        + '</g>',
      );
    }
    parts.push(`<g>${labelSvgs.join('')}</g>`);
  }

  // Exterior dimensions with 45° architectural ticks + Tier-2 overall building totals
  if (plan?.settings?.showDimensions !== false) {
    const dimSvgs = [];
    for (const wall of floor?.walls || []) {
      const len = wallLength(wall);
      if (len < 0.8) continue;
      const n = wallNormal(wall);
      const midX = (wall.a.x + wall.b.x) * 0.5;
      const midY = (wall.a.y + wall.b.y) * 0.5;
      const probeRight = { x: midX + n.x * 0.35, y: midY + n.y * 0.35 };
      const probeLeft = { x: midX - n.x * 0.35, y: midY - n.y * 0.35 };
      const rightIn = (detectedRooms || []).some((r) => pointInRoom(probeRight, r));
      const leftIn = (detectedRooms || []).some((r) => pointInRoom(probeLeft, r));
      if (rightIn && leftIn) continue;
      const dir = rightIn && !leftIn ? -1 : 1;
      const tHalf = (wall.thickness || 0.18) * 0.5;
      dimSvgs.push(renderDimSegmentSvg(
        wall.a.x,
        wall.a.y,
        wall.b.x,
        wall.b.y,
        n.x,
        n.y,
        dir,
        tHalf + 0.56,
        tHalf + 0.12,
        formatLength(len, unit),
        pal,
      ));
    }

    if ((floor?.walls?.length || 0) >= 3 && bounds.maxX - bounds.minX >= 2 && bounds.maxY - bounds.minY >= 2) {
      dimSvgs.push(
        renderDimSegmentSvg(bounds.minX, bounds.minY, bounds.maxX, bounds.minY, 0, -1, 1, 1.25, 0.78, formatLength(bounds.maxX - bounds.minX, unit), pal),
        renderDimSegmentSvg(bounds.maxX, bounds.minY, bounds.maxX, bounds.maxY, 1, 0, 1, 1.25, 0.78, formatLength(bounds.maxY - bounds.minY, unit), pal),
      );
    }

    parts.push(`<g>${dimSvgs.join('')}</g>`);
  }

  // Title Block strip at bottom
  const tbX = vbX + 0.35;
  const tbY = vbY + vbH - footerH + 0.2;
  const tbW = vbW - 0.7;
  const tbH = footerH - 0.45;
  const roomCount = (detectedRooms || []).length;
  parts.push(
    `<rect x="${tbX.toFixed(3)}" y="${tbY.toFixed(3)}" width="${tbW.toFixed(3)}" height="${tbH.toFixed(3)}" rx="0.12" fill="${pal.titleBg}" stroke="${pal.titleBorder}" stroke-width="0.025"/>`,
    `<text x="${(tbX + 0.35).toFixed(3)}" y="${(tbY + 0.45).toFixed(3)}" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Inter, sans-serif" font-size="0.34" font-weight="700" fill="${pal.titleText}">${escapeXml(plan?.name || 'Floor Plan')}</text>`,
    `<text x="${(tbX + 0.35).toFixed(3)}" y="${(tbY + 0.78).toFixed(3)}" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Inter, sans-serif" font-size="0.22" fill="${pal.titleMuted}">${escapeXml(floor?.name || 'Ground Floor')} · ${roomCount} ${roomCount === 1 ? 'Room' : 'Rooms'}</text>`,
    `<text x="${(tbX + tbW - 0.35).toFixed(3)}" y="${(tbY + 0.45).toFixed(3)}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="0.30" font-weight="600" fill="${pal.titleText}">${escapeXml(formatArea(totalFloorArea, unit))}</text>`,
    `<text x="${(tbX + tbW - 0.35).toFixed(3)}" y="${(tbY + 0.78).toFixed(3)}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="0.19" fill="${pal.titleMuted}">Unit: ${unit === 'ft' ? 'ft / ft²' : 'm / m²'}</text>`,
  );

  parts.push('</svg>');
  return parts.join('');
}

export function downloadSvg(plan, floor, detectedRooms = [], theme = 'light') {
  const svgStr = buildStandaloneSvg(plan, floor, detectedRooms, theme);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const filename = `${slugifyName(plan?.name)}.svg`;
  triggerDownload(blob, filename);
  return svgStr;
}

export function downloadPng(plan, floor, detectedRooms = [], theme = 'light', scale = 2) {
  const svgStr = buildStandaloneSvg(plan, floor, detectedRooms, theme);
  const pal = getExportPalette(theme);
  const filename = `${slugifyName(plan?.name)}.png`;

  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const w = Math.max(1, (img.naturalWidth || 1400) * scale);
        const h = Math.max(1, (img.naturalHeight || 1000) * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            reject(new Error('Failed to encode PNG image.'));
            return;
          }
          triggerDownload(pngBlob, filename);
          resolve(filename);
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render floor plan SVG to PNG.'));
    };

    img.src = url;
  });
}
