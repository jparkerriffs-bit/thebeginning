import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEffects } from './audio';
import {
  createRtsCameraController,
  EdgeScrollState,
  RtsCameraController,
} from './cameraController';
import {
  GENERAL_DEATH_MANA_LOSS_RATIO,
  HUT_MAX_OCCUPANTS_BY_LEVEL,
  MAX_TRIBE_POPULATION,
  SpellId,
  WARRIOR_CALL_TO_ARMS_RADIUS,
} from './constants';
import { AmbientPropsSystem, createAmbientPropsSystem } from './ambientProps';
import {
  createCoastalBoatProps,
  createWeaponRackProp,
} from './buildingDecor';
import { createFireGiantSystem, FireGiantSystem } from './fireGiants';
import { createFirestormSystem, FirestormSystem } from './firestorm';
import { createJormungandSystem, JormungandSystem } from './jormungand';
import {
  AllTeamId,
  createGeneralSystem,
  ExtraRivalTeamId,
  ExtraTeamsMap,
  GeneralSnapshot,
  GeneralSystem,
  RivalTeamId,
} from './general';
import type { ArmageddonChallengeConfig } from './armageddonChallenge';
import {
  GeneralSpriteVariant,
  getVisualTeamForGeneralVariant,
  loadSelectedGeneralVariant,
} from './generalSprites';
import {
  BuildingFacing,
  BuildingKind,
  BuildingOrientation,
  createHutSystem,
  createSuppliedModelBuildingVisual,
  ExtraTeamId,
  ExtraTeamSpawnsMap,
  GENERAL_GARRISON_ID,
  HutEntity,
  HutHoverSnapshot,
  HutSystem,
  SelectedHutSnapshot,
} from './huts';
import {
  createKnightManager,
  FollowerCategory,
  GhostUnitKind,
  KnightManager,
  TribeSnapshot,
} from './knight';
import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  GRID_POINTS,
  GRID_SIZE,
  HEIGHTMAP_BYTE_LENGTH,
  LEVEL1_TEAM_SPAWNS,
  LevelBuildingPlacement,
  LevelEntitiesData,
  LevelHeightmap,
  parseLevelDatBuffer,
  serializeLevelDatBlob,
  WORD_BYTES,
  WORLD_HALF,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
  WORLD_NORTH_SHIFT,
} from './levelData';
import {
  disposeLevelBuildingModel,
  loadLevelBuildingModel,
} from './levelBuildingModelLoader';
import { createTerrainSystem, TerrainSystem } from './terrain';
import { createCloudCanopyTexture } from './textures';
import {
  createWorshipSystem,
  MonumentSnapshot,
  WorshipSystem,
} from './worship';
import {
  emitFlatSceneReady,
  runFlatFrameHooks,
  runFlatPreFrameHooks,
  warpRayToSphere,
} from './sceneHook';
import {
  createWoodResourceSystem,
  WoodHoverSnapshot,
  WoodResourceSystem,
} from './trees';
import {
  DEFAULT_SPELL_HOTKEYS,
  findSpellByHotkey,
  loadSpellHotkeys,
  normalizeHotkeyInput,
  SpellHotkeyMap,
  subscribeSpellHotkeys,
} from './spellHotkeys';

export interface LevelMeta {
  filename: string;
  isDefaultSixPlane: boolean;
  gridSize: number;
  pointCount: number;
  wordBytes: number;
  totalBytes: number;
  maxWord: number;
}

export interface PlacementSnapshot {
  kind: BuildingKind | null;
  orientation: BuildingOrientation;
  facing: BuildingFacing;
}

export interface SelectionBoxState {
  left: number;
  top: number;
  width: number;
  height: number;
  matchCount: number;
}

export interface MinimapUnit {
  id: string;
  x: number;
  z: number;
  team: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 'wild';
  isGeneral: boolean;
  selected?: boolean;
}

export interface MinimapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MinimapSnapshot {
  bounds: MinimapBounds;
  terrainDataUrl: string;
  cameraQuad: Array<{ x: number; z: number }>;
  cameraCenter: { x: number; z: number };
  units: MinimapUnit[];
  alarmCircles?: Array<{ x: number; z: number; radius: number }>;
}

export interface RtsEngineCallbacks {
  onTribeUpdate: (snapshot: TribeSnapshot) => void;
  onGeneralUpdate: (snapshot: GeneralSnapshot) => void;
  onMinimapUpdate?: (snapshot: MinimapSnapshot) => void;
  onHoveredHutChange: (hut: HutHoverSnapshot | null) => void;
  onHoveredWoodChange: (wood: WoodHoverSnapshot | null) => void;
  onSelectedHutChange: (hut: SelectedHutSnapshot | null) => void;
  onPlacementChange: (placement: PlacementSnapshot) => void;
  onSelectionBoxChange: (box: SelectionBoxState | null) => void;
  onNotice: (message: string, opts?: { involvesPlayer?: boolean }) => void;
  onWorshipUpdate?: (monuments: MonumentSnapshot[]) => void;
  onLevelMetaChange: (meta: LevelMeta) => void;
  onEdgeScrollChange: (state: EdgeScrollState) => void;
  onContextLostChange: (lost: boolean) => void;
}

export interface RtsEngineHandle {
  focusPrimary: () => void;
  focusAtWorld: (x: number, z: number) => void;
  selectGeneral: () => void;
  zoomToGeneral: () => void;
  selectSpell: (spellId: SpellId | null) => void;
  toggleSpellCharging: (spellId: SpellId) => void;
  triggerSpellParry: () => void;
  toggleGuardGeneral: () => void;
  triggerCallToArms: () => void;
  toggleCirclePatrol: () => void;
  setPlacementKind: (kind: BuildingKind | null) => void;
  rotatePlacement: () => void;
  ejectFromHut: (
    hutId?: string,
    occupantId?: string,
    ejectAll?: boolean,
  ) => void;
  selectFollowersByCategory: (
    category: FollowerCategory,
    mode?: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect',
    additive?: boolean,
  ) => void;
  focusFollowersByCategory: (
    category: FollowerCategory,
    mode?: 'all' | 'selected' | 'idle' | 'inHut' | 'working',
  ) => void;
  ejectFollowerByCategory: (category: FollowerCategory) => void;
  toggleTeamAlliance: (team: RivalTeamId) => void;
  focusTeam: (team: 1 | RivalTeamId) => void;
  toggleGateOpen: (buildingId?: string) => void;
  dismantleSelectedHut: (hutId?: string) => void;
  setHoverCardPinned: (pinned: boolean) => void;
  setGridVisible: (visible: boolean) => void;
  /** Right-click-equivalent toggle used by the monument Query Panel. */
  prayAtMonument: (monumentId: string) => boolean;
  focusMonument: (monumentId: string | null) => void;
  setEdgeScrollEnabled: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  exportLevelDat: () => void;
  loadLevelDatFile: (file: File) => Promise<void>;
  restartWorld: () => void;
  dispose: () => void;
}

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

// Level 1 symmetric 4-corner team spawns:
// NW Blue (Team 1), NE Red (Team 2), SE Yellow (Team 3), SW Green (Team 4)
const DEFAULT_SPAWN_X = LEVEL1_TEAM_SPAWNS.team1.x;
const DEFAULT_SPAWN_Z = LEVEL1_TEAM_SPAWNS.team1.z;
const DEFAULT_ENEMY_SPAWN_X = LEVEL1_TEAM_SPAWNS.team2.x;
const DEFAULT_ENEMY_SPAWN_Z = LEVEL1_TEAM_SPAWNS.team2.z;
const DEFAULT_TEAM3_SPAWN_X = LEVEL1_TEAM_SPAWNS.team3.x;
const DEFAULT_TEAM3_SPAWN_Z = LEVEL1_TEAM_SPAWNS.team3.z;
const DEFAULT_TEAM4_SPAWN_X = LEVEL1_TEAM_SPAWNS.team4.x;
const DEFAULT_TEAM4_SPAWN_Z = LEVEL1_TEAM_SPAWNS.team4.z;

const buildHammerCursorUrl = (strike: boolean): string => {
  const rot = strike ? 'rotate(-26 16 16)' : 'rotate(6 16 16)';
  const sparks = strike
    ? `<path d='M3 10 L6 8 M2 15 L5 14 M6 4 L8 7' stroke='#fde047' stroke-width='1.8' stroke-linecap='round'/>`
    : '';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>${sparks}<g transform='${rot}'><path d='M14 14 L25.5 25.5 C26.6 26.6 26.6 28.1 25.5 29.1 C24.5 30.1 22.9 30.1 21.8 29 L10.6 17.6 Z' fill='#a16207' stroke='#1c1917' stroke-width='1.8' stroke-linejoin='round'/><path d='M14.2 15.6 L24.2 25.6' stroke='#eab308' stroke-width='1.3' stroke-linecap='round' opacity='0.65'/><path d='M4.5 11.2 L11.4 4.3 L19.8 6.8 L21.4 10.2 L16.2 15.4 L11.8 14.2 L8.4 17.6 L4.5 13.7 Z' fill='#94a3b8' stroke='#0f172a' stroke-width='1.8' stroke-linejoin='round'/><path d='M6.6 11.6 L11.8 6.4 L17.6 8.1 L15.4 10.3 L10.2 12.2 Z' fill='#e2e8f0'/><path d='M12.2 12.8 L16.8 14.1 L20.1 10.4' fill='none' stroke='#475569' stroke-width='1.4' stroke-linecap='round'/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 6 6, pointer`;
};

const HAMMER_CURSOR = buildHammerCursorUrl(false);
const HAMMER_STRIKE_CURSOR = buildHammerCursorUrl(true);

const buildAxeCursorUrl = (chop: boolean): string => {
  const rot = chop ? 'rotate(-34 16 16)' : 'rotate(8 16 16)';
  const chips = chop
    ? `<path d='M3 9 L6 7 M2 14 L5 13 M5 4 L7 6' stroke='#fde047' stroke-width='1.8' stroke-linecap='round'/>`
    : '';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>${chips}<g transform='${rot}'><path d='M13.5 13.5 L26 26 C27 27 27 28.5 26 29.5 C25 30.5 23.4 30.5 22.3 29.4 L10.2 17 Z' fill='#9a5a26' stroke='#1c1917' stroke-width='1.8' stroke-linejoin='round'/><path d='M14 15.4 L24.5 25.9' stroke='#d99252' stroke-width='1.3' stroke-linecap='round' opacity='0.75'/><path d='M9.5 15.2 L16.2 8.5 C19.5 11.4 20.6 15.6 17.6 19.2 C14.6 21.8 11.2 19.6 9.5 15.2 Z' fill='#cbd5e1' stroke='#0f172a' stroke-width='1.8' stroke-linejoin='round'/><path d='M15.8 9.2 C18.5 11.8 19.3 15.3 16.8 18.4' fill='none' stroke='#ffffff' stroke-width='1.5' stroke-linecap='round'/><path d='M10.5 10.6 L14.4 6.7 L17.1 9.4 L13.2 13.3 Z' fill='#64748b' stroke='#0f172a' stroke-width='1.6' stroke-linejoin='round'/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 6 6, pointer`;
};

const AXE_CURSOR = buildAxeCursorUrl(false);
const AXE_CHOP_CURSOR = buildAxeCursorUrl(true);

function ensureSpawnPointHasLand(
  terrain: TerrainSystem,
  point: { x: number; z: number },
): { x: number; z: number } {
  const safe = terrain.ensureWalkableLandAt(point.x, point.z);
  point.x = safe.x;
  point.z = safe.z;
  return point;
}

function resolveTeam2SpawnPoint(
  terrain: TerrainSystem,
  team1X: number,
  team1Z: number,
): { x: number; z: number } {
  const map = terrain.getLevelMap();
  if (map.isDefaultSixPlane) {
    return { x: DEFAULT_ENEMY_SPAWN_X, z: DEFAULT_ENEMY_SPAWN_Z };
  }
  const candidates: Array<[number, number]> = [
    [DEFAULT_ENEMY_SPAWN_X, DEFAULT_ENEMY_SPAWN_Z],
    [-team1X, -team1Z],
    [-team1X, team1Z],
    [team1X, -team1Z],
  ];
  for (const [cx, cz] of candidates) {
    if (Math.hypot(cx - team1X, cz - team1Z) < 12) continue;
    const s = terrain.sampleHeight(cx, cz);
    if (s && s.walkable) return { x: cx, z: cz };
  }
  let best = { x: DEFAULT_ENEMY_SPAWN_X, z: DEFAULT_ENEMY_SPAWN_Z };
  let bestDistSq = -1;
  for (let x = -88; x <= 88; x += 6) {
    for (let z = -88 - WORLD_NORTH_SHIFT; z <= 88 - WORLD_NORTH_SHIFT; z += 6) {
      const s = terrain.sampleHeight(x, z);
      if (!s || !s.walkable) continue;
      const dSq = (x - team1X) * (x - team1X) + (z - team1Z) * (z - team1Z);
      if (dSq > bestDistSq) {
        bestDistSq = dSq;
        best = { x, z };
      }
    }
  }
  return best;
}

function resolveTeam3SpawnPoint(
  terrain: TerrainSystem,
  team1X: number,
  team1Z: number,
  team2X: number,
  team2Z: number,
): { x: number; z: number } {
  const map = terrain.getLevelMap();
  if (map.isDefaultSixPlane) {
    return { x: DEFAULT_TEAM3_SPAWN_X, z: DEFAULT_TEAM3_SPAWN_Z };
  }
  const candidates: Array<[number, number]> = [
    [DEFAULT_TEAM3_SPAWN_X, DEFAULT_TEAM3_SPAWN_Z],
    [-team1X, team1Z],
    [-team2X, -team2Z],
    [team2X, -team2Z],
  ];
  for (const [cx, cz] of candidates) {
    if (
      Math.hypot(cx - team1X, cz - team1Z) < 12 ||
      Math.hypot(cx - team2X, cz - team2Z) < 12
    ) {
      continue;
    }
    const s = terrain.sampleHeight(cx, cz);
    if (s && s.walkable) return { x: cx, z: cz };
  }
  let best = { x: DEFAULT_TEAM3_SPAWN_X, z: DEFAULT_TEAM3_SPAWN_Z };
  let bestMinDist = -1;
  for (let x = -88; x <= 88; x += 6) {
    for (let z = -88 - WORLD_NORTH_SHIFT; z <= 88 - WORLD_NORTH_SHIFT; z += 6) {
      const s = terrain.sampleHeight(x, z);
      if (!s || !s.walkable) continue;
      const d1 = Math.hypot(x - team1X, z - team1Z);
      const d2 = Math.hypot(x - team2X, z - team2Z);
      const minDist = Math.min(d1, d2);
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = { x, z };
      }
    }
  }
  return best;
}

function resolveTeam4SpawnPoint(
  terrain: TerrainSystem,
  team1X: number,
  team1Z: number,
  team2X: number,
  team2Z: number,
  team3X: number,
  team3Z: number,
): { x: number; z: number } {
  const map = terrain.getLevelMap();
  if (map.isDefaultSixPlane) {
    return { x: DEFAULT_TEAM4_SPAWN_X, z: DEFAULT_TEAM4_SPAWN_Z };
  }
  const candidates: Array<[number, number]> = [
    [DEFAULT_TEAM4_SPAWN_X, DEFAULT_TEAM4_SPAWN_Z],
    [-team1X, -team1Z],
    [-team2X, team2Z],
    [team3X, -team3Z],
  ];
  for (const [cx, cz] of candidates) {
    if (
      Math.hypot(cx - team1X, cz - team1Z) < 12 ||
      Math.hypot(cx - team2X, cz - team2Z) < 12 ||
      Math.hypot(cx - team3X, cz - team3Z) < 12
    ) {
      continue;
    }
    const s = terrain.sampleHeight(cx, cz);
    if (s && s.walkable) return { x: cx, z: cz };
  }
  let best = { x: DEFAULT_TEAM4_SPAWN_X, z: DEFAULT_TEAM4_SPAWN_Z };
  let bestMinDist = -1;
  for (let x = -88; x <= 88; x += 6) {
    for (let z = -88 - WORLD_NORTH_SHIFT; z <= 88 - WORLD_NORTH_SHIFT; z += 6) {
      const s = terrain.sampleHeight(x, z);
      if (!s || !s.walkable) continue;
      const d1 = Math.hypot(x - team1X, z - team1Z);
      const d2 = Math.hypot(x - team2X, z - team2Z);
      const d3 = Math.hypot(x - team3X, z - team3Z);
      const minDist = Math.min(d1, d2, d3);
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = { x, z };
      }
    }
  }
  return best;
}

function resolveExtraTeamsForMap(
  terrain: TerrainSystem,
  entities: LevelEntitiesData | null | undefined,
  existingSpawns: Array<{ x: number; z: number }>,
  minActiveTribes = 4,
): {
  extraTeamSpawns: ExtraTeamSpawnsMap;
  extraTeams: ExtraTeamsMap;
  extraSpawnPointsList: Array<{ x: number; z: number }>;
} {
  const extraTeamSpawns: ExtraTeamSpawnsMap = {};
  const extraTeams: ExtraTeamsMap = {};
  const used: Array<{ x: number; z: number }> = [...existingSpawns];
  const extraSpawnPointsList: Array<{ x: number; z: number }> = [];

  const cardinalCandidates: Record<ExtraRivalTeamId, Array<[number, number]>> = {
    5: [
      [0, -76 - WORLD_NORTH_SHIFT],
      [-48, -68 - WORLD_NORTH_SHIFT],
      [48, -68 - WORLD_NORTH_SHIFT],
    ],
    6: [
      [82, -WORLD_NORTH_SHIFT],
      [74, -44 - WORLD_NORTH_SHIFT],
      [74, 44 - WORLD_NORTH_SHIFT],
    ],
    7: [
      [0, 76 - WORLD_NORTH_SHIFT],
      [48, 68 - WORLD_NORTH_SHIFT],
      [-48, 68 - WORLD_NORTH_SHIFT],
    ],
    8: [
      [-82, -WORLD_NORTH_SHIFT],
      [-74, 44 - WORLD_NORTH_SHIFT],
      [-74, -44 - WORLD_NORTH_SHIFT],
    ],
  };

  const findFallbackSpawn = (tid: ExtraRivalTeamId): { x: number; z: number } | null => {
    for (const [cx, cz] of cardinalCandidates[tid]) {
      const tooClose = used.some((u) => Math.hypot(cx - u.x, cz - u.z) < 16);
      if (tooClose) continue;
      const s = terrain.sampleHeight(cx, cz);
      if (s && s.walkable) return { x: cx, z: cz };
    }
    let best: { x: number; z: number } | null = null;
    let bestMinDist = -1;
    for (let x = -88; x <= 88; x += 6) {
      for (let z = -88 - WORLD_NORTH_SHIFT; z <= 88 - WORLD_NORTH_SHIFT; z += 6) {
        const s = terrain.sampleHeight(x, z);
        if (!s || !s.walkable) continue;
        let minDist = Infinity;
        for (const u of used) {
          const d = Math.hypot(x - u.x, z - u.z);
          if (d < minDist) minDist = d;
        }
        if (minDist > bestMinDist) {
          bestMinDist = minDist;
          best = { x, z };
        }
      }
    }
    return best;
  };

  const extraIds: ExtraRivalTeamId[] = [5, 6, 7, 8];
  for (const tid of extraIds) {
    const rawSpawn =
      tid === 5
        ? entities?.team5Spawn
        : tid === 6
          ? entities?.team6Spawn
          : tid === 7
            ? entities?.team7Spawn
            : entities?.team8Spawn;
    const rawGeneral =
      tid === 5
        ? entities?.team5General
        : tid === 6
          ? entities?.team6General
          : tid === 7
            ? entities?.team7General
            : entities?.team8General;

    let resolvedSpawn: { x: number; z: number } | null = null;
    if (rawSpawn) {
      const s = terrain.sampleHeight(rawSpawn.x, rawSpawn.z);
      if (s) {
        resolvedSpawn = { x: rawSpawn.x, z: rawSpawn.z };
      }
    } else if (rawGeneral) {
      const s = terrain.sampleHeight(rawGeneral.x, rawGeneral.z);
      if (s) {
        resolvedSpawn = { x: rawGeneral.x, z: rawGeneral.z };
      }
    } else if (minActiveTribes >= tid) {
      resolvedSpawn = findFallbackSpawn(tid);
    }

    if (resolvedSpawn) {
      extraTeamSpawns[tid as ExtraTeamId] = resolvedSpawn;
      extraTeams[tid] = {
        spawn: { x: resolvedSpawn.x, z: resolvedSpawn.z },
        generalPos: rawGeneral ? { x: rawGeneral.x, z: rawGeneral.z } : null,
      };
      used.push(resolvedSpawn);
      extraSpawnPointsList.push(resolvedSpawn);
    }
  }

  return { extraTeamSpawns, extraTeams, extraSpawnPointsList };
}

export interface RtsEngineLaunchOptions {
  generalVariant?: GeneralSpriteVariant;
  minActiveTribes?: number;
  initialTeamAlliances?: Partial<Record<AllTeamId, number>>;
  teamSpawnOrder?: readonly number[];
  spectatorMode?: boolean;
  armageddonChallenge?: ArmageddonChallengeConfig | null;
}

// Module-scope scratch math objects to keep render loop GC-free
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _hitPoint = new THREE.Vector3();
const _projVec = new THREE.Vector3();

export function createRtsEngine(
  container: HTMLElement,
  callbacks: RtsEngineCallbacks,
  initialLevel?: LevelHeightmap,
  launchOptions?: RtsEngineLaunchOptions,
): RtsEngineHandle {
  const isSpectator = Boolean(launchOptions?.spectatorMode);
  const minActiveTribes = Math.max(
    4,
    Math.min(8, launchOptions?.minActiveTribes ?? 4),
  );
  const resolvedGeneralVariant: GeneralSpriteVariant =
    launchOptions?.generalVariant ?? loadSelectedGeneralVariant();
  // Classic Shaman-only monuments are available to the Water Shaman
  // (Water Shaman) and the Crimson Shaman; other commanders get the ordinary
  // Stone Head / Totem Pole rewards.
  const isShamanCommander =
    resolvedGeneralVariant === 'blue' ||
    resolvedGeneralVariant === 'black_wizard' ||
    resolvedGeneralVariant === 'red';
  const isSoftwareGl = detectSoftwareWebGL();
  const sfx = new SoundEffects();

  // 1. Renderer setup with modern color pipeline & software-WebGL guard
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const initDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(initDpr);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
    false,
  );

  const skyColor = new THREE.Color(0x3a6fa8);
  const cloudFogColor = new THREE.Color(0x6394c9);
  renderer.setClearColor(skyColor, 1);

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.backgroundColor = '#3a6fa8';

  // 2. Scene, Floating Sky-Realm Atmosphere & Procedural Environment Map
  const scene = new THREE.Scene();
  scene.background = skyColor.clone();
  const sceneFog = new THREE.FogExp2(0x4b7eb5, 0.00125);
  scene.fog = sceneFog;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.56;
  pmremGenerator.dispose();

  // 3. Camera
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 1550);

  // 4. HD Lighting Rig (4096 soft sunlight shadows + sky/ground bounce, toggleable with Ctrl+Shift+O)
  let hdModeEnabled = true;
  const hemiLight = new THREE.HemisphereLight(0x9fd0ff, 0x4b5c3a, 1.12);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.95);
  sunLight.position.set(70, 96, 36);
  sunLight.target.position.set(0, 0, -WORLD_NORTH_SHIFT);
  scene.add(sunLight.target);
  sunLight.castShadow = !isSoftwareGl;
  const shadowRes = isSoftwareGl ? 1024 : 4096;
  sunLight.shadow.mapSize.width = shadowRes;
  sunLight.shadow.mapSize.height = shadowRes;
  sunLight.shadow.radius = 2.0;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 380;
  sunLight.shadow.camera.left = -178;
  sunLight.shadow.camera.right = 178;
  sunLight.shadow.camera.top = 152;
  sunLight.shadow.camera.bottom = -152;
  sunLight.shadow.bias = -0.00038;
  sunLight.shadow.normalBias = 0.032;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x5c91d4, 0.68);
  rimLight.position.set(-28, 18, -26);
  scene.add(rimLight);

  const applyHdMode = (enabled: boolean) => {
    hdModeEnabled = enabled;
    renderer.toneMappingExposure = enabled ? 1.12 : 0.98;
    renderer.shadowMap.enabled = enabled && !isSoftwareGl;
    sunLight.castShadow = enabled && !isSoftwareGl;
    sunLight.color.setHex(enabled ? 0xfff4e0 : 0xeef6ff);
    sunLight.intensity = enabled ? 1.95 : 1.55;
    hemiLight.color.setHex(enabled ? 0x9fd0ff : 0xaad2ff);
    hemiLight.groundColor.setHex(enabled ? 0x4b5c3a : 0x3b4d63);
    hemiLight.intensity = enabled ? 1.12 : 1.0;
    rimLight.intensity = enabled ? 0.68 : 0.38;
    scene.environmentIntensity = enabled ? 0.56 : 0.3;
    sceneFog.density = enabled ? 0.00125 : 0.0006;
  };

  // 5. World Systems: Terrain, Trees/Wood, Huts/Fences/Gates, General + Spells, Multi-Knight Workforce
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const terrain: TerrainSystem = createTerrainSystem(maxAniso, initialLevel);
  scene.add(terrain.group);

  const customEntities = initialLevel?.entities ?? null;
  const levelBuildingModelsGroup = new THREE.Group();
  scene.add(levelBuildingModelsGroup);

  const clearLevelBuildingModels = () => {
    while (levelBuildingModelsGroup.children.length > 0) {
      const child = levelBuildingModelsGroup.children[0];
      levelBuildingModelsGroup.remove(child);
      disposeLevelBuildingModel(child);
    }
  };

  const rebuildLevelBuildingModels = (
    placements: LevelBuildingPlacement[] | null | undefined,
  ) => {
    clearLevelBuildingModels();
    for (const placement of placements ?? []) {
      const root = new THREE.Group();
      root.position.set(
        placement.x,
        terrain.sampleHeight(placement.x, placement.z)?.y ??
          terrain.getLevelMap().waterY,
        placement.z,
      );
      root.rotation.y = placement.rotY;
      levelBuildingModelsGroup.add(root);

      const id = placement.modelId;
      if (id.startsWith('boat_hut')) {
        root.add(createCoastalBoatProps());
      } else if (id.startsWith('warrior_train') || id.startsWith('fw_train')) {
        const rack = createWeaponRackProp(
          id.includes('red') ? 2 : id.includes('yellow') ? 3 : id.includes('green') ? 4 : 1,
          id.startsWith('fw_train'),
        );
        rack.position.set(2.05, 0, 0.85);
        rack.rotation.y = -0.4;
        root.add(rack);
      } else if (id.startsWith('tower_')) {
        const towerTeam = id.includes('red')
          ? 2
          : id.includes('yellow')
            ? 3
            : id.includes('green')
              ? 4
              : 1;
        root.add(
          createSuppliedModelBuildingVisual('guard_tower', 1, towerTeam).group,
        );
        continue;
      }

      void loadLevelBuildingModel(placement.modelId)
        .then((model) => {
          if (root.parent !== levelBuildingModelsGroup) {
            disposeLevelBuildingModel(model);
            return;
          }
          root.add(model);
        })
        .catch((error: unknown) => {
          console.error(
            `Unable to load uploaded building model "${placement.modelId}".`,
            error,
          );
        });
    }
  };

  rebuildLevelBuildingModels(customEntities?.levelBuildings);

  let initialSpawnX = DEFAULT_SPAWN_X;
  let initialSpawnZ = DEFAULT_SPAWN_Z;
  if (customEntities?.team1Spawn) {
    const customSample = terrain.sampleHeight(
      customEntities.team1Spawn.x,
      customEntities.team1Spawn.z,
    );
    if (customSample && customSample.walkable) {
      initialSpawnX = customEntities.team1Spawn.x;
      initialSpawnZ = customEntities.team1Spawn.z;
    }
  } else if (initialLevel && !initialLevel.isDefaultSixPlane) {
    const startSample = terrain.sampleHeight(DEFAULT_SPAWN_X, DEFAULT_SPAWN_Z);
    if (!startSample || !startSample.walkable) {
      const fallback = terrain.loadLevelMap(initialLevel);
      initialSpawnX = fallback.spawnX;
      initialSpawnZ = fallback.spawnZ;
    }
  }

  let initialEnemySpawn = resolveTeam2SpawnPoint(
    terrain,
    initialSpawnX,
    initialSpawnZ,
  );
  if (customEntities?.team2Spawn) {
    const customEnemySample = terrain.sampleHeight(
      customEntities.team2Spawn.x,
      customEntities.team2Spawn.z,
    );
    if (customEnemySample && customEnemySample.walkable) {
      initialEnemySpawn = {
        x: customEntities.team2Spawn.x,
        z: customEntities.team2Spawn.z,
      };
    }
  }

  let initialTeam3Spawn = resolveTeam3SpawnPoint(
    terrain,
    initialSpawnX,
    initialSpawnZ,
    initialEnemySpawn.x,
    initialEnemySpawn.z,
  );
  if (customEntities?.team3Spawn) {
    const customTeam3Sample = terrain.sampleHeight(
      customEntities.team3Spawn.x,
      customEntities.team3Spawn.z,
    );
    if (customTeam3Sample && customTeam3Sample.walkable) {
      initialTeam3Spawn = {
        x: customEntities.team3Spawn.x,
        z: customEntities.team3Spawn.z,
      };
    }
  }

  let initialTeam4Spawn = resolveTeam4SpawnPoint(
    terrain,
    initialSpawnX,
    initialSpawnZ,
    initialEnemySpawn.x,
    initialEnemySpawn.z,
    initialTeam3Spawn.x,
    initialTeam3Spawn.z,
  );
  if (customEntities?.team4Spawn) {
    const customTeam4Sample = terrain.sampleHeight(
      customEntities.team4Spawn.x,
      customEntities.team4Spawn.z,
    );
    if (customTeam4Sample && customTeam4Sample.walkable) {
      initialTeam4Spawn = {
        x: customEntities.team4Spawn.x,
        z: customEntities.team4Spawn.z,
      };
    }
  }

  const initialExtraResolved = resolveExtraTeamsForMap(
    terrain,
    customEntities,
    [
      { x: initialSpawnX, z: initialSpawnZ },
      { x: initialEnemySpawn.x, z: initialEnemySpawn.z },
      { x: initialTeam3Spawn.x, z: initialTeam3Spawn.z },
      { x: initialTeam4Spawn.x, z: initialTeam4Spawn.z },
    ],
    minActiveTribes,
  );

  let remappedTeam1General = customEntities?.team1General ?? null;
  let remappedTeam2General = customEntities?.team2General ?? null;
  let remappedTeam3General = customEntities?.team3General ?? null;
  let remappedTeam4General = customEntities?.team4General ?? null;
  let team1SpawnRemapped = false;

  const teamSpawnOrder = launchOptions?.teamSpawnOrder;
  if (teamSpawnOrder && teamSpawnOrder.length === 8) {
    const rawSlots: Array<{
      spawn: { x: number; z: number };
      generalPos?: { x: number; z: number } | null;
    } | null> = [
      {
        spawn: { x: initialSpawnX, z: initialSpawnZ },
        generalPos: customEntities?.team1General ?? null,
      },
      {
        spawn: { x: initialEnemySpawn.x, z: initialEnemySpawn.z },
        generalPos: customEntities?.team2General ?? null,
      },
      {
        spawn: { x: initialTeam3Spawn.x, z: initialTeam3Spawn.z },
        generalPos: customEntities?.team3General ?? null,
      },
      {
        spawn: { x: initialTeam4Spawn.x, z: initialTeam4Spawn.z },
        generalPos: customEntities?.team4General ?? null,
      },
      initialExtraResolved.extraTeams[5] ?? null,
      initialExtraResolved.extraTeams[6] ?? null,
      initialExtraResolved.extraTeams[7] ?? null,
      initialExtraResolved.extraTeams[8] ?? null,
    ];
    const availableRaw = rawSlots
      .map((slot, idx) => (slot ? idx : -1))
      .filter((idx) => idx >= 0);
    const usedRaw = new Set<number>();
    const pickSlot = (requestedIdx: number) => {
      if (
        requestedIdx >= 0 &&
        requestedIdx < 8 &&
        rawSlots[requestedIdx] &&
        !usedRaw.has(requestedIdx)
      ) {
        usedRaw.add(requestedIdx);
        return { idx: requestedIdx, data: rawSlots[requestedIdx]! };
      }
      const fallbackIdx = availableRaw.find((i) => !usedRaw.has(i));
      if (fallbackIdx !== undefined && rawSlots[fallbackIdx]) {
        usedRaw.add(fallbackIdx);
        return { idx: fallbackIdx, data: rawSlots[fallbackIdx]! };
      }
      return null;
    };

    const picked = teamSpawnOrder.map((req) => pickSlot(req));
    if (picked[0]) {
      initialSpawnX = picked[0].data.spawn.x;
      initialSpawnZ = picked[0].data.spawn.z;
      remappedTeam1General = picked[0].data.generalPos ?? null;
      team1SpawnRemapped = picked[0].idx !== 0;
    }
    if (picked[1]) {
      initialEnemySpawn = { ...picked[1].data.spawn };
      remappedTeam2General = picked[1].data.generalPos ?? null;
    }
    if (picked[2]) {
      initialTeam3Spawn = { ...picked[2].data.spawn };
      remappedTeam3General = picked[2].data.generalPos ?? null;
    }
    if (picked[3]) {
      initialTeam4Spawn = { ...picked[3].data.spawn };
      remappedTeam4General = picked[3].data.generalPos ?? null;
    }
    const nextExtraSpawns: ExtraTeamSpawnsMap = {};
    const nextExtraTeams: ExtraTeamsMap = {};
    const nextExtraList: Array<{ x: number; z: number }> = [];
    const extraTids: ExtraRivalTeamId[] = [5, 6, 7, 8];
    extraTids.forEach((tid, offset) => {
      const p = picked[4 + offset];
      if (p) {
        nextExtraSpawns[tid as ExtraTeamId] = { ...p.data.spawn };
        nextExtraTeams[tid] = {
          spawn: { ...p.data.spawn },
          generalPos: p.data.generalPos ? { ...p.data.generalPos } : null,
        };
        nextExtraList.push({ ...p.data.spawn });
      }
    });
    initialExtraResolved.extraTeamSpawns = nextExtraSpawns;
    initialExtraResolved.extraTeams = nextExtraTeams;
    initialExtraResolved.extraSpawnPointsList = nextExtraList;
  }

  // A General Spawn Point / Reincarnation Site always has solid walkable land
  // beneath it, including custom level data, remapped team slots, and imported
  // maps whose original terrain would otherwise leave the marker over water.
  // The helper mutates inline points, so re-assign the scalar player spawn.
  const initialPlayerSpawn = terrain.ensureWalkableLandAt(
    initialSpawnX,
    initialSpawnZ,
  );
  initialSpawnX = initialPlayerSpawn.x;
  initialSpawnZ = initialPlayerSpawn.z;
  ensureSpawnPointHasLand(terrain, initialEnemySpawn);
  ensureSpawnPointHasLand(terrain, initialTeam3Spawn);
  ensureSpawnPointHasLand(terrain, initialTeam4Spawn);
  for (const p of Object.values(initialExtraResolved.extraTeamSpawns)) {
    ensureSpawnPointHasLand(terrain, p);
  }
  for (const t of Object.values(initialExtraResolved.extraTeams)) {
    ensureSpawnPointHasLand(terrain, t.spawn);
    if (t.generalPos) ensureSpawnPointHasLand(terrain, t.generalPos);
  }
  for (const p of initialExtraResolved.extraSpawnPointsList) {
    ensureSpawnPointHasLand(terrain, p);
  }
  for (const gp of [
    remappedTeam1General,
    remappedTeam2General,
    remappedTeam3General,
    remappedTeam4General,
  ]) {
    if (gp) ensureSpawnPointHasLand(terrain, gp);
  }

  const woodSystem: WoodResourceSystem = createWoodResourceSystem(
    scene,
    terrain,
    customEntities?.trees && customEntities.trees.length > 0
      ? customEntities.trees
      : undefined,
  );
  const playerVisualTeam = getVisualTeamForGeneralVariant(
    resolvedGeneralVariant,
  );
  const hutSystem: HutSystem = createHutSystem(
    scene,
    terrain,
    woodSystem,
    maxAniso,
    initialSpawnX,
    initialSpawnZ,
    initialEnemySpawn.x,
    initialEnemySpawn.z,
    initialTeam3Spawn.x,
    initialTeam3Spawn.z,
    initialTeam4Spawn.x,
    initialTeam4Spawn.z,
    initialExtraResolved.extraTeamSpawns,
    playerVisualTeam,
    customEntities?.hideGeneralSpawnPoints !== true,
  );
  if (customEntities?.huts) {
    for (const h of customEntities.huts) {
      const buildingTeam = h.team ?? 1;
      if (h.kind === 'guard_tower') {
        const tower = hutSystem.placePrebuiltGuardTowerAt(
          h.x,
          h.z,
          buildingTeam,
        );
        if (tower && h.garrisonRole) {
          hutSystem.setGuardTowerGarrisonRole(tower.id, h.garrisonRole);
        }
      } else {
        hutSystem.placePrebuiltHutAt(h.x, h.z, h.stage, buildingTeam);
      }
    }
  }

  const generalSystem: GeneralSystem = createGeneralSystem(
    scene,
    terrain,
    initialSpawnX,
    initialSpawnZ,
    initialEnemySpawn.x,
    initialEnemySpawn.z,
    remappedTeam1General,
    remappedTeam2General,
    initialTeam3Spawn.x,
    initialTeam3Spawn.z,
    remappedTeam3General,
    initialTeam4Spawn.x,
    initialTeam4Spawn.z,
    remappedTeam4General,
    customEntities?.wildmen ?? null,
    resolvedGeneralVariant,
    initialExtraResolved.extraTeams,
    launchOptions?.armageddonChallenge
      ? { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }
      : (launchOptions?.initialTeamAlliances ?? customEntities?.teamAlliances),
    customEntities?.suppressDefaultWildmen ?? false,
    customEntities?.disableRivalBaseBuilding ?? false,
    customEntities?.aiProfiles ?? null,
    launchOptions?.armageddonChallenge ?? null,
  );
  // Start with nothing selected so all menus stay cleanly hidden until the player clicks a unit or building!
  generalSystem.setSelected(false);

  const knightManager: KnightManager = createKnightManager(
    scene,
    terrain,
    woodSystem,
    hutSystem,
    playerVisualTeam,
    () => sfx.playGhostDeath(),
  );
  if (
    !team1SpawnRemapped &&
    customEntities?.knights &&
    customEntities.knights.length > 0
  ) {
    knightManager.spawnCustomPositions(customEntities.knights);
  } else {
    knightManager.spawnInitialPairAt(initialSpawnX, initialSpawnZ);
  }
  generalSystem.convertWildmenAtTeam1Spawn((wx, wz) => {
    if (knightManager.getTotalPopulation() < MAX_TRIBE_POPULATION) {
      knightManager.spawnKnightAt(wx, wz, null);
    }
  });

  const firestormSystem: FirestormSystem = createFirestormSystem(
    scene,
    terrain,
  );
  const jormungandSystem: JormungandSystem = createJormungandSystem(
    scene,
    terrain,
  );
  const fireGiantSystem: FireGiantSystem = createFireGiantSystem(
    scene,
    terrain,
    customEntities?.fireGiantSpawns ?? null,
  );
  const ambientPropsSystem: AmbientPropsSystem = createAmbientPropsSystem(
    scene,
    terrain,
    [
      { x: initialSpawnX, z: initialSpawnZ },
      { x: initialEnemySpawn.x, z: initialEnemySpawn.z },
      { x: initialTeam3Spawn.x, z: initialTeam3Spawn.z },
      { x: initialTeam4Spawn.x, z: initialTeam4Spawn.z },
      ...initialExtraResolved.extraSpawnPointsList,
    ],
  );
  const worshipSystem: WorshipSystem = createWorshipSystem(
    scene,
    customEntities,
    (x, z) => {
      const sample = terrain.sampleHeight(x, z);
      return sample ? sample.y : terrain.getLevelMap().waterY + 1.2;
    },
    isShamanCommander,
  );

  const camFocusX = remappedTeam1General?.x ?? initialSpawnX;
  const camFocusZ = (remappedTeam1General?.z ?? initialSpawnZ) + 1.5;
  const camController: RtsCameraController = createRtsCameraController({
    camera,
    domElement: canvas,
    initialX: camFocusX,
    initialZ: camFocusZ,
    sampleGroundY: (x, z) => {
      const s = terrain.sampleHeight(x, z);
      return s ? Math.max(1.2, s.y) : 2.4;
    },
    onEdgeScrollChange: callbacks.onEdgeScrollChange,
  });
  camController.focusOn(camFocusX, camFocusZ);

  // High-altitude multi-layer drifting cloud deck:
  // Invisible during normal gameplay; billows thickly across the sky when scrolling far out
  // so the land below becomes almost impossible to see at high altitude.
  const cloudGroup = new THREE.Group();
  cloudGroup.visible = false;
  scene.add(cloudGroup);

  const cloudTexWispy = createCloudCanopyTexture(false, 4219);
  cloudTexWispy.repeat.set(3.2, 3.2);
  const cloudTexCumulus = createCloudCanopyTexture(true, 7381);
  cloudTexCumulus.repeat.set(2.4, 2.4);
  const cloudTexOvercast = createCloudCanopyTexture(true, 9917);
  cloudTexOvercast.repeat.set(1.9, 1.9);
  const cloudTexVeil = createCloudCanopyTexture(true, 5503);
  cloudTexVeil.repeat.set(1.5, 1.5);

  const cloudPlaneGeo = new THREE.PlaneGeometry(1150, 1150);
  cloudPlaneGeo.rotateX(-Math.PI / 2);

  const makeCloudLayer = (
    tex: THREE.CanvasTexture,
    y: number,
    renderOrder: number,
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.Mesh(cloudPlaneGeo, mat);
    mesh.position.y = y;
    mesh.renderOrder = renderOrder;
    mesh.frustumCulled = false;
    cloudGroup.add(mesh);
    return { mesh, mat, tex };
  };

  const cloudLayerLow = makeCloudLayer(cloudTexWispy, 36, 20);
  const cloudLayerMid = makeCloudLayer(cloudTexCumulus, 54, 21);
  const cloudLayerHigh = makeCloudLayer(cloudTexOvercast, 72, 22);

  // Camera-facing dense cloud mist veil right beneath the lens at extreme zoom-out
  const cloudVeilGeo = new THREE.PlaneGeometry(92, 62);
  const cloudVeilMat = new THREE.MeshBasicMaterial({
    map: cloudTexVeil,
    color: 0xf0f5fa,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const cloudVeilMesh = new THREE.Mesh(cloudVeilGeo, cloudVeilMat);
  cloudVeilMesh.position.set(0, 0, -24);
  cloudVeilMesh.renderOrder = 25;
  cloudVeilMesh.frustumCulled = false;
  cloudVeilMesh.visible = false;
  camera.add(cloudVeilMesh);
  scene.add(camera);

  // Lightly rendered atmospheric clouds drifting over the unplayable outer mountain ring
  const outerMountainCloudGroup = new THREE.Group();
  outerMountainCloudGroup.position.set(0, 0, -WORLD_NORTH_SHIFT);
  scene.add(outerMountainCloudGroup);

  const mountainCloudTex = createCloudCanopyTexture(false, 8417);
  mountainCloudTex.repeat.set(4.8, 4.8);
  const mountainCloudGeoLow = new THREE.RingGeometry(195, 485, 72, 2);
  mountainCloudGeoLow.rotateX(-Math.PI / 2);
  const mountainCloudMatLow = new THREE.MeshBasicMaterial({
    map: mountainCloudTex,
    color: 0x9cb2cf,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  const mountainCloudMeshLow = new THREE.Mesh(
    mountainCloudGeoLow,
    mountainCloudMatLow,
  );
  mountainCloudMeshLow.position.y = 28.5;
  mountainCloudMeshLow.renderOrder = 8;
  outerMountainCloudGroup.add(mountainCloudMeshLow);

  const mountainCloudGeoHigh = new THREE.RingGeometry(220, 525, 72, 2);
  mountainCloudGeoHigh.rotateX(-Math.PI / 2);
  const mountainCloudMatHigh = new THREE.MeshBasicMaterial({
    map: mountainCloudTex,
    color: 0x8aa3c4,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  const mountainCloudMeshHigh = new THREE.Mesh(
    mountainCloudGeoHigh,
    mountainCloudMatHigh,
  );
  mountainCloudMeshHigh.position.y = 42.0;
  mountainCloudMeshHigh.renderOrder = 9;
  outerMountainCloudGroup.add(mountainCloudMeshHigh);

  // 3D Storm Rain Effect (lightweight slanted rain streaks wrapping smoothly around camera view)
  const RAIN_COUNT = isSoftwareGl ? 320 : 760;
  const RAIN_SPAN_XZ = 84;
  const RAIN_SPAN_Y = 44;
  const rainOffsets = new Float32Array(RAIN_COUNT * 3);
  const rainSpeeds = new Float32Array(RAIN_COUNT);
  const rainPositions = new Float32Array(RAIN_COUNT * 6);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainOffsets[i * 3] = (Math.random() - 0.5) * RAIN_SPAN_XZ;
    rainOffsets[i * 3 + 1] = Math.random() * RAIN_SPAN_Y;
    rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * RAIN_SPAN_XZ;
    rainSpeeds[i] = 11 + Math.random() * 6.5;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xb4cbe0,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    fog: true,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.renderOrder = 16;
  scene.add(rainLines);

  // Notify an optional external renderer bridge (spherical planet view) once
  // every world system exists. The bridge reparents entity groups out of this
  // scene; all simulation stays in flat coordinates regardless.
  emitFlatSceneReady({
    scene,
    terrain,
    camera,
    renderer,
    canvas,
    camController,
    exclude: [
      hemiLight,
      sunLight.target,
      sunLight,
      rimLight,
      terrain.group,
      camera,
      cloudGroup,
      outerMountainCloudGroup,
      rainLines,
    ],
  });

  const updateWeatherEffects = (delta: number, elapsed: number) => {
    const dt = Math.min(delta, 0.08);
    // When the 3D spherical planet bridge is active (scene.background === null),
    // hide the flat-world outer mountain cloud ring because the globe renders its own 3D clouds.
    const sphereBridgeActive = scene.background === null;
    outerMountainCloudGroup.visible = !sphereBridgeActive;
    if (!sphereBridgeActive) {
      // Gently drift the outer unplayable mountain cloud ring
      mountainCloudMeshLow.rotation.y = elapsed * 0.008;
      mountainCloudMeshHigh.rotation.y = -elapsed * 0.0055;
      mountainCloudTex.offset.set(elapsed * 0.004, -elapsed * 0.0025);
    }

    const zoom = camController.getZoom();
    const rainFade = Math.max(0, Math.min(1, 1 - (zoom - 62) / 48));
    // When the 3D spherical planet bridge is active, SphericalWeatherSystem owns rain/snow/thunder.
    rainLines.visible = !sphereBridgeActive && rainFade > 0.02;
    if (!rainLines.visible) return;

    rainMat.opacity = 0.2 * rainFade;
    const cx = camera.position.x;
    const cz = camera.position.z - 12;
    const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const windX = -1.6 + Math.sin(elapsed * 0.35) * 0.45;
    const windZ = 0.7;
    const streakLen = 0.54;

    for (let i = 0; i < RAIN_COUNT; i++) {
      const idx3 = i * 3;
      const spd = rainSpeeds[i];
      let ox = rainOffsets[idx3] + windX * dt;
      let oy = rainOffsets[idx3 + 1] - spd * dt;
      let oz = rainOffsets[idx3 + 2] + windZ * dt;

      if (oy < 0) {
        oy += RAIN_SPAN_Y;
        ox = (Math.random() - 0.5) * RAIN_SPAN_XZ;
        oz = (Math.random() - 0.5) * RAIN_SPAN_XZ;
      }
      if (ox < -RAIN_SPAN_XZ * 0.5) ox += RAIN_SPAN_XZ;
      if (ox > RAIN_SPAN_XZ * 0.5) ox -= RAIN_SPAN_XZ;
      if (oz < -RAIN_SPAN_XZ * 0.5) oz += RAIN_SPAN_XZ;
      if (oz > RAIN_SPAN_XZ * 0.5) oz -= RAIN_SPAN_XZ;

      rainOffsets[idx3] = ox;
      rainOffsets[idx3 + 1] = oy;
      rainOffsets[idx3 + 2] = oz;

      const x0 = cx + ox;
      const y0 = oy + 0.4;
      const z0 = cz + oz;
      const pIdx = i * 6;
      arr[pIdx] = x0;
      arr[pIdx + 1] = y0;
      arr[pIdx + 2] = z0;
      arr[pIdx + 3] = x0 + windX * 0.032;
      arr[pIdx + 4] = y0 - streakLen;
      arr[pIdx + 5] = z0 + windZ * 0.032;
    }
    posAttr.needsUpdate = true;
  };

  const updateHighAltitudeClouds = (elapsed: number) => {
    // When the spherical planet bridge is active, the 3D planet renders its own orbiting clouds
    // and atmosphere — never cover the globe with flat-world high-altitude cloud sheets/veils.
    if (scene.background === null) {
      cloudGroup.visible = false;
      cloudVeilMesh.visible = false;
      return;
    }

    const zoom = camController.getZoom();
    // Smoothly introduce clouds starting around zoom=90, becoming near-total cover at high altitude
    if (zoom <= 88) {
      cloudGroup.visible = false;
      cloudVeilMesh.visible = false;
      sceneFog.density = 0.00145;
      sceneFog.color.copy(skyColor);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(skyColor);
      }
      return;
    }

    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const sCurve = (a: number, b: number, x: number) => {
      const t = clamp01((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    };

    const lowFactor = sCurve(90, 152, zoom);
    const midFactor = sCurve(112, 174, zoom);
    const highFactor = sCurve(134, 192, zoom);
    const veilFactor = sCurve(148, 204, zoom);

    cloudGroup.visible = true;
    // Keep horizontal cloud decks centered beneath the camera so you never see cloud edges
    cloudGroup.position.set(camera.position.x * 0.65, 0, camera.position.z * 0.65);

    cloudLayerLow.mat.opacity = lowFactor * 0.74;
    cloudLayerMid.mat.opacity = midFactor * 0.88;
    cloudLayerHigh.mat.opacity = highFactor * 0.94;

    cloudLayerLow.tex.offset.set(elapsed * 0.009, elapsed * 0.005);
    cloudLayerMid.tex.offset.set(-elapsed * 0.012 + 0.35, elapsed * 0.007);
    cloudLayerHigh.tex.offset.set(elapsed * 0.015 + 0.7, -elapsed * 0.008);

    // Dense drifting cloud-bank veil directly across viewport once scrolled high enough
    cloudVeilMesh.visible = veilFactor > 0.01;
    if (cloudVeilMesh.visible) {
      cloudVeilMat.opacity = veilFactor * 0.94;
      cloudTexVeil.offset.set(
        elapsed * 0.018 + camera.position.x * 0.0025,
        -elapsed * 0.011 + camera.position.z * 0.0025,
      );
    }

    // Thicken atmospheric mist into the cloud cover so any peeking terrain is heavily shrouded
    const fogFactor = sCurve(118, 206, zoom);
    sceneFog.density = 0.00145 + fogFactor * 0.0072;
    sceneFog.color.copy(skyColor).lerp(cloudFogColor, fogFactor * 0.92);
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(sceneFog.color);
    }
  };

  let hoveredHutId: string | null = null;
  let inspectedHutId: string | null = null;
  let inspectedMonumentId: string | null = null;
  let pointerBuildingId: string | null = null;
  let pointerTreeId: string | null = null;
  let hoveredWood: { kind: 'tree' | 'pile'; id: string } | null = null;
  let inspectedWood: { kind: 'tree' | 'pile'; id: string } | null = null;
  let hoverCardPinned = false;
  let activeSelectedHutId: string | null = null;
  let currentSpawnX = initialSpawnX;

  const isRightClickInspectHut = (kind: BuildingKind): boolean =>
    kind === 'hut' ||
    kind === 'warrior_hut' ||
    kind === 'firewarrior_hut' ||
    kind === 'guard_tower';
  let currentSpawnZ = initialSpawnZ;

  const emitPlacement = () => {
    callbacks.onPlacementChange({
      kind: hutSystem.getPlacementKind(),
      orientation: hutSystem.getPlacementOrientation(),
      facing: hutSystem.getPlacementFacing(),
    });
  };

  const MINIMAP_TEX_W = 208;
  const MINIMAP_TEX_H = 156;
  const _minimapRaycaster = new THREE.Raycaster();
  const _minimapPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.6);
  const _minimapNdc = new THREE.Vector2();
  const _minimapHit = new THREE.Vector3();
  const _minimapNdcCorners: Array<[number, number]> = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ];

  let minimapBounds: MinimapBounds = {
    minX: -WORLD_HALF,
    maxX: WORLD_HALF,
    minZ: WORLD_MIN_Z,
    maxZ: WORLD_MAX_Z,
  };
  let minimapTerrainDataUrl = '';

  const computeMinimapBounds = (map: LevelHeightmap): MinimapBounds => {
    const sea = map.seaLevelWord + 4;
    let found = false;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let gz = 0; gz < GRID_SIZE; gz += 2) {
      const wz = gz * CELL_WORLD_SIZE_Z + WORLD_MIN_Z;
      const rowOffset = gz * GRID_SIZE;
      for (let gx = 0; gx < GRID_SIZE; gx += 2) {
        if (map.words[rowOffset + gx] > sea) {
          const wx = gx * CELL_WORLD_SIZE_X - WORLD_HALF;
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
          found = true;
        }
      }
    }

    if (!found) {
      return {
        minX: -WORLD_HALF,
        maxX: WORLD_HALF,
        minZ: WORLD_MIN_Z,
        maxZ: WORLD_MAX_Z,
      };
    }

    const padX = 24;
    const padZ = 24;
    let bMinX = Math.max(-WORLD_HALF, minX - padX);
    let bMaxX = Math.min(WORLD_HALF, maxX + padX);
    let bMinZ = Math.max(WORLD_MIN_Z, minZ - padZ);
    let bMaxZ = Math.min(WORLD_MAX_Z, maxZ + padZ);

    // Preserve canvas aspect ratio (4:3) so the island is never stretched
    const targetAspect = MINIMAP_TEX_W / MINIMAP_TEX_H;
    const spanX = Math.max(20, bMaxX - bMinX);
    const spanZ = Math.max(20, bMaxZ - bMinZ);
    const currentAspect = spanX / spanZ;
    if (currentAspect < targetAspect) {
      const desiredSpanX = spanZ * targetAspect;
      const cx = (bMinX + bMaxX) * 0.5;
      bMinX = Math.max(-WORLD_HALF, cx - desiredSpanX * 0.5);
      bMaxX = Math.min(WORLD_HALF, cx + desiredSpanX * 0.5);
    } else if (currentAspect > targetAspect) {
      const desiredSpanZ = spanX / targetAspect;
      const cz = (bMinZ + bMaxZ) * 0.5;
      bMinZ = Math.max(WORLD_MIN_Z, cz - desiredSpanZ * 0.5);
      bMaxZ = Math.min(WORLD_MAX_Z, cz + desiredSpanZ * 0.5);
    }

    return { minX: bMinX, maxX: bMaxX, minZ: bMinZ, maxZ: bMaxZ };
  };

  const rebuildMinimapTerrain = () => {
    const map = terrain.getLevelMap();
    minimapBounds = computeMinimapBounds(map);
    const offscreen = document.createElement('canvas');
    offscreen.width = MINIMAP_TEX_W;
    offscreen.height = MINIMAP_TEX_H;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(MINIMAP_TEX_W, MINIMAP_TEX_H);
    const data = img.data;
    const sea = map.seaLevelWord;
    const maxLandRange = Math.max(120, map.maxWord - sea);
    const spanX = minimapBounds.maxX - minimapBounds.minX;
    const spanZ = minimapBounds.maxZ - minimapBounds.minZ;

    for (let py = 0; py < MINIMAP_TEX_H; py++) {
      const wz = minimapBounds.minZ + (py / (MINIMAP_TEX_H - 1)) * spanZ;
      const gz = Math.max(
        0,
        Math.min(
          GRID_SIZE - 1,
          Math.round((wz - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z),
        ),
      );
      const gzPrev = Math.max(0, gz - 1);
      for (let px = 0; px < MINIMAP_TEX_W; px++) {
        const wx = minimapBounds.minX + (px / (MINIMAP_TEX_W - 1)) * spanX;
        const gx = Math.max(
          0,
          Math.min(
            GRID_SIZE - 1,
            Math.round((wx + WORLD_HALF) / CELL_WORLD_SIZE_X),
          ),
        );
        const gxPrev = Math.max(0, gx - 1);
        const w = map.words[gz * GRID_SIZE + gx];
        const idx = (py * MINIMAP_TEX_W + px) * 4;

        if (w <= sea - 14) {
          // Deep royal-indigo ocean & inland lakes so the archipelago silhouette pops cleanly
          data[idx] = 28;
          data[idx + 1] = 36;
          data[idx + 2] = 126;
          data[idx + 3] = 92;
        } else if (w <= sea) {
          // Coastal shallows border
          data[idx] = 44;
          data[idx + 1] = 88;
          data[idx + 2] = 166;
          data[idx + 3] = 108;
        } else if (w <= sea + 24) {
          // Lush green shore edge
          data[idx] = 42;
          data[idx + 1] = 128;
          data[idx + 2] = 44;
          data[idx + 3] = 152;
        } else {
          // Populous elevation gradient: emerald bridges -> olive peninsulas -> golden central citadel
          const elevT = Math.min(1, (w - sea) / maxLandRange);
          const slope =
            (w - map.words[gz * GRID_SIZE + gxPrev]) +
            (w - map.words[gzPrev * GRID_SIZE + gx]);
          const shade = THREE.MathUtils.clamp(slope * 0.18, -22, 24);
          const r =
            elevT < 0.4
              ? 46 + (elevT / 0.4) * 92
              : 138 + ((elevT - 0.4) / 0.6) * 76;
          const g =
            elevT < 0.4
              ? 136 + (elevT / 0.4) * 16
              : 152 + ((elevT - 0.4) / 0.6) * 24;
          const b =
            elevT < 0.4
              ? 36 + (elevT / 0.4) * 8
              : 44 - ((elevT - 0.4) / 0.6) * 12;
          data[idx] = Math.max(0, Math.min(255, Math.round(r + shade)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(g + shade)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round(b + shade * 0.5)));
          data[idx + 3] = 165;
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    minimapTerrainDataUrl = offscreen.toDataURL('image/png');
  };

  // Totem Pole map events reuse the existing terrain-spell deformations; no
  // new map engine or model is required. Each decoded effect index selects a
  // different world-changing event.
  const applyMonumentMapEvent = (
    _kind: MonumentSnapshot['kind'],
    effectIndex: number,
    x: number,
    z: number,
  ) => {
    const event = Math.abs(effectIndex) % 6;
    let modified = false;
    if (event === 0) {
      modified = terrain.castLandbridge(currentSpawnX, currentSpawnZ, x, z).modified;
    } else if (event === 1) {
      modified = terrain.castFlatten(x, z, 22).modified;
    } else if (event === 2) {
      modified = terrain.castErode(x, z, 24).modified;
    } else if (event === 3) {
      modified = terrain.applyEarthquakeDeform(x, z, 28);
    } else if (event === 4) {
      modified = terrain.applyFirestormCrater(x, z, 24);
    } else {
      modified = terrain.applyVolcanoDeform(x, z, 26);
    }
    if (modified) {
      terrain.commitTerraformChanges();
      rebuildMinimapTerrain();
    }
  };

  const projectCameraNdcToGround = (
    ndcX: number,
    ndcY: number,
    groundY: number,
  ): { x: number; z: number } => {
    _minimapPlane.constant = -groundY;
    _minimapNdc.set(ndcX, ndcY);
    _minimapRaycaster.setFromCamera(_minimapNdc, camera);
    const hit = _minimapRaycaster.ray.intersectPlane(
      _minimapPlane,
      _minimapHit,
    );
    const maxDist = Math.max(40, camera.position.y * 5.2);
    if (hit) {
      const dx = hit.x - camera.position.x;
      const dz = hit.z - camera.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= maxDist) {
        return { x: hit.x, z: hit.z };
      }
      const scale = maxDist / dist;
      return {
        x: camera.position.x + dx * scale,
        z: camera.position.z + dz * scale,
      };
    }
    const dir = _minimapRaycaster.ray.direction;
    const hLen = Math.hypot(dir.x, dir.z) || 1;
    return {
      x: camera.position.x + (dir.x / hLen) * maxDist,
      z: camera.position.z + (dir.z / hLen) * maxDist,
    };
  };

  const emitMinimapNow = () => {
    if (!callbacks.onMinimapUpdate) return;
    camera.updateMatrixWorld();
    const groundY = terrain.getLevelMap().waterY + 1.1;
    const cameraQuad = _minimapNdcCorners.map(([nx, ny]) =>
      projectCameraNdcToGround(nx, ny, groundY),
    );
    const cameraCenter = projectCameraNdcToGround(0, 0, groundY);

    const units: MinimapUnit[] = [];
    if (generalSystem.getStatus() === 'alive') {
      const gp = generalSystem.getPosition();
      units.push({
        id: 'team1-general',
        x: gp.x,
        z: gp.z,
        team: playerVisualTeam,
        isGeneral: true,
        selected: generalSystem.isSelected(),
      });
    }

    const selectedKnightIds = new Set(knightManager.getSelectedKnightIds());
    for (const ok of knightManager.getOutdoorKnightsForCombat()) {
      units.push({
        id: ok.id,
        x: ok.position.x,
        z: ok.position.z,
        team: playerVisualTeam,
        isGeneral: false,
        selected: selectedKnightIds.has(ok.id),
      });
    }

    for (const e of generalSystem.getLiveEnemies()) {
      if (!e.alive) continue;
      units.push({
        id: e.id,
        x: e.position.x,
        z: e.position.z,
        team: e.team,
        isGeneral: e.isGeneral,
      });
    }

    for (const w of generalSystem.getLiveWildmen()) {
      units.push({
        id: w.id,
        x: w.position.x,
        z: w.position.z,
        team: 'wild',
        isGeneral: false,
      });
    }

    const alarmCircles = hutSystem
      .getAlarmingGuardTowers()
      .map((t) => ({
        x: t.position.x,
        z: t.position.z,
        radius: t.radius || WARRIOR_CALL_TO_ARMS_RADIUS,
      }));

    callbacks.onMinimapUpdate({
      bounds: minimapBounds,
      terrainDataUrl: minimapTerrainDataUrl,
      cameraQuad,
      cameraCenter,
      units,
      alarmCircles,
    });
  };

  rebuildMinimapTerrain();

  const emitLevelMeta = () => {
    const map = terrain.getLevelMap();
    callbacks.onLevelMetaChange({
      filename: map.filename,
      isDefaultSixPlane: map.isDefaultSixPlane,
      gridSize: GRID_SIZE,
      pointCount: GRID_POINTS,
      wordBytes: WORD_BYTES,
      totalBytes: HEIGHTMAP_BYTE_LENGTH,
      maxWord: map.maxWord,
    });
  };

  const releaseDestroyedOccupants = (
    ejectedIds: string[],
    doorPos: THREE.Vector3,
  ) => {
    if (ejectedIds.includes(GENERAL_GARRISON_ID)) {
      generalSystem.exitGuardTower(doorPos);
    }
    const knightIds = ejectedIds.filter((id) => id !== GENERAL_GARRISON_ID);
    if (knightIds.length > 0) {
      knightManager.releaseKnightsFromDismantledHut(knightIds, doorPos);
    }
  };

  const releaseEvictedEnemyDefenders = (
    evicted: ReadonlyArray<{
      team: number;
      doorPos: THREE.Vector3;
      count: number;
    }>,
  ) => {
    for (const ev of evicted) {
      if (ev.team === 1 || ev.count <= 0) continue;
      const rivalTeam = ev.team as RivalTeamId;
      for (let i = 0; i < ev.count; i++) {
        const ang =
          (i / Math.max(1, ev.count)) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 0.75 + Math.random() * 0.9;
        generalSystem.spawnEnemyKnightAt(
          ev.doorPos.x + Math.cos(ang) * dist,
          ev.doorPos.z + Math.sin(ang) * dist,
          rivalTeam,
        );
      }
    }
  };

  const enrichHutHoverSnapshot = (
    snap: HutHoverSnapshot | null,
  ): HutHoverSnapshot | null => {
    if (!snap) return null;
    const hut = hutSystem.getHutById(snap.id);
    const occupantList = knightManager.getOccupantInfoForHut(snap.id);
    if (
      hut &&
      (hut.garrisonRole === 'general' ||
        hut.occupantIds.includes(GENERAL_GARRISON_ID))
    ) {
      const genSnap = generalSystem.getSnapshot();
      occupantList.unshift({
        id: GENERAL_GARRISON_ID,
        role: 'general',
        label: genSnap.generalName || 'Shaman',
        portraitUrl: genSnap.portraitDataUrl,
        selected: genSnap.selected,
      });
    }
    const queuedTrainees =
      snap.kind === 'warrior_hut' || snap.kind === 'firewarrior_hut'
        ? knightManager.getQueuedTraineeCount(snap.id)
        : 0;
    return {
      ...snap,
      occupantList,
      queuedTrainees,
      knightPortraitUrl: knightManager.getKnightPortraitUrl(),
    };
  };

  const syncHudNow = () => {
    const pop = knightManager.getTotalPopulation();
    const vw = canvas.clientWidth || window.innerWidth;
    const vh = canvas.clientHeight || window.innerHeight;
    if (inspectedHutId && !hutSystem.getHutById(inspectedHutId)) {
      inspectedHutId = null;
    }
    callbacks.onTribeUpdate(knightManager.getTribeSnapshot());
    callbacks.onGeneralUpdate(generalSystem.getSnapshot());
    callbacks.onWorshipUpdate?.(
      worshipSystem.getSnapshots().map((m) => ({
        ...m,
        focused: inspectedMonumentId === m.id,
      })),
    );
    emitMinimapNow();
    callbacks.onSelectedHutChange(hutSystem.getSelectedHutSnapshot(pop));
    callbacks.onHoveredHutChange(
      enrichHutHoverSnapshot(
        hutSystem.getHoveredHutSnapshot(
          inspectedHutId ?? hoveredHutId,
          camera,
          vw,
          vh,
          pop,
        ),
      ),
    );
    const activeWood = inspectedWood ?? hoveredWood;
    const woodSnap = woodSystem.getHoveredWoodSnapshot(
      activeWood?.kind ?? null,
      activeWood?.id ?? null,
      camera,
      vw,
      vh,
    );
    if (inspectedWood && !woodSnap) {
      inspectedWood = null;
    }
    callbacks.onHoveredWoodChange(woodSnap);
  };

  const clearAllSelections = () => {
    generalSystem.setSelected(false);
    generalSystem.setSelectedEnemy(null);
    knightManager.selectKnight(null);
    activeSelectedHutId = null;
    inspectedHutId = null;
    inspectedMonumentId = null;
    worshipSystem.focussedMonumentId(null);
    inspectedWood = null;
    hutSystem.setSelectedHutId(null);
    if (hutSystem.isPlacementMode()) {
      hutSystem.setPlacementMode(null);
      emitPlacement();
    }
  };

  let ctrlKeyHeld = false;
  let placedWhileCtrlHeld = false;
  let attackMoveArmed = false;
  let placementDragActive = false;
  let placementDragMoved = false;
  let placementDragStartX = 0;
  let placementDragStartY = 0;

  // Control groups (Ctrl+1..9 assign, 1..9 recall, double-tap 1..9 focuses camera)
  interface ControlGroupEntry {
    generalSelected: boolean;
    knightIds: string[];
    hutId: string | null;
  }
  const controlGroups = new Map<string, ControlGroupEntry>();
  let lastGroupTapKey = '';
  let lastGroupTapMs = 0;

  // Live customizable Shaman spell hotkeys (synced with Options modal)
  let activeSpellHotkeys: SpellHotkeyMap = loadSpellHotkeys();
  const unsubscribeSpellHotkeys = subscribeSpellHotkeys((next) => {
    activeSpellHotkeys = next;
  });

  // Weighty terraforming dust & flying dirt/rock debris particle pool (zero per-frame GC)
  const TERRAFORM_ROCK_COUNT = 84;
  const TERRAFORM_DUST_COUNT = 64;
  const tfRockGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const tfRockMat = new THREE.MeshStandardMaterial({
    color: 0x8f7458,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const tfRockMesh = new THREE.InstancedMesh(tfRockGeo, tfRockMat, TERRAFORM_ROCK_COUNT);
  tfRockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tfRockMesh.frustumCulled = false;
  scene.add(tfRockMesh);

  const tfDustGeo = new THREE.SphereGeometry(0.45, 6, 5);
  const tfDustMat = new THREE.MeshBasicMaterial({
    color: 0xcbb698,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const tfDustMesh = new THREE.InstancedMesh(tfDustGeo, tfDustMat, TERRAFORM_DUST_COUNT);
  tfDustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tfDustMesh.frustumCulled = false;
  scene.add(tfDustMesh);

  interface DebrisParticle {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    vrx: number;
    vry: number;
    age: number;
    life: number;
    scale: number;
  }
  const tfRocks: DebrisParticle[] = Array.from({ length: TERRAFORM_ROCK_COUNT }, () => ({
    active: false,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    age: 0,
    life: 1,
    scale: 1,
  }));
  const tfDusts: DebrisParticle[] = Array.from({ length: TERRAFORM_DUST_COUNT }, () => ({
    active: false,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    age: 0,
    life: 1,
    scale: 1,
  }));
  let tfRockCursor = 0;
  let tfDustCursor = 0;
  const _tfDummy = new THREE.Object3D();
  const _tfColor = new THREE.Color();
  _tfDummy.position.set(0, -999, 0);
  _tfDummy.scale.setScalar(0.0001);
  _tfDummy.updateMatrix();
  for (let i = 0; i < TERRAFORM_ROCK_COUNT; i++) {
    tfRockMesh.setMatrixAt(i, _tfDummy.matrix);
    tfRockMesh.setColorAt(i, _tfColor.setHex(0x8b6e52));
  }
  for (let i = 0; i < TERRAFORM_DUST_COUNT; i++) {
    tfDustMesh.setMatrixAt(i, _tfDummy.matrix);
    tfDustMesh.setColorAt(i, _tfColor.setHex(0xcbb698));
  }
  tfRockMesh.instanceMatrix.needsUpdate = true;
  if (tfRockMesh.instanceColor) tfRockMesh.instanceColor.needsUpdate = true;
  tfDustMesh.instanceMatrix.needsUpdate = true;
  if (tfDustMesh.instanceColor) tfDustMesh.instanceColor.needsUpdate = true;

  const spawnTerraformDebris = (
    worldX: number,
    worldZ: number,
    radius: number,
    kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano',
  ) => {
    const rockBurst = kind === 'volcano' ? 30 : kind === 'earthquake' ? 24 : 18;
    const dustBurst = kind === 'volcano' ? 24 : kind === 'flatten' ? 20 : 16;
    const spread = Math.max(2.2, Math.min(11, radius * 0.82));
    const isVolcanic = kind === 'volcano' || kind === 'firestorm';
    const rockHex = isVolcanic ? 0x5c3626 : kind === 'landbridge' ? 0x8e795d : 0x7a654b;
    const dustHex = isVolcanic ? 0x9c6e58 : kind === 'landbridge' ? 0xd8c9ae : 0xc6b08d;

    for (let i = 0; i < rockBurst; i++) {
      const p = tfRocks[tfRockCursor];
      tfRockCursor = (tfRockCursor + 1) % TERRAFORM_ROCK_COUNT;
      const ang = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * spread;
      const sx = worldX + Math.cos(ang) * r;
      const sz = worldZ + Math.sin(ang) * r;
      const ground = terrain.sampleHeight(sx, sz);
      p.active = true;
      p.x = sx;
      p.y = (ground ? ground.y : 0.4) + 0.18;
      p.z = sz;
      const outSpeed = (isVolcanic ? 3.8 : 2.2) + Math.random() * 2.8;
      p.vx = Math.cos(ang) * outSpeed;
      p.vy = (isVolcanic ? 6.8 : kind === 'landbridge' ? 4.4 : 3.6) + Math.random() * 3.2;
      p.vz = Math.sin(ang) * outSpeed;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 9;
      p.vry = (Math.random() - 0.5) * 9;
      p.age = 0;
      p.life = 0.85 + Math.random() * 0.65;
      p.scale = (isVolcanic ? 1.15 : 0.78) + Math.random() * 0.72;
      tfRockMesh.setColorAt(tfRockCursor === 0 ? TERRAFORM_ROCK_COUNT - 1 : tfRockCursor - 1, _tfColor.setHex(rockHex));
    }
    if (tfRockMesh.instanceColor) tfRockMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < dustBurst; i++) {
      const p = tfDusts[tfDustCursor];
      const idx = tfDustCursor;
      tfDustCursor = (tfDustCursor + 1) % TERRAFORM_DUST_COUNT;
      const ang = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * spread;
      const sx = worldX + Math.cos(ang) * r;
      const sz = worldZ + Math.sin(ang) * r;
      const ground = terrain.sampleHeight(sx, sz);
      p.active = true;
      p.x = sx;
      p.y = (ground ? ground.y : 0.4) + 0.35;
      p.z = sz;
      const drift = 0.8 + Math.random() * 1.8;
      p.vx = Math.cos(ang) * drift;
      p.vy = (isVolcanic ? 2.6 : 1.45) + Math.random() * 1.4;
      p.vz = Math.sin(ang) * drift;
      p.age = 0;
      p.life = 1.05 + Math.random() * 0.85;
      p.scale = (isVolcanic ? 1.65 : 1.2) + Math.random() * 1.1;
      tfDustMesh.setColorAt(idx, _tfColor.setHex(dustHex));
    }
    if (tfDustMesh.instanceColor) tfDustMesh.instanceColor.needsUpdate = true;
  };

  const updateTerraformDebris = (dt: number) => {
    let anyRock = false;
    for (let i = 0; i < TERRAFORM_ROCK_COUNT; i++) {
      const p = tfRocks[i];
      if (!p.active) continue;
      anyRock = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _tfDummy.position.set(0, -999, 0);
        _tfDummy.scale.setScalar(0.0001);
        _tfDummy.updateMatrix();
        tfRockMesh.setMatrixAt(i, _tfDummy.matrix);
        continue;
      }
      p.vy -= 14.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      const fade = 1 - p.age / p.life;
      _tfDummy.position.set(p.x, p.y, p.z);
      _tfDummy.rotation.set(p.rx, p.ry, p.rz);
      _tfDummy.scale.setScalar(Math.max(0.01, p.scale * (0.4 + 0.6 * fade)));
      _tfDummy.updateMatrix();
      tfRockMesh.setMatrixAt(i, _tfDummy.matrix);
    }
    if (anyRock) tfRockMesh.instanceMatrix.needsUpdate = true;

    let anyDust = false;
    for (let i = 0; i < TERRAFORM_DUST_COUNT; i++) {
      const p = tfDusts[i];
      if (!p.active) continue;
      anyDust = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _tfDummy.position.set(0, -999, 0);
        _tfDummy.scale.setScalar(0.0001);
        _tfDummy.updateMatrix();
        tfDustMesh.setMatrixAt(i, _tfDummy.matrix);
        continue;
      }
      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - Math.min(0.95, dt * 1.8);
      p.vz *= 1 - Math.min(0.95, dt * 1.8);
      const env = Math.sin(t * Math.PI);
      const puffScale = Math.max(0.01, p.scale * (0.55 + t * 1.35) * env);
      _tfDummy.position.set(p.x, p.y, p.z);
      _tfDummy.rotation.set(0, 0, 0);
      _tfDummy.scale.set(puffScale, puffScale * 0.72, puffScale);
      _tfDummy.updateMatrix();
      tfDustMesh.setMatrixAt(i, _tfDummy.matrix);
    }
    if (anyDust) tfDustMesh.instanceMatrix.needsUpdate = true;
  };

  // Global hook triggered by terrain.ts whenever Land Bridge, Flatten, Erode, Earthquake, Firestorm, or Volcano deforms land
  const onTerrainDeformHook = (info: {
    kind: 'landbridge' | 'flatten' | 'erode' | 'earthquake' | 'firestorm' | 'volcano';
    x: number;
    z: number;
    radius: number;
  }) => {
    spawnTerraformDebris(info.x, info.z, info.radius, info.kind);
    if (info.kind !== 'erode' && info.kind !== 'landbridge') {
      const sfxKind = info.kind === 'firestorm' ? 'volcano' : info.kind;
      sfx.playTerraformCrumble(sfxKind, info.x, info.z);
    }
    if (info.kind === 'landbridge' || info.kind === 'flatten') {
      camController.triggerShake(info.x, info.z, 0.52, 0.45);
    }
  };
  (
    window as unknown as {
      __onTerrainDeform?: typeof onTerrainDeformHook;
    }
  ).__onTerrainDeform = onTerrainDeformHook;

  // Track spell charge counts so directional stereo-panned audio cues fire when spells finish charging
  const prevSpellCharges = new Map<SpellId, number>();
  let ambientAudioTimer = 0;

  const dispatchKnightsForPlacedEntity = (
    entity: HutEntity,
    isChainedPlan: boolean,
    keepPlacing: boolean,
    suppressNoKnightNotice = false,
  ) => {
    if (knightManager.getSelectedCount() > 0) {
      const dispatchedSelected = knightManager.commandSelectedInteractHut(
        entity,
        isChainedPlan,
      );
      if (!dispatchedSelected && isChainedPlan) {
        knightManager.assignIdleKnightToBuild(entity, true);
      }
    } else {
      const assigned = knightManager.assignIdleKnightToBuild(entity, isChainedPlan);
      if (!assigned && !isChainedPlan && !suppressNoKnightNotice) {
        callbacks.onNotice(
          keepPlacing
            ? 'Plan placed — eject or send a Brave to gather wood and build it. Release Ctrl to finish placing.'
            : 'Plan placed — eject or send a Brave to gather wood and build it.',
        );
      }
    }
  };

  const startPlacementMode = (kind: BuildingKind | null) => {
    placedWhileCtrlHeld = false;
    attackMoveArmed = false;
    if (placementDragActive) {
      placementDragActive = false;
      placementDragMoved = false;
      hutSystem.cancelPlacementDrag();
    }
    if (kind !== null && knightManager.getTotalPopulation() === 0) {
      hutSystem.setPlacementMode(null);
      emitPlacement();
      canvas.style.cursor = 'default';
      callbacks.onNotice('No Braves available — only Braves can build.');
      syncHudNow();
      return;
    }

    const next = hutSystem.getPlacementKind() === kind ? null : kind;
    hutSystem.setPlacementMode(next);
    if (next) {
      generalSystem.selectSpell(null);
      sfx.playBuildingSelect();
    } else if (kind !== null) {
      sfx.playDeselect();
    }
    emitPlacement();
    if (!next) {
      canvas.style.cursor = 'default';
    }
    syncHudNow();
  };

  const handleToggleGuardKey = () => {
    const selectedKnights = knightManager.getSelectedCount();
    if (selectedKnights > 0) {
      const guarded = knightManager.commandSelectedGuardGeneral();
      if (guarded > 0) {
        sfx.playGuardOrder();
        callbacks.onNotice(
          `${guarded} Follower${guarded > 1 ? 's' : ''} now guarding the Water Shaman. Deselect and press G to stop.`,
        );
        syncHudNow();
      }
    } else {
      const released = knightManager.stopAllGuarding();
      if (released > 0) {
        sfx.playDeselect();
        callbacks.onNotice(
          `${released} Follower${released > 1 ? 's' : ''} stopped guarding the Water Shaman.`,
        );
        syncHudNow();
      } else {
        callbacks.onNotice(
          'Select Followers (Shift-click for multiple) and press G to guard the Water Shaman.',
        );
      }
    }
  };

  const handleCallToArms = () => {
    const hostileEnemies = generalSystem
      .getLiveEnemies()
      .filter((e) => !generalSystem.isTeamAllied(e.team));
    const res = knightManager.triggerCallToArms(hostileEnemies);
    if (res.activated) {
      sfx.playCallToArms();
      callbacks.onNotice(
        res.ralliedCount > 0
          ? `Call to Arms! ${res.ralliedCount} follower${res.ralliedCount > 1 ? 's' : ''} rallied to attack!`
          : 'Call to Arms sounded! No outdoor followers were inside the blue sight ring.',
      );
      syncHudNow();
    } else {
      callbacks.onNotice(
        'Call to Arms [B] requires a Warrior in a Guard Tower sounding the three-bell alarm.',
      );
    }
  };

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Render first daylight frame before appending the WebGL canvas to prevent any black loading flash
  camController.update(0);
  renderer.render(scene, camera);
  container.appendChild(canvas);

  emitLevelMeta();
  emitPlacement();
  syncHudNow();

  // 6. Raycasting, Left-Click-and-Hold Transparent Drag Selector & Click Controls
  const updateNdc = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  };

  let dragPending = false;
  let dragActive = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragCurX = 0;
  let dragCurY = 0;
  let dragShiftKey = false;
  let dragCtrlKey = false;
  let dragAltKey = false;
  let dragHoldTimer: number | null = null;

  const findUnitsInScreenRect = (
    left: number,
    top: number,
    right: number,
    bottom: number,
  ): { knightIds: string[]; includesGeneral: boolean } => {
    const rect = canvas.getBoundingClientRect();
    const bridge = (
      window as unknown as {
        __planetBridge?: {
          projectFlatToScreen?: (
            x: number,
            y: number,
            z: number,
            yLift: number,
            out: THREE.Vector3,
          ) => boolean;
        };
      }
    ).__planetBridge;
    const projectSphere = bridge?.projectFlatToScreen;
    // Small screen-space sprite half-width forgiveness so dragging across any visible part of a unit picks it up
    const padPx = 8;
    const hitLeft = left - padPx;
    const hitRight = right + padPx;
    const hitTop = top - padPx;
    const hitBottom = bottom + padPx;

    const isInRect = (pos: THREE.Vector3, height: number): boolean => {
      const checkOffset = (yOff: number): boolean => {
        if (projectSphere) {
          if (!projectSphere(pos.x, pos.y, pos.z, yOff, _projVec)) return false;
        } else {
          _projVec.set(pos.x, pos.y + yOff, pos.z).project(camera);
          if (_projVec.z < -1 || _projVec.z > 1) return false;
        }
        const sx = rect.left + (_projVec.x * 0.5 + 0.5) * rect.width;
        const sy = rect.top + (-_projVec.y * 0.5 + 0.5) * rect.height;
        return sx >= hitLeft && sx <= hitRight && sy >= hitTop && sy <= hitBottom;
      };
      return (
        checkOffset(0.15) ||
        checkOffset(height * 0.45) ||
        checkOffset(height * 0.78) ||
        checkOffset(height * 1.05)
      );
    };

    const knightIds: string[] = [];
    for (const k of knightManager.getOutdoorKnightsForCombat()) {
      if (isInRect(k.position, 2.2)) {
        knightIds.push(k.id);
      }
    }

    const includesGeneral =
      generalSystem.getStatus() === 'alive' &&
      isInRect(generalSystem.getPosition(), 2.6);

    return { knightIds, includesGeneral };
  };

  const getNormalizedDragRect = () => {
    let left = Math.min(dragStartX, dragCurX);
    let right = Math.max(dragStartX, dragCurX);
    let top = Math.min(dragStartY, dragCurY);
    let bottom = Math.max(dragStartY, dragCurY);
    // When holding left-click before dragging far, show a subtle starter selector around the cursor
    if (right - left < 10 && bottom - top < 10) {
      left -= 8;
      right += 8;
      top -= 8;
      bottom += 8;
    }
    return {
      left,
      top,
      right,
      bottom,
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top),
    };
  };

  const emitSelectionBoxNow = () => {
    if (!dragActive) {
      callbacks.onSelectionBoxChange(null);
      return;
    }
    const r = getNormalizedDragRect();
    const matches = findUnitsInScreenRect(r.left, r.top, r.right, r.bottom);
    const matchCount =
      matches.knightIds.length + (matches.includesGeneral ? 1 : 0);
    callbacks.onSelectionBoxChange({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      matchCount,
    });
  };

  const clearDragState = () => {
    if (dragHoldTimer !== null) {
      window.clearTimeout(dragHoldTimer);
      dragHoldTimer = null;
    }
    const wasActive = dragActive;
    dragPending = false;
    dragActive = false;
    if (wasActive) {
      callbacks.onSelectionBoxChange(null);
    }
  };

  let hammerStrikeTimer: number | null = null;
  let axeChopTimer: number | null = null;

  const clearHammerStrikeTimer = () => {
    if (hammerStrikeTimer !== null) {
      window.clearTimeout(hammerStrikeTimer);
      hammerStrikeTimer = null;
    }
  };

  const clearAxeChopTimer = () => {
    if (axeChopTimer !== null) {
      window.clearTimeout(axeChopTimer);
      axeChopTimer = null;
    }
  };

  const isHammerCursorTarget = (hut: HutEntity | null): boolean => {
    const sel = knightManager.getSelectedKnight();
    return Boolean(hut && hut.stage === 0 && sel && sel.role === 'knight');
  };

  const isAxeCursorTarget = (
    tree: { woodRemaining: number } | null,
  ): boolean => {
    const sel = knightManager.getSelectedKnight();
    return Boolean(tree && tree.woodRemaining > 0 && sel && sel.role === 'knight');
  };

  const triggerHammerStrikeCursor = (hutId: string) => {
    clearHammerStrikeTimer();
    clearAxeChopTimer();
    pointerBuildingId = hutId;
    canvas.style.cursor = HAMMER_STRIKE_CURSOR;
    hammerStrikeTimer = window.setTimeout(() => {
      hammerStrikeTimer = null;
      if (disposed) return;
      const hovered = pointerBuildingId
        ? hutSystem.getHutById(pointerBuildingId)
        : null;
      if (pointerBuildingId === hutId && isHammerCursorTarget(hovered)) {
        canvas.style.cursor = HAMMER_CURSOR;
      } else if (canvas.style.cursor === HAMMER_STRIKE_CURSOR) {
        canvas.style.cursor = 'default';
      }
    }, 200);
  };

  const triggerAxeChopCursor = (treeId: string) => {
    clearAxeChopTimer();
    clearHammerStrikeTimer();
    pointerTreeId = treeId;
    canvas.style.cursor = AXE_CHOP_CURSOR;
    axeChopTimer = window.setTimeout(() => {
      axeChopTimer = null;
      if (disposed) return;
      const hovered = pointerTreeId
        ? woodSystem.getTreeById(pointerTreeId)
        : null;
      if (pointerTreeId === treeId && isAxeCursorTarget(hovered)) {
        canvas.style.cursor = AXE_CURSOR;
      } else if (canvas.style.cursor === AXE_CHOP_CURSOR) {
        canvas.style.cursor = 'default';
      }
    }, 220);
  };

  const activateDragSelect = () => {
    if (!dragPending || dragActive) return;
    if (dragHoldTimer !== null) {
      window.clearTimeout(dragHoldTimer);
      dragHoldTimer = null;
    }
    clearHammerStrikeTimer();
    clearAxeChopTimer();
    dragActive = true;
    hoveredHutId = null;
    inspectedHutId = null;
    inspectedMonumentId = null;
    worshipSystem.focussedMonumentId(null);
    pointerBuildingId = null;
    pointerTreeId = null;
    hoveredWood = null;
    inspectedWood = null;
    hoverCardPinned = false;
    callbacks.onHoveredHutChange(null);
    callbacks.onHoveredWoodChange(null);
    generalSystem.setHovered(false);
    generalSystem.setHoveredEnemy(null);
    knightManager.setHoveredKnight(null);
    canvas.style.cursor = 'crosshair';
    emitSelectionBoxNow();
  };

  const handleSingleLeftClick = (
    clientX: number,
    clientY: number,
    shiftKey: boolean,
    ctrlKey = false,
    altKey = false,
  ) => {
    updateNdc(clientX, clientY);
    _raycaster.setFromCamera(_ndc, camera);
    warpRayToSphere(_raycaster.ray);

    // LEFT-CLICK on the General -> Selects the General (Shift+Click keeps Knights selected too)
    const genHits = _raycaster.intersectObjects(
      generalSystem.getClickableTargets(),
      false,
    );
    if (genHits.length > 0) {
      if (!shiftKey) {
        knightManager.selectKnight(null);
      }
      activeSelectedHutId = null;
      hutSystem.setSelectedHutId(null);
      generalSystem.setSelected(true);
      sfx.playGeneralSelect();
      syncHudNow();
      return;
    }

    // LEFT-CLICK on a Knight -> Selects that Knight (Shift+Click for multi-select)
    const knightHits = _raycaster.intersectObjects(
      knightManager.getClickableTargets(),
      false,
    );
    if (knightHits.length > 0) {
      const k = knightManager.getKnightByObject(knightHits[0].object);
      if (k) {
        // Selecting a Knight dismisses any open Spell Panel/active spell and switches to the Build Panel
        generalSystem.selectSpell(null);
        generalSystem.setSelectedEnemy(null);
        if (!shiftKey) {
          generalSystem.setSelected(false);
        }
        activeSelectedHutId = null;
        hutSystem.setSelectedHutId(null);
        knightManager.selectKnight(k.id, shiftKey);
        sfx.playKnightSelect();
        syncHudNow();
      }
      return;
    }

    const selectedKnight = knightManager.getSelectedKnight();
    const generalSelected = generalSystem.isSelected();

    // LEFT-CLICK on an Enemy (Rival General or Rival Knight):
    // - If Team 1 Knight(s) are selected -> order Knights to attack!
    // - Otherwise -> select that rival unit so their Team glow (Red / Yellow / Green) shines!
    const enemyHits = _raycaster.intersectObjects(
      generalSystem.getEnemyClickableTargets(),
      false,
    );
    if (enemyHits.length > 0) {
      const enemy = generalSystem.getEnemyByObject(enemyHits[0].object);
      if (enemy) {
        if (selectedKnight) {
          if (generalSystem.isTeamAllied(enemy.team)) {
            callbacks.onNotice(
              'Cannot attack an allied tribe! Toggle their alliance in the diplomacy bar first.',
            );
          } else if (
            knightManager.commandSelectedAttackEnemy(
              enemy.id,
              ctrlKey,
              enemy.position,
              callbacks.onNotice,
            )
          ) {
            sfx.playKnightAffirm();
            syncHudNow();
            return;
          } else {
            return;
          }
        }
        activeSelectedHutId = null;
        hutSystem.setSelectedHutId(null);
        generalSystem.setSelected(false);
        generalSystem.setSelectedEnemy(enemy.id);
        if (enemy.isGeneral) {
          sfx.playGeneralSelect();
        } else {
          sfx.playSelect();
        }
        syncHudNow();
        return;
      }
    }

    // LEFT-CLICK on a Wildman when Knights are selected -> Send Knights to fight with fists!
    if (selectedKnight) {
      const wildmanHits = _raycaster.intersectObjects(
        generalSystem.getWildmanClickableTargets(),
        false,
      );
      if (wildmanHits.length > 0) {
        const wildman = generalSystem.getWildmanByObject(wildmanHits[0].object);
        if (wildman) {
          if (
            knightManager.commandSelectedAttackWildman(
              wildman.id,
              ctrlKey,
              wildman.position,
              callbacks.onNotice,
            )
          ) {
            sfx.playKnightAffirm();
            syncHudNow();
          }
          return;
        }
      }
    }

    // LEFT-CLICK on a Hut / Fence / Gate
    const hutHits = _raycaster.intersectObjects(
      hutSystem.getClickableTargets(),
      false,
    );
    if (hutHits.length > 0) {
      const hut = hutSystem.getHutByObject(hutHits[0].object);
      if (hut) {
        if (selectedKnight) {
          if (hut.team !== 1) {
            if (generalSystem.isTeamAllied(hut.team)) {
              callbacks.onNotice(
                'That structure belongs to an allied tribe! Toggle their alliance in the diplomacy bar to attack.',
              );
              if (!ctrlKey) {
                generalSystem.setSelected(false);
                knightManager.selectKnight(null);
                activeSelectedHutId = hut.id;
                hutSystem.setSelectedHutId(hut.id);
                sfx.playSelect();
                syncHudNow();
              }
            } else if (
              knightManager.commandSelectedAttackBuilding(
                hut.id,
                ctrlKey,
                callbacks.onNotice,
              )
            ) {
              sfx.playKnightAffirm();
              syncHudNow();
            } else if (!ctrlKey) {
              generalSystem.setSelected(false);
              knightManager.selectKnight(null);
              activeSelectedHutId = hut.id;
              hutSystem.setSelectedHutId(hut.id);
              sfx.playSelect();
              syncHudNow();
            }
          } else if (hut.kind === 'gate' && hut.stage > 0) {
            const opened = hutSystem.toggleGateOpen(hut.id);
            sfx.playSelect();
            callbacks.onNotice(opened ? 'Gate opened.' : 'Gate closed.');
            syncHudNow();
          } else if (hut.kind === 'fence' && hut.stage > 0) {
            generalSystem.setSelected(false);
            knightManager.selectKnight(null);
            activeSelectedHutId = hut.id;
            hutSystem.setSelectedHutId(hut.id);
            sfx.playSelect();
            syncHudNow();
          } else {
            const interacted = knightManager.commandSelectedInteractHut(
              hut,
              false,
              ctrlKey,
              callbacks.onNotice,
            );
            if (interacted) {
              if (hut.stage === 0) {
                triggerHammerStrikeCursor(hut.id);
              }
              sfx.playKnightAffirm();
              syncHudNow();
            } else if (hut.stage === 0 && selectedKnight.role !== 'knight') {
              callbacks.onNotice(
                'Warriors and Firewarriors cannot construct buildings — assign a Brave.',
              );
            } else if (!ctrlKey) {
              activeSelectedHutId = hut.id;
              hutSystem.setSelectedHutId(hut.id);
              sfx.playSelect();
              syncHudNow();
            }
          }
        } else if (generalSelected) {
          if (hut.stage === 0) {
            callbacks.onNotice(
              'The Water Shaman will not perform menial tasks — send a Brave to gather wood and build.',
            );
          } else if (hut.team === 1 && hut.kind === 'guard_tower') {
            if (hut.garrisonRole === 'general') {
              activeSelectedHutId = hut.id;
              hutSystem.setSelectedHutId(hut.id);
              sfx.playSelect();
              callbacks.onNotice(
                'Water Shaman is already inside this Guard Tower (+Spell Range). Click ground or Eject to leave.',
              );
              syncHudNow();
            } else if (hut.occupantIds.length >= 1) {
              callbacks.onNotice(
                'Guard Tower is already occupied — eject the follower inside first before sending the Water Shaman in.',
              );
            } else {
              const ordered = generalSystem.commandEnterGuardTower({
                id: hut.id,
                kind: 'guard_tower',
                position: hut.position,
                doorPosition: hut.doorPosition,
              });
              if (ordered) {
                sfx.playGeneralAffirm();
                callbacks.onNotice(
                  'Water Shaman heading into Guard Tower for extended spell range.',
                );
                syncHudNow();
              }
            }
          } else if (hut.team === 1 && hut.kind === 'hut' && hut.stage > 0) {
            const alreadyInside =
              hut.garrisonRole === 'general' ||
              hut.occupantIds.includes(GENERAL_GARRISON_ID);
            if (alreadyInside) {
              activeSelectedHutId = hut.id;
              hutSystem.setSelectedHutId(hut.id);
              sfx.playSelect();
              callbacks.onNotice(
                'Water Shaman is garrisoned safely inside this Hut. Cast spells from cover, or click ground / Eject to leave.',
              );
              syncHudNow();
            } else if (
              hut.occupantIds.length >= HUT_MAX_OCCUPANTS_BY_LEVEL[hut.stage]
            ) {
              callbacks.onNotice(
                'Hut is at maximum occupancy — eject a follower first before garrisoning the Water Shaman.',
              );
            } else {
              const ordered = generalSystem.commandEnterGuardTower({
                id: hut.id,
                kind: 'hut',
                position: hut.position,
                doorPosition: hut.doorPosition,
              });
              if (ordered) {
                sfx.playGeneralAffirm();
                callbacks.onNotice(
                  'Water Shaman heading into Hut to cast spells safely from cover.',
                );
                syncHudNow();
              }
            }
          } else if (hut.kind === 'gate') {
            const opened = hutSystem.toggleGateOpen(hut.id);
            sfx.playSelect();
            callbacks.onNotice(opened ? 'Gate opened.' : 'Gate closed.');
            syncHudNow();
          } else {
            generalSystem.setSelected(false);
            activeSelectedHutId = hut.id;
            hutSystem.setSelectedHutId(hut.id);
            sfx.playSelect();
            syncHudNow();
          }
        } else {
          const hasGarrisonedGeneral =
            hut.team === 1 &&
            (hut.kind === 'guard_tower' || hut.kind === 'hut') &&
            (hut.garrisonRole === 'general' ||
              hut.occupantIds.includes(GENERAL_GARRISON_ID));
          if (hasGarrisonedGeneral) {
            generalSystem.setSelected(true);
          }
          activeSelectedHutId = hut.id;
          hutSystem.setSelectedHutId(hut.id);
          if (hasGarrisonedGeneral) {
            sfx.playGeneralSelect();
          } else {
            sfx.playSelect();
          }
          syncHudNow();
        }
      }
      return;
    }

    // LEFT-CLICK on Trees / Wood Piles
    const woodHits = _raycaster.intersectObjects(
      woodSystem.getClickableTargets(),
      false,
    );
    if (woodHits.length > 0) {
      if (selectedKnight) {
        const tree = woodSystem.getTreeByObject(woodHits[0].object);
        if (tree) {
          if (
            knightManager.commandSelectedGatherTree(
              tree,
              ctrlKey,
              callbacks.onNotice,
            )
          ) {
            woodSystem.markTreeAxeOrder(tree.id);
            triggerAxeChopCursor(tree.id);
            sfx.playKnightAffirm();
            syncHudNow();
          } else if (selectedKnight.role !== 'knight') {
            callbacks.onNotice(
              'Warriors and Firewarriors cannot chop wood — assign a Brave.',
            );
          }
          return;
        }
        const pile = woodSystem.getWoodPileByObject(woodHits[0].object);
        if (pile) {
          if (
            knightManager.commandSelectedGatherPile(
              pile,
              ctrlKey,
              callbacks.onNotice,
            )
          ) {
            sfx.playKnightAffirm();
            syncHudNow();
          } else if (selectedKnight.role !== 'knight') {
            callbacks.onNotice(
              'Warriors and Firewarriors cannot haul wood — assign a Brave.',
            );
          }
          return;
        }
      } else if (generalSelected) {
        callbacks.onNotice(
          'The Water Shaman does not chop wood or perform menial tasks — they channel magic and spells.',
        );
        return;
      }
    }

    // LEFT-CLICK on walkable plane -> Moves (or Attack-Moves when [A] armed) selected General and/or Knight(s) together!
    if (generalSelected || selectedKnight) {
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      if (groundHit && groundHit.walkable) {
        const useAttackMove = attackMoveArmed;
        attackMoveArmed = false;
        let generalMoved = false;
        let knightMoved = false;
        if (generalSelected) {
          if (ctrlKey && altKey && !useAttackMove) {
            const patrolResult = generalSystem.queueCirclePatrolArea(_hitPoint);
            if (patrolResult === 'added') {
              generalMoved = true;
              callbacks.onNotice('Shaman patrol area added. Ctrl+Alt+click up to 6 areas.');
            } else if (patrolResult === 'full') {
              callbacks.onNotice('Shaman patrol route is full (6 areas).');
            } else {
              callbacks.onNotice('That patrol area is unreachable. Choose walkable ground.');
            }
          } else if (generalSystem.commandMoveTo(_hitPoint)) {
            generalMoved = true;
          }
        }
        if (selectedKnight) {
          if (useAttackMove) {
            if (
              knightManager.commandAttackMoveSelectedTo(
                _hitPoint,
                ctrlKey,
                callbacks.onNotice,
              )
            ) {
              knightMoved = true;
            }
          } else if (
            knightManager.commandMoveSelectedTo(
              _hitPoint,
              ctrlKey,
              callbacks.onNotice,
            )
          ) {
            knightMoved = true;
          }
        }
        if (generalMoved || knightMoved) {
          if (generalMoved) {
            sfx.playGeneralAffirm();
          } else {
            sfx.playKnightAffirm();
          }
          syncHudNow();
        }
      }
      return;
    }

    // Clicking empty ground when a Hut/Fence/Gate or Rival unit was selected deselects it
    if (activeSelectedHutId || generalSystem.getSelectedEnemyId()) {
      activeSelectedHutId = null;
      hutSystem.setSelectedHutId(null);
      generalSystem.setSelectedEnemy(null);
      syncHudNow();
    }
  };

  let lastHoverCheck = 0;
  const onPointerMove = (e: PointerEvent) => {
    if (dragPending) {
      dragCurX = e.clientX;
      dragCurY = e.clientY;
      if (
        !dragActive &&
        Math.hypot(dragCurX - dragStartX, dragCurY - dragStartY) >= 5
      ) {
        activateDragSelect();
      }
      if (dragActive) {
        emitSelectionBoxNow();
        return;
      }
    }

    const now = performance.now();
    if (now - lastHoverCheck < 35) return;
    lastHoverCheck = now;

    updateNdc(e.clientX, e.clientY);
    _raycaster.setFromCamera(_ndc, camera);
    warpRayToSphere(_raycaster.ray);

    // 1. Placement ghost preview when placing a 3x3 Hut, Fence, or Gate
    if (hutSystem.isPlacementMode()) {
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      if (placementDragActive && groundHit) {
        if (Math.hypot(e.clientX - placementDragStartX, e.clientY - placementDragStartY) >= 12) {
          placementDragMoved = true;
        }
        const dragRes = hutSystem.updatePlacementDrag(_hitPoint);
        canvas.style.cursor = dragRes.validSlots > 0 ? 'cell' : 'not-allowed';
      } else {
        const valid = hutSystem.updatePlacementPreview(
          groundHit ? _hitPoint : null,
        );
        canvas.style.cursor = valid ? 'cell' : 'not-allowed';
      }
      hoveredHutId = null;
      pointerBuildingId = null;
      const blocker = hutSystem.getPlacementBlocker();
      hutSystem.setHoveredHutId(blocker?.id ?? null);
      woodSystem.setHoveredTreeId(null);
      generalSystem.setHovered(false);
      generalSystem.setHoveredEnemy(null);
      knightManager.setHoveredKnight(null);
      return;
    }

    // 2. Active Spell targeting reticle inside/outside the General's mystical force boundary
    // Free-aim strictly at terrain coordinates (no auto-lock or snapping to map units/buildings)
    const activeSpell = generalSystem.getActiveSpell();
    if (activeSpell) {
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      const inRange = generalSystem.updateSpellCursor(
        groundHit ? _hitPoint : null,
        false,
      );
      canvas.style.cursor = inRange ? 'crosshair' : 'pointer';
      hoveredHutId = null;
      pointerBuildingId = null;
      hutSystem.setHoveredHutId(null);
      woodSystem.setHoveredTreeId(null);
      return;
    }

    // 3. Hovering the General
    const genHits = _raycaster.intersectObjects(
      generalSystem.getClickableTargets(),
      false,
    );
    if (genHits.length > 0) {
      generalSystem.setHovered(true);
      knightManager.setHoveredKnight(null);
      pointerBuildingId = null;
      hutSystem.setHoveredHutId(null);
      woodSystem.setHoveredTreeId(null);
      if (!hoverCardPinned && hoveredHutId !== null) {
        hoveredHutId = null;
        if (!inspectedHutId) {
          callbacks.onHoveredHutChange(null);
        }
      }
      canvas.style.cursor = 'pointer';
      return;
    }
    generalSystem.setHovered(false);

    // 4. Hovering a Building: Huts & Training Huts only show info on Right-Click (never on hover)
    const hutHits = _raycaster.intersectObjects(
      hutSystem.getClickableTargets(),
      false,
    );
    if (hutHits.length > 0) {
      const hut = hutSystem.getHutByObject(hutHits[0].object);
      pointerBuildingId = hut ? hut.id : null;
      hutSystem.setHoveredHutId(hut ? hut.id : null);
      woodSystem.setHoveredTreeId(null);
      knightManager.setHoveredKnight(null);
      if (isHammerCursorTarget(hut)) {
        canvas.style.cursor =
          hammerStrikeTimer !== null ? HAMMER_STRIKE_CURSOR : HAMMER_CURSOR;
      } else {
        clearHammerStrikeTimer();
        canvas.style.cursor = 'pointer';
      }
      if (hut && !isRightClickInspectHut(hut.kind) && !inspectedHutId) {
        hoveredHutId = hut.id;
        const pop = knightManager.getTotalPopulation();
        callbacks.onHoveredHutChange(
          enrichHutHoverSnapshot(
            hutSystem.getHoveredHutSnapshot(
              hoveredHutId,
              camera,
              canvas.clientWidth || window.innerWidth,
              canvas.clientHeight || window.innerHeight,
              pop,
            ),
          ),
        );
      } else if (!hoverCardPinned && hoveredHutId !== null) {
        hoveredHutId = null;
        if (!inspectedHutId) {
          callbacks.onHoveredHutChange(null);
        }
      }
      return;
    }

    pointerBuildingId = null;
    hutSystem.setHoveredHutId(null);
    if (!hoverCardPinned && hoveredHutId !== null) {
      hoveredHutId = null;
      if (!inspectedHutId) {
        callbacks.onHoveredHutChange(null);
      }
    }

    // 5. Hovering a Knight
    const knightHits = _raycaster.intersectObjects(
      knightManager.getClickableTargets(),
      false,
    );
    if (knightHits.length > 0) {
      const k = knightManager.getKnightByObject(knightHits[0].object);
      knightManager.setHoveredKnight(k ? k.id : null);
      generalSystem.setHoveredEnemy(null);
      canvas.style.cursor = 'pointer';
      return;
    }
    knightManager.setHoveredKnight(null);

    // 5b. Hovering an Enemy (Rival General or Rival Knight) or Wildman
    const enemyHoverHits = _raycaster.intersectObjects(
      generalSystem.getEnemyClickableTargets(),
      false,
    );
    if (enemyHoverHits.length > 0) {
      const enemy = generalSystem.getEnemyByObject(enemyHoverHits[0].object);
      generalSystem.setHoveredEnemy(enemy ? enemy.id : null);
      canvas.style.cursor = knightManager.getSelectedKnight()
        ? 'crosshair'
        : 'pointer';
      return;
    }
    generalSystem.setHoveredEnemy(null);

    if (knightManager.getSelectedKnight()) {
      const wildmanHits = _raycaster.intersectObjects(
        generalSystem.getWildmanClickableTargets(),
        false,
      );
      if (wildmanHits.length > 0) {
        canvas.style.cursor = 'crosshair';
        return;
      }
    }

    // 6. Hovering Trees / Cut Stumps / Wood Piles
    // Trees show Axe cursor on hover for Knights, but their info menu only opens on Right-Click.
    const woodHoverHits = _raycaster.intersectObjects(
      woodSystem.getHoverableTargets(),
      false,
    );
    if (woodHoverHits.length > 0) {
      const hitObj = woodHoverHits[0].object;
      const tree = woodSystem.getTreeByObject(hitObj);
      const pile = tree ? null : woodSystem.getWoodPileByObject(hitObj);
      if (tree) {
        pointerTreeId = tree.id;
        woodSystem.setHoveredTreeId(tree.id);
        if (hoveredWood !== null) {
          hoveredWood = null;
          if (!inspectedWood) {
            callbacks.onHoveredWoodChange(null);
          }
        }
        if (isAxeCursorTarget(tree)) {
          canvas.style.cursor =
            axeChopTimer !== null ? AXE_CHOP_CURSOR : AXE_CURSOR;
        } else {
          clearAxeChopTimer();
          canvas.style.cursor = 'default';
        }
        return;
      }
      pointerTreeId = null;
      woodSystem.setHoveredTreeId(null);
      if (pile) {
        clearAxeChopTimer();
        canvas.style.cursor = knightManager.getSelectedKnight()
          ? 'pointer'
          : 'default';
        if (!inspectedWood) {
          hoveredWood = { kind: 'pile', id: pile.id };
          callbacks.onHoveredWoodChange(
            woodSystem.getHoveredWoodSnapshot(
              hoveredWood.kind,
              hoveredWood.id,
              camera,
              canvas.clientWidth || window.innerWidth,
              canvas.clientHeight || window.innerHeight,
            ),
          );
        }
        return;
      }
    }

    pointerTreeId = null;
    woodSystem.setHoveredTreeId(null);
    if (hoveredWood !== null) {
      hoveredWood = null;
      if (!inspectedWood) {
        callbacks.onHoveredWoodChange(null);
      }
    }

    // 7. Hovering Ground with a selected unit
    if (knightManager.getSelectedKnight() || generalSystem.isSelected()) {
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      canvas.style.cursor =
        groundHit && groundHit.walkable ? 'crosshair' : 'default';
    } else {
      canvas.style.cursor = 'default';
    }
  };

  const onWindowPointerMove = (e: PointerEvent) => {
    if (placementDragActive && hutSystem.isPlacementMode()) {
      updateNdc(e.clientX, e.clientY);
      _raycaster.setFromCamera(_ndc, camera);
      warpRayToSphere(_raycaster.ray);
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      if (groundHit) {
        if (Math.hypot(e.clientX - placementDragStartX, e.clientY - placementDragStartY) >= 12) {
          placementDragMoved = true;
        }
        const dragRes = hutSystem.updatePlacementDrag(_hitPoint);
        canvas.style.cursor = dragRes.validSlots > 0 ? 'cell' : 'not-allowed';
      }
      return;
    }
    if (!dragPending) return;
    dragCurX = e.clientX;
    dragCurY = e.clientY;
    if (
      !dragActive &&
      Math.hypot(dragCurX - dragStartX, dragCurY - dragStartY) >= 5
    ) {
      activateDragSelect();
    }
    if (dragActive) {
      emitSelectionBoxNow();
    }
  };

  const onWindowPointerUp = (e: PointerEvent) => {
    if (e.button === 0 && placementDragActive) {
      const wasDragged = placementDragMoved;
      placementDragActive = false;
      placementDragMoved = false;
      const keepPlacing = e.ctrlKey || ctrlKeyHeld;

      if (wasDragged && hutSystem.isPlacementMode()) {
        const commitRes = hutSystem.commitPlacementDrag(keepPlacing);
        const placedEntities = commitRes.entities;
        if (placedEntities.length > 0) {
          sfx.playBuildingPlace();
          if (keepPlacing) {
            placedWhileCtrlHeld = true;
            canvas.style.cursor = 'cell';
          } else {
            placedWhileCtrlHeld = false;
            emitPlacement();
            canvas.style.cursor = 'default';
          }
          placedEntities.forEach((entity, idx) => {
            dispatchKnightsForPlacedEntity(entity, idx > 0 || placedWhileCtrlHeld, keepPlacing, true);
          });
          callbacks.onNotice(
            `Placed ${placedEntities.length} building plan${placedEntities.length > 1 ? 's' : ''} in a row — Braves dispatched to build!`,
          );
          syncHudNow();
        } else {
          callbacks.onNotice(
            'No valid flat spots along that drag line — drag over clear dry ground.',
          );
        }
        return;
      }

      // Single click inside placement mode: cancel drag preview and place a single plan
      hutSystem.cancelPlacementDrag();
      if (hutSystem.isPlacementMode()) {
        updateNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_ndc, camera);
        warpRayToSphere(_raycaster.ray);
        const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
        if (!groundHit) return;
        const isChainedPlan = keepPlacing && placedWhileCtrlHeld;
        const placed = hutSystem.tryPlaceHutAt(_hitPoint, keepPlacing);
        if (placed.entity) {
          sfx.playBuildingPlace();
          if (keepPlacing) {
            placedWhileCtrlHeld = true;
            canvas.style.cursor = 'cell';
          } else {
            placedWhileCtrlHeld = false;
            emitPlacement();
            canvas.style.cursor = 'default';
          }
          dispatchKnightsForPlacedEntity(placed.entity, isChainedPlan, keepPlacing);
          syncHudNow();
        } else if (placed.reason === 'radius') {
          callbacks.onNotice(
            'Outside build territory — place closer to the Water Shaman Spawn Point, a built Hut, or a built Guard Tower.',
          );
        } else if (placed.reason === 'scorched') {
          callbacks.onNotice(
            'Land is scorched by lava — wait for it to cool and heal before building.',
          );
        } else if (placed.reason === 'slope') {
          const footprintText =
            hutSystem.getPlacementKind() === 'firewarrior_hut' ? '4×4' : '3×3';
          callbacks.onNotice(
            `Need a flat, dry ${footprintText} space — this spot is too steep or underwater.`,
          );
        } else if (placed.reason === 'spawn') {
          callbacks.onNotice(
            'Too close to a spawn circle — build a little farther away from it.',
          );
        } else if (placed.reason === 'structure') {
          const b = placed.blocker;
          const kindLabel = b
            ? b.kind === 'guard_tower'
              ? 'Guard Tower'
              : b.kind === 'warrior_hut'
                ? 'Warrior Hut'
                : b.kind === 'firewarrior_hut'
                  ? 'Firewarrior Hut'
                  : b.kind === 'fence'
                    ? 'Fence'
                    : b.kind === 'gate'
                      ? 'Gate'
                      : 'Hut'
            : 'building';
          const teamLabel = b && b.team !== 1 ? ` (Team ${b.team})` : '';
          const distText = b ? ` — only ${b.dist.toFixed(1)} away` : '';
          callbacks.onNotice(
            `Too close to another building${teamLabel} (${kindLabel}${distText}) — leave more space between structures.`,
          );
        } else if (placed.reason === 'tree') {
          callbacks.onNotice(
            'Too close to trees — you need a clear space away from them.',
          );
        } else {
          const footprintText =
            hutSystem.getPlacementKind() === 'firewarrior_hut' ? '4×4' : '3×3';
          callbacks.onNotice(
            `Need a clear, flat ${footprintText} space away from trees, other structures, and the center circle.`,
          );
        }
      }
      return;
    }

    if (e.button !== 0 || !dragPending) return;
    dragCurX = e.clientX;
    dragCurY = e.clientY;
    const wasDragActive = dragActive;
    const shiftKey = dragShiftKey;
    const ctrlKey = e.ctrlKey || dragCtrlKey || ctrlKeyHeld;
    const altKey = e.altKey || dragAltKey;
    const moveDist = Math.hypot(dragCurX - dragStartX, dragCurY - dragStartY);
    const rect = getNormalizedDragRect();

    clearDragState();
    canvas.style.cursor = 'default';

    if (wasDragActive) {
      const { knightIds, includesGeneral } = findUnitsInScreenRect(
        rect.left,
        rect.top,
        rect.right,
        rect.bottom,
      );
      const totalMatched = knightIds.length + (includesGeneral ? 1 : 0);

      if (totalMatched > 0) {
        activeSelectedHutId = null;
        hutSystem.setSelectedHutId(null);
        if (knightIds.length > 0) {
          generalSystem.selectSpell(null);
        }
        if (shiftKey) {
          knightManager.selectKnightsByIds(knightIds, true);
          if (includesGeneral) generalSystem.setSelected(true);
        } else {
          knightManager.selectKnightsByIds(knightIds, false);
          generalSystem.setSelected(includesGeneral);
        }
        if (includesGeneral) {
          sfx.playGeneralSelect();
        } else {
          sfx.playKnightSelect();
        }
        syncHudNow();
      } else if (moveDist < 6) {
        // User held briefly without moving far -> treat as normal left-click
        handleSingleLeftClick(e.clientX, e.clientY, shiftKey, ctrlKey, altKey);
      } else if (!shiftKey) {
        // Dragged an empty marquee box -> deselect everything and hide menus
        clearAllSelections();
        sfx.playDeselect();
        syncHudNow();
      }
      return;
    }

    handleSingleLeftClick(e.clientX, e.clientY, shiftKey, ctrlKey, altKey);
  };

  const onWindowBlur = () => {
    clearDragState();
    if (placementDragActive) {
      placementDragActive = false;
      placementDragMoved = false;
      hutSystem.cancelPlacementDrag();
    }
    attackMoveArmed = false;
    ctrlKeyHeld = false;
    placedWhileCtrlHeld = false;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    if (generalSystem.isGameOver()) return;

    updateNdc(e.clientX, e.clientY);
    _raycaster.setFromCamera(_ndc, camera);
    warpRayToSphere(_raycaster.ray);

    // RIGHT-CLICK: Cancel drag -> cancel placement -> cancel attack-move -> cancel active spell -> inspect Hut / Training Hut -> deselect everything
    if (e.button === 2) {
      if (placementDragActive) {
        placementDragActive = false;
        placementDragMoved = false;
        hutSystem.cancelPlacementDrag();
      }
      if (dragPending || dragActive) {
        clearDragState();
        canvas.style.cursor = 'default';
        return;
      }

      if (attackMoveArmed) {
        attackMoveArmed = false;
        sfx.playDeselect();
        canvas.style.cursor = 'default';
        return;
      }

      if (hutSystem.isPlacementMode()) {
        placedWhileCtrlHeld = false;
        hutSystem.setPlacementMode(null);
        emitPlacement();
        sfx.playDeselect();
        canvas.style.cursor = 'default';
        syncHudNow();
        return;
      }

      if (generalSystem.getActiveSpell()) {
        generalSystem.selectSpell(null);
        sfx.playDeselect();
        canvas.style.cursor = 'default';
        syncHudNow();
        return;
      }

      // Right-clicking a prayer monument starts/stops worship and opens its Query Panel.
      const rightClickMonumentHits = _raycaster.intersectObjects(
        worshipSystem.getClickableTargets(),
        false,
      );
      if (rightClickMonumentHits.length > 0) {
        const hitMonument = worshipSystem.getMonumentByObject(
          rightClickMonumentHits[0].object,
        );
        if (hitMonument) {
          if (hitMonument.requiresShaman && !isShamanCommander) {
            callbacks.onNotice('Only a Shaman can unlock this monument.');
            return;
          }
          const wasPraying = hitMonument.praying;
          if (worshipSystem.startPraying(hitMonument.id)) {
            inspectedMonumentId = hitMonument.id;
            worshipSystem.focussedMonumentId(inspectedMonumentId);
            inspectedHutId = null;
            inspectedWood = null;
            sfx.playSelect();
            callbacks.onNotice(
              wasPraying
                ? `You stop praying at the ${hitMonument.label}.`
                : `Your followers are praying at the ${hitMonument.label}.`,
            );
            syncHudNow();
          }
          return;
        }
      }

      // Right-clicking a Hut, Training Hut, or Guard Tower toggles its floating info popup card
      const rightClickHutHits = _raycaster.intersectObjects(
        hutSystem.getClickableTargets(),
        false,
      );
      if (rightClickHutHits.length > 0) {
        const hitHut = hutSystem.getHutByObject(rightClickHutHits[0].object);
        if (hitHut && isRightClickInspectHut(hitHut.kind)) {
          const closing = inspectedHutId === hitHut.id;
          inspectedHutId = closing ? null : hitHut.id;
          inspectedWood = null;
          inspectedMonumentId = null;
          worshipSystem.focussedMonumentId(null);
          hoveredHutId = null;
          if (closing) {
            sfx.playDeselect();
          } else {
            sfx.playSelect();
          }
          syncHudNow();
          return;
        }
      }

      // Right-clicking a Tree toggles its floating info popup card
      const rightClickWoodHits = _raycaster.intersectObjects(
        woodSystem.getHoverableTargets(),
        false,
      );
      if (rightClickWoodHits.length > 0) {
        const hitTree = woodSystem.getTreeByObject(rightClickWoodHits[0].object);
        if (hitTree) {
          const closing =
            inspectedWood?.kind === 'tree' && inspectedWood.id === hitTree.id;
          inspectedWood = closing ? null : { kind: 'tree', id: hitTree.id };
          inspectedHutId = null;
          inspectedMonumentId = null;
          worshipSystem.focussedMonumentId(null);
          hoveredWood = null;
          if (closing) {
            sfx.playDeselect();
          } else {
            sfx.playSelect();
          }
          syncHudNow();
          return;
        }
      }

      const hadSelection =
        generalSystem.isSelected() ||
        generalSystem.getSelectedEnemyId() !== null ||
        knightManager.getSelectedCount() > 0 ||
        activeSelectedHutId !== null ||
        inspectedHutId !== null ||
        inspectedMonumentId !== null ||
        inspectedWood !== null;
      if (hadSelection) {
        clearAllSelections();
        sfx.playDeselect();
        canvas.style.cursor = 'default';
        syncHudNow();
      }
      return;
    }

    // Any left-click on the canvas dismisses right-clicked Building, Tree, or Monument info popups
    if (inspectedHutId !== null) {
      inspectedHutId = null;
      callbacks.onHoveredHutChange(null);
    }
    if (inspectedMonumentId !== null) {
      inspectedMonumentId = null;
      worshipSystem.focussedMonumentId(null);
      syncHudNow();
    }
    if (inspectedWood !== null) {
      inspectedWood = null;
      callbacks.onHoveredWoodChange(null);
    }

    // Spectator mode is strictly read-only: allow camera pan/zoom/minimap/right-click inspect, no commands
    if (isSpectator) {
      return;
    }

    // LEFT-CLICK in Building Placement mode: supports single-click OR click-and-drag row placement!
    if (hutSystem.isPlacementMode()) {
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      if (!groundHit) return;
      placementDragActive = true;
      placementDragMoved = false;
      placementDragStartX = e.clientX;
      placementDragStartY = e.clientY;
      hutSystem.beginPlacementDrag(_hitPoint);
      return;
    }

    // LEFT-CLICK when a Spell is selected from the Spells Panel
    // Free-aim strictly at exact ground coordinates with no unit/building auto-lock
    const activeSpell = generalSystem.getActiveSpell();
    if (activeSpell) {
      const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
      if (!groundHit) return;

      // For Ghost Army: clicking a General, Firewarrior, Warrior, or Knight mimics that unit!
      let ghostArmyTargetKind: GhostUnitKind = 'knight';
      if (activeSpell === 'ghost_army') {
        const genSpellHits = _raycaster.intersectObjects(
          generalSystem.getClickableTargets(),
          false,
        );
        if (genSpellHits.length > 0) {
          ghostArmyTargetKind = 'general';
        } else {
          const friendlyHits = _raycaster.intersectObjects(
            knightManager.getClickableTargets(),
            false,
          );
          if (friendlyHits.length > 0) {
            const clickedUnit = knightManager.getKnightByObject(
              friendlyHits[0].object,
            );
            if (clickedUnit) {
              ghostArmyTargetKind = clickedUnit.ghostGeneral
                ? 'general'
                : clickedUnit.role;
            }
          } else {
            const enemyHits = _raycaster.intersectObjects(
              generalSystem.getEnemyClickableTargets(),
              false,
            );
            if (enemyHits.length > 0) {
              const clickedEnemy = generalSystem.getEnemyByObject(
                enemyHits[0].object,
              );
              if (clickedEnemy) {
                ghostArmyTargetKind = clickedEnemy.isGeneral
                  ? 'general'
                  : (clickedEnemy.role ?? 'knight');
              }
            }
          }
        }
      }

      const res = generalSystem.tryCastActiveSpellAt(
        _hitPoint,
        {
          onConvertWildman: (wx, wz) => {
            if (knightManager.getTotalPopulation() < MAX_TRIBE_POPULATION) {
              knightManager.spawnKnightAt(wx, wz, null);
            }
          },
          onBlastArea: (bx, bz, radius) => {
            woodSystem.blastTreesInRadius(bx, bz, radius);
          },
          onLightningBuildings: (bx, bz, radius) => {
            const resB = hutSystem.igniteBuildingsInRadius(bx, bz, radius);
            for (const destroyed of resB.destroyed) {
              releaseDestroyedOccupants(
                destroyed.ejectedIds,
                destroyed.doorPos,
              );
            }
            for (const ej of resB.ejected) {
              releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
            }
            return {
              hitCount: resB.hitCount,
              destroyedCount: resB.destroyed.length,
            };
          },
          onPlayBlastTrick: () => sfx.playBlastTrick(),
          onDamageBuildingsInRadius: (
            bx,
            bz,
            radius,
            woodDamage,
            ignite,
            excludeTeam,
            scatterWood,
          ) => {
            const resB = hutSystem.damageBuildingsInRadius(
              bx,
              bz,
              radius,
              woodDamage,
              ignite,
              excludeTeam,
              undefined,
              excludeTeam !== undefined
                ? (bTeam) => generalSystem.areTeamsAllied(excludeTeam, bTeam)
                : undefined,
              scatterWood ?? false,
            );
            for (const destroyed of resB.destroyed) {
              if (activeSelectedHutId === destroyed.id) {
                activeSelectedHutId = null;
              }
              if (destroyed.ejectedIds.length > 0) {
                releaseDestroyedOccupants(
                  destroyed.ejectedIds,
                  destroyed.doorPos,
                );
              }
            }
            for (const ej of resB.ejected) {
              releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
            }
            if (resB.evictedEnemies.length > 0) {
              releaseEvictedEnemyDefenders(resB.evictedEnemies);
            }
            return {
              hitCount: resB.hitCount,
              destroyedCount: resB.destroyed.length,
            };
          },
          onSwarmEvictBuildings: (sx, sz, radius, excludeTeam) => {
            const evRes = hutSystem.evictOccupantsInRadius(
              sx,
              sz,
              radius,
              excludeTeam,
            );
            for (const ej of evRes.ejected) {
              releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
            }
            if (evRes.evictedEnemies.length > 0) {
              releaseEvictedEnemyDefenders(evRes.evictedEnemies);
            }
          },
          onDamageBuildingsInLine: (
            bx,
            bz,
            halfLength,
            halfWidth,
            orientation,
            woodDamage,
            ignite,
            excludeTeam,
            maxDestroyCount,
          ) => {
            const resB = hutSystem.damageBuildingsInLine(
              bx,
              bz,
              halfLength,
              halfWidth,
              orientation,
              woodDamage,
              ignite,
              excludeTeam,
              maxDestroyCount,
              excludeTeam !== undefined
                ? (bTeam) => generalSystem.areTeamsAllied(excludeTeam, bTeam)
                : undefined,
            );
            for (const destroyed of resB.destroyed) {
              if (activeSelectedHutId === destroyed.id) {
                activeSelectedHutId = null;
              }
              if (destroyed.ejectedIds.length > 0) {
                releaseDestroyedOccupants(
                  destroyed.ejectedIds,
                  destroyed.doorPos,
                );
              }
            }
            return {
              hitCount: resB.hitCount,
              destroyedCount: resB.destroyed.length,
              playerTeamHit: resB.hitTeams.includes(1),
            };
          },
          onEarthquakeImpact: (
            ex,
            ez,
            radius,
            orientation,
            crackStage = 0,
            intensityScale = 1.0,
            reachScale = 1.0,
          ) => {
            // Small atmospheric camera shake when Earthquake hits (and subtle tremor on crack propagation)
            if (crackStage === 0) {
              camController.triggerShake(ex, ez, 0.62, 1.15);
            } else {
              camController.triggerShake(ex, ez, 0.28, 0.55);
            }
            const deformed = terrain.applyEarthquakeDeform(
              ex,
              ez,
              radius,
              orientation,
              intensityScale,
              reachScale,
            );
            // Drape a single surface-conforming translucent glow -> scorched ground zone from center out
            if (crackStage === 0) {
              hutSystem.addScorchedLandZone(
                ex,
                ez,
                Math.max(10.0, radius * 1.26),
                38.0,
                'earthquake',
              );
            }
            if (deformed) {
              const submerged = hutSystem.destroySubmergedBuildings();
              for (const d of submerged) {
                if (activeSelectedHutId === d.id) {
                  activeSelectedHutId = null;
                }
                if (d.ejectedIds.length > 0) {
                  releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
                }
              }
              rebuildMinimapTerrain();
            }
          },
          onFirestormCrater: (fx, fz, radius) => {
            sfx.at({ x: fx, z: fz }, () => sfx.playFirestormImpact());
            camController.triggerShake(fx, fz, 0.45, 0.35);
            const deformed = terrain.applyFirestormCrater(fx, fz, radius);
            hutSystem.addScorchedLandZone(
              fx,
              fz,
              Math.max(3.8, radius * 1.7),
              15.0,
              'firestorm',
            );
            if (deformed) {
              rebuildMinimapTerrain();
            }
          },
          onVolcanoImpact: (vx, vz, radius) => {
            camController.triggerShake(vx, vz, 1.5, 2.2);
            const deformed = terrain.applyVolcanoDeform(vx, vz, radius);
            if (deformed) {
              const submerged = hutSystem.destroySubmergedBuildings();
              for (const d of submerged) {
                if (activeSelectedHutId === d.id) {
                  activeSelectedHutId = null;
                }
                if (d.ejectedIds.length > 0) {
                  releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
                }
              }
              rebuildMinimapTerrain();
            }
          },
          onVolcanoLavaFlow: (vx, vz, radius, duration) => {
            hutSystem.addScorchedLandZone(vx, vz, radius, duration, 'volcano');
            woodSystem.blastTreesInRadius(vx, vz, radius);
          },
          onSpawnGhostArmy: (gx, gz) => {
            const count = ghostArmyTargetKind === 'general' ? 1 : 6;
            knightManager.spawnGhostUnitsAt(
              gx,
              gz,
              ghostArmyTargetKind,
              count,
              resolvedGeneralVariant,
              true,
            );
            if (ghostArmyTargetKind === 'general') {
              return '"Tusa!" Summoned a transparent Ghost Shaman decoy!';
            }
            if (ghostArmyTargetKind === 'firewarrior') {
              return '"Tusa!" Summoned 6 Ghost Firewarriors (visual decoy fireballs)!';
            }
            if (ghostArmyTargetKind === 'warrior') {
              return '"Tusa!" Summoned 6 Ghost Warriors!';
            }
            return '"Tusa!" Summoned 6 Ghost Braves!';
          },
          onLandbridgeComplete: () => {
            const collapsed = hutSystem.destroySubmergedBuildings();
            for (const d of collapsed) {
              if (activeSelectedHutId === d.id) {
                activeSelectedHutId = null;
              }
              if (d.ejectedIds.length > 0) {
                releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
              }
            }
            rebuildMinimapTerrain();
          },
          onErodePulse: (ex, ez, radius, pulseIndex) => {
            const resE = hutSystem.erodeBuildingsInRadius(
              ex,
              ez,
              radius,
              pulseIndex,
            );
            for (const d of resE.destroyed) {
              if (activeSelectedHutId === d.id) {
                activeSelectedHutId = null;
              }
              if (d.ejectedIds.length > 0) {
                releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
              }
            }
            for (const ej of resE.ejected) {
              releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
            }
            if (resE.evictedEnemies.length > 0) {
              releaseEvictedEnemyDefenders(resE.evictedEnemies);
            }
            rebuildMinimapTerrain();
            return {
              poppedCount: resE.poppedCount,
              poppedPositions: resE.poppedPositions,
              destroyedCount: resE.destroyed.length,
            };
          },
        },
        null,
      );
      if (res.casted && res.spellId) {
        if (res.spellId === 'lightning') {
          sfx.playLightningCharge();
        } else {
          sfx.playSpellCast(res.spellId);
        }
        // Idle Braves look up at the sky when the Shaman casts a spell
        knightManager.notifyShamanSpellCast(_hitPoint.x, _hitPoint.z);
        // Critters sense impending Earthquakes, Volcanoes, or Firestorms and flee in panic!
        if (
          res.spellId === 'volcano' ||
          res.spellId === 'earthquake' ||
          res.spellId === 'firestorm'
        ) {
          const pb = (
            window as unknown as {
              __planetBridge?: {
                triggerCritterPanicAtWorldXZ?: (
                  x: number,
                  z: number,
                  radiusWorld?: number,
                  duration?: number,
                ) => void;
              };
            }
          ).__planetBridge;
          pb?.triggerCritterPanicAtWorldXZ?.(_hitPoint.x, _hitPoint.z, 54, 8.0);
        }
        if (res.notice) callbacks.onNotice(res.notice);
      } else if (res.outOfRange) {
        sfx.playMoveOrder();
        if (res.notice) callbacks.onNotice(res.notice);
      } else if (res.notice) {
        callbacks.onNotice(res.notice);
      }
      syncHudNow();
      return;
    }

    // LEFT-CLICK & HOLD -> Prepare transparent drag-selection box (resolves as click if released quickly)
    dragPending = true;
    dragActive = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragCurX = e.clientX;
    dragCurY = e.clientY;
    dragShiftKey = e.shiftKey;
    dragCtrlKey = e.ctrlKey || ctrlKeyHeld;
    dragAltKey = e.altKey;
    if (dragHoldTimer !== null) {
      window.clearTimeout(dragHoldTimer);
    }
    dragHoldTimer = window.setTimeout(() => {
      if (dragPending && !dragActive) {
        activateDragSelect();
      }
    }, 150);
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      hutSystem.isPlacementMode() &&
      e.ctrlKey &&
      (e.code === 'KeyS' || e.key.toLowerCase() === 's')
    ) {
      // Ctrl is used to place multiple huts; don't let Ctrl+S invoke the
      // browser's Save Page command while the player is placing buildings.
      e.preventDefault();
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (e.key === 'Control') {
      ctrlKeyHeld = true;
      return;
    }
    if (generalSystem.isGameOver()) return;

    if (isSpectator) {
      if (e.key === 'Escape') {
        if (
          inspectedHutId !== null ||
          inspectedWood !== null ||
          inspectedMonumentId !== null
        ) {
          inspectedHutId = null;
          inspectedWood = null;
          inspectedMonumentId = null;
          worshipSystem.focussedMonumentId(null);
          syncHudNow();
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        const pos = generalSystem.getPosition();
        camController.focusOn(pos.x, pos.z);
      }
      return;
    }

    // Live HD / Classic visual toggle (matches poptb-hd's Ctrl+Shift+O shortcut)
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      applyHdMode(!hdModeEnabled);
      return;
    }

    if (e.key === 'Escape') {
      if (attackMoveArmed) {
        e.preventDefault();
        attackMoveArmed = false;
        canvas.style.cursor = 'default';
      } else if (hutSystem.isPlacementMode()) {
        e.preventDefault();
        if (placementDragActive) {
          placementDragActive = false;
          placementDragMoved = false;
          hutSystem.cancelPlacementDrag();
        }
        placedWhileCtrlHeld = false;
        hutSystem.setPlacementMode(null);
        emitPlacement();
        canvas.style.cursor = 'default';
        syncHudNow();
      } else if (generalSystem.getActiveSpell()) {
        e.preventDefault();
        generalSystem.selectSpell(null);
        canvas.style.cursor = 'default';
        syncHudNow();
      } else if (
        inspectedHutId !== null ||
        inspectedWood !== null ||
        inspectedMonumentId !== null
      ) {
        e.preventDefault();
        inspectedHutId = null;
        inspectedWood = null;
        inspectedMonumentId = null;
        worshipSystem.focussedMonumentId(null);
        syncHudNow();
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      // Rotate building plan facing (South/West/North/East) or Fence/Gate (Horizontal/Vertical), OR shift Earthquake fault
      if (hutSystem.isPlacementMode()) {
        const activeKind = hutSystem.getPlacementKind();
        const nextOri = hutSystem.togglePlacementOrientation();
        sfx.playBuildingRotate();
        emitPlacement();
        if (activeKind === 'fence' || activeKind === 'gate') {
          callbacks.onNotice(
            `Orientation rotated to ${nextOri === 'horizontal' ? 'Horizontal' : 'Vertical'}.`,
          );
        } else {
          const facing = hutSystem.getPlacementFacing();
          const facingLabel = facing.charAt(0).toUpperCase() + facing.slice(1);
          callbacks.onNotice(`Plan front rotated to face ${facingLabel}.`);
        }
      } else if (generalSystem.getActiveSpell() === 'earthquake') {
        const nextOri = generalSystem.toggleEarthquakeOrientation();
        sfx.playSelect();
        callbacks.onNotice(
          `Earthquake fault shifted to ${nextOri === 'horizontal' ? 'Horizontal (East–West)' : 'Vertical (North–South)'} — left-click to strike.`,
        );
        syncHudNow();
      } else {
        const pos = generalSystem.isSelected()
          ? generalSystem.getPosition()
          : knightManager.getPrimaryFocusPosition();
        camController.focusOn(pos.x, pos.z);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parryRes = generalSystem.triggerSpellParry();
      if (parryRes.notice) callbacks.onNotice(parryRes.notice);
      if (parryRes.triggered) {
        if (parryRes.parriedCount > 0) {
          sfx.playSpellParry();
        } else {
          sfx.playSelect();
        }
        syncHudNow();
      }
    } else if ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.altKey) {
      if (knightManager.getSelectedCount() > 0 || generalSystem.isSelected()) {
        attackMoveArmed = !attackMoveArmed;
        canvas.style.cursor = attackMoveArmed ? 'crosshair' : 'default';
        if (attackMoveArmed) {
          sfx.playSelect();
          callbacks.onNotice(
            'Attack-Move armed — left-click ground to march and engage enemies along the way.',
          );
        } else {
          sfx.playDeselect();
        }
      }
    } else if (e.key >= '1' && e.key <= '9') {
      // Control Groups: Ctrl + 1–9 saves current selection; 1–9 recalls (double-tap focuses camera)
      const slot = e.key;
      if (e.ctrlKey || ctrlKeyHeld) {
        e.preventDefault();
        const kIds = knightManager.getSelectedKnightIds();
        const genSel = generalSystem.isSelected() && generalSystem.getStatus() === 'alive';
        const hutId = activeSelectedHutId;
        if (genSel || kIds.length > 0 || hutId) {
          controlGroups.set(slot, {
            generalSelected: genSel,
            knightIds: kIds,
            hutId,
          });
          sfx.playSelect();
          const countLabel =
            (genSel ? 1 : 0) + kIds.length > 0
              ? `${(genSel ? 1 : 0) + kIds.length} unit${(genSel ? 1 : 0) + kIds.length > 1 ? 's' : ''}`
              : 'building';
          callbacks.onNotice(`Control Group ${slot} assigned (${countLabel}).`);
        }
      } else {
        const grp = controlGroups.get(slot);
        if (grp) {
          const nowMs = performance.now();
          const isDoubleTap = lastGroupTapKey === slot && nowMs - lastGroupTapMs < 380;
          lastGroupTapKey = slot;
          lastGroupTapMs = nowMs;

          clearAllSelections();
          let matchedAny = false;
          let focusX = 0;
          let focusZ = 0;
          let focusCount = 0;

          if (grp.knightIds.length > 0) {
            const restored = knightManager.selectKnightsByIds(grp.knightIds, false);
            if (restored > 0) {
              matchedAny = true;
              const p = knightManager.getPrimaryFocusPosition();
              focusX += p.x;
              focusZ += p.z;
              focusCount++;
            }
          }
          if (grp.generalSelected && generalSystem.getStatus() === 'alive') {
            generalSystem.setSelected(true);
            matchedAny = true;
            const gp = generalSystem.getPosition();
            focusX += gp.x;
            focusZ += gp.z;
            focusCount++;
          }
          if (!matchedAny && grp.hutId) {
            const hut = hutSystem.getHutById(grp.hutId);
            if (hut) {
              activeSelectedHutId = hut.id;
              hutSystem.setSelectedHutId(hut.id);
              matchedAny = true;
              focusX = hut.position.x;
              focusZ = hut.position.z;
              focusCount = 1;
            }
          }

          if (matchedAny) {
            if (grp.generalSelected && generalSystem.isSelected()) {
              sfx.playGeneralSelect();
            } else {
              sfx.playKnightSelect();
            }
            if (isDoubleTap && focusCount > 0) {
              camController.focusOn(focusX / focusCount, focusZ / focusCount);
            }
            syncHudNow();
          }
        }
      }
    } else if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      const normKey = normalizeHotkeyInput(e.key);
      const matchedSpell = findSpellByHotkey(activeSpellHotkeys, e.key);
      const isCustomReboundSpell =
        matchedSpell !== null &&
        normKey !== '' &&
        DEFAULT_SPELL_HOTKEYS[matchedSpell] !== normKey;

      const triggerMatchedSpell = (spell: SpellId) => {
        attackMoveArmed = false;
        knightManager.selectKnight(null);
        activeSelectedHutId = null;
        hutSystem.setSelectedHutId(null);
        hutSystem.setPlacementMode(null);
        emitPlacement();
        generalSystem.setSelected(true);
        generalSystem.selectSpell(spell);
        sfx.playSpellSelect();
        const genPos = generalSystem.getPosition();
        sfx.playSpellChargeCue(genPos.x, genPos.z, spell);
        syncHudNow();
      };

      if (isCustomReboundSpell && matchedSpell && generalSystem.getStatus() === 'alive') {
        triggerMatchedSpell(matchedSpell);
      } else if (e.key === 'g' || e.key === 'G') {
        handleToggleGuardKey();
      } else if (e.key === 'b' || e.key === 'B') {
        handleCallToArms();
      } else if (e.key === 'v' || e.key === 'V') {
        startPlacementMode('hut');
      } else if (e.key === 'c' || e.key === 'C') {
        startPlacementMode('warrior_hut');
      } else if (e.key === 'x' || e.key === 'X') {
        startPlacementMode('firewarrior_hut');
      } else if (e.key === 'z' || e.key === 'Z') {
        startPlacementMode('guard_tower');
      } else if (e.key === 'f' || e.key === 'F') {
        startPlacementMode('fence');
      } else if (e.key === 't' || e.key === 'T') {
        startPlacementMode('gate');
      } else if (e.key === 'o' || e.key === 'O') {
        if (activeSelectedHutId) {
          const res = hutSystem.toggleGateOpen(activeSelectedHutId);
          if (res !== null) {
            sfx.playSelect();
            callbacks.onNotice(res ? 'Gate opened.' : 'Gate closed.');
            syncHudNow();
          }
        }
      } else if (matchedSpell && generalSystem.getStatus() === 'alive') {
        triggerMatchedSpell(matchedSpell);
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'Control') {
      ctrlKeyHeld = false;
      if (placedWhileCtrlHeld && hutSystem.isPlacementMode()) {
        placedWhileCtrlHeld = false;
        hutSystem.setPlacementMode(null);
        emitPlacement();
        canvas.style.cursor = 'default';
        syncHudNow();
      }
    }
  };

  let lastWidth = width;
  let lastHeight = height;
  let lastDpr = initDpr;
  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    if (w <= 0 || h <= 0 || (w === lastWidth && h === lastHeight && dpr === lastDpr)) return;
    lastWidth = w;
    lastHeight = h;
    lastDpr = dpr;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => onResize())
      : null;
  resizeObserver?.observe(container);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLostChange(true);
  };

  const onContextRestored = () => {
    callbacks.onContextLostChange(false);
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  window.addEventListener('pointermove', onWindowPointerMove);
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  const handleBreedKnight = (hut: HutEntity) => {
    if (hut.kind !== 'hut') return;
    if (knightManager.getTotalPopulation() >= MAX_TRIBE_POPULATION) return;
    const maxCap =
      hut.stage === 0 ? 0 : HUT_MAX_OCCUPANTS_BY_LEVEL[hut.stage];
    if (hut.occupantIds.length < maxCap) {
      knightManager.spawnKnightAt(hut.doorPosition.x, hut.doorPosition.z, hut.id);
    } else {
      const spread = (Math.random() - 0.5) * 2.0;
      knightManager.spawnKnightAt(
        hut.doorPosition.x + spread,
        hut.doorPosition.z + 1.0,
        null,
      );
    }
    sfx.playSelect();
  };

  const handleBreedEnemyKnight = (hut: HutEntity): boolean => {
    if (hut.kind !== 'hut' || hut.team === 1) return false;
    const aiPops = generalSystem.getTeamPopulations();
    if ((aiPops[hut.team] ?? 0) >= MAX_TRIBE_POPULATION) return false;
    const spread = (Math.random() - 0.5) * 2.4;
    return generalSystem.spawnEnemyKnightAt(
      hut.doorPosition.x + spread,
      hut.doorPosition.z + 0.9,
      hut.team,
    );
  };

  // 7. Continuous Animation Loop (paced safely on Software WebGL via fenceSync)
  const clock = new THREE.Clock();
  let disposed = false;
  let frameId = 0;
  let hudSyncTimer = 0;
  let minimapSyncTimer = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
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
  }

  function tick() {
    if (disposed) return;

    runFlatPreFrameHooks();

    const delta = clock.getDelta();
    const elapsed = clock.getElapsedTime();

    camController.update(delta);
    const camFocus = camController.getFocusPosition();
    sfx.setListenerPosition(camFocus.x, camFocus.z);
    woodSystem.syncTargetedTrees(knightManager.getTargetedTreeIds());
    woodSystem.update(delta, elapsed);
    const totalPop = knightManager.getTotalPopulation();
    const aiTeamPops = generalSystem.getTeamPopulations();
    hutSystem.update(
      delta,
      elapsed,
      totalPop,
      handleBreedKnight,
      handleBreedEnemyKnight,
      {
        1: totalPop,
        2: aiTeamPops[2],
        3: aiTeamPops[3],
        4: aiTeamPops[4],
        5: aiTeamPops[5],
        6: aiTeamPops[6],
        7: aiTeamPops[7],
        8: aiTeamPops[8],
      },
    );

    const allHutsList = hutSystem.getAllHuts();
    let closestBurningHut: HutEntity | null = null;
    let closestBurningDist = Infinity;
    for (const b of allHutsList) {
      if (b.fireTimer <= 0) continue;
      const dist = Math.hypot(
        b.position.x - camFocus.x,
        b.position.z - camFocus.z,
      );
      if (dist < closestBurningDist) {
        closestBurningDist = dist;
        closestBurningHut = b;
      }
    }
    if (closestBurningHut && closestBurningDist < 68) {
      sfx.at(closestBurningHut.position, () => sfx.playBuildingFire(0.9));
    }

    const allBuildingsSnapshot = allHutsList.map((b) => ({
      id: b.id,
      kind: b.kind,
      team: b.team,
      stage: b.stage,
      position: b.position,
      doorPosition: b.doorPosition,
      woodDelivered: b.woodDelivered,
      woodRequired: b.woodRequired,
      frontWoodCount: b.frontWoodCount,
      doorBlockedByTree: b.doorBlockedByTree,
      enemyOccupants: b.enemyOccupants,
      garrisonRole: b.garrisonRole,
    }));

    generalSystem.update(delta, elapsed, camera, {
      followerCount: totalPop,
      manaGeneratedThisFrame: knightManager.drainGeneratedMana(),
      followerManaRatePerMinute: knightManager.getTribeSnapshot().totalManaRate,
      drainInitialMana: knightManager.drainInitialMana,
      activeTrainingHutCount: hutSystem.getActiveTrainingHutIds().length,
      onAllocateTrainingMana: hutSystem.allocateTrainingMana,
      outdoorKnights: knightManager.getOutdoorKnightsForCombat(),
      getKnightPositionById: knightManager.getOutdoorKnightPositionById,
      isBlockedByWall: hutSystem.isPointBlockedByWall,
      findNearestStandingTree: woodSystem.findNearestStandingTree,
      onRustleTree: woodSystem.nudgeTree,
      onDamageKnight: (kid, dmg, attacker) => {
        knightManager.damageKnight(kid, dmg, attacker);
      },
      onLaunchKnightByBlast: knightManager.launchKnightByBlast,
      onDelayBounceKnight: knightManager.scheduleKnightDelayedBounce,
      onLoseQuarterMana: () =>
        knightManager.loseManaFraction(GENERAL_DEATH_MANA_LOSS_RATIO),
      onGainMana: (amount) => knightManager.addMana(amount),
      getMana: () => knightManager.getTotalMana(),
      spendMana: (amount) => knightManager.spendMana(amount),
      onConvertWildman: (wx, wz) => {
        if (knightManager.getTotalPopulation() < MAX_TRIBE_POPULATION) {
          knightManager.spawnKnightAt(wx, wz, null);
        }
      },
      onEnemyConvertImpact: (x, z, radius) => {
        const affected = worshipSystem.hypnotizeNear(x, z, radius, 5);
        if (affected > 0) {
          callbacks.onNotice(
            'Enemy Convert has hypnotised followers near a monument — worship interrupted!',
          );
        }
      },
      onNotice: (message, opts) => {
        if (opts?.involvesPlayer === false) return;
        callbacks.onNotice(message);
      },
      onPlayGeneralScream: (pos) =>
        sfx.at(pos ?? generalSystem.getPosition(), () => sfx.playGeneralScream()),
      onPlayGhostDeath: (pos) =>
        sfx.at(pos, () => sfx.playGhostDeath()),
      onPlayWildmanEat: (vol, pos) =>
        sfx.at(pos, () => sfx.playWildmanEat(vol ?? 0.85)),
      onPlayPunch: (vol, pos) =>
        sfx.at(pos, () => sfx.playPunch(vol ?? 0.86)),
      onPlayDeath: (pos) =>
        sfx.at(pos ?? generalSystem.getPosition(), () => sfx.playGeneralDeath()),
      onPlayReincarnate: (pos) =>
        sfx.at(pos ?? generalSystem.getPosition(), () => sfx.playReincarnate()),
      onPlayWaterSplash: (pos) =>
        sfx.at(pos, () => sfx.playWaterSplash()),
      onPlayEnemyBlast: (pos) =>
        sfx.at(pos, () => sfx.playSpellCast('blast')),
      onPlayFirewarriorBlast: (pos) =>
        sfx.at(pos, () => sfx.playFirewarriorBlast()),
      onPlaySpellCast: (spellId, pos) =>
        sfx.at(pos, () => sfx.playSpellCast(spellId)),
      onPlayLightningCharge: (pos) =>
        sfx.at(pos, () => sfx.playLightningCharge()),
      onPlayLightningBounce: (pos) =>
        sfx.at(pos, () => sfx.playLightningBounce()),
      onPlaySpellParry: () => sfx.playSpellParry(),
      onPlayCounterSculpt: () => sfx.playCounterSculpt(),
      onPlayWaveHorn: () => sfx.playWaveHorn(),
      buildings: allBuildingsSnapshot,
      canPlaceTeamBuildingAt: (x, z, kind, ignoreTrees) =>
        hutSystem.canPlaceTeamBuildingAt(x, z, kind, ignoreTrees),
      placeTeamBuildingPlanAt: (x, z, kind, team) => {
        const created = hutSystem.placeTeamBuildingPlanAt(x, z, kind, team);
        return created ? { id: created.id, position: created.position } : null;
      },
      advanceTeamBuildingWork: (hutId, workDt) =>
        hutSystem.advanceTeamBuildingWork(hutId, workDt),
      onGeneralEnterGuardTower: (towerId) => {
        const tower = hutSystem.getHutById(towerId);
        if (
          !tower ||
          tower.team !== 1 ||
          (tower.kind !== 'guard_tower' && tower.kind !== 'hut') ||
          tower.stage === 0
        ) {
          return false;
        }
        const maxCap =
          tower.kind === 'guard_tower'
            ? 1
            : HUT_MAX_OCCUPANTS_BY_LEVEL[tower.stage];
        if (tower.occupantIds.length >= maxCap) {
          return false;
        }
        const added = hutSystem.addOccupant(towerId, GENERAL_GARRISON_ID);
        if (!added) return false;
        hutSystem.setGuardTowerGarrisonRole(towerId, 'general');
        sfx.playSelect();
        syncHudNow();
        return true;
      },
      onGeneralExitGuardTower: (towerId) => {
        hutSystem.removeOccupant(towerId, GENERAL_GARRISON_ID);
        syncHudNow();
      },
      garrisonTeamGuardTower: (towerId, role) => {
        const tower = hutSystem.getHutById(towerId);
        if (
          !tower ||
          tower.team < 2 ||
          tower.kind !== 'guard_tower' ||
          tower.stage <= 0 ||
          tower.garrisonRole
        ) {
          return false;
        }
        hutSystem.setGuardTowerGarrisonRole(towerId, role);
        return true;
      },
      findNearestWoodSource: (from, opts) => {
        const src = woodSystem.findNearestWoodSource(from, opts);
        if (!src) return null;
        return {
          kind: src.kind,
          id: src.node.id,
          position: src.node.position,
        };
      },
      harvestFromTree: woodSystem.harvestFromTree,
      takeFromPile: woodSystem.takeFromPile,
      deliverWoodToHut: (hutId) => hutSystem.deliverWoodToHut(hutId),
      advanceConstruction: (hutId, buildDt) =>
        hutSystem.advanceConstruction(hutId, buildDt, false),
      onDamageBuildingsInRadius: (
        x,
        z,
        radius,
        woodDamage,
        ignite,
        excludeTeam,
        scatterWood,
      ) => {
        const res = hutSystem.damageBuildingsInRadius(
          x,
          z,
          radius,
          woodDamage,
          ignite,
          excludeTeam,
          undefined,
          excludeTeam !== undefined
            ? (bTeam) => generalSystem.areTeamsAllied(excludeTeam, bTeam)
            : undefined,
          scatterWood ?? false,
        );
        for (const d of res.destroyed) {
          if (activeSelectedHutId === d.id) {
            activeSelectedHutId = null;
          }
          if (d.ejectedIds.length > 0) {
            releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
          }
        }
        for (const ej of res.ejected) {
          releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
        }
        if (res.evictedEnemies.length > 0) {
          releaseEvictedEnemyDefenders(res.evictedEnemies);
        }
        return {
          hitCount: res.hitCount,
          destroyedCount: res.destroyed.length,
          playerTeamHit: res.hitTeams.includes(1),
        };
      },
      onDamageBuildingsInLine: (
        x,
        z,
        halfLength,
        halfWidth,
        orientation,
        woodDamage,
        ignite,
        excludeTeam,
        maxDestroyCount,
      ) => {
        const res = hutSystem.damageBuildingsInLine(
          x,
          z,
          halfLength,
          halfWidth,
          orientation,
          woodDamage,
          ignite,
          excludeTeam,
          maxDestroyCount,
          excludeTeam !== undefined
            ? (bTeam) => generalSystem.areTeamsAllied(excludeTeam, bTeam)
            : undefined,
        );
        for (const d of res.destroyed) {
          if (activeSelectedHutId === d.id) {
            activeSelectedHutId = null;
          }
          if (d.ejectedIds.length > 0) {
            releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
          }
        }
        return {
          hitCount: res.hitCount,
          destroyedCount: res.destroyed.length,
          playerTeamHit: res.hitTeams.includes(1),
        };
      },
      onEarthquakeImpact: (
        x,
        z,
        radius,
        _casterTeam,
        orientation,
        crackStage = 0,
        intensityScale = 1.0,
        reachScale = 1.0,
      ) => {
        // Small atmospheric camera shake when ANY rival team's Earthquake hits
        if (crackStage === 0) {
          camController.triggerShake(x, z, 0.58, 1.1);
        } else {
          camController.triggerShake(x, z, 0.25, 0.5);
        }
        const deformed = terrain.applyEarthquakeDeform(
          x,
          z,
          radius,
          orientation,
          intensityScale,
          reachScale,
        );
        if (crackStage === 0) {
          hutSystem.addScorchedLandZone(
            x,
            z,
            Math.max(10.0, radius * 1.26),
            38.0,
            'earthquake',
          );
        }
        if (deformed) {
          const submerged = hutSystem.destroySubmergedBuildings();
          for (const d of submerged) {
            if (activeSelectedHutId === d.id) {
              activeSelectedHutId = null;
            }
            if (d.ejectedIds.length > 0) {
              releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
            }
          }
          rebuildMinimapTerrain();
        }
      },
    });

    // Graduate any followers who finished Warrior or Firewarrior training this frame
    const trainedGraduates = hutSystem.drainCompletedTrainees();
    for (const grad of trainedGraduates) {
      knightManager.promoteTrainedUnit(grad.unitId, grad.role, grad.doorPos);
      sfx.playUnitTrained(grad.role);
      callbacks.onNotice(
        grad.role === 'warrior'
          ? 'A Warrior has finished training!'
          : 'A Firewarrior has finished training!',
      );
    }

    const liveEnemies = generalSystem.getLiveEnemies();
    const liveWildmen = generalSystem.getLiveWildmen();
    const outdoorKnights = knightManager.getOutdoorKnightsForCombat();
    const planPeople: Array<{ x: number; z: number }> = [];
    if (generalSystem.getStatus() === 'alive') {
      const gp = generalSystem.getPosition();
      planPeople.push({ x: gp.x, z: gp.z });
    }
    for (const ok of outdoorKnights) {
      planPeople.push({ x: ok.position.x, z: ok.position.z });
    }
    for (const e of liveEnemies) {
      if (e.alive) planPeople.push({ x: e.position.x, z: e.position.z });
    }
    for (const w of liveWildmen) {
      planPeople.push({ x: w.position.x, z: w.position.z });
    }
    hutSystem.updatePlanOccupancy(planPeople);

    knightManager.update(
      delta,
      elapsed,
      camera,
      {
        generalPosition: generalSystem.getPosition(),
        generalAlive: generalSystem.getStatus() === 'alive',
        enemies: liveEnemies.filter((e) => !generalSystem.isTeamAllied(e.team)),
        wildmen: liveWildmen,
        onDamageEnemy: (enemyId, dmg) =>
          generalSystem.damageEnemy(enemyId, dmg, 1),
        onPushEnemy: (enemyId, dirX, dirZ, pushForce) =>
          generalSystem.pushEnemy(enemyId, dirX, dirZ, pushForce),
        onDamageBuilding: (hutId, woodDmg, ignite) => {
          const attackedHut = hutSystem.getHutById(hutId);
          const attackedTeam = attackedHut?.team;
          const attackedPos = attackedHut?.position.clone() ?? null;
          const res = hutSystem.damageBuildingById(hutId, woodDmg, ignite);
          if (res.ejected && res.ejected.ejectedIds.length > 0) {
            releaseDestroyedOccupants(
              res.ejected.ejectedIds,
              res.ejected.doorPos,
            );
          }
          if (res.evictedEnemies) {
            releaseEvictedEnemyDefenders([res.evictedEnemies]);
          }
          // Populous village defense: nearby housed enemy Braves exit neighboring Huts to defend!
          if (attackedTeam && attackedTeam !== 1 && attackedPos) {
            for (const neighbor of hutSystem.getAllHuts()) {
              if (
                neighbor.id === hutId ||
                neighbor.team !== attackedTeam ||
                neighbor.stage === 0 ||
                neighbor.enemyOccupants <= 0
              ) {
                continue;
              }
              const nd = Math.hypot(
                neighbor.position.x - attackedPos.x,
                neighbor.position.z - attackedPos.z,
              );
              if (nd <= 12.5) {
                neighbor.enemyOccupants = Math.max(
                  0,
                  neighbor.enemyOccupants - 1,
                );
                releaseEvictedEnemyDefenders([
                  {
                    team: neighbor.team,
                    doorPos: neighbor.doorPosition.clone(),
                    count: 1,
                  },
                ]);
                break;
              }
            }
          }
          if (res.destroyed) {
            if (activeSelectedHutId === res.destroyed.id) {
              activeSelectedHutId = null;
            }
            if (res.destroyed.ejectedIds.length > 0) {
              releaseDestroyedOccupants(
                res.destroyed.ejectedIds,
                res.destroyed.doorPos,
              );
            }
            return true;
          }
          return false;
        },
        onFirewarriorBlast: (origin, targetPos, dummyNoDamage, inTower) => {
          generalSystem.launchFirewarriorBlast(
            1,
            origin,
            targetPos,
            dummyNoDamage,
            inTower,
          );
          if (resolvedGeneralVariant === 'green_wizard') {
            sfx.playArrowShot(origin.x, origin.z);
          } else {
            sfx.at(origin, () => sfx.playFirewarriorBlast());
          }
        },
        onThreeBellAlarm: () => {
          const alarming = hutSystem.getAlarmingGuardTowers();
          const alarmPos = alarming[0]?.position ?? null;
          sfx.at(alarmPos, () => sfx.playThreeBellAlarm());
          callbacks.onNotice(
            'Three-Bell Alarm! Warrior Guard Tower spotted enemies — press B for Call to Arms!',
          );
        },
        onDamageWildman: (wildmanId, dmg) =>
          generalSystem.damageWildman(wildmanId, dmg),
        onPlayPunch: (worldPos) => {
          sfx.at(worldPos, () => sfx.playPunch(0.9));
        },
        onUnitDrowned: (x, y, z) => {
          generalSystem.spawnWaterSplash(x, y, z);
          sfx.at({ x, z }, () => sfx.playWaterSplash());
        },
      },
      callbacks.onNotice,
    );

    jormungandSystem.update(delta, elapsed, {
      buildings: allBuildingsSnapshot.map((b) => ({
        x: b.position.x,
        z: b.position.z,
      })),
      units: planPeople,
      onShoreRaidStart: (shoreX, shoreZ) => {
        if (generalSystem.isGameOver()) return;
        // Jörmungandr attacks lowered by -18 dB + camera-focused spatial attenuation
        sfx.at(
          { x: shoreX, z: shoreZ },
          () => sfx.playFirestormImpact(),
          Math.pow(10, -18 / 20),
        );
        camController.triggerShake(shoreX, shoreZ, 0.72, 0.75);
        callbacks.onNotice(
          'Jörmungandr is diving from the sky and unleashing arcane fire!',
        );
      },
      onShoreFirePulse: (impactX, impactZ, fireRadius, maxBuildingsToDestroy) => {
        if (generalSystem.isGameOver()) return { buildingsDestroyed: 0 };
        sfx.at(
          { x: impactX, z: impactZ },
          () => sfx.playFirestormImpact(),
          Math.pow(10, -18 / 20),
        );
        camController.triggerShake(impactX, impactZ, 0.85, 0.65);

        let buildingsDestroyed = 0;
        if (maxBuildingsToDestroy > 0) {
          const resB = hutSystem.damageBuildingsInRadius(
            impactX,
            impactZ,
            fireRadius,
            9,
            true,
            undefined,
            maxBuildingsToDestroy,
          );
          buildingsDestroyed = resB.destroyed.length;
          for (const d of resB.destroyed) {
            if (activeSelectedHutId === d.id) {
              activeSelectedHutId = null;
            }
            if (d.ejectedIds.length > 0) {
              releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
            }
          }
        }

        woodSystem.blastTreesInRadius(impactX, impactZ, fireRadius);
        const killedTeam1 = knightManager.killFollowersInRadius(
          impactX,
          impactZ,
          fireRadius,
        );
        generalSystem.handleJormungandFireImpact(impactX, impactZ, fireRadius);

        if (killedTeam1 > 0 || buildingsDestroyed > 0) {
          const parts: string[] = [];
          if (buildingsDestroyed > 0) {
            parts.push(
              `${buildingsDestroyed} shore building${buildingsDestroyed > 1 ? 's' : ''}`,
            );
          }
          if (killedTeam1 > 0) {
            parts.push(
              `${killedTeam1} follower${killedTeam1 > 1 ? 's' : ''}`,
            );
          }
          callbacks.onNotice(
            `Jörmungandr’s sky fire scorched ${parts.join(' and ')}!`,
          );
        }

        return { buildingsDestroyed };
      },
    });

    worshipSystem.update({
      dt: delta,
      elapsed,
      playerFollowers: outdoorKnights.map((knight) => ({
        x: knight.position.x,
        z: knight.position.z,
      })),
      enemyUnits: liveEnemies
        .filter((enemy) => enemy.alive && !generalSystem.isTeamAllied(enemy.team))
        .map((enemy) => ({
          x: enemy.position.x,
          z: enemy.position.z,
          team: enemy.team,
        })),
      shamanAlive:
        isShamanCommander && generalSystem.getStatus() === 'alive',
      onNotice: (message) => callbacks.onNotice(message),
      grantSpellCharge: generalSystem.grantSpellCharge,
      revokeSpellCharge: generalSystem.revokeSpellCharge,
      unlockSpellCharging: generalSystem.unlockSpellCharging,
      onMapEvent: applyMonumentMapEvent,
    });

    if (!generalSystem.isGameOver()) {
      const liveEnemiesNow = generalSystem.getLiveEnemies();
      fireGiantSystem.update(delta, elapsed, {
        enemyBuildings: allBuildingsSnapshot
          .filter((b) => b.team >= 2)
          .map((b) => ({
            id: b.id,
            team: b.team,
            x: b.position.x,
            z: b.position.z,
          })),
        enemyUnits: liveEnemiesNow.map((e) => ({
          team: e.team,
          x: e.position.x,
          z: e.position.z,
          isGeneral: e.isGeneral,
        })),
        getTribeLabel: (team) => generalSystem.getTeamDisplayLabel(team),
        onFireGiantSummoned: (gx, gz, _targetTeam, tribeLabel) => {
          sfx.at({ x: gx, z: gz }, () => sfx.playFirestormImpact());
          camController.triggerShake(gx, gz, 0.95, 0.8);
          callbacks.onNotice(
            `A colossal Fire Giant has erupted from its Fire Giant Spawn — marching on the ${tribeLabel}!`,
          );
        },
        onFireGiantSmash: (sx, sz, radius, targetTeam) => {
          sfx.at({ x: sx, z: sz }, () => sfx.playFirestormImpact());
          camController.triggerShake(sx, sz, 0.78, 0.45);
          const resB = hutSystem.damageBuildingsInRadius(
            sx,
            sz,
            radius,
            5,
            true,
            undefined,
            2,
            (team) => team !== targetTeam,
          );
          for (const d of resB.destroyed) {
            if (activeSelectedHutId === d.id) {
              activeSelectedHutId = null;
            }
            if (d.ejectedIds.length > 0) {
              releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
            }
          }
          for (const ej of resB.ejected) {
            releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
          }
          woodSystem.blastTreesInRadius(sx, sz, radius * 0.75);
          generalSystem.handleFireGiantSmash(sx, sz, radius, targetTeam);
        },
      });
    }
    ambientPropsSystem.update(delta, elapsed);

    if (!generalSystem.isGameOver()) {
      firestormSystem.update(delta, elapsed, {
        onFirstStormNotice: () => {
          callbacks.onNotice(
            'Volcanic Firestorm! Random fireballs are streaking down across the map — keep followers clear!',
          );
        },
        onWarnGenerals: (fx, fz, warnRadius) => {
          const fled = generalSystem.warnGeneralsOfIncomingFirestorm(
            fx,
            fz,
            warnRadius,
          );
          if (fled) {
            callbacks.onNotice(
              'Incoming Firestorm fireball! Your Water Shaman is running for cover!',
            );
          }
          return fled;
        },
        onImpact: (fx, fz, blastRadius, craterRadius, fleeRadius) => {
          sfx.at({ x: fx, z: fz }, () => sfx.playFirestormImpact());
          camController.triggerShake(fx, fz, 0.95, 0.85);

          // Damage & ignite any buildings caught in the fireball blast
          const resB = hutSystem.damageBuildingsInRadius(
            fx,
            fz,
            blastRadius,
            2.2,
            true,
          );
          for (const d of resB.destroyed) {
            if (activeSelectedHutId === d.id) {
              activeSelectedHutId = null;
            }
            if (d.ejectedIds.length > 0) {
              releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
            }
          }
          for (const ej of resB.ejected) {
            releaseDestroyedOccupants(ej.ejectedIds, ej.doorPos);
          }

          // Blast nearby trees
          woodSystem.blastTreesInRadius(fx, fz, blastRadius);

          // Kill ALL outdoor Team 1 followers caught in the impact zone
          const killedTeam1 = knightManager.killFollowersInRadius(
            fx,
            fz,
            blastRadius,
          );

          // Kill ALL rival followers & Wildmen in blast radius, and make Generals run away
          generalSystem.handleFirestormImpact(
            fx,
            fz,
            blastRadius,
            fleeRadius,
          );

          // Leave burning ground for 15 seconds that damages anyone standing on it
          generalSystem.spawnFirestormBurnZone(fx, fz, 4.4, 15.0, 2);
          hutSystem.addScorchedLandZone(fx, fz, 4.4, 15.0, 'firestorm');

          // Leave a subtle shallow dent at the impact site
          const deformed = terrain.applyFirestormCrater(fx, fz, craterRadius);
          if (deformed) {
            const submerged = hutSystem.destroySubmergedBuildings();
            for (const d of submerged) {
              if (activeSelectedHutId === d.id) {
                activeSelectedHutId = null;
              }
              if (d.ejectedIds.length > 0) {
                releaseDestroyedOccupants(d.ejectedIds, d.doorPos);
              }
            }
            rebuildMinimapTerrain();
          }

          if (killedTeam1 > 0) {
            callbacks.onNotice(
              `A Firestorm meteor struck and killed ${killedTeam1} follower${killedTeam1 > 1 ? 's' : ''}!`,
            );
          }
        },
      });
    }

    terrain.update(elapsed);
    updateTerraformDebris(delta);
    updateWeatherEffects(delta, elapsed);
    updateHighAltitudeClouds(elapsed);

    // Layered spatial ambient audio (camera-zoom village soundscape + altitude wind + rain)
    // plus organic villager dirt path wear & reactive critter scattering
    ambientAudioTimer += delta;
    if (ambientAudioTimer >= 0.14) {
      ambientAudioTimer = 0;
      const planetBridge = (
        window as unknown as {
          __planetBridge?: {
            getWeatherState?: () => { rainIntensity: number; windStrength: number; isRaining: boolean };
            wearPathAtWorldXZ?: (x: number, z: number, amount?: number) => void;
            triggerCritterPanicAtWorldXZ?: (
              x: number,
              z: number,
              radiusWorld?: number,
              duration?: number,
            ) => void;
          };
        }
      ).__planetBridge;
      const wState = planetBridge?.getWeatherState?.();

      const rainIntensity = wState
        ? wState.rainIntensity
        : rainMat.opacity > 0.05
          ? Math.min(1, rainMat.opacity / 0.55)
          : 0;
      const windStrength = wState ? wState.windStrength : 0.35;

      // Sample 5 points around camera focus to blend water-surface rain vs land
      let waterSamples = 0;
      const offsets = [
        [0, 0],
        [7, 0],
        [-7, 0],
        [0, 7],
        [0, -7],
      ];
      for (const [ox, oz] of offsets) {
        const s = terrain.sampleHeight(camFocus.x + ox, camFocus.z + oz);
        if (!s || !s.walkable) waterSamples++;
      }
      const waterRatio = waterSamples / offsets.length;

      // Distance from camera focus to nearest built hut & village density for zoom-linked audio
      let minHutDist = 28;
      let nearbyBuiltHuts = 0;
      for (const h of allHutsList) {
        if (h.stage === 0) continue;
        const d = Math.hypot(h.position.x - camFocus.x, h.position.z - camFocus.z);
        if (d < minHutDist) minHutDist = d;
        if (d < 28) nearbyBuiltHuts++;
      }
      const hutProximity = Math.max(0, 1 - minHutDist / 24);
      const villageDensity = Math.min(
        1,
        Math.max(hutProximity * 0.75, nearbyBuiltHuts / 4),
      );

      // Active wood-chopping Braves feed village soundscape & startle nearby ground critters
      const choppingPositions = knightManager.getActiveChoppingPositions();
      for (let cIdx = 0; cIdx < choppingPositions.length; cIdx++) {
        const cp = choppingPositions[cIdx];
        planetBridge?.triggerCritterPanicAtWorldXZ?.(cp.x, cp.z, 20, 4.2);
      }

      // Organic dirt path wear wherever villagers and the Shaman repeatedly walk
      const movingUnits = knightManager.getMovingUnitPositions();
      for (let mIdx = 0; mIdx < movingUnits.length; mIdx++) {
        const mp = movingUnits[mIdx];
        planetBridge?.wearPathAtWorldXZ?.(mp.x, mp.z, 0.036);
      }

      const gSnap = generalSystem.getSnapshot();
      const gPos = generalSystem.getPosition();
      if (gSnap.status === 'alive' && gSnap.moving) {
        planetBridge?.wearPathAtWorldXZ?.(gPos.x, gPos.z, 0.042);
      }

      sfx.updateAmbientAudio({
        cameraZoom: camController.getZoom(),
        rainIntensity,
        windStrength,
        waterRatio,
        hutProximity,
        villageDensity,
        activeChopping: choppingPositions.length,
        dt: 0.14,
      });

      // Directional audio shimmer whenever a Shaman spell gains a newly charged shot
      for (const [spId, charges] of Object.entries(gSnap.spellCharges) as [SpellId, number][]) {
        const prev = prevSpellCharges.get(spId);
        if (prev !== undefined && charges > prev) {
          sfx.playSpellChargeCue(gPos.x, gPos.z, spId);
        }
        prevSpellCharges.set(spId, charges);
      }
    }

    runFlatFrameHooks();
    renderer.render(scene, camera);

    minimapSyncTimer += delta;
    if (minimapSyncTimer >= 0.05) {
      minimapSyncTimer = 0;
      emitMinimapNow();
      if (inspectedHutId !== null) {
        const vw = canvas.clientWidth || window.innerWidth;
        const vh = canvas.clientHeight || window.innerHeight;
        callbacks.onHoveredHutChange(
          enrichHutHoverSnapshot(
            hutSystem.getHoveredHutSnapshot(
              inspectedHutId,
              camera,
              vw,
              vh,
              totalPop,
            ),
          ),
        );
      }
    }

    hudSyncTimer += delta;
    if (hudSyncTimer >= 0.12) {
      hudSyncTimer = 0;
      syncHudNow();
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    focusPrimary: () => {
      const pos = generalSystem.isSelected()
        ? generalSystem.getPosition()
        : knightManager.getPrimaryFocusPosition();
      camController.focusOn(pos.x, pos.z);
    },
    focusAtWorld: (x: number, z: number) => {
      camController.focusOn(x, z);
      emitMinimapNow();
    },
    selectGeneral: () => {
      if (generalSystem.getStatus() !== 'alive') return;
      knightManager.selectKnight(null);
      activeSelectedHutId = null;
      hutSystem.setSelectedHutId(null);
      if (hutSystem.isPlacementMode()) {
        hutSystem.setPlacementMode(null);
        emitPlacement();
      }
      generalSystem.setSelected(true);
      sfx.playGeneralSelect();
      syncHudNow();
    },
    zoomToGeneral: () => {
      const pos = generalSystem.getPosition();
      if (generalSystem.getStatus() === 'alive') {
        knightManager.selectKnight(null);
        activeSelectedHutId = null;
        hutSystem.setSelectedHutId(null);
        if (hutSystem.isPlacementMode()) {
          hutSystem.setPlacementMode(null);
          emitPlacement();
        }
        generalSystem.setSelected(true);
        sfx.playGeneralSelect();
      }
      camController.focusOn(pos.x, pos.z);
      emitMinimapNow();
      syncHudNow();
    },
    selectSpell: (spellId: SpellId | null) => {
      if (generalSystem.getStatus() !== 'alive') return;
      knightManager.selectKnight(null);
      activeSelectedHutId = null;
      hutSystem.setSelectedHutId(null);
      hutSystem.setPlacementMode(null);
      emitPlacement();
      generalSystem.setSelected(true);
      generalSystem.selectSpell(spellId);
      if (spellId) {
        sfx.playSpellSelect();
      } else {
        sfx.playDeselect();
      }
      syncHudNow();
    },
    toggleSpellCharging: (spellId: SpellId) => {
      generalSystem.toggleSpellCharging(spellId);
      sfx.playSelect();
      syncHudNow();
    },
    triggerSpellParry: () => {
      if (isSpectator || generalSystem.isGameOver()) return;
      const parryRes = generalSystem.triggerSpellParry();
      if (parryRes.notice) callbacks.onNotice(parryRes.notice);
      if (parryRes.triggered) {
        if (parryRes.parriedCount > 0) {
          sfx.playSpellParry();
        } else {
          sfx.playSelect();
        }
        syncHudNow();
      }
    },
    toggleGuardGeneral: () => {
      handleToggleGuardKey();
    },
    triggerCallToArms: () => {
      handleCallToArms();
    },
    toggleCirclePatrol: () => {
      const started = knightManager.toggleSelectedCirclePatrol();
      if (started) {
        sfx.playKnightAffirm();
      } else {
        sfx.playDeselect();
      }
      syncHudNow();
    },
    setPlacementKind: (kind: BuildingKind | null) => {
      startPlacementMode(kind);
    },
    rotatePlacement: () => {
      if (!hutSystem.isPlacementMode()) return;
      hutSystem.togglePlacementOrientation();
      sfx.playBuildingRotate();
      emitPlacement();
    },
    ejectFromHut: (
      hutId?: string,
      occupantId?: string,
      ejectAll = false,
    ) => {
      const targetId =
        hutId ?? inspectedHutId ?? activeSelectedHutId ?? hoveredHutId;
      if (!targetId) return;
      const targetHut = hutSystem.getHutById(targetId);
      if (
        targetHut &&
        (occupantId === GENERAL_GARRISON_ID ||
          (!occupantId &&
            (targetHut.garrisonRole === 'general' ||
              targetHut.occupantIds.includes(GENERAL_GARRISON_ID))))
      ) {
        // Select the garrisoned General WITHOUT ejecting and keep the OCCUPANTS menu open
        knightManager.selectKnight(null);
        generalSystem.setSelected(true);
        inspectedHutId = targetId;
        sfx.playGeneralSelect();
        syncHudNow();
        return;
      }

      // Select housed follower(s) WITHOUT ejecting them, keeping the OCCUPANTS menu open
      // so the player can select more knights or dispatch them directly to a task.
      knightManager.selectOccupantInHut(targetId, occupantId, ejectAll);
      generalSystem.selectSpell(null);
      generalSystem.setSelected(false);
      inspectedHutId = targetId;
      sfx.playKnightSelect();
      syncHudNow();
    },
    selectFollowersByCategory: (
      category: FollowerCategory,
      mode: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect' = 'toggle',
      additive = false,
    ) => {
      if (mode === 'deselect') {
        const res = knightManager.selectFollowersByCategory(
          category,
          'deselect',
          additive,
        );
        if (category === 'all' && (additive || !res.deselected)) {
          generalSystem.selectSpell(null);
          generalSystem.setSelected(false);
        }
        if (res.deselected || category === 'all') {
          sfx.playDeselect();
        }
        syncHudNow();
        return;
      }
      generalSystem.selectSpell(null);
      generalSystem.setSelected(false);
      activeSelectedHutId = null;
      hutSystem.setSelectedHutId(null);
      if (hutSystem.isPlacementMode()) {
        hutSystem.setPlacementMode(null);
        emitPlacement();
      }
      const res = knightManager.selectFollowersByCategory(
        category,
        mode,
        additive,
      );
      if (res.deselected || res.count === 0) {
        sfx.playDeselect();
      } else {
        sfx.playKnightSelect();
      }
      syncHudNow();
    },
    focusFollowersByCategory: (
      category: FollowerCategory,
      mode: 'all' | 'selected' | 'idle' | 'inHut' | 'working' = 'all',
    ) => {
      const pos = knightManager.getNextFocusPositionByCategory(category, mode);
      if (pos) {
        camController.focusOn(pos.x, pos.z);
        emitMinimapNow();
      }
    },
    ejectFollowerByCategory: (category: FollowerCategory) => {
      if (knightManager.ejectFollowerByCategory(category)) {
        generalSystem.selectSpell(null);
        generalSystem.setSelected(false);
        activeSelectedHutId = null;
        hutSystem.setSelectedHutId(null);
        sfx.playKnightSelect();
        syncHudNow();
      }
    },
    toggleTeamAlliance: (team: RivalTeamId) => {
      if (launchOptions?.armageddonChallenge) {
        sfx.playSelect();
        callbacks.onNotice(
          team === 2
            ? 'Elder Shaman (Fire Giant) is always hostile on Armageddon.'
            : 'All tribes except the Elder Shaman are permanently allied on Armageddon.',
        );
        syncHudNow();
        return;
      }
      const labelMap: Record<RivalTeamId, string> = {
        2: 'Red Tribe',
        3: 'Yellow Tribe',
        4: 'Green Tribe',
        5: 'Solar Warlord',
        6: 'Jade Oracle',
        7: 'Iron Dreadlord',
        8: 'Jotunn God of Ice & Snow',
      };
      const label = labelMap[team];
      if (generalSystem.isTeamAllianceLocked(team)) {
        sfx.playSelect();
        callbacks.onNotice(
          `${label} started allied with your tribe — starting alliances cannot be broken.`,
        );
        syncHudNow();
        return;
      }
      const allied = generalSystem.toggleTeamAlliance(team);
      sfx.playSelect();
      callbacks.onNotice(
        allied ? `${label} marked as Ally.` : `${label} marked as Enemy.`,
      );
      syncHudNow();
    },
    focusTeam: (team: 1 | RivalTeamId) => {
      if (team === 1) {
        const gp = generalSystem.getPosition();
        camController.focusOn(gp.x, gp.z);
        emitMinimapNow();
        return;
      }
      const pos = generalSystem.getTeamFocusPosition(team);
      camController.focusOn(pos.x, pos.z);
      emitMinimapNow();
    },
    toggleGateOpen: (buildingId?: string) => {
      const targetId = buildingId ?? activeSelectedHutId ?? hoveredHutId;
      if (!targetId) return;
      const opened = hutSystem.toggleGateOpen(targetId);
      if (opened !== null) {
        sfx.playSelect();
        callbacks.onNotice(opened ? 'Gate opened.' : 'Gate closed.');
        syncHudNow();
      }
    },
    dismantleSelectedHut: (hutId?: string) => {
      const targetId = hutId ?? inspectedHutId ?? activeSelectedHutId;
      if (!targetId) return;
      const res = hutSystem.dismantleHut(targetId);
      if (res) {
        if (activeSelectedHutId === targetId) {
          activeSelectedHutId = null;
        }
        if (inspectedHutId === targetId) {
          inspectedHutId = null;
          hoverCardPinned = false;
        }
        if (hoveredHutId === targetId) {
          hoveredHutId = null;
        }
        releaseDestroyedOccupants(res.ejectedIds, res.doorPos);
        sfx.playDismantle();
        const label =
          res.kind === 'guard_tower'
            ? 'Guard Tower'
            : res.kind === 'warrior_hut'
              ? 'Warrior Training Hut'
              : res.kind === 'firewarrior_hut'
                ? 'Firewarrior Training Hut'
                : res.kind === 'gate'
                  ? 'Gate'
                  : res.kind === 'fence'
                    ? 'Fence'
                    : 'Hut';
        callbacks.onNotice(
          `${label} dismantled — ${res.refundWood} Wood salvaged.`,
        );
        syncHudNow();
      }
    },
    setHoverCardPinned: (pinned: boolean) => {
      hoverCardPinned = pinned;
      if (!pinned) {
        // Allow next pointermove to clear hoveredHutId naturally
      }
    },
    setGridVisible: (visible: boolean) => {
      terrain.setGridVisible(visible);
    },
    prayAtMonument: (monumentId) => {
      const monument = worshipSystem
        .getSnapshots()
        .find((m) => m.id === monumentId);
      if (!monument) return false;
      if (monument.requiresShaman && !isShamanCommander) {
        callbacks.onNotice('Only a Shaman can unlock this monument.');
        return false;
      }
      const started = worshipSystem.startPraying(monumentId);
      if (started) {
        inspectedMonumentId = monumentId;
        worshipSystem.focussedMonumentId(monumentId);
        inspectedHutId = null;
        inspectedWood = null;
        callbacks.onNotice(
          monument.praying
            ? `You stop praying at the ${monument.label}.`
            : `Your followers are praying at the ${monument.label}.`,
        );
        syncHudNow();
      }
      return started;
    },
    focusMonument: (monumentId) => {
      inspectedMonumentId = monumentId;
      worshipSystem.focussedMonumentId(monumentId);
      syncHudNow();
    },
    setEdgeScrollEnabled: (enabled: boolean) => {
      camController.setEdgeScrollEnabled(enabled);
    },
    setSoundEnabled: (enabled: boolean) => {
      sfx.enabled = enabled;
      if (enabled) {
        sfx.preload();
      }
    },
    exportLevelDat: () => {
      const map = terrain.getLevelMap();
      const blob = serializeLevelDatBlob(map);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = map.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    loadLevelDatFile: async (file: File) => {
      const arrayBuffer = await file.arrayBuffer();
      const parsed = parseLevelDatBuffer(arrayBuffer, file.name);
      let { spawnX, spawnZ } = terrain.loadLevelMap(parsed);
      worshipSystem.resetForMap(parsed.entities ?? null);
      worshipSystem.focussedMonumentId(null);
      const safePlayerSpawn = terrain.ensureWalkableLandAt(spawnX, spawnZ);
      spawnX = safePlayerSpawn.x;
      spawnZ = safePlayerSpawn.z;
      currentSpawnX = spawnX;
      currentSpawnZ = spawnZ;
      const enemySpawn = resolveTeam2SpawnPoint(terrain, spawnX, spawnZ);
      const team3Spawn = resolveTeam3SpawnPoint(
        terrain,
        spawnX,
        spawnZ,
        enemySpawn.x,
        enemySpawn.z,
      );
      const team4Spawn = resolveTeam4SpawnPoint(
        terrain,
        spawnX,
        spawnZ,
        enemySpawn.x,
        enemySpawn.z,
        team3Spawn.x,
        team3Spawn.z,
      );
      const datExtraResolved = resolveExtraTeamsForMap(
        terrain,
        null,
        [
          { x: spawnX, z: spawnZ },
          { x: enemySpawn.x, z: enemySpawn.z },
          { x: team3Spawn.x, z: team3Spawn.z },
          { x: team4Spawn.x, z: team4Spawn.z },
        ],
        minActiveTribes,
      );
      ensureSpawnPointHasLand(terrain, enemySpawn);
      ensureSpawnPointHasLand(terrain, team3Spawn);
      ensureSpawnPointHasLand(terrain, team4Spawn);
      for (const p of Object.values(datExtraResolved.extraTeamSpawns)) {
        ensureSpawnPointHasLand(terrain, p);
      }
      for (const t of Object.values(datExtraResolved.extraTeams)) {
        ensureSpawnPointHasLand(terrain, t.spawn);
        if (t.generalPos) ensureSpawnPointHasLand(terrain, t.generalPos);
      }
      woodSystem.resetForMap(terrain);
      hutSystem.resetForMap(
        terrain,
        spawnX,
        spawnZ,
        enemySpawn.x,
        enemySpawn.z,
        team3Spawn.x,
        team3Spawn.z,
        team4Spawn.x,
        team4Spawn.z,
        datExtraResolved.extraTeamSpawns,
      );
      rebuildLevelBuildingModels(null);
      generalSystem.resetForMap(
        terrain,
        spawnX,
        spawnZ,
        enemySpawn.x,
        enemySpawn.z,
        null,
        null,
        team3Spawn.x,
        team3Spawn.z,
        null,
        team4Spawn.x,
        team4Spawn.z,
        null,
        null,
        datExtraResolved.extraTeams,
      );
      generalSystem.setSelected(false);
      knightManager.spawnInitialPairAt(spawnX, spawnZ);
      firestormSystem.reset();
      jormungandSystem.reset();
      fireGiantSystem.setSpawnPoints(null);
      fireGiantSystem.reset();
      ambientPropsSystem.rebuildForMap([
        { x: spawnX, z: spawnZ },
        { x: enemySpawn.x, z: enemySpawn.z },
        { x: team3Spawn.x, z: team3Spawn.z },
        { x: team4Spawn.x, z: team4Spawn.z },
        ...datExtraResolved.extraSpawnPointsList,
      ]);
      hoveredHutId = null;
      inspectedHutId = null;
      inspectedMonumentId = null;
      pointerBuildingId = null;
      pointerTreeId = null;
      hoveredWood = null;
      inspectedWood = null;
      hoverCardPinned = false;
      activeSelectedHutId = null;
      camController.focusOn(spawnX, spawnZ);
      rebuildMinimapTerrain();
      emitLevelMeta();
      emitPlacement();
      syncHudNow();
    },
    restartWorld: () => {
      const mapEntities = terrain.getLevelMap().entities ?? customEntities;
      const safeRestartSpawn = terrain.ensureWalkableLandAt(
        currentSpawnX,
        currentSpawnZ,
      );
      currentSpawnX = safeRestartSpawn.x;
      currentSpawnZ = safeRestartSpawn.z;
      let enemySpawn = resolveTeam2SpawnPoint(
        terrain,
        currentSpawnX,
        currentSpawnZ,
      );
      if (mapEntities?.team2Spawn) {
        const s = terrain.sampleHeight(
          mapEntities.team2Spawn.x,
          mapEntities.team2Spawn.z,
        );
        if (s && s.walkable) {
          enemySpawn = {
            x: mapEntities.team2Spawn.x,
            z: mapEntities.team2Spawn.z,
          };
        }
      }
      let team3Spawn = resolveTeam3SpawnPoint(
        terrain,
        currentSpawnX,
        currentSpawnZ,
        enemySpawn.x,
        enemySpawn.z,
      );
      if (mapEntities?.team3Spawn) {
        const s = terrain.sampleHeight(
          mapEntities.team3Spawn.x,
          mapEntities.team3Spawn.z,
        );
        if (s && s.walkable) {
          team3Spawn = {
            x: mapEntities.team3Spawn.x,
            z: mapEntities.team3Spawn.z,
          };
        }
      }
      let team4Spawn = resolveTeam4SpawnPoint(
        terrain,
        currentSpawnX,
        currentSpawnZ,
        enemySpawn.x,
        enemySpawn.z,
        team3Spawn.x,
        team3Spawn.z,
      );
      if (mapEntities?.team4Spawn) {
        const s = terrain.sampleHeight(
          mapEntities.team4Spawn.x,
          mapEntities.team4Spawn.z,
        );
        if (s && s.walkable) {
          team4Spawn = {
            x: mapEntities.team4Spawn.x,
            z: mapEntities.team4Spawn.z,
          };
        }
      }
      const restartExtraResolved = resolveExtraTeamsForMap(
        terrain,
        mapEntities,
        [
          { x: currentSpawnX, z: currentSpawnZ },
          { x: enemySpawn.x, z: enemySpawn.z },
          { x: team3Spawn.x, z: team3Spawn.z },
          { x: team4Spawn.x, z: team4Spawn.z },
        ],
        minActiveTribes,
      );
      ensureSpawnPointHasLand(terrain, enemySpawn);
      ensureSpawnPointHasLand(terrain, team3Spawn);
      ensureSpawnPointHasLand(terrain, team4Spawn);
      for (const p of Object.values(restartExtraResolved.extraTeamSpawns)) {
        ensureSpawnPointHasLand(terrain, p);
      }
      for (const t of Object.values(restartExtraResolved.extraTeams)) {
        ensureSpawnPointHasLand(terrain, t.spawn);
        if (t.generalPos) ensureSpawnPointHasLand(terrain, t.generalPos);
      }
      for (const gp of [
        mapEntities?.team1General,
        mapEntities?.team2General,
        mapEntities?.team3General,
        mapEntities?.team4General,
        mapEntities?.team5General,
        mapEntities?.team6General,
        mapEntities?.team7General,
        mapEntities?.team8General,
      ]) {
        if (gp) ensureSpawnPointHasLand(terrain, gp);
      }
      woodSystem.resetForMap(
        terrain,
        mapEntities?.trees && mapEntities.trees.length > 0
          ? mapEntities.trees
          : undefined,
      );
      hutSystem.resetForMap(
        terrain,
        currentSpawnX,
        currentSpawnZ,
        enemySpawn.x,
        enemySpawn.z,
        team3Spawn.x,
        team3Spawn.z,
        team4Spawn.x,
        team4Spawn.z,
        restartExtraResolved.extraTeamSpawns,
      );
      hutSystem.setGeneralSpawnPointsVisible(
        mapEntities?.hideGeneralSpawnPoints !== true,
      );
      if (mapEntities?.huts) {
        for (const h of mapEntities.huts) {
          const buildingTeam = h.team ?? 1;
          if (h.kind === 'guard_tower') {
            const tower = hutSystem.placePrebuiltGuardTowerAt(
              h.x,
              h.z,
              buildingTeam,
            );
            if (tower && h.garrisonRole) {
              hutSystem.setGuardTowerGarrisonRole(tower.id, h.garrisonRole);
            }
          } else {
            hutSystem.placePrebuiltHutAt(h.x, h.z, h.stage, buildingTeam);
          }
        }
      }
      rebuildLevelBuildingModels(mapEntities?.levelBuildings);
      generalSystem.resetForMap(
        terrain,
        currentSpawnX,
        currentSpawnZ,
        enemySpawn.x,
        enemySpawn.z,
        mapEntities?.team1General ?? null,
        mapEntities?.team2General ?? null,
        team3Spawn.x,
        team3Spawn.z,
        mapEntities?.team3General ?? null,
        team4Spawn.x,
        team4Spawn.z,
        mapEntities?.team4General ?? null,
        mapEntities?.wildmen ?? null,
        restartExtraResolved.extraTeams,
        mapEntities?.suppressDefaultWildmen ?? false,
        mapEntities?.disableRivalBaseBuilding ?? false,
        mapEntities?.aiProfiles ?? null,
      );
      generalSystem.setSelected(false);
      if (mapEntities?.knights && mapEntities.knights.length > 0) {
        knightManager.spawnCustomPositions(mapEntities.knights);
      } else {
        knightManager.spawnInitialPairAt(currentSpawnX, currentSpawnZ);
      }
      generalSystem.convertWildmenAtTeam1Spawn((wx, wz) => {
        if (knightManager.getTotalPopulation() < MAX_TRIBE_POPULATION) {
          knightManager.spawnKnightAt(wx, wz, null);
        }
      });
      firestormSystem.reset();
      jormungandSystem.reset();
      worshipSystem.resetForMap(mapEntities ?? null);
      worshipSystem.focussedMonumentId(null);
      fireGiantSystem.setSpawnPoints(mapEntities?.fireGiantSpawns ?? null);
      fireGiantSystem.reset();
      ambientPropsSystem.rebuildForMap([
        { x: currentSpawnX, z: currentSpawnZ },
        { x: enemySpawn.x, z: enemySpawn.z },
        { x: team3Spawn.x, z: team3Spawn.z },
        { x: team4Spawn.x, z: team4Spawn.z },
        ...restartExtraResolved.extraSpawnPointsList,
      ]);
      controlGroups.clear();
      prevSpellCharges.clear();
      attackMoveArmed = false;
      ctrlKeyHeld = false;
      placedWhileCtrlHeld = false;
      if (placementDragActive) {
        placementDragActive = false;
        placementDragMoved = false;
        hutSystem.cancelPlacementDrag();
      }
      hoveredHutId = null;
      inspectedHutId = null;
      inspectedMonumentId = null;
      pointerBuildingId = null;
      pointerTreeId = null;
      hoveredWood = null;
      inspectedWood = null;
      hoverCardPinned = false;
      activeSelectedHutId = null;
      camController.focusOn(currentSpawnX, currentSpawnZ + 1.5);
      rebuildMinimapTerrain();
      emitPlacement();
      syncHudNow();
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      clearDragState();
      clearHammerStrikeTimer();
      clearAxeChopTimer();
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);

      cloudPlaneGeo.dispose();
      cloudVeilGeo.dispose();
      cloudLayerLow.mat.dispose();
      cloudLayerMid.mat.dispose();
      cloudLayerHigh.mat.dispose();
      cloudVeilMat.dispose();
      cloudTexWispy.dispose();
      cloudTexCumulus.dispose();
      cloudTexOvercast.dispose();
      cloudTexVeil.dispose();
      mountainCloudGeoLow.dispose();
      mountainCloudGeoHigh.dispose();
      mountainCloudMatLow.dispose();
      mountainCloudMatHigh.dispose();
      mountainCloudTex.dispose();
      rainGeo.dispose();
      rainMat.dispose();

      unsubscribeSpellHotkeys();
      const wAny = window as unknown as { __onTerrainDeform?: typeof onTerrainDeformHook };
      if (wAny.__onTerrainDeform === onTerrainDeformHook) {
        delete wAny.__onTerrainDeform;
      }
      scene.remove(tfRockMesh);
      scene.remove(tfDustMesh);
      tfRockMesh.dispose();
      tfDustMesh.dispose();
      tfRockGeo.dispose();
      tfRockMat.dispose();
      tfDustGeo.dispose();
      tfDustMat.dispose();

      clearLevelBuildingModels();
      scene.remove(levelBuildingModelsGroup);
      camController.dispose();
      firestormSystem.dispose();
      jormungandSystem.dispose();
      fireGiantSystem.dispose();
      ambientPropsSystem.dispose();
      worshipSystem.dispose();
      knightManager.dispose();
      generalSystem.dispose();
      hutSystem.dispose();
      woodSystem.dispose();
      terrain.dispose();
      sfx.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    },
  };
}
