import { useEffect, useMemo, useRef, useState } from 'react';
import { DoorOpen, Minus, Plus } from 'lucide-react';
import {
  ARMAGEDDON_MAP_NAME,
  createArmageddonChallengeLevel,
  formatArmageddonSeedCode,
  getDailyArmageddonDateKey,
  getDailyArmageddonSeed,
} from '../game/armageddonChallenge';
import {
  createDefaultLevelHeightmap,
  FIRST_LEVEL_CHANGED_EVENT,
  FIRST_LEVEL_NAME,
  getFirstLevelHeightmap,
  getFirstLevelRevision,
  GRID_SIZE,
  LEVEL1_TEAM_SPAWNS,
  LevelHeightmap,
  WORLD_HALF,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
  WORLD_SPAN_X,
} from '../game/levelData';
import {
  ALLIANCE_GROUP_META,
  AllianceGroupId,
  DEFAULT_SLOT_ALLIANCES,
  DEFAULT_SLOT_SPAWNS,
  getHutEnabledFlags,
  getHutSlots,
  getMatchingClanTagInHut,
  HUT_GAME_VERSIONS,
  HUT_MAP_PACKS,
  HUT_MAPS,
  HutGameVersion,
  HutMapName,
  HutMapPack,
  HutRoom,
  HutSettingsPatch,
  SlotAlliances8,
  SlotColors8,
  SlotSpawns8,
  SpawnSlotIndex,
  TOGGLEABLE_SLOT_KEYS,
  ToggleableSlotKey,
  TRIBE_COLOR_META,
  TribeColorId,
} from '../services/lobbyService';
import {
  getPublishedLevelHeightmapByName,
  MapSubmissionRecord,
} from '../services/mapSubmissionService';
import { Level3DPreviewModal } from './Level3DPreviewModal';
import { MatchMakerLauncherDock } from './MatchMakerLauncherDock';
import {
  TribalAllianceIcon,
  TribalColorsIcon,
  TribalSpawnsIcon,
  TribeEmblemIcon,
} from './TribalTechIcons';

interface HutStagingBarProps {
  hut: HutRoom;
  isHost: boolean;
  canLaunch: boolean;
  neededPlayers: number;
  busyAction: boolean;
  seatBusyAction?: boolean;
  publishedMaps?: MapSubmissionRecord[];
  pendingInboxCount?: number;
  onUpdateSettings: (patch: HutSettingsPatch) => void;
  onToggleSeat: (slotKey: ToggleableSlotKey, enabled: boolean) => void;
  onLaunchGame: () => void;
  onOpenCommunitySite: () => void;
  onOpenInbox?: () => void;
  onOpenOptions: () => void;
  onLeaveOrClose: () => void;
  onRequestHost?: () => void;
}

const COLOR_SWATCH: Record<
  TribeColorId,
  { hex: string; glow: string; ring: string; label: string; darkText?: boolean }
> = {
  blue: {
    hex: '#3b82f6',
    glow: 'rgba(59, 130, 246, 0.55)',
    ring: '#bfdbfe',
    label: 'Blue',
  },
  red: {
    hex: '#ef4444',
    glow: 'rgba(239, 68, 68, 0.55)',
    ring: '#fecaca',
    label: 'Red',
  },
  yellow: {
    hex: '#facc15',
    glow: 'rgba(250, 204, 21, 0.58)',
    ring: '#fef08a',
    label: 'Yellow',
    darkText: true,
  },
  green: {
    hex: '#22c55e',
    glow: 'rgba(34, 197, 94, 0.55)',
    ring: '#bbf7d0',
    label: 'Green',
  },
  solar: {
    hex: '#ff9d2e',
    glow: 'rgba(255, 157, 46, 0.58)',
    ring: '#fed7aa',
    label: 'Solar',
    darkText: true,
  },
  jade: {
    hex: '#1de6b8',
    glow: 'rgba(29, 230, 184, 0.55)',
    ring: '#99f6e4',
    label: 'Jade',
    darkText: true,
  },
  dread: {
    hex: '#e84a90',
    glow: 'rgba(232, 74, 144, 0.56)',
    ring: '#fbcfe8',
    label: 'Iron',
  },
  glacier: {
    hex: '#5ce1ff',
    glow: 'rgba(92, 225, 255, 0.58)',
    ring: '#bae6fd',
    label: 'Jotunn',
    darkText: true,
  },
};

const EXTRA_FALLBACK_SPAWNS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -69.00986985514331, z: -142.00998086789986 },
  { x: -103.48225938405756, z: 36.70022261390817 },
  { x: 108.70488294080785, z: -113.51596649329846 },
  { x: 75.69175844032868, z: 66.91454130912874 },
];

function getLevelSpawnNorm(
  level: LevelHeightmap,
): Array<{ nx: number; nz: number }> {
  const e = level.entities;
  const pts = [
    e?.team1Spawn ?? LEVEL1_TEAM_SPAWNS.team1,
    e?.team2Spawn ?? LEVEL1_TEAM_SPAWNS.team2,
    e?.team3Spawn ?? LEVEL1_TEAM_SPAWNS.team3,
    e?.team4Spawn ?? LEVEL1_TEAM_SPAWNS.team4,
    e?.team5Spawn ?? EXTRA_FALLBACK_SPAWNS[0],
    e?.team6Spawn ?? EXTRA_FALLBACK_SPAWNS[1],
    e?.team7Spawn ?? EXTRA_FALLBACK_SPAWNS[2],
    e?.team8Spawn ?? EXTRA_FALLBACK_SPAWNS[3],
  ];
  return pts.map((pt) => ({
    nx: Math.max(0.05, Math.min(0.95, (pt.x + WORLD_HALF) / WORLD_SPAN_X)),
    nz: Math.max(
      0.05,
      Math.min(0.95, (pt.z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)),
    ),
  }));
}

function getBasePairsForLevel(
  level: LevelHeightmap,
): Array<[SpawnSlotIndex, SpawnSlotIndex]> {
  const pts = getLevelSpawnNorm(level);
  const used = new Set<number>();
  const pairs: Array<[SpawnSlotIndex, SpawnSlotIndex]> = [];

  for (let i = 0; i < 8; i++) {
    if (used.has(i)) continue;
    let bestJ = -1;
    let bestDist = Infinity;
    for (let j = i + 1; j < 8; j++) {
      if (used.has(j)) continue;
      const d = Math.hypot(pts[i].nx - pts[j].nx, pts[i].nz - pts[j].nz);
      if (d < bestDist) {
        bestDist = d;
        bestJ = j;
      }
    }
    if (bestJ >= 0) {
      used.add(i);
      used.add(bestJ);
      pairs.push([i as SpawnSlotIndex, bestJ as SpawnSlotIndex]);
    }
  }

  return pairs.length === 4
    ? pairs
    : [
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ];
}

function fillSpawnPermutation(
  prefix: SpawnSlotIndex[],
  fallbackOrder?: readonly SpawnSlotIndex[],
): SlotSpawns8 {
  const out: SpawnSlotIndex[] = [];
  const seen = new Set<number>();
  for (const s of prefix) {
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  const fillSource =
    fallbackOrder ?? ([0, 1, 2, 3, 4, 5, 6, 7] as const);
  for (const s of fillSource) {
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  for (let i = 0; i < 8; i++) {
    if (!seen.has(i)) {
      seen.add(i);
      out.push(i as SpawnSlotIndex);
    }
  }
  return out.slice(0, 8) as SlotSpawns8;
}

function buildIslandAlliancesForSpawns(
  slotSpawns: SlotSpawns8,
  level: LevelHeightmap,
): SlotAlliances8 {
  const pairs = getBasePairsForLevel(level);
  const spawnToPair = new Map<number, number>();
  pairs.forEach(([a, b], pairIdx) => {
    spawnToPair.set(a, pairIdx);
    spawnToPair.set(b, pairIdx);
  });
  const hostPair = spawnToPair.get(slotSpawns[0] ?? 0) ?? 0;
  const pairToGroup = new Map<number, AllianceGroupId>();
  let nextGroup = 1;
  pairToGroup.set(hostPair, nextGroup as AllianceGroupId);
  nextGroup++;
  for (let seatIdx = 1; seatIdx < 8; seatIdx++) {
    const p = spawnToPair.get(slotSpawns[seatIdx] ?? seatIdx) ?? 0;
    if (!pairToGroup.has(p)) {
      pairToGroup.set(p, Math.min(4, nextGroup) as AllianceGroupId);
      nextGroup++;
    }
  }
  return slotSpawns.map((sp) => {
    const p = spawnToPair.get(sp) ?? 0;
    return pairToGroup.get(p) ?? 1;
  }) as SlotAlliances8;
}

function buildSpawnRotationCycle(
  maxPlayers: number,
  level: LevelHeightmap,
): SlotSpawns8[] {
  const pts = getLevelSpawnNorm(level);
  const pairs = getBasePairsForLevel(level);
  const centers = pairs.map(([a, b]) => ({
    nx: (pts[a].nx + pts[b].nx) * 0.5,
    nz: (pts[a].nz + pts[b].nz) * 0.5,
  }));
  const oppositePairIdx = (idx: number): number => {
    let best = (idx + 2) % 4;
    let maxDist = -1;
    for (let j = 0; j < 4; j++) {
      if (j === idx) continue;
      const d = Math.hypot(
        centers[idx].nx - centers[j].nx,
        centers[idx].nz - centers[j].nz,
      );
      if (d > maxDist) {
        maxDist = d;
        best = j;
      }
    }
    return best;
  };

  const opp0 = oppositePairIdx(0);
  const otherPairIds = [1, 2, 3].filter((i) => i !== opp0);
  const sideA = otherPairIds[0] ?? 1;
  const sideB = otherPairIds[1] ?? 2;
  const pairedFill = pairs.flat() as SpawnSlotIndex[];

  if (maxPlayers === 2) {
    return [
      // Same-base co-op pairs on each island first (remaining AI paired on other islands!)
      fillSpawnPermutation([pairs[0][0], pairs[0][1]], pairedFill),
      fillSpawnPermutation([pairs[1][0], pairs[1][1]], pairedFill),
      fillSpawnPermutation([pairs[2][0], pairs[2][1]], pairedFill),
      fillSpawnPermutation([pairs[3][0], pairs[3][1]], pairedFill),
      // Diagonal opposite bases
      fillSpawnPermutation([pairs[0][0], pairs[opp0][0]], pairedFill),
      fillSpawnPermutation([pairs[sideA][0], pairs[sideB][0]], pairedFill),
      // Adjacent bases
      fillSpawnPermutation([pairs[0][0], pairs[1][0]], pairedFill),
      fillSpawnPermutation([pairs[2][0], pairs[3][0]], pairedFill),
    ];
  }

  if (maxPlayers === 3) {
    return [
      // Pair in same base + solo on opposite base
      fillSpawnPermutation([pairs[0][0], pairs[0][1], pairs[opp0][0]], pairedFill),
      fillSpawnPermutation([
        pairs[sideA][0],
        pairs[sideA][1],
        pairs[sideB][0],
      ], pairedFill),
      fillSpawnPermutation([
        pairs[sideB][0],
        pairs[sideB][1],
        pairs[sideA][0],
      ], pairedFill),
      fillSpawnPermutation([pairs[opp0][0], pairs[opp0][1], pairs[0][0]], pairedFill),
      // Spread across 3 separate bases
      fillSpawnPermutation([pairs[0][0], pairs[1][0], pairs[2][0]], pairedFill),
      fillSpawnPermutation([pairs[1][0], pairs[2][0], pairs[3][0]], pairedFill),
      fillSpawnPermutation([pairs[2][0], pairs[3][0], pairs[0][0]], pairedFill),
      fillSpawnPermutation([pairs[3][0], pairs[0][0], pairs[1][0]], pairedFill),
    ];
  }

  if (maxPlayers === 4) {
    return [
      // 2v2 same-base diagonal islands (NW vs SE, SW vs NE)
      fillSpawnPermutation([
        pairs[0][0],
        pairs[0][1],
        pairs[opp0][0],
        pairs[opp0][1],
      ], pairedFill),
      fillSpawnPermutation([
        pairs[sideA][0],
        pairs[sideA][1],
        pairs[sideB][0],
        pairs[sideB][1],
      ], pairedFill),
      // 2v2 same-base adjacent islands
      fillSpawnPermutation([
        pairs[0][0],
        pairs[0][1],
        pairs[sideA][0],
        pairs[sideA][1],
      ], pairedFill),
      fillSpawnPermutation([
        pairs[0][0],
        pairs[0][1],
        pairs[sideB][0],
        pairs[sideB][1],
      ], pairedFill),
      fillSpawnPermutation([
        pairs[sideA][0],
        pairs[sideA][1],
        pairs[opp0][0],
        pairs[opp0][1],
      ], pairedFill),
      fillSpawnPermutation([
        pairs[sideB][0],
        pairs[sideB][1],
        pairs[opp0][0],
        pairs[opp0][1],
      ], pairedFill),
      // 4 corners (outer & inner)
      fillSpawnPermutation([
        pairs[0][0],
        pairs[1][0],
        pairs[2][0],
        pairs[3][0],
      ]),
      fillSpawnPermutation([
        pairs[0][1],
        pairs[1][1],
        pairs[2][1],
        pairs[3][1],
      ]),
    ];
  }

  if (maxPlayers === 6) {
    return [
      fillSpawnPermutation([
        ...pairs[0],
        ...pairs[1],
        ...pairs[2],
        ...pairs[3],
      ]),
      fillSpawnPermutation([
        ...pairs[1],
        ...pairs[2],
        ...pairs[3],
        ...pairs[0],
      ]),
      fillSpawnPermutation([
        ...pairs[2],
        ...pairs[3],
        ...pairs[0],
        ...pairs[1],
      ]),
      fillSpawnPermutation([
        ...pairs[3],
        ...pairs[0],
        ...pairs[1],
        ...pairs[2],
      ]),
      [0, 1, 2, 3, 4, 5, 6, 7],
    ];
  }

  // 5, 7, 8 tribes (and 1-tribe AI training): paired-base island rotations + standard rotations
  return [
    fillSpawnPermutation([...pairs[0], ...pairs[1], ...pairs[2], ...pairs[3]]),
    fillSpawnPermutation([...pairs[1], ...pairs[2], ...pairs[3], ...pairs[0]]),
    fillSpawnPermutation([...pairs[2], ...pairs[3], ...pairs[0], ...pairs[1]]),
    fillSpawnPermutation([...pairs[3], ...pairs[0], ...pairs[1], ...pairs[2]]),
    fillSpawnPermutation([
      ...pairs[0],
      ...pairs[opp0],
      ...pairs[sideA],
      ...pairs[sideB],
    ]),
    [0, 1, 2, 3, 4, 5, 6, 7],
    [1, 2, 3, 4, 5, 6, 7, 0],
    [2, 3, 4, 5, 6, 7, 0, 1],
    [3, 4, 5, 6, 7, 0, 1, 2],
  ];
}

const PREVIEW_SIZE = 256;
const GLOBE_CANVAS_W = 360;
const GLOBE_CANVAS_H = 248;
const GLOBE_CAP_TAN = Math.tan(Math.PI * 0.34);
const GLOBE_ASPECT_Z = 288.6 / 342.6;
const GLOBE_TILT = 0.25;
const GLOBE_COS_TILT = Math.cos(GLOBE_TILT);
const GLOBE_SIN_TILT = Math.sin(GLOBE_TILT);
const globeTerrainCache = new Map<
  string,
  { canvas: HTMLCanvasElement; elev: Float32Array }
>();

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function buildNormalizedElevationGrid(level: LevelHeightmap): Float32Array {
  const grid = new Float32Array(PREVIEW_SIZE * PREVIEW_SIZE);
  const sea = level.seaLevelWord;
  const span = Math.max(1, level.maxWord - sea);

  for (let z = 0; z < PREVIEW_SIZE; z++) {
    const gz = Math.min(GRID_SIZE - 1, z);
    for (let x = 0; x < PREVIEW_SIZE; x++) {
      const gx = Math.min(GRID_SIZE - 1, x);
      const word = level.words[gz * GRID_SIZE + gx];
      if (word <= sea) {
        grid[z * PREVIEW_SIZE + x] = -Math.min(
          1,
          (sea - word) / Math.max(1, sea),
        );
      } else {
        grid[z * PREVIEW_SIZE + x] = Math.min(1, (word - sea) / span);
      }
    }
  }
  return grid;
}

function sampleElevBilinear(
  elev: Float32Array,
  nx: number,
  nz: number,
): number {
  if (nx < 0 || nx > 1 || nz < 0 || nz > 1) return -0.5;
  const fx = nx * (PREVIEW_SIZE - 1);
  const fz = nz * (PREVIEW_SIZE - 1);
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const x1 = Math.min(PREVIEW_SIZE - 1, x0 + 1);
  const z1 = Math.min(PREVIEW_SIZE - 1, z0 + 1);
  const tx = fx - x0;
  const tz = fz - z0;
  const a = elev[z0 * PREVIEW_SIZE + x0];
  const b = elev[z0 * PREVIEW_SIZE + x1];
  const c = elev[z1 * PREVIEW_SIZE + x0];
  const d = elev[z1 * PREVIEW_SIZE + x1];
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

function getGlobeMetrics(w: number, h: number) {
  return {
    cx: w * 0.5,
    cy: h * 0.54,
    radius: h * 0.485,
  };
}

function projectSphereTerrain(
  nx: number,
  nz: number,
  elevVal: number,
  w: number,
  h: number,
): { x: number; y: number; depth: number } {
  const { cx, cy, radius } = getGlobeMetrics(w, h);
  const mx = (nx - 0.5) * 2;
  const mz = (nz - 0.5) * 2 * GLOBE_ASPECT_Z;
  const vx = mx * GLOBE_CAP_TAN;
  const vy = 1;
  const vz = mz * GLOBE_CAP_TAN;
  const invLen = 1 / Math.hypot(vx, vy, vz);
  const px = vx * invLen;
  const py = vy * invLen;
  const pz = vz * invLen;

  // Tilt globe slightly forward so top curved horizon & clouds frame the landmass
  const sx = px;
  const sy = pz * GLOBE_COS_TILT - py * GLOBE_SIN_TILT;
  const sz = py * GLOBE_COS_TILT + pz * GLOBE_SIN_TILT;
  const radialScale = 1 + Math.max(0, elevVal) * 0.052;
  return {
    x: cx + sx * radius * radialScale,
    y: cy + sy * radius * radialScale,
    depth: sz,
  };
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Generates a curved 3D TerraSphere planet globe preview matching the LevelEditor:
 * deep-space starfield, glowing cyan atmospheric limb halo, turquoise ocean with
 * crisp white shoreline foam, lush green sculpted meadow terrain, rocky cliff edges,
 * tiny pine clusters, and orbiting white clouds.
 */
function getTerraSphereGlobeTerrain(
  mapName: HutMapName,
  level: LevelHeightmap,
  revision: number,
): { canvas: HTMLCanvasElement; elev: Float32Array } {
  const cacheKey = `globe:${mapName}:${revision}`;
  const existing = globeTerrainCache.get(cacheKey);
  if (existing) return existing;

  const off = document.createElement('canvas');
  off.width = GLOBE_CANVAS_W;
  off.height = GLOBE_CANVAS_H;
  const ctx = off.getContext('2d');
  const elev = buildNormalizedElevationGrid(level);
  if (!ctx) return { canvas: off, elev };

  const w = GLOBE_CANVAS_W;
  const h = GLOBE_CANVAS_H;
  const { cx, cy, radius } = getGlobeMetrics(w, h);

  // 1. Deep space backdrop with subtle cosmic gradient
  const spaceGrad = ctx.createRadialGradient(
    cx,
    cy,
    radius * 0.4,
    cx,
    cy,
    w * 0.72,
  );
  spaceGrad.addColorStop(0, '#091529');
  spaceGrad.addColorStop(0.55, '#040916');
  spaceGrad.addColorStop(1, '#02040b');
  ctx.fillStyle = spaceGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. Crisp procedural starfield in deep space
  for (let i = 0; i < 95; i++) {
    const sx = hash2D(i * 1.7, 3.1) * w;
    const sy = hash2D(i * 2.3, 9.7) * h;
    const dCenter = Math.hypot(sx - cx, sy - cy);
    if (dCenter < radius * 1.04) continue;
    const mag = hash2D(i * 4.1, 1.3);
    const starR = mag > 0.85 ? 1.35 : mag > 0.45 ? 0.9 : 0.55;
    const alpha = 0.32 + mag * 0.65;
    ctx.fillStyle =
      mag > 0.75
        ? `rgba(219, 234, 254, ${alpha.toFixed(2)})`
        : `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, starR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Signature TerraSphere glowing cyan/blue atmospheric limb halo
  const atmoHalo = ctx.createRadialGradient(
    cx,
    cy,
    radius * 0.88,
    cx,
    cy,
    radius * 1.24,
  );
  atmoHalo.addColorStop(0, 'rgba(56, 189, 248, 0.0)');
  atmoHalo.addColorStop(0.32, 'rgba(56, 189, 248, 0.78)');
  atmoHalo.addColorStop(0.56, 'rgba(14, 165, 233, 0.36)');
  atmoHalo.addColorStop(0.82, 'rgba(29, 78, 216, 0.12)');
  atmoHalo.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = atmoHalo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // 4. Per-pixel spherical raycast of the TerraSphere globe
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Directional sunlight matching TerraSphere Day preset (upper-right-front)
  const sunX = 0.52;
  const sunY = -0.42;
  const sunZ = 0.74;
  const eps = 0.011;

  for (let iy = 0; iy < h; iy++) {
    const dy = (iy - cy) / radius;
    const dy2 = dy * dy;
    for (let ix = 0; ix < w; ix++) {
      const dx = (ix - cx) / radius;
      const r2 = dx * dx + dy2;
      if (r2 > 1.0) continue;

      const sz = Math.sqrt(Math.max(0, 1.0 - r2));
      const edgeAlpha = r2 > 0.965 ? Math.max(0, (1.0 - r2) / 0.035) : 1.0;

      // Inverse tilt from camera-space normal (dx, dy, sz) -> planet-space unit direction
      const px = dx;
      const py = sz * GLOBE_COS_TILT - dy * GLOBE_SIN_TILT;
      const pz = sz * GLOBE_SIN_TILT + dy * GLOBE_COS_TILT;

      let hVal = -0.5;
      let inMap = false;
      let nx = 0;
      let nz = 0;

      if (py > 0.08) {
        const u = px / (py * GLOBE_CAP_TAN);
        const v = pz / (py * GLOBE_CAP_TAN * GLOBE_ASPECT_Z);
        nx = u * 0.5 + 0.5;
        nz = v * 0.5 + 0.5;
        if (nx >= 0 && nx <= 1 && nz >= 0 && nz <= 1) {
          inMap = true;
          hVal = sampleElevBilinear(elev, nx, nz);
        }
      }

      // Spherical lighting + atmospheric Fresnel limb glow
      const ndotlSphere = Math.max(0.18, dx * sunX + dy * sunY + sz * sunZ);
      const fresnel = Math.pow(1 - sz, 2.7);

      let r = 0;
      let g = 0;
      let b = 0;

      if (!inMap || hVal <= 0.004) {
        // Check shoreline proximity for TerraSphere's crisp white coastal foam halo
        let foamStrength = 0;
        let shallowStrength = 0;
        if (inMap) {
          const near1 = Math.max(
            sampleElevBilinear(elev, nx + 0.012, nz),
            sampleElevBilinear(elev, nx - 0.012, nz),
            sampleElevBilinear(elev, nx, nz + 0.012),
            sampleElevBilinear(elev, nx, nz - 0.012),
            sampleElevBilinear(elev, nx + 0.009, nz + 0.009),
            sampleElevBilinear(elev, nx - 0.009, nz - 0.009),
            sampleElevBilinear(elev, nx + 0.009, nz - 0.009),
            sampleElevBilinear(elev, nx - 0.009, nz + 0.009),
          );
          if (near1 > 0.004) {
            foamStrength = 1.0;
          } else {
            const near2 = Math.max(
              sampleElevBilinear(elev, nx + 0.028, nz),
              sampleElevBilinear(elev, nx - 0.028, nz),
              sampleElevBilinear(elev, nx, nz + 0.028),
              sampleElevBilinear(elev, nx, nz - 0.028),
            );
            if (near2 > 0.004) {
              shallowStrength = 0.85;
            } else {
              const near3 = Math.max(
                sampleElevBilinear(elev, nx + 0.052, nz),
                sampleElevBilinear(elev, nx - 0.052, nz),
                sampleElevBilinear(elev, nx, nz + 0.052),
                sampleElevBilinear(elev, nx, nz - 0.052),
              );
              if (near3 > 0.004) shallowStrength = 0.35;
            }
          }
        }

        // Subtle organic water ripple shimmer
        const wave =
          Math.sin(dx * 34 + dy * 21) * Math.cos(dy * 29 - dx * 18) * 0.5 + 0.5;
        const oceanLight = 0.52 + ndotlSphere * 0.62;
        r = lerp(22, 58, sz * 0.8 + wave * 0.2) * oceanLight;
        g = lerp(118, 186, sz * 0.78 + wave * 0.22) * oceanLight;
        b = lerp(176, 224, sz * 0.72 + wave * 0.28) * oceanLight;

        if (shallowStrength > 0) {
          r = lerp(r, 118, shallowStrength * 0.65);
          g = lerp(g, 218, shallowStrength * 0.65);
          b = lerp(b, 238, shallowStrength * 0.55);
        }
        if (foamStrength > 0) {
          // Crisp bright white TerraSphere shoreline foam
          r = lerp(r, 236, 0.86);
          g = lerp(g, 248, 0.88);
          b = lerp(b, 255, 0.9);
        }

        // Specular sunlight sheen on water
        const spec = Math.pow(Math.max(0, dx * 0.34 + dy * -0.28 + sz * 0.9), 22);
        r += spec * 48;
        g += spec * 58;
        b += spec * 64;
      } else {
        // Lush TerraSphere green meadow & rocky cliff terrain
        const hL = sampleElevBilinear(elev, nx - eps, nz);
        const hR = sampleElevBilinear(elev, nx + eps, nz);
        const hU = sampleElevBilinear(elev, nx, nz - eps);
        const hD = sampleElevBilinear(elev, nx, nz + eps);

        const gradX = (Math.max(0, hR) - Math.max(0, hL)) * 12.5;
        const gradY = (Math.max(0, hD) - Math.max(0, hU)) * 12.5;
        const slope = Math.min(1, Math.hypot(gradX, gradY) * 0.58);
        const isCoastRim =
          hL <= 0.004 || hR <= 0.004 || hU <= 0.004 || hD <= 0.004;

        // Combine local relief normal with spherical surface normal
        let nX = dx - gradX * 0.48;
        let nY = dy - gradY * 0.48;
        let nZ = sz + 0.15;
        const nLen = Math.hypot(nX, nY, nZ) || 1;
        nX /= nLen;
        nY /= nLen;
        nZ /= nLen;
        const landLight = 0.56 + Math.max(0, nX * sunX + nY * sunY + nZ * sunZ) * 0.62;

        // Painterly organic meadow grass waves matching TerraSphere shader
        const meadowWave =
          0.5 +
          0.28 * Math.sin(nx * 24 + nz * 15) +
          0.22 * Math.cos(nx * 41 - nz * 33);

        let baseR = lerp(52, 128, meadowWave * 0.65 + hVal * 0.35);
        let baseG = lerp(118, 192, meadowWave * 0.55 + hVal * 0.45);
        let baseB = lerp(38, 72, meadowWave * 0.5 + hVal * 0.2);

        if (hVal > 0.68) {
          const highT = Math.min(1, (hVal - 0.68) / 0.32);
          baseR = lerp(baseR, 152, highT * 0.55);
          baseG = lerp(baseG, 186, highT * 0.45);
          baseB = lerp(baseB, 96, highT * 0.45);
        }

        // Brown rocky cliff edges along steep slopes & coastline drop-offs
        if (isCoastRim) {
          baseR = lerp(baseR, 108, 0.72);
          baseG = lerp(baseG, 88, 0.72);
          baseB = lerp(baseB, 68, 0.72);
        } else if (slope > 0.26) {
          const cliffT = Math.min(0.82, (slope - 0.26) * 1.45);
          baseR = lerp(baseR, 114, cliffT);
          baseG = lerp(baseG, 94, cliffT);
          baseB = lerp(baseB, 72, cliffT);
        }

        r = baseR * landLight;
        g = baseG * landLight;
        b = baseB * landLight;
      }

      // Blend bright cyan Fresnel atmosphere rim over the curved planet limb
      r = lerp(r, 82, fresnel * 0.72);
      g = lerp(g, 196, fresnel * 0.76);
      b = lerp(b, 255, fresnel * 0.85);

      const idx = (iy * w + ix) * 4;
      if (edgeAlpha >= 0.99) {
        data[idx] = clampByte(r);
        data[idx + 1] = clampByte(g);
        data[idx + 2] = clampByte(b);
        data[idx + 3] = 255;
      } else {
        data[idx] = clampByte(lerp(data[idx], r, edgeAlpha));
        data[idx + 1] = clampByte(lerp(data[idx + 1], g, edgeAlpha));
        data[idx + 2] = clampByte(lerp(data[idx + 2], b, edgeAlpha));
        data[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // 5. Tiny coastal boulders & pine cluster dots on the spherical land surface
  for (let i = 0; i < 65; i++) {
    const nx = 0.08 + hash2D(i * 3.7, 5.3) * 0.84;
    const nz = 0.08 + hash2D(i * 6.1, 2.9) * 0.84;
    const ev = sampleElevBilinear(elev, nx, nz);
    if (ev <= 0.04) continue;
    const pt = projectSphereTerrain(nx, nz, ev, w, h);
    if (pt.depth < 0.2) continue;
    const isBoulder = hash2D(i * 8.3, 1.9) > 0.68;
    ctx.fillStyle = isBoulder
      ? 'rgba(105, 88, 72, 0.85)'
      : 'rgba(26, 78, 30, 0.85)';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isBoulder ? 1.55 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Sculpted orbiting white TerraSphere clouds hugging the upper-left & right limbs
  const drawCloudPuff = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Soft shadow beneath cloud
    ctx.fillStyle = 'rgba(8, 28, 56, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2, 4, rx * 0.96, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bright cloud body
    const cg = ctx.createLinearGradient(0, -ry, 0, ry);
    cg.addColorStop(0, 'rgba(248, 252, 255, 0.92)');
    cg.addColorStop(1, 'rgba(196, 214, 232, 0.78)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawCloudPuff(cx - radius * 0.84, cy - radius * 0.44, 22, 6.5, -0.68);
  drawCloudPuff(cx - radius * 0.62, cy - radius * 0.74, 20, 5.8, -0.45);
  drawCloudPuff(cx - radius * 0.96, cy + radius * 0.14, 18, 5.5, -1.25);
  drawCloudPuff(cx + radius * 0.86, cy - radius * 0.56, 14, 5.2, 0.52);

  if (globeTerrainCache.size > 6) {
    globeTerrainCache.clear();
  }
  const entry = { canvas: off, elev };
  globeTerrainCache.set(cacheKey, entry);
  return entry;
}

function LevelPreviewCanvas({
  mapName,
  levelOverride,
  slotColors,
  slotEnabled,
  slotOccupied,
  slotSpawns,
  slotAlliances,
  maxPlayers,
  isHost,
  busyAction,
  onSwapSpawns,
  onOpen3DPreview,
}: {
  mapName: HutMapName;
  levelOverride?: LevelHeightmap | null;
  slotColors: SlotColors8;
  slotEnabled: boolean[];
  slotOccupied: boolean[];
  slotSpawns: SlotSpawns8;
  slotAlliances: SlotAlliances8;
  maxPlayers: number;
  isHost: boolean;
  busyAction: boolean;
  onSwapSpawns: (spawnA: SpawnSlotIndex, spawnB: SpawnSlotIndex) => void;
  onOpen3DPreview: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedSpawn, setSelectedSpawn] = useState<SpawnSlotIndex | null>(
    null,
  );
  const [firstLevelRev, setFirstLevelRev] = useState(() =>
    getFirstLevelRevision(),
  );

  useEffect(() => {
    const syncFirstLevel = () => {
      setFirstLevelRev(getFirstLevelRevision());
    };
    window.addEventListener(FIRST_LEVEL_CHANGED_EVENT, syncFirstLevel);
    return () =>
      window.removeEventListener(FIRST_LEVEL_CHANGED_EVENT, syncFirstLevel);
  }, []);

  useEffect(() => {
    if (!isHost) setSelectedSpawn(null);
  }, [isHost]);

  const hitTestSpawn = (
    clientX: number,
    clientY: number,
  ): SpawnSlotIndex | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const mx = ((clientX - rect.left) / rect.width) * canvas.width;
    const my = ((clientY - rect.top) / rect.height) * canvas.height;
    const level = levelOverride ?? getFirstLevelHeightmap();
    const { elev } = getTerraSphereGlobeTerrain(mapName, level, firstLevelRev);
    const spawns = getLevelSpawnNorm(level);
    let bestIdx: SpawnSlotIndex | null = null;
    let bestDist = 24;
    spawns.forEach((pt, idx) => {
      const e = sampleElevBilinear(elev, pt.nx, pt.nz);
      const sp = projectSphereTerrain(
        pt.nx,
        pt.nz,
        e,
        canvas.width,
        canvas.height,
      );
      const d = Math.hypot(mx - sp.x, my - (sp.y - 5));
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx as SpawnSlotIndex;
      }
    });
    return bestIdx;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isHost || busyAction) return;
    const hit = hitTestSpawn(e.clientX, e.clientY);
    if (hit === null) {
      setSelectedSpawn(null);
      return;
    }
    e.stopPropagation();

    if (selectedSpawn !== null) {
      if (selectedSpawn === hit) {
        setSelectedSpawn(null);
        return;
      }
      onSwapSpawns(selectedSpawn, hit);
      setSelectedSpawn(null);
      return;
    }

    setSelectedSpawn(hit);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isHost && hitTestSpawn(e.clientX, e.clientY) !== null) {
      e.stopPropagation();
      return;
    }
    onOpen3DPreview();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const level = levelOverride ?? getFirstLevelHeightmap();
    const { canvas: globeCanvas, elev } = getTerraSphereGlobeTerrain(
      mapName,
      level,
      firstLevelRev,
    );

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(globeCanvas, 0, 0, w, h);

    // Project all 8 glowing tribal spawn beacons onto the curved TerraSphere globe
    const spawns = getLevelSpawnNorm(level);
    const projectedSpawns = spawns
      .map((pt, spawnIdx) => {
        const e = sampleElevBilinear(elev, pt.nx, pt.nz);
        const sp = projectSphereTerrain(pt.nx, pt.nz, e, w, h);
        return { spawnIdx, x: sp.x, y: sp.y, depth: sp.depth };
      })
      .sort((a, b) => a.depth - b.depth);

    for (const { spawnIdx, x: cx, y: cy } of projectedSpawns) {
      const seatIdx = slotSpawns.indexOf(spawnIdx as SpawnSlotIndex);
      if (seatIdx < 0) continue;
      const isHumanSeat = slotEnabled[seatIdx];
      const isAiSeat = !isHumanSeat;
      const isSelected = selectedSpawn === spawnIdx;
      const swatch = COLOR_SWATCH[slotColors[seatIdx] ?? 'blue'];
      const occupied = slotOccupied[seatIdx];
      const groupId: AllianceGroupId = slotAlliances[seatIdx] ?? 0;

      // Ground glow aura on the planet surface
      const auraR = occupied ? 24 : isAiSeat ? 14 : 18;
      const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, auraR);
      aura.addColorStop(0, swatch.glow);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Surface base ring
      ctx.save();
      ctx.strokeStyle = isSelected ? '#fde047' : swatch.ring;
      ctx.globalAlpha = isSelected ? 0.96 : isAiSeat ? 0.58 : 0.88;
      ctx.lineWidth = isSelected ? 2.2 : 1.3;
      if (isAiSeat && !isSelected) ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        isSelected ? 13 : 9.5,
        isSelected ? 8.5 : 6.4,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();

      // Glowing beacon orb rising slightly off the curved surface
      const orbY = cy - (occupied ? 7.5 : 5.5);
      ctx.save();
      ctx.shadowColor = swatch.hex;
      ctx.shadowBlur = occupied ? 12 : 7;
      ctx.beginPath();
      ctx.arc(cx, orbY, isAiSeat ? 6.0 : 7.2, 0, Math.PI * 2);
      ctx.fillStyle = swatch.hex;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, orbY, isAiSeat ? 6.0 : 7.2, 0, Math.PI * 2);
      ctx.lineWidth = occupied ? 2 : 1.3;
      ctx.strokeStyle = occupied ? '#fef9c3' : 'rgba(15, 23, 42, 0.92)';
      ctx.stroke();

      // Seat number for humans, "AI" for AI-filled spawns
      ctx.fillStyle = swatch.darkText ? '#0f172a' : '#ffffff';
      ctx.font = isAiSeat
        ? '800 7px ui-monospace, SFMono-Regular, monospace'
        : '800 9.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isAiSeat ? 'AI' : String(seatIdx + 1), cx, orbY + 0.5);

      // Alliance letter badge (A/B/C/D)
      if (groupId > 0) {
        const gMeta = ALLIANCE_GROUP_META[groupId];
        const bx = cx + 9.0;
        const by = orbY - 7.0;
        ctx.beginPath();
        ctx.arc(bx, by, 5.6, 0, Math.PI * 2);
        ctx.fillStyle = '#09111f';
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = gMeta.hex;
        ctx.stroke();
        ctx.fillStyle = gMeta.hex;
        ctx.font = '800 8px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gMeta.short, bx, by + 0.5);
      }
    }
  }, [
    mapName,
    levelOverride,
    slotColors,
    slotEnabled,
    slotOccupied,
    slotSpawns,
    slotAlliances,
    maxPlayers,
    isHost,
    selectedSpawn,
    firstLevelRev,
  ]);

  return (
    <div
      title={
        isHost
          ? selectedSpawn !== null
            ? `Spawn ${selectedSpawn + 1} selected — click any other beacon to swap bases`
            : 'Click any glowing spawn beacon to swap bases · Double-click or click 3D for interactive TerraSphere globe preview'
          : `${mapName} 3D TerraSphere globe — click 3D or double-click to inspect`
      }
      className="group relative select-none overflow-hidden rounded-xl border border-sky-400/20 bg-[#030612] shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-colors hover:border-sky-400/50"
    >
      <canvas
        ref={canvasRef}
        width={GLOBE_CANVAS_W}
        height={GLOBE_CANVAS_H}
        onClick={handleCanvasClick}
        onDoubleClick={handleCanvasDoubleClick}
        aria-label={`${mapName} 3D TerraSphere planet minimap`}
        className="block h-[116px] w-[170px] cursor-pointer"
      />
      {/* Floating "3D" toggle pill */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpen3DPreview();
        }}
        title="Open Interactive 3D TerraSphere Level Preview"
        className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-slate-950/75 px-2 py-0.5 font-display text-[9.5px] font-bold tracking-wider text-sky-300 shadow-md backdrop-blur-md transition-all hover:border-amber-300 hover:bg-amber-500/20 hover:text-amber-200 cursor-pointer"
      >
        3D
      </button>
      {selectedSpawn !== null && (
        <div className="pointer-events-none absolute inset-x-0 top-1.5 flex justify-center">
          <span className="rounded-full border border-amber-400/40 bg-slate-950/85 px-2 py-0.5 text-[8.5px] font-bold text-amber-200 shadow backdrop-blur-sm">
            Swap Base {selectedSpawn + 1}
          </span>
        </div>
      )}
      {/* Subtle frosted bottom label bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1.5 border-t border-white/10 bg-slate-950/70 px-2 py-1 backdrop-blur-md">
        <span className="truncate font-display text-[10.5px] font-bold leading-none tracking-wide text-slate-100">
          {mapName}
        </span>
        <span className="shrink-0 font-mono-data text-[9px] font-semibold text-amber-300/90 tabular-nums">
          {maxPlayers}P
        </span>
      </div>
    </div>
  );
}

export function HutStagingBar({
  hut,
  isHost,
  canLaunch,
  neededPlayers,
  busyAction,
  seatBusyAction = false,
  publishedMaps = [],
  pendingInboxCount = 0,
  onUpdateSettings,
  onToggleSeat,
  onLaunchGame,
  onOpenCommunitySite,
  onOpenInbox,
  onOpenOptions,
  onLeaveOrClose,
}: HutStagingBarProps) {
  const [preview3DOpen, setPreview3DOpen] = useState(false);

  const isArmageddon = hut.mapName === ARMAGEDDON_MAP_NAME;
  const armageddonDateKey = getDailyArmageddonDateKey();
  const armageddonSeedCode = formatArmageddonSeedCode(
    getDailyArmageddonSeed(armageddonDateKey),
  );

  const activeCustomLevel = useMemo(
    () =>
      isArmageddon
        ? createArmageddonChallengeLevel(armageddonDateKey).level
        : hut.mapPack === 'Bastion Ridge Official' &&
            hut.mapName === FIRST_LEVEL_NAME
          ? createDefaultLevelHeightmap(FIRST_LEVEL_NAME)
          : getPublishedLevelHeightmapByName(hut.mapName),
    [isArmageddon, armageddonDateKey, hut.mapPack, hut.mapName, publishedMaps],
  );

  const availableMapPacks = useMemo<HutMapPack[]>(() => {
    const hasCommunityMaps = publishedMaps.some(
      (m) => m.mapPack === 'Community Maps',
    );
    return hasCommunityMaps || hut.mapPack === 'Community Maps'
      ? [...HUT_MAP_PACKS]
      : ['Bastion Ridge Official'];
  }, [publishedMaps, hut.mapPack]);

  const mapsInSelectedPack = useMemo<string[]>(() => {
    const list: string[] = [];
    if (hut.mapPack === 'Bastion Ridge Official') {
      list.push(...HUT_MAPS);
    }
    for (const m of publishedMaps) {
      if (m.mapPack === hut.mapPack && !list.includes(m.title)) {
        list.push(m.title);
      }
    }
    if (list.length === 0) {
      list.push('Pressured Point');
    }
    if (!list.includes(hut.mapName)) {
      list.push(hut.mapName);
    }
    return list;
  }, [publishedMaps, hut.mapPack, hut.mapName]);

  const matchingClanTag = useMemo(() => getMatchingClanTagInHut(hut), [hut]);

  const slotEnabled: boolean[] = useMemo(() => getHutEnabledFlags(hut), [hut]);

  const hutSlots = useMemo(() => getHutSlots(hut), [hut]);

  const slotOccupied: boolean[] = useMemo(
    () => hutSlots.map((s) => Boolean(s)),
    [hutSlots],
  );

  const nextDisabledKey: ToggleableSlotKey | null = useMemo(() => {
    for (const k of TOGGLEABLE_SLOT_KEYS) {
      const enKey = `${k}Enabled` as keyof HutRoom;
      if (!hut[enKey]) return k;
    }
    return null;
  }, [hut]);

  const lastEnabledKey: ToggleableSlotKey | null = useMemo(() => {
    for (let i = TOGGLEABLE_SLOT_KEYS.length - 1; i >= 0; i--) {
      const k = TOGGLEABLE_SLOT_KEYS[i];
      const enKey = `${k}Enabled` as keyof HutRoom;
      if (hut[enKey]) return k;
    }
    return null;
  }, [hut]);

  const slotSpawns: SlotSpawns8 =
    hut.slotSpawns ?? ([...DEFAULT_SLOT_SPAWNS] as SlotSpawns8);

  const handleShuffleColors = () => {
    if (!isHost || busyAction) return;
    const [c0, c1, c2, c3, c4, c5, c6, c7] = hut.slotColors;
    onUpdateSettings({ slotColors: [c1, c2, c3, c4, c5, c6, c7, c0] });
  };

  const handleRotateSpawns = () => {
    if (!isHost || busyAction) return;
    const cycle = buildSpawnRotationCycle(
      hut.maxPlayers,
      activeCustomLevel ?? getFirstLevelHeightmap(),
    );
    const compareLen = hut.maxPlayers === 1 ? 8 : hut.maxPlayers;
    const currentIdx = cycle.findIndex((preset) => {
      for (let i = 0; i < compareLen; i++) {
        if (preset[i] !== slotSpawns[i]) return false;
      }
      return true;
    });
    const next = cycle[(currentIdx + 1) % cycle.length];
    onUpdateSettings({ slotSpawns: next });
  };

  const handleSwapSpawns = (
    spawnA: SpawnSlotIndex,
    spawnB: SpawnSlotIndex,
  ) => {
    if (!isHost || busyAction || spawnA === spawnB) return;
    const idxA = slotSpawns.indexOf(spawnA);
    const idxB = slotSpawns.indexOf(spawnB);
    if (idxA < 0 || idxB < 0) return;
    const next = [...slotSpawns] as SlotSpawns8;
    next[idxA] = spawnB;
    next[idxB] = spawnA;
    onUpdateSettings({ slotSpawns: next });
  };

  const slotAlliances: SlotAlliances8 = isArmageddon
    ? ([1, 1, 1, 1, 1, 1, 1, 1] as SlotAlliances8)
    : (hut.slotAlliances ?? ([...DEFAULT_SLOT_ALLIANCES] as SlotAlliances8));

  const islandAlliances = useMemo(
    () =>
      buildIslandAlliancesForSpawns(
        slotSpawns,
        activeCustomLevel ?? getFirstLevelHeightmap(),
      ),
    [slotSpawns, activeCustomLevel],
  );

  const coopVsAiAlliances = useMemo<SlotAlliances8>(() => {
    return slotEnabled.map((isHuman) =>
      isHuman ? 1 : 2,
    ) as SlotAlliances8;
  }, [slotEnabled]);

  const alliancePresetLabel = useMemo(() => {
    if (isArmageddon) return 'Allied';
    if (slotAlliances.every((g) => g === 0)) return 'FFA';
    if (
      hut.maxPlayers < 8 &&
      coopVsAiAlliances.every((v, i) => slotAlliances[i] === v)
    ) {
      return hut.maxPlayers === 1 ? '1v7 AI' : 'Co-op';
    }
    if (islandAlliances.every((v, i) => slotAlliances[i] === v)) {
      return '2v2v2v2';
    }
    if ([1, 1, 1, 1, 2, 2, 2, 2].every((v, i) => slotAlliances[i] === v)) {
      return '4v4';
    }
    return 'Teams';
  }, [isArmageddon, slotAlliances, hut.maxPlayers, coopVsAiAlliances, islandAlliances]);

  const handleCycleAlliancePreset = () => {
    if (!isHost || busyAction || isArmageddon) return;
    let next: SlotAlliances8;
    if (hut.maxPlayers < 8) {
      if (alliancePresetLabel === 'FFA') {
        // Humans allied as A vs all AI tribes allied together as B
        next = [...coopVsAiAlliances] as SlotAlliances8;
      } else if (
        alliancePresetLabel === 'Co-op' ||
        alliancePresetLabel === '1v7 AI'
      ) {
        // Pair each island's 2 spawns into A / B / C / D (humans + AI pairs)
        next = [...islandAlliances] as SlotAlliances8;
      } else if (alliancePresetLabel === '2v2v2v2') {
        next = [1, 1, 1, 1, 2, 2, 2, 2];
      } else {
        next = [0, 0, 0, 0, 0, 0, 0, 0];
      }
    } else if (alliancePresetLabel === 'FFA') {
      next = [...islandAlliances] as SlotAlliances8;
    } else if (alliancePresetLabel === '2v2v2v2') {
      next = [1, 1, 1, 1, 2, 2, 2, 2];
    } else {
      next = [0, 0, 0, 0, 0, 0, 0, 0];
    }
    onUpdateSettings({ slotAlliances: next });
  };

  const handleCycleSeatAlliance = (seatIdx: number) => {
    if (!isHost || busyAction || isArmageddon) return;
    const next = [...slotAlliances] as SlotAlliances8;
    next[seatIdx] = (((next[seatIdx] ?? 0) + 1) % 5) as AllianceGroupId;
    onUpdateSettings({ slotAlliances: next });
  };

  return (
    <section
      aria-label="Active Hut Staging Bar"
      className="shrink-0 rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-slate-100 shadow-xl backdrop-blur-md"
    >
      <div className="flex items-stretch gap-3 overflow-x-auto">
        {/* TOP-LEFT ISOMETRIC 3D RADAR MINIMAP */}
        <div className="shrink-0 self-center">
          <LevelPreviewCanvas
            mapName={hut.mapName}
            levelOverride={activeCustomLevel}
            slotColors={hut.slotColors}
            slotEnabled={slotEnabled}
            slotOccupied={slotOccupied}
            slotSpawns={slotSpawns}
            slotAlliances={slotAlliances}
            maxPlayers={hut.maxPlayers}
            isHost={isHost}
            busyAction={busyAction}
            onSwapSpawns={handleSwapSpawns}
            onOpen3DPreview={() => setPreview3DOpen(true)}
          />
        </div>

        {/* MAPPACK & LEVEL FROSTED CARD */}
        <div className="flex w-[204px] shrink-0 flex-col justify-between gap-1.5 rounded-xl border border-white/10 bg-slate-950/45 p-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-display text-[11px] font-bold tracking-wide text-slate-200">
              {isArmageddon ? `Armageddon · ${armageddonSeedCode}` : 'MapPack & Level'}
            </span>
            <span className="font-mono-data text-[10px] font-semibold text-amber-300 tabular-nums whitespace-nowrap">
              {hut.playerCount}/{hut.maxPlayers} seated
            </span>
          </div>

          <select
            value={hut.mapPack}
            disabled={!isHost || busyAction || isArmageddon}
            aria-label="MapPack"
            onChange={(e) => {
              const nextPack = e.target.value as HutMapPack;
              const nextPackMaps: string[] = [];
              if (nextPack === 'Bastion Ridge Official') {
                nextPackMaps.push(...HUT_MAPS);
              }
              for (const m of publishedMaps) {
                if (m.mapPack === nextPack && !nextPackMaps.includes(m.title)) {
                  nextPackMaps.push(m.title);
                }
              }
              const nextMapName = nextPackMaps.includes(hut.mapName)
                ? hut.mapName
                : (nextPackMaps[0] ?? 'Pressured Point');
              onUpdateSettings({
                mapPack: nextPack,
                mapName: nextMapName,
              });
            }}
            className="h-6 w-full rounded-lg border border-white/10 bg-slate-900/85 px-2 text-[11px] text-slate-100 transition-colors focus:border-amber-400/60 focus:outline-none disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
          >
            {availableMapPacks.map((pack) => (
              <option key={pack} value={pack}>
                {pack}
              </option>
            ))}
          </select>

          <select
            value={hut.mapName}
            disabled={!isHost || busyAction || isArmageddon}
            aria-label="Level"
            onChange={(e) =>
              onUpdateSettings({
                mapName: e.target.value as HutMapName,
              })
            }
            className="h-6 w-full rounded-lg border border-white/10 bg-slate-900/85 px-2 text-[11px] text-slate-100 transition-colors focus:border-amber-400/60 focus:outline-none disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
          >
            {mapsInSelectedPack.map((map) => (
              <option key={map} value={map}>
                {isArmageddon
                  ? `${map} · 10m Elder Boss`
                  : `${map} (${hut.maxPlayers}p)`}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-slate-400">Ver</span>
              <select
                value={hut.gameVersion}
                disabled={!isHost || busyAction}
                aria-label="Game version"
                onChange={(e) =>
                  onUpdateSettings({
                    gameVersion: e.target.value as HutGameVersion,
                  })
                }
                className="h-5 w-[50px] rounded-md border border-white/10 bg-slate-900/85 px-1 font-mono-data text-[10px] text-slate-100 tabular-nums focus:border-amber-400/60 focus:outline-none disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
              >
                {HUT_GAME_VERSIONS.map((ver) => (
                  <option key={ver} value={ver}>
                    {ver}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={hut.nonRanked}
              disabled={!isHost || busyAction}
              onClick={() =>
                onUpdateSettings({
                  nonRanked: !hut.nonRanked,
                  ...(!hut.nonRanked ? { rankedClanGame: false } : {}),
                })
              }
              className={`inline-flex h-5 items-center gap-1 rounded-md border px-2 text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                hut.nonRanked
                  ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-slate-800/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>{hut.nonRanked ? 'Non-Ranked' : 'Ranked'}</span>
            </button>

            {matchingClanTag && (
              <button
                type="button"
                role="switch"
                aria-checked={hut.rankedClanGame}
                disabled={!isHost || busyAction}
                title={`2+ players wearing [${matchingClanTag}] are seated — toggle Ranked Clan Game`}
                onClick={() =>
                  onUpdateSettings({
                    rankedClanGame: !hut.rankedClanGame,
                    ...(!hut.rankedClanGame ? { nonRanked: false } : {}),
                  })
                }
                className={`inline-flex h-5 items-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                  hut.rankedClanGame
                    ? 'border-amber-400/50 bg-amber-500/25 text-amber-200'
                    : 'border-white/10 bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>Clan [{matchingClanTag}]</span>
              </button>
            )}
          </div>
        </div>

        {/* MATCH ACTIONS & 8 INTERACTIVE TRIBE PILLS */}
        <div className="flex min-w-[270px] flex-1 flex-col justify-between gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {isHost && (
                <>
                  <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-slate-800/60 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        lastEnabledKey && onToggleSeat(lastEnabledKey, false)
                      }
                      disabled={!lastEnabledKey || busyAction || seatBusyAction}
                      title="Remove tribe seat"
                      aria-label="Remove tribe seat"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <span className="font-mono-data px-1.5 text-[11px] font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                      {hut.maxPlayers} Tribes
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        nextDisabledKey && onToggleSeat(nextDisabledKey, true)
                      }
                      disabled={!nextDisabledKey || busyAction || seatBusyAction}
                      title="Add tribe seat"
                      aria-label="Add tribe seat"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-amber-500/20 hover:text-amber-200 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleShuffleColors}
                    disabled={busyAction}
                    title="Cycle tribe colors & Generals"
                    aria-label="Cycle tribe colors"
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/60 px-2.5 text-[11px] font-semibold text-amber-300 transition-colors hover:border-amber-400/40 hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <TribalColorsIcon className="h-3.5 w-3.5" />
                    <span>Colors</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRotateSpawns}
                    disabled={busyAction}
                    title="Rotate tribes across the map's General Spawn Areas — or click any glowing beacon on the radar"
                    aria-label="Rotate tribe spawn areas"
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/60 px-2.5 text-[11px] font-semibold text-sky-300 transition-colors hover:border-sky-400/40 hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <TribalSpawnsIcon className="h-3.5 w-3.5" />
                    <span>Spawns</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCycleAlliancePreset}
                    disabled={busyAction || isArmageddon}
                    title={
                      isArmageddon
                        ? 'All challengers are allied against the Elder Shaman (Fire Giant)'
                        : 'Cycle alliance presets (FFA, 2v2v2v2 Islands, 4v4) — or click any tribe pill below to set its Alliance'
                    }
                    aria-label={`Cycle alliance preset (${alliancePresetLabel})`}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-60 whitespace-nowrap ${
                      isArmageddon ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      alliancePresetLabel === 'FFA'
                        ? 'border-white/10 bg-slate-800/60 text-slate-200 hover:border-cyan-400/40 hover:bg-slate-800 hover:text-white'
                        : 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200 hover:border-cyan-300 hover:bg-cyan-500/25'
                    }`}
                  >
                    <TribalAllianceIcon className="h-3.5 w-3.5" />
                    <span>{alliancePresetLabel}</span>
                  </button>
                </>
              )}
              {!isHost && alliancePresetLabel !== 'FFA' && (
                <span className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 text-[11px] font-semibold text-cyan-200 whitespace-nowrap">
                  <TribalAllianceIcon className="h-3.5 w-3.5" />
                  <span>{alliancePresetLabel}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {isHost ? (
                <button
                  type="button"
                  onClick={onLaunchGame}
                  disabled={!canLaunch || busyAction}
                  title={
                    canLaunch
                      ? hut.maxPlayers === 1
                        ? `Train vs AI on ${hut.mapName}`
                        : `Launch ${hut.mapName} (${hut.playerCount}/${hut.maxPlayers})`
                      : `Waiting for ${neededPlayers} more player${neededPlayers === 1 ? '' : 's'} — click '-' down to 1 Tribe to train vs AI`
                  }
                  className={`inline-flex h-7 items-center justify-center rounded-lg px-3.5 font-display text-xs tracking-wider transition-all whitespace-nowrap shrink-0 ${
                    canLaunch
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold shadow-lg shadow-amber-500/25 hover:from-amber-400 hover:to-yellow-400 hover:shadow-amber-500/40 cursor-pointer'
                      : 'border border-white/10 bg-slate-800/60 text-slate-400 font-semibold cursor-not-allowed'
                  }`}
                >
                  {hut.maxPlayers === 1 ? 'START AI TRAINING' : 'START GAME'}
                </button>
              ) : (
                <span className="inline-flex h-7 items-center rounded-lg border border-white/10 bg-slate-800/60 px-2.5 font-mono-data text-[11px] font-medium text-slate-300 tabular-nums whitespace-nowrap">
                  {neededPlayers === 0
                    ? 'Ready · Host starting'
                    : `Waiting (${hut.playerCount}/${hut.maxPlayers})`}
                </span>
              )}

              <button
                type="button"
                onClick={onLeaveOrClose}
                disabled={busyAction}
                className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-rose-400/30 bg-rose-950/50 px-2.5 text-[11px] font-semibold text-rose-200 transition-colors hover:border-rose-400/60 hover:bg-rose-900/60 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <DoorOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{isHost ? 'Close Hut' : 'Leave Hut'}</span>
              </button>
            </div>
          </div>

          {/* 8 Interactive Rounded Tribal Emblem Pills */}
          <div
            aria-label="8-Player Tribe Seats and Generals"
            className="grid grid-cols-4 gap-1.5"
          >
            {hutSlots.map((seat, idx) => {
              const colorId = hut.slotColors[idx] ?? 'blue';
              const meta = TRIBE_COLOR_META[colorId];
              const enabled = slotEnabled[idx];
              const isAiSeat = !enabled;
              const groupId: AllianceGroupId = slotAlliances[idx] ?? 0;
              const groupMeta = ALLIANCE_GROUP_META[groupId];
              const occupantLabel = seat
                ? hut.hidePlayerNames && idx > 0
                  ? `Player ${idx + 1}`
                  : seat.displayName
                : enabled
                  ? 'Open'
                  : 'AI';
              const clickable = isHost && !busyAction && !isArmageddon;
              const seatSpawnNum = (slotSpawns[idx] ?? idx) + 1;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!clickable}
                  onClick={() => handleCycleSeatAlliance(idx)}
                  title={
                    clickable
                      ? `Seat ${idx + 1} (Base ${seatSpawnNum}) · ${meta.generalName} (${occupantLabel}) — ${groupMeta.label}. Click to cycle Alliance (FFA / A / B / C / D)`
                      : `Seat ${idx + 1} (Base ${seatSpawnNum}) · ${meta.generalName} (${meta.label} Tribe) — ${occupantLabel} · ${groupMeta.label}`
                  }
                  className={`flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left text-[10.5px] leading-tight transition-all ${
                    seat
                      ? 'border-white/20 bg-slate-800/80 text-slate-50 shadow-sm'
                      : enabled
                        ? 'border-white/10 bg-slate-800/60 text-slate-200'
                        : 'border-white/[0.06] bg-slate-900/55 text-slate-400'
                  } ${
                    clickable
                      ? 'hover:border-white/25 hover:bg-slate-800 cursor-pointer'
                      : 'cursor-default'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <TribeEmblemIcon colorId={colorId} className="h-4 w-4" />
                    <span className="truncate font-semibold">
                      {seat ? occupantLabel : meta.generalName.split(' ')[0]}
                    </span>
                    {isAiSeat && (
                      <span className="shrink-0 font-mono text-[8.5px] font-semibold text-slate-400">
                        AI
                      </span>
                    )}
                  </span>
                  <span
                    className={`shrink-0 rounded-md border px-1 py-[1px] font-mono text-[9px] font-bold leading-none ${groupMeta.badgeClass}`}
                  >
                    {groupId === 0 ? '·' : groupMeta.short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT-ALIGNED GAME LAUNCHER */}
        <MatchMakerLauncherDock
          variant="hut-bar"
          busyAction={busyAction}
          pendingInboxCount={pendingInboxCount}
          onOpenCommunitySite={onOpenCommunitySite}
          onOpenInbox={onOpenInbox}
          onOpenOptions={onOpenOptions}
        />
      </div>

      {preview3DOpen && (
        <Level3DPreviewModal
          mapName={hut.mapName}
          slotColors={hut.slotColors}
          slotEnabled={slotEnabled}
          slotOccupied={slotOccupied}
          customLevel={activeCustomLevel}
          onClose={() => setPreview3DOpen(false)}
        />
      )}
    </section>
  );
}
