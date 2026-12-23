import * as THREE from 'three';
import { clamp, mulberry32 } from './noise';

/**
 * Merges an array of non-indexed or indexed BufferGeometries that all share
 * position, normal, and color attributes into a single BufferGeometry.
 */
function mergeVertexColorGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const nrm = g.attributes.normal;
    const col = g.attributes.color;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const dst = (offset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
      normals[dst] = nrm.getX(i);
      normals[dst + 1] = nrm.getY(i);
      normals[dst + 2] = nrm.getZ(i);
      if (col) {
        colors[dst] = col.getX(i);
        colors[dst + 1] = col.getY(i);
        colors[dst + 2] = col.getZ(i);
      } else {
        colors[dst] = 1;
        colors[dst + 1] = 1;
        colors[dst + 2] = 1;
      }
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

function paintGeometryColor(
  geo: THREE.BufferGeometry,
  colorBottom: THREE.Color,
  colorTop: THREE.Color,
  yMin: number,
  yMax: number,
  radialTipBrighten = 0
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = clamp((y - yMin) / Math.max(0.001, yMax - yMin), 0, 1);
    tmp.copy(colorBottom).lerp(colorTop, t);
    if (radialTipBrighten !== 0) {
      const r = Math.hypot(x, z);
      tmp.offsetHSL(0, 0.04 * r, radialTipBrighten * clamp(r * 0.45, 0, 0.18));
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/**
 * Decorative non-choppable scenic alpine spruce conifer (cool misty slate-spruce
 * silhouette & weathered grey-bark trunk) so players instantly tell scenic trees
 * apart from lush warm-bark harvestable timber trees.
 */
export function createSculptedPineGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(2027);

  // Narrow weathered alpine grey-brown trunk
  const trunk = new THREE.CylinderGeometry(0.1, 0.19, 1.45, 8);
  trunk.translate(0, 0.68, 0);
  parts.push(
    paintGeometryColor(trunk, new THREE.Color('#3a393a'), new THREE.Color('#57524e'), 0, 1.45)
  );

  // 4 sleek windswept alpine spire tiers
  const tiers = [
    { y: 1.5, r: 0.96, h: 1.5, rot: 0.0 },
    { y: 2.34, r: 0.78, h: 1.45, rot: 0.62 },
    { y: 3.12, r: 0.58, h: 1.32, rot: 1.25 },
    { y: 3.82, r: 0.34, h: 1.08, rot: 0.35 },
  ];

  // Distinct cool misty-slate blue-spruce foliage palette (clearly scenic vs lush green choppable timber)
  const darkCore = new THREE.Color('#182a36');
  const sunlitTip = new THREE.Color('#345b69');

  for (const tier of tiers) {
    const radialSegs = 14; // 7 bough points + 7 notches
    const cone = new THREE.ConeGeometry(tier.r, tier.h, radialSegs, 1, false);
    const pos = cone.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad > 0.05) {
        const ang = Math.atan2(z, x);
        const spoke = Math.round(((ang + Math.PI) / (Math.PI * 2)) * radialSegs);
        const isNotch = spoke % 2 === 1;
        const scale = isNotch ? 0.68 + rand() * 0.08 : 1.02 + rand() * 0.14;
        const droop = isNotch ? 0.06 : -0.14 - rand() * 0.08;
        pos.setXYZ(i, x * scale, y + droop, z * scale);
      }
    }
    cone.rotateY(tier.rot);
    cone.translate(0, tier.y, 0);
    cone.computeVertexNormals();
    parts.push(
      paintGeometryColor(cone, darkCore, sunlitTip, tier.y - tier.h * 0.55, tier.y + tier.h * 0.55, 0.22)
    );
  }

  return mergeVertexColorGeometries(parts);
}

/**
 * Faceted angular coastal granite boulder / sea stack rock geometry with cool weathered
 * grey-to-silver-granite vertex shading (zero warm brown/tan tint).
 */
export function createAngularRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1).toNonIndexed();
  const pos = geo.attributes.position;
  const rand = mulberry32(7741);

  // Deterministic vertex offset lookup by quantized position so shared corners stay watertight
  const offsets = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
    let off = offsets.get(key);
    if (!off) {
      // Sculpt crisp weathered coastal granite ledges & flattened seated base
      const crag = 0.84 + rand() * 0.34;
      const ledge = Math.sin(y * 5.2 + x * 2.4) * 0.08;
      const sx = crag + ledge;
      const sy = y > 0 ? 0.78 + rand() * 0.44 : 0.42 + rand() * 0.16;
      const sz = 0.84 + rand() * 0.34 - ledge * 0.6;
      off = [sx, sy, sz];
      offsets.set(key, off);
    }
    pos.setXYZ(i, x * off[0], y * off[1] + 0.28, z * off[2]);
  }
  geo.computeVertexNormals();

  // Paint cool weathered granite grey: deep slate base -> pale sunlit silver-grey ridges
  const nrm = geo.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const darkCrevice = new THREE.Color('#4a505a');
  const midGranite = new THREE.Color('#7f8792');
  const lightGranite = new THREE.Color('#bbc3cc');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = nrm.getY(i);
    const hT = clamp((y + 0.35) / 1.55, 0, 1);
    const upLight = clamp(ny * 0.5 + 0.5, 0, 1);
    const blend = clamp(hT * 0.62 + upLight * 0.38, 0, 1);
    if (blend < 0.5) {
      tmp.copy(darkCrevice).lerp(midGranite, blend * 2);
    } else {
      tmp.copy(midGranite).lerp(lightGranite, (blend - 0.5) * 2);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Helper: builds a slender 2-segment gracefully arched grass blade with pure radial +Y normals
 * so dense meadow clusters blend smoothly into rolling hills without dark spiky self-shadows.
 */
function buildArchedGrassBlade(
  w0: number,
  w1: number,
  y1: number,
  z1: number,
  y2: number,
  z2: number,
  baseOffsetX: number,
  baseOffsetZ: number,
  rotY: number,
  baseColor: THREE.Color,
  midColor: THREE.Color,
  tipColor: THREE.Color
): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Lower quad (2 triangles)
    -w0, 0, 0,
     w0, 0, 0,
     w1, y1, z1,

    -w0, 0, 0,
     w1, y1, z1,
    -w1, y1, z1,

    // Graceful tapered arched tip (1 triangle)
    -w1, y1, z1,
     w1, y1, z1,
     0,  y2, z2,
  ]);

  const radialNormals = new Float32Array(27);
  for (let i = 0; i < 9; i++) {
    radialNormals[i * 3] = 0;
    radialNormals[i * 3 + 1] = 1;
    radialNormals[i * 3 + 2] = 0;
  }

  const cols = new Float32Array(27);
  const vertColors = [
    baseColor, baseColor, midColor,
    baseColor, midColor, midColor,
    midColor, midColor, tipColor,
  ];
  for (let i = 0; i < 9; i++) {
    cols[i * 3] = vertColors[i].r;
    cols[i * 3 + 1] = vertColors[i].g;
    cols[i * 3 + 2] = vertColors[i].b;
  }

  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(radialNormals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.rotateY(rotY);
  g.translate(baseOffsetX, 0, baseOffsetZ);

  // Re-assert pure radial +Y normal after Y-rotation
  const nAttr = g.attributes.normal as THREE.BufferAttribute;
  for (let v = 0; v < nAttr.count; v++) {
    nAttr.setXYZ(v, 0, 1, 0);
  }
  return g;
}

/**
 * Natural 9-blade fine arched meadow grass clump (27 triangles per tuft).
 * Replaces wide triangular starbursts with slender, organically curved multi-height blades
 * in velvety root-to-sunlit-meadow green tones.
 */
export function createGrassTuftGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(3191);

  const rootGreen = new THREE.Color('#1d4b14');
  const midGreen = new THREE.Color('#448522');
  const tipSunGreen = new THREE.Color('#86be34');
  const bladeCount = 9;

  for (let i = 0; i < bladeCount; i++) {
    const isOuter = i < 6;
    const ang =
      (isOuter ? (i / 6) * Math.PI * 2 : ((i - 6) / 3) * Math.PI * 2 + 0.52) +
      (rand() - 0.5) * 0.42;
    const radius = isOuter ? 0.08 + rand() * 0.14 : rand() * 0.06;
    const ox = Math.cos(ang) * radius;
    const oz = Math.sin(ang) * radius;

    const h = isOuter ? 0.28 + rand() * 0.17 : 0.38 + rand() * 0.18;
    const lean = isOuter ? 0.18 + rand() * 0.15 : 0.10 + rand() * 0.10;
    const w0 = 0.048 + rand() * 0.026;
    const w1 = w0 * 0.56;

    const tipTint = tipSunGreen.clone().offsetHSL((rand() - 0.5) * 0.025, 0, (rand() - 0.5) * 0.07);
    const midTint = midGreen.clone().offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);

    parts.push(
      buildArchedGrassBlade(
        w0,
        w1,
        h * 0.54,
        lean * 0.40,
        h,
        lean,
        ox,
        oz,
        ang + (rand() - 0.5) * 0.35,
        rootGreen,
        midTint,
        tipTint
      )
    );
  }

  return mergeVertexColorGeometries(parts);
}

/**
 * Fine 4-blade slender meadow wisp (12 triangles per instance) for lush interior green plateaus.
 * Slender arched blades blend cleanly with the velvety meadow ground texture from RTS altitude
 * and close-up ground views alike.
 */
export function createSingleBladeGrassGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(5209);

  const rootGreen = new THREE.Color('#1e4e15');
  const midGreen = new THREE.Color('#478924');
  const tipSunGreen = new THREE.Color('#8ac236');

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + (rand() - 0.5) * 0.65;
    const rad = 0.03 + rand() * 0.08;
    const h = 0.26 + rand() * 0.20;
    const lean = 0.12 + rand() * 0.14;
    const w0 = 0.042 + rand() * 0.020;
    const w1 = w0 * 0.55;
    const tipTint = tipSunGreen.clone().offsetHSL((rand() - 0.5) * 0.025, 0, (rand() - 0.5) * 0.06);

    parts.push(
      buildArchedGrassBlade(
        w0,
        w1,
        h * 0.55,
        lean * 0.42,
        h,
        lean,
        Math.cos(ang) * rad,
        Math.sin(ang) * rad,
        ang,
        rootGreen,
        midGreen,
        tipTint
      )
    );
  }

  return mergeVertexColorGeometries(parts);
}

/**
 * Lush organic multi-lobed leafy shrub / hedgerow bush grounded at y = 0.
 * Built from overlapping sculpted low-poly foliage domes with deep shaded interior
 * and warm sunlit outer leaf tips to frame forests, boulders, and village paths.
 */
export function createMeadowBushGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(6817);

  const lobes = [
    { x: 0.0, y: 0.34, z: 0.0, rx: 0.52, ry: 0.42, rz: 0.50 },
    { x: 0.36, y: 0.26, z: 0.14, rx: 0.38, ry: 0.32, rz: 0.36 },
    { x: -0.34, y: 0.28, z: 0.18, rx: 0.36, ry: 0.30, rz: 0.35 },
    { x: 0.12, y: 0.25, z: -0.34, rx: 0.38, ry: 0.30, rz: 0.36 },
    { x: -0.24, y: 0.24, z: -0.26, rx: 0.33, ry: 0.28, rz: 0.34 },
    { x: 0.16, y: 0.48, z: 0.04, rx: 0.34, ry: 0.28, rz: 0.32 },
    { x: -0.14, y: 0.44, z: -0.08, rx: 0.30, ry: 0.26, rz: 0.30 },
  ];

  const deepLeaf = new THREE.Color('#163b14');
  const midLeaf = new THREE.Color('#2d6b1c');
  const sunLeaf = new THREE.Color('#6db030');
  const tmp = new THREE.Color();

  for (const lobe of lobes) {
    const puff = new THREE.IcosahedronGeometry(1.0, 1).toNonIndexed();
    const pos = puff.attributes.position;
    const offsets = new Map<string, number>();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const key = `${Math.round(vx * 50)},${Math.round(vy * 50)},${Math.round(vz * 50)}`;
      let jitter = offsets.get(key);
      if (jitter === undefined) {
        jitter = 0.84 + rand() * 0.32;
        offsets.set(key, jitter);
      }
      const px = vx * lobe.rx * jitter + lobe.x;
      const py = Math.max(0.01, vy * lobe.ry * jitter + lobe.y);
      const pz = vz * lobe.rz * jitter + lobe.z;
      pos.setXYZ(i, px, py, pz);
    }
    puff.computeVertexNormals();

    const nrm = puff.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      const ny = nrm.getY(i);
      const rad = Math.hypot(px, pz);
      const t = clamp((py / 0.78) * 0.56 + (ny * 0.5 + 0.5) * 0.32 + rad * 0.14, 0, 1);
      if (t < 0.48) {
        tmp.copy(deepLeaf).lerp(midLeaf, t / 0.48);
      } else {
        tmp.copy(midLeaf).lerp(sunLeaf, (t - 0.48) / 0.52);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    puff.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(puff);
  }

  return mergeVertexColorGeometries(parts);
}

/**
 * Gentle wind-swaying bush material with vertex colors and seasonal snow dusting.
 */
export function createWindBushMaterial(): {
  material: THREE.MeshStandardMaterial;
  uTime: { value: number };
  uWindStrength: { value: number };
  uSnowCover: { value: number };
} {
  const uTime = { value: 0 };
  const uWindStrength = { value: 1.0 };
  const uSnowCover = { value: 0.0 };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWindStrength = uWindStrength;
    shader.uniforms.uSnowCover = uSnowCover;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        varying float vBushTop;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float bSway = clamp(position.y / 0.75, 0.0, 1.0);
        vBushTop = bSway;
        vec3 bInst = vec3(0.0);
        #ifdef USE_INSTANCING
          bInst = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float bPhase = dot(bInst, vec3(0.14, 0.11, 0.17)) + uTime * (1.8 + uWindStrength * 0.35);
        float bAmp = bSway * bSway * (0.045 + 0.03 * uWindStrength);
        transformed.x += sin(bPhase + position.z * 1.4) * bAmp;
        transformed.z += cos(bPhase * 0.85 + position.x * 1.4) * bAmp;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnowCover;
        varying float vBushTop;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uSnowCover > 0.005) {
          float frost = clamp(uSnowCover * smoothstep(0.25, 0.95, vBushTop) * 0.78, 0.0, 0.78);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.84, 0.90), frost);
        }`
      );
  };
  material.customProgramCacheKey = () => 'terrasphere-wind-bush-v1';
  return { material, uTime, uWindStrength, uSnowCover };
}

/**
 * Paired wildflower cluster geometry: slender green stems + basal leaves in `stemGeometry`,
 * and matching delicate cupped meadow blossoms in `bloomGeometry` (pure bright white with subtle
 * warm centers so per-instance colors tint each cluster into daisies, buttercups, or bluebells
 * while stems remain lush green).
 */
export function createWildflowerClusterGeometries(): {
  stemGeometry: THREE.BufferGeometry;
  bloomGeometry: THREE.BufferGeometry;
} {
  const stemParts: THREE.BufferGeometry[] = [];
  const bloomParts: THREE.BufferGeometry[] = [];

  const stemRoot = new THREE.Color('#235418');
  const stemTop = new THREE.Color('#4f8f26');
  const petalOuter = new THREE.Color('#ffffff');
  const petalCenter = new THREE.Color('#f6e49e');

  const specs = [
    { ox: 0.0, oz: 0.0, h: 0.44, leanX: 0.04, leanZ: 0.03, r: 0.11 },
    { ox: 0.15, oz: 0.10, h: 0.36, leanX: 0.07, leanZ: 0.05, r: 0.095 },
    { ox: -0.14, oz: 0.11, h: 0.39, leanX: -0.06, leanZ: 0.06, r: 0.10 },
    { ox: 0.04, oz: -0.15, h: 0.33, leanX: 0.02, leanZ: -0.07, r: 0.09 },
  ];

  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    // Slender green stem
    const stem = new THREE.CylinderGeometry(0.012, 0.018, s.h, 4, 1);
    stem.translate(0, s.h * 0.5, 0);
    // Gentle lean toward bloom tip
    const sp = stem.attributes.position;
    for (let v = 0; v < sp.count; v++) {
      const t = clamp(sp.getY(v) / s.h, 0, 1);
      sp.setXYZ(v, sp.getX(v) + s.ox + s.leanX * t, sp.getY(v), sp.getZ(v) + s.oz + s.leanZ * t);
    }
    stem.computeVertexNormals();
    stemParts.push(paintGeometryColor(stem, stemRoot, stemTop, 0, s.h));

    // Tiny basal leaf tucked at the stem root
    const leafAng = i * 1.6 + 0.4;
    stemParts.push(
      buildArchedGrassBlade(
        0.034,
        0.02,
        0.10,
        0.07,
        0.18,
        0.15,
        s.ox,
        s.oz,
        leafAng,
        stemRoot,
        stemTop,
        stemTop
      )
    );

    // 5-petal cupped meadow blossom head perched at stem tip
    const tipX = s.ox + s.leanX;
    const tipY = s.h;
    const tipZ = s.oz + s.leanZ;
    const petals = 5;
    const verts: number[] = [];
    const norms: number[] = [];
    const cols: number[] = [];

    for (let p = 0; p < petals; p++) {
      const a0 = (p / petals) * Math.PI * 2 + i * 0.45;
      const a1 = ((p + 0.5) / petals) * Math.PI * 2 + i * 0.45;
      const a2 = ((p + 1.0) / petals) * Math.PI * 2 + i * 0.45;
      const rMid = s.r * 1.15;
      const rEdge = s.r * 0.62;
      const cupLift = s.r * 0.34;

      // Two triangles forming a pointed rounded petal radiating from center
      const cx = tipX;
      const cy = tipY;
      const cz = tipZ;

      const p1x = tipX + Math.cos(a0) * rEdge;
      const p1y = tipY + cupLift * 0.45;
      const p1z = tipZ + Math.sin(a0) * rEdge;

      const pTipX = tipX + Math.cos(a1) * rMid;
      const pTipY = tipY + cupLift;
      const pTipZ = tipZ + Math.sin(a1) * rMid;

      const p2x = tipX + Math.cos(a2) * rEdge;
      const p2y = tipY + cupLift * 0.45;
      const p2z = tipZ + Math.sin(a2) * rEdge;

      verts.push(cx, cy, cz, p1x, p1y, p1z, pTipX, pTipY, pTipZ);
      verts.push(cx, cy, cz, pTipX, pTipY, pTipZ, p2x, p2y, p2z);

      for (let k = 0; k < 6; k++) {
        norms.push(0, 1, 0);
      }
      const cList = [petalCenter, petalOuter, petalOuter, petalCenter, petalOuter, petalOuter];
      for (const c of cList) {
        cols.push(c.r, c.g, c.b);
      }
    }

    const head = new THREE.BufferGeometry();
    head.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    head.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    head.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    bloomParts.push(head);
  }

  return {
    stemGeometry: mergeVertexColorGeometries(stemParts),
    bloomGeometry: mergeVertexColorGeometries(bloomParts),
  };
}

/**
 * Shared wind sway material for wildflower stems & blossoms so both layers sway in exact unison.
 */
export function createWindFlowerMaterial(): {
  material: THREE.MeshStandardMaterial;
  uTime: { value: number };
  uWindStrength: { value: number };
  uSnowCover: { value: number };
} {
  const uTime = { value: 0 };
  const uWindStrength = { value: 1.0 };
  const uSnowCover = { value: 0.0 };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWindStrength = uWindStrength;
    shader.uniforms.uSnowCover = uSnowCover;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        varying vec3 vFlowerRadialNormal;
        varying float vFlowerTip;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fSway = clamp(position.y / 0.45, 0.0, 1.15);
        vFlowerTip = fSway;
        #ifdef USE_INSTANCING
          vec3 fInst = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          vec3 fWorldRadial = normalize(fInst);
          float fWave = fInst.x * 0.068 + fInst.z * 0.056 + fInst.y * 0.044;
        #else
          vec3 fWorldRadial = normalize(position);
          float fWave = 0.0;
        #endif
        vFlowerRadialNormal = normalize((viewMatrix * modelMatrix * vec4(fWorldRadial, 0.0)).xyz);
        float fGust = (sin(uTime * 2.25 + fWave) * 0.14 + sin(uTime * 3.85 + fWave * 1.65) * 0.05) * uWindStrength;
        float fCross = cos(uTime * 1.80 + fWave * 0.90) * 0.08 * uWindStrength;
        float fBend = fSway * fSway;
        transformed.x += fGust * fBend;
        transformed.z += fCross * fBend;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnowCover;
        varying vec3 vFlowerRadialNormal;
        varying float vFlowerTip;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uSnowCover > 0.005) {
          float frost = clamp(uSnowCover * (0.4 + 0.4 * vFlowerTip), 0.0, 0.78);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.76, 0.84), frost);
        }`
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        normal = normalize(vFlowerRadialNormal);`
      );
  };
  material.customProgramCacheKey = () => 'terrasphere-wind-flower-v1';
  return { material, uTime, uWindStrength, uSnowCover };
}

/**
 * Glossy obsidian-charcoal crow / raven body geometry facing +Z (up along +Y).
 * Designed to pair with createSphereCrowWingGeometry(1) & (-1) for curved-planet flocks.
 */
export function createSphereCrowBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const obsidian = new THREE.Color('#13161e');
  const slateSheen = new THREE.Color('#252d3e');
  const beakDark = new THREE.Color('#0c0e14');

  // Streamlined torso
  const torso = new THREE.SphereGeometry(0.20, 7, 5);
  torso.scale(0.86, 0.74, 1.95);
  parts.push(paintGeometryColor(torso, obsidian, slateSheen, -0.15, 0.18));

  // Head
  const head = new THREE.SphereGeometry(0.135, 6, 5);
  head.scale(0.92, 0.90, 1.12);
  head.translate(0, 0.075, 0.36);
  parts.push(paintGeometryColor(head, obsidian, slateSheen, -0.05, 0.22));

  // Sharp curved raven beak
  const beak = new THREE.ConeGeometry(0.052, 0.24, 4);
  beak.rotateX(Math.PI * 0.54);
  beak.translate(0, 0.045, 0.54);
  parts.push(paintGeometryColor(beak, beakDark, beakDark, -0.1, 0.2));

  // Fanned wedge tail
  const tail = new THREE.BoxGeometry(0.24, 0.032, 0.36);
  tail.rotateX(-0.08);
  tail.translate(0, 0.015, -0.44);
  parts.push(paintGeometryColor(tail, obsidian, slateSheen, -0.05, 0.08));

  return mergeVertexColorGeometries(parts);
}

/**
 * Swept feathered crow wing geometry pivoted at the shoulder (x = 0) so local Z rotation
 * drives smooth wingbeats & outstretched glides.
 * @param side 1 for right wing (+X), -1 for left wing (-X)
 */
export function createSphereCrowWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const s = side;
  const g = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Inner broad wing panel (shoulder -> elbow)
    0, 0.02, 0.14,
    0, 0.01, -0.18,
    s * 0.50, 0.05, 0.08,

    0, 0.01, -0.18,
    s * 0.46, 0.02, -0.22,
    s * 0.50, 0.05, 0.08,

    // Swept outer primary feather tip
    s * 0.50, 0.05, 0.08,
    s * 0.46, 0.02, -0.22,
    s * 1.02, -0.02, -0.14,
  ]);

  const gNon = new THREE.BufferGeometry();
  gNon.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  gNon.computeVertexNormals();
  g.dispose();

  return paintGeometryColor(
    gNon,
    new THREE.Color('#12151d'),
    new THREE.Color('#273042'),
    -0.06,
    0.08
  );
}

/**
 * Layered low-lying ground mist geometry for subtle drifting fog among pine groves.
 * Combines two gently offset horizontal & low-angled cloud planes so mist reads softly
 * from both top-down RTS angles and low horizon/first-person views.
 */
export function createTreeMistGeometry(): THREE.BufferGeometry {
  const p1 = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
  p1.rotateX(-Math.PI / 2);

  const p2 = new THREE.PlaneGeometry(0.86, 0.86, 1, 1);
  p2.rotateX(-Math.PI / 2 + 0.18);
  p2.rotateY(0.85);
  p2.translate(0, 0.12, 0);

  const geos = [p1.toNonIndexed(), p2.toNonIndexed()];
  p1.dispose();
  p2.dispose();

  let total = 0;
  for (const g of geos) total += g.attributes.position.count;

  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);

  let off = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const p3 = (off + i) * 3;
      const p2i = (off + i) * 2;
      positions[p3] = pos.getX(i);
      positions[p3 + 1] = pos.getY(i);
      positions[p3 + 2] = pos.getZ(i);
      normals[p3] = nrm.getX(i);
      normals[p3 + 1] = nrm.getY(i);
      normals[p3 + 2] = nrm.getZ(i);
      uvs[p2i] = uv.getX(i);
      uvs[p2i + 1] = uv.getY(i);
    }
    off += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}


export const MAX_GRASS_TRAMPLE_POINTS = 24;

export function createWindGrassMaterial(): {
  material: THREE.MeshStandardMaterial;
  uTime: { value: number };
  uWindStrength: { value: number };
  uSnowCover: { value: number };
  uTramplePoints: { value: THREE.Vector4[] };
  uTrampleCount: { value: number };
} {
  const uTime = { value: 0 };
  const uWindStrength = { value: 1.0 };
  const uSnowCover = { value: 0.0 };
  const uTramplePoints = {
    value: Array.from(
      { length: MAX_GRASS_TRAMPLE_POINTS },
      () => new THREE.Vector4(0, 0, 0, 0)
    ),
  };
  const uTrampleCount = { value: 0 };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWindStrength = uWindStrength;
    shader.uniforms.uSnowCover = uSnowCover;
    shader.uniforms.uTramplePoints = uTramplePoints;
    shader.uniforms.uTrampleCount = uTrampleCount;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform vec4 uTramplePoints[${MAX_GRASS_TRAMPLE_POINTS}];
        uniform int uTrampleCount;
        varying vec3 vRadialViewNormal;
        varying float vBladeTip;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        objectNormal = vec3(0.0, 1.0, 0.0);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayFactor = clamp(position.y / 0.56, 0.0, 1.15);
        vBladeTip = swayFactor;
        #ifdef USE_INSTANCING
          vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          vec3 worldRadial = normalize(instPos);
          float wave = instPos.x * 0.068 + instPos.z * 0.056 + instPos.y * 0.044;
        #else
          vec3 worldRadial = normalize(position);
          float wave = 0.0;
        #endif
        vRadialViewNormal = normalize((viewMatrix * modelMatrix * vec4(worldRadial, 0.0)).xyz);
        float gust = (sin(uTime * 2.25 + wave) * 0.17 + sin(uTime * 3.85 + wave * 1.65) * 0.065) * uWindStrength;
        float crossGust = cos(uTime * 1.80 + wave * 0.90) * 0.10 * uWindStrength;
        float bend = swayFactor * swayFactor;
        transformed.x += gust * bend;
        transformed.z += crossGust * bend;

        // Actor-reactive grass bending when followers or Shaman walk through blades
        #ifdef USE_INSTANCING
        if (uTrampleCount > 0 && swayFactor > 0.02) {
          vec3 axX = normalize(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
          vec3 axY = normalize(vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]));
          vec3 axZ = normalize(vec3(instanceMatrix[2][0], instanceMatrix[2][1], instanceMatrix[2][2]));
          vec2 localPush = vec2(0.0);
          float maxPress = 0.0;
          for (int i = 0; i < ${MAX_GRASS_TRAMPLE_POINTS}; i++) {
            if (i >= uTrampleCount) break;
            vec4 tp = uTramplePoints[i];
            float rad = tp.w;
            if (rad <= 0.01) continue;
            vec3 diff = instPos - tp.xyz;
            float distSq = dot(diff, diff);
            if (distSq < rad * rad) {
              float dist = sqrt(max(distSq, 0.0001));
              float falloff = smoothstep(rad, rad * 0.14, dist);
              vec3 tanDiff = diff - axY * dot(diff, axY);
              float tanLen = length(tanDiff);
              vec3 pushDir = tanLen > 0.001 ? (tanDiff / tanLen) : axX;
              localPush.x += dot(pushDir, axX) * falloff;
              localPush.y += dot(pushDir, axZ) * falloff;
              maxPress = max(maxPress, falloff);
            }
          }
          if (maxPress > 0.001) {
            float pushLen = min(length(localPush), 1.35);
            vec2 pushDir2 = pushLen > 0.001 ? normalize(localPush) : vec2(1.0, 0.0);
            transformed.x += pushDir2.x * pushLen * 0.65 * bend;
            transformed.z += pushDir2.y * pushLen * 0.65 * bend;
            transformed.y *= (1.0 - maxPress * 0.54 * swayFactor);
          }
        }
        #endif`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnowCover;
        varying vec3 vRadialViewNormal;
        varying float vBladeTip;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uSnowCover > 0.005) {
          float frost = clamp(uSnowCover * (0.34 + 0.52 * vBladeTip), 0.0, 0.74);
          vec3 frostCol = mix(vec3(0.30, 0.41, 0.50), vec3(0.50, 0.57, 0.64), vBladeTip);
          diffuseColor.rgb = mix(diffuseColor.rgb, frostCol, frost);
        }`
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        // Keep exact outward planet radial normal on BOTH front and back faces so blades never self-shadow dark
        normal = normalize(vRadialViewNormal);`
      );
  };
  material.customProgramCacheKey = () => 'terrasphere-wind-grass-radial-trample-v5';
  return { material, uTime, uWindStrength, uSnowCover, uTramplePoints, uTrampleCount };
}

/**
 * Gentle vertex-wind sway material for instanced pine trees on the spherical planet.
 * Trunks remain firmly rooted while foliage crowns sway naturally in the breeze.
 */
export function createWindPineMaterial(): {
  material: THREE.MeshStandardMaterial;
  uTime: { value: number };
  uWindStrength: { value: number };
} {
  const uTime = { value: 0 };
  const uWindStrength = { value: 1.0 };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWindStrength = uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayH = smoothstep(0.55, 4.1, position.y);
        if (swayH > 0.001) {
          vec3 instPos = vec3(0.0);
          #ifdef USE_INSTANCING
            instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #endif
          float phase = dot(instPos, vec3(0.16, 0.12, 0.19)) + uTime * (1.15 + uWindStrength * 0.25);
          float bend = swayH * swayH * (0.13 + uWindStrength * 0.075);
          transformed.x += (sin(phase) * 0.72 + sin(phase * 2.1 + position.y * 0.55) * 0.28) * bend;
          transformed.z += (cos(phase * 0.82 + 0.65) * 0.65 + cos(phase * 1.85) * 0.25) * bend;
        }`
      );
  };
  material.customProgramCacheKey = () => 'terrasphere-wind-pine-v1';
  return { material, uTime, uWindStrength };
}

/**
 * Procedural soft radial ambient occlusion disc texture for grounding rocks and buildings.
 */
export function createSoftAoDiscTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, c * 0.08, c, c, c);
    grad.addColorStop(0.0, 'rgba(8, 12, 16, 0.66)');
    grad.addColorStop(0.42, 'rgba(10, 14, 18, 0.38)');
    grad.addColorStop(0.74, 'rgba(12, 16, 20, 0.12)');
    grad.addColorStop(1.0, 'rgba(12, 16, 20, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const bannerTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates and caches a crisp tattered tribal banner texture featuring a stylized
 * angular arcane sigil (e.g., Mystic Arcanist obsidian black cloth with glowing purple rune).
 */
function getArcaneBannerTexture(clothHex: string, accentHex: string): THREE.CanvasTexture {
  const key = `${clothHex}|${accentHex}`;
  const existing = bannerTexCache.get(key);
  if (existing) return existing;

  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Tattered notched pennant silhouette
  ctx.fillStyle = clothHex;
  ctx.beginPath();
  ctx.moveTo(10, 4);
  ctx.lineTo(w - 10, 4);
  ctx.lineTo(w - 8, h - 30);
  ctx.lineTo(w - 26, h - 46);
  ctx.lineTo(w * 0.56, h - 10);
  ctx.lineTo(w * 0.48, h - 34);
  ctx.lineTo(w * 0.24, h - 14);
  ctx.lineTo(14, h - 42);
  ctx.closePath();
  ctx.fill();

  // Subtle woven fabric shading + dark edge wear
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.09)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Top accent trim bar
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.78;
  ctx.fillRect(10, 6, w - 20, 9);
  ctx.globalAlpha = 1.0;

  // Angular swirling Mystic Arcanist glyph (sharp diamond spiral + tail dot)
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(w * 0.50, 34);
  ctx.lineTo(w * 0.77, 68);
  ctx.lineTo(w * 0.52, 102);
  ctx.lineTo(w * 0.28, 74);
  ctx.lineTo(w * 0.50, 54);
  ctx.lineTo(w * 0.64, 72);
  ctx.lineTo(w * 0.50, 86);
  ctx.stroke();

  // Lower jagged glyph fang + arcane spark dot
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(w * 0.44, 102);
  ctx.lineTo(w * 0.62, 102);
  ctx.lineTo(w * 0.52, 134);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w * 0.50, 140);
  ctx.lineTo(w * 0.58, 149);
  ctx.lineTo(w * 0.50, 158);
  ctx.lineTo(w * 0.42, 149);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  bannerTexCache.set(key, tex);
  return tex;
}

/**
 * Fortified tribal compound hut inspired by Mystic Arcanist architecture:
 * perimeter stone blocks, circular wooden palisade with open gateway, twin crossed banner standards,
 * weathered timber stave hut, 3-tier shaggy thatched roof, wrapped spire finial, arcane rune banners,
 * and glowing entrance braziers. Defaults to Team 1 Mystic Arcanist (obsidian black & arcane purple).
 */
export function createDetailedHutGroup(
  clothHex = '#15101e',
  accentHex = '#a855f7'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'VillageHut';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6b6d72', roughness: 0.93, flatShading: true });
  const yardMat = new THREE.MeshStandardMaterial({ color: '#85775f', roughness: 0.95 });
  const timberMat = new THREE.MeshStandardMaterial({ color: '#5e4b3a', roughness: 0.89 });
  const darkTimberMat = new THREE.MeshStandardMaterial({ color: '#3b2e23', roughness: 0.91 });
  const thatchLowMat = new THREE.MeshStandardMaterial({ color: '#9c8b68', roughness: 0.94, flatShading: true });
  const thatchMidMat = new THREE.MeshStandardMaterial({ color: '#ad9b75', roughness: 0.93, flatShading: true });
  const thatchTopMat = new THREE.MeshStandardMaterial({ color: '#8b7a5a', roughness: 0.94, flatShading: true });
  const clothSolidMat = new THREE.MeshStandardMaterial({
    color: clothHex,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const accentColor = new THREE.Color(accentHex);
  const accentClothMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.32,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const runeGlowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.15,
    roughness: 0.35,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: '#0e0b14',
    emissive: accentColor,
    emissiveIntensity: 0.16,
    roughness: 0.95,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: getArcaneBannerTexture(clothHex, accentHex),
    transparent: true,
    alphaTest: 0.35,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });

  // 1. Recessed courtyard foundation pad (anchors flush into curved terrain)
  const yardPad = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.72, 0.56, 12), yardMat);
  yardPad.position.y = -0.18;
  yardPad.receiveShadow = true;
  group.add(yardPad);

  // 2. Outer perimeter stone cobble ring + circular timber palisade fence with open +Z gateway
  const fenceR = 2.42;
  const stoneGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const postGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.18, 5);
  const tipGeo = new THREE.ConeGeometry(0.085, 0.28, 5);
  const postCount = 14;
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    // Leave clean front gateway centered on +Z (a ~ PI/2 in sin/cos -> let's use x=sin(a), z=cos(a))
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    if (cosA > 0.87 && Math.abs(sinA) < 0.42) continue;

    // Perimeter stone block outside fence
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(sinA * (fenceR + 0.16), 0.11, cosA * (fenceR + 0.16));
    stone.scale.set(1.15, 0.68, 0.95);
    stone.rotation.set(i * 0.5, a, i * 0.3);
    group.add(stone);

    // Palisade post + sharpened spear tip
    const isGate = cosA > 0.72 && Math.abs(sinA) < 0.66;
    const hScale = isGate ? 1.28 : 0.94 + (i % 3) * 0.08;
    const post = new THREE.Mesh(postGeo, i % 2 === 0 ? timberMat : darkTimberMat);
    post.position.set(sinA * fenceR, 0.52 * hScale, cosA * fenceR);
    post.scale.y = hScale;
    post.castShadow = true;
    group.add(post);

    const tip = new THREE.Mesh(tipGeo, darkTimberMat);
    tip.position.set(sinA * fenceR, 1.12 * hScale + 0.06, cosA * fenceR);
    group.add(tip);

    // Accent cloth tie band on alternating & gate posts
    if (isGate || i % 2 === 0) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 6), accentClothMat);
      band.position.set(sinA * fenceR, 0.82 * hScale, cosA * fenceR);
      group.add(band);
    }

    // Fence panel plank linking toward the next post (skip across front gateway)
    const nextA = ((i + 1) / postCount) * Math.PI * 2;
    const midA = (a + nextA) * 0.5;
    if (!(Math.cos(midA) > 0.86 && Math.abs(Math.sin(midA)) < 0.44)) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.72, 0.10), timberMat);
      plank.position.set(Math.sin(midA) * (fenceR - 0.04), 0.42, Math.cos(midA) * (fenceR - 0.04));
      plank.rotation.y = midA;
      plank.castShadow = true;
      group.add(plank);

      if (i % 3 === 1) {
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.13), accentClothMat);
        drape.position.set(Math.sin(midA) * fenceR, 0.46, Math.cos(midA) * fenceR);
        drape.rotation.y = midA;
        group.add(drape);
      }
    }
  }

  // Hanging rune banners cleanly mounted in front of the front palisade gateposts
  for (const side of [-1, 1]) {
    const gateBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.84), bannerMat);
    gateBanner.position.set(side * 1.16, 0.62, 2.42);
    gateBanner.rotation.y = side * 0.28;
    group.add(gateBanner);
  }

  // Side dark-cloth supply canopy inside the left courtyard (matches reference silhouette)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.74), clothSolidMat);
  canopy.position.set(-1.72, 1.02, 0.72);
  canopy.rotation.z = -0.18;
  group.add(canopy);
  for (const dz of [-0.28, 0.28]) {
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 5), darkTimberMat);
    prop.position.set(-2.06, 0.5, 0.72 + dz);
    group.add(prop);
  }

  // 3. Twin tall crossed tribal banner standards flanking left & right of the compound
  for (const side of [-1, 1]) {
    const sx = side * 2.22;
    const sz = 0.05;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 2.85, 6), darkTimberMat);
    pole.position.set(sx, 1.42, sz);
    pole.castShadow = true;
    group.add(pole);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 5), timberMat);
    finial.position.set(sx, 2.98, sz);
    group.add(finial);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.20, 6), accentClothMat);
    collar.position.set(sx, 2.66, sz);
    group.add(collar);

    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 5), timberMat);
    cross.rotation.z = Math.PI * 0.5;
    cross.position.set(sx, 2.48, sz + 0.12);
    group.add(cross);

    // Hang banner cleanly in front of the pole so wood never slices through the cloth
    const stdBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.24), bannerMat);
    stdBanner.position.set(sx, 1.84, sz + 0.17);
    group.add(stdBanner);
  }

  // 4. Central weathered timber-stave hut body (slightly set back so front yard feels open)
  const hutZ = -0.18;
  const walls = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.46, 1.42, 10), timberMat);
  walls.position.set(0, 0.78, hutZ);
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Heavy timber entrance portal + glowing purple/accent runes + entrance valance + arcane braziers
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.44), darkTimberMat);
  lintel.position.set(0, 1.38, hutZ + 1.34);
  lintel.castShadow = true;
  group.add(lintel);

  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.34, 0.36), darkTimberMat);
    jamb.position.set(side * 0.42, 0.70, hutZ + 1.34);
    jamb.castShadow = true;
    group.add(jamb);

    // Glowing arcane rune strip carved on each doorpost
    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.05), runeGlowMat);
    runeStrip.position.set(side * 0.42, 0.58, hutZ + 1.53);
    group.add(runeStrip);

    // Flanking stone-and-timber arcane brazier bowl
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.62, 5), darkTimberMat);
    ped.position.set(side * 0.74, 0.34, hutZ + 1.48);
    group.add(ped);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.10, 0.18, 6), accentClothMat);
    bowl.position.set(side * 0.74, 0.70, hutZ + 1.48);
    group.add(bowl);

    const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), runeGlowMat);
    ember.position.set(side * 0.74, 0.80, hutZ + 1.48);
    group.add(ember);
  }

  // Dark recessed doorway interior + notched accent valance banner over lintel
  const doorway = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.12, 0.18), interiorMat);
  doorway.position.set(0, 0.62, hutZ + 1.30);
  group.add(doorway);

  const valance = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.52), bannerMat);
  valance.position.set(0, 1.18, hutZ + 1.62);
  group.add(valance);

  // 5. 3-tier shaggy thatched conical roof
  const tier1 = new THREE.Mesh(new THREE.ConeGeometry(2.08, 1.02, 10), thatchLowMat);
  tier1.position.set(0, 1.88, hutZ);
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  group.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.66, 1.08, 10), thatchMidMat);
  tier2.position.set(0, 2.52, hutZ);
  tier2.castShadow = true;
  group.add(tier2);

  const tier3 = new THREE.Mesh(new THREE.ConeGeometry(1.16, 1.04, 10), thatchTopMat);
  tier3.position.set(0, 3.12, hutZ);
  tier3.castShadow = true;
  group.add(tier3);

  // Prominent draped front roof banner positioned cleanly outside all 3 thatch cone slopes
  const roofBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.38), bannerMat);
  roofBanner.position.set(0, 2.84, hutZ + 1.18);
  roofBanner.rotation.x = -0.64;
  group.add(roofBanner);

  // 6. Tall sharpened wooden spire finial + accent cloth bands + 4 flanking crown spikes
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.42, 6), darkTimberMat);
  spire.position.set(0, 4.12, hutZ);
  spire.castShadow = true;
  group.add(spire);

  const spireBandLow = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.22, 6), accentClothMat);
  spireBandLow.position.set(0, 3.62, hutZ);
  group.add(spireBandLow);

  const spireBandHigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.20, 6), accentClothMat);
  spireBandHigh.position.set(0, 4.24, hutZ);
  group.add(spireBandHigh);

  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 5), timberMat);
    spike.position.set(Math.cos(sa) * 0.30, 3.68, hutZ + Math.sin(sa) * 0.30);
    group.add(spike);
  }

  return group;
}

/**
 * Tribal banner pole with fluttering tattered team-colored arcane pennant flag.
 * Crossbar and banner hang cleanly forward of the pole so the mast never clips through the front.
 */
export function createTribalBannerGroup(
  accentHex = '#a855f7',
  clothHex = '#15101e'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'TribalBanner';

  const woodMat = new THREE.MeshStandardMaterial({ color: '#4f3825', roughness: 0.88 });
  const accentColor = new THREE.Color(accentHex);
  const clothMat = new THREE.MeshStandardMaterial({
    map: getArcaneBannerTexture(clothHex, accentHex),
    transparent: true,
    alphaTest: 0.35,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.45,
    roughness: 0.45,
    metalness: 0.25,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 6), woodMat);
  pole.position.y = 2.1;
  pole.castShadow = true;
  group.add(pole);

  // Forward bracket arm + crossbar holding the hanging banner cleanly in front of the mast
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.32), woodMat);
  bracket.position.set(0, 3.88, 0.12);
  group.add(bracket);

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.56, 6), woodMat);
  crossbar.rotation.z = Math.PI * 0.5;
  crossbar.position.set(0, 3.88, 0.24);
  group.add(crossbar);

  const ornament = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 5), woodMat);
  ornament.position.y = 4.55;
  group.add(ornament);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.24, 6), trimMat);
  collar.position.y = 4.14;
  group.add(collar);

  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.92, 4, 2), clothMat);
  flag.position.set(0, 2.88, 0.25);
  flag.name = 'BannerCloth';
  group.add(flag);

  return group;
}

/**
 * Stylized low-poly tribal wildman figure (tunic body + head + wooden staff) for instanced level entities.
 */
export function createWildmanGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const body = new THREE.ConeGeometry(0.32, 0.95, 6);
  body.translate(0, 0.48, 0);
  parts.push(
    paintGeometryColor(body, new THREE.Color('#6c4830'), new THREE.Color('#a47348'), 0, 0.95)
  );

  const head = new THREE.DodecahedronGeometry(0.22, 0);
  head.translate(0, 1.12, 0);
  parts.push(
    paintGeometryColor(head, new THREE.Color('#d8a67b'), new THREE.Color('#f0c59b'), 0.9, 1.35)
  );

  const staff = new THREE.CylinderGeometry(0.035, 0.04, 1.45, 5);
  staff.translate(0.34, 0.72, 0.08);
  parts.push(
    paintGeometryColor(staff, new THREE.Color('#47301e'), new THREE.Color('#6b482e'), 0, 1.45)
  );

  return mergeVertexColorGeometries(parts);
}

/**
 * Ancient standing rune stone circle with glowing cyan monoliths and altar ring.
 */
export function createRuneCircleGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RuneCircle';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#586272', roughness: 0.9 });
  const runeMat = new THREE.MeshStandardMaterial({
    color: '#6ff6ff',
    emissive: '#22d3ee',
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });

  // Ground stone dais
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.85, 0.55, 12), stoneMat);
  dais.position.y = 0.08;
  dais.receiveShadow = true;
  group.add(dais);

  // Glowing inner rune ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.08, 6, 24), runeMat);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = 0.38;
  group.add(ring);

  // Central obelisk crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), runeMat);
  crystal.scale.set(0.85, 1.75, 0.85);
  crystal.position.y = 1.85;
  crystal.name = 'RuneCrystal';
  group.add(crystal);

  // 6 standing monolith stones around perimeter
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const h = 2.4 + (i % 2) * 0.75;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.66, h, 0.44), stoneMat);
    pillar.position.set(Math.cos(a) * 2.95, h * 0.46, Math.sin(a) * 2.95);
    pillar.rotation.y = -a + Math.PI * 0.5;
    pillar.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.07;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    // Glowing rune inlay strip
    const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.14, h * 0.52, 0.48), runeMat);
    glyph.position.copy(pillar.position);
    glyph.rotation.copy(pillar.rotation);
    group.add(glyph);
  }

  return group;
}

/**
 * Timber guard watchtower with stone plinth, lookout deck, peaked thatch roof,
 * and team-colored banner cloth.
 */
export function createWatchtowerGroup(teamColorHex = '#2d7bf0'): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Watchtower';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#61666e', roughness: 0.92 });
  const timberMat = new THREE.MeshStandardMaterial({ color: '#69462b', roughness: 0.88 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#462d1b', roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#c4984c', roughness: 0.92 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: '#ffd470',
    emissive: '#ff8a1f',
    emissiveIntensity: 1.7,
    roughness: 0.35,
  });
  const clothColor = new THREE.Color(teamColorHex);
  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    emissive: clothColor.clone().multiplyScalar(0.28),
    emissiveIntensity: 0.42,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  // Stone foundation
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 1.05, 6), stoneMat);
  base.position.y = 0.36;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 4 timber stilts
  const corners = [
    [-0.74, -0.74],
    [0.74, -0.74],
    [0.74, 0.74],
    [-0.74, 0.74],
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 5), darkWoodMat);
    post.position.set(cx, 2.35, cz);
    post.castShadow = true;
    group.add(post);
  }

  // Mid bracing & lookout platform
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 2.15), timberMat);
  platform.position.y = 3.25;
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);

  // Parapet railing
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.65, 2.24), timberMat);
  parapet.position.y = 3.68;
  parapet.castShadow = true;
  group.add(parapet);

  // Warm brazier lantern inside lookout
  const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), flameMat);
  brazier.position.set(0, 4.25, 0);
  group.add(brazier);

  // Peaked roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.92, 1.55, 4), roofMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.y = 5.18;
  roof.castShadow = true;
  group.add(roof);

  // Team pennant hanging from parapet front
  const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35), clothMat);
  drape.position.set(0, 2.85, 1.15);
  group.add(drape);

  return group;
}

/**
 * Cozy tribal campfire hearth with ring of stones, crossed logs, and glowing amber embers.
 */
export function createCampfireGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CampfireHearth';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#5d6169', roughness: 0.94 });
  const logMat = new THREE.MeshStandardMaterial({ color: '#452a18', roughness: 0.92 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ffbe55',
    emissive: '#ff6e14',
    emissiveIntensity: 2.1,
    roughness: 0.3,
  });

  // Ring of 7 hearth stones
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat);
    st.scale.set(1.15, 0.7, 1.0);
    st.position.set(Math.cos(a) * 0.92, 0.14, Math.sin(a) * 0.92);
    group.add(st);
  }

  // Crossed logs
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.25, 5), logMat);
    log.rotation.z = Math.PI * 0.38;
    log.rotation.y = (i / 3) * Math.PI;
    log.position.y = 0.28;
    group.add(log);
  }

  // Glowing flame core
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 5), emberMat);
  flame.position.y = 0.62;
  group.add(flame);

  return group;
}

/**
 * Ancient standing rune waystone obelisk for causeway bridgeheads and citadel approaches.
 */
export function createWaystoneGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Waystone';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#586270', roughness: 0.92 });
  const runeMat = new THREE.MeshStandardMaterial({
    color: '#6ff6ff',
    emissive: '#22d3ee',
    emissiveIntensity: 1.8,
    roughness: 0.28,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.15, 0.55, 6), stoneMat);
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  group.add(plinth);

  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 3.1, 5), stoneMat);
  obelisk.position.y = 1.65;
  obelisk.castShadow = true;
  obelisk.receiveShadow = true;
  group.add(obelisk);

  const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 0.72), runeMat);
  glyph.position.y = 1.68;
  group.add(glyph);

  const capCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), runeMat);
  capCrystal.scale.set(0.85, 1.45, 0.85);
  capCrystal.position.y = 3.55;
  capCrystal.name = 'RuneCrystal';
  group.add(capCrystal);

  return group;
}

let shamanCircleTexCache: THREE.CanvasTexture | null = null;

function getShamanCircleTexture(): THREE.CanvasTexture {
  if (shamanCircleTexCache) return shamanCircleTexCache;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Dark obsidian stone disc
  const bg = ctx.createRadialGradient(c, c, 12, c, c, c - 4);
  bg.addColorStop(0, '#1c122b');
  bg.addColorStop(0.65, '#130e1c');
  bg.addColorStop(1, '#262130');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(c, c, c - 4, 0, Math.PI * 2);
  ctx.fill();

  // Outer & inner arcane purple rings
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(c, c, c - 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(c, c, c - 36, 0, Math.PI * 2);
  ctx.stroke();

  // 8 directional rune ticks around the circle
  ctx.strokeStyle = '#d8b4fe';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * (c - 34), c + Math.sin(a) * (c - 34));
    ctx.lineTo(c + Math.cos(a) * (c - 18), c + Math.sin(a) * (c - 18));
    ctx.stroke();
  }

  // Forward chevron pointer toward +Z (bottom of canvas UV)
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath();
  ctx.moveTo(c, size - 14);
  ctx.lineTo(c - 14, size - 36);
  ctx.lineTo(c + 14, size - 36);
  ctx.closePath();
  ctx.fill();

  // Inner Mystic Arcanist angular diamond spiral sigil
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 8;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(c, c - 48);
  ctx.lineTo(c + 44, c);
  ctx.lineTo(c, c + 48);
  ctx.lineTo(c - 44, c);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = '#d8b4fe';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(c, c - 26);
  ctx.lineTo(c + 24, c);
  ctx.lineTo(c, c + 26);
  ctx.lineTo(c - 24, c);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  shamanCircleTexCache = tex;
  return tex;
}

/**
 * Team 1 General Spawn Point — Mystic Shaman (Black & Purple):
 * Obsidian ritual summoning circle with glowing purple runes, perimeter arcane stones,
 * and the animated pixel-art Team 1 Mystic Arcanist Shaman sprite facing the camera upright.
 */
export function createMysticShamanSpawnGroup(
  initialSpriteTex: THREE.Texture | null = null
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MysticShamanSpawnPoint';

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: '#1b1624',
    roughness: 0.86,
    metalness: 0.14,
    flatShading: true,
  });
  const runeGlowMat = new THREE.MeshStandardMaterial({
    color: '#e9d5ff',
    emissive: '#a855f7',
    emissiveIntensity: 2.1,
    roughness: 0.22,
  });
  const discMat = new THREE.MeshStandardMaterial({
    map: getShamanCircleTexture(),
    emissive: '#581c87',
    emissiveIntensity: 0.45,
    roughness: 0.72,
  });

  // 1. Anchored octagonal obsidian plinth & glowing rune summoning floor disc
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.68, 0.72, 8), obsidianMat);
  plinth.position.y = -0.14;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const runeDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.16, 2.16, 0.08, 24), discMat);
  runeDisc.position.y = 0.23;
  runeDisc.receiveShadow = true;
  group.add(runeDisc);

  // Outer glowing arcane torus halo flush around the summoning circle
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.075, 6, 32), runeGlowMat);
  haloRing.rotation.x = Math.PI * 0.5;
  haloRing.position.y = 0.28;
  group.add(haloRing);

  // 4 carved obsidian ritual corner stones flanking the circle (leaving +Z front lane open)
  const stoneAngles = [Math.PI * 0.32, Math.PI * 0.76, -Math.PI * 0.76, -Math.PI * 0.32];
  for (let i = 0; i < stoneAngles.length; i++) {
    const a = stoneAngles[i];
    const sx = Math.sin(a) * 2.18;
    const sz = Math.cos(a) * 2.18;
    const h = i === 1 || i === 2 ? 1.45 : 1.08;

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, h, 5), obsidianMat);
    pillar.position.set(sx, h * 0.48 + 0.16, sz);
    pillar.rotation.z = -Math.sin(a) * 0.12;
    pillar.rotation.x = Math.cos(a) * 0.12;
    pillar.castShadow = true;
    group.add(pillar);

    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), runeGlowMat);
    shard.scale.set(0.8, 1.55, 0.8);
    shard.position.set(sx * 0.96, h + 0.34, sz * 0.96);
    if (i === 1) {
      shard.name = 'RuneCrystal';
    }
    group.add(shard);
  }

  // Forward directional arcane marker chevron on the +Z lip
  const frontChevron = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 4), runeGlowMat);
  frontChevron.rotation.x = Math.PI * 0.5;
  frontChevron.position.set(0, 0.32, 2.38);
  group.add(frontChevron);

  // 2. Animated pixel-art Mystic Arcanist Shaman sprite (cylindrically billboarded around local planet up)
  const spriteMat = new THREE.MeshBasicMaterial({
    map: initialSpriteTex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  });
  const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.6), spriteMat);
  spriteMesh.position.y = 0.28 + 1.88;
  spriteMesh.name = 'MysticShamanSprite';
  group.add(spriteMesh);

  // Subtle vertical translucent beacon spire so spawn point is effortlessly readable from full-planet orbit
  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1.35, 7.5, 12, 1, true), beaconMat);
  beacon.position.y = 4.0;
  beacon.name = 'SpawnBeacon';
  group.add(beacon);

  return group;
}



/**
 * Carved stone head / totem worship idol on a stepped plinth — matches the
 * classic Populous stone head scenery object (model 9).
 */
export function createStoneHeadGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'StoneHead';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6e6a63', roughness: 0.95, flatShading: true });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#4c4a45', roughness: 0.97, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#7ef0ff',
    emissive: '#38bdf8',
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 0.5, 6), darkStoneMat);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 1.9, 6), stoneMat);
  pillar.position.y = 1.35;
  pillar.castShadow = true;
  group.add(pillar);

  // Carved head block with brow ridge and glowing eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.8), stoneMat);
  head.position.y = 2.85;
  head.castShadow = true;
  group.add(head);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.2, 0.86), darkStoneMat);
  brow.position.y = 3.22;
  group.add(brow);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), darkStoneMat);
  nose.position.set(0, 2.82, 0.46);
  nose.rotation.x = Math.PI / 2.6;
  group.add(nose);

  for (const sx of [-0.24, 0.24]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glowMat);
    eye.position.set(sx, 2.92, 0.41);
    group.add(eye);
  }

  // Totem teeth along the base of the head
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), darkStoneMat);
    tooth.position.set(i * 0.17, 2.28, 0.42);
    tooth.rotation.x = Math.PI;
    group.add(tooth);
  }

  return group;
}

/**
 * Bare dead tree — classic dormant-tree scenery (model 17).
 */
export function createDormantTreeGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DormantTree';

  const barkMat = new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 1, flatShading: true });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 2.6, 6), barkMat);
  trunk.position.y = 1.3;
  trunk.rotation.z = 0.12;
  trunk.castShadow = true;
  group.add(trunk);

  const branchGeo = new THREE.CylinderGeometry(0.05, 0.11, 1.5, 5);
  const branches: Array<[number, number, number, number]> = [
    [0.9, 1.1, 0.7, -0.9],
    [-0.8, 1.6, -0.5, 0.8],
    [0.5, 2.0, -0.8, 0.5],
    [-0.4, 2.3, 0.6, -0.6],
  ];
  for (const [bx, by, bz, tilt] of branches) {
    const branch = new THREE.Mesh(branchGeo, barkMat);
    branch.position.set(bx, by, bz);
    branch.rotation.z = tilt;
    branch.rotation.x = bx * 0.4;
    branch.castShadow = true;
    group.add(branch);
  }

  return group;
}

/**
 * Weathered standing stone pillar / rock spire — classic top-level scenery
 * (models 18/19, variants 39-44).
 */
export function createStonePillarGroup(variant = 0): THREE.Group {
  const group = new THREE.Group();
  group.name = 'StonePillar';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#5f6470', roughness: 0.94, flatShading: true });
  const mossMat = new THREE.MeshStandardMaterial({ color: '#4a5d43', roughness: 1, flatShading: true });

  const height = 2.2 + (variant % 3) * 0.9;
  const radius = 0.42 + (variant % 2) * 0.18;

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius, height, 5), stoneMat);
  pillar.position.y = height / 2;
  pillar.rotation.y = variant * 0.7;
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  group.add(pillar);

  // Chunky capstone
  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.85, 0), stoneMat);
  cap.position.y = height + radius * 0.35;
  cap.scale.y = 0.7;
  cap.castShadow = true;
  group.add(cap);

  // Moss patch near the base
  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.9, 0), mossMat);
  moss.position.y = radius * 0.8;
  moss.scale.set(1.1, 0.4, 1.1);
  group.add(moss);

  // Extra flank rock for taller variants
  if (variant >= 3) {
    const flank = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.7, 0), stoneMat);
    flank.position.set(radius * 1.3, radius * 0.6, radius * 0.4);
    flank.scale.y = 1.6;
    flank.castShadow = true;
    group.add(flank);
  }

  return group;
}
