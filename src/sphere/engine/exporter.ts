import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { clamp, cubePointToUnitSphere, smoothstep } from './noise';
import {
  BastionEntityPoint,
  BastionLevelData,
  BastionTreeEntity,
  ImportedHeightmapSource,
  PLANET_SIZES,
  PlacedWorldObject,
  PlanetGenConfig,
  SerializedPlanetV1,
} from './types';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Bakes a 3x2 cubed-sphere painterly albedo atlas matching the terrain biomes
 * so exported .GLB and Three.js .JSON planets render beautifully with standard MeshStandardMaterial.
 */
export function bakeCubedSphereAtlas(
  faceHeights: Float32Array[],
  facePaths: Float32Array[],
  faceN: number,
  tileSize = 256
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = tileSize * 3;
  canvas.height = tileSize * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(canvas.width, canvas.height);
  const out = img.data;
  const stride = canvas.width;

  const sampleBilinear = (arr: Float32Array, u: number, v: number): number => {
    const fx = clamp(u, 0, 1) * (faceN - 1);
    const fy = clamp(v, 0, 1) * (faceN - 1);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(faceN - 1, x0 + 1);
    const y1 = Math.min(faceN - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;
    const a = arr[y0 * faceN + x0];
    const b = arr[y0 * faceN + x1];
    const c = arr[y1 * faceN + x0];
    const d = arr[y1 * faceN + x1];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  };

  for (let f = 0; f < 6; f++) {
    const colTile = f % 3;
    const rowTile = Math.floor(f / 3);
    const ox = colTile * tileSize;
    const oy = rowTile * tileSize;
    const hArr = faceHeights[f];
    const pArr = facePaths[f];

    for (let py = 0; py < tileSize; py++) {
      const v = py / (tileSize - 1);
      for (let px = 0; px < tileSize; px++) {
        const u = px / (tileSize - 1);
        const h = sampleBilinear(hArr, u, v);
        const p = sampleBilinear(pArr, u, v);

        // Estimate slope from height finite difference
        const eps = 1 / (faceN - 1);
        const hx = sampleBilinear(hArr, u + eps, v) - sampleBilinear(hArr, u - eps, v);
        const hy = sampleBilinear(hArr, u, v + eps) - sampleBilinear(hArr, u, v - eps);
        const grad = Math.hypot(hx, hy);
        const cliffT = smoothstep(26, 68, grad);

        // Meadow grass
        const shadeVar = Math.sin(u * 38 + f) * Math.cos(v * 34 - f) * 0.08;
        let r = (0.31 + shadeVar) * 255;
        let g = (0.58 + shadeVar * 1.1) * 255;
        let b = (0.21 + shadeVar * 0.5) * 255;

        // Highland bright grass / snow
        if (h > 350) {
          const ht = smoothstep(350, 560, h);
          r = r + (142 - r) * ht * 0.5;
          g = g + (176 - g) * ht * 0.5;
          b = b + (78 - b) * ht * 0.5;
        }
        if (h > 555) {
          const st = smoothstep(555, 650, h) * (1 - cliffT);
          r = r + (232 - r) * st;
          g = g + (240 - g) * st;
          b = b + (248 - b) * st;
        }

        // Stratified cliff sandstone
        const strata = Math.sin(h * 0.085) * 0.5 + 0.5;
        const rr = 112 + strata * 58;
        const rg = 104 + strata * 44;
        const rb = 94 + strata * 26;
        r = r + (rr - r) * cliffT;
        g = g + (rg - g) * cliffT;
        b = b + (rb - b) * cliffT;

        // Grass lip shadow
        const lip = smoothstep(20, 36, grad) * (1 - smoothstep(42, 68, grad));
        r *= 1 - lip * 0.28;
        g *= 1 - lip * 0.28;
        b *= 1 - lip * 0.28;

        // Lush coastal green edge & seabed
        if (h < 24) {
          const shoreT = clamp(1 - smoothstep(2, 24, h), 0, 1);
          const deepT = smoothstep(-6, -85, h);
          const sr = 58 * (1 - deepT) + 32 * deepT;
          const sg = 136 * (1 - deepT) + 84 * deepT;
          const sb = 46 * (1 - deepT) + 96 * deepT;
          r = r + (sr - r) * shoreT;
          g = g + (sg - g) * shoreT;
          b = b + (sb - b) * shoreT;
        }

        // Lush sunlit green meadow lanes
        if (p > 0.15 && h > 10 && cliffT < 0.4) {
          const pt = smoothstep(0.15, 0.55, p) * (1 - cliffT);
          r = r + (74 - r) * pt;
          g = g + (152 - g) * pt;
          b = b + (48 - b) * pt;
        }

        // Flip Y for CanvasTexture UV orientation
        const dstY = oy + (tileSize - 1 - py);
        const dstX = ox + px;
        const idx = (dstY * stride + dstX) * 4;
        out[idx] = clamp(Math.round(r), 0, 255);
        out[idx + 1] = clamp(Math.round(g), 0, 255);
        out[idx + 2] = clamp(Math.round(b), 0, 255);
        out[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Builds a clean exportable Three.js Group containing the unified atlas-mapped planet mesh
 * and translucent turquoise ocean sphere.
 */
export function buildExportablePlanetGroup(
  faceHeights: Float32Array[],
  facePaths: Float32Array[],
  faceN: number,
  radius: number,
  heightScale: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'TerraSpherePlanet';

  const atlasCanvas = bakeCubedSphereAtlas(faceHeights, facePaths, faceN, 256);
  const atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.flipY = false;
  atlasTex.needsUpdate = true;

  const vertsPerFace = faceN * faceN;
  const totalVerts = 6 * vertsPerFace;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices: number[] = [];

  const dir = new THREE.Vector3();

  for (let f = 0; f < 6; f++) {
    const colTile = f % 3;
    const rowTile = Math.floor(f / 3);
    const uMin = colTile / 3 + 0.002;
    const uSpan = 1 / 3 - 0.004;
    const vMin = rowTile / 2 + 0.002;
    const vSpan = 1 / 2 - 0.004;

    const baseVert = f * vertsPerFace;
    const hArr = faceHeights[f];

    for (let iy = 0; iy < faceN; iy++) {
      const v01 = iy / (faceN - 1);
      const v = v01 * 2 - 1;
      for (let ix = 0; ix < faceN; ix++) {
        const u01 = ix / (faceN - 1);
        const u = u01 * 2 - 1;
        const idx = iy * faceN + ix;
        const gIdx = baseVert + idx;
        cubePointToUnitSphere(f, u, v, dir);
        const r = radius + hArr[idx] * heightScale;
        positions[gIdx * 3] = dir.x * r;
        positions[gIdx * 3 + 1] = dir.y * r;
        positions[gIdx * 3 + 2] = dir.z * r;

        uvs[gIdx * 2] = uMin + u01 * uSpan;
        uvs[gIdx * 2 + 1] = vMin + (1 - v01) * vSpan;
      }
    }

    for (let iy = 0; iy < faceN - 1; iy++) {
      for (let ix = 0; ix < faceN - 1; ix++) {
        const a = baseVert + iy * faceN + ix;
        const b = baseVert + iy * faceN + (ix + 1);
        const c = baseVert + (iy + 1) * faceN + ix;
        const d = baseVert + (iy + 1) * faceN + (ix + 1);
        if ((ix + iy) % 2 === 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, b, d, a, d, c);
        }
      }
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'PlanetTerrain';
  group.add(terrainMesh);

  const oceanGeo = new THREE.SphereGeometry(radius, 64, 48);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#1989b8',
    roughness: 0.2,
    metalness: 0.08,
    transparent: true,
    opacity: 0.82,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.name = 'PlanetOcean';
  group.add(oceanMesh);

  return group;
}

export function exportThreeJsonFile(
  faceHeights: Float32Array[],
  facePaths: Float32Array[],
  faceN: number,
  radius: number,
  heightScale: number
): void {
  const group = buildExportablePlanetGroup(faceHeights, facePaths, faceN, radius, heightScale);
  const json = group.toJSON();
  const blob = new Blob([JSON.stringify(json)], { type: 'application/json' });
  triggerDownload(blob, `terrasphere-three-${Math.round(radius)}.json`);

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mat = obj.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
  });
}

export async function exportGlbFile(
  faceHeights: Float32Array[],
  facePaths: Float32Array[],
  faceN: number,
  radius: number,
  heightScale: number
): Promise<void> {
  const group = buildExportablePlanetGroup(faceHeights, facePaths, faceN, radius, heightScale);
  const exporter = new GLTFExporter();

  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      group,
      (result) => {
        if (result instanceof ArrayBuffer) resolve(result);
        else reject(new Error('Expected binary GLB output.'));
      },
      (err) => reject(err),
      { binary: true }
    );
  });

  triggerDownload(new Blob([buffer], { type: 'model/gltf-binary' }), `terrasphere-planet-${Math.round(radius)}.glb`);

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mat = obj.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
  });
}

export function exportPlanetDataFile(
  faceHeights: Float32Array[],
  facePaths: Float32Array[],
  faceN: number,
  config: PlanetGenConfig,
  objects: PlacedWorldObject[] = []
): void {
  const payload: SerializedPlanetV1 = {
    format: 'populous-planet-v1',
    version: 1,
    faceN,
    size: config.size,
    preset: config.preset,
    seed: config.seed,
    landCoverage: config.landCoverage,
    terracing: config.terracing,
    rockDensity: config.rockDensity,
    treeDensity: config.treeDensity,
    faces: faceHeights.map((f) => Array.from(f, (v) => Math.round(v * 10) / 10)),
    paths: facePaths.map((p) => Array.from(p, (v) => Math.round(v * 100) / 100)),
    ...(objects.length > 0 ? { objects } : {}),
  };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  triggerDownload(blob, `terrasphere-editable-${config.seed}.json`);
}

function normalizeGrid(values: number[], width: number, height: number): Float32Array {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = Number(values[i]);
    if (Number.isFinite(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const span = max - min > 1e-6 ? max - min : 1;
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    const v = Number(values[i] ?? min);
    out[i] = clamp((v - min) / span, 0, 1);
  }
  return out;
}

function decodeBase64Uint16LE(base64: string): Uint16Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = Math.floor(byteLen / 2);
  const out = new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = view.getUint16(i * 2, true);
  }
  return out;
}

export function parseBastionLevelObject(
  parsed: Record<string, unknown>,
  fallbackName = 'Pressured Point'
): ImportedHeightmapSource {
  const b64 = String(parsed.heightmapBase64 ?? '');
  if (!b64) {
    throw new Error('Missing heightmapBase64 in bastion-ridge-level file.');
  }

  const rawWords = decodeBase64Uint16LE(b64);
  const side = Math.round(Math.sqrt(rawWords.length));
  if (side < 16 || side * side !== rawWords.length) {
    throw new Error(`Unexpected heightmap word count (${rawWords.length}) in bastion-ridge-level.`);
  }

  const seaLevelWord = typeof parsed.seaLevelWord === 'number' ? parsed.seaLevelWord : 120;
  const heightScale = typeof parsed.heightScale === 'number' ? parsed.heightScale : 0.01;
  const ent = (parsed.entities && typeof parsed.entities === 'object'
    ? (parsed.entities as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const spawns: Array<{ team: number; x: number; z: number }> = [];
  const generals: Array<{ team: number; x: number; z: number }> = [];
  for (let team = 1; team <= 8; team++) {
    const sp = ent[`team${team}Spawn`] as BastionEntityPoint | undefined;
    if (sp && typeof sp.x === 'number' && typeof sp.z === 'number') {
      spawns.push({ team, x: sp.x, z: sp.z });
    }
    const gen = ent[`team${team}General`] as BastionEntityPoint | undefined;
    if (gen && typeof gen.x === 'number' && typeof gen.z === 'number') {
      generals.push({ team, x: gen.x, z: gen.z });
    }
  }

  const trees = Array.isArray(ent.trees)
    ? (ent.trees as BastionTreeEntity[]).filter(
        (t) => t && typeof t.x === 'number' && typeof t.z === 'number'
      )
    : [];
  const wildmen = Array.isArray(ent.wildmen)
    ? (ent.wildmen as BastionEntityPoint[]).filter(
        (w) => w && typeof w.x === 'number' && typeof w.z === 'number'
      )
    : [];
  const huts = Array.isArray(ent.huts)
    ? (ent.huts as BastionEntityPoint[]).filter(
        (h) => h && typeof h.x === 'number' && typeof h.z === 'number'
      )
    : [];
  const knights = Array.isArray(ent.knights)
    ? (ent.knights as BastionEntityPoint[]).filter(
        (k) => k && typeof k.x === 'number' && typeof k.z === 'number'
      )
    : [];

  // Auto-calibrate world scale & Z offset so entities align cleanly with land height words
  const samplePts: BastionEntityPoint[] = [
    ...spawns,
    ...trees.slice(0, 48),
    ...wildmen.slice(0, 32),
  ];
  let entityWorldScale = 332;
  let entityZOffset = 38;
  if (samplePts.length > 0) {
    let bestHits = -1;
    for (let scale = 256; scale <= 384; scale += 8) {
      for (let zOff = -48; zOff <= 48; zOff += 6) {
        let hits = 0;
        for (let i = 0; i < samplePts.length; i++) {
          const p = samplePts[i];
          const c = Math.round(((p.x / scale) + 0.5) * (side - 1));
          const r = Math.round((((p.z + zOff) / scale) + 0.5) * (side - 1));
          if (c >= 0 && c < side && r >= 0 && r < side && rawWords[r * side + c] > seaLevelWord) {
            hits++;
          }
        }
        if (hits > bestHits) {
          bestHits = hits;
          entityWorldScale = scale;
          entityZOffset = zOff;
        }
      }
    }
  }

  const isPressured =
    fallbackName.toLowerCase().includes('pressured') ||
    (typeof parsed.filename === 'string' && parsed.filename.toLowerCase().includes('pressured'));

  const bastionLevel: BastionLevelData = {
    filename: typeof parsed.filename === 'string' ? parsed.filename : fallbackName,
    mapStyle: isPressured ? 'pressured-point' : 'generic',
    width: side,
    height: side,
    seaLevelWord,
    heightScale,
    rawWords,
    entities: { spawns, generals, trees, wildmen, huts, knights },
    entityWorldScale,
    entityZOffset,
  };

  return {
    kind: 'bastion-level',
    fileName: fallbackName,
    width: side,
    height: side,
    bastionLevel,
  };
}

/**
 * Generates the symmetrical 8-island "Twin Spines" Populous battle map:
 * 4 stepped fortress islands per flank, central elevated circular hill sanctuary,
 * twin curved spine bridge networks with 4 branching finger arms per side, and all 8 factions
 * positioned to match the classic layout (Team 1 Mystic Arcanist Black & Purple on top-right).
 */
export function buildTwinSpinesLevel(): ImportedHeightmapSource {
  const side = 256;
  const seaLevelWord = 120;
  const landWord = 292;
  const raw = new Float32Array(side * side);
  raw.fill(20);

  const setRect = (u0: number, v0: number, u1: number, v1: number, val: number) => {
    const x0 = Math.max(0, Math.floor(u0 * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil(u1 * (side - 1)));
    const y0 = Math.max(0, Math.floor(v0 * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil(v1 * (side - 1)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (val > raw[y * side + x]) raw[y * side + x] = val;
      }
    }
  };

  const setDisc = (cu: number, cv: number, r: number, val: number, domeBoost = 0) => {
    const x0 = Math.max(0, Math.floor((cu - r) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + r) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - r) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + r) * (side - 1)));
    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const d = Math.hypot(u - cu, v - cv);
        if (d <= r) {
          const t = 1 - d / Math.max(1e-5, r);
          const hVal = val + domeBoost * t * t;
          if (hVal > raw[y * side + x]) raw[y * side + x] = hVal;
        }
      }
    }
  };

  const setCapsule = (ax: number, ay: number, bx: number, by: number, r: number, val: number) => {
    const minU = Math.min(ax, bx) - r;
    const maxU = Math.max(ax, bx) + r;
    const minV = Math.min(ay, by) - r;
    const maxV = Math.max(ay, by) + r;
    const x0 = Math.max(0, Math.floor(minU * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil(maxU * (side - 1)));
    const y0 = Math.max(0, Math.floor(minV * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil(maxV * (side - 1)));
    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    for (let y = y0; y <= y1; y++) {
      const py = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const px = x / (side - 1);
        const t = lenSq > 1e-8 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq)) : 0;
        const d = Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
        if (d <= r && val > raw[y * side + x]) {
          raw[y * side + x] = val;
        }
      }
    }
  };

  const paintArc = (pts: Array<[number, number]>, r: number, val: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      setCapsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r, val);
    }
  };

  // 1. Central elevated circular sanctuary hill + horizontal center bridges
  setDisc(0.5, 0.5, 0.056, landWord, 96);
  setCapsule(0.402, 0.5, 0.598, 0.5, 0.014, landWord);

  // 2. Symmetrical Left & Right Fortresses + Twin Curved Spine Bridges
  for (const sx of [-1, 1]) {
    const mu = (uLeft: number) => (sx < 0 ? uLeft : 1 - uLeft);
    const rectMir = (u0: number, v0: number, u1: number, v1: number, val = landWord) => {
      const a = mu(u0);
      const b = mu(u1);
      setRect(Math.min(a, b), v0, Math.max(a, b), v1, val);
    };

    // Central spine bulkhead platform flanking the center island
    rectMir(0.382, 0.445, 0.422, 0.555, landWord);

    for (const sy of [-1, 1]) {
      const mv = (vTop: number) => (sy < 0 ? vTop : 1 - vTop);
      const rectQuad = (u0: number, v0: number, u1: number, v1: number, val = landWord) => {
        const a = mu(u0);
        const b = mu(u1);
        const c = mv(v0);
        const d = mv(v1);
        setRect(Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d), val);
      };

      // Corner stepped cross/T fortress island (Teams 4 Green, 3 Yellow, 1 Black/Purple, 7 Orange)
      rectQuad(0.155, 0.200, 0.330, 0.285, landWord);
      rectQuad(0.165, 0.145, 0.240, 0.215, landWord);
      rectQuad(0.205, 0.275, 0.280, 0.345, landWord);
      // Tiny outer sentry rock islets outside the corner island
      setDisc(mu(0.275), mv(0.135), 0.008, landWord - 35);
      setDisc(mu(0.305), mv(0.135), 0.008, landWord - 35);

      // Middle wide rectangular fortress island (Teams 2 Red, 5 Blue, 6 Cyan, 8 Pink)
      rectQuad(0.095, 0.375, 0.278, 0.485, landWord);
      rectQuad(0.260, 0.455, 0.304, 0.488, landWord);
      // Tiny flank rock markers
      setDisc(mu(0.055), mv(0.410), 0.007, landWord - 40);
      setDisc(mu(0.055), mv(0.435), 0.007, landWord - 40);

      // Curved outer spine arm reaching toward corner fortress (with classic narrow strait gap)
      paintArc(
        [
          [mu(0.402), mv(0.448)],
          [mu(0.398), mv(0.395)],
          [mu(0.382), mv(0.352)],
          [mu(0.350), mv(0.326)],
          [mu(0.312), mv(0.322)],
        ],
        0.0125,
        landWord
      );

      // Curved mid finger arm reaching toward middle rectangular fortress
      paintArc(
        [
          [mu(0.400), mv(0.455)],
          [mu(0.368), mv(0.432)],
          [mu(0.328), mv(0.422)],
        ],
        0.0115,
        landWord
      );
    }
  }

  // Smooth cliffs gently (2 box-blur passes) so island walls form crisp faceted rocky slopes
  let cur = raw;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(side * side);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= side) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= side) continue;
            const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += cur[ny * side + nx] * w;
            cnt += w;
          }
        }
        next[y * side + x] = sum / cnt;
      }
    }
    cur = next;
  }

  const rawWords = new Uint16Array(side * side);
  for (let i = 0; i < rawWords.length; i++) {
    rawWords[i] = Math.max(0, Math.min(65535, Math.round(cur[i])));
  }

  const uvToPt = (u: number, v: number) => ({ x: (u - 0.5) * side, z: (v - 0.5) * side });

  // All 8 team strongholds matching the exact colored dots in the reference map:
  // 1: Black/Purple (Top-Right), 2: Red (Mid-Upper-Left), 3: Gold/Yellow (Bottom-Left),
  // 4: Green (Top-Left), 5: Blue (Mid-Lower-Left), 6: Cyan (Mid-Upper-Right),
  // 7: Orange (Bottom-Right), 8: Pink (Mid-Lower-Right)
  const spawns = [
    { team: 1, ...uvToPt(0.765, 0.242) },
    { team: 2, ...uvToPt(0.185, 0.430) },
    { team: 3, ...uvToPt(0.235, 0.758) },
    { team: 4, ...uvToPt(0.235, 0.242) },
    { team: 5, ...uvToPt(0.185, 0.570) },
    { team: 6, ...uvToPt(0.815, 0.430) },
    { team: 7, ...uvToPt(0.765, 0.758) },
    { team: 8, ...uvToPt(0.815, 0.570) },
  ];

  // Scenic outer-edge pine accents on the 8 fortress corners
  const trees: BastionTreeEntity[] = [
    { ...uvToPt(0.19, 0.175), sizeTier: 'medium', rotY: 0.4 },
    { ...uvToPt(0.21, 0.165), sizeTier: 'small', rotY: 1.2 },
    { ...uvToPt(0.81, 0.175), sizeTier: 'medium', rotY: 2.1 },
    { ...uvToPt(0.79, 0.165), sizeTier: 'small', rotY: 0.8 },
    { ...uvToPt(0.19, 0.825), sizeTier: 'medium', rotY: 1.7 },
    { ...uvToPt(0.81, 0.825), sizeTier: 'medium', rotY: 2.6 },
    { ...uvToPt(0.125, 0.40), sizeTier: 'small', rotY: 0.5 },
    { ...uvToPt(0.125, 0.60), sizeTier: 'small', rotY: 1.9 },
    { ...uvToPt(0.875, 0.40), sizeTier: 'small', rotY: 2.8 },
    { ...uvToPt(0.875, 0.60), sizeTier: 'small', rotY: 0.9 },
  ];

  const bastionLevel: BastionLevelData = {
    filename: 'Twin Spines',
    mapStyle: 'twin-spines',
    width: side,
    height: side,
    seaLevelWord,
    heightScale: 1,
    rawWords,
    entities: {
      spawns,
      generals: [],
      trees,
      wildmen: [],
      huts: [],
      knights: [],
    },
    entityWorldScale: side,
    entityZOffset: 0,
  };

  return {
    kind: 'bastion-level',
    fileName: 'Twin Spines',
    width: side,
    height: side,
    bastionLevel,
  };
}

/**
 * Generates the 3rd Planet "Crossroads" battle map matching the attached minimap:
 * - Elevated central circular highland hub at (0.50, 0.50)
 * - 4 narrow cardinal land bridges linking to 4 organic peninsula continents (N, S, W, E)
 *   with rolling coastal highlands matching the exact green/orange elevation zones
 * - 4 distinct diagonal outer corner islets separated by open water channels
 */
export function buildCrossroadsLevel(): ImportedHeightmapSource {
  const side = 256;
  const seaLevelWord = 120;
  const baseLand = 252;
  const raw = new Float32Array(side * side);
  raw.fill(20);

  // Subtle deterministic organic coastline warp so edges feel natural rather than geometric circles
  const warpNoise = (u: number, v: number): number =>
    Math.sin(u * 29.0 + Math.cos(v * 23.0) * 1.4) * 0.0085 +
    Math.cos(v * 31.0 - Math.sin(u * 27.0) * 1.3) * 0.0085 +
    Math.sin((u + v) * 47.0) * 0.0045;

  const paintBlob = (
    cu: number,
    cv: number,
    rx: number,
    ry: number,
    angleRad: number,
    targetVal: number,
    hillBoost = 0
  ) => {
    const maxR = Math.max(rx, ry) + 0.03;
    const x0 = Math.max(0, Math.floor((cu - maxR) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + maxR) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - maxR) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + maxR) * (side - 1)));
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);

    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const du = u - cu;
        const dv = v - cv;
        const lu = (du * cosA + dv * sinA) / rx;
        const lv = (-du * sinA + dv * cosA) / ry;
        const d = Math.hypot(lu, lv) + warpNoise(u, v) / Math.max(0.03, Math.min(rx, ry));
        if (d < 1.0) {
          const edge = smoothstep(1.0, 0.72, d);
          const core = smoothstep(0.92, 0.0, d);
          const hVal = 20 + (targetVal - 20) * edge + hillBoost * core * core;
          if (hVal > raw[y * side + x]) raw[y * side + x] = hVal;
        }
      }
    }
  };

  const paintHill = (cu: number, cv: number, r: number, boost: number) => {
    const x0 = Math.max(0, Math.floor((cu - r) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + r) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - r) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + r) * (side - 1)));
    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const idx = y * side + x;
        if (raw[idx] <= seaLevelWord + 12) continue;
        const d = Math.hypot(u - cu, v - cv) / r;
        if (d < 1.0) {
          const t = smoothstep(1.0, 0.0, d);
          raw[idx] += boost * t * t;
        }
      }
    }
  };

  const paintBridge = (ax: number, ay: number, bx: number, by: number, r: number, val: number) => {
    const minU = Math.min(ax, bx) - r - 0.02;
    const maxU = Math.max(ax, bx) + r + 0.02;
    const minV = Math.min(ay, by) - r - 0.02;
    const maxV = Math.max(ay, by) + r + 0.02;
    const x0 = Math.max(0, Math.floor(minU * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil(maxU * (side - 1)));
    const y0 = Math.max(0, Math.floor(minV * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil(maxV * (side - 1)));
    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    for (let y = y0; y <= y1; y++) {
      const py = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const px = x / (side - 1);
        const t = lenSq > 1e-8 ? clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1) : 0;
        const d = Math.hypot(px - (ax + vx * t), py - (ay + vy * t)) + warpNoise(px, py) * 0.45;
        if (d < r) {
          const edge = smoothstep(r, r * 0.55, d);
          const hVal = 20 + (val - 20) * edge;
          if (hVal > raw[y * side + x]) raw[y * side + x] = hVal;
        }
      }
    }
  };

  // 1. Central elevated circular sanctuary plateau (orange highland hub in minimap)
  paintBlob(0.495, 0.505, 0.095, 0.095, 0.0, baseLand + 68, 52);

  // 2. Four narrow cardinal connecting causeway bridges (N, S, W, E)
  paintBridge(0.492, 0.418, 0.478, 0.355, 0.027, baseLand + 20); // North neck
  paintBridge(0.498, 0.592, 0.495, 0.648, 0.027, baseLand + 20); // South neck
  paintBridge(0.410, 0.495, 0.356, 0.498, 0.026, baseLand + 18); // West neck
  paintBridge(0.580, 0.492, 0.635, 0.488, 0.027, baseLand + 18); // East neck

  // 3. North Peninsula (extending upward with wide western/eastern lobes)
  paintBlob(0.505, 0.255, 0.092, 0.115, 0.12, baseLand, 12);
  paintBlob(0.540, 0.175, 0.088, 0.058, -0.15, baseLand, 18);
  paintBlob(0.445, 0.325, 0.068, 0.056, 0.2, baseLand, 14);
  paintBlob(0.535, 0.315, 0.052, 0.054, -0.1, baseLand, 16);
  paintBlob(0.490, 0.135, 0.042, 0.042, 0.0, baseLand, 8);

  // 4. South Peninsula (narrower northern collar widening into a broad southern headland)
  paintBlob(0.488, 0.742, 0.088, 0.082, -0.08, baseLand, 10);
  paintBlob(0.435, 0.790, 0.088, 0.056, 0.06, baseLand, 12);
  paintBlob(0.545, 0.758, 0.066, 0.054, -0.18, baseLand, 16);
  paintBlob(0.468, 0.842, 0.055, 0.042, 0.08, baseLand, 8);

  // 5. West Peninsula (broad western continent with upper/lower coastal headlands)
  paintBlob(0.268, 0.505, 0.118, 0.082, 0.04, baseLand, 10);
  paintBlob(0.238, 0.445, 0.072, 0.052, -0.16, baseLand, 16);
  paintBlob(0.180, 0.525, 0.068, 0.058, 0.12, baseLand, 12);
  paintBlob(0.320, 0.555, 0.058, 0.046, 0.15, baseLand, 18);

  // 6. East Peninsula (wide eastern landmass sweeping down toward SE promontory)
  paintBlob(0.735, 0.515, 0.115, 0.088, -0.06, baseLand, 10);
  paintBlob(0.768, 0.455, 0.095, 0.052, -0.08, baseLand, 12);
  paintBlob(0.805, 0.585, 0.068, 0.056, 0.18, baseLand, 22);
  paintBlob(0.665, 0.535, 0.062, 0.056, -0.22, baseLand, 10);

  // 7. Four Outer Diagonal Corner Islets (separated by open sea channels)
  paintBlob(0.262, 0.262, 0.036, 0.078, -0.46, baseLand + 6, 16); // NW diagonal isle
  paintBlob(0.758, 0.260, 0.072, 0.032, 0.42, baseLand + 6, 16);  // NE diagonal isle
  paintBlob(0.252, 0.695, 0.036, 0.045, -0.28, baseLand + 4, 14); // SW compact isle
  paintBlob(0.768, 0.768, 0.088, 0.030, 0.06, baseLand + 6, 16);  // SE elongated isle

  // 8. Rolling coastal highland ridges matching the warm amber elevation hills in the minimap
  paintHill(0.592, 0.175, 0.058, 92); // North-East ridge
  paintHill(0.435, 0.232, 0.048, 68); // North-West bluff
  paintHill(0.415, 0.318, 0.046, 65); // North-SW shoulder
  paintHill(0.538, 0.326, 0.045, 76); // North-SE ridge
  paintHill(0.252, 0.428, 0.052, 74); // West-North hill
  paintHill(0.235, 0.568, 0.050, 70); // West-South hill
  paintHill(0.324, 0.572, 0.042, 66); // West-Inner hill
  paintHill(0.818, 0.590, 0.058, 94); // East-SE headland peak
  paintHill(0.715, 0.452, 0.042, 54); // East-North crest
  paintHill(0.368, 0.772, 0.046, 76); // South-West headland hill
  paintHill(0.565, 0.754, 0.052, 82); // South-East ridge
  paintHill(0.496, 0.502, 0.062, 58); // Central sanctuary crown

  // Smooth gently (2 passes) for natural rolling cliffs and shorelines
  let cur = raw;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(side * side);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= side) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= side) continue;
            const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += cur[ny * side + nx] * w;
            cnt += w;
          }
        }
        next[y * side + x] = sum / cnt;
      }
    }
    cur = next;
  }

  const rawWords = new Uint16Array(side * side);
  for (let i = 0; i < rawWords.length; i++) {
    rawWords[i] = Math.max(0, Math.min(65535, Math.round(cur[i])));
  }

  const uvToPt = (u: number, v: number) => ({ x: (u - 0.5) * side, z: (v - 0.5) * side });

  // Reference 4-tribe cardinal peninsula coordinates (no pre-placed buildings/bases)
  const spawns = [
    { team: 1, ...uvToPt(0.50, 0.27) },
    { team: 2, ...uvToPt(0.48, 0.79) },
    { team: 3, ...uvToPt(0.74, 0.51) },
    { team: 4, ...uvToPt(0.25, 0.50) },
  ];

  // Sparse natural pine clusters matching the minimap's scattered conifer accents
  const treeCoords: Array<[number, number, 'small' | 'medium' | 'large']> = [
    [0.48, 0.16, 'medium'],
    [0.52, 0.19, 'small'],
    [0.45, 0.28, 'medium'],
    [0.54, 0.25, 'small'],
    [0.47, 0.35, 'small'],
    [0.21, 0.48, 'medium'],
    [0.28, 0.46, 'small'],
    [0.33, 0.51, 'medium'],
    [0.19, 0.55, 'small'],
    [0.68, 0.49, 'medium'],
    [0.72, 0.56, 'small'],
    [0.79, 0.50, 'medium'],
    [0.82, 0.55, 'small'],
    [0.44, 0.73, 'medium'],
    [0.52, 0.71, 'small'],
    [0.42, 0.81, 'medium'],
    [0.50, 0.83, 'small'],
    [0.48, 0.48, 'small'],
    [0.52, 0.53, 'small'],
    [0.26, 0.24, 'small'],
    [0.75, 0.26, 'small'],
    [0.25, 0.69, 'small'],
    [0.77, 0.76, 'small'],
  ];
  const trees: BastionTreeEntity[] = treeCoords.map(([u, v, sizeTier], idx) => ({
    ...uvToPt(u, v),
    sizeTier,
    rotY: (idx * 1.37) % (Math.PI * 2),
  }));

  const bastionLevel: BastionLevelData = {
    filename: 'Crossroads',
    mapStyle: 'crossroads',
    width: side,
    height: side,
    seaLevelWord,
    heightScale: 1,
    rawWords,
    entities: {
      spawns,
      generals: [],
      trees,
      wildmen: [],
      huts: [],
      knights: [],
    },
    entityWorldScale: side,
    entityZOffset: 0,
  };

  return {
    kind: 'bastion-level',
    fileName: 'Crossroads',
    width: side,
    height: side,
    bastionLevel,
  };
}

/**
 * Builds the 4th built-in tactical planet ("Atoll Rings"):
 * 4 large organic lagoon-ring atoll islands in the quadrants, a central highland
 * crater island with a small inner pool, and 4 small scattered stone-head islets.
 * Zero pre-placed bases, huts, or towers.
 */
export function buildAtollRingsLevel(): ImportedHeightmapSource {
  const side = 128;
  const seaLevelWord = 100;
  const baseLand = seaLevelWord + 189;
  const raw = new Float32Array(side * side);
  raw.fill(20); // Deep ocean floor

  const warpNoise = (u: number, v: number): number =>
    Math.sin(u * 29.0 + Math.cos(v * 23.0) * 1.6) * 0.0095 +
    Math.cos(v * 35.0 - Math.sin(u * 31.0) * 1.4) * 0.0075 +
    Math.sin((u + v) * 53.0) * 0.004;

  // Paints an organic ring atoll island (land between innerR and outerR, deep lagoon inside innerR)
  const paintAtollRing = (
    cu: number,
    cv: number,
    outerRx: number,
    outerRy: number,
    innerRx: number,
    innerRy: number,
    rot: number,
    targetVal: number,
    rimBoost = 16
  ) => {
    const cosA = Math.cos(rot);
    const sinA = Math.sin(rot);
    const pad = Math.max(outerRx, outerRy) + 0.03;
    const x0 = Math.max(0, Math.floor((cu - pad) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + pad) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - pad) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + pad) * (side - 1)));

    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const du = u - cu;
        const dv = v - cv;
        const lu = du * cosA + dv * sinA;
        const lv = -du * sinA + dv * cosA;
        const w = warpNoise(u, v);

        const dOut = Math.hypot(lu / outerRx, lv / outerRy) + w / Math.max(0.05, Math.min(outerRx, outerRy));
        const dIn = Math.hypot(lu / innerRx, lv / innerRy) + w * 0.8 / Math.max(0.03, Math.min(innerRx, innerRy));

        if (dOut < 1.0 && dIn > 0.82) {
          const outerEdge = smoothstep(1.0, 0.78, dOut);
          const innerEdge = smoothstep(0.82, 1.08, dIn);
          const mask = outerEdge * innerEdge;
          if (mask > 0.001) {
            const hVal = 20 + (targetVal + rimBoost * mask - 20) * mask;
            if (hVal > raw[y * side + x]) raw[y * side + x] = hVal;
          }
        }
      }
    }
  };

  // Paints an organic solid islet / headland lobe
  const paintBlob = (
    cu: number,
    cv: number,
    rx: number,
    ry: number,
    rot: number,
    targetVal: number,
    hillBoost = 12
  ) => {
    const cosA = Math.cos(rot);
    const sinA = Math.sin(rot);
    const pad = Math.max(rx, ry) + 0.025;
    const x0 = Math.max(0, Math.floor((cu - pad) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + pad) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - pad) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + pad) * (side - 1)));

    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const du = u - cu;
        const dv = v - cv;
        const lu = (du * cosA + dv * sinA) / rx;
        const lv = (-du * sinA + dv * cosA) / ry;
        const d = Math.hypot(lu, lv) + warpNoise(u, v) / Math.max(0.025, Math.min(rx, ry));
        if (d < 1.0) {
          const edge = smoothstep(1.0, 0.68, d);
          const core = smoothstep(0.92, 0.0, d);
          const hVal = 20 + (targetVal - 20) * edge + hillBoost * core * core;
          if (hVal > raw[y * side + x]) raw[y * side + x] = hVal;
        }
      }
    }
  };

  // Carves a deep lagoon / central crater pond cleanly to ocean depth
  const carvePond = (cu: number, cv: number, rx: number, ry: number) => {
    const pad = Math.max(rx, ry) + 0.02;
    const x0 = Math.max(0, Math.floor((cu - pad) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + pad) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - pad) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + pad) * (side - 1)));
    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const d = Math.hypot((u - cu) / rx, (v - cv) / ry) + warpNoise(u, v) * 2.5;
        if (d < 1.0) {
          const t = smoothstep(1.0, 0.65, d);
          raw[y * side + x] = raw[y * side + x] * (1 - t) + 20 * t;
        }
      }
    }
  };

  // Adds highland ridge hills on existing dry land
  const paintHill = (cu: number, cv: number, r: number, boost: number) => {
    const x0 = Math.max(0, Math.floor((cu - r) * (side - 1)));
    const x1 = Math.min(side - 1, Math.ceil((cu + r) * (side - 1)));
    const y0 = Math.max(0, Math.floor((cv - r) * (side - 1)));
    const y1 = Math.min(side - 1, Math.ceil((cv + r) * (side - 1)));
    for (let y = y0; y <= y1; y++) {
      const v = y / (side - 1);
      for (let x = x0; x <= x1; x++) {
        const u = x / (side - 1);
        const idx = y * side + x;
        if (raw[idx] <= seaLevelWord + 14) continue;
        const d = Math.hypot(u - cu, v - cv) / r;
        if (d < 1.0) {
          const t = smoothstep(1.0, 0.0, d);
          raw[idx] += boost * t * t;
        }
      }
    }
  };

  // 1. Four large organic lagoon-ring atolls matching the minimap quadrants
  // NW Atoll (upper-left)
  paintAtollRing(0.168, 0.285, 0.148, 0.132, 0.068, 0.062, -0.18, baseLand, 12);
  paintBlob(0.285, 0.270, 0.044, 0.048, 0.12, baseLand + 10, 22); // Eastern headland lobe
  paintBlob(0.215, 0.372, 0.052, 0.042, -0.25, baseLand + 6, 18); // SE headland lobe

  // NE Atoll (upper-right)
  paintAtollRing(0.692, 0.172, 0.148, 0.128, 0.068, 0.060, 0.14, baseLand, 12);
  paintBlob(0.600, 0.232, 0.054, 0.046, 0.22, baseLand + 8, 22); // SW rim ridge
  paintBlob(0.768, 0.246, 0.052, 0.044, -0.18, baseLand + 8, 20); // SE rim ridge

  // SW Atoll (lower-left)
  paintAtollRing(0.258, 0.742, 0.148, 0.128, 0.068, 0.062, 0.10, baseLand, 12);
  paintBlob(0.218, 0.635, 0.052, 0.044, -0.15, baseLand + 8, 22); // North rim ridge
  paintBlob(0.388, 0.742, 0.046, 0.050, 0.08, baseLand + 8, 20); // East headland lobe

  // SE Atoll (lower-right)
  paintAtollRing(0.812, 0.715, 0.146, 0.128, 0.068, 0.062, -0.14, baseLand, 12);
  paintBlob(0.735, 0.632, 0.054, 0.044, 0.20, baseLand + 8, 22); // NW rim ridge
  paintBlob(0.710, 0.752, 0.048, 0.048, -0.12, baseLand + 8, 20); // West rim ridge
  paintBlob(0.946, 0.682, 0.036, 0.044, 0.35, baseLand + 6, 18); // Far-east horn

  // 2. Central Elevated Highland Crater Island with small inner pool
  paintBlob(0.482, 0.515, 0.102, 0.108, 0.76, baseLand + 42, 46);
  paintHill(0.482, 0.515, 0.095, 58);
  carvePond(0.478, 0.520, 0.024, 0.025);

  // 3. Four Small Scattered Cardinal Islets (matching the white totem islets)
  paintBlob(0.448, 0.278, 0.028, 0.038, 0.12, baseLand + 6, 16);  // North-center islet
  paintBlob(0.242, 0.514, 0.046, 0.021, 0.22, baseLand + 4, 14);  // West-center elongated islet
  paintBlob(0.722, 0.432, 0.044, 0.036, -0.18, baseLand + 6, 16); // East-center clustered islet
  paintBlob(0.550, 0.722, 0.038, 0.029, -0.08, baseLand + 6, 16); // South-center islet

  // 4. Rolling coastal highland peaks matching the warm amber elevation ridges in the minimap
  paintHill(0.292, 0.268, 0.044, 78); // NW atoll East hill
  paintHill(0.214, 0.376, 0.050, 82); // NW atoll SE hill
  paintHill(0.596, 0.232, 0.052, 84); // NE atoll SW hill
  paintHill(0.768, 0.248, 0.048, 82); // NE atoll SE hill
  paintHill(0.216, 0.638, 0.050, 84); // SW atoll North hill
  paintHill(0.390, 0.742, 0.046, 78); // SW atoll East hill
  paintHill(0.736, 0.630, 0.052, 84); // SE atoll NW hill
  paintHill(0.708, 0.752, 0.048, 80); // SE atoll West hill
  paintHill(0.946, 0.682, 0.038, 72); // SE atoll East horn

  // Gentle 2-pass smoothing for natural coastlines and rolling hills
  let cur = raw;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(side * side);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= side) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= side) continue;
            const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += cur[ny * side + nx] * w;
            cnt += w;
          }
        }
        next[y * side + x] = sum / cnt;
      }
    }
    cur = next;
  }

  const rawWords = new Uint16Array(side * side);
  for (let i = 0; i < rawWords.length; i++) {
    rawWords[i] = Math.max(0, Math.min(65535, Math.round(cur[i])));
  }

  const uvToPt = (u: number, v: number) => ({ x: (u - 0.5) * side, z: (v - 0.5) * side });

  // Reference 4-tribe atoll positions (no pre-placed huts/bases/towers)
  const spawns = [
    { team: 1, ...uvToPt(0.11, 0.22) },
    { team: 2, ...uvToPt(0.67, 0.09) },
    { team: 3, ...uvToPt(0.24, 0.83) },
    { team: 4, ...uvToPt(0.84, 0.81) },
  ];

  // Sparse natural pines around the 4 atoll rings, central crater, and islets
  const treeCoords: Array<[number, number, 'small' | 'medium' | 'large']> = [
    [0.09, 0.21, 'medium'],
    [0.14, 0.19, 'small'],
    [0.24, 0.23, 'medium'],
    [0.25, 0.34, 'small'],
    [0.11, 0.36, 'medium'],
    [0.64, 0.09, 'medium'],
    [0.74, 0.10, 'small'],
    [0.79, 0.17, 'medium'],
    [0.68, 0.27, 'small'],
    [0.58, 0.16, 'small'],
    [0.16, 0.72, 'medium'],
    [0.20, 0.82, 'small'],
    [0.32, 0.81, 'medium'],
    [0.33, 0.68, 'small'],
    [0.79, 0.62, 'medium'],
    [0.88, 0.64, 'small'],
    [0.90, 0.75, 'medium'],
    [0.80, 0.82, 'small'],
    [0.44, 0.48, 'small'],
    [0.53, 0.54, 'small'],
    [0.45, 0.28, 'small'],
    [0.24, 0.51, 'small'],
    [0.72, 0.43, 'small'],
    [0.55, 0.72, 'small'],
  ];
  const trees: BastionTreeEntity[] = treeCoords.map(([u, v, sizeTier], idx) => ({
    ...uvToPt(u, v),
    sizeTier,
    rotY: (idx * 1.43) % (Math.PI * 2),
  }));

  const bastionLevel: BastionLevelData = {
    filename: 'Atoll Rings',
    mapStyle: 'atoll-rings',
    width: side,
    height: side,
    seaLevelWord,
    heightScale: 1,
    rawWords,
    entities: {
      spawns,
      generals: [],
      trees,
      wildmen: [],
      huts: [],
      knights: [],
    },
    entityWorldScale: side,
    entityZOffset: 0,
  };

  return {
    kind: 'bastion-level',
    fileName: 'Atoll Rings',
    width: side,
    height: side,
    bastionLevel,
  };
}

export interface TacticalMinimapSpec {
  id: string;
  name: string;
  imageUrl: string;
  reinforceBridges?: boolean;
  maxZoom?: number;
}

export const TACTICAL_MINIMAP_MAPS: TacticalMinimapSpec[] = [
  {
    id: 'four-bridges',
    name: 'Four Bridges',
    imageUrl: '/assets/aistudio/image_89b6a3f6.png',
    reinforceBridges: true,
    maxZoom: 1.12,
  },
  {
    id: 'six-wings',
    name: 'Six Wings',
    imageUrl: '/assets/aistudio/image_5c6fabd9.png',
    reinforceBridges: true,
    maxZoom: 1.12,
  },
  {
    id: 'diagonal-spine',
    name: 'Diagonal Spine',
    imageUrl: '/assets/aistudio/image_cadfbe5d.png',
    reinforceBridges: false,
    maxZoom: 1.08,
  },
  {
    id: 'split-harbor',
    name: 'Split Harbor',
    imageUrl: '/assets/aistudio/image_5b0dd6e8.png',
    reinforceBridges: false,
    maxZoom: 1.24,
  },
  {
    id: 'crescent-bay',
    name: 'Crescent Bay',
    imageUrl: '/assets/aistudio/image_442bc208.png',
    reinforceBridges: false,
    maxZoom: 1.14,
  },
  {
    id: 'twin-bays',
    name: 'Twin Bays',
    imageUrl: '/assets/aistudio/image_f7fe8804.png',
    reinforceBridges: false,
    maxZoom: 1.28,
  },
  {
    id: 'twin-gates',
    name: 'Twin Gates',
    imageUrl: '/assets/aistudio/image_74dfa17f.png',
    reinforceBridges: true,
    maxZoom: 1.12,
  },
];

const tacticalMinimapCache = new Map<string, ImportedHeightmapSource>();

/**
 * Loads a classic top-down Populous minimap PNG directly from /assets/aistudio/*,
 * removes HUD/building/tree/tribe markers via neighborhood inpainting, converts the
 * green-to-amber elevation colors into a smooth 128x128 BastionLevelData heightmap,
 * and scatters sparse natural pines with zero pre-placed huts, bases, or towers.
 */
export async function loadTacticalMinimapLevel(
  spec: TacticalMinimapSpec
): Promise<ImportedHeightmapSource> {
  const cached = tacticalMinimapCache.get(spec.id);
  if (cached) return cached;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Unable to load map image for ${spec.name}.`));
    el.src = spec.imageUrl;
  });

  const workSize = 256;
  const side = 128;
  const seaLevelWord = 100;
  const baseLand = seaLevelWord + 189;

  const canvas = document.createElement('canvas');
  canvas.width = workSize;
  canvas.height = workSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, workSize, workSize);
  const imgData = ctx.getImageData(0, 0, workSize, workSize).data;

  // 1. Classify every pixel: 0 = ocean, 1 = terrain land, 2 = HUD icon / marker to inpaint
  const cls = new Uint8Array(workSize * workSize);
  const workElev = new Float32Array(workSize * workSize);
  workElev.fill(20);

  for (let i = 0; i < workSize * workSize; i++) {
    const r = imgData[i * 4];
    const g = imgData[i * 4 + 1];
    const b = imgData[i * 4 + 2];

    const isOcean =
      (b >= g - 4 && r < 72 && g < 110 && b < 135) ||
      (b > r + 12 && g < 105 && g - r < 42);

    if (isOcean) {
      cls[i] = 0;
      workElev[i] = 20;
      continue;
    }

    // Exclude HUD icons: cyan/mint trees, white/grey temples/totems, black triangles, pure tribe dots
    const isCyanTree = g > 175 && b > 65;
    const isBlackIcon = r < 34 && g < 34 && b < 34;
    const isWhiteOrGrey = r > 125 && g > 120 && b > 95;
    const isBlueOrPurpleDot = b > 90 && b > g - 5;
    const isPureRedDot = r > 185 && g < 62 && b < 62;
    const isPureYellowDot = r > 205 && g > 200 && b < 55;

    const isGreenLand =
      !isCyanTree &&
      !isBlackIcon &&
      !isWhiteOrGrey &&
      !isBlueOrPurpleDot &&
      !isPureRedDot &&
      !isPureYellowDot &&
      g >= 50 &&
      g > b + 16 &&
      b < 76 &&
      r < g + 62;

    const isAmberHill =
      !isCyanTree &&
      !isBlackIcon &&
      !isWhiteOrGrey &&
      !isBlueOrPurpleDot &&
      !isPureRedDot &&
      !isPureYellowDot &&
      r >= 84 &&
      g >= 50 &&
      b < 58 &&
      r + g > b * 4 + 88;

    if (isGreenLand || isAmberHill) {
      cls[i] = 1;
      const warmth = Math.max(0, Math.min(1, (r - 24) / 172));
      workElev[i] = baseLand + warmth * warmth * 116 + warmth * 24;
    } else {
      cls[i] = 2; // HUD icon -> inpaint from surrounding valid terrain
    }
  }

  // 2. Inpaint HUD icons using expanding rings so white totems/buildings on bridges never cut terrain
  const cleaned = new Float32Array(workElev);
  for (let y = 0; y < workSize; y++) {
    for (let x = 0; x < workSize; x++) {
      const idx = y * workSize + x;
      if (cls[idx] !== 2) continue;

      let landCount = 0;
      let oceanCount = 0;
      let landSum = 0;
      for (let rad = 1; rad <= 10; rad++) {
        const y0 = Math.max(0, y - rad);
        const y1 = Math.min(workSize - 1, y + rad);
        const x0 = Math.max(0, x - rad);
        const x1 = Math.min(workSize - 1, x + rad);
        for (let ny = y0; ny <= y1; ny++) {
          for (let nx = x0; nx <= x1; nx++) {
            if (Math.abs(nx - x) !== rad && Math.abs(ny - y) !== rad) continue;
            const nIdx = ny * workSize + nx;
            if (cls[nIdx] === 1) {
              landCount++;
              landSum += workElev[nIdx];
            } else if (cls[nIdx] === 0) {
              oceanCount++;
            }
          }
        }
        if (landCount + oceanCount >= 4) break;
      }

      const total = landCount + oceanCount;
      if (total > 0 && landCount / total >= 0.26) {
        cleaned[idx] = landSum / landCount;
      } else {
        cleaned[idx] = 20;
      }
    }
  }

  // 3. Find 1:1 uniform bounding box of land so each map frames cleanly across the sunlit dome
  let minX = workSize;
  let maxX = 0;
  let minY = workSize;
  let maxY = 0;
  for (let y = 0; y < workSize; y++) {
    for (let x = 0; x < workSize; x++) {
      if (cleaned[y * workSize + x] > seaLevelWord + 25) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const rawSpan = Math.max(16, Math.max(maxX - minX, maxY - minY));
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  const maxZoom = spec.maxZoom ?? 1.2;
  const desiredSpan = workSize / Math.min(maxZoom, (workSize * 0.80) / rawSpan);

  // Sample cleaned 256x256 -> 128x128 with 2x2 supersampling
  const raw = new Float32Array(side * side);
  raw.fill(20);
  const sampleCleaned = (sx: number, sy: number): number => {
    const ix = Math.round(sx);
    const iy = Math.round(sy);
    if (ix < 0 || ix >= workSize || iy < 0 || iy >= workSize) return 20;
    return cleaned[iy * workSize + ix];
  };

  for (let y = 0; y < side; y++) {
    const vNorm = y / (side - 1) - 0.5;
    for (let x = 0; x < side; x++) {
      const uNorm = x / (side - 1) - 0.5;
      const cx = midX + uNorm * desiredSpan;
      const cy = midY + vNorm * desiredSpan;
      const step = (desiredSpan / side) * 0.35;
      const s0 = sampleCleaned(cx - step, cy - step);
      const s1 = sampleCleaned(cx + step, cy - step);
      const s2 = sampleCleaned(cx - step, cy + step);
      const s3 = sampleCleaned(cx + step, cy + step);
      const avg = (s0 + s1 + s2 + s3) * 0.25;
      const mx = Math.max(s0, s1, s2, s3);
      // Preserve crisp slender land bridges during downsampling
      raw[y * side + x] =
        spec.reinforceBridges && mx > baseLand - 30 ? avg * 0.45 + mx * 0.55 : avg;
    }
  }

  // Optional subtle 1-pixel bridge reinforcement for ultra-narrow walkways (Four Bridges / Six Wings / Twin Gates)
  let cur: Float32Array = raw;
  if (spec.reinforceBridges) {
    const boosted = new Float32Array(cur);
    for (let y = 1; y < side - 1; y++) {
      for (let x = 1; x < side - 1; x++) {
        const idx = y * side + x;
        if (cur[idx] >= baseLand - 25) continue;
        const nL = cur[idx - 1];
        const nR = cur[idx + 1];
        const nU = cur[idx - side];
        const nD = cur[idx + side];
        const landNeighbors =
          (nL > baseLand - 30 ? 1 : 0) +
          (nR > baseLand - 30 ? 1 : 0) +
          (nU > baseLand - 30 ? 1 : 0) +
          (nD > baseLand - 30 ? 1 : 0);
        const oppositeBridge =
          (nL > baseLand - 30 && nR > baseLand - 30) ||
          (nU > baseLand - 30 && nD > baseLand - 30);
        if (oppositeBridge || landNeighbors >= 2) {
          const maxN = Math.max(nL, nR, nU, nD);
          boosted[idx] = Math.max(cur[idx], cur[idx] * 0.25 + maxN * 0.75);
        }
      }
    }
    cur = boosted;
  }

  // 4. Gentle 2-pass smoothing for clean cliffs & organic rolling hills (matching Crossroads & Atoll Rings)
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(side * side);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= side) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= side) continue;
            const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += cur[ny * side + nx] * w;
            cnt += w;
          }
        }
        next[y * side + x] = sum / cnt;
      }
    }
    cur = next;
  }

  const rawWords = new Uint16Array(side * side);
  for (let i = 0; i < rawWords.length; i++) {
    rawWords[i] = Math.max(0, Math.min(65535, Math.round(cur[i])));
  }

  // 5. Scatter sparse natural pines across dry land interiors (zero huts/bases/towers)
  let seed = 0;
  for (let i = 0; i < spec.id.length; i++) {
    seed = (seed * 31 + spec.id.charCodeAt(i)) >>> 0;
  }
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const trees: BastionTreeEntity[] = [];
  const tiers: Array<'small' | 'medium' | 'large'> = ['small', 'medium', 'large'];
  for (let attempt = 0; attempt < 900 && trees.length < 24; attempt++) {
    const gx = 6 + Math.floor(nextRand() * (side - 12));
    const gy = 6 + Math.floor(nextRand() * (side - 12));
    const hCenter = rawWords[gy * side + gx];
    if (hCenter < seaLevelWord + 135) continue;
    // Ensure solid ground around the tree (keep bridges clear)
    if (
      rawWords[gy * side + (gx - 2)] < seaLevelWord + 100 ||
      rawWords[gy * side + (gx + 2)] < seaLevelWord + 100 ||
      rawWords[(gy - 2) * side + gx] < seaLevelWord + 100 ||
      rawWords[(gy + 2) * side + gx] < seaLevelWord + 100
    ) {
      continue;
    }
    const px = gx - side * 0.5;
    const pz = gy - side * 0.5;
    let tooClose = false;
    for (let t = 0; t < trees.length; t++) {
      if (Math.hypot(trees[t].x - px, trees[t].z - pz) < 9.5) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    trees.push({
      x: px,
      z: pz,
      sizeTier: tiers[trees.length % 3],
      rotY: nextRand() * Math.PI * 2,
    });
  }

  const bastionLevel: BastionLevelData = {
    filename: spec.name,
    mapStyle: 'tactical-minimap',
    width: side,
    height: side,
    seaLevelWord,
    heightScale: 1,
    rawWords,
    entities: {
      spawns: [],
      generals: [],
      trees,
      wildmen: [],
      huts: [],
      knights: [],
    },
    entityWorldScale: side,
    entityZOffset: 0,
  };

  const result: ImportedHeightmapSource = {
    kind: 'bastion-level',
    fileName: spec.name,
    width: side,
    height: side,
    bastionLevel,
  };
  tacticalMinimapCache.set(spec.id, result);
  return result;
}

export async function parseHeightmapFile(file: File): Promise<ImportedHeightmapSource> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text) as Record<string, unknown>;

    // Bastion Ridge tactical level (.json with base64 Uint16 heightmap + entities)
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      parsed.format === 'bastion-ridge-level' &&
      typeof parsed.heightmapBase64 === 'string'
    ) {
      return parseBastionLevelObject(parsed, file.name);
    }

    // Exact TerraSphere / populous-planet-v1 restore
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      parsed.format === 'populous-planet-v1' &&
      Array.isArray(parsed.faces) &&
      parsed.faces.length === 6
    ) {
      const sizeKey =
        typeof parsed.size === 'string' && parsed.size in PLANET_SIZES
          ? (parsed.size as keyof typeof PLANET_SIZES)
          : 'medium';
      return {
        kind: 'planet-v1',
        fileName: file.name,
        planetData: {
          ...(parsed as unknown as SerializedPlanetV1),
          size: sizeKey,
        },
      };
    }

    // Generic 2D array or 1D array or wrapped heightmap object
    let raw: unknown = parsed;
    if (!Array.isArray(parsed) && parsed && typeof parsed === 'object') {
      raw =
        parsed.heights ??
        parsed.heightmap ??
        parsed.elevation ??
        parsed.data ??
        parsed.grid ??
        parsed.values;
    }

    if (Array.isArray(raw) && raw.length > 0) {
      if (Array.isArray(raw[0])) {
        const rows = raw as number[][];
        const height = rows.length;
        const width = rows[0].length;
        const flat: number[] = new Array(width * height);
        for (let y = 0; y < height; y++) {
          const row = rows[y];
          for (let x = 0; x < width; x++) {
            flat[y * width + x] = Number(row[x] ?? 0);
          }
        }
        return {
          kind: 'grid',
          fileName: file.name,
          width,
          height,
          grid: normalizeGrid(flat, width, height),
        };
      } else {
        const flat = raw as number[];
        const hintedW =
          !Array.isArray(parsed) && typeof parsed.width === 'number'
            ? parsed.width
            : Math.round(Math.sqrt(flat.length));
        const hintedH =
          !Array.isArray(parsed) && typeof parsed.height === 'number'
            ? parsed.height
            : Math.max(1, Math.floor(flat.length / Math.max(1, hintedW)));
        return {
          kind: 'grid',
          fileName: file.name,
          width: hintedW,
          height: hintedH,
          grid: normalizeGrid(flat, hintedW, hintedH),
        };
      }
    }

    throw new Error('Unrecognized JSON heightmap structure.');
  }

  // Image heightmap (.png, .jpg, .webp)
  const bitmap = await createImageBitmap(file);
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(16, Math.round(bitmap.width * scale));
  const height = Math.max(16, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable for heightmap decode.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const grid = new Float32Array(width * height);
  for (let i = 0; i < grid.length; i++) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    grid[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  return {
    kind: 'grid',
    fileName: file.name,
    width,
    height,
    grid,
  };
}

export function getDropInShaderSnippet(): string {
  return `// TerraSphere Drop-In Three.js Spherical Terrain Shader Patch
// Attach to any MeshStandardMaterial on a spherical planet mesh:
import * as THREE from 'three';

export function applyTerraSphereShader(material, {
  rockTexture,
  planetRadius = 175,
  heightScale = 0.036,
  sunDirection = new THREE.Vector3(0.74, 0.48, 0.47).normalize(),
}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRockTex = { value: rockTexture };
    shader.uniforms.uPlanetRadius = { value: planetRadius };
    shader.uniforms.uHeightScale = { value: heightScale };
    shader.uniforms.uSunDir = { value: sunDirection };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', \`#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;\`)
      .replace('#include <worldpos_vertex>', \`#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);\`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', \`#include <common>
        uniform sampler2D uRockTex;
        uniform float uPlanetRadius;
        uniform float uHeightScale;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        vec3 sampleTriplanar(sampler2D tex, vec3 p, vec3 n, float s) {
          vec3 w = pow(abs(n), vec3(4.5));
          w /= max(0.0001, w.x + w.y + w.z);
          return texture2D(tex, p.zy * s).rgb * w.x
               + texture2D(tex, p.xz * s).rgb * w.y
               + texture2D(tex, p.xy * s).rgb * w.z;
        }\`)
      .replace('#include <color_fragment>', \`#include <color_fragment>
        vec3 upDir = normalize(vWorldPos);
        vec3 nrm = normalize(vWorldNormal);
        float alt = (length(vWorldPos) - uPlanetRadius) / max(0.0001, uHeightScale);
        float upDot = clamp(dot(nrm, upDir), 0.0, 1.0);

        vec3 grass = mix(vec3(0.18, 0.44, 0.19), vec3(0.49, 0.72, 0.21), smoothstep(80.0, 420.0, alt));
        vec3 rock = sampleTriplanar(uRockTex, vWorldPos, nrm, 0.048) * vec3(1.12, 0.94, 0.72);
        float cliff = smoothstep(0.74, 0.54, upDot);
        float lipShadow = smoothstep(0.78, 0.66, upDot) * smoothstep(0.48, 0.64, upDot);
        vec3 col = mix(grass, rock, cliff) * (1.0 - lipShadow * 0.32);

        float shoreMask = (1.0 - smoothstep(2.0, 24.0, alt)) * smoothstep(0.5, 0.78, upDot);
        col = mix(col, vec3(0.20, 0.50, 0.16), shoreMask);
        diffuseColor.rgb = col;\`);
  };
  material.needsUpdate = true;
}

// Or load an exported TerraSphere .JSON / .GLB directly:
// const loader = new THREE.ObjectLoader();
// loader.load('/terrasphere-three-175.json', (planet) => scene.add(planet));`;
}
