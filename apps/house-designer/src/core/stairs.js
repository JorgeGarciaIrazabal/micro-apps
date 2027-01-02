import { clamp } from './schema.js';
import { pointInPolygon, pointInRoom } from './geometry.js';

export const STAIR_TYPES = Object.freeze([
  'straight-stairs',
  'l-stairs',
  'u-stairs',
  'spiral-stairs',
]);

export function isStairType(type) {
  return STAIR_TYPES.includes(type);
}

/**
 * Maps a point (lx, lz) in local stair coordinates to 2D plan / 3D XZ world coordinates.
 * Matches both 2D SVG `translate(x y) rotate(-rot)` and 3D Three.js `rotation.y = +rot`.
 */
export function stairLocalToWorld(stair, lx, lz) {
  const rad = ((stair.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: stair.x + lx * c + lz * s,
    y: stair.y - lx * s + lz * c,
  };
}

/**
 * Maps a world (wx, wy/wz) point into local stair coordinates (lx, lz).
 */
export function stairWorldToLocal(stair, wx, wy) {
  const rad = ((stair.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = wx - stair.x;
  const dy = wy - stair.y;
  return {
    x: dx * c - dy * s,
    z: dx * s + dy * c,
  };
}

/**
 * Computes the exact architectural vertical rise for a staircase.
 * When a floor exists above `floorIndex`, stairs automatically span floor-to-floor
 * (`nextFloor.elevation - floor.elevation`) so the top nosing meets the upper slab flush.
 */
export function getStairRise(stair, floorIndex, allFloors = []) {
  const floor = allFloors[floorIndex];
  const nextFloor = allFloors[floorIndex + 1];
  if (floor && nextFloor) {
    const span = nextFloor.elevation - floor.elevation;
    if (Number.isFinite(span) && span >= 1.5 && span <= 6.5) {
      return span;
    }
  }
  const fallback = Number(stair?.height) || Number(floor?.height) || 2.8;
  return clamp(fallback, 1.2, 6.0);
}

/**
 * Computes step counts, riser height, tread run, and landing endpoints for a stair.
 */
export function getStairMetrics(stair, floorIndex = 0, allFloors = []) {
  const w = Math.max(0.6, stair?.width || 1.05);
  const d = Math.max(0.8, stair?.depth || 2.8);
  const rise = getStairRise(stair, floorIndex, allFloors);
  const nextFloor = allFloors[floorIndex + 1] || null;
  const type = stair?.type || 'straight-stairs';

  // Target comfortable architectural riser ~17.5–18.5 cm
  let steps = Math.max(8, Math.min(24, Math.round(rise / 0.178)));
  let treadRun = 0.25;
  let localBottom = { x: 0, z: -d * 0.5 };
  let localTop = { x: 0, z: d * 0.5 };
  let localExitDir = { x: 0, z: 1 };

  if (type === 'straight-stairs') {
    treadRun = d / steps;
    localBottom = { x: 0, z: -d * 0.5 };
    localTop = { x: 0, z: d * 0.5 };
    localExitDir = { x: 0, z: 1 };
  } else if (type === 'l-stairs') {
    // Even split so corner landing sits cleanly at mid-elevation
    steps = Math.max(10, Math.round(steps / 2) * 2);
    const legW = w * 0.48;
    const legD = d * 0.48;
    const lowRun = Math.max(0.3, d - legD);
    const upRun = Math.max(0.3, w - legW);
    treadRun = (lowRun + upRun) / steps;
    localBottom = { x: -w * 0.5 + legW * 0.5, z: d * 0.5 };
    localTop = { x: w * 0.5, z: -d * 0.5 + legD * 0.5 };
    localExitDir = { x: 1, z: 0 };
  } else if (type === 'u-stairs') {
    steps = Math.max(12, Math.round(steps / 2) * 2);
    const wellW = clamp(w * 0.08, 0.12, 0.24);
    const flightW = (w - wellW) * 0.5;
    const landingD = clamp(d * 0.34, 0.85, Math.min(1.15, d * 0.48));
    const runLen = Math.max(0.4, d - landingD);
    treadRun = (runLen * 2) / steps;
    localBottom = { x: -w * 0.5 + flightW * 0.5, z: d * 0.5 };
    localTop = { x: w * 0.5 - flightW * 0.5, z: d * 0.5 };
    localExitDir = { x: 0, z: 1 };
  } else if (type === 'spiral-stairs') {
    steps = Math.max(12, Math.min(20, Math.round(rise / 0.185)));
    const r = Math.min(w, d) * 0.5;
    const walkR = r * 0.65;
    treadRun = (walkR * 1.5 * Math.PI) / steps;
    localBottom = { x: 0, z: r * 0.72 };
    localTop = { x: -r * 0.72, z: 0 };
    localExitDir = { x: -1, z: 0 };
  }

  const riserHeight = rise / steps;
  const bottomWorld = stairLocalToWorld(stair, localBottom.x, localBottom.z);
  const topWorld = stairLocalToWorld(stair, localTop.x, localTop.z);
  const exitTipWorld = stairLocalToWorld(stair, localTop.x + localExitDir.x, localTop.z + localExitDir.z);

  return {
    type,
    rise,
    steps,
    riserHeight,
    treadRun,
    hasUpperFloor: Boolean(nextFloor),
    connectsToFloorId: nextFloor?.id || null,
    connectsToFloorName: nextFloor?.name || null,
    bottomWorld,
    topWorld,
    exitDirWorld: {
      x: exitTipWorld.x - topWorld.x,
      y: exitTipWorld.y - topWorld.y,
    },
  };
}

/**
 * Returns the world-space slab cutout polygon and edge classification (open guardrails vs step-off exit)
 * for automatically carving a stairwell opening into the floor above a staircase.
 */
export function getStairCutoutSpec(stair) {
  const w = Math.max(0.6, stair?.width || 1.05);
  const d = Math.max(0.8, stair?.depth || 2.8);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pad = 0.04;
  const type = stair?.type || 'straight-stairs';

  // Local polygon vertices in CCW order (in X, Z/Y-down coords) + indices of edges that are open step-off exits
  let localPoly;
  let exitEdgeIndices = [];

  if (type === 'straight-stairs') {
    // Rectangular opening around the flight; +Z edge (edge 2: (+hw,+hd) -> (-hw,+hd)) is the top exit
    localPoly = [
      { x: -hw - pad, z: -hd - pad },
      { x: hw + pad, z: -hd - pad },
      { x: hw + pad, z: hd + pad },
      { x: -hw - pad, z: hd + pad },
    ];
    exitEdgeIndices = [2];
  } else if (type === 'l-stairs') {
    // L-shaped cutout matching the footprint; +X edge of upper leg (edge 1) is the top exit
    const legW = w * 0.48;
    const legD = d * 0.48;
    localPoly = [
      { x: -hw - pad, z: -hd - pad },
      { x: hw + pad, z: -hd - pad },
      { x: hw + pad, z: -hd + legD + pad },
      { x: -hw + legW + pad, z: -hd + legD + pad },
      { x: -hw + legW + pad, z: hd + pad },
      { x: -hw - pad, z: hd + pad },
    ];
    exitEdgeIndices = [1];
  } else if (type === 'u-stairs') {
    // Rectangular opening around switchback well; right half of +Z edge is the top exit!
    const wellW = clamp(w * 0.08, 0.12, 0.24);
    const flightW = (w - wellW) * 0.5;
    localPoly = [
      { x: -hw - pad, z: -hd - pad },
      { x: hw + pad, z: -hd - pad },
      { x: hw + pad, z: hd + pad },
      { x: hw - flightW - pad * 0.5, z: hd + pad },
      { x: -hw - pad, z: hd + pad },
    ];
    // Edge 2 is (+hw,+hd) -> (+hw-flightW,+hd): the top exit landing!
    // Edge 3 is (+hw-flightW,+hd) -> (-hw,+hd): over the lower flight (needs guardrail!)
    exitEdgeIndices = [2];
  } else {
    // Spiral stair: 12-gon circular well with -X sector open for stepping onto upper floor
    const r = Math.min(hw, hd) + pad + 0.04;
    const segs = 12;
    localPoly = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      localPoly.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
    }
    // Segments near angle PI (-X exit direction): indices 5 and 6
    exitEdgeIndices = [5, 6];
  }

  const polygon = localPoly.map((p) => stairLocalToWorld(stair, p.x, p.z));
  const edges = polygon.map((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    return {
      a,
      b,
      isExit: exitEdgeIndices.includes(i),
    };
  });

  return {
    stairId: stair.id,
    type,
    polygon,
    edges,
    guardrailEdges: edges.filter((e) => !e.isExit),
    exitEdges: edges.filter((e) => e.isExit),
  };
}

/**
 * Checks whether a world-space cutout polygon lies safely inside a detected room
 * (with inset margin so extruded slab triangulation stays clean and never breaks exterior walls).
 */
export function isCutoutInsideRoom(cutoutPoly, room, margin = 0.06) {
  if (!room || !Array.isArray(cutoutPoly) || cutoutPoly.length < 3) return false;
  if (room.category === 'stairwell' || room.floorMaterial === 'void') return false;

  // Compute centroid
  let cx = 0;
  let cy = 0;
  for (const p of cutoutPoly) {
    cx += p.x;
    cy += p.y;
  }
  cx /= cutoutPoly.length;
  cy /= cutoutPoly.length;

  if (!pointInRoom({ x: cx, y: cy }, room)) return false;

  // Verify every vertex (and slightly expanded probe) sits strictly inside room outer polygon & outside existing holes
  for (const p of cutoutPoly) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const probe = {
      x: p.x + (dx / len) * margin,
      y: p.y + (dy / len) * margin,
    };
    if (!pointInPolygon(probe, room.polygon)) return false;
    for (const h of room.holes || []) {
      if (pointInPolygon(probe, h)) return false;
    }
  }
  return true;
}

/**
 * Evaluates a point (wx, wz) against a single staircase on a floor, returning whether the walker
 * is on the staircase (including smooth entry/exit transition aprons) and the exact standing elevation.
 */
export function sampleStairElevation(stair, floorElevation, rise, wx, wz) {
  const w = Math.max(0.6, stair?.width || 1.05);
  const d = Math.max(0.8, stair?.depth || 2.8);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const type = stair?.type || 'straight-stairs';
  const local = stairWorldToLocal(stair, wx, wz);
  const apron = 0.24;
  const sidePad = 0.08;

  if (type === 'straight-stairs') {
    if (Math.abs(local.x) <= hw + sidePad && local.z >= -hd - apron && local.z <= hd + apron) {
      const t = clamp((local.z + hd) / d, 0, 1);
      const insideCore = Math.abs(local.x) <= hw + 0.02 && local.z >= -hd && local.z <= hd;
      return {
        onStair: true,
        insideCore,
        progress: t,
        height: floorElevation + t * rise,
      };
    }
    return { onStair: false, insideCore: false, progress: 0, height: floorElevation };
  }

  if (type === 'l-stairs') {
    const legW = w * 0.48;
    const legD = d * 0.48;
    const lowRun = Math.max(0.25, d - legD);
    const upRun = Math.max(0.25, w - legW);

    // Corner landing at x in [-hw, -hw + legW], z in [-hd, -hd + legD]
    const inLanding = local.x >= -hw - sidePad
      && local.x <= -hw + legW + sidePad
      && local.z >= -hd - sidePad
      && local.z <= -hd + legD + sidePad;

    // Lower flight: x in [-hw, -hw + legW], z in [-hd + legD, +hd + apron]
    const inLower = local.x >= -hw - sidePad
      && local.x <= -hw + legW + sidePad
      && local.z > -hd + legD
      && local.z <= hd + apron;

    // Upper flight: z in [-hd, -hd + legD], x in [-hw + legW, +hw + apron]
    const inUpper = local.z >= -hd - sidePad
      && local.z <= -hd + legD + sidePad
      && local.x > -hw + legW
      && local.x <= hw + apron;

    if (inLower) {
      const frac = clamp((hd - local.z) / lowRun, 0, 1);
      const t = frac * 0.5;
      return {
        onStair: true,
        insideCore: local.z <= hd,
        progress: t,
        height: floorElevation + t * rise,
      };
    }
    if (inUpper) {
      const frac = clamp((local.x - (-hw + legW)) / upRun, 0, 1);
      const t = 0.5 + frac * 0.5;
      return {
        onStair: true,
        insideCore: local.x <= hw,
        progress: t,
        height: floorElevation + t * rise,
      };
    }
    if (inLanding) {
      return {
        onStair: true,
        insideCore: true,
        progress: 0.5,
        height: floorElevation + 0.5 * rise,
      };
    }
    return { onStair: false, insideCore: false, progress: 0, height: floorElevation };
  }

  if (type === 'u-stairs') {
    const wellW = clamp(w * 0.08, 0.12, 0.24);
    const flightW = (w - wellW) * 0.5;
    const landingD = clamp(d * 0.34, 0.85, Math.min(1.15, d * 0.48));
    const runLen = Math.max(0.3, d - landingD);
    const landingEdgeZ = -hd + landingD;

    // Rear half-landing: full width, z in [-hd, landingEdgeZ]
    if (local.x >= -hw - sidePad && local.x <= hw + sidePad && local.z >= -hd - sidePad && local.z <= landingEdgeZ) {
      return {
        onStair: true,
        insideCore: true,
        progress: 0.5,
        height: floorElevation + 0.5 * rise,
      };
    }
    // Lower flight (left side: x < 0, ascends from +hd -> landingEdgeZ)
    if (local.x >= -hw - sidePad && local.x <= -hw + flightW + sidePad && local.z > landingEdgeZ && local.z <= hd + apron) {
      const frac = clamp((hd - local.z) / runLen, 0, 1);
      const t = frac * 0.5;
      return {
        onStair: true,
        insideCore: local.z <= hd,
        progress: t,
        height: floorElevation + t * rise,
      };
    }
    // Upper flight (right side: x > 0, ascends from landingEdgeZ -> +hd)
    if (local.x >= hw - flightW - sidePad && local.x <= hw + sidePad && local.z > landingEdgeZ && local.z <= hd + apron) {
      const frac = clamp((local.z - landingEdgeZ) / runLen, 0, 1);
      const t = 0.5 + frac * 0.5;
      return {
        onStair: true,
        insideCore: local.z <= hd,
        progress: t,
        height: floorElevation + t * rise,
      };
    }
    return { onStair: false, insideCore: false, progress: 0, height: floorElevation };
  }

  if (type === 'spiral-stairs') {
    const r = Math.min(hw, hd);
    const distFromCenter = Math.hypot(local.x, local.z);
    if (distFromCenter <= r + apron && distFromCenter >= 0.08) {
      // Sweep starts at +Z (angle +PI/2) and runs 270 deg CCW (+Z -> +X -> -Z -> -X at -PI)
      // Compute clockwise-decreasing angle delta from +PI/2:
      const rawAng = Math.atan2(local.z, local.x); // [-PI, PI]
      let sweep = Math.PI * 0.5 - rawAng; // 0 at +Z, +PI/2 at +X, +PI at -Z, +1.5*PI at -X
      if (sweep < -0.35) sweep += Math.PI * 2;
      if (sweep >= -0.35 && sweep <= 1.5 * Math.PI + 0.35) {
        const t = clamp(sweep / (1.5 * Math.PI), 0, 1);
        return {
          onStair: true,
          insideCore: distFromCenter <= r,
          progress: t,
          height: floorElevation + t * rise,
        };
      }
    }
    return { onStair: false, insideCore: false, progress: 0, height: floorElevation };
  }

  return { onStair: false, insideCore: false, progress: 0, height: floorElevation };
}
