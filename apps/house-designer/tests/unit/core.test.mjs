import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FORMAT,
  MAX_WALL_HEIGHT,
  MAX_WALL_THICKNESS,
  MIN_WALL_HEIGHT,
  MIN_WALL_THICKNESS,
  VERSION,
  convertDisplayToMeters,
  createBlankPlan,
  formatArea,
  formatLength,
  metersToDisplay,
  normalizePlan,
  parseImportedPlan,
  recomputeFloorElevations,
  serializePlan,
} from '../../src/core/schema.js';

import {
  clampOpeningOffset,
  computeWallSegments,
  detectRooms,
  findNearestWallForOpening,
  getWallRoomSideColors,
  wallLength,
} from '../../src/core/geometry.js';

import {
  addFloor,
  addFurniture,
  addOpening,
  addRoomRect,
  addWall,
  copyExteriorWallsFromFloor,
  deleteFurniture,
  deleteOpening,
  deleteRoomWalls,
  deleteWall,
  moveFurniture,
  moveOpening,
  moveWallEndpoint,
  moveWallSegment,
  removeFloor,
  resizeWallLength,
  setActiveFloor,
  splitWallAtPoint,
  updateFurniture,
  updateOpening,
  updateRoomMeta,
  updateSettings,
  updateWall,
} from '../../src/core/mutations.js';

import {
  DOOR_STYLES,
  FLOOR_MATERIALS,
  FURNITURE_CATALOG,
  ROOM_CATEGORIES,
  WINDOW_STYLES,
  getCatalogItem,
} from '../../src/core/catalog.js';

import {
  STARTER_TEMPLATES,
  createTemplatePlan,
} from '../../src/core/templates.js';

import {
  STAIR_TYPES,
  getStairCutoutSpec,
  getStairMetrics,
  getStairRise,
  isCutoutInsideRoom,
  sampleStairElevation,
} from '../../src/core/stairs.js';

import {
  buildWalkColliders,
  evaluateWalkElevation,
  findWalkSpawn,
  resolveWalkCollision,
} from '../../src/three/walkController.js';

test('schema: createBlankPlan and normalizePlan enforce bounds, degenerate wall removal, opening clamping, and floor elevations', () => {
  const blank = createBlankPlan({ name: 'Test Plan' });
  assert.equal(blank.format, FORMAT);
  assert.equal(blank.version, VERSION);
  assert.equal(blank.floors.length, 1);
  assert.equal(blank.settings.activeFloorId, blank.floors[0].id);

  const normalized = normalizePlan({
    format: FORMAT,
    version: VERSION,
    name: '  Clamped Plan  ',
    settings: {
      unit: 'ft',
      gridSize: 10, // clamped to 2.0
      wallHeight: 99, // clamped to MAX_WALL_HEIGHT (6.0)
      wallThickness: 0.001, // clamped to MIN_WALL_THICKNESS (0.06)
      activeFloorId: 'non-existent',
    },
    floors: [
      {
        id: 'f1',
        name: 'Ground',
        height: 1.0, // clamped to MIN_WALL_HEIGHT (1.8)
        slabThickness: 0.25,
        walls: [
          { id: 'w-good', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, thickness: 5, height: 20 },
          { id: 'w-degen', a: { x: 1, y: 1 }, b: { x: 1.02, y: 1.01 } }, // < 0.05m stripped
          { id: 'w-short', a: { x: 0, y: 0 }, b: { x: 0, y: 0.2 } }, // valid wall, < 0.35m for opening
        ],
        openings: [
          { id: 'op-clamped', wallId: 'w-good', kind: 'door', style: 'single-door', offset: 99, width: 1.0, height: 10 },
          { id: 'op-orphan', wallId: 'missing-wall', kind: 'window', offset: 1, width: 1.0 },
          { id: 'op-short', wallId: 'w-short', kind: 'door', offset: 0.1, width: 0.5 },
        ],
        furniture: [
          { id: 'furn-1', type: 'sofa-3seat', x: 2, y: 2, rotation: -90, width: 100, height: 99 },
          { id: 'furn-bad', type: 'sofa-3seat', x: NaN, y: 2 },
        ],
      },
      {
        id: 'f2',
        name: 'Upper',
        height: 3.0,
        slabThickness: 0.2,
        walls: [],
      },
    ],
  });

  assert.equal(normalized.name, 'Clamped Plan');
  assert.equal(normalized.settings.unit, 'ft');
  assert.equal(normalized.settings.gridSize, 2.0);
  assert.equal(normalized.settings.wallHeight, MAX_WALL_HEIGHT);
  assert.equal(normalized.settings.wallThickness, MIN_WALL_THICKNESS);
  assert.equal(normalized.settings.activeFloorId, 'f1');

  const f1 = normalized.floors[0];
  const f2 = normalized.floors[1];
  assert.equal(f1.height, MIN_WALL_HEIGHT);
  assert.equal(f1.elevation, 0);
  assert.equal(f2.elevation, MIN_WALL_HEIGHT + f2.slabThickness);

  // Degenerate wall removed
  assert.equal(f1.walls.length, 2);
  assert.equal(f1.walls.some((w) => w.id === 'w-degen'), false);
  const wGood = f1.walls.find((w) => w.id === 'w-good');
  assert.equal(wGood.thickness, MAX_WALL_THICKNESS);
  assert.equal(wGood.height, MAX_WALL_HEIGHT);

  // Only valid opening remains and is clamped to wall bounds
  assert.equal(f1.openings.length, 1);
  assert.equal(f1.openings[0].id, 'op-clamped');
  assert.ok(f1.openings[0].offset <= 4 - 0.5 - 0.05 + 1e-4);
  assert.equal(f1.openings[0].sillHeight, 0);

  // Furniture normalization
  assert.equal(f1.furniture.length, 1);
  assert.equal(f1.furniture[0].rotation, 270);
  assert.equal(f1.furniture[0].width, 20);
  assert.equal(f1.furniture[0].height, 6);
});

test('schema: recomputeFloorElevations, serializePlan, parseImportedPlan error handling, and unit formatting', () => {
  const floors = recomputeFloorElevations([
    { id: 'a', height: 3.0, slabThickness: 0.2 },
    { id: 'b', height: 2.6, slabThickness: 0.25 },
    { id: 'c', height: 2.5, slabThickness: 0.15 },
  ]);
  assert.equal(floors[0].elevation, 0);
  assert.equal(floors[1].elevation, 3.25);
  assert.equal(floors[2].elevation, 6.0);

  const plan = createBlankPlan({ name: 'Roundtrip' });
  const json = serializePlan(plan);
  const reparsed = parseImportedPlan(json);
  assert.equal(reparsed.name, 'Roundtrip');
  assert.equal(reparsed.format, FORMAT);

  assert.throws(() => parseImportedPlan(''), /empty/i);
  assert.throws(() => parseImportedPlan('{bad json'), /invalid json/i);
  assert.throws(() => parseImportedPlan('[]'), /expected a plan object/i);
  assert.throws(() => parseImportedPlan(JSON.stringify({ format: 'house.json', version: 1, floors: [{}] })), /unsupported file format/i);
  assert.throws(() => parseImportedPlan(JSON.stringify({ format: FORMAT, version: 99, floors: [{}] })), /unsupported plan version/i);
  assert.throws(() => parseImportedPlan(JSON.stringify({ format: FORMAT, version: VERSION, floors: [] })), /at least one floor/i);

  // Unit conversions & formatting
  assert.ok(Math.abs(metersToDisplay(3.048, 'ft') - 10) < 1e-6);
  assert.ok(Math.abs(convertDisplayToMeters(10, 'ft') - 3.048) < 1e-6);
  assert.equal(metersToDisplay(4.5, 'm'), 4.5);
  assert.equal(convertDisplayToMeters(4.5, 'm'), 4.5);

  assert.equal(formatLength(3.5, 'm'), '3.50 m');
  assert.equal(formatLength(0.3048 * 5 + 0.0254 * 6, 'ft'), `5'-6"`);
  assert.equal(formatArea(25, 'm'), '25.0 m²');
  assert.ok(formatArea(10, 'ft').endsWith('ft²'));
});

test('geometry: detectRooms handles closed rooms, degree-1 spur pruning, multi-component structures, courtyard holes, and anchor preservation', () => {
  // 1. Simple room with a dead-end spur wall inside and a bridge edge
  const wallsWithSpur = [
    { id: 'w1', a: { x: 0, y: 0 }, b: { x: 6, y: 0 } },
    { id: 'w2', a: { x: 6, y: 0 }, b: { x: 6, y: 4 } },
    { id: 'w3', a: { x: 6, y: 4 }, b: { x: 0, y: 4 } },
    { id: 'w4', a: { x: 0, y: 4 }, b: { x: 0, y: 0 } },
    // Dead-end peninsula spur
    { id: 'w-spur', a: { x: 3, y: 0 }, b: { x: 3, y: 2 } },
    { id: 'w-spur2', a: { x: 3, y: 2 }, b: { x: 4, y: 2 } },
  ];
  const rooms1 = detectRooms(wallsWithSpur, [
    { id: 'r-main', name: 'Main Studio', category: 'living', floorMaterial: 'oak', anchor: { x: 1.5, y: 2 } },
  ]);
  assert.equal(rooms1.length, 1);
  assert.equal(rooms1[0].id, 'r-main');
  assert.equal(rooms1[0].name, 'Main Studio');
  assert.ok(Math.abs(rooms1[0].area - 24) < 1e-4);

  // 2. Multi-component disconnected structures (two separate pavilions)
  const twoPavilions = [
    // 4x3 = 12 m²
    { id: 'p1-1', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } },
    { id: 'p1-2', a: { x: 4, y: 0 }, b: { x: 4, y: 3 } },
    { id: 'p1-3', a: { x: 4, y: 3 }, b: { x: 0, y: 3 } },
    { id: 'p1-4', a: { x: 0, y: 3 }, b: { x: 0, y: 0 } },
    // 3x2 = 6 m² disconnected at x=10..13
    { id: 'p2-1', a: { x: 10, y: 0 }, b: { x: 13, y: 0 } },
    { id: 'p2-2', a: { x: 13, y: 0 }, b: { x: 13, y: 2 } },
    { id: 'p2-3', a: { x: 13, y: 2 }, b: { x: 10, y: 2 } },
    { id: 'p2-4', a: { x: 10, y: 2 }, b: { x: 10, y: 0 } },
  ];
  const roomsMulti = detectRooms(twoPavilions, []);
  assert.equal(roomsMulti.length, 2);
  const areasMulti = roomsMulti.map((r) => r.area).sort((a, b) => a - b);
  assert.deepEqual(areasMulti, [6, 12]);

  // 3. Nested courtyard / island hole inside outer ring
  const courtyardWalls = [
    // Outer 10x10 = 100 m²
    { id: 'o1', a: { x: 0, y: 0 }, b: { x: 10, y: 0 } },
    { id: 'o2', a: { x: 10, y: 0 }, b: { x: 10, y: 10 } },
    { id: 'o3', a: { x: 10, y: 10 }, b: { x: 0, y: 10 } },
    { id: 'o4', a: { x: 0, y: 10 }, b: { x: 0, y: 0 } },
    // Inner courtyard 4x4 = 16 m² at (3..7, 3..7)
    { id: 'i1', a: { x: 3, y: 3 }, b: { x: 7, y: 3 } },
    { id: 'i2', a: { x: 7, y: 3 }, b: { x: 7, y: 7 } },
    { id: 'i3', a: { x: 7, y: 7 }, b: { x: 3, y: 7 } },
    { id: 'i4', a: { x: 3, y: 7 }, b: { x: 3, y: 3 } },
  ];
  const roomsCourtyard = detectRooms(courtyardWalls, [
    { id: 'ring', name: 'Gallery Ring', category: 'hallway', floorMaterial: 'terrazzo', anchor: { x: 1.5, y: 1.5 } },
    { id: 'court', name: 'Courtyard', category: 'outdoor', floorMaterial: 'deck', anchor: { x: 5, y: 5 } },
  ]);
  assert.equal(roomsCourtyard.length, 2);
  const ringRoom = roomsCourtyard.find((r) => r.id === 'ring');
  const courtRoom = roomsCourtyard.find((r) => r.id === 'court');
  assert.equal(ringRoom.holes.length, 1);
  assert.equal(ringRoom.rawArea, 100);
  assert.equal(ringRoom.area, 84);
  assert.equal(courtRoom.area, 16);

  // 4. Metadata anchor preservation across wall drag
  const movedWalls = wallsWithSpur.slice(0, 4).map((w) => {
    if (w.id === 'w2') return { ...w, a: { x: 8, y: 0 }, b: { x: 8, y: 4 } };
    if (w.id === 'w1') return { ...w, b: { x: 8, y: 0 } };
    if (w.id === 'w3') return { ...w, a: { x: 8, y: 4 } };
    return w;
  });
  const roomsAfterDrag = detectRooms(movedWalls, [
    { id: 'r-main', name: 'Renamed Living', category: 'living', floorMaterial: 'walnut', anchor: { x: 3, y: 2 } },
  ]);
  assert.equal(roomsAfterDrag.length, 1);
  assert.equal(roomsAfterDrag[0].id, 'r-main');
  assert.equal(roomsAfterDrag[0].name, 'Renamed Living');
  assert.equal(roomsAfterDrag[0].floorMaterial, 'walnut');
  assert.equal(roomsAfterDrag[0].area, 32);
});

test('geometry: getWallRoomSideColors, clampOpeningOffset, findNearestWallForOpening, computeWallSegments', () => {
  // Two adjacent rooms sharing center wall x=4
  const twoRoomWalls = [
    { id: 'top1', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
    { id: 'top2', a: { x: 4, y: 0 }, b: { x: 8, y: 0 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
    { id: 'right', a: { x: 8, y: 0 }, b: { x: 8, y: 4 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
    { id: 'bot2', a: { x: 8, y: 4 }, b: { x: 4, y: 4 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
    { id: 'bot1', a: { x: 4, y: 4 }, b: { x: 0, y: 4 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
    { id: 'left', a: { x: 0, y: 4 }, b: { x: 0, y: 0 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
    { id: 'mid', a: { x: 4, y: 0 }, b: { x: 4, y: 4 }, color: '#FFFFFF', exteriorColor: '#CCCCCC' },
  ];
  const detected = detectRooms(twoRoomWalls, []);
  assert.equal(detected.length, 2);

  // Exterior wall top1: (0,0) -> (4,0), right normal is (0, +1) into room; left normal is (0, -1) outside
  const topColors = getWallRoomSideColors(twoRoomWalls[0], detected);
  assert.equal(topColors.rightInRoom, true);
  assert.equal(topColors.leftInRoom, false);
  assert.equal(topColors.posZColor, '#FFFFFF');
  assert.equal(topColors.negZColor, '#CCCCCC');

  // Shared partition wall mid: both sides inside rooms
  const midColors = getWallRoomSideColors(twoRoomWalls[6], detected);
  assert.equal(midColors.leftInRoom, true);
  assert.equal(midColors.rightInRoom, true);
  assert.equal(midColors.negZColor, '#FFFFFF');
  assert.equal(midColors.posZColor, '#FFFFFF');

  // clampOpeningOffset
  const clamped = clampOpeningOffset(3.0, 1.0, 0.0);
  assert.equal(clamped.width, 1.0);
  assert.equal(clamped.offset, 0.55);
  const clampedHi = clampOpeningOffset(3.0, 1.0, 10.0);
  assert.equal(clampedHi.offset, 2.45);
  const clampedWide = clampOpeningOffset(1.0, 2.0, 0.5);
  assert.equal(clampedWide.width, 0.9);

  // findNearestWallForOpening rejects walls shorter than openingWidth + 0.10
  const floorForOpening = {
    walls: [
      { id: 'short-w', a: { x: 0, y: 0 }, b: { x: 0.95, y: 0 } }, // len 0.95 < 0.9 + 0.1
      { id: 'long-w', a: { x: 0, y: 5 }, b: { x: 4, y: 5 } },
    ],
  };
  const nearest = findNearestWallForOpening(floorForOpening, { x: 0.5, y: 0.1 }, 0.9);
  assert.equal(nearest.wallId, 'long-w');

  // computeWallSegments emits non-overlapping solid, sill, and lintel segments
  const segs = computeWallSegments(6.0, 2.8, [
    { id: 'd1', offset: 1.5, width: 1.0, sillHeight: 0, height: 2.1 },
    { id: 'w1', offset: 4.0, width: 1.4, sillHeight: 0.9, height: 1.3 },
  ]);
  const solids = segs.filter((s) => s.kind === 'solid');
  const sills = segs.filter((s) => s.kind === 'sill');
  const lintels = segs.filter((s) => s.kind === 'lintel');
  assert.equal(solids.length, 3); // [0,1], [2, 3.3], [4.7, 6.0]
  assert.equal(sills.length, 1); // only window has sillHeight > 0.01
  assert.equal(lintels.length, 2); // both door (2.1 < 2.8) and window (2.2 < 2.8)

  // Verify no horizontal overlap among solid/opening intervals
  assert.deepEqual(
    solids.map((s) => [s.xStart, s.xEnd]),
    [[0, 1], [2, 3.3], [4.7, 6]],
  );
  assert.equal(sills[0].xStart, 3.3);
  assert.equal(sills[0].xEnd, 4.7);
  assert.equal(sills[0].yBottom, 0);
  assert.equal(sills[0].yTop, 0.9);
  assert.equal(lintels[0].yBottom, 2.1);
  assert.equal(lintels[0].yTop, 2.8);
});

test('mutations: T-junction wall splitting with opening re-parenting, addRoomRect, junction drags, resizeWallLength, delete cascades, and CRUD', () => {
  // Start with a 6x4 room
  let floor = {
    id: 'f1',
    name: 'Ground',
    elevation: 0,
    height: 2.8,
    slabThickness: 0.2,
    walls: [],
    rooms: [],
    openings: [],
    furniture: [],
  };

  floor = addRoomRect(floor, { x: 0, y: 0, width: 6, height: 4, roomName: 'Great Room', category: 'living', floorMaterial: 'oak' });
  assert.equal(floor.walls.length, 4);
  const topWall = floor.walls.find((w) => w.a.y === 0 && w.b.y === 0);
  const botWall = floor.walls.find((w) => w.a.y === 4 && w.b.y === 4);
  assert.ok(topWall && botWall);

  // Place two openings on topWall at offset 1.5 and 4.5
  floor = addOpening(floor, { id: 'op-left', wallId: topWall.id, kind: 'window', offset: 1.5, width: 1.0 });
  floor = addOpening(floor, { id: 'op-right', wallId: topWall.id, kind: 'door', offset: 4.5, width: 0.9 });
  assert.equal(floor.openings.length, 2);

  // Add partition wall from (3, 0) to (3, 4) -> T-junction splits topWall and botWall, re-parenting op-left and op-right!
  floor = addWall(floor, { a: { x: 3, y: 0 }, b: { x: 3, y: 4 } });
  assert.equal(floor.walls.length, 7); // 2 + 2 + 1 + 1 + 1
  const roomsAfterSplit = detectRooms(floor.walls, floor.rooms);
  assert.equal(roomsAfterSplit.length, 2);

  const opLeft = floor.openings.find((o) => o.id === 'op-left');
  const opRight = floor.openings.find((o) => o.id === 'op-right');
  assert.notEqual(opLeft.wallId, opRight.wallId);
  assert.ok(opLeft.offset >= 0.5 && opLeft.offset <= 2.5);
  assert.ok(opRight.offset >= 0.5 && opRight.offset <= 2.5);

  // Move wall endpoint at corner (6, 0) -> (7, 0): both connected walls at (6, 0) move together
  const rightTopSeg = floor.walls.find((w) => (w.a.x === 6 && w.a.y === 0) || (w.b.x === 6 && w.b.y === 0));
  const endKey = rightTopSeg.a.x === 6 && rightTopSeg.a.y === 0 ? 'a' : 'b';
  floor = moveWallEndpoint(floor, rightTopSeg.id, endKey, { x: 7, y: 0 });
  const wallsAt70 = floor.walls.filter((w) => (w.a.x === 7 && w.a.y === 0) || (w.b.x === 7 && w.b.y === 0));
  assert.equal(wallsAt70.length, 2);

  // Move wall segment (east wall) back so room becomes rectangular again
  const eastWall = floor.walls.find((w) => w.a.y === 0 && w.b.y === 4 && w.a.x === 7);
  assert.ok(eastWall);
  floor = moveWallSegment(floor, eastWall.id, { dx: 1, dy: 0 });
  const eastAfterMove = floor.walls.find((w) => w.id === eastWall.id);
  assert.equal(eastAfterMove.a.x, 8);
  assert.equal(eastAfterMove.b.x, 7);

  // Test resizeWallLength on a fresh 4x4 room
  let room2Floor = addRoomRect(
    { id: 'f2', name: 'F2', elevation: 0, height: 2.8, slabThickness: 0.2, walls: [], rooms: [], openings: [], furniture: [] },
    { x: 0, y: 0, width: 4, height: 4, roomName: 'Box' },
  );
  const southWall = room2Floor.walls.find((w) => w.a.y === 4 && w.b.y === 4);
  room2Floor = resizeWallLength(room2Floor, southWall.id, 6.0);
  const resizedSouth = room2Floor.walls.find((w) => w.id === southWall.id);
  assert.equal(wallLength(resizedSouth), 6.0);

  // Test deleteRoomWalls preserves shared partition wall
  let sharedFloor = { id: 'fs', name: 'FS', elevation: 0, height: 2.8, slabThickness: 0.2, walls: [], rooms: [], openings: [], furniture: [] };
  sharedFloor = addRoomRect(sharedFloor, { x: 0, y: 0, width: 4, height: 4, roomName: 'Room A' });
  sharedFloor = addRoomRect(sharedFloor, { x: 4, y: 0, width: 4, height: 4, roomName: 'Room B' });
  const detectedShared = detectRooms(sharedFloor.walls, sharedFloor.rooms);
  assert.equal(detectedShared.length, 2);
  const roomB = detectedShared.find((r) => r.name === 'Room B');
  sharedFloor = deleteRoomWalls(sharedFloor, roomB.id);
  const remainingRooms = detectRooms(sharedFloor.walls, sharedFloor.rooms);
  assert.equal(remainingRooms.length, 1);
  assert.equal(remainingRooms[0].name, 'Room A');
  assert.equal(remainingRooms[0].area, 16);

  // deleteWall cascades openings
  const firstWallId = sharedFloor.walls[0].id;
  sharedFloor = addOpening(sharedFloor, { id: 'cascade-op', wallId: firstWallId, kind: 'door', offset: 2.0 });
  assert.equal(sharedFloor.openings.length, 1);
  sharedFloor = deleteWall(sharedFloor, firstWallId);
  assert.equal(sharedFloor.openings.length, 0);

  // splitWallAtPoint
  let splitFloor = {
    id: 'sp',
    name: 'Split',
    elevation: 0,
    height: 2.8,
    slabThickness: 0.2,
    walls: [{ id: 'w-long', a: { x: 0, y: 0 }, b: { x: 6, y: 0 }, thickness: 0.18, height: null }],
    rooms: [],
    openings: [{ id: 'op-1', wallId: 'w-long', kind: 'window', style: 'casement-window', offset: 4.5, width: 1.0, height: 1.3, sillHeight: 0.9 }],
    furniture: [],
  };
  splitFloor = splitWallAtPoint(splitFloor, 'w-long', { x: 3, y: 0 });
  assert.equal(splitFloor.walls.length, 2);
  assert.equal(splitFloor.openings[0].wallId, splitFloor.walls[1].id);
  assert.equal(splitFloor.openings[0].offset, 1.5);

  // Opening update/move/delete & Furniture CRUD
  splitFloor = updateOpening(splitFloor, 'op-1', { width: 1.4, sillHeight: 0.7 });
  assert.equal(splitFloor.openings[0].width, 1.4);
  splitFloor = moveOpening(splitFloor, 'op-1', { wallId: splitFloor.walls[1].id, offset: 1.2 });
  assert.equal(splitFloor.openings[0].offset, 1.2);
  splitFloor = deleteOpening(splitFloor, 'op-1');
  assert.equal(splitFloor.openings.length, 0);

  splitFloor = addFurniture(splitFloor, { id: 'f-item', type: 'sofa-3seat', x: 2, y: 2, width: 2.2, depth: 0.9, height: 0.8, rotation: 0 });
  assert.equal(splitFloor.furniture.length, 1);
  splitFloor = moveFurniture(splitFloor, 'f-item', { x: 3.5, y: 2.5 });
  assert.equal(splitFloor.furniture[0].x, 3.5);
  splitFloor = updateFurniture(splitFloor, 'f-item', { rotation: 450, color: '#374151' });
  assert.equal(splitFloor.furniture[0].rotation, 90);
  assert.equal(splitFloor.furniture[0].color, '#374151');
  splitFloor = deleteFurniture(splitFloor, 'f-item');
  assert.equal(splitFloor.furniture.length, 0);

  // Room meta update & wall update
  sharedFloor = updateWall(sharedFloor, sharedFloor.walls[0].id, { thickness: 0.25, color: '#FFFFFF' });
  assert.equal(sharedFloor.walls[0].thickness, 0.25);
  sharedFloor = updateRoomMeta(sharedFloor, remainingRooms[0].id, { name: 'Studio A', floorMaterial: 'terrazzo' });
  assert.equal(sharedFloor.rooms.find((r) => r.id === remainingRooms[0].id).floorMaterial, 'terrazzo');

  // Plan-level floor & settings CRUD
  let plan = createBlankPlan({ name: 'Multi' });
  const groundId = plan.floors[0].id;
  plan = addFloor(plan, { name: 'Upper Floor' });
  assert.equal(plan.floors.length, 2);
  assert.equal(plan.floors[1].elevation, 3.0);
  assert.equal(plan.settings.activeFloorId, plan.floors[1].id);
  plan = setActiveFloor(plan, groundId);
  assert.equal(plan.settings.activeFloorId, groundId);
  plan = removeFloor(plan, plan.floors[1].id);
  assert.equal(plan.floors.length, 1);
  // Cannot remove the only floor
  plan = removeFloor(plan, groundId);
  assert.equal(plan.floors.length, 1);

  plan = updateSettings(plan, { unit: 'ft', showGrid: false, wallHeight: 3.1 });
  assert.equal(plan.settings.unit, 'ft');
  assert.equal(plan.settings.showGrid, false);
  assert.equal(plan.settings.wallHeight, 3.1);
});

test('catalog & templates: 36 catalog items (including decor & lighting) and all 4 starter templates normalize and detect expected rooms/areas/stairwell void', () => {
  assert.equal(FURNITURE_CATALOG.length, 36);
  const seenTypes = new Set();
  for (const item of FURNITURE_CATALOG) {
    assert.ok(item.type && !seenTypes.has(item.type), `duplicate or missing type: ${item.type}`);
    seenTypes.add(item.type);
    assert.ok(item.width > 0 && item.depth > 0 && item.height > 0);
    assert.ok(getCatalogItem(item.type) === item);
  }
  for (const decorType of ['area-rug', 'potted-plant', 'floor-lamp', 'wall-art', 'pendant-light', 'sideboard-decor']) {
    const entry = getCatalogItem(decorType);
    assert.ok(entry && entry.category === 'decor', `missing decor catalog item: ${decorType}`);
  }
  assert.ok(DOOR_STYLES.length === 4);
  assert.ok(WINDOW_STYLES.length === 3);
  assert.ok(FLOOR_MATERIALS.some((m) => m.id === 'void'));
  assert.ok(ROOM_CATEGORIES.some((c) => c.id === 'stairwell'));

  assert.equal(STARTER_TEMPLATES.length, 4);
  const expectedIds = [
    'modern-courtyard-villa',
    'cozy-city-studio',
    'two-story-family-home',
    'blank-canvas',
  ];
  assert.deepEqual(STARTER_TEMPLATES.map((t) => t.id), expectedIds);

  for (const tpl of STARTER_TEMPLATES) {
    const plan = createTemplatePlan(tpl.id);
    const normalized = normalizePlan(plan);
    assert.equal(normalized.floors.length, tpl.floorsCount);

    let totalRooms = 0;
    let totalArea = 0;
    for (const floor of normalized.floors) {
      const detected = detectRooms(floor.walls, floor.rooms);
      totalRooms += detected.length;
      for (const room of detected) {
        assert.ok(room.area > 0, `${tpl.id} room ${room.name} has non-positive area`);
        if (room.floorMaterial !== 'void') {
          totalArea += room.area;
        }
      }
    }

    assert.equal(totalRooms, tpl.roomsCount, `${tpl.id} room count mismatch`);
    if (tpl.id === 'blank-canvas') {
      assert.equal(totalArea, 0);
    } else if (tpl.id === 'two-story-family-home') {
      // Habitable area excludes the 9 m² stairwell void on the upper floor (160 - 9 = 151 m²)
      assert.ok(Math.abs(totalArea - 151) < 1.0, `${tpl.id} totalArea ${totalArea} expected ~151`);
    } else {
      assert.ok(Math.abs(totalArea - tpl.approxAreaSqm) < 1.5, `${tpl.id} totalArea ${totalArea} vs approx ${tpl.approxAreaSqm}`);
    }

    if (tpl.id === 'two-story-family-home') {
      const upper = normalized.floors[1];
      assert.ok(upper.elevation > 0);
      const upperRooms = detectRooms(upper.walls, upper.rooms);
      const stairwell = upperRooms.find((r) => r.category === 'stairwell' && r.floorMaterial === 'void');
      assert.ok(stairwell, 'Upper floor of two-story-family-home must have a stairwell void room');
      assert.ok(stairwell.area > 5);
    }
  }
});

test('stairs & floor connections: auto floor-to-floor rise, slab cutouts, copyExteriorWallsFromFloor, and all 4 stair elevation solvers', () => {
  const plan = createTemplatePlan('two-story-family-home');
  const ground = plan.floors[0];
  const upper = plan.floors[1];
  const stair = ground.furniture.find((f) => f.id === 'gf-stairs');
  assert.ok(stair);

  // Auto floor-to-floor rise matches upper.elevation - ground.elevation (3.0 m)
  const rise = getStairRise(stair, 0, plan.floors);
  assert.equal(rise, 3.0);

  const metrics = getStairMetrics(stair, 0, plan.floors);
  assert.equal(metrics.hasUpperFloor, true);
  assert.equal(metrics.connectsToFloorId, upper.id);
  assert.ok(metrics.steps >= 14 && metrics.steps <= 20);
  // Top of two-story stair meets upper landing flush at x = 3.0
  assert.ok(Math.abs(metrics.topWorld.x - 3.0) < 0.05);

  // Cutout polygon & guardrail classification for all 4 stair types
  for (const type of STAIR_TYPES) {
    const sampleStair = { id: `st-${type}`, type, x: 5, y: 5, width: 2.0, depth: 2.6, rotation: 0 };
    const spec = getStairCutoutSpec(sampleStair);
    assert.ok(spec.polygon.length >= 4, `${type} cutout polygon`);
    assert.ok(spec.exitEdges.length >= 1, `${type} must have an open exit edge`);
    assert.ok(spec.guardrailEdges.length >= 2, `${type} must have safety guardrail edges`);

    const bigRoom = {
      category: 'living',
      floorMaterial: 'oak',
      polygon: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
      holes: [],
    };
    assert.equal(isCutoutInsideRoom(spec.polygon, bigRoom), true);
  }

  // Elevation sweep for straight, L, U-turn, and spiral stairs rises monotonically from 0 -> 3.0m
  const lStair = { id: 'ls', type: 'l-stairs', x: 5, y: 5, width: 2.2, depth: 2.2, rotation: 0 };
  const lBot = sampleStairElevation(lStair, 0, 3.0, 5 - 0.6, 5 + 1.0);
  const lMid = sampleStairElevation(lStair, 0, 3.0, 5 - 0.6, 5 - 0.6);
  const lTop = sampleStairElevation(lStair, 0, 3.0, 5 + 1.0, 5 - 0.6);
  assert.ok(lBot.onStair && lBot.height < 0.5);
  assert.ok(lMid.onStair && Math.abs(lMid.height - 1.5) < 0.1);
  assert.ok(lTop.onStair && lTop.height > 2.6);

  const uStair = { id: 'us', type: 'u-stairs', x: 5, y: 5, width: 2.2, depth: 2.8, rotation: 0 };
  const uBot = sampleStairElevation(uStair, 0, 3.0, 5 - 0.6, 5 + 1.3);
  const uMid = sampleStairElevation(uStair, 0, 3.0, 5, 5 - 1.0);
  const uTop = sampleStairElevation(uStair, 0, 3.0, 5 + 0.6, 5 + 1.3);
  assert.ok(uBot.onStair && uBot.height < 0.5);
  assert.ok(uMid.onStair && Math.abs(uMid.height - 1.5) < 0.1);
  assert.ok(uTop.onStair && uTop.height > 2.6);

  const spStair = { id: 'sp', type: 'spiral-stairs', x: 5, y: 5, width: 1.8, depth: 1.8, rotation: 0 };
  const spBot = sampleStairElevation(spStair, 0, 3.0, 5, 5 + 0.6);
  const spMid = sampleStairElevation(spStair, 0, 3.0, 5, 5 - 0.6);
  const spTop = sampleStairElevation(spStair, 0, 3.0, 5 - 0.6, 5);
  assert.ok(spBot.onStair && spBot.height < 0.3);
  assert.ok(spMid.onStair && spMid.height > 1.5 && spMid.height < 2.3);
  assert.ok(spTop.onStair && spTop.height > 2.7);

  // copyExteriorWallsFromFloor copies perimeter into an empty upper level
  let multi = createBlankPlan({ name: 'Two Level' });
  multi = {
    ...multi,
    floors: [addRoomRect(multi.floors[0], { x: 0, y: 0, width: 8, height: 6 })],
  };
  multi = addFloor(multi, { name: 'Second Floor' });
  assert.equal(multi.floors[1].walls.length, 0);
  multi = copyExteriorWallsFromFloor(multi, multi.floors[1].id, multi.floors[0].id);
  assert.equal(multi.floors[1].walls.length, 4);
});

test('first-person walkthrough: wall collision sliding, doorway pass-through, stair climbing across floors, and spawn selection', () => {
  const plan = createTemplatePlan('two-story-family-home');
  const roomsMap = new Map(plan.floors.map((f) => [f.id, detectRooms(f.walls, f.rooms)]));
  const colliders = buildWalkColliders(plan, roomsMap);

  // Spawn finds a clear indoor spot on Ground Floor
  const spawn = findWalkSpawn(plan, 'home-ground', roomsMap);
  assert.equal(spawn.floorIndex, 0);
  assert.equal(spawn.feetY, 0);

  // Solid west exterior wall at x=0 pushes walker back inside (x >= 0.33)
  const pushed = resolveWalkCollision(0.05, 2.5, colliders[0]);
  assert.ok(pushed.x >= 0.25, `expected collision push off west wall, got x=${pushed.x}`);

  // Open archway between Living and Kitchen (gw-liv-kit at x=5.5, y=2.5) allows unobstructed pass-through!
  const doorwayPass = resolveWalkCollision(5.5, 2.5, colliders[0]);
  assert.ok(Math.abs(doorwayPass.x - 5.5) < 0.05, `expected open archway pass-through, got x=${doorwayPass.x}`);

  // Climbing Two-Story Family Home stairs from x=0.8 -> x=2.95 smoothly rises from 0m to 3.0m and transitions to Floor 2!
  let curY = 0;
  let lastFloorIdx = 0;
  for (let x = 0.8; x <= 3.1; x += 0.15) {
    const step = evaluateWalkElevation(x, 6.5, curY, plan);
    assert.ok(step.feetY >= curY - 0.01, `stairs must climb monotonically at x=${x}`);
    curY = step.feetY;
    lastFloorIdx = step.floorIndex;
  }
  assert.ok(Math.abs(curY - 3.0) < 0.05, `expected to reach Upper Floor elevation 3.0m, got ${curY}`);
  assert.equal(lastFloorIdx, 1, 'climbing past midpoint must transition to Upper Floor');

  // Stepping off top of stairs onto Upper Landing through ud-stair-open (x=3.0, y=6.5) is unobstructed!
  const topArrival = resolveWalkCollision(3.0, 6.5, colliders[1]);
  assert.ok(Math.abs(topArrival.x - 3.0) < 0.05, `expected open stair landing arrival, got x=${topArrival.x}`);
});
