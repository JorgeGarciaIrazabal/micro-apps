import React from 'react';

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHex(hex, fallback = '#8C6D46') {
  const raw = typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())
    ? hex.trim()
    : fallback;
  return {
    r: parseInt(raw.slice(1, 3), 16),
    g: parseInt(raw.slice(3, 5), 16),
    b: parseInt(raw.slice(5, 7), 16),
  };
}

function toHex({ r, g, b }) {
  const h = (v) => clampByte(v).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function mixHex(hexA, hexB, t) {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  return toHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function relativeLuminance(hex) {
  const { r, g, b } = parseHex(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function escapeAttr(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Generates pure SVG shape descriptors in local furniture coordinates:
 * centered at (0, 0), spanning [-w/2, +w/2] in X and [-d/2, +d/2] in Y.
 * Back/wall side = -d/2; front/facing side = +d/2.
 */
export function getFurnitureShapes(item, { theme = 'light', selected = false, px = 0 } = {}) {
  const w = Math.max(0.1, Number(item?.width) || 1.0);
  const d = Math.max(0.1, Number(item?.depth) || 1.0);
  const hw = w / 2;
  const hd = d / 2;
  const type = item?.type || 'generic';
  const base = item?.color || '#8C6D46';

  const isDark = theme === 'dark';
  const luma = relativeLuminance(base);

  // Unified architectural CAD drafting palette:
  // Light Studio: cohesive soft desaturated fills so walls stay dominant
  // Dark Blueprint: luminance-calibrated slate fills with zero glaring white stickers or vanishing dark blobs
  const ink = selected
    ? (isDark ? '#38BDF8' : '#2563EB')
    : (isDark ? '#CBD5E1' : '#3B4758');
  const subtleInk = isDark ? '#7E95B0' : '#64748B';

  let fillMain;
  let fillAccent;
  let fillLight;
  let pillowFill;

  if (isDark) {
    // Normalize every catalog item into a balanced blueprint mid-tone band
    if (luma < 0.36) {
      fillMain = mixHex(base, '#4A627C', 0.56);
    } else if (luma > 0.78) {
      fillMain = mixHex(base, '#243548', 0.76);
    } else {
      fillMain = mixHex(base, '#283A4E', 0.58);
    }
    fillAccent = mixHex(fillMain, '#141E2B', 0.38);
    fillLight = mixHex(fillMain, '#94AECB', 0.28);
    pillowFill = '#3D546E';
  } else {
    // Soften heavy dark bases toward architectural drafting paper so symbols unify cleanly
    const lightMix = luma < 0.42 ? 0.58 : luma < 0.65 ? 0.46 : 0.22;
    fillMain = mixHex(base, '#FBF9F5', lightMix);
    fillAccent = mixHex(fillMain, '#334155', 0.16);
    fillLight = mixHex(fillMain, '#FFFFFF', 0.62);
    pillowFill = '#FFFFFF';
  }

  const baseSw = Math.max(0.02, Math.min(0.032, Math.min(w, d) * 0.034));
  const sw = px > 0 ? Math.max(baseSw, 1.0 * px) : baseSw;
  const thinSw = sw * 0.72;
  const shapes = [];

  const rect = (x, y, rw, rd, opts = {}) => {
    shapes.push({
      tag: 'rect',
      x,
      y,
      width: rw,
      height: rd,
      rx: opts.rx ?? 0,
      fill: opts.fill ?? fillMain,
      stroke: opts.stroke ?? ink,
      strokeWidth: opts.strokeWidth ?? sw,
      strokeDasharray: opts.dash,
      fillOpacity: opts.fillOpacity,
    });
  };

  const line = (x1, y1, x2, y2, opts = {}) => {
    shapes.push({
      tag: 'line',
      x1,
      y1,
      x2,
      y2,
      stroke: opts.stroke ?? ink,
      strokeWidth: opts.strokeWidth ?? thinSw,
      strokeDasharray: opts.dash,
      strokeLinecap: 'round',
    });
  };

  const circle = (cx, cy, r, opts = {}) => {
    shapes.push({
      tag: 'circle',
      cx,
      cy,
      r,
      fill: opts.fill ?? 'none',
      stroke: opts.stroke ?? ink,
      strokeWidth: opts.strokeWidth ?? thinSw,
    });
  };

  const ellipse = (cx, cy, rx, ry, opts = {}) => {
    shapes.push({
      tag: 'ellipse',
      cx,
      cy,
      rx,
      ry,
      fill: opts.fill ?? fillLight,
      stroke: opts.stroke ?? ink,
      strokeWidth: opts.strokeWidth ?? thinSw,
    });
  };

  const path = (dStr, opts = {}) => {
    shapes.push({
      tag: 'path',
      d: dStr,
      fill: opts.fill ?? 'none',
      stroke: opts.stroke ?? ink,
      strokeWidth: opts.strokeWidth ?? thinSw,
      strokeDasharray: opts.dash,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    });
  };

  switch (type) {
    case 'sofa-3seat': {
      const armW = Math.min(0.18, w * 0.11);
      const backD = Math.min(0.22, d * 0.26);
      const r = Math.min(0.06, armW * 0.4);
      rect(-hw, -hd, w, d, { rx: r, fill: fillMain });
      // Backrest
      rect(-hw, -hd, w, backD, { rx: r * 0.7, fill: fillAccent });
      // Left & right armrests
      rect(-hw, -hd + backD * 0.35, armW, d - backD * 0.35, { rx: r * 0.7, fill: fillAccent });
      rect(hw - armW, -hd + backD * 0.35, armW, d - backD * 0.35, { rx: r * 0.7, fill: fillAccent });
      // 3 cushion dividers
      const seatW = w - armW * 2;
      line(-hw + armW + seatW / 3, -hd + backD, -hw + armW + seatW / 3, hd - 0.03, { stroke: subtleInk });
      line(-hw + armW + (2 * seatW) / 3, -hd + backD, -hw + armW + (2 * seatW) / 3, hd - 0.03, { stroke: subtleInk });
      break;
    }

    case 'sofa-sectional': {
      const armW = Math.min(0.18, w * 0.08);
      const backD = Math.min(0.22, d * 0.14);
      const mainD = Math.min(d * 0.54, 0.96);
      const chaiseW = Math.min(w * 0.38, 1.0);
      const r = 0.05;
      // L-body outline path
      const dStr = `M ${-hw + r} ${-hd} H ${hw - r} Q ${hw} ${-hd} ${hw} ${-hd + r} V ${hd - r} Q ${hw} ${hd} ${hw - r} ${hd} H ${hw - chaiseW + r} Q ${hw - chaiseW} ${hd} ${hw - chaiseW} ${hd - r} V ${-hd + mainD} H ${-hw + r} Q ${-hw} ${-hd + mainD} ${-hw} ${-hd + mainD - r} V ${-hd + r} Q ${-hw} ${-hd} ${-hw + r} ${-hd} Z`;
      path(dStr, { fill: fillMain, strokeWidth: sw });
      // Backrest along north
      rect(-hw, -hd, w, backD, { rx: r * 0.7, fill: fillAccent });
      // Left arm & right arm
      rect(-hw, -hd + backD * 0.3, armW, mainD - backD * 0.3, { rx: r * 0.6, fill: fillAccent });
      rect(hw - armW, -hd + backD * 0.3, armW, d - backD * 0.3, { rx: r * 0.6, fill: fillAccent });
      // Cushion seams
      const innerW = w - armW - chaiseW;
      line(-hw + armW + innerW * 0.5, -hd + backD, -hw + armW + innerW * 0.5, -hd + mainD - 0.03, { stroke: subtleInk });
      line(hw - chaiseW, -hd + backD, hw - chaiseW, -hd + mainD, { stroke: subtleInk });
      line(hw - chaiseW + 0.04, -hd + mainD, hw - armW - 0.02, -hd + mainD, { stroke: subtleInk });
      break;
    }

    case 'armchair': {
      const armW = Math.min(0.16, w * 0.19);
      const backD = Math.min(0.2, d * 0.25);
      const r = 0.06;
      rect(-hw, -hd, w, d, { rx: r, fill: fillMain });
      rect(-hw, -hd, w, backD, { rx: r * 0.7, fill: fillAccent });
      rect(-hw, -hd + backD * 0.3, armW, d - backD * 0.3, { rx: r * 0.6, fill: fillAccent });
      rect(hw - armW, -hd + backD * 0.3, armW, d - backD * 0.3, { rx: r * 0.6, fill: fillAccent });
      break;
    }

    case 'coffee-table': {
      const r = Math.min(0.08, Math.min(w, d) * 0.14);
      rect(-hw, -hd, w, d, { rx: r, fill: fillMain });
      rect(-hw + 0.06, -hd + 0.06, Math.max(0.05, w - 0.12), Math.max(0.05, d - 0.12), {
        rx: r * 0.6,
        fill: fillLight,
        stroke: subtleInk,
        strokeWidth: thinSw * 0.8,
        fillOpacity: 0.35,
      });
      break;
    }

    case 'tv-console': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillMain });
      // TV screen profile near back (-d/2)
      const tvW = w * 0.74;
      const tvD = Math.min(0.06, d * 0.18);
      rect(-tvW / 2, -hd + d * 0.22, tvW, tvD, { rx: 0.015, fill: ink, stroke: ink, strokeWidth: thinSw * 0.7 });
      line(-tvW * 0.15, -hd + d * 0.22 + tvD, tvW * 0.15, -hd + d * 0.22 + tvD, { stroke: subtleInk });
      break;
    }

    case 'bookshelf': {
      rect(-hw, -hd, w, d, { rx: 0.015, fill: fillMain });
      const bays = Math.max(2, Math.round(w / 0.4));
      for (let i = 1; i < bays; i += 1) {
        const bx = -hw + (w * i) / bays;
        line(bx, -hd + 0.02, bx, hd - 0.02, { stroke: subtleInk });
      }
      line(-hw + 0.03, 0, hw - 0.03, 0, { stroke: subtleInk, dash: '0.06 0.04' });
      break;
    }

    case 'bed-queen':
    case 'bed-king': {
      const headD = Math.min(0.12, d * 0.07);
      const r = 0.04;
      rect(-hw, -hd, w, d, { rx: r, fill: fillLight });
      // Headboard
      rect(-hw, -hd, w, headD, { rx: 0.02, fill: fillAccent });
      // Duvet / folded blanket (bottom 64%)
      const duvetTop = -hd + d * 0.36;
      rect(-hw + 0.02, duvetTop, w - 0.04, hd - duvetTop - 0.02, { rx: 0.02, fill: fillMain });
      // Folded cuff at top of duvet
      line(-hw + 0.03, duvetTop + 0.14, hw - 0.03, duvetTop + 0.14, { stroke: subtleInk });
      // Twin pillows
      const pw = (w - 0.22) * 0.5;
      const pd = Math.min(0.38, d * 0.19);
      const py = -hd + headD + 0.07;
      rect(-hw + 0.07, py, pw, pd, { rx: 0.05, fill: pillowFill, stroke: subtleInk });
      rect(0.04, py, pw, pd, { rx: 0.05, fill: pillowFill, stroke: subtleInk });
      break;
    }

    case 'bed-single': {
      const headD = Math.min(0.11, d * 0.065);
      rect(-hw, -hd, w, d, { rx: 0.04, fill: fillLight });
      rect(-hw, -hd, w, headD, { rx: 0.02, fill: fillAccent });
      const duvetTop = -hd + d * 0.36;
      rect(-hw + 0.02, duvetTop, w - 0.04, hd - duvetTop - 0.02, { rx: 0.02, fill: fillMain });
      line(-hw + 0.03, duvetTop + 0.12, hw - 0.03, duvetTop + 0.12, { stroke: subtleInk });
      const pw = w * 0.68;
      const pd = Math.min(0.36, d * 0.18);
      rect(-pw / 2, -hd + headD + 0.07, pw, pd, { rx: 0.05, fill: pillowFill, stroke: subtleInk });
      break;
    }

    case 'nightstand': {
      rect(-hw, -hd, w, d, { rx: 0.03, fill: fillMain });
      circle(0, -0.02, Math.min(w, d) * 0.22, { fill: fillLight, stroke: subtleInk });
      line(-w * 0.2, hd - 0.03, w * 0.2, hd - 0.03, { stroke: ink });
      break;
    }

    case 'wardrobe': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillMain });
      line(-hw + 0.04, 0, hw - 0.04, 0, { stroke: subtleInk, dash: '0.07 0.05' });
      const doors = Math.max(2, Math.round(w / 0.55));
      for (let i = 1; i < doors; i += 1) {
        const dx = -hw + (w * i) / doors;
        line(dx, hd - 0.06, dx, hd, { stroke: ink });
      }
      // Subtle diagonal brace / clothes hanger hint
      line(-hw + 0.08, -hd + 0.08, hw - 0.08, hd - 0.08, { stroke: subtleInk, strokeWidth: thinSw * 0.6 });
      break;
    }

    case 'kitchen-counter': {
      rect(-hw, -hd, w, d, { rx: 0.015, fill: fillMain });
      // Backsplash line at -d/2
      line(-hw, -hd + 0.05, hw, -hd + 0.05, { stroke: subtleInk });
      const bays = Math.max(2, Math.round(w / 0.65));
      for (let i = 1; i < bays; i += 1) {
        const bx = -hw + (w * i) / bays;
        line(bx, -hd + 0.05, bx, hd, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      }
      break;
    }

    case 'kitchen-island': {
      rect(-hw, -hd, w, d, { rx: 0.03, fill: fillMain });
      rect(-hw + 0.05, -hd + 0.05, w - 0.1, d - 0.1, {
        rx: 0.02,
        fill: fillLight,
        stroke: subtleInk,
        fillOpacity: 0.45,
      });
      // Seating overhang bar line
      line(-hw + 0.06, hd - d * 0.24, hw - 0.06, hd - d * 0.24, { stroke: subtleInk, dash: '0.05 0.04' });
      break;
    }

    case 'sink-kitchen': {
      rect(-hw, -hd, w, d, { rx: 0.015, fill: fillMain });
      const bw = w * 0.72;
      const bd = d * 0.66;
      rect(-bw / 2, -bd / 2 + 0.03, bw, bd, { rx: 0.04, fill: fillLight, stroke: ink });
      // Divider for double basin if wide enough
      if (w >= 0.75) {
        line(0, -bd / 2 + 0.05, 0, bd / 2 + 0.01, { stroke: subtleInk });
        circle(-bw * 0.25, 0.03, 0.03, { fill: subtleInk });
        circle(bw * 0.25, 0.03, 0.03, { fill: subtleInk });
      } else {
        circle(0, 0.03, 0.035, { fill: subtleInk });
      }
      // Faucet stem
      line(0, -hd + 0.04, 0, -bd / 2 + 0.11, { stroke: ink, strokeWidth: sw });
      break;
    }

    case 'stove-range': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillMain });
      const pad = 0.06;
      const cooktopFill = isDark ? '#1A2433' : '#334155';
      const burnerStroke = isDark ? '#CBD5E1' : '#E2E8F0';
      rect(-hw + pad, -hd + pad, w - pad * 2, d - pad * 2.2, { rx: 0.02, fill: cooktopFill });
      const bx = w * 0.22;
      const by = d * 0.19;
      const brSmall = Math.min(w, d) * 0.13;
      const brLarge = Math.min(w, d) * 0.16;
      circle(-bx, -by - 0.02, brLarge, { stroke: burnerStroke });
      circle(bx, -by - 0.02, brSmall, { stroke: burnerStroke });
      circle(-bx, by - 0.02, brSmall, { stroke: burnerStroke });
      circle(bx, by - 0.02, brLarge, { stroke: burnerStroke });
      // Control knobs along front edge
      line(-hw + 0.1, hd - 0.045, hw - 0.1, hd - 0.045, { stroke: subtleInk, dash: '0.03 0.06' });
      break;
    }

    case 'fridge': {
      rect(-hw, -hd, w, d, { rx: 0.03, fill: fillMain });
      line(-hw, hd - 0.07, hw, hd - 0.07, { stroke: subtleInk });
      // Twin French door seam + handles
      line(0, hd - 0.07, 0, hd, { stroke: ink });
      line(-0.08, hd - 0.035, -0.04, hd - 0.035, { stroke: ink, strokeWidth: sw });
      line(0.04, hd - 0.035, 0.08, hd - 0.035, { stroke: ink, strokeWidth: sw });
      // Diagonal architectural appliance cross
      line(-hw + 0.05, -hd + 0.05, hw - 0.05, hd - 0.09, { stroke: subtleInk, strokeWidth: thinSw * 0.6 });
      break;
    }

    case 'dining-table-6': {
      rect(-hw, -hd, w, d, { rx: 0.04, fill: fillMain });
      rect(-hw + 0.07, -hd + 0.07, w - 0.14, d - 0.14, {
        rx: 0.02,
        fill: fillLight,
        stroke: subtleInk,
        fillOpacity: 0.25,
      });
      break;
    }

    case 'dining-table-4': {
      const r = Math.min(hw, hd);
      circle(0, 0, r, { fill: fillMain, stroke: ink, strokeWidth: sw });
      circle(0, 0, r * 0.72, { fill: fillLight, stroke: subtleInk, fillOpacity: 0.22 });
      break;
    }

    case 'dining-chair': {
      const r = 0.04;
      rect(-hw, -hd + 0.06, w, d - 0.06, { rx: r, fill: fillMain });
      // Backrest bar at -d/2
      rect(-hw, -hd, w, Math.min(0.08, d * 0.18), { rx: 0.025, fill: fillAccent });
      break;
    }

    case 'toilet': {
      const tankD = Math.min(0.2, d * 0.3);
      rect(-hw, -hd, w, tankD, { rx: 0.03, fill: fillLight });
      const bowlRy = (d - tankD) * 0.48;
      const bowlCy = -hd + tankD + bowlRy;
      ellipse(0, bowlCy, hw * 0.88, bowlRy, { fill: fillLight, stroke: ink, strokeWidth: sw });
      ellipse(0, bowlCy + 0.02, hw * 0.56, bowlRy * 0.66, { fill: fillMain, stroke: subtleInk });
      break;
    }

    case 'vanity-sink': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillMain });
      const bw = Math.min(0.52, w * 0.58);
      const bd = d * 0.66;
      rect(-bw / 2, -bd / 2 + 0.02, bw, bd, { rx: 0.06, fill: fillLight, stroke: ink });
      circle(0, 0.03, 0.03, { fill: subtleInk });
      circle(0, -hd + 0.06, 0.025, { fill: ink });
      break;
    }

    case 'shower': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillLight, fillOpacity: 0.75 });
      // Cross drain slope lines
      line(-hw + 0.04, -hd + 0.04, hw - 0.04, hd - 0.04, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      line(hw - 0.04, -hd + 0.04, -hw + 0.04, hd - 0.04, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      circle(0, 0, 0.045, { fill: fillAccent, stroke: ink });
      // Glass enclosure highlight on front/side
      line(-hw, hd, hw * 0.35, hd, { stroke: ink, strokeWidth: sw * 1.3 });
      break;
    }

    case 'bathtub': {
      rect(-hw, -hd, w, d, { rx: 0.08, fill: fillMain });
      const pad = 0.08;
      rect(-hw + pad, -hd + pad, w - pad * 2, d - pad * 2, {
        rx: Math.min(0.28, (d - pad * 2) * 0.45),
        fill: fillLight,
        stroke: ink,
      });
      circle(-hw + pad + 0.14, 0, 0.035, { fill: subtleInk });
      line(-hw + 0.04, 0, -hw + pad + 0.06, 0, { stroke: ink, strokeWidth: sw });
      break;
    }

    case 'desk': {
      rect(-hw, -hd, w, d, { rx: 0.025, fill: fillMain });
      // Monitor silhouette near back (-d/2)
      const mw = Math.min(0.62, w * 0.45);
      rect(-mw / 2, -hd + 0.08, mw, 0.045, { rx: 0.01, fill: ink, stroke: ink });
      // Desk pad
      rect(-mw * 0.42, 0.02, mw * 0.84, d * 0.34, { rx: 0.02, fill: fillLight, stroke: subtleInk, fillOpacity: 0.5 });
      break;
    }

    case 'office-chair': {
      const r = Math.min(hw, hd) * 0.78;
      // 5-star caster hints
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        line(0, 0, Math.cos(a) * r, Math.sin(a) * r, { stroke: subtleInk });
      }
      rect(-hw * 0.74, -hd * 0.62, w * 0.74, d * 0.66, { rx: 0.08, fill: fillMain });
      rect(-hw * 0.78, -hd * 0.88, w * 0.78, d * 0.22, { rx: 0.04, fill: fillAccent });
      break;
    }

    case 'patio-lounger': {
      rect(-hw, -hd, w, d, { rx: 0.05, fill: fillMain });
      rect(-hw + 0.05, -hd + 0.05, w - 0.1, d * 0.34, { rx: 0.03, fill: fillLight });
      // Slats
      const slats = 4;
      for (let i = 1; i <= slats; i += 1) {
        const sy = -hd + d * 0.42 + ((d * 0.52) * i) / (slats + 1);
        line(-hw + 0.06, sy, hw - 0.06, sy, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      }
      break;
    }

    case 'straight-stairs': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillLight });
      const steps = Math.max(8, Math.round(d / 0.24));
      for (let i = 1; i < steps; i += 1) {
        const ty = -hd + (d * i) / steps;
        line(-hw + 0.04, ty, hw - 0.04, ty, { stroke: subtleInk });
      }
      // Architectural side stringers & handrails
      line(-hw + 0.04, -hd, -hw + 0.04, hd, { stroke: ink, strokeWidth: sw });
      line(hw - 0.04, -hd, hw - 0.04, hd, { stroke: ink, strokeWidth: sw });
      // Diagonal architectural CAD cut-line
      const cutY = -hd + d * 0.62;
      line(-hw, cutY + 0.12, hw, cutY - 0.12, { stroke: ink, strokeWidth: thinSw, dash: '0.14 0.06' });
      // Center UP walk-line arrow (-d/2 -> +d/2)
      const arrowY1 = -hd + d * 0.14;
      const arrowY2 = hd - d * 0.14;
      line(0, arrowY1, 0, arrowY2, { stroke: ink, strokeWidth: sw });
      circle(0, arrowY1, 0.05, { fill: ink });
      path(`M ${-w * 0.18} ${arrowY2 - 0.18} L 0 ${arrowY2} L ${w * 0.18} ${arrowY2 - 0.18}`, { strokeWidth: sw });
      break;
    }

    case 'l-stairs': {
      const legW = w * 0.48;
      const legD = d * 0.48;
      // L-shaped stair outline
      const dStr = `M ${-hw} ${-hd} H ${hw} V ${-hd + legD} H ${-hw + legW} V ${hd} H ${-hw} Z`;
      path(dStr, { fill: fillLight, strokeWidth: sw });
      // Corner landing square at (-hw, -hd) -> (-hw + legW, -hd + legD)
      line(-hw + legW, -hd, -hw + legW, -hd + legD, { stroke: subtleInk });
      line(-hw, -hd + legD, -hw + legW, -hd + legD, { stroke: subtleInk });
      // Treads on bottom vertical leg
      const vSteps = 6;
      for (let i = 1; i < vSteps; i += 1) {
        const ty = -hd + legD + ((d - legD) * i) / vSteps;
        line(-hw + 0.03, ty, -hw + legW - 0.03, ty, { stroke: subtleInk });
      }
      // Treads on right horizontal leg
      const hSteps = 6;
      for (let i = 1; i < hSteps; i += 1) {
        const tx = -hw + legW + ((w - legW) * i) / hSteps;
        line(tx, -hd + 0.03, tx, -hd + legD - 0.03, { stroke: subtleInk });
      }
      // Directional L-path arrow from bottom leg around landing to right leg
      const cx = -hw + legW * 0.5;
      const cy = -hd + legD * 0.5;
      circle(cx, hd - 0.16, 0.048, { fill: ink });
      path(`M ${cx} ${hd - 0.16} V ${cy} H ${hw - 0.16}`, { strokeWidth: sw });
      path(`M ${hw - 0.32} ${cy - 0.14} L ${hw - 0.16} ${cy} L ${hw - 0.32} ${cy + 0.14}`, { strokeWidth: sw });
      break;
    }

    case 'u-stairs': {
      const wellW = Math.max(0.12, Math.min(0.24, w * 0.08));
      const flightW = (w - wellW) * 0.5;
      const landingD = Math.max(0.85, Math.min(1.15, d * 0.34, d * 0.48));
      const landY = -hd + landingD;
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillLight });
      // Center open light well
      rect(-wellW * 0.5, landY, wellW, d - landingD, { fill: fillAccent, stroke: ink, strokeWidth: sw });
      // Landing divider line
      line(-hw, landY, hw, landY, { stroke: subtleInk });
      // Treads on both lower (-X) and upper (+X) flights
      const runLen = d - landingD;
      const fSteps = 7;
      for (let i = 1; i < fSteps; i += 1) {
        const ty = landY + (runLen * i) / fSteps;
        line(-hw + 0.03, ty, -wellW * 0.5 - 0.02, ty, { stroke: subtleInk });
        line(wellW * 0.5 + 0.02, ty, hw - 0.03, ty, { stroke: subtleInk });
      }
      // U-turn UP arrow: up left flight -> across landing -> down right flight to +hd exit
      const lx = -hw + flightW * 0.5;
      const rx = hw - flightW * 0.5;
      const ly = -hd + landingD * 0.5;
      circle(lx, hd - 0.16, 0.048, { fill: ink });
      path(`M ${lx} ${hd - 0.16} V ${ly} H ${rx} V ${hd - 0.16}`, { strokeWidth: sw });
      path(`M ${rx - 0.14} ${hd - 0.32} L ${rx} ${hd - 0.16} L ${rx + 0.14} ${hd - 0.32}`, { strokeWidth: sw });
      break;
    }

    case 'spiral-stairs': {
      const r = Math.min(hw, hd);
      const colR = Math.max(0.08, Math.min(0.13, r * 0.14));
      circle(0, 0, r, { fill: fillLight, stroke: ink, strokeWidth: sw });
      // Radial fan treads over 270 deg (+Y -> +X -> -Y -> -X)
      const steps = 12;
      const startAng = Math.PI * 0.5;
      const sweep = Math.PI * 1.5;
      for (let i = 0; i <= steps; i += 1) {
        const a = startAng - (sweep * i) / steps;
        line(Math.cos(a) * colR, Math.sin(a) * colR, Math.cos(a) * r, Math.sin(a) * r, {
          stroke: i === 0 || i === steps ? ink : subtleInk,
          strokeWidth: i === 0 || i === steps ? sw * 0.9 : thinSw,
        });
      }
      // Central column
      circle(0, 0, colR, { fill: fillAccent, stroke: ink, strokeWidth: sw });
      // Curved UP walk arc from +Y around to -X
      const wr = r * 0.62;
      circle(0, wr, 0.045, { fill: ink });
      path(`M 0 ${wr} A ${wr} ${wr} 0 1 0 ${-wr} 0`, { strokeWidth: sw });
      path(`M ${-wr - 0.1} ${0.14} L ${-wr} 0 L ${-wr + 0.12} ${0.12}`, { strokeWidth: sw });
      break;
    }

    case 'area-rug': {
      rect(-hw, -hd, w, d, {
        rx: 0.03,
        fill: fillMain,
        fillOpacity: isDark ? 0.36 : 0.42,
        stroke: selected ? ink : subtleInk,
        strokeWidth: selected ? sw : thinSw,
      });
      const inset = Math.min(0.14, Math.min(w, d) * 0.09);
      rect(-hw + inset, -hd + inset, Math.max(0.08, w - inset * 2), Math.max(0.08, d - inset * 2), {
        rx: 0.015,
        fill: 'none',
        stroke: subtleInk,
        strokeWidth: thinSw * 0.8,
        dash: '0.1 0.06',
      });
      // Subtle architectural woven center diamond motif
      const dw = Math.min(hw * 0.42, 0.55);
      const dd = Math.min(hd * 0.42, 0.42);
      path(`M 0 ${-dd} L ${dw} 0 L 0 ${dd} L ${-dw} 0 Z`, {
        stroke: subtleInk,
        strokeWidth: thinSw * 0.72,
      });
      // Soft woven fringe ticks on left & right ends
      const ticks = Math.max(4, Math.min(10, Math.round(d / 0.28)));
      for (let i = 1; i < ticks; i += 1) {
        const ty = -hd + (d * i) / ticks;
        line(-hw - 0.045, ty, -hw, ty, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
        line(hw, ty, hw + 0.045, ty, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      }
      break;
    }

    case 'potted-plant': {
      const r = Math.min(hw, hd) * 0.92;
      const potR = r * 0.48;
      // Architectural botanical rosette canopy (7 organic radial fronds)
      const fronds = 7;
      for (let i = 0; i < fronds; i += 1) {
        const a = (i / fronds) * Math.PI * 2 - Math.PI * 0.5;
        const tipX = Math.cos(a) * r;
        const tipY = Math.sin(a) * r;
        const leftX = Math.cos(a - 0.45) * r * 0.58;
        const leftY = Math.sin(a - 0.45) * r * 0.58;
        const rightX = Math.cos(a + 0.45) * r * 0.58;
        const rightY = Math.sin(a + 0.45) * r * 0.58;
        path(`M 0 0 Q ${leftX} ${leftY} ${tipX} ${tipY} Q ${rightX} ${rightY} 0 0 Z`, {
          fill: i % 2 === 0 ? fillMain : fillLight,
          stroke: ink,
          strokeWidth: thinSw * 0.85,
        });
      }
      circle(0, 0, potR, { fill: fillLight, stroke: ink, strokeWidth: sw * 0.85 });
      circle(0, 0, potR * 0.36, { fill: fillAccent, stroke: subtleInk, strokeWidth: thinSw * 0.75 });
      break;
    }

    case 'floor-lamp': {
      const r = Math.min(hw, hd) * 0.72;
      circle(0, -hd * 0.22, r * 0.46, { fill: fillAccent, stroke: subtleInk, strokeWidth: thinSw });
      line(0, -hd * 0.22, 0, hd * 0.22, { stroke: ink, strokeWidth: sw * 0.9 });
      circle(0, hd * 0.22, r, { fill: fillLight, stroke: ink, strokeWidth: sw });
      circle(0, hd * 0.22, r * 0.28, { fill: fillMain, stroke: subtleInk, strokeWidth: thinSw });
      line(-r * 0.52, hd * 0.22, r * 0.52, hd * 0.22, { stroke: subtleInk, strokeWidth: thinSw * 0.75 });
      line(0, hd * 0.22 - r * 0.52, 0, hd * 0.22 + r * 0.52, { stroke: subtleInk, strokeWidth: thinSw * 0.75 });
      break;
    }

    case 'wall-art': {
      rect(-hw, -hd, w, d, { rx: 0.012, fill: fillAccent, stroke: ink, strokeWidth: sw });
      // Subtle front-facing canvas edge cue (+hd side)
      line(-hw + 0.06, hd * 0.45, hw - 0.06, hd * 0.45, { stroke: fillLight, strokeWidth: thinSw });
      break;
    }

    case 'pendant-light': {
      // Classic reflected-ceiling-plan (RCP) fixture symbol — open & unobtrusive over tables
      const globes = w >= 0.7 ? 3 : 1;
      if (globes > 1) {
        line(-hw * 0.86, 0, hw * 0.86, 0, {
          stroke: selected ? ink : subtleInk,
          strokeWidth: thinSw,
          dash: '0.07 0.05',
        });
      }
      const gr = Math.min(hd * 0.55, 0.11);
      for (let i = 0; i < globes; i += 1) {
        const gx = globes === 1 ? 0 : -hw * 0.68 + (i * (hw * 1.36)) / (globes - 1);
        circle(gx, 0, gr, { fill: fillLight, stroke: selected ? ink : subtleInk, strokeWidth: sw * 0.85 });
        circle(gx, 0, gr * 0.34, { fill: selected ? ink : subtleInk, stroke: 'none' });
      }
      break;
    }

    case 'sideboard-decor': {
      rect(-hw, -hd, w, d, { rx: 0.02, fill: fillMain });
      // Back wall mirror indicator bar along -d/2
      line(-hw * 0.52, -hd + 0.03, hw * 0.52, -hd + 0.03, { stroke: ink, strokeWidth: sw * 1.2 });
      // Fluted door dividers & tabletop decor silhouettes (vase + lamp)
      line(-hw + 0.05, hd - 0.04, hw - 0.05, hd - 0.04, { stroke: subtleInk, strokeWidth: thinSw * 0.75 });
      circle(-hw * 0.66, 0.02, Math.min(d * 0.24, 0.09), { fill: fillLight, stroke: subtleInk });
      circle(hw * 0.66, 0.02, Math.min(d * 0.28, 0.11), { fill: fillLight, stroke: ink });
      break;
    }

    default: {
      rect(-hw, -hd, w, d, { rx: 0.04, fill: fillMain });
      line(-hw + 0.05, -hd + 0.05, hw - 0.05, hd - 0.05, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      line(hw - 0.05, -hd + 0.05, -hw + 0.05, hd - 0.05, { stroke: subtleInk, strokeWidth: thinSw * 0.7 });
      break;
    }
  }

  return shapes;
}

export function renderFurnitureSvgString(item, options = {}) {
  const shapes = getFurnitureShapes(item, options);
  const parts = shapes.map((s) => {
    if (s.tag === 'rect') {
      const dash = s.strokeDasharray ? ` stroke-dasharray="${escapeAttr(s.strokeDasharray)}"` : '';
      const fo = s.fillOpacity !== undefined ? ` fill-opacity="${s.fillOpacity}"` : '';
      return `<rect x="${s.x.toFixed(4)}" y="${s.y.toFixed(4)}" width="${s.width.toFixed(4)}" height="${s.height.toFixed(4)}" rx="${(s.rx || 0).toFixed(4)}" fill="${escapeAttr(s.fill)}" stroke="${escapeAttr(s.stroke)}" stroke-width="${s.strokeWidth.toFixed(4)}"${dash}${fo}/>`;
    }
    if (s.tag === 'line') {
      const dash = s.strokeDasharray ? ` stroke-dasharray="${escapeAttr(s.strokeDasharray)}"` : '';
      return `<line x1="${s.x1.toFixed(4)}" y1="${s.y1.toFixed(4)}" x2="${s.x2.toFixed(4)}" y2="${s.y2.toFixed(4)}" stroke="${escapeAttr(s.stroke)}" stroke-width="${s.strokeWidth.toFixed(4)}" stroke-linecap="round"${dash}/>`;
    }
    if (s.tag === 'circle') {
      return `<circle cx="${s.cx.toFixed(4)}" cy="${s.cy.toFixed(4)}" r="${s.r.toFixed(4)}" fill="${escapeAttr(s.fill)}" stroke="${escapeAttr(s.stroke)}" stroke-width="${s.strokeWidth.toFixed(4)}"/>`;
    }
    if (s.tag === 'ellipse') {
      return `<ellipse cx="${s.cx.toFixed(4)}" cy="${s.cy.toFixed(4)}" rx="${s.rx.toFixed(4)}" ry="${s.ry.toFixed(4)}" fill="${escapeAttr(s.fill)}" stroke="${escapeAttr(s.stroke)}" stroke-width="${s.strokeWidth.toFixed(4)}"/>`;
    }
    if (s.tag === 'path') {
      const dash = s.strokeDasharray ? ` stroke-dasharray="${escapeAttr(s.strokeDasharray)}"` : '';
      return `<path d="${escapeAttr(s.d)}" fill="${escapeAttr(s.fill)}" stroke="${escapeAttr(s.stroke)}" stroke-width="${s.strokeWidth.toFixed(4)}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
    }
    return '';
  });
  return parts.join('');
}

export function FurnitureSymbol2D({ item, selected = false, theme = 'light', px = 0 }) {
  const shapes = getFurnitureShapes(item, { theme, selected, px });
  return (
    <>
      {shapes.map((s, idx) => {
        if (s.tag === 'rect') {
          return (
            <rect
              key={idx}
              x={s.x}
              y={s.y}
              width={s.width}
              height={s.height}
              rx={s.rx}
              fill={s.fill}
              fillOpacity={s.fillOpacity}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
              strokeDasharray={s.strokeDasharray}
            />
          );
        }
        if (s.tag === 'line') {
          return (
            <line
              key={idx}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
              strokeDasharray={s.strokeDasharray}
              strokeLinecap="round"
            />
          );
        }
        if (s.tag === 'circle') {
          return (
            <circle
              key={idx}
              cx={s.cx}
              cy={s.cy}
              r={s.r}
              fill={s.fill}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
            />
          );
        }
        if (s.tag === 'ellipse') {
          return (
            <ellipse
              key={idx}
              cx={s.cx}
              cy={s.cy}
              rx={s.rx}
              ry={s.ry}
              fill={s.fill}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
            />
          );
        }
        if (s.tag === 'path') {
          return (
            <path
              key={idx}
              d={s.d}
              fill={s.fill}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
              strokeDasharray={s.strokeDasharray}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        }
        return null;
      })}
    </>
  );
}

export default FurnitureSymbol2D;
