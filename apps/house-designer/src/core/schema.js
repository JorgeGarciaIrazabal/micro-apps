export const FORMAT = 'house-studio-plan';
export const VERSION = 1;
export const STORAGE_KEY = 'house-studio-plan-v1';
export const THEME_KEY = 'house-studio-theme';

export const MIN_WALL_LENGTH = 0.05;
export const MIN_WALL_HEIGHT = 1.8;
export const MAX_WALL_HEIGHT = 6.0;
export const MIN_WALL_THICKNESS = 0.06;
export const MAX_WALL_THICKNESS = 0.6;

export const ROOM_CATEGORY_IDS = Object.freeze([
  'living',
  'kitchen',
  'dining',
  'bedroom',
  'bathroom',
  'office',
  'hallway',
  'stairwell',
  'outdoor',
  'other',
]);

export const FLOOR_MATERIAL_IDS = Object.freeze([
  'oak',
  'walnut',
  'tile',
  'terrazzo',
  'slate',
  'carpet',
  'concrete',
  'deck',
  'void',
]);

export const DOOR_STYLE_IDS = Object.freeze([
  'single-door',
  'double-door',
  'sliding-door',
  'archway',
]);

export const WINDOW_STYLE_IDS = Object.freeze([
  'casement-window',
  'picture-window',
  'sliding-window',
]);

export const DEFAULT_SETTINGS = Object.freeze({
  unit: 'm',
  gridSize: 0.25,
  snapToGrid: true,
  snapToGeometry: true,
  showDimensions: true,
  showRoomLabels: true,
  showGrid: true,
  wallHeight: 2.8,
  wallThickness: 0.18,
  activeFloorId: '',
});

const METERS_PER_FOOT = 0.3048;
const FEET_PER_METER = 1 / METERS_PER_FOOT;
const SQFT_PER_SQM = FEET_PER_METER * FEET_PER_METER;

let idCounter = 0;

export function createId(prefix = 'id') {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${rand}`;
}

export function round4(value) {
  return Math.round(value * 10000) / 10000;
}

export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function validColor(value, fallback) {
  if (typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

export function createEmptyFloor({
  id = createId('floor'),
  name = 'Ground Floor',
  elevation = 0,
  height = 2.8,
  slabThickness = 0.2,
} = {}) {
  return {
    id,
    name,
    elevation: round4(finiteOr(elevation, 0)),
    height: clamp(finiteOr(height, 2.8), MIN_WALL_HEIGHT, MAX_WALL_HEIGHT),
    slabThickness: clamp(finiteOr(slabThickness, 0.2), 0.08, 0.6),
    walls: [],
    rooms: [],
    openings: [],
    furniture: [],
  };
}

export function createBlankPlan({ name = 'Untitled Floor Plan' } = {}) {
  const ground = createEmptyFloor({
    id: createId('floor'),
    name: 'Ground Floor',
    elevation: 0,
    height: DEFAULT_SETTINGS.wallHeight,
    slabThickness: 0.2,
  });

  return {
    format: FORMAT,
    version: VERSION,
    id: createId('plan'),
    name,
    updatedAt: new Date().toISOString(),
    settings: {
      ...DEFAULT_SETTINGS,
      activeFloorId: ground.id,
    },
    floors: [ground],
  };
}

export function recomputeFloorElevations(floors) {
  let cursorTop = 0;
  return floors.map((floor, index) => {
    const height = clamp(finiteOr(floor.height, DEFAULT_SETTINGS.wallHeight), MIN_WALL_HEIGHT, MAX_WALL_HEIGHT);
    const slabThickness = clamp(finiteOr(floor.slabThickness, 0.2), 0.08, 0.6);
    const elevation = index === 0 ? 0 : round4(cursorTop + slabThickness);
    cursorTop = elevation + height;
    return {
      ...floor,
      height: round4(height),
      slabThickness: round4(slabThickness),
      elevation,
    };
  });
}

function clampOpeningToWall(wallLength, wallHeight, opening) {
  const maxWidth = Math.max(0.25, wallLength - 0.1);
  const width = clamp(finiteOr(opening.width, 0.9), 0.25, maxWidth);
  const minOffset = width / 2 + 0.05;
  const maxOffset = Math.max(minOffset, wallLength - width / 2 - 0.05);
  const rawOffset = finiteOr(opening.offset, wallLength / 2);
  const offset = round4(clamp(rawOffset, minOffset, maxOffset));

  const kind = opening.kind === 'window' ? 'window' : 'door';
  const defaultSill = kind === 'window' ? 0.9 : 0;
  const sillHeight = kind === 'door'
    ? 0
    : round4(clamp(finiteOr(opening.sillHeight, defaultSill), 0, Math.max(0, wallHeight - 0.3)));

  const maxOpeningHeight = Math.max(0.3, wallHeight - sillHeight);
  const defaultHeight = kind === 'window' ? Math.min(1.3, maxOpeningHeight) : Math.min(2.1, maxOpeningHeight);
  const height = round4(clamp(finiteOr(opening.height, defaultHeight), 0.3, maxOpeningHeight));

  const validStyles = kind === 'window' ? WINDOW_STYLE_IDS : DOOR_STYLE_IDS;
  const defaultStyle = kind === 'window' ? 'casement-window' : 'single-door';
  const style = validStyles.includes(opening.style) ? opening.style : defaultStyle;

  return {
    id: typeof opening.id === 'string' && opening.id.trim() ? opening.id.trim() : createId('open'),
    wallId: opening.wallId,
    kind,
    style,
    offset,
    width: round4(width),
    height,
    sillHeight,
    swingSide: opening.swingSide === -1 ? -1 : 1,
    hingeSide: opening.hingeSide === -1 ? -1 : 1,
    frameColor: validColor(opening.frameColor, '#2F3542'),
  };
}

function normalizeFloor(rawFloor, index, settings) {
  const f = rawFloor && typeof rawFloor === 'object' ? rawFloor : {};
  const floorId = typeof f.id === 'string' && f.id.trim() ? f.id.trim() : createId('floor');
  const floorName = typeof f.name === 'string' && f.name.trim()
    ? f.name.trim()
    : index === 0
      ? 'Ground Floor'
      : `Floor ${index + 1}`;
  const floorHeight = round4(clamp(finiteOr(f.height, settings.wallHeight), MIN_WALL_HEIGHT, MAX_WALL_HEIGHT));
  const slabThickness = round4(clamp(finiteOr(f.slabThickness, 0.2), 0.08, 0.6));

  const seenWallIds = new Set();
  const walls = [];
  const wallMap = new Map();

  for (const rawWall of Array.isArray(f.walls) ? f.walls : []) {
    if (!rawWall || typeof rawWall !== 'object') continue;
    const ax = rawWall.a?.x;
    const ay = rawWall.a?.y;
    const bx = rawWall.b?.x;
    const by = rawWall.b?.y;
    if (![ax, ay, bx, by].every(Number.isFinite)) continue;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < MIN_WALL_LENGTH) continue;

    let wallId = typeof rawWall.id === 'string' && rawWall.id.trim() ? rawWall.id.trim() : createId('wall');
    if (seenWallIds.has(wallId)) wallId = createId('wall');
    seenWallIds.add(wallId);

    const wall = {
      id: wallId,
      a: { x: round4(ax), y: round4(ay) },
      b: { x: round4(bx), y: round4(by) },
      thickness: round4(clamp(finiteOr(rawWall.thickness, settings.wallThickness), MIN_WALL_THICKNESS, MAX_WALL_THICKNESS)),
      height: rawWall.height === null || rawWall.height === undefined
        ? null
        : round4(clamp(finiteOr(rawWall.height, floorHeight), 0.3, MAX_WALL_HEIGHT)),
      color: validColor(rawWall.color, '#F4F1EA'),
      exteriorColor: validColor(rawWall.exteriorColor, '#E5E0D5'),
    };
    walls.push(wall);
    wallMap.set(wallId, { wall, len });
  }

  const seenRoomIds = new Set();
  const rooms = [];
  for (const rawRoom of Array.isArray(f.rooms) ? f.rooms : []) {
    if (!rawRoom || typeof rawRoom !== 'object') continue;
    const anchorX = rawRoom.anchor?.x;
    const anchorY = rawRoom.anchor?.y;
    if (!Number.isFinite(anchorX) || !Number.isFinite(anchorY)) continue;

    let roomId = typeof rawRoom.id === 'string' && rawRoom.id.trim() ? rawRoom.id.trim() : createId('room');
    if (seenRoomIds.has(roomId)) roomId = createId('room');
    seenRoomIds.add(roomId);

    const category = ROOM_CATEGORY_IDS.includes(rawRoom.category) ? rawRoom.category : 'other';
    const floorMaterial = FLOOR_MATERIAL_IDS.includes(rawRoom.floorMaterial) ? rawRoom.floorMaterial : 'oak';

    rooms.push({
      id: roomId,
      name: typeof rawRoom.name === 'string' && rawRoom.name.trim() ? rawRoom.name.trim() : 'Room',
      category,
      floorMaterial,
      tint: typeof rawRoom.tint === 'string' ? validColor(rawRoom.tint, '') : '',
      anchor: { x: round4(anchorX), y: round4(anchorY) },
    });
  }

  const seenOpeningIds = new Set();
  const openings = [];
  for (const rawOpening of Array.isArray(f.openings) ? f.openings : []) {
    if (!rawOpening || typeof rawOpening !== 'object') continue;
    const host = wallMap.get(rawOpening.wallId);
    if (!host || host.len < 0.35) continue;

    let openingId = typeof rawOpening.id === 'string' && rawOpening.id.trim() ? rawOpening.id.trim() : createId('open');
    if (seenOpeningIds.has(openingId)) openingId = createId('open');
    seenOpeningIds.add(openingId);

    const effWallHeight = host.wall.height ?? floorHeight;
    openings.push(
      clampOpeningToWall(host.len, effWallHeight, {
        ...rawOpening,
        id: openingId,
      }),
    );
  }

  const seenFurnIds = new Set();
  const furniture = [];
  for (const rawItem of Array.isArray(f.furniture) ? f.furniture : []) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    if (!Number.isFinite(rawItem.x) || !Number.isFinite(rawItem.y)) continue;
    if (typeof rawItem.type !== 'string' || !rawItem.type.trim()) continue;

    let furnId = typeof rawItem.id === 'string' && rawItem.id.trim() ? rawItem.id.trim() : createId('furn');
    if (seenFurnIds.has(furnId)) furnId = createId('furn');
    seenFurnIds.add(furnId);

    const rawRot = finiteOr(rawItem.rotation, 0);
    const rotation = round4(((rawRot % 360) + 360) % 360);

    furniture.push({
      id: furnId,
      type: rawItem.type.trim(),
      name: typeof rawItem.name === 'string' && rawItem.name.trim() ? rawItem.name.trim() : rawItem.type.trim(),
      x: round4(rawItem.x),
      y: round4(rawItem.y),
      width: round4(clamp(finiteOr(rawItem.width, 1.0), 0.1, 20)),
      depth: round4(clamp(finiteOr(rawItem.depth, 1.0), 0.1, 20)),
      height: round4(clamp(finiteOr(rawItem.height, 0.8), 0.05, 6)),
      elevation: round4(clamp(finiteOr(rawItem.elevation, 0), 0, 6)),
      rotation,
      color: validColor(rawItem.color, '#8C6D46'),
    });
  }

  return {
    id: floorId,
    name: floorName,
    elevation: 0,
    height: floorHeight,
    slabThickness,
    walls,
    rooms,
    openings,
    furniture,
  };
}

export function normalizePlan(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid floor plan: expected a JSON object.');
  }
  if (raw.format !== undefined && raw.format !== FORMAT) {
    throw new Error(`Unsupported floor plan format "${String(raw.format)}". Expected "${FORMAT}".`);
  }
  if (raw.version !== undefined && raw.version !== VERSION) {
    throw new Error(`Unsupported floor plan version "${String(raw.version)}". Expected version ${VERSION}.`);
  }

  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = {
    unit: rawSettings.unit === 'ft' ? 'ft' : 'm',
    gridSize: round4(clamp(finiteOr(rawSettings.gridSize, DEFAULT_SETTINGS.gridSize), 0.05, 2.0)),
    snapToGrid: typeof rawSettings.snapToGrid === 'boolean' ? rawSettings.snapToGrid : DEFAULT_SETTINGS.snapToGrid,
    snapToGeometry: typeof rawSettings.snapToGeometry === 'boolean' ? rawSettings.snapToGeometry : DEFAULT_SETTINGS.snapToGeometry,
    showDimensions: typeof rawSettings.showDimensions === 'boolean' ? rawSettings.showDimensions : DEFAULT_SETTINGS.showDimensions,
    showRoomLabels: typeof rawSettings.showRoomLabels === 'boolean' ? rawSettings.showRoomLabels : DEFAULT_SETTINGS.showRoomLabels,
    showGrid: typeof rawSettings.showGrid === 'boolean' ? rawSettings.showGrid : DEFAULT_SETTINGS.showGrid,
    wallHeight: round4(clamp(finiteOr(rawSettings.wallHeight, DEFAULT_SETTINGS.wallHeight), MIN_WALL_HEIGHT, MAX_WALL_HEIGHT)),
    wallThickness: round4(clamp(finiteOr(rawSettings.wallThickness, DEFAULT_SETTINGS.wallThickness), MIN_WALL_THICKNESS, MAX_WALL_THICKNESS)),
    activeFloorId: typeof rawSettings.activeFloorId === 'string' ? rawSettings.activeFloorId.trim() : '',
  };

  const rawFloors = Array.isArray(raw.floors) && raw.floors.length > 0
    ? raw.floors
    : [createEmptyFloor({ name: 'Ground Floor', height: settings.wallHeight })];

  const seenFloorIds = new Set();
  const normalizedFloors = rawFloors.map((rf, idx) => {
    const nf = normalizeFloor(rf, idx, settings);
    if (seenFloorIds.has(nf.id)) {
      nf.id = createId('floor');
    }
    seenFloorIds.add(nf.id);
    return nf;
  });

  const floors = recomputeFloorElevations(normalizedFloors);
  const activeExists = floors.some((fl) => fl.id === settings.activeFloorId);
  settings.activeFloorId = activeExists ? settings.activeFloorId : floors[0].id;

  const updatedAtDate = typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
    ? new Date(raw.updatedAt).toISOString()
    : new Date().toISOString();

  return {
    format: FORMAT,
    version: VERSION,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : createId('plan'),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Untitled Floor Plan',
    updatedAt: updatedAtDate,
    settings,
    floors,
  };
}

export function serializePlan(plan) {
  return JSON.stringify(normalizePlan(plan), null, 2);
}

export function parseImportedPlan(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    throw new Error('The selected file is empty.');
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON file: could not parse .floorplan.json.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid .floorplan.json file: expected a plan object.');
  }
  if (parsed.format !== FORMAT) {
    throw new Error(`Unsupported file format. Expected a "${FORMAT}" (.floorplan.json) file.`);
  }
  if (parsed.version !== VERSION) {
    throw new Error(`Unsupported plan version "${String(parsed.version)}". Only version ${VERSION} is supported.`);
  }
  if (!Array.isArray(parsed.floors) || parsed.floors.length === 0) {
    throw new Error('Invalid floor plan: at least one floor is required.');
  }
  return normalizePlan(parsed);
}

export function metersToDisplay(meters, unit = 'm') {
  const val = Number.isFinite(meters) ? meters : 0;
  return unit === 'ft' ? val * FEET_PER_METER : val;
}

export function convertDisplayToMeters(value, unit = 'm') {
  const val = Number.isFinite(value) ? value : 0;
  return unit === 'ft' ? val * METERS_PER_FOOT : val;
}

export function formatLength(meters, unit = 'm', decimals = 2) {
  const val = Number.isFinite(meters) ? meters : 0;
  if (unit === 'ft') {
    const sign = val < 0 ? '-' : '';
    const totalInches = Math.round(Math.abs(val) / 0.0254);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return `${sign}${feet}'-${inches}"`;
  }
  return `${val.toFixed(decimals)} m`;
}

export function formatArea(sqMeters, unit = 'm', decimals = 1) {
  const val = Number.isFinite(sqMeters) ? sqMeters : 0;
  if (unit === 'ft') {
    return `${(val * SQFT_PER_SQM).toFixed(decimals)} ft²`;
  }
  return `${val.toFixed(decimals)} m²`;
}
