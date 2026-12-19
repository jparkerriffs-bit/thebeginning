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
import { CLASSIC_LEVEL_B64 } from './classicLevelData';
import {
  CLASSIC_LEVEL_ENTITIES,
  ClassicLevelEntityData,
} from './classicLevelEntities';

export interface ClassicWorldDef {
  /** Level number in campaign order (0 = The Journey Begins). */
  n: number;
  /** Original campaign level name. */
  code: string;
  /** Level seed slug used for terrain generation. */
  seed: string;
  /** Difficulty rating 1-10 (higher = harder). */
  rating: number;
  /** Terrain biome label driving generation. */
  terrain: string | null;
}

/** Raw rows: [name, seedSlug, rating, biome] in campaign order. */
const CLASSIC_WORLD_ROWS: readonly (readonly [
  string,
  string,
  number,
  string | null,
])[] = [
  ["The Journey Begins","journey_begins",2,"Grass"],
  ["Night Falls","night_falls",3,"Grass"],
  ["Crisis of Faith","crisis_of_faith",4,"Grass"],
  ["Combined Forces","combined_forces",4,"Grass"],
  ["Death From Above","death_from_above",5,"Rocky"],
  ["Building Bridges","building_bridges",5,"Grass"],
  ["Unseen Enemy","unseen_enemy",5,"Forest"],
  ["Continental Divide","continental_divide",6,"Grass"],
  ["Fire In The Mist","fire_in_the_mist",6,"Volcanic"],
  ["From The Depths","from_the_depths",6,"Snow"],
  ["Treacherous Souls","treacherous_souls",7,"Rocky"],
  ["An Easy Target","an_easy_target",7,"Desert"],
  ["Aerial Bombardment","aerial_bombardment",7,"Grass"],
  ["Attacked From All Sides","attacked_from_all_sides",8,"Grass"],
  ["Incarcerated","incarcerated",8,"Rocky"],
  ["Bloodlust","bloodlust",8,"Volcanic"],
  ["Middle Ground","middle_ground",8,"Grass"],
  ["Head Hunter","head_hunter",9,"Forest"],
  ["Unlikely Allies","unlikely_allies",9,"Grass"],
  ["Archipelago","archipelago",9,"Grass"],
  ["Fractured Earth","fractured_earth",9,"Rocky"],
  ["Solo","solo",10,"Snow"],
  ["Inferno","inferno",10,"Volcanic"],
  ["Journey's End","journeys_end",10,"Volcanic"],
  ["The Beginning","the_beginning",10,"Grass"],
];

/**
 * The 25-level single-player campaign from the original Populous:
 * The Beginning, remade for Reincarnated The Ending.
 */
export const CLASSIC_WORLDS: readonly ClassicWorldDef[] =
  CLASSIC_WORLD_ROWS.map(([code, seed, rating, terrain], n) => ({
    n,
    code,
    seed,
    rating,
    terrain,
  }));

export function getClassicWorldDisplayName(world: ClassicWorldDef): string {
  return world.code;
}

// ---------------------------------------------------------------------------
// Seeded terrain generation — each classic world gets its own unique map
// ---------------------------------------------------------------------------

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

const worldCache = new Map<number, LevelHeightmap>();
const WORLD_CACHE_LIMIT = 48;

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function scatterClassicTrees(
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
        Math.round(
          ((tx + WORLD_HALF) / WORLD_SPAN_X) * (GRID_SIZE - 1),
        ),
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

function decodeClassicLevel(worldIndex: number): LevelHeightmap | null {
  const b64 = CLASSIC_LEVEL_B64[worldIndex];
  if (!b64) return null;

  const world = CLASSIC_WORLDS[worldIndex] ?? CLASSIC_WORLDS[0];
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

  const entities = buildClassicEntities(
    CLASSIC_LEVEL_ENTITIES[worldIndex],
    words,
    sea,
    rand,
  );

  return {
    filename: getClassicWorldDisplayName(world),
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

function buildClassicEntities(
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
    trees: scatterClassicTrees(words, sea, rand),
    huts: [],
    levelBuildings: [],
  };
}

/**
 * Generates the heightmap for a classic Conquest world. Terrain is produced
 * from the world's original seed with fractal value noise; biome type nudges
 * amplitude/detail the way the original descriptors imply.
 */
export function generateClassicWorldHeightmap(worldIndex: number): LevelHeightmap {
  const cached = worldCache.get(worldIndex);
  if (cached) return cached;

  const world = CLASSIC_WORLDS[worldIndex] ?? CLASSIC_WORLDS[0];

  // Prefer the real original level data when available
  const real = decodeClassicLevel(worldIndex);
  if (real) {
    if (worldCache.size >= WORLD_CACHE_LIMIT) {
      const oldest = worldCache.keys().next().value;
      if (oldest !== undefined) worldCache.delete(oldest);
    }
    worldCache.set(worldIndex, real);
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
    trees: scatterClassicTrees(words, sea, rand),
    huts: [],
  };

  const level: LevelHeightmap = {
    filename: getClassicWorldDisplayName(world),
    isDefaultSixPlane: false,
    buffer,
    words,
    heightScale: 0.01,
    seaLevelWord: sea,
    waterY: sea * 0.01,
    maxWord,
    entities,
  };

  if (worldCache.size >= WORLD_CACHE_LIMIT) {
    const oldest = worldCache.keys().next().value;
    if (oldest !== undefined) worldCache.delete(oldest);
  }
  worldCache.set(worldIndex, level);
  return level;
}
