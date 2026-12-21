import {
  DEFAULT_SEA_LEVEL_WORD,
  GRID_POINTS,
  GRID_SIZE,
  HEIGHTMAP_BYTE_LENGTH,
  LEVEL1_CENTER_X,
  LEVEL1_CENTER_Z,
  LevelHeightmap,
  LevelHutPlacement,
  LevelPoint,
  LevelTreePlacement,
  WORLD_HALF,
  WORLD_MIN_Z,
  WORLD_SPAN_X,
  WORLD_SPAN_Z,
} from './levelData';
import type { SpellId } from './constants';

export const ARMAGEDDON_MAP_NAME = 'Armageddon Test';
export const ARMAGEDDON_DURATION_SECONDS = 600; // 10-minute speedrun / survival cap
export const ARMAGEDDON_WAVE_FIRST_SECONDS = 35;
export const ARMAGEDDON_WAVE_INTERVAL_SECONDS = 55;
export const ARMAGEDDON_ELDER_TEMPLE_MAX_HP = 240;
export const ARMAGEDDON_FIRE_GIANT_BASE_HP = 155;
export const ARMAGEDDON_BOSS_LABEL = 'FIRE GIANT';
export const ARMAGEDDON_TEMPLE_LABEL = 'FIRE GIANT TEMPLE';

/**
 * Every challenger starts with the exact same mana pool and spell charges on
 * the daily Armageddon seed so runs are fair and directly comparable.
 */
export const ARMAGEDDON_START_SPELL_CHARGES: Partial<Record<SpellId, number>> = {
  convert: 2,
  blast: 3,
  flatten: 2,
  erode: 2,
  landbridge: 2,
  lightning: 1,
  ghost_army: 1,
  swarm: 1,
};

export interface ArmageddonChallengeConfig {
  dateKey: string;
  seed: number;
  seedCode: string;
  squadSize: number;
  squadNames: string[];
  templePos: { x: number; z: number };
  durationSeconds: number;
}

export interface ArmageddonStateSnapshot {
  active: boolean;
  dateKey: string;
  seedCode: string;
  elapsedSeconds: number;
  remainingSeconds: number;
  durationSeconds: number;
  waveNumber: number;
  nextWaveInSeconds: number;
  fireGiantHp: number;
  fireGiantMaxHp: number;
  fireGiantAlive: boolean;
  templeHp: number;
  templeMaxHp: number;
  templeDestroyed: boolean;
  templePos: { x: number; z: number };
  squadSize: number;
  clearTimeMs: number | null;
}

export interface ArmageddonWaveSpec {
  waveNumber: number;
  warriors: number;
  firewarriors: number;
  knights: number;
  title: string;
}

/**
 * Returns the canonical UTC date string (YYYY-MM-DD) so every player worldwide
 * plays the exact same daily island seed, start mana, and wave timer.
 */
export function getDailyArmageddonDateKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deterministic 32-bit FNV-1a seed from the UTC date key.
 */
export function getDailyArmageddonSeed(dateKey: string): number {
  let hash = 0x811c9dc5;
  const input = `POPULOUS_ARMAGEDDON_V1::${dateKey}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function formatArmageddonSeedCode(seed: number): string {
  return `ARM-${(seed >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`;
}

export function formatSpeedrunTime(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const totalSeconds = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatCountdownClock(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getArmageddonWaveSpec(
  waveNumber: number,
  squadSize: number,
): ArmageddonWaveSpec {
  const w = Math.max(1, waveNumber);
  const squadBonus = Math.max(0, Math.min(7, squadSize - 1));
  const warriors = Math.min(
    18,
    1 + w * 2 + Math.floor(squadBonus * 0.75),
  );
  const firewarriors = Math.min(
    14,
    1 + Math.floor(w * 1.45) + Math.floor(squadBonus * 0.55),
  );
  const knights = 0;
  const titles = [
    'Ash Vanguard',
    'Obsidian Raiders',
    'Ember Legion',
    'Temple Guard',
    'Cinder Horde',
    'Brimstone Assault',
    'Elder Fanatics',
    'Cataclysm Host',
    'Doomsday Tide',
    'Final Armageddon',
  ];
  const title = titles[Math.min(titles.length - 1, Math.max(0, w - 1))];
  return { waveNumber: w, warriors, firewarriors, knights, title };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export interface ArmageddonGeneratedLevel {
  level: LevelHeightmap;
  dateKey: string;
  seed: number;
  seedCode: string;
  templePos: { x: number; z: number };
}

/**
 * Generates the exact deterministic daily Armageddon Challenge archipelago.
 * Layout:
 * - Northern/Central Volcanic Citadel: Home to the Massive FIRE GIANT boss
 *   and the destructible Fire Giant's Temple.
 * - Allied Landing Islands (up to 4 primary staging plateaus around the South,
 *   West, East, and Southwest) linked to the Boss Citadel via narrow elevated
 *   causeways built specifically for Counter-Sculpting ambushes!
 */
export function createArmageddonChallengeLevel(
  dateKey: string = getDailyArmageddonDateKey(),
): ArmageddonGeneratedLevel {
  const seed = getDailyArmageddonSeed(dateKey);
  const seedCode = formatArmageddonSeedCode(seed);
  const rand = mulberry32(seed);

  const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const words = new Uint16Array(buffer);
  const seaLevelWord = DEFAULT_SEA_LEVEL_WORD;
  const heightScale = 0.0175;

  // Daily rotational twist + island jitter so each UTC day has a fresh tactical layout
  // while remaining 100% identical for every player on that day.
  const angleOffset = (rand() - 0.5) * 0.55;
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  const phaseC = rand() * Math.PI * 2;

  const bossCx = Math.round((LEVEL1_CENTER_X + (rand() - 0.5) * 14) / 2) * 2;
  const bossCz = Math.round((LEVEL1_CENTER_Z - 36 + (rand() - 0.5) * 6) / 2) * 2;
  const templePos = {
    x: bossCx,
    z: bossCz - 12,
  };
  const bossSpawn: LevelPoint = {
    x: bossCx,
    z: bossCz + 4,
  };

  // Three allied perimeter islands arranged in a wide southern/flanking arc
  const islandAngles = [
    Math.PI * 0.5 + angleOffset * 0.5, // South (Team 1 primary player)
    Math.PI * 0.86 + angleOffset * 0.45, // West-Southwest (Allied Team 3)
    Math.PI * 0.14 + angleOffset * 0.45, // East-Southeast (Allied Team 4)
  ];
  const islandDist = [82, 86, 86];
  const alliedCenters: LevelPoint[] = islandAngles.map((ang, i) => ({
    x: LEVEL1_CENTER_X + Math.cos(ang) * islandDist[i] + (rand() - 0.5) * 7,
    z: LEVEL1_CENTER_Z + 12 + Math.sin(ang) * (islandDist[i] * 0.72) + (rand() - 0.5) * 6,
  }));

  // Mid-sea stepping outcrops for flanking landbridges
  const flankOutcrops: Array<{ x: number; z: number; r: number; h: number }> = [
    {
      x: (alliedCenters[0].x + alliedCenters[1].x) * 0.52,
      z: (alliedCenters[0].z + alliedCenters[1].z) * 0.52 - 8,
      r: 17 + rand() * 4,
      h: 270,
    },
    {
      x: (alliedCenters[0].x + alliedCenters[2].x) * 0.52,
      z: (alliedCenters[0].z + alliedCenters[2].z) * 0.52 - 8,
      r: 17 + rand() * 4,
      h: 270,
    },
    {
      x: bossCx - 48 + (rand() - 0.5) * 8,
      z: bossCz + 16 + (rand() - 0.5) * 8,
      r: 16 + rand() * 3,
      h: 285,
    },
    {
      x: bossCx + 48 + (rand() - 0.5) * 8,
      z: bossCz + 16 + (rand() - 0.5) * 8,
      r: 16 + rand() * 3,
      h: 285,
    },
  ];

  // Narrow, counter-sculptable causeways from each allied island funneling right into the Boss Citadel's outer Guard Tower perimeter
  const bridges: Array<{ ax: number; az: number; bx: number; bz: number; width: number; height: number }> = [
    {
      ax: alliedCenters[0].x,
      az: alliedCenters[0].z - 16,
      bx: bossCx,
      bz: bossCz + 31,
      width: 5.8,
      height: 238,
    },
    {
      ax: alliedCenters[1].x + 14,
      az: alliedCenters[1].z - 12,
      bx: bossCx - 28,
      bz: bossCz + 16,
      width: 5.5,
      height: 234,
    },
    {
      ax: alliedCenters[2].x - 14,
      az: alliedCenters[2].z - 12,
      bx: bossCx + 28,
      bz: bossCz + 16,
      width: 5.5,
      height: 234,
    },
    // Lateral allied connector bridges
    {
      ax: alliedCenters[0].x - 18,
      az: alliedCenters[0].z - 4,
      bx: alliedCenters[1].x + 16,
      bz: alliedCenters[1].z + 8,
      width: 5.4,
      height: 226,
    },
    {
      ax: alliedCenters[0].x + 18,
      az: alliedCenters[0].z - 4,
      bx: alliedCenters[2].x - 16,
      bz: alliedCenters[2].z + 8,
      width: 5.4,
      height: 226,
    },
  ];

  let maxWord = 0;

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    const worldZ = WORLD_MIN_Z + (gz / (GRID_SIZE - 1)) * WORLD_SPAN_Z;
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const worldX = -WORLD_HALF + (gx / (GRID_SIZE - 1)) * WORLD_SPAN_X;

      // Subtle deterministic organic coastline noise
      const n1 =
        Math.sin(worldX * 0.055 + phaseA) * Math.cos(worldZ * 0.055 + phaseB) * 6.5;
      const n2 =
        Math.sin(worldX * 0.11 - worldZ * 0.09 + phaseC) * 3.2;
      const edgeNoise = n1 + n2;

      let h = 28; // Deep ocean floor

      // 1. Boss Obsidian Citadel (broad flat elevated fortress crown + volcanic rear spire)
      const dBoss = Math.hypot(worldX - bossCx, worldZ - bossCz);
      if (dBoss <= 31.5) {
        // Perfectly level high-ground citadel plateau so all 14 huts + 10 perimeter guard towers lock cleanly onto the tactical grid
        h = Math.max(h, 415);
      } else {
        const bossMask = 1 - smoothstep(31.5, 48.5, dBoss + edgeNoise * 0.45);
        if (bossMask > 0.001) {
          const rearRidge =
            worldZ < bossCz - 32
              ? (1 - smoothstep(10, 26, Math.hypot(worldX - bossCx, worldZ - (bossCz - 38)))) * 165
              : 0;
          const bossH = 110 + bossMask * 305 + rearRidge;
          h = Math.max(h, bossH);
        }
      }

      // 2. Allied Landing Islands (flat buildable plateaus for fast hut boom)
      for (let i = 0; i < alliedCenters.length; i++) {
        const c = alliedCenters[i];
        const radius = i === 0 ? 35 : 30;
        const d = Math.hypot(worldX - c.x, (worldZ - c.z) * 1.05);
        const mask = 1 - smoothstep(radius - 10, radius + 7, d + edgeNoise * 0.65);
        if (mask > 0.001) {
          const flatTop = 1 - smoothstep(radius - 16, radius - 8, d);
          const islandH = 95 + mask * 195 + flatTop * 16;
          h = Math.max(h, islandH);
        }
      }

      // 3. Mid-sea outcrops
      for (const o of flankOutcrops) {
        const d = Math.hypot(worldX - o.x, worldZ - o.z);
        const mask = 1 - smoothstep(o.r * 0.55, o.r * 1.25, d + edgeNoise * 0.5);
        if (mask > 0.001) {
          h = Math.max(h, 90 + mask * (o.h - 90));
        }
      }

      // 4. Narrow sculptable causeways (ideal for Flatten bridge-collapse & Lower Land trench drops!)
      for (const b of bridges) {
        const d = distToSegment(worldX, worldZ, b.ax, b.az, b.bx, b.bz);
        const bridgeMask = 1 - smoothstep(b.width * 0.55, b.width * 1.35, d);
        if (bridgeMask > 0.001) {
          h = Math.max(h, 88 + bridgeMask * (b.height - 88));
        }
      }

      // Outer ocean border fade so map edges stay clean water
      const borderMargin = Math.min(
        gx,
        gz,
        GRID_SIZE - 1 - gx,
        GRID_SIZE - 1 - gz,
      );
      if (borderMargin < 12) {
        h *= smoothstep(2, 12, borderMargin);
      }

      const w = Math.max(0, Math.min(1024, Math.round(h)));
      words[gz * GRID_SIZE + gx] = w;
      if (w > maxWord) maxWord = w;
    }
  }

  // Deterministic trees around allied islands & outcrops so players have quick lumber
  const trees: LevelTreePlacement[] = [];
  const sizeTiers: LevelTreePlacement['sizeTier'][] = ['small', 'medium', 'large', 'giant'];
  const placeRingTrees = (cx: number, cz: number, count: number, rMin: number, rMax: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.45;
      const r = rMin + rand() * (rMax - rMin);
      const tx = cx + Math.cos(a) * r;
      const tz = cz + Math.sin(a) * r;
      const gx = Math.round(((tx + WORLD_HALF) / WORLD_SPAN_X) * (GRID_SIZE - 1));
      const gz = Math.round(((tz - WORLD_MIN_Z) / WORLD_SPAN_Z) * (GRID_SIZE - 1));
      if (gx < 6 || gx >= GRID_SIZE - 6 || gz < 6 || gz >= GRID_SIZE - 6) continue;
      if (words[gz * GRID_SIZE + gx] > seaLevelWord + 40) {
        trees.push({
          x: tx,
          z: tz,
          sizeTier: sizeTiers[Math.floor(rand() * sizeTiers.length)],
          rotY: rand() * Math.PI * 2,
        });
      }
    }
  };

  placeRingTrees(alliedCenters[0].x, alliedCenters[0].z, 26, 13, 27);
  placeRingTrees(alliedCenters[1].x, alliedCenters[1].z, 20, 12, 23);
  placeRingTrees(alliedCenters[2].x, alliedCenters[2].z, 20, 12, 23);
  for (const o of flankOutcrops) {
    placeRingTrees(o.x, o.z, 7, 3, o.r * 0.75);
  }
  placeRingTrees(bossCx, bossCz, 18, 17, 29);

  // Deterministic wildmen scattered across allied shores & outcrops for fast Convert boosts
  const wildmen: LevelPoint[] = [];
  for (const c of alliedCenters) {
    for (let i = 0; i < 4; i++) {
      const a = rand() * Math.PI * 2;
      const r = 10 + rand() * 11;
      wildmen.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r });
    }
  }
  for (const o of flankOutcrops) {
    for (let i = 0; i < 2; i++) {
      const a = rand() * Math.PI * 2;
      wildmen.push({ x: o.x + Math.cos(a) * 5, z: o.z + Math.sin(a) * 5 });
    }
  }

  // Prebuilt Team 1 starter huts + Fire Giant's heavily fortified 14-hut citadel & 10 outer perimeter Firewarrior Guard Towers
  const elderFortressHuts: LevelHutPlacement[] = [
    // Inner & mid-citadel village: 14 prebuilt Stage 2-3 huts (all >= 8u apart and >= 8u from spawn/temple)
    { x: bossCx - 16, z: bossCz - 12, stage: 3, team: 2, kind: 'hut' },
    { x: bossCx - 8, z: bossCz - 12, stage: 3, team: 2, kind: 'hut' },
    { x: bossCx + 8, z: bossCz - 12, stage: 3, team: 2, kind: 'hut' },
    { x: bossCx + 16, z: bossCz - 12, stage: 3, team: 2, kind: 'hut' },
    { x: bossCx - 16, z: bossCz - 4, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx - 8, z: bossCz - 4, stage: 3, team: 2, kind: 'hut' },
    { x: bossCx + 8, z: bossCz - 4, stage: 3, team: 2, kind: 'hut' },
    { x: bossCx + 16, z: bossCz - 4, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx - 16, z: bossCz + 4, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx - 8, z: bossCz + 4, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx + 8, z: bossCz + 4, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx + 16, z: bossCz + 4, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx - 12, z: bossCz + 12, stage: 2, team: 2, kind: 'hut' },
    { x: bossCx + 12, z: bossCz + 12, stage: 2, team: 2, kind: 'hut' },

    // Outer cliff perimeter: 10 Firewarrior-manned Guard Towers locking down every bridge & flank from second 0
    { x: bossCx - 6, z: bossCz + 26, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx + 6, z: bossCz + 26, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx - 16, z: bossCz + 22, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx + 16, z: bossCz + 22, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx - 24, z: bossCz + 14, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx + 24, z: bossCz + 14, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx - 26, z: bossCz + 2, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx + 26, z: bossCz + 2, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx - 24, z: bossCz - 10, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
    { x: bossCx + 24, z: bossCz - 10, stage: 1, team: 2, kind: 'guard_tower', garrisonRole: 'firewarrior' },
  ];

  // Starter huts on Team 1's island so players start booming immediately
  const huts: LevelHutPlacement[] = [
    { x: alliedCenters[0].x - 7.5, z: alliedCenters[0].z + 5.5, stage: 1, team: 1, kind: 'hut' },
    { x: alliedCenters[0].x + 7.5, z: alliedCenters[0].z + 5.5, stage: 1, team: 1, kind: 'hut' },
    ...elderFortressHuts,
  ];

  // Remove any boss-citadel trees that overlap prebuilt huts, guard towers, temple, or spawn circle
  const filteredTrees = trees.filter((t) => {
    if (Math.hypot(t.x - templePos.x, t.z - templePos.z) < 6.5) return false;
    if (Math.hypot(t.x - bossSpawn.x, t.z - bossSpawn.z) < 6.5) return false;
    for (const h of elderFortressHuts) {
      if (Math.hypot(t.x - h.x, t.z - h.z) < 5.2) return false;
    }
    return true;
  });
  trees.length = 0;
  trees.push(...filteredTrees);

  // Starting braves on Team 1's island
  const knights: LevelPoint[] = [
    { x: alliedCenters[0].x - 4, z: alliedCenters[0].z - 3 },
    { x: alliedCenters[0].x + 4, z: alliedCenters[0].z - 3 },
    { x: alliedCenters[0].x, z: alliedCenters[0].z + 2 },
    { x: alliedCenters[0].x - 2.5, z: alliedCenters[0].z + 6 },
  ];

  const level: LevelHeightmap = {
    filename: `${ARMAGEDDON_MAP_NAME} (${dateKey})`,
    isDefaultSixPlane: false,
    buffer,
    words,
    heightScale,
    seaLevelWord,
    waterY: seaLevelWord * heightScale,
    maxWord,
    entities: {
      team1Spawn: { x: alliedCenters[0].x, z: alliedCenters[0].z },
      team1General: { x: alliedCenters[0].x, z: alliedCenters[0].z - 6.5 },
      team2Spawn: bossSpawn,
      team2General: { x: bossSpawn.x, z: bossSpawn.z + 3.5 },
      team3Spawn: { x: alliedCenters[1].x, z: alliedCenters[1].z },
      team3General: { x: alliedCenters[1].x, z: alliedCenters[1].z - 4.5 },
      team4Spawn: { x: alliedCenters[2].x, z: alliedCenters[2].z },
      team4General: { x: alliedCenters[2].x, z: alliedCenters[2].z - 4.5 },
      knights,
      wildmen,
      trees,
      huts,
      // All human & allied tribes (1, 3, 4, 5..8) stand united against Team 2 (Fire Giant Boss)
      teamAlliances: {
        1: 1,
        2: 2,
        3: 1,
        4: 1,
        5: 1,
        6: 1,
        7: 1,
        8: 1,
      },
      aiProfiles: {
        2: {
          expansion: 90,
          maxBuildingsOnGo: 80,
          housePercentage: 65,
          maxAttacks: 0,
          attackPercentage: 100,
          defenseRadIncr: 24,
          warriorTrains: 40,
          firewarriorTrains: 45,
          religiousTrains: 10,
          spyTrains: 5,
          maxTrainAtOnce: 4,
          prefBoatHuts: 0,
          prefBalloonHuts: 0,
          dontUseBoats: 1,
          hutTarget: 28,
        },
        3: {
          expansion: 65,
          maxBuildingsOnGo: 50,
          housePercentage: 60,
          maxAttacks: 0,
          attackPercentage: 85,
          defenseRadIncr: 20,
          warriorTrains: 35,
          firewarriorTrains: 35,
          religiousTrains: 0,
          spyTrains: 0,
          maxTrainAtOnce: 3,
          prefBoatHuts: 0,
          prefBalloonHuts: 0,
          dontUseBoats: 1,
          hutTarget: 20,
        },
        4: {
          expansion: 65,
          maxBuildingsOnGo: 50,
          housePercentage: 60,
          maxAttacks: 0,
          attackPercentage: 85,
          defenseRadIncr: 20,
          warriorTrains: 35,
          firewarriorTrains: 35,
          religiousTrains: 0,
          spyTrains: 0,
          maxTrainAtOnce: 3,
          prefBoatHuts: 0,
          prefBalloonHuts: 0,
          dontUseBoats: 1,
          hutTarget: 20,
        },
      },
    },
  };

  return {
    level,
    dateKey,
    seed,
    seedCode,
    templePos,
  };
}
