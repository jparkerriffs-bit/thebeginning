import * as THREE from 'three';

/**
 * Procedural 3D low-poly faceted fireball/meteor model inspired by stylized
 * crystalline flame art:
 *  - Incandescent white-gold glowing core + additive halo at the leading nose (+Z)
 *  - Jagged swept-back faceted flame crown claws embracing the core
 *  - Multi-layer tapered faceted flame & smoky-ember tail streaming behind (-Z)
 *  - Detached faceted ember shards drifting along the plume
 */

export interface Fireball3DVisual {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  haloSprite: THREE.Sprite;
  crownGroup: THREE.Group;
  tailGroup: THREE.Group;
  outerTailMesh: THREE.Mesh;
  shards: Array<{
    mesh: THREE.Mesh;
    baseRadius: number;
    angle: number;
    phase: number;
    speed: number;
    zMin: number;
    zMax: number;
  }>;
  seed: number;
}

interface SharedFireballAssets {
  coreGeo: THREE.BufferGeometry;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
  crownGeo: THREE.BufferGeometry;
  crownMat: THREE.MeshBasicMaterial;
  innerTailGeo: THREE.BufferGeometry;
  innerTailMat: THREE.MeshBasicMaterial;
  outerTailGeo: THREE.BufferGeometry;
  outerTailMat: THREE.MeshBasicMaterial;
  smokeTailGeo: THREE.BufferGeometry;
  smokeTailMat: THREE.MeshBasicMaterial;
  shardGeo: THREE.BufferGeometry;
  shardMatHot: THREE.MeshBasicMaterial;
  shardMatEmber: THREE.MeshBasicMaterial;
}

export type Fireball3DTheme = 'fire' | 'water';

let cachedFireAssets: SharedFireballAssets | null = null;
let cachedWaterAssets: SharedFireballAssets | null = null;

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Converts geometry to non-indexed triangles and bakes vibrant per-facet low-poly
 * flame color gradients + crisp facet contrast so every polygon pops like
 * stylized crystal fire regardless of scene lighting.
 */
function bakeFacetedFlameColors(
  indexedGeo: THREE.BufferGeometry,
  colorAt: (
    x: number,
    y: number,
    z: number,
    facetNoise: number,
    nx: number,
    ny: number,
    nz: number,
  ) => THREE.Color,
): THREE.BufferGeometry {
  const geo = indexedGeo.index ? indexedGeo.toNonIndexed() : indexedGeo.clone();
  indexedGeo.dispose();
  geo.computeVertexNormals();

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const facetNoise = hash3(cx * 3.1, cy * 3.1, cz * 3.1);

    // Compute per-face normal for crisp crystalline low-poly shading
    const fnx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
    const fny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const fnz = (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const c = colorAt(
        pos.getX(idx),
        pos.getY(idx),
        pos.getZ(idx),
        facetNoise,
        fnx,
        fny,
        fnz,
      );
      colors[idx * 3] = c.r;
      colors[idx * 3 + 1] = c.g;
      colors[idx * 3 + 2] = c.b;
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.userData.sharedAsset = true;
  return geo;
}

function createGlowTexture(theme: Fireball3DTheme = 'fire'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  if (theme === 'water') {
    grad.addColorStop(0.0, 'rgba(240, 255, 255, 1.0)');
    grad.addColorStop(0.24, 'rgba(130, 244, 255, 0.94)');
    grad.addColorStop(0.52, 'rgba(32, 184, 255, 0.58)');
    grad.addColorStop(0.78, 'rgba(10, 96, 196, 0.22)');
    grad.addColorStop(1.0, 'rgba(6, 48, 130, 0.0)');
  } else {
    grad.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
    grad.addColorStop(0.24, 'rgba(255, 232, 130, 0.92)');
    grad.addColorStop(0.52, 'rgba(255, 135, 36, 0.55)');
    grad.addColorStop(0.78, 'rgba(220, 48, 12, 0.18)');
    grad.addColorStop(1.0, 'rgba(180, 20, 0, 0.0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the jagged faceted flame shell / claws wrapping the front-sides of the
 * glowing core (leaving the blazing nose exposed at +Z while sweeping jagged
 * low-poly flame tongues backward along -Z).
 */
function buildFacetedFlameCrownGeo(
  palette: [number, number, number] = [0xfff07a, 0xff7e1a, 0xc9260a],
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Main faceted flame collar hugging the core (open at front nose +Z)
  const collar = new THREE.SphereGeometry(0.88, 12, 9, 0, Math.PI * 2, 0.58, Math.PI - 0.58);
  // Rotate so pole opening faces +Z (leading nose) and closed rear tapers toward -Z
  collar.rotateX(Math.PI / 2);
  const pos = collar.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const angle = Math.atan2(y, x);
    const radial = Math.hypot(x, y);
    // Jagged flame claws around the rim + swept-back taper toward -Z
    const clawWave =
      Math.sin(angle * 7 + z * 2.4) * 0.16 +
      Math.cos(angle * 4 - z * 3.1) * 0.12;
    const jitter = (hash3(x * 4, y * 4, z * 4) - 0.5) * 0.14;
    const radialScale = 1.0 + clawWave + jitter;
    x *= radialScale;
    y *= radialScale;
    // Pull rear vertices backward into swept flame ridges
    if (z < 0) {
      z = z * 1.65 - Math.max(0, clawWave) * 0.65;
    } else if (radial > 0.35) {
      // Curl front-edge flame tips slightly forward over the glowing core like claws
      z += Math.max(0, clawWave) * 0.55;
    }
    pos.setXYZ(i, x, y, z);
  }
  parts.push(collar);

  // 2. Ring of 9 sculpted curved low-poly flame spikes/horns flaring backward
  const spikeCount = 9;
  for (let s = 0; s < spikeCount; s++) {
    const theta = (s / spikeCount) * Math.PI * 2 + (s % 2) * 0.14;
    const spikeLen = 1.25 + (s % 3) * 0.35;
    const spikeRad = 0.24 + (s % 2) * 0.08;
    const cone = new THREE.ConeGeometry(spikeRad, spikeLen, 4, 3);
    // Orient cone so base sits near core and tip trails toward -Z & slightly outward
    cone.rotateX(-Math.PI / 2);
    const cPos = cone.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const lx = cPos.getX(i);
      const ly = cPos.getY(i);
      const lz = cPos.getZ(i);
      // t = 0 at base (+spikeLen/2), t = 1 at trailing tip (-spikeLen/2)
      const t = THREE.MathUtils.clamp((spikeLen * 0.5 - lz) / spikeLen, 0, 1);
      // Flare outward at mid-section then curl gracefully back toward tail
      const flare = Math.sin(t * Math.PI) * 0.34 - t * t * 0.12;
      const twist = t * 0.45 * (s % 2 === 0 ? 1 : -1);
      const rx = lx * Math.cos(twist) - (ly + flare) * Math.sin(twist);
      const ry = lx * Math.sin(twist) + (ly + flare) * Math.cos(twist);
      cPos.setXYZ(i, rx, ry, lz - spikeLen * 0.45);
    }
    // Place on perimeter around the glowing core
    const ringR = 0.68;
    cone.translate(0, ringR, 0.18);
    cone.rotateZ(theta);
    parts.push(cone);
  }

  // Merge all non-indexed triangles into one crisp low-poly geometry
  const merged = mergeBufferGeometriesSimple(parts);
  for (const p of parts) p.dispose();

  const cGold = new THREE.Color(palette[0]);
  const cOrange = new THREE.Color(palette[1]);
  const cCrimson = new THREE.Color(palette[2]);

  return bakeFacetedFlameColors(merged, (x, y, z, facetNoise, nx, ny, nz) => {
    // Near +Z core = bright golden yellow; trailing -Z tips = fiery orange/crimson
    const t = THREE.MathUtils.clamp((0.55 - z) / 2.25, 0, 1);
    const radial = THREE.MathUtils.clamp(Math.hypot(x, y) / 1.35, 0, 1);
    const heat = THREE.MathUtils.clamp(t * 0.78 + radial * 0.28, 0, 1);
    const col = new THREE.Color();
    if (heat < 0.48) {
      col.lerpColors(cGold, cOrange, heat / 0.48);
    } else {
      col.lerpColors(cOrange, cCrimson, (heat - 0.48) / 0.52);
    }
    // Crisp low-poly crystal facet contrast from normal + deterministic facet jitter
    const rimLight = Math.max(0, nx * 0.35 + ny * 0.55 + nz * 0.45);
    const shade = 0.78 + facetNoise * 0.28 + rimLight * 0.22;
    col.multiplyScalar(shade);
    return col;
  });
}

/**
 * Builds a swept, jagged, twisted low-poly flame tail cone trailing along -Z.
 */
function buildFacetedTailGeo(
  length: number,
  baseRadius: number,
  radialSegs: number,
  heightSegs: number,
  twistTurns: number,
  jagAmp: number,
  palette: [number, number, number],
): THREE.BufferGeometry {
  const raw = new THREE.ConeGeometry(baseRadius, length, radialSegs, heightSegs, true);
  // Tip at -length/2 (trailing behind), wide base at +length/2 (attached to core)
  raw.rotateX(-Math.PI / 2);
  raw.translate(0, 0, -length * 0.5 - 0.1);

  const pos = raw.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((-0.1 - z) / length, 0, 1);
    const angle = Math.atan2(y, x);
    // Subtle fiery S-curve sway + jagged low-poly flame ridges
    const jag =
      1.0 +
      Math.sin(angle * 5 + t * 9.0) * jagAmp * (0.35 + t * 0.65) +
      (hash3(x * 5, y * 5, z * 2.5) - 0.5) * jagAmp * 0.9;
    const twist = t * Math.PI * 2 * twistTurns;
    const sx = x * jag;
    const sy = y * jag;
    x = sx * Math.cos(twist) - sy * Math.sin(twist) + Math.sin(t * 5.2) * 0.16 * t;
    y = sx * Math.sin(twist) + sy * Math.cos(twist) + Math.cos(t * 4.4) * 0.14 * t;
    pos.setXYZ(i, x, y, z);
  }

  const c0 = new THREE.Color(palette[0]);
  const c1 = new THREE.Color(palette[1]);
  const c2 = new THREE.Color(palette[2]);

  return bakeFacetedFlameColors(raw, (_x, _y, z, facetNoise, nx, ny, nz) => {
    const t = THREE.MathUtils.clamp((-0.1 - z) / length, 0, 1);
    const col = new THREE.Color();
    if (t < 0.45) {
      col.lerpColors(c0, c1, t / 0.45);
    } else {
      col.lerpColors(c1, c2, (t - 0.45) / 0.55);
    }
    const rim = Math.max(0, nx * 0.3 + ny * 0.5 + nz * 0.4);
    col.multiplyScalar(0.74 + facetNoise * 0.32 + rim * 0.2);
    return col;
  });
}

function mergeBufferGeometriesSimple(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.getAttribute('position').count;
  }
  const positions = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset);
    offset += pos.count * 3;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return merged;
}

function getSharedFireballAssets(
  theme: Fireball3DTheme = 'fire',
): SharedFireballAssets {
  if (theme === 'water' && cachedWaterAssets) return cachedWaterAssets;
  if (theme === 'fire' && cachedFireAssets) return cachedFireAssets;

  const isWater = theme === 'water';

  // 1. Blazing inner core (white-gold for fire, ice-foam aqua for water)
  const coreGeo = new THREE.IcosahedronGeometry(0.66, 2);
  coreGeo.userData.sharedAsset = true;
  const coreMat = new THREE.MeshBasicMaterial({
    color: isWater ? 0xe6fcff : 0xfff8c8,
  });
  coreMat.userData.sharedAsset = true;

  // 2. Soft additive core glow halo
  const glowTex = createGlowTexture(theme);
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: isWater ? 0x5ae2ff : 0xffd26b,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  haloMat.userData.sharedAsset = true;

  // 3. Faceted low-poly crown & swept splash/flame claws
  const crownGeo = buildFacetedFlameCrownGeo(
    isWater ? [0xd0fbff, 0x2ec4ff, 0x0b58b8] : [0xfff07a, 0xff7e1a, 0xc9260a],
  );
  const crownMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  crownMat.userData.sharedAsset = true;

  // 4. Inner blazing/rushing tail
  const innerTailGeo = buildFacetedTailGeo(
    3.7,
    0.72,
    8,
    6,
    0.35,
    0.34,
    isWater ? [0xbcf8ff, 0x22b2ff, 0x094da6] : [0xffe86b, 0xff7014, 0xba1c09],
  );
  const innerTailMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  innerTailMat.userData.sharedAsset = true;

  // 5. Outer luminous additive mantle
  const outerTailGeo = buildFacetedTailGeo(
    4.6,
    0.96,
    7,
    6,
    -0.4,
    0.42,
    isWater ? [0x8ef2ff, 0x1c98f2, 0x083882] : [0xffbe3b, 0xff540f, 0x8f1206],
  );
  const outerTailMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  outerTailMat.userData.sharedAsset = true;

  // 6. Trailing mist / smoky wake wisps
  const smokeTailGeo = buildFacetedTailGeo(
    5.4,
    1.08,
    6,
    5,
    0.22,
    0.48,
    isWater ? [0x6ce4ff, 0x1e78c8, 0x0c3468] : [0xd94312, 0x7a1c0e, 0x2c0e0c],
  );
  const smokeTailMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: isWater ? 0.42 : 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  smokeTailMat.userData.sharedAsset = true;

  // 7. Detached diamond crystal droplets / ember shards
  const shardGeo = new THREE.OctahedronGeometry(0.14, 0);
  shardGeo.scale(0.65, 0.65, 2.2);
  shardGeo.userData.sharedAsset = true;

  const shardMatHot = new THREE.MeshBasicMaterial({
    color: isWater ? 0xcbfaff : 0xffd24a,
  });
  shardMatHot.userData.sharedAsset = true;

  const shardMatEmber = new THREE.MeshBasicMaterial({
    color: isWater ? 0x26b6ff : 0xff5a14,
  });
  shardMatEmber.userData.sharedAsset = true;

  const built: SharedFireballAssets = {
    coreGeo,
    coreMat,
    haloMat,
    crownGeo,
    crownMat,
    innerTailGeo,
    innerTailMat,
    outerTailGeo,
    outerTailMat,
    smokeTailGeo,
    smokeTailMat,
    shardGeo,
    shardMatHot,
    shardMatEmber,
  };
  if (isWater) {
    cachedWaterAssets = built;
  } else {
    cachedFireAssets = built;
  }
  return built;
}

/**
 * Instantiates a 3D low-poly stylized Firestorm / Volcano comet model
 * oriented with its glowing core facing +Z and tail trailing along -Z.
 */
export function createFireball3DModel(
  scale = 1.0,
  theme: Fireball3DTheme = 'fire',
): Fireball3DVisual {
  const assets = getSharedFireballAssets(theme);
  const seed = Math.random() * 100;

  const group = new THREE.Group();
  group.scale.setScalar(scale);

  // Leading white-gold core
  const coreMesh = new THREE.Mesh(assets.coreGeo, assets.coreMat);
  coreMesh.position.set(0, 0, 0.24);
  group.add(coreMesh);

  // Soft additive glow sprite centered on the core
  const haloSprite = new THREE.Sprite(assets.haloMat);
  haloSprite.position.set(0, 0, 0.28);
  haloSprite.scale.set(2.55, 2.55, 1);
  group.add(haloSprite);

  // Faceted flame crown wrapping around the core
  const crownGroup = new THREE.Group();
  const crownMesh = new THREE.Mesh(assets.crownGeo, assets.crownMat);
  crownGroup.add(crownMesh);
  group.add(crownGroup);

  // Multi-layered low-poly swept flame tail
  const tailGroup = new THREE.Group();
  const innerTailMesh = new THREE.Mesh(assets.innerTailGeo, assets.innerTailMat);
  const outerTailMesh = new THREE.Mesh(assets.outerTailGeo, assets.outerTailMat);
  const smokeTailMesh = new THREE.Mesh(assets.smokeTailGeo, assets.smokeTailMat);
  tailGroup.add(smokeTailMesh);
  tailGroup.add(innerTailMesh);
  tailGroup.add(outerTailMesh);
  group.add(tailGroup);

  // Detached floating low-poly ember shards streaming behind
  const shards: Fireball3DVisual['shards'] = [];
  const shardCount = 9;
  for (let i = 0; i < shardCount; i++) {
    const isHot = i < 4;
    const mesh = new THREE.Mesh(
      assets.shardGeo,
      isHot ? assets.shardMatHot : assets.shardMatEmber,
    );
    const sScale = 0.65 + hash3(i, seed, 1.7) * 0.85;
    mesh.scale.setScalar(sScale);
    const zMin = -0.5;
    const zMax = -(2.4 + hash3(i, 2.3, seed) * 2.5);
    const angle = (i / shardCount) * Math.PI * 2 + hash3(seed, i, 3.1) * 0.7;
    const baseRadius = 0.55 + hash3(i, 5.1, seed) * 0.65;
    const phase = hash3(i, 7.3, seed);
    const speed = 1.6 + hash3(i, 9.7, seed) * 1.4;
    group.add(mesh);
    shards.push({
      mesh,
      baseRadius,
      angle,
      phase,
      speed,
      zMin,
      zMax,
    });
  }

  return {
    group,
    coreMesh,
    haloSprite,
    crownGroup,
    tailGroup,
    outerTailMesh,
    shards,
    seed,
  };
}

/**
 * Animates live core flicker, swirling low-poly flame tail, and trailing ember
 * shards each frame while the meteor streaks through the air.
 */
export function animateFireball3DModel(
  visual: Fireball3DVisual,
  elapsed: number,
): void {
  const t = elapsed + visual.seed;
  const pulse = 0.94 + Math.sin(t * 19.0) * 0.08 + Math.cos(t * 31.0) * 0.04;
  visual.coreMesh.scale.setScalar(pulse);
  const haloSize = 2.45 + Math.sin(t * 16.0) * 0.28;
  visual.haloSprite.scale.set(haloSize, haloSize, 1);

  // Swirl the jagged flame crown and tail around the flight axis (+Z)
  visual.crownGroup.rotation.z = t * 3.8;
  visual.tailGroup.rotation.z = -t * 5.2;
  const tailStretch = 0.92 + Math.sin(t * 23.0) * 0.14;
  visual.tailGroup.scale.set(1.0, 1.0, tailStretch);
  visual.outerTailMesh.rotation.z = t * 3.4;

  // Drift detached ember shards backward along the plume
  for (let i = 0; i < visual.shards.length; i++) {
    const sh = visual.shards[i];
    const cycle = (t * sh.speed + sh.phase) % 1;
    const z = THREE.MathUtils.lerp(sh.zMin, sh.zMax, cycle);
    const r = sh.baseRadius * (1.0 - cycle * 0.45);
    const a = sh.angle + cycle * 1.6;
    sh.mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, z);
    const fadeScale = Math.max(0.15, (1.0 - cycle) * 1.15);
    sh.mesh.scale.setScalar(fadeScale);
  }
}
