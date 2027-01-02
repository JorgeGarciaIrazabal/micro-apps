import { MIN_WALL_LENGTH, round4 } from './schema.js';

export const EPS = 0.02;
const GEOM_EPS = 1e-6;
const MIN_ROOM_AREA = 0.25;

export function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function wallLength(wall) {
  if (!wall?.a || !wall?.b) return 0;
  return Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y);
}

export function wallAngle(wall) {
  return Math.atan2(wall.b.y - wall.a.y, wall.b.x - wall.a.x);
}

/**
 * Unit normal perpendicular to wall (a -> b).
 * In 2D plan space (+X East, +Y South), this points to the right-hand side
 * of (a -> b), which corresponds to Three.js local +Z when rotation.y = -theta.
 */
export function wallNormal(wall) {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len = Math.hypot(dx, dy);
  if (len < GEOM_EPS) return { x: 0, y: 1 };
  return { x: -dy / len, y: dx / len };
}

export function projectPointOnSegment(pt, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < GEOM_EPS * GEOM_EPS) {
    const d = Math.hypot(pt.x - a.x, pt.y - a.y);
    return { point: { x: a.x, y: a.y }, t: 0, unclampedT: 0, dist: d };
  }
  const unclampedT = ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, unclampedT));
  const x = a.x + t * dx;
  const y = a.y + t * dy;
  return {
    point: { x, y },
    t,
    unclampedT,
    dist: Math.hypot(pt.x - x, pt.y - y),
  };
}

export function pointToSegmentDist(pt, a, b) {
  return projectPointOnSegment(pt, a, b).dist;
}

export function segmentsIntersect(a1, a2, b1, b2, eps = 1e-6) {
  const d1x = a2.x - a1.x;
  const d1y = a2.y - a1.y;
  const d2x = b2.x - b1.x;
  const d2y = b2.y - b1.y;
  const denom = d1x * d2y - d1y * d2x;

  if (Math.abs(denom) > eps) {
    const qpx = b1.x - a1.x;
    const qpy = b1.y - a1.y;
    const t1 = (qpx * d2y - qpy * d2x) / denom;
    const t2 = (qpx * d1y - qpy * d1x) / denom;
    if (t1 >= -eps && t1 <= 1 + eps && t2 >= -eps && t2 <= 1 + eps) {
      const ct1 = Math.max(0, Math.min(1, t1));
      const ct2 = Math.max(0, Math.min(1, t2));
      return {
        type: 'point',
        x: a1.x + ct1 * d1x,
        y: a1.y + ct1 * d1y,
        t1: ct1,
        t2: ct2,
      };
    }
    return null;
  }

  // Parallel / collinear check
  const qpx = b1.x - a1.x;
  const qpy = b1.y - a1.y;
  const cross = qpx * d1y - qpy * d1x;
  const len1 = Math.hypot(d1x, d1y);
  if (len1 < eps || Math.abs(cross) > eps * len1) return null;

  const ux = d1x / len1;
  const uy = d1y / len1;
  const pB1 = (b1.x - a1.x) * ux + (b1.y - a1.y) * uy;
  const pB2 = (b2.x - a1.x) * ux + (b2.y - a1.y) * uy;
  const lo = Math.max(0, Math.min(pB1, pB2));
  const hi = Math.min(len1, Math.max(pB1, pB2));
  if (hi + eps < lo) return null;

  return {
    type: Math.abs(hi - lo) <= eps ? 'point' : 'collinear',
    x: a1.x + lo * ux,
    y: a1.y + lo * uy,
    t1: lo / len1,
    t2: 0,
  };
}

export function snapPoint(pt, options = {}) {
  const {
    gridSize = 0.25,
    snapToGrid = true,
    snapToGeometry = true,
    walls = [],
    orthoFrom = null,
    snapThreshold = 0.22,
  } = options;

  let x = pt.x;
  let y = pt.y;
  let snappedTo = null;
  const guides = [];

  if (snapToGeometry && orthoFrom) {
    const dx = x - orthoFrom.x;
    const dy = y - orthoFrom.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      const angle = Math.atan2(dy, dx);
      const step = Math.PI / 4; // 0, 45, 90 deg snaps
      const nearestAngle = Math.round(angle / step) * step;
      const diff = Math.abs(angle - nearestAngle);
      if (diff < 0.08) {
        x = orthoFrom.x + Math.cos(nearestAngle) * len;
        y = orthoFrom.y + Math.sin(nearestAngle) * len;
        snappedTo = 'angle';
      }
    }
  }

  if (snapToGeometry && walls.length > 0) {
    let bestDist = snapThreshold;
    let bestPt = null;
    let bestType = null;

    // 1. Endpoints (highest priority)
    for (const w of walls) {
      for (const endPt of [w.a, w.b]) {
        const d = Math.hypot(x - endPt.x, y - endPt.y);
        if (d < bestDist) {
          bestDist = d;
          bestPt = { x: endPt.x, y: endPt.y };
          bestType = 'endpoint';
        }
      }
    }

    // 2. Axis alignment guides (X or Y matching existing endpoints)
    if (!bestPt) {
      let bestXDist = snapThreshold * 0.7;
      let bestYDist = snapThreshold * 0.7;
      let alignX = null;
      let alignY = null;
      let refXPt = null;
      let refYPt = null;
      for (const w of walls) {
        for (const endPt of [w.a, w.b]) {
          const dx = Math.abs(x - endPt.x);
          const dy = Math.abs(y - endPt.y);
          if (dx < bestXDist) {
            bestXDist = dx;
            alignX = endPt.x;
            refXPt = endPt;
          }
          if (dy < bestYDist) {
            bestYDist = dy;
            alignY = endPt.y;
            refYPt = endPt;
          }
        }
      }
      if (alignX !== null) {
        x = alignX;
        snappedTo = 'align';
        guides.push({ type: 'vertical', x: alignX, from: refXPt, to: { x: alignX, y } });
      }
      if (alignY !== null) {
        y = alignY;
        snappedTo = 'align';
        guides.push({ type: 'horizontal', y: alignY, from: refYPt, to: { x, y: alignY } });
      }

      // 3. Wall segment projection / midpoint
      let segBestDist = snapThreshold * 0.75;
      for (const w of walls) {
        const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
        const md = Math.hypot(x - mid.x, y - mid.y);
        if (md < segBestDist) {
          segBestDist = md;
          bestPt = mid;
          bestType = 'midpoint';
        }
        const proj = projectPointOnSegment({ x, y }, w.a, w.b);
        if (proj.dist < segBestDist) {
          segBestDist = proj.dist;
          bestPt = proj.point;
          bestType = 'segment';
        }
      }
    }

    if (bestPt) {
      x = bestPt.x;
      y = bestPt.y;
      snappedTo = bestType;
    }
  }

  if (snapToGrid && snappedTo !== 'endpoint' && snappedTo !== 'midpoint' && snappedTo !== 'segment' && gridSize > 0) {
    const gx = Math.round(x / gridSize) * gridSize;
    const gy = Math.round(y / gridSize) * gridSize;
    if (snappedTo === 'align') {
      // Keep aligned axis, snap the free axis to grid if not constrained
      const hasVertical = guides.some((g) => g.type === 'vertical');
      const hasHorizontal = guides.some((g) => g.type === 'horizontal');
      if (!hasVertical) x = gx;
      if (!hasHorizontal) y = gy;
    } else {
      x = gx;
      y = gy;
      snappedTo = snappedTo || 'grid';
    }
  }

  return {
    x: round4(x),
    y: round4(y),
    snappedTo,
    guides,
  };
}

export function polygonSignedArea(polygon) {
  let sum = 0;
  const n = polygon.length;
  for (let i = 0; i < n; i += 1) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % n];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return sum * 0.5;
}

export function polygonPerimeter(polygon) {
  let perim = 0;
  const n = polygon.length;
  for (let i = 0; i < n; i += 1) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % n];
    perim += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  return perim;
}

export function polygonCentroid(polygon) {
  const n = polygon.length;
  if (n === 0) return { x: 0, y: 0 };
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % n];
    const cross = p1.x * p2.y - p2.x * p1.y;
    twiceArea += cross;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
  }
  if (Math.abs(twiceArea) < 1e-8) {
    const sx = polygon.reduce((acc, p) => acc + p.x, 0) / n;
    const sy = polygon.reduce((acc, p) => acc + p.y, 0) / n;
    return { x: round4(sx), y: round4(sy) };
  }
  return {
    x: round4(cx / (3 * twiceArea)),
    y: round4(cy / (3 * twiceArea)),
  };
}

export function polygonBounds(polygon) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of polygon) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX: round4(minX),
    minY: round4(minY),
    maxX: round4(maxX),
    maxY: round4(maxY),
    width: round4(maxX - minX),
    height: round4(maxY - minY),
  };
}

export function pointInPolygon(pt, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersects = (yi > pt.y) !== (yj > pt.y)
      && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function pointInRoom(pt, room) {
  if (!room?.polygon) return false;
  if (!pointInPolygon(pt, room.polygon)) return false;
  if (Array.isArray(room.holes)) {
    for (const hole of room.holes) {
      if (pointInPolygon(pt, hole)) return false;
    }
  }
  return true;
}

function getScanlineInteriorPoint(polygon, holes = []) {
  const ys = Array.from(new Set(polygon.map((p) => p.y))).sort((a, b) => a - b);
  const allRings = [polygon, ...holes];

  for (let i = 0; i < ys.length - 1; i += 1) {
    const midY = (ys[i] + ys[i + 1]) * 0.5;
    if (Math.abs(ys[i + 1] - ys[i]) < 1e-4) continue;
    const xs = [];
    for (const ring of allRings) {
      for (let k = 0; k < ring.length; k += 1) {
        const p1 = ring[k];
        const p2 = ring[(k + 1) % ring.length];
        if ((p1.y <= midY && p2.y > midY) || (p2.y <= midY && p1.y > midY)) {
          const ix = p1.x + ((midY - p1.y) * (p2.x - p1.x)) / (p2.y - p1.y);
          xs.push(ix);
        }
      }
    }
    xs.sort((a, b) => a - b);
    for (let j = 0; j + 1 < xs.length; j += 2) {
      if (xs[j + 1] - xs[j] > 0.02) {
        const candidate = { x: round4((xs[j] + xs[j + 1]) * 0.5), y: round4(midY) };
        if (pointInPolygon(candidate, polygon) && !holes.some((h) => pointInPolygon(candidate, h))) {
          return candidate;
        }
      }
    }
  }
  return polygonCentroid(polygon);
}

function removeCollinearVertices(ring) {
  if (ring.length <= 3) return ring;
  let pts = [...ring];
  let changed = true;
  while (changed && pts.length > 3) {
    changed = false;
    const next = [];
    const n = pts.length;
    for (let i = 0; i < n; i += 1) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const nxt = pts[(i + 1) % n];
      const v1x = curr.x - prev.x;
      const v1y = curr.y - prev.y;
      const v2x = nxt.x - curr.x;
      const v2y = nxt.y - curr.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-5 || l2 < 1e-5) {
        changed = true;
        continue;
      }
      const cross = Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2);
      const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
      if (cross < 1e-3 && dot > 0) {
        changed = true;
        continue;
      }
      next.push(curr);
    }
    pts = next;
  }
  return pts;
}

/**
 * Dynamic planar half-edge room loop detection.
 * - Splits crossing/T-junction/collinear overlapping walls
 * - Deduplicates vertices within EPS = 0.02m
 * - Iteratively prunes degree-1 spurs & bridge edges
 * - Traces minimal half-edge cycles per connected component
 * - Filters out unbounded outer cycles and slivers < 0.25 m²
 * - Assigns interior courtyard/island holes and subtracts hole areas
 * - Matches metadata from floor.rooms via point-in-room + centroid fallback
 */
export function detectRooms(walls = [], roomMeta = []) {
  const validWalls = walls.filter((w) => w?.a && w?.b && wallLength(w) >= MIN_WALL_LENGTH);
  if (validWalls.length < 3) return [];

  // Step 1: Collect & cluster endpoints within EPS
  const rawPoints = [];
  for (const w of validWalls) {
    rawPoints.push({ x: w.a.x, y: w.a.y });
    rawPoints.push({ x: w.b.x, y: w.b.y });
  }

  function clusterPoints(points, eps = EPS) {
    const clusters = [];
    for (const pt of points) {
      let matched = null;
      for (const c of clusters) {
        if (Math.hypot(pt.x - c.x, pt.y - c.y) <= eps) {
          matched = c;
          break;
        }
      }
      if (matched) {
        matched.count += 1;
        matched.sumX += pt.x;
        matched.sumY += pt.y;
        matched.x = matched.sumX / matched.count;
        matched.y = matched.sumY / matched.count;
      } else {
        clusters.push({ x: pt.x, y: pt.y, sumX: pt.x, sumY: pt.y, count: 1 });
      }
    }
    return clusters.map((c) => ({ x: round4(c.x), y: round4(c.y) }));
  }

  const initialNodes = clusterPoints(rawPoints, EPS);

  function snapToNodes(pt, nodes, eps = EPS) {
    for (const n of nodes) {
      if (Math.hypot(pt.x - n.x, pt.y - n.y) <= eps) return n;
    }
    return pt;
  }

  // Step 2: Build base segments and compute all split parameters (T-junctions, crossings, collinear endpoints)
  const segments = validWalls.map((w) => ({
    wallId: w.id,
    a: snapToNodes(w.a, initialNodes),
    b: snapToNodes(w.b, initialNodes),
    ts: [0, 1],
  })).filter((s) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) >= MIN_WALL_LENGTH);

  for (let i = 0; i < segments.length; i += 1) {
    const si = segments[i];
    const dxi = si.b.x - si.a.x;
    const dyi = si.b.y - si.a.y;
    const leni = Math.hypot(dxi, dyi);

    for (let j = i + 1; j < segments.length; j += 1) {
      const sj = segments[j];
      const dxj = sj.b.x - sj.a.x;
      const dyj = sj.b.y - sj.a.y;
      const lenj = Math.hypot(dxj, dyj);
      const denom = dxi * dyj - dyi * dxj;

      if (Math.abs(denom) > 1e-6 * leni * lenj) {
        const qpx = sj.a.x - si.a.x;
        const qpy = sj.a.y - si.a.y;
        const ti = (qpx * dyj - qpy * dxj) / denom;
        const tj = (qpx * dyi - qpy * dxi) / denom;
        const tolI = EPS / leni;
        const tolJ = EPS / lenj;
        if (ti >= -tolI && ti <= 1 + tolI && tj >= -tolJ && tj <= 1 + tolJ) {
          const cti = Math.max(0, Math.min(1, ti));
          const ctj = Math.max(0, Math.min(1, tj));
          if (cti > tolI && cti < 1 - tolI) si.ts.push(cti);
          if (ctj > tolJ && ctj < 1 - tolJ) sj.ts.push(ctj);
        }
      } else {
        // Collinear or parallel: project endpoints onto each other if within EPS
        for (const pt of [sj.a, sj.b]) {
          const proj = projectPointOnSegment(pt, si.a, si.b);
          if (proj.dist <= EPS && proj.t > EPS / leni && proj.t < 1 - EPS / leni) {
            si.ts.push(proj.t);
          }
        }
        for (const pt of [si.a, si.b]) {
          const proj = projectPointOnSegment(pt, sj.a, sj.b);
          if (proj.dist <= EPS && proj.t > EPS / lenj && proj.t < 1 - EPS / lenj) {
            sj.ts.push(proj.t);
          }
        }
      }
    }

    // Also split against any vertex lying strictly inside segment i
    for (const node of initialNodes) {
      const proj = projectPointOnSegment(node, si.a, si.b);
      if (proj.dist <= EPS && proj.t > EPS / leni && proj.t < 1 - EPS / leni) {
        si.ts.push(proj.t);
      }
    }
  }

  // Step 3: Split segments and build merged planar vertex/edge graph
  const splitPieces = [];
  const allSplitPoints = [];
  for (const seg of segments) {
    const sortedTs = [...seg.ts].sort((a, b) => a - b);
    const dedupTs = [sortedTs[0]];
    const segLen = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
    for (let k = 1; k < sortedTs.length; k += 1) {
      if ((sortedTs[k] - dedupTs[dedupTs.length - 1]) * segLen > EPS) {
        dedupTs.push(sortedTs[k]);
      }
    }
    if (dedupTs[dedupTs.length - 1] < 1 - EPS / segLen) {
      dedupTs[dedupTs.length - 1] = 1;
    }

    for (let k = 0; k < dedupTs.length - 1; k += 1) {
      const t0 = dedupTs[k];
      const t1 = dedupTs[k + 1];
      const p0 = {
        x: seg.a.x + (seg.b.x - seg.a.x) * t0,
        y: seg.a.y + (seg.b.y - seg.a.y) * t0,
      };
      const p1 = {
        x: seg.a.x + (seg.b.x - seg.a.x) * t1,
        y: seg.a.y + (seg.b.y - seg.a.y) * t1,
      };
      if (Math.hypot(p1.x - p0.x, p1.y - p0.y) >= MIN_WALL_LENGTH * 0.5) {
        splitPieces.push({ wallId: seg.wallId, a: p0, b: p1 });
        allSplitPoints.push(p0, p1);
      }
    }
  }

  const vertices = clusterPoints(allSplitPoints, EPS);

  function findVertexIndex(pt) {
    let bestIdx = -1;
    let bestD = Infinity;
    for (let i = 0; i < vertices.length; i += 1) {
      const d = Math.hypot(pt.x - vertices[i].x, pt.y - vertices[i].y);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  const edgeMap = new Map();
  for (const piece of splitPieces) {
    const u = findVertexIndex(piece.a);
    const v = findVertexIndex(piece.b);
    if (u < 0 || v < 0 || u === v) continue;
    const minV = Math.min(u, v);
    const maxV = Math.max(u, v);
    const key = `${minV}:${maxV}`;
    if (!edgeMap.has(key)) {
      edgeMap.set(key, { u: minV, v: maxV, wallIds: new Set([piece.wallId]) });
    } else {
      edgeMap.get(key).wallIds.add(piece.wallId);
    }
  }

  // Step 4: Iteratively prune degree-1 spurs and bridge edges (Tarjan's algorithm)
  let activeEdges = Array.from(edgeMap.values());

  function pruneDegreeOne(edges) {
    let list = edges;
    let changed = true;
    while (changed) {
      changed = false;
      const deg = new Map();
      for (const e of list) {
        deg.set(e.u, (deg.get(e.u) || 0) + 1);
        deg.set(e.v, (deg.get(e.v) || 0) + 1);
      }
      const next = list.filter((e) => deg.get(e.u) >= 2 && deg.get(e.v) >= 2);
      if (next.length !== list.length) {
        list = next;
        changed = true;
      }
    }
    return list;
  }

  function removeBridges(edges) {
    if (edges.length === 0) return edges;
    const adj = new Map();
    for (let i = 0; i < edges.length; i += 1) {
      const { u, v } = edges[i];
      if (!adj.has(u)) adj.set(u, []);
      if (!adj.has(v)) adj.set(v, []);
      adj.get(u).push({ to: v, edgeIdx: i });
      adj.get(v).push({ to: u, edgeIdx: i });
    }
    const tin = new Map();
    const low = new Map();
    const bridgeSet = new Set();
    let timer = 0;

    function dfs(u, parentEdgeIdx) {
      timer += 1;
      tin.set(u, timer);
      low.set(u, timer);
      for (const { to, edgeIdx } of adj.get(u) || []) {
        if (edgeIdx === parentEdgeIdx) continue;
        if (tin.has(to)) {
          low.set(u, Math.min(low.get(u), tin.get(to)));
        } else {
          dfs(to, edgeIdx);
          low.set(u, Math.min(low.get(u), low.get(to)));
          if (low.get(to) > tin.get(u)) {
            bridgeSet.add(edgeIdx);
          }
        }
      }
    }

    for (const v of adj.keys()) {
      if (!tin.has(v)) dfs(v, -1);
    }

    if (bridgeSet.size === 0) return edges;
    return edges.filter((_, idx) => !bridgeSet.has(idx));
  }

  let prevLen = -1;
  while (activeEdges.length !== prevLen) {
    prevLen = activeEdges.length;
    activeEdges = pruneDegreeOne(activeEdges);
    activeEdges = removeBridges(activeEdges);
  }
  activeEdges = pruneDegreeOne(activeEdges);

  if (activeEdges.length < 3) return [];

  // Step 5: Connected components + half-edge minimal cycle tracing
  const adjVerts = new Map();
  for (const e of activeEdges) {
    if (!adjVerts.has(e.u)) adjVerts.set(e.u, []);
    if (!adjVerts.has(e.v)) adjVerts.set(e.v, []);
    adjVerts.get(e.u).push(e.v);
    adjVerts.get(e.v).push(e.u);
  }

  const compOfVertex = new Map();
  let compCount = 0;
  for (const startV of adjVerts.keys()) {
    if (compOfVertex.has(startV)) continue;
    const queue = [startV];
    compOfVertex.set(startV, compCount);
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nxt of adjVerts.get(cur) || []) {
        if (!compOfVertex.has(nxt)) {
          compOfVertex.set(nxt, compCount);
          queue.push(nxt);
        }
      }
    }
    compCount += 1;
  }

  // Build directed half-edges sorted by outgoing angle at each vertex
  const halfEdges = [];
  const outgoing = new Map();
  for (const e of activeEdges) {
    const compId = compOfVertex.get(e.u);
    const pu = vertices[e.u];
    const pv = vertices[e.v];
    const he1 = {
      id: halfEdges.length,
      from: e.u,
      to: e.v,
      angle: Math.atan2(pv.y - pu.y, pv.x - pu.x),
      twinId: halfEdges.length + 1,
      wallIds: e.wallIds,
      compId,
    };
    const he2 = {
      id: halfEdges.length + 1,
      from: e.v,
      to: e.u,
      angle: Math.atan2(pu.y - pv.y, pu.x - pv.x),
      twinId: halfEdges.length,
      wallIds: e.wallIds,
      compId,
    };
    halfEdges.push(he1, he2);
    if (!outgoing.has(e.u)) outgoing.set(e.u, []);
    if (!outgoing.has(e.v)) outgoing.set(e.v, []);
    outgoing.get(e.u).push(he1);
    outgoing.get(e.v).push(he2);
  }

  const outIndexById = new Map();
  for (const [, list] of outgoing.entries()) {
    list.sort((a, b) => a.angle - b.angle);
    list.forEach((he, idx) => outIndexById.set(he.id, idx));
  }

  const visited = new Uint8Array(halfEdges.length);
  const cyclesByComp = new Map();

  for (const startHe of halfEdges) {
    if (visited[startHe.id]) continue;
    const cycleHalfEdges = [];
    let curr = startHe;
    let guard = 0;
    const maxSteps = halfEdges.length + 2;

    while (!visited[curr.id] && guard < maxSteps) {
      visited[curr.id] = 1;
      cycleHalfEdges.push(curr);
      const twin = halfEdges[curr.twinId];
      const outList = outgoing.get(curr.to);
      const twinIdx = outIndexById.get(twin.id);
      const nextIdx = (twinIdx - 1 + outList.length) % outList.length;
      curr = outList[nextIdx];
      guard += 1;
      if (curr.id === startHe.id) break;
    }

    if (curr.id !== startHe.id || cycleHalfEdges.length < 3) continue;

    const rawRing = cycleHalfEdges.map((he) => vertices[he.from]);
    const signedArea = polygonSignedArea(rawRing);
    const compId = startHe.compId;
    if (!cyclesByComp.has(compId)) cyclesByComp.set(compId, []);

    const wallIdSet = new Set();
    for (const he of cycleHalfEdges) {
      for (const wid of he.wallIds) wallIdSet.add(wid);
    }

    cyclesByComp.get(compId).push({
      rawRing,
      signedArea,
      wallIds: Array.from(wallIdSet),
    });
  }

  // Step 6: Per connected component, exclude the unbounded outer cycle & drop slivers < 0.25 m²
  const candidateRooms = [];
  for (const [, cycles] of cyclesByComp.entries()) {
    let outerIdx = -1;
    let minSignedArea = 0;
    cycles.forEach((c, idx) => {
      if (c.signedArea < minSignedArea) {
        minSignedArea = c.signedArea;
        outerIdx = idx;
      }
    });

    cycles.forEach((c, idx) => {
      if (idx === outerIdx) return;
      if (c.signedArea < MIN_ROOM_AREA) return;

      const polygon = removeCollinearVertices(c.rawRing);
      if (polygon.length < 3) return;
      const rawArea = polygonSignedArea(polygon);
      if (rawArea < MIN_ROOM_AREA) return;

      candidateRooms.push({
        polygon,
        holes: [],
        holeWallIds: [],
        rawArea,
        area: rawArea,
        perimeter: polygonPerimeter(polygon),
        centroid: polygonCentroid(polygon),
        bounds: polygonBounds(polygon),
        wallIds: c.wallIds,
      });
    });
  }

  if (candidateRooms.length === 0) return [];

  // Step 7: Nest interior islands / courtyards as holes on immediate enclosing parent room
  candidateRooms.sort((a, b) => b.rawArea - a.rawArea);
  for (let i = 0; i < candidateRooms.length; i += 1) {
    const inner = candidateRooms[i];
    const samplePt = getScanlineInteriorPoint(inner.polygon);
    let immediateParent = null;

    // candidateRooms is sorted largest -> smallest, so the last enclosing room before i is the tightest parent
    for (let j = 0; j < i; j += 1) {
      const outer = candidateRooms[j];
      if (outer.rawArea <= inner.rawArea) continue;
      if (
        samplePt.x >= outer.bounds.minX
        && samplePt.x <= outer.bounds.maxX
        && samplePt.y >= outer.bounds.minY
        && samplePt.y <= outer.bounds.maxY
        && pointInPolygon(samplePt, outer.polygon)
      ) {
        immediateParent = outer;
      }
    }

    if (immediateParent) {
      immediateParent.holes.push(inner.polygon);
      immediateParent.area = Math.max(0, immediateParent.area - inner.rawArea);
      immediateParent.perimeter += polygonPerimeter(inner.polygon);
      for (const wid of inner.wallIds) {
        if (!immediateParent.holeWallIds.includes(wid)) {
          immediateParent.holeWallIds.push(wid);
        }
      }
    }
  }

  // Filter out any room whose net area after hole subtraction dropped below threshold
  const validRooms = candidateRooms.filter((r) => r.area >= MIN_ROOM_AREA);

  // Step 8: Match floor.rooms metadata via pointInRoom + nearest-centroid fallback
  const matchedMetaIndices = new Set();
  const roomMetaAssignments = new Array(validRooms.length).fill(null);

  // Pass 1: Exact point-in-room containment
  for (let rIdx = 0; rIdx < validRooms.length; rIdx += 1) {
    const room = validRooms[rIdx];
    let bestMetaIdx = -1;
    let bestDist = Infinity;
    for (let mIdx = 0; mIdx < roomMeta.length; mIdx += 1) {
      if (matchedMetaIndices.has(mIdx)) continue;
      const meta = roomMeta[mIdx];
      if (!meta?.anchor) continue;
      if (pointInRoom(meta.anchor, room)) {
        const d = Math.hypot(meta.anchor.x - room.centroid.x, meta.anchor.y - room.centroid.y);
        if (d < bestDist) {
          bestDist = d;
          bestMetaIdx = mIdx;
        }
      }
    }
    if (bestMetaIdx >= 0) {
      matchedMetaIndices.add(bestMetaIdx);
      roomMetaAssignments[rIdx] = roomMeta[bestMetaIdx];
    }
  }

  // Pass 2: Nearest-centroid fallback (bounded distance so deleted room metadata doesn't hijack faraway new rooms)
  const unmatchedPairs = [];
  for (let rIdx = 0; rIdx < validRooms.length; rIdx += 1) {
    if (roomMetaAssignments[rIdx]) continue;
    const room = validRooms[rIdx];
    const maxDist = Math.max(2.5, Math.hypot(room.bounds.width, room.bounds.height) * 0.75);
    for (let mIdx = 0; mIdx < roomMeta.length; mIdx += 1) {
      if (matchedMetaIndices.has(mIdx)) continue;
      const meta = roomMeta[mIdx];
      if (!meta?.anchor) continue;
      const d = Math.hypot(meta.anchor.x - room.centroid.x, meta.anchor.y - room.centroid.y);
      if (d <= maxDist) {
        unmatchedPairs.push({ rIdx, mIdx, d });
      }
    }
  }
  unmatchedPairs.sort((a, b) => a.d - b.d);
  for (const pair of unmatchedPairs) {
    if (roomMetaAssignments[pair.rIdx] || matchedMetaIndices.has(pair.mIdx)) continue;
    matchedMetaIndices.add(pair.mIdx);
    roomMetaAssignments[pair.rIdx] = roomMeta[pair.mIdx];
  }

  // Assemble final detected rooms
  const usedIds = new Set();
  return validRooms.map((r, index) => {
    const meta = roomMetaAssignments[index];
    const interiorPoint = pointInRoom(r.centroid, r)
      ? r.centroid
      : getScanlineInteriorPoint(r.polygon, r.holes);

    let id = meta?.id;
    if (!id || usedIds.has(id)) {
      const base = `room-${Math.round(interiorPoint.x * 100)}-${Math.round(interiorPoint.y * 100)}`;
      id = usedIds.has(base) ? `${base}-${index + 1}` : base;
    }
    usedIds.add(id);

    return {
      id,
      name: meta?.name || `Room ${index + 1}`,
      category: meta?.category || 'other',
      floorMaterial: meta?.floorMaterial || 'oak',
      tint: meta?.tint || '',
      anchor: meta?.anchor || interiorPoint,
      interiorPoint,
      polygon: r.polygon.map((p) => ({ x: round4(p.x), y: round4(p.y) })),
      holes: r.holes.map((h) => h.map((p) => ({ x: round4(p.x), y: round4(p.y) }))),
      area: round4(r.area),
      rawArea: round4(r.rawArea),
      perimeter: round4(r.perimeter),
      centroid: interiorPoint,
      geometricCentroid: r.centroid,
      bounds: r.bounds,
      wallIds: r.wallIds,
    };
  });
}

/**
 * Determine room-side colors for a wall:
 * - leftNormal (-Z local) = (dy/len, -dx/len)
 * - rightNormal (+Z local) = (-dy/len, dx/len)
 * Probes `thickness / 2 + 0.05m` from wall midpoint against detectedRooms.
 */
export function getWallRoomSideColors(wall, detectedRooms = []) {
  const interiorColor = wall.color || '#F4F1EA';
  const exteriorColor = wall.exteriorColor || '#E5E0D5';
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len = Math.hypot(dx, dy);
  if (len < GEOM_EPS) {
    return {
      leftColor: interiorColor,
      rightColor: exteriorColor,
      negZColor: interiorColor,
      posZColor: exteriorColor,
      leftInRoom: false,
      rightInRoom: false,
    };
  }

  const probeDist = (wall.thickness ?? 0.18) * 0.5 + 0.05;
  const midX = (wall.a.x + wall.b.x) * 0.5;
  const midY = (wall.a.y + wall.b.y) * 0.5;

  // Local -Z is leftNormal; local +Z is rightNormal
  const leftProbe = {
    x: midX + (dy / len) * probeDist,
    y: midY - (dx / len) * probeDist,
  };
  const rightProbe = {
    x: midX - (dy / len) * probeDist,
    y: midY + (dx / len) * probeDist,
  };

  const leftInRoom = detectedRooms.some((room) => pointInRoom(leftProbe, room));
  const rightInRoom = detectedRooms.some((room) => pointInRoom(rightProbe, room));

  let leftColor = interiorColor;
  let rightColor = exteriorColor;

  if (leftInRoom && rightInRoom) {
    leftColor = interiorColor;
    rightColor = interiorColor;
  } else if (leftInRoom && !rightInRoom) {
    leftColor = interiorColor;
    rightColor = exteriorColor;
  } else if (!leftInRoom && rightInRoom) {
    leftColor = exteriorColor;
    rightColor = interiorColor;
  }

  return {
    leftColor,
    rightColor,
    negZColor: leftColor,
    posZColor: rightColor,
    leftInRoom,
    rightInRoom,
  };
}

export function clampOpeningOffset(wallLen, openingWidth, rawOffset) {
  if (!Number.isFinite(wallLen) || wallLen <= 0.1) {
    return { width: Math.max(0.05, round4(wallLen || 0.05)), offset: round4((wallLen || 0.05) * 0.5) };
  }
  const maxWidth = Math.max(0.2, wallLen - 0.1);
  const width = round4(Math.max(0.2, Math.min(maxWidth, Number.isFinite(openingWidth) ? openingWidth : 0.9)));
  const minOffset = width * 0.5 + 0.05;
  const maxOffset = Math.max(minOffset, wallLen - width * 0.5 - 0.05);
  const raw = Number.isFinite(rawOffset) ? rawOffset : wallLen * 0.5;
  const offset = round4(Math.max(minOffset, Math.min(maxOffset, raw)));
  return { width, offset };
}

export function findNearestWallForOpening(floor, pt, openingWidth = 0.9, maxDist = Infinity) {
  if (!floor?.walls || !pt) return null;
  let best = null;
  let bestDist = maxDist;

  for (const wall of floor.walls) {
    const len = wallLength(wall);
    if (len < openingWidth + 0.1) continue;
    const proj = projectPointOnSegment(pt, wall.a, wall.b);
    if (proj.dist <= bestDist) {
      bestDist = proj.dist;
      const rawOffset = proj.t * len;
      const { width, offset } = clampOpeningOffset(len, openingWidth, rawOffset);
      best = {
        wall,
        wallId: wall.id,
        offset,
        width,
        dist: proj.dist,
        point: proj.point,
      };
    }
  }

  return best;
}

/**
 * Computes non-overlapping wall segments around openings along a wall.
 * Emits solid [cursor, start] (y: [0, wallHeight]),
 * sill [start, end] (y: [0, sillHeight] when sillHeight > 0.01),
 * and lintel [start, end] (y: [sillHeight + height, wallHeight] when < wallHeight - 0.01).
 */
export function computeWallSegments(wallLen, wallHeight, openings = []) {
  if (!Number.isFinite(wallLen) || wallLen <= 0.01 || !Number.isFinite(wallHeight) || wallHeight <= 0.01) {
    return [];
  }

  const intervals = [];
  for (const op of openings) {
    const rawStart = (op.offset ?? 0) - (op.width ?? 0) * 0.5;
    const rawEnd = (op.offset ?? 0) + (op.width ?? 0) * 0.5;
    const start = Math.max(0, Math.min(wallLen, rawStart));
    const end = Math.max(0, Math.min(wallLen, rawEnd));
    if (end - start <= 0.01) continue;

    const sillHeight = Math.max(0, Math.min(wallHeight, op.sillHeight ?? 0));
    const opHeight = Math.max(0.05, Math.min(wallHeight - sillHeight, op.height ?? wallHeight));
    intervals.push({
      id: op.id || '',
      start,
      end,
      sillHeight,
      lintelBottom: sillHeight + opHeight,
    });
  }

  intervals.sort((a, b) => a.start - b.start || a.end - b.end);

  const segments = [];
  let cursor = 0;

  const pushSeg = (kind, xStart, xEnd, yBottom, yTop, openingId = undefined) => {
    const w = round4(xEnd - xStart);
    const h = round4(yTop - yBottom);
    if (w <= 0.005 || h <= 0.005) return;
    segments.push({
      kind,
      xStart: round4(xStart),
      xEnd: round4(xEnd),
      yBottom: round4(yBottom),
      yTop: round4(yTop),
      xCenter: round4((xStart + xEnd) * 0.5),
      yCenter: round4((yBottom + yTop) * 0.5),
      width: w,
      height: h,
      ...(openingId ? { openingId } : {}),
    });
  };

  for (const item of intervals) {
    const s = Math.max(cursor, item.start);
    if (item.end <= s + 0.005) continue; // completely overlapped by earlier opening

    if (s > cursor + 0.005) {
      pushSeg('solid', cursor, s, 0, wallHeight);
    }

    if (item.sillHeight > 0.01) {
      pushSeg('sill', s, item.end, 0, item.sillHeight, item.id);
    }
    if (item.lintelBottom < wallHeight - 0.01) {
      pushSeg('lintel', s, item.end, item.lintelBottom, wallHeight, item.id);
    }

    cursor = item.end;
  }

  if (cursor < wallLen - 0.005) {
    pushSeg('solid', cursor, wallLen, 0, wallHeight);
  }

  return segments;
}

/**
 * Computes 2D solid wall pier intervals along [0, len] with hosted openings cleanly carved out.
 */
export function computeWallPierSegments(len, openings = []) {
  if (!openings || openings.length === 0) {
    return [{ start: 0, end: len }];
  }
  const cuts = openings
    .map((op) => ({
      start: Math.max(0, (op.offset ?? len * 0.5) - (op.width ?? 0.9) * 0.5),
      end: Math.min(len, (op.offset ?? len * 0.5) + (op.width ?? 0.9) * 0.5),
    }))
    .filter((c) => c.end > c.start + 0.01)
    .sort((a, b) => a.start - b.start);

  const merged = [];
  for (const c of cuts) {
    if (merged.length === 0 || c.start > merged[merged.length - 1].end) {
      merged.push({ ...c });
    } else {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, c.end);
    }
  }

  const piers = [];
  let cursor = 0;
  for (const c of merged) {
    if (c.start - cursor > 0.01) {
      piers.push({ start: cursor, end: c.start });
    }
    cursor = Math.max(cursor, c.end);
  }
  if (len - cursor > 0.01) {
    piers.push({ start: cursor, end: len });
  }
  return piers;
}
