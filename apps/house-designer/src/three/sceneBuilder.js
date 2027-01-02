import * as THREE from 'three';
import { EPS, computeWallSegments, detectRooms, getWallRoomSideColors, pointInRoom, projectPointOnSegment } from '../core/geometry.js';
import { getStairCutoutSpec, getStairRise, isCutoutInsideRoom, isStairType } from '../core/stairs.js';
import { getFloorMaterialProps, getSurfaceBumpTexture, getSurfaceTexture } from './textures.js';
import { buildFurnitureMesh } from './furniture3d.js';

function applyBoxWorldUVs(geo, w, h, d) {
  const uv = geo.attributes.uv;
  if (!uv || uv.count < 24) return;
  const scales = [
    [d, h], // +X
    [d, h], // -X
    [w, d], // +Y
    [w, d], // -Y
    [w, h], // +Z
    [w, h], // -Z
  ];
  for (let face = 0; face < 6; face += 1) {
    const [su, sv] = scales[face];
    for (let i = 0; i < 4; i += 1) {
      const idx = face * 4 + i;
      uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
    }
  }
  uv.needsUpdate = true;
}

function createPlanShape(polygon, holes = []) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;

  let pts = polygon.map((p) => new THREE.Vector2(p.x, -p.y));
  if (THREE.ShapeUtils.isClockWise(pts)) {
    pts = pts.reverse();
  }
  const shape = new THREE.Shape(pts);

  for (const hole of holes) {
    if (!Array.isArray(hole) || hole.length < 3) continue;
    let holePts = hole.map((p) => new THREE.Vector2(p.x, -p.y));
    if (!THREE.ShapeUtils.isClockWise(holePts)) {
      holePts = holePts.reverse();
    }
    const path = new THREE.Path(holePts);
    shape.holes.push(path);
  }
  return shape;
}

function getRoomsForFloor(floor, detectedRoomsByFloor) {
  if (detectedRoomsByFloor instanceof Map && detectedRoomsByFloor.has(floor.id)) {
    return detectedRoomsByFloor.get(floor.id) || [];
  }
  if (detectedRoomsByFloor && !Array.isArray(detectedRoomsByFloor) && Array.isArray(detectedRoomsByFloor[floor.id])) {
    return detectedRoomsByFloor[floor.id];
  }
  return detectRooms(floor.walls || [], floor.rooms || []);
}

function isSameSelection(selection, type, id, floorId) {
  return Boolean(
    selection
    && selection.type === type
    && selection.id === id
    && (!selection.floorId || selection.floorId === floorId),
  );
}

function tagSelection(root, selectionData) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.userData = {
        ...(child.userData || {}),
        selection: selectionData,
      };
    }
  });
}

function buildWallMaterials({
  posZColor,
  negZColor,
  endColor,
  topColor,
  bottomColor,
  plasterTex,
  plasterBump,
}) {
  const makeFaceMat = (color, useTex = true, roughness = 0.88) => new THREE.MeshStandardMaterial({
    color,
    map: useTex ? plasterTex : null,
    bumpMap: useTex ? plasterBump : null,
    bumpScale: useTex ? 0.004 : 0,
    roughness,
    metalness: 0.02,
  });

  const endMat = makeFaceMat(endColor, true, 0.9);
  const topMat = makeFaceMat(topColor, false, 0.72);
  const bottomMat = makeFaceMat(bottomColor, false, 0.92);
  const posZMat = makeFaceMat(posZColor, true, 0.88);
  const negZMat = makeFaceMat(negZColor, true, 0.88);

  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
  return [endMat, endMat, topMat, bottomMat, posZMat, negZMat];
}

function buildOpeningMesh(opening, wallThickness, effectiveWallH, isInteriorWall, floorId) {
  const clampedSill = opening.kind === 'door' ? 0 : Math.max(0, opening.sillHeight ?? 0.9);
  if (clampedSill >= effectiveWallH - 0.03) return null;

  const renderH = Math.min(opening.height ?? (opening.kind === 'door' ? 2.1 : 1.3), effectiveWallH - clampedSill);
  if (renderH < 0.05) return null;

  const w = Math.max(0.2, opening.width ?? 0.9);
  const t = Math.max(0.06, wallThickness ?? 0.18);
  const frameDepth = t + 0.02;
  const frameT = opening.kind === 'window' ? 0.038 : 0.04;
  const clippedTop = clampedSill + renderH >= effectiveWallH - 0.01 && (clampedSill + (opening.height ?? 2.1)) > effectiveWallH;
  const isParapetPassThrough = opening.kind === 'door' && opening.style === 'archway' && effectiveWallH <= 1.25;

  const group = new THREE.Group();
  group.position.set(0, clampedSill, 0);

  // Use warm matte-white interior door trim when user hasn't customized color; reserve dark charcoal/bronze for exterior glazing & patio sliders
  const defaultFrame = opening.kind === 'door' && isInteriorWall && opening.style !== 'sliding-door'
    ? '#EBE7DF'
    : (isParapetPassThrough ? '#DDD7CC' : '#2C323B');
  const frameColor = (opening.frameColor && opening.frameColor !== '#2F3542')
    ? opening.frameColor
    : defaultFrame;

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: isInteriorWall && opening.kind === 'door' ? 0.52 : 0.36,
    metalness: isInteriorWall && opening.kind === 'door' ? 0.04 : 0.35,
  });

  const woodLeafMat = new THREE.MeshStandardMaterial({
    color: frameColor === '#FFFFFF' || frameColor === '#EBE7DF' ? '#F3F0EA' : '#DDD6CA',
    roughness: 0.52,
    metalness: 0.04,
  });

  const panelInsetMat = new THREE.MeshStandardMaterial({
    color: frameColor === '#FFFFFF' || frameColor === '#EBE7DF' ? '#E7E2D8' : '#CFC7B9',
    roughness: 0.58,
    metalness: 0.04,
  });

  const handleMat = new THREE.MeshStandardMaterial({
    color: '#C9A46A',
    roughness: 0.24,
    metalness: 0.86,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#CFE8F7',
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0.30,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const addPart = (bw, bh, bd, px, py, pz, mat, cast = true, parent = group) => {
    const geo = new THREE.BoxGeometry(Math.max(0.004, bw), Math.max(0.004, bh), Math.max(0.004, bd));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Outer perimeter jambs (slight 0.001m inset prevents wall-face coplanar z-fighting)
  const jambW = Math.max(0.18, w - 0.002);
  addPart(frameT, renderH, frameDepth, -jambW / 2 + frameT / 2, renderH / 2, 0, frameMat);
  addPart(frameT, renderH, frameDepth, jambW / 2 - frameT / 2, renderH / 2, 0, frameMat);
  if (!clippedTop && !isParapetPassThrough) {
    addPart(jambW, frameT, frameDepth, 0, renderH - frameT / 2, 0, frameMat);
  }

  const innerW = Math.max(0.1, jambW - frameT * 2);
  const innerH = Math.max(0.05, renderH - (clippedTop || isParapetPassThrough ? 0 : frameT));

  if (opening.kind === 'door') {
    // Threshold strip (skip on open parapet pass-throughs)
    if (!isParapetPassThrough) {
      addPart(jambW, 0.01, frameDepth + 0.008, 0, 0.005, 0, frameMat, false);
    }

    const swing = opening.swingSide === -1 ? -1 : 1;
    const hinge = opening.hingeSide === -1 ? -1 : 1;

    if (opening.style === 'single-door') {
      const leafW = innerW - 0.01;
      const leafT = 0.042;
      const pivot = new THREE.Group();
      pivot.position.set(-hinge * (jambW / 2 - frameT), 0, 0);
      const restRot = -0.44 * swing * hinge;
      const openRot = -1.48 * swing * hinge;
      pivot.rotation.y = restRot;
      pivot.userData = {
        doorAnim: {
          kind: 'hinge',
          restRot,
          openRot,
          currentRot: restRot,
          floorId,
        },
      };
      group.add(pivot);

      const dir = hinge;
      addPart(leafW, innerH - 0.006, leafT, dir * (leafW / 2), (innerH - 0.006) / 2, 0, woodLeafMat, true, pivot);
      // Recessed architectural 2-panel Shaker door molding
      if (innerH > 1.3 && leafW > 0.45) {
        addPart(leafW * 0.68, innerH * 0.36, leafT + 0.008, dir * (leafW / 2), innerH * 0.72, 0, panelInsetMat, false, pivot);
        addPart(leafW * 0.68, innerH * 0.3, leafT + 0.008, dir * (leafW / 2), innerH * 0.26, 0, panelInsetMat, false, pivot);
      }
      const handleY = Math.min(1.02, innerH * 0.65);
      if (innerH > 0.7) {
        addPart(0.12, 0.02, leafT + 0.06, dir * (leafW - 0.095), handleY, 0, handleMat, false, pivot);
        addPart(0.042, 0.042, leafT + 0.014, dir * (leafW - 0.055), handleY, 0, handleMat, false, pivot);
      }
    } else if (opening.style === 'double-door') {
      const leafW = innerW * 0.5 - 0.008;
      const leafT = 0.04;
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * (jambW / 2 - frameT), 0, 0);
        const restRot = 0.38 * swing * (side === -1 ? -1 : 1);
        const openRot = 1.42 * swing * (side === -1 ? -1 : 1);
        pivot.rotation.y = restRot;
        pivot.userData = {
          doorAnim: {
            kind: 'hinge',
            restRot,
            openRot,
            currentRot: restRot,
            floorId,
          },
        };
        group.add(pivot);
        addPart(leafW, innerH - 0.006, leafT, -side * (leafW / 2), (innerH - 0.006) / 2, 0, woodLeafMat, true, pivot);
        if (innerH > 0.7) {
          addPart(0.09, 0.022, leafT + 0.05, -side * (leafW - 0.07), Math.min(1.02, innerH * 0.65), 0, handleMat, false, pivot);
        }
      }
    } else if (opening.style === 'sliding-door') {
      const panelW = innerW * 0.54;
      const stileT = 0.034;
      const glassH = Math.max(0.04, innerH - (clippedTop ? stileT : stileT * 2));
      const glassY = stileT + glassH / 2;
      const addSlidingLeaf = (px, pz, slideOffset = 0) => {
        const pGroup = new THREE.Group();
        pGroup.position.set(px, 0, pz);
        if (Math.abs(slideOffset) > 0.01) {
          pGroup.userData = {
            doorAnim: {
              kind: 'slide',
              restX: px,
              openX: px + slideOffset,
              currentX: px,
              floorId,
            },
          };
        }
        group.add(pGroup);
        addPart(stileT, innerH, 0.03, -panelW / 2 + stileT / 2, innerH / 2, 0, frameMat, true, pGroup);
        addPart(stileT, innerH, 0.03, panelW / 2 - stileT / 2, innerH / 2, 0, frameMat, true, pGroup);
        addPart(panelW, stileT, 0.03, 0, stileT / 2, 0, frameMat, true, pGroup);
        if (!clippedTop) {
          addPart(panelW, stileT, 0.03, 0, innerH - stileT / 2, 0, frameMat, true, pGroup);
        }
        addPart(panelW - stileT * 2, glassH, 0.012, 0, glassY, 0, glassMat, false, pGroup);
      };
      addSlidingLeaf(-innerW / 2 + panelW / 2, -0.02, 0);
      addSlidingLeaf(innerW / 2 - panelW / 2 - innerW * 0.08, 0.02, -innerW * 0.38);
    }
  } else {
    // Window architectural sill ledge protruding gently on both sides
    const sillMat = new THREE.MeshStandardMaterial({ color: '#D6D1C7', roughness: 0.62, metalness: 0.05 });
    addPart(jambW + 0.06, 0.034, frameDepth + 0.065, 0, 0.017, 0, sillMat, true);
    const paneH = Math.max(0.04, innerH - 0.034);
    const paneY = 0.034 + paneH / 2;

    if (opening.style === 'casement-window') {
      if (innerW > 0.7) {
        addPart(0.028, paneH, 0.036, 0, paneY, 0, frameMat, true);
      }
      addPart(innerW, paneH, 0.014, 0, paneY, 0, glassMat, false);
    } else if (opening.style === 'sliding-window') {
      const sashW = innerW * 0.52;
      addPart(0.026, paneH, 0.032, 0, paneY, 0, frameMat, true);
      addPart(sashW, paneH, 0.012, -innerW / 4, paneY, -0.014, glassMat, false);
      addPart(sashW, paneH, 0.012, innerW / 4, paneY, 0.014, glassMat, false);
    } else {
      addPart(innerW, paneH, 0.016, 0, paneY, 0, glassMat, false);
    }
  }

  tagSelection(group, { type: 'opening', id: opening.id, floorId });
  return group;
}

function buildCornerJunctions(floor, detectedRooms, effectiveWallHeights, plasterTex, plasterBump, cutaway, theme) {
  const clusters = [];
  const walls = floor.walls || [];

  for (const wall of walls) {
    const baseH = wall.height ?? floor.height;
    const effH = effectiveWallHeights.get(wall.id) ?? (cutaway ? Math.min(baseH, 1.15) : baseH);
    const ang = Math.atan2(wall.b.y - wall.a.y, wall.b.x - wall.a.x);
    for (const pt of [wall.a, wall.b]) {
      let match = null;
      for (const c of clusters) {
        if (Math.hypot(pt.x - c.x, pt.y - c.y) <= EPS) {
          match = c;
          break;
        }
      }
      const entry = {
        wall,
        effectiveH: effH,
        thickness: wall.thickness ?? 0.18,
        angle: ang,
      };
      if (match) {
        match.entries.push(entry);
      } else {
        clusters.push({ x: pt.x, y: pt.y, entries: [entry] });
      }
    }
  }

  const group = new THREE.Group();
  group.name = `junctions-${floor.id}`;
  const isDark = theme === 'dark';

  for (const c of clusters) {
    if (c.entries.length < 2) continue;

    if (c.entries.length === 2) {
      const [e1, e2] = c.entries;
      const sinDiff = Math.abs(Math.sin(e1.angle - e2.angle));
      if (
        sinDiff < 0.015
        && Math.abs(e1.thickness - e2.thickness) < 0.005
        && Math.abs(e1.effectiveH - e2.effectiveH) < 0.005
      ) {
        continue;
      }
    }

    const maxT = Math.max(...c.entries.map((e) => e.thickness));
    const maxH = Math.max(...c.entries.map((e) => e.effectiveH));
    // 2mm inset eliminates long-range depth-buffer shimmer
    const postH = Math.max(0.05, maxH - 0.002);
    const postT = Math.max(0.04, maxT - 0.002);

    const isAxisAligned = c.entries.every((e) => {
      const norm = Math.abs((e.angle % (Math.PI / 2)));
      return norm < 0.03 || Math.abs(norm - Math.PI / 2) < 0.03;
    });

    // Prefer thickest wall for color reference at T-junctions
    const sortedEntries = [...c.entries].sort((a, b) => b.thickness - a.thickness);
    const refWall = sortedEntries[0].wall;
    const intColor = refWall.color || '#F7F4EE';
    const extColor = refWall.exteriorColor || '#E4DED3';
    const topColor = cutaway
      ? (isDark ? '#33455B' : '#293444')
      : (isDark ? '#475970' : '#B2ACA1');

    let mesh;
    if (isAxisAligned) {
      const probe = maxT * 0.5 + 0.05;
      const inPosX = detectedRooms.some((r) => pointInRoom({ x: c.x + probe, y: c.y }, r));
      const inNegX = detectedRooms.some((r) => pointInRoom({ x: c.x - probe, y: c.y }, r));
      const inPosZ = detectedRooms.some((r) => pointInRoom({ x: c.x, y: c.y + probe }, r));
      const inNegZ = detectedRooms.some((r) => pointInRoom({ x: c.x, y: c.y - probe }, r));

      const faceMat = (col, useTex = true) => new THREE.MeshStandardMaterial({
        color: col,
        map: useTex ? plasterTex : null,
        bumpMap: useTex ? plasterBump : null,
        bumpScale: useTex ? 0.004 : 0,
        roughness: useTex ? 0.88 : 0.72,
        metalness: 0.02,
      });

      const mats = [
        faceMat(inPosX ? intColor : extColor),
        faceMat(inNegX ? intColor : extColor),
        faceMat(topColor, false),
        faceMat(intColor, false),
        faceMat(inPosZ ? intColor : extColor),
        faceMat(inNegZ ? intColor : extColor),
      ];
      const geo = new THREE.BoxGeometry(postT, postH, postT);
      applyBoxWorldUVs(geo, postT, postH, postT);
      mesh = new THREE.Mesh(geo, mats);
    } else {
      const mat = new THREE.MeshStandardMaterial({
        color: extColor,
        map: plasterTex,
        bumpMap: plasterBump,
        bumpScale: 0.004,
        roughness: 0.88,
        metalness: 0.02,
      });
      const geo = new THREE.CylinderGeometry(postT / 2, postT / 2, postH, 14);
      mesh = new THREE.Mesh(geo, mat);
    }

    mesh.position.set(c.x, floor.elevation + postH / 2, c.y);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { selection: { type: 'wall', id: refWall.id, floorId: floor.id } };
    group.add(mesh);
  }

  return group;
}

function isEdgeBackedByWall(edgeA, edgeB, walls = []) {
  const mid = { x: (edgeA.x + edgeB.x) * 0.5, y: (edgeA.y + edgeB.y) * 0.5 };
  for (const w of walls) {
    const proj = projectPointOnSegment(mid, w.a, w.b);
    if (proj.dist <= 0.24) return true;
  }
  return false;
}

/**
 * Builds finished stairwell slab fascia trim and sleek glass-and-oak upper-floor safety
 * guardrails around auto-carved stairwell cutouts (always leaving the step-off exit edge open!).
 */
function buildStairwellTrimAndGuardrail(spec, elevation, slabH, upperWalls, cutaway, theme) {
  const group = new THREE.Group();
  group.name = `stairwell-guard-${spec.stairId}`;

  const fasciaMat = new THREE.MeshStandardMaterial({
    color: theme === 'dark' ? '#36465C' : '#DDD7CC',
    roughness: 0.72,
    metalness: 0.04,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: '#272E3A',
    roughness: 0.34,
    metalness: 0.72,
  });
  const railOakMat = new THREE.MeshStandardMaterial({
    color: '#9F774E',
    roughness: 0.5,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#D8EEF9',
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const guardH = cutaway ? 0.85 : 0.96;

  for (const edge of spec.edges) {
    const dx = edge.b.x - edge.a.x;
    const dy = edge.b.y - edge.a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.08) continue;

    const midX = (edge.a.x + edge.b.x) * 0.5;
    const midZ = (edge.a.y + edge.b.y) * 0.5;
    const theta = Math.atan2(dy, dx);

    const edgeGroup = new THREE.Group();
    edgeGroup.position.set(midX, elevation, midZ);
    edgeGroup.rotation.y = -theta;

    // 1. Clean finished fascia rim lining the slab opening thickness
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, slabH + 0.01, 0.024), fasciaMat);
    fascia.position.set(0, -slabH * 0.5, 0);
    fascia.receiveShadow = true;
    edgeGroup.add(fascia);

    // 2. Safety glass-and-oak guardrail on non-exit open edges (skip where a wall already exists)
    if (!edge.isExit && !isEdgeBackedByWall(edge.a, edge.b, upperWalls)) {
      const postGeo = new THREE.BoxGeometry(0.036, guardH, 0.036);
      const pStart = new THREE.Mesh(postGeo, postMat);
      pStart.position.set(-len * 0.5 + 0.02, guardH * 0.5, 0);
      pStart.castShadow = true;
      edgeGroup.add(pStart);

      const pEnd = new THREE.Mesh(postGeo, postMat);
      pEnd.position.set(len * 0.5 - 0.02, guardH * 0.5, 0);
      pEnd.castShadow = true;
      edgeGroup.add(pEnd);

      const innerPosts = Math.max(0, Math.floor(len / 0.85) - 1);
      for (let k = 1; k <= innerPosts; k += 1) {
        const px = -len * 0.5 + (len * k) / (innerPosts + 1);
        const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.024, guardH, 0.024), postMat);
        midPost.position.set(px, guardH * 0.5, 0);
        edgeGroup.add(midPost);
      }

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.038, 0.056), railOakMat);
      topRail.position.set(0, guardH, 0);
      topRail.castShadow = true;
      edgeGroup.add(topRail);

      const baseChannel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.032), postMat);
      baseChannel.position.set(0, 0.018, 0);
      edgeGroup.add(baseChannel);

      if (len > 0.22) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(len - 0.05, guardH - 0.1, 0.012), glassMat);
        panel.position.set(0, guardH * 0.5, 0);
        edgeGroup.add(panel);
      }
    }

    group.add(edgeGroup);
  }

  return group;
}

export function buildHouseScene({
  plan,
  activeFloorId,
  detectedRoomsByFloor,
  selection = null,
  viewOptions = {},
  theme = 'light',
} = {}) {
  const group = new THREE.Group();
  group.name = 'house-root';

  const stats = { walls: 0, rooms: 0, openings: 0, furniture: 0 };
  const allFloors = Array.isArray(plan?.floors) ? plan.floors : [];
  if (allFloors.length === 0) {
    return {
      group,
      stats,
      bounds: {
        minX: -4,
        maxX: 4,
        minY: -0.2,
        maxY: 3,
        minZ: -4,
        maxZ: 4,
        center: { x: 0, y: 1.4, z: 0 },
        size: { x: 8, y: 3.2, z: 8 },
      },
    };
  }

  const firstPerson = Boolean(viewOptions.firstPerson);
  const cutaway = firstPerson ? false : Boolean(viewOptions.cutaway);
  const showRoof = Boolean(viewOptions.showRoof);
  const showAllFloors = firstPerson ? true : Boolean(viewOptions.showAllFloors);

  const visibleFloors = showAllFloors
    ? allFloors
    : [allFloors.find((f) => f.id === (activeFloorId || plan?.settings?.activeFloorId)) || allFloors[0]].filter(Boolean);

  const floorIndexById = new Map(allFloors.map((f, idx) => [f.id, idx]));

  const plasterTex = getSurfaceTexture('plaster');
  const plasterBump = getSurfaceBumpTexture('plaster');
  const isDark = theme === 'dark';
  const slabColor = isDark ? '#273344' : '#BEB9B0';
  const plinthColor = isDark ? '#1F2A3A' : '#B2ADA4';
  const baseboardColor = isDark ? '#D5DCE6' : '#F4F1EA';
  const ceilingColor = isDark ? '#CBD5E1' : '#F5F3EE';
  const roofColor = isDark ? '#2A3546' : '#DDD8CE';
  const roofTopColor = isDark ? '#3D4D63' : '#C8C3B9';

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: ceilingColor,
    emissive: isDark ? '#1E293B' : '#FAF8F3',
    emissiveIntensity: isDark ? 0.16 : 0.24,
    roughness: 0.92,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });
  const downlightRimMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    roughness: 0.3,
    metalness: 0.7,
  });
  const downlightGlowMat = new THREE.MeshStandardMaterial({
    color: '#FFFDF5',
    emissive: '#FFE8BA',
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const slabMat = new THREE.MeshStandardMaterial({
    color: slabColor,
    roughness: 0.9,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: plinthColor,
    roughness: 0.88,
    metalness: 0.04,
  });

  const baseboardMat = new THREE.MeshStandardMaterial({
    color: baseboardColor,
    roughness: 0.45,
    metalness: 0.02,
  });

  visibleFloors.forEach((floor, floorIdx) => {
    const floorGroup = new THREE.Group();
    floorGroup.name = `floor-${floor.id}`;
    group.add(floorGroup);

    const globalFloorIdx = floorIndexById.get(floor.id) ?? floorIdx;
    const prevFloor = globalFloorIdx > 0 ? allFloors[globalFloorIdx - 1] : null;
    const nextFloor = globalFloorIdx < allFloors.length - 1 ? allFloors[globalFloorIdx + 1] : null;
    const lowerStairCutouts = prevFloor
      ? (prevFloor.furniture || []).filter((f) => isStairType(f.type)).map((st) => getStairCutoutSpec(st))
      : [];
    const thisFloorStairCutouts = (floor.furniture || [])
      .filter((f) => isStairType(f.type))
      .map((st) => getStairCutoutSpec(st));
    const upperVoidRooms = nextFloor
      ? getRoomsForFloor(nextFloor, detectedRoomsByFloor).filter(
        (r) => r.category === 'stairwell' || r.floorMaterial === 'void',
      )
      : [];

    const detectedRooms = getRoomsForFloor(floor, detectedRoomsByFloor);
    stats.rooms += detectedRooms.length;
    const slabH = floor.slabThickness ?? 0.2;
    const punchedCutouts = [];

    // 1. Structural floor slabs & Room floor finishes (with automatic stairwell cutouts for stairs rising from below!)
    for (const room of detectedRooms) {
      const isVoid = room.category === 'stairwell' || room.floorMaterial === 'void';
      if (isVoid) continue;

      const autoHoles = [];
      for (const spec of lowerStairCutouts) {
        if (isCutoutInsideRoom(spec.polygon, room)) {
          autoHoles.push(spec.polygon);
          punchedCutouts.push(spec);
        }
      }

      const shape = createPlanShape(room.polygon, [...(room.holes || []), ...autoHoles]);
      if (!shape) continue;

      // Structural slab: y in [elevation - slabH, elevation]
      const slabGeo = new THREE.ExtrudeGeometry(shape, {
        depth: slabH,
        bevelEnabled: false,
        curveSegments: 1,
      });
      const slabMesh = new THREE.Mesh(slabGeo, slabMat);
      slabMesh.rotation.x = -Math.PI / 2;
      slabMesh.position.y = floor.elevation - slabH;
      slabMesh.castShadow = true;
      slabMesh.receiveShadow = true;
      floorGroup.add(slabMesh);

      // Room floor finish overlay at elevation + 0.004m (with paired bumpMap)
      const finishGeo = new THREE.ShapeGeometry(shape);
      const finishProps = getFloorMaterialProps(room.floorMaterial, room.tint);
      const finishMat = new THREE.MeshStandardMaterial({
        map: finishProps.map,
        bumpMap: finishProps.bumpMap,
        bumpScale: finishProps.bumpScale,
        color: finishProps.color,
        roughness: finishProps.roughness,
        metalness: finishProps.metalness,
      });
      const finishMesh = new THREE.Mesh(finishGeo, finishMat);
      finishMesh.rotation.x = -Math.PI / 2;
      finishMesh.position.y = floor.elevation + 0.004;
      finishMesh.receiveShadow = true;
      finishMesh.castShadow = false;
      finishMesh.userData = {
        selection: { type: 'room', id: room.id, floorId: floor.id },
        roomPolygon: room.polygon,
        roomHoles: room.holes || [],
        floorElevation: floor.elevation,
        walkableFloor: true,
      };
      floorGroup.add(finishMesh);
    }

    // Add finished fascia trim & architectural glass-and-oak guardrails around every auto-carved stairwell opening
    for (const spec of punchedCutouts) {
      floorGroup.add(
        buildStairwellTrimAndGuardrail(spec, floor.elevation, slabH, floor.walls || [], cutaway, theme),
      );
    }

    // Also add sleek oak handrail & glass infill along low stairwell parapet walls (e.g., upper landings overlooking voids)
    const voidRooms = detectedRooms.filter((r) => r.category === 'stairwell' || r.floorMaterial === 'void');
    if (voidRooms.length > 0 && globalFloorIdx > 0) {
      const glassGuardMat = new THREE.MeshPhysicalMaterial({
        color: '#D8EEF9',
        roughness: 0.06,
        metalness: 0.04,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const railOak = new THREE.MeshStandardMaterial({ color: '#9F774E', roughness: 0.5 });
      for (const w of floor.walls || []) {
        if (w.height == null || w.height > 1.35) continue;
        const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
        if (len < 0.3) continue;
        const mid = { x: (w.a.x + w.b.x) * 0.5, y: (w.a.y + w.b.y) * 0.5 };
        const nx = -(w.b.y - w.a.y) / len;
        const ny = (w.b.x - w.a.x) / len;
        const touchesVoid = voidRooms.some(
          (vr) => pointInRoom({ x: mid.x + nx * 0.25, y: mid.y + ny * 0.25 }, vr)
            || pointInRoom({ x: mid.x - nx * 0.25, y: mid.y - ny * 0.25 }, vr),
        );
        if (!touchesVoid) continue;
        const wOps = (floor.openings || []).filter((o) => o.wallId === w.id);
        const segs = computeWallSegments(len, w.height, wOps).filter((s) => s.kind === 'solid');
        const theta = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
        const capGroup = new THREE.Group();
        capGroup.position.set(mid.x, floor.elevation, mid.y);
        capGroup.rotation.y = -theta;
        for (const seg of segs) {
          // Warm oak cap rail + subtle tempered glass top extension on stairwell parapet walls
          const cap = new THREE.Mesh(new THREE.BoxGeometry(seg.width + 0.02, 0.036, (w.thickness || 0.12) + 0.045), railOak);
          cap.position.set(seg.xCenter - len * 0.5, w.height + 0.018, 0);
          cap.castShadow = true;
          capGroup.add(cap);
          const gl = new THREE.Mesh(new THREE.BoxGeometry(seg.width - 0.04, 0.14, 0.012), glassGuardMat);
          gl.position.set(seg.xCenter - len * 0.5, w.height + 0.1, 0);
          capGroup.add(gl);
        }
        floorGroup.add(capGroup);
      }
    }

    // 2. Walls, stepped architectural plinth, interior baseboards & hosted openings
    const openingsByWall = new Map();
    for (const op of floor.openings || []) {
      if (!openingsByWall.has(op.wallId)) openingsByWall.set(op.wallId, []);
      openingsByWall.get(op.wallId).push(op);
    }

    const effectiveWallHeights = new Map();

    for (const wall of floor.walls || []) {
      const dx = wall.b.x - wall.a.x;
      const dy = wall.b.y - wall.a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.02) continue;

      stats.walls += 1;
      const theta = Math.atan2(dy, dx);
      const baseH = wall.height ?? floor.height ?? 2.8;
      const effectiveH = cutaway ? Math.min(baseH, 1.15) : baseH;
      effectiveWallHeights.set(wall.id, effectiveH);

      const t = wall.thickness ?? 0.18;
      const wallOpenings = openingsByWall.get(wall.id) || [];
      const segments = computeWallSegments(len, effectiveH, wallOpenings);
      const sideColors = getWallRoomSideColors(wall, detectedRooms);
      const isInteriorWall = Boolean(sideColors.leftInRoom && sideColors.rightInRoom);

      const wallGroup = new THREE.Group();
      wallGroup.name = `wall-${wall.id}`;
      wallGroup.position.set((wall.a.x + wall.b.x) * 0.5, floor.elevation, (wall.a.y + wall.b.y) * 0.5);
      wallGroup.rotation.y = -theta;
      floorGroup.add(wallGroup);

      // Stepped foundation plinth band beneath exterior walls so walls sit flush on concrete base
      if (!isInteriorWall) {
        const plinthGeo = new THREE.BoxGeometry(len + t + 0.06, slabH, t + 0.06);
        const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
        plinthMesh.position.set(0, -slabH * 0.5, 0);
        plinthMesh.castShadow = true;
        plinthMesh.receiveShadow = true;
        wallGroup.add(plinthMesh);
      }

      const wallMats = buildWallMaterials({
        posZColor: sideColors.posZColor === '#F4F1EA' ? '#F7F4EE' : sideColors.posZColor,
        negZColor: sideColors.negZColor === '#F4F1EA' ? '#F7F4EE' : sideColors.negZColor,
        endColor: isInteriorWall ? (wall.color || '#F7F4EE') : (wall.exteriorColor || '#E4DED3'),
        topColor: cutaway
          ? (isDark ? '#33455B' : '#293444')
          : (isDark ? '#475970' : '#B2ACA1'),
        bottomColor: wall.color || '#F7F4EE',
        plasterTex,
        plasterBump,
      });

      for (const seg of segments) {
        const geo = new THREE.BoxGeometry(seg.width, seg.height, t);
        applyBoxWorldUVs(geo, seg.width, seg.height, t);
        const mesh = new THREE.Mesh(geo, wallMats);
        mesh.position.set(seg.xCenter - len * 0.5, seg.yCenter, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { selection: { type: 'wall', id: wall.id, floorId: floor.id } };
        wallGroup.add(mesh);

        // Slim interior baseboards along floor-level interior faces
        const yBottom = seg.yCenter - seg.height * 0.5;
        if (yBottom < 0.02 && seg.height >= 0.3 && seg.width >= 0.14) {
          const baseHTrim = 0.072;
          const baseThick = 0.012;
          if (sideColors.rightInRoom) {
            const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(seg.width, baseHTrim, baseThick), baseboardMat);
            trimMesh.position.set(seg.xCenter - len * 0.5, baseHTrim * 0.5 + 0.004, t * 0.5 + baseThick * 0.5);
            trimMesh.receiveShadow = true;
            wallGroup.add(trimMesh);
          }
          if (sideColors.leftInRoom) {
            const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(seg.width, baseHTrim, baseThick), baseboardMat);
            trimMesh.position.set(seg.xCenter - len * 0.5, baseHTrim * 0.5 + 0.004, -(t * 0.5 + baseThick * 0.5));
            trimMesh.receiveShadow = true;
            wallGroup.add(trimMesh);
          }
        }
      }

      // Render openings hosted on this wall
      for (const op of wallOpenings) {
        stats.openings += 1;
        const opMesh = buildOpeningMesh(op, t, effectiveH, isInteriorWall, floor.id);
        if (opMesh) {
          opMesh.position.x = (op.offset ?? len * 0.5) - len * 0.5;
          wallGroup.add(opMesh);
        }
      }
    }

    // 3. Corner junction posts (zero notches, zero coplanar z-fighting)
    const junctions = buildCornerJunctions(floor, detectedRooms, effectiveWallHeights, plasterTex, plasterBump, cutaway, theme);
    floorGroup.add(junctions);

    // 4. Furniture items (cleanly clamped to cutaway plane; stairs auto-span floor-to-floor rise!)
    for (const item of floor.furniture || []) {
      stats.furniture += 1;
      const isStair = isStairType(item.type);
      const effectiveRise = isStair ? getStairRise(item, globalFloorIdx, allFloors) : null;
      const furnGroup = buildFurnitureMesh(item, false, {
        maxHeight: cutaway ? 1.12 : null,
        effectiveRise,
      });
      furnGroup.position.set(item.x, floor.elevation + (item.elevation || 0), item.y);
      furnGroup.rotation.y = ((item.rotation || 0) * Math.PI) / 180;
      furnGroup.userData = {
        selection: { type: 'furniture', id: item.id, floorId: floor.id },
        furnFootprint: {
          w: item.width,
          d: item.depth,
          h: effectiveRise ?? (cutaway ? Math.min(item.height || 0.8, 1.12) : (item.height || 0.8)),
        },
        isStair,
      };
      tagSelection(furnGroup, { type: 'furniture', id: item.id, floorId: floor.id });
      floorGroup.add(furnGroup);
    }

    // 5. First-Person interior ceilings + recessed architectural LED downlights (leaving stairwells & patios open!)
    if (firstPerson) {
      const ceilingY = floor.elevation + (floor.height ?? 2.8) - 0.004;
      const skylightGlassMat = new THREE.MeshPhysicalMaterial({
        color: '#DCEFFB',
        roughness: 0.08,
        metalness: 0.04,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      });
      const skylightMullionMat = new THREE.MeshStandardMaterial({
        color: isDark ? '#334155' : '#D4CFC5',
        roughness: 0.5,
        metalness: 0.35,
      });

      for (const room of detectedRooms) {
        if (room.category === 'outdoor') continue;
        const isVoidRoom = room.category === 'stairwell' || room.floorMaterial === 'void';
        if (isVoidRoom) {
          // On the topmost floor, crown double-height stairwells with an architectural daylight skylight!
          if (!nextFloor) {
            const shape = createPlanShape(room.polygon, room.holes || []);
            if (shape) {
              const skyMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), skylightGlassMat);
              skyMesh.rotation.x = Math.PI / 2;
              skyMesh.position.y = ceilingY;
              floorGroup.add(skyMesh);
              const b = room.bounds;
              if (b) {
                const beam = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, 0.08, 0.06), skylightMullionMat);
                beam.position.set((b.minX + b.maxX) * 0.5, ceilingY - 0.04, (b.minY + b.maxY) * 0.5);
                floorGroup.add(beam);
              }
            }
          }
          continue;
        }

        // Skip ceiling over a lower room if it lies directly beneath an explicit upper-floor stairwell void
        const centerPt = room.interiorPoint || room.centroid;
        const underUpperVoid = centerPt && upperVoidRooms.some((vr) => pointInRoom(centerPt, vr));
        if (underUpperVoid) continue;

        // Punch holes for any stairs rising UP from this room to the next floor
        const ceilHoles = [];
        for (const spec of thisFloorStairCutouts) {
          if (isCutoutInsideRoom(spec.polygon, room)) {
            ceilHoles.push(spec.polygon);
          }
        }
        const shape = createPlanShape(room.polygon, [...(room.holes || []), ...ceilHoles]);
        if (!shape) continue;

        const ceilMesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), ceilingMat);
        ceilMesh.rotation.x = Math.PI / 2;
        ceilMesh.position.y = ceilingY;
        ceilMesh.receiveShadow = true;
        floorGroup.add(ceilMesh);

        // Subtle recessed architectural ceiling downlights spaced cleanly inside the room
        const b = room.bounds;
        if (b) {
          const rw = b.maxX - b.minX;
          const rh = b.maxY - b.minY;
          const cols = rw >= 4.2 ? 2 : 1;
          const rows = rh >= 4.2 ? 2 : 1;
          for (let ix = 0; ix < cols; ix += 1) {
            for (let iy = 0; iy < rows; iy += 1) {
              const lx = b.minX + ((ix + 0.5) / cols) * rw;
              const lz = b.minY + ((iy + 0.5) / rows) * rh;
              if (!pointInRoom({ x: lx, y: lz }, room)) continue;
              const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 16), downlightRimMat);
              rim.position.set(lx, ceilingY - 0.006, lz);
              floorGroup.add(rim);
              const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.008, 14), downlightGlowMat);
              lens.position.set(lx, ceilingY - 0.01, lz);
              floorGroup.add(lens);
            }
          }
        }
      }
    }

    // 6. Roof / ceiling caps on topmost visible floor when showRoof && !cutaway
    const isTopVisibleFloor = floorIdx === visibleFloors.length - 1;
    if (showRoof && !cutaway && isTopVisibleFloor) {
      const roofRooms = detectedRooms.filter(
        (r) => r.category !== 'outdoor' && r.category !== 'stairwell' && r.floorMaterial !== 'void',
      );
      if (roofRooms.length > 0) {
        const roofSideMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.85 });
        const roofCapMat = new THREE.MeshStandardMaterial({ color: roofTopColor, roughness: 0.82 });
        const roofDepth = 0.16;
        const ceilingY = floor.elevation + (floor.height ?? 2.8);

        for (const room of roofRooms) {
          const shape = createPlanShape(room.polygon, room.holes || []);
          if (!shape) continue;
          const roofGeo = new THREE.ExtrudeGeometry(shape, {
            depth: roofDepth,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.11,
            bevelSegments: 1,
            curveSegments: 1,
          });
          const roofMesh = new THREE.Mesh(roofGeo, [roofCapMat, roofSideMat]);
          roofMesh.rotation.x = -Math.PI / 2;
          roofMesh.position.y = ceilingY;
          roofMesh.castShadow = true;
          roofMesh.receiveShadow = true;
          floorGroup.add(roofMesh);
        }
      }
    }
  });
  void selection;

  // Compute world bounds
  const box = new THREE.Box3().setFromObject(group);
  let bounds;
  if (box.isEmpty()) {
    bounds = {
      minX: -5,
      maxX: 5,
      minY: -0.2,
      maxY: 3,
      minZ: -5,
      maxZ: 5,
      center: { x: 0, y: 1.4, z: 0 },
      size: { x: 10, y: 3.2, z: 10 },
    };
  } else {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    bounds = {
      minX: box.min.x,
      maxX: box.max.x,
      minY: box.min.y,
      maxY: box.max.y,
      minZ: box.min.z,
      maxZ: box.max.z,
      center: { x: center.x, y: center.y, z: center.z },
      size: { x: size.x, y: size.y, z: size.z },
    };
  }

  return { group, stats, bounds };
}

export function disposeObject3D(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();

  root.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      geometries.add(obj.geometry);
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (m) materials.add(m);
        }
      } else {
        materials.add(obj.material);
      }
    }
  });

  for (const geo of geometries) {
    geo.dispose();
  }

  const textureProps = ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];
  for (const mat of materials) {
    for (const prop of textureProps) {
      const tex = mat[prop];
      if (tex && !tex.userData?.isCachedTexture && typeof tex.dispose === 'function') {
        tex.dispose();
      }
    }
    if (typeof mat.dispose === 'function') {
      mat.dispose();
    }
  }
}
