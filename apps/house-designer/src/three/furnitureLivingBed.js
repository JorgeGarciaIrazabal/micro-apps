import * as THREE from 'three';
import { getArtworkTexture } from './textures.js';
import {
  addBox,
  addCeramicVaseWithBranches,
  addCyl,
  addDrapedThrow,
  addFruitBowl,
  addHardcoverBook,
  addLathe,
  addOrganicLeaf,
  addRoundedBox,
  addSculptedPillow,
  addShakerDoor,
  addSphere,
  addSplayedLeg,
  addTableLamp,
  addTube,
  makeMaterial,
  shiftColor,
} from './assetPrimitives.js';

/**
 * Designer Mid-Century Sofa, L-Sectional & Lounge Armchair:
 * Splayed tapered walnut legs with brass ferrules, chamfered wood plinth,
 * plush RoundedBoxGeometry cushions with subtle piping welt, pinched-corner
 * throw pillows, and smoothly draped woven throw blanket.
 */
export function buildSofa(group, w, h, d, primaryColor, isSectional = false) {
  const fabricMat = makeMaterial(primaryColor, { roughness: 0.9, textureKind: 'fabric' });
  const cushionMat = makeMaterial(shiftColor(primaryColor, 0.08), { roughness: 0.92, textureKind: 'fabric' });
  const weltMat = makeMaterial(shiftColor(primaryColor, -0.14), { roughness: 0.88 });
  const pillowLightMat = makeMaterial('#EFEAE0', { roughness: 0.88, textureKind: 'fabric' });
  const pillowAccentMat = makeMaterial('#C47E5A', { roughness: 0.88, textureKind: 'fabric' });
  const pillowSageMat = makeMaterial('#7A8F7A', { roughness: 0.88, textureKind: 'fabric' });
  const throwMat = makeMaterial('#EAE3D5', { roughness: 0.94, textureKind: 'fabric' });
  const woodMat = makeMaterial('#5E422C', { roughness: 0.48, textureKind: 'wood' });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });

  const legH = Math.min(0.145, h * 0.17);
  const baseH = Math.min(0.145, h * 0.18);
  const seatH = Math.min(0.165, h * 0.21);
  const armW = Math.min(0.16, w * 0.11);
  const backD = Math.min(0.19, d * 0.23);
  const armH = Math.min(h * 0.72, legH + baseH + seatH + 0.19);
  const seatTopY = legH + baseH + seatH;

  if (!isSectional) {
    // Splayed tapered walnut legs with gleaming brass ferrules
    const lx = w / 2 - 0.1;
    const lz = d / 2 - 0.1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addSplayedLeg(
          group,
          sx * lx,
          sz * lz,
          sx * (lx + 0.038),
          sz * (lz + 0.032),
          legH,
          0.024,
          0.014,
          woodMat,
          brassMat,
        );
      }
    }

    // Chamfered walnut plinth base + softly rounded upholstered deck
    addRoundedBox(group, w - 0.04, 0.038, d - 0.05, 0, legH + 0.016, 0, woodMat, { radius: 0.012, segments: 2 });
    addRoundedBox(group, w - 0.02, baseH, d - 0.02, 0, legH + 0.025 + baseH * 0.5, 0, fabricMat, { radius: 0.035 });

    // Gently angled sculpted backrest shell
    addRoundedBox(
      group,
      w - 0.02,
      h - legH - baseH,
      backD,
      0,
      legH + baseH + (h - legH - baseH) * 0.5,
      -d / 2 + backD * 0.5 + 0.01,
      fabricMat,
      { radius: 0.045, rx: -0.04 },
    );

    // Sculpted padded armrests with softly contoured saddle top
    const innerW = Math.max(0.24, w - armW * 2);
    for (const sx of [-1, 1]) {
      const ax = sx * (w / 2 - armW * 0.5);
      addRoundedBox(
        group,
        armW,
        armH - legH - baseH + 0.02,
        d - 0.03,
        ax,
        legH + baseH + (armH - legH - baseH) * 0.5,
        0.005,
        fabricMat,
        { radius: Math.min(0.055, armW * 0.42) },
      );
      // Subtle stitched front piping along outer arm corner
      addTube(
        group,
        [
          [ax, legH + baseH + 0.02, d / 2 - 0.012],
          [ax, armH - 0.01, d / 2 - 0.025],
          [ax, armH + 0.005, -d / 2 + backD],
        ],
        0.007,
        weltMat,
        { tubularSegs: 12, radialSegs: 6, cast: false },
      );
    }

    // Plush RoundedBoxGeometry seat cushions + softly tilted back cushions
    const seats = w >= 1.7 ? 3 : w >= 1.1 ? 2 : 1;
    const seatDepth = Math.max(0.28, d - backD - 0.02);
    const cw = (innerW - (seats - 1) * 0.014) / seats;
    const backCushH = Math.max(0.2, h - legH - baseH - seatH + 0.02);
    for (let i = 0; i < seats; i += 1) {
      const cx = -innerW / 2 + cw / 2 + i * (cw + 0.014);
      addRoundedBox(group, cw, seatH + 0.012, seatDepth, cx, legH + baseH + seatH * 0.5 + 0.006, backD * 0.5 + 0.012, cushionMat, {
        radius: 0.052,
        segments: 3,
      });
      addRoundedBox(
        group,
        cw * 0.96,
        backCushH,
        0.165,
        cx,
        seatTopY + backCushH * 0.48,
        -d / 2 + backD + 0.085,
        cushionMat,
        { radius: 0.06, segments: 3, rx: -0.17 },
      );
    }

    // Authentic pinched-corner plush throw pillows + curved draped throw on sofas
    if (w >= 1.35) {
      addSculptedPillow(group, 0.36, 0.34, 0.13, -innerW / 2 + 0.21, seatTopY + 0.155, -d / 2 + backD + 0.2, pillowLightMat, {
        rx: -0.22, ry: 0.46, rz: 0.07,
      });
      addSculptedPillow(group, 0.32, 0.23, 0.11, -innerW / 2 + 0.38, seatTopY + 0.115, -d / 2 + backD + 0.26, pillowAccentMat, {
        rx: -0.26, ry: 0.2, rz: 0.04,
      });
      addSculptedPillow(group, 0.36, 0.34, 0.13, innerW / 2 - 0.21, seatTopY + 0.155, -d / 2 + backD + 0.2, pillowLightMat, {
        rx: -0.22, ry: -0.46, rz: -0.07,
      });
      // Smoothly draped curved throw blanket hugging the right armrest
      const aw = armW * 0.5;
      addDrapedThrow(
        group,
        [
          [-aw - 0.015, -0.16],
          [-aw - 0.012, -0.04],
          [-aw * 0.6, 0.025],
          [0, 0.036],
          [aw * 0.6, 0.025],
          [aw + 0.014, -0.04],
          [aw + 0.02, -0.28],
        ],
        d * 0.38,
        0.022,
        w / 2 - aw,
        armH,
        0.07,
        throwMat,
        'x',
      );
    } else if (innerW > 0.4) {
      // Single plush lumbar pillow nestled on lounge armchair
      addSculptedPillow(group, Math.min(0.38, innerW * 0.66), 0.24, 0.11, 0.02, seatTopY + 0.115, -d / 2 + backD + 0.2, pillowLightMat, {
        rx: -0.24, ry: -0.14, rz: 0.03,
      });
    }
    return;
  }

  // L-Sectional Sofa with curved chaise throw & layered pinched pillows
  const mainD = Math.min(d * 0.56, 0.94);
  const chaiseW = Math.min(w * 0.4, 0.98);
  const mainZ = -d / 2 + mainD / 2;
  const chaiseExtD = Math.max(0.12, d - mainD);
  const chaiseInnerW = Math.max(0.38, chaiseW - armW - 0.02);
  const chaiseCushX = w / 2 - armW - chaiseInnerW / 2 - 0.008;

  for (const [lx, lz, sx, sz] of [
    [-w / 2 + 0.1, -d / 2 + 0.1, -1, -1],
    [w / 2 - 0.1, -d / 2 + 0.1, 1, -1],
    [-w / 2 + 0.1, -d / 2 + mainD - 0.1, -1, 1],
    [w / 2 - chaiseW + 0.1, d / 2 - 0.1, -1, 1],
    [w / 2 - 0.1, d / 2 - 0.1, 1, 1],
  ]) {
    addSplayedLeg(group, lx, lz, lx + sx * 0.03, lz + sz * 0.03, legH, 0.024, 0.014, woodMat, brassMat);
  }

  addRoundedBox(group, w - 0.04, 0.035, mainD - 0.04, 0, legH + 0.015, mainZ, woodMat, { radius: 0.012, segments: 2 });
  addRoundedBox(group, w, baseH, mainD, 0, legH + 0.025 + baseH * 0.5, mainZ, fabricMat, { radius: 0.035 });
  addRoundedBox(group, chaiseW, baseH, chaiseExtD + 0.08, w / 2 - chaiseW / 2, legH + 0.025 + baseH * 0.5, d / 2 - chaiseExtD / 2 - 0.03, fabricMat, { radius: 0.035 });
  addRoundedBox(group, w, h - legH - baseH, backD, 0, legH + baseH + (h - legH - baseH) * 0.5, -d / 2 + backD / 2, fabricMat, { radius: 0.045, rx: -0.04 });
  addRoundedBox(group, armW, armH - legH - baseH + 0.02, mainD, -w / 2 + armW / 2, legH + baseH + (armH - legH - baseH) * 0.5, mainZ, fabricMat, { radius: 0.05 });
  addRoundedBox(group, armW, armH - legH - baseH + 0.02, d * 0.64, w / 2 - armW / 2, legH + baseH + (armH - legH - baseH) * 0.5, -d / 2 + d * 0.32, fabricMat, { radius: 0.05 });

  // Plush seat & chaise cushions
  const leftRunW = Math.max(0.35, w - chaiseW - armW);
  const leftSeatW = (leftRunW - 0.04) * 0.5;
  for (let i = 0; i < 2; i += 1) {
    addRoundedBox(
      group,
      leftSeatW - 0.008,
      seatH + 0.012,
      mainD - backD - 0.02,
      -w / 2 + armW + leftSeatW * 0.5 + i * leftSeatW + 0.01,
      legH + baseH + seatH * 0.5 + 0.006,
      mainZ + backD * 0.5,
      cushionMat,
      { radius: 0.052, segments: 3 },
    );
  }
  addRoundedBox(
    group,
    chaiseInnerW,
    seatH + 0.012,
    chaiseExtD + mainD - backD - 0.03,
    chaiseCushX,
    legH + baseH + seatH * 0.5 + 0.006,
    backD * 0.5 + 0.01,
    cushionMat,
    { radius: 0.054, segments: 3 },
  );

  // Curved folded throw across foot of chaise
  addDrapedThrow(
    group,
    [
      [-0.22, 0.015],
      [0, 0.02],
      [0.2, 0.012],
      [0.26, -0.05],
      [0.27, -0.18],
    ],
    chaiseInnerW + 0.03,
    0.024,
    chaiseCushX,
    seatTopY + 0.01,
    d / 2 - 0.25,
    throwMat,
    'z',
  );

  // Back cushions + layered pinched pillows
  const backCushH = Math.max(0.2, h - legH - baseH - seatH + 0.02);
  const innerSpan = w - armW * 2;
  const bcw = (innerSpan - 0.03) / 3;
  for (let i = 0; i < 3; i += 1) {
    addRoundedBox(
      group,
      bcw,
      backCushH,
      0.165,
      -innerSpan / 2 + bcw / 2 + i * (bcw + 0.015),
      seatTopY + backCushH * 0.48,
      -d / 2 + backD + 0.085,
      cushionMat,
      { radius: 0.058, segments: 3, rx: -0.16 },
    );
  }
  addSculptedPillow(group, 0.36, 0.34, 0.13, -w / 2 + armW + 0.22, seatTopY + 0.155, -d / 2 + backD + 0.2, pillowLightMat, { rx: -0.22, ry: 0.42, rz: 0.06 });
  addSculptedPillow(group, 0.32, 0.23, 0.11, -w / 2 + armW + 0.42, seatTopY + 0.115, -d / 2 + backD + 0.25, pillowAccentMat, { rx: -0.25, ry: 0.16, rz: 0.03 });
  addSculptedPillow(group, 0.34, 0.32, 0.125, w / 2 - armW - 0.22, seatTopY + 0.15, -d / 2 + backD + 0.2, pillowSageMat, { rx: -0.22, ry: -0.38, rz: -0.06 });
}

/**
 * Designer Upholstered Bed:
 * Chamfered walnut platform on splayed legs, softly pillowed vertically-channeled
 * headboard, plush rounded mattress & duvet, draped knit bed-end throw wrapping both
 * sides, and soft pinched sleeping pillows + Euro shams + sculpted lumbar cushion.
 */
export function buildBed(group, w, h, d, primaryColor, isSingle = false) {
  const woodMat = makeMaterial('#63462E', { roughness: 0.5, textureKind: 'wood' });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const sheetMat = makeMaterial('#FAF8F4', { roughness: 0.88, textureKind: 'fabric' });
  const duvetMat = makeMaterial(primaryColor, { roughness: 0.92, textureKind: 'fabric' });
  const runnerMat = makeMaterial(shiftColor(primaryColor, -0.22), { roughness: 0.94, textureKind: 'rug' });
  const pillowMat = makeMaterial('#FFFFFF', { roughness: 0.86, textureKind: 'fabric' });
  const shamMat = makeMaterial(shiftColor(primaryColor, 0.18), { roughness: 0.88, textureKind: 'fabric' });
  const accentMat = makeMaterial('#C47E5A', { roughness: 0.88, textureKind: 'fabric' });
  const headMat = makeMaterial(shiftColor(primaryColor, -0.14), { roughness: 0.85, textureKind: 'fabric' });

  const legH = Math.min(0.15, h * 0.15);
  const frameH = Math.min(0.17, h * 0.17);
  const matH = Math.min(0.24, h * 0.23);
  const headD = Math.min(0.12, d * 0.065);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addSplayedLeg(
        group,
        sx * (w / 2 - 0.09),
        sz * (d / 2 - 0.09),
        sx * (w / 2 - 0.055),
        sz * (d / 2 - 0.055),
        legH,
        0.026,
        0.015,
        woodMat,
        brassMat,
      );
    }
  }
  addRoundedBox(group, w + 0.04, frameH, d + 0.02, 0, legH + frameH * 0.5, 0, woodMat, { radius: 0.022, segments: 2 });

  // Softly rounded vertically-channeled designer headboard inside walnut frame
  addRoundedBox(group, w + 0.08, h + 0.02, headD * 0.55, 0, (h + 0.02) * 0.5, -d / 2 + headD * 0.26, woodMat, { radius: 0.022, segments: 2 });
  const channels = isSingle ? 4 : 6;
  const chW = (w - 0.02) / channels;
  for (let i = 0; i < channels; i += 1) {
    const px = -w / 2 + 0.01 + chW * 0.5 + i * chW;
    addRoundedBox(group, chW - 0.01, h - 0.06, headD * 0.72, px, h * 0.5 + 0.02, -d / 2 + headD * 0.62, headMat, {
      radius: Math.min(0.045, chW * 0.28),
      segments: 3,
    });
  }

  // Plush rounded mattress + softly contoured duvet with rolled sheet turn-back cuff
  const mW = w - 0.05;
  const mD = d - headD - 0.04;
  const mY = legH + frameH + matH * 0.5;
  const mZ = headD * 0.5 + 0.01;
  addRoundedBox(group, mW, matH, mD, 0, mY, mZ, sheetMat, { radius: 0.055, segments: 3 });

  const duvetD = mD * 0.68;
  const duvetTopY = legH + frameH + matH;
  addRoundedBox(
    group,
    mW + 0.055,
    matH * 0.62,
    duvetD,
    0,
    duvetTopY - matH * 0.16,
    d / 2 - duvetD * 0.5 - 0.005,
    duvetMat,
    { radius: 0.065, segments: 3 },
  );
  // Softly rolled crisp white sheet turn-back cuff
  addRoundedBox(
    group,
    mW + 0.068,
    0.058,
    0.2,
    0,
    duvetTopY + 0.022,
    d / 2 - duvetD + 0.075,
    sheetMat,
    { radius: 0.026, segments: 3, rx: -0.05 },
  );

  // Draped knit foot-of-bed throw runner wrapping cleanly down both sides of mattress
  const rw = (mW + 0.085) * 0.5;
  addDrapedThrow(
    group,
    [
      [-rw - 0.015, -0.22],
      [-rw - 0.012, -0.04],
      [-rw + 0.05, 0.024],
      [0, 0.03],
      [rw - 0.05, 0.024],
      [rw + 0.012, -0.04],
      [rw + 0.015, -0.22],
    ],
    0.46,
    0.024,
    0,
    duvetTopY + 0.018,
    d / 2 - 0.3,
    runnerMat,
    'x',
  );

  // Sculpted plump sleeping pillows + Euro shams + soft pinched lumbar cushion
  const pw = isSingle ? mW * 0.68 : (mW - 0.24) * 0.5;
  const pzBack = -d / 2 + headD + 0.15;
  if (isSingle) {
    addSculptedPillow(group, pw, 0.38, 0.15, 0, duvetTopY + 0.17, pzBack, pillowMat, { rx: -0.35 });
    addSculptedPillow(group, pw * 0.82, 0.32, 0.13, 0, duvetTopY + 0.14, pzBack + 0.17, shamMat, { rx: -0.45 });
    addSculptedPillow(group, pw * 0.62, 0.2, 0.11, 0, duvetTopY + 0.095, pzBack + 0.32, accentMat, { rx: -0.25 });
  } else {
    for (const sx of [-1, 1]) {
      const px = sx * (mW * 0.255);
      addSculptedPillow(group, pw, 0.42, 0.16, px, duvetTopY + 0.18, pzBack, pillowMat, { rx: -0.32 });
      addSculptedPillow(group, pw * 0.86, 0.34, 0.14, px, duvetTopY + 0.145, pzBack + 0.17, shamMat, { rx: -0.44 });
    }
    addSculptedPillow(group, Math.min(0.62, mW * 0.38), 0.22, 0.12, 0, duvetTopY + 0.1, pzBack + 0.33, accentMat, { rx: -0.24 });
  }
}

/**
 * Sculpted Architectural Tables (Dining Table, Round Fluted-Pedestal Marble Table, Coffee Table).
 */
export function buildTable(group, w, h, d, color, variant = 'coffee') {
  const isRound = variant === 'round';
  const isDining = variant === 'dining' || isRound;
  const topMat = makeMaterial(isRound ? '#F4F2EE' : color, {
    roughness: isRound ? 0.24 : 0.42,
    metalness: isRound ? 0.05 : 0.02,
    textureKind: isRound ? 'marble' : 'wood',
  });
  const legMat = makeMaterial(shiftColor(color, -0.22), { roughness: 0.44, textureKind: 'wood' });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const topH = Math.min(0.044, h * 0.11);

  if (isRound) {
    const r = Math.min(w, d) * 0.5;
    // Bullnose-beveled Carrara marble tabletop via LatheGeometry
    addLathe(
      group,
      [
        [0.001, h - topH],
        [r - 0.025, h - topH],
        [r - 0.005, h - topH * 0.55],
        [r, h - topH * 0.28],
        [r - 0.012, h],
        [0.001, h],
      ],
      0,
      0,
      0,
      topMat,
      { segs: 36 },
    );
    // Sculpted fluted oak pedestal column (16 vertical half-round reeds) + brass floor plinth ring
    const colR = r * 0.21;
    addCyl(group, colR, colR * 1.08, h - topH - 0.03, 0, (h - topH + 0.03) * 0.5, 0, legMat, 24);
    const reeds = 16;
    for (let i = 0; i < reeds; i += 1) {
      const a = (i / reeds) * Math.PI * 2;
      addCyl(
        group,
        colR * 0.16,
        colR * 0.17,
        h - topH - 0.04,
        Math.cos(a) * (colR * 0.96),
        (h - topH + 0.03) * 0.5,
        Math.sin(a) * (colR * 0.96),
        legMat,
        8,
        false,
        true,
      );
    }
    addLathe(
      group,
      [[0.001, 0], [r * 0.48, 0], [r * 0.46, 0.026], [colR * 1.25, 0.042], [0.001, 0.042]],
      0,
      0,
      0,
      brassMat,
      { segs: 28 },
    );
    addCeramicVaseWithBranches(group, 0, h, 0, { scale: 0.92, vaseColor: '#EFE9DF' });
    return;
  }

  // Beveled chamfered solid hardwood tabletop + recessed apron + splayed tapered legs
  addRoundedBox(group, w, topH, d, 0, h - topH * 0.5, 0, topMat, { radius: 0.014, segments: 3 });
  addRoundedBox(group, w - 0.14, 0.042, d - 0.14, 0, h - topH - 0.02, 0, legMat, { radius: 0.008, segments: 2 });
  const legH = h - topH - 0.015;
  const lx = w / 2 - 0.12;
  const lz = d / 2 - 0.11;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addSplayedLeg(
        group,
        sx * lx,
        sz * lz,
        sx * (lx + 0.045),
        sz * (lz + 0.035),
        legH,
        0.026,
        0.017,
        legMat,
        variant === 'coffee' ? brassMat : null,
      );
    }
  }

  if (variant === 'coffee') {
    // Chamfered floating lower display shelf
    addRoundedBox(group, w - 0.24, 0.022, d - 0.2, 0, legH * 0.36, 0, topMat, { radius: 0.008, segments: 2 });
    // Hardcover architectural coffee-table book stack
    addHardcoverBook(group, 0.27, 0.028, 0.21, -w * 0.21, h, 0.02, '#354557', 0.08);
    addHardcoverBook(group, 0.23, 0.024, 0.18, -w * 0.21, h + 0.028, 0.01, '#DDD4C6', -0.06);
    // Turned ceramic catchall tray, glowing pillar candle & sculpted ribbed terracotta succulent
    const trayMat = makeMaterial('#F1ECE2', { roughness: 0.36 });
    addLathe(group, [[0.001, 0], [0.125, 0], [0.14, 0.02], [0.132, 0.022], [0.115, 0.008], [0.001, 0.008]], w * 0.2, h, -0.01, trayMat, { segs: 20 });
    addCyl(group, 0.032, 0.034, 0.082, w * 0.15, h + 0.048, -0.02, makeMaterial('#FAF4E8', { roughness: 0.65, emissive: '#FFDF9E', emissiveIntensity: 0.28 }), 14);
    addSphere(group, 0.009, w * 0.15, h + 0.098, -0.02, makeMaterial('#FFF5CC', { emissive: '#FFB84D', emissiveIntensity: 1.0 }), { sy: 1.6, cast: false });
    // Terracotta pot with curved organic rosette leaves
    addLathe(group, [[0.001, 0], [0.034, 0], [0.046, 0.056], [0.048, 0.064], [0.04, 0.064]], w * 0.245, h + 0.008, 0.025, makeMaterial('#C67B5C', { roughness: 0.65 }), { segs: 16 });
    const sucMat = makeMaterial('#587B5A', { roughness: 0.54, side: THREE.DoubleSide });
    for (let l = 0; l < 6; l += 1) {
      const a = (l / 6) * Math.PI * 2;
      addOrganicLeaf(group, 0.055, 0.028, w * 0.245, h + 0.068, 0.025, sucMat, { rx: 0.95, ry: a, curl: 0.15, cast: false });
    }
  } else if (isDining && w >= 1.2) {
    // Soft draped woven linen runner + pedestal fruit bowl + turned brass candlesticks with warm flames
    const runnerMat = makeMaterial('#ECE6DA', { roughness: 0.92, textureKind: 'fabric' });
    addRoundedBox(group, w * 0.82, 0.009, Math.min(0.34, d * 0.35), 0, h + 0.0045, 0, runnerMat, { radius: 0.003, segments: 2, cast: false });
    addFruitBowl(group, 0, h + 0.008, 0, 1.0);
    // Turned brass taper candlestick holders with slender ivory candles & warm flames
    const waxMat = makeMaterial('#FFFDF7', { roughness: 0.58 });
    const flameMat = makeMaterial('#FFF2BA', { emissive: '#FFB347', emissiveIntensity: 1.0 });
    for (const [cx, cz, ch] of [[-0.32, 0.02, 0.16], [0.31, -0.02, 0.125]]) {
      addLathe(
        group,
        [
          [0.001, 0],
          [0.036, 0],
          [0.032, 0.012],
          [0.012, 0.026],
          [0.008, ch * 0.65],
          [0.018, ch * 0.82],
          [0.01, ch * 0.9],
          [0.022, ch],
          [0.014, ch],
        ],
        cx,
        h + 0.008,
        cz,
        brassMat,
        { segs: 16, cast: false },
      );
      addCyl(group, 0.009, 0.0105, 0.11, cx, h + 0.008 + ch + 0.055, cz, waxMat, 10, false, false);
      addSphere(group, 0.007, cx, h + 0.008 + ch + 0.118, cz, flameMat, { sy: 1.8, cast: false, receive: false });
    }
  }
}

/**
 * Sculpted Mid-Century Wishbone / Curved-Back Dining Chair & Ergonomic Office Task Chair.
 */
export function buildChair(group, w, h, d, color, isTask = false) {
  if (isTask) {
    const shellMat = makeMaterial(color || '#2B3442', { roughness: 0.72, textureKind: 'fabric' });
    const chromeMat = makeMaterial('#CBD2DA', { roughness: 0.2, metalness: 0.9 });
    const darkMat = makeMaterial('#1F242D', { roughness: 0.42, metalness: 0.4 });
    const seatY = h * 0.5;

    // Sculpted 5-star curved aluminum caster base with hooded wheels
    for (let i = 0; i < 5; i += 1) {
      const a = (i * Math.PI * 2) / 5;
      const ex = Math.sin(a) * (w * 0.44);
      const ez = Math.cos(a) * (w * 0.44);
      addTube(group, [[0, 0.08, 0], [ex * 0.55, 0.068, ez * 0.55], [ex, 0.044, ez]], 0.014, chromeMat, { tubularSegs: 8, radialSegs: 8 });
      addCyl(group, 0.022, 0.022, 0.026, ex, 0.022, ez, darkMat, 12);
    }
    // Hydraulic cylinder & under-seat tilt mechanism
    addCyl(group, 0.022, 0.026, seatY - 0.08, 0, (seatY + 0.08) * 0.5, 0, chromeMat, 14);
    addRoundedBox(group, 0.16, 0.05, 0.18, 0, seatY - 0.035, 0, darkMat, { radius: 0.015 });
    // Contoured waterfall seat cushion
    addRoundedBox(group, w * 0.78, 0.065, d * 0.76, 0, seatY + 0.01, 0.02, shellMat, { radius: 0.028, segments: 3 });
    // Curved spine support + sculpted ergonomic curved backrest shell
    addTube(group, [[0, seatY - 0.02, -0.04], [0, seatY + 0.04, -d * 0.34], [0, seatY + (h - seatY) * 0.55, -d * 0.36]], 0.018, chromeMat, { tubularSegs: 12, radialSegs: 8 });
    addRoundedBox(group, w * 0.72, h - seatY - 0.08, 0.052, 0, seatY + (h - seatY) * 0.54, -d * 0.34, shellMat, {
      radius: 0.024,
      segments: 3,
      rx: -0.1,
    });
    // Bent-tube ergonomic armrests with soft top pads
    for (const sx of [-1, 1]) {
      const ax = sx * (w * 0.42);
      addTube(
        group,
        [
          [sx * (w * 0.2), seatY - 0.02, 0],
          [ax, seatY + 0.02, 0],
          [ax, seatY + 0.18, -0.02],
          [ax, seatY + 0.18, 0.14],
        ],
        0.012,
        darkMat,
        { tubularSegs: 12, radialSegs: 8 },
      );
      addRoundedBox(group, 0.045, 0.022, 0.22, ax, seatY + 0.19, 0.04, darkMat, { radius: 0.009, segments: 2 });
    }
    return;
  }

  // Sculpted Mid-Century Curved Steam-Bent Dining Chair
  const woodMat = makeMaterial(shiftColor(color || '#785A3F', -0.2), { roughness: 0.44, textureKind: 'wood' });
  const padMat = makeMaterial('#F1ECE2', { roughness: 0.9, textureKind: 'fabric' });
  const seatY = h * 0.52;
  const lx = w / 2 - 0.06;
  const lz = d / 2 - 0.06;

  // Splayed tapered solid walnut legs + slim side stretchers
  for (const sx of [-1, 1]) {
    addSplayedLeg(group, sx * lx, lz, sx * (lx + 0.025), lz + 0.025, seatY - 0.01, 0.018, 0.013, woodMat);
    addSplayedLeg(group, sx * lx, -lz, sx * (lx + 0.022), -(lz + 0.03), seatY - 0.01, 0.019, 0.013, woodMat);
    // Curved rear vertical uprights sweeping from seat into bentwood back crest
    addTube(
      group,
      [
        [sx * lx, seatY, -lz],
        [sx * (lx + 0.008), seatY + (h - seatY) * 0.5, -lz - 0.025],
        [sx * (lx + 0.01), h - 0.09, -lz - 0.04],
      ],
      0.014,
      woodMat,
      { tubularSegs: 10, radialSegs: 8 },
    );
    // Slim horizontal side stretcher
    addCyl(group, 0.009, 0.009, d * 0.72, sx * (lx + 0.012), seatY * 0.36, 0, woodMat, 8, false, false).rotation.x = Math.PI * 0.5;
  }

  // Chamfered wood seat frame + plush curved cream bouclé upholstered seat cushion
  addRoundedBox(group, w - 0.05, 0.032, d - 0.05, 0, seatY - 0.006, 0, woodMat, { radius: 0.012, segments: 2 });
  addRoundedBox(group, w - 0.075, 0.044, d - 0.075, 0, seatY + 0.024, 0.01, padMat, { radius: 0.018, segments: 3 });

  // Signature continuous curved steam-bent U-shaped wood backrest & wraparound armrests!
  const hw = w * 0.46;
  const backY = h - 0.095;
  addTube(
    group,
    [
      [-hw, backY - 0.06, lz * 0.45],
      [-hw - 0.005, backY - 0.02, -lz * 0.35],
      [-hw * 0.72, backY + 0.02, -lz - 0.03],
      [0, backY + 0.035, -lz - 0.055],
      [hw * 0.72, backY + 0.02, -lz - 0.03],
      [hw + 0.005, backY - 0.02, -lz * 0.35],
      [hw, backY - 0.06, lz * 0.45],
    ],
    0.022,
    woodMat,
    { tubularSegs: 24, radialSegs: 10 },
  );
  // Subtle lower curved backrest rail for structural elegance
  addTube(
    group,
    [
      [-hw * 0.88, backY - 0.13, -lz * 0.75],
      [0, backY - 0.115, -lz - 0.04],
      [hw * 0.88, backY - 0.13, -lz * 0.75],
    ],
    0.013,
    woodMat,
    { tubularSegs: 14, radialSegs: 8 },
  );
}

/**
 * Designer Storage & Media Units:
 * Fluted OLED TV Console, Shaker Wardrobe, Architectural Étagère Bookshelf, Ribbed Nightstand.
 */
export function buildStorage(group, w, h, d, color, kind) {
  const woodMat = makeMaterial(color, { roughness: 0.48, textureKind: 'wood' });
  const darkWoodMat = makeMaterial(shiftColor(color, -0.14), { roughness: 0.52, textureKind: 'wood' });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });

  if (kind === 'tv') {
    const legH = 0.16;
    const cabH = Math.min(0.42, h * 0.74);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addSplayedLeg(
          group,
          sx * (w / 2 - 0.12),
          sz * (d / 2 - 0.08),
          sx * (w / 2 - 0.08),
          sz * (d / 2 - 0.05),
          legH,
          0.017,
          0.011,
          brassMat,
        );
      }
    }
    // Rounded-corner fluted credenza body
    addRoundedBox(group, w, cabH, d, 0, legH + cabH * 0.5, 0, woodMat, { radius: 0.022, segments: 3 });
    const slats = Math.max(12, Math.round(w * 18));
    for (let i = 0; i < slats; i += 1) {
      const sx = -w / 2 + 0.045 + (i * (w - 0.09)) / Math.max(1, slats - 1);
      addCyl(group, 0.01, 0.01, cabH - 0.06, sx, legH + cabH * 0.5, d / 2 + 0.002, darkWoodMat, 8, false, false);
    }

    // Ultra-slim framed OLED TV on sculpted brushed-metal Y-stand displaying gallery-mode artwork
    const topY = legH + cabH;
    const tvW = Math.min(w * 0.76, 1.44);
    const tvH = tvW * 0.56;
    const bezelMat = makeMaterial('#14181F', { roughness: 0.24, metalness: 0.7 });
    const standMat = makeMaterial('#2D3542', { roughness: 0.28, metalness: 0.8 });
    const artTex = getArtworkTexture(2);
    const screenMat = new THREE.MeshStandardMaterial({
      map: artTex,
      color: '#FFFFFF',
      roughness: 0.16,
      metalness: 0.08,
      emissive: '#FFFFFF',
      emissiveMap: artTex,
      emissiveIntensity: 0.16,
    });
    // Sculpted center pedestal + angled legs
    addRoundedBox(group, tvW * 0.34, 0.016, 0.18, 0, topY + 0.008, -0.02, standMat, { radius: 0.006, segments: 2 });
    addRoundedBox(group, 0.055, 0.12, 0.032, 0, topY + 0.065, -0.05, standMat, { radius: 0.008, segments: 2 });
    addRoundedBox(group, tvW, tvH, 0.026, 0, topY + 0.1 + tvH * 0.5, -0.05, bezelMat, { radius: 0.008, segments: 2 });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(tvW - 0.036, tvH - 0.036), screenMat);
    screenMesh.position.set(0, topY + 0.1 + tvH * 0.5, -0.035);
    group.add(screenMesh);

    // Sculpted matte soundbar + ceramic amphora vase + stacked hardcover books
    addRoundedBox(group, tvW * 0.62, 0.052, 0.075, 0, topY + 0.026, 0.09, bezelMat, { radius: 0.022, segments: 3 });
    addCeramicVaseWithBranches(group, -w * 0.4, topY, 0.02, { scale: 0.72, vaseColor: '#EFE9DF' });
    addHardcoverBook(group, 0.22, 0.024, 0.16, w * 0.38, topY, 0.04, '#C6825B', -0.1);
    addHardcoverBook(group, 0.19, 0.02, 0.14, w * 0.38, topY + 0.024, 0.03, '#435568', 0.08);
    return;
  }

  if (kind === 'nightstand') {
    const legH = 0.15;
    const bodyH = h - legH;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addSplayedLeg(
          group,
          sx * (w / 2 - 0.06),
          sz * (d / 2 - 0.06),
          sx * (w / 2 - 0.04),
          sz * (d / 2 - 0.04),
          legH,
          0.015,
          0.01,
          woodMat,
          brassMat,
        );
      }
    }
    addRoundedBox(group, w, bodyH, d, 0, legH + bodyH * 0.5, 0, woodMat, { radius: 0.022, segments: 3 });
    for (let i = 0; i < 2; i += 1) {
      const dy = legH + (bodyH / 2) * (i + 0.5);
      addRoundedBox(group, w - 0.06, bodyH * 0.43, 0.018, 0, dy, d / 2 + 0.005, darkWoodMat, { radius: 0.006, segments: 2 });
      // Sculpted brass lip pull
      addRoundedBox(group, 0.11, 0.012, 0.022, 0, dy + 0.02, d / 2 + 0.02, brassMat, { radius: 0.004, segments: 2, cast: false });
    }
    // Sculpted turned ceramic bedside lamp + hardcover book
    addTableLamp(group, -w * 0.1, h, -0.02, { scale: 0.85, baseColor: '#EAE2D5', glow: 0.52 });
    addHardcoverBook(group, 0.18, 0.024, 0.14, w * 0.22, h, 0.08, '#3B4D61', 0.14);
    return;
  }

  if (kind === 'wardrobe') {
    const baseH = 0.09;
    const crownH = 0.048;
    const bodyH = h - baseH - crownH;
    addRoundedBox(group, w - 0.02, baseH, d - 0.03, 0, baseH * 0.5, -0.01, darkWoodMat, { radius: 0.006, segments: 2 });
    addRoundedBox(group, w, bodyH, d - 0.02, 0, baseH + bodyH * 0.5, -0.01, woodMat, { radius: 0.012, segments: 2 });
    // Chamfered architectural crown cornice
    addRoundedBox(group, w + 0.05, crownH, d + 0.03, 0, h - crownH * 0.5, 0.005, woodMat, { radius: 0.012, segments: 2 });

    const doors = Math.max(2, Math.round(w / 0.56));
    const dw = (w - 0.04) / doors;
    const panelMat = makeMaterial(shiftColor(color, -0.07), { roughness: 0.56, textureKind: 'wood' });
    for (let i = 0; i < doors; i += 1) {
      const dx = -w / 2 + 0.02 + dw * 0.5 + i * dw;
      const handleSide = i % 2 === 0 ? 1 : -1;
      addShakerDoor(group, dw - 0.014, bodyH - 0.03, dx, baseH + bodyH * 0.5, d / 2, woodMat, panelMat, brassMat, handleSide, 'mid');
    }
    return;
  }

  // Architectural Open Étagère Bookshelf with styled books, turned vessels & trailing pothos plant
  const steelMat = makeMaterial('#2A303B', { roughness: 0.3, metalness: 0.78 });
  const t = 0.026;
  const postR = 0.014;
  // Slender dark-steel corner uprights
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(group, postR, postR, h, sx * (w / 2 - 0.02), h * 0.5, sz * (d / 2 - 0.02), steelMat, 10);
    }
  }
  const shelves = Math.max(4, Math.round(h / 0.38));
  const bookPalette = ['#C47D5A', '#475E75', '#5D7A63', '#D6B16A', '#7A545E', '#E3DACB', '#314254'];
  for (let i = 0; i <= shelves; i += 1) {
    const sy = 0.08 + ((h - 0.1) * i) / shelves;
    addRoundedBox(group, w - 0.02, t, d - 0.02, 0, sy, 0, woodMat, { radius: 0.006, segments: 2 });
    if (i < shelves) {
      const shelfTop = sy + t * 0.5;
      const innerSpan = w - 0.16;
      if (i % 2 === 0) {
        // Vertical varied-height books on left + one leaning book + turned sculptural ceramic vessel on right
        let bx = -innerSpan * 0.5 + 0.04;
        for (let b = 0; b < 5 && bx < innerSpan * 0.12; b += 1) {
          const bw = 0.026 + ((i + b) % 3) * 0.007;
          const bh = 0.19 + ((i * 2 + b * 3) % 4) * 0.024;
          addRoundedBox(group, bw, bh, d * 0.62, bx + bw * 0.5, shelfTop + bh * 0.5, 0.01, makeMaterial(bookPalette[(i + b) % bookPalette.length], { roughness: 0.7 }), {
            radius: 0.003, segments: 2, cast: false,
          });
          bx += bw + 0.005;
        }
        // Angled leaning book
        addRoundedBox(group, 0.028, 0.21, d * 0.6, bx + 0.045, shelfTop + 0.1, 0.01, makeMaterial(bookPalette[(i + 5) % bookPalette.length], { roughness: 0.7 }), {
          radius: 0.003, segments: 2, rz: -0.24, cast: false,
        });
        // Turned ceramic sculptural vessel on right
        addCeramicVaseWithBranches(group, innerSpan * 0.34, shelfTop, 0.01, {
          scale: 0.68,
          vaseColor: i === 0 ? '#D8CFC2' : '#C67B5C',
          branches: false,
        });
      } else {
        // Horizontal stacked books on left + trailing botanical pothos plant on right
        addHardcoverBook(group, 0.22, 0.026, 0.16, -innerSpan * 0.24, shelfTop, 0.02, '#3A4D61', 0.06);
        addHardcoverBook(group, 0.19, 0.022, 0.14, -innerSpan * 0.24, shelfTop + 0.026, 0.01, '#E5DDD0', -0.05);
        addSphere(group, 0.038, -innerSpan * 0.24, shelfTop + 0.084, 0.01, brassMat, { wSegs: 12, hSegs: 10, cast: false });
        // Trailing shelf plant in ceramic pot
        const px = innerSpan * 0.28;
        addLathe(group, [[0.001, 0], [0.045, 0], [0.056, 0.095], [0.058, 0.105], [0.048, 0.105]], px, shelfTop, 0.02, makeMaterial('#EFEAE0', { roughness: 0.42 }), { segs: 16, cast: false });
        const vineMat = makeMaterial('#4A6E4D', { roughness: 0.56, side: THREE.DoubleSide });
        for (let l = 0; l < 6; l += 1) {
          const a = (l / 6) * Math.PI * 2;
          addOrganicLeaf(group, 0.085, 0.048, px, shelfTop + 0.1, 0.02, vineMat, { rx: 0.8 + (l % 2) * 0.45, ry: a, curl: 0.36, cast: false });
        }
      }
    }
  }
}
