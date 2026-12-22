import * as THREE from 'three';
import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  createEmptyLevelEntities,
  DEFAULT_SEA_LEVEL_WORD,
  GRID_POINTS,
  GRID_SIZE,
  HEIGHTMAP_BYTE_LENGTH,
  LEVEL1_CENTER_Z,
  LevelHeightmap,
  LevelTreePlacement,
  WORLD_HALF,
  WORLD_MIN_Z,
  WORLD_NORTH_SHIFT,
  WORLD_SPAN_X,
  WORLD_SPAN_Z,
} from '../levelData';
import { createTerrainSystem, TerrainSystem } from '../terrain';
import { createWaterTexture } from '../textures';
import { RiftLane, RiftTeam } from './types';

export const RIFT_EROSION_SECONDS = 45.0;
export const RIFT_HEIGHT_SCALE = 0.0175;
export const RIFT_BASE_SEA_WORD = DEFAULT_SEA_LEVEL_WORD; // 120 -> waterY = 2.1
export const RIFT_BASE_WATER_Y = RIFT_BASE_SEA_WORD * RIFT_HEIGHT_SCALE;

// All coordinates centered around (0, LEVEL1_CENTER_Z = -38) inside the real game world
const CZ = LEVEL1_CENTER_Z;

export const RIFT_MAP_BOUNDS = {
  minX: -102,
  maxX: 102,
  minZ: CZ - 102,
  maxZ: CZ + 102,
} as const;

// Classic diagonal Summoner's Rift base corners (Blue SW, Red NE)
export const BLUE_BASE_POS = { x: -67, z: CZ + 67 } as const;
export const RED_BASE_POS = { x: 67, z: CZ - 67 } as const;

// Classic River Pits (NW Baron-style Swamp Altar, SE Dragon-style Vault) & 4-Quadrant Jungle Objectives
export const OBJECTIVE_COORDS = {
  swampAltar: { x: -29, z: CZ - 29 }, // NW C-shaped River Pit
  vault: { x: 29, z: CZ + 29 }, // SE C-shaped River Pit
  stoneHead: { x: -14, z: CZ - 14 }, // Mid-NW River Shrine
  windTotem: { x: -45, z: CZ + 10 }, // Blue Top-Jungle Buff Clearing
  earthShrine: { x: 10, z: CZ + 45 }, // Blue Bot-Jungle Buff Clearing
  wildmenCamps: [
    { x: -45, z: CZ - 14 }, // West Jungle Camp
    { x: -16, z: CZ + 45 }, // South Jungle Camp
    { x: 16, z: CZ - 45 }, // North Jungle Camp
    { x: 45, z: CZ + 14 }, // East Jungle Camp
  ],
} as const;

export interface TowerSiteSpec {
  id: string;
  team: RiftTeam;
  lane: RiftLane;
  tier: 1 | 2 | 3;
  x: number;
  z: number;
}

// 9 Blue + 9 Red Guard Towers: Tier 1 (Outer), Tier 2 (Inner), Tier 3 (Base Gate)
export const TOWER_SITES: readonly TowerSiteSpec[] = [
  // Blue Top (West edge going North)
  { id: 'blue_top_3', team: 'blue', lane: 'top', tier: 3, x: -75, z: CZ + 38 },
  { id: 'blue_top_2', team: 'blue', lane: 'top', tier: 2, x: -77, z: CZ + 6 },
  { id: 'blue_top_1', team: 'blue', lane: 'top', tier: 1, x: -76, z: CZ - 34 },
  // Red Top (North edge going West)
  { id: 'red_top_1', team: 'red', lane: 'top', tier: 1, x: -34, z: CZ - 76 },
  { id: 'red_top_2', team: 'red', lane: 'top', tier: 2, x: 6, z: CZ - 77 },
  { id: 'red_top_3', team: 'red', lane: 'top', tier: 3, x: 38, z: CZ - 75 },

  // Blue Mid (SW -> NE diagonal)
  { id: 'blue_mid_3', team: 'blue', lane: 'mid', tier: 3, x: -46, z: CZ + 46 },
  { id: 'blue_mid_2', team: 'blue', lane: 'mid', tier: 2, x: -32, z: CZ + 32 },
  { id: 'blue_mid_1', team: 'blue', lane: 'mid', tier: 1, x: -17, z: CZ + 17 },
  // Red Mid (NE -> SW diagonal)
  { id: 'red_mid_1', team: 'red', lane: 'mid', tier: 1, x: 17, z: CZ - 17 },
  { id: 'red_mid_2', team: 'red', lane: 'mid', tier: 2, x: 32, z: CZ - 32 },
  { id: 'red_mid_3', team: 'red', lane: 'mid', tier: 3, x: 46, z: CZ - 46 },

  // Blue Bot (South edge going East)
  { id: 'blue_bot_3', team: 'blue', lane: 'bot', tier: 3, x: -38, z: CZ + 75 },
  { id: 'blue_bot_2', team: 'blue', lane: 'bot', tier: 2, x: -6, z: CZ + 77 },
  { id: 'blue_bot_1', team: 'blue', lane: 'bot', tier: 1, x: 34, z: CZ + 76 },
  // Red Bot (East edge going South)
  { id: 'red_bot_1', team: 'red', lane: 'bot', tier: 1, x: 76, z: CZ + 34 },
  { id: 'red_bot_2', team: 'red', lane: 'bot', tier: 2, x: 77, z: CZ - 6 },
  { id: 'red_bot_3', team: 'red', lane: 'bot', tier: 3, x: 75, z: CZ - 38 },
];

export const LANE_WAYPOINTS: Record<RiftLane, ReadonlyArray<{ x: number; z: number }>> = {
  top: [
    { x: -67, z: CZ + 67 },
    { x: -75, z: CZ + 42 },
    { x: -77, z: CZ + 0 },
    { x: -76, z: CZ - 48 },
    { x: -69, z: CZ - 69 },
    { x: -48, z: CZ - 76 },
    { x: 0, z: CZ - 77 },
    { x: 42, z: CZ - 75 },
    { x: 67, z: CZ - 67 },
  ],
  mid: [
    { x: -67, z: CZ + 67 },
    { x: -46, z: CZ + 46 },
    { x: -24, z: CZ + 24 },
    { x: 0, z: CZ + 0 },
    { x: 24, z: CZ - 24 },
    { x: 46, z: CZ - 46 },
    { x: 67, z: CZ - 67 },
  ],
  bot: [
    { x: -67, z: CZ + 67 },
    { x: -42, z: CZ + 75 },
    { x: 0, z: CZ + 77 },
    { x: 48, z: CZ + 76 },
    { x: 69, z: CZ + 69 },
    { x: 76, z: CZ + 48 },
    { x: 77, z: CZ + 0 },
    { x: 75, z: CZ - 42 },
    { x: 67, z: CZ - 67 },
  ],
};

// Sculpted Summoner's Rift Jungle Terrain Ridge Walls (capsule segments raising rocky forest dividers)
export interface RiftRidgeSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
  heightWord: number;
}

export const JUNGLE_RIDGES: readonly RiftRidgeSegment[] = [
  // Blue Top-Jungle dividers (around Wind Totem & West Wildmen Camp)
  { ax: -61, az: CZ + 18, bx: -54, bz: CZ - 6, width: 4.0, heightWord: 318 },
  { ax: -35, az: CZ + 20, bx: -28, bz: CZ + 5, width: 3.8, heightWord: 315 },
  { ax: -60, az: CZ - 28, bx: -45, bz: CZ - 38, width: 3.8, heightWord: 312 },
  { ax: -36, az: CZ - 4, bx: -24, bz: CZ - 10, width: 3.4, heightWord: 300 },

  // Blue Bot-Jungle dividers (around Earth Spirit Shrine & South Wildmen Camp)
  { ax: -18, az: CZ + 61, bx: 6, bz: CZ + 54, width: 4.0, heightWord: 318 },
  { ax: -20, az: CZ + 35, bx: -5, bz: CZ + 28, width: 3.8, heightWord: 315 },
  { ax: 28, az: CZ + 60, bx: 38, bz: CZ + 45, width: 3.8, heightWord: 312 },
  { ax: 4, az: CZ + 36, bx: 10, bz: CZ + 24, width: 3.4, heightWord: 300 },

  // Red Top-Jungle dividers (mirror of Blue Bot-Jungle)
  { ax: 18, az: CZ - 61, bx: -6, bz: CZ - 54, width: 4.0, heightWord: 318 },
  { ax: 20, az: CZ - 35, bx: 5, bz: CZ - 28, width: 3.8, heightWord: 315 },
  { ax: -28, az: CZ - 60, bx: -38, bz: CZ - 45, width: 3.8, heightWord: 312 },
  { ax: -4, az: CZ - 36, bx: -10, bz: CZ - 24, width: 3.4, heightWord: 300 },

  // Red Bot-Jungle dividers (mirror of Blue Top-Jungle)
  { ax: 61, az: CZ - 18, bx: 54, bz: CZ + 6, width: 4.0, heightWord: 318 },
  { ax: 35, az: CZ - 20, bx: 28, bz: CZ - 5, width: 3.8, heightWord: 315 },
  { ax: 60, az: CZ + 28, bx: 45, bz: CZ + 38, width: 3.8, heightWord: 312 },
  { ax: 36, az: CZ + 4, bx: 24, bz: CZ + 10, width: 3.4, heightWord: 300 },
];

// Elevation word constants (relative to seaLevelWord = 120, 1m = ~57.14 words)
const WORD_DEEP_ABYSS = 6; // Outer sky-island ocean abyss
const WORD_RIVER_BED = 98; // Shallow glistening diagonal river (-0.38m below waterY)
const WORD_LANE = 192; // Smooth grassy/earthen lane & jungle floor (+1.26m above waterY)
const WORD_JUNGLE_FLOOR = 198; // Slightly undulating lush forest floor
const WORD_BASE_TERRACE = 236; // Elevated Blue & Red base plateaus (+2.03m above waterY)
const WORD_BASE_WALL = 330; // Sculpted base rampart walls separating base & jungle
const WORD_RIM_CLIFF = 326; // Forested outer rim cliffs bordering Top & Bot lanes
const WORD_PIT_WALL = 342; // Iconic C-shaped Baron & Dragon pit cliff walls
const WORD_TOWER_MOUND = 296; // Subtle High-Ground Drum Tower plinths (+3.1m above waterY, +1.8m above lane)

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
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
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function distToPolyline(
  px: number,
  pz: number,
  pts: ReadonlyArray<{ x: number; z: number }>,
): number {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(px, pz, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
    if (d < minD) minD = d;
  }
  return minD;
}

function organicNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.075 + z * 0.045) * 0.45 +
    Math.cos(x * 0.05 - z * 0.085) * 0.35 +
    Math.sin((x - z) * 0.13) * 0.2
  );
}

/** Signed distance to a rounded square centered at (0, CZ) with half-size H and corner radius R. */
function sdRoundedSquare(wx: number, wz: number, halfSize: number, cornerRadius: number): number {
  const qx = Math.abs(wx) - (halfSize - cornerRadius);
  const qz = Math.abs(wz - CZ) - (halfSize - cornerRadius);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inn = Math.min(Math.max(qx, qz), 0);
  return out + inn - cornerRadius;
}

/**
 * Generates an authentic Summoner's Rift 256x256 Populous LevelHeightmap:
 * - Solid lush rounded-square floating continent framed by steep sky-island cliffs
 * - Single iconic diagonal river (NW -> SE) with shallow water & Mid crossing
 * - Two C-shaped carved river pits (NW Swamp Altar / Baron Pit, SE Vault / Dragon Pit)
 * - Raised SW Blue & NE Red base plateaus bordered by gated rampart walls
 * - Sculpted 4-quadrant jungle ridges separating clearings & winding paths
 */
export function createShamansRiftLevelMap(): LevelHeightmap {
  const buffer = new ArrayBuffer(HEIGHTMAP_BYTE_LENGTH);
  const words = new Uint16Array(buffer);
  const view = new DataView(buffer);
  let maxWord = RIFT_BASE_SEA_WORD + 120;

  const baseGates = [
    // Blue Base 3 Gates (Top, Mid, Bot)
    { x: -75, z: CZ + 40 },
    { x: -46, z: CZ + 46 },
    { x: -40, z: CZ + 75 },
    // Red Base 3 Gates (Top, Mid, Bot)
    { x: 40, z: CZ - 75 },
    { x: 46, z: CZ - 46 },
    { x: 75, z: CZ - 40 },
  ];

  const clearings = [
    OBJECTIVE_COORDS.windTotem,
    OBJECTIVE_COORDS.earthShrine,
    ...OBJECTIVE_COORDS.wildmenCamps,
    { x: 45, z: CZ - 10 }, // Mirror Red Bot-Jungle clearing
    { x: -10, z: CZ - 45 }, // Mirror Red Top-Jungle clearing
  ];

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
    const row = gz * GRID_SIZE;
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
      const n = organicNoise(wx, wz);

      // 1. Rounded-Square Floating Rift Continent Mask
      const sdMap = sdRoundedSquare(wx, wz, 92, 16) + n * 1.3;
      const continentMask = 1 - smoothstep(-1.5, 7.5, sdMap);

      if (continentMask <= 0.001) {
        const idx = row + gx;
        words[idx] = WORD_DEEP_ABYSS;
        view.setUint16(idx * 2, WORD_DEEP_ABYSS, true);
        continue;
      }

      // Base lush continent elevation
      let w = WORD_JUNGLE_FLOOR + n * 6;

      // 2. Outer Forested Perimeter Rim Cliffs (between lanes and floating drop-off)
      const rimBand = smoothstep(-10.5, -5.5, sdMap) * (1 - smoothstep(-1.0, 3.0, sdMap));
      if (rimBand > 0.001) {
        w = Math.max(w, w + (WORD_RIM_CLIFF + n * 16 - w) * rimBand);
      }

      // 3. Elevated Blue (SW) & Red (NE) Base Terraces + Curved Rampart Walls with 3 Gates
      const dBlue = Math.hypot(wx - BLUE_BASE_POS.x, wz - BLUE_BASE_POS.z);
      const dRed = Math.hypot(wx - RED_BASE_POS.x, wz - RED_BASE_POS.z);

      const blueBaseMask = 1 - smoothstep(26.5, 32.5, dBlue);
      const redBaseMask = 1 - smoothstep(26.5, 32.5, dRed);
      const anyBaseMask = Math.max(blueBaseMask, redBaseMask);
      if (anyBaseMask > 0.001) {
        w = w * (1 - anyBaseMask) + WORD_BASE_TERRACE * anyBaseMask;
      }

      // Curved rampart wall ring around each base (at radius ~30..34)
      const blueWallRing = Math.exp(-Math.pow((dBlue - 31.0) / 2.6, 2));
      const redWallRing = Math.exp(-Math.pow((dRed - 31.0) / 2.6, 2));
      let wallRing = Math.max(blueWallRing, redWallRing);
      if (wallRing > 0.02) {
        // Carve clean wide gate openings for Top, Mid, Bot lanes
        for (const g of baseGates) {
          const dg = Math.hypot(wx - g.x, wz - g.z);
          wallRing *= smoothstep(5.8, 9.6, dg);
        }
        w = Math.max(w, w + (WORD_BASE_WALL - w) * wallRing);
      }

      // 4. Sculpted 4-Quadrant Jungle Ridge Walls
      for (const r of JUNGLE_RIDGES) {
        const dr = distToSegment(wx, wz, r.ax, r.az, r.bx, r.bz);
        const ridgeMask = 1 - smoothstep(r.width * 0.48, r.width * 1.32, dr + n * 0.55);
        if (ridgeMask > 0.001) {
          w = Math.max(w, w + (r.heightWord + n * 12 - w) * ridgeMask);
        }
      }

      // 5. Diagonal River (NW -> SE) with Shallow Walkable Riverbed
      const dRiver = distToSegment(wx, wz, -60, CZ - 60, 60, CZ + 60);
      const riverHalfWidth = 7.4 + Math.sin((wx - (wz - CZ)) * 0.06) * 1.1;
      const riverMask = 1 - smoothstep(riverHalfWidth * 0.65, riverHalfWidth + 4.4, dRiver + n * 0.8);
      if (riverMask > 0.001) {
        // Slight shallow ford lift right at Mid Lane crossing (0, CZ)
        const dMidCross = Math.hypot(wx, wz - CZ);
        const fordBoost = (1 - smoothstep(6.0, 12.0, dMidCross)) * 14;
        const riverTarget = WORD_RIVER_BED + fordBoost;
        w = w * (1 - riverMask) + riverTarget * riverMask;
      }

      // 6. Iconic C-Shaped Baron (NW Swamp Altar) & Dragon (SE Vault) River Pits
      const pits = [
        { cx: OBJECTIVE_COORDS.swampAltar.x, cz: OBJECTIVE_COORDS.swampAltar.z, openAng: Math.PI * 0.25 }, // Open SE toward river
        { cx: OBJECTIVE_COORDS.vault.x, cz: OBJECTIVE_COORDS.vault.z, openAng: -Math.PI * 0.75 }, // Open NW toward river
      ];
      for (const pit of pits) {
        const dx = wx - pit.cx;
        const dz = wz - pit.cz;
        const dp = Math.hypot(dx, dz);

        // Pit interior basin (slightly below water/damp stone floor, walkable)
        const basinMask = 1 - smoothstep(7.2, 10.6, dp);
        if (basinMask > 0.001) {
          const pitFloor = WORD_RIVER_BED + 26; // Shallow wet stone pit floor
          w = w * (1 - basinMask) + pitFloor * basinMask;
        }

        // Curved C-shaped outer pit cliff wall (radius ~10.8..14.8, open toward river)
        const wallArc = Math.exp(-Math.pow((dp - 12.2) / 2.5, 2));
        if (wallArc > 0.02) {
          const ang = Math.atan2(dz, dx);
          let diff = Math.abs(ang - pit.openAng);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          const mouthOpen = smoothstep(0.68, 1.18, diff);
          const pitWallStrength = wallArc * mouthOpen;
          if (pitWallStrength > 0.01) {
            w = Math.max(w, w + (WORD_PIT_WALL + n * 10 - w) * pitWallStrength);
          }
        }
      }

      // 7. Carve & Smooth the Three Summoner's Rift Lanes (Top, Mid, Bot)
      const dTop = distToPolyline(wx, wz, LANE_WAYPOINTS.top);
      const dMid = distToPolyline(wx, wz, LANE_WAYPOINTS.mid);
      const dBot = distToPolyline(wx, wz, LANE_WAYPOINTS.bot);
      const minLaneD = Math.min(dTop, dMid, dBot);
      const laneMask = 1 - smoothstep(5.4, 9.2, minLaneD);
      if (laneMask > 0.001) {
        // Don't overwrite base terraces or the shallow mid river crossing
        const basePreserve = anyBaseMask;
        const riverPreserve = riverMask * 0.78;
        const laneBlend = laneMask * (1 - basePreserve) * (1 - riverPreserve);
        w = w * (1 - laneBlend) + WORD_LANE * laneBlend;
      }

      // 8. Smooth Jungle Camp Clearings so camps & shrines sit on clean flat glades
      for (const c of clearings) {
        const dc = Math.hypot(wx - c.x, wz - c.z);
        const clearMask = 1 - smoothstep(5.5, 9.2, dc);
        if (clearMask > 0.001) {
          w = w * (1 - clearMask) + WORD_LANE * clearMask;
        }
      }

      // Small Stone Head River Shrine Dais
      {
        const ds = Math.hypot(wx - OBJECTIVE_COORDS.stoneHead.x, wz - OBJECTIVE_COORDS.stoneHead.z);
        const daisMask = 1 - smoothstep(3.8, 7.2, ds);
        if (daisMask > 0.001) {
          w = Math.max(w, w + (WORD_LANE - 12 - w) * daisMask);
        }
      }

      // 9. Elevated Drum Tower Mounds (High Ground Advantage)
      for (const tower of TOWER_SITES) {
        const dt = Math.hypot(wx - tower.x, wz - tower.z);
        const moundMask = 1 - smoothstep(2.4, 6.6, dt);
        if (moundMask > 0.001) {
          const targetMound = tower.tier === 3 ? WORD_TOWER_MOUND + 16 : WORD_TOWER_MOUND;
          w = Math.max(w, w + (targetMound - w) * moundMask);
        }
      }

      // 10. Blend Continent Edge cleanly into Floating Sky-Island Abyss
      w = WORD_DEEP_ABYSS + (w - WORD_DEEP_ABYSS) * continentMask;

      const wordVal = Math.max(0, Math.min(1023, Math.round(w)));
      const idx = row + gx;
      words[idx] = wordVal;
      view.setUint16(idx * 2, wordVal, true);
      if (wordVal > maxWord) maxWord = wordVal;
    }
  }

  const entities = createEmptyLevelEntities();
  entities.team1Spawn = { x: BLUE_BASE_POS.x, z: BLUE_BASE_POS.z };
  entities.team2Spawn = { x: RED_BASE_POS.x, z: RED_BASE_POS.z };

  return {
    filename: 'Shamans Rift',
    isDefaultSixPlane: false,
    buffer,
    words,
    heightScale: RIFT_HEIGHT_SCALE,
    seaLevelWord: RIFT_BASE_SEA_WORD,
    waterY: RIFT_BASE_WATER_Y,
    maxWord,
    entities,
  };
}

/**
 * Generates authentic Populous forest tree placements lining the outer Summoner's Rift
 * rim cliffs, sculpted jungle ridges, and curved Baron/Dragon pit walls.
 */
export function createShamansRiftTrees(): LevelTreePlacement[] {
  const trees: LevelTreePlacement[] = [];
  const used: Array<{ x: number; z: number }> = [];

  const isClearForTree = (x: number, z: number): boolean => {
    // Never inside lanes
    if (distToPolyline(x, z, LANE_WAYPOINTS.top) < 8.8) return false;
    if (distToPolyline(x, z, LANE_WAYPOINTS.mid) < 8.8) return false;
    if (distToPolyline(x, z, LANE_WAYPOINTS.bot) < 8.8) return false;
    // Never inside river
    if (distToSegment(x, z, -60, CZ - 60, 60, CZ + 60) < 9.5) return false;
    // Never inside base plateaus
    if (Math.hypot(x - BLUE_BASE_POS.x, z - BLUE_BASE_POS.z) < 28) return false;
    if (Math.hypot(x - RED_BASE_POS.x, z - RED_BASE_POS.z) < 28) return false;
    // Never inside pit interiors
    if (Math.hypot(x - OBJECTIVE_COORDS.swampAltar.x, z - OBJECTIVE_COORDS.swampAltar.z) < 10.5) {
      return false;
    }
    if (Math.hypot(x - OBJECTIVE_COORDS.vault.x, z - OBJECTIVE_COORDS.vault.z) < 10.5) return false;
    // Never too close to towers
    for (const t of TOWER_SITES) {
      if (Math.hypot(x - t.x, z - t.z) < 7.0) return false;
    }
    // Keep nice spacing between trees
    for (const u of used) {
      if (Math.hypot(x - u.x, z - u.z) < 4.6) return false;
    }
    return true;
  };

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const tryAdd = (x: number, z: number, tier: LevelTreePlacement['sizeTier']) => {
    if (!isClearForTree(x, z)) return;
    if (sdRoundedSquare(x, z, 90, 16) > 0) return;
    used.push({ x, z });
    trees.push({ x, z, sizeTier: tier, rotY: rand() * Math.PI * 2 });
  };

  // 1. Dense Lush Forest Rim around all 4 edges of the Rift continent
  for (let t = -84; t <= 84; t += 6.2) {
    const j1 = (rand() - 0.5) * 2.4;
    const j2 = (rand() - 0.5) * 2.4;
    const tier = rand() > 0.45 ? 'large' : 'medium';
    tryAdd(-86 + j1, CZ + t + j2, tier); // West forest wall
    tryAdd(86 + j2, CZ + t + j1, tier); // East forest wall
    tryAdd(t + j1, CZ - 86 + j2, tier); // North forest wall
    tryAdd(t + j2, CZ + 86 + j1, tier); // South forest wall
  }

  // 2. Sculpted Jungle Ridge Forests (defining the 4 iconic jungle quadrants)
  for (const r of JUNGLE_RIDGES) {
    const len = Math.hypot(r.bx - r.ax, r.bz - r.az);
    const steps = Math.max(2, Math.round(len / 5.4));
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const x = r.ax + (r.bx - r.ax) * f + (rand() - 0.5) * 2.2;
      const z = r.az + (r.bz - r.az) * f + (rand() - 0.5) * 2.2;
      const tier = rand() > 0.6 ? 'large' : rand() > 0.25 ? 'medium' : 'small';
      tryAdd(x, z, tier);
    }
  }

  // 3. Curved Baron (NW) & Dragon (SE) Pit Rim Trees
  const pitSpecs = [
    { cx: OBJECTIVE_COORDS.swampAltar.x, cz: OBJECTIVE_COORDS.swampAltar.z, openAng: Math.PI * 0.25 },
    { cx: OBJECTIVE_COORDS.vault.x, cz: OBJECTIVE_COORDS.vault.z, openAng: -Math.PI * 0.75 },
  ];
  for (const p of pitSpecs) {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      let diff = Math.abs(ang - p.openAng);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.05) continue;
      const rad = 12.6 + (rand() - 0.5) * 1.5;
      tryAdd(p.cx + Math.cos(ang) * rad, p.cz + Math.sin(ang) * rad, rand() > 0.5 ? 'medium' : 'large');
    }
  }

  return trees;
}

/**
 * Wraps the game's real TerrainSystem with Shamans Rift mechanics:
 * - Animated Populous water surface filling the diagonal river & pits (rises +0.5m per Tidal Surge)
 * - 45-second natural terrain erosion interpolating modified heightmap words back to base
 * - Landbridge, Erode, Earthwalker, Shockwave, Volcano, Earthquake
 */
export class ShamansRiftTerrainController {
  readonly system: TerrainSystem;
  readonly waterPlane: THREE.Mesh;
  readonly waterTex: THREE.CanvasTexture;

  readonly baseWords: Uint16Array;
  private workWords: Uint16Array;
  private modifiedAt: Float32Array;
  private modifiedFrom: Float32Array;
  private dirty = false;
  private erosionSyncAccum = 0;

  waterY: number = RIFT_BASE_WATER_Y;
  private targetWaterY: number = RIFT_BASE_WATER_Y;
  seaLevelDelta = 0;

  constructor(maxAnisotropy: number) {
    const initialMap = createShamansRiftLevelMap();
    this.system = createTerrainSystem(maxAnisotropy, initialMap);

    this.baseWords = new Uint16Array(initialMap.words);
    this.workWords = new Uint16Array(initialMap.words);
    this.modifiedAt = new Float32Array(GRID_POINTS);
    this.modifiedFrom = new Float32Array(GRID_POINTS);
    this.modifiedAt.fill(-9999);

    // Animated glistening river & surrounding floating-realm water surface
    this.waterTex = createWaterTexture(maxAnisotropy);
    this.waterTex.repeat.set(14, 14);
    const riverGeo = new THREE.PlaneGeometry(WORLD_SPAN_X * 0.56, WORLD_SPAN_Z * 0.64, 1, 1);
    riverGeo.rotateX(-Math.PI / 2);
    const riverMat = new THREE.MeshStandardMaterial({
      map: this.waterTex,
      color: 0x2b8ec4,
      emissive: 0x082a45,
      emissiveIntensity: 0.34,
      roughness: 0.22,
      metalness: 0.16,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.waterPlane = new THREE.Mesh(riverGeo, riverMat);
    this.waterPlane.position.set(0, this.waterY, -WORLD_NORTH_SHIFT);
    this.waterPlane.receiveShadow = true;
    this.waterPlane.renderOrder = 2;
    this.system.group.add(this.waterPlane);
  }

  resetToBase(): void {
    this.waterY = RIFT_BASE_WATER_Y;
    this.targetWaterY = RIFT_BASE_WATER_Y;
    this.seaLevelDelta = 0;
    const map = this.system.getLevelMap();
    map.seaLevelWord = RIFT_BASE_SEA_WORD;
    map.waterY = RIFT_BASE_WATER_Y;
    this.waterPlane.position.y = this.waterY;

    this.workWords.set(this.baseWords);
    this.modifiedFrom.set(this.baseWords);
    this.modifiedAt.fill(-9999);
    this.system.setHeightmapWords(this.workWords, false);
    this.dirty = false;
  }

  raiseSeaLevel(delta = 0.5): void {
    this.targetWaterY += delta;
  }

  getHeight(wx: number, wz: number): number {
    const sample = this.system.sampleHeight(wx, wz);
    if (sample) return sample.y;
    return WORD_DEEP_ABYSS * RIFT_HEIGHT_SCALE;
  }

  isDeepWater(wx: number, wz: number): boolean {
    return this.getHeight(wx, wz) < this.waterY - 1.5;
  }

  isShallowWater(wx: number, wz: number): boolean {
    const h = this.getHeight(wx, wz);
    return h < this.waterY + 0.08 && h >= this.waterY - 1.5;
  }

  private worldToGrid(wx: number, wz: number): { gx: number; gz: number } {
    return {
      gx: clamp((wx + WORLD_HALF) / CELL_WORLD_SIZE_X, 0, GRID_SIZE - 1),
      gz: clamp((wz - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z, 0, GRID_SIZE - 1),
    };
  }

  private modifyWord(idx: number, nextWord: number, simTime: number): void {
    const clamped = Math.max(0, Math.min(720, Math.round(nextWord)));
    this.workWords[idx] = clamped;
    this.modifiedFrom[idx] = clamped;
    this.modifiedAt[idx] = simTime;
    this.dirty = true;
  }

  private forEachGridInBounds(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    fn: (idx: number, wx: number, wz: number) => void,
  ): void {
    const gMin = this.worldToGrid(minX, minZ);
    const gMax = this.worldToGrid(maxX, maxZ);
    const ix0 = Math.max(0, Math.floor(gMin.gx));
    const ix1 = Math.min(GRID_SIZE - 1, Math.ceil(gMax.gx));
    const iz0 = Math.max(0, Math.floor(gMin.gz));
    const iz1 = Math.min(GRID_SIZE - 1, Math.ceil(gMax.gz));

    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = iz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
      const row = iz * GRID_SIZE;
      for (let ix = ix0; ix <= ix1; ix++) {
        const wx = ix * CELL_WORLD_SIZE_X - WORLD_HALF;
        fn(row + ix, wx, wz);
      }
    }
  }

  private getCurrentSeaWord(): number {
    return this.waterY / RIFT_HEIGHT_SCALE;
  }

  /** Syncs any heightmap changes made directly by TerrainSystem.castLandbridge / castErode into our 45s erosion tracker */
  private recordExternalChanges(simTime: number): void {
    const liveWords = this.system.getLevelMap().words;
    for (let i = 0; i < GRID_POINTS; i++) {
      const w = liveWords[i];
      if (w !== this.workWords[i]) {
        this.workWords[i] = w;
        this.modifiedFrom[i] = w;
        this.modifiedAt[i] = simTime;
      }
    }
  }

  /** [3] Authentic Populous point-to-point Landbridge (smooth ramps, hill connections, water causeways) */
  castLandbridge(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    simTime: number,
  ): { modified: boolean; bridgePoints: THREE.Vector3[] } {
    const res = this.system.castLandbridge(ax, az, bx, bz);
    if (res.modified) {
      this.recordExternalChanges(simTime);
    }
    return res;
  }

  /** [4] Authentic Populous progressive Erode weathering pulse (crumbles mounds & floods low land into ocean) */
  castErodePulse(
    cx: number,
    cz: number,
    radius: number,
    simTime: number,
    options: { stepStrength?: number; pulseIndex: number; seed: number; comboMult?: number },
  ): {
    modified: boolean;
    sunkToWater: boolean;
    submergedPoints: Array<{ x: number; z: number }>;
  } {
    const res = this.system.castErode(cx, cz, radius, options);
    // Allow repeated ocean-flooding pulses to carve submerged spots slightly deeper into drowning water
    const map = this.system.getLevelMap();
    const seaW = map.seaLevelWord;
    const deepFloor = Math.max(8, seaW - 105);
    const liveWords = map.words;
    let deepened = false;
    this.forEachGridInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius * 0.78) return;
      const cur = liveWords[idx];
      if (cur <= seaW - 10 && cur > deepFloor) {
        const f = 1 - smoothstep(radius * 0.25, radius * 0.78, d);
        const next = Math.max(deepFloor, Math.round(cur - 22 * f));
        if (next < cur) {
          liveWords[idx] = next;
          deepened = true;
        }
      }
    });
    if (deepened) {
      this.system.setHeightmapWords(liveWords, false);
    }
    if (res.modified || deepened) {
      this.recordExternalChanges(simTime);
    }
    return {
      modified: res.modified || deepened,
      sunkToWater: res.sunkToWater || deepened,
      submergedPoints: res.submergedPoints,
    };
  }

  /** Earth Spirit Shrine passive buff — lifts walkable earth underfoot */
  raiseEarthwalkerStep(cx: number, cz: number, simTime: number): void {
    const radius = 5.2;
    const padW = Math.max(WORD_LANE, this.getCurrentSeaWord() + 70);
    this.forEachGridInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const cur = this.workWords[idx];
      if (cur >= padW) return;
      const t = 1 - smoothstep(radius * 0.4, radius, d);
      this.modifyWord(idx, cur + (padW - cur) * t, simTime);
    });
  }

  /** Worship Stone Head Tectonic Shockwave — levels enemy mounds & fills moats */
  applyShockwavePulse(cx: number, cz: number, simTime: number, radius = 12.0): void {
    const levelW = Math.max(WORD_LANE, this.getCurrentSeaWord() + 68);
    this.forEachGridInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const t = 1 - smoothstep(radius * 0.3, radius, d);
      const cur = this.workWords[idx];
      this.modifyWord(idx, cur + (levelW - cur) * t * 0.92, simTime);
    });
    this.flushNow();
  }

  /** Vault Relic: Volcano — raises a tall volcanic crater cone */
  castVolcano(cx: number, cz: number, simTime: number): void {
    const radius = 17.0;
    const seaW = this.getCurrentSeaWord();
    this.forEachGridInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const u = d / radius;
      const cone = Math.max(0, 1 - u);
      const craterDip = u < 0.28 ? (0.28 - u) * 320 : 0;
      const volcanoW = seaW + 70 + cone * 360 - craterDip;
      const t = 1 - smoothstep(radius * 0.55, radius, d);
      const cur = this.workWords[idx];
      this.modifyWord(idx, cur + (volcanoW - cur) * t, simTime);
    });
    this.flushNow();
  }

  /** Vault Relic: Earthquake — tears a jagged tectonic chasm & shatters mounds */
  castEarthquake(cx: number, cz: number, simTime: number): void {
    const radius = 19.5;
    const seaW = this.getCurrentSeaWord();
    const trenchW = Math.max(0, seaW - 150);
    this.forEachGridInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const dx = wx - cx;
      const dz = wz - cz;
      const fissureD = Math.abs(dx * 0.72 + dz * 0.69 + Math.sin(dx * 0.28) * 1.8);
      const t = 1 - smoothstep(radius * 0.5, radius, d);
      const cur = this.workWords[idx];
      if (fissureD < 4.4) {
        this.modifyWord(idx, cur + (trenchW - cur) * t, simTime);
      } else {
        const rumble = Math.sin(wx * 0.45) * Math.cos(wz * 0.45) * 36;
        const target = Math.min(cur, WORD_LANE - 12) + rumble * t;
        this.modifyWord(idx, target, simTime);
      }
    });
    this.flushNow();
  }

  private flushNow(): void {
    if (!this.dirty) return;
    this.system.setHeightmapWords(this.workWords, false);
    this.dirty = false;
  }

  update(dt: number, simTime: number): void {
    this.system.update(simTime);
    this.waterTex.offset.x = (simTime * 0.016) % 1;
    this.waterTex.offset.y = (simTime * 0.016) % 1;

    if (Math.abs(this.targetWaterY - this.waterY) > 0.001) {
      const step = Math.min(dt * 0.45, Math.abs(this.targetWaterY - this.waterY));
      this.waterY += Math.sign(this.targetWaterY - this.waterY) * step;
      this.seaLevelDelta = Math.max(0, this.waterY - RIFT_BASE_WATER_Y);
      this.waterPlane.position.y = this.waterY;
      const map = this.system.getLevelMap();
      map.waterY = this.waterY;
      map.seaLevelWord = Math.round(this.waterY / RIFT_HEIGHT_SCALE);
      this.dirty = true;
    }

    // Natural 45-second terrain erosion back to base Summoner's Rift shape
    this.erosionSyncAccum += dt;
    if (this.erosionSyncAccum >= 0.16) {
      this.erosionSyncAccum = 0;
      for (let i = 0; i < GRID_POINTS; i++) {
        const modTime = this.modifiedAt[i];
        if (modTime < -1000) continue;
        const age = simTime - modTime;
        const base = this.baseWords[i];
        if (age >= RIFT_EROSION_SECONDS) {
          this.workWords[i] = base;
          this.modifiedFrom[i] = base;
          this.modifiedAt[i] = -9999;
          this.dirty = true;
        } else if (age > 0) {
          const frac = age / RIFT_EROSION_SECONDS;
          const eased = frac * frac * (3 - 2 * frac);
          const next = Math.round(this.modifiedFrom[i] + (base - this.modifiedFrom[i]) * eased);
          if (next !== this.workWords[i]) {
            this.workWords[i] = next;
            this.dirty = true;
          }
        }
      }
      if (this.dirty) {
        this.flushNow();
      }
    }
  }

  dispose(): void {
    this.waterPlane.geometry.dispose();
    (this.waterPlane.material as THREE.Material).dispose();
    this.waterTex.dispose();
    this.system.dispose();
  }
}
