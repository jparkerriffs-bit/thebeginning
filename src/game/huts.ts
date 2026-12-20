import * as THREE from 'three';
import {
  AI_FIREWARRIOR_HUT_BUILD_SECONDS,
  AI_HUT_BUILD_SECONDS,
  AI_TOWER_BUILD_SECONDS,
  AI_WARRIOR_HUT_BUILD_SECONDS,
  BASE_SPROG_TIME_BY_LEVEL,
  BASE_TRIBE_POPULATION_CAP,
  BUILDING_CONSTRUCTION_DURATION,
  FENCE_WOOD_COST,
  FIREWARRIOR_HUT_FOOTPRINT_WORLD,
  FIREWARRIOR_HUT_WOOD_COST,
  FIREWARRIOR_TRAIN_MANA_COST,
  FollowerRole,
  GATE_WOOD_COST,
  GUARD_TOWER_BUILD_RADIUS,
  GUARD_TOWER_WOOD_COST,
  getHutOccupantMultiplier,
  getSprogRequired,
  HUT_AUTO_UPGRADE_PER_SECOND,
  HUT_BUILD_RADIUS,
  HUT_DOOR_SPACING_WORLD,
  HUT_DOOR_TREE_BLOCK_RADIUS,
  HUT_FOOTPRINT_WORLD,
  HUT_MANUAL_WOOD_UPGRADE_NOTCH,
  HUT_MAX_LEVEL,
  HUT_MAX_OCCUPANTS_BY_LEVEL,
  HUT_POP_CAP_BONUS_BY_LEVEL,
  HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL,
  HUT_UPGRADE_REQUIRED,
  HUT_UPGRADE_REQUIRED_BY_LEVEL,
  HUT_UPGRADE_WOOD_COST,
  HUT_WOOD_COST,
  LIGHTNING_BUILDING_FIRE_DURATION,
  LIGHTNING_BUILDING_WOOD_DAMAGE,
  MAX_TRIBE_POPULATION,
  SPAWN_BUILD_RADIUS,
  SPROG_UNITS_PER_SECOND,
  TACTICAL_TILE_WORLD,
  WARRIOR_CALL_TO_ARMS_RADIUS,
  WARRIOR_HUT_WOOD_COST,
  WARRIOR_TRAIN_MANA_COST,
} from './constants';
import {
  buildFirewarriorHutStageVisual,
  buildWarriorHutStageVisual,
  createTrainingHutSharedResources,
} from './trainingHutModels';
import { TerrainSystem } from './terrain';
import {
  createContactShadowTexture,
  createGuardTowerPodTexture,
  createGuardTowerRootBaseTexture,
  createGuardTowerStalkTexture,
  createHutTeamLowerWallTexture,
  createHutTeamSpireTexture,
  createHutThatchTexture,
  createHutWallTexture,
  createLevel1PalisadeTexture,
  createLevel1RoofSkirtTexture,
  createMossyRoofTexture,
  createSpawnPillarReliefTexture,
  createSpawnPillarStoneTexture,
} from './textures';
import { WoodResourceSystem } from './trees';

export type BuildingKind =
  | 'hut'
  | 'fence'
  | 'gate'
  | 'guard_tower'
  | 'warrior_hut'
  | 'firewarrior_hut';
export type BuildingTeam = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type ExtraTeamId = 5 | 6 | 7 | 8;
export type ExtraTeamSpawnsMap = Partial<
  Record<ExtraTeamId, { x: number; z: number }>
>;
export type BuildingOrientation = 'horizontal' | 'vertical';
export type BuildingFacing = 'south' | 'west' | 'north' | 'east';

const BUILDING_FACING_ORDER: readonly BuildingFacing[] = [
  'south',
  'west',
  'north',
  'east',
];

function buildingFacingToYaw(facing: BuildingFacing): number {
  switch (facing) {
    case 'west':
      return -Math.PI / 2;
    case 'north':
      return Math.PI;
    case 'east':
      return Math.PI / 2;
    case 'south':
    default:
      return 0;
  }
}
export type HutStage = 0 | 1 | 2 | 3; // 0 = under construction, 1=Small (or Built Fence/Gate/Guard Tower/Training Hut), 2=Medium, 3=Large
export type GuardTowerGarrisonRole = FollowerRole | 'general';
export const GENERAL_GARRISON_ID = '__team1_general__';

export interface CompletedTrainingRecord {
  hutId: string;
  unitId: string;
  role: 'warrior' | 'firewarrior';
  doorPos: THREE.Vector3;
}

export interface HutAnimatedParts {
  flagMesh?: THREE.Mesh;
  fireFlameOuter?: THREE.Mesh;
  fireFlameInner?: THREE.Mesh;
  brazierFlames?: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
  gateLeftPivot?: THREE.Group;
  gateRightPivot?: THREE.Group;
}

export interface HutEntity {
  id: string;
  kind: BuildingKind;
  team: BuildingTeam;
  orientation: BuildingOrientation;
  group: THREE.Group;
  visualContainer: THREE.Group;
  frontWoodGroup: THREE.Group;
  fireGroup: THREE.Group;
  fireFlames: THREE.Mesh[];
  fireSmokePuffs: THREE.Mesh[];
  hitMesh: THREE.Mesh;
  position: THREE.Vector3;
  doorPosition: THREE.Vector3;
  stage: HutStage;
  woodDelivered: number;
  woodRequired: number;
  woodHp: number;
  maxWoodHp: number;
  fireTimer: number;
  fireDamageAccum?: number;
  frontWoodCount: number; // 0..2 upgrade logs stacked visibly in front of Small/Medium Hut
  constructionProgress: number; // 0..1 active build progress after logs are delivered
  occupantIds: string[];
  enemyOccupants: number;
  sprogProgress: number;
  upgradeProgress: number;
  trainingProgress: number; // Mana accumulated toward training current trainee into Warrior/Firewarrior
  trainingRequired: number;
  garrisonRole: GuardTowerGarrisonRole | null; // Role of lookout in Guard Tower (warrior=Call to Arms, firewarrior=ranged Blast, general=+Spell Range)
  alarmTimer: number; // Remaining seconds of active three-bell Call to Arms alarm on Guard Tower
  alarmRingMesh?: THREE.Mesh;
  generalBeaconMesh?: THREE.Mesh;
  doorBlockedByTree: boolean;
  blockedByPeople: boolean;
  gateOpen: boolean;
  gateOpenAnim: number; // 0 = closed, 1 = open
  animParts: HutAnimatedParts;
}

export interface HutOccupantInfo {
  id: string;
  role: GuardTowerGarrisonRole;
  label: string;
  portraitUrl: string;
  selected?: boolean;
}

export interface HutHoverSnapshot {
  id: string;
  kind: BuildingKind;
  team: BuildingTeam;
  orientation: BuildingOrientation;
  screenX: number;
  screenY: number;
  stage: HutStage;
  woodDelivered: number;
  woodRequired: number;
  woodHp: number;
  maxWoodHp: number;
  onFire: boolean;
  frontWoodCount: number;
  frontWoodRequired: number;
  constructionPct: number; // 0..1 construction progress on plan
  occupants: number;
  maxOccupants: number;
  occupantList?: HutOccupantInfo[];
  queuedTrainees?: number;
  knightPortraitUrl?: string;
  baseSprogTime: number;
  breedingPct: number; // 0..1 (Green bar)
  upgradePct: number; // 0..1 (Red bar)
  trainingPct: number; // 0..1 training mana progress
  isTraining: boolean;
  garrisonRole: GuardTowerGarrisonRole | null;
  alarmActive: boolean;
  occupantMultiplier: number;
  popCapBonus: number;
  restingManaMultiplier: number;
  doorBlockedByTree: boolean;
  blockedByPeople: boolean;
  gateOpen: boolean;
}

export interface SelectedHutSnapshot {
  id: string;
  kind: BuildingKind;
  team: BuildingTeam;
  orientation: BuildingOrientation;
  stage: HutStage;
  woodDelivered: number;
  woodRequired: number;
  woodHp: number;
  maxWoodHp: number;
  onFire: boolean;
  frontWoodCount: number;
  frontWoodRequired: number;
  constructionPct: number; // 0..1 construction progress on plan
  occupants: number;
  maxOccupants: number;
  baseSprogTime: number;
  breedingPct: number;
  upgradePct: number;
  trainingPct: number;
  isTraining: boolean;
  garrisonRole: GuardTowerGarrisonRole | null;
  alarmActive: boolean;
  occupantMultiplier: number;
  popCapBonus: number;
  restingManaMultiplier: number;
  doorBlockedByTree: boolean;
  blockedByPeople: boolean;
  gateOpen: boolean;
}

export type PlacementBlockReason =
  | 'radius'
  | 'scorched'
  | 'slope'
  | 'spawn'
  | 'structure'
  | 'tree'
  | 'blocked';

export interface PlacementBlocker {
  id: string;
  kind: BuildingKind;
  team: number;
  dist: number;
}

export interface HutSystem {
  group: THREE.Group;
  spawnPointPosition: THREE.Vector3;
  enemySpawnPointPosition: THREE.Vector3;
  team3SpawnPointPosition: THREE.Vector3;
  team4SpawnPointPosition: THREE.Vector3;
  getTeamSpawnPosition: (team: BuildingTeam) => THREE.Vector3 | null;
  setGeneralSpawnPointsVisible: (visible: boolean) => void;
  getClickableTargets: () => THREE.Object3D[];
  getHutByObject: (obj: THREE.Object3D) => HutEntity | null;
  getHutById: (id: string) => HutEntity | null;
  getAllHuts: () => HutEntity[];
  findNearestUnfinishedHut: (from: THREE.Vector3) => HutEntity | null;
  setPlacementMode: (kind: BuildingKind | null) => void;
  getPlacementKind: () => BuildingKind | null;
  isPlacementMode: () => boolean;
  getPlacementOrientation: () => BuildingOrientation;
  getPlacementFacing: () => BuildingFacing;
  togglePlacementOrientation: () => BuildingOrientation;
  updatePlacementPreview: (worldPoint: THREE.Vector3 | null) => boolean;
  getPlacementBlocker: () => PlacementBlocker | null;
  beginPlacementDrag: (startPoint: THREE.Vector3) => void;
  updatePlacementDrag: (endPoint: THREE.Vector3) => {
    totalSlots: number;
    validSlots: number;
    totalWoodCost: number;
  };
  commitPlacementDrag: (keepPlacementMode?: boolean) => {
    entities: HutEntity[];
    reason?: PlacementBlockReason;
    blocker?: PlacementBlocker;
  };
  cancelPlacementDrag: () => void;
  isPlacementDragging: () => boolean;
  tryPlaceHutAt: (
    worldPoint: THREE.Vector3,
    keepPlacementMode?: boolean,
  ) => {
    entity: HutEntity | null;
    reason?: PlacementBlockReason;
    blocker?: PlacementBlocker;
  };
  addScorchedLandZone: (
    x: number,
    z: number,
    radius: number,
    duration: number,
    intensity?: 'earthquake' | 'volcano' | 'firestorm',
  ) => void;
  isPointOnScorchedLand: (x: number, z: number, padding?: number) => boolean;
  placePrebuiltHutAt: (
    x: number,
    z: number,
    stage?: 1 | 2 | 3,
    team?: BuildingTeam,
  ) => HutEntity | null;
  placePrebuiltGuardTowerAt: (
    x: number,
    z: number,
    team?: BuildingTeam,
  ) => HutEntity | null;
  placeTeamBuildingPlanAt: (
    x: number,
    z: number,
    kind: 'hut' | 'guard_tower' | 'warrior_hut' | 'firewarrior_hut',
    team: BuildingTeam,
  ) => HutEntity | null;
  advanceTeamBuildingWork: (
    hutId: string,
    dt: number,
  ) => { completedNow: boolean };
  deliverWoodToHut: (hutId: string) => {
    completedNow: boolean;
    readyToBuild: boolean;
    upgradedNow: boolean;
    repairedNow?: boolean;
    needsMoreRepair?: boolean;
    placedFrontWood: boolean;
    frontWoodFull: boolean;
    frontWoodCount: number;
    blockedByTree: boolean;
  };
  advanceConstruction: (
    hutId: string,
    dt: number,
    blockedByPeople?: boolean,
  ) => {
    completedNow: boolean;
    blockedByPeople: boolean;
  };
  updatePlanOccupancy: (
    peoplePositions: ReadonlyArray<{ x: number; z: number }>,
  ) => void;
  toggleGateOpen: (buildingId: string) => boolean | null;
  isPointBlockedByWall: (x: number, z: number) => boolean;
  addOccupant: (hutId: string, knightId: string) => boolean;
  removeOccupant: (hutId: string, knightId?: string) => string | null;
  dismantleHut: (
    hutId: string,
  ) => { ejectedIds: string[]; doorPos: THREE.Vector3; refundWood: number; kind: BuildingKind } | null;
  igniteBuildingsInRadius: (
    x: number,
    z: number,
    radius: number,
  ) => {
    hitCount: number;
    destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }>;
    ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }>;
  };
  damageBuildingsInRadius: (
    x: number,
    z: number,
    radius: number,
    woodDamage: number,
    ignite?: boolean,
    excludeTeam?: BuildingTeam,
    maxDestroyCount?: number,
    isTeamImmune?: (team: BuildingTeam) => boolean,
    scatterWood?: boolean,
  ) => {
    hitCount: number;
    destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }>;
    ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }>;
    evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }>;
  };
  evictOccupantsInRadius: (
    x: number,
    z: number,
    radius: number,
    excludeTeam?: BuildingTeam,
    isTeamImmune?: (team: BuildingTeam) => boolean,
  ) => {
    ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }>;
    evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }>;
  };
  damageBuildingsInLine: (
    x: number,
    z: number,
    halfLength: number,
    halfWidth: number,
    orientation: 'horizontal' | 'vertical',
    woodDamage: number,
    ignite?: boolean,
    excludeTeam?: BuildingTeam,
    maxDestroyCount?: number,
    isTeamImmune?: (team: BuildingTeam) => boolean,
  ) => {
    hitCount: number;
    destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }>;
    ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }>;
    evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }>;
  };
  destroySubmergedBuildings: () => Array<{
    id: string;
    kind: BuildingKind;
    team: BuildingTeam;
    ejectedIds: string[];
    doorPos: THREE.Vector3;
  }>;
  erodeBuildingsInRadius: (
    x: number,
    z: number,
    radius: number,
    pulseIndex: number,
  ) => {
    poppedCount: number;
    poppedPositions: THREE.Vector3[];
    destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }>;
    ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }>;
    evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }>;
  };
  damageBuildingById: (
    hutId: string,
    woodDamage: number,
    ignite?: boolean,
  ) => {
    hit: boolean;
    destroyed?: {
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    };
    ejected?: {
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    };
    evictedEnemies?: {
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    };
  };
  setGuardTowerGarrisonRole: (
    hutId: string,
    role: GuardTowerGarrisonRole | null,
  ) => void;
  setGuardTowerAlarm: (hutId: string, active: boolean, duration?: number) => void;
  getAlarmingGuardTowers: () => Array<{
    id: string;
    position: THREE.Vector3;
    radius: number;
    alarmTimer: number;
  }>;
  drainCompletedTrainees: () => CompletedTrainingRecord[];
  setSelectedHutId: (hutId: string | null) => void;
  setHoveredHutId: (hutId: string | null) => void;
  getSelectedHutId: () => string | null;
  getSelectedHutSnapshot: (totalPopulation: number) => SelectedHutSnapshot | null;
  getHoveredHutSnapshot: (
    hutId: string | null,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
    totalPopulation: number,
  ) => HutHoverSnapshot | null;
  update: (
    delta: number,
    elapsed: number,
    totalPopulation: number,
    onBreedKnight: (hut: HutEntity) => void,
    onBreedEnemyKnight?: (hut: HutEntity) => void,
    teamPopulations?: Partial<Record<BuildingTeam, number>>,
  ) => void;
  getActiveTrainingHutIds: () => string[];
  allocateTrainingMana: (totalTrainingMana: number) => number;
  getTeamPopulationCap: (team: BuildingTeam) => number;
  resetForMap: (
    terrain: TerrainSystem,
    spawnX: number,
    spawnZ: number,
    enemySpawnX?: number,
    enemySpawnZ?: number,
    team3SpawnX?: number,
    team3SpawnZ?: number,
    team4SpawnX?: number,
    team4SpawnZ?: number,
    extraTeamSpawns?: ExtraTeamSpawnsMap,
  ) => void;
  dispose: () => void;
}

/**
 * Returns true if world coordinate (x, z) is standing inside a building plan's footprint.
 */
export function isPointOnBuildingPlan(
  building: HutEntity,
  x: number,
  z: number,
): boolean {
  const dx = x - building.position.x;
  const dz = z - building.position.z;
  if (building.kind === 'firewarrior_hut') {
    return Math.hypot(dx, dz) < 3.85;
  }
  if (building.kind === 'guard_tower') {
    return Math.hypot(dx, dz) < 2.05;
  }
  if (building.kind === 'hut' || building.kind === 'warrior_hut') {
    return Math.hypot(dx, dz) < 2.75;
  }
  const along = building.orientation === 'horizontal' ? Math.abs(dx) : Math.abs(dz);
  const across = building.orientation === 'horizontal' ? Math.abs(dz) : Math.abs(dx);
  return along < 2.85 && across < 1.15;
}

interface SharedHutMaterials {
  thatchMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  timberMat: THREE.MeshStandardMaterial;
  fenceWoodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  blueBandMat: THREE.MeshStandardMaterial;
  bluePotMat: THREE.MeshStandardMaterial;
  blueFlagMat: THREE.MeshStandardMaterial;
  redBandMat: THREE.MeshStandardMaterial;
  redFlagMat: THREE.MeshStandardMaterial;
  sunBandMat: THREE.MeshStandardMaterial;
  sunFlagMat: THREE.MeshStandardMaterial;
  greenBandMat: THREE.MeshStandardMaterial;
  greenFlagMat: THREE.MeshStandardMaterial;
  solarBandMat: THREE.MeshStandardMaterial;
  solarFlagMat: THREE.MeshStandardMaterial;
  jadeBandMat: THREE.MeshStandardMaterial;
  jadeFlagMat: THREE.MeshStandardMaterial;
  dreadBandMat: THREE.MeshStandardMaterial;
  dreadFlagMat: THREE.MeshStandardMaterial;
  glacierBandMat: THREE.MeshStandardMaterial;
  glacierFlagMat: THREE.MeshStandardMaterial;
  goldTrimMat: THREE.MeshStandardMaterial;
  doorWoodMat: THREE.MeshStandardMaterial;
  doorDarkMat: THREE.MeshStandardMaterial;
  dirtPadMat: THREE.MeshStandardMaterial;
  fireOuterMat: THREE.MeshBasicMaterial;
  fireInnerMat: THREE.MeshBasicMaterial;
  smokeMat: THREE.MeshBasicMaterial;
  charSmokeMat: THREE.MeshBasicMaterial;
  thatchTex: THREE.CanvasTexture;
  wallTex: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  contactShadowMat: THREE.MeshBasicMaterial;
  palisadeTex: THREE.CanvasTexture;
  palisadeMat: THREE.MeshStandardMaterial;
  roofSkirtTex: THREE.CanvasTexture;
  roofSkirtMat: THREE.MeshStandardMaterial;
  mossyRoofTex: THREE.CanvasTexture;
  mossyRoofMat: THREE.MeshStandardMaterial;
  clerestoryDarkMat: THREE.MeshStandardMaterial;
  stuccoMat: THREE.MeshStandardMaterial;
  guardTowerRootTex: THREE.CanvasTexture;
  guardTowerRootMat: THREE.MeshStandardMaterial;
  guardTowerPodTex1: THREE.CanvasTexture;
  guardTowerPodTex2: THREE.CanvasTexture;
  guardTowerPodTex3: THREE.CanvasTexture;
  guardTowerPodTex4: THREE.CanvasTexture;
  guardTowerPodTex5: THREE.CanvasTexture;
  guardTowerPodTex6: THREE.CanvasTexture;
  guardTowerPodTex7: THREE.CanvasTexture;
  guardTowerPodTex8: THREE.CanvasTexture;
  guardTowerPodMat1: THREE.MeshStandardMaterial;
  guardTowerPodMat2: THREE.MeshStandardMaterial;
  guardTowerPodMat3: THREE.MeshStandardMaterial;
  guardTowerPodMat4: THREE.MeshStandardMaterial;
  guardTowerPodMat5: THREE.MeshStandardMaterial;
  guardTowerPodMat6: THREE.MeshStandardMaterial;
  guardTowerPodMat7: THREE.MeshStandardMaterial;
  guardTowerPodMat8: THREE.MeshStandardMaterial;
  guardTowerStalkTex1: THREE.CanvasTexture;
  guardTowerStalkTex2: THREE.CanvasTexture;
  guardTowerStalkTex3: THREE.CanvasTexture;
  guardTowerStalkTex4: THREE.CanvasTexture;
  guardTowerStalkTex5: THREE.CanvasTexture;
  guardTowerStalkTex6: THREE.CanvasTexture;
  guardTowerStalkTex7: THREE.CanvasTexture;
  guardTowerStalkTex8: THREE.CanvasTexture;
  guardTowerStalkMat1: THREE.MeshStandardMaterial;
  guardTowerStalkMat2: THREE.MeshStandardMaterial;
  guardTowerStalkMat3: THREE.MeshStandardMaterial;
  guardTowerStalkMat4: THREE.MeshStandardMaterial;
  guardTowerStalkMat5: THREE.MeshStandardMaterial;
  guardTowerStalkMat6: THREE.MeshStandardMaterial;
  guardTowerStalkMat7: THREE.MeshStandardMaterial;
  guardTowerStalkMat8: THREE.MeshStandardMaterial;
  hutLowerWallTex1: THREE.CanvasTexture;
  hutLowerWallTex2: THREE.CanvasTexture;
  hutLowerWallTex3: THREE.CanvasTexture;
  hutLowerWallTex4: THREE.CanvasTexture;
  hutLowerWallTex5: THREE.CanvasTexture;
  hutLowerWallTex6: THREE.CanvasTexture;
  hutLowerWallTex7: THREE.CanvasTexture;
  hutLowerWallTex8: THREE.CanvasTexture;
  hutLowerWallMat1: THREE.MeshStandardMaterial;
  hutLowerWallMat2: THREE.MeshStandardMaterial;
  hutLowerWallMat3: THREE.MeshStandardMaterial;
  hutLowerWallMat4: THREE.MeshStandardMaterial;
  hutLowerWallMat5: THREE.MeshStandardMaterial;
  hutLowerWallMat6: THREE.MeshStandardMaterial;
  hutLowerWallMat7: THREE.MeshStandardMaterial;
  hutLowerWallMat8: THREE.MeshStandardMaterial;
  hutSpireTex1: THREE.CanvasTexture;
  hutSpireTex2: THREE.CanvasTexture;
  hutSpireTex3: THREE.CanvasTexture;
  hutSpireTex4: THREE.CanvasTexture;
  hutSpireTex5: THREE.CanvasTexture;
  hutSpireTex6: THREE.CanvasTexture;
  hutSpireTex7: THREE.CanvasTexture;
  hutSpireTex8: THREE.CanvasTexture;
  hutSpireMat1: THREE.MeshStandardMaterial;
  hutSpireMat2: THREE.MeshStandardMaterial;
  hutSpireMat3: THREE.MeshStandardMaterial;
  hutSpireMat4: THREE.MeshStandardMaterial;
  hutSpireMat5: THREE.MeshStandardMaterial;
  hutSpireMat6: THREE.MeshStandardMaterial;
  hutSpireMat7: THREE.MeshStandardMaterial;
  hutSpireMat8: THREE.MeshStandardMaterial;
  sandyPlotMat: THREE.MeshStandardMaterial;
}

// ============================================================================
// CURVED CARVED STONE MONOLITH RING FOR GENERAL SPAWN POINT (REINCARNATION SITE)
// No brown/stone ground disc underneath — surrounds the General directly on the
// terrain with 8 inward-arching carved tribal stone monolith pillars.
// ============================================================================
function createCurvedMonolithPillarGeometry(): THREE.BufferGeometry {
  // Lower-profile curved tribal monolith profile (shorter height so the General stands clearly inside)
  const slices: Array<{
    y: number;
    zIn: number;
    zOut: number;
    hw: number;
    v: number;
  }> = [
    { y: -0.05, zIn: -0.16, zOut: 0.28, hw: 0.42, v: 0.0 },
    { y: 0.18, zIn: -0.11, zOut: 0.31, hw: 0.41, v: 0.16 },
    { y: 0.40, zIn: -0.09, zOut: 0.32, hw: 0.40, v: 0.34 },
    { y: 0.62, zIn: -0.14, zOut: 0.26, hw: 0.38, v: 0.52 },
    { y: 0.84, zIn: -0.25, zOut: 0.15, hw: 0.35, v: 0.70 },
    { y: 1.04, zIn: -0.38, zOut: 0.01, hw: 0.32, v: 0.86 },
    { y: 1.22, zIn: -0.52, zOut: -0.16, hw: 0.28, v: 1.0 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number],
  ) => {
    positions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    uvs.push(...uv0, ...uv1, ...uv2, ...uv0, ...uv2, ...uv3);
  };

  // Group 0: Inner curved face (facing -Z toward the General at center) -> carved tribal relief
  const group0Start = 0;
  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    // Outward normal points toward -Z (right-hand rule: +X -> -X at bottom, then up to top)
    pushQuad(
      [a.hw, a.y, a.zIn],
      [-a.hw, a.y, a.zIn],
      [-b.hw, b.y, b.zIn],
      [b.hw, b.y, b.zIn],
      [0, a.v],
      [1, a.v],
      [1, b.v],
      [0, b.v],
    );
  }
  const group0Count = positions.length / 3 - group0Start;

  // Group 1: Outer back face, left & right sides, top cap, and bottom cap -> weathered mossy stone
  const group1Start = positions.length / 3;
  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    // Outer back face (+Z)
    pushQuad(
      [-a.hw, a.y, a.zOut],
      [a.hw, a.y, a.zOut],
      [b.hw, b.y, b.zOut],
      [-b.hw, b.y, b.zOut],
      [0, a.v],
      [1, a.v],
      [1, b.v],
      [0, b.v],
    );
    // Left side face (-X)
    pushQuad(
      [-a.hw, a.y, a.zIn],
      [-a.hw, a.y, a.zOut],
      [-b.hw, b.y, b.zOut],
      [-b.hw, b.y, b.zIn],
      [0, a.v],
      [0.55, a.v],
      [0.55, b.v],
      [0, b.v],
    );
    // Right side face (+X)
    pushQuad(
      [a.hw, a.y, a.zOut],
      [a.hw, a.y, a.zIn],
      [b.hw, b.y, b.zIn],
      [b.hw, b.y, b.zOut],
      [0, a.v],
      [0.55, a.v],
      [0.55, b.v],
      [0, b.v],
    );
  }

  // Top beveled cap (+Y)
  const top = slices[slices.length - 1];
  pushQuad(
    [-top.hw, top.y, top.zOut],
    [top.hw, top.y, top.zOut],
    [top.hw, top.y, top.zIn],
    [-top.hw, top.y, top.zIn],
    [0, 0.82],
    [1, 0.82],
    [1, 1],
    [0, 1],
  );

  // Bottom cap (-Y)
  const bot = slices[0];
  pushQuad(
    [-bot.hw, bot.y, bot.zIn],
    [bot.hw, bot.y, bot.zIn],
    [bot.hw, bot.y, bot.zOut],
    [-bot.hw, bot.y, bot.zOut],
    [0, 0],
    [1, 0],
    [1, 0.18],
    [0, 0.18],
  );

  const group1Count = positions.length / 3 - group1Start;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.addGroup(group0Start, group0Count, 0);
  geo.addGroup(group1Start, group1Count, 1);
  geo.computeVertexNormals();
  return geo;
}

export function createGeneralSpawnPointMesh(
  team:
    | 'team1'
    | 'team2'
    | 'team3'
    | 'team4'
    | 'team5'
    | 'team6'
    | 'team7'
    | 'team8' = 'team1',
): {
  group: THREE.Group;
} {
  const root = new THREE.Group();

  const reliefTex = createSpawnPillarReliefTexture(team);
  const stoneTex = createSpawnPillarStoneTexture(team);

  const reliefMat = new THREE.MeshStandardMaterial({
    map: reliefTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.9,
    metalness: 0.04,
  });

  // Ring of 8 shorter inward-arching carved stone monolith totems surrounding the General
  const pillarGeo = createCurvedMonolithPillarGeometry();
  const pillarMats = [reliefMat, stoneMat];
  const pillarCount = 8;
  const ringRadius = 3.45;

  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * ringRadius;
    const pz = Math.sin(angle) * ringRadius;

    const pillar = new THREE.Mesh(pillarGeo, pillarMats);
    pillar.position.set(px, 0, pz);
    pillar.scale.set(1.04, 0.92, 1.04);
    // Rotate so local -Z (carved relief face & inward curve) faces straight toward (0, 0)
    pillar.rotation.y = Math.PI / 2 - angle;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);
  }

  // Ring of weathered stones encircling the outside of the General Spawn totems
  const outerBoulderGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const outerSlabGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const outerStoneCount = 16;
  const outerRadius = ringRadius + 0.88;
  for (let i = 0; i < outerStoneCount; i++) {
    const angle = (i / outerStoneCount) * Math.PI * 2 + (i % 2 === 0 ? 0.04 : -0.05);
    const radialJitter = i % 2 === 0 ? 0.06 : 0.22;
    const r = outerRadius + radialJitter;
    const sx = Math.cos(angle) * r;
    const sz = Math.sin(angle) * r;

    const useLarger = i % 2 === 0;
    const stone = new THREE.Mesh(
      useLarger ? outerBoulderGeo : outerSlabGeo,
      stoneMat,
    );
    const scaleX = useLarger ? 1.15 + (i % 3) * 0.14 : 0.92 + (i % 3) * 0.12;
    const scaleY = useLarger ? 0.56 + (i % 3) * 0.08 : 0.44 + (i % 2) * 0.09;
    const scaleZ = useLarger ? 0.96 + ((i + 1) % 3) * 0.12 : 0.85 + (i % 3) * 0.1;
    stone.scale.set(scaleX, scaleY, scaleZ);
    stone.position.set(sx, scaleY * 0.24 - 0.04, sz);
    stone.rotation.set(
      ((i * 19) % 7) * 0.06 - 0.18,
      angle + ((i * 13) % 5) * 0.22,
      ((i * 11) % 5) * 0.05 - 0.12,
    );
    stone.castShadow = true;
    stone.receiveShadow = true;
    root.add(stone);
  }

  return { group: root };
}

// ============================================================================
// CLASSIC ROUND THATCHED TRIBAL HUT BUILDER (STAGES 0, 1, 2, 3)
// Grounded directly on the terrain with no brown circular base disc underneath.
// Features woven wattle-and-daub cylinder walls, flared golden straw thatch
// roofs, tribal blue bands & pottery jars, timber porch doorways, yard fences,
// stone campfire, chimney smoke puffs when full, and fluttering blue flags.
// ============================================================================

function addCampfire(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  x: number,
  z: number,
  animParts: HutAnimatedParts,
): void {
  const fireGroup = new THREE.Group();
  fireGroup.position.set(x, 0.04, z);

  const stoneGeo = new THREE.DodecahedronGeometry(0.12, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = new THREE.Mesh(stoneGeo, mats.stoneMat);
    s.position.set(Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42);
    s.scale.set(1.1, 0.72, 0.95);
    s.rotation.y = a;
    s.castShadow = true;
    s.receiveShadow = true;
    fireGroup.add(s);
  }

  const logGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.64, 6);
  logGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(logGeo, mats.timberMat);
    log.rotation.y = (i / 4) * Math.PI + 0.2;
    log.rotation.x = 0.14;
    log.position.y = 0.07 + (i % 2) * 0.04;
    log.castShadow = true;
    fireGroup.add(log);
  }

  const outer = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.68, 6),
    mats.fireOuterMat,
  );
  outer.position.y = 0.36;
  fireGroup.add(outer);

  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.42, 6),
    mats.fireInnerMat,
  );
  inner.position.y = 0.28;
  fireGroup.add(inner);

  animParts.fireFlameOuter = outer;
  animParts.fireFlameInner = inner;
  parent.add(fireGroup);
}

function addHutDoorway(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  wallRadius: number,
  scale: number,
): void {
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, wallRadius - 0.04);
  doorGroup.scale.setScalar(scale);

  // Stone threshold step
  const step = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.14, 0.66),
    mats.stoneMat,
  );
  step.position.set(0, 0.06, 0.26);
  step.receiveShadow = true;
  doorGroup.add(step);

  // Recessed dark interior opening
  const opening = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.08, 0.18),
    mats.doorDarkMat,
  );
  opening.position.set(0, 0.58, 0.02);
  doorGroup.add(opening);

  // Wooden door planks slightly ajar inside frame
  const doorPlank = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.02, 0.08),
    mats.doorWoodMat,
  );
  doorPlank.position.set(0, 0.56, 0.07);
  doorGroup.add(doorPlank);

  // Twin vertical timber jamb posts + top lintel
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.095, 1.24, 7),
      mats.timberMat,
    );
    jamb.position.set(sx * 0.44, 0.62, 0.2);
    jamb.castShadow = true;
    doorGroup.add(jamb);
  }
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.14, 0.22),
    mats.timberMat,
  );
  lintel.position.set(0, 1.22, 0.2);
  lintel.castShadow = true;
  doorGroup.add(lintel);

  // Tribal blue lintel accent strip
  const blueTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 0.08, 0.24),
    mats.blueBandMat,
  );
  blueTrim.position.set(0, 1.14, 0.21);
  doorGroup.add(blueTrim);

  // Small sloped thatched porch overhang
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.1, 0.66),
    mats.thatchMat,
  );
  awning.position.set(0, 1.38, 0.28);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  doorGroup.add(awning);

  parent.add(doorGroup);
}

function addBluePot(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  x: number,
  z: number,
  scale = 1,
): void {
  const pot = new THREE.Group();
  pot.position.set(x, 0.02, z);
  pot.scale.setScalar(scale);

  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    mats.bluePotMat,
  );
  belly.scale.set(1, 1.15, 1);
  belly.position.y = 0.24;
  belly.castShadow = true;
  pot.add(belly);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.11, 0.16, 10),
    mats.bluePotMat,
  );
  neck.position.y = 0.48;
  pot.add(neck);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.028, 6, 10),
    mats.goldTrimMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.55;
  pot.add(rim);

  parent.add(pot);
}

function addChimneyAndSmoke(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  x: number,
  baseY: number,
  z: number,
  height: number,
  animParts: HutAnimatedParts,
): void {
  const stack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.22, height, 8),
    mats.stoneMat,
  );
  stack.position.set(x, baseY + height * 0.5, z);
  stack.castShadow = true;
  stack.receiveShadow = true;
  parent.add(stack);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.19, 0.09, 8),
    mats.stoneMat,
  );
  rim.position.set(x, baseY + height + 0.03, z);
  parent.add(rim);

  const flue = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.04, 8),
    mats.doorDarkMat,
  );
  flue.position.set(x, baseY + height + 0.07, z);
  parent.add(flue);

  const smokeY = baseY + height + 0.2;
  addSmokePlumePuffs(parent, mats, x, smokeY, z, animParts, 9);
}

function addSmokePlumePuffs(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  x: number,
  smokeY: number,
  z: number,
  animParts: HutAnimatedParts,
  puffCount = 9,
): void {
  for (let i = 0; i < puffCount; i++) {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.03, 1),
      mats.smokeMat,
    );
    puff.position.set(x, smokeY + i * 0.25, z);
    puff.visible = false;
    puff.userData.baseX = x;
    puff.userData.baseY = smokeY;
    puff.userData.baseZ = z;
    puff.userData.phase = i / puffCount;
    puff.userData.seed = i * 1.7;
    puff.userData.puffIndex = i;
    parent.add(puff);
    animParts.smokePuffs.push(puff);
  }
}

function addHutBanner(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  x: number,
  y: number,
  z: number,
  poleHeight: number,
  animParts: HutAnimatedParts,
): void {
  const poleGroup = new THREE.Group();
  poleGroup.position.set(x, y, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, poleHeight, 6),
    mats.timberMat,
  );
  pole.position.y = poleHeight * 0.5;
  pole.castShadow = true;
  poleGroup.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 6),
    mats.goldTrimMat,
  );
  finial.position.y = poleHeight + 0.05;
  poleGroup.add(finial);

  const flagGeo = new THREE.PlaneGeometry(0.92, 0.52, 5, 1);
  flagGeo.translate(0.46, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, mats.blueFlagMat);
  flagMesh.position.set(0.03, poleHeight - 0.32, 0);
  flagMesh.castShadow = true;
  poleGroup.add(flagMesh);
  animParts.flagMesh = flagMesh;

  parent.add(poleGroup);
}

function addYardFenceArc(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  radius: number,
  startAngle: number,
  endAngle: number,
  postCount: number,
): void {
  const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.86, 6);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < postCount; i++) {
    const t = postCount === 1 ? 0 : i / (postCount - 1);
    const a = startAngle + (endAngle - startAngle) * t;
    const px = Math.cos(a) * radius;
    const pz = Math.sin(a) * radius;
    pts.push(new THREE.Vector3(px, 0.54, pz));

    const post = new THREE.Mesh(postGeo, mats.fenceWoodMat);
    post.position.set(px, 0.42, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    parent.add(post);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a).normalize();
    for (const ry of [0.34, 0.62]) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, len, 5),
        mats.fenceWoodMat,
      );
      rail.position.set(mid.x, ry, mid.z);
      rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      rail.castShadow = true;
      parent.add(rail);
    }
  }
}

/**
 * Creates a sloped/battered dark-timber palisade wall panel (wider at base,
 * narrower at top) matching the compound perimeter walls in the reference huts.
 */
function createBatteredPalisadePanelGeometry(
  length: number,
  height: number,
  baseThick = 0.34,
  topThick = 0.14,
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const hb = baseThick * 0.5;
  const ht = topThick * 0.5;
  const uRep = Math.max(0.5, length / 2.2);

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    u0: number,
    u1: number,
  ) => {
    positions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    uvs.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  };

  // Front (+Z) sloped face
  pushQuad([-hl, 0, hb], [hl, 0, hb], [hl, height, ht], [-hl, height, ht], 0, uRep);
  // Back (-Z) sloped face
  pushQuad([hl, 0, -hb], [-hl, 0, -hb], [-hl, height, -ht], [hl, height, -ht], 0, uRep);
  // Top ridge (+Y)
  pushQuad([-hl, height, ht], [hl, height, ht], [hl, height, -ht], [-hl, height, -ht], 0, uRep);
  // Left end cap (-X)
  pushQuad([-hl, 0, -hb], [-hl, 0, hb], [-hl, height, ht], [-hl, height, -ht], 0, 0.25);
  // Right end cap (+X)
  pushQuad([hl, 0, hb], [hl, 0, -hb], [hl, height, -ht], [hl, height, ht], 0, 0.25);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wraps the hut compound in sloped dark-timber palisade wall segments with an
 * open front entrance gateway facing South (+Z).
 */
function addHutPalisadeEnclosure(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  radiusX: number,
  radiusZ: number,
  wallHeight: number,
  frontGapHalfWidth: number,
): void {
  // Ordered clockwise vertices around perimeter leaving South (+Z) entry open
  const pts: Array<[number, number]> = [
    [-frontGapHalfWidth, radiusZ],
    [-radiusX * 0.96, radiusZ * 0.88],
    [-radiusX, -radiusZ * 0.08],
    [-radiusX * 0.68, -radiusZ * 0.94],
    [radiusX * 0.68, -radiusZ * 0.94],
    [radiusX, -radiusZ * 0.08],
    [radiusX * 0.96, radiusZ * 0.88],
    [frontGapHalfWidth, radiusZ],
  ];

  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.25) continue;
    const panel = new THREE.Mesh(
      createBatteredPalisadePanelGeometry(segLen + 0.14, wallHeight, 0.36, 0.14),
      mats.palisadeMat,
    );
    panel.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    panel.rotation.y = -Math.atan2(dz, dx);
    panel.castShadow = true;
    panel.receiveShadow = true;
    parent.add(panel);
  }
}

function getTeamBandMat(
  team: BuildingTeam,
  mats: SharedHutMaterials,
): THREE.MeshStandardMaterial {
  if (team === 8) return mats.glacierBandMat;
  if (team === 7) return mats.dreadBandMat;
  if (team === 6) return mats.jadeBandMat;
  if (team === 5) return mats.solarBandMat;
  if (team === 4) return mats.greenBandMat;
  if (team === 3) return mats.sunBandMat;
  if (team === 2) return mats.redBandMat;
  return mats.blueBandMat;
}

function getTeamHutLowerWallMat(
  team: BuildingTeam,
  mats: SharedHutMaterials,
): THREE.MeshStandardMaterial {
  if (team === 8) return mats.hutLowerWallMat8;
  if (team === 7) return mats.hutLowerWallMat7;
  if (team === 6) return mats.hutLowerWallMat6;
  if (team === 5) return mats.hutLowerWallMat5;
  if (team === 4) return mats.hutLowerWallMat4;
  if (team === 3) return mats.hutLowerWallMat3;
  if (team === 2) return mats.hutLowerWallMat2;
  return mats.hutLowerWallMat1;
}

function getTeamHutSpireMat(
  team: BuildingTeam,
  mats: SharedHutMaterials,
): THREE.MeshStandardMaterial {
  if (team === 8) return mats.hutSpireMat8;
  if (team === 7) return mats.hutSpireMat7;
  if (team === 6) return mats.hutSpireMat6;
  if (team === 5) return mats.hutSpireMat5;
  if (team === 4) return mats.hutSpireMat4;
  if (team === 3) return mats.hutSpireMat3;
  if (team === 2) return mats.hutSpireMat2;
  return mats.hutSpireMat1;
}

function getTeamHutRoofMat(
  team: BuildingTeam,
  mats: SharedHutMaterials,
): THREE.MeshStandardMaterial {
  // Team 2 (Red), Team 4 (Green), Team 6 (Jade), Team 7 (Dread) use the darker layered mossy thatch roof
  if (team === 2 || team === 4 || team === 6 || team === 7) return mats.mossyRoofMat;
  return mats.roofSkirtMat;
}

/**
 * Adds a Populous-style overhanging 6-sided thatched roof crown with recessed
 * dark clerestory eave struts and either a team-painted flame spire (Teams 1/3/4)
 * or a truncated flat-crowned octagonal dome roof (Team 2 Red).
 */
function addTribalRoofCrown(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  team: BuildingTeam,
  cx: number,
  baseY: number,
  cz: number,
  skirtRadius: number,
  skirtHeight: number,
  includeSpire: boolean,
  scaleX = 1,
  scaleZ = 1,
): void {
  const roofGroup = new THREE.Group();
  roofGroup.position.set(cx, baseY, cz);
  roofGroup.scale.set(scaleX, 1, scaleZ);

  const roofMat = getTeamHutRoofMat(team, mats);

  // Angled triangular dark timber eave struts under the wide roof overhang
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.72, 5),
      mats.timberMat,
    );
    strut.position.set(
      Math.cos(a) * skirtRadius * 0.62,
      -0.26,
      Math.sin(a) * skirtRadius * 0.62,
    );
    strut.rotation.z = Math.cos(a) * 0.45;
    strut.rotation.x = -Math.sin(a) * 0.45;
    roofGroup.add(strut);
  }

  // 2026 carved overhanging roof-eave collar ring & ridge timber ribs
  const eaveCollar = new THREE.Mesh(
    new THREE.TorusGeometry(skirtRadius * 0.96, 0.055, 6, 6),
    getTeamBandMat(team, mats),
  );
  eaveCollar.rotation.x = Math.PI / 2;
  eaveCollar.rotation.z = Math.PI / 6;
  eaveCollar.position.y = 0.02;
  roofGroup.add(eaveCollar);

  if (team === 2) {
    // Team 2 (Red): Iconic flat-topped truncated hipped dome roof matching Red Hut references
    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(
        skirtRadius * 0.42,
        skirtRadius,
        skirtHeight * 1.12,
        6,
      ),
      roofMat,
    );
    dome.position.y = skirtHeight * 0.54;
    dome.rotation.y = Math.PI / 6;
    dome.castShadow = true;
    dome.receiveShadow = true;
    roofGroup.add(dome);

    const crownTrim = new THREE.Mesh(
      new THREE.TorusGeometry(skirtRadius * 0.43, 0.055, 6, 6),
      mats.goldTrimMat,
    );
    crownTrim.rotation.x = Math.PI / 2;
    crownTrim.rotation.z = Math.PI / 6;
    crownTrim.position.y = skirtHeight * 1.1;
    roofGroup.add(crownTrim);
  } else {
    // Teams 1 (Blue), 3 (Yellow), 4 (Green), 5-8: Flared umbrella thatch skirt + steep spire cap
    const topR = includeSpire ? skirtRadius * 0.32 : skirtRadius * 0.24;
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(topR, skirtRadius, skirtHeight * 0.72, 6),
      roofMat,
    );
    skirt.position.y = skirtHeight * 0.34;
    skirt.rotation.y = Math.PI / 6;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    roofGroup.add(skirt);

    const spireCollar = new THREE.Mesh(
      new THREE.TorusGeometry(topR * 1.06, 0.048, 6, 6),
      mats.goldTrimMat,
    );
    spireCollar.rotation.x = Math.PI / 2;
    spireCollar.rotation.z = Math.PI / 6;
    spireCollar.position.y = skirtHeight * 0.7;
    roofGroup.add(spireCollar);

    const spireMat = includeSpire
      ? getTeamHutSpireMat(team, mats)
      : roofMat;
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(topR * 1.12, skirtHeight * 0.84, 6),
      spireMat,
    );
    spire.position.y = skirtHeight * 0.7 + skirtHeight * 0.38;
    spire.rotation.y = Math.PI / 6;
    spire.castShadow = true;
    spire.receiveShadow = true;
    roofGroup.add(spire);

    if (includeSpire) {
      const finial = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        mats.goldTrimMat,
      );
      finial.position.y = skirtHeight * 1.52;
      roofGroup.add(finial);
    }
  }

  parent.add(roofGroup);
}

/**
 * Adds a 2026 arched dark doorway recess framed by carved timber jambs,
 * overhanging lintel beam, stone threshold step, and subtle warm interior hearth glow on +Z.
 */
function addCompoundDoorPortal(
  parent: THREE.Group,
  mats: SharedHutMaterials,
  x: number,
  z: number,
  width = 0.68,
  height = 1.18,
  emblemMat?: THREE.MeshStandardMaterial,
): void {
  const step = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.32, 0.12, 0.42),
    mats.stoneMat,
  );
  step.position.set(x, 0.06, z + 0.16);
  step.receiveShadow = true;
  parent.add(step);

  const portal = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.16),
    mats.doorDarkMat,
  );
  portal.position.set(x, height * 0.5, z);
  parent.add(portal);

  // Subtle warm interior hearth light peeking from doorway
  const hearth = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.58, height * 0.48),
    mats.fireOuterMat,
  );
  hearth.position.set(x, height * 0.34, z + 0.085);
  parent.add(hearth);

  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.08, height + 0.1, 6),
      mats.timberMat,
    );
    jamb.position.set(x + sx * (width * 0.5 + 0.045), height * 0.52, z + 0.05);
    jamb.castShadow = true;
    parent.add(jamb);
  }

  // Carved timber doorway lintel + overhanging mini-canopy
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.3, 0.14, 0.24),
    mats.timberMat,
  );
  lintel.position.set(x, height + 0.06, z + 0.06);
  lintel.castShadow = true;
  parent.add(lintel);

  // Prominent Tribe Emblem Medallion mounted right above the hut doorway!
  if (emblemMat) {
    const crest = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 18),
      emblemMat,
    );
    crest.position.set(x, height + 0.42, z + 0.16);
    crest.rotation.x = -0.14;
    parent.add(crest);
  }
}

function buildHutStageVisual(
  stage: HutStage,
  woodDelivered: number,
  team: BuildingTeam,
  mats: SharedHutMaterials,
  emblemMat?: THREE.MeshStandardMaterial,
): { group: THREE.Group; animParts: HutAnimatedParts } {
  const g = new THREE.Group();
  const animParts: HutAnimatedParts = { smokePuffs: [] };

  const teamBandMat = getTeamBandMat(team, mats);

  if (stage === 0) {
    // STAGE 0: Populous Hut Construction Plan (grounded directly on terrain with
    // perimeter fence outline stakes, stone footings, and progressive timber scaffolding)
    const r = 1.65;
    const stakeCount = 8;
    const stakeGeo = new THREE.CylinderGeometry(0.075, 0.09, 1.42, 6);

    for (let i = 0; i < stakeCount; i++) {
      const a = (i / stakeCount) * Math.PI * 2;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;

      const footing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.24, 0.18, 6),
        mats.stoneMat,
      );
      footing.position.set(sx, 0.07, sz);
      footing.receiveShadow = true;
      g.add(footing);

      const stake = new THREE.Mesh(stakeGeo, mats.timberMat);
      stake.position.set(sx, 0.72, sz);
      stake.castShadow = true;
      g.add(stake);
    }

    // Outer Populous yard fence guide posts & rails so the compound plan reads unmistakably
    addYardFenceArc(g, mats, 2.32, Math.PI * 0.64, Math.PI * 2.36, 9);

    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.045, 6, 20),
      teamBandMat,
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.y = 0.44;
    g.add(rope);

    if (woodDelivered >= 1) {
      // Lower scaffolding ring & rising wall frame
      const upperRing = new THREE.Mesh(
        new THREE.TorusGeometry(r - 0.08, 0.055, 6, 12),
        mats.timberMat,
      );
      upperRing.rotation.x = Math.PI / 2;
      upperRing.position.y = 1.38;
      g.add(upperRing);

      const partialWall = new THREE.Mesh(
        new THREE.CylinderGeometry(r - 0.12, r + 0.04, 0.92, 6),
        getTeamHutLowerWallMat(team, mats),
      );
      partialWall.position.y = 0.46;
      partialWall.castShadow = true;
      partialWall.receiveShadow = true;
      g.add(partialWall);
    }

    if (woodDelivered >= 2) {
      // Full conical timber roof scaffolding & central ridge pole
      const centerPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 3.1, 6),
        mats.timberMat,
      );
      centerPole.position.y = 1.55;
      centerPole.castShadow = true;
      g.add(centerPole);

      const apex = new THREE.Vector3(0, 3.05, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const base = new THREE.Vector3(
          Math.cos(a) * (r + 0.24),
          1.22,
          Math.sin(a) * (r + 0.24),
        );
        const len = base.distanceTo(apex);
        const dir = apex.clone().sub(base).normalize();
        const rafter = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.065, len, 6),
          mats.timberMat,
        );
        rafter.position.copy(base).add(apex).multiplyScalar(0.5);
        rafter.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        rafter.castShadow = true;
        g.add(rafter);
      }
    }

    if (woodDelivered >= 3) {
      // Half-framed roof ring showing readiness to finish construction
      const roofRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.56, 0.05, 6, 12),
        mats.timberMat,
      );
      roofRing.rotation.x = Math.PI / 2;
      roofRing.position.y = 2.18;
      g.add(roofRing);
    }

    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.14, 0.62),
      mats.stoneMat,
    );
    step.position.set(0, 0.07, r + 0.28);
    g.add(step);
    return { group: g, animParts };
  }

  const lowerWallMat = getTeamHutLowerWallMat(team, mats);

  // Subtle grounded contact shadow beneath compound
  const shadowGeo = new THREE.PlaneGeometry(5.6, 5.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadowMat);
  shadowMesh.position.y = 0.03;
  g.add(shadowMesh);

  if (stage === 1) {
    // LEVEL 1 (SMALL HUT): Single central hut rising inside the battered dark-timber palisade yard
    addHutPalisadeEnclosure(g, mats, 2.48, 2.25, 0.92, 0.88);

    // 2026 sculpted stone hearth foundation plinth ring
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.36, 0.22, 6),
      mats.stoneMat,
    );
    basePlinth.position.set(0, 0.11, -0.05);
    basePlinth.rotation.y = Math.PI / 6;
    basePlinth.receiveShadow = true;
    g.add(basePlinth);

    // Tapered 6-sided wattle/plaster core with front doorway & painted tribal flanks
    const coreH = 1.48;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 1.18, coreH, 6),
      lowerWallMat,
    );
    core.position.set(0, coreH * 0.5 + 0.1, -0.05);
    core.rotation.y = Math.PI / 6;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    // Recessed dark upper clerestory drum under roof eaves
    const clerestory = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.97, 0.64, 6),
      mats.clerestoryDarkMat,
    );
    clerestory.position.set(0, coreH + 0.4, -0.05);
    clerestory.rotation.y = Math.PI / 6;
    clerestory.castShadow = true;
    g.add(clerestory);

    addTribalRoofCrown(g, mats, team, 0, coreH + 0.7, -0.05, 1.74, 1.5, true);
    addCompoundDoorPortal(g, mats, 0, 1.04, 0.64, 1.16, emblemMat);
    addChimneyAndSmoke(g, mats, 0, coreH + 1.65, -0.05, 0.5, animParts);
    return { group: g, animParts };
  }

  if (stage === 2) {
    // LEVEL 2 (MEDIUM HUT): Expanded longhouse hall filling the palisade compound
    addHutPalisadeEnclosure(g, mats, 2.68, 2.38, 1.06, 0.92);

    const hallPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.52, 0.24, 6),
      mats.stoneMat,
    );
    hallPlinth.scale.set(1.48, 1, 1.06);
    hallPlinth.position.set(-0.08, 0.12, -0.05);
    hallPlinth.rotation.y = Math.PI / 6;
    hallPlinth.receiveShadow = true;
    g.add(hallPlinth);

    // Wide hexagonal-elongated main lower hall with painted tribal emblems
    const hallH = 1.45;
    const mainHall = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.34, hallH, 6),
      lowerWallMat,
    );
    mainHall.scale.set(1.48, 1, 1.06);
    mainHall.position.set(-0.08, hallH * 0.5 + 0.1, -0.05);
    mainHall.rotation.y = Math.PI / 6;
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    g.add(mainHall);

    // Dark recessed upper clerestory band across the full longhouse
    const clerestory = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.18, 0.68, 6),
      mats.clerestoryDarkMat,
    );
    clerestory.scale.set(1.46, 1, 1.04);
    clerestory.position.set(-0.08, hallH + 0.42, -0.05);
    clerestory.rotation.y = Math.PI / 6;
    clerestory.castShadow = true;
    g.add(clerestory);

    // Broad elongated main roof spanning the longhouse
    addTribalRoofCrown(
      g,
      mats,
      team,
      -0.18,
      hallH + 0.74,
      -0.05,
      1.88,
      1.3,
      false,
      1.36,
      1.04,
    );

    // Offset front-right spire turret peak (matches Level 2 Blue reference silhouette!)
    if (team !== 2) {
      const spirePeak = new THREE.Mesh(
        new THREE.ConeGeometry(0.62, 1.2, 6),
        getTeamHutSpireMat(team, mats),
      );
      spirePeak.position.set(0.45, hallH + 1.98, 0.14);
      spirePeak.rotation.y = Math.PI / 6;
      spirePeak.castShadow = true;
      g.add(spirePeak);
    }

    addCompoundDoorPortal(g, mats, 0.22, 1.26, 0.68, 1.22, emblemMat);
    addChimneyAndSmoke(g, mats, -0.35, hallH + 1.75, -0.1, 0.55, animParts);
    return { group: g, animParts };
  }

  // LEVEL 3 (LARGE HUT): Grand twin-roof compound — tall left tower wing + right main hall
  addHutPalisadeEnclosure(g, mats, 2.82, 2.48, 1.12, 0.96);

  // Sculpted stone compound foundations for both wings
  const leftPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.26, 1.4, 0.24, 6),
    mats.stoneMat,
  );
  leftPlinth.position.set(-0.98, 0.12, -0.14);
  leftPlinth.rotation.y = Math.PI / 6;
  leftPlinth.receiveShadow = true;
  g.add(leftPlinth);

  const rightPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.46, 0.24, 6),
    mats.stoneMat,
  );
  rightPlinth.scale.set(1.22, 1, 1.05);
  rightPlinth.position.set(0.68, 0.12, 0.08);
  rightPlinth.rotation.y = Math.PI / 6;
  rightPlinth.receiveShadow = true;
  g.add(rightPlinth);

  // 1. Tall Left Round/Hexagonal Stone-Plaster Tower Wing
  const leftTowerH = 1.72;
  const leftTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 1.22, leftTowerH, 6),
    mats.stuccoMat,
  );
  leftTower.position.set(-0.98, leftTowerH * 0.5 + 0.1, -0.14);
  leftTower.rotation.y = Math.PI / 6;
  leftTower.castShadow = true;
  leftTower.receiveShadow = true;
  g.add(leftTower);

  if (emblemMat) {
    const towerCrest = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 18),
      emblemMat,
    );
    towerCrest.position.set(-0.98, leftTowerH * 0.58 + 0.1, 0.96);
    g.add(towerCrest);
  }

  const leftClerestory = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.04, 0.72, 6),
    mats.clerestoryDarkMat,
  );
  leftClerestory.position.set(-0.98, leftTowerH + 0.44, -0.14);
  leftClerestory.rotation.y = Math.PI / 6;
  leftClerestory.castShadow = true;
  g.add(leftClerestory);

  addTribalRoofCrown(
    g,
    mats,
    team,
    -0.98,
    leftTowerH + 0.78,
    -0.14,
    1.78,
    1.8,
    false,
  );

  // 2. Connected Right Main Hall with arched doorway & team-painted wall glyphs
  const rightHallH = 1.44;
  const rightHall = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.28, rightHallH, 6),
    lowerWallMat,
  );
  rightHall.scale.set(1.22, 1, 1.05);
  rightHall.position.set(0.68, rightHallH * 0.5 + 0.1, 0.08);
  rightHall.rotation.y = Math.PI / 6;
  rightHall.castShadow = true;
  rightHall.receiveShadow = true;
  g.add(rightHall);

  const rightClerestory = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.12, 0.66, 6),
    mats.clerestoryDarkMat,
  );
  rightClerestory.scale.set(1.2, 1, 1.04);
  rightClerestory.position.set(0.68, rightHallH + 0.41, 0.08);
  rightClerestory.rotation.y = Math.PI / 6;
  rightClerestory.castShadow = true;
  g.add(rightClerestory);

  addTribalRoofCrown(
    g,
    mats,
    team,
    0.68,
    rightHallH + 0.72,
    0.08,
    1.74,
    1.48,
    true,
    1.12,
    1.04,
  );

  addCompoundDoorPortal(g, mats, 0.64, 1.36, 0.72, 1.24, emblemMat);
  addChimneyAndSmoke(g, mats, -0.98, leftTowerH + 2.25, -0.14, 0.6, animParts);

  return { group: g, animParts };
}

// ============================================================================
// 3x3 ROTATABLE FENCE (3 WOOD) — SPANS FULL 6.0 UNITS TO CONNECT SEAMLESSLY
// ============================================================================
function buildFenceStageVisual(
  stage: HutStage,
  woodDelivered: number,
  orientation: BuildingOrientation,
  mats: SharedHutMaterials,
): { group: THREE.Group; animParts: HutAnimatedParts } {
  const g = new THREE.Group();
  const animParts: HutAnimatedParts = { smokePuffs: [] };

  // Rotate 90 deg for vertical (North-South) vs horizontal (East-West)
  if (orientation === 'vertical') {
    g.rotation.y = Math.PI / 2;
  }

  const halfSpan = HUT_FOOTPRINT_WORLD / 2; // 3.0 -> connects flush to adjacent 3x3 fences/gates!

  // Ground dirt strip along wall line
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(HUT_FOOTPRINT_WORLD, 0.08, 1.35),
    mats.dirtPadMat,
  );
  strip.position.y = 0.04;
  strip.receiveShadow = true;
  g.add(strip);

  const postCount = 7;
  const postGeo = new THREE.CylinderGeometry(0.14, 0.17, stage === 0 ? 1.05 : 1.78, 7);
  const tipGeo = new THREE.ConeGeometry(0.145, 0.34, 7);
  const lashGeo = new THREE.TorusGeometry(0.175, 0.042, 6, 12);

  for (let i = 0; i < postCount; i++) {
    const px = -halfSpan + (i / (postCount - 1)) * HUT_FOOTPRINT_WORLD;
    const isEndPost = i === 0 || i === postCount - 1;
    const post = new THREE.Mesh(postGeo, mats.fenceWoodMat);
    post.position.set(px, stage === 0 ? 0.54 : 0.92, 0);
    if (isEndPost && stage > 0) {
      post.scale.set(1.18, 1.08, 1.18);
    }
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);

    if (stage > 0) {
      const tip = new THREE.Mesh(tipGeo, mats.timberMat);
      tip.position.set(px, isEndPost ? 2.02 : 1.94, 0);
      tip.castShadow = true;
      g.add(tip);

      // Stone base collars on key posts
      if (i % 2 === 0) {
        const footing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.32, 0.34, 7),
          mats.stoneMat,
        );
        footing.position.set(px, 0.18, 0);
        footing.receiveShadow = true;
        g.add(footing);
      }

      // Blue tribal rope lashings matching Hut fence motif
      for (const hy of [0.62, 1.38]) {
        const knot = new THREE.Mesh(lashGeo, mats.blueBandMat);
        knot.position.set(px, hy, 0);
        knot.rotation.x = Math.PI / 2;
        g.add(knot);
      }
    }
  }

  if (stage === 0) {
    // Construction progress guides & rails for 0..2/3 wood
    const rope = new THREE.Mesh(
      new THREE.BoxGeometry(HUT_FOOTPRINT_WORLD, 0.08, 0.08),
      mats.blueBandMat,
    );
    rope.position.y = 0.48;
    g.add(rope);

    if (woodDelivered >= 1) {
      const lowRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, HUT_FOOTPRINT_WORLD, 7),
        mats.timberMat,
      );
      lowRail.rotation.z = Math.PI / 2;
      lowRail.position.set(0, 0.62, 0);
      lowRail.castShadow = true;
      g.add(lowRail);
    }
    if (woodDelivered >= 2) {
      const highRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, HUT_FOOTPRINT_WORLD, 7),
        mats.timberMat,
      );
      highRail.rotation.z = Math.PI / 2;
      highRail.position.set(0, 1.22, 0);
      highRail.castShadow = true;
      g.add(highRail);
    }
    return { group: g, animParts };
  }

  // Completed sturdy 3x3 Fence rails spanning full width (±3.0) to connect to neighboring Fences/Gates
  for (const hy of [0.62, 1.38]) {
    for (const sideZ of [-0.14, 0.14]) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.09, HUT_FOOTPRINT_WORLD + 0.06, 7),
        mats.timberMat,
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, hy, sideZ);
      rail.castShadow = true;
      rail.receiveShadow = true;
      g.add(rail);
    }
  }

  // Subtle diagonal X-brace planks in the center bays
  for (const bx of [-1.5, 1.5]) {
    const brace = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.14, 0.12),
      mats.fenceWoodMat,
    );
    brace.position.set(bx, 1.0, 0);
    brace.rotation.z = bx < 0 ? 0.36 : -0.36;
    brace.castShadow = true;
    g.add(brace);
  }

  return { group: g, animParts };
}

// ============================================================================
// 3x3 ROTATABLE GATE (4 WOOD) — CONNECTS TO FENCE & OPENS/CLOSES FOR PASSAGE
// ============================================================================
function buildGateStageVisual(
  stage: HutStage,
  woodDelivered: number,
  orientation: BuildingOrientation,
  mats: SharedHutMaterials,
): { group: THREE.Group; animParts: HutAnimatedParts } {
  const g = new THREE.Group();
  const animParts: HutAnimatedParts = { smokePuffs: [] };

  if (orientation === 'vertical') {
    g.rotation.y = Math.PI / 2;
  }

  const halfSpan = HUT_FOOTPRINT_WORLD / 2; // 3.0

  // Cobblestone road threshold through gate
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(HUT_FOOTPRINT_WORLD, 0.09, 2.5),
    mats.dirtPadMat,
  );
  pad.position.y = 0.045;
  pad.receiveShadow = true;
  g.add(pad);

  // Side fence-connector stubs at ±3.0 so Gate joins flush with adjacent Fences
  for (const side of [-1, 1]) {
    const endX = side * halfSpan;
    const innerX = side * 1.95;

    const endPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, stage === 0 ? 1.2 : 1.9, 7),
      mats.fenceWoodMat,
    );
    endPost.position.set(endX, stage === 0 ? 0.6 : 0.95, 0);
    endPost.castShadow = true;
    g.add(endPost);

    // Connecting rails between end post and main gate tower
    if (stage > 0 || woodDelivered >= 1) {
      const segLen = Math.abs(endX - innerX);
      const midX = (endX + innerX) / 2;
      for (const hy of [0.62, 1.38]) {
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.09, segLen + 0.14, 7),
          mats.timberMat,
        );
        rail.rotation.z = Math.PI / 2;
        rail.position.set(midX, hy, 0);
        rail.castShadow = true;
        g.add(rail);
      }
    }

    // Main Gate Stone-and-Timber Tower Pillars at x = ±1.85
    const towerBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.95, 0.95),
      mats.stoneMat,
    );
    towerBase.position.set(side * 1.85, 0.48, 0);
    towerBase.castShadow = true;
    towerBase.receiveShadow = true;
    g.add(towerBase);

    if (stage > 0 || woodDelivered >= 2) {
      const towerPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 2.35, 0.72),
        mats.timberMat,
      );
      towerPost.position.set(side * 1.85, 2.0, 0);
      towerPost.castShadow = true;
      towerPost.receiveShadow = true;
      g.add(towerPost);

      // Blue tribal collar wrap
      const collar = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.18, 0.8),
        mats.blueBandMat,
      );
      collar.position.set(side * 1.85, 1.5, 0);
      g.add(collar);
    }

    if (stage > 0) {
      // Thatch tower cap
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 0.72, 8),
        mats.thatchMat,
      );
      cap.position.set(side * 1.85, 3.52, 0);
      cap.castShadow = true;
      g.add(cap);

      // Small blue pennant on gate towers
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.58),
        mats.blueFlagMat,
      );
      flag.position.set(side * 1.85, 2.52, 0.4);
      g.add(flag);
    }
  }

  if (stage === 0) {
    if (woodDelivered >= 3) {
      const lintelFrame = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.3, 0.5),
        mats.timberMat,
      );
      lintelFrame.position.set(0, 2.85, 0);
      lintelFrame.castShadow = true;
      g.add(lintelFrame);
    }
    return { group: g, animParts };
  }

  // Overhead fortified timber lintel & thatch canopy
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(4.45, 0.4, 0.72),
    mats.timberMat,
  );
  lintel.position.set(0, 2.95, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;
  g.add(lintel);

  const blueBeam = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.14, 0.78),
    mats.blueBandMat,
  );
  blueBeam.position.set(0, 2.95, 0);
  g.add(blueBeam);

  // Hinged Double Gate Leaves (swing open/closed smoothly around inner tower edges!)
  const leafWidth = 1.48;
  const leafHeight = 2.45;

  const leftPivot = new THREE.Group();
  leftPivot.position.set(-1.5, 0.08, 0);
  const leftLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(leafWidth, leafHeight, 0.18),
    mats.doorWoodMat,
  );
  leftLeaf.position.set(leafWidth / 2, leafHeight / 2, 0);
  leftLeaf.castShadow = true;
  leftLeaf.receiveShadow = true;
  leftPivot.add(leftLeaf);

  const leftBand = new THREE.Mesh(
    new THREE.BoxGeometry(leafWidth + 0.02, 0.16, 0.24),
    mats.blueBandMat,
  );
  leftBand.position.set(leafWidth / 2, 1.65, 0);
  leftPivot.add(leftBand);

  const leftGoldStud = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.26),
    mats.goldTrimMat,
  );
  leftGoldStud.position.set(leafWidth - 0.22, 1.2, 0);
  leftPivot.add(leftGoldStud);
  g.add(leftPivot);

  const rightPivot = new THREE.Group();
  rightPivot.position.set(1.5, 0.08, 0);
  const rightLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(leafWidth, leafHeight, 0.18),
    mats.doorWoodMat,
  );
  rightLeaf.position.set(-leafWidth / 2, leafHeight / 2, 0);
  rightLeaf.castShadow = true;
  rightLeaf.receiveShadow = true;
  rightPivot.add(rightLeaf);

  const rightBand = new THREE.Mesh(
    new THREE.BoxGeometry(leafWidth + 0.02, 0.16, 0.24),
    mats.blueBandMat,
  );
  rightBand.position.set(-leafWidth / 2, 1.65, 0);
  rightPivot.add(rightBand);

  const rightGoldStud = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.26),
    mats.goldTrimMat,
  );
  rightGoldStud.position.set(-leafWidth + 0.22, 1.2, 0);
  rightPivot.add(rightGoldStud);
  g.add(rightPivot);

  animParts.gateLeftPivot = leftPivot;
  animParts.gateRightPivot = rightPivot;

  return { group: g, animParts };
}

// ============================================================================
// 3x3 GUARD TOWER (4 WOOD) — ELEVATED TRIBAL WATCHTOWER FOR ALL 3 TRIBES
// ============================================================================
function buildGuardTowerStageVisual(
  stage: HutStage,
  woodDelivered: number,
  team: BuildingTeam,
  mats: SharedHutMaterials,
  emblemMat?: THREE.MeshStandardMaterial,
): { group: THREE.Group; animParts: HutAnimatedParts } {
  const g = new THREE.Group();
  const animParts: HutAnimatedParts = { smokePuffs: [] };

  const bandMat = getTeamBandMat(team, mats);

  if (stage === 0) {
    // STAGE 0: Guard Tower Wood-Pattern Construction Scaffolding (0..4 logs),
    // grounded directly on terrain and building up the authentic hexagonal hourglass tower.
    const hexOffset = Math.PI / 6;
    const rBase = 1.38;
    const upAxis = new THREE.Vector3(0, 1, 0);

    const addStrut = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      rTop: number,
      rBot: number,
      mat: THREE.Material = mats.timberMat,
    ) => {
      const len = from.distanceTo(to);
      if (len < 1e-4) return;
      const dir = to.clone().sub(from).normalize();
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, len, 6),
        mat,
      );
      strut.position.copy(from).add(to).multiplyScalar(0.5);
      strut.quaternion.setFromUnitVectors(upAxis, dir);
      strut.castShadow = true;
      g.add(strut);
    };

    const addHexRing = (
      radius: number,
      y: number,
      tube: number,
      mat: THREE.Material = mats.timberMat,
    ) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 6, 6),
        mat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = hexOffset;
      ring.position.y = y;
      g.add(ring);
    };

    // 0+ logs: 6 hexagonal stone footings + vertical perimeter timber stakes + team rope
    const stakeGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.18, 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + hexOffset;
      const sx = Math.cos(a) * rBase;
      const sz = Math.sin(a) * rBase;

      const footing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.25, 0.2, 6),
        mats.stoneMat,
      );
      footing.position.set(sx, 0.08, sz);
      footing.receiveShadow = true;
      g.add(footing);

      const stake = new THREE.Mesh(stakeGeo, mats.timberMat);
      stake.position.set(sx, 0.6, sz);
      stake.castShadow = true;
      g.add(stake);
    }

    addHexRing(rBase, 0.44, 0.045, bandMat);

    // Front angled entrance porch stone step & timber guide stakes (matches finished porch)
    const porchPlan = new THREE.Group();
    porchPlan.position.set(-0.34, 0, 0.96);
    porchPlan.rotation.y = -0.22;

    const porchStep = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.14, 0.56),
      mats.stoneMat,
    );
    porchStep.position.set(0, 0.07, 0.34);
    porchStep.receiveShadow = true;
    porchPlan.add(porchStep);

    for (const px of [-0.36, 0.36]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.075, 1.24, 6),
        mats.timberMat,
      );
      post.position.set(px, 0.62, 0.36);
      post.castShadow = true;
      porchPlan.add(post);
    }

    if (woodDelivered >= 1) {
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.11, 0.14),
        mats.timberMat,
      );
      lintel.position.set(0, 1.2, 0.36);
      lintel.castShadow = true;
      porchPlan.add(lintel);

      for (const px of [-0.36, 0.36]) {
        const tieBeam = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.11, 0.72),
          mats.timberMat,
        );
        tieBeam.position.set(px, 1.18, 0.0);
        tieBeam.castShadow = true;
        porchPlan.add(tieBeam);
      }
    }

    if (woodDelivered >= 4) {
      for (const px of [-0.32, 0.0, 0.32]) {
        const porchRafter = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.09, 0.96),
          mats.timberMat,
        );
        porchRafter.position.set(px, 1.3, 0.04);
        porchRafter.rotation.x = 0.24;
        porchRafter.castShadow = true;
        porchPlan.add(porchRafter);
      }
    }
    g.add(porchPlan);

    if (woodDelivered >= 1) {
      // 1/4 logs: battered lower timber root-skirt framing & partial woven base
      addHexRing(1.32, 0.22, 0.055);
      addHexRing(0.74, 1.04, 0.055);

      const partialBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.74, 1.24, 0.78, 6),
        mats.guardTowerRootMat,
      );
      partialBase.position.y = 0.39;
      partialBase.rotation.y = hexOffset;
      partialBase.castShadow = true;
      partialBase.receiveShadow = true;
      g.add(partialBase);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hexOffset;
        addStrut(
          new THREE.Vector3(Math.cos(a) * 1.32, 0.14, Math.sin(a) * 1.32),
          new THREE.Vector3(Math.cos(a) * 0.72, 1.04, Math.sin(a) * 0.72),
          0.06,
          0.075,
        );
      }
    }

    if (woodDelivered >= 2) {
      // 2/4 logs: central timber mast pole + pinched-waist hourglass stalk framing
      const centerMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.095, 5.05, 6),
        mats.timberMat,
      );
      centerMast.position.y = 2.52;
      centerMast.castShadow = true;
      g.add(centerMast);

      addHexRing(0.5, 2.08, 0.055);
      addHexRing(0.92, 3.12, 0.06);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hexOffset;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        const pBot = new THREE.Vector3(cosA * 0.74, 1.02, sinA * 0.74);
        const pWaist = new THREE.Vector3(cosA * 0.5, 2.08, sinA * 0.5);
        const pNeck = new THREE.Vector3(cosA * 0.92, 3.12, sinA * 0.92);
        addStrut(pBot, pWaist, 0.055, 0.065);
        addStrut(pWaist, pNeck, 0.06, 0.055);
      }
    }

    if (woodDelivered >= 3) {
      // 3/4 logs: flared hexagonal lookout pod timber cage & deck floor joists
      addHexRing(1.46, 3.74, 0.06);
      addHexRing(1.49, 4.28, 0.05);
      addHexRing(1.52, 4.78, 0.06);

      for (let i = 0; i < 3; i++) {
        const joist = new THREE.Mesh(
          new THREE.BoxGeometry(2.76, 0.1, 0.14),
          mats.fenceWoodMat,
        );
        joist.position.y = 3.74;
        joist.rotation.y = (i * Math.PI) / 3 + hexOffset;
        joist.castShadow = true;
        g.add(joist);
      }

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hexOffset;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        const pNeck = new THREE.Vector3(cosA * 0.92, 3.12, sinA * 0.92);
        const pDeck = new THREE.Vector3(cosA * 1.46, 3.74, sinA * 1.46);
        const pEave = new THREE.Vector3(cosA * 1.5, 4.78, sinA * 1.5);
        addStrut(pNeck, pDeck, 0.06, 0.065);
        addStrut(pDeck, pEave, 0.06, 0.065);
      }
    }

    if (woodDelivered >= 4) {
      // 4/4 logs: conical hexagonal timber roof rafters & upper purlin ring
      const apex = new THREE.Vector3(0, 5.78, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hexOffset;
        const eave = new THREE.Vector3(
          Math.cos(a) * 2.04,
          4.74,
          Math.sin(a) * 2.04,
        );
        addStrut(eave, apex, 0.05, 0.065);
      }
      addHexRing(1.04, 5.26, 0.05);
    }

    return { group: g, animParts };
  }

  // BUILT GUARD TOWER — True 3D sculpted Populous tribal watchtower (looks right from every angle!)
  const shadowGeo = new THREE.PlaneGeometry(4.2, 4.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadowMat);
  shadowMesh.position.y = 0.04;
  g.add(shadowMesh);

  const podMat =
    team === 8
      ? mats.guardTowerPodMat8
      : team === 7
        ? mats.guardTowerPodMat7
        : team === 6
          ? mats.guardTowerPodMat6
          : team === 5
            ? mats.guardTowerPodMat5
            : team === 4
              ? mats.guardTowerPodMat4
              : team === 3
                ? mats.guardTowerPodMat3
                : team === 2
                  ? mats.guardTowerPodMat2
                  : mats.guardTowerPodMat1;
  const stalkMat =
    team === 8
      ? mats.guardTowerStalkMat8
      : team === 7
        ? mats.guardTowerStalkMat7
        : team === 6
          ? mats.guardTowerStalkMat6
          : team === 5
            ? mats.guardTowerStalkMat5
            : team === 4
              ? mats.guardTowerStalkMat4
              : team === 3
                ? mats.guardTowerStalkMat3
                : team === 2
                  ? mats.guardTowerStalkMat2
                  : mats.guardTowerStalkMat1;
  const capRoofMat = getTeamHutRoofMat(team, mats);

  // 1. Flared dark woven timber/root base skirt
  const rootBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 1.38, 1.05, 6),
    mats.guardTowerRootMat,
  );
  rootBase.position.y = 0.52;
  rootBase.rotation.y = Math.PI / 6;
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  g.add(rootBase);

  // 2. Angled front-side doorway entrance vestibule porch
  const porchGroup = new THREE.Group();
  porchGroup.position.set(-0.34, 0, 0.96);
  porchGroup.rotation.y = -0.22;

  const porchBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.24, 0.86),
    mats.timberMat,
  );
  porchBody.position.y = 0.62;
  porchBody.castShadow = true;
  porchBody.receiveShadow = true;
  porchGroup.add(porchBody);

  const porchDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.96, 0.14),
    mats.doorDarkMat,
  );
  porchDoor.position.set(0, 0.48, 0.4);
  porchGroup.add(porchDoor);

  const porchRoof = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.14, 0.98),
    capRoofMat,
  );
  porchRoof.position.set(0, 1.28, 0.04);
  porchRoof.rotation.x = 0.24;
  porchRoof.castShadow = true;
  porchGroup.add(porchRoof);
  g.add(porchGroup);

  // 3. Sculpted pinched-waist hourglass clay stalk with painted tribal emblem
  const stalkProfile = [
    new THREE.Vector2(0.74, 0.96),
    new THREE.Vector2(0.62, 1.45),
    new THREE.Vector2(0.47, 2.08),
    new THREE.Vector2(0.58, 2.68),
    new THREE.Vector2(0.92, 3.12),
  ];
  const stalkGeo = new THREE.LatheGeometry(stalkProfile, 6);
  const stalk = new THREE.Mesh(stalkGeo, stalkMat);
  stalk.rotation.y = Math.PI / 6;
  stalk.castShadow = true;
  stalk.receiveShadow = true;
  g.add(stalk);

  // 4. Bulbous hexagonal lookout pod chin + open-ended transparent porthole window drum
  const podChin = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 0.88, 0.68, 6),
    mats.stuccoMat,
  );
  podChin.position.y = 3.42;
  podChin.rotation.y = Math.PI / 6;
  podChin.castShadow = true;
  podChin.receiveShadow = true;
  g.add(podChin);

  // Interior lookout floor deck so units standing inside are visibly grounded through the windows
  const lookoutFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.36, 0.1, 6),
    mats.timberMat,
  );
  lookoutFloor.position.y = 3.74;
  lookoutFloor.rotation.y = Math.PI / 6;
  lookoutFloor.receiveShadow = true;
  g.add(lookoutFloor);

  // Open-ended hexagonal lookout pod drum with transparent circular windows!
  const podDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.42, 1.08, 6, 1, true),
    podMat,
  );
  podDrum.position.y = 4.28;
  podDrum.rotation.y = Math.PI / 6;
  podDrum.castShadow = true;
  podDrum.receiveShadow = true;
  g.add(podDrum);

  // Prominent Tribe Emblem Medallions mounted on opposite sides of the tower chin
  if (emblemMat) {
    for (const side of [-1, 1]) {
      const crest = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 18),
        emblemMat,
      );
      crest.position.set(0, 3.38, side * 1.18);
      crest.rotation.y = side > 0 ? 0 : Math.PI;
      crest.rotation.x = side > 0 ? 0.36 : -0.36;
      g.add(crest);
    }
  }

  // 5. Overhanging hexagonal thatched mushroom-cap roof + occupied smoke chimney!
  if (team === 2 || team === 4) {
    // Truncated flat-crowned mossy thatch cap (matches Red & Green Guard Towers!)
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 2.08, 1.08, 6),
      capRoofMat,
    );
    cap.position.y = 5.26;
    cap.rotation.y = Math.PI / 6;
    cap.castShadow = true;
    cap.receiveShadow = true;
    g.add(cap);
    addChimneyAndSmoke(g, mats, 0.28, 5.62, -0.18, 0.44, animParts);
  } else {
    // Peaked conical/hexagonal thatched mushroom cap (matches Blue & Yellow Guard Towers!)
    const capSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 2.08, 0.86, 6),
      capRoofMat,
    );
    capSkirt.position.y = 5.14;
    capSkirt.rotation.y = Math.PI / 6;
    capSkirt.castShadow = true;
    capSkirt.receiveShadow = true;
    g.add(capSkirt);

    const capPeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.56, 0.62, 6),
      team === 3 ? capRoofMat : getTeamHutSpireMat(team, mats),
    );
    capPeak.position.y = 5.84;
    capPeak.rotation.y = Math.PI / 6;
    capPeak.castShadow = true;
    g.add(capPeak);
    addChimneyAndSmoke(g, mats, 0.42, 5.38, -0.26, 0.44, animParts);
  }

  return { group: g, animParts };
}

const _projVec = new THREE.Vector3();

export function createHutSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
  woodSystem: WoodResourceSystem,
  maxAnisotropy: number,
  initialSpawnX = 38,
  initialSpawnZ = 19,
  initialEnemySpawnX = 36,
  initialEnemySpawnZ = -19,
  initialTeam3SpawnX = -38,
  initialTeam3SpawnZ = 19,
  initialTeam4SpawnX = -38,
  initialTeam4SpawnZ = -19,
  initialExtraTeamSpawns?: ExtraTeamSpawnsMap,
  playerVisualTeam: BuildingTeam = 1,
  showGeneralSpawnPoints = true,
): HutSystem {
  let activeTerrain = terrain;
  const resolveVisualTeam = (team: BuildingTeam): BuildingTeam =>
    team === 1 ? playerVisualTeam : team;

  const group = new THREE.Group();
  scene.add(group);
  const generalSpawnPointsGroup = new THREE.Group();
  generalSpawnPointsGroup.name = 'GeneralSpawnPoints';
  generalSpawnPointsGroup.visible = showGeneralSpawnPoints;
  group.add(generalSpawnPointsGroup);

  const thatchTex = createHutThatchTexture(maxAnisotropy);
  const wallTex = createHutWallTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const palisadeTex = createLevel1PalisadeTexture(maxAnisotropy);
  const roofSkirtTex = createLevel1RoofSkirtTexture(maxAnisotropy);
  const mossyRoofTex = createMossyRoofTexture(maxAnisotropy);
  const guardTowerRootTex = createGuardTowerRootBaseTexture(maxAnisotropy);

  const guardTowerPodTex1 = createGuardTowerPodTexture(1, maxAnisotropy);
  const guardTowerPodTex2 = createGuardTowerPodTexture(2, maxAnisotropy);
  const guardTowerPodTex3 = createGuardTowerPodTexture(3, maxAnisotropy);
  const guardTowerPodTex4 = createGuardTowerPodTexture(4, maxAnisotropy);
  const guardTowerPodTex5 = createGuardTowerPodTexture(5, maxAnisotropy);
  const guardTowerPodTex6 = createGuardTowerPodTexture(6, maxAnisotropy);
  const guardTowerPodTex7 = createGuardTowerPodTexture(7, maxAnisotropy);
  const guardTowerPodTex8 = createGuardTowerPodTexture(8, maxAnisotropy);

  const guardTowerStalkTex1 = createGuardTowerStalkTexture(1, maxAnisotropy);
  const guardTowerStalkTex2 = createGuardTowerStalkTexture(2, maxAnisotropy);
  const guardTowerStalkTex3 = createGuardTowerStalkTexture(3, maxAnisotropy);
  const guardTowerStalkTex4 = createGuardTowerStalkTexture(4, maxAnisotropy);
  const guardTowerStalkTex5 = createGuardTowerStalkTexture(5, maxAnisotropy);
  const guardTowerStalkTex6 = createGuardTowerStalkTexture(6, maxAnisotropy);
  const guardTowerStalkTex7 = createGuardTowerStalkTexture(7, maxAnisotropy);
  const guardTowerStalkTex8 = createGuardTowerStalkTexture(8, maxAnisotropy);

  const hutLowerWallTex1 = createHutTeamLowerWallTexture(1, maxAnisotropy);
  const hutLowerWallTex2 = createHutTeamLowerWallTexture(2, maxAnisotropy);
  const hutLowerWallTex3 = createHutTeamLowerWallTexture(3, maxAnisotropy);
  const hutLowerWallTex4 = createHutTeamLowerWallTexture(4, maxAnisotropy);
  const hutLowerWallTex5 = createHutTeamLowerWallTexture(5, maxAnisotropy);
  const hutLowerWallTex6 = createHutTeamLowerWallTexture(6, maxAnisotropy);
  const hutLowerWallTex7 = createHutTeamLowerWallTexture(7, maxAnisotropy);
  const hutLowerWallTex8 = createHutTeamLowerWallTexture(8, maxAnisotropy);

  const hutSpireTex1 = createHutTeamSpireTexture(1, maxAnisotropy);
  const hutSpireTex2 = createHutTeamSpireTexture(2, maxAnisotropy);
  const hutSpireTex3 = createHutTeamSpireTexture(3, maxAnisotropy);
  const hutSpireTex4 = createHutTeamSpireTexture(4, maxAnisotropy);
  const hutSpireTex5 = createHutTeamSpireTexture(5, maxAnisotropy);
  const hutSpireTex6 = createHutTeamSpireTexture(6, maxAnisotropy);
  const hutSpireTex7 = createHutTeamSpireTexture(7, maxAnisotropy);
  const hutSpireTex8 = createHutTeamSpireTexture(8, maxAnisotropy);

  const makeBuildingMat = (
    tex: THREE.CanvasTexture,
    roughness = 0.88,
    flatShading = false,
  ) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness,
      metalness: 0.02,
      flatShading,
    });

  const sharedMats: SharedHutMaterials = {
    thatchTex,
    wallTex,
    contactShadowTex,
    contactShadowMat: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
    palisadeTex,
    palisadeMat: makeBuildingMat(palisadeTex, 0.9),
    roofSkirtTex,
    roofSkirtMat: makeBuildingMat(roofSkirtTex, 0.92),
    mossyRoofTex,
    mossyRoofMat: makeBuildingMat(mossyRoofTex, 0.94),
    clerestoryDarkMat: new THREE.MeshStandardMaterial({
      color: 0x17110c,
      roughness: 0.96,
      metalness: 0.0,
    }),
    stuccoMat: new THREE.MeshStandardMaterial({
      color: 0x9c9274,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    }),
    guardTowerRootTex,
    guardTowerRootMat: makeBuildingMat(guardTowerRootTex, 0.92),
    guardTowerPodTex1,
    guardTowerPodTex2,
    guardTowerPodTex3,
    guardTowerPodTex4,
    guardTowerPodTex5,
    guardTowerPodTex6,
    guardTowerPodTex7,
    guardTowerPodTex8,
    guardTowerPodMat1: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex1,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat2: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex2,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat3: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex3,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat4: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex4,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat5: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex5,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat6: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex6,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat7: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex7,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat8: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex8,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerStalkTex1,
    guardTowerStalkTex2,
    guardTowerStalkTex3,
    guardTowerStalkTex4,
    guardTowerStalkTex5,
    guardTowerStalkTex6,
    guardTowerStalkTex7,
    guardTowerStalkTex8,
    guardTowerStalkMat1: makeBuildingMat(guardTowerStalkTex1, 0.86),
    guardTowerStalkMat2: makeBuildingMat(guardTowerStalkTex2, 0.86),
    guardTowerStalkMat3: makeBuildingMat(guardTowerStalkTex3, 0.86),
    guardTowerStalkMat4: makeBuildingMat(guardTowerStalkTex4, 0.86),
    guardTowerStalkMat5: makeBuildingMat(guardTowerStalkTex5, 0.86),
    guardTowerStalkMat6: makeBuildingMat(guardTowerStalkTex6, 0.86),
    guardTowerStalkMat7: makeBuildingMat(guardTowerStalkTex7, 0.86),
    guardTowerStalkMat8: makeBuildingMat(guardTowerStalkTex8, 0.86),
    hutLowerWallTex1,
    hutLowerWallTex2,
    hutLowerWallTex3,
    hutLowerWallTex4,
    hutLowerWallTex5,
    hutLowerWallTex6,
    hutLowerWallTex7,
    hutLowerWallTex8,
    hutLowerWallMat1: makeBuildingMat(hutLowerWallTex1, 0.88),
    hutLowerWallMat2: makeBuildingMat(hutLowerWallTex2, 0.88),
    hutLowerWallMat3: makeBuildingMat(hutLowerWallTex3, 0.88),
    hutLowerWallMat4: makeBuildingMat(hutLowerWallTex4, 0.88),
    hutLowerWallMat5: makeBuildingMat(hutLowerWallTex5, 0.88),
    hutLowerWallMat6: makeBuildingMat(hutLowerWallTex6, 0.88),
    hutLowerWallMat7: makeBuildingMat(hutLowerWallTex7, 0.88),
    hutLowerWallMat8: makeBuildingMat(hutLowerWallTex8, 0.88),
    hutSpireTex1,
    hutSpireTex2,
    hutSpireTex3,
    hutSpireTex4,
    hutSpireTex5,
    hutSpireTex6,
    hutSpireTex7,
    hutSpireTex8,
    hutSpireMat1: makeBuildingMat(hutSpireTex1, 0.86),
    hutSpireMat2: makeBuildingMat(hutSpireTex2, 0.86),
    hutSpireMat3: makeBuildingMat(hutSpireTex3, 0.86),
    hutSpireMat4: makeBuildingMat(hutSpireTex4, 0.86),
    hutSpireMat5: makeBuildingMat(hutSpireTex5, 0.86),
    hutSpireMat6: makeBuildingMat(hutSpireTex6, 0.86),
    hutSpireMat7: makeBuildingMat(hutSpireTex7, 0.86),
    hutSpireMat8: makeBuildingMat(hutSpireTex8, 0.86),
    thatchMat: new THREE.MeshStandardMaterial({
      map: thatchTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
    wallMat: new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
    timberMat: new THREE.MeshStandardMaterial({
      color: 0x6b4b2e,
      roughness: 0.86,
      metalness: 0.02,
    }),
    fenceWoodMat: new THREE.MeshStandardMaterial({
      color: 0x7b5839,
      roughness: 0.88,
      metalness: 0.0,
    }),
    stoneMat: new THREE.MeshStandardMaterial({
      color: 0x7d7466,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    }),
    blueBandMat: new THREE.MeshStandardMaterial({
      color: 0x26659e,
      roughness: 0.72,
      metalness: 0.04,
    }),
    bluePotMat: new THREE.MeshStandardMaterial({
      color: 0x226099,
      roughness: 0.42,
      metalness: 0.08,
    }),
    blueFlagMat: new THREE.MeshStandardMaterial({
      color: 0x2c72b0,
      roughness: 0.7,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    redBandMat: new THREE.MeshStandardMaterial({
      color: 0xb3262e,
      roughness: 0.7,
      metalness: 0.05,
    }),
    redFlagMat: new THREE.MeshStandardMaterial({
      color: 0xd9343c,
      roughness: 0.65,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    sunBandMat: new THREE.MeshStandardMaterial({
      color: 0xd99b1e,
      roughness: 0.6,
      metalness: 0.14,
    }),
    sunFlagMat: new THREE.MeshStandardMaterial({
      color: 0xf4c430,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    greenBandMat: new THREE.MeshStandardMaterial({
      color: 0x1b8a46,
      roughness: 0.65,
      metalness: 0.08,
    }),
    greenFlagMat: new THREE.MeshStandardMaterial({
      color: 0x2ecc71,
      roughness: 0.6,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    solarBandMat: new THREE.MeshStandardMaterial({
      color: 0xe67e12,
      roughness: 0.6,
      metalness: 0.12,
    }),
    solarFlagMat: new THREE.MeshStandardMaterial({
      color: 0xff9d2e,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    jadeBandMat: new THREE.MeshStandardMaterial({
      color: 0x12b890,
      roughness: 0.62,
      metalness: 0.08,
    }),
    jadeFlagMat: new THREE.MeshStandardMaterial({
      color: 0x2ee6b8,
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    dreadBandMat: new THREE.MeshStandardMaterial({
      color: 0xc93274,
      roughness: 0.64,
      metalness: 0.1,
    }),
    dreadFlagMat: new THREE.MeshStandardMaterial({
      color: 0xf0569c,
      roughness: 0.58,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
    glacierBandMat: new THREE.MeshStandardMaterial({
      color: 0x28b2e0,
      roughness: 0.56,
      metalness: 0.12,
    }),
    glacierFlagMat: new THREE.MeshStandardMaterial({
      color: 0x6ee7ff,
      roughness: 0.52,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    goldTrimMat: new THREE.MeshStandardMaterial({
      color: 0xdca744,
      roughness: 0.4,
      metalness: 0.5,
    }),
    doorWoodMat: new THREE.MeshStandardMaterial({
      color: 0x76573a,
      roughness: 0.88,
      metalness: 0.0,
    }),
    doorDarkMat: new THREE.MeshStandardMaterial({
      color: 0x241911,
      roughness: 0.95,
      metalness: 0.0,
    }),
    dirtPadMat: new THREE.MeshStandardMaterial({
      color: 0x86704c,
      roughness: 0.96,
      metalness: 0.0,
    }),
    sandyPlotMat: new THREE.MeshStandardMaterial({
      color: 0xcab68a,
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    fireOuterMat: new THREE.MeshBasicMaterial({
      color: 0xff7b22,
      transparent: true,
      opacity: 0.9,
    }),
    fireInnerMat: new THREE.MeshBasicMaterial({
      color: 0xffe47a,
      transparent: true,
      opacity: 0.95,
    }),
    smokeMat: new THREE.MeshBasicMaterial({
      color: 0xd8dde2,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
    charSmokeMat: new THREE.MeshBasicMaterial({
      color: 0x262220,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  };

  const trainingHutRes = createTrainingHutSharedResources();
  const callToArmsRingGeo = new THREE.RingGeometry(
    WARRIOR_CALL_TO_ARMS_RADIUS - 0.35,
    WARRIOR_CALL_TO_ARMS_RADIUS,
    64,
  );
  callToArmsRingGeo.rotateX(-Math.PI / 2);
  const callToArmsRingMat = new THREE.MeshBasicMaterial({
    color: 0x45b8ff,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pendingGraduates: CompletedTrainingRecord[] = [];

  // 1. Team 1 General Spawn Point (Reincarnation Circle) colored to match player's chosen General
  const spawnPointPosition = new THREE.Vector3(initialSpawnX, 0, initialSpawnZ);
  const playerSpawnTeamKey = `team${playerVisualTeam}` as
    | 'team1'
    | 'team2'
    | 'team3'
    | 'team4'
    | 'team5'
    | 'team6'
    | 'team7'
    | 'team8';
  const { group: spawnMesh } = createGeneralSpawnPointMesh(playerSpawnTeamKey);
  const initialSample = terrain.sampleHeight(initialSpawnX, initialSpawnZ);
  spawnPointPosition.y = initialSample ? initialSample.y : 2.4;
  spawnMesh.position.copy(spawnPointPosition);
  generalSpawnPointsGroup.add(spawnMesh);

  // 1b. Team 2 General Spawn Point (Red Rival Reincarnation Circle) on Plane 5 (NE)
  const enemySpawnPointPosition = new THREE.Vector3(
    initialEnemySpawnX,
    0,
    initialEnemySpawnZ,
  );
  const { group: enemySpawnMesh } = createGeneralSpawnPointMesh('team2');
  const enemyInitialSample = terrain.sampleHeight(
    initialEnemySpawnX,
    initialEnemySpawnZ,
  );
  enemySpawnPointPosition.y = enemyInitialSample ? enemyInitialSample.y : 2.4;
  enemySpawnMesh.position.copy(enemySpawnPointPosition);
  generalSpawnPointsGroup.add(enemySpawnMesh);

  // 1c. Team 3 General Spawn Point (Sunlight Golden Reincarnation Circle) on Plane 11 (SW)
  const team3SpawnPointPosition = new THREE.Vector3(
    initialTeam3SpawnX,
    0,
    initialTeam3SpawnZ,
  );
  const { group: team3SpawnMesh } = createGeneralSpawnPointMesh('team3');
  const team3InitialSample = terrain.sampleHeight(
    initialTeam3SpawnX,
    initialTeam3SpawnZ,
  );
  team3SpawnPointPosition.y = team3InitialSample ? team3InitialSample.y : 2.4;
  team3SpawnMesh.position.copy(team3SpawnPointPosition);
  generalSpawnPointsGroup.add(team3SpawnMesh);

  // 1d. Team 4 General Spawn Point (Emerald Green Reincarnation Circle) on Plane 1 (NW)
  const team4SpawnPointPosition = new THREE.Vector3(
    initialTeam4SpawnX,
    0,
    initialTeam4SpawnZ,
  );
  const { group: team4SpawnMesh } = createGeneralSpawnPointMesh('team4');
  const team4InitialSample = terrain.sampleHeight(
    initialTeam4SpawnX,
    initialTeam4SpawnZ,
  );
  team4SpawnPointPosition.y = team4InitialSample ? team4InitialSample.y : 2.4;
  team4SpawnMesh.position.copy(team4SpawnPointPosition);
  generalSpawnPointsGroup.add(team4SpawnMesh);

  // 1e. Optional Team 5–8 General Spawn Points (Solar, Jade, Iron Dreadlord, Glacier)
  const extraSpawnEntries = new Map<
    ExtraTeamId,
    { pos: THREE.Vector3; mesh: THREE.Group; active: boolean }
  >();
  for (const tid of [5, 6, 7, 8] as const) {
    const teamKey = `team${tid}` as 'team5' | 'team6' | 'team7' | 'team8';
    const { group: extraMesh } = createGeneralSpawnPointMesh(teamKey);
    const pt = initialExtraTeamSpawns?.[tid];
    const pos = new THREE.Vector3(pt?.x ?? 0, 0, pt?.z ?? 0);
    if (pt) {
      const s = terrain.sampleHeight(pt.x, pt.z);
      pos.y = s ? s.y : 2.4;
      extraMesh.position.copy(pos);
      extraMesh.visible = true;
    } else {
      extraMesh.visible = false;
    }
    generalSpawnPointsGroup.add(extraMesh);
    extraSpawnEntries.set(tid, { pos, mesh: extraMesh, active: Boolean(pt) });
  }

  const isNearAnySpawnPoint = (sx: number, sz: number, clearRadius: number): boolean => {
    if (
      Math.hypot(sx - spawnPointPosition.x, sz - spawnPointPosition.z) < clearRadius ||
      Math.hypot(sx - enemySpawnPointPosition.x, sz - enemySpawnPointPosition.z) < clearRadius ||
      Math.hypot(sx - team3SpawnPointPosition.x, sz - team3SpawnPointPosition.z) < clearRadius ||
      Math.hypot(sx - team4SpawnPointPosition.x, sz - team4SpawnPointPosition.z) < clearRadius
    ) {
      return true;
    }
    for (const entry of extraSpawnEntries.values()) {
      if (entry.active && Math.hypot(sx - entry.pos.x, sz - entry.pos.z) < clearRadius) {
        return true;
      }
    }
    return false;
  };

  // 2. Populous-style Placement Preview Ghost (pale sandy earth pad + rotatable crisp white/red border & front doorway indicator)
  const ghostGroup = new THREE.Group();
  ghostGroup.visible = false;
  const ghostFootprintGroup = new THREE.Group();
  ghostGroup.add(ghostFootprintGroup);

  const ghostPadGeo = new THREE.PlaneGeometry(
    HUT_FOOTPRINT_WORLD,
    HUT_FOOTPRINT_WORLD,
    6,
    6,
  );
  ghostPadGeo.rotateX(-Math.PI / 2);
  const ghostPadBasePos = new Float32Array(
    (ghostPadGeo.attributes.position as THREE.BufferAttribute).array as Float32Array,
  );
  const ghostPadMat = new THREE.MeshBasicMaterial({
    color: 0xe6d4a8,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const ghostPad = new THREE.Mesh(ghostPadGeo, ghostPadMat);
  ghostPad.position.y = 0.06;
  ghostPad.renderOrder = 2;
  ghostFootprintGroup.add(ghostPad);

  const halfFoot = HUT_FOOTPRINT_WORLD * 0.5;
  const doorGapHalf = 0.72;
  // White perimeter graphic with an unmistakable recessed front doorway notch on +Z (front)
  const ghostBorderPoints = [
    new THREE.Vector3(-doorGapHalf, 0.09, halfFoot),
    new THREE.Vector3(-halfFoot, 0.09, halfFoot),
    new THREE.Vector3(-halfFoot, 0.09, -halfFoot),
    new THREE.Vector3(halfFoot, 0.09, -halfFoot),
    new THREE.Vector3(halfFoot, 0.09, halfFoot),
    new THREE.Vector3(doorGapHalf, 0.09, halfFoot),
    new THREE.Vector3(doorGapHalf, 0.09, halfFoot - 0.52),
    new THREE.Vector3(-doorGapHalf, 0.09, halfFoot - 0.52),
  ];
  const ghostBorderGeo = new THREE.BufferGeometry().setFromPoints(ghostBorderPoints);
  const ghostBorderMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
  });
  const ghostBorderLine = new THREE.LineLoop(ghostBorderGeo, ghostBorderMat);
  ghostBorderLine.renderOrder = 3;
  ghostFootprintGroup.add(ghostBorderLine);

  // Bright white front-facing graphic: glowing doorway threshold bar + outward front chevron arrow
  const ghostFrontGraphicGroup = new THREE.Group();
  const ghostFrontMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  // Crisp white threshold strip along the front edge
  const frontBarGeo = new THREE.PlaneGeometry(HUT_FOOTPRINT_WORLD * 0.62, 0.24);
  frontBarGeo.rotateX(-Math.PI / 2);
  const ghostFrontBar = new THREE.Mesh(frontBarGeo, ghostFrontMat);
  ghostFrontBar.position.set(0, 0.11, halfFoot + 0.02);
  ghostFrontBar.renderOrder = 4;
  ghostFrontGraphicGroup.add(ghostFrontBar);

  // Crisp white flat front arrow triangle pointing out of the front entrance (+Z)
  const frontArrowShape = new THREE.Shape();
  frontArrowShape.moveTo(0, 0.95);
  frontArrowShape.lineTo(-0.78, 0.05);
  frontArrowShape.lineTo(-0.34, 0.05);
  frontArrowShape.lineTo(-0.34, -0.45);
  frontArrowShape.lineTo(0.34, -0.45);
  frontArrowShape.lineTo(0.34, 0.05);
  frontArrowShape.lineTo(0.78, 0.05);
  frontArrowShape.closePath();
  const frontArrowGeo = new THREE.ShapeGeometry(frontArrowShape);
  frontArrowGeo.rotateX(Math.PI / 2);
  const ghostFrontArrow = new THREE.Mesh(frontArrowGeo, ghostFrontMat);
  ghostFrontArrow.position.set(0, 0.12, halfFoot + 0.56);
  ghostFrontArrow.renderOrder = 5;
  ghostFrontGraphicGroup.add(ghostFrontArrow);

  // Subtle white outline chevron framing the front arrow for high contrast on pale sand/grass
  const frontChevronPts = [
    new THREE.Vector3(-0.92, 0.13, halfFoot + 0.66),
    new THREE.Vector3(0, 0.13, halfFoot + 1.68),
    new THREE.Vector3(0.92, 0.13, halfFoot + 0.66),
  ];
  const ghostFrontChevron = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(frontChevronPts),
    ghostBorderMat,
  );
  ghostFrontChevron.renderOrder = 5;
  ghostFrontGraphicGroup.add(ghostFrontChevron);

  ghostFootprintGroup.add(ghostFrontGraphicGroup);

  // Subtle 4x4-tile (8.0 x 8.0) spacing halo around the 3x3 hut pad so players see exact hut-to-hut spacing on all sides
  const ghostDoorApronGeo = new THREE.PlaneGeometry(
    HUT_DOOR_SPACING_WORLD - 0.15,
    HUT_DOOR_SPACING_WORLD - 0.15,
  );
  ghostDoorApronGeo.rotateX(-Math.PI / 2);
  const ghostDoorApronMat = new THREE.MeshBasicMaterial({
    color: 0xe6d4a8,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const ghostDoorApron = new THREE.Mesh(ghostDoorApronGeo, ghostDoorApronMat);
  ghostDoorApron.position.set(0, 0.055, 0);
  ghostDoorApron.renderOrder = 2;
  ghostGroup.add(ghostDoorApron);

  const doorMarkerGeo = new THREE.ConeGeometry(0.45, 0.9, 3);
  doorMarkerGeo.rotateX(Math.PI / 2);
  const doorMarkerMat = new THREE.MeshBasicMaterial({
    color: 0xf6c959,
    transparent: true,
    opacity: 0.92,
  });
  const doorMarker = new THREE.Mesh(doorMarkerGeo, doorMarkerMat);
  doorMarker.position.set(0, 0.25, HUT_FOOTPRINT_WORLD / 2 + 0.45);
  ghostFootprintGroup.add(doorMarker);

  // Orientation wall bar preview (visible when placing Fence or Gate)
  const wallPreviewGroup = new THREE.Group();
  wallPreviewGroup.visible = false;
  const wallBarMat = new THREE.MeshBasicMaterial({
    color: 0xf6c959,
    transparent: true,
    opacity: 0.72,
  });
  const wallBar = new THREE.Mesh(
    new THREE.BoxGeometry(HUT_FOOTPRINT_WORLD, 1.35, 0.42),
    wallBarMat,
  );
  wallBar.position.y = 0.72;
  wallPreviewGroup.add(wallBar);

  const gateGapMat = new THREE.MeshBasicMaterial({
    color: 0x52d6ff,
    transparent: true,
    opacity: 0.85,
  });
  const gateGapMarker = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.6, 0.56),
    gateGapMat,
  );
  gateGapMarker.position.y = 0.85;
  gateGapMarker.visible = false;
  wallPreviewGroup.add(gateGapMarker);
  ghostGroup.add(wallPreviewGroup);

  // Floating Wood Cost & Terrain-Conform Badge above ghost preview
  const costCanvas = document.createElement('canvas');
  costCanvas.width = 256;
  costCanvas.height = 68;
  const costTex = new THREE.CanvasTexture(costCanvas);
  costTex.colorSpace = THREE.SRGBColorSpace;
  const costSpriteMat = new THREE.SpriteMaterial({
    map: costTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const ghostCostSprite = new THREE.Sprite(costSpriteMat);
  ghostCostSprite.scale.set(5.4, 1.45, 1);
  ghostCostSprite.position.set(0, 3.6, 0);
  ghostCostSprite.renderOrder = 12;
  ghostGroup.add(ghostCostSprite);

  let lastCostBadgeKey = '';
  const updateGhostCostBadge = (
    text: string,
    subtext: string,
    valid: boolean,
  ) => {
    const key = `${text}|${subtext}|${valid ? 1 : 0}`;
    if (key === lastCostBadgeKey) return;
    lastCostBadgeKey = key;
    const ctx = costCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, costCanvas.width, costCanvas.height);
    // Crisp dark slate backdrop with high-contrast border
    ctx.fillStyle = valid ? 'rgba(14, 22, 30, 0.84)' : 'rgba(56, 16, 18, 0.88)';
    ctx.strokeStyle = valid ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 108, 108, 0.95)';
    ctx.lineWidth = 3;
    const r = 12;
    const x = 6;
    const y = 6;
    const w = costCanvas.width - 12;
    const h = costCanvas.height - 12;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = valid ? '#fff7d6' : '#ffb8b8';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(text, costCanvas.width / 2, subtext ? 25 : 35);
    if (subtext) {
      ctx.fillStyle = valid ? '#9ae6b4' : '#fca5a5';
      ctx.font = '600 13px sans-serif';
      ctx.fillText(subtext, costCanvas.width / 2, 47);
    }
    costTex.needsUpdate = true;
  };

  // Multi-placement click-and-drag ghost pool (up to 10 buildings placed in a row)
  const MAX_DRAG_GHOSTS = 10;
  const dragGhostGroup = new THREE.Group();
  dragGhostGroup.visible = false;
  const dragGhostSlots: Array<{
    group: THREE.Group;
    pad: THREE.Mesh;
    padGeo: THREE.PlaneGeometry;
    padBase: Float32Array;
    padMat: THREE.MeshBasicMaterial;
    border: THREE.LineLoop;
    borderMat: THREE.LineBasicMaterial;
  }> = [];
  for (let i = 0; i < MAX_DRAG_GHOSTS; i++) {
    const slotGroup = new THREE.Group();
    slotGroup.visible = false;
    const padGeo = new THREE.PlaneGeometry(
      HUT_FOOTPRINT_WORLD,
      HUT_FOOTPRINT_WORLD,
      4,
      4,
    );
    padGeo.rotateX(-Math.PI / 2);
    const padBase = new Float32Array(
      (padGeo.attributes.position as THREE.BufferAttribute).array as Float32Array,
    );
    const padMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.06;
    pad.renderOrder = 2;
    slotGroup.add(pad);

    const borderMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });
    const border = new THREE.LineLoop(ghostBorderGeo, borderMat);
    border.renderOrder = 3;
    slotGroup.add(border);
    dragGhostGroup.add(slotGroup);
    dragGhostSlots.push({
      group: slotGroup,
      pad,
      padGeo,
      padBase,
      padMat,
      border,
      borderMat,
    });
  }
  group.add(dragGhostGroup);
  group.add(ghostGroup);

  // Full white >=70% transparent (opacity 0.27 -> 73% transparent) mesh overlay for selected building
  const hutSelectGeo = new THREE.RingGeometry(3.1, 3.38, 36);
  hutSelectGeo.rotateX(-Math.PI / 2);
  const hutSelectMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.27,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  // Retained invisible anchor for legacy call sites while full-white overlay renders over selected hut
  const hutSelectRing = new THREE.Mesh(hutSelectGeo, hutSelectMat);
  hutSelectRing.visible = false;
  group.add(hutSelectRing);

  const hutSelectOverlayGroup = new THREE.Group();
  hutSelectOverlayGroup.visible = false;
  hutSelectOverlayGroup.renderOrder = 7;
  group.add(hutSelectOverlayGroup);

  const clearHutSelectOverlay = () => {
    while (hutSelectOverlayGroup.children.length > 0) {
      hutSelectOverlayGroup.remove(hutSelectOverlayGroup.children[0]);
    }
    hutSelectOverlayGroup.visible = false;
  };

  const rebuildHutSelectOverlay = (hut: HutEntity | null) => {
    clearHutSelectOverlay();
    if (!hut) return;
    hutSelectOverlayGroup.position.copy(hut.group.position);
    hutSelectOverlayGroup.rotation.set(0, hut.visualContainer.rotation.y, 0);
    hut.group.updateMatrixWorld(true);
    const invParent = new THREE.Matrix4().copy(hut.visualContainer.matrixWorld).invert();
    const localMat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    hut.visualContainer.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
      // Skip ground contact-shadow planes so only the building structure glows solid translucent white
      if (obj.material === sharedMats.contactShadowMat) return;
      const matAny = obj.material as THREE.Material | THREE.Material[];
      if (!Array.isArray(matAny) && matAny.visible === false) return;
      const overlayMesh = new THREE.Mesh(obj.geometry, hutSelectMat);
      localMat.multiplyMatrices(invParent, obj.matrixWorld);
      localMat.decompose(pos, quat, scl);
      overlayMesh.position.copy(pos);
      overlayMesh.quaternion.copy(quat);
      overlayMesh.scale.copy(scl).multiplyScalar(1.022);
      overlayMesh.renderOrder = 7;
      hutSelectOverlayGroup.add(overlayMesh);
    });
    hutSelectOverlayGroup.visible = hutSelectOverlayGroup.children.length > 0;
  };

  // Crisp Populous-style white 3D perimeter outline when hovering any building
  const hoverOutlinePts = [
    new THREE.Vector3(-2.68, 0.14, -2.5),
    new THREE.Vector3(2.68, 0.14, -2.5),
    new THREE.Vector3(2.68, 0.14, 2.55),
    new THREE.Vector3(-2.68, 0.14, 2.55),
  ];
  const hutHoverOutlineGeo = new THREE.BufferGeometry().setFromPoints(hoverOutlinePts);
  const hutHoverOutlineMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
  });
  const hutHoverOutline = new THREE.LineLoop(hutHoverOutlineGeo, hutHoverOutlineMat);
  hutHoverOutline.visible = false;
  hutHoverOutline.renderOrder = 4;
  group.add(hutHoverOutline);

  // Glowing arcane halo ring around the Guard Tower lookout pod when the Black Wizard is garrisoned inside
  const generalTowerBeaconGeo = new THREE.TorusGeometry(1.75, 0.11, 8, 28);
  generalTowerBeaconGeo.rotateX(Math.PI / 2);
  const generalTowerBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Sky Spirit Beam pool flashed downward whenever a new building plan is stamped
  const placementBeamGeo = new THREE.CylinderGeometry(0.45, 1.85, 28, 12, 1, true);
  placementBeamGeo.translate(0, 14, 0);
  const activePlacementBeams: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    duration: number;
  }> = [];

  const spawnPlacementBeam = (x: number, y: number, z: number) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xb7ecff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(placementBeamGeo, mat);
    mesh.position.set(x, y + 0.05, z);
    mesh.renderOrder = 5;
    group.add(mesh);
    activePlacementBeams.push({ mesh, mat, age: 0, duration: 0.85 });
  };

  const huts = new Map<string, HutEntity>();
  let nextHutId = 1;
  let placementKind: BuildingKind | null = null;
  let placementOrientation: BuildingOrientation = 'horizontal';
  let placementFacing: BuildingFacing = 'south';
  let selectedHutId: string | null = null;
  let lastPreviewWorldPoint: THREE.Vector3 | null = null;
  let lastPlacementBlocker: PlacementBlocker | null = null;

  const snapToTacticalGrid = (v: number) =>
    Math.round(v / TACTICAL_TILE_WORLD) * TACTICAL_TILE_WORLD;

  const computeMaxWoodHp = (
    kind: BuildingKind,
    stage: HutStage,
    woodRequired: number,
  ): number => {
    if (stage === 0) return Math.max(1, woodRequired);
    if (kind !== 'hut') return woodRequired;
    return woodRequired + (stage - 1) * HUT_UPGRADE_WOOD_COST;
  };

  const buildBuildingFireOverlay = (
    kind: BuildingKind,
    stage: HutStage,
  ): {
    fireGroup: THREE.Group;
    fireFlames: THREE.Mesh[];
    fireSmokePuffs: THREE.Mesh[];
  } => {
    const fireGroup = new THREE.Group();
    fireGroup.visible = false;
    const fireFlames: THREE.Mesh[] = [];
    const fireSmokePuffs: THREE.Mesh[] = [];

    const baseY =
      kind === 'hut'
        ? stage === 0
          ? 0.45
          : stage === 1
            ? 2.25
            : stage === 2
              ? 2.75
              : 3.35
        : kind === 'guard_tower'
          ? stage === 0
            ? 0.45
            : 3.25
          : kind === 'firewarrior_hut'
            ? stage === 0
              ? 0.55
              : 3.25
            : kind === 'warrior_hut'
              ? stage === 0
                ? 0.45
                : 2.65
              : 1.45;
    const spreadX =
      kind === 'firewarrior_hut'
        ? 2.15
        : kind === 'hut' || kind === 'warrior_hut'
          ? 1.55
          : kind === 'guard_tower'
            ? 1.35
            : 1.75;
    const spreadZ =
      kind === 'firewarrior_hut'
        ? 1.65
        : kind === 'hut' || kind === 'warrior_hut'
          ? 1.15
          : kind === 'guard_tower'
            ? 1.35
            : 0.45;

    const flameOffsets: Array<[number, number, number, number]> = [
      [0, baseY + 0.25, 0, 1.25],
      [-spreadX * 0.65, baseY - 0.12, spreadZ * 0.55, 0.95],
      [spreadX * 0.68, baseY - 0.1, -spreadZ * 0.5, 1.0],
      [-spreadX * 0.35, baseY + 0.05, -spreadZ * 0.65, 0.85],
      [spreadX * 0.4, baseY - 0.15, spreadZ * 0.62, 0.9],
    ];

    for (let i = 0; i < flameOffsets.length; i++) {
      const [fx, fy, fz, sc] = flameOffsets[i];
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(0.42 * sc, 1.45 * sc, 6),
        sharedMats.fireOuterMat,
      );
      outer.position.set(fx, fy + 0.45 * sc, fz);
      outer.userData = { baseScale: sc, phase: i * 1.45, isInner: false };
      fireGroup.add(outer);
      fireFlames.push(outer);

      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.22 * sc, 0.92 * sc, 6),
        sharedMats.fireInnerMat,
      );
      inner.position.set(fx, fy + 0.32 * sc, fz);
      inner.userData = { baseScale: sc, phase: i * 1.45 + 0.6, isInner: true };
      fireGroup.add(inner);
      fireFlames.push(inner);
    }

    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.06, 0),
        sharedMats.charSmokeMat,
      );
      puff.position.set(0, baseY + 0.8 + i * 0.35, 0);
      puff.userData = {
        baseY: baseY + 0.85,
        phase: i / 6,
        seed: i * 2.1,
      };
      fireGroup.add(puff);
      fireSmokePuffs.push(puff);
    }

    return { fireGroup, fireFlames, fireSmokePuffs };
  };

  const disposeGeometriesOnly = (obj: THREE.Object3D) => {
    while (obj.children.length > 0) {
      const child = obj.children[0];
      obj.remove(child);
      child.traverse((node) => {
        if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) {
          node.geometry.dispose();
        }
      });
    }
  };


  const rebuildBuildingVisual = (building: HutEntity) => {
    disposeGeometriesOnly(building.visualContainer);
    const visualTeam = resolveVisualTeam(building.team);
    let built: { group: THREE.Group; animParts: HutAnimatedParts };
    if (building.kind === 'fence') {
      built = buildFenceStageVisual(
        building.stage,
        building.woodDelivered,
        building.orientation,
        sharedMats,
      );
    } else if (building.kind === 'gate') {
      built = buildGateStageVisual(
        building.stage,
        building.woodDelivered,
        building.orientation,
        sharedMats,
      );
    } else if (building.kind === 'guard_tower') {
      built = buildGuardTowerStageVisual(
        building.stage,
        building.woodDelivered,
        visualTeam,
        sharedMats,
        trainingHutRes.emblemDiscMats[visualTeam],
      );
    } else if (building.kind === 'warrior_hut') {
      const wBuilt = buildWarriorHutStageVisual(
        building.stage,
        building.woodDelivered,
        visualTeam,
        sharedMats,
        trainingHutRes,
      );
      const wAnim: HutAnimatedParts = { smokePuffs: [] };
      if (building.stage > 0) {
        addSmokePlumePuffs(wBuilt.group, sharedMats, 0.2, 2.85, 0.15, wAnim, 9);
      }
      built = { group: wBuilt.group, animParts: wAnim };
    } else if (building.kind === 'firewarrior_hut') {
      const fBuilt = buildFirewarriorHutStageVisual(
        building.stage,
        building.woodDelivered,
        visualTeam,
        sharedMats,
        trainingHutRes,
      );
      const fAnim: HutAnimatedParts = {
        smokePuffs: [],
        brazierFlames: fBuilt.brazierFlames,
      };
      if (building.stage > 0) {
        addSmokePlumePuffs(fBuilt.group, sharedMats, 0, 5.25, -0.25, fAnim, 9);
      }
      built = {
        group: fBuilt.group,
        animParts: fAnim,
      };
    } else {
      built = buildHutStageVisual(
        building.stage,
        building.woodDelivered,
        visualTeam,
        sharedMats,
        trainingHutRes.emblemDiscMats[visualTeam],
      );
    }
    building.visualContainer.add(built.group);
    building.animParts = built.animParts;
  };

  /**
   * Renders 1 or 2 cut timber logs neatly staged in front of the Hut entrance
   * so the Hut can grab them when upgrading to Medium (or Large).
   */
  const rebuildFrontWoodVisual = (building: HutEntity) => {
    disposeGeometriesOnly(building.frontWoodGroup);
    if (building.kind !== 'hut' || building.frontWoodCount <= 0) return;

    const logGeo = new THREE.CylinderGeometry(0.14, 0.15, 1.15, 7);
    logGeo.rotateZ(Math.PI / 2);

    const slots: Array<[number, number, number, number]> = [
      [0, 0.15, -0.17, 0.08],
      [0, 0.15, 0.17, -0.07],
    ];
    const count = Math.min(HUT_UPGRADE_WOOD_COST, building.frontWoodCount);
    for (let i = 0; i < count; i++) {
      const [lx, ly, lz, ry] = slots[i];
      const log = new THREE.Mesh(logGeo.clone(), sharedMats.timberMat);
      log.position.set(lx, ly, lz);
      log.rotation.y = ry;
      log.castShadow = true;
      log.receiveShadow = true;
      building.frontWoodGroup.add(log);

      // Fresh pale cut ends so the staged upgrade wood pops clearly in front of the Hut
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(
          new THREE.CircleGeometry(0.135, 7),
          sharedMats.goldTrimMat,
        );
        cap.position.set(lx + side * 0.58, ly, lz);
        cap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        building.frontWoodGroup.add(cap);
      }
    }
    logGeo.dispose();
  };

  /**
   * Build Territory Rule (applies to Huts, Training Huts, Fences, and Gates):
   * Settlement buildings start within SPAWN_BUILD_RADIUS of your General Spawn Point
   * and expand outward within HUT_BUILD_RADIUS of your completely built Huts (stage > 0)
   * and within GUARD_TOWER_BUILD_RADIUS of your completely built Guard Towers (stage > 0).
   * Unfinished Hut plans do not expand build territory until they finish building.
   * Guard Towers themselves can be built anywhere on dry land across the map!
   */
  const isWithinBuildTerritory = (sx: number, sz: number): boolean => {
    const distSpawn = Math.hypot(
      sx - spawnPointPosition.x,
      sz - spawnPointPosition.z,
    );
    if (distSpawn <= SPAWN_BUILD_RADIUS) return true;

    for (const other of huts.values()) {
      if (other.team !== 1 || other.stage <= 0) continue;
      const anchorRadius =
        other.kind === 'guard_tower'
          ? GUARD_TOWER_BUILD_RADIUS
          : other.kind === 'hut'
            ? HUT_BUILD_RADIUS
            : 0;
      if (anchorRadius <= 0) continue;
      const distAnchor = Math.hypot(
        sx - other.position.x,
        sz - other.position.z,
      );
      if (distAnchor <= anchorRadius) return true;
    }
    return false;
  };

  /**
   * Populous Slope & Elevation Rules:
   * Whether a building can be placed depends strictly on flatness (slope) and
   * staying above water — sand, grass, and dirt tiles behave identically.
   * Guard Towers use a compact watchtower base footprint and tolerate slightly gentler slopes.
   */
  const isTerrainFootprintBuildable = (
    sx: number,
    sz: number,
    kind: BuildingKind,
    orientation: BuildingOrientation = 'horizontal',
  ): boolean => {
    const map = activeTerrain.getLevelMap();
    const isTower = kind === 'guard_tower';
    const minCenterWord = map.seaLevelWord + 9;
    const minEdgeWord = map.seaLevelWord + 8;
    const minNormalY = isTower ? 0.78 : 0.85;
    const minEdgeNormalY = isTower ? 0.75 : 0.83;

    const centerSample = activeTerrain.sampleHeight(sx, sz);
    if (
      !centerSample ||
      !centerSample.walkable ||
      centerSample.word < minCenterWord ||
      centerSample.normal.y < minNormalY
    ) {
      return false;
    }

    const maxDeltaY = isTower ? 0.72 : 0.4;
    let sampleOffsets: Array<[number, number]>;

    if (kind === 'firewarrior_hut') {
      // Full 4x4 Firewarrior Training Hut footprint (8.0 x 8.0) + safety margin + front doorway apron
      const rx = 4.25;
      const rz = 4.1;
      sampleOffsets = [
        [-rx, -rz],
        [0, -rz],
        [rx, -rz],
        [-rx, 0],
        [rx, 0],
        [-rx, rz],
        [0, rz],
        [rx, rz],
        [-rx * 0.55, -rz * 0.55],
        [rx * 0.55, -rz * 0.55],
        [-rx * 0.55, rz * 0.55],
        [rx * 0.55, rz * 0.55],
        [-1.65, rz + 0.45],
        [0, rz + 0.55],
        [1.65, rz + 0.45],
      ];
    } else if (kind === 'hut' || kind === 'warrior_hut') {
      // Full 3x3 building footprint + safety margin + front South (+Z) doorway apron.
      const rx = 3.25;
      const rz = 3.1;
      sampleOffsets = [
        [-rx, -rz],
        [0, -rz],
        [rx, -rz],
        [-rx, 0],
        [rx, 0],
        [-rx, rz],
        [0, rz],
        [rx, rz],
        [-rx * 0.55, -rz * 0.55],
        [rx * 0.55, -rz * 0.55],
        [-rx * 0.55, rz * 0.55],
        [rx * 0.55, rz * 0.55],
        [-1.35, rz + 0.45],
        [0, rz + 0.55],
        [1.35, rz + 0.45],
      ];
    } else if (kind === 'guard_tower') {
      // Compact watchtower root footprint — fits on ridges, bridges, and forward outposts
      const r = 1.65;
      sampleOffsets = [
        [-r, -r],
        [0, -r],
        [r, -r],
        [-r, 0],
        [r, 0],
        [-r, r],
        [0, r],
        [r, r],
      ];
    } else {
      const along = 3.15;
      const across = 1.45;
      const raw: Array<[number, number]> = [
        [-along, -across],
        [0, -across],
        [along, -across],
        [-along, 0],
        [along, 0],
        [-along, across],
        [0, across],
        [along, across],
      ];
      sampleOffsets =
        orientation === 'vertical'
          ? raw.map(([a, b]) => [b, a] as [number, number])
          : raw;
    }

    for (const [ox, oz] of sampleOffsets) {
      const s = activeTerrain.sampleHeight(sx + ox, sz + oz);
      if (!s || !s.walkable) return false;
      if (s.word < minEdgeWord) return false;
      if (s.normal.y < minEdgeNormalY) return false;
      if (Math.abs(s.y - centerSample.y) > maxDeltaY) return false;
    }

    return true;
  };

  interface ScorchedLandZone {
    x: number;
    z: number;
    radius: number;
    age: number;
    duration: number;
    intensity: 'earthquake' | 'volcano' | 'firestorm';
    crustMesh: THREE.Mesh;
    crustMat: THREE.MeshBasicMaterial;
    lavaMesh: THREE.Mesh;
    lavaMat: THREE.MeshBasicMaterial;
  }
  const scorchedZones: ScorchedLandZone[] = [];

  const createTerrainConformingDisc = (
    cx: number,
    cz: number,
    radius: number,
    yOffset: number,
  ): {
    geo: THREE.PlaneGeometry;
    flatCoords: Float32Array;
    centerY: number;
  } => {
    const segs = 28;
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const waterY = activeTerrain.getLevelMap().waterY;
    const centerSample = activeTerrain.sampleHeight(cx, cz);
    const centerY = centerSample ? Math.max(centerSample.y, waterY - 0.12) : waterY;
    const flatCoords = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      let lx = pos.getX(i);
      let lz = pos.getZ(i);
      const dist = Math.hypot(lx, lz);
      if (dist > radius) {
        const scale = radius / Math.max(0.001, dist);
        lx *= scale;
        lz *= scale;
        pos.setX(i, lx);
        pos.setZ(i, lz);
      }
      flatCoords[i * 2] = lx;
      flatCoords[i * 2 + 1] = lz;
      const wx = cx + lx;
      const wz = cz + lz;
      const s = activeTerrain.sampleHeight(wx, wz);
      const py = s ? Math.max(s.y, waterY - 0.12) : waterY;
      // Store relative height offset so flat mode sits cleanly on terrain without double-lifting
      pos.setY(i, py - centerY + yOffset);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return { geo, flatCoords, centerY };
  };

  const createScorchedCanvasTexture = (
    mode: 'crust' | 'lava',
    intensity: 'earthquake' | 'volcano' | 'firestorm',
  ): THREE.CanvasTexture => {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;
    if (mode === 'crust') {
      // Smooth organic charred ash/earth gradient with soft feathered edges (no harsh polka dots)
      const grad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.48);
      if (intensity === 'firestorm') {
        grad.addColorStop(0, 'rgba(18, 11, 8, 0.88)');
        grad.addColorStop(0.45, 'rgba(26, 16, 11, 0.72)');
        grad.addColorStop(0.76, 'rgba(34, 22, 16, 0.34)');
        grad.addColorStop(1, 'rgba(34, 22, 16, 0)');
      } else if (intensity === 'volcano') {
        grad.addColorStop(0, 'rgba(10, 6, 5, 0.94)');
        grad.addColorStop(0.55, 'rgba(18, 11, 8, 0.84)');
        grad.addColorStop(0.82, 'rgba(28, 18, 14, 0.44)');
        grad.addColorStop(1, 'rgba(28, 18, 14, 0)');
      } else {
        grad.addColorStop(0, 'rgba(14, 9, 7, 0.88)');
        grad.addColorStop(0.48, 'rgba(22, 14, 10, 0.74)');
        grad.addColorStop(0.78, 'rgba(30, 20, 14, 0.34)');
        grad.addColorStop(1, 'rgba(30, 20, 14, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Soft cloudy soot smudges inside the burned core for natural scorched-earth texture
      for (let i = 0; i < 24; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2);
        const rad = Math.sqrt((i + 0.5) / 28) * (size * 0.32);
        const sx = cx + Math.cos(ang) * rad;
        const sy = cy + Math.sin(ang) * rad;
        const sr = 14 + (i % 5) * 6;
        const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
        sg.addColorStop(0, 'rgba(8, 4, 3, 0.28)');
        sg.addColorStop(1, 'rgba(8, 4, 3, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Warm translucent orange-amber radial glow so the splitting/terraforming ground remains visible underneath
      const grad = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.48);
      if (intensity === 'firestorm') {
        grad.addColorStop(0, 'rgba(255, 215, 95, 0.72)');
        grad.addColorStop(0.32, 'rgba(255, 118, 22, 0.52)');
        grad.addColorStop(0.68, 'rgba(215, 48, 8, 0.26)');
        grad.addColorStop(1, 'rgba(180, 24, 4, 0)');
      } else if (intensity === 'volcano') {
        grad.addColorStop(0, 'rgba(255, 225, 105, 0.90)');
        grad.addColorStop(0.36, 'rgba(255, 96, 16, 0.74)');
        grad.addColorStop(0.72, 'rgba(200, 32, 6, 0.42)');
        grad.addColorStop(1, 'rgba(160, 18, 2, 0)');
      } else {
        // Translucent glowing orange seismic ring expanding from center out
        grad.addColorStop(0, 'rgba(255, 224, 118, 0.68)');
        grad.addColorStop(0.34, 'rgba(255, 124, 24, 0.48)');
        grad.addColorStop(0.68, 'rgba(220, 56, 8, 0.24)');
        grad.addColorStop(1, 'rgba(175, 24, 4, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Soft glowing golden-orange crack veins radiating from center outward
      const veins = intensity === 'volcano' ? 10 : intensity === 'firestorm' ? 6 : 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let v = 0; v < veins; v++) {
        const baseAng = (v / veins) * Math.PI * 2 + 0.3;
        // Soft orange outer bloom along each fissure vein
        ctx.strokeStyle = 'rgba(255, 130, 28, 0.34)';
        ctx.lineWidth = intensity === 'volcano' ? 7.5 : 5.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let step = 1; step <= 4; step++) {
          const r = (step / 4) * size * 0.42;
          const wobble = Math.sin(step * 2.1 + v * 1.7) * 0.22;
          ctx.lineTo(
            cx + Math.cos(baseAng + wobble) * r,
            cy + Math.sin(baseAng + wobble) * r,
          );
        }
        ctx.stroke();

        // Crisp translucent golden fissure core
        ctx.strokeStyle = 'rgba(255, 232, 135, 0.68)';
        ctx.lineWidth = intensity === 'volcano' ? 3.2 : 2.2;
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const addScorchedLandZone = (
    x: number,
    z: number,
    radius: number,
    duration: number,
    intensity: 'earthquake' | 'volcano' | 'firestorm' = 'earthquake',
  ) => {
    // Deduplicate overlapping firestorm scorch zones so a multi-meteor barrage
    // merges cleanly into glowing burning ground instead of stacking opaque black discs.
    if (intensity === 'firestorm') {
      for (const existing of scorchedZones) {
        if (
          existing.intensity === 'firestorm' &&
          Math.hypot(existing.x - x, existing.z - z) <= Math.max(2.6, radius * 0.68)
        ) {
          existing.age = Math.min(existing.age, 0.75);
          existing.duration = Math.max(existing.duration, duration);
          return;
        }
      }
    }

    const crustDisc = createTerrainConformingDisc(x, z, radius, 0.07);
    const crustTex = createScorchedCanvasTexture('crust', intensity);
    const crustMat = new THREE.MeshBasicMaterial({
      map: crustTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const crustMesh = new THREE.Mesh(crustDisc.geo, crustMat);
    crustMesh.position.set(x, crustDisc.centerY, z);
    crustMesh.scale.set(0.12, 1, 0.12);
    crustMesh.renderOrder = 1;
    crustMesh.userData.sphereConform = {
      cx: x,
      cz: z,
      lift: 0.08,
      radius,
      scale: 0.12,
      flatCoords: crustDisc.flatCoords,
      dirty: true,
    };
    group.add(crustMesh);

    const lavaRadius =
      intensity === 'volcano'
        ? radius * 0.96
        : intensity === 'firestorm'
          ? radius * 0.92
          : radius * 0.94;
    const lavaDisc = createTerrainConformingDisc(x, z, lavaRadius, 0.11);
    const lavaTex = createScorchedCanvasTexture('lava', intensity);
    const lavaMat = new THREE.MeshBasicMaterial({
      map: lavaTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const lavaMesh = new THREE.Mesh(lavaDisc.geo, lavaMat);
    lavaMesh.position.set(x, lavaDisc.centerY, z);
    lavaMesh.scale.set(0.08, 1, 0.08);
    lavaMesh.renderOrder = 2;
    lavaMesh.userData.sphereConform = {
      cx: x,
      cz: z,
      lift: 0.12,
      radius: lavaRadius,
      scale: 0.08,
      flatCoords: lavaDisc.flatCoords,
      dirty: true,
    };
    group.add(lavaMesh);

    scorchedZones.push({
      x,
      z,
      radius,
      age: 0,
      duration,
      intensity,
      crustMesh,
      crustMat,
      lavaMesh,
      lavaMat,
    });
  };

  const isPointOnScorchedLand = (
    x: number,
    z: number,
    padding = 2.0,
  ): boolean => {
    for (const sz of scorchedZones) {
      if (Math.hypot(x - sz.x, z - sz.z) <= sz.radius + padding) {
        return true;
      }
    }
    return false;
  };

  const clearScorchedZones = () => {
    for (const sz of scorchedZones) {
      group.remove(sz.crustMesh);
      group.remove(sz.lavaMesh);
      sz.crustMesh.geometry.dispose();
      sz.crustMat.map?.dispose();
      sz.crustMat.dispose();
      sz.lavaMesh.geometry.dispose();
      sz.lavaMat.map?.dispose();
      sz.lavaMat.dispose();
    }
    scorchedZones.length = 0;
  };

  const evaluatePlacementAt = (
    sx: number,
    sz: number,
  ): {
    valid: boolean;
    reason?: PlacementBlockReason;
    blocker?: PlacementBlocker;
  } => {
    const kind = placementKind ?? 'hut';

    // Guard Towers can be placed anywhere on dry land across the entire map!
    if (kind !== 'guard_tower' && !isWithinBuildTerritory(sx, sz)) {
      return { valid: false, reason: 'radius' };
    }

    if (isPointOnScorchedLand(sx, sz, kind === 'firewarrior_hut' ? 3.2 : 2.2)) {
      return { valid: false, reason: 'scorched' };
    }

    if (!isTerrainFootprintBuildable(sx, sz, kind, placementOrientation)) {
      return { valid: false, reason: 'slope' };
    }

    // Keep clear of all active team stone Reincarnation Circles (Teams 1–8)
    const spawnClearRadius =
      kind === 'firewarrior_hut' ? 8.0 : kind === 'guard_tower' ? 5.8 : 6.9;
    if (isNearAnySpawnPoint(sx, sz, spawnClearRadius)) {
      return { valid: false, reason: 'spawn' };
    }

    const isHutStructure = (k: BuildingKind) =>
      k === 'hut' || k === 'warrior_hut' || k === 'firewarrior_hut';
    // Footprints in world units: Hut 3x3 (6.0), Firewarrior Hut 4x4 (8.0),
    // Guard Tower / Fence / Gate 1x1 (2.0) — half-extents for spacing checks
    const getHalfFootprint = (k: BuildingKind) =>
      k === 'firewarrior_hut'
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD * 0.5
        : k === 'guard_tower' || k === 'fence' || k === 'gate'
          ? TACTICAL_TILE_WORLD * 0.5
          : HUT_FOOTPRINT_WORLD * 0.5;

    for (const other of huts.values()) {
      const dx = Math.abs(sx - other.position.x);
      const dz = Math.abs(sz - other.position.z);
      const blocker: PlacementBlocker = {
        id: other.id,
        kind: other.kind,
        team: other.team,
        dist: Math.hypot(dx, dz),
      };
      if (kind === 'guard_tower' && other.kind === 'guard_tower') {
        if (dx < 4.0 && dz < 4.0) {
          return { valid: false, reason: 'structure', blocker };
        }
      } else if (kind === 'guard_tower' || other.kind === 'guard_tower') {
        const hasFw = kind === 'firewarrior_hut' || other.kind === 'firewarrior_hut';
        const boxLim = hasFw ? 5.7 : 4.7;
        const radLim = hasFw ? 6.2 : 5.2;
        if (dx < boxLim && dz < boxLim && Math.hypot(dx, dz) < radLim) {
          return { valid: false, reason: 'structure', blocker };
        }
      } else if (isHutStructure(kind) && isHutStructure(other.kind)) {
        // Footprint-based spacing — buildings may sit edge-to-edge (~6.0 hut-to-hut)
        const minSpacing =
          getHalfFootprint(kind) + getHalfFootprint(other.kind) - 0.1;
        if (dx < minSpacing && dz < minSpacing) {
          return { valid: false, reason: 'structure', blocker };
        }
      } else {
        const minSpacing = getHalfFootprint(kind) + getHalfFootprint(other.kind) - 0.1;
        if (dx < minSpacing && dz < minSpacing) {
          return { valid: false, reason: 'structure', blocker };
        }
      }
    }

    if (
      woodSystem.hasTreeNearPoint(
        sx,
        sz,
        kind === 'firewarrior_hut' ? 3.5 : kind === 'guard_tower' ? 1.85 : 2.5,
      )
    ) {
      return { valid: false, reason: 'tree' };
    }

    return { valid: true };
  };

  const syncGhostAppearance = () => {
    if (!placementKind) return;
    const isTower = placementKind === 'guard_tower';
    const isFirewarrior = placementKind === 'firewarrior_hut';
    const isWallKind = placementKind === 'fence' || placementKind === 'gate';
    const isHutKind =
      placementKind === 'hut' ||
      placementKind === 'warrior_hut' ||
      placementKind === 'firewarrior_hut';
    const padScale = isTower
      ? 0.62
      : isFirewarrior
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD / HUT_FOOTPRINT_WORLD
        : 1;
    ghostPad.scale.set(padScale, 1, padScale);
    ghostBorderLine.scale.set(padScale, 1, padScale);
    ghostFrontGraphicGroup.scale.set(padScale, 1, padScale);
    ghostFrontGraphicGroup.visible = isHutKind || isTower;
    const apronScale = isFirewarrior ? 10.0 / HUT_DOOR_SPACING_WORLD : 1;
    ghostDoorApron.scale.set(apronScale, 1, apronScale);
    ghostDoorApron.visible = isHutKind;
    doorMarker.visible = isHutKind || isTower;
    doorMarker.position.z = isTower
      ? HUT_FOOTPRINT_WORLD * 0.31 + 0.42
      : isFirewarrior
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD / 2 + 0.55
        : HUT_FOOTPRINT_WORLD / 2 + 0.45;
    ghostFootprintGroup.rotation.y = isWallKind
      ? 0
      : buildingFacingToYaw(placementFacing);
    wallPreviewGroup.visible = isWallKind;
    gateGapMarker.visible = placementKind === 'gate';
    wallPreviewGroup.rotation.y =
      placementOrientation === 'vertical' ? Math.PI / 2 : 0;
  };

  const getWoodCostForKind = (kind: BuildingKind): number =>
    kind === 'guard_tower'
      ? GUARD_TOWER_WOOD_COST
      : kind === 'warrior_hut'
        ? WARRIOR_HUT_WOOD_COST
        : kind === 'firewarrior_hut'
          ? FIREWARRIOR_HUT_WOOD_COST
          : kind === 'gate'
            ? GATE_WOOD_COST
            : kind === 'fence'
              ? FENCE_WOOD_COST
              : HUT_WOOD_COST;

  const getKindDisplayName = (kind: BuildingKind): string =>
    kind === 'guard_tower'
      ? 'Guard Tower'
      : kind === 'warrior_hut'
        ? 'Warrior Hut'
        : kind === 'firewarrior_hut'
          ? 'Firewarrior Hut'
          : kind === 'gate'
            ? 'Gate'
            : kind === 'fence'
              ? 'Fence'
              : 'Hut';

  const conformPadToTerrain = (
    geo: THREE.PlaneGeometry,
    baseArr: Float32Array,
    cx: number,
    cz: number,
    baseY: number,
    padScale: number,
    yaw: number,
  ): number => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    let minDy = 0;
    let maxDy = 0;
    for (let i = 0; i < arr.length; i += 3) {
      const lx = baseArr[i] * padScale;
      const lz = baseArr[i + 2] * padScale;
      const wx = cx + lx * cosY + lz * sinY;
      const wz = cz - lx * sinY + lz * cosY;
      const s = activeTerrain.sampleHeight(wx, wz);
      const dy = s ? s.y - baseY : 0;
      arr[i] = baseArr[i];
      arr[i + 1] = dy + 0.04;
      arr[i + 2] = baseArr[i + 2];
      if (dy < minDy) minDy = dy;
      if (dy > maxDy) maxDy = dy;
    }
    posAttr.needsUpdate = true;
    return maxDy - minDy;
  };

  let placementDragStart: THREE.Vector3 | null = null;
  let placementDragPoints: Array<{ x: number; z: number; y: number; valid: boolean }> = [];

  const clearDragGhostVisuals = () => {
    dragGhostGroup.visible = false;
    for (const slot of dragGhostSlots) slot.group.visible = false;
    placementDragStart = null;
    placementDragPoints = [];
  };

  const setPlacementMode = (kind: BuildingKind | null) => {
    placementKind = kind;
    clearDragGhostVisuals();
    if (!kind) {
      ghostGroup.visible = false;
      lastPreviewWorldPoint = null;
    } else {
      syncGhostAppearance();
    }
  };

  const togglePlacementOrientation = (): BuildingOrientation => {
    if (placementKind === 'fence' || placementKind === 'gate') {
      placementOrientation =
        placementOrientation === 'horizontal' ? 'vertical' : 'horizontal';
    } else {
      const idx = BUILDING_FACING_ORDER.indexOf(placementFacing);
      placementFacing =
        BUILDING_FACING_ORDER[(idx + 1) % BUILDING_FACING_ORDER.length];
    }
    syncGhostAppearance();
    if (lastPreviewWorldPoint) {
      updatePlacementPreview(lastPreviewWorldPoint);
    }
    return placementOrientation;
  };

  const updatePlacementPreview = (worldPoint: THREE.Vector3 | null): boolean => {
    if (!placementKind || !worldPoint) {
      ghostGroup.visible = false;
      lastPlacementBlocker = null;
      return false;
    }
    lastPreviewWorldPoint = worldPoint.clone();

    const sx = snapToTacticalGrid(worldPoint.x);
    const sz = snapToTacticalGrid(worldPoint.z);
    const sample = activeTerrain.sampleHeight(sx, sz);
    const baseY = sample ? sample.y : worldPoint.y;
    const check = evaluatePlacementAt(sx, sz);
    lastPlacementBlocker = check.valid ? null : (check.blocker ?? null);

    const isTower = placementKind === 'guard_tower';
    const isFirewarrior = placementKind === 'firewarrior_hut';
    const isWallKind = placementKind === 'fence' || placementKind === 'gate';
    const padScale = isTower
      ? 0.62
      : isFirewarrior
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD / HUT_FOOTPRINT_WORLD
        : 1;
    const yaw = isWallKind ? 0 : buildingFacingToYaw(placementFacing);

    // Conform ghost pad vertices to actual terrain relief & detect gentle slopes to auto-level
    const spread = conformPadToTerrain(
      ghostPadGeo,
      ghostPadBasePos,
      sx,
      sz,
      baseY,
      padScale,
      yaw,
    );

    ghostGroup.visible = true;
    ghostGroup.position.set(sx, baseY, sz);
    ghostPadMat.color.setHex(
      check.valid ? (spread > 0.16 ? 0xd9f7ff : 0xffffff) : 0xe84848,
    );
    ghostPadMat.opacity = check.valid ? 0.44 : 0.48;
    ghostBorderMat.color.setHex(check.valid ? 0xffffff : 0xff5252);
    ghostFrontMat.color.setHex(check.valid ? 0xffffff : 0xff6b6b);
    ghostDoorApronMat.color.setHex(check.valid ? 0xf2f6fa : 0xe84848);
    doorMarkerMat.color.setHex(check.valid ? 0xffffff : 0xff4444);
    wallBarMat.color.setHex(check.valid ? 0xffffff : 0xe85252);

    const unitCost = getWoodCostForKind(placementKind);
    const label = `${getKindDisplayName(placementKind)} · ${unitCost} Wood`;
    const sub = check.valid
      ? spread > 0.16
        ? 'Auto-levels ground · Drag for row'
        : 'Drag to place multiple'
      : check.reason === 'slope'
        ? 'Too steep / underwater'
        : check.reason === 'radius'
          ? 'Outside build territory'
          : check.reason === 'tree'
            ? 'Blocked by tree'
            : 'Blocked';
    updateGhostCostBadge(label, sub, check.valid);
    ghostCostSprite.position.set(0, 3.8, 0);
    return check.valid;
  };

  const beginPlacementDrag = (startPoint: THREE.Vector3) => {
    if (!placementKind) return;
    placementDragStart = startPoint.clone();
    placementDragPoints = [];
  };

  const updatePlacementDrag = (
    endPoint: THREE.Vector3,
  ): { totalSlots: number; validSlots: number; totalWoodCost: number } => {
    if (!placementKind || !placementDragStart) {
      return { totalSlots: 0, validSlots: 0, totalWoodCost: 0 };
    }
    const kind = placementKind;
    const isTower = kind === 'guard_tower';
    const isFirewarrior = kind === 'firewarrior_hut';
    const isWallKind = kind === 'fence' || kind === 'gate';
    const spacing = isFirewarrior
      ? FIREWARRIOR_HUT_FOOTPRINT_WORLD + 2.0
      : isTower
        ? 5.0
        : isWallKind
          ? HUT_FOOTPRINT_WORLD
          : HUT_DOOR_SPACING_WORLD;
    const padScale = isTower
      ? 0.62
      : isFirewarrior
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD / HUT_FOOTPRINT_WORLD
        : 1;
    const yaw = isWallKind ? 0 : buildingFacingToYaw(placementFacing);

    const dx = endPoint.x - placementDragStart.x;
    const dz = endPoint.z - placementDragStart.z;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(
      1,
      Math.min(MAX_DRAG_GHOSTS, Math.floor(dist / spacing) + 1),
    );
    const ux = dist > 0.001 ? dx / dist : 1;
    const uz = dist > 0.001 ? dz / dist : 0;

    const seen = new Set<string>();
    const pts: Array<{ x: number; z: number; y: number; valid: boolean }> = [];
    let validCount = 0;

    for (let i = 0; i < steps; i++) {
      const rx = placementDragStart.x + ux * (i * spacing);
      const rz = placementDragStart.z + uz * (i * spacing);
      const sx = snapToTacticalGrid(rx);
      const sz = snapToTacticalGrid(rz);
      const key = `${sx.toFixed(1)},${sz.toFixed(1)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const sample = activeTerrain.sampleHeight(sx, sz);
      const baseY = sample ? sample.y : endPoint.y;
      let valid = evaluatePlacementAt(sx, sz).valid;
      if (valid) {
        // Ensure earlier valid drag slots don't overlap this slot
        for (const prev of pts) {
          if (!prev.valid) continue;
          const pdx = Math.abs(sx - prev.x);
          const pdz = Math.abs(sz - prev.z);
          const minSep = isTower ? 4.0 : isFirewarrior ? 7.9 : 5.9;
          if (pdx < minSep && pdz < minSep) {
            valid = false;
            break;
          }
        }
      }
      if (valid) validCount++;
      pts.push({ x: sx, z: sz, y: baseY, valid });
    }

    placementDragPoints = pts;
    const isMulti = pts.length > 1;
    dragGhostGroup.visible = isMulti;
    for (let i = 0; i < MAX_DRAG_GHOSTS; i++) {
      const slot = dragGhostSlots[i];
      if (!isMulti || i >= pts.length) {
        slot.group.visible = false;
        continue;
      }
      const p = pts[i];
      slot.group.visible = true;
      slot.group.position.set(p.x, p.y, p.z);
      slot.group.rotation.y = yaw;
      slot.pad.scale.set(padScale, 1, padScale);
      slot.border.scale.set(padScale, 1, padScale);
      conformPadToTerrain(
        slot.padGeo,
        slot.padBase,
        p.x,
        p.z,
        p.y,
        padScale,
        yaw,
      );
      slot.padMat.color.setHex(p.valid ? 0xffffff : 0xe84848);
      slot.padMat.opacity = p.valid ? 0.42 : 0.46;
      slot.borderMat.color.setHex(p.valid ? 0xffffff : 0xff5252);
    }

    const unitCost = getWoodCostForKind(kind);
    const totalWoodCost = validCount * unitCost;
    if (isMulti) {
      const last = pts[pts.length - 1];
      ghostGroup.visible = true;
      ghostGroup.position.set(last.x, last.y, last.z);
      ghostPad.visible = false;
      ghostBorderLine.visible = false;
      ghostDoorApron.visible = false;
      ghostFrontGraphicGroup.visible = false;
      doorMarker.visible = false;
      updateGhostCostBadge(
        `${validCount}× ${getKindDisplayName(kind)} · ${totalWoodCost} Wood`,
        validCount > 0 ? 'Release to stamp row' : 'No valid spots in row',
        validCount > 0,
      );
      ghostCostSprite.position.set(0, 4.1, 0);
    } else {
      ghostPad.visible = true;
      ghostBorderLine.visible = true;
      syncGhostAppearance();
      updatePlacementPreview(endPoint);
    }

    return { totalSlots: pts.length, validSlots: validCount, totalWoodCost };
  };

  const cancelPlacementDrag = () => {
    clearDragGhostVisuals();
    ghostPad.visible = true;
    ghostBorderLine.visible = true;
    syncGhostAppearance();
  };

  const isPlacementDragging = () => placementDragStart !== null;

  const getPlacementBlocker = (): PlacementBlocker | null =>
    lastPlacementBlocker;

  const tryPlaceHutAt = (
    worldPoint: THREE.Vector3,
    keepPlacementMode = false,
  ): {
    entity: HutEntity | null;
    reason?: PlacementBlockReason;
    blocker?: PlacementBlocker;
  } => {
    if (!placementKind) return { entity: null, reason: 'blocked' };

    const sx = snapToTacticalGrid(worldPoint.x);
    const sz = snapToTacticalGrid(worldPoint.z);
    const check = evaluatePlacementAt(sx, sz);
    if (!check.valid) {
      return { entity: null, reason: check.reason, blocker: check.blocker };
    }

    const kind = placementKind;
    const orientation = placementOrientation;
    const woodRequired =
      kind === 'guard_tower'
        ? GUARD_TOWER_WOOD_COST
        : kind === 'warrior_hut'
          ? WARRIOR_HUT_WOOD_COST
          : kind === 'firewarrior_hut'
            ? FIREWARRIOR_HUT_WOOD_COST
            : kind === 'gate'
              ? GATE_WOOD_COST
              : kind === 'fence'
                ? FENCE_WOOD_COST
                : HUT_WOOD_COST;

    // Auto-flatten the immediate building footprint so placed foundations conform cleanly to the ground
    const flattenRadius =
      kind === 'firewarrior_hut'
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD * 0.56
        : kind === 'guard_tower'
          ? 1.65
          : HUT_FOOTPRINT_WORLD * 0.54;
    if (
      kind === 'hut' ||
      kind === 'guard_tower' ||
      kind === 'warrior_hut' ||
      kind === 'firewarrior_hut'
    ) {
      activeTerrain.flattenBuildingPlot(sx, sz, flattenRadius);
    }
    const sample = activeTerrain.sampleHeight(sx, sz);
    const y = sample ? sample.y : 0;
    const id = `${kind}_${nextHutId++}`;

    const hutGroup = new THREE.Group();
    hutGroup.position.set(sx, y, sz);

    const visualContainer = new THREE.Group();
    const isRotatableFrontKind =
      kind === 'hut' ||
      kind === 'guard_tower' ||
      kind === 'warrior_hut' ||
      kind === 'firewarrior_hut';
    const facingYaw = isRotatableFrontKind
      ? buildingFacingToYaw(placementFacing)
      : 0;
    visualContainer.rotation.y = facingYaw;
    hutGroup.add(visualContainer);

    const frontWoodGroup = new THREE.Group();
    // Staged right in front-right of the rotated Hut entrance (opposite the front-left campfire)
    const cosF = Math.cos(facingYaw);
    const sinF = Math.sin(facingYaw);
    frontWoodGroup.position.set(
      1.18 * cosF + 2.75 * sinF,
      0.04,
      -1.18 * sinF + 2.75 * cosF,
    );
    frontWoodGroup.rotation.y = facingYaw;
    hutGroup.add(frontWoodGroup);

    const { fireGroup, fireFlames, fireSmokePuffs } = buildBuildingFireOverlay(
      kind,
      0,
    );
    hutGroup.add(fireGroup);

    let alarmRingMesh: THREE.Mesh | undefined;
    let generalBeaconMesh: THREE.Mesh | undefined;
    if (kind === 'guard_tower') {
      alarmRingMesh = new THREE.Mesh(callToArmsRingGeo, callToArmsRingMat);
      alarmRingMesh.position.y = 0.22;
      alarmRingMesh.visible = false;
      hutGroup.add(alarmRingMesh);

      generalBeaconMesh = new THREE.Mesh(
        generalTowerBeaconGeo,
        generalTowerBeaconMat,
      );
      generalBeaconMesh.position.y = 4.68;
      generalBeaconMesh.visible = false;
      hutGroup.add(generalBeaconMesh);
    }

    const hitMesh = new THREE.Mesh(
      kind === 'firewarrior_hut'
        ? new THREE.CylinderGeometry(3.75, 4.05, 6.0, 12)
        : kind === 'hut' || kind === 'warrior_hut'
          ? new THREE.CylinderGeometry(2.75, 3.0, 5.0, 12)
          : kind === 'guard_tower'
            ? new THREE.CylinderGeometry(2.2, 2.55, 6.2, 12)
            : new THREE.BoxGeometry(
                orientation === 'horizontal' ? HUT_FOOTPRINT_WORLD : 2.2,
                3.4,
                orientation === 'horizontal' ? 2.2 : HUT_FOOTPRINT_WORLD,
              ),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y =
      kind === 'firewarrior_hut'
        ? 3.0
        : kind === 'guard_tower'
          ? 3.1
          : kind === 'hut' || kind === 'warrior_hut'
            ? 2.5
            : 1.7;
    hitMesh.userData = { kind: 'hut', id };
    hutGroup.add(hitMesh);

    group.add(hutGroup);

    const doorDist =
      kind === 'firewarrior_hut'
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD / 2 + 0.75
        : HUT_FOOTPRINT_WORLD / 2 + 0.65;
    const doorPosition = isRotatableFrontKind
      ? new THREE.Vector3(
          sx + Math.sin(facingYaw) * doorDist,
          y,
          sz + Math.cos(facingYaw) * doorDist,
        )
      : orientation === 'horizontal'
        ? new THREE.Vector3(sx, y, sz + 1.8)
        : new THREE.Vector3(sx + 1.8, y, sz);

    const maxWoodHp = computeMaxWoodHp(kind, 0, woodRequired);
    const trainingRequired =
      kind === 'warrior_hut'
        ? WARRIOR_TRAIN_MANA_COST
        : kind === 'firewarrior_hut'
          ? FIREWARRIOR_TRAIN_MANA_COST
          : 0;
    const entity: HutEntity = {
      id,
      kind,
      team: 1,
      orientation,
      group: hutGroup,
      visualContainer,
      frontWoodGroup,
      fireGroup,
      fireFlames,
      fireSmokePuffs,
      hitMesh,
      position: new THREE.Vector3(sx, y, sz),
      doorPosition,
      stage: 0,
      woodDelivered: 0,
      woodRequired,
      woodHp: 1,
      maxWoodHp,
      fireTimer: 0,
      frontWoodCount: 0,
      constructionProgress: 0,
      occupantIds: [],
      enemyOccupants: 0,
      sprogProgress: 0,
      upgradeProgress: 0,
      trainingProgress: 0,
      trainingRequired,
      garrisonRole: null,
      alarmTimer: 0,
      alarmRingMesh,
      generalBeaconMesh,
      doorBlockedByTree:
        kind === 'hut'
          ? woodSystem.hasTreeNearPoint(
              doorPosition.x,
              doorPosition.z,
              HUT_DOOR_TREE_BLOCK_RADIUS,
            )
          : false,
      blockedByPeople: false,
      gateOpen: false,
      gateOpenAnim: 0,
      animParts: { smokePuffs: [] },
    };

    rebuildBuildingVisual(entity);
    huts.set(id, entity);
    spawnPlacementBeam(sx, y, sz);
    if (keepPlacementMode) {
      updatePlacementPreview(worldPoint);
    } else {
      placementKind = null;
      ghostGroup.visible = false;
      lastPreviewWorldPoint = null;
    }
    return { entity };
  };

  const placePrebuiltHutAt = (
    x: number,
    z: number,
    stage: 1 | 2 | 3 = 1,
    team: BuildingTeam = 1,
  ): HutEntity | null => {
    const sx = snapToTacticalGrid(x);
    const sz = snapToTacticalGrid(z);
    if (!isTerrainFootprintBuildable(sx, sz, 'hut', 'horizontal')) return null;
    const sample = activeTerrain.sampleHeight(sx, sz);
    if (!sample) return null;

    // Keep clear of all active Reincarnation Circles
    if (isNearAnySpawnPoint(sx, sz, 6.9)) {
      return null;
    }

    // Avoid overlap with another already-placed building (keeping uniform hut-to-hut aisles)
    for (const other of huts.values()) {
      const dx = Math.abs(sx - other.position.x);
      const dz = Math.abs(sz - other.position.z);
      // Footprint-based spacing — buildings may sit edge-to-edge
      const minSpacing =
        other.kind === 'firewarrior_hut'
          ? FIREWARRIOR_HUT_FOOTPRINT_WORLD * 0.5 + HUT_FOOTPRINT_WORLD * 0.5 - 0.1
          : other.kind === 'guard_tower' || other.kind === 'fence' || other.kind === 'gate'
            ? HUT_FOOTPRINT_WORLD * 0.5 + TACTICAL_TILE_WORLD * 0.5 - 0.1
            : HUT_FOOTPRINT_WORLD - 0.1;
      if (dx < minSpacing && dz < minSpacing) {
        return null;
      }
    }

    const y = sample.y;
    const id = `hut_t${team}_${nextHutId++}`;
    const hutGroup = new THREE.Group();
    hutGroup.position.set(sx, y, sz);

    const visualContainer = new THREE.Group();
    hutGroup.add(visualContainer);

    const frontWoodGroup = new THREE.Group();
    frontWoodGroup.position.set(1.18, 0.04, 2.75);
    hutGroup.add(frontWoodGroup);

    const { fireGroup, fireFlames, fireSmokePuffs } = buildBuildingFireOverlay(
      'hut',
      stage,
    );
    hutGroup.add(fireGroup);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 2.9, 4.8, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y = 2.4;
    hitMesh.userData = { kind: 'hut', id };
    hutGroup.add(hitMesh);

    group.add(hutGroup);

    const doorPosition = new THREE.Vector3(
      sx,
      y,
      sz + HUT_FOOTPRINT_WORLD / 2 + 0.65,
    );

    const maxWoodHp = computeMaxWoodHp('hut', stage, HUT_WOOD_COST);
    const entity: HutEntity = {
      id,
      kind: 'hut',
      team,
      orientation: 'horizontal',
      group: hutGroup,
      visualContainer,
      frontWoodGroup,
      fireGroup,
      fireFlames,
      fireSmokePuffs,
      hitMesh,
      position: new THREE.Vector3(sx, y, sz),
      doorPosition,
      stage,
      woodDelivered: HUT_WOOD_COST,
      woodRequired: HUT_WOOD_COST,
      woodHp: maxWoodHp,
      maxWoodHp,
      fireTimer: 0,
      frontWoodCount: 0,
      constructionProgress: 1,
      occupantIds: [],
      enemyOccupants: team !== 1 ? (stage === 3 ? 8 : stage === 2 ? 5 : 2) : 0,
      sprogProgress: 0,
      upgradeProgress: 0,
      trainingProgress: 0,
      trainingRequired: 0,
      garrisonRole: null,
      alarmTimer: 0,
      doorBlockedByTree: woodSystem.hasTreeNearPoint(
        doorPosition.x,
        doorPosition.z,
        HUT_DOOR_TREE_BLOCK_RADIUS,
      ),
      blockedByPeople: false,
      gateOpen: false,
      gateOpenAnim: 0,
      animParts: { smokePuffs: [] },
    };

    rebuildBuildingVisual(entity);
    huts.set(id, entity);
    return entity;
  };

  const placePrebuiltGuardTowerAt = (
    x: number,
    z: number,
    team: BuildingTeam = 1,
  ): HutEntity | null => {
    const sx = snapToTacticalGrid(x);
    const sz = snapToTacticalGrid(z);
    if (!isTerrainFootprintBuildable(sx, sz, 'guard_tower', 'horizontal')) {
      return null;
    }
    const sample = activeTerrain.sampleHeight(sx, sz);
    if (!sample) return null;

    if (isNearAnySpawnPoint(sx, sz, 6.1)) {
      return null;
    }

    for (const other of huts.values()) {
      if (
        Math.abs(sx - other.position.x) < HUT_FOOTPRINT_WORLD * 0.82 &&
        Math.abs(sz - other.position.z) < HUT_FOOTPRINT_WORLD * 0.82
      ) {
        return null;
      }
    }

    const y = sample.y;
    const id = `guard_tower_t${team}_${nextHutId++}`;
    const hutGroup = new THREE.Group();
    hutGroup.position.set(sx, y, sz);

    const visualContainer = new THREE.Group();
    hutGroup.add(visualContainer);

    const frontWoodGroup = new THREE.Group();
    frontWoodGroup.position.set(1.18, 0.04, 2.75);
    hutGroup.add(frontWoodGroup);

    const { fireGroup, fireFlames, fireSmokePuffs } = buildBuildingFireOverlay(
      'guard_tower',
      1,
    );
    hutGroup.add(fireGroup);

    const alarmRingMesh = new THREE.Mesh(callToArmsRingGeo, callToArmsRingMat);
    alarmRingMesh.position.y = 0.22;
    alarmRingMesh.visible = false;
    hutGroup.add(alarmRingMesh);

    const generalBeaconMesh = new THREE.Mesh(
      generalTowerBeaconGeo,
      generalTowerBeaconMat,
    );
    generalBeaconMesh.position.y = 4.68;
    generalBeaconMesh.visible = false;
    hutGroup.add(generalBeaconMesh);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.55, 6.2, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y = 3.1;
    hitMesh.userData = { kind: 'hut', id };
    hutGroup.add(hitMesh);

    group.add(hutGroup);

    const doorPosition = new THREE.Vector3(
      sx,
      y,
      sz + HUT_FOOTPRINT_WORLD / 2 + 0.65,
    );
    const maxWoodHp = computeMaxWoodHp('guard_tower', 1, GUARD_TOWER_WOOD_COST);
    const entity: HutEntity = {
      id,
      kind: 'guard_tower',
      team,
      orientation: 'horizontal',
      group: hutGroup,
      visualContainer,
      frontWoodGroup,
      fireGroup,
      fireFlames,
      fireSmokePuffs,
      hitMesh,
      position: new THREE.Vector3(sx, y, sz),
      doorPosition,
      stage: 1,
      woodDelivered: GUARD_TOWER_WOOD_COST,
      woodRequired: GUARD_TOWER_WOOD_COST,
      woodHp: maxWoodHp,
      maxWoodHp,
      fireTimer: 0,
      frontWoodCount: 0,
      constructionProgress: 1,
      occupantIds: [],
      enemyOccupants: 0,
      sprogProgress: 0,
      upgradeProgress: 0,
      trainingProgress: 0,
      trainingRequired: 0,
      garrisonRole: null,
      alarmTimer: 0,
      alarmRingMesh,
      generalBeaconMesh,
      doorBlockedByTree: false,
      blockedByPeople: false,
      gateOpen: false,
      gateOpenAnim: 0,
      animParts: { smokePuffs: [] },
    };

    rebuildBuildingVisual(entity);
    huts.set(id, entity);
    return entity;
  };

  /**
   * Places a stage-0 construction plan for any tribe (used by AI Knights to build
   * Huts, Guard Towers, Warrior Training Huts, and Firewarrior Training Huts).
   */
  const placeTeamBuildingPlanAt = (
    x: number,
    z: number,
    kind: 'hut' | 'guard_tower' | 'warrior_hut' | 'firewarrior_hut',
    team: BuildingTeam,
  ): HutEntity | null => {
    const sx = snapToTacticalGrid(x);
    const sz = snapToTacticalGrid(z);
    if (!isTerrainFootprintBuildable(sx, sz, kind, 'horizontal')) return null;
    if (isPointOnScorchedLand(sx, sz, 2.4)) return null;
    const sample = activeTerrain.sampleHeight(sx, sz);
    if (!sample) return null;

    const minSpawnClear =
      kind === 'firewarrior_hut' ? 8.0 : kind === 'guard_tower' ? 5.9 : 6.8;
    if (isNearAnySpawnPoint(sx, sz, minSpawnClear)) {
      return null;
    }

    const isHutKind =
      kind === 'hut' || kind === 'warrior_hut' || kind === 'firewarrior_hut';
    // Footprints in world units: Hut 3x3 (6.0), Firewarrior Hut 4x4 (8.0),
    // Guard Tower / Fence / Gate 1x1 (2.0) — half-extents for spacing checks
    const getHalfFootprint = (k: BuildingKind) =>
      k === 'firewarrior_hut'
        ? FIREWARRIOR_HUT_FOOTPRINT_WORLD * 0.5
        : k === 'guard_tower' || k === 'fence' || k === 'gate'
          ? TACTICAL_TILE_WORLD * 0.5
          : HUT_FOOTPRINT_WORLD * 0.5;
    for (const other of huts.values()) {
      const dx = Math.abs(sx - other.position.x);
      const dz = Math.abs(sz - other.position.z);
      if (kind === 'guard_tower' && other.kind === 'guard_tower') {
        if (dx < 4.0 && dz < 4.0) return null;
      } else if (kind === 'guard_tower' || other.kind === 'guard_tower') {
        const hasFw = kind === 'firewarrior_hut' || other.kind === 'firewarrior_hut';
        const boxLim = hasFw ? 5.7 : 4.7;
        const radLim = hasFw ? 6.2 : 5.2;
        if (dx < boxLim && dz < boxLim && Math.hypot(dx, dz) < radLim) return null;
      } else if (
        isHutKind &&
        (other.kind === 'hut' ||
          other.kind === 'warrior_hut' ||
          other.kind === 'firewarrior_hut')
      ) {
        // Footprint-based spacing — buildings may sit edge-to-edge
        const minSpacing =
          getHalfFootprint(kind) + getHalfFootprint(other.kind) - 0.1;
        if (dx < minSpacing && dz < minSpacing) {
          return null;
        }
      } else {
        const minSpacing = getHalfFootprint(kind) + getHalfFootprint(other.kind) - 0.1;
        if (dx < minSpacing && dz < minSpacing) {
          return null;
        }
      }
    }

    if (
      woodSystem.hasTreeNearPoint(
        sx,
        sz,
        kind === 'firewarrior_hut' ? 3.5 : kind === 'guard_tower' ? 1.85 : 2.5,
      )
    ) {
      return null;
    }

    if (isHutKind) {
      activeTerrain.flattenBuildingPlot(
        sx,
        sz,
        kind === 'firewarrior_hut' ? 4.35 : 3.25,
      );
    }

    const flatSample = activeTerrain.sampleHeight(sx, sz) ?? sample;
    const y = flatSample.y;
    const id = `${kind}_t${team}_${nextHutId++}`;
    const hutGroup = new THREE.Group();
    hutGroup.position.set(sx, y, sz);

    const visualContainer = new THREE.Group();
    hutGroup.add(visualContainer);

    const frontWoodGroup = new THREE.Group();
    frontWoodGroup.position.set(1.18, 0.04, 2.75);
    hutGroup.add(frontWoodGroup);

    const { fireGroup, fireFlames, fireSmokePuffs } = buildBuildingFireOverlay(
      kind,
      1,
    );
    hutGroup.add(fireGroup);

    const hitMesh = new THREE.Mesh(
      kind === 'firewarrior_hut'
        ? new THREE.CylinderGeometry(3.75, 4.05, 6.0, 12)
        : kind === 'guard_tower'
          ? new THREE.CylinderGeometry(2.2, 2.55, 6.2, 12)
          : new THREE.CylinderGeometry(2.75, 3.0, 5.0, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y =
      kind === 'firewarrior_hut' ? 3.0 : kind === 'guard_tower' ? 3.1 : 2.5;
    hitMesh.userData = { kind: 'hut', id };
    hutGroup.add(hitMesh);

    group.add(hutGroup);

    const woodRequired =
      kind === 'guard_tower'
        ? GUARD_TOWER_WOOD_COST
        : kind === 'warrior_hut'
          ? WARRIOR_HUT_WOOD_COST
          : kind === 'firewarrior_hut'
            ? FIREWARRIOR_HUT_WOOD_COST
            : HUT_WOOD_COST;
    const trainingRequired =
      kind === 'warrior_hut'
        ? WARRIOR_TRAIN_MANA_COST
        : kind === 'firewarrior_hut'
          ? FIREWARRIOR_TRAIN_MANA_COST
          : 0;
    const doorPosition = new THREE.Vector3(
      sx,
      y,
      sz +
        (kind === 'firewarrior_hut'
          ? FIREWARRIOR_HUT_FOOTPRINT_WORLD / 2 + 0.75
          : HUT_FOOTPRINT_WORLD / 2 + 0.65),
    );
    const maxWoodHp = computeMaxWoodHp(kind, 0, woodRequired);

    const entity: HutEntity = {
      id,
      kind,
      team,
      orientation: 'horizontal',
      group: hutGroup,
      visualContainer,
      frontWoodGroup,
      fireGroup,
      fireFlames,
      fireSmokePuffs,
      hitMesh,
      position: new THREE.Vector3(sx, y, sz),
      doorPosition,
      stage: 0,
      woodDelivered: 0,
      woodRequired,
      woodHp: 1,
      maxWoodHp,
      fireTimer: 0,
      frontWoodCount: 0,
      constructionProgress: 0,
      occupantIds: [],
      enemyOccupants: 0,
      sprogProgress: 0,
      upgradeProgress: 0,
      trainingProgress: 0,
      trainingRequired,
      garrisonRole: null,
      alarmTimer: 0,
      doorBlockedByTree: false,
      blockedByPeople: false,
      gateOpen: false,
      gateOpenAnim: 0,
      animParts: { smokePuffs: [] },
    };

    rebuildBuildingVisual(entity);
    huts.set(id, entity);
    return entity;
  };

  const levelBuildingFoundation = (b: HutEntity, strength = 1.0) => {
    if (b.kind === 'fence' || b.kind === 'gate') return;
    const radius =
      b.kind === 'firewarrior_hut'
        ? 4.4
        : b.kind === 'guard_tower'
          ? 1.65
          : 3.35;
    if (
      activeTerrain.flattenBuildingPlot(
        b.position.x,
        b.position.z,
        radius,
        strength,
      )
    ) {
      const s = activeTerrain.sampleHeight(b.position.x, b.position.z);
      if (s) {
        b.position.y = s.y;
        b.group.position.y = s.y;
      }
      const ds = activeTerrain.sampleHeight(b.doorPosition.x, b.doorPosition.z);
      if (ds) {
        b.doorPosition.y = ds.y;
      }
    }
  };

  /**
   * Advances an AI Knight's construction on a team's stage-0 building plan at a
   * fair, human-paced rate so AI tribes do not overwhelm the map with 10 huts early.
   */
  const advanceTeamBuildingWork = (
    hutId: string,
    dt: number,
  ): { completedNow: boolean } => {
    const b = huts.get(hutId);
    if (!b || b.stage !== 0) return { completedNow: false };

    const totalBuildSeconds =
      b.kind === 'firewarrior_hut'
        ? AI_FIREWARRIOR_HUT_BUILD_SECONDS
        : b.kind === 'warrior_hut'
          ? AI_WARRIOR_HUT_BUILD_SECONDS
          : b.kind === 'guard_tower'
            ? AI_TOWER_BUILD_SECONDS
            : AI_HUT_BUILD_SECONDS;
    b.constructionProgress = Math.min(
      1,
      b.constructionProgress + dt / totalBuildSeconds,
    );

    const targetLogs = Math.min(
      b.woodRequired,
      Math.floor(b.constructionProgress * (b.woodRequired + 1)),
    );
    if (targetLogs > b.woodDelivered) {
      b.woodDelivered = targetLogs;
      b.woodHp = Math.max(1, b.woodDelivered);
      levelBuildingFoundation(
        b,
        Math.min(1, b.woodDelivered / Math.max(1, b.woodRequired)),
      );
      rebuildBuildingVisual(b);
    }

    b.visualContainer.scale.set(
      1,
      0.86 + b.constructionProgress * 0.22,
      1,
    );

    if (b.constructionProgress >= 1) {
      levelBuildingFoundation(b, 1.0);
      b.visualContainer.scale.set(1, 1, 1);
      b.woodDelivered = b.woodRequired;
      b.stage = 1;
      b.maxWoodHp = computeMaxWoodHp(b.kind, 1, b.woodRequired);
      b.woodHp = b.maxWoodHp;
      b.blockedByPeople = false;
      b.enemyOccupants = b.kind === 'hut' && b.team !== 1 ? 2 : 0;
      b.sprogProgress = 0;
      b.upgradeProgress = 0;
      rebuildBuildingVisual(b);
      return { completedNow: true };
    }

    return { completedNow: false };
  };

  const deliverWoodToHut = (hutId: string) => {
    const b = huts.get(hutId);
    if (!b) {
      return {
        completedNow: false,
        readyToBuild: false,
        upgradedNow: false,
        placedFrontWood: false,
        frontWoodFull: false,
        frontWoodCount: 0,
        blockedByTree: false,
      };
    }

    if (b.stage === 0) {
      b.woodDelivered = Math.min(b.woodRequired, b.woodDelivered + 1);
      b.woodHp = Math.max(1, b.woodDelivered);
      // Automatic Foundation Leveling: Braves flatten the ground beneath the footprint as they haul wood!
      levelBuildingFoundation(
        b,
        Math.min(1, b.woodDelivered / Math.max(1, b.woodRequired)),
      );
      rebuildBuildingVisual(b);
      // Do NOT auto-complete on wood delivery — Knight must spend construction time on the plan!
      return {
        completedNow: false,
        readyToBuild: b.woodDelivered >= b.woodRequired,
        upgradedNow: false,
        placedFrontWood: false,
        frontWoodFull: false,
        frontWoodCount: b.frontWoodCount,
        blockedByTree: false,
      };
    }

    // Repair warrior/fire/lightning wood damage first when a Knight delivers a log to a damaged building
    if (b.woodHp < b.maxWoodHp || b.fireTimer > 0) {
      b.woodHp = Math.min(b.maxWoodHp, b.woodHp + 1);
      const hpRatio =
        b.maxWoodHp > 0 ? Math.max(0, Math.min(1, b.woodHp / b.maxWoodHp)) : 1;
      b.visualContainer.scale.set(1, 0.84 + 0.16 * hpRatio, 1);
      if (b.woodHp >= b.maxWoodHp) {
        b.fireTimer = 0;
        b.fireGroup.visible = false;
        b.visualContainer.scale.set(1, 1, 1);
      }
      return {
        completedNow: false,
        readyToBuild: false,
        upgradedNow: false,
        repairedNow: true,
        needsMoreRepair: b.woodHp < b.maxWoodHp,
        placedFrontWood: false,
        frontWoodFull: false,
        frontWoodCount: b.frontWoodCount,
        blockedByTree: false,
      };
    }

    if (b.kind === 'hut' && b.stage < HUT_MAX_LEVEL) {
      const blocked = woodSystem.hasTreeNearPoint(
        b.doorPosition.x,
        b.doorPosition.z,
        HUT_DOOR_TREE_BLOCK_RADIUS,
      );
      b.doorBlockedByTree = blocked;
      if (blocked) {
        return {
          completedNow: false,
          readyToBuild: false,
          upgradedNow: false,
          placedFrontWood: false,
          frontWoodFull: false,
          frontWoodCount: b.frontWoodCount,
          blockedByTree: true,
        };
      }

      // Accept carried wood brought into the Hut to accelerate/complete its upgrade!
      const upgradeReq =
        b.stage === 2
          ? HUT_UPGRADE_REQUIRED_BY_LEVEL[2]
          : HUT_UPGRADE_REQUIRED_BY_LEVEL[1];
      if (b.frontWoodCount < HUT_UPGRADE_WOOD_COST) {
        b.frontWoodCount += 1;
        rebuildFrontWoodVisual(b);
      }
      b.upgradeProgress = Math.min(
        upgradeReq,
        b.upgradeProgress + HUT_MANUAL_WOOD_UPGRADE_NOTCH,
      );

      if (
        b.upgradeProgress >= upgradeReq &&
        b.frontWoodCount >= HUT_UPGRADE_WOOD_COST
      ) {
        b.frontWoodCount = Math.max(0, b.frontWoodCount - HUT_UPGRADE_WOOD_COST);
        rebuildFrontWoodVisual(b);
        b.stage = (b.stage + 1) as HutStage;
        b.maxWoodHp = computeMaxWoodHp(b.kind, b.stage, b.woodRequired);
        b.woodHp = Math.min(b.maxWoodHp, b.woodHp + HUT_UPGRADE_WOOD_COST);
        b.upgradeProgress = 0;
        rebuildBuildingVisual(b);
        return {
          completedNow: false,
          readyToBuild: false,
          upgradedNow: true,
          placedFrontWood: true,
          frontWoodFull: false,
          frontWoodCount: b.frontWoodCount,
          blockedByTree: false,
        };
      }

      return {
        completedNow: false,
        readyToBuild: false,
        upgradedNow: false,
        placedFrontWood: true,
        frontWoodFull: false,
        frontWoodCount: b.frontWoodCount,
        blockedByTree: false,
      };
    }

    return {
      completedNow: false,
      readyToBuild: false,
      upgradedNow: false,
      placedFrontWood: false,
      frontWoodFull: false,
      frontWoodCount: b.frontWoodCount,
      blockedByTree: false,
    };
  };

  const updatePlanOccupancy = (
    peoplePositions: ReadonlyArray<{ x: number; z: number }>,
  ) => {
    for (const b of huts.values()) {
      if (b.stage !== 0) {
        b.blockedByPeople = false;
        continue;
      }
      let occupied = false;
      for (const p of peoplePositions) {
        if (isPointOnBuildingPlan(b, p.x, p.z)) {
          occupied = true;
          break;
        }
      }
      b.blockedByPeople = occupied;
    }
  };

  const advanceConstruction = (
    hutId: string,
    dt: number,
    blockedOverride?: boolean,
  ): { completedNow: boolean; blockedByPeople: boolean } => {
    const b = huts.get(hutId);
    if (!b || b.stage !== 0 || b.woodDelivered < b.woodRequired) {
      return { completedNow: false, blockedByPeople: false };
    }

    const isBlocked = Boolean(blockedOverride ?? b.blockedByPeople);
    b.blockedByPeople = isBlocked;
    if (isBlocked) {
      return { completedNow: false, blockedByPeople: true };
    }

    b.constructionProgress = Math.min(
      1,
      b.constructionProgress + dt / BUILDING_CONSTRUCTION_DURATION,
    );
    // Subtle scaffolding rise as the Knight hammers the plan into shape
    b.visualContainer.scale.set(
      1,
      0.86 + b.constructionProgress * 0.22,
      1,
    );

    if (b.constructionProgress >= 1) {
      levelBuildingFoundation(b, 1.0);
      b.visualContainer.scale.set(1, 1, 1);
      b.stage = 1;
      b.fireTimer = 0;
      b.fireGroup.visible = false;
      b.maxWoodHp = computeMaxWoodHp(b.kind, 1, b.woodRequired);
      b.woodHp = b.maxWoodHp;
      b.blockedByPeople = false;
      if (b.kind === 'hut' && b.team !== 1) {
        let teamHoused = 0;
        for (const other of huts.values()) {
          if (other.team === b.team && other.kind === 'hut' && other.stage > 0) {
            teamHoused += other.enemyOccupants;
          }
        }
        b.enemyOccupants = teamHoused < MAX_TRIBE_POPULATION ? 1 : 0;
      }
      b.sprogProgress = 0;
      b.upgradeProgress = 0;
      rebuildBuildingVisual(b);
      return { completedNow: true, blockedByPeople: false };
    }

    return { completedNow: false, blockedByPeople: false };
  };

  const toggleGateOpen = (buildingId: string): boolean | null => {
    const b = huts.get(buildingId);
    if (!b || b.kind !== 'gate' || b.stage === 0) return null;
    b.gateOpen = !b.gateOpen;
    return b.gateOpen;
  };

  /**
   * Returns true if (x, z) collides with a completed Fence or a CLOSED Gate.
   * Open Gates let units pass cleanly through the central doorway!
   */
  const isPointBlockedByWall = (x: number, z: number): boolean => {
    const halfLen = HUT_FOOTPRINT_WORLD / 2 - 0.15;
    const halfThick = 0.65;
    for (const b of huts.values()) {
      if (b.stage === 0) continue;
      if (b.kind !== 'fence' && b.kind !== 'gate') continue;

      const dx = Math.abs(x - b.position.x);
      const dz = Math.abs(z - b.position.z);

      const along = b.orientation === 'horizontal' ? dx : dz;
      const across = b.orientation === 'horizontal' ? dz : dx;

      if (along <= halfLen && across <= halfThick) {
        if (b.kind === 'gate' && b.gateOpen) {
          // Open gate leaves a clear 3.0-unit wide central passage!
          if (along <= 1.45) {
            continue;
          }
        }
        return true;
      }
    }
    return false;
  };

  const addOccupant = (hutId: string, knightId: string): boolean => {
    const hut = huts.get(hutId);
    if (
      !hut ||
      hut.team !== 1 ||
      (hut.kind !== 'hut' &&
        hut.kind !== 'guard_tower' &&
        hut.kind !== 'warrior_hut' &&
        hut.kind !== 'firewarrior_hut') ||
      hut.stage === 0
    ) {
      return false;
    }
    const maxCap =
      hut.kind === 'guard_tower'
        ? 1
        : hut.kind === 'warrior_hut' || hut.kind === 'firewarrior_hut'
          ? 1
          : HUT_MAX_OCCUPANTS_BY_LEVEL[hut.stage];
    if (hut.occupantIds.includes(knightId)) return true;
    if (hut.occupantIds.length >= maxCap) return false;
    hut.occupantIds.push(knightId);
    return true;
  };

  const removeOccupant = (hutId: string, knightId?: string): string | null => {
    const hut = huts.get(hutId);
    if (!hut || hut.occupantIds.length === 0) return null;
    let removed: string | null = null;
    if (knightId) {
      const idx = hut.occupantIds.indexOf(knightId);
      if (idx === -1) return null;
      hut.occupantIds.splice(idx, 1);
      removed = knightId;
    } else {
      removed = hut.occupantIds.pop() ?? null;
    }
    if (removed === '__general__' && hut.garrisonRole === 'general') {
      hut.garrisonRole = null;
      if (hut.generalBeaconMesh) hut.generalBeaconMesh.visible = false;
    }
    if (hut.occupantIds.length === 0) {
      hut.trainingProgress = 0;
      if (hut.kind === 'guard_tower' || hut.kind === 'hut') {
        hut.garrisonRole = null;
        hut.alarmTimer = 0;
        if (hut.alarmRingMesh) hut.alarmRingMesh.visible = false;
        if (hut.generalBeaconMesh) hut.generalBeaconMesh.visible = false;
      }
    }
    return removed;
  };

  const dismantleHut = (hutId: string) => {
    const hut = huts.get(hutId);
    if (!hut || hut.team !== 1) return null;
    const ejectedIds = [...hut.occupantIds];
    const doorPos = hut.doorPosition.clone();
    const refundWood =
      (hut.stage === 0 ? hut.woodDelivered : Math.max(2, hut.woodRequired - 1)) +
      hut.frontWoodCount;
    const kind = hut.kind;

    if (selectedHutId === hutId) {
      selectedHutId = null;
      hutSelectRing.visible = false;
    }

    disposeGeometriesOnly(hut.visualContainer);
    disposeGeometriesOnly(hut.frontWoodGroup);
    disposeGeometriesOnly(hut.fireGroup);
    hut.hitMesh.geometry.dispose();
    (hut.hitMesh.material as THREE.Material).dispose();
    group.remove(hut.group);
    huts.delete(hutId);

    if (refundWood > 0) {
      woodSystem.spawnWoodPile(hut.position.x, hut.position.z, refundWood);
    }

    return { ejectedIds, doorPos, refundWood, kind };
  };

  /**
   * Damages (and optionally ignites) buildings within radius — used by Lightning
   * (1 wood damage + fire) and Earthquake (heavy seismic collapse damage).
   */
  const knockDownToBuildingStage = (
    b: HutEntity,
    logsMissing: 1 | 2,
  ): { ejectedIds: string[]; doorPos: THREE.Vector3 } => {
    const ejectedIds = [...b.occupantIds];
    const doorPos = b.doorPosition.clone();
    b.occupantIds = [];
    b.enemyOccupants = 0;
    b.garrisonRole = null;
    b.alarmTimer = 0;
    if (b.alarmRingMesh) b.alarmRingMesh.visible = false;
    if (b.generalBeaconMesh) b.generalBeaconMesh.visible = false;
    b.stage = 0;
    const clampedMissing = Math.min(
      Math.max(1, logsMissing),
      Math.max(1, b.woodRequired),
    );
    b.woodDelivered = Math.max(0, b.woodRequired - clampedMissing);
    b.maxWoodHp = computeMaxWoodHp(b.kind, 0, b.woodRequired);
    b.woodHp = Math.max(1, b.woodDelivered);
    b.constructionProgress = 0;
    b.upgradeProgress = 0;
    b.trainingProgress = 0;
    b.visualContainer.scale.set(1, 1, 1);
    rebuildBuildingVisual(b);
    return { ejectedIds, doorPos };
  };

  const applyDamageToBuildingList = (
    candidates: HutEntity[],
    woodDamage: number,
    ignite: boolean,
    maxDestroyCount?: number,
    scatterWood = false,
  ) => {
    let hitCount = 0;
    const destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }> = [];
    const ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }> = [];
    const evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }> = [];

    const scatterBuildingWood = (b: HutEntity) => {
      const pieces = Math.max(
        2,
        Math.min(4, Math.round(b.woodRequired * 0.55)),
      );
      for (let i = 0; i < pieces; i++) {
        const ang = (i / pieces) * Math.PI * 2 + Math.random() * 0.6;
        const dist = 1.6 + Math.random() * 2.4;
        const lx = b.position.x + Math.cos(ang) * dist;
        const lz = b.position.z + Math.sin(ang) * dist;
        const s = activeTerrain.sampleHeight(lx, lz);
        if (s && s.walkable) {
          woodSystem.spawnWoodPile(lx, lz, 1);
        }
      }
    };

    const evictAllOccupants = (b: HutEntity) => {
      const doorPos = b.doorPosition.clone();
      if (b.occupantIds.length > 0) {
        const ids = [...b.occupantIds];
        b.occupantIds.length = 0;
        if (b.garrisonRole) {
          setGuardTowerGarrisonRole(b.id, null);
        }
        ejected.push({ ejectedIds: ids, doorPos });
      }
      if (b.team !== 1 && b.enemyOccupants > 0) {
        const cnt = b.enemyOccupants;
        b.enemyOccupants = 0;
        evictedEnemies.push({ team: b.team, doorPos, count: cnt });
      }
    };

    for (const b of candidates) {
      if (maxDestroyCount !== undefined && destroyed.length >= maxDestroyCount) {
        break;
      }
      hitCount++;
      if (ignite) {
        b.fireTimer = LIGHTNING_BUILDING_FIRE_DURATION;
        b.fireGroup.visible = true;
      }

      // Populous rule: damaging or igniting a standing Hut/Tower forces all occupants inside to exit!
      if (b.stage > 0) {
        evictAllOccupants(b);
      }

      if (b.stage === 0) {
        if (b.woodDelivered > woodDamage) {
          b.woodDelivered = Math.max(0, Math.floor(b.woodDelivered - woodDamage));
          b.woodHp = Math.max(1, b.woodDelivered);
          rebuildBuildingVisual(b);
        } else {
          const ejectedIds = [...b.occupantIds];
          const doorPos = b.doorPosition.clone();
          if (scatterWood) scatterBuildingWood(b);
          if (selectedHutId === b.id) {
            selectedHutId = null;
            hutSelectRing.visible = false;
          }
          disposeGeometriesOnly(b.visualContainer);
          disposeGeometriesOnly(b.frontWoodGroup);
          disposeGeometriesOnly(b.fireGroup);
          b.hitMesh.geometry.dispose();
          (b.hitMesh.material as THREE.Material).dispose();
          group.remove(b.group);
          huts.delete(b.id);
          destroyed.push({
            id: b.id,
            kind: b.kind,
            team: b.team,
            ejectedIds,
            doorPos,
          });
        }
      } else if (ignite) {
        // Lightning, Fireball (Firewarrior Blast), and Firestorm knock built structures
        // down to the building/scaffolding stage (Stage 0) requiring 1 or 2 logs to rebuild!
        const logsMissing: 1 | 2 =
          woodDamage >= 1.25 || (woodDamage >= 1 && b.stage === 1) ? 2 : 1;
        const kd = knockDownToBuildingStage(b, logsMissing);
        if (kd.ejectedIds.length > 0) {
          ejected.push(kd);
        }
      } else {
        b.woodHp = Math.max(0, b.woodHp - woodDamage);
        if (b.woodHp <= 0) {
          const ejectedIds = [...b.occupantIds];
          const doorPos = b.doorPosition.clone();
          if (scatterWood) scatterBuildingWood(b);
          if (selectedHutId === b.id) {
            selectedHutId = null;
            hutSelectRing.visible = false;
          }
          disposeGeometriesOnly(b.visualContainer);
          disposeGeometriesOnly(b.frontWoodGroup);
          disposeGeometriesOnly(b.fireGroup);
          b.hitMesh.geometry.dispose();
          (b.hitMesh.material as THREE.Material).dispose();
          group.remove(b.group);
          huts.delete(b.id);
          destroyed.push({
            id: b.id,
            kind: b.kind,
            team: b.team,
            ejectedIds,
            doorPos,
          });
        } else {
          const hpRatio =
            b.maxWoodHp > 0 ? Math.max(0, Math.min(1, b.woodHp / b.maxWoodHp)) : 1;
          b.visualContainer.scale.set(1, 0.84 + 0.16 * hpRatio, 1);
        }
      }
    }

    return { hitCount, destroyed, ejected, evictedEnemies };
  };

  const damageBuildingsInRadius = (
    x: number,
    z: number,
    radius: number,
    woodDamage: number,
    ignite = true,
    excludeTeam?: BuildingTeam,
    maxDestroyCount?: number,
    isTeamImmune?: (team: BuildingTeam) => boolean,
    scatterWood = false,
  ) => {
    const candidates: Array<{ b: HutEntity; dist: number }> = [];
    for (const b of Array.from(huts.values())) {
      if (excludeTeam !== undefined && b.team === excludeTeam) continue;
      if (isTeamImmune && isTeamImmune(b.team)) continue;
      const footprintRadius =
        b.kind === 'firewarrior_hut' ? 3.75 : b.kind === 'hut' ? 2.75 : 2.35;
      const dist = Math.hypot(b.position.x - x, b.position.z - z);
      if (dist <= radius + footprintRadius) {
        candidates.push({ b, dist });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    return applyDamageToBuildingList(
      candidates.map((c) => c.b),
      woodDamage,
      ignite,
      maxDestroyCount,
      scatterWood,
    );
  };

  /**
   * Flushes all occupants (Braves, Firewarriors, General, and rival defenders)
   * out of Huts & Guard Towers within radius — used by Swarm ("Vunaga!").
   */
  const evictOccupantsInRadius = (
    x: number,
    z: number,
    radius: number,
    excludeTeam?: BuildingTeam,
    isTeamImmune?: (team: BuildingTeam) => boolean,
  ) => {
    const ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }> = [];
    const evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }> = [];
    for (const b of huts.values()) {
      if (b.stage === 0) continue;
      if (excludeTeam !== undefined && b.team === excludeTeam) continue;
      if (isTeamImmune && isTeamImmune(b.team)) continue;
      const dist = Math.hypot(b.position.x - x, b.position.z - z);
      if (dist > radius + 3.2) continue;
      const doorPos = b.doorPosition.clone();
      if (b.occupantIds.length > 0) {
        const ids = [...b.occupantIds];
        b.occupantIds.length = 0;
        if (b.garrisonRole) setGuardTowerGarrisonRole(b.id, null);
        ejected.push({ ejectedIds: ids, doorPos });
      } else if (b.garrisonRole) {
        // Also evict rival AI Firewarriors perched in enemy Guard Towers when Swarmed!
        setGuardTowerGarrisonRole(b.id, null);
      }
      if (b.team !== 1 && b.enemyOccupants > 0) {
        const cnt = b.enemyOccupants;
        b.enemyOccupants = 0;
        evictedEnemies.push({ team: b.team, doorPos, count: cnt });
      }
    }
    return { ejected, evictedEnemies };
  };

  /**
   * Directional Earthquake fault damage: hits buildings aligned along a horizontal (X)
   * or vertical (Z) seismic row, collapsing 2-3 huts in that row while sparing parallel rows.
   */
  const damageBuildingsInLine = (
    x: number,
    z: number,
    halfLength: number,
    halfWidth: number,
    orientation: 'horizontal' | 'vertical',
    woodDamage: number,
    ignite = true,
    excludeTeam?: BuildingTeam,
    maxDestroyCount?: number,
    isTeamImmune?: (team: BuildingTeam) => boolean,
  ) => {
    const candidates: Array<{ b: HutEntity; dist: number }> = [];
    for (const b of Array.from(huts.values())) {
      if (excludeTeam !== undefined && b.team === excludeTeam) continue;
      if (isTeamImmune && isTeamImmune(b.team)) continue;
      const dx = b.position.x - x;
      const dz = b.position.z - z;
      const along = Math.abs(orientation === 'horizontal' ? dx : dz);
      const across = Math.abs(orientation === 'horizontal' ? dz : dx);
      const padAlong =
        b.kind === 'firewarrior_hut' ? 2.0 : b.kind === 'hut' ? 1.45 : 1.15;
      const padAcross =
        b.kind === 'firewarrior_hut' ? 1.6 : b.kind === 'hut' ? 1.15 : 0.95;
      if (along <= halfLength + padAlong && across <= halfWidth + padAcross) {
        candidates.push({ b, dist: Math.hypot(dx, dz) });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    return applyDamageToBuildingList(
      candidates.map((c) => c.b),
      woodDamage,
      ignite,
      maxDestroyCount,
    );
  };

  /**
   * Lightning strike on buildings: catches any building within strike radius on fire
   * and deals exactly 1 wood of damage (destroying the structure if wood HP reaches 0).
   */
  const igniteBuildingsInRadius = (x: number, z: number, radius: number) =>
    damageBuildingsInRadius(x, z, radius, LIGHTNING_BUILDING_WOOD_DAMAGE, true);

  const damageBuildingById = (
    hutId: string,
    woodDamage: number,
    ignite = false,
  ) => {
    const b = huts.get(hutId);
    if (!b) return { hit: false };
    if (ignite) {
      b.fireTimer = Math.max(b.fireTimer, LIGHTNING_BUILDING_FIRE_DURATION * 0.65);
      b.fireGroup.visible = true;
    }

    b.woodHp = Math.max(0, b.woodHp - woodDamage);

    // Gradually knock down standing Huts & buildings under Warrior melee siege
    if (b.stage > 0) {
      const ejectedIds: string[] = [];
      const doorPos = b.doorPosition.clone();
      let evictedEnemies:
        | { team: BuildingTeam; doorPos: THREE.Vector3; count: number }
        | undefined;

      // Populous rule: damaging a Hut immediately forces ALL occupants inside to exit!
      if (b.occupantIds.length > 0) {
        ejectedIds.push(...b.occupantIds);
        b.occupantIds.length = 0;
        if (b.garrisonRole) {
          setGuardTowerGarrisonRole(b.id, null);
        }
      }
      if (b.team !== 1 && b.enemyOccupants > 0) {
        evictedEnemies = {
          team: b.team,
          doorPos: doorPos.clone(),
          count: b.enemyOccupants,
        };
        b.enemyOccupants = 0;
      }

      // Multi-stage Huts degrade step-by-step (Large -> Medium -> Small) as HP drops
      if (b.kind === 'hut' && b.stage > 1) {
        const prevStage = b.stage;
        if (b.stage === 3 && b.woodHp <= b.woodRequired + HUT_UPGRADE_WOOD_COST) {
          b.stage = 2;
        }
        if (b.stage === 2 && b.woodHp <= b.woodRequired) {
          b.stage = 1;
        }
        if (b.stage !== prevStage) {
          b.maxWoodHp = computeMaxWoodHp(b.kind, b.stage, b.woodRequired);
          b.upgradeProgress = 0;
          rebuildBuildingVisual(b);
        }
      }

      // Collapse any built building (Stage 1) down to scaffolding (Stage 0) when battered below threshold
      const collapseThreshold = Math.max(1, b.woodRequired * 0.45);
      if (b.stage === 1 && b.woodHp <= collapseThreshold) {
        const logsMissing: 1 | 2 = b.woodHp <= 0.65 ? 2 : 1;
        const kd = knockDownToBuildingStage(b, logsMissing);
        ejectedIds.push(...kd.ejectedIds);
        return {
          hit: true,
          ...(ejectedIds.length > 0 ? { ejected: { ejectedIds, doorPos } } : {}),
          ...(evictedEnemies ? { evictedEnemies } : {}),
        };
      }

      // Visible gradual structural sag while standing and damaged (repaired back to 1.0 with logs)
      const hpRatio =
        b.maxWoodHp > 0 ? Math.max(0, Math.min(1, b.woodHp / b.maxWoodHp)) : 1;
      b.visualContainer.scale.set(1, 0.84 + 0.16 * hpRatio, 1);

      return {
        hit: true,
        ...(ejectedIds.length > 0 ? { ejected: { ejectedIds, doorPos } } : {}),
        ...(evictedEnemies ? { evictedEnemies } : {}),
      };
    }

    // Already knocked down to Stage 0 scaffolding: chip away logs until completely destroyed
    if (b.woodHp > 0) {
      const nextDelivered = Math.max(0, Math.floor(b.woodHp));
      if (nextDelivered !== b.woodDelivered) {
        b.woodDelivered = nextDelivered;
        rebuildBuildingVisual(b);
      }
      return { hit: true };
    }

    const ejectedIds = [...b.occupantIds];
    const doorPos = b.doorPosition.clone();
    if (selectedHutId === b.id) {
      selectedHutId = null;
      hutSelectRing.visible = false;
    }
    disposeGeometriesOnly(b.visualContainer);
    disposeGeometriesOnly(b.frontWoodGroup);
    disposeGeometriesOnly(b.fireGroup);
    b.hitMesh.geometry.dispose();
    (b.hitMesh.material as THREE.Material).dispose();
    group.remove(b.group);
    huts.delete(b.id);
    return {
      hit: true,
      destroyed: {
        id: b.id,
        kind: b.kind,
        team: b.team,
        ejectedIds,
        doorPos,
      },
    };
  };

  const setGuardTowerGarrisonRole = (
    hutId: string,
    role: GuardTowerGarrisonRole | null,
  ) => {
    const b = huts.get(hutId);
    if (!b || (b.kind !== 'guard_tower' && b.kind !== 'hut')) return;
    b.garrisonRole = role;
    if (b.team !== 1 && b.kind === 'guard_tower') {
      b.enemyOccupants = role ? Math.max(1, b.enemyOccupants) : 0;
    }
    if (b.generalBeaconMesh) {
      b.generalBeaconMesh.visible = role === 'general';
    }
    if (b.kind === 'guard_tower' && role !== 'warrior') {
      b.alarmTimer = 0;
      if (b.alarmRingMesh) b.alarmRingMesh.visible = false;
    }
  };

  const setGuardTowerAlarm = (
    hutId: string,
    active: boolean,
    duration = 14.0,
  ) => {
    const b = huts.get(hutId);
    if (!b || b.kind !== 'guard_tower') return;
    b.alarmTimer = active ? duration : 0;
    if (b.alarmRingMesh) b.alarmRingMesh.visible = active;
  };

  const getAlarmingGuardTowers = () => {
    const res: Array<{
      id: string;
      position: THREE.Vector3;
      radius: number;
      alarmTimer: number;
    }> = [];
    for (const b of huts.values()) {
      if (
        b.kind === 'guard_tower' &&
        b.team === 1 &&
        b.stage > 0 &&
        b.garrisonRole === 'warrior' &&
        b.alarmTimer > 0
      ) {
        res.push({
          id: b.id,
          position: b.position,
          radius: WARRIOR_CALL_TO_ARMS_RADIUS,
          alarmTimer: b.alarmTimer,
        });
      }
    }
    return res;
  };

  const drainCompletedTrainees = (): CompletedTrainingRecord[] => {
    if (pendingGraduates.length === 0) return [];
    const out = pendingGraduates.slice();
    pendingGraduates.length = 0;
    return out;
  };

  /**
   * Re-seats surviving buildings after terrain deformation (Earthquake / Landbridge / Flatten / Erode / Volcano)
   * and collapses any building whose foundation drops underwater OR onto an unsupportably steep slope.
   */
  const destroySubmergedBuildings = () => {
    const seaLevelWord = activeTerrain.getLevelMap().seaLevelWord;
    const destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }> = [];

    for (const b of Array.from(huts.values())) {
      const sample = activeTerrain.sampleHeight(b.position.x, b.position.z);
      if (!sample) continue;

      let foundationFailed = sample.word <= seaLevelWord + 8;
      if (!foundationFailed) {
        // Steep slope check: buildings cannot survive if terrain spells warp their foundation too steeply
        const minNormY = b.kind === 'guard_tower' ? 0.64 : 0.72;
        const maxDelta = b.kind === 'guard_tower' ? 1.35 : 1.05;
        if (sample.normal.y < minNormY) {
          foundationFailed = true;
        } else {
          const r =
            b.kind === 'firewarrior_hut'
              ? 3.4
              : b.kind === 'guard_tower'
                ? 1.5
                : 2.5;
          const corners: ReadonlyArray<readonly [number, number]> = [
            [-r, -r],
            [r, -r],
            [-r, r],
            [r, r],
          ];
          for (const [ox, oz] of corners) {
            const cs = activeTerrain.sampleHeight(
              b.position.x + ox,
              b.position.z + oz,
            );
            if (
              !cs ||
              cs.word <= seaLevelWord + 6 ||
              Math.abs(cs.y - sample.y) > maxDelta
            ) {
              foundationFailed = true;
              break;
            }
          }
        }
      }

      if (foundationFailed) {
        const ejectedIds = [...b.occupantIds];
        const doorPos = b.doorPosition.clone();
        if (selectedHutId === b.id) {
          selectedHutId = null;
          hutSelectRing.visible = false;
        }
        disposeGeometriesOnly(b.visualContainer);
        disposeGeometriesOnly(b.frontWoodGroup);
        disposeGeometriesOnly(b.fireGroup);
        b.hitMesh.geometry.dispose();
        (b.hitMesh.material as THREE.Material).dispose();
        group.remove(b.group);
        huts.delete(b.id);
        destroyed.push({
          id: b.id,
          kind: b.kind,
          team: b.team,
          ejectedIds,
          doorPos,
        });
      } else if (Math.abs(sample.y - b.position.y) > 0.02) {
        b.position.y = sample.y;
        b.doorPosition.y = sample.y;
        b.group.position.y = sample.y;
        if (selectedHutId === b.id) {
          hutSelectRing.position.y = sample.y + 0.08;
          hutSelectOverlayGroup.position.y = sample.y;
        }
      }
    }

    return destroyed;
  };

  /**
   * Gradual Erode weathering under buildings:
   * As terrain sinks unevenly over 5 seconds, huts & towers first tilt and pop in half
   * (degrading stage or splitting into half-built timber scaffolding & scattering logs)
   * before collapsing completely once the foundation gives way or drops underwater.
   */
  const erodeBuildingsInRadius = (
    x: number,
    z: number,
    radius: number,
    pulseIndex: number,
  ) => {
    const seaLevelWord = activeTerrain.getLevelMap().seaLevelWord;
    let poppedCount = 0;
    const poppedPositions: THREE.Vector3[] = [];
    const destroyed: Array<{
      id: string;
      kind: BuildingKind;
      team: BuildingTeam;
      ejectedIds: string[];
      doorPos: THREE.Vector3;
    }> = [];
    const ejected: Array<{ ejectedIds: string[]; doorPos: THREE.Vector3 }> = [];
    const evictedEnemies: Array<{
      team: BuildingTeam;
      doorPos: THREE.Vector3;
      count: number;
    }> = [];

    const scatterErodedLogs = (b: HutEntity, pieces: number) => {
      for (let i = 0; i < pieces; i++) {
        const ang = (i / Math.max(1, pieces)) * Math.PI * 2 + Math.random() * 0.75;
        const dist = 1.4 + Math.random() * 2.1;
        const lx = b.position.x + Math.cos(ang) * dist;
        const lz = b.position.z + Math.sin(ang) * dist;
        const s = activeTerrain.sampleHeight(lx, lz);
        if (s && s.walkable) {
          woodSystem.spawnWoodPile(lx, lz, 1);
        }
      }
    };

    const evictBuildingOccupants = (b: HutEntity) => {
      const doorPos = b.doorPosition.clone();
      if (b.occupantIds.length > 0) {
        const ids = [...b.occupantIds];
        b.occupantIds.length = 0;
        if (b.garrisonRole) {
          setGuardTowerGarrisonRole(b.id, null);
        }
        ejected.push({ ejectedIds: ids, doorPos });
      } else if (b.garrisonRole) {
        setGuardTowerGarrisonRole(b.id, null);
      }
      if (b.team !== 1 && b.enemyOccupants > 0) {
        const cnt = b.enemyOccupants;
        b.enemyOccupants = 0;
        evictedEnemies.push({ team: b.team, doorPos, count: cnt });
      }
    };

    const removeCollapsedBuilding = (b: HutEntity, scatterLogs: boolean) => {
      const ejectedIds = [...b.occupantIds];
      const doorPos = b.doorPosition.clone();
      if (b.team !== 1 && b.enemyOccupants > 0) {
        evictedEnemies.push({
          team: b.team,
          doorPos: doorPos.clone(),
          count: b.enemyOccupants,
        });
        b.enemyOccupants = 0;
      }
      if (scatterLogs) {
        scatterErodedLogs(b, Math.max(1, Math.min(3, Math.round(b.woodRequired * 0.45))));
      }
      if (selectedHutId === b.id) {
        selectedHutId = null;
        hutSelectRing.visible = false;
      }
      disposeGeometriesOnly(b.visualContainer);
      disposeGeometriesOnly(b.frontWoodGroup);
      disposeGeometriesOnly(b.fireGroup);
      b.hitMesh.geometry.dispose();
      (b.hitMesh.material as THREE.Material).dispose();
      group.remove(b.group);
      huts.delete(b.id);
      destroyed.push({
        id: b.id,
        kind: b.kind,
        team: b.team,
        ejectedIds,
        doorPos,
      });
    };

    for (const b of Array.from(huts.values())) {
      const sample = activeTerrain.sampleHeight(b.position.x, b.position.z);
      if (!sample) continue;

      const distToCast = Math.hypot(b.position.x - x, b.position.z - z);
      const inErodeZone = distToCast <= radius + 4.4;

      const r =
        b.kind === 'firewarrior_hut'
          ? 3.4
          : b.kind === 'guard_tower'
            ? 1.5
            : 2.5;
      const corners: ReadonlyArray<readonly [number, number]> = [
        [-r, -r],
        [r, -r],
        [-r, r],
        [r, r],
      ];

      let submerged = sample.word <= seaLevelWord + 8;
      let maxCornerDelta = 0;
      for (const [ox, oz] of corners) {
        const cs = activeTerrain.sampleHeight(b.position.x + ox, b.position.z + oz);
        if (!cs || cs.word <= seaLevelWord + 6) {
          submerged = true;
          break;
        }
        const delta = Math.abs(cs.y - sample.y);
        if (delta > maxCornerDelta) maxCornerDelta = delta;
      }

      // 1. Ground dropped below sea level -> immediate water submergence collapse
      if (submerged) {
        removeCollapsedBuilding(b, false);
        continue;
      }

      const severeNormY = b.kind === 'guard_tower' ? 0.66 : 0.74;
      const severeDelta = b.kind === 'guard_tower' ? 1.28 : 0.98;
      const crackNormY = b.kind === 'guard_tower' ? 0.84 : 0.90;
      const crackDelta = b.kind === 'guard_tower' ? 0.44 : 0.34;

      const isSeverelyUnstable =
        sample.normal.y < severeNormY || maxCornerDelta > severeDelta;
      const isUnevenlyCracking =
        inErodeZone &&
        (sample.normal.y < crackNormY || maxCornerDelta >= crackDelta);

      // Keep building height synced to sinking ground
      b.position.y = sample.y;
      b.doorPosition.y = sample.y;
      b.group.position.y = sample.y;
      if (selectedHutId === b.id) {
        hutSelectRing.position.y = sample.y + 0.08;
        hutSelectOverlayGroup.position.y = sample.y;
      }

      if (isSeverelyUnstable || isUnevenlyCracking) {
        // Visually tilt the building into the eroding slope as its foundation shifts
        b.group.rotation.z = THREE.MathUtils.clamp(-sample.normal.x * 0.48, -0.26, 0.26);
        b.group.rotation.x = THREE.MathUtils.clamp(sample.normal.z * 0.48, -0.26, 0.26);

        if (b.stage > 0) {
          // Gradually pop standing buildings in half before total collapse:
          // Large -> Medium -> Small -> Half-built timber scaffolding!
          const shouldSplitThisTick =
            isSeverelyUnstable ||
            maxCornerDelta >= crackDelta + 0.14 ||
            sample.normal.y < crackNormY - 0.04 ||
            (pulseIndex >= 2 && pulseIndex % 2 === 0);

          if (shouldSplitThisTick) {
            evictBuildingOccupants(b);
            if (b.kind === 'hut' && b.stage > 1) {
              b.stage = (b.stage - 1) as 1 | 2;
              b.maxWoodHp = computeMaxWoodHp(b.kind, b.stage, b.woodRequired);
              b.woodHp = Math.min(b.woodHp, Math.max(1, b.maxWoodHp * 0.65));
              b.upgradeProgress = 0;
              b.visualContainer.scale.set(1, 0.88, 1);
              rebuildBuildingVisual(b);
              scatterErodedLogs(b, 1);
            } else {
              const kd = knockDownToBuildingStage(b, 2);
              if (kd.ejectedIds.length > 0) {
                ejected.push(kd);
              }
              b.visualContainer.scale.set(1, 0.84, 1);
              scatterErodedLogs(b, 1);
            }
            poppedCount++;
            poppedPositions.push(b.position.clone());
          }
        } else {
          // Already popped down to scaffolding (Stage 0) — further uneven erosion collapses it completely!
          const shouldCollapseScaffold =
            isSeverelyUnstable ||
            maxCornerDelta >= crackDelta + 0.24 ||
            sample.normal.y < crackNormY - 0.07 ||
            (pulseIndex >= 5 && maxCornerDelta >= crackDelta);
          if (shouldCollapseScaffold) {
            removeCollapsedBuilding(b, true);
          } else if (b.woodDelivered > 1) {
            b.woodDelivered = Math.max(1, b.woodDelivered - 1);
            b.woodHp = Math.max(1, b.woodDelivered);
            rebuildBuildingVisual(b);
            poppedCount++;
            poppedPositions.push(b.position.clone());
          }
        }
      } else if (maxCornerDelta < 0.24 && sample.normal.y >= 0.94) {
        // Right the building if land is restored flat (e.g. via Landbridge or Flatten)
        b.group.rotation.x = 0;
        b.group.rotation.z = 0;
      }
    }

    return {
      poppedCount,
      poppedPositions,
      destroyed,
      ejected,
      evictedEnemies,
    };
  };

  const setSelectedHutId = (hutId: string | null) => {
    selectedHutId = hutId;
    const hut = hutId ? huts.get(hutId) : null;
    hutSelectRing.visible = false;
    rebuildHutSelectOverlay(hut ?? null);
  };

  const buildSnapshotForHut = (
    b: HutEntity,
    totalPopulation: number,
  ): SelectedHutSnapshot => {
    const isHut = b.kind === 'hut';
    const isGuardTower = b.kind === 'guard_tower';
    const isTrainingHut =
      b.kind === 'warrior_hut' || b.kind === 'firewarrior_hut';
    const maxOccupants =
      b.stage === 0
        ? 0
        : isHut
          ? HUT_MAX_OCCUPANTS_BY_LEVEL[b.stage]
          : isTrainingHut && b.team === 1
            ? 1
            : isGuardTower && b.team === 1
              ? 1
              : 0;
    const baseSprogTime =
      !isHut || b.stage === 0 ? 0 : BASE_SPROG_TIME_BY_LEVEL[b.stage];
    const required =
      !isHut || b.stage === 0 ? 1 : getSprogRequired(b.stage, totalPopulation);
    const trainingPct =
      isTrainingHut && b.trainingRequired > 0 && b.occupantIds.length > 0
        ? Math.min(1, b.trainingProgress / b.trainingRequired)
        : 0;
    const activeOccupants =
      b.team === 1 ? b.occupantIds.length : isHut ? b.enemyOccupants : 0;
    const popCapBonus =
      isHut && b.stage !== 0 ? HUT_POP_CAP_BONUS_BY_LEVEL[b.stage] : 0;
    const restingManaMultiplier =
      isHut && b.stage !== 0 ? HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL[b.stage] : 1.0;
    return {
      id: b.id,
      kind: b.kind,
      team: b.team,
      orientation: b.orientation,
      stage: b.stage,
      woodDelivered: b.woodDelivered,
      woodRequired: b.woodRequired,
      woodHp: b.woodHp,
      maxWoodHp: b.maxWoodHp,
      onFire: b.fireTimer > 0,
      frontWoodCount: b.frontWoodCount,
      frontWoodRequired:
        isHut && b.stage > 0 && b.stage < HUT_MAX_LEVEL
          ? HUT_UPGRADE_WOOD_COST
          : 0,
      constructionPct: b.stage === 0 ? b.constructionProgress : 1,
      occupants: activeOccupants,
      maxOccupants,
      baseSprogTime,
      breedingPct:
        !isHut || b.stage === 0 ? 0 : Math.min(1, b.sprogProgress / required),
      upgradePct:
        b.stage === 0
          ? b.woodDelivered < b.woodRequired
            ? (b.woodDelivered / b.woodRequired) * 0.5
            : 0.5 + b.constructionProgress * 0.5
          : !isHut || b.stage >= HUT_MAX_LEVEL
            ? 1
            : Math.min(
                1,
                b.upgradeProgress /
                  (b.stage === 2
                    ? HUT_UPGRADE_REQUIRED_BY_LEVEL[2]
                    : HUT_UPGRADE_REQUIRED_BY_LEVEL[1]),
              ),
      trainingPct,
      isTraining: isTrainingHut && b.stage > 0 && b.occupantIds.length > 0,
      garrisonRole: b.garrisonRole,
      alarmActive: b.alarmTimer > 0,
      occupantMultiplier: isHut
        ? getHutOccupantMultiplier(activeOccupants)
        : 0,
      popCapBonus,
      restingManaMultiplier,
      doorBlockedByTree: b.doorBlockedByTree,
      blockedByPeople: b.blockedByPeople,
      gateOpen: b.gateOpen,
    };
  };

  const getSelectedHutSnapshot = (
    totalPopulation: number,
  ): SelectedHutSnapshot | null => {
    if (!selectedHutId) return null;
    const hut = huts.get(selectedHutId);
    if (!hut) return null;
    return buildSnapshotForHut(hut, totalPopulation);
  };

  const getHoveredHutSnapshot = (
    hutId: string | null,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
    totalPopulation: number,
  ): HutHoverSnapshot | null => {
    if (!hutId) return null;
    const hut = huts.get(hutId);
    if (!hut) return null;

    _projVec.set(
      hut.position.x,
      hut.position.y +
        (hut.kind === 'guard_tower'
          ? 5.2
          : hut.kind === 'firewarrior_hut'
            ? 4.9
            : hut.kind === 'hut'
              ? 3.8
              : 2.9),
      hut.position.z,
    );
    _projVec.project(camera);
    if (_projVec.z > 1) return null;

    const screenX = ((_projVec.x + 1) / 2) * viewportW;
    const screenY = ((-_projVec.y + 1) / 2) * viewportH;
    const base = buildSnapshotForHut(hut, totalPopulation);

    return {
      ...base,
      screenX,
      screenY,
    };
  };

  const setHoveredHutId = (hutId: string | null) => {
    if (!hutId) {
      hutHoverOutline.visible = false;
      return;
    }
    const h = huts.get(hutId);
    if (!h) {
      hutHoverOutline.visible = false;
      return;
    }
    hutHoverOutline.position.set(h.position.x, h.position.y + 0.06, h.position.z);
    if (h.kind === 'firewarrior_hut') {
      hutHoverOutline.scale.set(1.36, 1, 1.36);
    } else if (h.kind === 'guard_tower') {
      hutHoverOutline.scale.set(0.68, 1, 0.68);
    } else if (h.kind === 'fence' || h.kind === 'gate') {
      hutHoverOutline.scale.set(
        h.orientation === 'vertical' ? 0.42 : 1.05,
        1,
        h.orientation === 'vertical' ? 1.05 : 0.42,
      );
    } else {
      hutHoverOutline.scale.set(1.02, 1, 1.02);
    }
    hutHoverOutline.visible = true;
  };

  const getTeamPopulationCap = (team: BuildingTeam): number => {
    let cap = BASE_TRIBE_POPULATION_CAP;
    for (const b of huts.values()) {
      if (b.team === team && b.kind === 'hut' && b.stage !== 0) {
        cap += HUT_POP_CAP_BONUS_BY_LEVEL[b.stage];
      }
    }
    return Math.min(MAX_TRIBE_POPULATION, cap);
  };

  const update = (
    delta: number,
    elapsed: number,
    totalPopulation: number,
    onBreedKnight: (hut: HutEntity) => void,
    onBreedEnemyKnight?: (hut: HutEntity) => void,
    teamPopulations?: Partial<Record<BuildingTeam, number>>,
  ) => {
    const dt = Math.min(delta, 0.08);
    const liveTeamPop: Record<BuildingTeam, number> = {
      1: teamPopulations?.[1] ?? totalPopulation,
      2: teamPopulations?.[2] ?? 0,
      3: teamPopulations?.[3] ?? 0,
      4: teamPopulations?.[4] ?? 0,
      5: teamPopulations?.[5] ?? 0,
      6: teamPopulations?.[6] ?? 0,
      7: teamPopulations?.[7] ?? 0,
      8: teamPopulations?.[8] ?? 0,
    };
    if (teamPopulations === undefined) {
      for (const h of huts.values()) {
        if (h.team !== 1 && h.kind === 'hut' && h.stage > 0) {
          liveTeamPop[h.team] += h.enemyOccupants;
        }
      }
    }

    // Animate & retire placement sky spirit beams
    for (let i = activePlacementBeams.length - 1; i >= 0; i--) {
      const beam = activePlacementBeams[i];
      beam.age += dt;
      const t = beam.age / beam.duration;
      if (t >= 1) {
        group.remove(beam.mesh);
        beam.mat.dispose();
        activePlacementBeams.splice(i, 1);
      } else {
        const shrink = 1 - t * 0.62;
        beam.mesh.scale.set(shrink, 1 + t * 0.15, shrink);
        beam.mat.opacity = 0.62 * (1 - t) * (1 - t);
      }
    }

    for (const hut of huts.values()) {
      const {
        fireFlameOuter,
        fireFlameInner,
        brazierFlames,
        flagMesh,
        smokePuffs,
        gateLeftPivot,
        gateRightPivot,
      } = hut.animParts;

      // Guard Tower Call to Arms alarm timer & pulsing blue sight ring + General arcane beacon
      if (hut.kind === 'guard_tower' && hut.generalBeaconMesh) {
        const hasGeneral = hut.stage > 0 && hut.garrisonRole === 'general';
        hut.generalBeaconMesh.visible = hasGeneral;
        if (hasGeneral) {
          const s = 1 + Math.sin(elapsed * 4.2) * 0.07;
          hut.generalBeaconMesh.scale.set(s, s, 1);
          hut.generalBeaconMesh.rotation.z = elapsed * 1.4;
        }
      }
      if (hut.kind === 'guard_tower' && hut.alarmTimer > 0) {
        hut.alarmTimer = Math.max(0, hut.alarmTimer - dt);
        if (hut.alarmRingMesh) {
          hut.alarmRingMesh.visible = hut.alarmTimer > 0;
          const pulse = 1 + Math.sin(elapsed * 5.2) * 0.015;
          hut.alarmRingMesh.scale.set(pulse, 1, pulse);
        }
      } else if (hut.alarmRingMesh && hut.alarmRingMesh.visible) {
        hut.alarmRingMesh.visible = false;
      }

      // Smooth swinging Gate door animation
      if (hut.kind === 'gate' && gateLeftPivot && gateRightPivot) {
        hut.gateOpenAnim = THREE.MathUtils.damp(
          hut.gateOpenAnim,
          hut.gateOpen ? 1 : 0,
          9,
          dt,
        );
        const swingAngle = hut.gateOpenAnim * 1.38; // ~79 degrees open
        gateLeftPivot.rotation.y = -swingAngle;
        gateRightPivot.rotation.y = swingAngle;
      }

      // Hut ambient life (campfire, Firewarrior brazier pillar flames, fluttering flag, smoke)
      if (fireFlameOuter && fireFlameInner) {
        const flick = 1 + Math.sin(elapsed * 14 + hut.position.x) * 0.14;
        fireFlameOuter.scale.set(1, flick, 1);
        fireFlameInner.scale.set(1, 0.92 + Math.cos(elapsed * 18) * 0.15, 1);
      }
      if (brazierFlames && brazierFlames.length > 0) {
        for (const fl of brazierFlames) {
          const ph = (fl.userData.phase as number) ?? 0;
          const isInner = Boolean(fl.userData.isInner);
          const fy = (isInner ? 0.92 : 1.0) + Math.sin(elapsed * 15 + ph) * 0.2;
          const fxz = 0.94 + Math.cos(elapsed * 12 + ph) * 0.1;
          fl.scale.set(fxz, fy, fxz);
          fl.rotation.y = elapsed * 2.2 + ph;
        }
      }
      if (flagMesh) {
        const pos = flagMesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const fx = pos.getX(i);
          pos.setZ(i, Math.sin(elapsed * 5.0 - fx * 4.8) * 0.11 * fx);
        }
        pos.needsUpdate = true;
      }
      // Smoke intensity:
      // - Small, Medium, and Large Huts: 1 knight = light smoke, 2 knights = medium smoke, 3+ knights = full smoke
      // - Training Huts (Warrior / Firewarrior): vigorous forge/hearth smoke whenever actively training
      // - Guard Towers: subtle smoke when garrisoned
      let smokeTier = 0; // 0 = off, 1 = light, 2 = medium, 3 = full
      if (hut.kind === 'hut' && hut.stage > 0) {
        const occCount =
          hut.team === 1 ? hut.occupantIds.length : hut.enemyOccupants;
        if (occCount >= 3) {
          smokeTier = 3;
        } else if (occCount === 2) {
          smokeTier = 2;
        } else if (occCount === 1) {
          smokeTier = 1;
        }
      } else if (
        (hut.kind === 'warrior_hut' || hut.kind === 'firewarrior_hut') &&
        hut.stage > 0 &&
        (hut.occupantIds.length > 0 || hut.trainingProgress > 0)
      ) {
        smokeTier = 3;
      } else if (
        hut.kind === 'guard_tower' &&
        hut.stage > 0 &&
        (hut.occupantIds.length > 0 || hut.garrisonRole !== null)
      ) {
        smokeTier = 1;
      }

      const activePuffCount =
        smokeTier === 3 ? smokePuffs.length : smokeTier === 2 ? 6 : smokeTier === 1 ? 3 : 0;
      const riseHeight =
        smokeTier === 3 ? 2.75 : smokeTier === 2 ? 2.05 : 1.42;
      const riseSpeed =
        smokeTier === 3 ? 0.46 : smokeTier === 2 ? 0.38 : 0.31;
      const sizeMul =
        smokeTier === 3 ? 1.15 : smokeTier === 2 ? 0.84 : 0.54;
      const driftMul =
        smokeTier === 3 ? 1.1 : smokeTier === 2 ? 0.85 : 0.62;

      for (let pIdx = 0; pIdx < smokePuffs.length; pIdx++) {
        const puff = smokePuffs[pIdx];
        const showPuff = smokeTier > 0 && pIdx < activePuffCount;
        puff.visible = showPuff;
        if (!showPuff) continue;
        // Evenly space active puffs so 1/2/3-knight plumes flow continuously without gaps
        const basePhase = pIdx / Math.max(1, activePuffCount);
        const phase = (elapsed * riseSpeed + basePhase) % 1;
        const baseX = (puff.userData.baseX as number) ?? 0;
        const baseY = puff.userData.baseY as number;
        const baseZ = (puff.userData.baseZ as number) ?? 0;
        const seed = (puff.userData.seed as number) ?? 0;
        puff.position.y = baseY + phase * riseHeight;
        // Billow gently outward as smoke rises from the chimney top
        const drift = phase * phase * driftMul;
        puff.position.x =
          baseX + Math.sin(phase * Math.PI * 1.4 + seed) * 0.24 * drift - 0.3 * drift;
        puff.position.z =
          baseZ + Math.cos(phase * Math.PI * 1.2 + seed) * 0.2 * drift;
        const envelope = Math.sin(phase * Math.PI);
        const s = (0.52 + phase * 1.32) * Math.max(0.24, envelope) * sizeMul;
        puff.scale.setScalar(s);
      }

      // Blazing roof/wall fire & billowing dark smoke when struck by Lightning / Firestorm:
      // Burns structure down over time (~1 wood every 2.4s) unless Braves repair it!
      if (hut.fireTimer > 0) {
        hut.fireTimer = Math.max(0, hut.fireTimer - dt);
        hut.fireGroup.visible = hut.fireTimer > 0;
        hut.fireDamageAccum = (hut.fireDamageAccum ?? 0) + dt * 0.42;
        if (hut.fireDamageAccum >= 0.5) {
          const burnStep = hut.fireDamageAccum;
          hut.fireDamageAccum = 0;
          hut.woodHp = Math.max(0, hut.woodHp - burnStep);
          if (hut.stage === 0) {
            const nextDel = Math.max(0, Math.floor(hut.woodHp));
            if (nextDel !== hut.woodDelivered) {
              hut.woodDelivered = nextDel;
              rebuildBuildingVisual(hut);
            }
            if (hut.woodHp <= 0.05) {
              if (selectedHutId === hut.id) {
                selectedHutId = null;
                hutSelectRing.visible = false;
              }
              disposeGeometriesOnly(hut.visualContainer);
              disposeGeometriesOnly(hut.frontWoodGroup);
              disposeGeometriesOnly(hut.fireGroup);
              hut.hitMesh.geometry.dispose();
              (hut.hitMesh.material as THREE.Material).dispose();
              group.remove(hut.group);
              huts.delete(hut.id);
              continue;
            }
          } else {
            const hpRatio =
              hut.maxWoodHp > 0
                ? Math.max(0, Math.min(1, hut.woodHp / hut.maxWoodHp))
                : 1;
            hut.visualContainer.scale.set(1, 0.84 + 0.16 * hpRatio, 1);
            if (hut.woodHp <= Math.max(1, hut.woodRequired * 0.45)) {
              knockDownToBuildingStage(hut, 2);
            }
          }
        }
        const fade = Math.min(1, hut.fireTimer / 1.4);
        for (const flame of hut.fireFlames) {
          const baseSc = (flame.userData.baseScale as number) ?? 1;
          const phase = (flame.userData.phase as number) ?? 0;
          const flickY = 0.85 + Math.sin(elapsed * 18 + phase) * 0.28;
          const flickXZ = 0.92 + Math.cos(elapsed * 14 + phase) * 0.14;
          flame.scale.set(flickXZ * fade, flickY * fade, flickXZ * fade);
          flame.rotation.y = elapsed * 2.4 + phase;
          flame.scale.multiplyScalar(baseSc > 0 ? 1 : 1);
        }
        for (const puff of hut.fireSmokePuffs) {
          const phase = (elapsed * 0.58 + (puff.userData.phase as number)) % 1;
          const baseY = puff.userData.baseY as number;
          const seed = (puff.userData.seed as number) ?? 0;
          puff.position.y = baseY + phase * 3.1;
          puff.position.x = Math.sin(phase * 5 + seed) * 0.55 * phase;
          puff.position.z = Math.cos(phase * 4.2 + seed) * 0.45 * phase;
          const sc = (0.5 + phase * 1.65) * Math.sin(phase * Math.PI) * fade;
          puff.scale.setScalar(Math.max(0.05, sc));
        }
      }

      if (hut.kind !== 'hut' || hut.stage === 0) continue;

      // Rival AI Huts use the EXACT same breeding, pop cap (+3/+5/+7), and auto-upgrading rules as player huts!
      if (hut.team !== 1) {
        const aiPop = liveTeamPop[hut.team];
        const aiPopCap = getTeamPopulationCap(hut.team);
        const maxEnemyCap = HUT_MAX_OCCUPANTS_BY_LEVEL[hut.stage];
        const aiMult = getHutOccupantMultiplier(hut.enemyOccupants);
        const enemySprogReq = getSprogRequired(hut.stage, aiPop);
        if (aiPop < aiPopCap) {
          hut.sprogProgress += SPROG_UNITS_PER_SECOND * aiMult * dt;
          if (hut.sprogProgress >= enemySprogReq) {
            hut.sprogProgress -= enemySprogReq;
            if (hut.enemyOccupants < maxEnemyCap) {
              hut.enemyOccupants += 1;
              liveTeamPop[hut.team] += 1;
            } else {
              liveTeamPop[hut.team] += 1;
              onBreedEnemyKnight?.(hut);
            }
          }
        }
        hut.doorBlockedByTree = woodSystem.hasTreeNearPoint(
          hut.doorPosition.x,
          hut.doorPosition.z,
          HUT_DOOR_TREE_BLOCK_RADIUS,
        );
        if (
          hut.stage < HUT_MAX_LEVEL &&
          hut.enemyOccupants > 0 &&
          !hut.doorBlockedByTree
        ) {
          const aiUpgradeReq =
            hut.stage === 2
              ? HUT_UPGRADE_REQUIRED_BY_LEVEL[2]
              : HUT_UPGRADE_REQUIRED_BY_LEVEL[1];
          hut.upgradeProgress = Math.min(
            aiUpgradeReq,
            hut.upgradeProgress + HUT_AUTO_UPGRADE_PER_SECOND * aiMult * dt,
          );
          // Requires both full upgrade meter AND all required upgrade wood logs!
          if (
            hut.upgradeProgress >= aiUpgradeReq &&
            hut.frontWoodCount >= HUT_UPGRADE_WOOD_COST
          ) {
            hut.frontWoodCount = Math.max(
              0,
              hut.frontWoodCount - HUT_UPGRADE_WOOD_COST,
            );
            rebuildFrontWoodVisual(hut);
            hut.stage = (hut.stage + 1) as HutStage;
            hut.maxWoodHp = computeMaxWoodHp(hut.kind, hut.stage, hut.woodRequired);
            hut.woodHp = Math.min(hut.maxWoodHp, hut.woodHp + HUT_UPGRADE_WOOD_COST);
            hut.upgradeProgress = 0;
            rebuildBuildingVisual(hut);
          }
        }
        continue;
      }

      const mult = getHutOccupantMultiplier(hut.occupantIds.length);
      const team1PopCap = getTeamPopulationCap(1);
      const sprogRequired = getSprogRequired(hut.stage, liveTeamPop[1]);
      if (liveTeamPop[1] < team1PopCap) {
        hut.sprogProgress += SPROG_UNITS_PER_SECOND * mult * dt;
        if (hut.sprogProgress >= sprogRequired) {
          hut.sprogProgress -= sprogRequired;
          liveTeamPop[1] += 1;
          onBreedKnight(hut);
        }
      }

      hut.doorBlockedByTree = woodSystem.hasTreeNearPoint(
        hut.doorPosition.x,
        hut.doorPosition.z,
        HUT_DOOR_TREE_BLOCK_RADIUS,
      );

      if (
        hut.stage < HUT_MAX_LEVEL &&
        hut.occupantIds.length > 0 &&
        !hut.doorBlockedByTree
      ) {
        const playerUpgradeReq =
          hut.stage === 2
            ? HUT_UPGRADE_REQUIRED_BY_LEVEL[2]
            : HUT_UPGRADE_REQUIRED_BY_LEVEL[1];
        hut.upgradeProgress = Math.min(
          playerUpgradeReq,
          hut.upgradeProgress + HUT_AUTO_UPGRADE_PER_SECOND * mult * dt,
        );
        // Requires both full upgrade meter AND all required upgrade wood logs!
        if (
          hut.upgradeProgress >= playerUpgradeReq &&
          hut.frontWoodCount >= HUT_UPGRADE_WOOD_COST
        ) {
          hut.frontWoodCount = Math.max(
            0,
            hut.frontWoodCount - HUT_UPGRADE_WOOD_COST,
          );
          rebuildFrontWoodVisual(hut);
          hut.stage = (hut.stage + 1) as HutStage;
          hut.maxWoodHp = computeMaxWoodHp(hut.kind, hut.stage, hut.woodRequired);
          hut.woodHp = Math.min(hut.maxWoodHp, hut.woodHp + HUT_UPGRADE_WOOD_COST);
          hut.upgradeProgress = 0;
          rebuildBuildingVisual(hut);
          if (selectedHutId === hut.id) {
            rebuildHutSelectOverlay(hut);
          }
        }
      }
    }

    if (selectedHutId) {
      const selHut = huts.get(selectedHutId);
      if (!selHut) {
        selectedHutId = null;
        clearHutSelectOverlay();
      } else {
        hutSelectOverlayGroup.position.copy(selHut.group.position);
      }
    }

    // Animate middle-outward translucent orange glow -> ground burn -> cooling/healing
    for (let i = scorchedZones.length - 1; i >= 0; i--) {
      const sz = scorchedZones[i];
      sz.age += dt;
      const t = Math.min(1, sz.age / sz.duration);

      const lavaExpandDur =
        sz.intensity === 'firestorm'
          ? 0.72
          : sz.intensity === 'volcano'
            ? 2.1
            : 1.38;
      const lavaGrowT = Math.min(1, sz.age / lavaExpandDur);
      const lavaEase = 1 - Math.pow(1 - lavaGrowT, 3);
      const lavaScale = 0.08 + 0.92 * lavaEase;

      // Burned/scorched ground spreads outward right behind the expanding orange glow
      const crustDelay =
        sz.intensity === 'firestorm'
          ? 0.24
          : sz.intensity === 'volcano'
            ? 0.55
            : 0.42;
      const crustExpandDur =
        sz.intensity === 'firestorm'
          ? 0.85
          : sz.intensity === 'volcano'
            ? 2.2
            : 1.48;
      const crustGrowT = THREE.MathUtils.clamp(
        (sz.age - crustDelay) / crustExpandDur,
        0,
        1,
      );
      const crustEase = 1 - Math.pow(1 - crustGrowT, 2.5);
      const crustScale = 0.12 + 0.88 * crustEase;

      sz.lavaMesh.scale.set(lavaScale, 1, lavaScale);
      if (sz.lavaMesh.userData.sphereConform) {
        sz.lavaMesh.userData.sphereConform.scale = lavaScale;
      }
      sz.crustMesh.scale.set(crustScale, 1, crustScale);
      if (sz.crustMesh.userData.sphereConform) {
        sz.crustMesh.userData.sphereConform.scale = crustScale;
      }

      const lavaPulse = 0.86 + 0.14 * Math.sin(elapsed * 5.2 + i * 1.7);
      const lavaFadeIn = Math.min(1, sz.age / 0.28);
      let lavaFadeOut: number;
      let maxLavaOpacity: number;
      let maxCrustOpacity: number;
      if (sz.intensity === 'firestorm') {
        // Stays softly glowing & visibly burning across the 15s hazard window, cooling near the end
        lavaFadeOut = t < 0.72 ? 1.0 : Math.max(0, (1 - t) / 0.28);
        maxLavaOpacity = 0.56;
        maxCrustOpacity = 0.72;
      } else if (sz.intensity === 'volcano') {
        lavaFadeOut = Math.max(0, 1 - t / 0.52);
        maxLavaOpacity = 0.78;
        maxCrustOpacity = 0.86;
      } else {
        // Translucent orange glow expands from middle out, then burns/scorches the ground underneath
        lavaFadeOut = t < 0.08 ? 1.0 : Math.max(0, 1 - (t - 0.08) / 0.36);
        maxLavaOpacity = 0.54;
        maxCrustOpacity = 0.76;
      }

      const lavaAlpha = lavaFadeIn * lavaFadeOut * maxLavaOpacity * lavaPulse;
      sz.lavaMat.opacity = lavaAlpha;
      sz.lavaMesh.visible = lavaAlpha > 0.015;

      const crustHealFade = t < 0.82 ? 1 : Math.max(0, (1 - t) / 0.18);
      const crustAlpha = crustEase * crustHealFade * maxCrustOpacity;
      sz.crustMat.opacity = crustAlpha;
      sz.crustMesh.visible = crustAlpha > 0.015;

      if (sz.age >= sz.duration) {
        group.remove(sz.crustMesh);
        group.remove(sz.lavaMesh);
        sz.crustMesh.geometry.dispose();
        sz.crustMat.map?.dispose();
        sz.crustMat.dispose();
        sz.lavaMesh.geometry.dispose();
        sz.lavaMat.map?.dispose();
        sz.lavaMat.dispose();
        scorchedZones.splice(i, 1);
      }
    }
  };

  const resetForMap = (
    nextTerrain: TerrainSystem,
    spawnX: number,
    spawnZ: number,
    enemySpawnX = 36,
    enemySpawnZ = -19,
    team3SpawnX = -38,
    team3SpawnZ = 19,
    team4SpawnX = -38,
    team4SpawnZ = -19,
    extraTeamSpawns?: ExtraTeamSpawnsMap,
  ) => {
    activeTerrain = nextTerrain;
    for (const id of Array.from(huts.keys())) {
      const h = huts.get(id)!;
      disposeGeometriesOnly(h.visualContainer);
      disposeGeometriesOnly(h.frontWoodGroup);
      disposeGeometriesOnly(h.fireGroup);
      h.hitMesh.geometry.dispose();
      (h.hitMesh.material as THREE.Material).dispose();
      group.remove(h.group);
    }
    huts.clear();
    clearScorchedZones();
    selectedHutId = null;
    hutSelectRing.visible = false;
    placementKind = null;
    ghostGroup.visible = false;
    lastPreviewWorldPoint = null;

    const sample = nextTerrain.sampleHeight(spawnX, spawnZ);
    spawnPointPosition.set(spawnX, sample ? sample.y : 0, spawnZ);
    spawnMesh.position.copy(spawnPointPosition);

    const enemySample = nextTerrain.sampleHeight(enemySpawnX, enemySpawnZ);
    enemySpawnPointPosition.set(
      enemySpawnX,
      enemySample ? enemySample.y : 0,
      enemySpawnZ,
    );
    enemySpawnMesh.position.copy(enemySpawnPointPosition);

    const team3Sample = nextTerrain.sampleHeight(team3SpawnX, team3SpawnZ);
    team3SpawnPointPosition.set(
      team3SpawnX,
      team3Sample ? team3Sample.y : 0,
      team3SpawnZ,
    );
    team3SpawnMesh.position.copy(team3SpawnPointPosition);

    const team4Sample = nextTerrain.sampleHeight(team4SpawnX, team4SpawnZ);
    team4SpawnPointPosition.set(
      team4SpawnX,
      team4Sample ? team4Sample.y : 0,
      team4SpawnZ,
    );
    team4SpawnMesh.position.copy(team4SpawnPointPosition);

    for (const tid of [5, 6, 7, 8] as const) {
      const entry = extraSpawnEntries.get(tid);
      if (!entry) continue;
      const pt = extraTeamSpawns?.[tid];
      if (pt) {
        const s = nextTerrain.sampleHeight(pt.x, pt.z);
        entry.pos.set(pt.x, s ? s.y : 0, pt.z);
        entry.mesh.position.copy(entry.pos);
        entry.mesh.visible = true;
        entry.active = true;
      } else {
        entry.mesh.visible = false;
        entry.active = false;
      }
    }
  };

  // All 4 tribes start with nothing (0 Huts, 0 Guard Towers) and build up organically.

  const disposeSpawnCircle = (circleGroup: THREE.Group) => {
    const mats = new Set<THREE.Material>();
    circleGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => mats.add(m));
        } else if (obj.material) {
          mats.add(obj.material);
        }
      }
    });
    mats.forEach((m) => {
      if (m instanceof THREE.MeshStandardMaterial && m.map) {
        m.map.dispose();
      }
      m.dispose();
    });
  };

  const dispose = () => {
    for (const h of huts.values()) {
      disposeGeometriesOnly(h.visualContainer);
      disposeGeometriesOnly(h.frontWoodGroup);
      disposeGeometriesOnly(h.fireGroup);
      h.hitMesh.geometry.dispose();
      (h.hitMesh.material as THREE.Material).dispose();
      group.remove(h.group);
    }
    huts.clear();
    clearScorchedZones();
    disposeSpawnCircle(spawnMesh);
    disposeSpawnCircle(enemySpawnMesh);
    disposeSpawnCircle(team3SpawnMesh);
    disposeSpawnCircle(team4SpawnMesh);
    for (const entry of extraSpawnEntries.values()) {
      disposeSpawnCircle(entry.mesh);
    }
    for (const beam of activePlacementBeams) {
      group.remove(beam.mesh);
      beam.mat.dispose();
    }
    activePlacementBeams.length = 0;
    placementBeamGeo.dispose();
    disposeGeometriesOnly(ghostGroup);
    costTex.dispose();
    costSpriteMat.dispose();
    for (const slot of dragGhostSlots) {
      slot.padGeo.dispose();
      slot.padMat.dispose();
      slot.borderMat.dispose();
    }
    clearHutSelectOverlay();
    ghostPadMat.dispose();
    ghostBorderMat.dispose();
    ghostFrontMat.dispose();
    ghostDoorApronMat.dispose();
    doorMarkerMat.dispose();
    wallBarMat.dispose();
    gateGapMat.dispose();
    hutSelectGeo.dispose();
    hutSelectMat.dispose();
    hutHoverOutlineGeo.dispose();
    hutHoverOutlineMat.dispose();
    Object.values(sharedMats).forEach((item) => {
      if (item instanceof THREE.Material || item instanceof THREE.Texture) {
        item.dispose();
      }
    });
    trainingHutRes.dispose();
    callToArmsRingGeo.dispose();
    callToArmsRingMat.dispose();
    generalTowerBeaconGeo.dispose();
    generalTowerBeaconMat.dispose();
    scene.remove(group);
  };

  return {
    group,
    spawnPointPosition,
    enemySpawnPointPosition,
    team3SpawnPointPosition,
    team4SpawnPointPosition,
    getTeamSpawnPosition: (team: BuildingTeam) => {
      if (team === 1) return spawnPointPosition;
      if (team === 2) return enemySpawnPointPosition;
      if (team === 3) return team3SpawnPointPosition;
      if (team === 4) return team4SpawnPointPosition;
      const entry = extraSpawnEntries.get(team);
      return entry && entry.active ? entry.pos : null;
    },
    setGeneralSpawnPointsVisible: (visible) => {
      generalSpawnPointsGroup.visible = visible;
    },
    getClickableTargets: () => Array.from(huts.values()).map((h) => h.hitMesh),
    getHutByObject: (obj) =>
      obj.userData?.kind === 'hut'
        ? (huts.get(obj.userData.id as string) ?? null)
        : null,
    getHutById: (id) => huts.get(id) ?? null,
    getAllHuts: () => Array.from(huts.values()),
    findNearestUnfinishedHut: (from) => {
      let best: HutEntity | null = null;
      let bestDist = Infinity;
      for (const h of huts.values()) {
        if (h.team === 1 && h.stage === 0) {
          const d = from.distanceTo(h.position);
          if (d < bestDist) {
            bestDist = d;
            best = h;
          }
        }
      }
      return best;
    },
    setPlacementMode,
    getPlacementKind: () => placementKind,
    isPlacementMode: () => placementKind !== null,
    getPlacementOrientation: () => placementOrientation,
    getPlacementFacing: () => placementFacing,
    togglePlacementOrientation,
    updatePlacementPreview,
    getPlacementBlocker,
    beginPlacementDrag,
    updatePlacementDrag,
    commitPlacementDrag: (keepPlacementMode = false) => {
      const placed: HutEntity[] = [];
      let lastReason: PlacementBlockReason | undefined;
      let lastBlocker: PlacementBlocker | undefined;
      const pts =
        placementDragPoints.length > 0
          ? [...placementDragPoints]
          : placementDragStart
            ? [
                {
                  x: placementDragStart.x,
                  z: placementDragStart.z,
                  y: placementDragStart.y,
                  valid: true,
                },
              ]
            : [];
      clearDragGhostVisuals();
      ghostPad.visible = true;
      ghostBorderLine.visible = true;
      syncGhostAppearance();

      const ptVec = new THREE.Vector3();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        ptVec.set(p.x, p.y, p.z);
        const keep = keepPlacementMode || i < pts.length - 1;
        const res = tryPlaceHutAt(ptVec, keep);
        if (res.entity) {
          placed.push(res.entity);
        } else if (!lastReason) {
          lastReason = res.reason;
          lastBlocker = res.blocker;
        }
      }
      if (!keepPlacementMode && placed.length > 0) {
        setPlacementMode(null);
      }
      return { entities: placed, reason: lastReason, blocker: lastBlocker };
    },
    cancelPlacementDrag,
    isPlacementDragging,
    tryPlaceHutAt,
    addScorchedLandZone,
    isPointOnScorchedLand,
    placePrebuiltHutAt,
    placePrebuiltGuardTowerAt,
    placeTeamBuildingPlanAt,
    advanceTeamBuildingWork,
    deliverWoodToHut,
    advanceConstruction,
    updatePlanOccupancy,
    toggleGateOpen,
    isPointBlockedByWall,
    addOccupant,
    removeOccupant,
    dismantleHut,
    igniteBuildingsInRadius,
    damageBuildingsInRadius,
    evictOccupantsInRadius,
    damageBuildingsInLine,
    damageBuildingById,
    destroySubmergedBuildings,
    erodeBuildingsInRadius,
    setGuardTowerGarrisonRole,
    setGuardTowerAlarm,
    getAlarmingGuardTowers,
    drainCompletedTrainees,
    setSelectedHutId,
    setHoveredHutId,
    getSelectedHutId: () => selectedHutId,
    getSelectedHutSnapshot,
    getHoveredHutSnapshot,
    update,
    getActiveTrainingHutIds: () => {
      const ids: string[] = [];
      for (const h of huts.values()) {
        if (
          h.team === 1 &&
          h.stage > 0 &&
          (h.kind === 'warrior_hut' || h.kind === 'firewarrior_hut') &&
          h.occupantIds.length > 0
        ) {
          ids.push(h.id);
        }
      }
      return ids;
    },
    allocateTrainingMana: (totalTrainingMana: number) => {
      if (totalTrainingMana <= 0) return 0;
      const activeHuts: HutEntity[] = [];
      for (const h of huts.values()) {
        if (
          h.team === 1 &&
          h.stage > 0 &&
          (h.kind === 'warrior_hut' || h.kind === 'firewarrior_hut') &&
          h.occupantIds.length > 0
        ) {
          activeHuts.push(h);
        }
      }
      if (activeHuts.length === 0) return 0;
      const perHutMana = totalTrainingMana / activeHuts.length;
      let consumed = 0;
      for (const h of activeHuts) {
        const req =
          h.kind === 'warrior_hut'
            ? WARRIOR_TRAIN_MANA_COST
            : FIREWARRIOR_TRAIN_MANA_COST;
        h.trainingRequired = req;
        h.trainingProgress += perHutMana;
        consumed += perHutMana;
        while (h.trainingProgress >= req && h.occupantIds.length > 0) {
          h.trainingProgress -= req;
          const unitId = h.occupantIds.shift()!;
          pendingGraduates.push({
            hutId: h.id,
            unitId,
            role: h.kind === 'warrior_hut' ? 'warrior' : 'firewarrior',
            doorPos: h.doorPosition.clone(),
          });
        }
        if (h.occupantIds.length === 0) {
          h.trainingProgress = 0;
        }
      }
      return consumed;
    },
    getTeamPopulationCap,
    resetForMap,
    dispose,
  };
}

export interface LobbyHutVisualFactory {
  createHutVisual: (
    stage: 1 | 2 | 3,
    team: BuildingTeam,
  ) => { group: THREE.Group; animParts: HutAnimatedParts };
  createGuardTowerVisual: (
    team?: BuildingTeam,
  ) => { group: THREE.Group; animParts: HutAnimatedParts };
  createFirewarriorHutVisual: (
    team?: BuildingTeam,
  ) => { group: THREE.Group; brazierFlames: THREE.Mesh[] };
  createWarriorHutVisual: (team?: BuildingTeam) => { group: THREE.Group };
  dispose: () => void;
}

/**
 * Lightweight standalone factory for rendering authentic in-game 3D Huts and Guard Towers
 * inside the animated MatchMaker village level without instantiating gameplay systems.
 */
export function createLobbyHutVisualFactory(
  maxAnisotropy: number,
): LobbyHutVisualFactory {
  const thatchTex = createHutThatchTexture(maxAnisotropy);
  const wallTex = createHutWallTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const palisadeTex = createLevel1PalisadeTexture(maxAnisotropy);
  const roofSkirtTex = createLevel1RoofSkirtTexture(maxAnisotropy);
  const mossyRoofTex = createMossyRoofTexture(maxAnisotropy);
  const guardTowerRootTex = createGuardTowerRootBaseTexture(maxAnisotropy);

  const guardTowerPodTex1 = createGuardTowerPodTexture(1, maxAnisotropy);
  const guardTowerPodTex2 = createGuardTowerPodTexture(2, maxAnisotropy);
  const guardTowerPodTex3 = createGuardTowerPodTexture(3, maxAnisotropy);
  const guardTowerPodTex4 = createGuardTowerPodTexture(4, maxAnisotropy);
  const guardTowerPodTex5 = createGuardTowerPodTexture(5, maxAnisotropy);
  const guardTowerPodTex6 = createGuardTowerPodTexture(6, maxAnisotropy);
  const guardTowerPodTex7 = createGuardTowerPodTexture(7, maxAnisotropy);
  const guardTowerPodTex8 = createGuardTowerPodTexture(8, maxAnisotropy);

  const guardTowerStalkTex1 = createGuardTowerStalkTexture(1, maxAnisotropy);
  const guardTowerStalkTex2 = createGuardTowerStalkTexture(2, maxAnisotropy);
  const guardTowerStalkTex3 = createGuardTowerStalkTexture(3, maxAnisotropy);
  const guardTowerStalkTex4 = createGuardTowerStalkTexture(4, maxAnisotropy);
  const guardTowerStalkTex5 = createGuardTowerStalkTexture(5, maxAnisotropy);
  const guardTowerStalkTex6 = createGuardTowerStalkTexture(6, maxAnisotropy);
  const guardTowerStalkTex7 = createGuardTowerStalkTexture(7, maxAnisotropy);
  const guardTowerStalkTex8 = createGuardTowerStalkTexture(8, maxAnisotropy);

  const hutLowerWallTex1 = createHutTeamLowerWallTexture(1, maxAnisotropy);
  const hutLowerWallTex2 = createHutTeamLowerWallTexture(2, maxAnisotropy);
  const hutLowerWallTex3 = createHutTeamLowerWallTexture(3, maxAnisotropy);
  const hutLowerWallTex4 = createHutTeamLowerWallTexture(4, maxAnisotropy);
  const hutLowerWallTex5 = createHutTeamLowerWallTexture(5, maxAnisotropy);
  const hutLowerWallTex6 = createHutTeamLowerWallTexture(6, maxAnisotropy);
  const hutLowerWallTex7 = createHutTeamLowerWallTexture(7, maxAnisotropy);
  const hutLowerWallTex8 = createHutTeamLowerWallTexture(8, maxAnisotropy);

  const hutSpireTex1 = createHutTeamSpireTexture(1, maxAnisotropy);
  const hutSpireTex2 = createHutTeamSpireTexture(2, maxAnisotropy);
  const hutSpireTex3 = createHutTeamSpireTexture(3, maxAnisotropy);
  const hutSpireTex4 = createHutTeamSpireTexture(4, maxAnisotropy);
  const hutSpireTex5 = createHutTeamSpireTexture(5, maxAnisotropy);
  const hutSpireTex6 = createHutTeamSpireTexture(6, maxAnisotropy);
  const hutSpireTex7 = createHutTeamSpireTexture(7, maxAnisotropy);
  const hutSpireTex8 = createHutTeamSpireTexture(8, maxAnisotropy);

  const makeMat = (tex: THREE.CanvasTexture, roughness = 0.88) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness,
      metalness: 0.02,
    });

  const placeholderMat = makeMat(wallTex, 0.9);

  const sharedMats: SharedHutMaterials = {
    thatchTex,
    wallTex,
    contactShadowTex,
    contactShadowMat: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
    palisadeTex,
    palisadeMat: makeMat(palisadeTex, 0.9),
    roofSkirtTex,
    roofSkirtMat: makeMat(roofSkirtTex, 0.92),
    mossyRoofTex,
    mossyRoofMat: makeMat(mossyRoofTex, 0.94),
    clerestoryDarkMat: new THREE.MeshStandardMaterial({
      color: 0x17110c,
      roughness: 0.96,
      metalness: 0.0,
    }),
    stuccoMat: new THREE.MeshStandardMaterial({
      color: 0x9c9274,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    }),
    guardTowerRootTex,
    guardTowerRootMat: makeMat(guardTowerRootTex, 0.92),
    guardTowerPodTex1,
    guardTowerPodTex2,
    guardTowerPodTex3,
    guardTowerPodTex4,
    guardTowerPodTex5,
    guardTowerPodTex6,
    guardTowerPodTex7,
    guardTowerPodTex8,
    guardTowerPodMat1: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex1,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat2: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex2,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat3: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex3,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat4: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex4,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat5: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex5,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat6: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex6,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat7: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex7,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerPodMat8: new THREE.MeshStandardMaterial({
      map: guardTowerPodTex8,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    }),
    guardTowerStalkTex1,
    guardTowerStalkTex2,
    guardTowerStalkTex3,
    guardTowerStalkTex4,
    guardTowerStalkTex5,
    guardTowerStalkTex6,
    guardTowerStalkTex7,
    guardTowerStalkTex8,
    guardTowerStalkMat1: makeMat(guardTowerStalkTex1, 0.86),
    guardTowerStalkMat2: makeMat(guardTowerStalkTex2, 0.86),
    guardTowerStalkMat3: makeMat(guardTowerStalkTex3, 0.86),
    guardTowerStalkMat4: makeMat(guardTowerStalkTex4, 0.86),
    guardTowerStalkMat5: makeMat(guardTowerStalkTex5, 0.86),
    guardTowerStalkMat6: makeMat(guardTowerStalkTex6, 0.86),
    guardTowerStalkMat7: makeMat(guardTowerStalkTex7, 0.86),
    guardTowerStalkMat8: makeMat(guardTowerStalkTex8, 0.86),
    hutLowerWallTex1,
    hutLowerWallTex2,
    hutLowerWallTex3,
    hutLowerWallTex4,
    hutLowerWallTex5,
    hutLowerWallTex6,
    hutLowerWallTex7,
    hutLowerWallTex8,
    hutLowerWallMat1: makeMat(hutLowerWallTex1, 0.88),
    hutLowerWallMat2: makeMat(hutLowerWallTex2, 0.88),
    hutLowerWallMat3: makeMat(hutLowerWallTex3, 0.88),
    hutLowerWallMat4: makeMat(hutLowerWallTex4, 0.88),
    hutLowerWallMat5: makeMat(hutLowerWallTex5, 0.88),
    hutLowerWallMat6: makeMat(hutLowerWallTex6, 0.88),
    hutLowerWallMat7: makeMat(hutLowerWallTex7, 0.88),
    hutLowerWallMat8: makeMat(hutLowerWallTex8, 0.88),
    hutSpireTex1,
    hutSpireTex2,
    hutSpireTex3,
    hutSpireTex4,
    hutSpireTex5,
    hutSpireTex6,
    hutSpireTex7,
    hutSpireTex8,
    hutSpireMat1: makeMat(hutSpireTex1, 0.86),
    hutSpireMat2: makeMat(hutSpireTex2, 0.86),
    hutSpireMat3: makeMat(hutSpireTex3, 0.86),
    hutSpireMat4: makeMat(hutSpireTex4, 0.86),
    hutSpireMat5: makeMat(hutSpireTex5, 0.86),
    hutSpireMat6: makeMat(hutSpireTex6, 0.86),
    hutSpireMat7: makeMat(hutSpireTex7, 0.86),
    hutSpireMat8: makeMat(hutSpireTex8, 0.86),
    thatchMat: makeMat(thatchTex, 0.92),
    wallMat: makeMat(wallTex, 0.88),
    timberMat: new THREE.MeshStandardMaterial({
      color: 0x6b4b2e,
      roughness: 0.86,
      metalness: 0.02,
    }),
    fenceWoodMat: new THREE.MeshStandardMaterial({
      color: 0x7b5839,
      roughness: 0.88,
      metalness: 0.0,
    }),
    stoneMat: new THREE.MeshStandardMaterial({
      color: 0x7d7466,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    }),
    blueBandMat: new THREE.MeshStandardMaterial({
      color: 0x26659e,
      roughness: 0.72,
      metalness: 0.04,
    }),
    bluePotMat: new THREE.MeshStandardMaterial({
      color: 0x226099,
      roughness: 0.42,
      metalness: 0.08,
    }),
    blueFlagMat: new THREE.MeshStandardMaterial({
      color: 0x2c72b0,
      roughness: 0.7,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    redBandMat: new THREE.MeshStandardMaterial({
      color: 0xb3262e,
      roughness: 0.7,
      metalness: 0.05,
    }),
    redFlagMat: new THREE.MeshStandardMaterial({
      color: 0xd9343c,
      roughness: 0.65,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    sunBandMat: new THREE.MeshStandardMaterial({
      color: 0xd99b1e,
      roughness: 0.6,
      metalness: 0.14,
    }),
    sunFlagMat: new THREE.MeshStandardMaterial({
      color: 0xf4c430,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    greenBandMat: new THREE.MeshStandardMaterial({
      color: 0x1b8a46,
      roughness: 0.65,
      metalness: 0.08,
    }),
    greenFlagMat: new THREE.MeshStandardMaterial({
      color: 0x2ecc71,
      roughness: 0.6,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    solarBandMat: new THREE.MeshStandardMaterial({
      color: 0xe67e12,
      roughness: 0.6,
      metalness: 0.12,
    }),
    solarFlagMat: new THREE.MeshStandardMaterial({
      color: 0xff9d2e,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    jadeBandMat: new THREE.MeshStandardMaterial({
      color: 0x12b890,
      roughness: 0.62,
      metalness: 0.08,
    }),
    jadeFlagMat: new THREE.MeshStandardMaterial({
      color: 0x2ee6b8,
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    dreadBandMat: new THREE.MeshStandardMaterial({
      color: 0xc93274,
      roughness: 0.64,
      metalness: 0.1,
    }),
    dreadFlagMat: new THREE.MeshStandardMaterial({
      color: 0xf0569c,
      roughness: 0.58,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
    glacierBandMat: new THREE.MeshStandardMaterial({
      color: 0x28b2e0,
      roughness: 0.56,
      metalness: 0.12,
    }),
    glacierFlagMat: new THREE.MeshStandardMaterial({
      color: 0x6ee7ff,
      roughness: 0.52,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    goldTrimMat: new THREE.MeshStandardMaterial({
      color: 0xdca744,
      roughness: 0.4,
      metalness: 0.5,
    }),
    doorWoodMat: new THREE.MeshStandardMaterial({
      color: 0x76573a,
      roughness: 0.88,
      metalness: 0.0,
    }),
    doorDarkMat: new THREE.MeshStandardMaterial({
      color: 0x241911,
      roughness: 0.95,
      metalness: 0.0,
    }),
    dirtPadMat: new THREE.MeshStandardMaterial({
      color: 0x86704c,
      roughness: 0.96,
      metalness: 0.0,
    }),
    sandyPlotMat: new THREE.MeshStandardMaterial({
      color: 0xcab68a,
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    fireOuterMat: new THREE.MeshBasicMaterial({
      color: 0xff7b22,
      transparent: true,
      opacity: 0.9,
    }),
    fireInnerMat: new THREE.MeshBasicMaterial({
      color: 0xffe47a,
      transparent: true,
      opacity: 0.95,
    }),
    smokeMat: new THREE.MeshBasicMaterial({
      color: 0xd8dde2,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
    charSmokeMat: new THREE.MeshBasicMaterial({
      color: 0x2b2826,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  };

  const texturesToDispose = [
    thatchTex,
    wallTex,
    contactShadowTex,
    palisadeTex,
    roofSkirtTex,
    mossyRoofTex,
    guardTowerRootTex,
    guardTowerPodTex1,
    guardTowerPodTex2,
    guardTowerPodTex3,
    guardTowerPodTex4,
    guardTowerPodTex5,
    guardTowerPodTex6,
    guardTowerPodTex7,
    guardTowerPodTex8,
    guardTowerStalkTex1,
    guardTowerStalkTex2,
    guardTowerStalkTex3,
    guardTowerStalkTex4,
    guardTowerStalkTex5,
    guardTowerStalkTex6,
    guardTowerStalkTex7,
    guardTowerStalkTex8,
    hutLowerWallTex1,
    hutLowerWallTex2,
    hutLowerWallTex3,
    hutLowerWallTex4,
    hutLowerWallTex5,
    hutLowerWallTex6,
    hutLowerWallTex7,
    hutLowerWallTex8,
    hutSpireTex1,
    hutSpireTex2,
    hutSpireTex3,
    hutSpireTex4,
    hutSpireTex5,
    hutSpireTex6,
    hutSpireTex7,
    hutSpireTex8,
  ];

  const materialsToDispose = new Set<THREE.Material>([
    placeholderMat,
    sharedMats.contactShadowMat,
    sharedMats.palisadeMat,
    sharedMats.roofSkirtMat,
    sharedMats.mossyRoofMat,
    sharedMats.clerestoryDarkMat,
    sharedMats.stuccoMat,
    sharedMats.guardTowerRootMat,
    sharedMats.guardTowerPodMat1,
    sharedMats.guardTowerPodMat2,
    sharedMats.guardTowerPodMat3,
    sharedMats.guardTowerPodMat4,
    sharedMats.guardTowerPodMat5,
    sharedMats.guardTowerPodMat6,
    sharedMats.guardTowerPodMat7,
    sharedMats.guardTowerPodMat8,
    sharedMats.guardTowerStalkMat1,
    sharedMats.guardTowerStalkMat2,
    sharedMats.guardTowerStalkMat3,
    sharedMats.guardTowerStalkMat4,
    sharedMats.guardTowerStalkMat5,
    sharedMats.guardTowerStalkMat6,
    sharedMats.guardTowerStalkMat7,
    sharedMats.guardTowerStalkMat8,
    sharedMats.hutLowerWallMat1,
    sharedMats.hutLowerWallMat2,
    sharedMats.hutLowerWallMat3,
    sharedMats.hutLowerWallMat4,
    sharedMats.hutLowerWallMat5,
    sharedMats.hutLowerWallMat6,
    sharedMats.hutLowerWallMat7,
    sharedMats.hutLowerWallMat8,
    sharedMats.hutSpireMat1,
    sharedMats.hutSpireMat2,
    sharedMats.hutSpireMat3,
    sharedMats.hutSpireMat4,
    sharedMats.hutSpireMat5,
    sharedMats.hutSpireMat6,
    sharedMats.hutSpireMat7,
    sharedMats.hutSpireMat8,
    sharedMats.thatchMat,
    sharedMats.wallMat,
    sharedMats.timberMat,
    sharedMats.fenceWoodMat,
    sharedMats.stoneMat,
    sharedMats.blueBandMat,
    sharedMats.bluePotMat,
    sharedMats.blueFlagMat,
    sharedMats.redBandMat,
    sharedMats.redFlagMat,
    sharedMats.sunBandMat,
    sharedMats.sunFlagMat,
    sharedMats.greenBandMat,
    sharedMats.greenFlagMat,
    sharedMats.solarBandMat,
    sharedMats.solarFlagMat,
    sharedMats.jadeBandMat,
    sharedMats.jadeFlagMat,
    sharedMats.dreadBandMat,
    sharedMats.dreadFlagMat,
    sharedMats.glacierBandMat,
    sharedMats.glacierFlagMat,
    sharedMats.goldTrimMat,
    sharedMats.doorWoodMat,
    sharedMats.doorDarkMat,
    sharedMats.dirtPadMat,
    sharedMats.sandyPlotMat,
    sharedMats.fireOuterMat,
    sharedMats.fireInnerMat,
    sharedMats.smokeMat,
    sharedMats.charSmokeMat,
  ]);

  const trainingHutRes = createTrainingHutSharedResources();

  return {
    createHutVisual: (stage, team) =>
      buildHutStageVisual(
        stage,
        3,
        team,
        sharedMats,
        trainingHutRes.emblemDiscMats[team],
      ),
    createGuardTowerVisual: (team = 1) =>
      buildGuardTowerStageVisual(
        1,
        4,
        team,
        sharedMats,
        trainingHutRes.emblemDiscMats[team],
      ),
    createFirewarriorHutVisual: (team = 1) =>
      buildFirewarriorHutStageVisual(1, 5, team, sharedMats, trainingHutRes),
    createWarriorHutVisual: (team = 1) =>
      buildWarriorHutStageVisual(1, 5, team, sharedMats, trainingHutRes),
    dispose: () => {
      trainingHutRes.dispose();
      for (const tex of texturesToDispose) tex.dispose();
      for (const mat of materialsToDispose) mat.dispose();
    },
  };
}


