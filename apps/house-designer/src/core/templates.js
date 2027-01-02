import { FORMAT, VERSION, normalizePlan } from './schema.js';
import { getCatalogItem } from './catalog.js';

function furn(id, type, x, y, rotation = 0, overrides = {}) {
  const cat = getCatalogItem(type);
  return {
    id,
    type,
    name: overrides.name || cat?.label || type,
    x,
    y,
    width: overrides.width ?? cat?.width ?? 1.0,
    depth: overrides.depth ?? cat?.depth ?? 1.0,
    height: overrides.height ?? cat?.height ?? 0.8,
    elevation: overrides.elevation ?? cat?.elevation ?? 0,
    rotation,
    color: overrides.color ?? cat?.defaultColor ?? '#8C6D46',
  };
}

function wall(id, ax, ay, bx, by, opts = {}) {
  return {
    id,
    a: { x: ax, y: ay },
    b: { x: bx, y: by },
    thickness: opts.thickness ?? 0.18,
    height: opts.height ?? null,
    color: opts.color ?? '#F4F1EA',
    exteriorColor: opts.exteriorColor ?? '#E5E0D5',
  };
}

function door(id, wallId, offset, opts = {}) {
  return {
    id,
    wallId,
    kind: 'door',
    style: opts.style ?? 'single-door',
    offset,
    width: opts.width ?? 0.9,
    height: opts.height ?? 2.1,
    sillHeight: 0,
    swingSide: opts.swingSide ?? 1,
    hingeSide: opts.hingeSide ?? 1,
    frameColor: opts.frameColor ?? '#2F3542',
  };
}

function win(id, wallId, offset, opts = {}) {
  return {
    id,
    wallId,
    kind: 'window',
    style: opts.style ?? 'casement-window',
    offset,
    width: opts.width ?? 1.4,
    height: opts.height ?? 1.35,
    sillHeight: opts.sillHeight ?? 0.9,
    swingSide: 1,
    hingeSide: 1,
    frameColor: opts.frameColor ?? '#2F3542',
  };
}

function roomMeta(id, name, category, floorMaterial, ax, ay) {
  return {
    id,
    name,
    category,
    floorMaterial,
    tint: '',
    anchor: { x: ax, y: ay },
  };
}

function buildModernCourtyardVilla() {
  return normalizePlan({
    format: FORMAT,
    version: VERSION,
    id: 'template-modern-courtyard-villa',
    name: 'Modern Courtyard Villa',
    updatedAt: '2027-01-01T10:00:00.000Z',
    settings: {
      unit: 'm',
      gridSize: 0.25,
      snapToGrid: true,
      snapToGeometry: true,
      showDimensions: true,
      showRoomLabels: true,
      showGrid: true,
      wallHeight: 2.8,
      wallThickness: 0.18,
      activeFloorId: 'villa-ground',
    },
    floors: [
      {
        id: 'villa-ground',
        name: 'Ground Floor',
        elevation: 0,
        height: 2.8,
        slabThickness: 0.2,
        walls: [
          // North facade
          wall('vw-n1', 0, 0, 6.5, 0),
          wall('vw-n2', 6.5, 0, 11, 0),
          wall('vw-n3', 11, 0, 16, 0),
          // West facade
          wall('vw-w1', 0, 0, 0, 5),
          // Living & Kitchen South
          wall('vw-liv-s', 0, 5, 6.5, 5),
          wall('vw-kit-s', 6.5, 5, 11, 5),
          // Living / Kitchen open-plan divider
          wall('vw-liv-kit', 6.5, 0, 6.5, 5, { thickness: 0.14 }),
          // Timber Patio dwarf walls (open courtyard deck)
          wall('vw-pat-w', 6.5, 5, 6.5, 8, { thickness: 0.15, height: 1.05 }),
          wall('vw-pat-s', 6.5, 8, 11, 8, { thickness: 0.15, height: 1.05 }),
          // Spine x = 11
          wall('vw-x11-1', 11, 0, 11, 3.5, { thickness: 0.14 }),
          wall('vw-x11-2', 11, 3.5, 11, 5, { thickness: 0.14 }),
          wall('vw-x11-3', 11, 5, 11, 8),
          wall('vw-x11-4', 11, 8, 11, 8.5),
          wall('vw-x11-5', 11, 8.5, 11, 12),
          // Spine x = 13 (Hall / Baths)
          wall('vw-x13-1', 13, 3.5, 13, 6, { thickness: 0.12 }),
          wall('vw-x13-2', 13, 6, 13, 8.5, { thickness: 0.12 }),
          // East facade x = 16
          wall('vw-e1', 16, 0, 16, 3.5),
          wall('vw-e2', 16, 3.5, 16, 6),
          wall('vw-e3', 16, 6, 16, 8.5),
          wall('vw-e4', 16, 8.5, 16, 12),
          // Horizontal partitions in bedroom wing
          wall('vw-y35-1', 11, 3.5, 13, 3.5, { thickness: 0.12 }),
          wall('vw-y35-2', 13, 3.5, 16, 3.5, { thickness: 0.12 }),
          wall('vw-y60', 13, 6, 16, 6, { thickness: 0.12 }),
          wall('vw-y85-1', 11, 8.5, 13, 8.5, { thickness: 0.12 }),
          wall('vw-y85-2', 13, 8.5, 16, 8.5, { thickness: 0.12 }),
          // Master South facade
          wall('vw-bot', 11, 12, 16, 12),
        ],
        rooms: [
          roomMeta('vr-living', 'Living & Dining', 'living', 'oak', 3.25, 2.5),
          roomMeta('vr-kitchen', 'Kitchen', 'kitchen', 'terrazzo', 8.75, 2.5),
          roomMeta('vr-patio', 'Timber Patio', 'outdoor', 'deck', 8.75, 6.5),
          roomMeta('vr-guest-bed', 'Guest Bedroom', 'bedroom', 'oak', 13.5, 1.75),
          roomMeta('vr-hall', 'Gallery Hall', 'hallway', 'oak', 12, 6),
          roomMeta('vr-guest-bath', 'Guest Bath', 'bathroom', 'tile', 14.5, 4.75),
          roomMeta('vr-master-bath', 'Master Bath', 'bathroom', 'tile', 14.5, 7.25),
          roomMeta('vr-master-bed', 'Master Suite', 'bedroom', 'walnut', 13.5, 10.25),
        ],
        openings: [
          // Main entry & open plan passage
          door('vo-entry', 'vw-liv-s', 1.5, { style: 'single-door', width: 1.0, swingSide: -1 }),
          door('vo-open-arch', 'vw-liv-kit', 2.5, { style: 'archway', width: 3.4, height: 2.4 }),
          door('vo-hall-arch', 'vw-x11-2', 0.75, { style: 'archway', width: 1.15, height: 2.3 }),
          // Sliding doors to Timber Patio
          door('vo-kit-patio', 'vw-kit-s', 2.25, { style: 'sliding-door', width: 2.6, height: 2.25 }),
          door('vo-hall-patio', 'vw-x11-3', 1.5, { style: 'sliding-door', width: 1.9, height: 2.25 }),
          // Garden openings in patio dwarf wall
          door('vo-pat-arch-s', 'vw-pat-s', 2.25, { style: 'archway', width: 2.8, height: 1.0 }),
          door('vo-pat-arch-w', 'vw-pat-w', 1.5, { style: 'archway', width: 1.8, height: 1.0 }),
          // Interior bedroom/bath doors
          door('vo-guest-bed', 'vw-y35-1', 1.0, { style: 'single-door', width: 0.9, swingSide: -1 }),
          door('vo-guest-bath', 'vw-x13-1', 1.25, { style: 'single-door', width: 0.8, swingSide: 1 }),
          door('vo-master-bath', 'vw-x13-2', 1.25, { style: 'single-door', width: 0.8, swingSide: 1 }),
          door('vo-master-bed', 'vw-y85-1', 1.0, { style: 'single-door', width: 0.9, swingSide: 1 }),
          // Windows
          win('vw-win-liv-n', 'vw-n1', 3.25, { style: 'picture-window', width: 2.6, height: 1.6, sillHeight: 0.65 }),
          win('vw-win-liv-w', 'vw-w1', 2.5, { style: 'picture-window', width: 2.2, height: 1.5, sillHeight: 0.7 }),
          win('vw-win-liv-s', 'vw-liv-s', 4.5, { style: 'casement-window', width: 1.6, height: 1.4, sillHeight: 0.85 }),
          win('vw-win-kit-n', 'vw-n2', 2.25, { style: 'sliding-window', width: 2.0, height: 1.25, sillHeight: 1.0 }),
          win('vw-win-gbed-n', 'vw-n3', 2.5, { style: 'casement-window', width: 1.8, height: 1.4, sillHeight: 0.85 }),
          win('vw-win-gbath', 'vw-e2', 1.25, { style: 'casement-window', width: 0.9, height: 0.8, sillHeight: 1.4 }),
          win('vw-win-mbath', 'vw-e3', 1.25, { style: 'casement-window', width: 0.9, height: 0.8, sillHeight: 1.4 }),
          win('vw-win-mbed-w', 'vw-x11-5', 1.75, { style: 'picture-window', width: 1.8, height: 1.5, sillHeight: 0.7 }),
          win('vw-win-mbed-s', 'vw-bot', 2.5, { style: 'casement-window', width: 2.0, height: 1.4, sillHeight: 0.85 }),
        ],
        furniture: [
          // Living zone
          furn('vf-rug-liv', 'area-rug', 2.45, 2.15, 0, { width: 3.2, depth: 2.4, color: '#DDD4C6' }),
          furn('vf-tv', 'tv-console', 2.2, 0.42, 0),
          furn('vf-coffee', 'coffee-table', 2.2, 1.7, 0),
          furn('vf-sofa', 'sofa-3seat', 2.2, 2.9, 180),
          furn('vf-chair', 'armchair', 3.9, 1.85, 270),
          furn('vf-plant-liv', 'potted-plant', 0.55, 0.58, 0),
          furn('vf-lamp-liv', 'floor-lamp', 0.65, 3.05, 90),
          furn('vf-sideboard-liv', 'sideboard-decor', 5.55, 0.35, 0, { width: 1.3 }),
          furn('vf-art-liv', 'wall-art', 2.85, 4.86, 180, { width: 1.25, height: 0.85 }),
          // Dining zone
          furn('vf-dining', 'dining-table-6', 5.05, 3.25, 90),
          furn('vf-dc1', 'dining-chair', 4.25, 2.75, 90),
          furn('vf-dc2', 'dining-chair', 4.25, 3.75, 90),
          furn('vf-dc3', 'dining-chair', 5.85, 2.75, 270),
          furn('vf-dc4', 'dining-chair', 5.85, 3.75, 270),
          furn('vf-pendant-din', 'pendant-light', 5.05, 3.25, 90, { width: 1.1 }),
          furn('vf-plant-din', 'potted-plant', 6.05, 4.48, 0, { width: 0.54, depth: 0.54, height: 1.4 }),
          // Kitchen
          furn('vf-counter', 'kitchen-counter', 7.9, 0.45, 0, { width: 2.2 }),
          furn('vf-stove', 'stove-range', 9.45, 0.45, 0),
          furn('vf-fridge', 'fridge', 10.42, 0.48, 0),
          furn('vf-island', 'kitchen-island', 8.75, 2.65, 0),
          furn('vf-pendant-kit', 'pendant-light', 8.75, 2.65, 0, { width: 1.15 }),
          furn('vf-art-kit', 'wall-art', 10.87, 2.15, 270, { width: 1.05, height: 0.78 }),
          // Timber Patio
          furn('vf-patio', 'patio-lounger', 8.75, 6.55, 0),
          furn('vf-plant-patio', 'potted-plant', 10.45, 7.45, 0, { width: 0.62, depth: 0.62, height: 1.45 }),
          // Gallery Hall
          furn('vf-art-hall', 'wall-art', 12.88, 6.0, 270, { width: 1.15, height: 0.85 }),
          // Guest Bedroom
          furn('vf-rug-gbed', 'area-rug', 14.4, 1.75, 90, { width: 2.4, depth: 2.1, color: '#D4CFC6' }),
          furn('vf-gbed', 'bed-queen', 14.8, 1.75, 270),
          furn('vf-gns1', 'nightstand', 15.5, 0.55, 270),
          furn('vf-gns2', 'nightstand', 15.5, 2.95, 270),
          furn('vf-gward', 'wardrobe', 12.1, 0.45, 0),
          furn('vf-art-gbed', 'wall-art', 15.86, 1.75, 270, { width: 1.1, height: 0.75, elevation: 1.25 }),
          // Guest Bath
          furn('vf-gshower', 'shower', 15.35, 4.15, 0),
          furn('vf-gvanity', 'vanity-sink', 14.1, 5.6, 180),
          furn('vf-gtoilet', 'toilet', 15.45, 5.5, 180),
          // Master Bath
          furn('vf-mbath', 'bathtub', 15.42, 7.25, 90),
          furn('vf-mvanity', 'vanity-sink', 14.1, 6.4, 0),
          furn('vf-mtoilet', 'toilet', 14.1, 8.0, 180),
          // Master Suite
          furn('vf-rug-mbed', 'area-rug', 13.7, 10.5, 0, { width: 2.9, depth: 2.3, color: '#CFC9BE' }),
          furn('vf-mbed', 'bed-king', 13.7, 10.75, 180),
          furn('vf-mns1', 'nightstand', 12.3, 11.55, 180),
          furn('vf-mns2', 'nightstand', 15.1, 11.55, 180),
          furn('vf-mward', 'wardrobe', 11.45, 10.25, 90),
          furn('vf-sideboard-mbed', 'sideboard-decor', 14.4, 8.82, 0, { width: 1.25 }),
          furn('vf-plant-mbed', 'potted-plant', 15.48, 9.05, 0),
          furn('vf-art-mbed', 'wall-art', 15.86, 10.35, 270, { width: 1.2, height: 0.82 }),
        ],
      },
    ],
  });
}

function buildCozyCityStudio() {
  return normalizePlan({
    format: FORMAT,
    version: VERSION,
    id: 'template-cozy-city-studio',
    name: 'Cozy City Studio',
    updatedAt: '2027-01-01T10:00:00.000Z',
    settings: {
      unit: 'm',
      gridSize: 0.25,
      snapToGrid: true,
      snapToGeometry: true,
      showDimensions: true,
      showRoomLabels: true,
      showGrid: true,
      wallHeight: 2.75,
      wallThickness: 0.16,
      activeFloorId: 'studio-ground',
    },
    floors: [
      {
        id: 'studio-ground',
        name: 'Apartment Level',
        elevation: 0,
        height: 2.75,
        slabThickness: 0.2,
        walls: [
          wall('sw-n1', 0, 0, 4.5, 0, { thickness: 0.16 }),
          wall('sw-n2', 4.5, 0, 7.5, 0, { thickness: 0.16 }),
          wall('sw-w', 0, 0, 0, 5, { thickness: 0.16 }),
          wall('sw-s1', 0, 5, 4.5, 5, { thickness: 0.16 }),
          wall('sw-s2', 4.5, 5, 7.5, 5, { thickness: 0.16 }),
          wall('sw-e1', 7.5, 0, 7.5, 2.75, { thickness: 0.16 }),
          wall('sw-e2', 7.5, 2.75, 7.5, 5, { thickness: 0.16 }),
          wall('sw-mid1', 4.5, 0, 4.5, 2.75, { thickness: 0.12 }),
          wall('sw-mid2', 4.5, 2.75, 4.5, 5, { thickness: 0.12 }),
          wall('sw-kb', 4.5, 2.75, 7.5, 2.75, { thickness: 0.12 }),
          // Balcony parapet
          wall('sw-bal-w', 0, 5, 0, 6.5, { thickness: 0.14, height: 1.05 }),
          wall('sw-bal-s', 0, 6.5, 4.5, 6.5, { thickness: 0.14, height: 1.05 }),
          wall('sw-bal-e', 4.5, 5, 4.5, 6.5, { thickness: 0.14, height: 1.05 }),
        ],
        rooms: [
          roomMeta('sr-living', 'Living & Sleeping', 'living', 'oak', 2.25, 2.5),
          roomMeta('sr-kitchen', 'Kitchenette', 'kitchen', 'terrazzo', 6.0, 1.38),
          roomMeta('sr-bath', 'Bathroom', 'bathroom', 'tile', 6.0, 3.88),
          roomMeta('sr-balcony', 'Balcony', 'outdoor', 'deck', 2.25, 5.75),
        ],
        openings: [
          door('so-entry', 'sw-n1', 3.7, { style: 'single-door', width: 0.9, swingSide: 1 }),
          door('so-kitchen', 'sw-mid1', 1.4, { style: 'archway', width: 1.6, height: 2.3 }),
          door('so-bath', 'sw-mid2', 1.1, { style: 'single-door', width: 0.8, swingSide: 1 }),
          door('so-balcony', 'sw-s1', 2.25, { style: 'sliding-door', width: 2.2, height: 2.2 }),
          win('so-win-w', 'sw-w', 2.5, { style: 'picture-window', width: 2.0, height: 1.45, sillHeight: 0.7 }),
          win('so-win-kit', 'sw-e1', 1.35, { style: 'casement-window', width: 1.1, height: 1.15, sillHeight: 1.0 }),
          win('so-win-bath', 'sw-e2', 1.1, { style: 'casement-window', width: 0.75, height: 0.8, sillHeight: 1.35 }),
        ],
        furniture: [
          furn('sf-rug-liv', 'area-rug', 1.55, 3.05, 0, { width: 2.3, depth: 1.9, color: '#DDD4C6' }),
          furn('sf-bed', 'bed-queen', 1.15, 1.2, 0),
          furn('sf-ns', 'nightstand', 2.35, 0.35, 0),
          furn('sf-art-bed', 'wall-art', 1.15, 0.14, 0, { width: 1.1, height: 0.72, elevation: 1.25 }),
          furn('sf-sofa', 'sofa-3seat', 1.5, 3.5, 0, { width: 2.0 }),
          furn('sf-coffee', 'coffee-table', 1.5, 2.55, 0, { width: 1.0, depth: 0.55 }),
          furn('sf-plant-liv', 'potted-plant', 0.48, 4.45, 0, { width: 0.5, depth: 0.5, height: 1.35 }),
          furn('sf-lamp-liv', 'floor-lamp', 2.95, 3.85, 270),
          furn('sf-desk', 'desk', 3.65, 2.5, 270, { width: 1.3, depth: 0.65 }),
          furn('sf-chair', 'office-chair', 3.05, 2.5, 90),
          furn('sf-counter', 'kitchen-counter', 5.8, 0.42, 0, { width: 1.9 }),
          furn('sf-fridge', 'fridge', 7.0, 0.45, 0, { width: 0.75, depth: 0.68 }),
          furn('sf-bistro', 'dining-table-4', 6.1, 1.85, 0, { width: 0.95, depth: 0.95 }),
          furn('sf-pendant-kit', 'pendant-light', 6.1, 1.85, 0, { width: 0.45 }),
          furn('sf-shower', 'shower', 6.9, 3.35, 0, { width: 0.9, depth: 0.9 }),
          furn('sf-vanity', 'vanity-sink', 5.65, 3.1, 0, { width: 0.85 }),
          furn('sf-toilet', 'toilet', 6.95, 4.5, 180),
          furn('sf-patio', 'patio-lounger', 2.25, 5.85, 0, { width: 1.6, depth: 0.75 }),
        ],
      },
    ],
  });
}

function buildTwoStoryFamilyHome() {
  return normalizePlan({
    format: FORMAT,
    version: VERSION,
    id: 'template-two-story-family-home',
    name: 'Two-Story Family Home',
    updatedAt: '2027-01-01T10:00:00.000Z',
    settings: {
      unit: 'm',
      gridSize: 0.25,
      snapToGrid: true,
      snapToGeometry: true,
      showDimensions: true,
      showRoomLabels: true,
      showGrid: true,
      wallHeight: 2.8,
      wallThickness: 0.18,
      activeFloorId: 'home-ground',
    },
    floors: [
      {
        id: 'home-ground',
        name: 'Ground Floor',
        elevation: 0,
        height: 2.8,
        slabThickness: 0.2,
        walls: [
          // Perimeter
          wall('gw-n1', 0, 0, 5.5, 0),
          wall('gw-n2', 5.5, 0, 10, 0),
          wall('gw-w1', 0, 0, 0, 5),
          wall('gw-w2', 0, 5, 0, 8),
          wall('gw-s1', 0, 8, 3.5, 8),
          wall('gw-s2', 3.5, 8, 6, 8),
          wall('gw-s3', 6, 8, 10, 8),
          wall('gw-e1', 10, 0, 10, 5),
          wall('gw-e2', 10, 5, 10, 8),
          // Interior
          wall('gw-liv-kit', 5.5, 0, 5.5, 5, { thickness: 0.14 }),
          wall('gw-y5-1', 0, 5, 3.5, 5, { thickness: 0.14 }),
          wall('gw-y5-2', 3.5, 5, 5.5, 5, { thickness: 0.14 }),
          wall('gw-y5-3', 5.5, 5, 6, 5, { thickness: 0.14 }),
          wall('gw-y5-4', 6, 5, 10, 5, { thickness: 0.14 }),
          wall('gw-x35', 3.5, 5, 3.5, 8, { thickness: 0.12 }),
          wall('gw-x60', 6, 5, 6, 8, { thickness: 0.12 }),
        ],
        rooms: [
          roomMeta('gr-living', 'Living Room', 'living', 'oak', 2.75, 2.5),
          roomMeta('gr-kitchen', 'Kitchen & Dining', 'kitchen', 'terrazzo', 7.75, 2.5),
          roomMeta('gr-entry', 'Entry & Stairs', 'hallway', 'oak', 1.75, 6.5),
          roomMeta('gr-powder', 'Powder Room', 'bathroom', 'tile', 4.75, 6.5),
          roomMeta('gr-office', 'Home Office', 'office', 'walnut', 8.0, 6.5),
        ],
        openings: [
          door('gd-front', 'gw-s1', 2.7, { style: 'single-door', width: 1.0, swingSide: -1 }),
          door('gd-entry-liv', 'gw-y5-1', 2.6, { style: 'archway', width: 1.3, height: 2.3 }),
          door('gd-liv-kit', 'gw-liv-kit', 2.5, { style: 'archway', width: 2.8, height: 2.4 }),
          door('gd-powder', 'gw-x35', 2.25, { style: 'single-door', width: 0.8, swingSide: 1 }),
          door('gd-office', 'gw-y5-4', 1.2, { style: 'single-door', width: 0.9, swingSide: 1 }),
          win('gw-win-liv-n', 'gw-n1', 2.75, { style: 'picture-window', width: 2.4, height: 1.5, sillHeight: 0.7 }),
          win('gw-win-liv-w', 'gw-w1', 2.5, { style: 'casement-window', width: 1.8, height: 1.4, sillHeight: 0.85 }),
          win('gw-win-kit-n', 'gw-n2', 2.25, { style: 'sliding-window', width: 2.0, height: 1.3, sillHeight: 0.95 }),
          win('gw-win-kit-e', 'gw-e1', 2.5, { style: 'casement-window', width: 1.6, height: 1.4, sillHeight: 0.85 }),
          win('gw-win-off-s', 'gw-s3', 2.0, { style: 'casement-window', width: 1.8, height: 1.4, sillHeight: 0.85 }),
        ],
        furniture: [
          furn('gf-rug-liv', 'area-rug', 1.75, 2.65, 0, { width: 2.9, depth: 2.3, color: '#DDD4C6' }),
          furn('gf-sofa', 'sofa-sectional', 1.65, 1.8, 0),
          furn('gf-coffee', 'coffee-table', 1.65, 3.2, 0),
          furn('gf-tv', 'tv-console', 1.1, 4.55, 180, { width: 1.55 }),
          furn('gf-lamp-liv', 'floor-lamp', 3.45, 1.15, 225),
          furn('gf-plant-liv', 'potted-plant', 4.85, 0.58, 0),
          furn('gf-sideboard-liv', 'sideboard-decor', 4.45, 4.68, 180, { width: 1.25 }),
          furn('gf-counter', 'kitchen-counter', 7.2, 0.42, 0, { width: 2.4 }),
          furn('gf-fridge', 'fridge', 9.35, 0.45, 0),
          furn('gf-dining', 'dining-table-6', 7.75, 3.15, 0),
          furn('gf-dc1', 'dining-chair', 7.25, 2.38, 0),
          furn('gf-dc2', 'dining-chair', 8.25, 2.38, 0),
          furn('gf-dc3', 'dining-chair', 7.25, 3.92, 180),
          furn('gf-dc4', 'dining-chair', 8.25, 3.92, 180),
          furn('gf-pendant-din', 'pendant-light', 7.75, 3.15, 0, { width: 1.15 }),
          furn('gf-plant-kit', 'potted-plant', 9.45, 4.45, 0, { width: 0.54, depth: 0.54, height: 1.42 }),
          furn('gf-art-kit', 'wall-art', 8.75, 4.86, 180, { width: 1.15, height: 0.8 }),
          furn('gf-stairs', 'straight-stairs', 1.875, 6.5, 90, { width: 1.1, depth: 2.25, height: 3.0 }),
          furn('gf-vanity', 'vanity-sink', 4.75, 5.4, 0, { width: 0.85 }),
          furn('gf-toilet', 'toilet', 5.4, 7.45, 180),
          furn('gf-desk', 'desk', 8.1, 7.3, 180),
          furn('gf-ochair', 'office-chair', 8.1, 6.55, 0),
          furn('gf-shelf', 'bookshelf', 9.6, 6.4, 270),
          furn('gf-art-off', 'wall-art', 6.12, 6.5, 90, { width: 1.1, height: 0.8 }),
          furn('gf-plant-off', 'potted-plant', 6.55, 7.45, 0, { width: 0.52, depth: 0.52, height: 1.35 }),
        ],
      },
      {
        id: 'home-upper',
        name: 'Upper Floor',
        elevation: 3.0,
        height: 2.7,
        slabThickness: 0.2,
        walls: [
          // Perimeter
          wall('uw-n1', 0, 0, 5, 0),
          wall('uw-n2', 5, 0, 10, 0),
          wall('uw-w1', 0, 0, 0, 5),
          wall('uw-w2', 0, 5, 0, 8),
          wall('uw-s1', 0, 8, 3, 8),
          wall('uw-s2', 3, 8, 5, 8),
          wall('uw-s3', 5, 8, 7.5, 8),
          wall('uw-s4', 7.5, 8, 10, 8),
          wall('uw-e1', 10, 0, 10, 4),
          wall('uw-e2', 10, 4, 10, 8),
          // Interior partitions
          wall('uw-x5-1', 5, 0, 5, 4, { thickness: 0.14 }),
          wall('uw-x5-2', 5, 4, 5, 5, { thickness: 0.14 }),
          wall('uw-x5-3', 5, 5, 5, 8, { thickness: 0.14 }),
          wall('uw-y5-1', 0, 5, 3, 5, { thickness: 0.14 }),
          wall('uw-y5-2', 3, 5, 5, 5, { thickness: 0.14 }),
          wall('uw-y4-1', 5, 4, 7.5, 4, { thickness: 0.14 }),
          wall('uw-y4-2', 7.5, 4, 10, 4, { thickness: 0.14 }),
          wall('uw-x75', 7.5, 4, 7.5, 8, { thickness: 0.12 }),
          // Stairwell void divider (low balustrade / wide opening)
          wall('uw-stair', 3, 5, 3, 8, { thickness: 0.12, height: 1.05 }),
        ],
        rooms: [
          roomMeta('ur-primary', 'Primary Bedroom', 'bedroom', 'oak', 2.5, 2.5),
          roomMeta('ur-bed2', 'Bedroom 2', 'bedroom', 'oak', 7.5, 2.0),
          roomMeta('ur-bath', 'Upper Bath', 'bathroom', 'tile', 6.25, 6.0),
          roomMeta('ur-bed3', 'Bedroom 3', 'bedroom', 'carpet', 8.75, 6.0),
          roomMeta('ur-stairwell', 'Stairwell', 'stairwell', 'void', 1.5, 6.5),
          roomMeta('ur-landing', 'Upper Landing', 'hallway', 'oak', 4.0, 6.5),
        ],
        openings: [
          door('ud-stair-open', 'uw-stair', 1.5, { style: 'archway', width: 1.35, height: 1.05 }),
          door('ud-primary', 'uw-y5-2', 1.0, { style: 'single-door', width: 0.9, swingSide: -1 }),
          door('ud-bed2', 'uw-x5-2', 0.5, { style: 'single-door', width: 0.8, swingSide: 1 }),
          door('ud-bath', 'uw-x5-3', 1.5, { style: 'single-door', width: 0.8, swingSide: 1 }),
          door('ud-bed3', 'uw-y4-2', 1.25, { style: 'single-door', width: 0.9, swingSide: 1 }),
          win('uw-win-pri-n', 'uw-n1', 2.5, { style: 'picture-window', width: 2.0, height: 1.4, sillHeight: 0.8 }),
          win('uw-win-pri-w', 'uw-w1', 2.5, { style: 'casement-window', width: 1.6, height: 1.35, sillHeight: 0.85 }),
          win('uw-win-b2-n', 'uw-n2', 2.5, { style: 'casement-window', width: 1.8, height: 1.35, sillHeight: 0.85 }),
          win('uw-win-bath', 'uw-s3', 1.25, { style: 'casement-window', width: 0.9, height: 0.85, sillHeight: 1.35 }),
          win('uw-win-b3-s', 'uw-s4', 1.25, { style: 'casement-window', width: 1.4, height: 1.35, sillHeight: 0.85 }),
        ],
        furniture: [
          furn('uf-rug-pri', 'area-rug', 2.2, 1.65, 0, { width: 2.9, depth: 2.3, color: '#D6CFC4' }),
          furn('uf-pbed', 'bed-king', 2.2, 1.3, 0),
          furn('uf-pns1', 'nightstand', 0.85, 0.45, 0),
          furn('uf-pns2', 'nightstand', 3.55, 0.45, 0),
          furn('uf-pward', 'wardrobe', 0.45, 3.6, 90),
          furn('uf-art-pri', 'wall-art', 4.86, 2.25, 270, { width: 1.25, height: 0.85 }),
          furn('uf-plant-pri', 'potted-plant', 4.45, 4.4, 0, { width: 0.54, depth: 0.54, height: 1.45 }),
          furn('uf-lamp-pri', 'floor-lamp', 4.42, 0.65, 225),
          furn('uf-rug-b2', 'area-rug', 8.45, 2.0, 90, { width: 2.3, depth: 2.0, color: '#D4CFC6' }),
          furn('uf-bed2', 'bed-queen', 8.75, 2.0, 270),
          furn('uf-ward2', 'wardrobe', 6.1, 0.45, 0),
          furn('uf-art-b2', 'wall-art', 9.86, 2.0, 270, { width: 1.1, height: 0.75, elevation: 1.25 }),
          furn('uf-tub', 'bathtub', 6.25, 7.45, 0),
          furn('uf-vanity', 'vanity-sink', 6.85, 5.2, 270),
          furn('uf-toilet', 'toilet', 6.85, 6.3, 270),
          furn('uf-bed3', 'bed-single', 9.25, 6.65, 180),
          furn('uf-desk3', 'desk', 8.5, 4.5, 0, { width: 1.2, depth: 0.6 }),
          furn('uf-art-land', 'wall-art', 4.0, 7.86, 180, { width: 1.1, height: 0.8 }),
          furn('uf-plant-land', 'potted-plant', 3.48, 7.52, 0, { width: 0.48, depth: 0.48, height: 1.3 }),
        ],
      },
    ],
  });
}

function buildBlankCanvas() {
  return normalizePlan({
    format: FORMAT,
    version: VERSION,
    id: 'template-blank-canvas',
    name: 'Untitled Floor Plan',
    updatedAt: '2027-01-01T10:00:00.000Z',
    settings: {
      unit: 'm',
      gridSize: 0.25,
      snapToGrid: true,
      snapToGeometry: true,
      showDimensions: true,
      showRoomLabels: true,
      showGrid: true,
      wallHeight: 2.8,
      wallThickness: 0.18,
      activeFloorId: 'blank-ground',
    },
    floors: [
      {
        id: 'blank-ground',
        name: 'Ground Floor',
        elevation: 0,
        height: 2.8,
        slabThickness: 0.2,
        walls: [],
        rooms: [],
        openings: [],
        furniture: [],
      },
    ],
  });
}

export const STARTER_TEMPLATES = Object.freeze([
  {
    id: 'modern-courtyard-villa',
    name: 'Modern Courtyard Villa',
    subtitle: 'Single-story L-shaped home with open kitchen & timber patio',
    approxAreaSqm: 128.5,
    floorsCount: 1,
    roomsCount: 8,
    build: buildModernCourtyardVilla,
  },
  {
    id: 'cozy-city-studio',
    name: 'Cozy City Studio',
    subtitle: 'Smart open-plan apartment with kitchenette, bath & balcony',
    approxAreaSqm: 44.3,
    floorsCount: 1,
    roomsCount: 4,
    build: buildCozyCityStudio,
  },
  {
    id: 'two-story-family-home',
    name: 'Two-Story Family Home',
    subtitle: '2-floor residence connected by stairwell void & upper landing',
    approxAreaSqm: 151.0,
    floorsCount: 2,
    roomsCount: 11,
    build: buildTwoStoryFamilyHome,
  },
  {
    id: 'blank-canvas',
    name: 'Blank Canvas',
    subtitle: 'Start fresh on a clean architectural drafting grid',
    approxAreaSqm: 0,
    floorsCount: 1,
    roomsCount: 0,
    build: buildBlankCanvas,
  },
]);

export function createTemplatePlan(templateId = 'modern-courtyard-villa') {
  const entry = STARTER_TEMPLATES.find((t) => t.id === templateId) || STARTER_TEMPLATES[0];
  return entry.build();
}
