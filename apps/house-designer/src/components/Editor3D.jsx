import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildHouseScene, disposeObject3D } from '../three/sceneBuilder.js';
import { disposeCachedTextures } from '../three/textures.js';
import { isStairType } from '../core/stairs.js';
import {
  PLAYER_EYE_HEIGHT,
  buildWalkColliders,
  evaluateWalkElevation,
  findCurrentRoomInfo,
  findWalkSpawn,
  resolveWalkCollision,
} from '../three/walkController.js';
import { CloseIcon, RotateIcon, WalkIcon } from './Icons.jsx';

function isEditableTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

/**
 * Interactive 2D architectural radar mini-map shown during First-Person Walkthrough.
 * Displays the active floor's footprint, stairs, live player position + FOV cone,
 * and supports click-to-teleport anywhere on the floor.
 */
function WalkMiniMap({ floor, rooms, player, theme, onTeleport }) {
  const mapBounds = useMemo(() => {
    const walls = floor?.walls || [];
    if (walls.length === 0) return { minX: -4, minY: -4, w: 8, h: 8 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of walls) {
      minX = Math.min(minX, w.a.x, w.b.x);
      minY = Math.min(minY, w.a.y, w.b.y);
      maxX = Math.max(maxX, w.a.x, w.b.x);
      maxY = Math.max(maxY, w.a.y, w.b.y);
    }
    const pad = 1.1;
    return {
      minX: minX - pad,
      minY: minY - pad,
      w: Math.max(4, maxX - minX + pad * 2),
      h: Math.max(4, maxY - minY + pad * 2),
    };
  }, [floor]);

  if (!floor) return null;

  const isDark = theme === 'dark';
  const accent = isDark ? '#38BDF8' : '#2563EB';
  const wallStroke = isDark ? '#CBD5E1' : '#1E293B';
  const roomFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(15, 23, 42, 0.06)';
  const voidFill = isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(226, 232, 240, 0.75)';
  const sw = Math.max(mapBounds.w, mapBounds.h) * 0.014;

  // Forward direction in plan XZ: (-sin(yaw), -cos(yaw))
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const coneLen = Math.max(mapBounds.w, mapBounds.h) * 0.22;
  const halfFov = 0.54; // ~31 deg half-angle
  const leftAng = Math.atan2(fwdZ, fwdX) - halfFov;
  const rightAng = Math.atan2(fwdZ, fwdX) + halfFov;
  const lx = player.x + Math.cos(leftAng) * coneLen;
  const ly = player.z + Math.sin(leftAng) * coneLen;
  const rx = player.x + Math.cos(rightAng) * coneLen;
  const ry = player.z + Math.sin(rightAng) * coneLen;

  const handleClick = (e) => {
    e.stopPropagation();
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    // Account for preserveAspectRatio="xMidYMid meet"
    const scale = Math.min(rect.width / mapBounds.w, rect.height / mapBounds.h);
    const drawW = mapBounds.w * scale;
    const drawH = mapBounds.h * scale;
    const offX = (rect.width - drawW) * 0.5;
    const offY = (rect.height - drawH) * 0.5;
    const wx = mapBounds.minX + (e.clientX - rect.left - offX) / scale;
    const wz = mapBounds.minY + (e.clientY - rect.top - offY) / scale;
    onTeleport?.(wx, wz);
  };

  return (
    <div
      className="walk-minimap"
      data-testid="walk-minimap"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      title="Click anywhere on mini-map to jump there"
    >
      <div className="walk-minimap-label">{floor.name}</div>
      <svg
        viewBox={`${mapBounds.minX} ${mapBounds.minY} ${mapBounds.w} ${mapBounds.h}`}
        preserveAspectRatio="xMidYMid meet"
        className="walk-minimap-svg"
        onClick={handleClick}
      >
        {(rooms || []).map((r) => {
          const isVoid = r.category === 'stairwell' || r.floorMaterial === 'void';
          const d = `M ${r.polygon.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`;
          return (
            <path
              key={r.id}
              d={d}
              fill={isVoid ? voidFill : roomFill}
              stroke={isVoid ? accent : 'none'}
              strokeWidth={isVoid ? sw * 0.8 : 0}
              strokeDasharray={isVoid ? `${sw * 2} ${sw * 1.5}` : undefined}
            />
          );
        })}
        {(floor.furniture || []).filter((f) => isStairType(f.type)).map((st) => (
          <g key={st.id} transform={`translate(${st.x} ${st.y}) rotate(${-st.rotation})`}>
            <rect
              x={-st.width * 0.5}
              y={-st.depth * 0.5}
              width={st.width}
              height={st.depth}
              fill={accent}
              fillOpacity={0.28}
              stroke={accent}
              strokeWidth={sw * 0.8}
            />
          </g>
        ))}
        {(floor.walls || []).map((w) => (
          <line
            key={w.id}
            x1={w.a.x}
            y1={w.a.y}
            x2={w.b.x}
            y2={w.b.y}
            stroke={wallStroke}
            strokeWidth={sw * 1.25}
            strokeLinecap="round"
          />
        ))}
        {/* Live FOV Sight Cone */}
        <path
          d={`M ${player.x} ${player.z} L ${lx} ${ly} A ${coneLen} ${coneLen} 0 0 1 ${rx} ${ry} Z`}
          fill={accent}
          fillOpacity={0.26}
          pointerEvents="none"
        />
        <circle
          cx={player.x}
          cy={player.z}
          r={sw * 2.1}
          fill={accent}
          stroke={isDark ? '#0F141C' : '#FFFFFF'}
          strokeWidth={sw * 0.9}
          pointerEvents="none"
        />
      </svg>
    </div>
  );
}

const DEFAULT_VIEW_OPTIONS = {
  cutaway: false,
  showRoof: false,
  showAllFloors: true,
  lighting: 'daylight',
};

const LIGHTING_PRESETS = {
  daylight: {
    light: {
      bg: '#EAE8E1',
      ground: '#E2DFD6',
      gridMajor: 'rgba(100, 108, 120, 0.24)',
      gridMinor: 'rgba(100, 108, 120, 0.11)',
      sunColor: '#FFF7E8',
      sunIntensity: 2.35,
      sunDir: [-14, 22, 18],
      hemiSky: '#DCEBFF',
      hemiGround: '#C5B8A5',
      hemiIntensity: 0.78,
      fillColor: '#D6E6F7',
      fillIntensity: 0.42,
      envIntensity: 0.52,
      exposure: 1.04,
    },
    dark: {
      bg: '#0E1521',
      ground: '#141D2B',
      gridMajor: 'rgba(148, 163, 184, 0.20)',
      gridMinor: 'rgba(148, 163, 184, 0.08)',
      sunColor: '#DCE8FF',
      sunIntensity: 1.65,
      sunDir: [-14, 22, 18],
      hemiSky: '#5A78A8',
      hemiGround: '#182232',
      hemiIntensity: 0.62,
      fillColor: '#F6C28B',
      fillIntensity: 0.42,
      envIntensity: 0.32,
      exposure: 0.96,
    },
  },
  golden: {
    light: {
      bg: '#EFE1D1',
      ground: '#E2D6C8',
      gridMajor: 'rgba(128, 108, 92, 0.20)',
      gridMinor: 'rgba(128, 108, 92, 0.09)',
      sunColor: '#FFBA7A',
      sunIntensity: 2.45,
      sunDir: [-24, 11, 16],
      hemiSky: '#B8C9E8',
      hemiGround: '#A88E7B',
      hemiIntensity: 0.78,
      fillColor: '#FFD6A5',
      fillIntensity: 0.52,
      envIntensity: 0.46,
      exposure: 1.04,
    },
    dark: {
      bg: '#14131E',
      ground: '#1A1926',
      gridMajor: 'rgba(203, 181, 162, 0.16)',
      gridMinor: 'rgba(203, 181, 162, 0.07)',
      sunColor: '#FFA85C',
      sunIntensity: 1.85,
      sunDir: [-24, 11, 16],
      hemiSky: '#687BA6',
      hemiGround: '#2A222B',
      hemiIntensity: 0.6,
      fillColor: '#F59E0B',
      fillIntensity: 0.45,
      envIntensity: 0.34,
      exposure: 0.98,
    },
  },
  studio: {
    light: {
      bg: '#EFF1F4',
      ground: '#E6E9EE',
      gridMajor: 'rgba(100, 116, 139, 0.20)',
      gridMinor: 'rgba(100, 116, 139, 0.08)',
      sunColor: '#FFFFFF',
      sunIntensity: 1.95,
      sunDir: [-12, 26, 18],
      hemiSky: '#FFFFFF',
      hemiGround: '#D0D6DF',
      hemiIntensity: 0.95,
      fillColor: '#E2E8F0',
      fillIntensity: 0.55,
      envIntensity: 0.65,
      exposure: 1.06,
    },
    dark: {
      bg: '#101621',
      ground: '#161F2D',
      gridMajor: 'rgba(148, 163, 184, 0.18)',
      gridMinor: 'rgba(148, 163, 184, 0.08)',
      sunColor: '#F8FAFC',
      sunIntensity: 1.55,
      sunDir: [-12, 26, 18],
      hemiSky: '#9BB0CC',
      hemiGround: '#1B2536',
      hemiIntensity: 0.72,
      fillColor: '#94A3B8',
      fillIntensity: 0.45,
      envIntensity: 0.40,
      exposure: 0.98,
    },
  },
};

function createSkyDomeTexture(topHex, midHex, horizonHex) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.45, midHex);
  grad.addColorStop(0.54, horizonHex);
  grad.addColorStop(1, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFeatheredGridTexture(majorColor, minorColor) {
  if (typeof document === 'undefined') return null;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const cells = 40; // 40m × 40m plane
  const step = size / cells;

  // Minor 0.5m grid
  ctx.strokeStyle = minorColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= cells * 2; i += 1) {
    if (i % 2 === 0) continue;
    const p = i * (step * 0.5);
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();

  // Major 1m grid
  ctx.strokeStyle = majorColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= cells; i += 1) {
    const p = i * step;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();

  // Radial alpha fade so grid dissolves invisibly with zero square border
  ctx.globalCompositeOperation = 'destination-in';
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.12, size * 0.5, size * 0.5, size * 0.49);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function computeCameraPose(preset, bounds, activeFloorElevation = 0, aspect = 1.35, fovDeg = 45) {
  const cx = bounds?.center?.x ?? 0;
  const cy = bounds?.center?.y ?? 1.2;
  const cz = bounds?.center?.z ?? 0;
  const sx = Math.max(3, bounds?.size?.x ?? 10);
  const sy = Math.max(2, bounds?.size?.y ?? 3);
  const sz = Math.max(3, bounds?.size?.z ?? 10);
  const safeAspect = Math.max(0.45, Math.min(2.6, aspect || 1.35));
  const vFov = (fovDeg * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * safeAspect);

  if (preset === 'top') {
    const distV = (sz * 0.66) / Math.tan(vFov * 0.5);
    const distH = (sx * 0.66) / Math.tan(hFov * 0.5);
    const topDist = Math.max(6, distV, distH);
    return {
      target: new THREE.Vector3(cx, activeFloorElevation, cz),
      position: new THREE.Vector3(cx, activeFloorElevation + topDist, cz + 0.08),
    };
  }

  if (preset === 'eye') {
    // Classic architectural 3/4 street-level approach (clear of walls, within OrbitControls polar bounds)
    const radius = Math.max(3.5, 0.5 * Math.hypot(sx, sz));
    const eyeDist = Math.max(
      radius / Math.tan(hFov * 0.5) * 0.95,
      (sy * 1.15) / Math.tan(vFov * 0.5),
      8.5,
    );
    const eyeY = activeFloorElevation + 1.85;
    const targetY = activeFloorElevation + Math.min(1.55, sy * 0.42);
    const horizDir = new THREE.Vector3(-0.62, 0, 0.78).normalize();
    return {
      target: new THREE.Vector3(cx, targetY, cz),
      position: new THREE.Vector3(
        cx + horizDir.x * eyeDist,
        eyeY,
        cz + horizDir.z * eyeDist,
      ),
    };
  }

  // 'iso' or 'reset' — South-West hero angle opening onto courtyard, living, and kitchen while aligning naturally with North-up 2D
  const radius = Math.max(3.2, 0.5 * Math.hypot(sx, sy, sz));
  const fitDistV = radius / Math.sin(vFov * 0.5);
  const fitDistH = radius / Math.sin(hFov * 0.5);
  const dist = Math.max(fitDistV, fitDistH) * 0.90;
  const dir = new THREE.Vector3(-0.64, 0.60, 0.80).normalize();
  const target = new THREE.Vector3(cx, Math.max(activeFloorElevation, Math.min(cy * 0.42, activeFloorElevation + 1.15)), cz);
  return {
    target,
    position: target.clone().addScaledVector(dir, dist),
  };
}

function buildSelectionOverlay(houseGroup, selection, theme) {
  const overlay = new THREE.Group();
  overlay.name = 'selection-overlay';
  if (!houseGroup || !selection) return overlay;

  const accentColor = theme === 'dark' ? '#38BDF8' : '#2563EB';
  const edgeMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.95,
    depthTest: true,
  });

  houseGroup.updateMatrixWorld(true);

  if (selection.type === 'room') {
    houseGroup.traverse((obj) => {
      const sel = obj.userData?.selection;
      if (!sel || sel.type !== 'room' || sel.id !== selection.id) return;
      const poly = obj.userData?.roomPolygon;
      const holes = obj.userData?.roomHoles || [];
      const elev = obj.userData?.floorElevation ?? 0;
      if (!Array.isArray(poly) || poly.length < 3) return;

      // Subtle accent floor wash matching 2D selection highlight
      let pts = poly.map((p) => new THREE.Vector2(p.x, -p.y));
      if (THREE.ShapeUtils.isClockWise(pts)) pts = pts.reverse();
      const shape = new THREE.Shape(pts);
      for (const h of holes) {
        if (!Array.isArray(h) || h.length < 3) continue;
        let hPts = h.map((p) => new THREE.Vector2(p.x, -p.y));
        if (!THREE.ShapeUtils.isClockWise(hPts)) hPts = hPts.reverse();
        shape.holes.push(new THREE.Path(hPts));
      }

      const washGeo = new THREE.ShapeGeometry(shape);
      const washMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: theme === 'dark' ? 0.16 : 0.11,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const washMesh = new THREE.Mesh(washGeo, washMat);
      washMesh.rotation.x = -Math.PI / 2;
      washMesh.position.y = elev + 0.01;
      washMesh.renderOrder = 2;
      overlay.add(washMesh);

      // Crisp perimeter glowing ribbon slightly raised above floor so it reads clearly in Full & Cutaway
      const ribbonPts = poly.map((p) => new THREE.Vector3(p.x, elev + 0.018, p.y));
      ribbonPts.push(ribbonPts[0].clone());
      const lineGeo = new THREE.BufferGeometry().setFromPoints(ribbonPts);
      const line = new THREE.Line(lineGeo, edgeMat);
      line.renderOrder = 3;
      overlay.add(line);

      // Second elevated outline at wall-base height for easy glance visibility in full-height Iso
      const upperPts = poly.map((p) => new THREE.Vector3(p.x, elev + 0.08, p.y));
      upperPts.push(upperPts[0].clone());
      const upperGeo = new THREE.BufferGeometry().setFromPoints(upperPts);
      const upperMat = new THREE.LineBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.55,
      });
      const upperLine = new THREE.Line(upperGeo, upperMat);
      upperLine.renderOrder = 3;
      overlay.add(upperLine);
    });
    return overlay;
  }

  // Wall, Opening, or Furniture: crisp architectural edge outline + grounded footprint box for furniture
  houseGroup.traverse((obj) => {
    const sel = obj.userData?.selection;
    if (!sel || sel.type !== selection.type || sel.id !== selection.id) return;

    if (selection.type === 'furniture' && obj.userData?.furnFootprint) {
      const { w, d, h } = obj.userData.furnFootprint;
      const boxGeo = new THREE.BoxGeometry(w + 0.04, Math.max(0.06, h + 0.03), d + 0.04);
      const boxEdges = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const boxLines = new THREE.LineSegments(boxEdges, edgeMat);
      boxLines.position.copy(obj.position);
      boxLines.position.y += Math.max(0.06, h + 0.03) * 0.5;
      boxLines.rotation.copy(obj.rotation);
      boxLines.renderOrder = 4;
      overlay.add(boxLines);

      // Subtle translucent accent halo on floor directly under furniture footprint
      const padGeo = new THREE.PlaneGeometry(w + 0.08, d + 0.08);
      const padMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: theme === 'dark' ? 0.24 : 0.18,
        depthWrite: false,
      });
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.rotation.order = 'YXZ';
      padMesh.rotation.y = obj.rotation.y;
      padMesh.rotation.x = -Math.PI / 2;
      padMesh.position.set(obj.position.x, obj.position.y + 0.014, obj.position.z);
      padMesh.renderOrder = 3;
      overlay.add(padMesh);
      return;
    }

    if (!obj.isMesh || !obj.geometry) return;
    const edges = new THREE.EdgesGeometry(obj.geometry, 28);
    const segs = new THREE.LineSegments(edges, edgeMat);
    segs.matrixAutoUpdate = false;
    segs.matrix.copy(obj.matrixWorld);
    segs.renderOrder = 3;
    overlay.add(segs);
  });

  return overlay;
}

export function Editor3D({
  plan,
  activeFloorId,
  detectedRoomsByFloor,
  selection,
  onSelect,
  viewOptions: rawViewOptions,
  onChangeViewOptions,
  onSwitchFloor,
  theme = 'light',
}) {
  const viewOptions = useMemo(
    () => ({ ...DEFAULT_VIEW_OPTIONS, ...(rawViewOptions || {}) }),
    [rawViewOptions],
  );

  const rootRef = useRef(null);
  const canvasHostRef = useRef(null);
  const engineRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onSwitchFloorRef = useRef(onSwitchFloor);
  onSwitchFloorRef.current = onSwitchFloor;
  const planRef = useRef(plan);
  planRef.current = plan;
  const roomsByFloorRef = useRef(detectedRoomsByFloor);
  roomsByFloorRef.current = detectedRoomsByFloor;

  const activeFloor = useMemo(() => {
    const floors = plan?.floors || [];
    return floors.find((f) => f.id === (activeFloorId || plan?.settings?.activeFloorId)) || floors[0] || null;
  }, [plan, activeFloorId]);

  const floorCount = plan?.floors?.length || 1;
  const collidersRef = useRef([]);

  useEffect(() => {
    collidersRef.current = buildWalkColliders(plan, detectedRoomsByFloor);
  }, [plan, detectedRoomsByFloor]);

  const [webglReady, setWebglReady] = useState(false);
  const [webglError, setWebglError] = useState(null);
  const [hudCompact, setHudCompact] = useState(false);
  const [activeCamPreset, setActiveCamPreset] = useState('iso');
  const [walkMode, setWalkMode] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [walkHudInfo, setWalkHudInfo] = useState({
    floorIndex: 0,
    floorName: 'Ground Floor',
    roomName: '',
    onStair: false,
    x: 0,
    z: 0,
    yaw: 0,
  });
  const [compassDeg, setCompassDeg] = useState(38);
  const [telemetry, setTelemetry] = useState({
    version: 0,
    walls: 0,
    rooms: 0,
    openings: 0,
    furniture: 0,
  });

  const walkRef = useRef({
    active: false,
    x: 0,
    z: 0,
    feetY: 0,
    targetFeetY: 0,
    yaw: 0,
    pitch: -0.04,
    floorIndex: 0,
    bobPhase: 0,
    glideTarget: null,
    keys: new Set(),
    touchMove: { f: 0, r: 0 },
    draggingLook: false,
    dragStartX: 0,
    dragStartY: 0,
    lastLookX: 0,
    lastLookY: 0,
    lastHudPush: 0,
    lastFrameTime: 0,
  });

  const lastPlanIdRef = useRef(null);
  const hasFittedInitialRef = useRef(false);
  const userOrbitedRef = useRef(false);
  const activeCamPresetRef = useRef('iso');
  const lastPresetNonceRef = useRef(null);
  const latestBoundsRef = useRef(null);
  const activeFloorElevationRef = useRef(0);
  activeFloorElevationRef.current = activeFloor?.elevation ?? 0;

  const applySunAndFog = useCallback((eng, bounds, lightingKey, themeMode) => {
    if (!eng || !bounds) return;
    const presetKey = LIGHTING_PRESETS[lightingKey] ? lightingKey : 'daylight';
    const cfg = LIGHTING_PRESETS[presetKey][themeMode === 'dark' ? 'dark' : 'light'];

    const span = Math.max(8, Math.hypot(bounds.size.x, bounds.size.z));
    const halfSpan = Math.max(10, span * 0.85);
    const sunVec = new THREE.Vector3(...cfg.sunDir).normalize();
    const sunDist = Math.max(24, halfSpan * 2.1);

    eng.sunLight.position.set(
      bounds.center.x + sunVec.x * sunDist,
      Math.max(8, sunVec.y * sunDist + bounds.size.y * 0.5),
      bounds.center.z + sunVec.z * sunDist,
    );
    eng.sunLight.target.position.set(bounds.center.x, bounds.center.y * 0.3, bounds.center.z);
    eng.sunLight.target.updateMatrixWorld();

    eng.sunLight.shadow.camera.left = -halfSpan;
    eng.sunLight.shadow.camera.right = halfSpan;
    eng.sunLight.shadow.camera.top = halfSpan;
    eng.sunLight.shadow.camera.bottom = -halfSpan;
    eng.sunLight.shadow.camera.near = 1;
    eng.sunLight.shadow.camera.far = sunDist + halfSpan * 2.5;
    eng.sunLight.shadow.camera.updateProjectionMatrix();

    eng.scene.fog = new THREE.Fog(cfg.bg, Math.max(22, span * 2.0), Math.max(72, span * 5.4));
    eng.needsRender = true;
  }, []);

  const syncWalkCameraPose = useCallback((eng, wState) => {
    if (!eng) return;
    const eyeY = wState.feetY + PLAYER_EYE_HEIGHT + Math.sin(wState.bobPhase) * 0.016;
    eng.camera.position.set(wState.x, eyeY, wState.z);
    eng.camera.rotation.order = 'YXZ';
    eng.camera.rotation.y = wState.yaw;
    eng.camera.rotation.x = wState.pitch;
    eng.camera.rotation.z = 0;
    if (eng.walkLight) {
      eng.walkLight.position.set(wState.x, eyeY - 0.1, wState.z);
    }
    eng.needsRender = true;
  }, []);

  const pushWalkHudSnapshot = useCallback((wState) => {
    const curPlan = planRef.current;
    const info = findCurrentRoomInfo(wState.x, wState.z, wState.floorIndex, curPlan, roomsByFloorRef.current);
    setWalkHudInfo({
      floorIndex: info.floorIndex,
      floorName: info.floor?.name || `Floor ${info.floorIndex + 1}`,
      roomName: info.room?.name || 'Outdoors',
      onStair: Boolean(wState.onStair),
      x: wState.x,
      z: wState.z,
      yaw: wState.yaw,
    });
  }, []);

  const exitWalkMode = useCallback((nextPreset = 'iso') => {
    const eng = engineRef.current;
    const wState = walkRef.current;
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore if pointer lock already exited
      }
    }
    setPointerLocked(false);
    wState.active = false;
    wState.glideTarget = null;
    wState.keys.clear();
    wState.touchMove = { f: 0, r: 0 };
    wState.draggingLook = false;
    setWalkMode(false);

    if (eng) {
      eng.camera.fov = 45;
      eng.camera.near = 0.2;
      eng.camera.updateProjectionMatrix();
      eng.controls.enabled = true;
      if (eng.walkLight) eng.walkLight.intensity = 0;
      if (eng.skyMesh) eng.skyMesh.visible = false;
      eng.renderer.domElement.style.cursor = 'grab';
      // Reset all door animations gently to rest
      for (const da of eng.doorAnims || []) {
        if (da.anim.kind === 'hinge') {
          da.anim.currentRot = da.anim.restRot;
          da.obj.rotation.y = da.anim.restRot;
        } else if (da.anim.kind === 'slide') {
          da.anim.currentX = da.anim.restX;
          da.obj.position.x = da.anim.restX;
        }
      }
      eng.needsRender = true;
    }

    if (nextPreset) {
      const bounds = latestBoundsRef.current;
      if (eng && bounds) {
        const eff = nextPreset === 'reset' ? 'iso' : nextPreset;
        activeCamPresetRef.current = eff;
        setActiveCamPreset(eff);
        const pose = computeCameraPose(eff, bounds, activeFloorElevationRef.current, eng.camera.aspect, 45);
        eng.anim = {
          startTime: performance.now(),
          duration: 380,
          fromPos: eng.camera.position.clone(),
          toPos: pose.position,
          fromTarget: eng.camera.position.clone().add(new THREE.Vector3(-Math.sin(wState.yaw), 0, -Math.cos(wState.yaw)).multiplyScalar(2)),
          toTarget: pose.target,
        };
        eng.needsRender = true;
      }
    }
  }, []);

  const teleportWalkTo = useCallback((wx, wz, floorIndex = null, targetYaw = null) => {
    const curPlan = planRef.current;
    const floors = curPlan?.floors || [];
    const wState = walkRef.current;
    const fi = floorIndex != null
      ? Math.max(0, Math.min(floors.length - 1, floorIndex))
      : wState.floorIndex;
    const floor = floors[fi];
    const resolved = resolveWalkCollision(wx, wz, collidersRef.current[fi] || []);
    const elev = evaluateWalkElevation(resolved.x, resolved.z, floor?.elevation ?? wState.feetY, curPlan);

    wState.x = resolved.x;
    wState.z = resolved.z;
    wState.feetY = elev.feetY;
    wState.targetFeetY = elev.feetY;
    wState.floorIndex = elev.floorIndex;
    wState.onStair = elev.onStair;
    wState.glideTarget = null;
    if (Number.isFinite(targetYaw)) {
      wState.yaw = targetYaw;
    }
    if (floor && onSwitchFloorRef.current) {
      onSwitchFloorRef.current(floors[elev.floorIndex]?.id || floor.id);
    }
    syncWalkCameraPose(engineRef.current, wState);
    pushWalkHudSnapshot(wState);
  }, [syncWalkCameraPose, pushWalkHudSnapshot]);

  const enterWalkMode = useCallback((targetFloorId = null, targetRoomId = null) => {
    const eng = engineRef.current;
    const curPlan = planRef.current;
    if (!eng || !curPlan) return;

    const spawn = findWalkSpawn(
      curPlan,
      targetFloorId || activeFloor?.id || curPlan.settings?.activeFloorId,
      roomsByFloorRef.current,
      targetRoomId,
    );

    const wState = walkRef.current;
    wState.active = true;
    wState.x = spawn.x;
    wState.z = spawn.z;
    wState.feetY = spawn.feetY;
    wState.targetFeetY = spawn.feetY;
    wState.yaw = spawn.yaw;
    wState.pitch = spawn.pitch;
    wState.floorIndex = spawn.floorIndex;
    wState.onStair = false;
    wState.bobPhase = 0;
    wState.glideTarget = null;
    wState.lastFrameTime = performance.now();

    eng.anim = null;
    eng.controls.enabled = false;
    eng.camera.fov = 62;
    eng.camera.near = 0.08;
    eng.camera.updateProjectionMatrix();
    if (eng.walkLight) {
      eng.walkLight.intensity = 0.78;
    }
    if (eng.skyMesh) {
      eng.skyMesh.visible = true;
      eng.skyMesh.position.set(spawn.x, 0, spawn.z);
    }
    eng.renderer.domElement.style.cursor = 'grab';

    activeCamPresetRef.current = 'walk';
    setActiveCamPreset('walk');
    setWalkMode(true);
    const spawnFloor = curPlan.floors?.[spawn.floorIndex];
    if (spawnFloor && onSwitchFloorRef.current) {
      onSwitchFloorRef.current(spawnFloor.id);
    }
    syncWalkCameraPose(eng, wState);
    pushWalkHudSnapshot(wState);
  }, [activeFloor?.id, syncWalkCameraPose, pushWalkHudSnapshot]);

  const startCameraTransition = useCallback((preset, immediate = false) => {
    if (walkRef.current.active) {
      exitWalkMode(preset);
      return;
    }
    const eng = engineRef.current;
    const bounds = latestBoundsRef.current;
    if (!eng || !bounds) return;

    const effectivePreset = preset === 'reset' ? 'iso' : preset;
    activeCamPresetRef.current = effectivePreset;
    setActiveCamPreset(effectivePreset);
    if (preset === 'reset' || immediate) {
      userOrbitedRef.current = false;
    }

    const pose = computeCameraPose(
      effectivePreset,
      bounds,
      activeFloorElevationRef.current,
      eng.camera.aspect,
      eng.camera.fov,
    );
    if (immediate) {
      eng.anim = null;
      eng.camera.position.copy(pose.position);
      eng.controls.target.copy(pose.target);
      eng.controls.update();
      eng.needsRender = true;
      return;
    }

    eng.anim = {
      startTime: performance.now(),
      duration: 420,
      fromPos: eng.camera.position.clone(),
      toPos: pose.position,
      fromTarget: eng.controls.target.clone(),
      toTarget: pose.target,
    };
    eng.needsRender = true;
  }, []);

  // Initialize Three.js WebGL engine + Procedural RoomEnvironment IBL once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglReady(false);
      setWebglError(err?.message || 'WebGL rendering is unavailable in this browser.');
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';

    const initW = Math.max(host.clientWidth || 640, 1);
    const initH = Math.max(host.clientHeight || 480, 1);
    setHudCompact(initW < 640);
    renderer.setSize(initW, initH, false);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Bake lightweight procedural studio IBL so glass, chrome, steel & plaster catch soft studio reflections
    let pmrem = null;
    let envRT = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.52;
    } catch {
      // Fallback safely if PMREM isn't supported
    }

    const camera = new THREE.PerspectiveCamera(45, initW / initH, 0.2, 260);
    camera.position.set(-14, 12, 16);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.496;
    controls.minDistance = 1.5;
    controls.maxDistance = 95;
    controls.target.set(8, 1, 6);
    controls.update();

    // Lighting rig
    const hemiLight = new THREE.HemisphereLight('#DCEBFF', '#C5B8A5', 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF7E8', 2.35);
    sunLight.position.set(-14, 22, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.bias = -0.0002;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight('#D6E6F7', 0.42);
    fillLight.position.set(16, 11, -14);
    scene.add(fillLight);

    // Subtle warm interior bounce light active only during First-Person Walkthrough mode
    const walkLight = new THREE.PointLight('#FFF3DE', 0, 9.5, 1.5);
    scene.add(walkLight);

    // Soft architectural gradient sky dome (visible out windows during First-Person Walkthrough!)
    const skyGeo = new THREE.SphereGeometry(140, 20, 14);
    const skyTex = createSkyDomeTexture('#8DB8E8', '#D7E7F7', '#F2EEE6');
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.visible = false;
    scene.add(skyMesh);

    // Wide architectural studio ground plane (blends seamlessly into horizon fog)
    const groundGeo = new THREE.PlaneGeometry(360, 360);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#E2DFD6',
      roughness: 0.96,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.208;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Radially-feathered studio site grid (zero harsh square borders)
    const gridGeo = new THREE.PlaneGeometry(40, 40);
    const initGridTex = createFeatheredGridTexture('rgba(100, 108, 120, 0.24)', 'rgba(100, 108, 120, 0.11)');
    const gridMat = new THREE.MeshBasicMaterial({
      map: initGridTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const gridMesh = new THREE.Mesh(gridGeo, gridMat);
    gridMesh.rotation.x = -Math.PI / 2;
    gridMesh.position.y = -0.205;
    scene.add(gridMesh);

    const engine = {
      renderer,
      scene,
      camera,
      controls,
      pmrem,
      envRT,
      hemiLight,
      sunLight,
      fillLight,
      walkLight,
      skyMesh,
      skyMat,
      groundMesh,
      groundMat,
      gridMesh,
      gridMat,
      houseGroup: null,
      selectionOverlay: null,
      doorAnims: [],
      anim: null,
      rafId: 0,
      needsRender: true,
      isPointerDown: false,
      lastCompassDeg: 38,
    };
    engineRef.current = engine;

    const onControlsStart = () => {
      engine.anim = null;
      userOrbitedRef.current = true;
      activeCamPresetRef.current = null;
      setActiveCamPreset(null);
      renderer.domElement.style.cursor = 'grabbing';
      engine.needsRender = true;
    };
    const onControlsChange = () => {
      engine.needsRender = true;
    };
    const onControlsEnd = () => {
      renderer.domElement.style.cursor = 'grab';
      engine.needsRender = true;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('end', onControlsEnd);

    const onContextLost = (ev) => {
      ev.preventDefault();
      setWebglReady(false);
      setWebglError('WebGL context was lost.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      setWebglReady(true);
      engine.needsRender = true;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Raycast click-to-select + throttled hover cursor feedback
    const raycaster = new THREE.Raycaster();
    const pointerDown = { x: 0, y: 0, button: -1 };
    let lastHoverCheck = 0;

    const hitSelectionAt = (clientX, clientY) => {
      if (!engine.houseGroup) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(engine.houseGroup.children, true);
      for (const hit of hits) {
        let cur = hit.object;
        while (cur) {
          if (cur.userData?.selection) return cur.userData.selection;
          cur = cur.parent;
        }
      }
      return null;
    };

    const onPointerDown = (e) => {
      engine.isPointerDown = true;
      pointerDown.x = e.clientX;
      pointerDown.y = e.clientY;
      pointerDown.button = e.button;
      if (walkRef.current.active && e.button === 0) {
        walkRef.current.draggingLook = true;
        walkRef.current.dragStartX = e.clientX;
        walkRef.current.dragStartY = e.clientY;
        walkRef.current.lastLookX = e.clientX;
        walkRef.current.lastLookY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
      }
    };
    const onPointerMove = (e) => {
      const wState = walkRef.current;
      if (wState.active) {
        const isLocked = document.pointerLockElement === renderer.domElement;
        if (isLocked) {
          wState.yaw -= (e.movementX || 0) * 0.0028;
          wState.pitch = Math.max(-1.25, Math.min(1.25, wState.pitch - (e.movementY || 0) * 0.0024));
          engine.needsRender = true;
        } else if (wState.draggingLook) {
          const dx = e.clientX - wState.lastLookX;
          const dy = e.clientY - wState.lastLookY;
          wState.lastLookX = e.clientX;
          wState.lastLookY = e.clientY;
          wState.yaw -= dx * 0.0046;
          wState.pitch = Math.max(-1.25, Math.min(1.25, wState.pitch - dy * 0.0038));
          engine.needsRender = true;
        }
        return;
      }
      if (engine.isPointerDown || !engine.houseGroup) return;
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      const hit = hitSelectionAt(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };
    const onPointerUp = (e) => {
      engine.isPointerDown = false;
      const wState = walkRef.current;
      if (wState.active) {
        wState.draggingLook = false;
        renderer.domElement.style.cursor = 'grab';
        if (
          pointerDown.button === 0
          && e.button === 0
          && document.pointerLockElement !== renderer.domElement
          && Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) <= 5
          && engine.houseGroup
        ) {
          // Click-to-Glide: click any floor or staircase surface to smoothly walk there!
          const rect = renderer.domElement.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const ndc = new THREE.Vector2(
              ((e.clientX - rect.left) / rect.width) * 2 - 1,
              -((e.clientY - rect.top) / rect.height) * 2 + 1,
            );
            raycaster.setFromCamera(ndc, camera);
            const hits = raycaster.intersectObjects(engine.houseGroup.children, true);
            for (const hit of hits) {
              let isFloorOrStair = Boolean(hit.object.userData?.walkableFloor);
              let cur = hit.object;
              while (!isFloorOrStair && cur) {
                if (cur.userData?.isStair) isFloorOrStair = true;
                cur = cur.parent;
              }
              if (isFloorOrStair && Math.abs(hit.point.y - wState.feetY) <= 3.6) {
                wState.glideTarget = { x: hit.point.x, z: hit.point.z };
                engine.needsRender = true;
                break;
              }
            }
          }
        }
        return;
      }
      if (pointerDown.button !== 0 || e.button !== 0) return;
      if (Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 5) return;
      const found = hitSelectionAt(e.clientX, e.clientY);
      if (typeof onSelectRef.current === 'function') {
        onSelectRef.current(found);
      }
    };
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    // ResizeObserver — re-fits active camera preset on Split <-> 3D resize if user hasn't manually orbited
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        setHudCompact(w < 640);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (latestBoundsRef.current && !userOrbitedRef.current && !walkRef.current.active) {
          const preset = activeCamPresetRef.current || 'iso';
          const pose = computeCameraPose(preset, latestBoundsRef.current, activeFloorElevationRef.current, w / h, camera.fov);
          engine.anim = null;
          camera.position.copy(pose.position);
          controls.target.copy(pose.target);
          controls.update();
        }
        engine.needsRender = true;
      }
    });
    ro.observe(host);

    // Idle-aware on-demand render loop (~0% idle CPU in Orbit mode, buttery 60fps physics & doors in Walk mode)
    const doorWorldPos = new THREE.Vector3();
    const animate = (nowMs) => {
      engine.rafId = requestAnimationFrame(animate);
      let shouldRender = engine.needsRender;
      const wState = walkRef.current;

      if (wState.active) {
        const now = nowMs || performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - (wState.lastFrameTime || now)) / 1000));
        wState.lastFrameTime = now;

        // Keyboard / touch movement + Q/E smooth turn
        const keys = wState.keys;
        let moveF = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + (wState.touchMove.f || 0);
        let moveR = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (wState.touchMove.r || 0);
        const turnDir = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);

        if (turnDir !== 0) {
          wState.yaw += turnDir * 1.85 * dt;
          shouldRender = true;
        }

        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.55 : 2.15;
        let vx = 0;
        let vz = 0;

        if (Math.abs(moveF) > 0.01 || Math.abs(moveR) > 0.01) {
          wState.glideTarget = null;
          const mag = Math.hypot(moveF, moveR);
          moveF /= mag;
          moveR /= mag;
          const fwdX = -Math.sin(wState.yaw);
          const fwdZ = -Math.cos(wState.yaw);
          const rightX = Math.cos(wState.yaw);
          const rightZ = -Math.sin(wState.yaw);
          vx = (fwdX * moveF + rightX * moveR) * speed;
          vz = (fwdZ * moveF + rightZ * moveR) * speed;
        } else if (wState.glideTarget) {
          const gdx = wState.glideTarget.x - wState.x;
          const gdz = wState.glideTarget.z - wState.z;
          const gdist = Math.hypot(gdx, gdz);
          if (gdist < 0.14) {
            wState.glideTarget = null;
          } else {
            const gSpeed = Math.min(2.6, Math.max(0.85, gdist * 2.2));
            vx = (gdx / gdist) * gSpeed;
            vz = (gdz / gdist) * gSpeed;
          }
        }

        const movedHoriz = Math.hypot(vx, vz) > 0.01;
        if (movedHoriz) {
          const nextX = wState.x + vx * dt;
          const nextZ = wState.z + vz * dt;
          const activeSegs = collidersRef.current[wState.floorIndex] || [];
          const resolved = resolveWalkCollision(nextX, nextZ, activeSegs);
          const actualDist = Math.hypot(resolved.x - wState.x, resolved.z - wState.z);
          wState.x = resolved.x;
          wState.z = resolved.z;

          if (wState.glideTarget && actualDist < 0.002) {
            wState.glideTarget = null;
          }

          const elev = evaluateWalkElevation(wState.x, wState.z, wState.feetY, planRef.current);
          wState.targetFeetY = elev.feetY;
          wState.onStair = elev.onStair;
          if (elev.floorIndex !== wState.floorIndex) {
            wState.floorIndex = elev.floorIndex;
            const nextFl = planRef.current?.floors?.[elev.floorIndex];
            if (nextFl && onSwitchFloorRef.current) {
              onSwitchFloorRef.current(nextFl.id);
            }
          }
          wState.bobPhase += actualDist * 5.2;
          shouldRender = true;
        }

        // Smooth elevation glide when stepping up/down stairs
        if (Math.abs(wState.targetFeetY - wState.feetY) > 0.002) {
          wState.feetY += (wState.targetFeetY - wState.feetY) * Math.min(1, dt * 14);
          shouldRender = true;
        } else {
          wState.feetY = wState.targetFeetY;
        }

        // Proximity-triggered animated doors (swing or glide smoothly open as you approach!)
        for (const da of engine.doorAnims || []) {
          da.obj.getWorldPosition(doorWorldPos);
          const hDist = Math.hypot(wState.x - doorWorldPos.x, wState.z - doorWorldPos.z);
          const vDist = Math.abs(wState.feetY - (doorWorldPos.y - 0.1));
          const isNear = hDist < 1.65 && vDist < 1.5;
          if (da.anim.kind === 'hinge') {
            const target = isNear ? da.anim.openRot : da.anim.restRot;
            if (Math.abs(target - da.anim.currentRot) > 0.004) {
              da.anim.currentRot += (target - da.anim.currentRot) * Math.min(1, dt * (isNear ? 6.5 : 4.0));
              da.obj.rotation.y = da.anim.currentRot;
              shouldRender = true;
            }
          } else if (da.anim.kind === 'slide') {
            const target = isNear ? da.anim.openX : da.anim.restX;
            if (Math.abs(target - da.anim.currentX) > 0.003) {
              da.anim.currentX += (target - da.anim.currentX) * Math.min(1, dt * (isNear ? 6.0 : 3.8));
              da.obj.position.x = da.anim.currentX;
              shouldRender = true;
            }
          }
        }

        if (shouldRender) {
          const eyeY = wState.feetY + PLAYER_EYE_HEIGHT + (movedHoriz ? Math.sin(wState.bobPhase) * 0.016 : 0);
          camera.position.set(wState.x, eyeY, wState.z);
          camera.rotation.order = 'YXZ';
          camera.rotation.y = wState.yaw;
          camera.rotation.x = wState.pitch;
          camera.rotation.z = 0;
          engine.walkLight.position.set(wState.x, eyeY - 0.1, wState.z);
          engine.needsRender = false;
          renderer.render(scene, camera);

          const deg = Math.round(((-wState.yaw * 180) / Math.PI));
          if (Math.abs(deg - engine.lastCompassDeg) >= 2) {
            engine.lastCompassDeg = deg;
            setCompassDeg(deg);
          }

          if (now - wState.lastHudPush > 75) {
            wState.lastHudPush = now;
            pushWalkHudSnapshot(wState);
          }
        }
        return;
      }

      if (engine.anim) {
        const elapsed = performance.now() - engine.anim.startTime;
        const rawT = Math.min(1, elapsed / engine.anim.duration);
        const eased = 1 - Math.pow(1 - rawT, 3);
        camera.position.lerpVectors(engine.anim.fromPos, engine.anim.toPos, eased);
        controls.target.lerpVectors(engine.anim.fromTarget, engine.anim.toTarget, eased);
        if (rawT >= 1) engine.anim = null;
        shouldRender = true;
      }

      const controlsMoved = controls.update();
      const minCamY = (engine.groundMesh.position.y ?? -0.2) + 0.35;
      if (camera.position.y < minCamY) {
        camera.position.y = minCamY;
        shouldRender = true;
      }

      if (shouldRender || controlsMoved) {
        engine.needsRender = false;
        renderer.render(scene, camera);

        // Update North compass rotation gently when azimuth shifts > 2 deg
        const az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
        const deg = Math.round((az * 180) / Math.PI);
        if (Math.abs(deg - engine.lastCompassDeg) >= 2) {
          engine.lastCompassDeg = deg;
          setCompassDeg(deg);
        }
      }
    };
    animate(performance.now());

    setWebglReady(true);
    setWebglError(null);

    return () => {
      cancelAnimationFrame(engine.rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (document.pointerLockElement === renderer.domElement) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      }
      walkRef.current.active = false;
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (engine.selectionOverlay) {
        scene.remove(engine.selectionOverlay);
        disposeObject3D(engine.selectionOverlay);
        engine.selectionOverlay = null;
      }
      if (engine.houseGroup) {
        scene.remove(engine.houseGroup);
        disposeObject3D(engine.houseGroup);
        engine.houseGroup = null;
      }
      if (engine.gridMat.map) {
        engine.gridMat.map.dispose();
      }
      if (engine.skyMat?.map) {
        engine.skyMat.map.dispose();
      }
      if (engine.envRT) engine.envRT.dispose();
      if (engine.pmrem) engine.pmrem.dispose();
      disposeObject3D(scene);
      disposeCachedTextures();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    hasFittedInitialRef.current = false;
      engineRef.current = null;
    };
  }, [pushWalkHudSnapshot]);

  // Capture-phase keyboard handler for Walk mode so WASD / Arrows / Q / E / Esc never trigger 2D drafting shortcuts
  useEffect(() => {
    if (!walkMode) return undefined;
    const walkKeys = new Set([
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'ShiftLeft', 'ShiftRight',
    ]);
    const onKeyDown = (e) => {
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        exitWalkMode('iso');
        return;
      }
      if (walkKeys.has(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        walkRef.current.keys.add(e.code);
        if (engineRef.current) engineRef.current.needsRender = true;
      }
    };
    const onKeyUp = (e) => {
      if (walkRef.current.keys.delete(e.code)) {
        if (engineRef.current) engineRef.current.needsRender = true;
      }
    };
    const onBlur = () => {
      walkRef.current.keys.clear();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [walkMode, exitWalkMode]);

  // Update lighting, IBL intensity, feathered grid & horizon fog (zero house geometry rebuild!)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const presetKey = LIGHTING_PRESETS[viewOptions.lighting] ? viewOptions.lighting : 'daylight';
    const cfg = LIGHTING_PRESETS[presetKey][theme === 'dark' ? 'dark' : 'light'];

    eng.scene.background = new THREE.Color(cfg.bg);
    eng.scene.environmentIntensity = cfg.envIntensity;
    eng.renderer.toneMappingExposure = cfg.exposure;
    eng.groundMat.color.set(cfg.ground);
    eng.hemiLight.color.set(cfg.hemiSky);
    eng.hemiLight.groundColor.set(cfg.hemiGround);
    eng.hemiLight.intensity = cfg.hemiIntensity;
    eng.sunLight.color.set(cfg.sunColor);
    eng.sunLight.intensity = cfg.sunIntensity;
    eng.fillLight.color.set(cfg.fillColor);
    eng.fillLight.intensity = cfg.fillIntensity;

    const nextTex = createFeatheredGridTexture(cfg.gridMajor, cfg.gridMinor);
    if (nextTex) {
      if (eng.gridMat.map) eng.gridMat.map.dispose();
      eng.gridMat.map = nextTex;
      eng.gridMat.needsUpdate = true;
    }

    // Update First-Person sky dome gradient to match Daylight / Golden / Studio / Dark preset
    if (eng.skyMat) {
      const skyStops = theme === 'dark'
        ? (presetKey === 'golden' ? ['#1E1B3A', '#47344E', '#2A222E'] : ['#091224', '#16243B', '#141D2B'])
        : (presetKey === 'golden' ? ['#839EC8', '#E8B89A', '#F3E3D3'] : ['#8AB7E8', '#D7E8F8', '#EEECE5']);
      const nextSky = createSkyDomeTexture(...skyStops);
      if (nextSky) {
        if (eng.skyMat.map) eng.skyMat.map.dispose();
        eng.skyMat.map = nextSky;
        eng.skyMat.needsUpdate = true;
      }
    }

    if (latestBoundsRef.current) {
      applySunAndFog(eng, latestBoundsRef.current, viewOptions.lighting, theme);
    } else {
      eng.needsRender = true;
    }
  }, [viewOptions.lighting, theme, webglReady, applySunAndFog]);

  // Avoid unnecessary 3D mesh rebuilds when activeFloorId changes while all floors are already rendered (e.g. climbing stairs in Walk mode)
  const sceneFloorFilterId = (viewOptions.showAllFloors || walkMode) ? null : activeFloorId;

  // Rebuild architectural 3D geometry ONLY when structural plan / cutaway / roof / floors / walkMode / theme changes
  useEffect(() => {
    const { group, stats, bounds } = buildHouseScene({
      plan,
      activeFloorId: sceneFloorFilterId,
      detectedRoomsByFloor,
      viewOptions: {
        cutaway: viewOptions.cutaway,
        showRoof: viewOptions.showRoof,
        showAllFloors: viewOptions.showAllFloors,
        firstPerson: walkMode,
      },
      theme,
    });
    latestBoundsRef.current = bounds;

    const eng = engineRef.current;
    if (eng) {
      if (eng.houseGroup) {
        eng.scene.remove(eng.houseGroup);
        disposeObject3D(eng.houseGroup);
      }
      eng.houseGroup = group;
      eng.scene.add(group);

      // Collect animated door pivots/panels for First-Person proximity opening
      const anims = [];
      group.traverse((obj) => {
        if (obj.userData?.doorAnim) {
          anims.push({ obj, anim: obj.userData.doorAnim });
        }
      });
      eng.doorAnims = anims;

      // Center ground plane & radial grid beneath lowest slab
      const groundY = Math.min(-0.208, (bounds.minY ?? -0.2) - 0.008);
      eng.groundMesh.position.set(bounds.center.x, groundY, bounds.center.z);
      eng.gridMesh.position.set(bounds.center.x, groundY + 0.003, bounds.center.z);
      const gridSpan = Math.max(36, Math.hypot(bounds.size.x, bounds.size.z) * 2.4);
      eng.gridMesh.scale.set(gridSpan / 40, gridSpan / 40, 1);

      applySunAndFog(eng, bounds, viewOptions.lighting, theme);

      // Fit camera on first build or when plan ID changes (exit walk mode if switching templates)
      const planChanged = plan?.id && lastPlanIdRef.current !== plan.id;
      if (planChanged && walkRef.current.active) {
        exitWalkMode('iso');
      }
      if (!hasFittedInitialRef.current || planChanged) {
        lastPlanIdRef.current = plan?.id || null;
        hasFittedInitialRef.current = true;
        if (!walkRef.current.active) {
          startCameraTransition('iso', true);
        }
      }
      eng.needsRender = true;
    } else {
      disposeObject3D(group);
    }

    setTelemetry((prev) => ({
      version: prev.version + 1,
      walls: stats.walls,
      rooms: stats.rooms,
      openings: stats.openings,
      furniture: stats.furniture,
    }));
  }, [
    plan,
    sceneFloorFilterId,
    detectedRoomsByFloor,
    viewOptions.cutaway,
    viewOptions.showRoof,
    viewOptions.showAllFloors,
    walkMode,
    theme,
    startCameraTransition,
    exitWalkMode,
    applySunAndFog,
    webglReady,
  ]);

  // Lightweight 3D selection highlight overlay (updates instantly without rebuilding house geometry!)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (eng.selectionOverlay) {
      eng.scene.remove(eng.selectionOverlay);
      disposeObject3D(eng.selectionOverlay);
      eng.selectionOverlay = null;
    }

    if (selection && !walkMode && eng.houseGroup) {
      const overlay = buildSelectionOverlay(eng.houseGroup, selection, theme);
      eng.selectionOverlay = overlay;
      eng.scene.add(overlay);
    }
    eng.needsRender = true;
  }, [selection, walkMode, theme, telemetry.version, webglReady]);

  // Handle external cameraPresetSeq triggers
  useEffect(() => {
    const seq = viewOptions.cameraPresetSeq;
    if (!seq || seq.nonce === undefined || seq.nonce === lastPresetNonceRef.current) return;
    lastPresetNonceRef.current = seq.nonce;
    startCameraTransition(seq.preset || 'iso', false);
  }, [viewOptions.cameraPresetSeq, startCameraTransition]);

  const updateOption = (patch) => {
    if (typeof onChangeViewOptions === 'function') {
      onChangeViewOptions({ ...viewOptions, ...patch });
    }
  };

  // Helper to read rooms from detectedRoomsByFloor whether passed as a Map or plain object map
  const readFloorRooms = useCallback((floorId) => {
    if (!floorId || !detectedRoomsByFloor) return [];
    if (detectedRoomsByFloor instanceof Map) return detectedRoomsByFloor.get(floorId) || [];
    return Array.isArray(detectedRoomsByFloor[floorId]) ? detectedRoomsByFloor[floorId] : [];
  }, [detectedRoomsByFloor]);

  // All navigable rooms across floors for the First-Person quick room jumper
  const walkRoomsList = useMemo(() => {
    const out = [];
    const floors = plan?.floors || [];
    floors.forEach((fl, fi) => {
      const rooms = readFloorRooms(fl.id);
      for (const r of rooms) {
        if (r.category === 'stairwell' || r.floorMaterial === 'void') continue;
        out.push({ floorId: fl.id, floorIndex: fi, floorTag: `${fi + 1}F`, roomId: r.id, roomName: r.name });
      }
    });
    return out;
  }, [plan?.floors, readFloorRooms]);

  const walkCurrentFloor = (plan?.floors || [])[walkHudInfo.floorIndex] || activeFloor;
  const walkCurrentFloorRooms = useMemo(
    () => (walkCurrentFloor ? readFloorRooms(walkCurrentFloor.id) : []),
    [walkCurrentFloor, readFloorRooms],
  );

  return (
    <div
      ref={rootRef}
      className="editor-3d-root"
      data-testid="editor-3d"
      data-walk-mode={walkMode ? 'true' : 'false'}
      data-scene-version={telemetry.version}
      data-scene-walls={telemetry.walls}
      data-scene-rooms={telemetry.rooms}
      data-scene-openings={telemetry.openings}
      data-scene-furniture={telemetry.furniture}
      data-webgl-ready={webglReady ? 'true' : 'false'}
    >
      <div ref={canvasHostRef} className="editor-3d-canvas-host" />

      {/* Minimal North Compass Badge (tracks live camera azimuth) */}
      {!webglError && (
        <button
          type="button"
          className="editor-3d-compass"
          onClick={() => (walkMode ? exitWalkMode('iso') : startCameraTransition('reset', false))}
          title={walkMode ? 'Exit Walk Mode & Reset Camera' : 'North compass — click to reset camera'}
          aria-label="Reset camera to hero view"
        >
          <span
            className="compass-needle"
            style={{ transform: `rotate(${compassDeg}deg)` }}
            aria-hidden="true"
          >
            <span className="compass-tip" />
          </span>
          <span className="compass-n">N</span>
        </button>
      )}

      {/* First-Person Live Location Badge & Interactive Architectural Mini-Map */}
      {walkMode && !webglError && (
        <>
          <div
            className="walk-location-pill"
            data-testid="walk-location-pill"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <span className="walk-floor-badge tabular-nums">{walkHudInfo.floorIndex + 1}F</span>
            <span className="walk-location-text">
              <strong>{walkHudInfo.roomName || walkHudInfo.floorName}</strong>
              <span className="walk-location-sub">
                {walkHudInfo.onStair ? 'Climbing Stairs' : walkHudInfo.floorName}
              </span>
            </span>
          </div>

          <WalkMiniMap
            floor={walkCurrentFloor}
            rooms={walkCurrentFloorRooms}
            player={walkHudInfo}
            theme={theme}
            onTeleport={(wx, wz) => teleportWalkTo(wx, wz, walkHudInfo.floorIndex)}
          />

          {/* Compact Touch Directional Pad on Narrow/Mobile Screens */}
          {hudCompact && (
            <div
              className="walk-touch-pad"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="walk-pad-btn walk-pad-up"
                aria-label="Walk forward"
                onPointerDown={() => { walkRef.current.touchMove.f = 1; if (engineRef.current) engineRef.current.needsRender = true; }}
                onPointerUp={() => { walkRef.current.touchMove.f = 0; }}
                onPointerLeave={() => { walkRef.current.touchMove.f = 0; }}
              >
                ▲
              </button>
              <button
                type="button"
                className="walk-pad-btn walk-pad-left"
                aria-label="Walk left"
                onPointerDown={() => { walkRef.current.touchMove.r = -1; if (engineRef.current) engineRef.current.needsRender = true; }}
                onPointerUp={() => { walkRef.current.touchMove.r = 0; }}
                onPointerLeave={() => { walkRef.current.touchMove.r = 0; }}
              >
                ◀
              </button>
              <button
                type="button"
                className="walk-pad-btn walk-pad-down"
                aria-label="Walk backward"
                onPointerDown={() => { walkRef.current.touchMove.f = -1; if (engineRef.current) engineRef.current.needsRender = true; }}
                onPointerUp={() => { walkRef.current.touchMove.f = 0; }}
                onPointerLeave={() => { walkRef.current.touchMove.f = 0; }}
              >
                ▼
              </button>
              <button
                type="button"
                className="walk-pad-btn walk-pad-right"
                aria-label="Walk right"
                onPointerDown={() => { walkRef.current.touchMove.r = 1; if (engineRef.current) engineRef.current.needsRender = true; }}
                onPointerUp={() => { walkRef.current.touchMove.r = 0; }}
                onPointerLeave={() => { walkRef.current.touchMove.r = 0; }}
              >
                ▶
              </button>
            </div>
          )}
        </>
      )}

      {webglError && (
        <div role="alert" className="editor-3d-error">
          <div className="editor-3d-error-title">3D WebGL Viewport Unavailable</div>
          <div className="editor-3d-error-desc">
            {webglError} You can continue designing in 2D Plan mode.
          </div>
        </div>
      )}

      {/* Floating 3D Studio HUD Pill Bar (Orbit Mode vs First-Person Walk Mode) */}
      {walkMode ? (
        <div
          className={`editor-3d-hud walk-hud-bar ${hudCompact ? 'is-compact' : ''}`}
          data-testid="walk-hud"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="hud-btn is-active"
            data-testid="exit-walk-btn"
            onClick={() => exitWalkMode('iso')}
            title="Exit First-Person Walkthrough (Esc)"
          >
            <CloseIcon size={12} />
            <span style={{ marginLeft: 4 }}>Exit Walk</span>
          </button>

          {floorCount > 1 && (
            <>
              <div className="hud-sep" aria-hidden="true" />
              {(plan?.floors || []).map((fl, idx) => (
                <button
                  key={fl.id}
                  type="button"
                  data-testid={`walk-floor-${idx + 1}`}
                  className={`hud-btn ${walkHudInfo.floorIndex === idx ? 'is-active' : ''}`}
                  onClick={() => enterWalkMode(fl.id)}
                  title={`Jump to ${fl.name}`}
                >
                  {idx + 1}F
                </button>
              ))}
            </>
          )}

          {walkRoomsList.length > 0 && (
            <>
              <div className="hud-sep" aria-hidden="true" />
              <select
                className="walk-room-select"
                aria-label="Jump to room"
                data-testid="walk-room-jump"
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const [fId, rId] = val.split('::');
                  enterWalkMode(fId, rId);
                }}
              >
                <option value="">Jump to room…</option>
                {walkRoomsList.map((entry) => (
                  <option key={`${entry.floorId}::${entry.roomId}`} value={`${entry.floorId}::${entry.roomId}`}>
                    {floorCount > 1 ? `${entry.floorTag} · ${entry.roomName}` : entry.roomName}
                  </option>
                ))}
              </select>
            </>
          )}

          {!hudCompact && (
            <>
              <div className="hud-sep" aria-hidden="true" />
              <button
                type="button"
                className={`hud-btn ${pointerLocked ? 'is-active' : ''}`}
                data-testid="walk-pointer-lock-btn"
                onClick={() => {
                  const canvas = engineRef.current?.renderer?.domElement;
                  if (!canvas) return;
                  if (document.pointerLockElement === canvas) {
                    document.exitPointerLock();
                  } else if (typeof canvas.requestPointerLock === 'function') {
                    canvas.requestPointerLock();
                  }
                }}
                title="Toggle FPS Mouse Look (Esc to release)"
              >
                {pointerLocked ? 'Mouse Locked' : 'FPS Look'}
              </button>
              <span className="walk-controls-hint">WASD · Drag Look · Click Floor</span>
            </>
          )}
        </div>
      ) : (
        <div
          className={`editor-3d-hud ${hudCompact ? 'is-compact' : ''}`}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={`hud-btn ${activeCamPreset === 'iso' ? 'is-active' : ''}`}
            data-testid="cam-iso"
            title="Isometric View"
            onClick={() => startCameraTransition('iso', false)}
          >
            Iso
          </button>
          <button
            type="button"
            className={`hud-btn ${activeCamPreset === 'top' ? 'is-active' : ''}`}
            data-testid="cam-top"
            title="Top-Down View"
            onClick={() => startCameraTransition('top', false)}
          >
            Top
          </button>
          <button
            type="button"
            className={`hud-btn ${activeCamPreset === 'eye' ? 'is-active' : ''}`}
            data-testid="cam-eye"
            title="Eye-Level Perspective"
            onClick={() => startCameraTransition('eye', false)}
          >
            Eye
          </button>
          <button
            type="button"
            className={`hud-btn hud-walk-btn ${walkMode ? 'is-active' : ''}`}
            data-testid="cam-walk"
            title="First-Person Walkthrough — Walk through rooms, doors, and stairs"
            onClick={() => enterWalkMode()}
          >
            <WalkIcon size={13} />
            <span>Walk</span>
          </button>
          <button
            type="button"
            className="hud-btn hud-icon-btn"
            data-testid="cam-reset"
            title="Reset Camera"
            aria-label="Reset Camera"
            onClick={() => startCameraTransition('reset', false)}
          >
            <RotateIcon size={13} />
          </button>

          <div className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            className={`hud-btn ${viewOptions.cutaway ? 'is-active' : ''}`}
            data-testid="toggle-cutaway"
            aria-pressed={viewOptions.cutaway}
            title="Toggle Low Cutaway Walls"
            onClick={() => updateOption({ cutaway: !viewOptions.cutaway })}
          >
            Cutaway
          </button>
          <button
            type="button"
            className={`hud-btn ${viewOptions.showRoof ? 'is-active' : ''}`}
            data-testid="toggle-roof"
            aria-pressed={viewOptions.showRoof}
            title="Toggle Roof & Ceilings"
            onClick={() => updateOption({ showRoof: !viewOptions.showRoof })}
          >
            Roof
          </button>
          <button
            type="button"
            className={`hud-btn ${viewOptions.showAllFloors && floorCount > 1 ? 'is-active' : ''} ${floorCount <= 1 ? 'is-subtle' : ''}`}
            data-testid="toggle-all-floors"
            aria-pressed={viewOptions.showAllFloors}
            title={floorCount > 1 ? 'Toggle All Floors vs Active Floor' : 'Multi-floor toggle (1 floor active)'}
            onClick={() => updateOption({ showAllFloors: !viewOptions.showAllFloors })}
          >
            {hudCompact ? 'Floors' : 'All Floors'}
          </button>

          <div className="hud-sep hud-sep-lighting" aria-hidden="true" />
          <span className="hud-compact-break" aria-hidden="true" />

          {['daylight', 'golden', 'studio'].map((preset) => (
            <button
              key={preset}
              type="button"
              className={`hud-btn ${viewOptions.lighting === preset ? 'is-active' : ''}`}
              data-testid={`lighting-${preset}`}
              aria-pressed={viewOptions.lighting === preset}
              onClick={() => updateOption({ lighting: preset })}
            >
              {preset === 'daylight' ? 'Daylight' : preset === 'golden' ? 'Golden' : 'Studio'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default Editor3D;
