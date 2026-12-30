import * as THREE from 'three';

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast 3D value noise with quintic interpolation (deterministic via seed offset)
function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let h =
    Math.imul(ix, 374761393) ^
    Math.imul(iy, 668265263) ^
    Math.imul(iz, 2147483647) ^
    Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function noise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;

  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = n000 + (n100 - n000) * u;
  const x10 = n010 + (n110 - n010) * u;
  const x01 = n001 + (n101 - n001) * u;
  const x11 = n011 + (n111 - n011) * u;

  const y0 = x00 + (x10 - x00) * v;
  const y1 = x01 + (x11 - x01) * v;

  return y0 + (y1 - y0) * w;
}

export function fbm3D(
  x: number,
  y: number,
  z: number,
  seed: number,
  octaves = 5,
  lacunarity = 2.04,
  gain = 0.5
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (noise3D(x * freq, y * freq, z * freq, seed + i * 97) * 2 - 1) * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / norm; // approx [-1, 1]
}

export function ridgedFbm3D(
  x: number,
  y: number,
  z: number,
  seed: number,
  octaves = 4
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(noise3D(x * freq, y * freq, z * freq, seed + i * 131) * 2 - 1);
    n = n * n * weight;
    weight = clamp(n * 1.7, 0.2, 1.0);
    sum += n * amp;
    norm += amp;
    freq *= 2.12;
    amp *= 0.5;
  }
  return sum / norm; // [0, 1]
}

// 12 classic 3D Simplex gradient directions
const SIMPLEX_GRAD3: ReadonlyArray<[number, number, number]> = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
];

function simplexGradDot(
  ix: number,
  iy: number,
  iz: number,
  seed: number,
  x: number,
  y: number,
  z: number
): number {
  let h =
    Math.imul(ix, 374761393) ^
    Math.imul(iy, 668265263) ^
    Math.imul(iz, 2147483647) ^
    Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const g = SIMPLEX_GRAD3[((h ^ (h >>> 16)) >>> 0) % 12];
  return g[0] * x + g[1] * y + g[2] * z;
}

const F3 = 1 / 3;
const G3 = 1 / 6;

/**
 * True isotropic 3D Simplex Noise in [-1, 1] with zero axis-aligned grid artifacts.
 * Evaluates seamlessly on 3D unit-sphere coordinates for organic coastlines and relief.
 */
export function simplex3D(xin: number, yin: number, zin: number, seed: number): number {
  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const k = Math.floor(zin + s);
  const t = (i + j + k) * G3;

  const x0 = xin - (i - t);
  const y0 = yin - (j - t);
  const z0 = zin - (k - t);

  let i1 = 0;
  let j1 = 0;
  let k1 = 0;
  let i2 = 0;
  let j2 = 0;
  let k2 = 0;

  if (x0 >= y0) {
    if (y0 >= z0) {
      i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
    } else if (x0 >= z0) {
      i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1;
    } else {
      i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1;
    }
  } else {
    if (y0 < z0) {
      i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1;
    } else if (x0 < z0) {
      i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1;
    } else {
      i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
    }
  }

  const x1 = x0 - i1 + G3;
  const y1 = y0 - j1 + G3;
  const z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3;
  const y2 = y0 - j2 + 2 * G3;
  const z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3;
  const y3 = y0 - 1 + 3 * G3;
  const z3 = z0 - 1 + 3 * G3;

  let n0 = 0;
  let n1 = 0;
  let n2 = 0;
  let n3 = 0;

  let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0) {
    t0 *= t0;
    n0 = t0 * t0 * simplexGradDot(i, j, k, seed, x0, y0, z0);
  }
  let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0) {
    t1 *= t1;
    n1 = t1 * t1 * simplexGradDot(i + i1, j + j1, k + k1, seed, x1, y1, z1);
  }
  let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0) {
    t2 *= t2;
    n2 = t2 * t2 * simplexGradDot(i + i2, j + j2, k + k2, seed, x2, y2, z2);
  }
  let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0) {
    t3 *= t3;
    n3 = t3 * t3 * simplexGradDot(i + 1, j + 1, k + 1, seed, x3, y3, z3);
  }

  return clamp(32 * (n0 + n1 + n2 + n3), -1, 1);
}

export function simplexFbm3D(
  x: number,
  y: number,
  z: number,
  seed: number,
  octaves = 4,
  lacunarity = 2.08,
  gain = 0.5
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += simplex3D(x * freq, y * freq, z * freq, seed + i * 109) * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / norm; // [-1, 1]
}

export function simplexRidged3D(
  x: number,
  y: number,
  z: number,
  seed: number,
  octaves = 3
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(simplex3D(x * freq, y * freq, z * freq, seed + i * 149));
    n = n * n * weight;
    weight = clamp(n * 1.65, 0.2, 1.0);
    sum += n * amp;
    norm += amp;
    freq *= 2.15;
    amp *= 0.5;
  }
  return sum / norm; // [0, 1]
}

// Six cube faces with outward right-handed basis (right x up = normal)
export interface CubeFaceBasis {
  name: string;
  normal: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
}

export const CUBE_FACES: CubeFaceBasis[] = [
  {
    name: '+X',
    normal: new THREE.Vector3(1, 0, 0),
    right: new THREE.Vector3(0, 0, -1),
    up: new THREE.Vector3(0, 1, 0),
  },
  {
    name: '-X',
    normal: new THREE.Vector3(-1, 0, 0),
    right: new THREE.Vector3(0, 0, 1),
    up: new THREE.Vector3(0, 1, 0),
  },
  {
    name: '+Y',
    normal: new THREE.Vector3(0, 1, 0),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 0, -1),
  },
  {
    name: '-Y',
    normal: new THREE.Vector3(0, -1, 0),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 0, 1),
  },
  {
    name: '+Z',
    normal: new THREE.Vector3(0, 0, 1),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
  },
  {
    name: '-Z',
    normal: new THREE.Vector3(0, 0, -1),
    right: new THREE.Vector3(-1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
  },
];

// Spherified cube projection reduces corner distortion vs naive normalize
export function cubePointToUnitSphere(
  faceIndex: number,
  u: number, // [-1, 1]
  v: number, // [-1, 1]
  out: THREE.Vector3
): THREE.Vector3 {
  const f = CUBE_FACES[faceIndex];
  const px = f.normal.x + f.right.x * u + f.up.x * v;
  const py = f.normal.y + f.right.y * u + f.up.y * v;
  const pz = f.normal.z + f.right.z * u + f.up.z * v;

  const x2 = px * px;
  const y2 = py * py;
  const z2 = pz * pz;

  const sx = px * Math.sqrt(Math.max(0, 1 - y2 * 0.5 - z2 * 0.5 + (y2 * z2) / 3));
  const sy = py * Math.sqrt(Math.max(0, 1 - z2 * 0.5 - x2 * 0.5 + (z2 * x2) / 3));
  const sz = pz * Math.sqrt(Math.max(0, 1 - x2 * 0.5 - y2 * 0.5 + (x2 * y2) / 3));

  return out.set(sx, sy, sz).normalize();
}

// Inverse mapping from unit sphere direction to cube face + [0..1] UV (approximate inverse of spherified cube via fast gnomonic + 2 Newton steps or analytical cube projection)
// For sampling elevations from arbitrary sphere directions, we project onto the cube and apply the exact inverse spherification.
function inverseSpherifyAxis(a: number, b: number, c: number): [number, number] {
  // Solve for cube coords (u, v) where major axis is +/-1 via 2 iterations of Newton-like refinement from gnomonic guess
  let u = a / c;
  let v = b / c;
  for (let i = 0; i < 3; i++) {
    const u2 = u * u;
    const v2 = v * v;
    const sx = u * Math.sqrt(Math.max(1e-6, 0.5 - v2 * 0.5 + v2 / 3));
    const sy = v * Math.sqrt(Math.max(1e-6, 0.5 - u2 * 0.5 + u2 / 3));
    const sz = Math.sqrt(Math.max(1e-6, 1 - u2 * 0.5 - v2 * 0.5 + (u2 * v2) / 3));
    const invLen = 1 / Math.hypot(sx, sy, sz);
    const rx = sx * invLen;
    const ry = sy * invLen;
    u += (a - rx) * 1.15;
    v += (b - ry) * 1.15;
    u = clamp(u, -1, 1);
    v = clamp(v, -1, 1);
  }
  return [u, v];
}

export function unitDirToFaceUV(
  dx: number,
  dy: number,
  dz: number
): { face: number; u01: number; v01: number } {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const az = Math.abs(dz);

  let face = 0;
  let u = 0;
  let v = 0;

  if (ax >= ay && ax >= az) {
    if (dx >= 0) {
      face = 0; // +X: right=-Z, up=+Y
      [u, v] = inverseSpherifyAxis(-dz, dy, dx);
    } else {
      face = 1; // -X: right=+Z, up=+Y
      [u, v] = inverseSpherifyAxis(dz, dy, -dx);
    }
  } else if (ay >= ax && ay >= az) {
    if (dy >= 0) {
      face = 2; // +Y: right=+X, up=-Z
      [u, v] = inverseSpherifyAxis(dx, -dz, dy);
    } else {
      face = 3; // -Y: right=+X, up=+Z
      [u, v] = inverseSpherifyAxis(dx, dz, -dy);
    }
  } else {
    if (dz >= 0) {
      face = 4; // +Z: right=+X, up=+Y
      [u, v] = inverseSpherifyAxis(dx, dy, dz);
    } else {
      face = 5; // -Z: right=-X, up=+Y
      [u, v] = inverseSpherifyAxis(-dx, dy, -dz);
    }
  }

  return {
    face,
    u01: clamp(u * 0.5 + 0.5, 0, 1),
    v01: clamp(v * 0.5 + 0.5, 0, 1),
  };
}

// Octahedral UV [0..1]^2 -> unit sphere direction (matches GLSL dirToOctUV exactly)
export function octUVToDir(u: number, v: number, out: THREE.Vector3): THREE.Vector3 {
  const ox = u * 2 - 1;
  const oy = v * 2 - 1;
  let x = ox;
  let y = oy;
  const z = 1 - Math.abs(ox) - Math.abs(oy);
  if (z < 0) {
    const oldX = x;
    x = (1 - Math.abs(y)) * (oldX >= 0 ? 1 : -1);
    y = (1 - Math.abs(oldX)) * (y >= 0 ? 1 : -1);
  }
  return out.set(x, y, z).normalize();
}
