# House Studio (`apps/house-designer`)

Interactive 2D floor-plan editor and real-time Three.js 3D architectural viewer built with React 19, Vite 8, and Three.js.

## Features

- **Unified 2D + 3D Architectural Model**: Draw walls, rectangular rooms, doors, windows, and multi-story layouts in 2D SVG and inspect them simultaneously in a real-time 3D WebGL viewport (`2D`, `Split`, and `3D` view modes).
- **Dynamic Room & Area Engine**: Planar half-edge cycle detection automatically computes enclosed rooms, interior courtyards/stairwell voids, areas, and perimeters as walls move.
- **Starter Templates**: Includes *Modern Courtyard Villa*, *Cozy City Studio*, *Two-Story Family Home*, and *Blank Canvas*.
- **Catalog & Finishes**: 28 furniture and architectural fixtures across 6 categories, plus 8 floor materials, stairwell void slabs, and customizable wall interior/exterior colors.
- **Local Persistence & Exports**: Auto-saves to `localStorage`, imports/exports portable `.floorplan.json` files, and exports standalone 2D SVG and PNG drawings.

## `.floorplan.json` Format (`house-studio-plan` v1)

```json
{
  "format": "house-studio-plan",
  "version": 1,
  "id": "plan-...",
  "name": "Modern Courtyard Villa",
  "updatedAt": "2027-01-01T00:00:00.000Z",
  "settings": {
    "unit": "m",
    "gridSize": 0.25,
    "snapToGrid": true,
    "snapToGeometry": true,
    "showDimensions": true,
    "showRoomLabels": true,
    "showGrid": true,
    "wallHeight": 2.8,
    "wallThickness": 0.18,
    "activeFloorId": "floor-ground"
  },
  "floors": [
    {
      "id": "floor-ground",
      "name": "Ground Floor",
      "elevation": 0,
      "height": 2.8,
      "slabThickness": 0.2,
      "walls": [],
      "rooms": [],
      "openings": [],
      "furniture": []
    }
  ]
}
```

## Development

```bash
npm ci
npm run dev
npm run build
```

Run core unit tests with Node 22+:

```bash
node --test tests/unit/*.test.mjs
```
