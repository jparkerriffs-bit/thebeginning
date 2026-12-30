import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  DEFAULT_SEA_LEVEL_WORD,
  GRID_POINTS,
  GRID_SIZE,
  HEIGHTMAP_BYTE_LENGTH,
  LevelEntitiesData,
  LevelHeightmap,
  WORD_BYTES,
  WORLD_HALF,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
  WORLD_SPAN_X,
  WORLD_SPAN_Z,
  createEmptyLevelEntities,
} from './levelData';
import { ClassicLevelEntityData } from './classicLevelEntities';

export interface CampaignWorldDef {
  /** Level number in campaign order (0-based). */
  n: number;
  /** Campaign level name. */
  code: string;
  /** Level seed slug used for fallback terrain generation. */
  seed: string;
  /** Difficulty rating 1-10 (higher = harder). */
  rating: number;
  /** Terrain biome label driving fallback generation. */
  terrain: string | null;
}

export interface CampaignRuntimeConfig {
  worlds: readonly CampaignWorldDef[];
  /** Base64 256x256 heightmaps, one per world (null = missing). */
  heightmapsB64: readonly (string | null)[];
  /** Decoded entity placements, one per world (null = missing). */
  entities: readonly (ClassicLevelEntityData | null)[];
  /** Display name used for the level filename. */
  getDisplayName: (world: CampaignWorldDef) => string;
  /** Optional per-level post-processing of decoded entities (e.g. attaching
   *  classic AI script profiles / alliance groups). */
  postProcessEntities?: (
    entities: LevelEntitiesData,
    worldIndex: number,
  ) => LevelEntitiesData;
}

function hashSeed(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function scatterTrees(
  words: Uint16Array,
  sea: number,
  rand: () => number,
): LevelEntitiesData['trees'] {
  const trees: LevelEntitiesData['trees'] = [];
  const treeTarget = 110 + Math.floor(rand() * 40);
  const tiers = ['small', 'medium', 'large', 'giant'] as const;
  let attempts = 0;
  while (trees.length < treeTarget && attempts < treeTarget * 30) {
    attempts++;
    const tx = (rand() * 2 - 1) * (WORLD_SPAN_X / 2 - 14);
    const tz = (rand() * 2 - 1) * (WORLD_SPAN_Z / 2 - 14);
    // Skip near corner spawn zones and center
    const nearCorner =
      (Math.abs(tx) > WORLD_SPAN_X * 0.32 && Math.abs(tz) > WORLD_SPAN_Z * 0.3) ||
      Math.hypot(tx, tz) < 26;
    if (nearCorner) continue;
    const gx = Math.max(
      0,
      Math.min(
        GRID_SIZE - 1,
        Math.round(((tx + WORLD_HALF) / WORLD_SPAN_X) * (GRID_SIZE - 1)),
      ),
    );
    const gz = Math.max(
      0,
      Math.min(
        GRID_SIZE - 1,
        Math.round(
          ((tz - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) *
            (GRID_SIZE - 1),
        ),
      ),
    );
    const word = words[gz * GRID_SIZE + gx];
    if (word < sea + 18) continue; // needs dry land with margin
    trees.push({
      x: tx,
      z: tz,
      sizeTier: tiers[Math.floor(rand() * tiers.length)],
      rotY: rand() * Math.PI * 2,
    });
  }
  return trees;
}

function decodeBundledLevel(
  config: CampaignRuntimeConfig,
  worldIndex: number,
): LevelHeightmap | null {
  const b64 = config.heightmapsB64[worldIndex];
  if (!b64) return null;

  const world = config.worlds[worldIndex] ?? config.worlds[0];
  const sea = DEFAULT_SEA_LEVEL_WORD;
  const rand = mulberry32(hashSeed(world.code + ':' + world.seed));

  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const buffer = bytes.buffer;
  const words = new Uint16Array(buffer);

  let maxWord = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i] > maxWord) maxWord = words[i];
  }

  let entities = buildEntities(
    config.entities[worldIndex] ?? null,
    words,
    sea,
    rand,
  );
  if (config.postProcessEntities) {
    entities = config.postProcessEntities(entities, worldIndex);
  }

  return {
    filename: config.getDisplayName(world),
    isDefaultSixPlane: false,
    buffer,
    words,
    heightScale: 0.01,
    seaLevelWord: sea,
    waterY: sea * 0.01,
    maxWord,
    entities,
  };
}

function buildEntities(
  data: ClassicLevelEntityData | null,
  words: Uint16Array,
  sea: number,
  rand: () => number,
): LevelEntitiesData {
  if (data) {
    const entities = createEmptyLevelEntities();
    const teams = [
      'team1',
      'team2',
      'team3',
      'team4',
      'team5',
      'team6',
      'team7',
      'team8',
    ] as const;
    for (const t of teams) {
      const spawn = data.spawns[t];
      const general = data.generals[t];
      if (spawn) entities[`${t}Spawn`] = { ...spawn };
      if (general) entities[`${t}General`] = { ...general };
    }
    entities.knights = data.knights.map((k) => ({ ...k }));
    entities.wildmen = data.wildmen.map((w) => ({ ...w }));
    entities.trees = data.trees.map((t) => ({ ...t }));
    entities.huts = data.huts.map((h) => ({ ...h }));
    entities.levelBuildings = data.levelBuildings.map((b) => ({ ...b }));
    entities.scenery = data.scenery.map((s) => ({ ...s }));
    entities.triggers = data.triggers.map((t) => ({
      ...t,
      effectIndices: [...t.effectIndices],
    }));
    entities.effects = data.effects.map((e) => ({ ...e, params: [...e.params] }));
    entities.discoveries = data.discoveries.map((d) => ({ ...d }));
    return entities;
  }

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
    trees: scatterTrees(words, sea, rand),
    huts: [],
    levelBuildings: [],
    triggers: [],
    effects: [],
    discoveries: [],
  };
}

/**
 * Generates the heightmap for a campaign world. Prefers the bundled original
 * level data; falls back to seeded fractal terrain when data is missing.
 */
export function createCampaignHeightmapGenerator(
  config: CampaignRuntimeConfig,
): (worldIndex: number) => LevelHeightmap {
  const worldCache = new Map<number, LevelHeightmap>();
  const WORLD_CACHE_LIMIT = 48;

  const cacheSet = (idx: number, level: LevelHeightmap) => {
    if (worldCache.size >= WORLD_CACHE_LIMIT) {
      const oldest = worldCache.keys().next().value;
      if (oldest !== undefined) worldCache.delete(oldest);
    }
    worldCache.set(idx, level);
  };

  return (worldIndex: number): LevelHeightmap => {
    const cached = worldCache.get(worldIndex);
    if (cached) return cached;

    const world = config.worlds[worldIndex] ?? config.worlds[0];

    const real = decodeBundledLevel(config, worldIndex);
    if (real) {
      cacheSet(worldIndex, real);
      return real;
    }

    const rand = mulberry32(hashSeed(world.code + ':' + world.seed));

    // Biome-driven generation parameters
    const biome = (world.terrain ?? '').toLowerCase();
    const isSnow = biome.includes('snow');
    const isDesert = biome.includes('desert');
    const isRocky = biome.includes('rock');
    const isVolcanic = biome.includes('volcan');
    const baseAmp = isVolcanic
      ? 320
      : isSnow
        ? 300
        : isDesert
          ? 190
          : isRocky
            ? 260
            : 240;
    const detailAmp = isVolcanic || isRocky ? 95 : isSnow ? 70 : isDesert ? 45 : 65;
    const seaBias = isDesert ? 26 : isSnow || isVolcanic ? -10 : 0;

    // Value-noise lattices (continent + detail octaves)
    const LAT = 28;
    const lattice = new Float32Array(LAT * LAT);
    for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
    const LAT2 = 56;
    const lattice2 = new Float32Array(LAT2 * LAT2);
    for (let i = 0; i < lattice2.length; i++) lattice2[i] = rand();

    const sample = (
      lats: Float32Array,
      lat: number,
      u: number,
      v: number,
    ): number => {
      const x = u * (lat - 1);
      const y = v * (lat - 1);
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const x1 = Math.min(lat - 1, x0 + 1);
      const y1 = Math.min(lat - 1, y0 + 1);
      const fx = smooth(x - x0);
      const fy = smooth(y - y0);
      const i00 = y0 * lat + x0;
      const i10 = y0 * lat + x1;
      const i01 = y1 * lat + x0;
      const i11 = y1 * lat + x1;
      const top = lats[i00] + (lats[i10] - lats[i00]) * fx;
      const bot = lats[i01] + (lats[i11] - lats[i01]) * fx;
      return top + (bot - top) * fy;
    };

    const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
    const view = new DataView(buffer);
    const words = new Uint16Array(GRID_POINTS);
    let maxWord = 0;

    const sea = DEFAULT_SEA_LEVEL_WORD;

    for (let gz = 0; gz < GRID_SIZE; gz++) {
      const v = gz / (GRID_SIZE - 1);
      const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
      const lz = (wz + WORLD_SPAN_Z / 2) / WORLD_SPAN_Z; // 0..1 across map
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const u = gx / (GRID_SIZE - 1);
        const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
        const lx = (wx + WORLD_SPAN_X / 2) / WORLD_SPAN_X;

        // Fractal continent + ridge detail
        const continent = sample(lattice, LAT, u, v);
        const detail = sample(lattice2, LAT2, u, v);
        let h =
          sea +
          seaBias +
          (continent - 0.42) * baseAmp * 2.4 +
          (detail - 0.5) * detailAmp * 2.0;

        // Gentle island falloff so coastlines read naturally at the borders
        const edge = Math.min(u, 1 - u, v, 1 - v);
        h -= Math.max(0, 0.09 - edge) * 900;

        // Guarantee land near the four classic corner spawn regions
        const cornerLift =
          Math.exp(-(((lx - 0.14) ** 2 + (lz - 0.16) ** 2) * 90)) * 130 +
          Math.exp(-(((lx - 0.86) ** 2 + (lz - 0.16) ** 2) * 90)) * 130 +
          Math.exp(-(((lx - 0.14) ** 2 + (lz - 0.84) ** 2) * 90)) * 130 +
          Math.exp(-(((lx - 0.86) ** 2 + (lz - 0.84) ** 2) * 90)) * 130;
        h += cornerLift;

        const clamped = Math.max(20, Math.min(620, Math.round(h)));
        const idx = gz * GRID_SIZE + gx;
        words[idx] = clamped;
        view.setUint16(idx * WORD_BYTES, clamped, true);
        if (clamped > maxWord) maxWord = clamped;
      }
    }

    const entities: LevelEntitiesData = {
      team1Spawn: null,
      team2Spawn: null,
      team1General: null,
      team2General: null,
      knights: [],
      trees: scatterTrees(words, sea, rand),
      huts: [],
    };

    const level: LevelHeightmap = {
      filename: config.getDisplayName(world),
      isDefaultSixPlane: false,
      buffer,
      words,
      heightScale: 0.01,
      seaLevelWord: sea,
      waterY: sea * 0.01,
      maxWord,
      entities,
    };

    cacheSet(worldIndex, level);
    return level;
  };
}

