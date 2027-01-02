import * as THREE from 'three';
import { getArtworkTexture, getMonitorTexture } from './textures.js';
import {
  addBox,
  addCeramicVaseWithBranches,
  addCyl,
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
  hashString,
  makeMaterial,
  shiftColor,
} from './assetPrimitives.js';

/**
 * Architectural Kitchen Cabinetry, Counters, Undermount Sink + Gooseneck Faucet,
 * Pro-Style Range + Cast-Iron Grates + Enameled Dutch Oven, and Waterfall Island + Bentwood Stools.
 */
export function buildKitchenUnit(group, w, h, d, color, variant) {
  const cabMat = makeMaterial(color, { roughness: 0.56 });
  const panelMat = makeMaterial(shiftColor(color, -0.06), { roughness: 0.6 });
  const topMat = makeMaterial('#F5F3EE', { roughness: 0.22, metalness: 0.04, textureKind: 'marble' });
  const steelMat = makeMaterial('#CBD2DA', { roughness: 0.22, metalness: 0.88 });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const darkMat = makeMaterial('#1C222B', { roughness: 0.34, metalness: 0.42 });
  const woodMat = makeMaterial('#9E7348', { roughness: 0.46, textureKind: 'wood' });

  const toeH = 0.09;
  const topH = 0.042;
  const bodyH = Math.max(0.2, h - toeH - topH);

  addBox(group, w - 0.04, toeH, d - 0.08, 0, toeH * 0.5, -0.02, darkMat);
  addBox(group, w, bodyH, d - 0.03, 0, toeH + bodyH * 0.5, -0.01, cabMat);
  // Beveled bullnose Carrara marble countertop
  addRoundedBox(group, w + 0.024, topH, d + 0.024, 0, h - topH * 0.5, 0, topMat, { radius: 0.012, segments: 3 });

  if (variant === 'counter' || variant === 'sink') {
    addRoundedBox(group, w + 0.02, 0.11, 0.024, 0, h + 0.052, -d / 2 + 0.01, topMat, { radius: 0.005, segments: 2 });
    const doors = Math.max(2, Math.round(w / 0.58));
    const dw = (w - 0.04) / doors;
    for (let i = 0; i < doors; i += 1) {
      const dx = -w / 2 + 0.02 + dw * 0.5 + i * dw;
      addShakerDoor(group, dw - 0.016, bodyH - 0.03, dx, toeH + bodyH * 0.5, d / 2 - 0.012, cabMat, panelMat, brassMat, i % 2 === 0 ? 1 : -1, 'top');
    }

    if (variant === 'counter' && w >= 1.2) {
      // Chamfered walnut chopping board with handle cutout
      addRoundedBox(group, 0.34, 0.022, 0.24, -w * 0.27, h + 0.011, 0.04, woodMat, { radius: 0.008, segments: 2 });
      addRoundedBox(group, 0.09, 0.02, 0.055, -w * 0.27 + 0.2, h + 0.01, 0.04, woodMat, { radius: 0.008, segments: 2 });
      // Sculpted ceramic olive oil bottle beside cutting board
      addLathe(group, [[0.001, 0], [0.034, 0], [0.038, 0.11], [0.016, 0.165], [0.012, 0.21]], -w * 0.36, h, -0.1, makeMaterial('#4A5D4B', { roughness: 0.3 }), { segs: 16, cast: false });

      // Detailed Stainless Espresso Machine (body, grouphead, portafilter, steam wand, twin cups)
      const ex = w * 0.26;
      const ez = -0.05;
      addRoundedBox(group, 0.25, 0.3, 0.24, ex, h + 0.15, ez, darkMat, { radius: 0.018, segments: 3 });
      addRoundedBox(group, 0.23, 0.1, 0.06, ex, h + 0.24, ez + 0.11, steelMat, { radius: 0.01, segments: 2 });
      addRoundedBox(group, 0.24, 0.03, 0.12, ex, h + 0.015, ez + 0.14, steelMat, { radius: 0.006, segments: 2 });
      // Portafilter basket + angled walnut handle
      addCyl(group, 0.032, 0.028, 0.035, ex - 0.02, h + 0.175, ez + 0.13, steelMat, 14, false, false);
      const pfHandle = addCyl(group, 0.01, 0.013, 0.12, ex - 0.02, h + 0.165, ez + 0.2, woodMat, 10, false, false);
      pfHandle.rotation.x = Math.PI * 0.46;
      // Curved steam wand + twin white ceramic espresso cups on drip tray
      addTube(group, [[ex + 0.08, h + 0.2, ez + 0.12], [ex + 0.095, h + 0.14, ez + 0.15], [ex + 0.088, h + 0.09, ez + 0.14]], 0.005, steelMat, { tubularSegs: 8, radialSegs: 6, cast: false });
      const cupMat = makeMaterial('#F7F4EE', { roughness: 0.28 });
      for (const cx of [-0.045, 0.02]) {
        addLathe(group, [[0.001, 0], [0.022, 0], [0.028, 0.048], [0.025, 0.048]], ex + cx, h + 0.03, ez + 0.14, cupMat, { segs: 12, cast: false });
      }

      // Turned ceramic stoneware canister trio with chamfered oak lids
      const jarMat = makeMaterial('#EFEAE0', { roughness: 0.36 });
      for (let j = 0; j < 3; j += 1) {
        const jh = 0.15 - j * 0.02;
        const jx = -0.07 + j * 0.11;
        addLathe(group, [[0.001, 0], [0.042, 0], [0.046, jh * 0.5], [0.043, jh], [0.038, jh]], jx, h, -0.12, jarMat, { segs: 16, cast: false });
        addRoundedBox(group, 0.082, 0.018, 0.082, jx, h + jh + 0.008, -0.12, woodMat, { radius: 0.008, segments: 2, cast: false });
      }
    }
  }

  if (variant === 'sink') {
    const basinW = Math.min(w * 0.68, 0.66);
    const basinD = Math.min(d * 0.62, 0.44);
    const rimT = 0.026;
    const basinBaseY = h + 0.006;
    addRoundedBox(group, basinW, 0.014, rimT, 0, basinBaseY, 0.02 - basinD / 2 + rimT / 2, steelMat, { radius: 0.005, segments: 2 });
    addRoundedBox(group, basinW, 0.014, rimT, 0, basinBaseY, 0.02 + basinD / 2 - rimT / 2, steelMat, { radius: 0.005, segments: 2 });
    addRoundedBox(group, rimT, 0.014, basinD - rimT * 2, -basinW / 2 + rimT / 2, basinBaseY, 0.02, steelMat, { radius: 0.005, segments: 2 });
    addRoundedBox(group, rimT, 0.014, basinD - rimT * 2, basinW / 2 - rimT / 2, basinBaseY, 0.02, steelMat, { radius: 0.005, segments: 2 });
    addBox(group, basinW - rimT * 2, 0.005, basinD - rimT * 2, 0, h + 0.002, 0.02, makeMaterial('#8C99A8', { roughness: 0.24, metalness: 0.78 }), false, true);
    addCyl(group, 0.04, 0.04, 0.006, 0, h + 0.006, 0.02, darkMat, 14, false, false);

    // Sculpted sweeping gooseneck brushed-brass kitchen faucet (`TubeGeometry`) + side lever
    const fz = -d / 2 + 0.095;
    addCyl(group, 0.024, 0.028, 0.025, 0, h + 0.012, fz, brassMat, 14);
    addTube(
      group,
      [
        [0, h + 0.015, fz],
        [0, h + 0.24, fz],
        [0, h + 0.34, fz + 0.06],
        [0, h + 0.33, fz + 0.155],
        [0, h + 0.25, fz + 0.18],
      ],
      0.012,
      brassMat,
      { tubularSegs: 18, radialSegs: 10 },
    );
    addCyl(group, 0.016, 0.013, 0.032, 0, h + 0.245, fz + 0.18, brassMat, 12, false, false);
    addTube(group, [[0.014, h + 0.09, fz], [0.055, h + 0.11, fz + 0.02]], 0.006, brassMat, { tubularSegs: 6, radialSegs: 6, cast: false });

    // Amber glass hand soap dispenser bottle beside faucet
    addLathe(group, [[0.001, 0], [0.03, 0], [0.032, 0.1], [0.014, 0.135], [0.014, 0.15]], -0.18, h, fz, makeMaterial('#8C5A34', { roughness: 0.24 }), { segs: 14, cast: false });
    addTube(group, [[-0.18, h + 0.15, fz], [-0.18, h + 0.185, fz], [-0.15, h + 0.18, fz + 0.02]], 0.0045, brassMat, { tubularSegs: 8, radialSegs: 6, cast: false });
  }

  if (variant === 'stove') {
    // Pro-style Stainless Range: recessed glass oven window, arched tubular door handle, beveled rotary knobs
    addRoundedBox(group, w * 0.86, bodyH * 0.62, 0.024, 0, toeH + bodyH * 0.36, d / 2 - 0.005, steelMat, { radius: 0.008, segments: 2 });
    addRoundedBox(group, w * 0.68, bodyH * 0.38, 0.016, 0, toeH + bodyH * 0.35, d / 2 + 0.005, makeMaterial('#141A24', { roughness: 0.12, metalness: 0.45 }), { radius: 0.012, segments: 2 });
    // Tubular stainless oven handle with twin curved standoffs
    const hy = toeH + bodyH * 0.69;
    addTube(
      group,
      [
        [-w * 0.36, hy, d / 2 + 0.004],
        [-w * 0.35, hy, d / 2 + 0.044],
        [w * 0.35, hy, d / 2 + 0.044],
        [w * 0.36, hy, d / 2 + 0.004],
      ],
      0.012,
      steelMat,
      { tubularSegs: 16, radialSegs: 10 },
    );
    // Beveled brass-accented rotary control knobs
    for (let k = 0; k < 5; k += 1) {
      const kx = -w * 0.34 + k * (w * 0.17);
      const knob = addCyl(group, 0.021, 0.024, 0.028, kx, toeH + bodyH * 0.88, d / 2 + 0.014, steelMat, 14, false, false);
      knob.rotation.x = Math.PI * 0.5;
      const ring = addCyl(group, 0.015, 0.015, 0.032, kx, toeH + bodyH * 0.88, d / 2 + 0.015, brassMat, 12, false, false);
      ring.rotation.x = Math.PI * 0.5;
    }
    // Recessed black enamel cooktop + raised cast-iron burner grates
    addRoundedBox(group, w * 0.92, 0.016, d * 0.86, 0, h + 0.008, 0, darkMat, { radius: 0.006, segments: 2 });
    const bx = w * 0.22;
    const bz = d * 0.2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * bx;
        const cz = sz * bz;
        addCyl(group, 0.055, 0.062, 0.018, cx, h + 0.018, cz, steelMat, 16);
        addCyl(group, 0.044, 0.048, 0.024, cx, h + 0.024, cz, darkMat, 16);
        // Crossed cast-iron grate bars
        addBox(group, 0.24, 0.014, 0.012, cx, h + 0.032, cz, darkMat, false, true);
        addBox(group, 0.012, 0.014, 0.24, cx, h + 0.032, cz, darkMat, false, true);
      }
    }
    // Sculpted enameled terracotta Dutch oven pot (`LatheGeometry`) with curved side loop handles & brass knob!
    const potMat = makeMaterial('#C45B42', { roughness: 0.26, metalness: 0.14 });
    addLathe(
      group,
      [
        [0.001, 0],
        [0.095, 0],
        [0.112, 0.025],
        [0.116, 0.105],
        [0.122, 0.114],
        [0.116, 0.122],
        [0.088, 0.138],
        [0.001, 0.142],
      ],
      -bx,
      h + 0.036,
      bz,
      potMat,
      { segs: 22 },
    );
    addLathe(group, [[0.001, 0], [0.012, 0], [0.018, 0.018], [0.016, 0.024], [0.001, 0.024]], -bx, h + 0.175, bz, brassMat, { segs: 14, cast: false });
    for (const hs of [-1, 1]) {
      addTube(
        group,
        [
          [-bx + hs * 0.112, h + 0.13, bz - 0.025],
          [-bx + hs * 0.142, h + 0.132, bz],
          [-bx + hs * 0.112, h + 0.13, bz + 0.025],
        ],
        0.007,
        potMat,
        { tubularSegs: 8, radialSegs: 6, cast: false },
      );
    }
  }

  if (variant === 'island') {
    // Waterfall Carrara marble ends + recessed Shaker panels on back face
    addRoundedBox(group, 0.044, h, d + 0.024, -w / 2, h * 0.5, 0, topMat, { radius: 0.012, segments: 3 });
    addRoundedBox(group, 0.044, h, d + 0.024, w / 2, h * 0.5, 0, topMat, { radius: 0.012, segments: 3 });
    const panels = Math.max(2, Math.round(w / 0.65));
    const pw = (w - 0.12) / panels;
    for (let i = 0; i < panels; i += 1) {
      const px = -w / 2 + 0.06 + pw * 0.5 + i * pw;
      addShakerDoor(group, pw - 0.018, bodyH - 0.04, px, toeH + bodyH * 0.5, -d / 2 + 0.014, cabMat, panelMat, brassMat, i % 2 === 0 ? 1 : -1, 'top');
    }

    // Sculpted ceramic pedestal fruit bowl + walnut tray with amphora olive vase & espresso mug
    addFruitBowl(group, -w * 0.2, h, -0.04, 1.05);
    addRoundedBox(group, 0.38, 0.02, 0.26, w * 0.22, h + 0.01, 0.02, woodMat, { radius: 0.008, segments: 2 });
    addCeramicVaseWithBranches(group, w * 0.15, h + 0.02, 0.0, { scale: 0.72, vaseColor: '#5B735E' });
    addLathe(group, [[0.001, 0], [0.028, 0], [0.035, 0.072], [0.032, 0.072]], w * 0.3, h + 0.02, 0.05, makeMaterial('#F4EFE6', { roughness: 0.32 }), { segs: 14, cast: false });

    // 2 Designer Curved-Back Bentwood Counter Barstools with brass footrest ring!
    if (w >= 1.4) {
      const leatherMat = makeMaterial('#BE946B', { roughness: 0.62, textureKind: 'fabric' });
      const stoolH = Math.min(0.66, h - 0.24);
      for (const sx of [-w * 0.26, w * 0.26]) {
        const sz = d / 2 + 0.18;
        // Splayed dark steel legs
        for (const lx of [-1, 1]) {
          for (const lz of [-1, 1]) {
            addSplayedLeg(
              group,
              sx + lx * 0.12,
              sz + lz * 0.12,
              sx + lx * 0.165,
              sz + lz * 0.165,
              stoolH - 0.02,
              0.012,
              0.009,
              darkMat,
              brassMat,
            );
          }
        }
        // Brushed-brass square/rounded footrest stretcher bar
        const fy = stoolH * 0.34;
        addTube(
          group,
          [
            [sx - 0.145, fy, sz - 0.145],
            [sx + 0.145, fy, sz - 0.145],
            [sx + 0.145, fy, sz + 0.145],
            [sx - 0.145, fy, sz + 0.145],
          ],
          0.008,
          brassMat,
          { tubularSegs: 16, radialSegs: 8, closed: true, cast: false },
        );
        // Sculpted cognac leather cushioned seat + low curved walnut wraparound backrest
        addRoundedBox(group, 0.38, 0.052, 0.36, sx, stoolH, sz, leatherMat, { radius: 0.022, segments: 3 });
        addTube(
          group,
          [
            [sx - 0.185, stoolH + 0.08, sz - 0.02],
            [sx - 0.175, stoolH + 0.145, sz + 0.13],
            [sx, stoolH + 0.165, sz + 0.185],
            [sx + 0.175, stoolH + 0.145, sz + 0.13],
            [sx + 0.185, stoolH + 0.08, sz - 0.02],
          ],
          0.018,
          woodMat,
          { tubularSegs: 18, radialSegs: 8 },
        );
        // Rear backrest support struts
        for (const lx of [-0.12, 0.12]) {
          addCyl(group, 0.008, 0.009, 0.15, sx + lx, stoolH + 0.075, sz + 0.155, darkMat, 8, false, false);
        }
      }
    }
  }
}

/**
 * Brushed Stainless French-Door Refrigerator with Recessed Dispenser Niche & Tubular Arched Handles.
 */
export function buildFridge(group, w, h, d, color) {
  const bodyMat = makeMaterial(color || '#D5DCE3', { roughness: 0.28, metalness: 0.62 });
  const doorMat = makeMaterial(shiftColor(color || '#D5DCE3', 0.05), { roughness: 0.24, metalness: 0.68 });
  const handleMat = makeMaterial('#E4E9EF', { roughness: 0.18, metalness: 0.92 });
  const darkMat = makeMaterial('#1C222B', { roughness: 0.32, metalness: 0.35 });

  addRoundedBox(group, w, h, d - 0.07, 0, h * 0.5, -0.035, bodyMat, { radius: 0.018, segments: 2 });
  const freezerH = h * 0.31;
  const upperH = h - freezerH - 0.03;
  // Bottom freezer drawer
  addRoundedBox(group, w - 0.014, freezerH, 0.06, 0, freezerH * 0.5 + 0.01, d / 2 - 0.03, doorMat, { radius: 0.014, segments: 3 });
  // Twin beveled French upper doors
  const doorW = (w - 0.024) * 0.5;
  addRoundedBox(group, doorW, upperH, 0.06, -doorW * 0.5 - 0.005, freezerH + 0.022 + upperH * 0.5, d / 2 - 0.03, doorMat, { radius: 0.014, segments: 3 });
  addRoundedBox(group, doorW, upperH, 0.06, doorW * 0.5 + 0.005, freezerH + 0.022 + upperH * 0.5, d / 2 - 0.03, doorMat, { radius: 0.014, segments: 3 });
  // Recessed water/ice dispenser niche on left French door
  addRoundedBox(group, doorW * 0.44, 0.28, 0.018, -doorW * 0.5 - 0.005, freezerH + upperH * 0.56, d / 2 - 0.002, darkMat, { radius: 0.01, segments: 2, cast: false });
  // Sleek tubular arched stainless handles
  for (const hx of [-0.052, 0.052]) {
    addTube(
      group,
      [
        [hx, freezerH + 0.14, d / 2 - 0.004],
        [hx, freezerH + 0.15, d / 2 + 0.04],
        [hx, freezerH + upperH * 0.62, d / 2 + 0.04],
        [hx, freezerH + upperH * 0.63, d / 2 - 0.004],
      ],
      0.01,
      handleMat,
      { tubularSegs: 14, radialSegs: 8, cast: false },
    );
  }
  addTube(
    group,
    [
      [-w * 0.34, freezerH - 0.06, d / 2 - 0.004],
      [-w * 0.33, freezerH - 0.06, d / 2 + 0.04],
      [w * 0.33, freezerH - 0.06, d / 2 + 0.04],
      [w * 0.34, freezerH - 0.06, d / 2 - 0.004],
    ],
    0.01,
    handleMat,
    { tubularSegs: 14, radialSegs: 8, cast: false },
  );
}

/**
 * Spa-Grade Bathroom Fixtures:
 * Sculpted Oval Freestanding Soaking Tub + Arched Floor Filler, Fluted Vanity + Vessel Basin
 * + Arched Brass Mirror & Sconces, Contoured Skirted Porcelain Toilet, Frameless Walk-In Rain Shower.
 */
export function buildBathFixture(group, w, h, d, color, kind, maxHeight = null) {
  const ceramicMat = makeMaterial(color === '#FFFFFF' ? '#F7F8FA' : color, { roughness: 0.16, metalness: 0.04 });
  const chromeMat = makeMaterial('#D5DCE3', { roughness: 0.16, metalness: 0.94 });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const waterMat = makeMaterial('#BAE6FD', { roughness: 0.06, metalness: 0.08, transparent: true, opacity: 0.56 });

  if (kind === 'toilet') {
    const tankD = d * 0.28;
    // Smooth skirted sculpted porcelain pedestal + curved rim & beveled lid (`LatheGeometry`)
    const bowlW = w * 0.48;
    const bowlZ = d * 0.12;
    addLathe(
      group,
      [
        [0.001, 0],
        [bowlW * 0.62, 0],
        [bowlW * 0.66, h * 0.28],
        [bowlW * 0.88, h * 0.4],
        [bowlW, h * 0.5],
        [bowlW * 0.92, h * 0.53],
        [bowlW * 0.72, h * 0.52],
        [0.001, h * 0.51],
      ],
      0,
      0,
      bowlZ,
      ceramicMat,
      { segs: 26, sx: 1.0, sy: 1.0, sz: 1.28 },
    );
    // Softly contoured closed toilet lid
    addLathe(
      group,
      [
        [0.001, 0],
        [bowlW * 0.92, 0.008],
        [bowlW * 0.96, 0.022],
        [bowlW * 0.82, 0.032],
        [0.001, 0.036],
      ],
      0,
      h * 0.525,
      bowlZ - 0.01,
      ceramicMat,
      { segs: 24, sx: 1.0, sy: 1.0, sz: 1.26 },
    );
    // Beveled porcelain cistern + recessed chrome dual-flush button
    addRoundedBox(group, w * 0.94, h * 0.9, tankD, 0, h * 0.45, -d / 2 + tankD * 0.5, ceramicMat, { radius: 0.035, segments: 3 });
    addRoundedBox(group, w * 0.97, 0.035, tankD + 0.016, 0, h * 0.91, -d / 2 + tankD * 0.5, ceramicMat, { radius: 0.014, segments: 3 });
    addCyl(group, 0.026, 0.026, 0.012, 0, h * 0.93, -d / 2 + tankD * 0.5, chromeMat, 16, false, false);
    return;
  }

  if (kind === 'bathtub') {
    // True Sculpted Oval Freestanding Soaking Tub via LatheGeometry scaled along (w, 1, d)!
    const rx = w * 0.5;
    const rz = d * 0.5;
    const tubProfile = [
      [0.001, 0],
      [0.72, 0],
      [0.84, h * 0.14],
      [0.95, h * 0.55],
      [1.0, h * 0.94],
      [0.97, h],
      [0.9, h],
      [0.86, h * 0.9],
      [0.8, h * 0.25],
      [0.64, h * 0.14],
      [0.001, h * 0.13],
    ];
    addLathe(group, tubProfile, 0, 0, 0, ceramicMat, { segs: 36, sx: rx, sy: 1, sz: rz });

    // Calm shimmering bath water surface + chrome drain cover
    const waterDisc = addCyl(group, 0.87, 0.87, 0.01, 0, h * 0.78, 0, waterMat, 30, false, true);
    waterDisc.scale.set(rx, 1, rz);
    addCyl(group, 0.028, 0.028, 0.008, -rx * 0.48, h * 0.135, 0, brassMat, 14, false, false);

    // Sweeping Floor-Mounted Brushed-Brass Freestanding Tub Filler (`TubeGeometry`)
    const fx = -rx + 0.04;
    const fz = -rz * 0.65;
    addCyl(group, 0.042, 0.048, 0.025, fx, 0.012, fz, brassMat, 14);
    addTube(
      group,
      [
        [fx, 0.02, fz],
        [fx, h + 0.22, fz],
        [fx + 0.04, h + 0.34, fz + 0.06],
        [fx + 0.12, h + 0.32, fz + 0.16],
        [fx + 0.16, h + 0.22, fz + 0.21],
      ],
      0.015,
      brassMat,
      { tubularSegs: 20, radialSegs: 10 },
    );

    // Warm chamfered teak spa bath caddy with rolled linen towel, ceramic soap bottle & glowing candle
    const teakMat = makeMaterial('#A47549', { roughness: 0.5, textureKind: 'wood' });
    addRoundedBox(group, 0.24, 0.024, d + 0.04, 0.12, h + 0.012, 0, teakMat, { radius: 0.008, segments: 2 });
    const towel = addCyl(group, 0.046, 0.046, 0.17, 0.12, h + 0.068, -0.13, makeMaterial('#F7F4EE', { roughness: 0.92, textureKind: 'fabric' }), 16);
    towel.rotation.z = Math.PI * 0.5;
    addLathe(group, [[0.001, 0], [0.028, 0], [0.032, 0.08], [0.028, 0.08]], 0.12, h + 0.024, 0.14, makeMaterial('#FAF4E8', { roughness: 0.6, emissive: '#FFDF9E', emissiveIntensity: 0.32 }), { segs: 14, cast: false });
    addSphere(group, 0.008, 0.12, h + 0.112, 0.14, makeMaterial('#FFF5CC', { emissive: '#FFB84D', emissiveIntensity: 1.0 }), { sy: 1.6, cast: false });
    return;
  }

  if (kind === 'vanity') {
    const cabMat = makeMaterial('#8C6949', { roughness: 0.5, textureKind: 'wood' });
    const darkCabMat = makeMaterial('#735337', { roughness: 0.54, textureKind: 'wood' });
    const marbleMat = makeMaterial('#F5F3EE', { roughness: 0.22, textureKind: 'marble' });
    const legH = 0.18;
    const bodyH = h - legH - 0.04;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addSplayedLeg(
          group,
          sx * (w / 2 - 0.06),
          sz * (d / 2 - 0.06),
          sx * (w / 2 - 0.045),
          sz * (d / 2 - 0.045),
          legH,
          0.014,
          0.01,
          brassMat,
        );
      }
    }
    // Rounded-edge fluted oak vanity cabinet + beveled Carrara marble top
    addRoundedBox(group, w, bodyH, d - 0.02, 0, legH + bodyH * 0.5, -0.006, cabMat, { radius: 0.016, segments: 2 });
    const flutes = Math.max(10, Math.round(w * 16));
    for (let i = 0; i < flutes; i += 1) {
      const fx = -w / 2 + 0.035 + (i * (w - 0.07)) / Math.max(1, flutes - 1);
      addCyl(group, 0.009, 0.009, bodyH - 0.06, fx, legH + bodyH * 0.5, d / 2 - 0.004, darkCabMat, 8, false, false);
    }
    addRoundedBox(group, w + 0.03, 0.042, d + 0.024, 0, h - 0.021, 0, marbleMat, { radius: 0.012, segments: 3 });

    // Sculpted oval ceramic vessel basin (`LatheGeometry`) + sweeping arched brass faucet
    const basinRx = Math.min(0.24, w * 0.27);
    const basinRz = Math.min(0.16, d * 0.31);
    addLathe(
      group,
      [
        [0.001, 0],
        [0.62, 0],
        [0.86, 0.038],
        [1.0, 0.095],
        [0.95, 0.105],
        [0.88, 0.095],
        [0.64, 0.024],
        [0.001, 0.018],
      ],
      0,
      h,
      0.025,
      ceramicMat,
      { segs: 26, sx: basinRx, sy: 1, sz: basinRz },
    );
    addCyl(group, 0.018, 0.018, 0.006, 0, h + 0.022, 0.025, brassMat, 12, false, false);
    const fz = -d / 2 + 0.075;
    addTube(
      group,
      [
        [0, h, fz],
        [0, h + 0.19, fz],
        [0, h + 0.24, fz + 0.05],
        [0, h + 0.21, fz + 0.125],
      ],
      0.01,
      brassMat,
      { tubularSegs: 14, radialSegs: 8 },
    );
    // Soap dispenser & folded linen hand towel
    addLathe(group, [[0.001, 0], [0.028, 0], [0.03, 0.085], [0.012, 0.115]], w * 0.34, h, -0.04, makeMaterial('#E6DFD3', { roughness: 0.36 }), { segs: 14, cast: false });
    addRoundedBox(group, 0.14, 0.036, 0.17, -w * 0.34, h + 0.018, 0.03, makeMaterial('#EFECE5', { roughness: 0.92, textureKind: 'fabric' }), { radius: 0.014, segments: 2, cast: false });

    // Sculpted Arched Brushed-Brass Mirror & Twin Opal Glass Globe Wall Sconces (hidden in low cutaway)
    if (!maxHeight || maxHeight >= 1.65) {
      const mr = Math.min(w * 0.35, 0.36);
      const my = h + 0.6;
      const ring = addCyl(group, mr + 0.024, mr + 0.024, 0.026, 0, my, -d / 2 + 0.018, brassMat, 30, false, false);
      ring.rotation.x = Math.PI * 0.5;
      const disc = addCyl(group, mr, mr, 0.03, 0, my, -d / 2 + 0.02, makeMaterial('#D9E7F2', { roughness: 0.05, metalness: 0.9 }), 30, false, false);
      disc.rotation.x = Math.PI * 0.5;
      // Twin glowing frosted globe wall sconces flanking mirror
      const sconceGlow = makeMaterial('#FFFDF7', { roughness: 0.2, emissive: '#FFE4A8', emissiveIntensity: 0.95 });
      for (const sx of [-1, 1]) {
        const scX = sx * Math.min(w * 0.44, mr + 0.11);
        const plate = addCyl(group, 0.036, 0.036, 0.016, scX, my + 0.06, -d / 2 + 0.012, brassMat, 14, false, false);
        plate.rotation.x = Math.PI * 0.5;
        addCyl(group, 0.008, 0.008, 0.075, scX, my + 0.02, -d / 2 + 0.045, brassMat, 8, false, false);
        addSphere(group, 0.048, scX, my + 0.08, -d / 2 + 0.055, sconceGlow, { wSegs: 14, hSegs: 10, cast: false, receive: false });
      }
    }
    return;
  }

  // Frameless Walk-In Glass Rain Shower with Linear Brass Drain, Curved Rain Arm & Tiled Soap Niche
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#DDF2FC',
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const trayH = 0.065;
  addRoundedBox(group, w, trayH, d, 0, trayH * 0.5, 0, ceramicMat, { radius: 0.016, segments: 2 });
  // Sleek linear brushed-brass floor drain channel
  addRoundedBox(group, w * 0.58, 0.006, 0.042, 0, trayH + 0.003, -d * 0.28, brassMat, { radius: 0.002, segments: 2, cast: false });

  const glassH = Math.min(h, 2.08);
  const gCenterY = trayH + (glassH - trayH) * 0.5;
  addBox(group, w * 0.64, glassH - trayH, 0.014, -w * 0.18, gCenterY, d / 2 - 0.018, glassMat, false, false);
  addBox(group, 0.014, glassH - trayH, d, w / 2 - 0.018, gCenterY, 0, glassMat, false, false);
  // Brushed brass perimeter channels & glass door vertical pull bar
  addBox(group, w * 0.64, 0.024, 0.022, -w * 0.18, trayH + 0.012, d / 2 - 0.018, brassMat, false, false);
  addBox(group, 0.022, 0.024, d, w / 2 - 0.018, trayH + 0.012, 0, brassMat, false, false);
  addBox(group, 0.024, glassH - trayH, 0.024, -w / 2 + 0.012, gCenterY, d / 2 - 0.018, brassMat, false, false);
  addTube(
    group,
    [
      [w * 0.1, 0.92, d / 2 - 0.01],
      [w * 0.1, 0.92, d / 2 + 0.036],
      [w * 0.1, 1.24, d / 2 + 0.036],
      [w * 0.1, 1.24, d / 2 - 0.01],
    ],
    0.008,
    brassMat,
    { tubularSegs: 12, radialSegs: 8, cast: false },
  );

  // Curved brass rain-shower arm + wide circular rain disc + thermostatic mixer valve + glass bottles shelf
  if (glassH >= 1.55) {
    const wallZ = -d / 2 + 0.02;
    addTube(
      group,
      [
        [0, glassH - 0.22, wallZ],
        [0, glassH - 0.14, wallZ + 0.16],
        [0, glassH - 0.14, wallZ + 0.34],
        [0, glassH - 0.2, wallZ + 0.36],
      ],
      0.012,
      brassMat,
      { tubularSegs: 14, radialSegs: 8 },
    );
    addLathe(group, [[0.001, 0], [0.115, 0], [0.12, 0.012], [0.025, 0.03], [0.001, 0.03]], 0, glassH - 0.22, wallZ + 0.36, brassMat, { segs: 22, cast: false });
    // Mixer valve plate + shelf with amber shampoo bottles
    addRoundedBox(group, 0.16, 0.075, 0.02, 0, 1.08, wallZ + 0.01, brassMat, { radius: 0.014, segments: 2, cast: false });
    addRoundedBox(group, 0.32, 0.016, 0.09, -w * 0.22, 1.18, wallZ + 0.05, marbleMatFrom(ceramicMat), { radius: 0.005, segments: 2, cast: false });
    for (const [bx, col] of [[-w * 0.29, '#8B5A33'], [-w * 0.21, '#3D5645'], [-w * 0.13, '#EAE3D5']]) {
      addLathe(group, [[0.001, 0], [0.024, 0], [0.026, 0.11], [0.012, 0.14]], bx, 1.19, wallZ + 0.05, makeMaterial(col, { roughness: 0.26 }), { segs: 12, cast: false });
    }
  }
}

function marbleMatFrom(fallback) {
  return fallback || makeMaterial('#F4F2EE', { roughness: 0.26 });
}

/**
 * Architectural Study Desk (splayed A-frame walnut desk, studio CAD monitor, leather mat,
 * articulated brass architect lamp, ceramic mug) & Slatted Teak Reclining Patio Lounger.
 */
export function buildDeskOrPatio(group, w, h, d, color, isPatio = false) {
  const woodMat = makeMaterial(color, { roughness: 0.46, textureKind: 'wood' });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const steelMat = makeMaterial('#252B36', { roughness: 0.3, metalness: 0.74 });

  if (!isPatio) {
    const topH = 0.038;
    // Chamfered solid walnut desktop + sleek under-desk drawer box
    addRoundedBox(group, w, topH, d, 0, h - topH * 0.5, 0, woodMat, { radius: 0.012, segments: 3 });
    addRoundedBox(group, w * 0.46, 0.085, d - 0.12, -w * 0.2, h - topH - 0.045, 0.01, makeMaterial(shiftColor(color, -0.14), { roughness: 0.5, textureKind: 'wood' }), { radius: 0.008, segments: 2 });
    addRoundedBox(group, 0.12, 0.012, 0.018, -w * 0.2, h - topH - 0.045, (d - 0.12) * 0.5 + 0.018, brassMat, { radius: 0.004, segments: 2, cast: false });

    // Architectural splayed A-frame tapered walnut legs with slim brass cross-tie
    const lx = w / 2 - 0.1;
    const lz = d / 2 - 0.08;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addSplayedLeg(group, sx * lx, sz * lz, sx * (lx + 0.045), sz * (lz + 0.035), h - topH, 0.022, 0.014, woodMat, brassMat);
      }
      addCyl(group, 0.009, 0.009, d * 0.78, sx * (lx + 0.03), h * 0.25, 0, steelMat, 8, false, false).rotation.x = Math.PI * 0.5;
    }

    // Stitched leather desk mat + slim keyboard & sculpted mouse
    const matLeather = makeMaterial('#3E342D', { roughness: 0.64, textureKind: 'fabric' });
    addRoundedBox(group, Math.min(0.68, w * 0.54), 0.006, d * 0.52, -0.02, h + 0.003, 0.08, matLeather, { radius: 0.003, segments: 2, cast: false });
    addRoundedBox(group, 0.34, 0.014, 0.115, -0.05, h + 0.01, 0.09, makeMaterial('#E5E8EC', { roughness: 0.32, metalness: 0.35 }), { radius: 0.005, segments: 2, rx: 0.05, cast: false });
    addSphere(group, 0.034, 0.2, h + 0.012, 0.1, makeMaterial('#252B36', { roughness: 0.28 }), { sx: 0.85, sy: 0.42, sz: 1.38, cast: false });

    // Slim anodized-aluminum Studio Display showing crisp CAD floor-plan UI!
    const monW = Math.min(0.62, w * 0.48);
    const monH = monW * 0.6;
    const alumMat = makeMaterial('#D2D8DF', { roughness: 0.22, metalness: 0.88 });
    addTube(
      group,
      [
        [0, h + 0.008, -d * 0.16],
        [0, h + 0.015, -d * 0.28],
        [0, h + 0.18, -d * 0.31],
        [0, h + 0.24, -d * 0.26],
      ],
      0.014,
      alumMat,
      { tubularSegs: 12, radialSegs: 8 },
    );
    addRoundedBox(group, 0.18, 0.01, 0.14, 0, h + 0.005, -d * 0.22, alumMat, { radius: 0.004, segments: 2 });
    addRoundedBox(group, monW, monH, 0.022, 0, h + 0.11 + monH * 0.5, -d * 0.24, makeMaterial('#14181F', { roughness: 0.22, metalness: 0.65 }), { radius: 0.009, segments: 2 });
    const monTex = getMonitorTexture();
    const screenMat = new THREE.MeshStandardMaterial({
      map: monTex,
      color: '#FFFFFF',
      roughness: 0.18,
      metalness: 0.06,
      emissive: '#FFFFFF',
      emissiveMap: monTex,
      emissiveIntensity: 0.28,
    });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(monW - 0.028, monH - 0.028), screenMat);
    screenMesh.position.set(0, h + 0.11 + monH * 0.5, -d * 0.24 + 0.012);
    group.add(screenMesh);

    // Articulated Brushed-Brass Architect Desk Lamp (`TubeGeometry` + `LatheGeometry` spun dome)
    const lx2 = -w * 0.36;
    const lz2 = -d * 0.24;
    addLathe(group, [[0.001, 0], [0.068, 0], [0.062, 0.02], [0.014, 0.024]], lx2, h, lz2, brassMat, { segs: 18 });
    addTube(
      group,
      [
        [lx2, h + 0.02, lz2],
        [lx2 - 0.04, h + 0.24, lz2 - 0.02],
        [lx2 + 0.08, h + 0.42, lz2 + 0.08],
        [lx2 + 0.12, h + 0.39, lz2 + 0.11],
      ],
      0.0085,
      brassMat,
      { tubularSegs: 16, radialSegs: 8 },
    );
    const dome = addLathe(
      group,
      [[0.001, 0.1], [0.032, 0.095], [0.072, 0.048], [0.086, 0]],
      lx2 + 0.125,
      h + 0.31,
      lz2 + 0.12,
      makeMaterial('#26303D', { roughness: 0.32, metalness: 0.55, side: THREE.DoubleSide }),
      { segs: 18 },
    );
    dome.rotation.set(0.28, 0, -0.35);
    addSphere(group, 0.022, lx2 + 0.135, h + 0.325, lz2 + 0.13, makeMaterial('#FFFDF7', { emissive: '#FFE4A0', emissiveIntensity: 1.0 }), { cast: false, receive: false });

    // Sculpted Ceramic Coffee Mug with curved handle + small notebook on right
    const mx = w * 0.34;
    const mz = 0.06;
    const mugMat = makeMaterial('#F4EFE6', { roughness: 0.32 });
    addLathe(group, [[0.001, 0], [0.032, 0], [0.036, 0.084], [0.032, 0.084]], mx, h, mz, mugMat, { segs: 16, cast: false });
    addTube(group, [[mx + 0.033, h + 0.066, mz], [mx + 0.056, h + 0.048, mz], [mx + 0.033, h + 0.022, mz]], 0.0055, mugMat, { tubularSegs: 8, radialSegs: 6, cast: false });
    addHardcoverBook(group, 0.2, 0.018, 0.15, w * 0.32, h, -0.15, '#5B7360', 0.18);
    return;
  }

  // Designer Slatted Teak Reclining Patio Lounger with Tufted Mattress, Rolled Bolster & Pinched Pillow
  const frameH = 0.26;
  const cushMat = makeMaterial('#EFEAE0', { roughness: 0.9, textureKind: 'fabric' });
  const accentMat = makeMaterial('#C87D5E', { roughness: 0.88, textureKind: 'fabric' });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addSplayedLeg(
        group,
        sx * (w / 2 - 0.12),
        sz * (d / 2 - 0.08),
        sx * (w / 2 - 0.09),
        sz * (d / 2 - 0.06),
        frameH,
        0.024,
        0.018,
        woodMat,
      );
    }
  }
  addRoundedBox(group, w, 0.055, d, 0, frameH, 0, woodMat, { radius: 0.014, segments: 2 });
  // Reclining teak backrest slats along -X / -Z
  addRoundedBox(group, w * 0.94, 0.1, d * 0.92, 0, frameH + 0.075, 0, cushMat, { radius: 0.042, segments: 3 });
  // Reclining hinged backrest cushion
  addRoundedBox(group, w * 0.92, 0.1, d * 0.44, 0, frameH + 0.22, -d * 0.28, cushMat, {
    radius: 0.042,
    segments: 3,
    rx: 0.48,
  });
  // Rolled cylindrical headrest bolster + plush pinched terracotta throw pillow
  const bolster = addCyl(group, 0.075, 0.075, w * 0.62, 0, frameH + 0.34, -d * 0.38, cushMat, 16);
  bolster.rotation.z = Math.PI * 0.5;
  addSculptedPillow(group, 0.36, 0.28, 0.11, -w * 0.22, frameH + 0.24, -d * 0.14, accentMat, { rx: -0.35, ry: 0.28 });
}

/**
 * 6 Architectural Decor & Lighting Assets:
 * - Woven Area Rug with braided border & sculpted fringe
 * - Designer Fiddle-Leaf Fig Tree (ribbed ceramic planter, 3 curved trunks, 28 curved botanical leaves)
 * - Iconic Mid-Century Brass Arc Floor Lamp (marble plinth, sweeping curved brass arch, spun dome shade)
 * - Shadowbox Framed Wall Art (procedural gallery canvas)
 * - Sculpted Linear Brass & Opal-Glass Dining Pendant
 * - Fluted Oak Credenza + Ceramic Olive Amphora + Ribbed Table Lamp + Beveled Brass Round Mirror
 */
export function buildDecorAsset(group, w, h, d, color, item, maxHeight = null) {
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const woodMat = makeMaterial(color || '#9A724B', { roughness: 0.48, textureKind: 'wood' });

  if (item.type === 'area-rug') {
    const rugMat = makeMaterial(color || '#D8CFC2', { roughness: 0.96, textureKind: 'rug' });
    const borderMat = makeMaterial(shiftColor(color || '#D8CFC2', -0.15), { roughness: 0.95, textureKind: 'fabric' });
    const fringeMat = makeMaterial('#F2EEE6', { roughness: 0.95 });
    const thick = Math.max(0.014, Math.min(0.024, h));
    addRoundedBox(group, w, thick, d, 0, thick * 0.5, 0, rugMat, { radius: 0.006, segments: 2, cast: false, receive: true });
    // Woven double-band border strips
    addBox(group, w - 0.16, thick + 0.002, 0.048, 0, thick * 0.5, -d / 2 + 0.13, borderMat, false, true);
    addBox(group, w - 0.16, thick + 0.002, 0.048, 0, thick * 0.5, d / 2 - 0.13, borderMat, false, true);
    // Sculpted end fringe tassels
    const tufts = Math.max(10, Math.min(22, Math.round(d * 8)));
    for (let i = 0; i < tufts; i += 1) {
      const tz = -d / 2 + 0.06 + (i * (d - 0.12)) / Math.max(1, tufts - 1);
      addBox(group, 0.065, 0.006, 0.022, -w / 2 - 0.032, 0.004, tz, fringeMat, false, true);
      addBox(group, 0.065, 0.006, 0.022, w / 2 + 0.032, 0.004, tz, fringeMat, false, true);
    }
    return;
  }

  if (item.type === 'potted-plant') {
    // Designer Ribbed Ceramic Planter (`LatheGeometry`) + Terracotta Saucer + River Pebbles
    // + 3 Sweeping Organic Trunks (`TubeGeometry`) + 28 Sculpted Curved Fiddle-Leaf Fig Blades!
    const potH = Math.min(0.42, h * 0.3);
    const potR = Math.min(w, d) * 0.35;
    const potMat = makeMaterial('#EAE2D6', { roughness: 0.44 });
    const saucerMat = makeMaterial('#C47A5B', { roughness: 0.64 });
    const soilMat = makeMaterial('#3A2B1F', { roughness: 0.96 });
    const pebbleMat = makeMaterial('#9BA0A6', { roughness: 0.52 });
    const trunkMat = makeMaterial('#5B4430', { roughness: 0.82 });
    const leafDark = makeMaterial(color || '#355638', { roughness: 0.52, side: THREE.DoubleSide });
    const leafMid = makeMaterial(shiftColor(color || '#456B47', 0.12), { roughness: 0.48, side: THREE.DoubleSide });
    const leafLight = makeMaterial(shiftColor(color || '#456B47', 0.25), { roughness: 0.46, side: THREE.DoubleSide });

    // Terracotta saucer & bulbous ribbed ceramic planter
    addLathe(group, [[0.001, 0], [potR * 1.06, 0], [potR * 1.15, 0.032], [potR * 1.08, 0.034], [potR * 0.98, 0.012], [0.001, 0.012]], 0, 0, 0, saucerMat, { segs: 22 });
    addLathe(
      group,
      [
        [0.001, 0.014],
        [potR * 0.74, 0.014],
        [potR * 0.96, potH * 0.35],
        [potR * 1.04, potH * 0.72],
        [potR * 0.98, potH * 0.94],
        [potR * 1.04, potH],
        [potR * 0.94, potH + 0.012],
        [potR * 0.88, potH - 0.02],
      ],
      0,
      0,
      0,
      potMat,
      { segs: 24 },
    );
    addCyl(group, potR * 0.88, potR * 0.88, 0.02, 0, potH - 0.02, 0, soilMat, 18, false, true);
    // Decorative smooth river pebbles resting on soil
    for (let p = 0; p < 7; p += 1) {
      const pa = (p / 7) * Math.PI * 2 + 0.3;
      const pr = potR * (0.35 + (p % 2) * 0.28);
      addSphere(group, 0.022, Math.cos(pa) * pr, potH - 0.006, Math.sin(pa) * pr, pebbleMat, { sx: 1.3, sy: 0.55, sz: 1.0, cast: false });
    }

    // 3 organic curved branching trunks + lush multi-tier curved fiddle-leaf foliage!
    const trunks = [
      { pts: [[0, potH - 0.02, 0], [0.025, potH + (h - potH) * 0.42, -0.02], [0.05, h * 0.92, -0.03]], r: 0.016, leaves: 11 },
      { pts: [[-0.02, potH - 0.02, 0.02], [-0.08, potH + (h - potH) * 0.36, 0.07], [-0.15, h * 0.78, 0.12]], r: 0.013, leaves: 9 },
      { pts: [[0.02, potH - 0.02, -0.01], [0.09, potH + (h - potH) * 0.32, 0.06], [0.16, h * 0.72, 0.11]], r: 0.012, leaves: 8 },
    ];
    const mats = [leafDark, leafMid, leafLight];
    trunks.forEach((tr, ti) => {
      const vectors = tr.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const curve = new THREE.CatmullRomCurve3(vectors);
      addTube(group, tr.pts, tr.r, trunkMat, { tubularSegs: 12, radialSegs: 7 });

      for (let l = 0; l < tr.leaves; l += 1) {
        const t = 0.28 + (l / Math.max(1, tr.leaves - 1)) * 0.72;
        const pt = curve.getPoint(t);
        const yaw = l * 2.39996 + ti * 2.1; // Golden-angle phyllotaxis!
        const leafLen = (0.21 + (1 - t * 0.32) * 0.12) * Math.min(1.15, h / 1.45);
        const leafWid = leafLen * 0.68;
        // Spread lower leaves generously outward (~75-88 deg) and upper leaves softly (~48-65 deg)
        const pitch = 0.85 + (1 - t) * 0.62 + (l % 2) * 0.1;
        addOrganicLeaf(group, leafLen, leafWid, pt.x, Math.min(h - 0.05, pt.y), pt.z, mats[(ti + l) % mats.length], {
          rx: pitch,
          ry: yaw,
          curl: 0.34 + (l % 3) * 0.05,
          fold: 0.18,
        });
      }
    });
    return;
  }

  if (item.type === 'floor-lamp') {
    // Iconic Mid-Century Brass Arc Floor Lamp:
    // Heavy chamfered Carrara marble cylinder plinth + sweeping curved brass arch (`TubeGeometry`)
    // + sculpted spun-brass & opal-glass dome shade (`LatheGeometry`) with glowing inner bulb!
    const marbleMat = makeMaterial('#F4F2EE', { roughness: 0.22, textureKind: 'marble' });
    const shadeOuterMat = makeMaterial('#D3AE72', { roughness: 0.24, metalness: 0.85, side: THREE.DoubleSide });
    const shadeInnerMat = makeMaterial('#FFF8EA', { roughness: 0.72, emissive: '#FFE4A6', emissiveIntensity: 0.78, side: THREE.DoubleSide });
    const bulbMat = makeMaterial('#FFFDF7', { emissive: '#FFE6A3', emissiveIntensity: 1.0, roughness: 0.15 });

    // Heavy Carrara marble plinth with beveled top edge
    addLathe(
      group,
      [[0.001, 0], [0.155, 0], [0.155, 0.12], [0.142, 0.14], [0.001, 0.14]],
      0,
      0,
      -0.12,
      marbleMat,
      { segs: 24 },
    );
    // Smooth sweeping architectural brass cantilever arch
    addTube(
      group,
      [
        [0, 0.13, -0.12],
        [0, h * 0.55, -0.13],
        [0, h * 0.84, -0.09],
        [0, h * 0.96, 0.0],
        [0, h * 1.0, 0.11],
        [0, h * 0.96, 0.21],
        [0, h * 0.88, 0.265],
        [0, h * 0.82, 0.275],
      ],
      0.0115,
      brassMat,
      { tubularSegs: 42, radialSegs: 12 },
    );
    // Smooth spun-brass dome pendant shade hanging gracefully at arch tip
    const sy = h * 0.81;
    const sz = 0.275;
    const domePts = [];
    for (let i = 0; i <= 12; i += 1) {
      const a = (i / 12) * Math.PI * 0.52;
      domePts.push([0.016 + Math.sin(a) * 0.168, 0.035 - (1 - Math.cos(a)) * 0.195]);
    }
    addLathe(group, domePts, 0, sy, sz, shadeOuterMat, { segs: 32 });
    const innerPts = domePts.map(([r, py]) => [Math.max(0.012, r - 0.006), py - 0.003]);
    addLathe(group, innerPts, 0, sy, sz, shadeInnerMat, { segs: 28, cast: false, receive: false });
    addSphere(group, 0.046, 0, sy - 0.1, sz, bulbMat, { wSegs: 14, hSegs: 10, cast: false, receive: false });
    return;
  }

  if (item.type === 'wall-art') {
    if (maxHeight && ((item.elevation || 1.15) + h * 0.45) > maxHeight) return;
    const frameMat = makeMaterial('#3E3024', { roughness: 0.44, textureKind: 'wood' });
    const innerBrassMat = makeMaterial('#CFA86B', { roughness: 0.26, metalness: 0.82 });
    const matBoard = makeMaterial('#FAF8F4', { roughness: 0.9 });
    const artTex = getArtworkTexture(hashString(item.id || item.name));
    const artMat = new THREE.MeshStandardMaterial({
      map: artTex,
      color: '#FFFFFF',
      roughness: 0.68,
      metalness: 0.02,
    });
    const ft = 0.034;
    const depthT = Math.max(0.04, d * 0.55);
    // Deep mitered gallery shadowbox frame with subtle recessed brass inner fillet
    addRoundedBox(group, w, ft, depthT, 0, h - ft * 0.5, 0, frameMat, { radius: 0.005, segments: 2 });
    addRoundedBox(group, w, ft, depthT, 0, ft * 0.5, 0, frameMat, { radius: 0.005, segments: 2 });
    addRoundedBox(group, ft, h, depthT, -w / 2 + ft * 0.5, h * 0.5, 0, frameMat, { radius: 0.005, segments: 2 });
    addRoundedBox(group, ft, h, depthT, w / 2 - ft * 0.5, h * 0.5, 0, frameMat, { radius: 0.005, segments: 2 });
    addBox(group, w - ft * 1.9, h - ft * 1.9, 0.012, 0, h * 0.5, -0.006, innerBrassMat, false, false);
    addBox(group, w - ft * 2.1, h - ft * 2.1, 0.014, 0, h * 0.5, -0.002, matBoard, false, true);
    const pad = Math.min(w, h) * 0.085;
    const artMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.1, w - ft * 2.1 - pad * 2), Math.max(0.1, h - ft * 2.1 - pad * 2)),
      artMat,
    );
    artMesh.position.set(0, h * 0.5, 0.006);
    group.add(artMesh);
    return;
  }

  if (item.type === 'pendant-light') {
    if (maxHeight && (item.elevation || 2.05) > maxHeight) return;
    const globeMat = makeMaterial('#FFFDF7', {
      roughness: 0.18,
      emissive: '#FFE7B2',
      emissiveIntensity: 0.94,
    });
    const rodH = Math.max(0.24, h - 0.16);
    const barY = h - rodH;
    const globes = w >= 0.7 ? 3 : 1;

    // Beveled ceiling canopy + slender drop rods
    addRoundedBox(group, globes > 1 ? w * 0.58 : 0.14, 0.028, 0.095, 0, h - 0.014, 0, brassMat, { radius: 0.008, segments: 2, cast: false });
    if (globes > 1) {
      for (const rx of [-w * 0.24, w * 0.24]) {
        addCyl(group, 0.0065, 0.0065, rodH, rx, h - rodH * 0.5, 0, brassMat, 10, false, false);
      }
      // Sculpted cylindrical linear brass bar with decorative brass end caps
      const bar = addCyl(group, 0.012, 0.012, w * 0.88, 0, barY, 0, brassMat, 14, false, false);
      bar.rotation.z = Math.PI * 0.5;
      addSphere(group, 0.015, -w * 0.44, barY, 0, brassMat, { wSegs: 10, hSegs: 8, cast: false });
      addSphere(group, 0.015, w * 0.44, barY, 0, brassMat, { wSegs: 10, hSegs: 8, cast: false });
    } else {
      addCyl(group, 0.0065, 0.0065, rodH, 0, h - rodH * 0.5, 0, brassMat, 10, false, false);
    }

    // Turned brass bell sockets (`LatheGeometry`) + sculpted opal-glass globes
    for (let i = 0; i < globes; i += 1) {
      const gx = globes === 1 ? 0 : -w * 0.34 + (i * (w * 0.68)) / (globes - 1);
      addLathe(
        group,
        [[0.012, 0.01], [0.018, -0.01], [0.038, -0.035], [0.034, -0.042]],
        gx,
        barY,
        0,
        brassMat,
        { segs: 16, cast: false },
      );
      addLathe(
        group,
        [
          [0.034, -0.04],
          [0.072, -0.068],
          [0.095, -0.115],
          [0.088, -0.162],
          [0.056, -0.192],
          [0.001, -0.2],
        ],
        gx,
        barY,
        0,
        globeMat,
        { segs: 20, cast: false, receive: false },
      );
    }
    return;
  }

  // sideboard-decor: Rounded-Corner Fluted Tambour Oak Credenza + Turned Amphora Vase with Olive Branches
  // + Hardcover Art Books + Sculpted Ribbed Ceramic Table Lamp + Beveled Brushed-Brass Round Mirror
  const cabH = 0.78;
  const legH = 0.17;
  const bodyH = cabH - legH;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addSplayedLeg(
        group,
        sx * (w / 2 - 0.1),
        sz * (d / 2 - 0.07),
        sx * (w / 2 - 0.07),
        sz * (d / 2 - 0.045),
        legH,
        0.016,
        0.01,
        brassMat,
      );
    }
  }
  addRoundedBox(group, w, bodyH, d, 0, legH + bodyH * 0.5, 0, woodMat, { radius: 0.025, segments: 3 });
  // Half-round fluted vertical tambour oak reeds across front face
  const slats = Math.max(12, Math.round(w * 16));
  const slatMat = makeMaterial(shiftColor(color || '#9A724B', -0.1), { roughness: 0.52, textureKind: 'wood' });
  for (let i = 0; i < slats; i += 1) {
    const sx = -w / 2 + 0.048 + (i * (w - 0.096)) / Math.max(1, slats - 1);
    addCyl(group, 0.01, 0.01, bodyH - 0.06, sx, legH + bodyH * 0.5, d / 2 + 0.002, slatMat, 8, false, false);
  }
  // Curved brass touch-bar handles
  for (const hx of [-0.045, 0.045]) {
    addCyl(group, 0.005, 0.005, 0.14, hx, legH + bodyH * 0.52, d / 2 + 0.022, brassMat, 8, false, false);
  }

  // Sculpted Ceramic Amphora Vase with Delicate Curved Olive Branches (left),
  // Hardcover Art Books (center), Turned Ribbed Table Lamp (right)
  addCeramicVaseWithBranches(group, -w * 0.34, cabH, 0.01, { scale: 1.0, vaseColor: '#EFE9DF' });
  addHardcoverBook(group, 0.25, 0.026, 0.18, 0.0, cabH, 0.02, '#3A4B5E', 0.07);
  addHardcoverBook(group, 0.21, 0.022, 0.16, 0.0, cabH + 0.026, 0.01, '#DDD3C4', -0.05);
  addTableLamp(group, w * 0.34, cabH, 0.0, { scale: 0.96, baseColor: '#E5DDD0', glow: 0.5 });

  // Sculpted Deep-Profile Brushed-Brass Round Gallery Mirror (hidden in low cutaway)
  if (!maxHeight || maxHeight >= 1.65) {
    const mr = Math.min(w * 0.29, 0.43);
    const my = cabH + 0.57;
    const outerRing = addCyl(group, mr + 0.028, mr + 0.028, 0.036, 0, my, -d / 2 + 0.02, brassMat, 36, false, false);
    outerRing.rotation.x = Math.PI * 0.5;
    const innerRim = addCyl(group, mr + 0.006, mr + 0.006, 0.04, 0, my, -d / 2 + 0.021, makeMaterial('#9B7C49', { roughness: 0.28, metalness: 0.85 }), 36, false, false);
    innerRim.rotation.x = Math.PI * 0.5;
    const disc = addCyl(group, mr, mr, 0.042, 0, my, -d / 2 + 0.022, makeMaterial('#D9E8F3', { roughness: 0.04, metalness: 0.92 }), 36, false, false);
    disc.rotation.x = Math.PI * 0.5;
  }
}
