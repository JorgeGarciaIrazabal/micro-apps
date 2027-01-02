import * as THREE from 'three';
import { addBox, addCyl, makeMaterial, shiftColor } from './assetPrimitives.js';
import {
  buildBed,
  buildChair,
  buildSofa,
  buildStorage,
  buildTable,
} from './furnitureLivingBed.js';
import {
  buildBathFixture,
  buildDecorAsset,
  buildDeskOrPatio,
  buildFridge,
  buildKitchenUnit,
} from './furnitureUtilityDecor.js';

function buildStairs(group, w, h, d, color, variant = 'straight-stairs') {
  const treadMat = makeMaterial(color || '#B38B5D', { roughness: 0.52, textureKind: 'wood' });
  const handrailMat = makeMaterial(shiftColor(color || '#B38B5D', -0.14), { roughness: 0.44, textureKind: 'wood' });
  const riserMat = makeMaterial('#F2EFE9', { roughness: 0.82 });
  const steelMat = makeMaterial('#272E3A', { roughness: 0.3, metalness: 0.74 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#DCF0FA',
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const postH = 0.92;
  const nosing = 0.025;
  const treadT = 0.038;

  const addSlopedRailing = (p0, p1, includeGlass = true) => {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const horiz = Math.hypot(dx, dz);
    const totalLen = Math.hypot(horiz, dy);
    if (totalLen < 0.08) return;

    const midX = (p0.x + p1.x) * 0.5;
    const midY = (p0.y + p1.y) * 0.5;
    const midZ = (p0.z + p1.z) * 0.5;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, horiz);

    addBox(group, 0.036, postH, 0.036, p0.x, p0.y + postH * 0.5, p0.z, steelMat);
    addBox(group, 0.036, postH, 0.036, p1.x, p1.y + postH * 0.5, p1.z, steelMat);

    const count = Math.max(1, Math.floor(horiz / 0.38));
    for (let i = 1; i < count; i += 1) {
      const f = i / count;
      addCyl(group, 0.009, 0.009, postH - 0.02, p0.x + dx * f, p0.y + dy * f + postH * 0.5, p0.z + dz * f, steelMat, 8, false, false);
    }

    const railGroup = new THREE.Group();
    railGroup.position.set(midX, midY + postH, midZ);
    railGroup.rotation.order = 'YXZ';
    railGroup.rotation.y = yaw;
    railGroup.rotation.x = -pitch;
    const railMesh = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.036, totalLen + 0.04), handrailMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    railGroup.add(railMesh);

    const subRail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, totalLen), steelMat);
    subRail.position.y = -0.045;
    railGroup.add(subRail);

    if (includeGlass && totalLen > 0.28) {
      const glassH = postH * 0.68;
      const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, glassH, totalLen - 0.06), glassMat);
      glassMesh.position.y = -postH * 0.44;
      railGroup.add(glassMesh);
    }
    group.add(railGroup);
  };

  if (variant === 'straight-stairs') {
    const steps = Math.max(10, Math.min(22, Math.round(h / 0.178)));
    const stepH = h / steps;
    const stepD = d / steps;
    const treadW = Math.max(0.4, w - 0.09);

    for (let i = 0; i < steps; i += 1) {
      const yTop = (i + 1) * stepH;
      const zCenter = -d * 0.5 + (i + 0.5) * stepD;
      addBox(group, treadW - 0.02, Math.max(0.02, stepH - treadT), 0.022, 0, yTop - treadT - (stepH - treadT) * 0.5, zCenter - stepD * 0.5 + 0.02, riserMat);
      addBox(group, treadW, treadT, stepD + nosing, 0, yTop - treadT * 0.5, zCenter - nosing * 0.3, treadMat);
    }

    const diagLen = Math.hypot(d, h);
    const slopeAng = Math.atan2(h, d);
    for (const sx of [-1, 1]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, diagLen), steelMat);
      stringer.position.set(sx * (w * 0.5 - 0.024), h * 0.5 - 0.05, 0);
      stringer.rotation.x = -slopeAng;
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      group.add(stringer);

      addSlopedRailing(
        { x: sx * (w * 0.5 - 0.026), y: 0.04, z: -d * 0.5 + 0.05 },
        { x: sx * (w * 0.5 - 0.026), y: h, z: d * 0.5 - 0.04 },
        true,
      );
    }
    return;
  }

  if (variant === 'l-stairs') {
    const legW = w * 0.48;
    const legD = d * 0.48;
    const landingH = h * 0.5;
    const halfSteps = Math.max(5, Math.min(11, Math.round(landingH / 0.178)));
    const lowRun = Math.max(0.3, d - legD);
    const upRun = Math.max(0.3, w - legW);

    const lowStepH = landingH / halfSteps;
    const lowStepD = lowRun / halfSteps;
    for (let i = 0; i < halfSteps; i += 1) {
      const yTop = (i + 1) * lowStepH;
      const zC = d * 0.5 - (i + 0.5) * lowStepD;
      addBox(group, legW - 0.09, Math.max(0.02, lowStepH - treadT), 0.022, -w * 0.5 + legW * 0.5, yTop - treadT - (lowStepH - treadT) * 0.5, zC + lowStepD * 0.5 - 0.02, riserMat);
      addBox(group, legW - 0.07, treadT, lowStepD + nosing, -w * 0.5 + legW * 0.5, yTop - treadT * 0.5, zC + nosing * 0.3, treadMat);
    }

    const lowDiag = Math.hypot(lowRun, landingH);
    const lowSlope = Math.atan2(landingH, lowRun);
    for (const sx of [-w * 0.5 + 0.024, -w * 0.5 + legW - 0.024]) {
      const str = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, lowDiag), steelMat);
      str.position.set(sx, landingH * 0.5 - 0.05, d * 0.5 - lowRun * 0.5);
      str.rotation.x = lowSlope;
      str.castShadow = true;
      str.receiveShadow = true;
      group.add(str);
    }

    addBox(group, legW, 0.14, legD, -w * 0.5 + legW * 0.5, landingH - 0.07, -d * 0.5 + legD * 0.5, steelMat);
    addBox(group, legW - 0.02, treadT, legD - 0.02, -w * 0.5 + legW * 0.5, landingH - treadT * 0.5 + 0.002, -d * 0.5 + legD * 0.5, treadMat);
    addBox(group, 0.07, landingH - 0.08, 0.07, -w * 0.5 + 0.05, (landingH - 0.08) * 0.5, -d * 0.5 + 0.05, steelMat);
    addBox(group, 0.06, landingH - 0.08, 0.06, -w * 0.5 + legW - 0.04, (landingH - 0.08) * 0.5, -d * 0.5 + legD - 0.04, steelMat);

    const upStepH = (h - landingH) / halfSteps;
    const upStepW = upRun / halfSteps;
    for (let i = 0; i < halfSteps; i += 1) {
      const yTop = landingH + (i + 1) * upStepH;
      const xC = -w * 0.5 + legW + (i + 0.5) * upStepW;
      addBox(group, 0.022, Math.max(0.02, upStepH - treadT), legD - 0.09, xC - upStepW * 0.5 + 0.02, yTop - treadT - (upStepH - treadT) * 0.5, -d * 0.5 + legD * 0.5, riserMat);
      addBox(group, upStepW + nosing, treadT, legD - 0.07, xC - nosing * 0.3, yTop - treadT * 0.5, -d * 0.5 + legD * 0.5, treadMat);
    }

    const upDiag = Math.hypot(upRun, h - landingH);
    const upSlope = Math.atan2(h - landingH, upRun);
    for (const sz of [-d * 0.5 + 0.024, -d * 0.5 + legD - 0.024]) {
      const str = new THREE.Mesh(new THREE.BoxGeometry(upDiag, 0.18, 0.042), steelMat);
      str.position.set(-w * 0.5 + legW + upRun * 0.5, landingH + (h - landingH) * 0.5 - 0.05, sz);
      str.rotation.z = upSlope;
      str.castShadow = true;
      str.receiveShadow = true;
      group.add(str);
    }

    addSlopedRailing({ x: -w * 0.5 + 0.026, y: 0.04, z: d * 0.5 - 0.05 }, { x: -w * 0.5 + 0.026, y: landingH, z: -d * 0.5 + 0.026 }, true);
    addSlopedRailing({ x: -w * 0.5 + 0.026, y: landingH, z: -d * 0.5 + 0.026 }, { x: -w * 0.5 + legW, y: landingH, z: -d * 0.5 + 0.026 }, true);
    addSlopedRailing({ x: -w * 0.5 + legW, y: landingH, z: -d * 0.5 + 0.026 }, { x: w * 0.5 - 0.04, y: h, z: -d * 0.5 + 0.026 }, true);
    addSlopedRailing({ x: -w * 0.5 + legW - 0.026, y: 0.04, z: d * 0.5 - 0.05 }, { x: -w * 0.5 + legW - 0.026, y: landingH, z: -d * 0.5 + legD - 0.026 }, true);
    addSlopedRailing({ x: -w * 0.5 + legW - 0.026, y: landingH, z: -d * 0.5 + legD - 0.026 }, { x: w * 0.5 - 0.04, y: h, z: -d * 0.5 + legD - 0.026 }, true);
    return;
  }

  if (variant === 'u-stairs') {
    const wellW = Math.max(0.12, Math.min(0.24, w * 0.08));
    const flightW = (w - wellW) * 0.5;
    const landingD = Math.max(0.85, Math.min(1.15, d * 0.34, d * 0.48));
    const runLen = Math.max(0.4, d - landingD);
    const landingH = h * 0.5;
    const halfSteps = Math.max(6, Math.min(11, Math.round(landingH / 0.178)));
    const stepH = landingH / halfSteps;
    const stepD = runLen / halfSteps;
    const landingEdgeZ = -d * 0.5 + landingD;

    const leftCenterX = -w * 0.5 + flightW * 0.5;
    const rightCenterX = w * 0.5 - flightW * 0.5;

    for (let i = 0; i < halfSteps; i += 1) {
      const yTop = (i + 1) * stepH;
      const zC = d * 0.5 - (i + 0.5) * stepD;
      addBox(group, flightW - 0.08, Math.max(0.02, stepH - treadT), 0.022, leftCenterX, yTop - treadT - (stepH - treadT) * 0.5, zC + stepD * 0.5 - 0.02, riserMat);
      addBox(group, flightW - 0.06, treadT, stepD + nosing, leftCenterX, yTop - treadT * 0.5, zC + nosing * 0.3, treadMat);
    }

    addBox(group, w, 0.15, landingD, 0, landingH - 0.075, -d * 0.5 + landingD * 0.5, steelMat);
    addBox(group, w - 0.03, treadT, landingD - 0.03, 0, landingH - treadT * 0.5 + 0.002, -d * 0.5 + landingD * 0.5, treadMat);
    for (const lx of [-w * 0.5 + 0.05, w * 0.5 - 0.05]) {
      addBox(group, 0.065, landingH - 0.08, 0.065, lx, (landingH - 0.08) * 0.5, -d * 0.5 + 0.06, steelMat);
    }

    for (let i = 0; i < halfSteps; i += 1) {
      const yTop = landingH + (i + 1) * stepH;
      const zC = landingEdgeZ + (i + 0.5) * stepD;
      addBox(group, flightW - 0.08, Math.max(0.02, stepH - treadT), 0.022, rightCenterX, yTop - treadT - (stepH - treadT) * 0.5, zC - stepD * 0.5 + 0.02, riserMat);
      addBox(group, flightW - 0.06, treadT, stepD + nosing, rightCenterX, yTop - treadT * 0.5, zC - nosing * 0.3, treadMat);
    }

    const diagLen = Math.hypot(runLen, landingH);
    const slope = Math.atan2(landingH, runLen);
    for (const sx of [-w * 0.5 + 0.024, -wellW * 0.5 - 0.024]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, diagLen), steelMat);
      s.position.set(sx, landingH * 0.5 - 0.05, landingEdgeZ + runLen * 0.5);
      s.rotation.x = slope;
      s.castShadow = true;
      group.add(s);
    }
    for (const sx of [wellW * 0.5 + 0.024, w * 0.5 - 0.024]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, diagLen), steelMat);
      s.position.set(sx, landingH + landingH * 0.5 - 0.05, landingEdgeZ + runLen * 0.5);
      s.rotation.x = -slope;
      s.castShadow = true;
      group.add(s);
    }

    addSlopedRailing({ x: -w * 0.5 + 0.026, y: 0.04, z: d * 0.5 - 0.05 }, { x: -w * 0.5 + 0.026, y: landingH, z: landingEdgeZ }, true);
    addSlopedRailing({ x: -w * 0.5 + 0.026, y: landingH, z: -d * 0.5 + 0.026 }, { x: w * 0.5 - 0.026, y: landingH, z: -d * 0.5 + 0.026 }, true);
    addSlopedRailing({ x: w * 0.5 - 0.026, y: landingH, z: landingEdgeZ }, { x: w * 0.5 - 0.026, y: h, z: d * 0.5 - 0.04 }, true);
    addSlopedRailing({ x: -wellW * 0.5 - 0.024, y: 0.04, z: d * 0.5 - 0.05 }, { x: -wellW * 0.5 - 0.024, y: landingH, z: landingEdgeZ }, false);
    addSlopedRailing({ x: wellW * 0.5 + 0.024, y: landingH, z: landingEdgeZ }, { x: wellW * 0.5 + 0.024, y: h, z: d * 0.5 - 0.04 }, false);
    return;
  }

  // Sculptural Spiral Staircase
  const r = Math.min(w, d) * 0.5;
  const colR = Math.max(0.08, Math.min(0.13, r * 0.14));
  const steps = Math.max(12, Math.min(20, Math.round(h / 0.185)));
  const stepH = h / steps;
  const totalSweep = Math.PI * 1.5;
  const startAng = Math.PI * 0.5;
  const stepAng = totalSweep / steps;

  addCyl(group, colR, colR, h + postH, 0, (h + postH) * 0.5, 0, steelMat, 20);
  addCyl(group, colR * 1.5, colR * 1.6, 0.04, 0, 0.02, 0, steelMat, 20);
  addCyl(group, colR * 1.12, colR * 1.12, 0.03, 0, h + postH, 0, handrailMat, 20);

  const railPts = [];
  for (let i = 0; i < steps; i += 1) {
    const yTop = (i + 1) * stepH;
    const a0 = startAng - i * stepAng;
    const a1 = startAng - (i + 1.08) * stepAng;

    const shape = new THREE.Shape();
    shape.moveTo(Math.cos(a0) * colR, -Math.sin(a0) * colR);
    shape.lineTo(Math.cos(a0) * r, -Math.sin(a0) * r);
    shape.lineTo(Math.cos(a1) * r, -Math.sin(a1) * r);
    shape.lineTo(Math.cos(a1) * colR, -Math.sin(a1) * colR);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: treadT, bevelEnabled: false, curveSegments: 1 });
    const mesh = new THREE.Mesh(geo, treadMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = yTop - treadT;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    addCyl(group, colR + 0.016, colR + 0.016, stepH - treadT, 0, yTop - treadT - (stepH - treadT) * 0.5, 0, steelMat, 16, false, false);

    const aMid = (a0 + a1) * 0.5;
    const outerR = r - 0.035;
    const bx = Math.cos(aMid) * outerR;
    const bz = Math.sin(aMid) * outerR;
    addCyl(group, 0.011, 0.011, postH, bx, yTop + postH * 0.5, bz, steelMat, 8, false, false);
    railPts.push(new THREE.Vector3(bx, yTop + postH, bz));
  }

  if (railPts.length >= 2) {
    const curve = new THREE.CatmullRomCurve3(railPts);
    const tubeGeo = new THREE.TubeGeometry(curve, steps * 3, 0.024, 10, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, handrailMat);
    tubeMesh.castShadow = true;
    group.add(tubeMesh);
  }
}

export function buildFurnitureMesh(item, isSelected = false, { maxHeight = null, effectiveRise = null } = {}) {
  const group = new THREE.Group();
  group.name = `furniture-${item.id}`;

  const w = Math.max(0.1, item.width || 1);
  const d = Math.max(0.1, item.depth || 1);
  const isStair = item.type === 'straight-stairs' || item.type === 'l-stairs' || item.type === 'u-stairs' || item.type === 'spiral-stairs';
  const rawH = isStair && Number.isFinite(effectiveRise) && effectiveRise > 0.5
    ? effectiveRise
    : Math.max(0.05, item.height || 0.8);
  const clipTallTypes = new Set(['wardrobe', 'fridge', 'bookshelf', 'shower', 'potted-plant', 'floor-lamp', 'sideboard-decor']);
  const h = (maxHeight && clipTallTypes.has(item.type))
    ? Math.min(rawH, maxHeight)
    : rawH;
  const color = item.color || '#8C6D46';
  void isSelected;

  switch (item.type) {
    case 'sofa-3seat':
    case 'armchair':
      buildSofa(group, w, h, d, color, false);
      break;
    case 'sofa-sectional':
      buildSofa(group, w, h, d, color, true);
      break;
    case 'coffee-table':
      buildTable(group, w, h, d, color, 'coffee');
      break;
    case 'dining-table-6':
      buildTable(group, w, h, d, color, 'dining');
      break;
    case 'dining-table-4':
      buildTable(group, w, h, d, color, 'round');
      break;
    case 'dining-chair':
      buildChair(group, w, h, d, color, false);
      break;
    case 'office-chair':
      buildChair(group, w, h, d, color, true);
      break;
    case 'tv-console':
      buildStorage(group, w, h, d, color, 'tv');
      break;
    case 'bookshelf':
      buildStorage(group, w, h, d, color, 'bookshelf');
      break;
    case 'nightstand':
      buildStorage(group, w, h, d, color, 'nightstand');
      break;
    case 'wardrobe':
      buildStorage(group, w, h, d, color, 'wardrobe');
      break;
    case 'bed-queen':
    case 'bed-king':
      buildBed(group, w, h, d, color, false);
      break;
    case 'bed-single':
      buildBed(group, w, h, d, color, true);
      break;
    case 'kitchen-counter':
      buildKitchenUnit(group, w, h, d, color, 'counter');
      break;
    case 'kitchen-island':
      buildKitchenUnit(group, w, h, d, color, 'island');
      break;
    case 'sink-kitchen':
      buildKitchenUnit(group, w, h, d, color, 'sink');
      break;
    case 'stove-range':
      buildKitchenUnit(group, w, h, d, color, 'stove');
      break;
    case 'fridge':
      buildFridge(group, w, h, d, color);
      break;
    case 'toilet':
      buildBathFixture(group, w, h, d, color, 'toilet', maxHeight);
      break;
    case 'vanity-sink':
      buildBathFixture(group, w, h, d, color, 'vanity', maxHeight);
      break;
    case 'shower':
      buildBathFixture(group, w, h, d, color, 'shower', maxHeight);
      break;
    case 'bathtub':
      buildBathFixture(group, w, h, d, color, 'bathtub', maxHeight);
      break;
    case 'desk':
      buildDeskOrPatio(group, w, h * 0.88, d, color, false);
      break;
    case 'patio-lounger':
      buildDeskOrPatio(group, w, h, d, color, true);
      break;
    case 'straight-stairs':
    case 'l-stairs':
    case 'u-stairs':
    case 'spiral-stairs':
      buildStairs(group, w, h, d, color, item.type);
      break;
    case 'area-rug':
    case 'potted-plant':
    case 'floor-lamp':
    case 'wall-art':
    case 'pendant-light':
    case 'sideboard-decor':
      buildDecorAsset(group, w, h, d, color, item, maxHeight);
      break;
    default: {
      const genericMat = makeMaterial(color, { roughness: 0.65 });
      addBox(group, w, h, d, 0, h / 2, 0, genericMat);
      break;
    }
  }

  return group;
}
