import { detectRooms, pointInRoom, projectPointOnSegment, wallLength } from '../core/geometry.js';
import {
  getStairCutoutSpec,
  getStairMetrics,
  getStairRise,
  isCutoutInsideRoom,
  isStairType,
  sampleStairElevation,
} from '../core/stairs.js';

export const PLAYER_EYE_HEIGHT = 1.60;
export const PLAYER_RADIUS = 0.24;

function getRoomsForFloor(floor, detectedRoomsByFloor) {
  if (!floor) return [];
  if (detectedRoomsByFloor instanceof Map && detectedRoomsByFloor.has(floor.id)) {
    return detectedRoomsByFloor.get(floor.id) || [];
  }
  if (detectedRoomsByFloor && !Array.isArray(detectedRoomsByFloor) && Array.isArray(detectedRoomsByFloor[floor.id])) {
    return detectedRoomsByFloor[floor.id];
  }
  return detectRooms(floor.walls || [], floor.rooms || []);
}

/**
 * Builds per-floor 2D wall/guardrail collision segments with passable doorways carved out.
 */
export function buildWalkColliders(plan, detectedRoomsByFloor) {
  const floors = Array.isArray(plan?.floors) ? plan.floors : [];
  const byFloorIndex = [];

  for (let fi = 0; fi < floors.length; fi += 1) {
    const floor = floors[fi];
    const segments = [];
    const openingsByWall = new Map();
    for (const op of floor.openings || []) {
      if (!openingsByWall.has(op.wallId)) openingsByWall.set(op.wallId, []);
      openingsByWall.get(op.wallId).push(op);
    }

    for (const w of floor.walls || []) {
      const len = wallLength(w);
      if (len < 0.05) continue;
      const ux = (w.b.x - w.a.x) / len;
      const uy = (w.b.y - w.a.y) / len;
      const effH = w.height ?? floor.height ?? 2.8;
      const halfThick = Math.max(0.05, (w.thickness ?? 0.18) * 0.5);

      // Find passable floor-level doorway intervals along this wall
      const ops = (openingsByWall.get(w.id) || [])
        .filter((op) => {
          if (op.kind !== 'door') return false;
          if ((op.sillHeight ?? 0) > 0.18) return false;
          // Standard full doors & archways, plus open parapet pass-throughs (e.g. stair top landing)
          return (op.height ?? 2.1) >= 1.75 || (op.style === 'archway' && effH <= 1.35);
        })
        .map((op) => ({
          start: Math.max(0, (op.offset ?? len * 0.5) - (op.width ?? 0.9) * 0.5),
          end: Math.min(len, (op.offset ?? len * 0.5) + (op.width ?? 0.9) * 0.5),
        }))
        .sort((a, b) => a.start - b.start);

      let cursor = 0;
      for (const gap of ops) {
        if (gap.start > cursor + 0.04) {
          segments.push({
            ax: w.a.x + ux * cursor,
            ay: w.a.y + uy * cursor,
            bx: w.a.x + ux * gap.start,
            by: w.a.y + uy * gap.start,
            halfThick,
          });
        }
        cursor = Math.max(cursor, gap.end);
      }
      if (len - cursor > 0.04) {
        segments.push({
          ax: w.a.x + ux * cursor,
          ay: w.a.y + uy * cursor,
          bx: w.b.x,
          by: w.b.y,
          halfThick,
        });
      }
    }

    // Add guardrail collision edges for auto-carved stairwell openings on upper floors (leaving top exit open!)
    if (fi > 0) {
      const prevFloor = floors[fi - 1];
      const upperRooms = getRoomsForFloor(floor, detectedRoomsByFloor);
      const lowerStairs = (prevFloor.furniture || []).filter((item) => isStairType(item.type));
      for (const st of lowerStairs) {
        const spec = getStairCutoutSpec(st);
        const insideAny = upperRooms.some((r) => isCutoutInsideRoom(spec.polygon, r));
        if (!insideAny) continue;
        for (const edge of spec.guardrailEdges) {
          segments.push({
            ax: edge.a.x,
            ay: edge.a.y,
            bx: edge.b.x,
            by: edge.b.y,
            halfThick: 0.04,
          });
        }
      }
    }

    byFloorIndex.push(segments);
  }

  return byFloorIndex;
}

/**
 * Resolves circle-vs-wall-segment collisions smoothly with multi-pass sliding.
 */
export function resolveWalkCollision(x, z, segments, radius = PLAYER_RADIUS) {
  let px = x;
  let pz = z;
  if (!Array.isArray(segments) || segments.length === 0) {
    return { x: px, z: pz };
  }

  for (let pass = 0; pass < 3; pass += 1) {
    for (const seg of segments) {
      const proj = projectPointOnSegment({ x: px, y: pz }, { x: seg.ax, y: seg.ay }, { x: seg.bx, y: seg.by });
      const minDist = radius + (seg.halfThick || 0.09);
      if (proj.dist < minDist) {
        let dx = px - proj.point.x;
        let dy = pz - proj.point.y;
        const d = Math.hypot(dx, dy);
        if (d > 1e-5) {
          dx /= d;
          dy /= d;
        } else {
          // Fallback perpendicular push if centered directly on segment
          const sdx = seg.bx - seg.ax;
          const sdy = seg.by - seg.ay;
          const slen = Math.hypot(sdx, sdy) || 1;
          dx = -sdy / slen;
          dy = sdx / slen;
        }
        const push = minDist - d;
        px += dx * push;
        pz += dy * push;
      }
    }
  }

  return { x: px, z: pz };
}

/**
 * Evaluates standing elevation and active floor index across all floors and staircases.
 * Enables seamless walking up and down straight, L, U-turn, and spiral stairs between floors.
 */
export function evaluateWalkElevation(x, z, currentFeetY, plan) {
  const floors = Array.isArray(plan?.floors) ? plan.floors : [];
  if (floors.length === 0) {
    return { feetY: 0, floorIndex: 0, onStair: false, stairId: null, stairProgress: 0 };
  }

  let bestStairHit = null;
  let bestVerticalDelta = Infinity;

  for (let fi = 0; fi < floors.length; fi += 1) {
    const fl = floors[fi];
    const stairs = (fl.furniture || []).filter((item) => isStairType(item.type));
    for (const st of stairs) {
      const rise = getStairRise(st, fi, floors);
      const hit = sampleStairElevation(st, fl.elevation, rise, x, z);
      if (!hit.onStair) continue;

      // Only engage a staircase whose step elevation is reachable from current feet height (~0.95m vertical tolerance)
      const vDelta = Math.abs(hit.height - currentFeetY);
      if (vDelta <= 0.95 && vDelta < bestVerticalDelta) {
        bestVerticalDelta = vDelta;
        const nextIdx = hit.progress >= 0.52 && fi + 1 < floors.length ? fi + 1 : fi;
        bestStairHit = {
          feetY: hit.height,
          floorIndex: nextIdx,
          onStair: true,
          stairId: st.id,
          stairProgress: hit.progress,
        };
      }
    }
  }

  if (bestStairHit) {
    return bestStairHit;
  }

  // Otherwise snap cleanly to the floor level closest to current feet elevation
  let closestIdx = 0;
  let closestDist = Infinity;
  for (let fi = 0; fi < floors.length; fi += 1) {
    const d = Math.abs((floors[fi].elevation || 0) - currentFeetY);
    if (d < closestDist) {
      closestDist = d;
      closestIdx = fi;
    }
  }

  return {
    feetY: floors[closestIdx].elevation || 0,
    floorIndex: closestIdx,
    onStair: false,
    stairId: null,
    stairProgress: 0,
  };
}

/**
 * Finds the current floor and room name containing the walker at (x, z).
 */
export function findCurrentRoomInfo(x, z, floorIndex, plan, detectedRoomsByFloor) {
  const floors = Array.isArray(plan?.floors) ? plan.floors : [];
  const floor = floors[floorIndex] || floors[0] || null;
  if (!floor) return { floor: null, floorIndex: 0, room: null };
  const rooms = getRoomsForFloor(floor, detectedRoomsByFloor);
  const room = rooms.find((r) => pointInRoom({ x, y: z }, r)) || null;
  return { floor, floorIndex, room };
}

function isClearOfFurniture(x, z, furniture = [], pad = 0.25) {
  for (const f of furniture) {
    // Ignore flat floor rugs and overhead hanging/wall-mounted decor
    if (f.type === 'area-rug' || f.type === 'pendant-light' || f.type === 'wall-art') continue;
    if ((f.elevation || 0) >= 1.0 || (f.height || 0.8) <= 0.06) continue;
    const rad = ((f.rotation || 0) * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const dx = x - f.x;
    const dy = z - f.y;
    const lx = dx * c - dy * s;
    const lz = dx * s + dy * c;
    const extra = isStairType(f.type) ? 0.14 : pad;
    if (Math.abs(lx) <= (f.width || 1) * 0.5 + extra && Math.abs(lz) <= (f.depth || 1) * 0.5 + extra) {
      return false;
    }
  }
  return true;
}

function rayDistToSegments(ox, oy, dx, dy, segments) {
  let best = 12;
  for (const seg of segments) {
    const sx = seg.bx - seg.ax;
    const sy = seg.by - seg.ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-6) continue;
    const qpx = seg.ax - ox;
    const qpy = seg.ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t > 0.05 && t < best && u >= -0.01 && u <= 1.01) {
      best = t;
    }
  }
  return best;
}

function pickOpenSightlineYaw(sx, sz, segments, preferredTarget = null) {
  if (preferredTarget) {
    const pdx = preferredTarget.x - sx;
    const pdz = preferredTarget.z - sz;
    const pdist = Math.hypot(pdx, pdz);
    if (pdist > 0.35) {
      const clearDist = rayDistToSegments(sx, sz, pdx / pdist, pdz / pdist, segments);
      if (clearDist >= Math.min(pdist * 0.85, 2.2)) {
        return Math.atan2(-pdx, -pdz);
      }
    }
  }

  // Sweep 24 directions and pick the deepest unobstructed view across doorways/open space
  let bestYaw = 0;
  let bestScore = -1;
  for (let i = 0; i < 24; i += 1) {
    const ang = (i / 24) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const dCenter = rayDistToSegments(sx, sz, dx, dz, segments);
    const dLeft = rayDistToSegments(sx, sz, Math.cos(ang - 0.16), Math.sin(ang - 0.16), segments);
    const dRight = rayDistToSegments(sx, sz, Math.cos(ang + 0.16), Math.sin(ang + 0.16), segments);
    const score = dCenter * 0.55 + Math.min(dLeft, dRight) * 0.45;
    if (score > bestScore) {
      bestScore = score;
      bestYaw = Math.atan2(-dx, -dz);
    }
  }
  return bestYaw;
}

function minWallDistance(x, z, walls = []) {
  let best = Infinity;
  for (const w of walls) {
    const proj = projectPointOnSegment({ x, y: z }, w.a, w.b);
    if (proj.dist < best) best = proj.dist;
  }
  return best;
}

/**
 * Computes an unobstructed, scenic spawn pose inside a chosen floor or room,
 * facing inward toward open space or nearby stairs.
 */
export function findWalkSpawn(plan, floorId, detectedRoomsByFloor, targetRoomId = null) {
  const floors = Array.isArray(plan?.floors) ? plan.floors : [];
  const floorIndex = Math.max(0, floors.findIndex((f) => f.id === floorId));
  const floor = floors[floorIndex] || floors[0];
  if (!floor) {
    return { x: 0, z: 0, feetY: 0, yaw: 0, pitch: -0.04, floorIndex: 0 };
  }

  const rooms = getRoomsForFloor(floor, detectedRoomsByFloor);
  const habitable = rooms.filter((r) => r.category !== 'stairwell' && r.floorMaterial !== 'void');
  const preferredOrder = ['living', 'hallway', 'dining', 'kitchen', 'bedroom', 'office', 'outdoor'];

  let room = targetRoomId ? rooms.find((r) => r.id === targetRoomId) : null;
  if (!room && habitable.length > 0) {
    const ranked = [...habitable].sort((a, b) => {
      const pa = preferredOrder.indexOf(a.category);
      const pb = preferredOrder.indexOf(b.category);
      const scoreA = (pa === -1 ? 99 : pa) * 100 - (a.area || 0);
      const scoreB = (pb === -1 ? 99 : pb) * 100 - (b.area || 0);
      return scoreA - scoreB;
    });
    room = ranked[0];
  }

  const colliders = buildWalkColliders(plan, detectedRoomsByFloor);
  const floorSegs = colliders[floorIndex] || [];

  let sx = 0;
  let sz = 0;
  let preferredTarget = null;

  // If this room contains a staircase, prefer spawning cleanly at the foot of the stairs looking right up the flight!
  const roomStairs = room
    ? (floor.furniture || []).filter((f) => isStairType(f.type) && pointInRoom({ x: f.x, y: f.y }, room))
    : [];

  if (room && roomStairs.length > 0) {
    const st = roomStairs[0];
    const sm = getStairMetrics(st, floorIndex, floors);
    const approachX = sm.bottomWorld.x - sm.exitDirWorld.x * 0.42;
    const approachZ = sm.bottomWorld.y - sm.exitDirWorld.y * 0.42;
    const resolvedApproach = resolveWalkCollision(approachX, approachZ, floorSegs);
    if (pointInRoom({ x: resolvedApproach.x, y: resolvedApproach.y ?? resolvedApproach.z }, room)) {
      sx = resolvedApproach.x;
      sz = resolvedApproach.z;
      preferredTarget = { x: sm.topWorld.x, z: sm.topWorld.y };
    }
  }

  if (room && !preferredTarget) {
    const basePt = room.interiorPoint || room.centroid || { x: 0, y: 0 };
    const b = room.bounds || { minX: basePt.x - 1, maxX: basePt.x + 1, minY: basePt.y - 1, maxY: basePt.y + 1 };
    const candidates = [basePt];
    // Sample a clean 5x5 interior grid to find an unobstructed spot clear of sofas/beds/stairs/walls
    for (let ix = 1; ix <= 5; ix += 1) {
      for (let iy = 1; iy <= 5; iy += 1) {
        const pt = {
          x: b.minX + ((b.maxX - b.minX) * ix) / 6,
          y: b.minY + ((b.maxY - b.minY) * iy) / 6,
        };
        if (pointInRoom(pt, room)) candidates.push(pt);
      }
    }

    let bestPt = basePt;
    let bestScore = -Infinity;
    for (const pt of candidates) {
      const wDist = Math.min(2.0, minWallDistance(pt.x, pt.y, floor.walls || []));
      const clearFurn = isClearOfFurniture(pt.x, pt.y, floor.furniture || [], 0.22);
      const score = (clearFurn ? 12 : 0) + wDist;
      if (score > bestScore) {
        bestScore = score;
        bestPt = pt;
      }
    }
    const resolved = resolveWalkCollision(bestPt.x, bestPt.y, floorSegs);
    sx = resolved.x;
    sz = resolved.z;

    // On an upper landing adjacent to a stairwell void, look cleanly toward the stairwell arrival & bedroom doors!
    const stairsBelow = floorIndex > 0
      ? (floors[floorIndex - 1].furniture || []).filter((f) => isStairType(f.type))
      : [];
    if (stairsBelow.length > 0 && room.category === 'hallway') {
      const sm = getStairMetrics(stairsBelow[0], floorIndex - 1, floors);
      if (Math.hypot(sm.topWorld.x - sx, sm.topWorld.y - sz) < 4.5) {
        preferredTarget = { x: sm.bottomWorld.x, z: sm.bottomWorld.y };
      }
    }
    // Or toward a nearby staircase on this floor if visible
    const stairsHere = (floor.furniture || []).filter((f) => isStairType(f.type));
    if (!preferredTarget && stairsHere.length > 0 && !targetRoomId) {
      const sm = getStairMetrics(stairsHere[0], floorIndex, floors);
      if (Math.hypot(sm.bottomWorld.x - sx, sm.bottomWorld.y - sz) < 8) {
        preferredTarget = { x: stairsHere[0].x, z: stairsHere[0].y };
      }
    }
  }

  const yaw = pickOpenSightlineYaw(sx, sz, floorSegs, preferredTarget);
  return {
    x: sx,
    z: sz,
    feetY: floor.elevation || 0,
    yaw,
    pitch: preferredTarget && roomStairs.length > 0 ? 0.14 : -0.04,
    floorIndex,
  };
}
