import * as THREE from 'three';
import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  createDefaultLevelHeightmap,
  getSixPlaneInfo,
  GRID_POINTS,
  GRID_SIZE,
  gridToWorld,
  HeightmapSample,
  LEVEL1_TEAM_SPAWNS,
  LevelHeightmap,
  raycastHeightmap,
  sampleHeightmapAt,
  WORLD_HALF,
  WORLD_MIN_Z,
  WORLD_NORTH_SHIFT,
  WORLD_SPAN_X,
  WORLD_SPAN_Z,
} from './levelData';
import { createGrassTexture, createWaterTexture } from './textures';
import {
  createSkyAbyssBackdrop,
  rebuildEdgeWaterfalls,
  rebuildFloatingIslandUnderside,
} from './skyIslandDecor';

export type TerraformTool = 'raise' | 'lower' | 'plane' | 'flatten' | 'smooth';

export interface TerraformBrushParams {
  worldX: number;
  worldZ: number;
  radius: number; // world units (e.g. 2..16)
  strength: number; // 0.1..1.0
  tool: TerraformTool;
  targetWord?: number; // used by 'plane' and 'flatten'
  dt: number;
}

export interface TerrainSystem {
  group: THREE.Group;
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  gridMesh: THREE.LineSegments;
  getLevelMap: () => LevelHeightmap;
  loadLevelMap: (map: LevelHeightmap) => { spawnX: number; spawnZ: number };
  applyTerraformBrush: (params: TerraformBrushParams) => boolean;
  castLandbridge: (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ) => { modified: boolean; bridgePoints: THREE.Vector3[] };
  castFlatten: (
    worldX: number,
    worldZ: number,
    radius?: number,
  ) => { modified: boolean; raisedShore: boolean; bridgeCollapsed: boolean };
  castErode: (
    worldX: number,
    worldZ: number,
    radius?: number,
    options?: {
      stepStrength?: number;
      pulseIndex?: number;
      seed?: number;
      comboMult?: number;
    },
  ) => {
    modified: boolean;
    sunkToWater: boolean;
    trenchDropped: boolean;
    submergedPoints: Array<{ x: number; z: number }>;
  };
  applyEarthquakeDeform: (
    worldX: number,
    worldZ: number,
    radius: number,
    orientation?: 'horizontal' | 'vertical',
    intensityScale?: number,
    reachScale?: number,
  ) => boolean;
  applyFirestormCrater: (
    worldX: number,
    worldZ: number,
    radius: number,
  ) => boolean;
  applyVolcanoDeform: (
    worldX: number,
    worldZ: number,
    radius: number,
  ) => boolean;
  flattenBuildingPlot: (
    worldX: number,
    worldZ: number,
    radius?: number,
    blendStrength?: number,
  ) => boolean;
  /** Guarantees solid, walkable land under a spawn/reincarnation marker. */
  ensureWalkableLandAt: (
    worldX: number,
    worldZ: number,
    radius?: number,
  ) => { x: number; z: number; walkable: boolean };
  commitTerraformChanges: () => void;
  setHeightmapWords: (
    wordsSnapshot: Uint16Array,
    isDefaultSixPlane?: boolean,
  ) => void;
  hasWalkableLand: () => boolean;
  sampleHeight: (x: number, z: number) => HeightmapSample | null;
  raycastGround: (ray: THREE.Ray, outPoint: THREE.Vector3) => HeightmapSample | null;
  buildPath: (start: THREE.Vector3, end: THREE.Vector3) => THREE.Vector3[];
  update: (elapsed: number) => void;
  setGridVisible: (visible: boolean) => void;
  dispose: () => void;
}

const NAV_SIZE = 128;
const NAV_SCALE = GRID_SIZE / NAV_SIZE;

/**
 * Builds the 256 x 256 indexed BufferGeometry (65,536 vertices, Uint32Array indices)
 * directly from the 131,072-byte WORD heightmap.
 */
function createHeightfieldGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(GRID_POINTS * 3);
  const colors = new Float32Array(GRID_POINTS * 3);
  const uvs = new Float32Array(GRID_POINTS * 2);

  const uvRepeatX = (WORLD_SPAN_X / 173.4) * 28;
  const uvRepeatZ = (WORLD_SPAN_Z / 173.4) * 28;
  for (let gz = 0; gz < GRID_SIZE; gz++) {
    const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
      const idx = gz * GRID_SIZE + gx;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = 0;
      positions[idx * 3 + 2] = wz;
      uvs[idx * 2] = (gx / (GRID_SIZE - 1)) * uvRepeatX;
      uvs[idx * 2 + 1] = (gz / (GRID_SIZE - 1)) * uvRepeatZ;
    }
  }

  const quadCount = (GRID_SIZE - 1) * (GRID_SIZE - 1);
  const indices = new Uint32Array(quadCount * 6);
  let ptr = 0;
  for (let gz = 0; gz < GRID_SIZE - 1; gz++) {
    for (let gx = 0; gx < GRID_SIZE - 1; gx++) {
      const a = gz * GRID_SIZE + gx;
      const b = a + 1;
      const c = a + GRID_SIZE;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Conforming tactical grid lines overlaid directly onto the 256x256 heightfield.
 */
function createConformingGridGeometry(): THREE.BufferGeometry {
  const step = 4;
  const lineIndices: number[] = [];
  for (let i = 0; i < GRID_SIZE; i += step) {
    lineIndices.push(i);
  }
  const lineCount = lineIndices.length;
  const segsPerLine = GRID_SIZE - 1;
  const totalVertices = lineCount * segsPerLine * 2 * 2;
  const positions = new Float32Array(totalVertices * 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geo;
}

/**
 * Deterministic 2D value noise & ridged mountain fBM for atmospheric distant terrain.
 * Strictly decorative — sits well outside the playable heightmap bounds.
 */
function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return (a + (b - a) * ux) + ((c - a) + (a - b - c + d) * ux) * uz;
}

function ridgedMountainNoise(x: number, z: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1.0;
  for (let o = 0; o < 4; o++) {
    const n = smoothNoise2D(x * freq, z * freq);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

/**
 * Builds a sweeping non-playable alpine mountain caldera ring surrounding the
 * playable island sea for dramatic horizon atmosphere. Strictly outside
 * [-WORLD_HALF, WORLD_HALF] x [WORLD_MIN_Z, WORLD_MAX_Z] so units and
 * building placement can never interact with it.
 */
function createOuterAtmosphericMountainMesh(
  waterY: number,
  detailTex: THREE.Texture,
): THREE.Mesh {
  const centerX = 0;
  const centerZ = -WORLD_NORTH_SHIFT;
  const segA = 180;
  const segR = 34;
  const innerRadius = 238;
  const outerRadius = 680;

  const vertCols = segA + 1;
  const vertRows = segR + 1;
  const vertCount = vertCols * vertRows;

  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let rIdx = 0; rIdx <= segR; rIdx++) {
    const rt = rIdx / segR;
    // Slightly denser sampling near inner coastal cliffs and mid-peaks
    const easedR = rt * rt * 0.25 + rt * 0.75;
    const baseRadius = innerRadius + easedR * (outerRadius - innerRadius);

    for (let aIdx = 0; aIdx <= segA; aIdx++) {
      const at = aIdx / segA;
      const angle = at * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      // Subtle organic coastline wobble so the inner rim isn't a mechanical circle
      const coastWobble =
        (smoothNoise2D(cosA * 2.4 + 11.3, sinA * 2.4 - 7.1) - 0.5) * 24.0 +
        (smoothNoise2D(cosA * 5.2 - 3.7, sinA * 5.2 + 5.9) - 0.5) * 10.0;
      // Keep strict clearance outside the expanded playable rectangle corners (~224u)
      const r = Math.max(232, baseRadius + coastWobble * (1 - rt * 0.55));
      const wx = centerX + cosA * r;
      const wz = centerZ + sinA * r;

      // Radial mountain envelope: rises from seabed -> coastal crags -> towering alpine peaks -> horizon taper
      const innerFade = THREE.MathUtils.smoothstep(rt, 0.03, 0.24);
      const outerFade = 1 - THREE.MathUtils.smoothstep(rt, 0.76, 1.0);
      const mountainBelt = innerFade * outerFade;

      // Natural ocean fjord passes carved in a few scenic compass directions
      const fjordWave =
        0.58 +
        0.42 *
          Math.sin(angle * 3 + 0.6) *
          Math.cos(angle * 2 - 0.8) +
        0.22 * Math.sin(angle * 5 - 1.1);
      const passFactor = THREE.MathUtils.clamp(fjordWave, 0.24, 1.15);

      const ridgeBig = ridgedMountainNoise(wx * 0.0085 + 4.2, wz * 0.0085 - 2.9);
      const ridgeDetail = ridgedMountainNoise(wx * 0.022 - 9.1, wz * 0.022 + 6.4);
      const foothill = smoothNoise2D(wx * 0.0135 + 1.5, wz * 0.0135 + 8.3);

      // Secondary outer tall peak spine around rt ~ 0.45..0.72
      const peakBelt = Math.sin(
        THREE.MathUtils.clamp((rt - 0.14) / 0.78, 0, 1) * Math.PI,
      );
      const peakHeight =
        (ridgeBig * 62.0 + ridgeDetail * 20.0 + foothill * 12.0) *
          mountainBelt *
          passFactor *
          (0.68 + peakBelt * 0.78);

      // Occasional dramatic coastal sea-stacks near the inner shoreline
      const stackMask =
        THREE.MathUtils.smoothstep(rt, 0.02, 0.1) *
        (1 - THREE.MathUtils.smoothstep(rt, 0.12, 0.25));
      const stackRidge = Math.max(
        0,
        ridgedMountainNoise(wx * 0.034 + 17.0, wz * 0.034 - 13.0) - 0.58,
      );
      const stackHeight = stackRidge * 36.0 * stackMask;

      const y = waterY - 5.2 + peakHeight + stackHeight;

      const idx = rIdx * vertCols + aIdx;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = wz;

      uvs[idx * 2] = wx * 0.045;
      uvs[idx * 2 + 1] = wz * 0.045;
    }
  }

  const indices = new Uint32Array(segR * segA * 6);
  let ptr = 0;
  for (let rIdx = 0; rIdx < segR; rIdx++) {
    for (let aIdx = 0; aIdx < segA; aIdx++) {
      const a = rIdx * vertCols + aIdx;
      const b = a + 1;
      const c = a + vertCols;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  // Elevation & slope-based vertex colors for coastal basalt -> pine foothills -> granite cliffs -> snow peaks
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const colAttr = geo.attributes.color as THREE.BufferAttribute;
  const cDeep = new THREE.Color(0x162d42);
  const cShoreRock = new THREE.Color(0x3f4748);
  const cForest = new THREE.Color(0x3a5d3b);
  const cAlpineGrass = new THREE.Color(0x556f42);
  const cGranite = new THREE.Color(0x64625e);
  const cSlateCliff = new THREE.Color(0x4b4c4f);
  const cSnow = new THREE.Color(0xe6eff6);
  const tmp = new THREE.Color();

  for (let i = 0; i < vertCount; i++) {
    const wy = positions[i * 3 + 1];
    const ny = normAttr.getY(i);
    const above = wy - waterY;

    if (above < -0.5) {
      const t = THREE.MathUtils.clamp((above + 4.5) / 4.0, 0, 1);
      tmp.copy(cDeep).lerp(cShoreRock, t * 0.55);
    } else if (above < 4.5) {
      const t = (above + 0.5) / 5.0;
      tmp.copy(cShoreRock).lerp(cForest, Math.max(0, t - 0.18) / 0.82);
    } else if (above < 19.0) {
      const t = (above - 4.5) / 14.5;
      tmp.copy(cForest).lerp(cAlpineGrass, Math.min(1, t * 1.1));
      if (t > 0.45) {
        tmp.lerp(cGranite, (t - 0.45) / 0.55);
      }
    } else if (above < 31.0) {
      const t = (above - 19.0) / 12.0;
      tmp.copy(cGranite).lerp(cSnow, THREE.MathUtils.smoothstep(t, 0.25, 1.0));
    } else {
      tmp.copy(cSnow);
    }

    // Steep rock faces expose darker weathered slate cliffs
    if (above > 0.2 && ny < 0.78) {
      const cliffT = THREE.MathUtils.clamp((0.78 - ny) / 0.34, 0, 1);
      tmp.lerp(above > 26 ? cGranite : cSlateCliff, cliffT * 0.78);
    }

    colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  colAttr.needsUpdate = true;
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    map: detailTex,
    color: 0xffffff,
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  mesh.name = 'outer_atmospheric_mountains';
  return mesh;
}


const _cSeabed = new THREE.Color(0x162f4a);
const _cSand = new THREE.Color(0xc5b27c); // Purely visual coastal sand transition along low shorelines
const _cLowBridge = new THREE.Color(0x3a7d38);
const _cMeadow = new THREE.Color(0x6b9445);
const _cTerrace = new THREE.Color(0x8fa343);
const _cPlateau = new THREE.Color(0xc2a842);
const _cRamp = new THREE.Color(0x9a8f5c);
const _cCliff = new THREE.Color(0x706356);
const _cTemp = new THREE.Color();

function syncGeometryFromLevelMap(
  terrainGeo: THREE.BufferGeometry,
  gridGeo: THREE.BufferGeometry,
  map: LevelHeightmap,
  undersideGeo?: THREE.BufferGeometry,
  waterfallGroup?: THREE.Group,
  waterfallMat?: THREE.MeshBasicMaterial,
  mistMat?: THREE.MeshBasicMaterial,
): void {
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
  const seaY = map.waterY;
  const dryCutWord = map.seaLevelWord - 10;

  for (let i = 0; i < GRID_POINTS; i++) {
    const w = map.words[i];
    if (w <= dryCutWord) {
      posAttr.setY(i, seaY - 1.35);
    } else {
      posAttr.setY(i, w * map.heightScale);
    }
  }
  posAttr.needsUpdate = true;

  // Rebuild index buffer to render ONLY dry floating-island land & cliff rims (hide abyss floor!)
  const indexAttr = terrainGeo.index as THREE.BufferAttribute;
  const idxArr = indexAttr.array as Uint32Array;
  let iPtr = 0;
  for (let gz = 0; gz < GRID_SIZE - 1; gz++) {
    for (let gx = 0; gx < GRID_SIZE - 1; gx++) {
      const a = gz * GRID_SIZE + gx;
      const b = a + 1;
      const c = a + GRID_SIZE;
      const d = c + 1;
      if (
        map.words[a] > dryCutWord ||
        map.words[b] > dryCutWord ||
        map.words[c] > dryCutWord ||
        map.words[d] > dryCutWord
      ) {
        idxArr[iPtr++] = a;
        idxArr[iPtr++] = c;
        idxArr[iPtr++] = b;
        idxArr[iPtr++] = b;
        idxArr[iPtr++] = c;
        idxArr[iPtr++] = d;
      }
    }
  }
  indexAttr.needsUpdate = true;
  terrainGeo.setDrawRange(0, iPtr);

  terrainGeo.computeVertexNormals();
  terrainGeo.computeBoundingBox();
  terrainGeo.computeBoundingSphere();

  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const maxAbove = Math.max(1.2, map.maxWord * map.heightScale - seaY);

  for (let i = 0; i < GRID_POINTS; i++) {
    const y = posAttr.getY(i);
    const ny = normAttr.getY(i);
    const above = y - seaY;

    if (above < -0.18) {
      // Exposed rocky cliff rim hanging over the sky abyss
      _cTemp.copy(_cCliff).multiplyScalar(0.84);
    } else if (above < 0.42) {
      // Purely visual low-elevation coastal sand transition along gentle shorelines
      const t = (above + 0.18) / 0.6;
      if (ny < 0.78) {
        _cTemp.copy(_cCliff).lerp(_cLowBridge, Math.max(0, t - 0.15) / 0.85);
      } else if (t < 0.45) {
        _cTemp.copy(_cCliff).lerp(_cSand, t / 0.45);
      } else {
        _cTemp.copy(_cSand).lerp(_cLowBridge, (t - 0.45) / 0.55);
      }
    } else if (ny < 0.74) {
      const cliffBlend = Math.max(0, Math.min(1, (0.74 - ny) / 0.22));
      _cTemp.copy(_cMeadow).lerp(_cCliff, 0.55 + cliffBlend * 0.45);
    } else {
      const hRatio = Math.max(0, Math.min(1, above / maxAbove));
      if (hRatio < 0.32) {
        _cTemp.copy(_cLowBridge).lerp(_cMeadow, hRatio / 0.32);
      } else if (hRatio < 0.62) {
        _cTemp.copy(_cMeadow).lerp(_cTerrace, (hRatio - 0.32) / 0.3);
      } else {
        _cTemp.copy(_cTerrace).lerp(_cPlateau, (hRatio - 0.62) / 0.38);
      }
      if (ny < 0.95) {
        const rampBlend = Math.max(0, Math.min(1, (0.95 - ny) / 0.18));
        _cTemp.lerp(_cRamp, rampBlend * 0.42);
      }
    }

    colAttr.setXYZ(i, _cTemp.r, _cTemp.g, _cTemp.b);
  }
  colAttr.needsUpdate = true;

  if (undersideGeo) {
    rebuildFloatingIslandUnderside(undersideGeo, map);
  }
  if (waterfallGroup && waterfallMat && mistMat) {
    rebuildEdgeWaterfalls(waterfallGroup, map, waterfallMat, mistMat);
  }

  // Update conforming tactical grid lines (dry land only)
  const gridPos = gridGeo.attributes.position as THREE.BufferAttribute;
  const step = 4;
  let ptr = 0;

  for (let gz = 0; gz < GRID_SIZE; gz += step) {
    const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
    for (let gx = 0; gx < GRID_SIZE - 1; gx++) {
      const w0 = map.words[gz * GRID_SIZE + gx];
      const w1 = map.words[gz * GRID_SIZE + gx + 1];
      if (w0 > map.seaLevelWord + 5 && w1 > map.seaLevelWord + 5) {
        const x0 = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
        const x1 = (gx + 1) * CELL_WORLD_SIZE_X - WORLD_HALF;
        gridPos.setXYZ(ptr++, x0, w0 * map.heightScale + 0.035, wz);
        gridPos.setXYZ(ptr++, x1, w1 * map.heightScale + 0.035, wz);
      }
    }
  }

  for (let gx = 0; gx < GRID_SIZE; gx += step) {
    const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
    for (let gz = 0; gz < GRID_SIZE - 1; gz++) {
      const w0 = map.words[gz * GRID_SIZE + gx];
      const w1 = map.words[(gz + 1) * GRID_SIZE + gx];
      if (w0 > map.seaLevelWord + 5 && w1 > map.seaLevelWord + 5) {
        const z0 = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
        const z1 = (gz + 1) * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
        gridPos.setXYZ(ptr++, wx, w0 * map.heightScale + 0.035, z0);
        gridPos.setXYZ(ptr++, wx, w1 * map.heightScale + 0.035, z1);
      }
    }
  }

  gridPos.needsUpdate = true;
  gridGeo.setDrawRange(0, ptr);
  gridGeo.computeBoundingSphere();
}

function buildNavMask(map: LevelHeightmap): Uint8Array {
  const mask = new Uint8Array(NAV_SIZE * NAV_SIZE);
  const tmpNorm = new THREE.Vector3();
  for (let nz = 0; nz < NAV_SIZE; nz++) {
    for (let nx = 0; nx < NAV_SIZE; nx++) {
      const gx = nx * NAV_SCALE;
      const gz = nz * NAV_SCALE;
      const { x, z } = gridToWorld(gx, gz);
      const sample = sampleHeightmapAt(map, x, z, tmpNorm);
      if (!sample || !sample.walkable) {
        mask[nz * NAV_SIZE + nx] = 0;
      } else {
        // 1 = clear flat ground, 2 = steeper walkable slope near cliffs/deformations
        mask[nz * NAV_SIZE + nx] = sample.normal.y < 0.87 ? 2 : 1;
      }
    }
  }
  // Mark 1-cell clearance buffer next to unwalkable cliffs/craters/water so A* prefers smooth detours
  for (let nz = 1; nz < NAV_SIZE - 1; nz++) {
    for (let nx = 1; nx < NAV_SIZE - 1; nx++) {
      const idx = nz * NAV_SIZE + nx;
      if (mask[idx] !== 1) continue;
      if (
        mask[idx - 1] === 0 ||
        mask[idx + 1] === 0 ||
        mask[idx - NAV_SIZE] === 0 ||
        mask[idx + NAV_SIZE] === 0
      ) {
        mask[idx] = 2;
      }
    }
  }
  return mask;
}

function findNearestWalkableNav(
  navMask: Uint8Array,
  nx: number,
  nz: number,
  maxRing = 6,
): { nx: number; nz: number } | null {
  if (navMask[nz * NAV_SIZE + nx] !== 0) return { nx, nz };
  for (let r = 1; r <= maxRing; r++) {
    let bestNx = -1;
    let bestNz = -1;
    let bestD2 = Infinity;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const cx = nx + dx;
        const cz = nz + dz;
        if (cx < 0 || cz < 0 || cx >= NAV_SIZE || cz >= NAV_SIZE) continue;
        const v = navMask[cz * NAV_SIZE + cx];
        if (v === 0) continue;
        const d2 = dx * dx + dz * dz + (v === 2 ? 0.5 : 0);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestNx = cx;
          bestNz = cz;
        }
      }
    }
    if (bestNx !== -1) return { nx: bestNx, nz: bestNz };
  }
  return null;
}

function findGridPath(
  map: LevelHeightmap,
  navMask: Uint8Array,
  start: THREE.Vector3,
  end: THREE.Vector3,
): THREE.Vector3[] {
  const toNav = (wx: number, wz: number) => ({
    nx: Math.max(
      0,
      Math.min(NAV_SIZE - 1, Math.round((wx + WORLD_HALF) / (CELL_WORLD_SIZE_X * NAV_SCALE))),
    ),
    nz: Math.max(
      0,
      Math.min(NAV_SIZE - 1, Math.round((wz - WORLD_MIN_Z) / (CELL_WORLD_SIZE_Z * NAV_SCALE))),
    ),
  });

  const rawS = toNav(start.x, start.z);
  const rawG = toNav(end.x, end.z);

  const s = findNearestWalkableNav(navMask, rawS.nx, rawS.nz, 5);
  const g = findNearestWalkableNav(navMask, rawG.nx, rawG.nz, 6);
  if (!s || !g) return [];

  const startIdx = s.nz * NAV_SIZE + s.nx;
  const goalIdx = g.nz * NAV_SIZE + g.nx;
  if (startIdx === goalIdx) return [end.clone()];

  const total = NAV_SIZE * NAV_SIZE;
  const gScore = new Float32Array(total);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);

  const heapNodes: number[] = [];
  const heapF: number[] = [];

  const pushHeap = (node: number, f: number) => {
    let i = heapNodes.length;
    heapNodes.push(node);
    heapF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapNodes[i] = heapNodes[p];
      heapF[i] = heapF[p];
      i = p;
    }
    heapNodes[i] = node;
    heapF[i] = f;
  };

  const popHeap = (): number => {
    const top = heapNodes[0];
    const lastNode = heapNodes.pop()!;
    const lastF = heapF.pop()!;
    if (heapNodes.length > 0) {
      let i = 0;
      const n = heapNodes.length;
      while (true) {
        let smallest = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && heapF[l] < heapF[smallest]) smallest = l;
        if (r < n && heapF[r] < heapF[smallest]) smallest = r;
        if (smallest === i) break;
        heapNodes[i] = heapNodes[smallest];
        heapF[i] = heapF[smallest];
        i = smallest;
      }
      heapNodes[i] = lastNode;
      heapF[i] = lastF;
    }
    return top;
  };

  const heuristic = (nx: number, nz: number) => Math.hypot(nx - g.nx, nz - g.nz);

  gScore[startIdx] = 0;
  pushHeap(startIdx, heuristic(s.nx, s.nz));

  const dirs = [
    [-1, 0, 1],
    [1, 0, 1],
    [0, -1, 1],
    [0, 1, 1],
    [-1, -1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [1, 1, 1.414],
  ];

  let found = false;
  let expanded = 0;
  const maxExpand = 14000;

  while (heapNodes.length > 0 && expanded < maxExpand) {
    const cur = popHeap();
    if (cur === goalIdx) {
      found = true;
      break;
    }
    if (closed[cur]) continue;
    closed[cur] = 1;
    expanded++;

    const cx = cur % NAV_SIZE;
    const cz = (cur - cx) / NAV_SIZE;
    const curY = map.words[cz * NAV_SCALE * GRID_SIZE + cx * NAV_SCALE] * map.heightScale;

    for (const [dx, dz, cost] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= NAV_SIZE || nz >= NAV_SIZE) continue;
      const nextIdx = nz * NAV_SIZE + nx;
      const maskVal = navMask[nextIdx];
      if (closed[nextIdx] || maskVal === 0) continue;

      if (dx !== 0 && dz !== 0) {
        if (navMask[cz * NAV_SIZE + nx] === 0 || navMask[nz * NAV_SIZE + cx] === 0) {
          continue;
        }
      }

      const nextY = map.words[nz * NAV_SCALE * GRID_SIZE + nx * NAV_SCALE] * map.heightScale;
      const stepDeltaY = Math.abs(nextY - curY);
      // Reject abrupt cliff/volcano/fissure edges
      if (stepDeltaY > 0.62) continue;

      // Quadratic steepness cost + soft edge-clearance cost so units curve smoothly around deformations
      const slopePenalty = stepDeltaY * 0.45 + stepDeltaY * stepDeltaY * 0.72;
      const edgeBufferPenalty = maskVal === 2 ? 0.58 : 0;
      const tentative = gScore[cur] + cost + slopePenalty + edgeBufferPenalty;
      if (tentative < gScore[nextIdx]) {
        cameFrom[nextIdx] = cur;
        gScore[nextIdx] = tentative;
        pushHeap(nextIdx, tentative + heuristic(nx, nz));
      }
    }
  }

  if (!found) return [];

  const rawPoints: THREE.Vector3[] = [];
  let cur = goalIdx;
  while (cur !== -1 && cur !== startIdx) {
    const cx = cur % NAV_SIZE;
    const cz = (cur - cx) / NAV_SIZE;
    const { x, z } = gridToWorld(cx * NAV_SCALE, cz * NAV_SCALE);
    const sample = sampleHeightmapAt(map, x, z);
    rawPoints.push(new THREE.Vector3(x, sample ? sample.y : 0, z));
    cur = cameFrom[cur];
  }
  rawPoints.reverse();
  if (rawPoints.length > 0) {
    const endSample = sampleHeightmapAt(map, end.x, end.z);
    if (endSample && endSample.walkable) {
      rawPoints[rawPoints.length - 1].copy(end);
    }
  } else {
    rawPoints.push(end.clone());
  }

  return rawPoints;
}

export function createTerrainSystem(
  maxAnisotropy: number,
  initialMap?: LevelHeightmap,
): TerrainSystem {
  const group = new THREE.Group();

  let currentMap = initialMap ?? createDefaultLevelHeightmap('levl2001.dat');
  let navMask = buildNavMask(currentMap);

  const detailTex = createGrassTexture('meadow', maxAnisotropy);
  detailTex.repeat.set(1, 1);

  const terrainGeo = createHeightfieldGeometry();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: detailTex,
    color: 0xffffff,
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Conforming 256x256 tactical grid overlay
  const gridGeo = createConformingGridGeometry();
  const gridMat = new THREE.LineBasicMaterial({
    color: 0xf0f7e6,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const gridMesh = new THREE.LineSegments(gridGeo, gridMat);
  gridMesh.frustumCulled = false;
  gridMesh.visible = false;
  group.add(gridMesh);

  // Floating sky-island hanging rocky underside crust
  const undersideGeo = new THREE.BufferGeometry();
  const undersideMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const undersideMesh = new THREE.Mesh(undersideGeo, undersideMat);
  undersideMesh.castShadow = false;
  undersideMesh.receiveShadow = false;
  undersideMesh.frustumCulled = false;
  group.add(undersideMesh);

  // Waterfalls cascading off the outer ends of the floating sky island
  const waterTex = createWaterTexture(maxAnisotropy);
  waterTex.repeat.set(1.5, 3.2);
  const waterfallMat = new THREE.MeshBasicMaterial({
    map: waterTex,
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xbef2ff,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterfallGroup = new THREE.Group();
  waterfallGroup.name = 'FloatingIslandWaterfalls';
  group.add(waterfallGroup);

  const syncAllTerrainVisuals = (rebuildWaterfalls = false) => {
    syncGeometryFromLevelMap(
      terrainGeo,
      gridGeo,
      currentMap,
      undersideGeo,
      rebuildWaterfalls ? waterfallGroup : undefined,
      rebuildWaterfalls ? waterfallMat : undefined,
      rebuildWaterfalls ? mistMat : undefined,
    );
  };

  syncAllTerrainVisuals(true);

  // Hidden placeholder waterMesh (ocean removed — floating sky realm with edge waterfalls only)
  const waterGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshBasicMaterial({
    color: 0x1d4e6b,
    visible: false,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.visible = false;
  waterMesh.position.set(0, currentMap.waterY, -WORLD_NORTH_SHIFT);
  group.add(waterMesh);

  // Floating sky-realm cloud sea, 3D drifting clouds & distant floating sky monoliths below
  const skyAbyss = createSkyAbyssBackdrop(currentMap.waterY);
  group.add(skyAbyss.group);

  const findNearestWalkableSpawn = (prefX: number, prefZ: number) => {
    const first = sampleHeightmapAt(currentMap, prefX, prefZ);
    if (first && first.walkable) return { spawnX: prefX, spawnZ: prefZ };

    for (let r = 1; r < 120; r += 2) {
      for (let a = 0; a < 24; a++) {
        const theta = (a / 24) * Math.PI * 2;
        const tx = prefX + Math.cos(theta) * r * 0.5;
        const tz = prefZ + Math.sin(theta) * r * 0.5;
        const s = sampleHeightmapAt(currentMap, tx, tz);
        if (s && s.walkable) return { spawnX: tx, spawnZ: tz };
      }
    }
    return { spawnX: 0, spawnZ: 0 };
  };

  const hasWalkableLand = (): boolean => {
    const tmpNorm = new THREE.Vector3();
    for (let gz = 4; gz < GRID_SIZE - 4; gz += 4) {
      for (let gx = 4; gx < GRID_SIZE - 4; gx += 4) {
        const { x, z } = gridToWorld(gx, gz);
        const s = sampleHeightmapAt(currentMap, x, z, tmpNorm);
        if (s && s.walkable) return true;
      }
    }
    return false;
  };

  const MIN_TERRAFORM_WORD = 20;
  const MAX_TERRAFORM_WORD = 900;
  const smoothScratch = new Float32Array(GRID_POINTS);

  const applyTerraformBrush = (params: TerraformBrushParams): boolean => {
    const { worldX, worldZ, radius, strength, tool, targetWord, dt } = params;
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const gridRadiusX = Math.max(1.5, radius / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(1.5, radius / CELL_WORLD_SIZE_Z);
    const effectiveRadius = Math.max(radius, Math.max(CELL_WORLD_SIZE_X, CELL_WORLD_SIZE_Z) * 1.5);

    const minGx = Math.max(1, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 2, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(1, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 2, Math.ceil(centerGz + gridRadiusZ));

    if (minGx > maxGx || minGz > maxGz) return false;

    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const stepDt = Math.min(0.08, Math.max(0.012, dt));

    if (tool === 'smooth') {
      for (let gz = minGz - 1; gz <= maxGz + 1; gz++) {
        for (let gx = minGx - 1; gx <= maxGx + 1; gx++) {
          const idx = gz * GRID_SIZE + gx;
          smoothScratch[idx] = words[idx];
        }
      }
    }

    let modified = false;
    const goalWord = THREE.MathUtils.clamp(
      Math.round(targetWord ?? 240),
      MIN_TERRAFORM_WORD,
      MAX_TERRAFORM_WORD,
    );

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        let next = cur;

        if (tool === 'plane') {
          const sqDist = Math.max(Math.abs(dxWorld), Math.abs(dzWorld));
          if (sqDist > effectiveRadius) continue;
          const sqNorm = sqDist / effectiveRadius;
          const blend = Math.min(1, 14.0 * strength * stepDt);

          if (sqNorm <= 0.78) {
            // Completely flat square top rising/leveling cleanly to goalWord
            next = cur + (goalWord - cur) * blend;
            if (Math.abs(goalWord - next) < 2.2) {
              next = goalWord;
            }
          } else {
            // Smooth coastal slope ramp around the flat plane perimeter without carving existing planes
            const edgeT = (sqNorm - 0.78) / 0.22;
            const bank = 0.5 * (1 + Math.cos(edgeT * Math.PI));
            const rampTarget =
              MIN_TERRAFORM_WORD + bank * (goalWord - MIN_TERRAFORM_WORD);
            if (cur < rampTarget) {
              next = cur + (rampTarget - cur) * blend;
              if (Math.abs(rampTarget - next) < 1.5) {
                next = rampTarget;
              }
            }
          }
        } else {
          const dist = Math.hypot(dxWorld, dzWorld);
          if (dist > effectiveRadius) continue;

          const norm = dist / effectiveRadius;
          // Smooth cosine falloff (crisp flat core for Flatten, soft bell for Raise/Lower/Smooth)
          const falloff =
            tool === 'flatten'
              ? norm < 0.62
                ? 1
                : 0.5 * (1 + Math.cos(((norm - 0.62) / 0.38) * Math.PI))
              : 0.5 * (1 + Math.cos(norm * Math.PI));

          if (tool === 'raise') {
            next = cur + 280 * strength * falloff * stepDt;
          } else if (tool === 'lower') {
            next = cur - 280 * strength * falloff * stepDt;
          } else if (tool === 'flatten') {
            const blend = Math.min(1, 9.5 * strength * falloff * stepDt);
            next = cur + (goalWord - cur) * blend;
            if (Math.abs(goalWord - next) < 1.2 && falloff > 0.85) {
              next = goalWord;
            }
          } else if (tool === 'smooth') {
            const avg =
              (smoothScratch[idx] * 2 +
                smoothScratch[idx - 1] +
                smoothScratch[idx + 1] +
                smoothScratch[idx - GRID_SIZE] +
                smoothScratch[idx + GRID_SIZE] +
                smoothScratch[idx - GRID_SIZE - 1] * 0.5 +
                smoothScratch[idx - GRID_SIZE + 1] * 0.5 +
                smoothScratch[idx + GRID_SIZE - 1] * 0.5 +
                smoothScratch[idx + GRID_SIZE + 1] * 0.5) /
              8;
            const blend = Math.min(1, 10.0 * strength * falloff * stepDt);
            next = cur + (avg - cur) * blend;
          }
        }

        const clamped = Math.max(
          MIN_TERRAFORM_WORD,
          Math.min(MAX_TERRAFORM_WORD, Math.round(next)),
        );
        if (clamped !== cur) {
          words[idx] = clamped;
          view.setUint16(idx * 2, clamped, true);
          modified = true;
        }
      }
    }

    if (!modified) return false;

    currentMap.isDefaultSixPlane = false;
    let maxW = currentMap.seaLevelWord + 120;
    for (let i = 0; i < GRID_POINTS; i++) {
      if (words[i] > maxW) maxW = words[i];
    }
    currentMap.maxWord = maxW;
    syncAllTerrainVisuals(false);
    return true;
  };

  /**
   * Raises a natural, walkable Populous-style earthen Landbridge causeway from
   * (fromX, fromZ) to (toX, toZ), bridging water straits or ramping up cliffs
   * and immediately rebuilding terrain geometry and A* navigation walkability.
   */
  const castLandbridge = (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): { modified: boolean; bridgePoints: THREE.Vector3[] } => {
    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);

    const dxTotal = toX - fromX;
    const dzTotal = toZ - fromZ;
    const rawDist = Math.hypot(dxTotal, dzTotal);
    const maxSpan = 34.0;
    const scale = rawDist > maxSpan ? maxSpan / rawDist : 1;
    const endX = fromX + dxTotal * scale;
    const endZ = fromZ + dzTotal * scale;

    const startSample = sampleHeightmapAt(currentMap, fromX, fromZ);
    const endSample = sampleHeightmapAt(currentMap, endX, endZ);
    const dryThreshold = currentMap.seaLevelWord + 14;
    const minShoreWord = currentMap.seaLevelWord + 24;
    const minWaterBridgeWord = currentMap.seaLevelWord + 115;

    const startIsDry = Boolean(startSample && startSample.word > dryThreshold);
    const endIsDry = Boolean(endSample && endSample.word > dryThreshold);

    // Populous: The Beginning point-to-point Landbridge:
    // - High -> across low/water -> High: raises the low gap right back up to connect both high points.
    // - High -> Low (or Low -> High): grades a smooth walkable earthen ramp/slope between the two elevations.
    // - Land -> Water: extends a flat walkable causeway out over the sea at the caster's elevation.
    const startWord = startIsDry
      ? Math.max(minShoreWord, Math.min(MAX_TERRAFORM_WORD, startSample!.word))
      : minWaterBridgeWord;
    const endWord = endIsDry
      ? Math.max(minShoreWord, Math.min(MAX_TERRAFORM_WORD, endSample!.word))
      : Math.max(minWaterBridgeWord, startWord);

    const coreHalfW = 3.8; // Flat buildable & walkable causeway/ramp width
    const outerHalfW = 7.4; // Smooth sloped banks & hillside blend
    const pad = outerHalfW + 1.5;

    const minWorldX = Math.min(fromX, endX) - pad;
    const maxWorldX = Math.max(fromX, endX) + pad;
    const minWorldZ = Math.min(fromZ, endZ) - pad;
    const maxWorldZ = Math.max(fromZ, endZ) + pad;

    const minGx = Math.max(
      1,
      Math.floor((minWorldX + WORLD_HALF) / CELL_WORLD_SIZE_X),
    );
    const maxGx = Math.min(
      GRID_SIZE - 2,
      Math.ceil((maxWorldX + WORLD_HALF) / CELL_WORLD_SIZE_X),
    );
    const minGz = Math.max(
      1,
      Math.floor((minWorldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z),
    );
    const maxGz = Math.min(
      GRID_SIZE - 2,
      Math.ceil((maxWorldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z),
    );

    const segDx = endX - fromX;
    const segDz = endZ - fromZ;
    const segLenSq = Math.max(0.0001, segDx * segDx + segDz * segDz);

    let modified = false;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const wz = WORLD_MIN_Z + gz * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const wx = -WORLD_HALF + gx * CELL_WORLD_SIZE_X;

        // Closest point projection along bridge segment [0..1]
        const rawT = ((wx - fromX) * segDx + (wz - fromZ) * segDz) / segLenSq;
        const t = Math.max(0, Math.min(1, rawT));
        const projX = fromX + segDx * t;
        const projZ = fromZ + segDz * t;
        const dist = Math.hypot(wx - projX, wz - projZ);
        if (dist > outerHalfW) continue;

        const deckWord = startWord + (endWord - startWord) * t;
        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];

        const bank =
          dist <= coreHalfW
            ? 1.0
            : 0.5 *
              (1 +
                Math.cos(
                  ((dist - coreHalfW) / (outerHalfW - coreHalfW)) * Math.PI,
                ));

        // Smoothly raise valleys/water UP to deckWord AND grade cliff lips DOWN to deckWord
        // so high-to-low casts carve a clean walkable slope while high-to-high casts bridge the gap.
        const blended = cur + bank * (deckWord - cur);
        const nextWord = Math.max(
          MIN_TERRAFORM_WORD,
          Math.min(MAX_TERRAFORM_WORD, Math.round(blended)),
        );
        if (nextWord !== cur) {
          words[idx] = nextWord;
          view.setUint16(idx * 2, nextWord, true);
          modified = true;
        }
      }
    }

    if (modified) {
      currentMap.isDefaultSixPlane = false;
      let maxW = currentMap.seaLevelWord + 120;
      for (let i = 0; i < GRID_POINTS; i++) {
        if (words[i] > maxW) maxW = words[i];
      }
      currentMap.maxWord = maxW;
      syncAllTerrainVisuals(false);
      navMask = buildNavMask(currentMap);
      const wAny = window as unknown as {
        __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
        __onTerrainDeform?: (info: { kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano'; x: number; z: number; radius: number }) => void;
      };
      wAny.__planetBridge?.syncTerrainRegion?.(
        minWorldX - 2,
        maxWorldX + 2,
        minWorldZ - 2,
        maxWorldZ + 2,
      );
      wAny.__onTerrainDeform?.({
        kind: 'landbridge',
        x: (fromX + endX) * 0.5,
        z: (fromZ + endZ) * 0.5,
        radius: Math.max(outerHalfW, Math.hypot(segDx, segDz) * 0.5),
      });
    }

    // Return evenly spaced points along the newly raised causeway for earth-magic VFX
    const bridgePoints: THREE.Vector3[] = [];
    const spanLen = Math.hypot(segDx, segDz);
    const vfxSteps = Math.max(3, Math.min(8, Math.ceil(spanLen / 2.2)));
    for (let i = 1; i <= vfxSteps; i++) {
      const frac = i / vfxSteps;
      const px = fromX + segDx * frac;
      const pz = fromZ + segDz * frac;
      const s = sampleHeightmapAt(currentMap, px, pz);
      bridgePoints.push(
        new THREE.Vector3(
          px,
          s ? Math.max(s.y, currentMap.waterY + 0.1) : currentMap.waterY + 0.4,
          pz,
        ),
      );
    }

    return { modified, bridgePoints };
  };

  /**
   * Populous Flatten ("Tusa!") spell:
   * - Levels uneven hills & slopes into flat buildable ground.
   * - Casting on low coastal sand or shallow shoreline water pulls surrounding
   *   vertices upward above sea level to create new flat, buildable ground.
   */
  const castFlatten = (
    worldX: number,
    worldZ: number,
    radius = 7.2,
  ): { modified: boolean; raisedShore: boolean; bridgeCollapsed: boolean } => {
    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerSample = sampleHeightmapAt(currentMap, worldX, worldZ);
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const outerRadius = radius + 2.6;
    const gridRadiusX = Math.max(2, outerRadius / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(2, outerRadius / CELL_WORLD_SIZE_Z);

    const minGx = Math.max(2, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 3, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(2, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 3, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) {
      return { modified: false, raisedShore: false, bridgeCollapsed: false };
    }

    // Check if there is dry land / shallow shoreline nearby so Flatten can pull coastal land up
    const dryFloorWord = currentMap.seaLevelWord + 52;
    let nearbyDryCount = 0;
    let nearbyDryWordSum = 0;
    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        if (Math.hypot(dxWorld, dzWorld) > outerRadius) continue;
        const w = words[gz * GRID_SIZE + gx];
        if (w > currentMap.seaLevelWord + 8) {
          nearbyDryCount++;
          nearbyDryWordSum += w;
        }
      }
    }

    if (nearbyDryCount === 0) {
      // Open deep abyss far from any coastline
      return { modified: false, raisedShore: false, bridgeCollapsed: false };
    }

    const avgDryWord = nearbyDryWordSum / nearbyDryCount;
    const centerIsDry = Boolean(
      centerSample && centerSample.word > currentMap.seaLevelWord + 8,
    );

    // Counter-Sculpting Bridge Collapse detection:
    // If center is dry land flanked by water around >= 35% of its perimeter ring
    // (a narrow causeway / landbridge), Flatten collapses the bridge into the sea!
    let bridgeCollapsed = false;
    if (centerIsDry) {
      const ringSamples = 16;
      const ringDist = radius * 0.96;
      let waterHits = 0;
      for (let k = 0; k < ringSamples; k++) {
        const ang = (k / ringSamples) * Math.PI * 2;
        const rs = sampleHeightmapAt(
          currentMap,
          worldX + Math.cos(ang) * ringDist,
          worldZ + Math.sin(ang) * ringDist,
        );
        if (!rs || rs.word <= currentMap.seaLevelWord + 12) {
          waterHits++;
        }
      }
      if (waterHits >= Math.ceil(ringSamples * 0.35)) {
        bridgeCollapsed = true;
      }
    }

    const targetWord = bridgeCollapsed
      ? Math.max(16, currentMap.seaLevelWord - 22)
      : THREE.MathUtils.clamp(
          Math.round(
            centerIsDry
              ? Math.max(dryFloorWord, centerSample!.word * 0.72 + avgDryWord * 0.28)
              : Math.max(dryFloorWord, avgDryWord * 0.85),
          ),
          dryFloorWord,
          MAX_TERRAFORM_WORD,
        );

    let modified = false;
    let raisedShore = false;
    const coreRadius = radius * (bridgeCollapsed ? 0.82 : 0.76);

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const dist = Math.hypot(dxWorld, dzWorld);
        if (dist > outerRadius) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        const blend =
          dist <= coreRadius
            ? 0.99
            : 0.5 * (1 + Math.cos(((dist - coreRadius) / (outerRadius - coreRadius)) * Math.PI));

        const next = THREE.MathUtils.clamp(
          Math.round(cur + (targetWord - cur) * blend),
          MIN_TERRAFORM_WORD,
          MAX_TERRAFORM_WORD,
        );
        if (next !== cur) {
          if (!bridgeCollapsed && cur <= currentMap.seaLevelWord + 10 && next > currentMap.seaLevelWord + 12) {
            raisedShore = true;
          }
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    if (modified) {
      currentMap.isDefaultSixPlane = false;
      let maxW = currentMap.seaLevelWord + 120;
      for (let i = 0; i < GRID_POINTS; i++) {
        if (words[i] > maxW) maxW = words[i];
      }
      currentMap.maxWord = maxW;
      syncAllTerrainVisuals(false);
      navMask = buildNavMask(currentMap);
      const wAny = window as unknown as {
        __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
        __onTerrainDeform?: (info: { kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano'; x: number; z: number; radius: number }) => void;
      };
      wAny.__planetBridge?.syncTerrainRegion?.(
        worldX - outerRadius - 2,
        worldX + outerRadius + 2,
        worldZ - outerRadius - 2,
        worldZ + outerRadius + 2,
      );
      wAny.__onTerrainDeform?.({
        kind: 'flatten',
        x: worldX,
        z: worldZ,
        radius,
      });
    }

    return { modified, raisedShore, bridgeCollapsed: bridgeCollapsed && modified };
  };

  /**
   * Authentic Populous Erode ("Kwa-sa!") gradual weathering pulse:
   * Invoked incrementally over 5 seconds so land sinks unevenly rather than
   * popping an instant sinkhole:
   * - Roughens & lowers high ground unevenly to crack and collapse building foundations
   * - Gradually slumps steep cliffs/ravines into walkable passes
   * - Washes low coastal land & narrow landbridges below sea level over time
   * - Compounds deformation when cast after Earthquake (comboMult > 1)
   */
  const castErode = (
    worldX: number,
    worldZ: number,
    radius = 7.8,
    options?: {
      stepStrength?: number;
      pulseIndex?: number;
      seed?: number;
      comboMult?: number;
    },
  ): {
    modified: boolean;
    sunkToWater: boolean;
    trenchDropped: boolean;
    submergedPoints: Array<{ x: number; z: number }>;
  } => {
    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const gridRadiusX = Math.max(2, radius / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(2, radius / CELL_WORLD_SIZE_Z);

    const minGx = Math.max(2, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 3, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(2, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 3, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) {
      return {
        modified: false,
        sunkToWater: false,
        trenchDropped: false,
        submergedPoints: [],
      };
    }

    const stepStrength = THREE.MathUtils.clamp(
      options?.stepStrength ?? 0.12,
      0.04,
      0.45,
    );
    const pulseIndex = options?.pulseIndex ?? 0;
    const seed = options?.seed ?? 1.37;
    const comboMult = THREE.MathUtils.clamp(options?.comboMult ?? 1.0, 1.0, 1.8);

    // Snapshot region heights before this weathering tick so cliff-slumping is symmetric & clean
    const spanX = maxGx - minGx + 3;
    const spanZ = maxGz - minGz + 3;
    const snap = new Uint16Array(spanX * spanZ);
    const snapAt = (gx: number, gz: number) =>
      snap[(gz - (minGz - 1)) * spanX + (gx - (minGx - 1))];
    for (let gz = minGz - 1; gz <= maxGz + 1; gz++) {
      for (let gx = minGx - 1; gx <= maxGx + 1; gx++) {
        snap[(gz - (minGz - 1)) * spanX + (gx - (minGx - 1))] =
          words[gz * GRID_SIZE + gx];
      }
    }

    const seaW = currentMap.seaLevelWord;
    const minFloor = Math.max(18, seaW - 22);
    let modified = false;
    let sunkToWater = false;
    let trenchDropped = false;
    const submergedPoints: Array<{ x: number; z: number }> = [];

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const dist = Math.hypot(dxWorld, dzWorld);
        if (dist > radius) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = snapAt(gx, gz);
        if (cur <= minFloor) continue;

        const norm = dist / radius;
        const falloff = 0.5 * (1 + Math.cos(norm * Math.PI));

        // Multi-frequency uneven weathering noise so terrain crumbles irregularly instead of a smooth pit
        const n1 = Math.sin(gx * 0.85 + gz * 0.43 + seed * 3.1 + pulseIndex * 0.55);
        const n2 = Math.cos(gx * 0.41 - gz * 0.92 + seed * 5.7 - pulseIndex * 0.35);
        const n3 = Math.sin((gx + gz) * 1.25 + seed * 1.9);
        const unevenFactor = THREE.MathUtils.clamp(
          0.88 + 0.38 * n1 + 0.24 * n2 + 0.16 * n3,
          0.32,
          1.58,
        );

        // Neighbor profile for steep cliff softening & coastal wave undercutting
        const nL = snapAt(gx - 1, gz);
        const nR = snapAt(gx + 1, gz);
        const nU = snapAt(gx, gz - 1);
        const nD = snapAt(gx, gz + 1);
        const avgNeighbor = (nL + nR + nU + nD) * 0.25;
        const minNeighbor = Math.min(nL, nR, nU, nD);

        // Gradual base sink (~210 words cumulative over 10 ticks at center, uneven across tiles)
        let dropWord = 215 * stepStrength * Math.pow(falloff, 0.82) * unevenFactor * comboMult;

        // Steep cliff & ravine weathering: high edges slump faster toward lower ground to open walkable paths
        const cliffRelief = cur - minNeighbor;
        if (cliffRelief >= 38 && cur > avgNeighbor) {
          dropWord += (cur - avgNeighbor) * 0.36 * falloff * (0.65 + stepStrength * 3.2);
        }

        // Low coastal shelf & narrow landbridge washing: water-adjacent edges steadily undercut into the sea
        if (cur <= seaW + 145 && minNeighbor <= seaW + 14) {
          dropWord += (12 + 10 * falloff) * comboMult * (stepStrength / 0.12);
        }

        const roundedDrop = Math.max(1, Math.round(dropWord));
        const next = Math.max(minFloor, cur - roundedDrop);
        if (next !== cur) {
          if (cur > seaW + 4 && next <= seaW - 1) {
            sunkToWater = true;
            trenchDropped = true;
            if (submergedPoints.length < 6) {
              submergedPoints.push({
                x: gx * CELL_WORLD_SIZE_X - WORLD_HALF,
                z: gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z,
              });
            }
          } else if (cur - next >= 22) {
            trenchDropped = true;
          }
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    if (modified) {
      currentMap.isDefaultSixPlane = false;
      let maxW = currentMap.seaLevelWord + 120;
      for (let i = 0; i < GRID_POINTS; i++) {
        if (words[i] > maxW) maxW = words[i];
      }
      currentMap.maxWord = maxW;
      syncAllTerrainVisuals(false);
      navMask = buildNavMask(currentMap);
      const wAny = window as unknown as {
        __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
        __onTerrainDeform?: (info: { kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano'; x: number; z: number; radius: number }) => void;
      };
      wAny.__planetBridge?.syncTerrainRegion?.(
        worldX - radius - 2,
        worldX + radius + 2,
        worldZ - radius - 2,
        worldZ + radius + 2,
      );
      wAny.__onTerrainDeform?.({
        kind: 'erode',
        x: worldX,
        z: worldZ,
        radius,
      });
    }

    return { modified, sunkToWater, trenchDropped, submergedPoints };
  };

  /**
   * Authentic Populous Earthquake deformation:
   * - Only affects land (does nothing on open ocean).
   * - On high land: carves a deep jagged dent/fissure making traversal difficult and breaking huts.
   * - On low land: sinks craters below sea level to create water openings that drown units & submerge buildings.
   */
  const applyEarthquakeDeform = (
    worldX: number,
    worldZ: number,
    radius: number,
    orientation: 'horizontal' | 'vertical' = 'horizontal',
    intensityScale = 1.0,
    reachScale = 1.0,
  ): boolean => {
    const centerSample = sampleHeightmapAt(currentMap, worldX, worldZ);
    if (!centerSample || centerSample.word <= currentMap.seaLevelWord + 14) {
      return false;
    }

    const clampedIntensity = THREE.MathUtils.clamp(intensityScale, 0.15, 1.0);
    const clampedReach = THREE.MathUtils.clamp(reachScale, 0.25, 1.0);

    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;

    // Controlled dramatic seismic fault footprint along Horizontal (X) or Vertical (Z) axis
    const halfAlong = Math.max(radius * 1.35, 10.2) * clampedReach;
    const halfAcross = Math.max(4.8, radius * 0.72) * (0.65 + 0.35 * clampedReach);
    const extentX = orientation === 'horizontal' ? halfAlong : halfAcross;
    const extentZ = orientation === 'horizontal' ? halfAcross : halfAlong;
    const gridRadiusX = Math.max(3, extentX / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(3, extentZ / CELL_WORLD_SIZE_Z);

    const minGx = Math.max(2, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 3, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(2, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 3, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) return false;

    // Keep Earthquake dips strictly above sea level so they carve a moderate recessed
    // trough (blocking buildings until smoothed with Landbridge/Flatten) without punching to water.
    const minWord = currentMap.seaLevelWord + 32;
    const seedPhase = worldX * 0.13 + worldZ * 0.17;
    let modified = false;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const along = orientation === 'horizontal' ? dxWorld : dzWorld;
        const rawAcross = orientation === 'horizontal' ? dzWorld : dxWorld;
        // Winding subtle fault line offset along the axis
        const meander =
          Math.sin(along * 0.24 + seedPhase) * 0.95 +
          Math.cos(along * 0.57 - seedPhase * 0.7) * 0.42;
        const across = rawAcross - meander;
        const normAlong = Math.abs(along) / halfAlong;
        const normAcross = Math.abs(across) / halfAcross;
        // Rounded fault envelope
        const metric = Math.hypot(normAlong * 0.9, normAcross);
        if (metric > 1.0) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        if (cur <= currentMap.seaLevelWord + 16) continue;

        const alongTaper = Math.max(0, 1 - normAlong * normAlong);
        const outerFade = 0.5 * (1 + Math.cos(metric * Math.PI));
        const sharpNoise =
          Math.sin(dxWorld * 0.72 + dzWorld * 0.92 + seedPhase) * 0.45 +
          Math.cos(dxWorld * 1.25 - dzWorld * 0.85) * 0.35 +
          Math.sin((along - across) * 0.52) * 0.2;

        let deltaWord = 0;
        if (normAcross < 0.52) {
          // Moderate recessed dip / grassy trough that disrupts flat building plots
          const coreT = 1 - normAcross / 0.52;
          const smoothBowl = coreT * coreT * (3 - 2 * coreT);
          const depthPull = -52;
          deltaWord = Math.round(
            (depthPull * (0.35 + 0.65 * smoothBowl) + sharpNoise * 12) *
              Math.pow(alongTaper, 0.65) *
              clampedIntensity,
          );
        } else {
          // Gentle rolled earthen lip around the dip
          const rimT = (normAcross - 0.52) / 0.48;
          const ridgeCrest = Math.sin(rimT * Math.PI);
          const subtleBump = sharpNoise * 14;
          const uplift = ridgeCrest * 18 * alongTaper;
          deltaWord = Math.round(
            (uplift + subtleBump) * Math.sqrt(outerFade) * clampedIntensity,
          );
        }

        const next = THREE.MathUtils.clamp(
          cur + deltaWord,
          minWord,
          MAX_TERRAFORM_WORD,
        );
        if (next !== cur) {
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    if (!modified) return false;

    currentMap.isDefaultSixPlane = false;
    let maxW = currentMap.seaLevelWord + 120;
    for (let i = 0; i < GRID_POINTS; i++) {
      if (words[i] > maxW) maxW = words[i];
    }
    currentMap.maxWord = maxW;
    syncAllTerrainVisuals(false);
    navMask = buildNavMask(currentMap);
    const wAny = window as unknown as {
      __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
      __onTerrainDeform?: (info: { kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano'; x: number; z: number; radius: number }) => void;
    };
    wAny.__planetBridge?.syncTerrainRegion?.(
      worldX - extentX - 2,
      worldX + extentX + 2,
      worldZ - extentZ - 2,
      worldZ + extentZ + 2,
    );
    wAny.__onTerrainDeform?.({
      kind: 'earthquake',
      x: worldX,
      z: worldZ,
      radius: Math.max(extentX, extentZ),
    });
    return true;
  };

  /**
   * Localized volcanic Firestorm crater deformation:
   * Leaves only a light, shallow impact dimple on dry land without carving
   * deep pits or exposing water; the main lingering threat is the 15s burning ground.
   */
  const applyFirestormCrater = (
    worldX: number,
    worldZ: number,
    radius: number,
  ): boolean => {
    const centerSample = sampleHeightmapAt(currentMap, worldX, worldZ);
    if (!centerSample || centerSample.word <= currentMap.seaLevelWord + 24) {
      return false;
    }

    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const gridRadiusX = Math.max(1.4, radius / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(1.4, radius / CELL_WORLD_SIZE_Z);

    const minGx = Math.max(2, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 3, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(2, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 3, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) return false;

    // Keep Comet Fireball dents shallow and well above sea level even under repeated barrage hits
    const minWord = Math.max(40, currentMap.seaLevelWord + 40);
    // Prevent stacked barrage meteors from digging more than ~24 words below surrounding ground
    const softFloorWord = Math.max(minWord, centerSample.word - 14);
    let modified = false;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const dist = Math.hypot(dxWorld, dzWorld);
        if (dist > radius) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        if (cur <= currentMap.seaLevelWord + 22) continue;

        const norm = dist / radius;
        // Subtle shallow dent at center with minimal outer lip
        let deltaWord = 0;
        if (norm < 0.68) {
          const bowl = Math.cos((norm / 0.68) * (Math.PI / 2));
          deltaWord = -Math.round(9 * bowl * bowl);
        } else {
          const rimT = (norm - 0.68) / 0.32;
          const rim = Math.sin(rimT * Math.PI);
          deltaWord = Math.round(2 * rim);
        }

        const next = THREE.MathUtils.clamp(
          cur + deltaWord,
          deltaWord < 0 ? Math.min(cur, softFloorWord) : minWord,
          MAX_TERRAFORM_WORD,
        );
        if (next !== cur) {
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    if (!modified) return false;

    currentMap.isDefaultSixPlane = false;
    let maxW = currentMap.seaLevelWord + 120;
    for (let i = 0; i < GRID_POINTS; i++) {
      if (words[i] > maxW) maxW = words[i];
    }
    currentMap.maxWord = maxW;
    syncAllTerrainVisuals(false);
    navMask = buildNavMask(currentMap);
    const wAny = window as unknown as {
      __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
      __onTerrainDeform?: (info: { kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano'; x: number; z: number; radius: number }) => void;
    };
    wAny.__planetBridge?.syncTerrainRegion?.(
      worldX - radius - 2,
      worldX + radius + 2,
      worldZ - radius - 2,
      worldZ + radius + 2,
    );
    wAny.__onTerrainDeform?.({
      kind: 'firestorm',
      x: worldX,
      z: worldZ,
      radius,
    });
    return true;
  };

  /**
   * Authentic Populous Volcano eruption deformation:
   * Raises a towering steep volcanic peak with a glowing caldera depression at the summit.
   */
  const applyVolcanoDeform = (
    worldX: number,
    worldZ: number,
    radius: number,
  ): boolean => {
    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const gridRadiusX = Math.max(3, radius / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(3, radius / CELL_WORLD_SIZE_Z);

    const minGx = Math.max(2, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 3, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(2, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 3, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) return false;

    let modified = false;
    const peakBoost = 380;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const dist = Math.hypot(dxWorld, dzWorld);
        if (dist > radius) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        const norm = dist / radius;

        // Steep conical mountain profile with a recessed crater caldera at norm < 0.28
        const cone = Math.pow(Math.max(0, 1 - norm), 1.35);
        const calderaDip =
          norm < 0.28 ? Math.cos((norm / 0.28) * (Math.PI / 2)) * 95 : 0;
        const ridgeNoise =
          Math.sin(dxWorld * 0.65 + dzWorld * 0.45) * 18 * (1 - norm);
        const deltaWord = Math.round(peakBoost * cone - calderaDip + ridgeNoise);

        const next = THREE.MathUtils.clamp(
          Math.max(cur, currentMap.seaLevelWord + 12) + Math.max(0, deltaWord),
          currentMap.seaLevelWord + 12,
          MAX_TERRAFORM_WORD,
        );
        if (next !== cur) {
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    if (!modified) return false;

    currentMap.isDefaultSixPlane = false;
    let maxW = currentMap.seaLevelWord + 120;
    for (let i = 0; i < GRID_POINTS; i++) {
      if (words[i] > maxW) maxW = words[i];
    }
    currentMap.maxWord = maxW;
    syncAllTerrainVisuals(false);
    navMask = buildNavMask(currentMap);
    const wAny = window as unknown as {
      __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
      __onTerrainDeform?: (info: { kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano'; x: number; z: number; radius: number }) => void;
    };
    wAny.__planetBridge?.syncTerrainRegion?.(
      worldX - radius - 3,
      worldX + radius + 3,
      worldZ - radius - 3,
      worldZ + radius + 3,
    );
    wAny.__onTerrainDeform?.({
      kind: 'volcano',
      x: worldX,
      z: worldZ,
      radius,
    });
    return true;
  };

  /**
   * Automatically levels the ground underneath a building footprint as Braves
   * haul wood and construct, matching the building's base height across all
   * dry elevations (including low coastal sand).
   */
  const flattenBuildingPlot = (
    worldX: number,
    worldZ: number,
    radius = 3.25,
    blendStrength = 0.96,
  ): boolean => {
    const centerSample = sampleHeightmapAt(currentMap, worldX, worldZ);
    if (!centerSample || centerSample.word <= currentMap.seaLevelWord + 8) {
      return false;
    }

    const minSafeWord = currentMap.seaLevelWord + 10;
    const targetWord = Math.max(minSafeWord, Math.round(centerSample.word));
    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerGx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const gridRadiusX = Math.max(1.5, (radius + 1.35) / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(1.5, (radius + 1.35) / CELL_WORLD_SIZE_Z);

    const minGx = Math.max(2, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 3, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(2, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 3, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) return false;

    const clampedStrength = THREE.MathUtils.clamp(blendStrength, 0.1, 1.0);
    let modified = false;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const dist = Math.hypot(dxWorld, dzWorld);
        if (dist > radius + 1.25) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        if (cur <= currentMap.seaLevelWord + 4) continue;

        const radialWeight =
          dist <= radius * 0.78
            ? 1.0
            : Math.max(0, 1 - (dist - radius * 0.78) / (radius * 0.22 + 1.25));
        const blend = radialWeight * clampedStrength;
        const next = Math.max(
          minSafeWord,
          Math.round(cur + (targetWord - cur) * Math.max(0, Math.min(1, blend))),
        );
        if (next !== cur) {
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    if (!modified) return false;
    syncAllTerrainVisuals(false);
    navMask = buildNavMask(currentMap);
    const syncPad = radius + 2.5;
    const wAny = window as unknown as {
      __planetBridge?: { syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void };
    };
    wAny.__planetBridge?.syncTerrainRegion?.(
      worldX - syncPad,
      worldX + syncPad,
      worldZ - syncPad,
      worldZ + syncPad,
    );
    return true;
  };

  /**
   * Spawn sites must never sit over water or an impassable cliff. Unlike
   * flattenBuildingPlot(), this also raises submerged cells, creating a small
   * solid plateau directly beneath the marker. The coordinates are preserved
   * so placed spawn points never drift away from the level data.
   */
  const ensureWalkableLandAt = (
    worldX: number,
    worldZ: number,
    radius = 6.5,
  ): { x: number; z: number; walkable: boolean } => {
    const x = Number.isFinite(worldX) ? worldX : 0;
    const z = Number.isFinite(worldZ) ? worldZ : 0;
    const first = sampleHeightmapAt(currentMap, x, z);
    if (first?.walkable) return { x, z, walkable: true };

    const words = currentMap.words;
    const view = new DataView(currentMap.buffer);
    const centerGx = (x + WORLD_HALF) / CELL_WORLD_SIZE_X;
    const centerGz = (z - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;
    const gridRadiusX = Math.max(2.5, (radius + 1.5) / CELL_WORLD_SIZE_X);
    const gridRadiusZ = Math.max(2.5, (radius + 1.5) / CELL_WORLD_SIZE_Z);
    const minGx = Math.max(1, Math.floor(centerGx - gridRadiusX));
    const maxGx = Math.min(GRID_SIZE - 2, Math.ceil(centerGx + gridRadiusX));
    const minGz = Math.max(1, Math.floor(centerGz - gridRadiusZ));
    const maxGz = Math.min(GRID_SIZE - 2, Math.ceil(centerGz + gridRadiusZ));
    if (minGx > maxGx || minGz > maxGz) return { x, z, walkable: false };

    const safeFloor = currentMap.seaLevelWord + 45;
    const targetWord = THREE.MathUtils.clamp(
      Math.round(Math.max(safeFloor, first?.word ?? safeFloor, MIN_TERRAFORM_WORD)),
      MIN_TERRAFORM_WORD,
      MAX_TERRAFORM_WORD,
    );
    const flatCore = radius * 0.68;
    let modified = false;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const dzWorld = (gz - centerGz) * CELL_WORLD_SIZE_Z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dxWorld = (gx - centerGx) * CELL_WORLD_SIZE_X;
        const dist = Math.hypot(dxWorld, dzWorld);
        if (dist > radius + 1.5) continue;

        const idx = gz * GRID_SIZE + gx;
        const cur = words[idx];
        let next = targetWord;
        if (dist > flatCore) {
          const t = THREE.MathUtils.clamp(
            (dist - flatCore) / (radius + 1.5 - flatCore),
            0,
            1,
          );
          const blend = 0.5 * (1 + Math.cos(t * Math.PI));
          next = Math.round(cur + (targetWord - cur) * blend);
        }
        next = THREE.MathUtils.clamp(next, MIN_TERRAFORM_WORD, MAX_TERRAFORM_WORD);
        if (next !== cur) {
          words[idx] = next;
          view.setUint16(idx * 2, next, true);
          modified = true;
        }
      }
    }

    let walkable = false;
    if (modified) {
      currentMap.maxWord = Math.max(currentMap.maxWord, targetWord);
      currentMap.isDefaultSixPlane = false;
      syncAllTerrainVisuals(false);
      navMask = buildNavMask(currentMap);
      walkable = Boolean(sampleHeightmapAt(currentMap, x, z)?.walkable);
      const syncPad = radius + 3;
      const wAny = window as unknown as {
        __planetBridge?: {
          syncTerrainRegion?: (a: number, b: number, c: number, d: number) => void;
        };
      };
      wAny.__planetBridge?.syncTerrainRegion?.(
        x - syncPad,
        x + syncPad,
        z - syncPad,
        z + syncPad,
      );
    } else {
      walkable = Boolean(first?.walkable);
    }
    return { x, z, walkable };
  };

  const commitTerraformChanges = () => {
    navMask = buildNavMask(currentMap);
  };

  const setHeightmapWords = (
    wordsSnapshot: Uint16Array,
    isDefaultSixPlane = false,
  ) => {
    const view = new DataView(currentMap.buffer);
    let maxW = 0;
    for (let i = 0; i < GRID_POINTS; i++) {
      const w = wordsSnapshot[i];
      currentMap.words[i] = w;
      view.setUint16(i * 2, w, true);
      if (w > maxW) maxW = w;
    }
    currentMap.maxWord = Math.max(maxW, currentMap.seaLevelWord + 100);
    currentMap.isDefaultSixPlane = isDefaultSixPlane;
    syncAllTerrainVisuals(false);
    navMask = buildNavMask(currentMap);
  };

  const canWalkDirect = (a: THREE.Vector3, b: THREE.Vector3): boolean => {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(4, Math.ceil(dist / 0.45));
    let prevY = a.y;
    const tmpNorm = new THREE.Vector3();
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = THREE.MathUtils.lerp(a.x, b.x, t);
      const sz = THREE.MathUtils.lerp(a.z, b.z, t);
      const sample = sampleHeightmapAt(currentMap, sx, sz, tmpNorm);
      if (!sample || !sample.walkable) return false;
      if (Math.abs(sample.y - prevY) > 0.55) return false;
      prevY = sample.y;
    }
    return true;
  };

  const smoothWaypoints = (
    start: THREE.Vector3,
    raw: THREE.Vector3[],
  ): THREE.Vector3[] => {
    if (raw.length <= 2) return raw;
    const result: THREE.Vector3[] = [];
    let anchor = start;
    let i = 0;
    while (i < raw.length) {
      let furthest = i;
      for (let j = raw.length - 1; j > i; j--) {
        if (canWalkDirect(anchor, raw[j])) {
          furthest = j;
          break;
        }
      }
      result.push(raw[furthest]);
      anchor = raw[furthest];
      i = furthest + 1;
    }
    return result;
  };

  const buildPath = (start: THREE.Vector3, end: THREE.Vector3): THREE.Vector3[] => {
    const endSample = sampleHeightmapAt(currentMap, end.x, end.z);
    if (!endSample || !endSample.walkable) return [];

    const dest = new THREE.Vector3(end.x, endSample.y, end.z);
    if (canWalkDirect(start, dest)) {
      return [dest];
    }

    const raw = findGridPath(currentMap, navMask, start, dest);
    if (raw.length === 0) return [];
    return smoothWaypoints(start, raw);
  };

  const loadLevelMap = (map: LevelHeightmap) => {
    currentMap = map;
    navMask = buildNavMask(currentMap);
    syncAllTerrainVisuals(true);
    waterMesh.position.y = currentMap.waterY;
    if (map.isDefaultSixPlane) {
      return {
        spawnX: LEVEL1_TEAM_SPAWNS.team1.x,
        spawnZ: LEVEL1_TEAM_SPAWNS.team1.z,
      };
    }
    return findNearestWalkableSpawn(0, 4);
  };

  const update = (elapsed: number) => {
    waterTex.offset.x = Math.sin(elapsed * 0.45) * 0.04;
    waterTex.offset.y = (elapsed * 0.72) % 1;
    skyAbyss.update(elapsed);
  };

  const dispose = () => {
    skyAbyss.dispose();
    waterfallMat.dispose();
    mistMat.dispose();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    detailTex.dispose();
    waterTex.dispose();
  };

  return {
    group,
    terrainMesh,
    waterMesh,
    gridMesh,
    getLevelMap: () => currentMap,
    loadLevelMap,
    applyTerraformBrush,
    castLandbridge,
    castFlatten,
    castErode,
    applyEarthquakeDeform,
    applyFirestormCrater,
    applyVolcanoDeform,
    flattenBuildingPlot,
    ensureWalkableLandAt,
    commitTerraformChanges,
    setHeightmapWords,
    hasWalkableLand,
    sampleHeight: (x: number, z: number) => sampleHeightmapAt(currentMap, x, z),
    raycastGround: (ray: THREE.Ray, outPoint: THREE.Vector3) =>
      raycastHeightmap(ray, currentMap, outPoint),
    buildPath,
    update,
    setGridVisible: (visible: boolean) => {
      gridMesh.visible = visible;
    },
    dispose,
  };
}
