import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getSurfaceBumpTexture,
  getSurfaceTexture,
} from './textures.js';

export function hashString(str) {
  const s = String(str || 'art');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function shiftColor(hex, factor) {
  const c = new THREE.Color(hex || '#8C6D46');
  if (factor >= 0) {
    c.lerp(new THREE.Color('#FFFFFF'), Math.min(1, factor));
  } else {
    c.lerp(new THREE.Color('#111827'), Math.min(1, -factor));
  }
  return c;
}

/**
 * Computes world-scaled planar box UVs so wood/fabric/marble/rug textures
 * never stretch awkwardly across thin or beveled parts.
 */
export function applyBoxWorldUVs(geometry, bw, bh, bd) {
  const pos = geometry.attributes?.position;
  const norm = geometry.attributes?.normal;
  const uv = geometry.attributes?.uv;
  if (!pos || !norm || !uv) return geometry;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uv.setXY(i, x + bw * 0.5, z + bd * 0.5);
    } else if (nx >= nz) {
      uv.setXY(i, z + bd * 0.5, y + bh * 0.5);
    } else {
      uv.setXY(i, x + bw * 0.5, y + bh * 0.5);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

export function makeMaterial(color, opts = {}) {
  const {
    roughness = 0.72,
    metalness = 0.04,
    transparent = false,
    opacity = 1,
    emissive = '#000000',
    emissiveIntensity = 0,
    side = THREE.FrontSide,
    textureKind = null,
    bumpScale = null,
  } = opts;
  const map = textureKind ? getSurfaceTexture(textureKind) : null;
  const bumpMap = textureKind ? getSurfaceBumpTexture(textureKind) : null;
  const resolvedBump = bumpScale !== null
    ? bumpScale
    : (bumpMap ? (textureKind === 'fabric' || textureKind === 'rug' ? 0.008 : 0.004) : 0);
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color || '#8C6D46'),
    map,
    bumpMap,
    bumpScale: resolvedBump,
    roughness,
    metalness,
    transparent,
    opacity,
    emissive,
    emissiveIntensity,
    side,
  });
}

export function addBox(group, w, h, d, x, y, z, mat, cast = true, receive = true) {
  const bw = Math.max(0.004, w);
  const bh = Math.max(0.004, h);
  const bd = Math.max(0.004, d);
  const geo = new THREE.BoxGeometry(bw, bh, bd);
  if (mat?.map || mat?.bumpMap) {
    applyBoxWorldUVs(geo, bw, bh, bd);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  group.add(mesh);
  return mesh;
}

export function addRoundedBox(group, w, h, d, x, y, z, mat, opts = {}) {
  const bw = Math.max(0.008, w);
  const bh = Math.max(0.008, h);
  const bd = Math.max(0.008, d);
  const maxR = Math.min(bw, bh, bd) * 0.45;
  const radius = Math.min(maxR, Math.max(0.004, opts.radius ?? Math.min(bw, bh, bd) * 0.14));
  const segments = opts.segments ?? 3;
  const geo = new RoundedBoxGeometry(bw, bh, bd, segments, radius);
  if (mat?.map || mat?.bumpMap) {
    applyBoxWorldUVs(geo, bw, bh, bd);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rx || opts.ry || opts.rz) {
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  }
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  group.add(mesh);
  return mesh;
}

export function addCyl(group, rTop, rBot, h, x, y, z, mat, segs = 18, cast = true, receive = true) {
  const geo = new THREE.CylinderGeometry(
    Math.max(0.002, rTop),
    Math.max(0.002, rBot),
    Math.max(0.004, h),
    segs,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  group.add(mesh);
  return mesh;
}

export function addSphere(group, r, x, y, z, mat, opts = {}) {
  const geo = new THREE.SphereGeometry(Math.max(0.004, r), opts.wSegs ?? 14, opts.hSegs ?? 10);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.sx || opts.sy || opts.sz) {
    mesh.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  group.add(mesh);
  return mesh;
}

/**
 * Turned sculptural profile via LatheGeometry (vases, bowls, shades, lamps, soaking tubs).
 * `profile` is an array of [radius, y] pairs.
 */
export function addLathe(group, profile, x, y, z, mat, opts = {}) {
  const pts = profile.map(([r, py]) => new THREE.Vector2(Math.max(0.001, r), py));
  const geo = new THREE.LatheGeometry(pts, opts.segs ?? 22);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.sx || opts.sy || opts.sz) {
    mesh.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  if (opts.rx || opts.ry || opts.rz) {
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  }
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  group.add(mesh);
  return mesh;
}

/**
 * Smooth 3D tubular curve along control points (arc lamp necks, faucets, bentwood chair backs, plant trunks).
 * `pts3D` is an array of [x, y, z] tuples.
 */
export function addTube(group, pts3D, radius, mat, opts = {}) {
  const vectors = pts3D.map(([px, py, pz]) => new THREE.Vector3(px, py, pz));
  const curve = new THREE.CatmullRomCurve3(vectors);
  const geo = new THREE.TubeGeometry(curve, opts.tubularSegs ?? 20, Math.max(0.003, radius), opts.radialSegs ?? 10, Boolean(opts.closed));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  group.add(mesh);
  return mesh;
}

/**
 * Builds an authentic soft square/rectangular pinched-corner pillow mesh:
 * puffed full center belly, gently pinched seams around perimeter, soft tapered corners.
 */
export function addSculptedPillow(group, w, h, thick, x, y, z, mat, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, thick, 8, 8, 3);
  const pos = geo.attributes.position;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const ht = thick * 0.5;

  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = hw > 0 ? px / hw : 0; // -1..1
    const ny = hh > 0 ? py / hh : 0; // -1..1
    const nz = ht > 0 ? pz / ht : 0; // -1..1

    // Soft pillow crown fullness in Z (plump center, pinched stitched edge seams)
    const edgeFactor = Math.max(0.08, (1 - nx * nx * 0.86) * (1 - ny * ny * 0.86));
    const puff = Math.pow(edgeFactor, 0.56);
    const newZ = pz * (0.18 + 1.05 * puff);

    // Subtle organic waist-pinch along edges + gentle soft corner rounding
    const waistX = 1 - 0.04 * (1 - ny * ny) + 0.025 * (nx * nx * ny * ny);
    const waistY = 1 - 0.04 * (1 - nx * nx) + 0.025 * (nx * nx * ny * ny);
    // Slight plush sag toward bottom
    const sag = -0.02 * h * (1 - nx * nx) * Math.max(0, -ny);
    pos.setXYZ(i, px * waistX, py * waistY + sag, newZ + 0.012 * Math.sin(nx * Math.PI) * (1 - Math.abs(nz)));
  }
  geo.computeVertexNormals();
  if (mat?.map || mat?.bumpMap) {
    applyBoxWorldUVs(geo, w, h, thick);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  group.add(mesh);
  return mesh;
}

/**
 * Curved botanical leaf blade (tapered organic fiddle/olive contour with midrib V-fold and graceful arch).
 */
export function addOrganicLeaf(group, len, wid, x, y, z, mat, opts = {}) {
  const segL = 5;
  const segW = 2;
  const geo = new THREE.PlaneGeometry(wid, len, segW, segL);
  const pos = geo.attributes.position;
  const curl = opts.curl ?? 0.24;
  const fold = opts.fold ?? 0.14;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / (wid * 0.5); // -1..1 across leaf width
    const vy = (pos.getY(i) / len) + 0.5;   // 0 (stem base) .. 1 (leaf tip)
    // Organic fiddle/broadleaf teardrop profile: narrow stem, lush wide upper-middle, pointed tip
    const profile = Math.sin(Math.pow(Math.max(0, Math.min(1, vy)), 0.72) * Math.PI) * (0.78 + 0.26 * Math.sin(vy * Math.PI * 1.6));
    const lx = ux * (wid * 0.5) * Math.max(0.06, profile);
    const ly = vy * len; // starts cleanly at stem (y=0) and extends to +len
    // Graceful downward longitudinal droop + crisp central V-fold along midrib
    const archZ = -curl * len * (vy * vy) + fold * wid * Math.abs(ux) * Math.sin(vy * Math.PI);
    pos.setXYZ(i, lx, ly, archZ);
  }
  geo.computeVertexNormals();

  const leafMat = mat.side === THREE.DoubleSide ? mat : mat.clone();
  leafMat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, leafMat);
  mesh.position.set(x, y, z);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  group.add(mesh);
  return mesh;
}

/**
 * Mid-century splayed tapered wood leg from top (xTop, h, zTop) to floor foot (xBot, 0, zBot),
 * with optional gleaming brushed-brass foot ferrule.
 */
export function addSplayedLeg(group, xTop, zTop, xBot, zBot, h, rTop, rBot, woodMat, brassMat = null) {
  const dx = xBot - xTop;
  const dz = zBot - zTop;
  const totalLen = Math.hypot(dx, h, dz);
  const midX = (xTop + xBot) * 0.5;
  const midY = h * 0.5;
  const midZ = (zTop + zBot) * 0.5;
  const dir = new THREE.Vector3(dx, -h, dz).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);

  const geo = new THREE.CylinderGeometry(rTop, rBot, totalLen, 12);
  const mesh = new THREE.Mesh(geo, woodMat);
  mesh.position.set(midX, midY, midZ);
  mesh.quaternion.copy(quat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  if (brassMat && h >= 0.08) {
    const fLen = Math.min(0.038, totalLen * 0.25);
    const fGeo = new THREE.CylinderGeometry(rBot * 1.08, rBot * 0.96, fLen, 12);
    const fMesh = new THREE.Mesh(fGeo, brassMat);
    fMesh.position.set(
      xBot - dir.x * (fLen * 0.5),
      fLen * 0.5,
      zBot - dir.z * (fLen * 0.5),
    );
    fMesh.quaternion.copy(quat);
    group.add(fMesh);
  }
  return mesh;
}

/**
 * Smooth curved draped woven throw blanket extruded along an arch/wrap path over an armrest or bed edge.
 */
export function addDrapedThrow(group, path2D, width, thickness, x, y, z, mat, axis = 'x') {
  const curvePts = path2D.map(([px, py]) => new THREE.Vector2(px, py));
  const curve = new THREE.SplineCurve(curvePts);
  const sampled = curve.getPoints(16);
  const shape = new THREE.Shape();
  const ht = thickness * 0.5;

  // Offset ribbon polygon along curve normals
  const upper = [];
  const lower = [];
  for (let i = 0; i < sampled.length; i += 1) {
    const prev = sampled[Math.max(0, i - 1)];
    const next = sampled[Math.min(sampled.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    upper.push([sampled[i].x + nx * ht, sampled[i].y + ny * ht]);
    lower.push([sampled[i].x - nx * ht, sampled[i].y - ny * ht]);
  }
  shape.moveTo(upper[0][0], upper[0][1]);
  for (let i = 1; i < upper.length; i += 1) shape.lineTo(upper[i][0], upper[i][1]);
  for (let i = lower.length - 1; i >= 0; i -= 1) shape.lineTo(lower[i][0], lower[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -width * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  if (axis === 'z') {
    mesh.rotation.y = Math.PI * 0.5;
  }
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/**
 * Beveled hardcover art book with recessed cream page block and distinct colored cover boards.
 */
export function addHardcoverBook(group, w, h, d, x, y, z, coverColor, rotY = 0) {
  const coverMat = makeMaterial(coverColor, { roughness: 0.68 });
  const pageMat = makeMaterial('#F5EFE3', { roughness: 0.88 });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const coverT = Math.min(0.005, h * 0.18);
  addRoundedBox(g, w, coverT, d, 0, h - coverT * 0.5, 0, coverMat, { radius: 0.002, segments: 2 });
  addRoundedBox(g, w, coverT, d, 0, coverT * 0.5, 0, coverMat, { radius: 0.002, segments: 2 });
  addBox(g, coverT * 1.4, h, d, -w * 0.5 + coverT * 0.7, h * 0.5, 0, coverMat);
  addBox(g, w - 0.012, h - coverT * 2, d - 0.012, 0.004, h * 0.5, 0, pageMat, false, true);
  group.add(g);
  return g;
}

/**
 * Sculpted turned ceramic amphora vase (`LatheGeometry`) with delicate curved olive branches (`TubeGeometry` + `addOrganicLeaf`).
 */
export function addCeramicVaseWithBranches(group, x, y, z, opts = {}) {
  const s = opts.scale ?? 1.0;
  const vaseMat = makeMaterial(opts.vaseColor || '#EFE9DF', { roughness: 0.36, metalness: 0.04 });
  const stemMat = makeMaterial('#594431', { roughness: 0.78 });
  const leafDark = makeMaterial('#3E5E41', { roughness: 0.56, side: THREE.DoubleSide });
  const leafLight = makeMaterial('#5A7C59', { roughness: 0.54, side: THREE.DoubleSide });

  // Sculpted stoneware amphora silhouette
  const profile = [
    [0.001, 0],
    [0.046 * s, 0],
    [0.068 * s, 0.045 * s],
    [0.076 * s, 0.105 * s],
    [0.056 * s, 0.165 * s],
    [0.03 * s, 0.205 * s],
    [0.036 * s, 0.23 * s],
    [0.028 * s, 0.232 * s],
    [0.024 * s, 0.2 * s],
  ];
  addLathe(group, profile, x, y, z, vaseMat, { segs: 20 });

  if (opts.branches === false) return;
  const neckY = y + 0.21 * s;
  const sprigs = [
    { pts: [[x, neckY, z], [x - 0.03 * s, neckY + 0.09 * s, z + 0.015 * s], [x - 0.085 * s, neckY + 0.19 * s, z + 0.035 * s]], yaw: 2.3 },
    { pts: [[x, neckY, z], [x + 0.035 * s, neckY + 0.1 * s, z - 0.015 * s], [x + 0.09 * s, neckY + 0.21 * s, z - 0.03 * s]], yaw: -0.6 },
    { pts: [[x, neckY, z], [x - 0.01 * s, neckY + 0.12 * s, z - 0.03 * s], [x - 0.025 * s, neckY + 0.25 * s, z - 0.055 * s]], yaw: 0.9 },
  ];
  sprigs.forEach((sp, idx) => {
    addTube(group, sp.pts, 0.0038 * s, stemMat, { tubularSegs: 8, radialSegs: 6, cast: false });
    const mid = sp.pts[1];
    const tip = sp.pts[2];
    const mat = idx % 2 === 0 ? leafDark : leafLight;
    addOrganicLeaf(group, 0.085 * s, 0.042 * s, mid[0], mid[1], mid[2], mat, { rx: 0.65, ry: sp.yaw + 0.7, curl: 0.28, cast: false });
    addOrganicLeaf(group, 0.08 * s, 0.038 * s, mid[0], mid[1] + 0.02 * s, mid[2], leafLight, { rx: 0.55, ry: sp.yaw - 0.8, curl: 0.25, cast: false });
    addOrganicLeaf(group, 0.09 * s, 0.044 * s, tip[0], tip[1], tip[2], mat, { rx: 0.75, ry: sp.yaw, curl: 0.3, cast: false });
  });
}

/**
 * Turned ceramic pedestal fruit bowl with sculpted glossy citrus & apples.
 */
export function addFruitBowl(group, x, y, z, scale = 1.0) {
  const s = scale;
  const bowlMat = makeMaterial('#F1ECE2', { roughness: 0.34, metalness: 0.04 });
  const profile = [
    [0.001, 0],
    [0.068 * s, 0],
    [0.062 * s, 0.024 * s],
    [0.095 * s, 0.042 * s],
    [0.145 * s, 0.075 * s],
    [0.165 * s, 0.095 * s],
    [0.155 * s, 0.097 * s],
    [0.132 * s, 0.074 * s],
    [0.065 * s, 0.044 * s],
    [0.001, 0.04 * s],
  ];
  addLathe(group, profile, x, y, z, bowlMat, { segs: 22 });

  const fruits = [
    { dx: -0.045, dy: 0.075, dz: 0.02, r: 0.038, col: '#E3933E' },
    { dx: 0.042, dy: 0.072, dz: -0.015, r: 0.036, col: '#84A85B' },
    { dx: 0.01, dy: 0.074, dz: 0.048, r: 0.034, col: '#E8BD4A' },
    { dx: -0.012, dy: 0.096, dz: -0.025, r: 0.037, col: '#CC6248' },
  ];
  for (const f of fruits) {
    addSphere(group, f.r * s, x + f.dx * s, y + f.dy * s, z + f.dz * s, makeMaterial(f.col, { roughness: 0.42 }), {
      wSegs: 12, hSegs: 10, sx: 1, sy: 0.94, sz: 1, cast: false,
    });
  }
}

/**
 * Recessed architectural Shaker cabinet/wardrobe door with 4 mitered stiles/rails + brass handle.
 */
export function addShakerDoor(group, w, h, x, y, z, doorMat, panelMat, handleMat, handleSide = 1, handlePos = 'mid') {
  const frameW = Math.min(0.055, w * 0.16);
  const depth = 0.02;
  // Recessed inner panel
  addBox(group, w - frameW * 1.4, h - frameW * 1.4, 0.01, x, y, z - 0.004, panelMat, false, true);
  // 4 Shaker frame rails/stiles
  addBox(group, w, frameW, depth, x, y + h * 0.5 - frameW * 0.5, z, doorMat);
  addBox(group, w, frameW, depth, x, y - h * 0.5 + frameW * 0.5, z, doorMat);
  addBox(group, frameW, h - frameW * 2, depth, x - w * 0.5 + frameW * 0.5, y, z, doorMat);
  addBox(group, frameW, h - frameW * 2, depth, x + w * 0.5 - frameW * 0.5, y, z, doorMat);

  if (handleMat) {
    const hx = x + handleSide * (w * 0.5 - frameW * 0.55);
    const hy = handlePos === 'top' ? y + h * 0.3 : y;
    const hLen = Math.min(0.18, h * 0.28);
    // Brass bar handle with twin standoffs
    addCyl(group, 0.006, 0.006, hLen, hx, hy, z + 0.024, handleMat, 10, false, false);
    for (const sy of [-hLen * 0.38, hLen * 0.38]) {
      const stand = addCyl(group, 0.0045, 0.0045, 0.02, hx, hy + sy, z + 0.014, handleMat, 8, false, false);
      stand.rotation.x = Math.PI * 0.5;
    }
  }
}

/**
 * Designer turned ceramic table/bedside lamp with sculpted amphora base, brass neck,
 * warm glowing linen shade, and turned brass finial.
 */
export function addTableLamp(group, x, y, z, opts = {}) {
  const s = opts.scale ?? 1.0;
  const baseMat = makeMaterial(opts.baseColor || '#E5DDD0', { roughness: 0.42, metalness: 0.06 });
  const brassMat = makeMaterial('#CFA86B', { roughness: 0.22, metalness: 0.88 });
  const shadeMat = makeMaterial('#FAF4E8', {
    roughness: 0.84,
    emissive: '#FFE1A2',
    emissiveIntensity: opts.glow ?? 0.48,
    side: THREE.DoubleSide,
  });

  // Sculpted bulbous ribbed ceramic vase lamp base
  const baseProfile = [
    [0.001, 0],
    [0.056 * s, 0],
    [0.072 * s, 0.035 * s],
    [0.088 * s, 0.1 * s],
    [0.076 * s, 0.165 * s],
    [0.036 * s, 0.205 * s],
    [0.024 * s, 0.225 * s],
  ];
  addLathe(group, baseProfile, x, y, z, baseMat, { segs: 20 });
  addCyl(group, 0.014 * s, 0.018 * s, 0.045 * s, x, y + 0.24 * s, z, brassMat, 12, false, false);

  // Flared tapered warm linen drum shade (open top & bottom)
  const shadeProfile = [
    [0.145 * s, 0.23 * s],
    [0.125 * s, 0.34 * s],
    [0.108 * s, 0.42 * s],
  ];
  addLathe(group, shadeProfile, x, y, z, shadeMat, { segs: 22, cast: false, receive: false });
  // Brass top finial & warm glowing inner bulb
  addSphere(group, 0.012 * s, x, y + 0.44 * s, z, brassMat, { wSegs: 10, hSegs: 8, cast: false });
  addSphere(group, 0.026 * s, x, y + 0.31 * s, z, makeMaterial('#FFFDF7', { emissive: '#FFE8B0', emissiveIntensity: 1.0 }), {
    wSegs: 10, hSegs: 8, cast: false, receive: false,
  });
}
