import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Flame, Lock, RotateCcw, Swords, Trophy } from 'lucide-react';
import {
  getResolutionPreset,
  resolveEffectivePixelRatio,
  shouldEnableShadows,
  subscribeResolutionPreset,
} from '../game/graphicsQuality';
import {
  ARMAGEDDON_MAP_NAME,
  formatArmageddonSeedCode,
  getDailyArmageddonDateKey,
  getDailyArmageddonSeed,
} from '../game/armageddonChallenge';
import {
  createGeneralSpriteAtlas,
  GeneralFacingDir,
  GeneralSpriteAtlas,
  GeneralSpriteFrameCache,
  GeneralSpriteVariant,
} from '../game/generalSprites';
import {
  BuildingTeam,
  createGeneralSpawnPointMesh,
  createLobbyHutVisualFactory,
  HutAnimatedParts,
} from '../game/huts';
import {
  createKnightSpriteAtlas,
  KnightFacingDir,
  KnightSpriteAtlas,
  KnightSpriteFrameCache,
} from '../game/knightSprites';
import {
  createSpecialistSpriteAtlas,
  SpecialistFacingDir,
  SpecialistSpriteAtlas,
  SpecialistSpriteFrameCache,
} from '../game/specialistSprites';
import {
  createCliffTexture,
  createContactShadowTexture,
  createGrassTexture,
  createGuardTowerRootBaseTexture,
  createHutThatchTexture,
  createLevel1PalisadeTexture,
  createMossyRoofTexture,
  createRampStoneTexture,
  createWaterTexture,
  drawTribeEmblemGlyph,
} from '../game/textures';
import {
  createWildmanSpriteAtlas,
  WildmanFacingDir,
  WildmanSpriteAtlas,
  WildmanSpriteFrameCache,
} from '../game/wildmanSprites';
import {
  createReincarnationCircle,
  createVillagePropMaterials,
  disposePropGroupGeometries,
  disposeVillagePropMaterials,
  VillagePropMaterials,
} from '../game/villageProps';
import { updateVillageAnimations } from '../game/animateVillageProps';
import pressuredPointRaw from '../game/levels/pressuredPoint.json?raw';
import {
  parseLevelPackageString,
  sampleHeightmapAt,
  type LevelHeightmap,
} from '../game/levelData';
import { attachBuildingModel } from '../sphere/game/modelAssets';
import {
  DEFAULT_SLOT_COLORS,
  getHutSlots,
  HutRoom,
  LobbyPlayer,
  TRIBE_COLOR_META,
} from '../services/lobbyService';
import {
  RANK_TEXT_COLOR,
  RankIcon,
  RankIconId,
  resolveDisplayIconId,
  resolveDisplayRankLabel,
} from './RankIcon';
import { TribalLaunchSinglePlayerIcon } from './TribalTechIcons';
import {
  animateShamansRiftPortal,
  createShamansRiftPortal,
  ShamansRiftPortalModel,
} from '../game/shamansRiftPortalModel';

const ARMAGEDDON_HUT_SLOT = 0; // Far-left: Test - Armageddon Hut
const SHAMANS_RIFT_HUT_SLOT = 6; // Right-side: Shamans Rift 6 (3D Portal)
const SINGLEPLAYER_HUT_SLOT = 7; // Far-right: Singleplayer 7

interface MatchMakerVillageCanvasProps {
  onlinePlayers: LobbyPlayer[];
  openHuts: HutRoom[];
  activeHutId: string | null;
  profile: LobbyPlayer | null;
  busyAction: boolean;
  compact: boolean;
  passwordPromptHutId: string | null;
  joinPasswordDraft: string;
  onJoinPasswordDraftChange: (value: string) => void;
  onCancelPasswordPrompt: () => void;
  onCreateHut: () => void;
  onJoinHut: (hut: HutRoom, enteredPassword?: string) => void;
  onLaunchSinglePlayer?: () => void;
  onLaunchShamansRift?: () => void;
  onOpenArmageddonHut?: () => void;
  onOpenArmageddonLeaderboard?: () => void;
  localPlayerGeneralVariant?: GeneralSpriteVariant;
}

interface HutPlotSpec {
  index: number;
  x: number;
  z: number;
  rotY: number;
  doorX: number;
  doorZ: number;
}

const GENERAL_SPAWN_X = 0;
const GENERAL_SPAWN_Z = 8.2;

// Ordered strictly left-to-right across the village island:
// Test - Armageddon Hut, Hut 1, Hut 2, Hut 3, Hut 4, Hut 5, Shamans Rift 6, Singleplayer 7
const RAW_HUT_COORDS: ReadonlyArray<readonly [number, number]> = [
  [-22.2, 1.8],   // Slot 0: Test - Armageddon Hut
  [-17.2, -9.2],  // Slot 1: Hut 1
  [-15.2, 11.2],  // Slot 2: Hut 2
  [-5.8, -12.6],  // Slot 3: Hut 3
  [5.8, -12.6],   // Slot 4: Hut 4
  [15.2, 11.2],   // Slot 5: Hut 5
  [17.2, -9.2],   // Slot 6: Shamans Rift 6 (Portal)
  [22.2, 1.8],    // Slot 7: Singleplayer 7
];

const HUT_PLOTS: readonly HutPlotSpec[] = RAW_HUT_COORDS.map(([x, z], index) => {
  const dx = GENERAL_SPAWN_X - x;
  const dz = GENERAL_SPAWN_Z - z;
  const dist = Math.hypot(dx, dz) || 1;
  const rotY = Math.atan2(dx, dz);
  const doorOffset = 3.75;
  return {
    index,
    x,
    z,
    rotY,
    doorX: x + (dx / dist) * doorOffset,
    doorZ: z + (dz / dist) * doorOffset,
  };
});

// Each of the 8 interactive village huts has its own distinct authentic in-game tribe & stage
const DEFAULT_HUT_STYLES: ReadonlyArray<{ stage: 1 | 2 | 3; team: BuildingTeam }> = [
  { stage: 1, team: 2 }, // Slot 0: Test - Armageddon Hut (Red Stage 1)
  { stage: 1, team: 1 }, // Slot 1: Hut 1 (Blue Stage 1)
  { stage: 2, team: 2 }, // Slot 2: Hut 2 (Red Stage 2)
  { stage: 2, team: 4 }, // Slot 3: Hut 3 (Green Stage 2)
  { stage: 1, team: 3 }, // Slot 4: Hut 4 (Yellow Stage 1)
  { stage: 3, team: 2 }, // Slot 5: Hut 5 (Red Stage 3)
  { stage: 3, team: 1 }, // Slot 6: Shamans Rift 6 (3D Portal)
  { stage: 3, team: 3 }, // Slot 7: Singleplayer 7 (Yellow/Gold Stage 3)
];

// --- High-poly village terrain -------------------------------------------------
// The lobby island is displaced with the live Pressured Point (Middle Ground)
// heightmap so the MatchMaker village sits on the same land the match uses.
const TERRAIN_PAD_HEIGHT = 0.02;
const TERRAIN_RX = 40;
const TERRAIN_RZ = 27;
const TERRAIN_WORLD_SCALE = 1.12;
const TERRAIN_WORLD_CZ = -38;

const TERRAIN_FLAT_SPOTS: ReadonlyArray<{ x: number; z: number; r: number }> = [
  { x: GENERAL_SPAWN_X, z: GENERAL_SPAWN_Z, r: 7.5 },
  ...HUT_PLOTS.map((p) => ({ x: p.x, z: p.z, r: 5.0 })),
  // Guard Towers
  { x: -28.5, z: -7.8, r: 3.6 },
  { x: 28.5, z: -7.8, r: 3.6 },
  { x: -25.2, z: 11.6, r: 3.6 },
  { x: 25.2, z: 11.6, r: 3.6 },
  { x: -12.6, z: -18.2, r: 3.6 },
  { x: 12.6, z: -18.2, r: 3.6 },
  // Training Huts
  { x: -23.2, z: -13.6, r: 3.4 },
  { x: 23.2, z: -13.6, r: 3.4 },
  { x: -8.2, z: 16.0, r: 3.4 },
  { x: 8.2, z: 16.0, r: 3.4 },
  // Totems & torch braziers
  { x: -6.2, z: 4.4, r: 1.7 },
  { x: 6.2, z: 4.4, r: 1.7 },
  { x: -11.8, z: -5.2, r: 1.7 },
  { x: 11.8, z: -5.2, r: 1.7 },
  { x: -18.8, z: 6.4, r: 1.7 },
  { x: 18.8, z: 6.4, r: 1.7 },
  { x: -4.8, z: 5.6, r: 1.5 },
  { x: 4.8, z: 5.6, r: 1.5 },
  { x: -4.8, z: 10.9, r: 1.5 },
  { x: 4.8, z: 10.9, r: 1.5 },
  { x: -10.8, z: -9.4, r: 1.5 },
  { x: 10.8, z: -9.4, r: 1.5 },
];

const terrainSmoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let villageTerrainMap: LevelHeightmap | null | undefined;
const villageTerrainNormal = new THREE.Vector3();
let villageTerrainCalib: { mid: number; gain: number } | null = null;

function getVillageTerrainMap(): LevelHeightmap | null {
  if (villageTerrainMap === undefined) {
    try {
      villageTerrainMap = parseLevelPackageString(
        pressuredPointRaw,
        'pressuredPoint.json',
      );
    } catch {
      villageTerrainMap = null;
    }
  }
  return villageTerrainMap;
}

function villageTerrainHeight(x: number, z: number): number {
  const map = getVillageTerrainMap();
  if (!map) return TERRAIN_PAD_HEIGHT;
  if (!villageTerrainCalib) {
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = 0; i <= 8; i++) {
      for (let j = 0; j <= 6; j++) {
        const sx = -TERRAIN_RX + (i / 8) * TERRAIN_RX * 2;
        const sz = -TERRAIN_RZ + (j / 6) * TERRAIN_RZ * 2;
        const s = sampleHeightmapAt(
          map,
          sx * TERRAIN_WORLD_SCALE,
          TERRAIN_WORLD_CZ + sz * TERRAIN_WORLD_SCALE,
          villageTerrainNormal,
        );
        if (s) {
          if (s.y < mn) mn = s.y;
          if (s.y > mx) mx = s.y;
        }
      }
    }
    if (!Number.isFinite(mn) || !Number.isFinite(mx)) {
      mn = 1.2;
      mx = 3.4;
    }
    villageTerrainCalib = {
      mid: (mn + mx) / 2,
      gain: 1.3 / Math.max(0.5, mx - mn),
    };
  }
  const { mid, gain } = villageTerrainCalib;
  const s = sampleHeightmapAt(
    map,
    x * TERRAIN_WORLD_SCALE,
    TERRAIN_WORLD_CZ + z * TERRAIN_WORLD_SCALE,
    villageTerrainNormal,
  );
  let h = s ? 0.02 + (s.y - mid) * gain : TERRAIN_PAD_HEIGHT;
  h = Math.max(0.015, Math.min(0.85, h));

  // Flatten building pads, plaza and walking paths
  let flat = 0;
  for (const f of TERRAIN_FLAT_SPOTS) {
    const d = Math.hypot(x - f.x, z - f.z);
    const m = 1 - terrainSmoothstep(f.r * 0.55, f.r, d);
    if (m > flat) flat = m;
  }
  for (const p of HUT_PLOTS) {
    const ex = p.doorX - GENERAL_SPAWN_X;
    const ez = p.doorZ - GENERAL_SPAWN_Z;
    const len2 = ex * ex + ez * ez || 1;
    let t = ((x - GENERAL_SPAWN_X) * ex + (z - GENERAL_SPAWN_Z) * ez) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = GENERAL_SPAWN_X + ex * t;
    const pz = GENERAL_SPAWN_Z + ez * t;
    const d = Math.hypot(x - px, z - pz);
    const m = 1 - terrainSmoothstep(1.5, 2.7, d);
    if (m > flat) flat = m;
  }
  if (flat > 0) h = h * (1 - flat) + TERRAIN_PAD_HEIGHT * flat;

  // Coastal cliff falloff beyond the village rim (sinks below the ocean plane)
  const e = Math.sqrt((x / TERRAIN_RX) ** 2 + (z / TERRAIN_RZ) ** 2);
  if (e > 0.93) {
    const t = terrainSmoothstep(0.93, 1.16, e);
    h = h * (1 - t) - 2.4 * t;
  }
  return h;
}

type SpriteKind =
  | 'wildman'
  | 'knight'
  | 'warrior'
  | 'firewarrior'
  | 'spy'
  | 'preacher'
  | 'high_shaman'
  | 'yellow_shaman'
  | 'creator'
  | 'red_wizard'
  | 'solar_warlord'
  | 'jade_oracle'
  | 'iron_dreadlord'
  | 'glacier_sovereign'
  | 'arcane_sage'
  | 'thor'
  | 'azure_general'
  | 'void_sovereign';

function playerToSpriteKind(_player: LobbyPlayer): SpriteKind {
  // Everyone in the MatchMaker village walks around as a Brave sprite while rankings are off.
  return 'knight';
}

function rankToHutTeam(iconId: RankIconId): BuildingTeam {
  switch (iconId) {
    case 'moderator':
    case 'firewarrior':
      return 2;
    case 'admin':
    case 'yellow_shaman':
    case 'creator':
      return 3;
    case 'map_pack_admin':
    case 'warrior':
    case 'preacher':
      return 4;
    case 'tribal_admin':
    default:
      return 1;
  }
}

function getSpawnSlotPosition(slotOrder: number, total: number): { x: number; z: number } {
  if (total <= 1) {
    return { x: GENERAL_SPAWN_X, z: GENERAL_SPAWN_Z };
  }
  const ringCount = Math.max(6, Math.min(12, total));
  const ring = Math.floor(slotOrder / 10);
  const angle = ((slotOrder % ringCount) / ringCount) * Math.PI * 2 + ring * 0.45 + 0.35;
  const radius = ring === 0 ? 1.85 : 2.85;
  return {
    x: GENERAL_SPAWN_X + Math.cos(angle) * radius,
    z: GENERAL_SPAWN_Z + Math.sin(angle) * radius,
  };
}

function getHutSeatStandPosition(
  plot: HutPlotSpec,
  seatIndex: number,
): { x: number; z: number } {
  // Arrange up to 8 players in a tidy two-row crescent directly in front of the hut doorway
  const toSpawnX = GENERAL_SPAWN_X - plot.x;
  const toSpawnZ = GENERAL_SPAWN_Z - plot.z;
  const len = Math.hypot(toSpawnX, toSpawnZ) || 1;
  const fwdX = toSpawnX / len;
  const fwdZ = toSpawnZ / len;
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const lateralOffsets = [0, -1.25, 1.25, -2.3, 2.3, -1.4, 1.4, 0];
  const depthOffsets = [0, 0.35, 0.35, 0.9, 0.9, 1.55, 1.55, 1.85];
  const idx = seatIndex % 8;
  const lat = lateralOffsets[idx];
  const dep = depthOffsets[idx];
  return {
    x: plot.doorX + rightX * lat + fwdX * dep,
    z: plot.doorZ + rightZ * lat + fwdZ * dep,
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface UnifiedAtlasEntry {
  kind: SpriteKind;
  material: THREE.SpriteMaterial;
  spriteScale: number;
  spriteCenterY: number;
  createGeometry: () => THREE.BufferGeometry;
  applyFrame: (
    geo: THREE.BufferGeometry,
    cache: { lastSlot: number; lastFlip: boolean },
    walking: boolean,
    dir: 0 | 1 | 2 | 3 | 4,
    frameIdx: number,
    flipX: boolean,
  ) => void;
  dispose: () => void;
}

interface UnifiedAtlasRegistry {
  get: (kind: SpriteKind) => UnifiedAtlasEntry | undefined;
  dispose: () => void;
}

function createUnifiedAtlasMap(): UnifiedAtlasRegistry {
  const cache = new Map<SpriteKind, UnifiedAtlasEntry>();

  const wrapWildman = (atlas: WildmanSpriteAtlas): UnifiedAtlasEntry => {
    const mat = new THREE.SpriteMaterial({
      map: atlas.texture,
      transparent: true,
      alphaTest: 0.45,
      depthWrite: false,
    });
    return {
      kind: 'wildman',
      material: mat,
      spriteScale: atlas.spriteScale,
      spriteCenterY: atlas.spriteCenterY,
      createGeometry: atlas.createSpriteGeometry,
      applyFrame: (geo, frameCache, walking, dir, frameIdx, flipX) => {
        atlas.applyFrameToGeometry(
          geo,
          frameCache as WildmanSpriteFrameCache,
          walking ? 'walk' : 'stand',
          dir as WildmanFacingDir,
          frameIdx,
          flipX,
        );
      },
      dispose: () => {
        mat.dispose();
        atlas.dispose();
      },
    };
  };

  const wrapKnight = (atlas: KnightSpriteAtlas): UnifiedAtlasEntry => {
    const mat = new THREE.SpriteMaterial({
      map: atlas.texture,
      transparent: true,
      alphaTest: 0.45,
      depthWrite: false,
    });
    return {
      kind: 'knight',
      material: mat,
      spriteScale: atlas.spriteScale,
      spriteCenterY: atlas.spriteCenterY,
      createGeometry: atlas.createSpriteGeometry,
      applyFrame: (geo, frameCache, walking, dir, frameIdx, flipX) => {
        atlas.applyFrameToGeometry(
          geo,
          frameCache as KnightSpriteFrameCache,
          walking ? 'walk' : 'idle',
          dir as KnightFacingDir,
          frameIdx,
          flipX,
        );
      },
      dispose: () => {
        mat.dispose();
        atlas.dispose();
      },
    };
  };

  const wrapSpecialist = (
    kind: 'warrior' | 'firewarrior',
    atlas: SpecialistSpriteAtlas,
  ): UnifiedAtlasEntry => {
    const mat = new THREE.SpriteMaterial({
      map: atlas.texture,
      transparent: true,
      alphaTest: 0.45,
      depthWrite: false,
    });
    return {
      kind,
      material: mat,
      spriteScale: atlas.spriteScale,
      spriteCenterY: atlas.spriteCenterY,
      createGeometry: atlas.createSpriteGeometry,
      applyFrame: (geo, frameCache, walking, dir, frameIdx, flipX) => {
        atlas.applyFrameToGeometry(
          geo,
          frameCache as SpecialistSpriteFrameCache,
          walking ? 'walk' : 'stand',
          frameIdx,
          flipX,
          dir as SpecialistFacingDir,
        );
      },
      dispose: () => {
        mat.dispose();
        atlas.dispose();
      },
    };
  };

  const wrapGeneral = (
    kind: SpriteKind,
    atlas: GeneralSpriteAtlas,
  ): UnifiedAtlasEntry => {
    const mat = new THREE.SpriteMaterial({
      map: atlas.texture,
      transparent: true,
      alphaTest: 0.45,
      depthWrite: false,
    });
    return {
      kind,
      material: mat,
      spriteScale: atlas.spriteScale,
      spriteCenterY: atlas.spriteCenterY,
      createGeometry: atlas.createSpriteGeometry,
      applyFrame: (geo, frameCache, walking, dir, frameIdx, flipX) => {
        atlas.applyFrameToGeometry(
          geo,
          frameCache as GeneralSpriteFrameCache,
          walking ? 'walk' : 'idle',
          dir as GeneralFacingDir,
          frameIdx,
          flipX,
        );
      },
      dispose: () => {
        mat.dispose();
        atlas.dispose();
      },
    };
  };

  const buildEntry = (kind: SpriteKind): UnifiedAtlasEntry | undefined => {
    switch (kind) {
      case 'wildman':
        return wrapWildman(createWildmanSpriteAtlas());
      case 'knight':
        return wrapKnight(createKnightSpriteAtlas());
      case 'warrior':
        return wrapSpecialist('warrior', createSpecialistSpriteAtlas('warrior', 1));
      case 'firewarrior':
        return wrapSpecialist('firewarrior', createSpecialistSpriteAtlas('firewarrior', 1));
      case 'preacher':
        return wrapGeneral(kind, createGeneralSpriteAtlas('green_wizard', 'geometry'));
      case 'high_shaman':
        return wrapGeneral(kind, createGeneralSpriteAtlas('blue', 'geometry'));
      case 'yellow_shaman':
        return wrapGeneral(kind, createGeneralSpriteAtlas('sunlight_wizard', 'geometry'));
      case 'creator':
        return wrapGeneral(kind, createGeneralSpriteAtlas('black_wizard', 'geometry'));
      case 'red_wizard':
        return wrapGeneral(kind, createGeneralSpriteAtlas('red', 'geometry'));
      case 'solar_warlord':
        return wrapGeneral(kind, createGeneralSpriteAtlas('solar_warlord', 'geometry'));
      case 'jade_oracle':
        return wrapGeneral(kind, createGeneralSpriteAtlas('jade_oracle', 'geometry'));
      case 'iron_dreadlord':
        return wrapGeneral(kind, createGeneralSpriteAtlas('iron_dreadlord', 'geometry'));
      case 'glacier_sovereign':
        return wrapGeneral(kind, createGeneralSpriteAtlas('glacier_sovereign', 'geometry'));
      case 'arcane_sage':
        return wrapGeneral(kind, createGeneralSpriteAtlas('arcane_sage', 'geometry'));
      case 'thor':
        return wrapGeneral(kind, createGeneralSpriteAtlas('thor', 'geometry'));
      case 'azure_general':
        return wrapGeneral(kind, createGeneralSpriteAtlas('azure_general', 'geometry'));
      case 'void_sovereign':
        return wrapGeneral(kind, createGeneralSpriteAtlas('void_sovereign', 'geometry'));
      default:
        return undefined;
    }
  };

  return {
    get: (kind) => {
      const existing = cache.get(kind);
      if (existing) return existing;
      const created = buildEntry(kind);
      if (created) cache.set(kind, created);
      return created;
    },
    dispose: () => {
      for (const entry of cache.values()) {
        entry.dispose();
      }
      cache.clear();
    },
  };
}

interface PlayerActor {
  uid: string;
  spriteKind: SpriteKind;
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  hatSprite: THREE.Sprite;
  frameCache: { lastSlot: number; lastFlip: boolean };
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  facingX: number;
  facingZ: number;
  animTime: number;
  assignedHutSlot: number | null;
}

interface FestiveNpcSpec {
  kind: 'wildman' | 'knight';
  waypoints: ReadonlyArray<readonly [number, number]>;
  speed: number;
  pauseMin: number;
  pauseMax: number;
  phaseOffset: number;
}

interface FestiveNpcRuntime {
  kind: 'wildman' | 'knight';
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  hatSprite: THREE.Sprite;
  hatBaseY: number;
  frameCache: { lastSlot: number; lastFlip: boolean };
  waypoints: ReadonlyArray<readonly [number, number]>;
  wpIdx: number;
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
  speed: number;
  pauseTimer: number;
  pauseMin: number;
  pauseMax: number;
  animTime: number;
}

function drawPixelSantaHat(ctx: CanvasRenderingContext2D, flipLeft: boolean) {
  ctx.clearRect(0, 0, 64, 64);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (flipLeft) {
    ctx.translate(64, 0);
    ctx.scale(-1, 1);
  }

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Classic dark pixel outline behind red cone
  px(12, 34, 34, 14, '#2b0709');
  px(15, 26, 28, 12, '#2b0709');
  px(19, 19, 22, 10, '#2b0709');
  px(25, 13, 18, 9, '#2b0709');
  px(33, 15, 16, 10, '#2b0709');
  px(41, 20, 12, 11, '#2b0709');

  // Rich crimson velvet cone body
  px(14, 36, 30, 12, '#b91c1c');
  px(17, 28, 24, 10, '#c81e1e');
  px(21, 21, 18, 9, '#dc2626');
  px(27, 15, 14, 8, '#dc2626');
  // Drooping tail toward right side
  px(35, 17, 12, 8, '#b91c1c');
  px(42, 21, 9, 9, '#991b1b');

  // Bright warm highlight along left/top fold
  px(18, 29, 8, 8, '#ef4444');
  px(22, 22, 9, 7, '#ef4444');
  px(27, 16, 9, 5, '#f87171');
  px(35, 18, 6, 3, '#ef4444');

  // Deeper shadow crease near brim & right fold
  px(36, 32, 8, 14, '#7f1d1d');
  px(30, 38, 14, 8, '#991b1b');

  // Outline for fluffy white fur brim
  px(7, 45, 44, 14, '#334155');
  // Fluffy white scalloped fur brim
  px(9, 47, 40, 10, '#e2e8f0');
  px(11, 45, 36, 10, '#f8fafc');
  px(9, 49, 12, 6, '#f1f5f9');
  px(23, 50, 14, 6, '#ffffff');
  px(39, 49, 10, 6, '#cbd5e1');
  // Soft cool underside shadow along brim
  px(11, 55, 36, 2, '#94a3b8');
  px(14, 46, 8, 2, '#ffffff');
  px(26, 46, 9, 2, '#ffffff');

  // Hanging white pom-pom at tail tip
  px(45, 29, 13, 13, '#334155');
  px(47, 30, 9, 11, '#cbd5e1');
  px(46, 31, 11, 9, '#e2e8f0');
  px(47, 30, 7, 7, '#f8fafc');
  px(48, 31, 4, 4, '#ffffff');

  ctx.restore();
}

function createSantaHatMaterials(): {
  rightMat: THREE.SpriteMaterial;
  leftMat: THREE.SpriteMaterial;
  dispose: () => void;
} {
  const build = (flipLeft: boolean) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) drawPixelSantaHat(ctx, flipLeft);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.2,
      depthWrite: false,
    });
    return { tex, mat };
  };
  const right = build(false);
  const left = build(true);
  return {
    rightMat: right.mat,
    leftMat: left.mat,
    dispose: () => {
      right.mat.dispose();
      right.tex.dispose();
      left.mat.dispose();
      left.tex.dispose();
    },
  };
}

function getSantaHatSpec(kind: SpriteKind): {
  visible: boolean;
  baseY: number;
  width: number;
  height: number;
} {
  if (kind === 'wildman') {
    return { visible: true, baseY: 1.68, width: 0.9, height: 0.74 };
  }
  if (kind === 'knight') {
    return { visible: true, baseY: 1.5, width: 0.82, height: 0.68 };
  }
  return { visible: false, baseY: 1.5, width: 0.82, height: 0.68 };
}

const FESTIVE_NPC_SPECS: readonly FestiveNpcSpec[] = [
  // 6 roaming Wildmen wearing Christmas hats
  {
    kind: 'wildman',
    waypoints: [
      [-12.5, 4.5],
      [-9.8, -2.5],
      [-13.5, -5.8],
      [-16.2, 1.5],
    ],
    speed: 2.35,
    pauseMin: 1.2,
    pauseMax: 3.0,
    phaseOffset: 0.0,
  },
  {
    kind: 'wildman',
    waypoints: [
      [11.8, 3.8],
      [16.0, 2.2],
      [12.6, -4.8],
      [8.6, -2.4],
    ],
    speed: 2.2,
    pauseMin: 1.4,
    pauseMax: 3.2,
    phaseOffset: 1.7,
  },
  {
    kind: 'wildman',
    waypoints: [
      [-4.2, -5.8],
      [0.0, -9.2],
      [4.5, -5.5],
      [0.2, -2.4],
    ],
    speed: 2.5,
    pauseMin: 0.9,
    pauseMax: 2.4,
    phaseOffset: 2.9,
  },
  {
    kind: 'wildman',
    waypoints: [
      [-8.8, 12.2],
      [-12.4, 15.8],
      [-5.6, 17.5],
      [-3.5, 13.4],
    ],
    speed: 2.1,
    pauseMin: 1.5,
    pauseMax: 3.5,
    phaseOffset: 4.1,
  },
  {
    kind: 'wildman',
    waypoints: [
      [9.4, 12.6],
      [13.4, 16.0],
      [6.4, 17.8],
      [4.0, 13.5],
    ],
    speed: 2.25,
    pauseMin: 1.2,
    pauseMax: 3.0,
    phaseOffset: 5.3,
  },
  {
    kind: 'wildman',
    waypoints: [
      [-19.8, -1.2],
      [-19.2, 6.8],
      [-12.4, 8.6],
      [-13.2, 1.8],
    ],
    speed: 2.15,
    pauseMin: 1.4,
    pauseMax: 3.4,
    phaseOffset: 3.4,
  },
  // 5 roaming Braves wearing Christmas hats
  {
    kind: 'knight',
    waypoints: [
      [-5.2, 5.2],
      [0.0, 3.0],
      [5.2, 5.2],
      [4.6, 10.6],
      [-4.6, 10.6],
    ],
    speed: 2.75,
    pauseMin: 1.0,
    pauseMax: 2.6,
    phaseOffset: 0.8,
  },
  {
    kind: 'knight',
    waypoints: [
      [-11.2, -7.2],
      [-3.8, -8.4],
      [-2.2, -3.4],
      [-9.2, -1.8],
    ],
    speed: 2.65,
    pauseMin: 1.2,
    pauseMax: 2.8,
    phaseOffset: 2.3,
  },
  {
    kind: 'knight',
    waypoints: [
      [10.8, -7.4],
      [3.6, -8.2],
      [2.6, -3.6],
      [9.4, -1.6],
    ],
    speed: 2.6,
    pauseMin: 1.1,
    pauseMax: 2.9,
    phaseOffset: 3.9,
  },
  {
    kind: 'knight',
    waypoints: [
      [18.8, -2.5],
      [18.6, 6.2],
      [11.6, 8.4],
      [12.2, 1.2],
    ],
    speed: 2.55,
    pauseMin: 1.3,
    pauseMax: 3.1,
    phaseOffset: 5.1,
  },
  {
    kind: 'knight',
    waypoints: [
      [-2.8, 12.6],
      [2.8, 12.6],
      [1.8, 15.8],
      [-1.8, 15.8],
    ],
    speed: 2.4,
    pauseMin: 1.5,
    pauseMax: 3.4,
    phaseOffset: 6.2,
  },
];

interface HutSlotRuntime {
  plot: HutPlotSpec;
  root: THREE.Group;
  visualHolder: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  animParts: HutAnimatedParts;
  currentStage: 1 | 2 | 3;
  currentTeam: BuildingTeam;
  occupied: boolean;
}

// Reusable math scratch vectors (zero GC allocations inside render loop)
const _projVec = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camBasisUp = new THREE.Vector3();
const _camBasisBack = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function createSnowGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp winter snow base with gentle cool shadow variation
    ctx.fillStyle = '#edf3f9';
    ctx.fillRect(0, 0, size, size);

    // Deterministic pseudo-random helper for seamless snow drifts & crystalline sparkle
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Soft sculpted snowdrift hollows & highlights (wrapped for seamless tiling)
    for (let i = 0; i < 90; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rx = 28 + rand() * 68;
      const ry = 18 + rand() * 44;
      const isHighlight = rand() > 0.48;
      const color = isHighlight
        ? `rgba(255, 255, 255, ${(0.18 + rand() * 0.22).toFixed(3)})`
        : `rgba(182, 204, 228, ${(0.11 + rand() * 0.14).toFixed(3)})`;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (
            cx + ox + rx < 0 ||
            cx + ox - rx > size ||
            cy + oy + ry < 0 ||
            cy + oy - ry > size
          ) {
            continue;
          }
          const g = ctx.createRadialGradient(
            cx + ox,
            cy + oy,
            0,
            cx + ox,
            cy + oy,
            rx,
          );
          g.addColorStop(0, color);
          g.addColorStop(1, 'rgba(237, 243, 249, 0)');
          ctx.save();
          ctx.translate(cx + ox, cy + oy);
          ctx.scale(1, ry / rx);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Fine powder grain & tiny sunlit ice-crystal glints
    for (let i = 0; i < 1800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.4;
      ctx.fillStyle =
        rand() > 0.35
          ? `rgba(255, 255, 255, ${(0.35 + rand() * 0.45).toFixed(2)})`
          : `rgba(168, 194, 222, ${(0.14 + rand() * 0.16).toFixed(2)})`;
      ctx.fillRect(x, y, r, r);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

interface PineChristmasAssets {
  cordGeo: THREE.TubeGeometry;
  cordMat: THREE.MeshStandardMaterial;
  bulbGeo: THREE.SphereGeometry;
  bulbMats: THREE.MeshStandardMaterial[];
  bulbOffsets: ReadonlyArray<readonly [number, number, number]>;
  starGeo: THREE.OctahedronGeometry;
  starMat: THREE.MeshStandardMaterial;
  snowCapGeo: THREE.ConeGeometry;
  snowCapMat: THREE.MeshStandardMaterial;
}

const PINE_TIERS: ReadonlyArray<readonly [number, number, number]> = [
  [1.55, 1.15, 1.0],
  [2.35, 0.88, 0.88],
  [3.0, 0.6, 0.72],
];

function createPineChristmasAssets(): PineChristmasAssets {
  // Spiral cord and bulb positions hugging the outer silhouette of all 3 pine tiers
  const curvePts: THREE.Vector3[] = [];
  const bulbOffsets: Array<readonly [number, number, number]> = [];
  const bulbCount = 30;
  const totalSamples = 72;
  const minY = 0.92;
  const maxY = 3.38;
  const turns = 4.2;

  const sampleConeRadius = (y: number): number => {
    let bestR = 0.2;
    for (const [layerY, rScale, hScale] of PINE_TIERS) {
      const halfH = 0.775 * hScale;
      const bottom = layerY - halfH;
      const top = layerY + halfH;
      if (y >= bottom && y <= top) {
        const t = (y - bottom) / (top - bottom);
        const r = 0.95 * rScale * (1 - t);
        if (r > bestR) bestR = r;
      }
    }
    return bestR;
  };

  for (let i = 0; i <= totalSamples; i++) {
    const f = i / totalSamples;
    const y = minY + (maxY - minY) * f;
    const angle = f * Math.PI * 2 * turns;
    const r = sampleConeRadius(y) + 0.055;
    curvePts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const cordCurve = new THREE.CatmullRomCurve3(curvePts);
  const cordGeo = new THREE.TubeGeometry(cordCurve, 64, 0.018, 5, false);
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0x162419,
    roughness: 0.92,
    metalness: 0.05,
  });

  for (let i = 0; i < bulbCount; i++) {
    const f = (i + 0.35) / bulbCount;
    const p = cordCurve.getPoint(f);
    const out = Math.hypot(p.x, p.z) || 1;
    bulbOffsets.push([
      p.x + (p.x / out) * 0.035,
      p.y - 0.01,
      p.z + (p.z / out) * 0.035,
    ]);
  }

  const bulbGeo = new THREE.SphereGeometry(0.088, 8, 6);
  const bulbSpecs: ReadonlyArray<readonly [number, number]> = [
    [0xff333f, 2.2], // Crimson Red
    [0xffd147, 2.1], // Warm Gold
    [0x28e08c, 2.0], // Festive Green
    [0x4da8ff, 2.2], // Ice Blue
    [0xfff2cf, 2.1], // Warm White
  ];
  const bulbMats = bulbSpecs.map(
    ([hex, emissiveIntensity]) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity,
        roughness: 0.25,
        metalness: 0.05,
        toneMapped: false,
      }),
  );

  const starGeo = new THREE.OctahedronGeometry(0.18, 0);
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffe07d,
    emissive: 0xffc83d,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.25,
    toneMapped: false,
  });

  const snowCapGeo = new THREE.ConeGeometry(0.95, 0.42, 7);
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  return {
    cordGeo,
    cordMat,
    bulbGeo,
    bulbMats,
    bulbOffsets,
    starGeo,
    starMat,
    snowCapGeo,
    snowCapMat,
  };
}

function buildProceduralPineTree(
  trunkGeo: THREE.CylinderGeometry,
  coneGeo: THREE.ConeGeometry,
  trunkMat: THREE.MeshStandardMaterial,
  foliageMat: THREE.MeshStandardMaterial,
  scale: number,
  christmas?: PineChristmasAssets,
  colorOffset = 0,
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  for (const [y, rScale, hScale] of PINE_TIERS) {
    const tier = new THREE.Mesh(coneGeo, foliageMat);
    tier.position.y = y;
    tier.scale.set(rScale, hScale, rScale);
    tier.castShadow = true;
    tier.receiveShadow = true;
    tree.add(tier);

    if (christmas) {
      // Soft snow-dusted cap on the upper slope of each pine tier
      const cap = new THREE.Mesh(christmas.snowCapGeo, christmas.snowCapMat);
      cap.position.y = y + 0.57 * hScale;
      cap.scale.set(rScale * 0.44, 0.72 * hScale, rScale * 0.44);
      cap.receiveShadow = true;
      tree.add(cap);
    }
  }

  if (christmas) {
    const cord = new THREE.Mesh(christmas.cordGeo, christmas.cordMat);
    tree.add(cord);

    for (let b = 0; b < christmas.bulbOffsets.length; b++) {
      const [bx, by, bz] = christmas.bulbOffsets[b];
      const mat = christmas.bulbMats[(b + colorOffset) % christmas.bulbMats.length];
      const bulb = new THREE.Mesh(christmas.bulbGeo, mat);
      bulb.position.set(bx, by, bz);
      tree.add(bulb);
    }

    const star = new THREE.Mesh(christmas.starGeo, christmas.starMat);
    star.position.y = 3.66;
    star.scale.set(1.0, 1.32, 1.0);
    tree.add(star);
  }

  tree.scale.setScalar(scale);
  return tree;
}

interface VillageAccentAssets {
  // Shared grounding & architectural trim
  shadowDiscGeo: THREE.CircleGeometry;
  braceGeo: THREE.BoxGeometry;
  bronzeBandGeo: THREE.TorusGeometry;
  ironBandGeo: THREE.TorusGeometry;
  // Tribal Shrine Totem geometries
  totemFootGeo: THREE.CylinderGeometry;
  totemPlinthGeo: THREE.CylinderGeometry;
  totemPoleGeo: THREE.CylinderGeometry;
  totemCrossbeamGeo: THREE.CylinderGeometry;
  totemCrossCapGeo: THREE.CylinderGeometry;
  totemBannerGeo: THREE.BoxGeometry;
  totemShieldRimGeo: THREE.TorusGeometry;
  totemShieldFaceGeo: THREE.CircleGeometry;
  totemRoofSkirtGeo: THREE.ConeGeometry;
  totemRoofGeo: THREE.ConeGeometry;
  totemFinialBaseGeo: THREE.CylinderGeometry;
  totemFinialTipGeo: THREE.OctahedronGeometry;
  // Village Brazier Pillar geometries (matching Firewarrior Training Hut braziers)
  torchFootGeo: THREE.CylinderGeometry;
  torchCollarGeo: THREE.CylinderGeometry;
  torchStandGeo: THREE.CylinderGeometry;
  torchBowlGeo: THREE.CylinderGeometry;
  torchRimGeo: THREE.TorusGeometry;
  torchProngGeo: THREE.BoxGeometry;
  emberBedGeo: THREE.CylinderGeometry;
  flameOuterGeo: THREE.ConeGeometry;
  flameInnerGeo: THREE.ConeGeometry;
  flameSideGeo: THREE.ConeGeometry;
  // Materials matching existing huts, guard towers & training buildings
  contactShadowMat: THREE.MeshBasicMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  rootTimberMat: THREE.MeshStandardMaterial;
  palisadeMat: THREE.MeshStandardMaterial;
  thatchMat: THREE.MeshStandardMaterial;
  mossyRoofMat: THREE.MeshStandardMaterial;
  goldTrimMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  bannerClothMat: THREE.MeshStandardMaterial;
  shieldEmblemMat: THREE.MeshStandardMaterial;
  fireOuterMat: THREE.MeshStandardMaterial;
  fireInnerMat: THREE.MeshStandardMaterial;
  mats: VillagePropMaterials;
}

function createTotemShieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    // Rich weathered dark timber shield face matching our huts & guard towers
    const grad = ctx.createRadialGradient(cx, cy - 16, 12, cx, cy, 124);
    grad.addColorStop(0, '#3a2b1d');
    grad.addColorStop(0.65, '#251a11');
    grad.addColorStop(1, '#140e09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle wood plank grain lines
    ctx.strokeStyle = 'rgba(10, 6, 3, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 24; x < size; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    // Beveled bronze inner ring
    ctx.strokeStyle = '#d4a648';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Tribal Blue / Gold Shaman Eye emblem matching Team 1 buildings
    drawTribeEmblemGlyph(ctx, 1, cx, cy + 4, 72, '#5cc3ff', '#ffd56b');
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildCarvedWoodenTotem(assets: VillageAccentAssets): THREE.Group {
  const group = new THREE.Group();

  // 1. Grounded ambient occlusion shadow disc
  const shadow = new THREE.Mesh(assets.shadowDiscGeo, assets.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.scale.setScalar(1.18);
  group.add(shadow);

  // 2. Stepped carved village stone foundation plinth
  const foot = new THREE.Mesh(assets.totemFootGeo, assets.stoneMat);
  foot.position.y = 0.14;
  foot.castShadow = true;
  foot.receiveShadow = true;
  group.add(foot);

  const plinth = new THREE.Mesh(assets.totemPlinthGeo, assets.stoneMat);
  plinth.position.y = 0.36;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 3. Four angled timber buttress knees anchoring shaft to stone footing
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const brace = new THREE.Mesh(assets.braceGeo, assets.palisadeMat);
    brace.position.set(Math.cos(angle) * 0.36, 0.56, Math.sin(angle) * 0.36);
    brace.rotation.y = -angle;
    brace.rotation.z = 0.42;
    brace.castShadow = true;
    brace.receiveShadow = true;
    group.add(brace);
  }

  // 4. Tapered gnarled root-timber central shaft (same texture as Guard Towers & Firewarrior pillars)
  const pole = new THREE.Mesh(assets.totemPoleGeo, assets.rootTimberMat);
  pole.position.y = 1.62;
  pole.castShadow = true;
  pole.receiveShadow = true;
  group.add(pole);

  // 5. Brushed bronze & wrought-iron cinch collar bands
  const lowerBand = new THREE.Mesh(assets.bronzeBandGeo, assets.goldTrimMat);
  lowerBand.rotation.x = Math.PI / 2;
  lowerBand.position.y = 1.18;
  lowerBand.scale.setScalar(0.84);
  group.add(lowerBand);

  const upperBand = new THREE.Mesh(assets.ironBandGeo, assets.ironMat);
  upperBand.rotation.x = Math.PI / 2;
  upperBand.position.y = 2.48;
  upperBand.scale.setScalar(0.76);
  group.add(upperBand);

  // 6. Carved horizontal timber crossbeam with bronze end caps & subtle woven banners
  const crossbeam = new THREE.Mesh(assets.totemCrossbeamGeo, assets.palisadeMat);
  crossbeam.rotation.z = Math.PI / 2;
  crossbeam.position.set(0, 2.24, 0);
  crossbeam.castShadow = true;
  crossbeam.receiveShadow = true;
  group.add(crossbeam);

  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(assets.totemCrossCapGeo, assets.goldTrimMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(side * 0.88, 2.24, 0);
    cap.castShadow = true;
    group.add(cap);

    const banner = new THREE.Mesh(assets.totemBannerGeo, assets.bannerClothMat);
    banner.position.set(side * 0.66, 1.84, 0);
    banner.rotation.z = side * 0.04;
    banner.castShadow = true;
    group.add(banner);
  }

  // 7. Front & rear carved bronze-rimmed Tribal Emblem Medallion shields
  for (const facing of [1, -1]) {
    const shieldRim = new THREE.Mesh(assets.totemShieldRimGeo, assets.goldTrimMat);
    shieldRim.position.set(0, 2.18, facing * 0.3);
    shieldRim.castShadow = true;
    group.add(shieldRim);

    const shieldFace = new THREE.Mesh(assets.totemShieldFaceGeo, assets.shieldEmblemMat);
    shieldFace.position.set(0, 2.18, facing * 0.32);
    if (facing < 0) shieldFace.rotation.y = Math.PI;
    group.add(shieldFace);
  }

  // 8. Signature miniature Hut-style sloped Thatch & Moss Eave Canopy
  const roofSkirt = new THREE.Mesh(assets.totemRoofSkirtGeo, assets.mossyRoofMat);
  roofSkirt.position.y = 2.86;
  roofSkirt.rotation.y = Math.PI / 6;
  roofSkirt.castShadow = true;
  roofSkirt.receiveShadow = true;
  group.add(roofSkirt);

  const roofCap = new THREE.Mesh(assets.totemRoofGeo, assets.thatchMat);
  roofCap.position.y = 3.22;
  roofCap.rotation.y = Math.PI / 6;
  roofCap.castShadow = true;
  roofCap.receiveShadow = true;
  group.add(roofCap);

  // 9. Brushed bronze roof finial spire matching our upgraded Huts & Firewarrior Huts
  const finialBase = new THREE.Mesh(assets.totemFinialBaseGeo, assets.goldTrimMat);
  finialBase.position.y = 3.62;
  finialBase.castShadow = true;
  group.add(finialBase);

  const finialTip = new THREE.Mesh(assets.totemFinialTipGeo, assets.goldTrimMat);
  finialTip.position.y = 3.84;
  finialTip.castShadow = true;
  group.add(finialTip);

  return group;
}

function buildTorchBrazier(assets: VillageAccentAssets): {
  group: THREE.Group;
  flame: THREE.Object3D;
} {
  const group = new THREE.Group();

  // 1. Grounded contact shadow disc
  const shadow = new THREE.Mesh(assets.shadowDiscGeo, assets.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.scale.setScalar(0.92);
  group.add(shadow);

  // 2. Stepped weathered stone foundation footing (matching Firewarrior brazier pillars)
  const footing = new THREE.Mesh(assets.torchFootGeo, assets.stoneMat);
  footing.position.y = 0.12;
  footing.castShadow = true;
  footing.receiveShadow = true;
  group.add(footing);

  const collar = new THREE.Mesh(assets.torchCollarGeo, assets.stoneMat);
  collar.position.y = 0.3;
  collar.castShadow = true;
  collar.receiveShadow = true;
  group.add(collar);

  // 3. Four angled timber corner braces grounding the shaft
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const brace = new THREE.Mesh(assets.braceGeo, assets.palisadeMat);
    brace.scale.set(0.75, 0.72, 0.75);
    brace.position.set(Math.cos(angle) * 0.28, 0.42, Math.sin(angle) * 0.28);
    brace.rotation.y = -angle;
    brace.rotation.z = 0.38;
    brace.castShadow = true;
    group.add(brace);
  }

  // 4. Tapered gnarled root-timber brazier pillar
  const stand = new THREE.Mesh(assets.torchStandGeo, assets.rootTimberMat);
  stand.position.y = 1.02;
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

  // 5. Brushed bronze mid band & forged iron upper collar band
  const midBand = new THREE.Mesh(assets.bronzeBandGeo, assets.goldTrimMat);
  midBand.rotation.x = Math.PI / 2;
  midBand.position.y = 0.96;
  midBand.scale.setScalar(0.76);
  group.add(midBand);

  const upperBand = new THREE.Mesh(assets.ironBandGeo, assets.ironMat);
  upperBand.rotation.x = Math.PI / 2;
  upperBand.position.y = 1.54;
  upperBand.scale.setScalar(0.7);
  group.add(upperBand);

  // 6. Flared carved stone basin + forged iron fire-cage rim & 4 cradle prongs
  const bowl = new THREE.Mesh(assets.torchBowlGeo, assets.stoneMat);
  bowl.position.y = 1.72;
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  group.add(bowl);

  const rim = new THREE.Mesh(assets.torchRimGeo, assets.ironMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.88;
  rim.castShadow = true;
  group.add(rim);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const prong = new THREE.Mesh(assets.torchProngGeo, assets.ironMat);
    prong.position.set(Math.cos(angle) * 0.37, 2.02, Math.sin(angle) * 0.37);
    prong.rotation.y = -angle;
    prong.rotation.z = -0.26;
    prong.castShadow = true;
    group.add(prong);
  }

  // 7. Glowing charcoal ember bed nestled inside the stone basin
  const emberBed = new THREE.Mesh(assets.emberBedGeo, assets.fireOuterMat);
  emberBed.position.y = 1.91;
  group.add(emberBed);

  // 8. Layered roaring flame cluster (pivoted at basin top so scale wobble grows upward naturally)
  const flameCluster = new THREE.Group();
  flameCluster.name = 'torchFlame';
  flameCluster.position.y = 1.93;

  const flameOuter = new THREE.Mesh(assets.flameOuterGeo, assets.fireOuterMat);
  flameOuter.position.y = 0.44;
  flameCluster.add(flameOuter);

  const flameInner = new THREE.Mesh(assets.flameInnerGeo, assets.fireInnerMat);
  flameInner.position.y = 0.32;
  flameCluster.add(flameInner);

  const flameLickA = new THREE.Mesh(assets.flameSideGeo, assets.fireOuterMat);
  flameLickA.position.set(0.11, 0.28, 0.05);
  flameLickA.rotation.z = -0.18;
  flameCluster.add(flameLickA);

  const flameLickB = new THREE.Mesh(assets.flameSideGeo, assets.fireOuterMat);
  flameLickB.position.set(-0.1, 0.25, -0.06);
  flameLickB.rotation.z = 0.16;
  flameCluster.add(flameLickB);

  group.add(flameCluster);

  return { group, flame: flameCluster };
}

export function MatchMakerVillageCanvas({
  onlinePlayers,
  openHuts,
  activeHutId,
  profile,
  busyAction,
  compact,
  passwordPromptHutId,
  joinPasswordDraft,
  onJoinPasswordDraftChange,
  onCancelPasswordPrompt,
  onCreateHut,
  onJoinHut,
  onLaunchSinglePlayer,
  onLaunchShamansRift,
  onOpenArmageddonHut,
  onOpenArmageddonLeaderboard,
  localPlayerGeneralVariant,
}: MatchMakerVillageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number | null>(null);
  const [cameraYawOffset, setCameraYawOffset] = useState(0);

  // Stable mapping of open Firestore Hut IDs -> multiplayer village hut slots (slot 6 = Singleplayer, slot 7 = Shamans Rift)
  const hutIdToSlotRef = useRef<Map<string, number>>(new Map());
  const preferredCreateSlotRef = useRef<number | null>(null);
  const riftPortalRef = useRef<ShamansRiftPortalModel | null>(null);

  const slotToHut = useMemo<Array<HutRoom | null>>(() => {
    const map = hutIdToSlotRef.current;
    const activeIds = new Set(openHuts.map((h) => h.id));
    for (const [key, assignedSlot] of Array.from(map.entries())) {
      const h = openHuts.find((item) => item.id === key);
      const isArm = h?.mapName === ARMAGEDDON_MAP_NAME;
      if (
        !activeIds.has(key) ||
        assignedSlot === SINGLEPLAYER_HUT_SLOT ||
        assignedSlot === SHAMANS_RIFT_HUT_SLOT ||
        (!isArm && assignedSlot === ARMAGEDDON_HUT_SLOT) ||
        (isArm && assignedSlot !== ARMAGEDDON_HUT_SLOT)
      ) {
        map.delete(key);
      }
    }

    const usedSlots = new Set<number>(map.values());
    usedSlots.add(SINGLEPLAYER_HUT_SLOT);
    usedSlots.add(SHAMANS_RIFT_HUT_SLOT);
    usedSlots.add(ARMAGEDDON_HUT_SLOT);
    const result: Array<HutRoom | null> = Array.from({ length: 8 }, () => null);

    // Pin the first active Armageddon Test Hut specifically to Hut 6 (slot 5)
    const armageddonHut = openHuts.find((h) => h.mapName === ARMAGEDDON_MAP_NAME) ?? null;
    if (armageddonHut) {
      map.set(armageddonHut.id, ARMAGEDDON_HUT_SLOT);
      result[ARMAGEDDON_HUT_SLOT] = armageddonHut;
    }

    for (const hut of openHuts) {
      if (hut.mapName === ARMAGEDDON_MAP_NAME) continue;
      let slot = map.get(hut.id);
      if (
        slot === undefined ||
        slot === SINGLEPLAYER_HUT_SLOT ||
        slot === SHAMANS_RIFT_HUT_SLOT ||
        slot === ARMAGEDDON_HUT_SLOT
      ) {
        slot = undefined;
        const preferred = preferredCreateSlotRef.current;
        if (
          preferred !== null &&
          preferred !== SINGLEPLAYER_HUT_SLOT &&
          preferred !== SHAMANS_RIFT_HUT_SLOT &&
          preferred !== ARMAGEDDON_HUT_SLOT &&
          !usedSlots.has(preferred) &&
          profile &&
          hut.hostUid === profile.uid
        ) {
          slot = preferred;
          preferredCreateSlotRef.current = null;
        } else {
          // Pick deterministic preferred slot if free, otherwise lowest free multiplayer slot
          const hashSlot = hashString(hut.id) % 8;
          if (!usedSlots.has(hashSlot)) {
            slot = hashSlot;
          } else {
            for (let i = 0; i < 8; i++) {
              if (!usedSlots.has(i)) {
                slot = i;
                break;
              }
            }
          }
        }
        if (slot !== undefined) {
          map.set(hut.id, slot);
          usedSlots.add(slot);
        }
      }
      if (
        slot !== undefined &&
        slot >= 0 &&
        slot < 8 &&
        slot !== SINGLEPLAYER_HUT_SLOT &&
        slot !== SHAMANS_RIFT_HUT_SLOT &&
        slot !== ARMAGEDDON_HUT_SLOT
      ) {
        result[slot] = hut;
      }
    }

    return result;
  }, [openHuts, profile]);

  // Refs synced to the imperative Three.js loop so the WebGL canvas never remounts
  const onlinePlayersRef = useRef<LobbyPlayer[]>(onlinePlayers);
  const slotToHutRef = useRef<Array<HutRoom | null>>(slotToHut);
  const activeHutIdRef = useRef<string | null>(activeHutId);
  const profileRef = useRef<LobbyPlayer | null>(profile);
  const busyActionRef = useRef<boolean>(busyAction);
  const hoveredSlotRef = useRef<number | null>(hoveredSlotIdx);
  const cameraYawTargetRef = useRef<number>(0);
  const localGeneralVariantRef = useRef<GeneralSpriteVariant | undefined>(
    localPlayerGeneralVariant,
  );

  onlinePlayersRef.current = onlinePlayers;
  slotToHutRef.current = slotToHut;
  activeHutIdRef.current = activeHutId;
  profileRef.current = profile;
  busyActionRef.current = busyAction;
  hoveredSlotRef.current = hoveredSlotIdx;
  cameraYawTargetRef.current = cameraYawOffset;
  localGeneralVariantRef.current = localPlayerGeneralVariant;

  const onCreateHutRef = useRef(onCreateHut);
  const onJoinHutRef = useRef(onJoinHut);
  const onLaunchSinglePlayerRef = useRef(onLaunchSinglePlayer);
  const onLaunchShamansRiftRef = useRef(onLaunchShamansRift);
  const onOpenArmageddonHutRef = useRef(onOpenArmageddonHut);
  onCreateHutRef.current = onCreateHut;
  onJoinHutRef.current = onJoinHut;
  onLaunchSinglePlayerRef.current = onLaunchSinglePlayer;
  onLaunchShamansRiftRef.current = onLaunchShamansRift;
  onOpenArmageddonHutRef.current = onOpenArmageddonHut;

  // Direct DOM refs for zero-React-rerender 3D-to-2D projected labels
  const hutLabelElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const playerLabelElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const spawnLabelElRef = useRef<HTMLDivElement | null>(null);

  const handleActivateSlot = useCallback((slotIndex: number) => {
    if (busyActionRef.current) return;
    if (slotIndex === SINGLEPLAYER_HUT_SLOT) {
      onLaunchSinglePlayerRef.current?.();
      return;
    }
    if (slotIndex === SHAMANS_RIFT_HUT_SLOT) {
      onLaunchShamansRiftRef.current?.();
      return;
    }
    if (!profileRef.current) return;
    const hut = slotToHutRef.current[slotIndex];
    if (slotIndex === ARMAGEDDON_HUT_SLOT) {
      if (hut) {
        if (hut.id === activeHutIdRef.current) return;
        if (hut.playerCount >= hut.maxPlayers) return;
        onJoinHutRef.current(hut);
      } else {
        onOpenArmageddonHutRef.current?.();
      }
      return;
    }
    if (hut) {
      if (hut.id === activeHutIdRef.current) return;
      if (hut.playerCount >= hut.maxPlayers) return;
      onJoinHutRef.current(hut);
    } else {
      preferredCreateSlotRef.current = slotIndex;
      onCreateHutRef.current();
    }
  }, []);

  const handleActivateSlotRef = useRef(handleActivateSlot);
  handleActivateSlotRef.current = handleActivateSlot;

  // Main Three.js Scene Lifecycle (mounted once)
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const initResPreset = getResolutionPreset();
    renderer.setPixelRatio(
      resolveEffectivePixelRatio(initResPreset, isSoftwareGl),
    );
    renderer.shadowMap.enabled = shouldEnableShadows(
      initResPreset,
      isSoftwareGl,
    );
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const unsubscribeResolution = subscribeResolutionPreset((nextPreset) => {
      const nextDpr = resolveEffectivePixelRatio(nextPreset, isSoftwareGl);
      const nextShadows = shouldEnableShadows(nextPreset, isSoftwareGl);
      renderer.setPixelRatio(nextDpr);
      if (renderer.shadowMap.enabled !== nextShadows) {
        renderer.shadowMap.enabled = nextShadows;
        renderer.shadowMap.needsUpdate = true;
      }
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h, false);
    });

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x111c2b);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x111c2b, 0.0098);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const initialW = Math.max(1, mount.clientWidth);
    const initialH = Math.max(1, mount.clientHeight);
    const camera = new THREE.PerspectiveCamera(37, initialW / initialH, 0.5, 220);

    const updateCameraTransform = (yaw: number, width: number, height: number) => {
      const aspect = width / Math.max(1, height);
      const distScale = aspect < 1.75 ? Math.min(1.42, 1.75 / Math.max(0.95, aspect)) : 1;
      const baseRadius = 35.5 * distScale;
      const baseHeight = 26.5 * distScale;
      const lookZ = 0.2;
      camera.position.set(
        Math.sin(yaw) * baseRadius,
        baseHeight,
        lookZ + Math.cos(yaw) * baseRadius,
      );
      camera.lookAt(0, 0.8, lookZ);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    };
    updateCameraTransform(0, initialW, initialH);
    renderer.setSize(initialW, initialH, false);

    // Crisp winter twilight sky/snow Hemisphere fill + balanced key light + warm torchlight
    const hemiLight = new THREE.HemisphereLight(0xc2dcfa, 0x8ea4be, 0.96);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xf3f6ff, 1.42);
    sunLight.position.set(24, 36, 22);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -36;
    sunLight.shadow.camera.right = 36;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 95;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x6c9bd2, 0.58);
    rimLight.position.set(-28, 16, -24);
    scene.add(rimLight);

    const torchLights: THREE.PointLight[] = [];
    const torchLightSpecs: ReadonlyArray<
      readonly [number, number, number, number, number, number]
    > = [
      // Central Reincarnation Stone circle warm torch glow
      [GENERAL_SPAWN_X, 3.6, GENERAL_SPAWN_Z, 0xff9b3d, 5.8, 22],
      // West & East Firewarrior hearth glow
      [-19.5, 4.2, -10.5, 0xff772e, 4.8, 19],
      [19.5, 4.2, -10.5, 0xff772e, 4.8, 19],
    ];
    for (let i = 0; i < torchLightSpecs.length; i++) {
      const [lx, ly, lz, color, intensity, distance] = torchLightSpecs[i];
      const pt = new THREE.PointLight(color, intensity, distance, 1.6);
      pt.position.set(lx, ly, lz);
      pt.userData.baseIntensity = intensity;
      scene.add(pt);
      torchLights.push(pt);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Snow-Covered Village Island + Coastal Cliff Rim + Rippling Surrounding Ocean
    const grassTex = createSnowGroundTexture(maxAniso);
    grassTex.repeat.set(9, 7);
    const cliffTex = createCliffTexture(maxAniso);
    cliffTex.repeat.set(12, 1);
    const waterTex = createWaterTexture(maxAniso);
    waterTex.repeat.set(18, 18);

    const islandGeo = new THREE.CylinderGeometry(32, 35.5, 2.6, 36);
    islandGeo.scale(1.18, 1, 0.82);
    const grassMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.0,
    });
    const cliffMat = new THREE.MeshStandardMaterial({
      map: cliffTex,
      color: 0xd9e3ec,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.0,
    });
    const islandMesh = new THREE.Mesh(islandGeo, [cliffMat, grassMat, cliffMat]);
    islandMesh.position.set(0, -1.3, 0);
    islandMesh.receiveShadow = true;
    scene.add(islandMesh);

    const waterGeo = new THREE.PlaneGeometry(340, 340);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x1d4f72,
      roughness: 0.3,
      metalness: 0.18,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -2.05;
    scene.add(waterMesh);

    // Living Atmospheric Mist, Drifting Foggy Clouds & Floating Fireflies
    const cloudTextures: THREE.Texture[] = [];
    const cloudGeos: THREE.BufferGeometry[] = [];
    const cloudMats: THREE.Material[] = [];

    const createSoftCloudTexture = (
      tintHex: string,
      lobes: ReadonlyArray<readonly [number, number, number, number]>,
    ): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, c.width, c.height);
        const rgb = new THREE.Color(tintHex);
        const r = Math.round(rgb.r * 255);
        const g = Math.round(rgb.g * 255);
        const b = Math.round(rgb.b * 255);
        for (const [lx, ly, rad, alpha] of lobes) {
          const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, rad);
          grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
          grad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha * 0.48})`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, c.width, c.height);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      cloudTextures.push(tex);
      return tex;
    };

    const fogTexA = createSoftCloudTexture('#9ab6d4', [
      [78, 66, 62, 0.42],
      [130, 56, 68, 0.46],
      [182, 68, 56, 0.36],
      [115, 76, 54, 0.28],
    ]);
    const fogTexB = createSoftCloudTexture('#c9d8ea', [
      [66, 68, 52, 0.38],
      [126, 60, 62, 0.42],
      [190, 64, 54, 0.32],
    ]);
    const warmFogTex = createSoftCloudTexture('#6f96bc', [
      [128, 64, 72, 0.36],
      [84, 68, 54, 0.24],
      [172, 68, 52, 0.24],
    ]);

    interface DriftingCloudSpec {
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      baseY: number;
      baseZ: number;
      speedX: number;
      driftRangeX: number;
      bobAmp: number;
      bobFreq: number;
      baseOpacity: number;
      phase: number;
    }
    const driftingClouds: DriftingCloudSpec[] = [];

    // Low sweeping coastal & valley fog wisps across the water and island rim
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.SpriteMaterial({
        map: i % 3 === 0 ? warmFogTex : i % 2 === 0 ? fogTexA : fogTexB,
        transparent: true,
        depthWrite: false,
        opacity: 0.22 + (i % 4) * 0.04,
      });
      cloudMats.push(mat);
      const sp = new THREE.Sprite(mat);
      const scaleW = 16 + (i % 5) * 4.8;
      sp.scale.set(scaleW, scaleW * 0.46, 1);
      const ringAngle = (i / 18) * Math.PI * 2;
      const onInner = i % 3 === 0;
      const radius = onInner ? 11 + (i % 3) * 4.5 : 27 + (i % 4) * 6.5;
      const startX = Math.cos(ringAngle) * radius * 1.15;
      const startZ = Math.sin(ringAngle) * radius * 0.85;
      const baseY = onInner ? 1.8 + (i % 3) * 0.9 : 0.6 + (i % 4) * 1.1;
      sp.position.set(startX, baseY, startZ);
      scene.add(sp);
      driftingClouds.push({
        sprite: sp,
        mat,
        baseY,
        baseZ: startZ,
        speedX: 0.55 + (i % 5) * 0.22,
        driftRangeX: 52,
        bobAmp: 0.35 + (i % 3) * 0.12,
        bobFreq: 0.38 + (i % 4) * 0.09,
        baseOpacity: onInner ? 0.16 : 0.26,
        phase: i * 1.37,
      });
    }

    // Elevated wispy drifting cloudbanks sweeping gently across the village sky
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.SpriteMaterial({
        map: i % 2 === 0 ? fogTexB : fogTexA,
        transparent: true,
        depthWrite: false,
        opacity: 0.18 + (i % 3) * 0.045,
      });
      cloudMats.push(mat);
      const sp = new THREE.Sprite(mat);
      const scaleW = 28 + (i % 4) * 8.5;
      sp.scale.set(scaleW, scaleW * 0.42, 1);
      const startX = -46 + i * 13.5;
      const baseZ = -26 + (i % 4) * 14;
      const baseY = 10.5 + (i % 3) * 2.8;
      sp.position.set(startX, baseY, baseZ);
      scene.add(sp);
      driftingClouds.push({
        sprite: sp,
        mat,
        baseY,
        baseZ,
        speedX: 1.05 + (i % 3) * 0.38,
        driftRangeX: 58,
        bobAmp: 0.45,
        bobFreq: 0.25 + (i % 3) * 0.07,
        baseOpacity: 0.19,
        phase: i * 2.1,
      });
    }

    // Soft flat low-lying ground fog blankets creeping across the snowy village clearing,
    // between the pines, and curling around hut bases (below sprites & hats).
    const groundFogTexA = createSoftCloudTexture('#c5dbf2', [
      [128, 64, 72, 0.42],
      [74, 62, 54, 0.30],
      [182, 66, 56, 0.30],
      [128, 46, 46, 0.20],
    ]);
    const groundFogTexB = createSoftCloudTexture('#9abbd9', [
      [128, 64, 70, 0.38],
      [82, 70, 56, 0.28],
      [174, 58, 56, 0.26],
    ]);
    const groundFogGeo = new THREE.PlaneGeometry(1, 1);
    groundFogGeo.rotateX(-Math.PI / 2);
    cloudGeos.push(groundFogGeo);

    interface LowGroundFogSpec {
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      baseX: number;
      baseY: number;
      baseZ: number;
      driftAmpX: number;
      driftAmpZ: number;
      driftSpeed: number;
      rotSpeed: number;
      baseOpacity: number;
      phase: number;
    }
    const lowGroundFogs: LowGroundFogSpec[] = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: i % 2 === 0 ? groundFogTexA : groundFogTexB,
        transparent: true,
        depthWrite: false,
        opacity: 0.17 + (i % 3) * 0.035,
      });
      cloudMats.push(mat);
      const mesh = new THREE.Mesh(groundFogGeo, mat);
      const isOuter = i >= 8;
      const angle = ((i % 8) / 8) * Math.PI * 2 + (isOuter ? 0.38 : 0.08);
      const radiusX = isOuter ? 21 + (i % 3) * 5.2 : 8.5 + (i % 3) * 4.2;
      const radiusZ = isOuter ? 14.5 + (i % 3) * 3.6 : 6.2 + (i % 3) * 3.0;
      const baseX = Math.cos(angle) * radiusX;
      const baseZ = Math.sin(angle) * radiusZ + (isOuter ? 0.5 : 2.5);
      const baseY = (isOuter ? 0.34 : 0.44) + (i % 4) * 0.17;
      const scaleW = isOuter ? 22 + (i % 4) * 4.5 : 15 + (i % 3) * 3.8;
      const scaleD = scaleW * 0.58;
      mesh.scale.set(scaleW, 1, scaleD);
      mesh.position.set(baseX, baseY, baseZ);
      mesh.rotation.y = angle + (i % 5) * 0.4;
      mesh.renderOrder = 3;
      scene.add(mesh);
      lowGroundFogs.push({
        mesh,
        mat,
        baseX,
        baseY,
        baseZ,
        driftAmpX: isOuter ? 4.2 : 3.2,
        driftAmpZ: isOuter ? 2.4 : 1.9,
        driftSpeed: 0.14 + (i % 4) * 0.04,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.018 + (i % 3) * 0.008),
        baseOpacity: isOuter ? 0.22 : 0.16,
        phase: i * 1.13,
      });
    }

    // Extra soft knee-high mist puffs hugging the perimeter cliffs
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: i % 2 === 0 ? groundFogTexA : fogTexB,
        transparent: true,
        depthWrite: false,
        opacity: 0.16 + (i % 3) * 0.03,
      });
      cloudMats.push(mat);
      const sp = new THREE.Sprite(mat);
      const scaleW = 19 + (i % 4) * 4.2;
      sp.scale.set(scaleW, scaleW * 0.28, 1);
      const angle = (i / 10) * Math.PI * 2 + 0.25;
      const startX = Math.cos(angle) * 28.5;
      const startZ = Math.sin(angle) * 19.5;
      const baseY = 0.55 + (i % 3) * 0.32;
      sp.position.set(startX, baseY, startZ);
      sp.renderOrder = 3;
      scene.add(sp);
      driftingClouds.push({
        sprite: sp,
        mat,
        baseY,
        baseZ: startZ,
        speedX: 0.4 + (i % 3) * 0.16,
        driftRangeX: 44,
        bobAmp: 0.18,
        bobFreq: 0.34 + (i % 3) * 0.07,
        baseOpacity: 0.17,
        phase: i * 0.92 + 4.0,
      });
    }

    // Gentle floating golden firefly / ember motes drifting over the village clearing
    const moteCount = 42;
    const motePositions = new Float32Array(moteCount * 3);
    const moteSeeds = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const angle = (i / moteCount) * Math.PI * 2 + (i % 5) * 0.4;
      const r = 3.5 + ((i * 7.3) % 24);
      motePositions[i * 3] = Math.cos(angle) * r;
      motePositions[i * 3 + 1] = 1.1 + ((i * 1.9) % 6.2);
      motePositions[i * 3 + 2] = Math.sin(angle) * r * 0.78;
      moteSeeds[i * 3] = i * 1.73;
      moteSeeds[i * 3 + 1] = 0.28 + (i % 5) * 0.11;
      moteSeeds[i * 3 + 2] = motePositions[i * 3 + 1];
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    cloudGeos.push(moteGeo);
    const moteMat = new THREE.PointsMaterial({
      color: 0xffdd88,
      size: 0.34,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    cloudMats.push(moteMat);
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    // High-poly land: dense grid displaced by the real Middle Ground heightmap,
    // with flattened pads under every building/path and a coastal cliff falloff.
    let terrainMesh: THREE.Mesh | null = null;
    let terrainSnowTex: THREE.CanvasTexture | null = null;
    if (getVillageTerrainMap()) {
      terrainSnowTex = createSnowGroundTexture(maxAniso);
      terrainSnowTex.repeat.set(20, 14);
      const terrainGeo = new THREE.PlaneGeometry(80, 54, 160, 108);
      terrainGeo.rotateX(-Math.PI / 2);
      const tPos = terrainGeo.attributes.position;
      for (let i = 0; i < tPos.count; i++) {
        tPos.setY(i, villageTerrainHeight(tPos.getX(i), tPos.getZ(i)));
      }
      terrainGeo.computeVertexNormals();
      terrainMesh = new THREE.Mesh(
        terrainGeo,
        new THREE.MeshStandardMaterial({
          map: terrainSnowTex,
          color: 0xffffff,
          roughness: 1.0,
          metalness: 0.0,
          envMapIntensity: 0.0,
        }),
      );
      terrainMesh.receiveShadow = true;
      scene.add(terrainMesh);
    }

    // Frosted stone/packed-snow plaza apron & footpaths leading from all 8 Huts to the Reincarnation Stone circle
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xc2d0de,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.0,
      transparent: true,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pathGeos: THREE.BufferGeometry[] = [];
    const plazaGeo = new THREE.CircleGeometry(5.8, 36);
    plazaGeo.rotateX(-Math.PI / 2);
    pathGeos.push(plazaGeo);
    const plazaMesh = new THREE.Mesh(plazaGeo, pathMat);
    plazaMesh.position.set(GENERAL_SPAWN_X, 0.045, GENERAL_SPAWN_Z);
    plazaMesh.receiveShadow = true;
    scene.add(plazaMesh);

    for (const plot of HUT_PLOTS) {
      const dx = plot.doorX - GENERAL_SPAWN_X;
      const dz = plot.doorZ - GENERAL_SPAWN_Z;
      const dist = Math.hypot(dx, dz);
      const stripGeo = new THREE.PlaneGeometry(1.45, dist);
      stripGeo.rotateX(-Math.PI / 2);
      pathGeos.push(stripGeo);
      const strip = new THREE.Mesh(stripGeo, pathMat);
      strip.position.set(
        (GENERAL_SPAWN_X + plot.doorX) * 0.5,
        0.042,
        (GENERAL_SPAWN_Z + plot.doorZ) * 0.5,
      );
      strip.rotation.y = Math.atan2(dx, dz);
      strip.receiveShadow = true;
      scene.add(strip);
    }

    // Stylized low-poly Populous Village Prop Materials & Modular Prop Groups
    const propMaterials = createVillagePropMaterials();
    const proceduralPropGroups: THREE.Group[] = [];
    const torchFlames: THREE.Object3D[] = [];

    // 1. Central Reincarnation Stone Circle (sunken dais + glowing cyan rune monoliths)
    const reincarnationCircle = createReincarnationCircle(
      3.65,
      8,
      propMaterials,
      1.35,
    );
    reincarnationCircle.position.set(GENERAL_SPAWN_X, 0, GENERAL_SPAWN_Z);
    scene.add(reincarnationCircle);
    proceduralPropGroups.push(reincarnationCircle);

    // General Spawn Area resting cleanly on the central Reincarnation Stone dais
    const spawnSite = createGeneralSpawnPointMesh('team1');
    spawnSite.group.position.set(GENERAL_SPAWN_X, 0.15, GENERAL_SPAWN_Z);
    scene.add(spawnSite.group);

    const spawnRuneGeo = new THREE.RingGeometry(2.55, 3.12, 36);
    spawnRuneGeo.rotateX(-Math.PI / 2);
    const spawnRuneMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const spawnRuneRing = new THREE.Mesh(spawnRuneGeo, spawnRuneMat);
    spawnRuneRing.position.set(GENERAL_SPAWN_X, 0.04, GENERAL_SPAWN_Z);
    scene.add(spawnRuneRing);

    // Authentic in-game 3D Building Visual Factory (Guard Towers, Training Huts & the 8 interactive Huts)
    const hutFactory = createLobbyHutVisualFactory(maxAniso);

    // 2. Ring the outer island perimeter with 6 distinct authentic in-game Guard Towers
    const guardTowerSpecs: ReadonlyArray<readonly [number, number, BuildingTeam]> = [
      [-28.5, -7.8, 2],  // Red Guard Tower
      [28.5, -7.8, 4],   // Green Guard Tower
      [-25.2, 11.6, 1],  // Blue Guard Tower
      [25.2, 11.6, 3],   // Yellow Guard Tower
      [-12.6, -18.2, 5], // Solar Guard Tower
      [12.6, -18.2, 8],  // Glacier Guard Tower
    ];
    for (let i = 0; i < guardTowerSpecs.length; i++) {
      const [gx, gz, team] = guardTowerSpecs[i];
      const { group: tower, animParts: towerAnim } =
        hutFactory.createGuardTowerVisual(team);
      tower.position.set(gx, villageTerrainHeight(gx, gz), gz);
      tower.lookAt(GENERAL_SPAWN_X, 0, GENERAL_SPAWN_Z);
      attachBuildingModel(
        tower,
        'guard_tower',
        1,
        team,
        towerAnim.smokePuffs,
      );
      scene.add(tower);
      proceduralPropGroups.push(tower);
    }

    // 3. Place 4 distinct authentic in-game Training Huts (Red/Green Firewarrior + Blue/Yellow Warrior)
    const firewarriorBrazierFlames: THREE.Mesh[] = [];
    const trainingHutSpecs: ReadonlyArray<{
      x: number;
      z: number;
      team: BuildingTeam;
      kind: 'firewarrior' | 'warrior';
      scale: number;
    }> = [
      { x: -23.2, z: -13.6, team: 2, kind: 'firewarrior', scale: 0.78 }, // Red Firewarrior Training Hut
      { x: 23.2, z: -13.6, team: 4, kind: 'firewarrior', scale: 0.78 },  // Green Firewarrior Training Hut
      { x: -8.2, z: 16.0, team: 1, kind: 'warrior', scale: 0.82 },       // Blue Warrior Training Hut
      { x: 8.2, z: 16.0, team: 3, kind: 'warrior', scale: 0.82 },        // Yellow Warrior Training Hut
    ];
    for (let i = 0; i < trainingHutSpecs.length; i++) {
      const spec = trainingHutSpecs[i];
      if (spec.kind === 'firewarrior') {
        const built = hutFactory.createFirewarriorHutVisual(spec.team);
        built.group.position.set(
          spec.x,
          villageTerrainHeight(spec.x, spec.z),
          spec.z,
        );
        built.group.scale.multiplyScalar(spec.scale);
        built.group.lookAt(GENERAL_SPAWN_X, 0, GENERAL_SPAWN_Z);
        attachBuildingModel(
          built.group,
          'firewarrior_hut',
          1,
          spec.team,
          built.brazierFlames,
        );
        scene.add(built.group);
        proceduralPropGroups.push(built.group);
        for (const f of built.brazierFlames) {
          f.userData.baseY = f.position.y;
          firewarriorBrazierFlames.push(f);
        }
      } else {
        const built = hutFactory.createWarriorHutVisual(spec.team);
        built.group.position.set(
          spec.x,
          villageTerrainHeight(spec.x, spec.z),
          spec.z,
        );
        built.group.scale.setScalar(spec.scale);
        built.group.lookAt(GENERAL_SPAWN_X, 0, GENERAL_SPAWN_Z);
        attachBuildingModel(built.group, 'warrior_hut', 1, spec.team);
        scene.add(built.group);
        proceduralPropGroups.push(built.group);
      }
    }

    // Accent Village Props: Architectural Tribal Shrine Totems & Timber-Stone Fire Braziers
    // Built with the exact same procedural building textures as our Huts, Guard Towers & Training Huts
    const accentShadowTex = createContactShadowTexture();
    const accentStoneTex = createRampStoneTexture(maxAniso);
    const accentRootTex = createGuardTowerRootBaseTexture(maxAniso);
    const accentPalisadeTex = createLevel1PalisadeTexture(maxAniso);
    const accentThatchTex = createHutThatchTexture(maxAniso);
    const accentMossyTex = createMossyRoofTexture(maxAniso);
    const accentShieldTex = createTotemShieldTexture(maxAniso);
    const extraTextures: THREE.Texture[] = [
      accentShadowTex,
      accentStoneTex,
      accentRootTex,
      accentPalisadeTex,
      accentThatchTex,
      accentMossyTex,
      accentShieldTex,
    ];

    const accentAssets: VillageAccentAssets = {
      shadowDiscGeo: new THREE.CircleGeometry(0.95, 20),
      braceGeo: new THREE.BoxGeometry(0.12, 0.62, 0.14),
      bronzeBandGeo: new THREE.TorusGeometry(0.37, 0.042, 7, 14),
      ironBandGeo: new THREE.TorusGeometry(0.36, 0.044, 7, 14),
      totemFootGeo: new THREE.CylinderGeometry(0.62, 0.76, 0.28, 8),
      totemPlinthGeo: new THREE.CylinderGeometry(0.46, 0.58, 0.2, 8),
      totemPoleGeo: new THREE.CylinderGeometry(0.24, 0.34, 2.38, 8),
      totemCrossbeamGeo: new THREE.CylinderGeometry(0.085, 0.095, 1.74, 7),
      totemCrossCapGeo: new THREE.CylinderGeometry(0.06, 0.11, 0.16, 7),
      totemBannerGeo: new THREE.BoxGeometry(0.24, 0.68, 0.045),
      totemShieldRimGeo: new THREE.TorusGeometry(0.34, 0.042, 8, 18),
      totemShieldFaceGeo: new THREE.CircleGeometry(0.33, 18),
      totemRoofSkirtGeo: new THREE.ConeGeometry(0.84, 0.42, 6),
      totemRoofGeo: new THREE.ConeGeometry(0.68, 0.68, 6),
      totemFinialBaseGeo: new THREE.CylinderGeometry(0.08, 0.16, 0.24, 6),
      totemFinialTipGeo: new THREE.OctahedronGeometry(0.14, 0),
      torchFootGeo: new THREE.CylinderGeometry(0.48, 0.6, 0.24, 8),
      torchCollarGeo: new THREE.CylinderGeometry(0.36, 0.45, 0.16, 8),
      torchStandGeo: new THREE.CylinderGeometry(0.24, 0.35, 1.38, 8),
      torchBowlGeo: new THREE.CylinderGeometry(0.44, 0.27, 0.34, 8),
      torchRimGeo: new THREE.TorusGeometry(0.42, 0.045, 7, 16),
      torchProngGeo: new THREE.BoxGeometry(0.055, 0.26, 0.055),
      emberBedGeo: new THREE.CylinderGeometry(0.35, 0.3, 0.08, 8),
      flameOuterGeo: new THREE.ConeGeometry(0.3, 0.96, 7),
      flameInnerGeo: new THREE.ConeGeometry(0.16, 0.66, 6),
      flameSideGeo: new THREE.ConeGeometry(0.13, 0.56, 6),
      contactShadowMat: new THREE.MeshBasicMaterial({
        map: accentShadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      stoneMat: new THREE.MeshStandardMaterial({
        map: accentStoneTex,
        roughness: 0.92,
        metalness: 0.03,
      }),
      rootTimberMat: new THREE.MeshStandardMaterial({
        map: accentRootTex,
        roughness: 0.88,
        metalness: 0.02,
      }),
      palisadeMat: new THREE.MeshStandardMaterial({
        map: accentPalisadeTex,
        roughness: 0.9,
        metalness: 0.02,
      }),
      thatchMat: new THREE.MeshStandardMaterial({
        map: accentThatchTex,
        roughness: 0.92,
        metalness: 0.02,
      }),
      mossyRoofMat: new THREE.MeshStandardMaterial({
        map: accentMossyTex,
        roughness: 0.94,
        metalness: 0.02,
      }),
      goldTrimMat: new THREE.MeshStandardMaterial({
        color: 0xd6a648,
        roughness: 0.3,
        metalness: 0.74,
      }),
      ironMat: new THREE.MeshStandardMaterial({
        color: 0x262a31,
        roughness: 0.48,
        metalness: 0.68,
      }),
      bannerClothMat: new THREE.MeshStandardMaterial({
        color: 0x265492,
        roughness: 0.82,
        metalness: 0.04,
      }),
      shieldEmblemMat: new THREE.MeshStandardMaterial({
        map: accentShieldTex,
        roughness: 0.66,
        metalness: 0.14,
      }),
      fireOuterMat: new THREE.MeshStandardMaterial({
        color: 0xff6e1e,
        emissive: 0xe84808,
        emissiveIntensity: 1.85,
        roughness: 0.42,
        metalness: 0.0,
      }),
      fireInnerMat: new THREE.MeshStandardMaterial({
        color: 0xfff099,
        emissive: 0xffbe2e,
        emissiveIntensity: 2.3,
        roughness: 0.25,
        metalness: 0.0,
      }),
      mats: propMaterials,
    };

    const extraGeos: THREE.BufferGeometry[] = [
      accentAssets.shadowDiscGeo,
      accentAssets.braceGeo,
      accentAssets.bronzeBandGeo,
      accentAssets.ironBandGeo,
      accentAssets.totemFootGeo,
      accentAssets.totemPlinthGeo,
      accentAssets.totemPoleGeo,
      accentAssets.totemCrossbeamGeo,
      accentAssets.totemCrossCapGeo,
      accentAssets.totemBannerGeo,
      accentAssets.totemShieldRimGeo,
      accentAssets.totemShieldFaceGeo,
      accentAssets.totemRoofSkirtGeo,
      accentAssets.totemRoofGeo,
      accentAssets.totemFinialBaseGeo,
      accentAssets.totemFinialTipGeo,
      accentAssets.torchFootGeo,
      accentAssets.torchCollarGeo,
      accentAssets.torchStandGeo,
      accentAssets.torchBowlGeo,
      accentAssets.torchRimGeo,
      accentAssets.torchProngGeo,
      accentAssets.emberBedGeo,
      accentAssets.flameOuterGeo,
      accentAssets.flameInnerGeo,
      accentAssets.flameSideGeo,
    ];
    const extraMats: THREE.Material[] = [
      accentAssets.contactShadowMat,
      accentAssets.stoneMat,
      accentAssets.rootTimberMat,
      accentAssets.palisadeMat,
      accentAssets.thatchMat,
      accentAssets.mossyRoofMat,
      accentAssets.goldTrimMat,
      accentAssets.ironMat,
      accentAssets.bannerClothMat,
      accentAssets.shieldEmblemMat,
      accentAssets.fireOuterMat,
      accentAssets.fireInnerMat,
    ];

    // 6 Carved Wooden Totems framing the central plaza & village paths
    const totemCoords: ReadonlyArray<readonly [number, number]> = [
      [-6.2, 4.4],
      [6.2, 4.4],
      [-11.8, -5.2],
      [11.8, -5.2],
      [-18.8, 6.4],
      [18.8, 6.4],
    ];
    for (let i = 0; i < totemCoords.length; i++) {
      const [tx, tz] = totemCoords[i];
      const totem = buildCarvedWoodenTotem(accentAssets);
      totem.position.set(tx, villageTerrainHeight(tx, tz), tz);
      totem.rotation.y = Math.atan2(GENERAL_SPAWN_X - tx, GENERAL_SPAWN_Z - tz);
      scene.add(totem);
    }

    // 6 Warm Courtyard Torch Braziers flanking the Reincarnation Circle & main paths
    const torchCoords: ReadonlyArray<readonly [number, number]> = [
      [-4.8, 5.6],
      [4.8, 5.6],
      [-4.8, 10.9],
      [4.8, 10.9],
      [-10.8, -9.4],
      [10.8, -9.4],
    ];
    for (let i = 0; i < torchCoords.length; i++) {
      const [bx, bz] = torchCoords[i];
      const { group, flame } = buildTorchBrazier(accentAssets);
      group.position.set(bx, villageTerrainHeight(bx, bz), bz);
      scene.add(group);
      torchFlames.push(flame);
    }

    // Lush Perimeter Pine Tree Clusters & Boulders (keeping center & all 8 huts clear)
    const pineTrunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.3, 6);
    const pineConeGeo = new THREE.ConeGeometry(0.95, 1.55, 7);
    const pineTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x4f3622,
      roughness: 0.92,
      metalness: 0.0,
    });
    const pineFoliageMatA = new THREE.MeshStandardMaterial({
      color: 0x224a28,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
    const pineFoliageMatB = new THREE.MeshStandardMaterial({
      color: 0x2c5b31,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
    const pineFoliageMatC = new THREE.MeshStandardMaterial({
      color: 0x1c3d22,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });
    extraMats.push(pineFoliageMatC);

    const perimeterTreeCoords: ReadonlyArray<readonly [number, number, number]> = [
      // North-west grove
      [-28.2, -13.2, 1.08],
      [-26.2, -15.6, 0.92],
      [-18.8, -17.6, 1.15],
      [-16.4, -18.8, 0.86],
      // North-central ridge grove
      [-6.8, -19.2, 1.04],
      [-2.2, -19.6, 1.16],
      [2.2, -19.4, 0.94],
      [6.8, -19.1, 1.08],
      // North-east grove
      [16.6, -18.6, 0.9],
      [19.0, -17.4, 1.16],
      [26.2, -15.4, 0.94],
      [28.4, -12.8, 1.05],
      // West cliffside clusters
      [-31.2, -4.4, 1.12],
      [-32.4, -1.6, 0.88],
      [-31.4, 5.2, 1.0],
      [-29.2, 8.2, 0.84],
      [-27.8, 14.4, 1.06],
      [-21.2, 16.4, 0.92],
      // East cliffside clusters
      [31.2, -4.2, 1.08],
      [32.2, -1.4, 0.86],
      [31.0, 5.4, 1.12],
      [29.0, 8.4, 0.85],
      [27.6, 14.4, 1.0],
      [21.4, 16.2, 0.94],
      // South coastal clusters framing the overlook
      [-14.2, 17.8, 0.92],
      [-11.2, 18.8, 0.82],
      [11.4, 18.8, 0.86],
      [14.4, 17.6, 0.96],
    ];
    const pineMats = [pineFoliageMatA, pineFoliageMatB, pineFoliageMatC];
    const christmasAssets = createPineChristmasAssets();
    extraGeos.push(
      christmasAssets.cordGeo,
      christmasAssets.bulbGeo,
      christmasAssets.starGeo,
      christmasAssets.snowCapGeo,
    );
    extraMats.push(
      christmasAssets.cordMat,
      ...christmasAssets.bulbMats,
      christmasAssets.starMat,
      christmasAssets.snowCapMat,
    );
    for (let i = 0; i < perimeterTreeCoords.length; i++) {
      const [tx, tz, sc] = perimeterTreeCoords[i];
      const tree = buildProceduralPineTree(
        pineTrunkGeo,
        pineConeGeo,
        pineTrunkMat,
        pineMats[i % pineMats.length],
        sc,
        christmasAssets,
        i,
      );
      tree.position.set(tx, villageTerrainHeight(tx, tz), tz);
      tree.rotation.y = i * 1.13;
      scene.add(tree);
    }

    // Scattered frost-dusted boulders & stepping stones along edges
    const boulderGeo = new THREE.DodecahedronGeometry(0.65, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0x9aa9b8,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    });
    const boulderCoords: ReadonlyArray<readonly [number, number, number]> = [
      [-25.5, -8.8, 1.1],
      [25.6, -8.4, 0.95],
      [-11.8, -15.6, 0.85],
      [11.6, -15.8, 1.05],
      [-22.8, 12.2, 0.9],
      [22.4, 12.4, 1.12],
      [-7.6, 12.4, 0.65],
      [7.6, 12.4, 0.68],
    ];
    for (let i = 0; i < boulderCoords.length; i++) {
      const [bx, bz, bs] = boulderCoords[i];
      const rock = new THREE.Mesh(boulderGeo, boulderMat);
      rock.position.set(bx, villageTerrainHeight(bx, bz) + 0.3 * bs, bz);
      rock.scale.set(bs * 1.2, bs * 0.72, bs);
      rock.rotation.set(0.2 * i, i * 0.8, 0.1 * i);
      rock.castShadow = true;
      rock.receiveShadow = true;
      scene.add(rock);
    }

    // 8 Interactive Huts built with the actual game's Hut Visual Factory
    const hutHitGeo = new THREE.CylinderGeometry(3.05, 3.3, 4.4, 10);
    const hutHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hutRingGeo = new THREE.RingGeometry(2.85, 3.25, 28);
    hutRingGeo.rotateX(-Math.PI / 2);

    const hutRuntimes: HutSlotRuntime[] = [];
    const hutHitMeshes: THREE.Mesh[] = [];

    for (const plot of HUT_PLOTS) {
      const root = new THREE.Group();
      root.position.set(plot.x, 0, plot.z);
      root.rotation.y = plot.rotY;
      scene.add(root);

      const visualHolder = new THREE.Group();
      root.add(visualHolder);

      const defaultStyle = DEFAULT_HUT_STYLES[plot.index] ?? {
        stage: 1 as const,
        team: 1 as BuildingTeam,
      };
      const isPortalPlot = plot.index === SHAMANS_RIFT_HUT_SLOT;
      const initialVisual = hutFactory.createHutVisual(
        defaultStyle.stage,
        defaultStyle.team,
      );
      if (isPortalPlot) {
        for (const puff of initialVisual.animParts.smokePuffs) {
          puff.visible = false;
        }
        const riftPortal = createShamansRiftPortal(1.12);
        riftPortal.group.position.set(0, 0, 0);
        visualHolder.add(riftPortal.group);
        riftPortalRef.current = riftPortal;
      } else {
        // Empty huts start quiet (chimney smoke hidden until occupied)
        for (const puff of initialVisual.animParts.smokePuffs) {
          puff.visible = false;
        }
        visualHolder.add(initialVisual.group);
        attachBuildingModel(
          initialVisual.group,
          'hut',
          defaultStyle.stage,
          defaultStyle.team,
          initialVisual.animParts.smokePuffs,
        );
      }

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf6c959,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const ringMesh = new THREE.Mesh(hutRingGeo, ringMat);
      ringMesh.position.y = 0.04;
      root.add(ringMesh);

      const hitMesh = new THREE.Mesh(hutHitGeo, hutHitMat);
      hitMesh.position.y = 2.0;
      hitMesh.userData.hutSlotIndex = plot.index;
      root.add(hitMesh);
      hutHitMeshes.push(hitMesh);

      hutRuntimes.push({
        plot,
        root,
        visualHolder,
        hitMesh,
        ringMesh,
        ringMat,
        animParts: initialVisual.animParts,
        currentStage: defaultStyle.stage,
        currentTeam: defaultStyle.team,
        occupied: false,
      });
    }

    // Rank-Matched Authentic Game Sprite Atlases + Festive Pixel-Art Santa Hats
    const atlasMap = createUnifiedAtlasMap();
    const santaHats = createSantaHatMaterials();
    const playerActors = new Map<string, PlayerActor>();
    const actorShadowGeo = new THREE.CircleGeometry(0.68, 16);
    actorShadowGeo.rotateX(-Math.PI / 2);
    const actorShadowMat = new THREE.MeshBasicMaterial({
      color: 0x091015,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    // Ambient roaming Wildmen & Braves wearing Christmas hats around the snowy village
    const festiveNpcs: FestiveNpcRuntime[] = [];
    for (const spec of FESTIVE_NPC_SPECS) {
      const atlas = atlasMap.get(spec.kind);
      if (!atlas) continue;
      const group = new THREE.Group();
      const shadow = new THREE.Mesh(actorShadowGeo, actorShadowMat);
      shadow.position.y = 0.03;
      group.add(shadow);

      const spriteGeo = atlas.createGeometry();
      const sprite = new THREE.Sprite(atlas.material);
      sprite.geometry = spriteGeo;
      sprite.center.set(0.5, atlas.spriteCenterY);
      sprite.scale.set(atlas.spriteScale, atlas.spriteScale, 1);
      sprite.position.y = 0.04;
      sprite.renderOrder = 6;
      group.add(sprite);

      const hatSpec = getSantaHatSpec(spec.kind);
      const hatSprite = new THREE.Sprite(santaHats.rightMat);
      hatSprite.center.set(0.453, 0.14);
      hatSprite.scale.set(hatSpec.width, hatSpec.height, 1);
      hatSprite.position.y = hatSpec.baseY;
      hatSprite.renderOrder = 7;
      group.add(hatSprite);

      const [startX, startZ] = spec.waypoints[0];
      group.position.set(startX, villageTerrainHeight(startX, startZ), startZ);
      scene.add(group);

      festiveNpcs.push({
        kind: spec.kind,
        group,
        sprite,
        spriteGeo,
        hatSprite,
        hatBaseY: hatSpec.baseY,
        frameCache: { lastSlot: -1, lastFlip: false },
        waypoints: spec.waypoints,
        wpIdx: spec.waypoints.length > 1 ? 1 : 0,
        x: startX,
        z: startZ,
        facingX: 0,
        facingZ: 1,
        speed: spec.speed,
        pauseTimer: spec.phaseOffset % 1.4,
        pauseMin: spec.pauseMin,
        pauseMax: spec.pauseMax,
        animTime: spec.phaseOffset * 3.1,
      });
    }

    const rebuildHutVisualIfNeeded = (
      runtime: HutSlotRuntime,
      nextStage: 1 | 2 | 3,
      nextTeam: BuildingTeam,
      nextOccupied: boolean,
    ) => {
      if (runtime.plot.index === SHAMANS_RIFT_HUT_SLOT) {
        runtime.occupied = nextOccupied;
        return;
      }
      runtime.occupied = nextOccupied;
      if (runtime.currentStage !== nextStage || runtime.currentTeam !== nextTeam) {
        while (runtime.visualHolder.children.length > 0) {
          runtime.visualHolder.remove(runtime.visualHolder.children[0]);
        }
        const nextVisual = hutFactory.createHutVisual(nextStage, nextTeam);
        runtime.visualHolder.add(nextVisual.group);
        attachBuildingModel(
          nextVisual.group,
          'hut',
          nextStage,
          nextTeam,
          nextVisual.animParts.smokePuffs,
        );
        runtime.animParts = nextVisual.animParts;
        runtime.currentStage = nextStage;
        runtime.currentTeam = nextTeam;
      }
      for (const puff of runtime.animParts.smokePuffs) {
        puff.visible = nextOccupied;
      }
    };

    const syncActorsAndHuts = () => {
      const players = onlinePlayersRef.current;
      const slots = slotToHutRef.current;
      const currentActiveHutId = activeHutIdRef.current;
      const hoveredIdx = hoveredSlotRef.current;

      // Map each Hut ID to its village slot & determine player occupancy (up to 8 players, 1 General per seat)
      const hutIdToSlot = new Map<string, number>();
      const playerSeatInHut = new Map<
        string,
        { slotIdx: number; seatIdx: number; generalVariant: GeneralSpriteVariant }
      >();

      for (let i = 0; i < 8; i++) {
        const hut = slots[i];
        const rt = hutRuntimes[i];
        if (i === SINGLEPLAYER_HUT_SLOT) {
          rebuildHutVisualIfNeeded(rt, 3, 3, true);
          const isHovered = hoveredIdx === i;
          rt.ringMat.color.setHex(0xfbbf24);
          rt.ringMat.opacity = isHovered ? 0.92 : 0.56;
          continue;
        }
        if (i === SHAMANS_RIFT_HUT_SLOT) {
          rebuildHutVisualIfNeeded(rt, 3, 1, true);
          const isHovered = hoveredIdx === i;
          rt.ringMat.color.setHex(0x38bdf8);
          rt.ringMat.opacity = isHovered ? 0.95 : 0.62;
          continue;
        }
        if (i === ARMAGEDDON_HUT_SLOT) {
          rebuildHutVisualIfNeeded(rt, 1, 2, true);
          const isInsideArm = Boolean(hut && hut.id === currentActiveHutId);
          const isHovered = hoveredIdx === i;
          rt.ringMat.color.setHex(isInsideArm ? 0x6ce8a0 : 0xff4b2b);
          rt.ringMat.opacity = isHovered ? 0.95 : hut ? 0.78 : 0.62;
          if (!hut) continue;
        }
        if (!hut) {
          const defaultStyle = DEFAULT_HUT_STYLES[i] ?? {
            stage: 1 as const,
            team: 1 as BuildingTeam,
          };
          rebuildHutVisualIfNeeded(
            rt,
            defaultStyle.stage,
            defaultStyle.team,
            false,
          );
          const isHovered = hoveredIdx === i;
          rt.ringMat.color.setHex(0xf6c959);
          rt.ringMat.opacity = isHovered ? 0.65 : 0.12;
        } else {
          hutIdToSlot.set(hut.id, i);
          if (i !== ARMAGEDDON_HUT_SLOT) {
            const nextStage: 1 | 2 | 3 =
              hut.playerCount >= 5 ? 3 : hut.playerCount >= 2 ? 2 : 1;
            const nextTeam = rankToHutTeam(hut.slot1.iconId);
            rebuildHutVisualIfNeeded(rt, nextStage, nextTeam, true);
          }

          const isInside = hut.id === currentActiveHutId;
          const isHovered = hoveredIdx === i;
          if (isInside) {
            rt.ringMat.color.setHex(0x6ce8a0);
            rt.ringMat.opacity = isHovered ? 0.9 : 0.72;
          } else {
            rt.ringMat.color.setHex(0xf6c959);
            rt.ringMat.opacity = isHovered ? 0.82 : 0.42;
          }

          const seats = getHutSlots(hut);
          seats.forEach((seat, seatIdx) => {
            if (seat) {
              const colorId =
                hut.slotColors[seatIdx] ?? DEFAULT_SLOT_COLORS[seatIdx] ?? 'blue';
              playerSeatInHut.set(seat.uid, {
                slotIdx: i,
                seatIdx,
                generalVariant: TRIBE_COLOR_META[colorId].generalVariant,
              });
            }
          });
        }
      }

      // Remove actors who went offline
      const presentUids = new Set(players.map((p) => p.uid));
      for (const [uid, actor] of Array.from(playerActors.entries())) {
        if (!presentUids.has(uid)) {
          scene.remove(actor.group);
          actor.spriteGeo.dispose();
          playerActors.delete(uid);
        }
      }

      // Create or update actors for every online player
      const localUid = profileRef.current?.uid ?? null;
      const spawnWaiters = players.filter((p) => {
        if (localUid && p.uid === localUid) {
          return !currentActiveHutId || !hutIdToSlot.has(currentActiveHutId);
        }
        if (playerSeatInHut.has(p.uid)) return false;
        if (p.currentHutId && hutIdToSlot.has(p.currentHutId)) return false;
        return true;
      });
      const waiterOrderByUid = new Map<string, number>();
      spawnWaiters.forEach((p, idx) => waiterOrderByUid.set(p.uid, idx));

      for (let i = 0; i < players.length; i++) {
        const player = players[i];
        const isLocal = Boolean(localUid && player.uid === localUid);
        const rawSeatInfo = playerSeatInHut.get(player.uid);
        const seatInfo =
          isLocal && !currentActiveHutId
            ? undefined
            : isLocal && currentActiveHutId && rawSeatInfo
              ? slots[rawSeatInfo.slotIdx]?.id === currentActiveHutId
                ? rawSeatInfo
                : undefined
              : rawSeatInfo;
        // Everyone's MatchMaker sprite always signifies their rank / staff role
        const desiredKind = playerToSpriteKind(player);
        let actor = playerActors.get(player.uid);

        if (!actor) {
          const atlas = atlasMap.get(desiredKind)!;
          const group = new THREE.Group();
          const initialWaiterIdx = waiterOrderByUid.get(player.uid) ?? i;
          const spawnPos = getSpawnSlotPosition(
            initialWaiterIdx,
            Math.max(1, spawnWaiters.length),
          );

          const shadow = new THREE.Mesh(actorShadowGeo, actorShadowMat);
          shadow.position.y = 0.03;
          group.add(shadow);

          const spriteGeo = atlas.createGeometry();
          const sprite = new THREE.Sprite(atlas.material);
          sprite.geometry = spriteGeo;
          sprite.center.set(0.5, atlas.spriteCenterY);
          sprite.scale.set(atlas.spriteScale, atlas.spriteScale, 1);
          sprite.position.y = 0.04;
          sprite.renderOrder = 6;
          group.add(sprite);

          const hatSpec = getSantaHatSpec(desiredKind);
          const hatSprite = new THREE.Sprite(santaHats.rightMat);
          hatSprite.center.set(0.453, 0.14);
          hatSprite.scale.set(hatSpec.width, hatSpec.height, 1);
          hatSprite.position.y = hatSpec.baseY;
          hatSprite.visible = hatSpec.visible;
          hatSprite.renderOrder = 7;
          group.add(hatSprite);

          group.position.set(
            spawnPos.x,
            villageTerrainHeight(spawnPos.x, spawnPos.z),
            spawnPos.z,
          );
          scene.add(group);

          actor = {
            uid: player.uid,
            spriteKind: desiredKind,
            group,
            sprite,
            spriteGeo,
            hatSprite,
            frameCache: { lastSlot: -1, lastFlip: false },
            x: spawnPos.x,
            z: spawnPos.z,
            targetX: spawnPos.x,
            targetZ: spawnPos.z,
            facingX: 0,
            facingZ: 1,
            animTime: (hashString(player.uid) % 100) * 0.05,
            assignedHutSlot: null,
          };
          playerActors.set(player.uid, actor);
        } else if (actor.spriteKind !== desiredKind) {
          // Live rank promotion/change: swap sprite atlas seamlessly in place
          const nextAtlas = atlasMap.get(desiredKind)!;
          actor.spriteGeo.dispose();
          actor.spriteGeo = nextAtlas.createGeometry();
          actor.sprite.geometry = actor.spriteGeo;
          actor.sprite.material = nextAtlas.material;
          actor.sprite.center.set(0.5, nextAtlas.spriteCenterY);
          actor.sprite.scale.set(nextAtlas.spriteScale, nextAtlas.spriteScale, 1);
          const nextHatSpec = getSantaHatSpec(desiredKind);
          actor.hatSprite.scale.set(nextHatSpec.width, nextHatSpec.height, 1);
          actor.hatSprite.position.y = nextHatSpec.baseY;
          actor.hatSprite.visible = nextHatSpec.visible;
          actor.frameCache = { lastSlot: -1, lastFlip: false };
          actor.spriteKind = desiredKind;
        }

        // Determine destination: joined Hut doorway or General Spawn Area stone ring
        const activeHutSlotForLocal =
          isLocal && currentActiveHutId && hutIdToSlot.has(currentActiveHutId)
            ? hutIdToSlot.get(currentActiveHutId)!
            : null;
        if (seatInfo) {
          const plot = HUT_PLOTS[seatInfo.slotIdx];
          const standPos = getHutSeatStandPosition(plot, seatInfo.seatIdx);
          actor.targetX = standPos.x;
          actor.targetZ = standPos.z;
          actor.assignedHutSlot = seatInfo.slotIdx;
        } else if (isLocal) {
          if (activeHutSlotForLocal !== null) {
            const plot = HUT_PLOTS[activeHutSlotForLocal];
            const standPos = getHutSeatStandPosition(plot, 0);
            actor.targetX = standPos.x;
            actor.targetZ = standPos.z;
            actor.assignedHutSlot = activeHutSlotForLocal;
          } else {
            const waiterIdx = waiterOrderByUid.get(player.uid) ?? 0;
            const spawnPos = getSpawnSlotPosition(
              waiterIdx,
              Math.max(1, spawnWaiters.length),
            );
            actor.targetX = spawnPos.x;
            actor.targetZ = spawnPos.z;
            actor.assignedHutSlot = null;
          }
        } else if (player.currentHutId && hutIdToSlot.has(player.currentHutId)) {
          const slotIdx = hutIdToSlot.get(player.currentHutId)!;
          const plot = HUT_PLOTS[slotIdx];
          const standPos = getHutSeatStandPosition(plot, 0);
          actor.targetX = standPos.x;
          actor.targetZ = standPos.z;
          actor.assignedHutSlot = slotIdx;
        } else {
          const waiterIdx = waiterOrderByUid.get(player.uid) ?? i;
          const spawnPos = getSpawnSlotPosition(
            waiterIdx,
            Math.max(1, spawnWaiters.length),
          );
          actor.targetX = spawnPos.x;
          actor.targetZ = spawnPos.z;
          actor.assignedHutSlot = null;
        }
      }
    };

    // Raycast hover + click + gentle right-drag camera yaw rotation
    let lastHoverCheck = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let canvasPointerDown = false;
    let isDraggingYaw = false;
    let dragStartX = 0;
    let dragStartYaw = 0;

    const pickHutSlotAt = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(hutHitMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.hutSlotIndex;
        return typeof idx === 'number' ? idx : null;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isDraggingYaw) {
        const dx = e.clientX - dragStartX;
        const nextYaw = THREE.MathUtils.clamp(dragStartYaw - dx * 0.005, -0.65, 0.65);
        cameraYawTargetRef.current = nextYaw;
        setCameraYawOffset(nextYaw);
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;
      const slot = pickHutSlotAt(e.clientX, e.clientY);
      if (slot !== hoveredSlotRef.current) {
        hoveredSlotRef.current = slot;
        setHoveredSlotIdx(slot);
      }
      renderer.domElement.style.cursor = slot !== null ? 'pointer' : 'default';
    };

    const handlePointerDown = (e: PointerEvent) => {
      canvasPointerDown = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      if (e.button === 2 || e.button === 1) {
        isDraggingYaw = true;
        dragStartX = e.clientX;
        dragStartYaw = cameraYawTargetRef.current;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!canvasPointerDown) return;
      canvasPointerDown = false;
      if (isDraggingYaw) {
        isDraggingYaw = false;
        return;
      }
      if (e.button !== 0) return;
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved > 8) return;
      const slot = pickHutSlotAt(e.clientX, e.clientY);
      if (slot !== null) {
        handleActivateSlotRef.current(slot);
      }
    };

    const handlePointerLeave = () => {
      isDraggingYaw = false;
      canvasPointerDown = false;
      if (hoveredSlotRef.current !== null) {
        hoveredSlotRef.current = null;
        setHoveredSlotIdx(null);
      }
      renderer.domElement.style.cursor = 'default';
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);

    let viewportW = initialW;
    let viewportH = initialH;
    let currentYaw = 0;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      if (w === viewportW && h === viewportH) return;
      viewportW = w;
      viewportH = h;
      renderer.setSize(w, h, false);
      updateCameraTransform(currentYaw, w, h);
    });
    resizeObserver.observe(mount);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const projectToOverlay = (
      wx: number,
      wy: number,
      wz: number,
      el: HTMLElement | null | undefined,
    ) => {
      if (!el) return;
      _projVec.set(wx, wy, wz).project(camera);
      if (_projVec.z > 1) {
        el.style.opacity = '0';
        return;
      }
      const sx = (_projVec.x * 0.5 + 0.5) * viewportW;
      const sy = (-_projVec.y * 0.5 + 0.5) * viewportH;
      el.style.opacity = '1';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    };

    const WALK_SPEED = 6.8;

    const tick = () => {
      if (disposed) return;

      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Smooth damped camera yaw when right-dragging or resetting
      const targetYaw = cameraYawTargetRef.current;
      if (Math.abs(targetYaw - currentYaw) > 0.0005) {
        currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 9, delta);
        updateCameraTransform(currentYaw, viewportW, viewportH);
      }

      // Sync latest Firestore players & open Huts into 3D actors and hut visuals
      syncActorsAndHuts();

      // Gentle ocean water drift + Reincarnation Stone rune pulse + multi-frequency torch flicker
      waterTex.offset.x = (elapsed * 0.015) % 1;
      waterTex.offset.y = (elapsed * 0.01) % 1;
      spawnRuneMat.opacity = 0.22 + Math.sin(elapsed * 2.2) * 0.09;

      // Gently twinkle the Christmas lights & star toppers on the pine trees
      for (let i = 0; i < christmasAssets.bulbMats.length; i++) {
        christmasAssets.bulbMats[i].emissiveIntensity =
          1.75 + Math.sin(elapsed * 3.1 + i * 1.45) * 0.65;
      }
      christmasAssets.starMat.emissiveIntensity =
        2.15 + Math.sin(elapsed * 2.4) * 0.45;

      // Animate drifting foggy clouds, coastal mist & rising village firefly motes
      for (let i = 0; i < driftingClouds.length; i++) {
        const c = driftingClouds[i];
        c.sprite.position.x += c.speedX * delta;
        if (c.sprite.position.x > c.driftRangeX) {
          c.sprite.position.x = -c.driftRangeX;
        }
        c.sprite.position.y =
          c.baseY + Math.sin(elapsed * c.bobFreq + c.phase) * c.bobAmp;
        c.sprite.position.z =
          c.baseZ + Math.cos(elapsed * 0.18 + c.phase) * 1.4;
        c.mat.opacity =
          c.baseOpacity * (0.78 + 0.22 * Math.sin(elapsed * 0.45 + c.phase));
      }
      for (let i = 0; i < lowGroundFogs.length; i++) {
        const gf = lowGroundFogs[i];
        gf.mesh.position.x =
          gf.baseX + Math.sin(elapsed * gf.driftSpeed + gf.phase) * gf.driftAmpX;
        gf.mesh.position.z =
          gf.baseZ + Math.cos(elapsed * gf.driftSpeed * 0.72 + gf.phase) * gf.driftAmpZ;
        gf.mesh.position.y =
          gf.baseY + Math.sin(elapsed * 0.34 + gf.phase) * 0.09;
        gf.mesh.rotation.y += gf.rotSpeed * delta;
        gf.mat.opacity =
          gf.baseOpacity * (0.76 + 0.24 * Math.sin(elapsed * 0.38 + gf.phase * 1.17));
      }
      const mPos = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const phase = moteSeeds[i * 3];
        const spd = moteSeeds[i * 3 + 1];
        const baseY = moteSeeds[i * 3 + 2];
        let mx = mPos.getX(i) + Math.sin(elapsed * spd + phase) * delta * 0.7;
        let my = baseY + Math.sin(elapsed * spd * 1.8 + phase) * 0.85;
        let mz = mPos.getZ(i) + Math.cos(elapsed * spd * 0.9 + phase) * delta * 0.55;
        if (mx > 30) mx = -30;
        if (mx < -30) mx = 30;
        mPos.setXYZ(i, mx, my, mz);
      }
      mPos.needsUpdate = true;
      moteMat.opacity = 0.52 + 0.28 * Math.sin(elapsed * 1.9);

      updateVillageAnimations(elapsed, {
        runeMaterial: propMaterials.runeGlow,
        torchMaterial: accentAssets.fireOuterMat,
        torchFlames,
        torchLights,
      });
      accentAssets.fireInnerMat.emissiveIntensity =
        2.1 + Math.sin(elapsed * 19.0) * 0.35;

      // Animate authentic Firewarrior Training Hut twin brazier flames
      for (let i = 0; i < firewarriorBrazierFlames.length; i++) {
        const f = firewarriorBrazierFlames[i];
        const phase = (f.userData.phase as number | undefined) ?? i * 1.1;
        const baseY = (f.userData.baseY as number | undefined) ?? f.position.y;
        const wave =
          Math.sin(elapsed * 11.5 + phase) * 0.14 +
          Math.cos(elapsed * 18.2 + phase * 1.4) * 0.08;
        f.scale.set(1 - wave * 0.35, 1 + wave * 1.2, 1 - wave * 0.35);
        f.position.y = baseY + wave * 0.12;
      }

      // Animate rising chimney smoke puffs on active/occupied huts
      for (let i = 0; i < hutRuntimes.length; i++) {
        const rt = hutRuntimes[i];
        if (i === SHAMANS_RIFT_HUT_SLOT && riftPortalRef.current) {
          animateShamansRiftPortal(riftPortalRef.current, elapsed);
          continue;
        }
        if (!rt.occupied) continue;
        const puffs = rt.animParts.smokePuffs;
        for (let p = 0; p < puffs.length; p++) {
          const puff = puffs[p];
          const phase = (elapsed * 0.42 + p / Math.max(1, puffs.length) + i * 0.17) % 1;
          const baseY = (puff.userData.baseY as number | undefined) ?? 3.6;
          puff.position.y = baseY + phase * 2.25;
          puff.position.x = Math.sin(elapsed * 1.4 + p * 1.9 + i) * 0.28 * phase;
          puff.position.z = Math.cos(elapsed * 1.1 + p * 1.3 + i) * 0.22 * phase;
          const s = 0.42 + phase * 0.95;
          puff.scale.setScalar(s);
        }
      }

      // Camera basis in XZ plane for 8-direction billboard sprite facing + exact 3D camera billboard basis for head hats
      camera.updateMatrixWorld();
      _camBasisUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      _camBasisBack.setFromMatrixColumn(camera.matrixWorld, 2).normalize();
      camera.getWorldDirection(_camFwd);
      _camFwd.y = 0;
      if (_camFwd.lengthSq() > 0.0001) _camFwd.normalize();
      _camRight.set(-_camFwd.z, 0, _camFwd.x);

      // Update every player's walking path + pixel-art sprite animation
      for (const actor of playerActors.values()) {
        const dx = actor.targetX - actor.x;
        const dz = actor.targetZ - actor.z;
        const dist = Math.hypot(dx, dz);
        let walking = false;

        if (dist > 0.14) {
          walking = true;
          const step = Math.min(dist, WALK_SPEED * delta);
          const nx = dx / dist;
          const nz = dz / dist;
          actor.x += nx * step;
          actor.z += nz * step;
          actor.facingX = nx;
          actor.facingZ = nz;
          actor.animTime += delta * 9.5;
        } else {
          actor.x = actor.targetX;
          actor.z = actor.targetZ;
          // Face slightly toward the General Spawn Area or camera when standing idle
          if (actor.assignedHutSlot !== null) {
            const plot = HUT_PLOTS[actor.assignedHutSlot];
            const toCenterX = GENERAL_SPAWN_X - plot.x;
            const toCenterZ = GENERAL_SPAWN_Z - plot.z;
            const d = Math.hypot(toCenterX, toCenterZ) || 1;
            actor.facingX = toCenterX / d;
            actor.facingZ = toCenterZ / d;
          } else {
            actor.facingX = 0;
            actor.facingZ = 1;
          }
          actor.animTime += delta * 2.8;
        }

        const walkBob = walking ? Math.abs(Math.sin(actor.animTime * 0.9)) * 0.14 : 0;
        actor.group.position.set(
          actor.x,
          villageTerrainHeight(actor.x, actor.z),
          actor.z,
        );
        actor.sprite.position.y = 0.04 + walkBob;

        const rightDot = actor.facingX * _camRight.x + actor.facingZ * _camRight.z;
        const towardCamDot = -(actor.facingX * _camFwd.x + actor.facingZ * _camFwd.z);
        const angle = Math.atan2(Math.abs(rightDot), towardCamDot);
        const dir = Math.min(
          4,
          Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
        ) as 0 | 1 | 2 | 3 | 4;
        const flipX = dir > 0 && dir < 4 && rightDot < 0;
        const frameIdx = Math.floor(actor.animTime);

        const hatSpec = getSantaHatSpec(actor.spriteKind);
        if (hatSpec.visible) {
          const anchorY = 0.04 + walkBob;
          actor.hatSprite.position.set(
            _camBasisUp.x * hatSpec.baseY + _camBasisBack.x * 0.02,
            anchorY + _camBasisUp.y * hatSpec.baseY + _camBasisBack.y * 0.02,
            _camBasisUp.z * hatSpec.baseY + _camBasisBack.z * 0.02,
          );
          actor.hatSprite.center.set(flipX ? 0.547 : 0.453, 0.14);
          actor.hatSprite.material = flipX
            ? santaHats.leftMat
            : santaHats.rightMat;
        }

        const atlas = atlasMap.get(actor.spriteKind);
        if (atlas) {
          atlas.applyFrame(
            actor.spriteGeo,
            actor.frameCache,
            walking,
            dir,
            frameIdx,
            flipX,
          );
        }

        projectToOverlay(
          actor.x,
          2.45,
          actor.z,
          playerLabelElsRef.current.get(actor.uid),
        );
      }

      // Animate roaming festive Wildmen & Braves wearing Christmas hats
      for (let i = 0; i < festiveNpcs.length; i++) {
        const npc = festiveNpcs[i];
        let walking = false;
        if (npc.pauseTimer > 0) {
          npc.pauseTimer -= delta;
          npc.animTime += delta * 2.4;
        } else {
          const [tx, tz] = npc.waypoints[npc.wpIdx];
          const dx = tx - npc.x;
          const dz = tz - npc.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.16) {
            walking = true;
            const step = Math.min(dist, npc.speed * delta);
            const nx = dx / dist;
            const nz = dz / dist;
            npc.x += nx * step;
            npc.z += nz * step;
            npc.facingX = nx;
            npc.facingZ = nz;
            npc.animTime += delta * (npc.kind === 'wildman' ? 7.8 : 8.6);
          } else {
            npc.x = tx;
            npc.z = tz;
            npc.wpIdx = (npc.wpIdx + 1) % npc.waypoints.length;
            npc.pauseTimer =
              npc.pauseMin +
              ((Math.sin(elapsed * 1.7 + i * 2.3) * 0.5 + 0.5) *
                (npc.pauseMax - npc.pauseMin));
            npc.animTime += delta * 2.4;
          }
        }

        const walkBob = walking ? Math.abs(Math.sin(npc.animTime * 0.9)) * 0.12 : 0;
        npc.group.position.set(
          npc.x,
          villageTerrainHeight(npc.x, npc.z),
          npc.z,
        );
        const anchorY = 0.04 + walkBob;
        npc.sprite.position.y = anchorY;

        const rightDot = npc.facingX * _camRight.x + npc.facingZ * _camRight.z;
        const towardCamDot = -(npc.facingX * _camFwd.x + npc.facingZ * _camFwd.z);
        const angle = Math.atan2(Math.abs(rightDot), towardCamDot);
        const dir = Math.min(
          4,
          Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
        ) as 0 | 1 | 2 | 3 | 4;
        const flipX = dir > 0 && dir < 4 && rightDot < 0;
        npc.hatSprite.position.set(
          _camBasisUp.x * npc.hatBaseY + _camBasisBack.x * 0.02,
          anchorY + _camBasisUp.y * npc.hatBaseY + _camBasisBack.y * 0.02,
          _camBasisUp.z * npc.hatBaseY + _camBasisBack.z * 0.02,
        );
        npc.hatSprite.center.set(flipX ? 0.547 : 0.453, 0.14);
        npc.hatSprite.material = flipX ? santaHats.leftMat : santaHats.rightMat;

        const atlas = atlasMap.get(npc.kind);
        if (atlas) {
          atlas.applyFrame(
            npc.spriteGeo,
            npc.frameCache,
            walking,
            dir,
            Math.floor(npc.animTime),
            flipX,
          );
        }
      }

      // Project all 8 Hut labels & General Spawn Area label
      for (let i = 0; i < HUT_PLOTS.length; i++) {
        const plot = HUT_PLOTS[i];
        projectToOverlay(plot.x, 4.35, plot.z, hutLabelElsRef.current[i]);
      }
      projectToOverlay(
        GENERAL_SPAWN_X,
        3.95,
        GENERAL_SPAWN_Z,
        spawnLabelElRef.current,
      );

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      unsubscribeResolution();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);

      for (const actor of playerActors.values()) {
        actor.spriteGeo.dispose();
      }
      playerActors.clear();
      for (const npc of festiveNpcs) {
        npc.spriteGeo.dispose();
      }
      festiveNpcs.length = 0;
      santaHats.dispose();
      atlasMap.dispose();
      hutFactory.dispose();
      for (const grp of proceduralPropGroups) {
        disposePropGroupGeometries(grp);
      }
      disposeVillagePropMaterials(propMaterials);
      for (const g of pathGeos) g.dispose();
      for (const g of extraGeos) g.dispose();
      for (const m of extraMats) m.dispose();
      for (const t of extraTextures) t.dispose();
      for (const g of cloudGeos) g.dispose();
      for (const m of cloudMats) m.dispose();
      for (const t of cloudTextures) t.dispose();
      islandGeo.dispose();
      waterGeo.dispose();
      if (terrainMesh) {
        terrainMesh.geometry.dispose();
        (terrainMesh.material as THREE.Material).dispose();
      }
      spawnRuneGeo.dispose();
      pineTrunkGeo.dispose();
      pineConeGeo.dispose();
      boulderGeo.dispose();
      hutHitGeo.dispose();
      hutRingGeo.dispose();
      actorShadowGeo.dispose();

      grassTex.dispose();
      terrainSnowTex?.dispose();
      cliffTex.dispose();
      waterTex.dispose();
      grassMat.dispose();
      cliffMat.dispose();
      waterMat.dispose();
      pathMat.dispose();
      spawnRuneMat.dispose();
      pineTrunkMat.dispose();
      pineFoliageMatA.dispose();
      pineFoliageMatB.dispose();
      boulderMat.dispose();
      hutHitMat.dispose();
      actorShadowMat.dispose();
      for (const rt of hutRuntimes) {
        rt.ringMat.dispose();
      }
      if (riftPortalRef.current) {
        riftPortalRef.current.dispose();
        riftPortalRef.current = null;
      }
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const passwordHut = useMemo(
    () =>
      passwordPromptHutId
        ? openHuts.find((h) => h.id === passwordPromptHutId) ?? null
        : null,
    [passwordPromptHutId, openHuts],
  );

  const hoveredHut =
    hoveredSlotIdx !== null ? slotToHut[hoveredSlotIdx] : null;

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!passwordHut) return;
    onJoinHut(passwordHut, joinPasswordDraft);
  };

  return (
    <section
      ref={containerRef}
      aria-label="Animated MatchMaker Village"
      className={`relative min-h-0 w-full flex-1 overflow-hidden rounded-xl border border-white/10 bg-[#0d1724] shadow-2xl select-none ${
        compact ? 'min-h-[210px]' : 'min-h-[260px]'
      }`}
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Projected 3D Overlay Layer (pointer-events-none wrapper, clickable Hut badges) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* General Spawn Area Label */}
        <div
          ref={spawnLabelElRef}
          className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-sky-400/35 bg-slate-950/82 px-2.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.1em] text-sky-200 shadow-[0_6px_16px_rgba(0,0,0,0.55)]"
        >
          Reincarnation Circle
        </div>

        {/* 8 Village Hut Floating Badges (translucent dark pills, zero backdrop-blur over WebGL) */}
        {HUT_PLOTS.map((plot, idx) => {
          const isSinglePlayerHut = idx === SINGLEPLAYER_HUT_SLOT;
          const isShamansRiftHut = idx === SHAMANS_RIFT_HUT_SLOT;
          const isArmageddonSlot = idx === ARMAGEDDON_HUT_SLOT;
          const hut = isSinglePlayerHut || isShamansRiftHut ? null : slotToHut[idx];
          const isHovered = hoveredSlotIdx === idx;
          const isInside = Boolean(hut && activeHutId === hut.id);
          const isFull = Boolean(hut && hut.playerCount >= hut.maxPlayers);
          const dailySeedCode = isArmageddonSlot
            ? formatArmageddonSeedCode(
                getDailyArmageddonSeed(getDailyArmageddonDateKey()),
              )
            : '';

          return (
            <button
              key={plot.index}
              ref={(el) => {
                hutLabelElsRef.current[idx] = el;
              }}
              type="button"
              onClick={() => handleActivateSlot(idx)}
              onMouseEnter={() => setHoveredSlotIdx(idx)}
              onMouseLeave={() =>
                setHoveredSlotIdx((prev) => (prev === idx ? null : prev))
              }
              title={
                isSinglePlayerHut
                  ? 'Singleplayer 7 — Launch Single Player Campaign Levels & Storage'
                  : isShamansRiftHut
                    ? 'Shamans Rift 6 — 3-Lane God-Power MOBA Portal'
                    : isArmageddonSlot
                      ? `Test - Armageddon Hut — 10-Min Daily Speedrun (${dailySeedCode}) vs Elder Shaman Boss (1–8P Co-op)`
                      : undefined
              }
              disabled={
                isSinglePlayerHut || isShamansRiftHut
                  ? busyAction
                  : busyAction || !profile || (isFull && !isInside)
              }
              className={`pointer-events-auto absolute left-0 top-0 flex flex-col items-center rounded-full border px-3 py-1 text-left transition-all duration-150 cursor-pointer disabled:cursor-default shadow-[0_6px_18px_rgba(0,0,0,0.55)] ${
                isSinglePlayerHut
                  ? isHovered
                    ? 'border-amber-300/95 bg-amber-950/92 text-amber-50 shadow-[0_6px_22px_rgba(245,158,11,0.38)]'
                    : 'border-amber-400/70 bg-amber-950/84 text-amber-100 shadow-[0_6px_18px_rgba(245,158,11,0.22)]'
                  : isShamansRiftHut
                    ? isHovered
                      ? 'border-sky-300/95 bg-sky-950/92 text-sky-50 shadow-[0_6px_24px_rgba(56,189,248,0.45)]'
                      : 'border-sky-400/75 bg-[#082036]/90 text-sky-100 shadow-[0_6px_20px_rgba(14,165,233,0.3)]'
                    : isArmageddonSlot
                      ? isInside
                        ? 'border-emerald-400/85 bg-emerald-950/90 text-emerald-100 shadow-[0_6px_22px_rgba(16,185,129,0.35)]'
                        : isHovered
                          ? 'border-red-400/95 bg-red-950/92 text-amber-50 shadow-[0_6px_24px_rgba(239,68,68,0.45)]'
                          : 'border-red-500/75 bg-[#240a0a]/90 text-red-100 shadow-[0_6px_20px_rgba(220,38,38,0.32)]'
                      : hut
                        ? isInside
                          ? 'border-emerald-400/75 bg-emerald-950/88 text-emerald-100 shadow-[0_6px_20px_rgba(16,185,129,0.28)]'
                          : isHovered
                            ? 'border-amber-300/90 bg-slate-900/92 text-amber-100 shadow-[0_6px_20px_rgba(245,158,11,0.3)]'
                            : 'border-amber-400/50 bg-slate-950/85 text-slate-100'
                        : isHovered
                          ? 'border-amber-400/75 bg-slate-900/90 text-amber-200 shadow-[0_6px_18px_rgba(245,158,11,0.24)]'
                          : 'border-white/15 bg-slate-950/78 text-slate-300 hover:border-amber-400/55'
              }`}
            >
              {isSinglePlayerHut ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold leading-tight whitespace-nowrap">
                    <TribalLaunchSinglePlayerIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span className="font-display tracking-wide text-amber-100">
                      Singleplayer 7
                    </span>
                  </div>
                  <span className="mt-0.5 text-[9.5px] font-semibold leading-tight text-amber-300/90 whitespace-nowrap">
                    {isHovered ? 'Click to Launch' : 'Campaign & Worlds'}
                  </span>
                </>
              ) : isShamansRiftHut ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold leading-tight whitespace-nowrap">
                    <Swords className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span className="font-display tracking-wide text-sky-100">
                      Shamans Rift 6
                    </span>
                  </div>
                  <span className="mt-0.5 text-[9.5px] font-semibold leading-tight text-sky-300/95 whitespace-nowrap">
                    {isHovered ? 'Enter Rift Portal' : '3-Lane God-Power MOBA'}
                  </span>
                </>
              ) : isArmageddonSlot ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold leading-tight whitespace-nowrap">
                    <Flame className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                    <span className="font-display tracking-wide text-amber-100">
                      Test - Armageddon Hut
                    </span>
                    <span className="font-mono-data tabular-nums text-amber-300">
                      {hut ? `${hut.playerCount}/8` : '0/8'}
                    </span>
                  </div>
                  <span className="mt-0.5 text-[9.5px] font-semibold leading-tight text-orange-300/95 whitespace-nowrap">
                    {isInside
                      ? `Inside · 10m Elder Boss (${dailySeedCode})`
                      : hut
                        ? `Join Squad (${hut.slot1.displayName.slice(0, 12)}) · 10m Boss`
                        : `10m Daily Speedrun · ${dailySeedCode}`}
                  </span>
                </>
              ) : hut ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold leading-tight whitespace-nowrap">
                    {hut.passwordRequired && (
                      <Lock
                        className="h-3 w-3 shrink-0 text-amber-300"
                        aria-label="Password protected"
                      />
                    )}
                    <span className="font-display tracking-wide">{hut.mapName}</span>
                    <span className="font-mono-data tabular-nums text-amber-300">
                      {hut.playerCount}/{hut.maxPlayers}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] leading-tight whitespace-nowrap">
                    {(() => {
                      const hostStaffRole = onlinePlayers.find(
                        (p) => p.uid === hut.slot1.uid,
                      )?.staffRole;
                      const hostIconId = resolveDisplayIconId(
                        hut.slot1.iconId,
                        hostStaffRole,
                      );
                      return (
                        <>
                          <RankIcon
                            iconId={hostIconId}
                            rankLabel={resolveDisplayRankLabel(
                              hut.slot1.rank,
                              hostIconId,
                            )}
                            size={15}
                          />
                          <span className={RANK_TEXT_COLOR[hostIconId]}>
                            {hut.slot1.displayName.slice(0, 14)}
                          </span>
                        </>
                      );
                    })()}
                    {isInside && (
                      <span className="ml-0.5 font-semibold text-emerald-300">
                        · Inside
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <span className="text-[10.5px] font-semibold tracking-wide whitespace-nowrap">
                  {isHovered ? `Hut ${idx} · Open` : `Hut ${idx} · Empty`}
                </span>
              )}
            </button>
          );
        })}

        {/* Floating Player Nameplates Following Each Walking Sprite */}
        {onlinePlayers.map((player) => {
          const isMe = profile?.uid === player.uid;
          return (
            <div
              key={player.uid}
              ref={(el) => {
                if (el) {
                  playerLabelElsRef.current.set(player.uid, el);
                } else {
                  playerLabelElsRef.current.delete(player.uid);
                }
              }}
              className={`absolute left-0 top-0 flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none shadow-[0_4px_12px_rgba(0,0,0,0.5)] ${
                isMe
                  ? 'border-amber-400/70 bg-slate-950/90'
                  : 'border-white/15 bg-slate-950/82'
              }`}
            >
              <span
                className={
                  RANK_TEXT_COLOR[
                    resolveDisplayIconId(player.iconId, player.staffRole)
                  ]
                }
              >
                {player.displayName}
              </span>
            </div>
          );
        })}
      </div>

      {/* Minimal Top Bar Overlay (solid rgba, zero backdrop-blur over WebGL, never truncated) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-full border border-white/15 bg-slate-950/82 px-3.5 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
          <span className="font-display text-xs font-bold tracking-[0.06em] text-amber-300 whitespace-nowrap">
            Village Huts
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-data tabular-nums text-xs font-semibold text-slate-200 whitespace-nowrap">
            {openHuts.length}/6 open
          </span>
          <span className="hidden sm:inline text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-[11.5px] text-slate-300 whitespace-nowrap">
            {hoveredSlotIdx === SINGLEPLAYER_HUT_SLOT
              ? 'Singleplayer 7 — Campaign — click to launch'
              : hoveredSlotIdx === SHAMANS_RIFT_HUT_SLOT
                ? 'Shamans Rift 6 — 3-Lane God-Power MOBA Portal — click to enter'
                : hoveredSlotIdx === ARMAGEDDON_HUT_SLOT
                  ? 'Test - Armageddon Hut — 10m Daily Seed vs Elder Shaman Boss (1–8P Co-op)'
                  : hoveredSlotIdx !== null
                    ? hoveredHut
                      ? `Hut ${hoveredSlotIdx}: ${hoveredHut.mapName} (${hoveredHut.slot1.displayName}) · ${hoveredHut.playerCount}/${hoveredHut.maxPlayers}`
                      : `Hut ${hoveredSlotIdx} is empty — click to host Pressured Point`
                    : 'Test - Armageddon Hut · Huts 1–5 · Shamans Rift 6 · Singleplayer 7'}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {onOpenArmageddonLeaderboard && (
            <button
              type="button"
              onClick={onOpenArmageddonLeaderboard}
              title="View Hut 6 Daily Armageddon Speedrun Leaderboard"
              className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-red-400/55 bg-red-950/88 px-3 py-1 text-[11px] font-bold text-amber-200 shadow transition-colors hover:border-amber-300 hover:bg-red-900/90 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="h-3 w-3 text-amber-300" aria-hidden="true" />
              <span>Armageddon Daily</span>
            </button>
          )}
          {Math.abs(cameraYawOffset) > 0.03 && (
            <button
              type="button"
              onClick={() => setCameraYawOffset(0)}
              title="Reset village camera angle"
              className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-white/15 bg-slate-950/85 px-3 py-1 text-[11px] font-semibold text-slate-200 shadow transition-colors hover:border-amber-400/60 hover:text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset View</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Password Prompt Bar when clicking a locked Hut */}
      {passwordHut && (
        <form
          onSubmit={handlePasswordSubmit}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/50 bg-slate-950/92 px-3.5 py-2 shadow-2xl"
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
            {passwordHut.slot1.displayName}&apos;s Hut:
          </span>
          <input
            type="password"
            value={joinPasswordDraft}
            onChange={(e) =>
              onJoinPasswordDraftChange(e.target.value.slice(0, 24))
            }
            placeholder="Enter password..."
            aria-label="Enter Hut password"
            autoFocus
            className="h-7 w-40 rounded-lg border border-amber-400/45 bg-slate-900 px-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busyAction}
            className="h-7 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 px-3 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/20 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
          >
            Enter
          </button>
          <button
            type="button"
            onClick={onCancelPasswordPrompt}
            className="h-7 rounded-lg border border-white/10 bg-slate-800/80 px-2.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
        </form>
      )}
    </section>
  );
}
