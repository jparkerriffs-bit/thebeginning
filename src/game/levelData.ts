import * as THREE from 'three';
import pressuredPointRaw from './levels/pressuredPoint.json?raw';
import {
  isLevelBuildingModelId,
  LevelBuildingModelId,
} from './levelBuildingModels';
import { importTerraSpherePlanetV1 } from './terraSphereLevelAdapter';

export const FIRST_LEVEL_NAME = 'Pressured Point';

/**
 * Binary level heightmap format (levl*.dat):
 * - Grid Dimensions: 256 x 256 square grid of elevation points
 * - Data Structure: 2-byte unsigned little-endian WORD (uint16) per point
 * - Total Size: 65,536 points x 2 bytes = 131,072 bytes
 */
export const GRID_SIZE = 256;
export const GRID_POINTS = GRID_SIZE * GRID_SIZE; // 65,536
export const WORD_BYTES = 2;
export const HEIGHTMAP_BYTE_LENGTH = GRID_POINTS * WORD_BYTES; // 131,072 bytes

// World-space scale: expanded 1.35x across X and Z so playable land, plateaus,
// causeways, and coastal seas feel grander and deeper in 3D perspective.
export const WORLD_LAND_SCALE = 1.35;
export const CELL_WORLD_SIZE = 0.92;
export const WORLD_SPAN_X = (GRID_SIZE - 1) * CELL_WORLD_SIZE + 108; // 342.6
export const WORLD_SPAN_Z = (GRID_SIZE - 1) * CELL_WORLD_SIZE + 54; // 288.6
export const CELL_WORLD_SIZE_X = WORLD_SPAN_X / (GRID_SIZE - 1);
export const CELL_WORLD_SIZE_Z = WORLD_SPAN_Z / (GRID_SIZE - 1);
export const WORLD_SPAN = Math.max(WORLD_SPAN_X, WORLD_SPAN_Z);
export const WORLD_HALF = WORLD_SPAN_X / 2; // 171.3
export const WORLD_HALF_Z = WORLD_SPAN_Z / 2; // 144.3
export const WORLD_NORTH_SHIFT = 38;
export const WORLD_MIN_Z = -WORLD_HALF_Z - WORLD_NORTH_SHIFT; // -182.3 (far North)
export const WORLD_MAX_Z = WORLD_HALF_Z - WORLD_NORTH_SHIFT; // +106.3 (South)

export const DEFAULT_SEA_LEVEL_WORD = 120;

/**
 * Level 1 canonical center & four symmetric corner peninsula team spawns:
 * - Team 1 (Blue / Water Shaman): NW Peninsula
 * - Team 2 (Red Wizard):          NE Peninsula
 * - Team 3 (Yellow / Sunlight):   SE Peninsula
 * - Team 4 (Loki):                SW Peninsula
 */
export const LEVEL1_CENTER_X = 0;
export const LEVEL1_CENTER_Z = -WORLD_NORTH_SHIFT; // Centered inside [WORLD_MIN_Z, WORLD_MAX_Z]

export const LEVEL1_TEAM_SPAWNS: Record<
  'team1' | 'team2' | 'team3' | 'team4',
  { x: number; z: number }
> = {
  team1: { x: -93.27450832765018, z: -131.35469098673883 }, // NW
  team2: { x: -96.44528836137474, z: 57.34971469157582 }, // SW
  team3: { x: 93.58994293786895, z: -130.36389250589835 }, // NE
  team4: { x: 92.68215485138072, z: 55.402001503262 }, // SE
};

export const SIX_PLANE_BOUNDS = {
  cols: 5,
  rows: 3,
  planeSize: 27,
  minX: -122,
  maxX: 122,
  minZ: LEVEL1_CENTER_Z - 122,
  maxZ: LEVEL1_CENTER_Z + 122,
  flatWord: 276,
};

export interface HeightmapSample {
  gx: number;
  gz: number;
  word: number;
  y: number;
  normal: THREE.Vector3;
  walkable: boolean;
  zoneLabel: string;
  /** 1..6 when on one of the named starter regions, otherwise null. */
  planeIndex: number | null;
}

export interface LevelPoint {
  x: number;
  z: number;
}

export interface LevelTreePlacement {
  x: number;
  z: number;
  sizeTier: 'small' | 'medium' | 'large' | 'giant';
  rotY: number;
}

export interface LevelHutPlacement {
  x: number;
  z: number;
  stage: 1 | 2 | 3;
  team?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  kind?: 'hut' | 'guard_tower';
  garrisonRole?: 'warrior' | 'firewarrior' | null;
}

export interface LevelBuildingPlacement {
  x: number;
  z: number;
  modelId: LevelBuildingModelId;
  rotY: number;
}

export interface LevelMonumentTrigger {
  x: number;
  z: number;
  triggerType: number;
  cellRadius: number;
  randomValue: number;
  numOccurrences: number;
  triggerCount: number;
  effectIndices: number[];
  prayTime: number;
  startInactive: number;
  createOwned: number;
  inactiveTime: number;
}

export interface LevelMonumentEffect {
  x: number;
  z: number;
  model: number;
  params: number[];
}

export interface LevelMonumentDiscovery {
  x: number;
  z: number;
  discoveryType: number;
  discoveryModel: number;
  availability: number;
  triggerType: number;
  mana: number;
}

export interface LevelEntitiesData {
  team1Spawn: LevelPoint | null;
  team2Spawn: LevelPoint | null;
  team3Spawn?: LevelPoint | null;
  team4Spawn?: LevelPoint | null;
  team5Spawn?: LevelPoint | null;
  team6Spawn?: LevelPoint | null;
  team7Spawn?: LevelPoint | null;
  team8Spawn?: LevelPoint | null;
  team1General: LevelPoint | null;
  team2General: LevelPoint | null;
  team3General?: LevelPoint | null;
  team4General?: LevelPoint | null;
  team5General?: LevelPoint | null;
  team6General?: LevelPoint | null;
  team7General?: LevelPoint | null;
  team8General?: LevelPoint | null;
  knights: LevelPoint[];
  wildmen?: LevelPoint[];
  fireGiantSpawns?: LevelPoint[];
  trees: LevelTreePlacement[];
  huts: LevelHutPlacement[];
  levelBuildings?: LevelBuildingPlacement[];
  /** Neutral scenery props decoded from classic level files (stone heads,
   *  totems, dormant trees, pillars). Rendered as sphere decorations. */
  scenery?: { x: number; z: number; model: number; variant: number }[];
  /** Prayer monuments decoded from classic Trigger records. */
  triggers?: LevelMonumentTrigger[];
  /** Linked spell/map-event effects decoded from classic Effect records. */
  effects?: LevelMonumentEffect[];
  /** Monument visual/identification records decoded from Discovery records. */
  discoveries?: LevelMonumentDiscovery[];
  hideGeneralSpawnPoints?: boolean;
  suppressDefaultWildmen?: boolean;
  disableRivalBaseBuilding?: boolean;
  /** Per-team AI attributes decoded from classic .hdr/.cpatr script data.
   *  Structurally identical to general.ts's AllTeamId keys (kept local to
   *  avoid a circular import). */
  aiProfiles?: Partial<Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, AiScriptProfile>>;
  /** Alliance group id per team from classic .hdr allies bytes (teams
   *  sharing a group id are allied). */
  teamAlliances?: Partial<Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, number>>;
}

/** AI personality decoded from a classic campaign .cpatr attribute file.
 *  Fields are 0 when unset in the original data. */
export interface AiScriptProfile {
  expansion: number;
  maxBuildingsOnGo: number;
  housePercentage: number;
  maxAttacks: number;
  attackPercentage: number;
  defenseRadIncr: number;
  warriorTrains: number;
  firewarriorTrains: number;
  religiousTrains: number;
  spyTrains: number;
  maxTrainAtOnce: number;
  prefBoatHuts: number;
  prefBalloonHuts: number;
  dontUseBoats: number;
  /** Hut count target derived from housePercentage (absent when 0). */
  hutTarget?: number;
}

export function createEmptyLevelEntities(): LevelEntitiesData {
  return {
    team1Spawn: null,
    team2Spawn: null,
    team3Spawn: null,
    team4Spawn: null,
    team5Spawn: null,
    team6Spawn: null,
    team7Spawn: null,
    team8Spawn: null,
    team1General: null,
    team2General: null,
    team3General: null,
    team4General: null,
    team5General: null,
    team6General: null,
    team7General: null,
    team8General: null,
    knights: [],
    wildmen: [],
    fireGiantSpawns: [],
    trees: [],
    huts: [],
    levelBuildings: [],
    triggers: [],
    effects: [],
    discoveries: [],
  };
}

export function cloneLevelEntities(
  entities?: LevelEntitiesData | null,
): LevelEntitiesData {
  if (!entities) return createEmptyLevelEntities();
  return {
    team1Spawn: entities.team1Spawn ? { ...entities.team1Spawn } : null,
    team2Spawn: entities.team2Spawn ? { ...entities.team2Spawn } : null,
    team3Spawn: entities.team3Spawn ? { ...entities.team3Spawn } : null,
    team4Spawn: entities.team4Spawn ? { ...entities.team4Spawn } : null,
    team5Spawn: entities.team5Spawn ? { ...entities.team5Spawn } : null,
    team6Spawn: entities.team6Spawn ? { ...entities.team6Spawn } : null,
    team7Spawn: entities.team7Spawn ? { ...entities.team7Spawn } : null,
    team8Spawn: entities.team8Spawn ? { ...entities.team8Spawn } : null,
    team1General: entities.team1General ? { ...entities.team1General } : null,
    team2General: entities.team2General ? { ...entities.team2General } : null,
    team3General: entities.team3General ? { ...entities.team3General } : null,
    team4General: entities.team4General ? { ...entities.team4General } : null,
    team5General: entities.team5General ? { ...entities.team5General } : null,
    team6General: entities.team6General ? { ...entities.team6General } : null,
    team7General: entities.team7General ? { ...entities.team7General } : null,
    team8General: entities.team8General ? { ...entities.team8General } : null,
    knights: entities.knights.map((k) => ({ ...k })),
    wildmen: (entities.wildmen ?? []).map((w) => ({ ...w })),
    fireGiantSpawns: (entities.fireGiantSpawns ?? []).map((f) => ({ ...f })),
    trees: entities.trees.map((t) => ({ ...t })),
    huts: entities.huts.map((h) => ({ ...h })),
    levelBuildings: (entities.levelBuildings ?? []).map((building) => ({
      ...building,
    })),
    scenery: (entities.scenery ?? []).map((s) => ({ ...s })),
    triggers: (entities.triggers ?? []).map((t) => ({
      ...t,
      effectIndices: [...t.effectIndices],
    })),
    effects: (entities.effects ?? []).map((e) => ({
      ...e,
      params: [...e.params],
    })),
    discoveries: (entities.discoveries ?? []).map((d) => ({ ...d })),
    ...(entities.hideGeneralSpawnPoints ? { hideGeneralSpawnPoints: true } : {}),
    ...(entities.suppressDefaultWildmen ? { suppressDefaultWildmen: true } : {}),
    ...(entities.disableRivalBaseBuilding
      ? { disableRivalBaseBuilding: true }
      : {}),
    ...(entities.aiProfiles ? { aiProfiles: { ...entities.aiProfiles } } : {}),
    ...(entities.teamAlliances
      ? { teamAlliances: { ...entities.teamAlliances } }
      : {}),
  };
}

export interface LevelHeightmap {
  filename: string;
  isDefaultSixPlane: boolean;
  /** Exact 131,072-byte backing ArrayBuffer (65,536 x 2-byte WORD entries). */
  buffer: ArrayBuffer;
  /** Unsigned 16-bit WORD elevation values in row-major order [gz * 256 + gx]. */
  words: Uint16Array;
  /** World Y units per 1 WORD elevation unit. */
  heightScale: number;
  /** Raw WORD elevation corresponding to water surface. */
  seaLevelWord: number;
  /** Computed world-space water Y height. */
  waterY: number;
  /** Maximum raw WORD elevation present in this map. */
  maxWord: number;
  /** Optional custom entities placed in the Level Editor. */
  entities?: LevelEntitiesData;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function smoothMax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

function smoothMin(a: number, b: number, k: number): number {
  return -smoothMax(-a, -b, k);
}

/**
 * Returns region label for world (x, z) on Level 1's 4-corner archipelago.
 */
export function getSixPlaneInfo(
  worldX: number,
  worldZ: number,
): { index: number; col: number; row: number; label: string } | null {
  const lx = (worldX - LEVEL1_CENTER_X) / WORLD_LAND_SCALE;
  const lz = (worldZ - LEVEL1_CENTER_Z) / WORLD_LAND_SCALE;
  const ax = Math.abs(lx);
  const az = Math.abs(lz);

  if (ax > 96 || az > 96) return null;

  if (Math.hypot(lx, lz) < 18) {
    return { index: 5, col: 1, row: 1, label: 'Central Citadel' };
  }
  if (ax > 28 && az > 28) {
    if (lx < 0 && lz < 0) return { index: 1, col: 0, row: 0, label: 'NW Peninsula' };
    if (lx >= 0 && lz < 0) return { index: 2, col: 2, row: 0, label: 'NE Peninsula' };
    if (lx >= 0 && lz >= 0) return { index: 3, col: 2, row: 2, label: 'SE Peninsula' };
    return { index: 4, col: 0, row: 2, label: 'SW Peninsula' };
  }
  if (az > ax && az > 28) {
    return {
      index: lz < 0 ? 6 : 7,
      col: 1,
      row: lz < 0 ? 0 : 2,
      label: lz < 0 ? 'North Causeway' : 'South Causeway',
    };
  }
  if (ax > az && ax > 28) {
    return {
      index: lx < 0 ? 8 : 9,
      col: lx < 0 ? 0 : 2,
      row: 1,
      label: lx < 0 ? 'West Causeway' : 'East Causeway',
    };
  }
  return { index: 10, col: 1, row: 1, label: 'Diagonal Causeway' };
}

let cachedBuiltInFirstLevel: LevelHeightmap | null = null;

/**
 * Returns the built-in Level 1 ("Pressured Point") terrain and 116 trees
 * without placed Wildmen, General markers, or rival village construction.
 * Falls back to procedural
 * archipelago generation only if parsing ever fails.
 */
export function createDefaultLevelHeightmap(
  filename = FIRST_LEVEL_NAME,
): LevelHeightmap {
  if (!cachedBuiltInFirstLevel) {
    try {
      cachedBuiltInFirstLevel = parseLevelPackageString(
        pressuredPointRaw,
        FIRST_LEVEL_NAME,
      );
      cachedBuiltInFirstLevel.filename = FIRST_LEVEL_NAME;
    } catch {
      cachedBuiltInFirstLevel = null;
    }
  }
  if (cachedBuiltInFirstLevel) {
    return cloneLevelHeightmap(cachedBuiltInFirstLevel, filename);
  }

  const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(buffer);
  const words = new Uint16Array(GRID_POINTS);

  const SEA_FLOOR = 20;
  const BRIDGE_LAND = 204;
  const PENINSULA_LAND = 276;
  const CITADEL_MID = 392;
  const CITADEL_TOP = 472;

  let maxWord = 0;

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
    const lz = (wz - LEVEL1_CENTER_Z) / WORLD_LAND_SCALE;
    const az = Math.abs(lz);

    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
      const lx = (wx - LEVEL1_CENTER_X) / WORLD_LAND_SCALE;
      const ax = Math.abs(lx);

      // Subtle deterministic coastline organic ripple (keeps 4-fold clarity while softening edges)
      const ripple =
        Math.sin(lx * 0.13 + lz * 0.11) * 1.05 +
        Math.cos(lx * 0.085 - lz * 0.15) * 0.85;

      // 1. Four Enlarged Corner Base Peninsulas (wide flat buildable plateau around (55, 55) + broad wings)
      const dBaseCore = Math.hypot(ax - 55.0, az - 55.0) - 28.0;
      const dWingA = Math.hypot(ax - 68.0, az - 59.0) - 19.5;
      const dWingB = Math.hypot(ax - 59.0, az - 68.0) - 19.5;
      const dCornerTip = Math.hypot(ax - 71.0, az - 71.0) - 15.0;
      const dPeninsula = smoothMin(
        smoothMin(dBaseCore, smoothMin(dWingA, dWingB, 7.0), 7.5),
        dCornerTip,
        6.5,
      );

      // 2. Four Outer Cardinal Bridges (gently bowed inward between adjacent corner bases)
      const clampAx = Math.min(54, ax);
      const nsSpineZ = 47.0 - 6.0 * Math.cos((clampAx / 54) * Math.PI * 0.5);
      const dBridgeNS =
        Math.hypot(Math.max(0, ax - 55), az - nsSpineZ) - 5.4;

      const clampAz = Math.min(54, az);
      const ewSpineX = 47.0 - 6.0 * Math.cos((clampAz / 54) * Math.PI * 0.5);
      const dBridgeEW =
        Math.hypot(ax - ewSpineX, Math.max(0, az - 55)) - 5.4;

      const dOuterRing = smoothMin(dBridgeNS, dBridgeEW, 4.5);

      // 3. Four Diagonal X-Bridges (Center -> Corner Peninsulas)
      const diagProj = (ax + az) * 0.70710678;
      const diagPerp = Math.abs(ax - az) * 0.70710678;
      const diagOver = Math.max(0, diagProj - 78);
      const dDiagBridge = Math.hypot(diagPerp, diagOver) - 5.2;

      // 4. Central Island Apron (rounded square L4 superellipse)
      const rCenter = Math.pow(ax * ax * ax * ax + az * az * az * az, 0.25);
      const dCenterApron = rCenter - 15.6;

      // Smoothly join all land shapes into one organic silhouette
      let dLand = smoothMin(dPeninsula, dOuterRing, 5.5);
      dLand = smoothMin(dLand, dDiagBridge, 5.0);
      dLand = smoothMin(dLand, dCenterApron, 5.0);
      dLand += ripple * 0.65;

      // Base coastline rise from seabed to lush bridge/shoreland level
      const landMask = 1 - smoothstep(-0.8, 5.0, dLand);
      let elev = SEA_FLOOR + landMask * (BRIDGE_LAND - SEA_FLOOR);

      // Elevate the 4 corner peninsulas into broad flat buildable mesas
      const penInterior = 1 - smoothstep(-2.4, 3.8, dPeninsula + ripple * 0.3);
      elev += penInterior * (PENINSULA_LAND - BRIDGE_LAND);

      // Decorative warm ridge mounds strictly on the inner bridge-throat rim
      // (leaving a huge 48+ unit flat town center open around each spawn at (±55, ±55))
      const spawnClearDist = Math.hypot(ax - 55, az - 55);
      const keepSpawnFlat = smoothstep(23.5, 29.0, spawnClearDist);
      const mound1 =
        (1 - smoothstep(0, 9.5, Math.hypot(ax - 35.0, az - 62.0))) * 54;
      const mound2 =
        (1 - smoothstep(0, 9.5, Math.hypot(ax - 62.0, az - 35.0))) * 54;
      const mound3 =
        (1 - smoothstep(0, 8.8, Math.hypot(ax - 34.0, az - 34.0))) * 44;
      elev += (mound1 + mound2 + mound3) * penInterior * keepSpawnFlat;

      // Central Stepped Highland Citadel (walkable golden square plateau in center)
      const citadelTier1 = 1 - smoothstep(8.2, 13.4, rCenter);
      const citadelTier2 = 1 - smoothstep(3.6, 6.4, rCenter);
      elev += citadelTier1 * (CITADEL_MID - BRIDGE_LAND);
      elev += citadelTier2 * (CITADEL_TOP - CITADEL_MID);

      const clampedWord = Math.max(0, Math.min(65535, Math.round(elev)));
      const idx = gz * GRID_SIZE + gx;
      words[idx] = clampedWord;
      view.setUint16(idx * WORD_BYTES, clampedWord, true);
      if (clampedWord > maxWord) maxWord = clampedWord;
    }
  }

  const heightScale = 0.01;
  const seaLevelWord = DEFAULT_SEA_LEVEL_WORD;

  return {
    filename,
    isDefaultSixPlane: true,
    buffer,
    words,
    heightScale,
    seaLevelWord,
    waterY: seaLevelWord * heightScale,
    maxWord,
  };
}

/**
 * Generates a blank ocean 256x256 WORD heightmap (seabed WORD 20) ready for sculpting from scratch.
 */
export function createBlankOceanLevelHeightmap(
  filename = 'custom_level.dat',
): LevelHeightmap {
  const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(buffer);
  const words = new Uint16Array(GRID_POINTS);
  const SEA_FLOOR = 20;

  for (let i = 0; i < GRID_POINTS; i++) {
    words[i] = SEA_FLOOR;
    view.setUint16(i * WORD_BYTES, SEA_FLOOR, true);
  }

  const heightScale = 0.01;
  const seaLevelWord = DEFAULT_SEA_LEVEL_WORD;

  return {
    filename,
    isDefaultSixPlane: false,
    buffer,
    words,
    heightScale,
    seaLevelWord,
    waterY: seaLevelWord * heightScale,
    maxWord: SEA_FLOOR,
  };
}

/**
 * Creates a clean deep copy of a LevelHeightmap (with synchronized little-endian ArrayBuffer).
 */
export function cloneLevelHeightmap(
  source: LevelHeightmap,
  overrideFilename?: string,
): LevelHeightmap {
  const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(buffer);
  const words = new Uint16Array(GRID_POINTS);
  let maxWord = 0;

  for (let i = 0; i < GRID_POINTS; i++) {
    const w = source.words[i];
    words[i] = w;
    view.setUint16(i * WORD_BYTES, w, true);
    if (w > maxWord) maxWord = w;
  }

  return {
    filename: overrideFilename ?? source.filename,
    isDefaultSixPlane: source.isDefaultSixPlane,
    buffer,
    words,
    heightScale: source.heightScale,
    seaLevelWord: source.seaLevelWord,
    waterY: source.seaLevelWord * source.heightScale,
    maxWord,
    entities: source.entities ? cloneLevelEntities(source.entities) : undefined,
  };
}

/**
 * Parses a binary levl*.dat ArrayBuffer containing 256x256 2-byte little-endian WORD entries
 * (65,536 points x 2 bytes = 131,072 bytes).
 */
export function parseLevelDatBuffer(
  rawBuffer: ArrayBuffer,
  filename: string,
): LevelHeightmap {
  if (rawBuffer.byteLength < HEIGHTMAP_BYTE_LENGTH) {
    throw new Error(
      `Expected at least ${HEIGHTMAP_BYTE_LENGTH.toLocaleString()} bytes (256x256 x 2-byte WORD), received ${rawBuffer.byteLength.toLocaleString()} bytes.`,
    );
  }

  const slice = rawBuffer.slice(0, HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(slice);
  const words = new Uint16Array(GRID_POINTS);

  let minWord = 65535;
  let maxWord = 0;

  for (let i = 0; i < GRID_POINTS; i++) {
    const w = view.getUint16(i * WORD_BYTES, true);
    words[i] = w;
    if (w < minWord) minWord = w;
    if (w > maxWord) maxWord = w;
  }

  const range = Math.max(1, maxWord - minWord);
  const heightScale = maxWord > 2048 ? 10.0 / range : 0.01;
  const seaLevelWord =
    minWord === 0 && maxWord > 0
      ? Math.round(Math.min(maxWord * 0.16, DEFAULT_SEA_LEVEL_WORD))
      : Math.round(minWord + range * 0.14);

  return {
    filename,
    isDefaultSixPlane: false,
    buffer: slice,
    words,
    heightScale,
    seaLevelWord,
    waterY: seaLevelWord * heightScale,
    maxWord,
  };
}

/**
 * Serializes a LevelHeightmap into a clean 131,072-byte Blob (little-endian WORDs).
 */
export function serializeLevelDatBlob(map: LevelHeightmap): Blob {
  const out = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(out);
  for (let i = 0; i < GRID_POINTS; i++) {
    view.setUint16(i * WORD_BYTES, map.words[i], true);
  }
  return new Blob([out], { type: 'application/octet-stream' });
}

interface SerializedLevelPackageV1 {
  format: 'bastion-ridge-level';
  version: 1;
  filename: string;
  isDefaultSixPlane: boolean;
  heightScale: number;
  seaLevelWord: number;
  heightmapBase64: string;
  entities?: LevelEntitiesData;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode(...sub));
  }
  return btoa(parts.join(''));
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function isFinitePoint(p: unknown): p is LevelPoint {
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof (p as LevelPoint).x === 'number' &&
    Number.isFinite((p as LevelPoint).x) &&
    typeof (p as LevelPoint).z === 'number' &&
    Number.isFinite((p as LevelPoint).z)
  );
}

function sanitizeEntities(raw: unknown): LevelEntitiesData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const validTiers = new Set(['small', 'medium', 'large', 'giant']);

  const knights: LevelPoint[] = Array.isArray(obj.knights)
    ? obj.knights.filter(isFinitePoint).map((k) => ({ x: k.x, z: k.z }))
    : [];

  const trees: LevelTreePlacement[] = Array.isArray(obj.trees)
    ? obj.trees
        .filter(
          (t): t is LevelTreePlacement =>
            isFinitePoint(t) &&
            validTiers.has((t as LevelTreePlacement).sizeTier),
        )
        .map((t) => ({
          x: t.x,
          z: t.z,
          sizeTier: t.sizeTier,
          rotY: typeof t.rotY === 'number' && Number.isFinite(t.rotY) ? t.rotY : 0,
        }))
    : [];

  const huts: LevelHutPlacement[] = Array.isArray(obj.huts)
    ? obj.huts
        .filter(isFinitePoint)
        .map((h) => {
          const raw = h as LevelHutPlacement;
          const st = raw.stage;
          const stage: 1 | 2 | 3 = st === 2 || st === 3 ? st : 1;
          const entry: LevelHutPlacement = { x: h.x, z: h.z, stage };
          if (
            typeof raw.team === 'number' &&
            raw.team >= 1 &&
            raw.team <= 8
          ) {
            entry.team = raw.team as LevelHutPlacement['team'];
          }
          if (raw.kind === 'hut' || raw.kind === 'guard_tower') {
            entry.kind = raw.kind;
          }
          if (
            raw.garrisonRole === 'warrior' ||
            raw.garrisonRole === 'firewarrior' ||
            raw.garrisonRole === null
          ) {
            entry.garrisonRole = raw.garrisonRole;
          }
          return entry;
        })
    : [];

  const levelBuildings: LevelBuildingPlacement[] = Array.isArray(
    obj.levelBuildings,
  )
    ? obj.levelBuildings
        .filter(
          (building): building is LevelBuildingPlacement =>
            isFinitePoint(building) &&
            isLevelBuildingModelId(
              (building as LevelBuildingPlacement).modelId,
            ),
        )
        .map((building) => ({
          x: building.x,
          z: building.z,
          modelId: building.modelId,
          rotY:
            typeof building.rotY === 'number' && Number.isFinite(building.rotY)
              ? building.rotY
              : 0,
        }))
    : [];

  const wildmen: LevelPoint[] = Array.isArray(obj.wildmen)
    ? obj.wildmen
        .filter(isFinitePoint)
        .map((w) => ({ x: w.x, z: w.z }))
    : [];

  const fireGiantSpawns: LevelPoint[] = Array.isArray(obj.fireGiantSpawns)
    ? obj.fireGiantSpawns
        .filter(isFinitePoint)
        .map((f) => ({ x: f.x, z: f.z }))
    : [];

  const entities: LevelEntitiesData = {
    team1Spawn: isFinitePoint(obj.team1Spawn)
      ? { x: obj.team1Spawn.x, z: obj.team1Spawn.z }
      : null,
    team2Spawn: isFinitePoint(obj.team2Spawn)
      ? { x: obj.team2Spawn.x, z: obj.team2Spawn.z }
      : null,
    team3Spawn: isFinitePoint(obj.team3Spawn)
      ? { x: obj.team3Spawn.x, z: obj.team3Spawn.z }
      : null,
    team4Spawn: isFinitePoint(obj.team4Spawn)
      ? { x: obj.team4Spawn.x, z: obj.team4Spawn.z }
      : null,
    team5Spawn: isFinitePoint(obj.team5Spawn)
      ? { x: obj.team5Spawn.x, z: obj.team5Spawn.z }
      : null,
    team6Spawn: isFinitePoint(obj.team6Spawn)
      ? { x: obj.team6Spawn.x, z: obj.team6Spawn.z }
      : null,
    team7Spawn: isFinitePoint(obj.team7Spawn)
      ? { x: obj.team7Spawn.x, z: obj.team7Spawn.z }
      : null,
    team8Spawn: isFinitePoint(obj.team8Spawn)
      ? { x: obj.team8Spawn.x, z: obj.team8Spawn.z }
      : null,
    team1General: isFinitePoint(obj.team1General)
      ? { x: obj.team1General.x, z: obj.team1General.z }
      : null,
    team2General: isFinitePoint(obj.team2General)
      ? { x: obj.team2General.x, z: obj.team2General.z }
      : null,
    team3General: isFinitePoint(obj.team3General)
      ? { x: obj.team3General.x, z: obj.team3General.z }
      : null,
    team4General: isFinitePoint(obj.team4General)
      ? { x: obj.team4General.x, z: obj.team4General.z }
      : null,
    team5General: isFinitePoint(obj.team5General)
      ? { x: obj.team5General.x, z: obj.team5General.z }
      : null,
    team6General: isFinitePoint(obj.team6General)
      ? { x: obj.team6General.x, z: obj.team6General.z }
      : null,
    team7General: isFinitePoint(obj.team7General)
      ? { x: obj.team7General.x, z: obj.team7General.z }
      : null,
    team8General: isFinitePoint(obj.team8General)
      ? { x: obj.team8General.x, z: obj.team8General.z }
      : null,
    knights,
    wildmen,
    fireGiantSpawns,
    trees,
    huts,
    levelBuildings,
    ...(obj.hideGeneralSpawnPoints === true
      ? { hideGeneralSpawnPoints: true }
      : {}),
    ...(obj.suppressDefaultWildmen === true
      ? { suppressDefaultWildmen: true }
      : {}),
    ...(obj.disableRivalBaseBuilding === true
      ? { disableRivalBaseBuilding: true }
      : {}),
  };

  const hasAny =
    entities.team1Spawn !== null ||
    entities.team2Spawn !== null ||
    entities.team3Spawn !== null ||
    entities.team4Spawn !== null ||
    entities.team5Spawn !== null ||
    entities.team6Spawn !== null ||
    entities.team7Spawn !== null ||
    entities.team8Spawn !== null ||
    entities.team1General !== null ||
    entities.team2General !== null ||
    entities.team3General !== null ||
    entities.team4General !== null ||
    entities.team5General !== null ||
    entities.team6General !== null ||
    entities.team7General !== null ||
    entities.team8General !== null ||
    entities.knights.length > 0 ||
    wildmen.length > 0 ||
    fireGiantSpawns.length > 0 ||
    entities.trees.length > 0 ||
    entities.huts.length > 0 ||
    levelBuildings.length > 0 ||
    entities.hideGeneralSpawnPoints === true ||
    entities.suppressDefaultWildmen === true ||
    entities.disableRivalBaseBuilding === true;

  return hasAny ? entities : undefined;
}

/**
 * Serializes a complete Level Editor map (exact 256x256 heightmap + sea level +
 * all placed entities) as a portable JSON string.
 */
export function serializeLevelPackageString(
  map: LevelHeightmap,
  entities?: LevelEntitiesData,
): string {
  const out = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(out);
  for (let i = 0; i < GRID_POINTS; i++) {
    view.setUint16(i * WORD_BYTES, map.words[i], true);
  }
  const baseName = (map.filename || 'custom_level')
    .replace(/\.(dat|json)$/i, '')
    .trim();
  const payload: SerializedLevelPackageV1 = {
    format: 'bastion-ridge-level',
    version: 1,
    filename: `${baseName || 'custom_level'}.json`,
    isDefaultSixPlane: map.isDefaultSixPlane,
    heightScale: map.heightScale,
    seaLevelWord: map.seaLevelWord,
    heightmapBase64: uint8ToBase64(new Uint8Array(out)),
    entities: entities
      ? cloneLevelEntities(entities)
      : map.entities
        ? cloneLevelEntities(map.entities)
        : undefined,
  };
  return JSON.stringify(payload);
}

/**
 * Serializes a complete Level Editor map as a downloadable JSON Blob.
 */
export function serializeLevelPackageBlob(
  map: LevelHeightmap,
  entities?: LevelEntitiesData,
): Blob {
  return new Blob([serializeLevelPackageString(map, entities)], {
    type: 'application/json',
  });
}

/**
 * Parses a native level package or TerraSphere editable planet JSON into a LevelHeightmap.
 */
export function parseLevelPackageString(
  text: string,
  fallbackFilename = 'custom_level.json',
): LevelHeightmap {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON level file. Please choose a valid exported level.');
  }
  if (
    parsedJson &&
    typeof parsedJson === 'object' &&
    (parsedJson as { format?: unknown }).format === 'populous-planet-v1'
  ) {
    return parseTerraSpherePlanet(parsedJson, fallbackFilename);
  }
  if (
    !parsedJson ||
    typeof parsedJson !== 'object' ||
    (parsedJson as SerializedLevelPackageV1).format !== 'bastion-ridge-level' ||
    typeof (parsedJson as SerializedLevelPackageV1).heightmapBase64 !== 'string'
  ) {
    throw new Error(
      'Unrecognized JSON format. Expected a Bastion Ridge level, TerraSphere editable planet (populous-planet-v1), or raw heightmap (.dat).',
    );
  }
  const pkg = parsedJson as SerializedLevelPackageV1;
  const rawBuf = base64ToArrayBuffer(pkg.heightmapBase64);
  if (rawBuf.byteLength < HEIGHTMAP_BYTE_LENGTH) {
    throw new Error('Exported level heightmap data is incomplete or corrupted.');
  }
  const slice = rawBuf.slice(0, HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(slice);
  const words = new Uint16Array(GRID_POINTS);
  let maxWord = 0;
  for (let i = 0; i < GRID_POINTS; i++) {
    const w = view.getUint16(i * WORD_BYTES, true);
    words[i] = w;
    if (w > maxWord) maxWord = w;
  }
  const heightScale =
    typeof pkg.heightScale === 'number' && pkg.heightScale > 0
      ? pkg.heightScale
      : 0.01;
  const seaLevelWord =
    typeof pkg.seaLevelWord === 'number' && Number.isFinite(pkg.seaLevelWord)
      ? pkg.seaLevelWord
      : DEFAULT_SEA_LEVEL_WORD;

  return {
    filename: fallbackFilename || pkg.filename || 'custom_level.json',
    isDefaultSixPlane: Boolean(pkg.isDefaultSixPlane),
    buffer: slice,
    words,
    heightScale,
    seaLevelWord,
    waterY: seaLevelWord * heightScale,
    maxWord,
    entities: sanitizeEntities(pkg.entities),
  };
}

function parseTerraSpherePlanet(
  parsedJson: unknown,
  fallbackFilename: string,
): LevelHeightmap {
  const imported = importTerraSpherePlanetV1(parsedJson, GRID_SIZE);
  const seaLevelWord = DEFAULT_SEA_LEVEL_WORD;
  const heightScale = 0.01;
  const words = new Uint16Array(GRID_POINTS);
  const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const view = new DataView(buffer);
  let maxWord = 0;

  for (let i = 0; i < GRID_POINTS; i++) {
    const word = Math.max(
      0,
      Math.min(0xffff, Math.round(seaLevelWord + imported.elevations[i])),
    );
    words[i] = word;
    view.setUint16(i * WORD_BYTES, word, true);
    if (word > maxWord) maxWord = word;
  }

  const entities = createEmptyLevelEntities();
  for (const spawn of imported.spawns) {
    const point = {
      x: spawn.u * WORLD_SPAN_X - WORLD_HALF,
      z: WORLD_MIN_Z + spawn.v * WORLD_SPAN_Z,
    };
    switch (spawn.team) {
      case 1: entities.team1Spawn = point; break;
      case 2: entities.team2Spawn = point; break;
      case 3: entities.team3Spawn = point; break;
      case 4: entities.team4Spawn = point; break;
      case 5: entities.team5Spawn = point; break;
      case 6: entities.team6Spawn = point; break;
      case 7: entities.team7Spawn = point; break;
      case 8: entities.team8Spawn = point; break;
    }
  }

  return {
    filename: fallbackFilename || 'terrasphere_planet.json',
    isDefaultSixPlane: false,
    buffer,
    words,
    heightScale,
    seaLevelWord,
    waterY: seaLevelWord * heightScale,
    maxWord,
    entities,
  };
}

/**
 * Parses an exported Bastion Ridge or TerraSphere level (.json), or a raw
 * binary 256x256 WORD heightmap (.dat).
 */
export async function parseLevelFile(file: File): Promise<LevelHeightmap> {
  const lower = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Detect JSON by file extension or leading '{' (skipping whitespace/BOM)
  let firstNonWs = 0;
  for (let i = 0; i < Math.min(bytes.length, 64); i++) {
    const b = bytes[i];
    if (b === 0xef || b === 0xbb || b === 0xbf || b === 0x20 || b === 0x09 || b === 0x0a || b === 0x0d) {
      continue;
    }
    firstNonWs = b;
    break;
  }

  if (lower.endsWith('.json') || firstNonWs === 0x7b) {
    const text = new TextDecoder().decode(bytes);
    return parseLevelPackageString(text, file.name);
  }

  return parseLevelDatBuffer(buffer, file.name);
}

const FIRST_LEVEL_STORAGE_KEY = 'bastion_ridge_first_level_v3';
export const FIRST_LEVEL_CHANGED_EVENT = 'bastion-first-level-changed';

let cachedFirstLevelOverride: LevelHeightmap | null | undefined = undefined;
let firstLevelRevision = 0;

function readFirstLevelOverrideFromStorage(): LevelHeightmap | null {
  if (cachedFirstLevelOverride !== undefined) {
    return cachedFirstLevelOverride;
  }
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      cachedFirstLevelOverride = null;
      return null;
    }
    const raw = window.localStorage.getItem(FIRST_LEVEL_STORAGE_KEY);
    if (!raw) {
      cachedFirstLevelOverride = null;
      return null;
    }
    const parsed = parseLevelPackageString(raw, '');
    // Preserve stored filename when fallbackFilename is empty
    try {
      const meta = JSON.parse(raw) as Partial<SerializedLevelPackageV1>;
      if (typeof meta.filename === 'string' && meta.filename.trim()) {
        parsed.filename = meta.filename.trim();
      }
    } catch {
      // ignore
    }
    cachedFirstLevelOverride = parsed;
    return parsed;
  } catch {
    cachedFirstLevelOverride = null;
    return null;
  }
}

export function saveFirstLevelOverride(
  map: LevelHeightmap,
  entities?: LevelEntitiesData,
): boolean {
  const cloned = cloneLevelHeightmap(map);
  if (entities) {
    cloned.entities = cloneLevelEntities(entities);
  }
  cachedFirstLevelOverride = cloned;
  firstLevelRevision += 1;

  let persisted = false;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const json = serializeLevelPackageString(cloned, cloned.entities);
      window.localStorage.setItem(FIRST_LEVEL_STORAGE_KEY, json);
      persisted = true;
    }
  } catch {
    persisted = false;
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FIRST_LEVEL_CHANGED_EVENT));
  }
  return persisted;
}

export function clearFirstLevelOverride(): void {
  cachedFirstLevelOverride = null;
  firstLevelRevision += 1;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(FIRST_LEVEL_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FIRST_LEVEL_CHANGED_EVENT));
  }
}

export function getFirstLevelFilename(): string | null {
  const override = readFirstLevelOverrideFromStorage();
  return override ? override.filename : null;
}

export function getFirstLevelRevision(): number {
  return firstLevelRevision;
}

/**
 * Returns the active Level 1 heightmap: if the user loaded or saved a custom
 * level as Level 1, returns a fresh clone of it; otherwise returns the
 * built-in "Pressured Point" level.
 */
export function getFirstLevelHeightmap(): LevelHeightmap {
  const override = readFirstLevelOverrideFromStorage();
  if (override) {
    return cloneLevelHeightmap(override);
  }
  return createDefaultLevelHeightmap(FIRST_LEVEL_NAME);
}

export function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: gx * CELL_WORLD_SIZE_X - WORLD_HALF,
    z: gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z,
  };
}

/**
 * Fast O(1) bilinear height & surface normal sampler directly against the 256x256 Uint16Array.
 */
export function sampleHeightmapAt(
  map: LevelHeightmap,
  worldX: number,
  worldZ: number,
  targetNormal?: THREE.Vector3,
): HeightmapSample | null {
  const fx = (worldX + WORLD_HALF) / CELL_WORLD_SIZE_X;
  const fz = (worldZ - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z;

  if (fx < 0 || fz < 0 || fx > GRID_SIZE - 1 || fz > GRID_SIZE - 1) {
    return null;
  }

  const x0 = Math.min(GRID_SIZE - 2, Math.floor(fx));
  const z0 = Math.min(GRID_SIZE - 2, Math.floor(fz));
  const tx = fx - x0;
  const tz = fz - z0;

  const row0 = z0 * GRID_SIZE;
  const row1 = (z0 + 1) * GRID_SIZE;

  const h00 = map.words[row0 + x0];
  const h10 = map.words[row0 + x0 + 1];
  const h01 = map.words[row1 + x0];
  const h11 = map.words[row1 + x0 + 1];

  const hTop = h00 + (h10 - h00) * tx;
  const hBot = h01 + (h11 - h01) * tx;
  const word = hTop + (hBot - hTop) * tz;
  const y = word * map.heightScale;

  const gx = Math.round(fx);
  const gz = Math.round(fz);
  const xl = Math.max(0, gx - 1);
  const xr = Math.min(GRID_SIZE - 1, gx + 1);
  const zd = Math.max(0, gz - 1);
  const zu = Math.min(GRID_SIZE - 1, gz + 1);

  const hL = map.words[gz * GRID_SIZE + xl] * map.heightScale;
  const hR = map.words[gz * GRID_SIZE + xr] * map.heightScale;
  const hD = map.words[zd * GRID_SIZE + gx] * map.heightScale;
  const hU = map.words[zu * GRID_SIZE + gx] * map.heightScale;

  const spanX = Math.max(1e-4, (xr - xl) * CELL_WORLD_SIZE_X);
  const spanZ = Math.max(1e-4, (zu - zd) * CELL_WORLD_SIZE_Z);
  const normal = targetNormal ?? new THREE.Vector3();
  normal
    .set((hL - hR) / spanX, 1, (hD - hU) / spanZ)
    .normalize();

  const aboveWater = word > map.seaLevelWord + 8;
  const walkable = aboveWater && normal.y >= 0.72;

  let zoneLabel = 'Coastal Sea';
  let planeIndex: number | null = null;

  if (aboveWater) {
    if (map.isDefaultSixPlane) {
      const planeInfo = getSixPlaneInfo(worldX, worldZ);
      if (planeInfo) {
        planeIndex = planeInfo.index;
        zoneLabel = planeInfo.label;
      } else {
        zoneLabel = 'Shoreline';
      }
    } else if (normal.y < 0.72) {
      zoneLabel = 'Cliff Face';
    } else if (normal.y < 0.965) {
      zoneLabel = 'Slope';
    } else if (word >= map.seaLevelWord + 330) {
      zoneLabel = 'Highland';
    } else if (word >= map.seaLevelWord + 160) {
      zoneLabel = 'Midland';
    } else {
      zoneLabel = 'Lowland';
    }
  }

  return {
    gx,
    gz,
    word: Math.round(word),
    y,
    normal,
    walkable,
    zoneLabel,
    planeIndex,
  };
}

/**
 * Fast ray-heightfield intersection (steps along ray through heightfield AABB
 * and refines with binary search). Sub-0.05ms, zero triangle-BVH overhead.
 */
export function raycastHeightmap(
  ray: THREE.Ray,
  map: LevelHeightmap,
  outPoint: THREE.Vector3,
): HeightmapSample | null {
  const maxY = Math.max(map.waterY + 1, map.maxWord * map.heightScale + 0.5);
  const box = new THREE.Box3(
    new THREE.Vector3(-WORLD_HALF, -0.5, WORLD_MIN_Z),
    new THREE.Vector3(WORLD_HALF, maxY, WORLD_MAX_Z),
  );

  const entry = new THREE.Vector3();
  const hitBox = ray.intersectBox(box, entry);
  if (!hitBox) return null;

  const startT = Math.max(0, entry.distanceTo(ray.origin) - 0.5);
  const maxT = startT + WORLD_SPAN * 2.2;
  const stepSize = 0.55;

  let prevT = startT;
  let prevAbove = true;

  for (let t = startT; t <= maxT; t += stepSize) {
    const px = ray.origin.x + ray.direction.x * t;
    const py = ray.origin.y + ray.direction.y * t;
    const pz = ray.origin.z + ray.direction.z * t;

    if (
      Math.abs(px) > WORLD_HALF + 1 ||
      pz < WORLD_MIN_Z - 1 ||
      pz > WORLD_MAX_Z + 1 ||
      py < -1.5
    ) {
      if (t > startT + 2) break;
      continue;
    }

    const s = sampleHeightmapAt(map, px, pz);
    if (!s) continue;

    const above = py > s.y;
    if (!above && prevAbove) {
      let lo = prevT;
      let hi = t;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) * 0.5;
        const mx = ray.origin.x + ray.direction.x * mid;
        const my = ray.origin.y + ray.direction.y * mid;
        const mz = ray.origin.z + ray.direction.z * mid;
        const ms = sampleHeightmapAt(map, mx, mz);
        if (ms && my <= ms.y) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      const bestT = hi;
      outPoint.set(
        ray.origin.x + ray.direction.x * bestT,
        0,
        ray.origin.z + ray.direction.z * bestT,
      );
      const finalSample = sampleHeightmapAt(map, outPoint.x, outPoint.z);
      if (!finalSample) return null;
      outPoint.y = finalSample.y;
      return finalSample;
    }
    prevT = t;
    prevAbove = above;
  }

  return null;
}
