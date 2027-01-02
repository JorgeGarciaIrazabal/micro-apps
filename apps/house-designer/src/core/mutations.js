import {
  DOOR_STYLE_IDS,
  FLOOR_MATERIAL_IDS,
  MAX_WALL_HEIGHT,
  MAX_WALL_THICKNESS,
  MIN_WALL_HEIGHT,
  MIN_WALL_LENGTH,
  MIN_WALL_THICKNESS,
  ROOM_CATEGORY_IDS,
  WINDOW_STYLE_IDS,
  clamp,
  createEmptyFloor,
  createId,
  recomputeFloorElevations,
  round4,
} from './schema.js';
import {
  EPS,
  clampOpeningOffset,
  detectRooms,
  dist,
  getWallRoomSideColors,
  projectPointOnSegment,
  segmentsIntersect,
  wallLength,
} from './geometry.js';

const TJUNC_EPS = 0.05;

function clampOpeningsForWalls(walls, openings, floorHeight) {
  const wallMap = new Map();
  for (const w of walls) {
    wallMap.set(w.id, w);
  }
  const nextOpenings = [];
  for (const op of openings) {
    const host = wallMap.get(op.wallId);
    if (!host) continue;
    const len = wallLength(host);
    if (len < 0.3) continue;
    const { width, offset } = clampOpeningOffset(len, op.width, op.offset);
    const effWallH = host.height ?? floorHeight;
    const sillHeight = op.kind === 'door' ? 0 : round4(clamp(op.sillHeight ?? 0.9, 0, Math.max(0, effWallH - 0.3)));
    const height = round4(clamp(op.height ?? 1.3, 0.3, Math.max(0.3, effWallH - sillHeight)));
    nextOpenings.push({
      ...op,
      width,
      offset,
      sillHeight,
      height,
    });
  }
  return nextOpenings;
}

export function splitWallAtPoint(floor, wallId, pt) {
  const target = floor.walls.find((w) => w.id === wallId);
  if (!target) return floor;

  const len = wallLength(target);
  const proj = projectPointOnSegment(pt, target.a, target.b);
  const splitDist = proj.t * len;
  if (splitDist < MIN_WALL_LENGTH || len - splitDist < MIN_WALL_LENGTH) {
    return floor;
  }

  const splitPt = { x: round4(proj.point.x), y: round4(proj.point.y) };
  const w1 = { ...target, id: target.id, a: { ...target.a }, b: splitPt };
  const w2 = { ...target, id: createId('wall'), a: { ...splitPt }, b: { ...target.b } };
  const len1 = wallLength(w1);
  const len2 = wallLength(w2);

  const walls = [];
  for (const w of floor.walls) {
    if (w.id === wallId) {
      walls.push(w1, w2);
    } else {
      walls.push(w);
    }
  }

  const openings = [];
  for (const op of floor.openings) {
    if (op.wallId !== wallId) {
      openings.push(op);
      continue;
    }
    if (op.offset <= splitDist) {
      if (len1 >= 0.3) {
        const { width, offset } = clampOpeningOffset(len1, op.width, op.offset);
        openings.push({ ...op, wallId: w1.id, width, offset });
      } else if (len2 >= 0.3) {
        const { width, offset } = clampOpeningOffset(len2, op.width, op.offset - splitDist);
        openings.push({ ...op, wallId: w2.id, width, offset });
      }
    } else if (len2 >= 0.3) {
      const { width, offset } = clampOpeningOffset(len2, op.width, op.offset - splitDist);
      openings.push({ ...op, wallId: w2.id, width, offset });
    } else if (len1 >= 0.3) {
      const { width, offset } = clampOpeningOffset(len1, op.width, op.offset);
      openings.push({ ...op, wallId: w1.id, width, offset });
    }
  }

  return {
    ...floor,
    walls,
    openings,
  };
}

function snapToExistingEndpoint(pt, walls, eps = EPS) {
  let best = null;
  let bestDist = eps;
  for (const w of walls) {
    for (const end of [w.a, w.b]) {
      const d = dist(pt, end);
      if (d <= bestDist) {
        bestDist = d;
        best = { x: end.x, y: end.y };
      }
    }
  }
  return best || { x: round4(pt.x), y: round4(pt.y) };
}

function hasDuplicateWall(walls, a, b, eps = EPS) {
  return walls.some(
    (w) => (dist(w.a, a) <= eps && dist(w.b, b) <= eps)
      || (dist(w.a, b) <= eps && dist(w.b, a) <= eps),
  );
}

export function addWall(floor, wallInput) {
  if (!wallInput?.a || !wallInput?.b) return floor;
  let nextFloor = {
    ...floor,
    walls: [...floor.walls],
    openings: [...floor.openings],
  };

  let a = snapToExistingEndpoint(wallInput.a, nextFloor.walls, EPS);
  let b = snapToExistingEndpoint(wallInput.b, nextFloor.walls, EPS);
  if (dist(a, b) < MIN_WALL_LENGTH) return floor;

  // T-junction split for endpoint a landing on interior of an existing wall
  const splitEndpointOnExistingWall = (pt) => {
    for (const w of nextFloor.walls) {
      if (dist(pt, w.a) <= EPS || dist(pt, w.b) <= EPS) continue;
      const len = wallLength(w);
      const proj = projectPointOnSegment(pt, w.a, w.b);
      const along = proj.t * len;
      if (proj.dist <= TJUNC_EPS && along >= MIN_WALL_LENGTH && len - along >= MIN_WALL_LENGTH) {
        const snapped = { x: round4(proj.point.x), y: round4(proj.point.y) };
        nextFloor = splitWallAtPoint(nextFloor, w.id, snapped);
        return snapped;
      }
    }
    return pt;
  };

  a = splitEndpointOnExistingWall(a);
  b = splitEndpointOnExistingWall(b);
  if (dist(a, b) < MIN_WALL_LENGTH) return floor;

  // Split any existing wall crossed strictly by the new wall [a, b]
  const crossingSplits = [];
  for (const w of nextFloor.walls) {
    const hit = segmentsIntersect(a, b, w.a, w.b, 1e-4);
    if (!hit || hit.type !== 'point') continue;
    const lenW = wallLength(w);
    const lenNew = dist(a, b);
    const distW = hit.t2 * lenW;
    const distNew = hit.t1 * lenNew;
    if (
      distW >= TJUNC_EPS
      && lenW - distW >= TJUNC_EPS
      && distNew >= EPS
      && lenNew - distNew >= EPS
    ) {
      crossingSplits.push({ wallId: w.id, pt: { x: round4(hit.x), y: round4(hit.y) } });
    }
  }
  for (const cs of crossingSplits) {
    nextFloor = splitWallAtPoint(nextFloor, cs.wallId, cs.pt);
  }

  // Split the new wall at any existing wall endpoints/junctions lying strictly along [a, b]
  const newLen = dist(a, b);
  const splitTs = [0, 1];
  for (const w of nextFloor.walls) {
    for (const endPt of [w.a, w.b]) {
      const proj = projectPointOnSegment(endPt, a, b);
      const along = proj.t * newLen;
      if (proj.dist <= TJUNC_EPS && along >= MIN_WALL_LENGTH && newLen - along >= MIN_WALL_LENGTH) {
        splitTs.push(proj.t);
      }
    }
  }

  splitTs.sort((t1, t2) => t1 - t2);
  const dedupTs = [splitTs[0]];
  for (let i = 1; i < splitTs.length; i += 1) {
    if ((splitTs[i] - dedupTs[dedupTs.length - 1]) * newLen >= MIN_WALL_LENGTH) {
      dedupTs.push(splitTs[i]);
    }
  }
  dedupTs[dedupTs.length - 1] = 1;

  const thickness = round4(clamp(wallInput.thickness ?? 0.18, MIN_WALL_THICKNESS, MAX_WALL_THICKNESS));
  const height = wallInput.height === null || wallInput.height === undefined
    ? null
    : round4(clamp(wallInput.height, 0.3, MAX_WALL_HEIGHT));
  const color = wallInput.color || '#F4F1EA';
  const exteriorColor = wallInput.exteriorColor || '#E5E0D5';

  const existingIds = new Set(nextFloor.walls.map((w) => w.id));

  for (let i = 0; i < dedupTs.length - 1; i += 1) {
    const t0 = dedupTs[i];
    const t1 = dedupTs[i + 1];
    const pa = snapToExistingEndpoint(
      { x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 },
      nextFloor.walls,
      EPS,
    );
    const pb = snapToExistingEndpoint(
      { x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 },
      nextFloor.walls,
      EPS,
    );
    if (dist(pa, pb) < MIN_WALL_LENGTH) continue;
    if (hasDuplicateWall(nextFloor.walls, pa, pb, EPS)) continue;

    const id = i === 0 && wallInput.id && !existingIds.has(wallInput.id)
      ? wallInput.id
      : createId('wall');
    existingIds.add(id);

    nextFloor.walls.push({
      id,
      a: pa,
      b: pb,
      thickness,
      height,
      color,
      exteriorColor,
    });
  }

  return nextFloor;
}

export function addRoomRect(floor, rect) {
  if (!rect) return floor;
  let x0;
  let y0;
  let width;
  let height;

  if (rect.x1 !== undefined && rect.y1 !== undefined && rect.x2 !== undefined && rect.y2 !== undefined) {
    x0 = Math.min(rect.x1, rect.x2);
    y0 = Math.min(rect.y1, rect.y2);
    width = Math.abs(rect.x2 - rect.x1);
    height = Math.abs(rect.y2 - rect.y1);
  } else {
    x0 = rect.x ?? 0;
    y0 = rect.y ?? 0;
    width = rect.width ?? 0;
    height = rect.height ?? 0;
  }

  if (width < 0.2 || height < 0.2) return floor;

  const p0 = { x: round4(x0), y: round4(y0) };
  const p1 = { x: round4(x0 + width), y: round4(y0) };
  const p2 = { x: round4(x0 + width), y: round4(y0 + height) };
  const p3 = { x: round4(x0), y: round4(y0 + height) };

  const wallDefaults = {
    thickness: rect.thickness ?? 0.18,
    height: rect.wallHeight ?? null,
    color: rect.color || '#F4F1EA',
    exteriorColor: rect.exteriorColor || '#E5E0D5',
  };

  let nextFloor = floor;
  nextFloor = addWall(nextFloor, { ...wallDefaults, a: p0, b: p1 });
  nextFloor = addWall(nextFloor, { ...wallDefaults, a: p1, b: p2 });
  nextFloor = addWall(nextFloor, { ...wallDefaults, a: p2, b: p3 });
  nextFloor = addWall(nextFloor, { ...wallDefaults, a: p3, b: p0 });

  const anchor = { x: round4(x0 + width * 0.5), y: round4(y0 + height * 0.5) };
  if (rect.createMeta !== false) {
    const category = ROOM_CATEGORY_IDS.includes(rect.category) ? rect.category : 'other';
    const floorMaterial = FLOOR_MATERIAL_IDS.includes(rect.floorMaterial) ? rect.floorMaterial : 'oak';

    // If an existing room's anchor fell inside this newly enclosed inner rect (e.g. concentric courtyard),
    // relocate that existing room's anchor to an enclosing detected ring before adding the new room meta.
    let updatedRooms = [...nextFloor.rooms];
    const insideNewRect = (pt) => pt.x > x0 + 0.02 && pt.x < x0 + width - 0.02 && pt.y > y0 + 0.02 && pt.y < y0 + height - 0.02;
    const collidingIdx = updatedRooms.findIndex((r) => r.anchor && insideNewRect(r.anchor));
    if (collidingIdx >= 0) {
      const detectedAfter = detectRooms(nextFloor.walls, []);
      const parentRing = detectedAfter.find(
        (dr) => dr.holes.length > 0
          && dr.bounds.minX <= x0 + EPS
          && dr.bounds.maxX >= x0 + width - EPS
          && dr.bounds.minY <= y0 + EPS
          && dr.bounds.maxY >= y0 + height - EPS,
      );
      if (parentRing) {
        updatedRooms[collidingIdx] = {
          ...updatedRooms[collidingIdx],
          anchor: parentRing.interiorPoint,
        };
      }
    }

    const hasExactAnchor = updatedRooms.some((r) => dist(r.anchor, anchor) < 0.05);
    if (!hasExactAnchor) {
      updatedRooms.push({
        id: createId('room'),
        name: rect.roomName || 'Room',
        category,
        floorMaterial,
        tint: rect.tint || '',
        anchor,
      });
    }

    nextFloor = {
      ...nextFloor,
      rooms: updatedRooms,
    };
  }

  return nextFloor;
}

export function moveWallEndpoint(floor, wallId, endKey, targetPt) {
  if (endKey !== 'a' && endKey !== 'b') return floor;
  const target = floor.walls.find((w) => w.id === wallId);
  if (!target || !targetPt) return floor;

  const oldPt = target[endKey];
  const otherEnd = endKey === 'a' ? target.b : target.a;
  const nextPt = { x: round4(targetPt.x), y: round4(targetPt.y) };

  if (dist(otherEnd, nextPt) < MIN_WALL_LENGTH) {
    return floor;
  }

  const nextWalls = [];
  for (const w of floor.walls) {
    const moveA = dist(w.a, oldPt) <= EPS;
    const moveB = dist(w.b, oldPt) <= EPS;
    if (!moveA && !moveB) {
      nextWalls.push(w);
      continue;
    }
    const updated = {
      ...w,
      a: moveA ? { ...nextPt } : w.a,
      b: moveB ? { ...nextPt } : w.b,
    };
    if (wallLength(updated) >= MIN_WALL_LENGTH) {
      nextWalls.push(updated);
    }
  }

  return {
    ...floor,
    walls: nextWalls,
    openings: clampOpeningsForWalls(nextWalls, floor.openings, floor.height),
  };
}

export function moveWallSegment(floor, wallId, delta) {
  const target = floor.walls.find((w) => w.id === wallId);
  if (!target || !delta) return floor;

  const dx = delta.x ?? delta.dx ?? 0;
  const dy = delta.y ?? delta.dy ?? 0;
  if (Math.hypot(dx, dy) < 1e-6) return floor;

  const oldA = target.a;
  const oldB = target.b;
  const newA = { x: round4(oldA.x + dx), y: round4(oldA.y + dy) };
  const newB = { x: round4(oldB.x + dx), y: round4(oldB.y + dy) };

  const nextWalls = [];
  for (const w of floor.walls) {
    let a = w.a;
    let b = w.b;
    if (dist(w.a, oldA) <= EPS) a = { ...newA };
    else if (dist(w.a, oldB) <= EPS) a = { ...newB };

    if (dist(w.b, oldA) <= EPS) b = { ...newA };
    else if (dist(w.b, oldB) <= EPS) b = { ...newB };

    const updated = { ...w, a, b };
    if (wallLength(updated) >= MIN_WALL_LENGTH) {
      nextWalls.push(updated);
    }
  }

  return {
    ...floor,
    walls: nextWalls,
    openings: clampOpeningsForWalls(nextWalls, floor.openings, floor.height),
  };
}

export function resizeWallLength(floor, wallId, newLength) {
  if (!Number.isFinite(newLength) || newLength < MIN_WALL_LENGTH) return floor;
  const target = floor.walls.find((w) => w.id === wallId);
  if (!target) return floor;

  const len = wallLength(target);
  if (len < MIN_WALL_LENGTH) return floor;

  const ux = (target.b.x - target.a.x) / len;
  const uy = (target.b.y - target.a.y) / len;
  const targetB = {
    x: round4(target.a.x + ux * newLength),
    y: round4(target.a.y + uy * newLength),
  };
  return moveWallEndpoint(floor, wallId, 'b', targetB);
}

export function updateWall(floor, wallId, patch) {
  const target = floor.walls.find((w) => w.id === wallId);
  if (!target || !patch) return floor;

  const walls = floor.walls.map((w) => {
    if (w.id !== wallId) return w;
    return {
      ...w,
      thickness: patch.thickness !== undefined
        ? round4(clamp(patch.thickness, MIN_WALL_THICKNESS, MAX_WALL_THICKNESS))
        : w.thickness,
      height: patch.height === null
        ? null
        : patch.height !== undefined
          ? round4(clamp(patch.height, 0.3, MAX_WALL_HEIGHT))
          : w.height,
      color: patch.color ?? w.color,
      exteriorColor: patch.exteriorColor ?? w.exteriorColor,
    };
  });

  return {
    ...floor,
    walls,
    openings: clampOpeningsForWalls(walls, floor.openings, floor.height),
  };
}

export function deleteWall(floor, wallId) {
  const walls = floor.walls.filter((w) => w.id !== wallId);
  if (walls.length === floor.walls.length) return floor;
  const openings = floor.openings.filter((op) => op.wallId !== wallId);
  return {
    ...floor,
    walls,
    openings,
  };
}

export function deleteRoomWalls(floor, roomId) {
  const detected = detectRooms(floor.walls, floor.rooms);
  const target = detected.find((r) => r.id === roomId);
  if (!target) return floor;

  const otherWallIds = new Set();
  for (const r of detected) {
    if (r.id === roomId) continue;
    for (const wid of r.wallIds || []) {
      otherWallIds.add(wid);
    }
  }

  const exclusiveWallIds = new Set(
    (target.wallIds || []).filter((wid) => !otherWallIds.has(wid)),
  );

  const walls = floor.walls.filter((w) => !exclusiveWallIds.has(w.id));
  const openings = floor.openings.filter((op) => !exclusiveWallIds.has(op.wallId));
  const rooms = floor.rooms.filter((rm) => rm.id !== roomId);

  return {
    ...floor,
    walls,
    openings,
    rooms,
  };
}

export function addOpening(floor, openingInput) {
  const wall = floor.walls.find((w) => w.id === openingInput?.wallId);
  if (!wall) return floor;

  const len = wallLength(wall);
  if (len < 0.3) return floor;

  const kind = openingInput.kind === 'window' ? 'window' : 'door';
  const validStyles = kind === 'window' ? WINDOW_STYLE_IDS : DOOR_STYLE_IDS;
  const style = validStyles.includes(openingInput.style)
    ? openingInput.style
    : kind === 'window'
      ? 'casement-window'
      : 'single-door';

  const defaultWidth = kind === 'window' ? 1.4 : 0.9;
  const { width, offset } = clampOpeningOffset(
    len,
    openingInput.width ?? defaultWidth,
    openingInput.offset ?? len * 0.5,
  );

  const effWallH = wall.height ?? floor.height;
  const sillHeight = kind === 'door'
    ? 0
    : round4(clamp(openingInput.sillHeight ?? 0.9, 0, Math.max(0, effWallH - 0.3)));
  const maxH = Math.max(0.3, effWallH - sillHeight);
  const height = round4(clamp(openingInput.height ?? (kind === 'window' ? 1.3 : 2.1), 0.3, maxH));

  const newOpening = {
    id: openingInput.id || createId('open'),
    wallId: wall.id,
    kind,
    style,
    offset,
    width,
    height,
    sillHeight,
    swingSide: openingInput.swingSide === -1 ? -1 : 1,
    hingeSide: openingInput.hingeSide === -1 ? -1 : 1,
    frameColor: openingInput.frameColor || '#2F3542',
  };

  return {
    ...floor,
    openings: [...floor.openings, newOpening],
  };
}

export function moveOpening(floor, openingId, { wallId, offset } = {}) {
  const existing = floor.openings.find((o) => o.id === openingId);
  if (!existing) return floor;

  const nextWallId = wallId || existing.wallId;
  const targetWall = floor.walls.find((w) => w.id === nextWallId);
  if (!targetWall) return floor;

  const len = wallLength(targetWall);
  if (nextWallId !== existing.wallId && len < existing.width + 0.1) {
    return floor;
  }

  const { width, offset: clampedOffset } = clampOpeningOffset(len, existing.width, offset ?? existing.offset);
  const effWallH = targetWall.height ?? floor.height;
  const sillHeight = existing.kind === 'door'
    ? 0
    : round4(clamp(existing.sillHeight, 0, Math.max(0, effWallH - 0.3)));
  const height = round4(clamp(existing.height, 0.3, Math.max(0.3, effWallH - sillHeight)));

  return {
    ...floor,
    openings: floor.openings.map((o) =>
      o.id === openingId
        ? { ...o, wallId: nextWallId, width, offset: clampedOffset, sillHeight, height }
        : o,
    ),
  };
}

export function updateOpening(floor, openingId, patch) {
  const existing = floor.openings.find((o) => o.id === openingId);
  if (!existing || !patch) return floor;

  const hostWall = floor.walls.find((w) => w.id === (patch.wallId || existing.wallId));
  if (!hostWall) return floor;

  const len = wallLength(hostWall);
  const { width, offset } = clampOpeningOffset(
    len,
    patch.width ?? existing.width,
    patch.offset ?? existing.offset,
  );
  const effWallH = hostWall.height ?? floor.height;
  const kind = patch.kind === 'window' ? 'window' : patch.kind === 'door' ? 'door' : existing.kind;
  const validStyles = kind === 'window' ? WINDOW_STYLE_IDS : DOOR_STYLE_IDS;
  const style = patch.style && validStyles.includes(patch.style) ? patch.style : existing.style;

  const sillHeight = kind === 'door'
    ? 0
    : round4(clamp(patch.sillHeight ?? existing.sillHeight, 0, Math.max(0, effWallH - 0.3)));
  const height = round4(clamp(patch.height ?? existing.height, 0.3, Math.max(0.3, effWallH - sillHeight)));

  return {
    ...floor,
    openings: floor.openings.map((o) =>
      o.id === openingId
        ? {
            ...o,
            wallId: hostWall.id,
            kind,
            style,
            width,
            offset,
            height,
            sillHeight,
            swingSide: patch.swingSide === -1 ? -1 : patch.swingSide === 1 ? 1 : o.swingSide,
            hingeSide: patch.hingeSide === -1 ? -1 : patch.hingeSide === 1 ? 1 : o.hingeSide,
            frameColor: patch.frameColor ?? o.frameColor,
          }
        : o,
    ),
  };
}

export function deleteOpening(floor, openingId) {
  const openings = floor.openings.filter((o) => o.id !== openingId);
  if (openings.length === floor.openings.length) return floor;
  return { ...floor, openings };
}

export function addFurniture(floor, item) {
  if (!item?.type || !Number.isFinite(item.x) || !Number.isFinite(item.y)) return floor;
  const newItem = {
    id: item.id || createId('furn'),
    type: item.type,
    name: item.name || item.label || item.type,
    x: round4(item.x),
    y: round4(item.y),
    width: round4(clamp(item.width ?? 1.0, 0.1, 20)),
    depth: round4(clamp(item.depth ?? 1.0, 0.1, 20)),
    height: round4(clamp(item.height ?? 0.8, 0.05, 6)),
    elevation: round4(clamp(item.elevation ?? 0, 0, 6)),
    rotation: round4((((item.rotation ?? 0) % 360) + 360) % 360),
    color: item.color || item.defaultColor || '#8C6D46',
  };
  return {
    ...floor,
    furniture: [...floor.furniture, newItem],
  };
}

export function moveFurniture(floor, furnitureId, pt) {
  if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return floor;
  return {
    ...floor,
    furniture: floor.furniture.map((item) =>
      item.id === furnitureId ? { ...item, x: round4(pt.x), y: round4(pt.y) } : item,
    ),
  };
}

export function updateFurniture(floor, furnitureId, patch) {
  if (!patch) return floor;
  return {
    ...floor,
    furniture: floor.furniture.map((item) => {
      if (item.id !== furnitureId) return item;
      const rawRot = patch.rotation !== undefined ? patch.rotation : item.rotation;
      return {
        ...item,
        name: patch.name !== undefined ? patch.name : item.name,
        x: patch.x !== undefined ? round4(patch.x) : item.x,
        y: patch.y !== undefined ? round4(patch.y) : item.y,
        width: patch.width !== undefined ? round4(clamp(patch.width, 0.1, 20)) : item.width,
        depth: patch.depth !== undefined ? round4(clamp(patch.depth, 0.1, 20)) : item.depth,
        height: patch.height !== undefined ? round4(clamp(patch.height, 0.05, 6)) : item.height,
        elevation: patch.elevation !== undefined ? round4(clamp(patch.elevation, 0, 6)) : item.elevation,
        rotation: round4(((rawRot % 360) + 360) % 360),
        color: patch.color ?? item.color,
      };
    }),
  };
}

export function deleteFurniture(floor, furnitureId) {
  const furniture = floor.furniture.filter((item) => item.id !== furnitureId);
  if (furniture.length === floor.furniture.length) return floor;
  return { ...floor, furniture };
}

export function updateRoomMeta(floor, roomId, patch, fallbackAnchor = null) {
  if (!patch) return floor;
  const idx = floor.rooms.findIndex((r) => r.id === roomId);
  const category = patch.category && ROOM_CATEGORY_IDS.includes(patch.category) ? patch.category : undefined;
  const floorMaterial = patch.floorMaterial && FLOOR_MATERIAL_IDS.includes(patch.floorMaterial)
    ? patch.floorMaterial
    : undefined;

  if (idx >= 0) {
    const updated = floor.rooms.map((r, i) => {
      if (i !== idx) return r;
      return {
        ...r,
        name: patch.name !== undefined ? patch.name : r.name,
        category: category ?? r.category,
        floorMaterial: floorMaterial ?? r.floorMaterial,
        tint: patch.tint !== undefined ? patch.tint : r.tint,
        anchor: patch.anchor ?? r.anchor,
      };
    });
    return { ...floor, rooms: updated };
  }

  // Detected room didn't have a saved metadata entry yet — create one
  const detected = fallbackAnchor ? null : detectRooms(floor.walls, floor.rooms).find((r) => r.id === roomId);
  const anchor = patch.anchor || fallbackAnchor || detected?.anchor || detected?.centroid || { x: 0, y: 0 };
  return {
    ...floor,
    rooms: [
      ...floor.rooms,
      {
        id: roomId,
        name: patch.name || detected?.name || 'Room',
        category: category || detected?.category || 'other',
        floorMaterial: floorMaterial || detected?.floorMaterial || 'oak',
        tint: patch.tint || '',
        anchor: { x: round4(anchor.x), y: round4(anchor.y) },
      },
    ],
  };
}

export function updateFloorInPlan(plan, floorId, updater) {
  let changed = false;
  const floors = plan.floors.map((fl) => {
    if (fl.id !== floorId) return fl;
    const next = updater(fl);
    if (next && next !== fl) {
      changed = true;
      return next;
    }
    return fl;
  });
  if (!changed) return plan;
  return {
    ...plan,
    updatedAt: new Date().toISOString(),
    floors: recomputeFloorElevations(floors),
  };
}

export function addFloor(plan, options = {}) {
  const index = plan.floors.length;
  const defaultName = index === 1 ? 'Upper Floor' : `Floor ${index + 1}`;
  const newFloor = createEmptyFloor({
    id: options.id || createId('floor'),
    name: options.name || defaultName,
    height: options.height ?? plan.settings.wallHeight,
    slabThickness: options.slabThickness ?? 0.2,
  });

  if (options.copyWallsFromFloorId) {
    const src = plan.floors.find((f) => f.id === options.copyWallsFromFloorId);
    if (src) {
      newFloor.walls = src.walls.map((w) => ({
        ...w,
        id: createId('wall'),
        a: { ...w.a },
        b: { ...w.b },
      }));
    }
  }

  const floors = recomputeFloorElevations([...plan.floors, newFloor]);
  return {
    ...plan,
    updatedAt: new Date().toISOString(),
    settings: {
      ...plan.settings,
      activeFloorId: newFloor.id,
    },
    floors,
  };
}

/**
 * Copies the exterior perimeter walls (walls touching the outside) from `sourceFloorId`
 * into `targetFloorId` so users can frame a matching upper floor footprint in one click.
 */
export function copyExteriorWallsFromFloor(plan, targetFloorId, sourceFloorId) {
  const src = plan.floors.find((f) => f.id === sourceFloorId);
  const dst = plan.floors.find((f) => f.id === targetFloorId);
  if (!src || !dst || src.id === dst.id || (src.walls || []).length === 0) return plan;

  const srcRooms = detectRooms(src.walls || [], src.rooms || []);
  const candidateWalls = (src.walls || []).filter((w) => {
    if (srcRooms.length === 0) return true;
    const sides = getWallRoomSideColors(w, srcRooms);
    // Keep exterior envelope walls (one side inside a room, one side outside) and skip low outdoor parapets
    const isLowParapet = w.height != null && w.height < (src.height || 2.8) * 0.6;
    return !isLowParapet && (sides.leftInRoom !== sides.rightInRoom);
  });
  const wallsToCopy = candidateWalls.length >= 3 ? candidateWalls : src.walls;

  return updateFloorInPlan(plan, targetFloorId, (fl) => {
    let next = fl;
    for (const w of wallsToCopy) {
      next = addWall(next, {
        a: { ...w.a },
        b: { ...w.b },
        thickness: w.thickness,
        height: null,
        color: w.color,
        exteriorColor: w.exteriorColor,
      });
    }
    return next;
  });
}

export function removeFloor(plan, floorId) {
  if (plan.floors.length <= 1) return plan;
  const filtered = plan.floors.filter((f) => f.id !== floorId);
  if (filtered.length === plan.floors.length) return plan;

  const floors = recomputeFloorElevations(filtered);
  const activeExists = floors.some((f) => f.id === plan.settings.activeFloorId);
  return {
    ...plan,
    updatedAt: new Date().toISOString(),
    settings: {
      ...plan.settings,
      activeFloorId: activeExists ? plan.settings.activeFloorId : floors[0].id,
    },
    floors,
  };
}

export function setActiveFloor(plan, floorId) {
  if (!plan.floors.some((f) => f.id === floorId)) return plan;
  if (plan.settings.activeFloorId === floorId) return plan;
  return {
    ...plan,
    settings: {
      ...plan.settings,
      activeFloorId: floorId,
    },
  };
}

export function updateSettings(plan, patch) {
  if (!patch) return plan;
  const next = { ...plan.settings };
  if (patch.unit === 'm' || patch.unit === 'ft') next.unit = patch.unit;
  if (patch.gridSize !== undefined) next.gridSize = round4(clamp(patch.gridSize, 0.05, 2.0));
  if (typeof patch.snapToGrid === 'boolean') next.snapToGrid = patch.snapToGrid;
  if (typeof patch.snapToGeometry === 'boolean') next.snapToGeometry = patch.snapToGeometry;
  if (typeof patch.showDimensions === 'boolean') next.showDimensions = patch.showDimensions;
  if (typeof patch.showRoomLabels === 'boolean') next.showRoomLabels = patch.showRoomLabels;
  if (typeof patch.showGrid === 'boolean') next.showGrid = patch.showGrid;
  if (patch.wallHeight !== undefined) next.wallHeight = round4(clamp(patch.wallHeight, MIN_WALL_HEIGHT, MAX_WALL_HEIGHT));
  if (patch.wallThickness !== undefined) {
    next.wallThickness = round4(clamp(patch.wallThickness, MIN_WALL_THICKNESS, MAX_WALL_THICKNESS));
  }
  if (typeof patch.activeFloorId === 'string' && plan.floors.some((f) => f.id === patch.activeFloorId)) {
    next.activeFloorId = patch.activeFloorId;
  }

  return {
    ...plan,
    updatedAt: new Date().toISOString(),
    settings: next,
  };
}
