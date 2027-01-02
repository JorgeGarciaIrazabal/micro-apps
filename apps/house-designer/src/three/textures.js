import * as THREE from 'three';
import { getFloorMaterialInfo } from '../core/catalog.js';

const textureCache = new Map();

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2D(a, b, seed) {
  let h = (Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ seed) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function createCanvas(size = 512) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function finalizeTexture(canvas, repeatMeters = 1.5, isLinear = false) {
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.repeat.set(1 / repeatMeters, 1 / repeatMeters);
  tex.needsUpdate = true;
  tex.userData = { ...(tex.userData || {}), isCachedTexture: true };
  return tex;
}

/**
 * Tileable wood planks using deterministic cell hashing so horizontal wraps match seamlessly.
 */
function drawWoodPlanks(ctx, size, {
  baseHex,
  darkHex,
  lightHex,
  seamHex,
  rows = 8,
  cols = 2,
  seed = 101,
  gapWidth = 1.5,
  isBump = false,
}) {
  ctx.fillStyle = isBump ? '#D8D8D8' : baseHex;
  ctx.fillRect(0, 0, size, size);

  const plankH = size / rows;
  const plankW = size / cols;

  for (let r = 0; r < rows; r += 1) {
    const offset = ((r % 2) * 0.5 + (r % 3 === 0 ? 0.18 : 0)) * plankW;
    for (let c = -1; c <= cols + 1; c += 1) {
      const wrappedC = ((c % cols) + cols) % cols;
      const x = c * plankW + offset;
      const y = r * plankH;

      const shade = hash2D(r, wrappedC, seed);
      const alpha = 0.24 + hash2D(r + 17, wrappedC + 31, seed) * 0.22;

      if (isBump) {
        const lum = Math.round(205 + (shade - 0.5) * 28);
        ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        ctx.globalAlpha = 1;
        ctx.fillRect(x, y, plankW, plankH);

        // Subtle grain bump lines
        for (let g = 0; g < 10; g += 1) {
          const gy = y + hash2D(r * 19 + g, wrappedC, seed + 5) * plankH;
          const gh = 0.9 + hash2D(g, wrappedC + r, seed + 9) * 1.4;
          ctx.fillStyle = g % 2 === 0 ? 'rgba(170,170,170,0.28)' : 'rgba(245,245,245,0.22)';
          ctx.fillRect(x, gy, plankW, gh);
        }
        // Dark recessed plank seams
        ctx.fillStyle = '#383838';
        ctx.fillRect(x, y, plankW, gapWidth);
        ctx.fillRect(x, y, gapWidth, plankH);
      } else {
        ctx.fillStyle = shade < 0.35 ? darkHex : shade > 0.7 ? lightHex : baseHex;
        ctx.globalAlpha = alpha;
        ctx.fillRect(x, y, plankW, plankH);

        // Wood grain streaks
        ctx.globalAlpha = 0.15;
        for (let g = 0; g < 14; g += 1) {
          const gy = y + hash2D(r * 23 + g, wrappedC, seed + 13) * plankH;
          const gh = 0.8 + hash2D(g + 7, wrappedC + r * 3, seed + 29) * 1.5;
          ctx.fillStyle = g % 2 === 0 ? darkHex : lightHex;
          ctx.fillRect(x, gy, plankW, gh);
        }

        // Plank seams
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = seamHex;
        ctx.fillRect(x, y, plankW, gapWidth);
        ctx.fillRect(x, y, gapWidth, plankH);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function generateFloorCanvas(materialId, isBump = false) {
  const size = 512;
  const canvas = createCanvas(size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  switch (materialId) {
    case 'oak':
      drawWoodPlanks(ctx, size, {
        baseHex: '#D8BA92',
        darkHex: '#BF9A6B',
        lightHex: '#E5CCA8',
        seamHex: '#9E7D54',
        rows: 8,
        cols: 2,
        seed: 42,
        gapWidth: 1.6,
        isBump,
      });
      return finalizeTexture(canvas, 1.8, isBump);

    case 'walnut':
      drawWoodPlanks(ctx, size, {
        baseHex: '#845D3C',
        darkHex: '#5E3F24',
        lightHex: '#9C724D',
        seamHex: '#3E2815',
        rows: 8,
        cols: 2,
        seed: 84,
        gapWidth: 1.6,
        isBump,
      });
      return finalizeTexture(canvas, 1.8, isBump);

    case 'deck':
      drawWoodPlanks(ctx, size, {
        baseHex: '#AE7F52',
        darkHex: '#8E6239',
        lightHex: '#C29568',
        seamHex: '#4E3620',
        rows: 10,
        cols: 1,
        seed: 128,
        gapWidth: 4.0,
        isBump,
      });
      return finalizeTexture(canvas, 1.5, isBump);

    case 'tile': {
      const rand = seededRandom(205);
      const grid = 4;
      const cell = size / grid;
      if (isBump) {
        ctx.fillStyle = '#E6E6E6';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = '#505050';
        for (let i = 0; i <= grid; i += 1) {
          const pos = i * cell;
          ctx.fillRect(0, pos - 2, size, 4);
          ctx.fillRect(pos - 2, 0, 4, size);
        }
        return finalizeTexture(canvas, 1.6, true);
      }

      ctx.fillStyle = '#DFE4E8';
      ctx.fillRect(0, 0, size, size);
      for (let r = 0; r < grid; r += 1) {
        for (let c = 0; c < grid; c += 1) {
          const x = c * cell;
          const y = r * cell;
          const v = Math.round((rand() - 0.5) * 10);
          ctx.fillStyle = `rgb(${224 + v}, ${229 + v}, ${233 + v})`;
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        }
      }
      for (let i = 0; i < 450; i += 1) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(130,145,160,0.12)';
        ctx.fillRect(rand() * size, rand() * size, 2, 2);
      }
      ctx.fillStyle = '#B7C0C8';
      for (let i = 0; i <= grid; i += 1) {
        const pos = i * cell;
        ctx.fillRect(0, pos - 1.5, size, 3);
        ctx.fillRect(pos - 1.5, 0, 3, size);
      }
      return finalizeTexture(canvas, 1.6, false);
    }

    case 'terrazzo': {
      const rand = seededRandom(311);
      ctx.fillStyle = isBump ? '#D8D8D8' : '#E6E1D8';
      ctx.fillRect(0, 0, size, size);

      const chipPalette = ['#B8A99A', '#8C978E', '#C47D64', '#5A636E', '#D5C7B2', '#F4F1EA'];
      for (let i = 0; i < 460; i += 1) {
        const cx = rand() * size;
        const cy = rand() * size;
        const rx = 2 + rand() * 7;
        const ry = 1.5 + rand() * 5;
        const rot = rand() * Math.PI;
        const col = isBump
          ? (rand() > 0.5 ? '#EAEAEA' : '#C2C2C2')
          : chipPalette[Math.floor(rand() * chipPalette.length)];
        const alpha = isBump ? 0.5 : (0.65 + rand() * 0.3);

        // Toroidal wrap so edges tile cleanly
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const px = cx + ox;
            const py = cy + oy;
            if (px < -rx * 2 || px > size + rx * 2 || py < -ry * 2 || py > size + ry * 2) continue;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(rot);
            ctx.fillStyle = col;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.moveTo(-rx, -ry * 0.5);
            ctx.lineTo(rx * 0.4, -ry);
            ctx.lineTo(rx, ry * 0.4);
            ctx.lineTo(-rx * 0.3, ry);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.globalAlpha = 1;
      return finalizeTexture(canvas, 1.2, isBump);
    }

    case 'slate': {
      const rand = seededRandom(419);
      const rows = 4;
      const cols = 2;
      const ch = size / rows;
      const cw = size / cols;
      ctx.fillStyle = isBump ? '#505050' : '#58626C';
      ctx.fillRect(0, 0, size, size);

      for (let r = 0; r < rows; r += 1) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols + 1; c += 1) {
          const wrappedC = ((c % cols) + cols) % cols;
          const x = c * cw + offset;
          const y = r * ch;
          const hVal = hash2D(r, wrappedC, 419);
          if (isBump) {
            const lum = Math.round(190 + (hVal - 0.5) * 44);
            ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
          } else {
            const delta = Math.round((hVal - 0.5) * 20);
            ctx.fillStyle = `rgb(${106 + delta}, ${116 + delta}, ${126 + delta})`;
            ctx.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
          }
        }
      }
      for (let i = 0; i < 600; i += 1) {
        ctx.fillStyle = isBump
          ? (rand() > 0.5 ? 'rgba(240,240,240,0.14)' : 'rgba(90,90,90,0.18)')
          : (rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(20,28,36,0.09)');
        ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 8, 2);
      }
      return finalizeTexture(canvas, 1.8, isBump);
    }

    case 'carpet': {
      const rand = seededRandom(523);
      ctx.fillStyle = isBump ? '#C8C8C8' : '#C9C4B9';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 4) {
        ctx.fillStyle = isBump
          ? (y % 8 === 0 ? 'rgba(245,245,245,0.35)' : 'rgba(110,110,110,0.35)')
          : (y % 8 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(80,75,65,0.08)');
        ctx.fillRect(0, y, size, 2);
      }
      for (let x = 0; x < size; x += 4) {
        ctx.fillStyle = isBump
          ? (x % 8 === 0 ? 'rgba(240,240,240,0.28)' : 'rgba(115,115,115,0.28)')
          : (x % 8 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(80,75,65,0.06)');
        ctx.fillRect(x, 0, 2, size);
      }
      if (!isBump) {
        for (let i = 0; i < 1400; i += 1) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,55,48,0.08)';
          ctx.fillRect(rand() * size, rand() * size, 2, 2);
        }
      }
      return finalizeTexture(canvas, 0.7, isBump);
    }

    case 'concrete': {
      const rand = seededRandom(607);
      ctx.fillStyle = isBump ? '#D0D0D0' : '#B7BABE';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 75; i += 1) {
        const x = rand() * size;
        const y = rand() * size;
        const rad = 18 + rand() * 44;
        const light = rand() > 0.5;
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const px = x + ox;
            const py = y + oy;
            if (px < -rad || px > size + rad || py < -rad || py > size + rad) continue;
            const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
            if (isBump) {
              g.addColorStop(0, light ? 'rgba(240,240,240,0.16)' : 'rgba(120,120,120,0.16)');
            } else {
              g.addColorStop(0, light ? 'rgba(235,238,242,0.09)' : 'rgba(110,115,122,0.09)');
            }
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
          }
        }
      }
      for (let i = 0; i < 650; i += 1) {
        ctx.fillStyle = isBump
          ? (rand() > 0.5 ? 'rgba(240,240,240,0.18)' : 'rgba(110,110,110,0.18)')
          : (rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(70,74,80,0.08)');
        ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
      }
      return finalizeTexture(canvas, 2.2, isBump);
    }

    default:
      return null;
  }
}

function generateSurfaceCanvas(surfaceKind, isBump = false) {
  const size = 256;
  const canvas = createCanvas(size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (surfaceKind === 'plaster') {
    const rand = seededRandom(701);
    ctx.fillStyle = isBump ? '#D4D4D4' : '#FAFAFA';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = isBump
        ? (rand() > 0.5 ? 'rgba(245,245,245,0.34)' : 'rgba(145,145,145,0.28)')
        : (rand() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(210,206,198,0.13)');
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
    return finalizeTexture(canvas, 1.4, isBump);
  }

  if (surfaceKind === 'wood') {
    const rand = seededRandom(809);
    ctx.fillStyle = isBump ? '#D2D2D2' : '#F2EFEA';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = isBump
        ? (i % 2 === 0 ? 'rgba(150,150,150,0.3)' : 'rgba(240,240,240,0.25)')
        : (i % 2 === 0 ? 'rgba(215,205,192,0.25)' : 'rgba(255,255,255,0.2)');
      ctx.fillRect(0, rand() * size, size, 1.5 + rand() * 2.5);
    }
    return finalizeTexture(canvas, 0.8, isBump);
  }

  if (surfaceKind === 'fabric') {
    const rand = seededRandom(907);
    ctx.fillStyle = isBump ? '#CCCCCC' : '#F4F4F4';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = isBump
        ? (y % 6 === 0 ? 'rgba(240,240,240,0.28)' : 'rgba(130,130,130,0.25)')
        : (y % 6 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(180,180,180,0.14)');
      ctx.fillRect(0, y, size, 1.5);
    }
    for (let x = 0; x < size; x += 3) {
      ctx.fillStyle = isBump
        ? (x % 6 === 0 ? 'rgba(235,235,235,0.22)' : 'rgba(135,135,135,0.22)')
        : (x % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(180,180,180,0.12)');
      ctx.fillRect(x, 0, 1.5, size);
    }
    for (let i = 0; i < 300; i += 1) {
      ctx.fillStyle = 'rgba(200,200,200,0.1)';
      ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
    return finalizeTexture(canvas, 0.45, isBump);
  }

  if (surfaceKind === 'rug') {
    const rand = seededRandom(991);
    ctx.fillStyle = isBump ? '#C4C4C4' : '#ECE6DC';
    ctx.fillRect(0, 0, size, size);
    // Warm woven bouclé yarn texture
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = isBump
        ? (y % 6 === 0 ? 'rgba(245,245,245,0.42)' : 'rgba(105,105,105,0.34)')
        : (y % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(120,108,92,0.12)');
      ctx.fillRect(0, y, size, 1.5);
    }
    // Subtle minimalist Moroccan geometric diamond lines
    ctx.strokeStyle = isBump ? 'rgba(90,90,90,0.45)' : 'rgba(110,98,84,0.28)';
    ctx.lineWidth = 2.4;
    const step = size / 4;
    ctx.beginPath();
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const cx = (c + 0.5) * step;
        const cy = (r + 0.5) * step;
        ctx.moveTo(cx, cy - step * 0.42);
        ctx.lineTo(cx + step * 0.42, cy);
        ctx.lineTo(cx, cy + step * 0.42);
        ctx.lineTo(cx - step * 0.42, cy);
        ctx.closePath();
      }
    }
    ctx.stroke();
    if (!isBump) {
      for (let i = 0; i < 600; i += 1) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(90,82,72,0.1)';
        ctx.fillRect(rand() * size, rand() * size, 2, 2);
      }
    }
    return finalizeTexture(canvas, 1.1, isBump);
  }

  if (surfaceKind === 'marble') {
    const rand = seededRandom(1019);
    ctx.fillStyle = isBump ? '#E0E0E0' : '#F4F2EE';
    ctx.fillRect(0, 0, size, size);
    if (!isBump) {
      // Soft organic Carrara marble veins
      for (let v = 0; v < 7; v += 1) {
        ctx.beginPath();
        let x = rand() * size;
        let y = 0;
        ctx.moveTo(x, y);
        while (y < size) {
          y += 14;
          x += (rand() - 0.42) * 22;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = v % 2 === 0 ? 'rgba(148,154,162,0.22)' : 'rgba(182,174,164,0.18)';
        ctx.lineWidth = 1.2 + rand() * 2.2;
        ctx.stroke();
      }
    }
    return finalizeTexture(canvas, 1.3, isBump);
  }

  return null;
}

function generateArtworkCanvas(variant = 0) {
  const size = 256;
  const canvas = createCanvas(size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const idx = Math.abs(Math.round(variant)) % 4;

  // Warm archival paper background
  ctx.fillStyle = '#F5F0E6';
  ctx.fillRect(0, 0, size, size);

  if (idx === 0) {
    // Mid-century Terracotta Arch & Sun composition
    ctx.fillStyle = '#E8DFD1';
    ctx.fillRect(18, 18, size - 36, size - 36);
    ctx.fillStyle = '#C97254';
    ctx.beginPath();
    ctx.arc(size * 0.46, size * 0.56, 62, Math.PI, 0);
    ctx.lineTo(size * 0.46 + 62, size - 24);
    ctx.lineTo(size * 0.46 - 62, size - 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2B3544';
    ctx.beginPath();
    ctx.arc(size * 0.68, size * 0.34, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(28, size * 0.68);
    ctx.lineTo(size - 28, size * 0.68);
    ctx.stroke();
  } else if (idx === 1) {
    // Nordic Botanical Sage & Ochre Minimalist Landscape
    ctx.fillStyle = '#EDEAE1';
    ctx.fillRect(16, 16, size - 32, size - 32);
    ctx.fillStyle = '#D9B675';
    ctx.beginPath();
    ctx.arc(size * 0.62, size * 0.34, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#738C78';
    ctx.beginPath();
    ctx.moveTo(16, size * 0.66);
    ctx.quadraticCurveTo(size * 0.36, size * 0.44, size * 0.65, size * 0.62);
    ctx.quadraticCurveTo(size * 0.84, size * 0.72, size - 16, size * 0.54);
    ctx.lineTo(size - 16, size - 16);
    ctx.lineTo(16, size - 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4B6353';
    ctx.beginPath();
    ctx.moveTo(16, size * 0.78);
    ctx.quadraticCurveTo(size * 0.5, size * 0.62, size - 16, size * 0.82);
    ctx.lineTo(size - 16, size - 16);
    ctx.lineTo(16, size - 16);
    ctx.closePath();
    ctx.fill();
  } else if (idx === 2) {
    // Architectural Cobalt & Sand Geometric Study
    ctx.fillStyle = '#EFECE4';
    ctx.fillRect(16, 16, size - 32, size - 32);
    ctx.fillStyle = '#3B5875';
    ctx.fillRect(32, 34, 88, 124);
    ctx.fillStyle = '#C8A986';
    ctx.beginPath();
    ctx.arc(size * 0.62, size * 0.58, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(84, 72, 118, 118);
  } else {
    // Warm Minimalist Organic Brush Arcs
    ctx.fillStyle = '#F3ECE0';
    ctx.fillRect(16, 16, size - 32, size - 32);
    ctx.strokeStyle = '#2B2F36';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.55, 64, Math.PI * 1.1, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = '#B87D5B';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(size * 0.48, size * 0.6, 42, Math.PI * 0.9, Math.PI * 1.8);
    ctx.stroke();
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.arc(size * 0.72, size * 0.68, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.userData = { ...(tex.userData || {}), isCachedTexture: true };
  return tex;
}

export function getArtworkTexture(variant = 0) {
  const idx = Math.abs(Math.round(variant)) % 4;
  const key = `artwork:${idx}`;
  if (!textureCache.has(key)) {
    const tex = generateArtworkCanvas(idx);
    if (tex) textureCache.set(key, tex);
  }
  return textureCache.get(key) || null;
}

function generateMonitorCanvas() {
  const size = 256;
  const canvas = createCanvas(size, 160);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  // Sleek dark architectural CAD / studio UI screen
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, size, 160);
  // Top chrome bar
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, size, 18);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = ['#F87171', '#FBBF24', '#34D399'][i];
    ctx.beginPath();
    ctx.arc(10 + i * 9, 9, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Left sidebar & right inspector panels
  ctx.fillStyle = '#162033';
  ctx.fillRect(0, 18, 42, 142);
  ctx.fillRect(198, 18, 58, 142);
  // Subtle drafting grid + architectural floor plan lines in center
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 48; x < 196; x += 14) {
    ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x, 154); ctx.stroke();
  }
  for (let y = 26; y < 156; y += 14) {
    ctx.beginPath(); ctx.moveTo(46, y); ctx.lineTo(194, y); ctx.stroke();
  }
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(64, 42, 110, 82);
  ctx.beginPath();
  ctx.moveTo(118, 42); ctx.lineTo(118, 124);
  ctx.moveTo(64, 86); ctx.lineTo(118, 86);
  ctx.stroke();
  // Sidebar & inspector accent bars
  ctx.fillStyle = '#334155';
  for (let r = 0; r < 6; r += 1) {
    ctx.fillRect(8, 28 + r * 16, 26, 7);
    ctx.fillRect(206, 28 + r * 16, 40, 7);
  }
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(206, 28, 28, 7);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.userData = { ...(tex.userData || {}), isCachedTexture: true };
  return tex;
}

export function getMonitorTexture() {
  const key = 'monitor:studio-cad';
  if (!textureCache.has(key)) {
    const tex = generateMonitorCanvas();
    if (tex) textureCache.set(key, tex);
  }
  return textureCache.get(key) || null;
}

export function getFloorTexture(materialId) {
  const key = `floor:${materialId}`;
  if (!textureCache.has(key)) {
    const tex = generateFloorCanvas(materialId, false);
    if (tex) textureCache.set(key, tex);
  }
  return textureCache.get(key) || null;
}

export function getFloorBumpTexture(materialId) {
  const key = `floor-bump:${materialId}`;
  if (!textureCache.has(key)) {
    const tex = generateFloorCanvas(materialId, true);
    if (tex) textureCache.set(key, tex);
  }
  return textureCache.get(key) || null;
}

export function getSurfaceTexture(kind) {
  const key = `surface:${kind}`;
  if (!textureCache.has(key)) {
    const tex = generateSurfaceCanvas(kind, false);
    if (tex) textureCache.set(key, tex);
  }
  return textureCache.get(key) || null;
}

export function getSurfaceBumpTexture(kind) {
  const key = `surface-bump:${kind}`;
  if (!textureCache.has(key)) {
    const tex = generateSurfaceCanvas(kind, true);
    if (tex) textureCache.set(key, tex);
  }
  return textureCache.get(key) || null;
}

export function getFloorMaterialProps(materialId, tint = '') {
  const info = getFloorMaterialInfo(materialId);
  const map = getFloorTexture(info.id);
  const bumpMap = getFloorBumpTexture(info.id);
  const bumpScaleMap = {
    oak: 0.008,
    walnut: 0.008,
    deck: 0.016,
    tile: 0.007,
    terrazzo: 0.004,
    slate: 0.014,
    carpet: 0.01,
    concrete: 0.005,
  };
  return {
    map,
    bumpMap,
    bumpScale: bumpScaleMap[info.id] ?? 0.006,
    color: tint && tint.trim() ? tint.trim() : map ? '#FFFFFF' : info.color,
    roughness: info.roughness ?? 0.75,
    metalness: info.id === 'tile' ? 0.04 : info.id === 'concrete' ? 0.05 : 0.02,
  };
}

export function disposeCachedTextures() {
  for (const tex of textureCache.values()) {
    if (tex && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
  textureCache.clear();
}
