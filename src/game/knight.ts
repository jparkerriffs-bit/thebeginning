import * as THREE from 'three';
import {
  BLAST_GRAVITY,
  computeCombatDamage,
  ENEMY_WEAK_SCALE,
  FIREWARRIOR_FIGHT_DAMAGE,
  KNIGHT_FIGHT_DAMAGE,
  KNIGHT_MOVE_SPEED,
  PREACHER_ATTACK_COOLDOWN,
  PREACHER_FIGHT_DAMAGE,
  PREACHER_MAX_HP,
  PREACHER_MOVE_SPEED,
  PREACHER_ROLE_DESCRIPTION,
  SPY_ATTACK_COOLDOWN,
  SPY_FIGHT_DAMAGE,
  SPY_MAX_HP,
  SPY_MOVE_SPEED,
  SPY_ROLE_DESCRIPTION,
  WARRIOR_FIGHT_DAMAGE,
  FIREWARRIOR_ACTIVE_MANA_PER_MINUTE,
  FIREWARRIOR_ACTIVE_MANA_RATE,
  FIREWARRIOR_ATTACK_COOLDOWN,
  FIREWARRIOR_BLAST_BASE_RANGE,
  FIREWARRIOR_BLAST_COOLDOWN,
  FIREWARRIOR_BLAST_TOWER_COOLDOWN,
  FIREWARRIOR_BLAST_HILL_BONUS_PER_Y,
  FIREWARRIOR_BLAST_MAX_HILL_BONUS,
  FIREWARRIOR_BLAST_TOWER_BONUS,
  FIREWARRIOR_MAX_HP,
  FIREWARRIOR_MOVE_SPEED,
  FIREWARRIOR_ROLE_DESCRIPTION,
  FIREWARRIOR_STRENGTH,
  FIREWARRIOR_WEAK_SCALE,
  FOLLOWER_IDLE_MANA_PER_MINUTE,
  FOLLOWER_IDLE_MANA_RATE,
  FollowerRole,
  GUARD_AGGRO_RADIUS,
  GUARD_RING_RADIUS,
  HUT_MAX_OCCUPANTS_BY_LEVEL,
  HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL,
  HUT_SWARM_ENEMY_COUNT,
  HUT_SWARM_RADIUS,
  INITIAL_MANA,
  KNIGHT_ACTIVE_MANA_PER_MINUTE,
  KNIGHT_ACTIVE_MANA_RATE,
  KNIGHT_ATTACK_COOLDOWN,
  KNIGHT_CHOP_DURATION,
  KNIGHT_CHOPS_PER_LOG,
  KNIGHT_MAX_HP,
  KNIGHT_ROLE_DESCRIPTION,
  KNIGHT_STRENGTH,
  KNIGHT_WEAK_SCALE,
  WARRIOR_ACTIVE_MANA_PER_MINUTE,
  WARRIOR_ACTIVE_MANA_RATE,
  WARRIOR_ALARM_DURATION,
  WARRIOR_ATTACK_COOLDOWN,
  WARRIOR_BUILDING_DAMAGE_PER_HIT,
  WARRIOR_CALL_TO_ARMS_RADIUS,
  WARRIOR_MAX_HP,
  WARRIOR_MOVE_SPEED,
  WARRIOR_ROLE_DESCRIPTION,
  WARRIOR_STRENGTH,
  WARRIOR_WEAK_SCALE,
} from './constants';
import { EnemyTarget, WildmanTarget } from './general';
import {
  createGeneralSpriteAtlas,
  GeneralAnimState,
  GeneralFacingDir,
  GeneralSpriteAtlas,
  GeneralSpriteFrameCache,
  GeneralSpriteVariant,
} from './generalSprites';
import {
  GENERAL_GARRISON_ID,
  HutEntity,
  HutOccupantInfo,
  HutSystem,
  isPointOnBuildingPlan,
} from './huts';
import {
  createKnightSpriteAtlas,
  KnightAnimState,
  KnightFacingDir,
  KnightSpriteFrameCache,
} from './knightSprites';
import { WORLD_HALF, WORLD_MAX_Z, WORLD_MIN_Z } from './levelData';
import {
  createSpecialistSpriteAtlas,
  SpecialistAnimState,
  SpecialistSpriteFrameCache,
  SpecialistTeam,
} from './specialistSprites';
import { TerrainSystem } from './terrain';
import {
  createContactShadowTexture,
  createTeamSelectionGlowTexture,
  TEAM_SELECTION_RING_COLORS,
} from './textures';
import { TreeNode, WoodPileNode, WoodResourceSystem } from './trees';

export type KnightTaskType =
  | 'idle'
  | 'move'
  | 'attack_move'
  | 'patrol'
  | 'gather_wood'
  | 'chopping_tree'
  | 'deliver_to_hut'
  | 'constructing'
  | 'enter_hut'
  | 'queue_training'
  | 'guard_general'
  | 'attack_enemy'
  | 'attack_building'
  | 'attack_wildman';

export const MAX_KNIGHT_QUEUED_ACTIONS = 6;

export type QueuedKnightAction =
  | { kind: 'move_drop'; position: THREE.Vector3 }
  | { kind: 'attack_move'; position: THREE.Vector3 }
  | { kind: 'gather_tree'; treeId: string; position: THREE.Vector3 }
  | { kind: 'gather_pile'; pileId: string; position: THREE.Vector3 }
  | { kind: 'interact_hut'; hutId: string; position: THREE.Vector3 }
  | { kind: 'attack_enemy'; enemyId: string; position: THREE.Vector3 }
  | { kind: 'attack_building'; hutId: string; position: THREE.Vector3 }
  | { kind: 'attack_wildman'; wildmanId: string; position: THREE.Vector3 };

export interface KnightAirborneState {
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  worldY: number;
  pendingFallDamage: number;
  fromHostileBlast: boolean;
}

export type GhostUnitKind = 'knight' | 'warrior' | 'firewarrior' | 'preacher' | 'spy' | 'general';

export interface KnightState {
  id: string;
  label: string;
  role: FollowerRole;
  isGhost: boolean;
  ghostGeneral: boolean;
  ghostLifetime: number;
  root: THREE.Group;
  groundAnchor: THREE.Group;
  shadowMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  spriteCache: KnightSpriteFrameCache;
  specialistCache: SpecialistSpriteFrameCache;
  generalCache: GeneralSpriteFrameCache;
  selectGlowSprite: THREE.Sprite;
  selectGlowMat: THREE.SpriteMaterial;
  ghostBloomSprite?: THREE.Sprite;
  hitMesh: THREE.Mesh;
  selectRing: THREE.Mesh;
  selectRingMat: THREE.MeshBasicMaterial;
  selectPulseRing: THREE.Mesh;
  selectPulseMat: THREE.MeshBasicMaterial;
  guardRing: THREE.Mesh;
  hoverRing: THREE.Mesh;
  waypoints: THREE.Vector3[];
  patrolLoop: THREE.Vector3[];
  patrolCursor: number;
  actionQueue: QueuedKnightAction[];
  dropWoodOnArrive: boolean;
  task: KnightTaskType;
  targetTreeId: string | null;
  targetPileId: string | null;
  targetHutId: string | null;
  targetBuildingId: string | null;
  targetEnemyId: string | null;
  targetWildmanId: string | null;
  carryingWood: boolean;
  carryWoodTimer: number;
  chopCount: number;
  chopTimer: number;
  punchAnimTimer: number;
  inHutId: string | null;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  fireBlastCooldown: number;
  magicalShieldTimer: number;
  shieldMesh: THREE.Mesh;
  pendingLightningBounce: {
    timer: number;
    dirX: number;
    dirZ: number;
    horizontalSpeed: number;
    verticalSpeed: number;
    directDamage: number;
    fallDamage: number;
  } | null;
  airborne: KnightAirborneState;
  faceDirX: number;
  faceDirZ: number;
  animOffset: number;
  selectAnim: number;
  idleSeconds: number;
  attackMoveTarget: THREE.Vector3 | null;
  ambientIdleMode:
    | 'none'
    | 'chop_wood'
    | 'chat_fire'
    | 'sit_fire'
    | 'sharpen_spear'
    | 'carry_basket'
    | 'watch_sky'
    | 'alarm_shaman';
  ambientIdleTimer: number;
  ambientTargetTreeId: string | null;
  ambientFocusX: number;
  ambientFocusZ: number;
  skyWatchTimer: number;
  idleBasketMesh: THREE.Mesh;
  idleSpearGroup: THREE.Group;
  idleSpearSpark: THREE.Mesh;
  startleBounceTimer: number;
  buildSlotIndex: number;
  trainingQueueOrder: number;
  gx: number;
  gz: number;
  word: number;
  zoneLabel: string;
}

export interface SelectedKnightSnapshot {
  id: string;
  label: string;
  role: FollowerRole;
  roleDescription: string;
  task: KnightTaskType;
  moving: boolean;
  patrolling: boolean;
  guarding: boolean;
  carryingWood: boolean;
  queuedActionCount: number;
  chopCount: number;
  chopsRequired: number;
  manaRate: number;
  hp: number;
  maxHp: number;
  strength: number;
  weakScale: number;
  gx: number;
  gz: number;
  word: number;
  zoneLabel: string;
  portraitDataUrl: string;
}

export type FollowerCategory = 'all' | 'knight' | 'warrior' | 'firewarrior';

export interface RoleStatusBreakdown {
  total: number;
  selected: number;
  idle: number;
  inHut: number;
  working: number;
}

export interface TribeSnapshot {
  population: number;
  maxPopulation: number;
  knightCount: number;
  warriorCount: number;
  firewarriorCount: number;
  outdoorKnights: number;
  garrisonedKnights: number;
  idleKnights: number;
  guardingKnights: number;
  selectedCount: number;
  totalMana: number;
  totalManaRate: number;
  portraitDataUrl: string;
  selectedKnight: SelectedKnightSnapshot | null;
  breakdown: Record<FollowerCategory, RoleStatusBreakdown>;
}

export interface KnightGuardContext {
  generalPosition: THREE.Vector3;
  generalAlive: boolean;
  enemies: EnemyTarget[];
  wildmen: WildmanTarget[];
  onDamageEnemy: (enemyId: string, amount: number) => boolean;
  onPushEnemy?: (
    enemyId: string,
    dirX: number,
    dirZ: number,
    pushForce: number,
  ) => void;
  onDamageWildman: (wildmanId: string, amount: number) => boolean;
  onDamageBuilding?: (hutId: string, woodDamage: number, ignite?: boolean) => boolean;
  onFirewarriorBlast?: (
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    dummyNoDamage?: boolean,
    inTower?: boolean,
  ) => void;
  onThreeBellAlarm?: (towerId: string) => void;
  onPlayPunch?: (worldPos: THREE.Vector3) => void;
  onUnitDrowned?: (x: number, y: number, z: number) => void;
}

export interface KnightManager {
  portraitDataUrl: string;
  getClickableTargets: () => THREE.Object3D[];
  getKnightByObject: (obj: THREE.Object3D) => KnightState | null;
  getSelectedKnight: () => KnightState | null;
  getSelectedCount: () => number;
  getSelectedKnightIds: () => string[];
  selectKnight: (id: string | null, additive?: boolean) => void;
  selectKnightsByIds: (ids: string[], additive?: boolean) => number;
  selectAllOutdoorKnights: () => number;
  selectFollowersByCategory: (
    category: FollowerCategory,
    mode?: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect',
    additive?: boolean,
  ) => { count: number; deselected: boolean };
  getNextFocusPositionByCategory: (
    category: FollowerCategory,
    mode?: 'all' | 'selected' | 'idle' | 'inHut' | 'working',
  ) => THREE.Vector3 | null;
  ejectFollowerByCategory: (category: FollowerCategory) => boolean;
  killFollowersInRadius: (
    worldX: number,
    worldZ: number,
    radius: number,
  ) => number;
  setHoveredKnight: (id: string | null) => void;
  /** Ids of followers currently kneeling in monument worship (sprite squash pose). */
  setWorshipKneelIds: (ids: Iterable<string>) => void;
  spawnKnightAt: (
    x: number,
    z: number,
    enterHutId?: string | null,
    role?: FollowerRole,
  ) => KnightState;
  spawnGhostUnitsAt: (
    x: number,
    z: number,
    kind: GhostUnitKind,
    count: number,
    generalVariant?: GeneralSpriteVariant,
    autoSelect?: boolean,
  ) => KnightState[];
  promoteTrainedUnit: (
    unitId: string,
    role: 'warrior' | 'firewarrior',
    doorPos: THREE.Vector3,
  ) => KnightState | null;
  spawnInitialPairAt: (spawnX: number, spawnZ: number) => void;
  spawnCustomPositions: (positions: ReadonlyArray<{ x: number; z: number }>) => void;
  commandMoveSelectedTo: (
    targetPoint: THREE.Vector3,
    queue?: boolean,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandAttackMoveSelectedTo: (
    targetPoint: THREE.Vector3,
    queue?: boolean,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandGatherTree: (knightId: string, tree: TreeNode) => boolean;
  commandGatherPile: (knightId: string, pile: WoodPileNode) => boolean;
  commandInteractHut: (knightId: string, hut: HutEntity) => boolean;
  commandSelectedGatherTree: (
    tree: TreeNode,
    queue?: boolean,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandSelectedGatherPile: (
    pile: WoodPileNode,
    queue?: boolean,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandSelectedInteractHut: (
    hut: HutEntity,
    skipBusyBuilders?: boolean,
    queue?: boolean,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandSelectedAttackEnemy: (
    enemyId: string,
    queue?: boolean,
    targetPosition?: THREE.Vector3,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandSelectedAttackBuilding: (
    hutId: string,
    queue?: boolean,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandSelectedAttackWildman: (
    wildmanId: string,
    queue?: boolean,
    targetPosition?: THREE.Vector3,
    onNotice?: (message: string) => void,
  ) => boolean;
  commandSelectedGuardGeneral: () => number;
  triggerCallToArms: (enemies: EnemyTarget[]) => {
    activated: boolean;
    ralliedCount: number;
  };
  stopAllGuarding: () => number;
  getGuardingCount: () => number;
  getTargetedTreeIds: () => Set<string>;
  assignIdleKnightToBuild: (
    hut: HutEntity,
    skipBusyBuilders?: boolean,
  ) => boolean;
  toggleSelectedCirclePatrol: () => boolean;
  selectOccupantInHut: (
    hutId: string,
    specificKnightId?: string,
    selectAll?: boolean,
  ) => number;
  ejectKnightFromHut: (
    hutId: string,
    specificKnightId?: string,
    additive?: boolean,
  ) => boolean;
  ejectAllFromHut: (hutId: string) => number;
  getOccupantInfoForHut: (hutId: string) => HutOccupantInfo[];
  getQueuedTraineeCount: (hutId: string) => number;
  getKnightPortraitUrl: () => string;
  releaseKnightsFromDismantledHut: (
    ejectedIds: string[],
    doorPos: THREE.Vector3,
  ) => void;
  getOutdoorKnightsForCombat: () => Array<{
    id: string;
    role: FollowerRole;
    position: THREE.Vector3;
    hasMagicalShield: boolean;
  }>;
  getOutdoorKnightPositionById: (knightId: string) => THREE.Vector3 | null;
  launchKnightByBlast: (
    knightId: string,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    directDamage: number,
    fallDamage: number,
    isSpeedBoost: boolean,
  ) => boolean;
  scheduleKnightDelayedBounce: (
    knightId: string,
    delaySeconds: number,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    directDamage: number,
    fallDamage: number,
  ) => boolean;
  damageKnight: (
    knightId: string,
    amount: number,
    attacker?: { kind: 'enemy' | 'wildman'; id: string },
  ) => boolean;
  getTotalMana: () => number;
  notifyShamanSpellCast: (x: number, z: number) => void;
  getActiveChoppingPositions: () => Array<{ x: number; z: number }>;
  getMovingUnitPositions: () => Array<{ x: number; z: number }>;
  drainInitialMana: (maxAmount: number) => number;
  drainGeneratedMana: () => number;
  addMana: (amount: number) => void;
  spendMana: (amount: number) => boolean;
  loseManaFraction: (fraction: number) => number;
  getTotalPopulation: () => number;
  getTribeSnapshot: () => TribeSnapshot;
  getPrimaryFocusPosition: () => THREE.Vector3;
  update: (
    delta: number,
    elapsed: number,
    camera: THREE.Camera,
    guardContext: KnightGuardContext,
    onNotice?: (message: string) => void,
  ) => void;
  dispose: () => void;
}

const _up = new THREE.Vector3(0, 1, 0);
const _quatTarget = new THREE.Quaternion();
const _camRight = new THREE.Vector3();
const _camForward = new THREE.Vector3();

const MOVE_SPEED = 5.5;
const INTERACT_DIST = 1.65;
const INITIAL_TRIBE_MANA = INITIAL_MANA;

export function createKnightManager(
  scene: THREE.Scene,
  terrain: TerrainSystem,
  woodSystem: WoodResourceSystem,
  hutSystem: HutSystem,
  visualTeam: SpecialistTeam = 1,
  onGhostDeath?: () => void,
): KnightManager {
  const knightAtlas = createKnightSpriteAtlas(visualTeam);
  const warriorAtlas = createSpecialistSpriteAtlas('warrior', visualTeam);
  const firewarriorAtlas = createSpecialistSpriteAtlas('firewarrior', visualTeam);
  const usesFullTeam1BraveSheet = (k: KnightState) =>
    (visualTeam === 1 || visualTeam === 3 || visualTeam === 4) &&
    k.role === 'knight' &&
    !k.ghostGeneral;
  const getAnimationFrameCount = (
    k: KnightState,
    state: KnightAnimState,
    fallbackCount: number,
  ) =>
    usesFullTeam1BraveSheet(k)
      ? Math.max(1, knightAtlas.getFrameCount(state, 0))
      : fallbackCount;
  const getAnimationFrame = (
    k: KnightState,
    state: KnightAnimState,
    frame: number,
    fallbackCount: number,
  ) =>
    usesFullTeam1BraveSheet(k) || k.ghostGeneral
      ? frame
      : frame % getAnimationFrameCount(k, state, fallbackCount);
  const shadowTex = createContactShadowTexture();
  const team1GlowTex = createTeamSelectionGlowTexture(visualTeam);

  const sharedSpriteMat = new THREE.SpriteMaterial({
    map: knightAtlas.texture,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: true,
  });
  const warriorSpriteMat = new THREE.SpriteMaterial({
    map: warriorAtlas.texture,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: true,
  });
  const firewarriorSpriteMat = new THREE.SpriteMaterial({
    map: firewarriorAtlas.texture,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: true,
  });

  // Soft radial white bloom aura texture & material shared by all Ghost Army spectral units
  const ghostBloomTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    if (gctx) {
      const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.28, 'rgba(242, 250, 255, 0.58)');
      grad.addColorStop(0.62, 'rgba(220, 240, 255, 0.18)');
      grad.addColorStop(1.0, 'rgba(210, 235, 255, 0.0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  })();
  const ghostBloomMat = new THREE.SpriteMaterial({
    map: ghostBloomTex,
    color: new THREE.Color(1.38, 1.44, 1.56),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  // Translucent spectral materials for Ghost Army decoys (true transparent sprites of Knights, Warriors, Firewarriors, General)
  const ghostKnightSpriteMat = new THREE.SpriteMaterial({
    map: knightAtlas.texture,
    color: new THREE.Color(1.38, 1.46, 1.58),
    transparent: true,
    opacity: 0.6,
    alphaTest: 0.1,
    depthWrite: false,
    toneMapped: false,
  });
  const ghostWarriorSpriteMat = new THREE.SpriteMaterial({
    map: warriorAtlas.texture,
    color: new THREE.Color(1.38, 1.46, 1.58),
    transparent: true,
    opacity: 0.6,
    alphaTest: 0.1,
    depthWrite: false,
    toneMapped: false,
  });
  const ghostFirewarriorSpriteMat = new THREE.SpriteMaterial({
    map: firewarriorAtlas.texture,
    color: new THREE.Color(1.38, 1.46, 1.58),
    transparent: true,
    opacity: 0.6,
    alphaTest: 0.1,
    depthWrite: false,
    toneMapped: false,
  });
  let ghostGeneralAtlas: GeneralSpriteAtlas | null = null;
  let ghostGeneralVariantLoaded: GeneralSpriteVariant | null = null;
  let ghostGeneralSpriteMat: THREE.SpriteMaterial | null = null;
  const ensureGhostGeneralAtlas = (
    variant: GeneralSpriteVariant,
  ): { atlas: GeneralSpriteAtlas; mat: THREE.SpriteMaterial } => {
    if (ghostGeneralAtlas && ghostGeneralSpriteMat && ghostGeneralVariantLoaded === variant) {
      return { atlas: ghostGeneralAtlas, mat: ghostGeneralSpriteMat };
    }
    if (ghostGeneralAtlas) ghostGeneralAtlas.dispose();
    if (ghostGeneralSpriteMat) ghostGeneralSpriteMat.dispose();
    ghostGeneralVariantLoaded = variant;
    ghostGeneralAtlas = createGeneralSpriteAtlas(variant, 'geometry');
    ghostGeneralSpriteMat = new THREE.SpriteMaterial({
      map: ghostGeneralAtlas.texture,
      color: new THREE.Color(1.42, 1.5, 1.62),
      transparent: true,
      opacity: 0.62,
      alphaTest: 0.1,
      depthWrite: false,
      toneMapped: false,
    });
    return { atlas: ghostGeneralAtlas, mat: ghostGeneralSpriteMat };
  };

  const getRoleMaxHp = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_MAX_HP
    : role === 'firewarrior' ? FIREWARRIOR_MAX_HP
    : role === 'preacher' ? PREACHER_MAX_HP
    : role === 'spy' ? SPY_MAX_HP
    : KNIGHT_MAX_HP;
  // Original combat uses FIGHT_DAMAGE per role (constant.dat). We expose it as strength.
  const getRoleFightDamage = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_FIGHT_DAMAGE
    : role === 'firewarrior' ? FIREWARRIOR_FIGHT_DAMAGE
    : role === 'preacher' ? PREACHER_FIGHT_DAMAGE
    : role === 'spy' ? SPY_FIGHT_DAMAGE
    : KNIGHT_FIGHT_DAMAGE;
  const getRoleStrength = (role: FollowerRole): number => getRoleFightDamage(role);
  const getRoleWeakScale = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_WEAK_SCALE
    : role === 'firewarrior' ? FIREWARRIOR_WEAK_SCALE
    : 2;
  const getRoleMoveSpeed = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_MOVE_SPEED
    : role === 'firewarrior' ? FIREWARRIOR_MOVE_SPEED
    : role === 'preacher' ? PREACHER_MOVE_SPEED
    : role === 'spy' ? SPY_MOVE_SPEED
    : KNIGHT_MOVE_SPEED;
  const getRoleAttackCooldown = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_ATTACK_COOLDOWN
    : role === 'firewarrior' ? FIREWARRIOR_ATTACK_COOLDOWN
    : role === 'preacher' ? PREACHER_ATTACK_COOLDOWN
    : role === 'spy' ? SPY_ATTACK_COOLDOWN
    : KNIGHT_ATTACK_COOLDOWN;
  const getRoleActiveManaRate = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_ACTIVE_MANA_RATE
    : role === 'firewarrior' ? FIREWARRIOR_ACTIVE_MANA_RATE
    : role === 'preacher' || role === 'spy' ? WARRIOR_ACTIVE_MANA_RATE
    : KNIGHT_ACTIVE_MANA_RATE;
  const getRoleActiveManaPerMinute = (role: FollowerRole): number =>
    role === 'warrior' ? WARRIOR_ACTIVE_MANA_PER_MINUTE
    : role === 'firewarrior' ? FIREWARRIOR_ACTIVE_MANA_PER_MINUTE
    : role === 'preacher' || role === 'spy' ? WARRIOR_ACTIVE_MANA_PER_MINUTE
    : KNIGHT_ACTIVE_MANA_PER_MINUTE;
  const getRolePortraitUrl = (role: FollowerRole): string =>
    role === 'warrior' ? warriorAtlas.portraitUrl
    : role === 'firewarrior' ? firewarriorAtlas.portraitUrl
    : knightAtlas.portraitUrl;
  const getRoleDescription = (role: FollowerRole): string =>
    role === 'warrior' ? WARRIOR_ROLE_DESCRIPTION
    : role === 'firewarrior' ? FIREWARRIOR_ROLE_DESCRIPTION
    : role === 'preacher' ? PREACHER_ROLE_DESCRIPTION
    : role === 'spy' ? SPY_ROLE_DESCRIPTION
    : KNIGHT_ROLE_DESCRIPTION;
  const getFirewarriorBlastRange = (
    worldY: number,
    inTower: boolean,
  ): number => {
    const hillBonus = THREE.MathUtils.clamp(
      Math.max(0, worldY - 2.2) * FIREWARRIOR_BLAST_HILL_BONUS_PER_Y,
      0,
      FIREWARRIOR_BLAST_MAX_HILL_BONUS,
    );
    return (
      FIREWARRIOR_BLAST_BASE_RANGE +
      hillBonus +
      (inTower ? FIREWARRIOR_BLAST_TOWER_BONUS : 0)
    );
  };

  const hitGeo = new THREE.CylinderGeometry(0.75, 0.75, 2.1, 10);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const shadowGeo = new THREE.PlaneGeometry(1.65, 1.35);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const selectRingGeo = new THREE.RingGeometry(0.68, 0.86, 36);
  selectRingGeo.rotateX(-Math.PI / 2);
  const selectPulseGeo = new THREE.RingGeometry(0.86, 1.08, 36);
  selectPulseGeo.rotateX(-Math.PI / 2);
  const guardRingGeo = new THREE.RingGeometry(0.5, 0.62, 24);
  guardRingGeo.rotateX(-Math.PI / 2);
  const guardRingMat = new THREE.MeshBasicMaterial({
    color: 0x52d6ff,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const hoverRingGeo = new THREE.RingGeometry(0.88, 0.96, 36);
  hoverRingGeo.rotateX(-Math.PI / 2);
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: TEAM_SELECTION_RING_COLORS[visualTeam].hover,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shieldGeo = new THREE.SphereGeometry(0.95, 16, 12);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x7ef0ff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Move order visual beacon
  const markerGroup = new THREE.Group();
  markerGroup.visible = false;
  scene.add(markerGroup);

  const pulseRingGeo = new THREE.RingGeometry(0.32, 0.44, 28);
  pulseRingGeo.rotateX(-Math.PI / 2);
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: 0xf6c959,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
  pulseRing.position.y = 0.07;
  markerGroup.add(pulseRing);

  const centerDiamondGeo = new THREE.RingGeometry(0.08, 0.19, 4);
  centerDiamondGeo.rotateX(-Math.PI / 2);
  const centerDiamondMat = new THREE.MeshBasicMaterial({
    color: 0xfff0be,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const centerDiamond = new THREE.Mesh(centerDiamondGeo, centerDiamondMat);
  centerDiamond.position.y = 0.08;
  markerGroup.add(centerDiamond);

  // Terrain-hugging path line for the primary selected Knight
  const maxPathPoints = 180;
  const pathBuffer = new Float32Array(maxPathPoints * 3);
  const pathGeo = new THREE.BufferGeometry();
  pathGeo.setAttribute('position', new THREE.BufferAttribute(pathBuffer, 3));
  pathGeo.setDrawRange(0, 0);
  const pathMat = new THREE.LineBasicMaterial({
    color: 0xf5cf6b,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const pathLine = new THREE.Line(pathGeo, pathMat);
  pathLine.frustumCulled = false;
  scene.add(pathLine);

  const knights = new Map<string, KnightState>();
  const selectedIds = new Set<string>();
  const worshipKneelIds = new Set<string>();
  let primarySelectedId: string | null = null;
  let hoveredId: string | null = null;
  let nextKnightNum = 1;
  let totalMana = INITIAL_TRIBE_MANA;
  let generatedManaBuffer = 0;
  let markerTimer = 0;
  let lastPlanBlockedNoticeElapsed = -10;

  const isAnyPersonOnPlan = (
    hut: HutEntity,
    guardContext: KnightGuardContext,
  ): boolean => {
    if (
      guardContext.generalAlive &&
      isPointOnBuildingPlan(
        hut,
        guardContext.generalPosition.x,
        guardContext.generalPosition.z,
      )
    ) {
      return true;
    }
    for (const other of knights.values()) {
      if (other.inHutId !== null) continue;
      if (
        isPointOnBuildingPlan(
          hut,
          other.root.position.x,
          other.root.position.z,
        )
      ) {
        return true;
      }
    }
    for (const enemy of guardContext.enemies) {
      if (!enemy.alive) continue;
      if (isPointOnBuildingPlan(hut, enemy.position.x, enemy.position.z)) {
        return true;
      }
    }
    for (const wildman of guardContext.wildmen) {
      if (isPointOnBuildingPlan(hut, wildman.position.x, wildman.position.z)) {
        return true;
      }
    }
    return false;
  };

  const setKnightFacingToward = (
    k: KnightState,
    dx: number,
    dz: number,
    dt = 0,
  ) => {
    const len = Math.hypot(dx, dz);
    if (len > 0.02) {
      const targetX = dx / len;
      const targetZ = dz / len;
      if (k.carryingWood && dt > 0) {
        const currentAngle = Math.atan2(k.faceDirZ, k.faceDirX);
        const targetAngle = Math.atan2(targetZ, targetX);
        const angleDelta = Math.atan2(
          Math.sin(targetAngle - currentAngle),
          Math.cos(targetAngle - currentAngle),
        );
        const maxTurn = 7.5 * dt;
        const nextAngle =
          currentAngle + THREE.MathUtils.clamp(angleDelta, -maxTurn, maxTurn);
        k.faceDirX = Math.cos(nextAngle);
        k.faceDirZ = Math.sin(nextAngle);
      } else {
        k.faceDirX = targetX;
        k.faceDirZ = targetZ;
      }
    }
  };

  const applyKnightPose = (
    k: KnightState,
    state: KnightAnimState,
    frameIndex: number,
  ) => {
    const rightDot = k.faceDirX * _camRight.x + k.faceDirZ * _camRight.z;
    const frontDot = k.faceDirX * -_camForward.x + k.faceDirZ * -_camForward.z;
    const angle = Math.atan2(Math.abs(rightDot), frontDot);
    const dir = Math.min(
      4,
      Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
    ) as KnightFacingDir;
    const flipX = dir > 0 && dir < 4 && rightDot < 0;
    if (k.ghostGeneral && ghostGeneralAtlas) {
      const genState: GeneralAnimState =
        state === 'airborne'
          ? 'airborne'
          : state === 'attack' || state === 'work'
            ? 'attack'
            : state === 'walk' || state === 'carry_walk'
              ? 'walk'
              : 'idle';
      const fCount = Math.max(1, ghostGeneralAtlas.getFrameCount(genState, dir as GeneralFacingDir));
      const safeFrame = ((frameIndex % fCount) + fCount) % fCount;
      ghostGeneralAtlas.applyFrameToGeometry(
        k.spriteGeo,
        k.generalCache,
        genState,
        dir as GeneralFacingDir,
        safeFrame,
        flipX,
      );
      return;
    }
    if (k.role === 'warrior' || k.role === 'firewarrior') {
      const atlas = k.role === 'warrior' ? warriorAtlas : firewarriorAtlas;
      const specState: SpecialistAnimState =
        state === 'airborne'
          ? 'airborne'
          : state === 'attack' || state === 'work'
            ? 'attack'
            : state === 'walk' || state === 'carry_walk'
              ? 'walk'
              : 'stand';
      atlas.applyFrameToGeometry(
        k.spriteGeo,
        k.specialistCache,
        specState,
        frameIndex,
        flipX,
        dir,
      );
      return;
    }
    knightAtlas.applyFrameToGeometry(
      k.spriteGeo,
      k.spriteCache,
      state,
      dir,
      frameIndex,
      flipX,
    );
  };

  const syncSample = (k: KnightState) => {
    const sample = terrain.sampleHeight(k.root.position.x, k.root.position.z);
    if (sample) {
      k.root.position.y = sample.y;
      k.gx = sample.gx;
      k.gz = sample.gz;
      k.word = sample.word;
      k.zoneLabel = sample.zoneLabel;
      _quatTarget.setFromUnitVectors(_up, sample.normal);
      k.groundAnchor.quaternion.copy(_quatTarget);
    }
  };

  const showGroundBeacon = (point: THREE.Vector3) => {
    const s = terrain.sampleHeight(point.x, point.z);
    markerGroup.position.set(point.x, s ? s.y : point.y, point.z);
    if (s) {
      _quatTarget.setFromUnitVectors(_up, s.normal);
      markerGroup.quaternion.copy(_quatTarget);
    } else {
      markerGroup.quaternion.identity();
    }
    markerGroup.visible = true;
    markerTimer = 0.001;
  };

  const rebuildSelectedPathLine = () => {
    const k = primarySelectedId ? knights.get(primarySelectedId) : null;
    if (!k || k.inHutId) {
      pathGeo.setDrawRange(0, 0);
      return;
    }

    const posAttr = pathGeo.attributes.position as THREE.BufferAttribute;

    if (k.task === 'patrol' && k.patrolLoop.length > 2) {
      let count = 0;
      for (let i = 0; i <= k.patrolLoop.length && count < maxPathPoints; i++) {
        const pt = k.patrolLoop[i % k.patrolLoop.length];
        const s = terrain.sampleHeight(pt.x, pt.z);
        posAttr.setXYZ(count++, pt.x, (s ? s.y : k.root.position.y) + 0.09, pt.z);
      }
      posAttr.needsUpdate = true;
      pathGeo.setDrawRange(0, count);
      return;
    }

    if (k.waypoints.length === 0 && k.actionQueue.length === 0) {
      pathGeo.setDrawRange(0, 0);
      return;
    }

    let count = 0;
    let prevX = k.root.position.x;
    let prevZ = k.root.position.z;
    const pushPoint = (x: number, z: number) => {
      if (count >= maxPathPoints) return;
      const s = terrain.sampleHeight(x, z);
      posAttr.setXYZ(count++, x, (s ? s.y : k.root.position.y) + 0.09, z);
    };
    const pushSegmentTo = (tx: number, tz: number) => {
      const segDist = Math.hypot(tx - prevX, tz - prevZ);
      const steps = Math.max(1, Math.min(20, Math.ceil(segDist / 0.65)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        pushPoint(
          THREE.MathUtils.lerp(prevX, tx, t),
          THREE.MathUtils.lerp(prevZ, tz, t),
        );
      }
      prevX = tx;
      prevZ = tz;
    };
    pushPoint(prevX, prevZ);

    for (const wp of k.waypoints) {
      pushSegmentTo(wp.x, wp.z);
    }
    for (const act of k.actionQueue) {
      pushSegmentTo(act.position.x, act.position.z);
    }
    posAttr.needsUpdate = true;
    pathGeo.setDrawRange(0, count);
  };

  const removeFromSelection = (id: string) => {
    selectedIds.delete(id);
    if (primarySelectedId === id) {
      const next = selectedIds.values().next();
      primarySelectedId = next.done ? null : next.value;
    }
    rebuildSelectedPathLine();
  };

  const lastTowerAlarmChimeAt = new Map<string, number>();

  const spawnKnightAt = (
    x: number,
    z: number,
    enterHutId: string | null = null,
    role: FollowerRole = 'knight',
  ): KnightState => {
    const num = nextKnightNum++;
    const id = `knight_${num}`;
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    scene.add(root);

    const specAtlas =
      role === 'warrior'
        ? warriorAtlas
        : role === 'firewarrior'
          ? firewarriorAtlas
          : null;
    const spriteGeo = specAtlas
      ? specAtlas.createSpriteGeometry()
      : knightAtlas.createSpriteGeometry();
    const spriteMat =
      role === 'warrior'
        ? warriorSpriteMat
        : role === 'firewarrior'
          ? firewarriorSpriteMat
          : sharedSpriteMat;
    const sprite = new THREE.Sprite(spriteMat);
    sprite.geometry = spriteGeo;
    sprite.center.set(
      0.5,
      specAtlas ? specAtlas.spriteCenterY : knightAtlas.spriteCenterY,
    );
    const sc = specAtlas ? specAtlas.spriteScale : knightAtlas.spriteScale;
    sprite.scale.set(sc, sc, 1);
    sprite.position.set(0, 0.02, 0);
    sprite.renderOrder = 3;
    sprite.userData = { kind: 'knight', id };
    root.add(sprite);

    const selectGlowMat = new THREE.SpriteMaterial({
      map: team1GlowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const selectGlowSprite = new THREE.Sprite(selectGlowMat);
    selectGlowSprite.scale.set(2.55, 2.75, 1);
    selectGlowSprite.position.set(0, 1.08, 0);
    selectGlowSprite.renderOrder = 2;
    selectGlowSprite.visible = false;
    root.add(selectGlowSprite);

    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, 1.05, 0);
    hitMesh.userData = { kind: 'knight', id };
    root.add(hitMesh);

    const groundAnchor = new THREE.Group();
    root.add(groundAnchor);

    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.04;
    groundAnchor.add(shadowMesh);

    const selectRingMat = new THREE.MeshBasicMaterial({
      color: TEAM_SELECTION_RING_COLORS[visualTeam].ring,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
    selectRing.position.y = 0.06;
    selectRing.scale.setScalar(0.001);
    selectRing.visible = false;
    groundAnchor.add(selectRing);

    const selectPulseMat = new THREE.MeshBasicMaterial({
      color: TEAM_SELECTION_RING_COLORS[visualTeam].pulse,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const selectPulseRing = new THREE.Mesh(selectPulseGeo, selectPulseMat);
    selectPulseRing.position.y = 0.058;
    selectPulseRing.scale.setScalar(0.001);
    selectPulseRing.visible = false;
    groundAnchor.add(selectPulseRing);

    const guardRing = new THREE.Mesh(guardRingGeo, guardRingMat);
    guardRing.position.y = 0.055;
    guardRing.visible = false;
    groundAnchor.add(guardRing);

    const hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    hoverRing.position.y = 0.06;
    hoverRing.visible = false;
    groundAnchor.add(hoverRing);

    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.y = 1.05;
    shieldMesh.visible = false;
    shieldMesh.renderOrder = 5;
    root.add(shieldMesh);

    // Lightweight idle-activity props (woven basket + wooden spear w/ whetstone glint)
    const idleBasketMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.13, 0.24, 7),
      new THREE.MeshStandardMaterial({ color: 0xb7884a, roughness: 0.9, flatShading: true }),
    );
    idleBasketMesh.position.set(0.24, 0.84, 0.18);
    idleBasketMesh.visible = false;
    root.add(idleBasketMesh);

    const idleSpearGroup = new THREE.Group();
    idleSpearGroup.position.set(0.12, 0.56, 0.28);
    idleSpearGroup.rotation.z = -0.58;
    const spearShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 1.05, 5),
      new THREE.MeshStandardMaterial({ color: 0x7b522c, roughness: 0.88 }),
    );
    idleSpearGroup.add(spearShaft);
    const spearTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.2, 4),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }),
    );
    spearTip.position.y = 0.6;
    idleSpearGroup.add(spearTip);
    const idleSpearSpark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.065, 0),
      new THREE.MeshBasicMaterial({ color: 0xfff3a8, transparent: true, opacity: 0.92 }),
    );
    idleSpearSpark.position.y = 0.56;
    idleSpearSpark.visible = false;
    idleSpearGroup.add(idleSpearSpark);
    idleSpearGroup.visible = false;
    root.add(idleSpearGroup);

    const spriteCache: KnightSpriteFrameCache = {
      lastSlot: -1,
      lastFlip: false,
    };
    const specialistCache: SpecialistSpriteFrameCache = {
      lastSlot: -1,
      lastFlip: false,
    };
    const roleMaxHp = getRoleMaxHp(role);
    const roleName =
      role === 'warrior'
        ? 'Warrior'
        : role === 'firewarrior'
          ? 'Firewarrior'
          : 'Brave';

    const state: KnightState = {
      id,
      label: `${roleName} #${num}`,
      role,
      isGhost: false,
      ghostGeneral: false,
      ghostLifetime: 0,
      root,
      groundAnchor,
      shadowMesh,
      sprite,
      spriteGeo,
      spriteCache,
      specialistCache,
      generalCache: { lastSlot: -1, lastFlip: false },
      selectGlowSprite,
      selectGlowMat,
      hitMesh,
      selectRing,
      selectRingMat,
      selectPulseRing,
      selectPulseMat,
      guardRing,
      hoverRing,
      waypoints: [],
      patrolLoop: [],
      patrolCursor: 0,
      actionQueue: [],
      dropWoodOnArrive: false,
      task: 'idle',
      targetTreeId: null,
      targetPileId: null,
      targetHutId: null,
      targetBuildingId: null,
      targetEnemyId: null,
      targetWildmanId: null,
      carryingWood: false,
      carryWoodTimer: 0,
      chopCount: 0,
      chopTimer: 0,
      punchAnimTimer: 0,
      inHutId: null,
      hp: roleMaxHp,
      maxHp: roleMaxHp,
      attackCooldown: 0,
      fireBlastCooldown: 0,
      magicalShieldTimer: 0,
      shieldMesh,
      pendingLightningBounce: null,
      airborne: {
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        worldY: 0,
        pendingFallDamage: 0,
        fromHostileBlast: false,
      },
      faceDirX: num % 2 === 1 ? 0.3 : -0.3,
      faceDirZ: 0.95,
      animOffset: (num * 1.37) % 10,
      selectAnim: 0,
      idleSeconds: 0,
      attackMoveTarget: null,
      ambientIdleMode: 'none',
      ambientIdleTimer: 1.5 + (num % 4) * 0.9,
      ambientTargetTreeId: null,
      ambientFocusX: x,
      ambientFocusZ: z,
      skyWatchTimer: 0,
      idleBasketMesh,
      idleSpearGroup,
      idleSpearSpark,
      startleBounceTimer: 0,
      buildSlotIndex: num % 6,
      trainingQueueOrder: 0,
      gx: 128,
      gz: 128,
      word: 240,
      zoneLabel: 'Plane 6 (SE)',
    };

    syncSample(state);
    if (specAtlas) {
      specAtlas.applyFrameToGeometry(
        state.spriteGeo,
        state.specialistCache,
        'stand',
        0,
        false,
      );
    } else {
      knightAtlas.applyFrameToGeometry(
        state.spriteGeo,
        state.spriteCache,
        'stand',
        0,
        0,
        false,
      );
    }

    if (enterHutId && hutSystem.addOccupant(enterHutId, id)) {
      state.inHutId = enterHutId;
      state.root.visible = false;
      const enteredHut = hutSystem.getHutById(enterHutId);
      if (enteredHut?.kind === 'guard_tower') {
        hutSystem.setGuardTowerGarrisonRole(enterHutId, role);
      }
    }

    knights.set(id, state);
    return state;
  };

  const spawnGhostUnitsAt = (
    x: number,
    z: number,
    kind: GhostUnitKind,
    count: number,
    generalVariant: GeneralSpriteVariant = 'black_wizard',
    autoSelect = true,
  ): KnightState[] => {
    const spawned: KnightState[] = [];
    const total = Math.max(1, count);
    for (let i = 0; i < total; i++) {
      const ringRadius = total === 1 ? 0 : 1.7 + (i >= 4 ? 0.65 : 0);
      const ang = (i / total) * Math.PI * 2;
      const sx = x + Math.cos(ang) * ringRadius;
      const sz = z + Math.sin(ang) * ringRadius;
      const sample = terrain.sampleHeight(sx, sz);
      const spawnX = sample && sample.walkable ? sx : x;
      const spawnZ = sample && sample.walkable ? sz : z;

      const role: FollowerRole =
        kind === 'warrior'
          ? 'warrior'
          : kind === 'firewarrior'
            ? 'firewarrior'
            : 'knight';
      const k = spawnKnightAt(spawnX, spawnZ, null, role);
      k.isGhost = true;
      k.ghostGeneral = kind === 'general';
      k.ghostLifetime = 45.0;
      // Weaker than real units (~2 Firewarrior hits so ghosts can push through enemy defense)
      k.maxHp = 4.2;
      k.hp = 4.2;

      if (kind === 'general') {
        const { atlas, mat } = ensureGhostGeneralAtlas(generalVariant);
        k.spriteGeo.dispose();
        k.spriteGeo = atlas.createSpriteGeometry();
        k.sprite.geometry = k.spriteGeo;
        k.sprite.material = mat;
        k.sprite.center.set(0.5, atlas.spriteCenterY);
        k.sprite.scale.set(atlas.spriteScale, atlas.spriteScale, 1);
        k.generalCache = { lastSlot: -1, lastFlip: false };
        atlas.applyFrameToGeometry(k.spriteGeo, k.generalCache, 'idle', 0, 0, false);
        k.label = 'Ghost Shaman';
      } else if (kind === 'warrior') {
        k.sprite.material = ghostWarriorSpriteMat;
        k.label = 'Ghost Warrior';
      } else if (kind === 'firewarrior') {
        k.sprite.material = ghostFirewarriorSpriteMat;
        k.label = 'Ghost Firewarrior';
      } else {
        k.sprite.material = ghostKnightSpriteMat;
        k.label = 'Ghost Brave';
      }
      k.shadowMesh.visible = false;
      const bloomSprite = new THREE.Sprite(ghostBloomMat);
      const isGenGhost = kind === 'general';
      bloomSprite.position.set(0, isGenGhost ? 1.25 : 1.0, 0);
      bloomSprite.scale.set(
        isGenGhost ? 2.35 : 1.85,
        isGenGhost ? 2.75 : 2.2,
        1,
      );
      bloomSprite.renderOrder = 2;
      k.root.add(bloomSprite);
      k.ghostBloomSprite = bloomSprite;
      spawned.push(k);
    }

    if (autoSelect && spawned.length > 0) {
      selectedIds.clear();
      for (const g of spawned) {
        selectedIds.add(g.id);
        primarySelectedId = g.id;
      }
      rebuildSelectedPathLine();
    }
    return spawned;
  };

  const placeUnitNearDoor = (
    k: KnightState,
    doorPos: THREE.Vector3,
    offsetX: number,
    offsetZ: number,
  ) => {
    const px = doorPos.x + offsetX;
    const pz = doorPos.z + offsetZ;
    const s = terrain.sampleHeight(px, pz);
    if (s && s.walkable) {
      k.root.position.set(px, s.y, pz);
    } else {
      k.root.position.set(doorPos.x, doorPos.y, doorPos.z);
    }
    k.sprite.position.y = 0.02;
    k.shadowMesh.visible = !k.isGhost;
    syncSample(k);
  };

  const promoteTrainedUnit = (
    unitId: string,
    role: 'warrior' | 'firewarrior',
    doorPos: THREE.Vector3,
  ): KnightState | null => {
    const k = knights.get(unitId);
    if (!k) return null;

    const atlas = role === 'warrior' ? warriorAtlas : firewarriorAtlas;
    const mat = role === 'warrior' ? warriorSpriteMat : firewarriorSpriteMat;

    k.spriteGeo.dispose();
    const newGeo = atlas.createSpriteGeometry();
    k.spriteGeo = newGeo;
    k.sprite.geometry = newGeo;
    k.sprite.material = mat;
    k.sprite.center.set(0.5, atlas.spriteCenterY);
    k.sprite.scale.set(atlas.spriteScale, atlas.spriteScale, 1);
    k.specialistCache.lastSlot = -1;
    k.specialistCache.lastFlip = false;
    atlas.applyFrameToGeometry(k.spriteGeo, k.specialistCache, 'stand', 0, false);
    k.role = role;
    const suffix = k.id.replace('knight_', '');
    k.label =
      role === 'warrior' ? `Warrior #${suffix}` : `Firewarrior #${suffix}`;
    k.maxHp = getRoleMaxHp(role);
    k.hp = k.maxHp;
    k.carryingWood = false;
    k.carryWoodTimer = 0;
    k.chopCount = 0;
    k.chopTimer = 0;
    k.trainingQueueOrder = 0;
    k.inHutId = null;
    k.root.visible = true;
    const spread = (Math.random() - 0.5) * 1.8;
    placeUnitNearDoor(k, doorPos, spread, 0.9);
    k.task = 'idle';
    k.waypoints = [];
    k.patrolLoop = [];
    k.actionQueue = [];
    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.dropWoodOnArrive = false;
    k.targetHutId = null;
    k.targetBuildingId = null;
    k.targetTreeId = null;
    k.targetPileId = null;
    k.targetEnemyId = null;
    k.targetWildmanId = null;
    return k;
  };

  const disposeKnightEntity = (k: KnightState) => {
    scene.remove(k.root);
    k.spriteGeo.dispose();
    k.selectGlowMat.dispose();
    k.selectRingMat.dispose();
    k.selectPulseMat.dispose();
  };

  const destroyKnight = (k: KnightState, notifyGhostDeath = true) => {
    if (k.inHutId) {
      const hut = hutSystem.getHutById(k.inHutId);
      hutSystem.removeOccupant(k.inHutId, k.id);
      if (hut && hut.kind === 'guard_tower' && hut.occupantIds.length === 0) {
        hutSystem.setGuardTowerGarrisonRole(k.inHutId, null);
        hutSystem.setGuardTowerAlarm(k.inHutId, false, 0);
      }
      k.inHutId = null;
    }
    if (k.isGhost && notifyGhostDeath) onGhostDeath?.();
    if (hoveredId === k.id) hoveredId = null;
    removeFromSelection(k.id);
    disposeKnightEntity(k);
    knights.delete(k.id);
  };

  const updateKnightSelectionRing = (
    k: KnightState,
    isSelected: boolean,
    isActive: boolean,
    dt: number,
    elapsed: number,
  ) => {
    k.selectAnim = THREE.MathUtils.damp(k.selectAnim, isSelected ? 1 : 0, 14, dt);
    if (k.selectAnim > 0.01) {
      k.selectRing.visible = true;
      k.selectPulseRing.visible = true;
      k.selectGlowSprite.visible = true;
      const phase = elapsed * (isActive ? 6.2 : 3.2) + k.animOffset;
      const wave = 0.5 + 0.5 * Math.sin(phase);
      const scaleBreath = isSelected
        ? 1 + Math.sin(phase) * (isActive ? 0.06 : 0.03)
        : 1;
      const ringOpacity = isActive
        ? 0.52 + 0.44 * wave
        : 0.72 + 0.24 * wave;
      k.selectRing.scale.setScalar(k.selectAnim * scaleBreath);
      k.selectRingMat.opacity = ringOpacity * k.selectAnim;

      const pulseT = ((elapsed * (isActive ? 1.55 : 0.78) + k.animOffset * 0.27) % 1 + 1) % 1;
      const pulseScale = k.selectAnim * (0.92 + pulseT * (isActive ? 0.42 : 0.24));
      k.selectPulseRing.scale.setScalar(pulseScale);
      k.selectPulseMat.opacity =
        (1 - pulseT) * (isActive ? 0.62 : 0.34) * k.selectAnim;

      // Glowing Team 1 Black aura around the Knight sprite
      const glowBreath = 1 + Math.sin(phase) * (isActive ? 0.075 : 0.045);
      k.selectGlowSprite.position.y = k.sprite.position.y + 1.06;
      k.selectGlowSprite.scale.set(
        2.55 * k.selectAnim * glowBreath,
        2.75 * k.selectAnim * glowBreath,
        1,
      );
      k.selectGlowMat.opacity = (0.78 + 0.18 * wave) * k.selectAnim;
    } else {
      k.selectRing.visible = false;
      k.selectPulseRing.visible = false;
      k.selectGlowSprite.visible = false;
      k.selectGlowMat.opacity = 0;
    }
  };

  const clearAllKnights = () => {
    for (const k of knights.values()) {
      disposeKnightEntity(k);
    }
    knights.clear();
    selectedIds.clear();
    primarySelectedId = null;
    hoveredId = null;
    nextKnightNum = 1;
    nextTrainingQueueOrder = 1;
    totalMana = INITIAL_TRIBE_MANA;
    generatedManaBuffer = 0;
    lastTowerAlarmChimeAt.clear();
    categoryFocusCursors.clear();
    pathGeo.setDrawRange(0, 0);
  };

  const spawnInitialPairAt = (spawnX: number, spawnZ: number) => {
    clearAllKnights();
    // Spawn two Knights flanking the General Spawn Point on Plane 6 (SE)
    spawnKnightAt(spawnX - 2.6, spawnZ + 3.7);
    spawnKnightAt(spawnX + 2.6, spawnZ + 3.7);
  };

  const spawnCustomPositions = (
    positions: ReadonlyArray<{ x: number; z: number }>,
  ) => {
    clearAllKnights();
    for (const pos of positions) {
      spawnKnightAt(pos.x, pos.z);
    }
  };

  const routeKnightTo = (k: KnightState, targetPoint: THREE.Vector3): boolean => {
    const path = terrain.buildPath(k.root.position, targetPoint);
    if (path.length === 0) return false;
    k.waypoints = path;
    return true;
  };

  const hutNeedsWoodDelivery = (
    hut: HutEntity | null | undefined,
    explicitTarget: boolean,
  ): hut is HutEntity => {
    if (!hut || hut.team !== 1) return false;
    if (hut.stage === 0) {
      return hut.woodDelivered < hut.woodRequired;
    }
    if (hut.woodHp < hut.maxWoodHp || hut.fireTimer > 0) {
      return true;
    }
    if (explicitTarget && hut.kind === 'hut' && hut.stage > 0 && hut.stage < 3) {
      return true;
    }
    return false;
  };

  const sendKnightToNearestWoodForHut = (k: KnightState, hut: HutEntity): boolean => {
    const src = woodSystem.findNearestWoodSource(k.root.position);
    if (!src) return false;
    if (!routeKnightTo(k, src.node.position)) return false;
    k.task = 'gather_wood';
    k.targetHutId = hut.id;
    k.targetBuildingId = null;
    k.targetEnemyId = null;
    k.targetWildmanId = null;
    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.patrolLoop = [];
    if (src.kind === 'tree') {
      k.targetTreeId = src.node.id;
      k.targetPileId = null;
    } else {
      k.targetPileId = src.node.id;
      k.targetTreeId = null;
    }
    return true;
  };

  const clearKnightQueue = (k: KnightState) => {
    k.actionQueue = [];
    k.dropWoodOnArrive = false;
  };

  const dropCarriedWoodAtKnight = (k: KnightState) => {
    if (!k.carryingWood) return;
    let dropX = k.root.position.x;
    let dropZ = k.root.position.z;
    // Slight non-overlapping scatter so multiple logs dropped at the same spot form a visible timber pile
    const jitterX = (Math.random() - 0.5) * 0.7;
    const jitterZ = (Math.random() - 0.5) * 0.7;
    const sample = terrain.sampleHeight(dropX + jitterX, dropZ + jitterZ);
    if (sample && sample.walkable) {
      dropX += jitterX;
      dropZ += jitterZ;
    }
    woodSystem.spawnWoodPile(dropX, dropZ, 1);
    k.carryingWood = false;
    k.carryWoodTimer = 0;
  };

  const isKnightBusyWithTask = (k: KnightState): boolean =>
    k.task !== 'idle' || k.waypoints.length > 0;

  const commandGatherTreeInternal = (
    k: KnightState,
    tree: TreeNode,
    clearQueue: boolean,
  ): boolean => {
    // Warriors, Firewarriors, and Ghost units cannot chop wood or perform menial labor
    if (k.inHutId || k.isGhost || k.role !== 'knight' || tree.woodRemaining <= 0) {
      return false;
    }
    if (clearQueue) clearKnightQueue(k);
    else k.dropWoodOnArrive = false;
    // If Knight already carries a log and is ordered to chop again, drop a ground wood pile first
    if (k.carryingWood) {
      dropCarriedWoodAtKnight(k);
    }
    if (!routeKnightTo(k, tree.position)) return false;

    k.task = 'gather_wood';
    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.chopCount = 0;
    k.chopTimer = 0;
    k.patrolLoop = [];
    k.targetTreeId = tree.id;
    k.targetPileId = null;
    k.targetHutId = null;
    k.targetBuildingId = null;
    k.targetEnemyId = null;
    k.targetWildmanId = null;
    k.idleSeconds = 0;
    return true;
  };

  const commandGatherPileInternal = (
    k: KnightState,
    pile: WoodPileNode,
    clearQueue: boolean,
  ): boolean => {
    if (k.inHutId || k.isGhost || k.role !== 'knight' || pile.woodCount <= 0) return false;
    if (clearQueue) clearKnightQueue(k);
    else k.dropWoodOnArrive = false;
    if (!routeKnightTo(k, pile.position)) return false;

    k.task = 'gather_wood';
    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.chopCount = 0;
    k.chopTimer = 0;
    k.patrolLoop = [];
    k.targetPileId = pile.id;
    k.targetTreeId = null;
    k.targetHutId = null;
    k.targetBuildingId = null;
    k.targetEnemyId = null;
    k.targetWildmanId = null;
    k.idleSeconds = 0;
    return true;
  };

  const getBuildingWorkSpot = (
    hut: HutEntity,
    slotIndex: number,
  ): THREE.Vector3 => {
    // Braves always construct Huts and buildings from the FRONT entrance side!
    // Compute the building's true forward angle (respecting rotated facing) and fan builders
    // neatly in a tight front arc right outside the front doorway.
    if (hut.kind === 'fence' || hut.kind === 'gate') {
      return hut.doorPosition;
    }
    const radius =
      hut.kind === 'firewarrior_hut'
        ? 4.6
        : hut.kind === 'guard_tower'
          ? 3.1
          : 3.45;
    const dxFront = hut.doorPosition.x - hut.position.x;
    const dzFront = hut.doorPosition.z - hut.position.z;
    const frontAngle =
      dxFront * dxFront + dzFront * dzFront > 1e-4
        ? Math.atan2(dzFront, dxFront)
        : Math.PI * 0.5;
    // Tight front-only fan (center door first, then slight left/right offsets still in front!)
    const frontOffsets = [0, 0.28, -0.28, 0.54, -0.54, 0.78, -0.78];
    const angle =
      frontAngle + frontOffsets[Math.abs(slotIndex) % frontOffsets.length];
    const wx = hut.position.x + Math.cos(angle) * radius;
    const wz = hut.position.z + Math.sin(angle) * radius;
    const s = terrain.sampleHeight(wx, wz);
    if (s && s.walkable && !isPointOnBuildingPlan(hut, wx, wz)) {
      return new THREE.Vector3(wx, s.y, wz);
    }
    return hut.doorPosition;
  };

  let nextTrainingQueueOrder = 1;

  const isAnyKnightEnteringTrainingHut = (
    hutId: string,
    excludeId?: string,
  ): boolean => {
    for (const other of knights.values()) {
      if (other.id === excludeId || other.inHutId) continue;
      if (other.task === 'enter_hut' && other.targetHutId === hutId) {
        return true;
      }
    }
    return false;
  };

  const getTrainingQueueSpot = (
    hut: HutEntity,
    queueIndex: number,
  ): THREE.Vector3 => {
    const baseRadius = hut.kind === 'firewarrior_hut' ? 5.35 : 4.25;
    const baseAngle = Math.atan2(
      hut.doorPosition.z - hut.position.z,
      hut.doorPosition.x - hut.position.x,
    );
    const arcSpacing = 1.35;
    let remaining = Math.max(0, queueIndex);
    let ring = 0;
    while (ring < 6) {
      const r = baseRadius + ring * 1.35;
      const slotsInRing = Math.max(8, Math.floor((2 * Math.PI * r) / arcSpacing));
      if (remaining < slotsInRing) {
        const stepAngle = (Math.PI * 2) / slotsInRing;
        // Start right beside the entrance and wrap cleanly around the perimeter
        for (let attempt = 0; attempt < slotsInRing; attempt++) {
          const slotIdx = (remaining + attempt) % slotsInRing;
          const angle = baseAngle + 0.28 + slotIdx * stepAngle;
          const px = hut.position.x + Math.cos(angle) * r;
          const pz = hut.position.z + Math.sin(angle) * r;
          const s = terrain.sampleHeight(px, pz);
          if (s && s.walkable) {
            return new THREE.Vector3(px, s.y, pz);
          }
        }
        break;
      }
      remaining -= slotsInRing;
      ring++;
    }
    return hut.doorPosition.clone();
  };

  const getQueuedKnightsForHut = (hutId: string): KnightState[] => {
    const list: KnightState[] = [];
    for (const other of knights.values()) {
      if (
        !other.inHutId &&
        other.task === 'queue_training' &&
        other.targetHutId === hutId
      ) {
        list.push(other);
      }
    }
    list.sort((a, b) => a.trainingQueueOrder - b.trainingQueueOrder);
    return list;
  };

  const assignKnightToTrainingQueue = (
    k: KnightState,
    hut: HutEntity,
  ): void => {
    const alreadyQueuedHere =
      k.task === 'queue_training' && k.targetHutId === hut.id;
    k.task = 'queue_training';
    k.targetHutId = hut.id;
    k.targetBuildingId = null;
    k.targetTreeId = null;
    k.targetPileId = null;
    k.patrolLoop = [];
    if (!alreadyQueuedHere || k.trainingQueueOrder <= 0) {
      k.trainingQueueOrder = nextTrainingQueueOrder++;
    }
    const queueList = getQueuedKnightsForHut(hut.id);
    const idx = Math.max(0, queueList.findIndex((item) => item.id === k.id));
    routeKnightTo(k, getTrainingQueueSpot(hut, idx));
  };

  const commandInteractHutInternal = (
    k: KnightState,
    hut: HutEntity,
    clearQueue: boolean,
  ): boolean => {
    if (k.inHutId || k.isGhost || hut.team !== 1) return false;
    if (clearQueue) clearKnightQueue(k);
    else k.dropWoodOnArrive = false;

    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.chopCount = 0;
    k.chopTimer = 0;
    k.idleSeconds = 0;
    k.targetEnemyId = null;
    k.targetWildmanId = null;

    if (hut.stage === 0) {
      // Only Knights can haul wood or construct building plans
      if (k.role !== 'knight') return false;
      if (hut.woodDelivered >= hut.woodRequired) {
        // All logs are already on site -> send Knight directly to construct around the perimeter!
        const workSpot = getBuildingWorkSpot(hut, k.buildSlotIndex);
        if (
          k.root.position.distanceTo(workSpot) > INTERACT_DIST + 2.0 &&
          !routeKnightTo(k, workSpot)
        ) {
          return false;
        }
        k.task = 'constructing';
        k.targetHutId = hut.id;
        k.targetBuildingId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.patrolLoop = [];
        return true;
      } else if (k.carryingWood) {
        if (
          k.root.position.distanceTo(hut.doorPosition) > INTERACT_DIST + 2.0 &&
          !routeKnightTo(k, hut.doorPosition)
        ) {
          return false;
        }
        k.task = 'deliver_to_hut';
        k.targetHutId = hut.id;
        k.targetBuildingId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.patrolLoop = [];
        return true;
      } else {
        return sendKnightToNearestWoodForHut(k, hut);
      }
    }

    // Repair any damaged or burning friendly building (Hut, Guard Tower, Training Hut, Fence, Gate) with logs
    if (
      k.role === 'knight' &&
      (hut.woodHp < hut.maxWoodHp || hut.fireTimer > 0)
    ) {
      if (k.carryingWood) {
        if (
          k.root.position.distanceTo(hut.doorPosition) > INTERACT_DIST + 2.0 &&
          !routeKnightTo(k, hut.doorPosition)
        ) {
          return false;
        }
        k.task = 'deliver_to_hut';
        k.targetHutId = hut.id;
        k.targetBuildingId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.patrolLoop = [];
        return true;
      } else {
        return sendKnightToNearestWoodForHut(k, hut);
      }
    }

    if (k.role === 'knight' && k.carryingWood && hut.kind === 'hut' && hut.stage < 3) {
      if (
        k.root.position.distanceTo(hut.doorPosition) > INTERACT_DIST + 2.0 &&
        !routeKnightTo(k, hut.doorPosition)
      ) {
        return false;
      }
      k.task = 'deliver_to_hut';
      k.targetHutId = hut.id;
      k.targetBuildingId = null;
      k.targetTreeId = null;
      k.targetPileId = null;
      k.patrolLoop = [];
      return true;
    }

    // Completed Huts, Guard Towers, and Training Huts can be entered (retrain or garrison!)
    if (
      hut.kind === 'warrior_hut' &&
      k.role === 'warrior'
    ) {
      return false;
    }
    if (
      hut.kind === 'firewarrior_hut' &&
      k.role === 'firewarrior'
    ) {
      return false;
    }

    // Training Huts: train 1 at a time inside, unlimited queue lined up around the hut outside!
    if (hut.kind === 'warrior_hut' || hut.kind === 'firewarrior_hut') {
      if (
        hut.occupantIds.length === 0 &&
        !isAnyKnightEnteringTrainingHut(hut.id, k.id)
      ) {
        if (
          k.root.position.distanceTo(hut.doorPosition) > INTERACT_DIST + 2.0 &&
          !routeKnightTo(k, hut.doorPosition)
        ) {
          return false;
        }
        k.task = 'enter_hut';
        k.targetHutId = hut.id;
        k.targetBuildingId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.patrolLoop = [];
      } else {
        assignKnightToTrainingQueue(k, hut);
      }
      return true;
    }

    if (
      k.root.position.distanceTo(hut.doorPosition) > INTERACT_DIST + 2.0 &&
      !routeKnightTo(k, hut.doorPosition)
    ) {
      return false;
    }
    k.task = 'enter_hut';
    k.targetHutId = hut.id;
    k.targetBuildingId = null;
    k.targetTreeId = null;
    k.targetPileId = null;
    k.patrolLoop = [];
    return true;
  };

  const executeQueuedAction = (
    k: KnightState,
    action: QueuedKnightAction,
  ): boolean => {
    if (k.inHutId) return false;
    switch (action.kind) {
      case 'move_drop': {
        if (!routeKnightTo(k, action.position)) return false;
        k.task = 'move';
        k.attackMoveTarget = null;
        k.dropWoodOnArrive = true;
        k.patrolLoop = [];
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.targetBuildingId = null;
        k.targetEnemyId = null;
        k.targetWildmanId = null;
        k.idleSeconds = 0;
        return true;
      }
      case 'attack_move': {
        if (!routeKnightTo(k, action.position)) return false;
        k.task = 'attack_move';
        k.attackMoveTarget = action.position.clone();
        k.dropWoodOnArrive = false;
        k.patrolLoop = [];
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.targetBuildingId = null;
        k.targetEnemyId = null;
        k.targetWildmanId = null;
        k.idleSeconds = 0;
        return true;
      }
      case 'gather_tree': {
        if (k.role !== 'knight') return false;
        let tree = woodSystem.getTreeById(action.treeId);
        if (!tree || tree.woodRemaining <= 0) {
          tree = woodSystem.findNearestStandingTree(action.position, 14);
        }
        if (!tree) return false;
        return commandGatherTreeInternal(k, tree, false);
      }
      case 'gather_pile': {
        if (k.role !== 'knight') return false;
        const pile = woodSystem.getPileById(action.pileId);
        if (!pile || pile.woodCount <= 0) return false;
        return commandGatherPileInternal(k, pile, false);
      }
      case 'interact_hut': {
        const hut = hutSystem.getHutById(action.hutId);
        if (!hut || hut.team !== 1) return false;
        return commandInteractHutInternal(k, hut, false);
      }
      case 'attack_enemy': {
        k.task = 'attack_enemy';
        k.dropWoodOnArrive = false;
        k.targetEnemyId = action.enemyId;
        k.targetBuildingId = null;
        k.targetWildmanId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.patrolLoop = [];
        k.waypoints = [];
        return true;
      }
      case 'attack_building': {
        const targetHut = hutSystem.getHutById(action.hutId);
        if (!targetHut || targetHut.team === 1) return false;
        k.task = 'attack_building';
        k.dropWoodOnArrive = false;
        k.targetBuildingId = action.hutId;
        k.targetEnemyId = null;
        k.targetWildmanId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.patrolLoop = [];
        k.waypoints = [];
        return true;
      }
      case 'attack_wildman': {
        k.task = 'attack_wildman';
        k.dropWoodOnArrive = false;
        k.targetWildmanId = action.wildmanId;
        k.targetEnemyId = null;
        k.targetBuildingId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.patrolLoop = [];
        k.waypoints = [];
        return true;
      }
    }
  };

  const advanceKnightActionQueue = (k: KnightState): boolean => {
    while (k.actionQueue.length > 0) {
      const next = k.actionQueue.shift()!;
      if (executeQueuedAction(k, next)) {
        if (k.id === primarySelectedId) {
          rebuildSelectedPathLine();
        }
        return true;
      }
    }
    if (k.id === primarySelectedId) {
      rebuildSelectedPathLine();
    }
    return false;
  };

  const enqueueKnightAction = (
    k: KnightState,
    action: QueuedKnightAction,
  ): { added: boolean; startedNow: boolean; totalCount: number; full: boolean } => {
    if (!isKnightBusyWithTask(k) && k.actionQueue.length === 0) {
      const ok = executeQueuedAction(k, action);
      return {
        added: ok,
        startedNow: ok,
        totalCount: ok ? 1 : 0,
        full: false,
      };
    }
    const currentTotal = 1 + k.actionQueue.length;
    if (currentTotal >= MAX_KNIGHT_QUEUED_ACTIONS) {
      return {
        added: false,
        startedNow: false,
        totalCount: MAX_KNIGHT_QUEUED_ACTIONS,
        full: true,
      };
    }
    k.actionQueue.push(action);
    return {
      added: true,
      startedNow: false,
      totalCount: 1 + k.actionQueue.length,
      full: false,
    };
  };

  const emergeKnightFromHut = (
    k: KnightState,
    spreadIndex = 0,
    totalEmerging = 1,
  ): boolean => {
    if (!k.inHutId) return true;
    const hutId = k.inHutId;
    const hut = hutSystem.getHutById(hutId);
    hutSystem.removeOccupant(hutId, k.id);
    if (hut && hut.kind === 'guard_tower' && hut.occupantIds.length === 0) {
      hutSystem.setGuardTowerGarrisonRole(hutId, null);
      hutSystem.setGuardTowerAlarm(hutId, false, 0);
    }
    k.inHutId = null;
    k.root.visible = true;
    if (hut) {
      const angle = (spreadIndex / Math.max(1, totalEmerging)) * Math.PI * 2;
      const spreadRadius = totalEmerging > 1 ? 1.15 : 0.35;
      placeUnitNearDoor(
        k,
        hut.doorPosition,
        Math.cos(angle) * spreadRadius,
        Math.sin(angle) * spreadRadius + 0.55,
      );
    } else {
      k.sprite.position.y = 0.02;
      k.shadowMesh.visible = !k.isGhost;
      syncSample(k);
    }
    clearKnightQueue(k);
    k.task = 'idle';
    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.targetHutId = null;
    k.waypoints = [];
    return true;
  };

  const commandMoveSelectedTo = (
    targetPoint: THREE.Vector3,
    queue = false,
    onNotice?: (message: string) => void,
  ): boolean => {
    if (selectedIds.size === 0) return false;
    let movedAny = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      const offset =
        ids.length > 1
          ? new THREE.Vector3(
              Math.cos((idx / ids.length) * Math.PI * 2) * 1.2,
              0,
              Math.sin((idx / ids.length) * Math.PI * 2) * 1.2,
            )
          : new THREE.Vector3();
      const dest = targetPoint.clone().add(offset);
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'move_drop',
          position: dest,
        });
        if (res.added) {
          movedAny = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else if (routeKnightTo(k, dest)) {
        clearKnightQueue(k);
        k.task = 'move';
        k.attackMoveTarget = null;
        k.ambientIdleMode = 'none';
        k.patrolLoop = [];
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.targetBuildingId = null;
        k.targetEnemyId = null;
        k.targetWildmanId = null;
        movedAny = true;
      }
    });
    if (movedAny) {
      showGroundBeacon(targetPoint);
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: Bring & drop wood on ground.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return movedAny;
  };

  const commandAttackMoveSelectedTo = (
    targetPoint: THREE.Vector3,
    queue = false,
    onNotice?: (message: string) => void,
  ): boolean => {
    if (selectedIds.size === 0) return false;
    let movedAny = false;
    let hitQueueFull = false;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      const offset =
        ids.length > 1
          ? new THREE.Vector3(
              Math.cos((idx / ids.length) * Math.PI * 2) * 1.25,
              0,
              Math.sin((idx / ids.length) * Math.PI * 2) * 1.25,
            )
          : new THREE.Vector3();
      const dest = targetPoint.clone().add(offset);
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'attack_move',
          position: dest,
        });
        if (res.added) movedAny = true;
        else if (res.full) hitQueueFull = true;
      } else if (routeKnightTo(k, dest)) {
        clearKnightQueue(k);
        k.task = 'attack_move';
        k.attackMoveTarget = dest.clone();
        k.ambientIdleMode = 'none';
        k.patrolLoop = [];
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.targetBuildingId = null;
        k.targetEnemyId = null;
        k.targetWildmanId = null;
        movedAny = true;
      }
    });
    if (movedAny) {
      showGroundBeacon(targetPoint);
      rebuildSelectedPathLine();
    } else if (hitQueueFull) {
      onNotice?.(`Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`);
    }
    return movedAny;
  };

  const commandGatherTree = (knightId: string, tree: TreeNode): boolean => {
    const k = knights.get(knightId);
    if (!k) return false;
    if (!commandGatherTreeInternal(k, tree, true)) return false;
    showGroundBeacon(tree.position);
    rebuildSelectedPathLine();
    return true;
  };

  const commandGatherPile = (knightId: string, pile: WoodPileNode): boolean => {
    const k = knights.get(knightId);
    if (!k) return false;
    if (!commandGatherPileInternal(k, pile, true)) return false;
    showGroundBeacon(pile.position);
    rebuildSelectedPathLine();
    return true;
  };

  const commandInteractHut = (knightId: string, hut: HutEntity): boolean => {
    const k = knights.get(knightId);
    if (!k) return false;
    if (!commandInteractHutInternal(k, hut, true)) return false;
    showGroundBeacon(hut.doorPosition);
    rebuildSelectedPathLine();
    return true;
  };

  const commandSelectedGatherTree = (
    tree: TreeNode,
    queue = false,
    onNotice?: (message: string) => void,
  ): boolean => {
    if (tree.woodRemaining <= 0) return false;
    let ok = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k || k.isGhost || k.role !== 'knight') return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'gather_tree',
          treeId: tree.id,
          position: tree.position.clone(),
        });
        if (res.added) {
          ok = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else if (commandGatherTreeInternal(k, tree, true)) {
        ok = true;
      }
    });
    if (ok) {
      showGroundBeacon(tree.position);
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: Chop wood.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return ok;
  };

  const commandSelectedGatherPile = (
    pile: WoodPileNode,
    queue = false,
    onNotice?: (message: string) => void,
  ): boolean => {
    if (pile.woodCount <= 0) return false;
    let ok = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k || k.isGhost || k.role !== 'knight') return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'gather_pile',
          pileId: pile.id,
          position: pile.position.clone(),
        });
        if (res.added) {
          ok = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else if (commandGatherPileInternal(k, pile, true)) {
        ok = true;
      }
    });
    if (ok) {
      showGroundBeacon(pile.position);
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: Pick up wood pile.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return ok;
  };

  const isKnightBusyBuilding = (k: KnightState): boolean =>
    k.targetHutId !== null &&
    (k.task === 'gather_wood' ||
      k.task === 'chopping_tree' ||
      k.task === 'deliver_to_hut' ||
      k.task === 'constructing');

  const commandSelectedInteractHut = (
    hut: HutEntity,
    skipBusyBuilders = false,
    queue = false,
    onNotice?: (message: string) => void,
  ): boolean => {
    if (hut.team !== 1) return false;
    let ok = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k || k.isGhost) return;
      if (k.inHutId === hut.id) return;
      if (hut.stage === 0 && k.role !== 'knight') return;
      if (hut.kind === 'warrior_hut' && k.role === 'warrior') return;
      if (hut.kind === 'firewarrior_hut' && k.role === 'firewarrior') return;
      if (skipBusyBuilders && !k.inHutId && isKnightBusyBuilding(k)) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'interact_hut',
          hutId: hut.id,
          position: hut.doorPosition.clone(),
        });
        if (res.added) {
          ok = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else if (commandInteractHutInternal(k, hut, true)) {
        ok = true;
      }
    });
    if (ok) {
      showGroundBeacon(hut.doorPosition);
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: ${hut.stage === 0 ? 'Deliver wood / Build' : 'Deliver wood / Enter building'}.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return ok;
  };

  const commandSelectedAttackEnemy = (
    enemyId: string,
    queue = false,
    targetPosition?: THREE.Vector3,
    onNotice?: (message: string) => void,
  ): boolean => {
    let ok = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'attack_enemy',
          enemyId,
          position: targetPosition
            ? targetPosition.clone()
            : k.root.position.clone(),
        });
        if (res.added) {
          ok = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else {
        clearKnightQueue(k);
        k.task = 'attack_enemy';
        k.attackMoveTarget = null;
        k.ambientIdleMode = 'none';
        k.targetEnemyId = enemyId;
        k.targetBuildingId = null;
        k.targetWildmanId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.patrolLoop = [];
        k.waypoints = [];
        ok = true;
      }
    });
    if (ok) {
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: Attack enemy.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return ok;
  };

  const commandSelectedAttackBuilding = (
    hutId: string,
    queue = false,
    onNotice?: (message: string) => void,
  ): boolean => {
    const targetHut = hutSystem.getHutById(hutId);
    if (!targetHut || targetHut.team === 1) return false;
    let ok = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'attack_building',
          hutId,
          position: targetHut.position.clone(),
        });
        if (res.added) {
          ok = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else {
        clearKnightQueue(k);
        k.task = 'attack_building';
        k.attackMoveTarget = null;
        k.ambientIdleMode = 'none';
        k.targetBuildingId = hutId;
        k.targetEnemyId = null;
        k.targetWildmanId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.patrolLoop = [];
        k.waypoints = [];
        ok = true;
      }
    });
    if (ok) {
      showGroundBeacon(targetHut.position);
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: Attack enemy building.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return ok;
  };

  const commandSelectedAttackWildman = (
    wildmanId: string,
    queue = false,
    targetPosition?: THREE.Vector3,
    onNotice?: (message: string) => void,
  ): boolean => {
    let ok = false;
    let hitQueueFull = false;
    let maxQueuedTotal = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      if (queue) {
        const res = enqueueKnightAction(k, {
          kind: 'attack_wildman',
          wildmanId,
          position: targetPosition
            ? targetPosition.clone()
            : k.root.position.clone(),
        });
        if (res.added) {
          ok = true;
          maxQueuedTotal = Math.max(maxQueuedTotal, res.totalCount);
        } else if (res.full) {
          hitQueueFull = true;
        }
      } else {
        clearKnightQueue(k);
        k.task = 'attack_wildman';
        k.attackMoveTarget = null;
        k.ambientIdleMode = 'none';
        k.targetWildmanId = wildmanId;
        k.targetEnemyId = null;
        k.targetBuildingId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.patrolLoop = [];
        k.waypoints = [];
        ok = true;
      }
    });
    if (ok) {
      rebuildSelectedPathLine();
      if (queue && maxQueuedTotal > 1) {
        onNotice?.(
          `Queued action ${maxQueuedTotal}/${MAX_KNIGHT_QUEUED_ACTIONS}: Attack Wildman.`,
        );
      }
    } else if (queue && hitQueueFull) {
      onNotice?.(
        `Action queue full (max ${MAX_KNIGHT_QUEUED_ACTIONS} actions).`,
      );
    }
    return ok;
  };

  const commandSelectedGuardGeneral = (): number => {
    let count = 0;
    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      }
      clearKnightQueue(k);
      k.task = 'guard_general';
      k.attackMoveTarget = null;
      k.ambientIdleMode = 'none';
      k.patrolLoop = [];
      k.targetTreeId = null;
      k.targetPileId = null;
      k.targetHutId = null;
      k.targetBuildingId = null;
      k.targetEnemyId = null;
      k.targetWildmanId = null;
      k.waypoints = [];
      count++;
    });
    rebuildSelectedPathLine();
    return count;
  };

  const triggerCallToArms = (
    enemies: EnemyTarget[],
  ): { activated: boolean; ralliedCount: number } => {
    const alarmingTowers = hutSystem.getAlarmingGuardTowers();
    if (alarmingTowers.length === 0) {
      return { activated: false, ralliedCount: 0 };
    }
    const liveEnemies = enemies.filter((e) => e.alive);
    let ralliedCount = 0;
    for (const tower of alarmingTowers) {
      for (const k of knights.values()) {
        if (k.inHutId || k.airborne.active) continue;
        if (k.root.position.distanceTo(tower.position) > WARRIOR_CALL_TO_ARMS_RADIUS)
          continue;

        // Find nearest live enemy threat to this tower
        let nearest: EnemyTarget | null = null;
        let bestDist = Infinity;
        for (const e of liveEnemies) {
          const d = e.position.distanceTo(tower.position);
          if (d < bestDist) {
            bestDist = d;
            nearest = e;
          }
        }
        if (nearest) {
          clearKnightQueue(k);
          k.task = 'attack_enemy';
          k.attackMoveTarget = null;
          k.ambientIdleMode = 'none';
          k.targetEnemyId = nearest.id;
          k.targetBuildingId = null;
          k.targetWildmanId = null;
          k.targetTreeId = null;
          k.targetPileId = null;
          k.targetHutId = null;
          k.patrolLoop = [];
          k.waypoints = [];
          ralliedCount++;
        }
      }
      hutSystem.setGuardTowerAlarm(tower.id, false, 0);
    }
    rebuildSelectedPathLine();
    return { activated: true, ralliedCount };
  };

  const stopAllGuarding = (): number => {
    let released = 0;
    for (const k of knights.values()) {
      if (k.task === 'guard_general') {
        k.task = 'idle';
        k.waypoints = [];
        released++;
      }
    }
    rebuildSelectedPathLine();
    return released;
  };

  const getGuardingCount = (): number => {
    let n = 0;
    for (const k of knights.values()) {
      if (!k.inHutId && k.task === 'guard_general') n++;
    }
    return n;
  };

  const assignIdleKnightToBuild = (
    hut: HutEntity,
    skipBusyBuilders = false,
  ): boolean => {
    let best: KnightState | null = null;
    let bestScore = Infinity;
    for (const k of knights.values()) {
      // Only real Knights can construct buildings (Warriors, Firewarriors, and Ghosts cannot build)
      if (k.inHutId || k.isGhost || k.role !== 'knight') continue;
      if (skipBusyBuilders && isKnightBusyBuilding(k)) continue;
      const busyPenalty =
        k.task === 'idle' || k.task === 'patrol' ? 0 : 120;
      const score = k.root.position.distanceTo(hut.position) + busyPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = k;
      }
    }
    if (best) {
      return commandInteractHut(best.id, hut);
    }

    // Populous behavior: if no outdoor Brave is available to build a newly stamped plan,
    // automatically call 1 Brave out of the nearest friendly Hut (preferring huts with >= 2 occupants)!
    let bestHut: HutEntity | null = null;
    let bestHutScore = Infinity;
    for (const h of hutSystem.getAllHuts()) {
      if (h.team !== 1 || h.kind !== 'hut' || h.stage === 0) continue;
      if (h.occupantIds.length === 0) continue;
      const hasKnightOccupant = h.occupantIds.some((oid) => {
        const occ = knights.get(oid);
        return occ && !occ.isGhost && occ.role === 'knight';
      });
      if (!hasKnightOccupant) continue;
      const singleOccupantPenalty = h.occupantIds.length <= 1 ? 80 : 0;
      const score =
        h.position.distanceTo(hut.position) + singleOccupantPenalty;
      if (score < bestHutScore) {
        bestHutScore = score;
        bestHut = h;
      }
    }
    if (!bestHut) return false;

    const knightOccupantId = bestHut.occupantIds.find((oid) => {
      const occ = knights.get(oid);
      return occ && !occ.isGhost && occ.role === 'knight';
    });
    if (!knightOccupantId) return false;
    const removedId = hutSystem.removeOccupant(bestHut.id, knightOccupantId);
    if (!removedId) return false;
    const emerging = knights.get(removedId);
    if (!emerging) return false;

    emerging.inHutId = null;
    emerging.root.visible = true;
    placeUnitNearDoor(
      emerging,
      bestHut.doorPosition,
      (Math.random() - 0.5) * 1.1,
      0.55,
    );
    emerging.task = 'idle';
    emerging.waypoints = [];
    emerging.idleSeconds = 0;
    return commandInteractHut(emerging.id, hut);
  };

  const toggleSelectedCirclePatrol = (): boolean => {
    const primary = primarySelectedId ? knights.get(primarySelectedId) : null;
    if (!primary) return false;

    const stopping = !primary.inHutId && primary.task === 'patrol';
    let startedAny = false;

    const ids = Array.from(selectedIds);
    ids.forEach((id, idx) => {
      const k = knights.get(id);
      if (!k) return;
      if (!stopping && k.inHutId) {
        emergeKnightFromHut(k, idx, ids.length);
      } else if (k.inHutId) {
        return;
      }

      if (stopping) {
        if (k.task === 'patrol') {
          k.task = 'idle';
          k.patrolLoop = [];
          k.waypoints = [];
        }
        return;
      }

      const radius = 3.8;
      const segments = 16;
      const centerX = k.root.position.x;
      const centerZ = k.root.position.z - radius;
      const loop: THREE.Vector3[] = [];

      for (let i = 0; i < segments; i++) {
        const angle = Math.PI / 2 + (i / segments) * Math.PI * 2;
        const px = centerX + Math.cos(angle) * radius;
        const pz = centerZ + Math.sin(angle) * radius;
        const s = terrain.sampleHeight(px, pz);
        if (s && s.walkable) {
          loop.push(new THREE.Vector3(px, s.y, pz));
        }
      }

      if (loop.length < 8) {
        loop.length = 0;
        for (let i = 0; i < segments; i++) {
          const angle = (i / segments) * Math.PI * 2;
          const px = k.root.position.x + Math.cos(angle) * 2.8;
          const pz = k.root.position.z + Math.sin(angle) * 2.8;
          const s = terrain.sampleHeight(px, pz);
          if (s && s.walkable) {
            loop.push(new THREE.Vector3(px, s.y, pz));
          }
        }
      }

      if (loop.length < 4) return;

      clearKnightQueue(k);
      k.task = 'patrol';
      k.attackMoveTarget = null;
      k.ambientIdleMode = 'none';
      k.patrolLoop = loop;
      k.patrolCursor = 1 % loop.length;
      k.waypoints = [k.patrolLoop[k.patrolCursor].clone()];
      k.targetTreeId = null;
      k.targetPileId = null;
      k.targetHutId = null;
      startedAny = true;
    });

    rebuildSelectedPathLine();
    return stopping ? false : startedAny;
  };

  /**
   * Selects occupant(s) directly inside a Hut / Guard Tower / Training Hut
   * WITHOUT ejecting them — they remain sheltered inside until given a move,
   * gather, build, train, guard, or attack order.
   */
  const selectOccupantInHut = (
    hutId: string,
    specificKnightId?: string,
    selectAll = false,
  ): number => {
    const hut = hutSystem.getHutById(hutId);
    if (!hut) return 0;
    const housedIds = hut.occupantIds.filter(
      (id) => id !== GENERAL_GARRISON_ID && knights.has(id),
    );
    const queuedOutside =
      hut.kind === 'warrior_hut' || hut.kind === 'firewarrior_hut'
        ? getQueuedKnightsForHut(hutId)
        : [];

    if (selectAll) {
      let added = 0;
      for (const hid of housedIds) {
        selectedIds.add(hid);
        primarySelectedId = hid;
        added++;
      }
      for (const qk of queuedOutside) {
        selectedIds.add(qk.id);
        primarySelectedId = qk.id;
        added++;
      }
      rebuildSelectedPathLine();
      return added;
    }

    const targetId =
      specificKnightId &&
      specificKnightId !== GENERAL_GARRISON_ID &&
      housedIds.includes(specificKnightId)
        ? specificKnightId
        : housedIds[0];
    if (!targetId) return 0;

    if (selectedIds.has(targetId)) {
      removeFromSelection(targetId);
    } else {
      selectedIds.add(targetId);
      primarySelectedId = targetId;
      rebuildSelectedPathLine();
    }
    return selectedIds.size;
  };

  const ejectKnightFromHut = (
    hutId: string,
    specificKnightId?: string,
    additive = false,
  ): boolean => {
    const hut = hutSystem.getHutById(hutId);
    if (!hut) return false;
    if (specificKnightId === GENERAL_GARRISON_ID) {
      return false;
    }
    let targetOccupantId = specificKnightId;
    if (!targetOccupantId) {
      for (let i = hut.occupantIds.length - 1; i >= 0; i--) {
        if (hut.occupantIds[i] !== GENERAL_GARRISON_ID) {
          targetOccupantId = hut.occupantIds[i];
          break;
        }
      }
      if (!targetOccupantId) return false;
    }
    const kid = hutSystem.removeOccupant(hutId, targetOccupantId);
    if (!kid) return false;
    if (hut.kind === 'guard_tower' && hut.occupantIds.length === 0) {
      hutSystem.setGuardTowerGarrisonRole(hutId, null);
      hutSystem.setGuardTowerAlarm(hutId, false, 0);
    }
    const k = knights.get(kid);
    if (!k) return false;

    k.inHutId = null;
    k.root.visible = true;
    const spread = (Math.random() - 0.5) * 2.2;
    placeUnitNearDoor(k, hut.doorPosition, spread, 0.8);
    clearKnightQueue(k);
    k.task = 'idle';
    k.attackMoveTarget = null;
    k.ambientIdleMode = 'none';
    k.targetHutId = null;
    k.waypoints = [];
    if (!additive) {
      selectedIds.clear();
    }
    selectedIds.add(k.id);
    primarySelectedId = k.id;
    rebuildSelectedPathLine();
    return true;
  };

  const ejectAllFromHut = (hutId: string): number => {
    const hut = hutSystem.getHutById(hutId);
    if (!hut) return 0;
    const idsToEject = hut.occupantIds.filter(
      (id) => id !== GENERAL_GARRISON_ID,
    );
    const queuedOutside =
      hut.kind === 'warrior_hut' || hut.kind === 'firewarrior_hut'
        ? getQueuedKnightsForHut(hutId)
        : [];
    if (idsToEject.length === 0 && queuedOutside.length === 0) return 0;

    selectedIds.clear();
    let count = 0;
    idsToEject.forEach((kid, idx) => {
      const removed = hutSystem.removeOccupant(hutId, kid);
      if (!removed) return;
      const k = knights.get(removed);
      if (!k) return;
      k.inHutId = null;
      k.root.visible = true;
      const angle = (idx / Math.max(1, idsToEject.length)) * Math.PI * 2;
      const spreadRadius = idsToEject.length > 1 ? 1.35 : 0.4;
      placeUnitNearDoor(
        k,
        hut.doorPosition,
        Math.cos(angle) * spreadRadius,
        Math.sin(angle) * spreadRadius + 0.6,
      );
      clearKnightQueue(k);
      k.task = 'idle';
      k.attackMoveTarget = null;
      k.ambientIdleMode = 'none';
      k.targetHutId = null;
      k.waypoints = [];
      selectedIds.add(k.id);
      primarySelectedId = k.id;
      count++;
    });

    if (hut.kind === 'guard_tower' && hut.occupantIds.length === 0) {
      hutSystem.setGuardTowerGarrisonRole(hutId, null);
      hutSystem.setGuardTowerAlarm(hutId, false, 0);
    }

    // For Training Huts, Shift+Select All also selects & releases all Knights lined up outside!
    for (const qk of queuedOutside) {
      clearKnightQueue(qk);
      qk.task = 'idle';
      qk.attackMoveTarget = null;
      qk.ambientIdleMode = 'none';
      qk.targetHutId = null;
      qk.waypoints = [];
      selectedIds.add(qk.id);
      primarySelectedId = qk.id;
      count++;
    }

    rebuildSelectedPathLine();
    return count;
  };

  const getOccupantInfoForHut = (hutId: string): HutOccupantInfo[] => {
    const hut = hutSystem.getHutById(hutId);
    if (!hut) return [];
    const list: HutOccupantInfo[] = [];
    for (const occId of hut.occupantIds) {
      if (occId === GENERAL_GARRISON_ID) continue;
      const k = knights.get(occId);
      if (!k) continue;
      list.push({
        id: k.id,
        role: k.role,
        label: k.label,
        portraitUrl: getRolePortraitUrl(k.role),
        selected: selectedIds.has(k.id),
      });
    }
    return list;
  };

  const getQueuedTraineeCount = (hutId: string): number => {
    let count = 0;
    for (const k of knights.values()) {
      if (!k.inHutId && k.task === 'queue_training' && k.targetHutId === hutId) {
        count++;
      }
    }
    return count;
  };

  const getKnightPortraitUrl = (): string => knightAtlas.portraitUrl;

  const releaseKnightsFromDismantledHut = (
    ejectedIds: string[],
    doorPos: THREE.Vector3,
  ) => {
    ejectedIds.forEach((kid, idx) => {
      const k = knights.get(kid);
      if (!k) return;
      k.inHutId = null;
      k.root.visible = true;
      const angle = (idx / Math.max(1, ejectedIds.length)) * Math.PI * 2;
      placeUnitNearDoor(
        k,
        doorPos,
        Math.cos(angle) * 1.4,
        Math.sin(angle) * 1.4,
      );
      clearKnightQueue(k);
      k.task = 'idle';
      k.attackMoveTarget = null;
      k.ambientIdleMode = 'none';
      k.targetHutId = null;
      k.waypoints = [];
    });
  };

  const selectKnight = (id: string | null, additive = false) => {
    if (!id) {
      selectedIds.clear();
      primarySelectedId = null;
      rebuildSelectedPathLine();
      return;
    }
    const k = knights.get(id);
    if (!k || k.inHutId) return;

    if (additive) {
      if (selectedIds.has(id)) {
        removeFromSelection(id);
      } else {
        selectedIds.add(id);
        primarySelectedId = id;
        rebuildSelectedPathLine();
      }
    } else {
      selectedIds.clear();
      selectedIds.add(id);
      primarySelectedId = id;
      rebuildSelectedPathLine();
    }
  };

  const selectKnightsByIds = (ids: string[], additive = false): number => {
    if (!additive) {
      selectedIds.clear();
      primarySelectedId = null;
    }
    for (const id of ids) {
      const k = knights.get(id);
      if (k && !k.inHutId) {
        selectedIds.add(id);
        if (!primarySelectedId) primarySelectedId = id;
      }
    }
    rebuildSelectedPathLine();
    return selectedIds.size;
  };

  const selectAllOutdoorKnights = (): number => {
    selectedIds.clear();
    primarySelectedId = null;
    for (const k of knights.values()) {
      if (!k.inHutId) {
        selectedIds.add(k.id);
        if (!primarySelectedId) primarySelectedId = k.id;
      }
    }
    rebuildSelectedPathLine();
    return selectedIds.size;
  };

  const matchesFollowerCategory = (
    k: KnightState,
    category: FollowerCategory,
  ): boolean => {
    if (category === 'all') return true;
    return k.role === category;
  };

  const isFollowerWorking = (k: KnightState): boolean => {
    if (k.inHutId) return false;
    return (
      k.task === 'guard_general' ||
      k.waypoints.length > 0 ||
      k.actionQueue.length > 0 ||
      k.airborne.active ||
      k.task === 'move' ||
      k.task === 'attack_move' ||
      k.task === 'gather_wood' ||
      k.task === 'chopping_tree' ||
      k.task === 'deliver_to_hut' ||
      k.task === 'constructing' ||
      k.task === 'enter_hut' ||
      k.task === 'queue_training' ||
      k.task === 'attack_enemy' ||
      k.task === 'attack_building' ||
      k.task === 'attack_wildman' ||
      k.task === 'patrol'
    );
  };

  const selectFollowersByCategory = (
    category: FollowerCategory,
    mode: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect' = 'toggle',
    additive = false,
  ): { count: number; deselected: boolean } => {
    if (mode === 'deselect') {
      let removedAny = false;
      const currentSelected = Array.from(selectedIds);
      if (additive) {
        for (const id of currentSelected) {
          const k = knights.get(id);
          if (!k || matchesFollowerCategory(k, category)) {
            selectedIds.delete(id);
            removedAny = true;
          }
        }
      } else {
        // Left-click deselects 1 matching follower at a time (most recently selected first)
        for (let i = currentSelected.length - 1; i >= 0; i--) {
          const id = currentSelected[i];
          const k = knights.get(id);
          if (!k || matchesFollowerCategory(k, category)) {
            selectedIds.delete(id);
            removedAny = true;
            break;
          }
        }
      }
      primarySelectedId =
        selectedIds.size > 0
          ? Array.from(selectedIds)[selectedIds.size - 1]
          : null;
      rebuildSelectedPathLine();
      return { count: selectedIds.size, deselected: removedAny };
    }

    const matchingIds: string[] = [];
    if (mode === 'inHut') {
      // Collect housed followers (skip ghosts), prioritizing fuller huts first
      const housedList: Array<{ id: string; hutOcc: number }> = [];
      for (const k of knights.values()) {
        if (k.isGhost || !k.inHutId) continue;
        if (!matchesFollowerCategory(k, category)) continue;
        const hut = hutSystem.getHutById(k.inHutId);
        housedList.push({
          id: k.id,
          hutOcc: hut ? hut.occupantIds.length : 1,
        });
      }
      housedList.sort((a, b) => b.hutOcc - a.hutOcc);
      for (const entry of housedList) {
        matchingIds.push(entry.id);
      }
    } else if (mode === 'toggle') {
      // Unit Selector Strip: prioritize outdoor idle -> inside huts (fullest first) -> outdoor working
      const idleIds: string[] = [];
      const housedList: Array<{ id: string; hutOcc: number }> = [];
      const workingIds: string[] = [];
      for (const k of knights.values()) {
        if (k.isGhost) continue;
        if (!matchesFollowerCategory(k, category)) continue;
        if (k.inHutId) {
          const hut = hutSystem.getHutById(k.inHutId);
          housedList.push({
            id: k.id,
            hutOcc: hut ? hut.occupantIds.length : 1,
          });
        } else if (isFollowerWorking(k)) {
          workingIds.push(k.id);
        } else {
          idleIds.push(k.id);
        }
      }
      housedList.sort((a, b) => b.hutOcc - a.hutOcc);
      matchingIds.push(
        ...idleIds,
        ...housedList.map((e) => e.id),
        ...workingIds,
      );
    } else {
      for (const k of knights.values()) {
        if (k.isGhost || k.inHutId) continue;
        if (!matchesFollowerCategory(k, category)) continue;
        if (mode === 'idle' && isFollowerWorking(k)) continue;
        if (mode === 'working' && !isFollowerWorking(k)) continue;
        matchingIds.push(k.id);
      }
    }

    if (matchingIds.length === 0) {
      return { count: selectedIds.size, deselected: false };
    }

    // Selection-panel clicks add one matching follower; additive callers can bulk-select.
    if (additive) {
      for (const id of matchingIds) {
        selectedIds.add(id);
        primarySelectedId = id;
      }
      rebuildSelectedPathLine();
      return { count: selectedIds.size, deselected: false };
    }

    const nextUnselected = matchingIds.find((id) => !selectedIds.has(id));
    if (!nextUnselected) {
      return { count: selectedIds.size, deselected: false };
    }
    selectedIds.add(nextUnselected);
    primarySelectedId = nextUnselected;
    rebuildSelectedPathLine();
    return { count: selectedIds.size, deselected: false };
  };

  const categoryFocusCursors = new Map<string, number>();

  const getNextFocusPositionByCategory = (
    category: FollowerCategory,
    mode: 'all' | 'selected' | 'idle' | 'inHut' | 'working' = 'all',
  ): THREE.Vector3 | null => {
    const positions: THREE.Vector3[] = [];
    const seenHutIds = new Set<string>();

    for (const k of knights.values()) {
      if (k.isGhost) continue;
      if (!matchesFollowerCategory(k, category)) continue;

      if (mode === 'selected') {
        if (!selectedIds.has(k.id)) continue;
      } else if (mode === 'idle') {
        if (k.inHutId || isFollowerWorking(k)) continue;
      } else if (mode === 'inHut') {
        if (!k.inHutId) continue;
      } else if (mode === 'working') {
        if (k.inHutId || !isFollowerWorking(k)) continue;
      }

      if (k.inHutId) {
        if (seenHutIds.has(k.inHutId)) continue;
        seenHutIds.add(k.inHutId);
        const hut = hutSystem.getHutById(k.inHutId);
        if (hut) {
          positions.push(hut.position.clone());
        }
      } else {
        positions.push(k.root.position.clone());
      }
    }

    if (positions.length === 0) return null;
    const key = `${category}:${mode}`;
    const cursor = categoryFocusCursors.get(key) ?? 0;
    const chosen = positions[cursor % positions.length];
    categoryFocusCursors.set(key, (cursor + 1) % positions.length);
    return chosen;
  };

  const killFollowersInRadius = (
    worldX: number,
    worldZ: number,
    radius: number,
  ): number => {
    const toKill: KnightState[] = [];
    for (const k of knights.values()) {
      if (k.inHutId) continue;
      const dist = Math.hypot(
        k.root.position.x - worldX,
        k.root.position.z - worldZ,
      );
      if (dist <= radius) {
        toKill.push(k);
      }
    }
    for (const k of toKill) {
      destroyKnight(k);
    }
    return toKill.length;
  };

  const ejectFollowerByCategory = (category: FollowerCategory): boolean => {
    for (const k of knights.values()) {
      if (!k.inHutId) continue;
      if (!matchesFollowerCategory(k, category)) continue;
      if (ejectKnightFromHut(k.inHutId, k.id)) {
        return true;
      }
    }
    return false;
  };

  const damageKnight = (
    knightId: string,
    amount: number,
    attacker?: { kind: 'enemy' | 'wildman'; id: string },
  ): boolean => {
    const k = knights.get(knightId);
    if (!k || k.inHutId) return false;
    k.hp = Math.max(0, k.hp - amount);
    if (k.hp <= 0) {
      destroyKnight(k);
      return true;
    }

    // Automatic self-defense retaliation when attacked by a Wildman or Rival Warrior!
    if (attacker && !k.airborne.active) {
      if (attacker.kind === 'wildman') {
        if (k.task !== 'attack_wildman' || k.targetWildmanId !== attacker.id) {
          k.task = 'attack_wildman';
          k.targetWildmanId = attacker.id;
          k.targetEnemyId = null;
          k.targetTreeId = null;
          k.targetPileId = null;
          k.targetHutId = null;
          k.chopCount = 0;
          k.chopTimer = 0;
          k.patrolLoop = [];
          k.waypoints = [];
        }
        // Nearby idle or guarding ally Knights also rally to defend against the attacking Wildman
        for (const ally of knights.values()) {
          if (
            ally.id === k.id ||
            ally.inHutId ||
            ally.airborne.active ||
            (ally.task !== 'idle' && ally.task !== 'patrol')
          ) {
            continue;
          }
          if (ally.root.position.distanceTo(k.root.position) <= 4.5) {
            ally.task = 'attack_wildman';
            ally.targetWildmanId = attacker.id;
            ally.targetEnemyId = null;
            ally.patrolLoop = [];
            ally.waypoints = [];
          }
        }
      } else if (
        attacker.kind === 'enemy' &&
        k.task !== 'attack_enemy' &&
        k.task !== 'guard_general'
      ) {
        k.task = 'attack_enemy';
        k.targetEnemyId = attacker.id;
        k.targetWildmanId = null;
        k.targetTreeId = null;
        k.targetPileId = null;
        k.targetHutId = null;
        k.chopCount = 0;
        k.chopTimer = 0;
        k.patrolLoop = [];
        k.waypoints = [];
      }
    }
    return false;
  };

  const launchKnightByBlast = (
    knightId: string,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    directDamage: number,
    fallDamage: number,
    isSpeedBoost: boolean,
  ): boolean => {
    const k = knights.get(knightId);
    if (!k || k.inHutId) return false;

    if (directDamage > 0) {
      const diedNow = damageKnight(knightId, directDamage);
      if (diedNow) return true;
    }

    const len = Math.max(0.001, Math.hypot(dirX, dirZ));
    const nx = dirX / len;
    const nz = dirZ / len;
    setKnightFacingToward(k, nx, nz);

    k.airborne.active = true;
    k.airborne.vx = nx * horizontalSpeed;
    k.airborne.vy = verticalSpeed;
    k.airborne.vz = nz * horizontalSpeed;
    k.airborne.worldY = k.root.position.y + 0.08;
    k.airborne.pendingFallDamage = isSpeedBoost ? 0 : fallDamage;
    k.airborne.fromHostileBlast = !isSpeedBoost;

    if (!isSpeedBoost) {
      k.chopCount = 0;
      k.chopTimer = 0;
      if (k.task === 'chopping_tree' || k.task === 'constructing') {
        k.task = 'idle';
        k.targetTreeId = null;
        k.targetHutId = null;
      }
    }
    return true;
  };

  const scheduleKnightDelayedBounce = (
    knightId: string,
    delaySeconds: number,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    directDamage: number,
    fallDamage: number,
  ): boolean => {
    const k = knights.get(knightId);
    if (!k || k.inHutId) return false;
    k.pendingLightningBounce = {
      timer: Math.max(0.06, delaySeconds),
      dirX,
      dirZ,
      horizontalSpeed,
      verticalSpeed,
      directDamage,
      fallDamage,
    };
    return true;
  };

  const drainInitialMana = (maxAmount: number): number => {
    if (maxAmount <= 0 || totalMana <= 0) return 0;
    const taken = Math.min(totalMana, maxAmount);
    totalMana = Math.max(0, totalMana - taken);
    return taken;
  };

  const addMana = (amount: number) => {
    if (amount <= 0) return;
    totalMana += amount;
  };

  const spendMana = (amount: number): boolean => {
    if (totalMana < amount) return false;
    totalMana = Math.max(0, totalMana - amount);
    return true;
  };

  const loseManaFraction = (fraction: number): number => {
    const lost = totalMana * Math.max(0, Math.min(1, fraction));
    totalMana = Math.max(0, totalMana - lost);
    return Math.round(lost);
  };

  const update = (
    delta: number,
    elapsed: number,
    camera: THREE.Camera,
    guardContext: KnightGuardContext,
    onNotice?: (message: string) => void,
  ) => {
    const dt = Math.min(delta, 0.08);

    // Compute camera-relative horizontal basis once per frame for 8-directional Knight sprites
    _camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    _camRight.y = 0;
    if (_camRight.lengthSq() > 1e-6) _camRight.normalize();
    else _camRight.set(1, 0, 0);

    camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() > 1e-6) _camForward.normalize();
    else _camForward.set(0, 0, -1);

    // Pre-collect guarding knights so they evenly surround the General in a circle
    const guards: KnightState[] = [];
    for (const k of knights.values()) {
      if (!k.inHutId && k.task === 'guard_general') {
        guards.push(k);
      }
    }

    const performFistStrike = (
      k: KnightState,
      enemy: EnemyTarget,
      elapsedTime: number,
    ) => {
      const dx = enemy.position.x - k.root.position.x;
      const dz = enemy.position.z - k.root.position.z;
      setKnightFacingToward(k, dx, dz);

      const attackFrame = getAnimationFrame(
        k,
        'attack',
        Math.floor((elapsedTime + k.animOffset) * 11),
        8,
      );
      applyKnightPose(k, 'attack', attackFrame);
      k.sprite.position.y = 0.02;

      if (k.attackCooldown <= 0) {
        k.attackCooldown = getRoleAttackCooldown(k.role);
        k.punchAnimTimer = 0.24;
        let nearbyGroup = 0;
        for (const ally of knights.values()) {
          if (
            !ally.inHutId &&
            !ally.isGhost &&
            ally.root.position.distanceTo(enemy.position) <= 4.2
          ) {
            nearbyGroup++;
          }
        }
        const defenderWeakScale = enemy.weakScale ?? ENEMY_WEAK_SCALE;
        const rawDmg = computeCombatDamage(
          getRoleStrength(k.role),
          defenderWeakScale,
          nearbyGroup,
        );
        // Ghost Knights / Ghost Warriors / Ghost General deal weak punch damage but still shove enemies (can push Generals into water!)
        const dmg = k.isGhost
          ? Math.max(0.18, rawDmg * (k.role === 'warrior' ? 0.22 : 0.35))
          : rawDmg;
        guardContext.onDamageEnemy(enemy.id, dmg);
        guardContext.onPlayPunch?.(k.root.position);
        if (k.isGhost) {
          guardContext.onPushEnemy?.(enemy.id, dx, dz, enemy.isGeneral ? 1.85 : 1.45);
        }
      }
    };

    const performFistStrikeOnWildman = (
      k: KnightState,
      wildman: WildmanTarget,
      elapsedTime: number,
    ) => {
      const dx = wildman.position.x - k.root.position.x;
      const dz = wildman.position.z - k.root.position.z;
      setKnightFacingToward(k, dx, dz);

      const attackFrame = getAnimationFrame(
        k,
        'attack',
        Math.floor((elapsedTime + k.animOffset) * 11),
        8,
      );
      applyKnightPose(k, 'attack', attackFrame);
      k.sprite.position.y = 0.02;

      if (k.attackCooldown <= 0) {
        k.attackCooldown = getRoleAttackCooldown(k.role);
        k.punchAnimTimer = 0.24;
        let nearbyGroup = 0;
        for (const ally of knights.values()) {
          if (
            !ally.inHutId &&
            !ally.isGhost &&
            ally.root.position.distanceTo(wildman.position) <= 4.2
          ) {
            nearbyGroup++;
          }
        }
        const rawDmg = computeCombatDamage(
          getRoleStrength(k.role),
          KNIGHT_WEAK_SCALE,
          nearbyGroup,
        );
        const dmg = k.isGhost
          ? Math.max(0.18, rawDmg * (k.role === 'warrior' ? 0.22 : 0.35))
          : rawDmg;
        guardContext.onDamageWildman(wildman.id, dmg);
        guardContext.onPlayPunch?.(k.root.position);
      }
    };

    const tryFirewarriorRangedBlast = (
      k: KnightState,
      originPos: THREE.Vector3,
      targetPos: THREE.Vector3,
      inTower = false,
    ): boolean => {
      if (k.role !== 'firewarrior' || !guardContext.onFirewarriorBlast) {
        return false;
      }
      if (k.fireBlastCooldown > 0) return false;
      // Original: SW_FIRE_RATE=25 (ground), SW_BLAST_RATE_TOWER=100 (tower)
      k.fireBlastCooldown = inTower
        ? FIREWARRIOR_BLAST_TOWER_COOLDOWN
        : FIREWARRIOR_BLAST_COOLDOWN;
      k.punchAnimTimer = 0.42;
      setKnightFacingToward(
        k,
        targetPos.x - originPos.x,
        targetPos.z - originPos.z,
      );
      if (!k.inHutId) {
        applyKnightPose(k, 'attack', 0);
      }
      guardContext.onFirewarriorBlast(originPos.clone(), targetPos, k.isGhost, inTower);
      return true;
    };

    const levelMap = terrain.getLevelMap();
    const waterY = levelMap.waterY;
    const seaLevelWord = levelMap.seaLevelWord;

    // Maintain outdoor perimeter queues for Training Huts (train 1 at a time, unlimited lineup outside!)
    const trainingQueuesByHut = new Map<string, KnightState[]>();
    for (const k of knights.values()) {
      if (!k.inHutId && k.task === 'queue_training' && k.targetHutId) {
        let arr = trainingQueuesByHut.get(k.targetHutId);
        if (!arr) {
          arr = [];
          trainingQueuesByHut.set(k.targetHutId, arr);
        }
        arr.push(k);
      }
    }
    for (const [hutId, queuedList] of trainingQueuesByHut.entries()) {
      const hut = hutSystem.getHutById(hutId);
      if (
        !hut ||
        hut.team !== 1 ||
        hut.stage === 0 ||
        (hut.kind !== 'warrior_hut' && hut.kind !== 'firewarrior_hut')
      ) {
        for (const qk of queuedList) {
          qk.task = 'idle';
          qk.targetHutId = null;
          qk.waypoints = [];
        }
        continue;
      }
      queuedList.sort((a, b) => a.trainingQueueOrder - b.trainingQueueOrder);
      if (
        hut.occupantIds.length === 0 &&
        !isAnyKnightEnteringTrainingHut(hutId)
      ) {
        const nextTrainee = queuedList.shift();
        if (nextTrainee && !nextTrainee.airborne.active) {
          nextTrainee.task = 'enter_hut';
          nextTrainee.targetHutId = hut.id;
          routeKnightTo(nextTrainee, hut.doorPosition);
        }
      }
      for (let i = 0; i < queuedList.length; i++) {
        const qk = queuedList[i];
        if (qk.airborne.active) continue;
        const spot = getTrainingQueueSpot(hut, i);
        const distToSpot = Math.hypot(
          qk.root.position.x - spot.x,
          qk.root.position.z - spot.z,
        );
        if (qk.waypoints.length === 0) {
          if (distToSpot > 0.65) {
            routeKnightTo(qk, spot);
          } else {
            setKnightFacingToward(
              qk,
              hut.position.x - qk.root.position.x,
              hut.position.z - qk.root.position.z,
            );
          }
        }
      }
    }

    let ghostExpiredSfxPlayed = false;
    for (const k of Array.from(knights.values())) {
      if (k.isGhost) {
        k.ghostLifetime -= dt;
        if (k.ghostLifetime <= 0) {
          destroyKnight(k, !ghostExpiredSfxPlayed);
          ghostExpiredSfxPlayed = true;
          continue;
        }
        if (k.ghostBloomSprite) {
          const pulse = 1 + Math.sin(elapsed * 4.2 + k.animOffset) * 0.09;
          const bw = k.ghostGeneral ? 2.35 : 1.85;
          const bh = k.ghostGeneral ? 2.75 : 2.2;
          k.ghostBloomSprite.scale.set(bw * pulse, bh * pulse, 1);
          k.ghostBloomSprite.position.y =
            (k.ghostGeneral ? 1.25 : 1.0) +
            Math.sin(elapsed * 3.1 + k.animOffset) * 0.08;
        }
      }

      k.attackCooldown = Math.max(0, k.attackCooldown - dt);
      k.fireBlastCooldown = Math.max(0, k.fireBlastCooldown - dt);
      k.punchAnimTimer = Math.max(0, k.punchAnimTimer - dt);
      if (k.magicalShieldTimer > 0) {
        k.magicalShieldTimer = Math.max(0, k.magicalShieldTimer - dt);
      }

      if (k.inHutId) {
        k.shieldMesh.visible = false;
        const garrisonHut = hutSystem.getHutById(k.inHutId);
        if (!garrisonHut) {
          // Safety release if the housing building disappeared without ejecting
          k.inHutId = null;
          k.root.visible = true;
          k.sprite.position.y = 0.02;
          k.shadowMesh.visible = !k.isGhost;
          syncSample(k);
          k.task = 'idle';
          k.targetHutId = null;
          k.waypoints = [];
        } else {
          // Resting Knights generate 34.6 mana/min in Small Huts, with higher bonus in Medium (+15%) and Large (+35%) Huts
          const restingHutMult =
            k.role === 'knight' &&
            garrisonHut.kind === 'hut' &&
            garrisonHut.stage !== 0
              ? HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL[garrisonHut.stage]
              : 1.0;
          if (!k.isGhost) {
            generatedManaBuffer +=
              (k.role === 'knight'
                ? KNIGHT_ACTIVE_MANA_RATE * restingHutMult
                : getRoleActiveManaRate(k.role)) * dt;
          }

          // Guard Tower special mechanics + visible lookout standing inside transparent pod windows
          if (garrisonHut.kind === 'guard_tower' && garrisonHut.stage > 0) {
            k.root.visible = true;
            k.shadowMesh.visible = false;
            k.selectRing.visible = false;
            k.selectPulseRing.visible = false;
            k.selectGlowSprite.visible = false;
            k.guardRing.visible = false;
            k.hoverRing.visible = false;
            k.root.position.set(
              garrisonHut.position.x,
              garrisonHut.position.y + 3.68,
              garrisonHut.position.z,
            );
            k.sprite.position.y = 0;
            if (k.role === 'firewarrior' && k.punchAnimTimer > 0) {
              const castFrame = Math.min(
                3,
                Math.max(0, Math.floor(((0.42 - k.punchAnimTimer) / 0.42) * 4)),
              );
              applyKnightPose(k, 'attack', castFrame);
            } else {
              applyKnightPose(k, 'stand', 0);
            }
            let intruderNear = false;
            for (const enemy of guardContext.enemies) {
              if (!enemy.alive) continue;
              if (
                enemy.position.distanceTo(garrisonHut.position) <=
                WARRIOR_CALL_TO_ARMS_RADIUS
              ) {
                intruderNear = true;
                break;
              }
            }
            if (intruderNear) {
              const prevAlarm = garrisonHut.alarmTimer;
              if (k.role === 'warrior') {
                hutSystem.setGuardTowerAlarm(
                  garrisonHut.id,
                  true,
                  WARRIOR_ALARM_DURATION,
                );
              }
              const lastChime = lastTowerAlarmChimeAt.get(garrisonHut.id) ?? -99;
              if (
                (k.role === 'warrior' && prevAlarm <= 0.1) ||
                elapsed - lastChime > 11.5
              ) {
                lastTowerAlarmChimeAt.set(garrisonHut.id, elapsed);
                guardContext.onThreeBellAlarm?.(garrisonHut.id);
                if (k.role === 'warrior') {
                  onNotice?.(
                    'Three-bell alarm! Warrior lookout spotted enemies — press [B] for Call to Arms!',
                  );
                }
              }
            }

            if (k.role === 'firewarrior') {
              const towerRange = getFirewarriorBlastRange(
                garrisonHut.position.y + 3.2,
                true,
              );
              let bestTarget: EnemyTarget | null = null;
              let bestDist = towerRange;
              for (const enemy of guardContext.enemies) {
                if (!enemy.alive) continue;
                const d = enemy.position.distanceTo(garrisonHut.position);
                if (d <= bestDist) {
                  bestDist = d;
                  bestTarget = enemy;
                }
              }
              if (bestTarget && k.fireBlastCooldown <= 0) {
                const towerOrigin = new THREE.Vector3(
                  garrisonHut.position.x,
                  garrisonHut.position.y + 4.2,
                  garrisonHut.position.z,
                );
                if (
                  tryFirewarriorRangedBlast(k, towerOrigin, bestTarget.position, true)
                ) {
                  applyKnightPose(k, 'attack', 0);
                }
              }
            }
          } else if (
            garrisonHut.kind === 'hut' &&
            garrisonHut.stage > 0 &&
            k.role === 'firewarrior'
          ) {
            // Defensive Hut Garrison: Firewarriors shoot fireballs safely from cover
            // until enemies destroy or swarm the Hut!
            let swarmCount = 0;
            const hutRange = getFirewarriorBlastRange(
              garrisonHut.position.y + 1.8,
              false,
            );
            let bestTarget: EnemyTarget | null = null;
            let bestDist = hutRange;
            for (const enemy of guardContext.enemies) {
              if (!enemy.alive) continue;
              const d = enemy.position.distanceTo(garrisonHut.position);
              if (d <= HUT_SWARM_RADIUS) {
                swarmCount++;
              }
              if (d <= bestDist) {
                bestDist = d;
                bestTarget = enemy;
              }
            }
            if (swarmCount >= HUT_SWARM_ENEMY_COUNT) {
              emergeKnightFromHut(k);
              onNotice?.(
                'Enemies swarmed your Hut — garrisoned Firewarrior forced out!',
              );
            } else if (bestTarget && k.fireBlastCooldown <= 0) {
              const hutOrigin = new THREE.Vector3(
                garrisonHut.position.x,
                garrisonHut.position.y + 2.6,
                garrisonHut.position.z,
              );
              tryFirewarriorRangedBlast(k, hutOrigin, bestTarget.position, true);
            }
          }
          continue;
        }
      }

      k.shadowMesh.visible = !k.isGhost;
      if (k.carryingWood) {
        k.carryWoodTimer += dt;
        if (k.carryWoodTimer >= 10.0) {
          dropCarriedWoodAtKnight(k);
          if (k.task === 'deliver_to_hut') {
            k.targetHutId = null;
            k.waypoints = [];
            if (!advanceKnightActionQueue(k)) {
              k.task = 'idle';
            }
          }
        }
      } else {
        k.carryWoodTimer = 0;
      }

      k.shieldMesh.visible = k.magicalShieldTimer > 0;
      if (k.shieldMesh.visible) {
        const sPulse = 0.96 + Math.sin(elapsed * 5.2 + k.animOffset) * 0.06;
        k.shieldMesh.scale.setScalar(sPulse);
        k.shieldMesh.position.y = k.airborne.active
          ? 1.05 + Math.max(0, k.airborne.worldY - k.root.position.y)
          : 1.05;
      }

      // Friendly direct Lightning hit: brief electric shock pause, then delayed bounce away
      if (k.pendingLightningBounce) {
        k.pendingLightningBounce.timer -= dt;
        k.sprite.position.x = Math.sin(elapsed * 58 + k.animOffset) * 0.08;
        if (k.pendingLightningBounce.timer <= 0) {
          const b = k.pendingLightningBounce;
          k.pendingLightningBounce = null;
          k.sprite.position.x = 0;
          launchKnightByBlast(
            k.id,
            b.dirX,
            b.dirZ,
            b.horizontalSpeed,
            b.verticalSpeed,
            b.directDamage,
            b.fallDamage,
            false,
          );
          if (!knights.has(k.id)) continue;
        } else {
          if (!k.isGhost) {
            generatedManaBuffer += getRoleActiveManaRate(k.role) * dt;
          }
          continue;
        }
      } else if (k.sprite.position.x !== 0) {
        k.sprite.position.x = 0;
      }

      // Ballistic Blast launch / Speed Boost airborne physics (drowns in water, 700 fall dmg on hostile landing)
      if (k.airborne.active) {
        if (!k.isGhost) {
          generatedManaBuffer += getRoleActiveManaRate(k.role) * dt;
        }
        setKnightFacingToward(k, k.airborne.vx, k.airborne.vz);
        const tumbleFrame = getAnimationFrame(
          k,
          'airborne',
          Math.floor((elapsed + k.animOffset) * 12),
          4,
        );
        applyKnightPose(k, 'airborne', tumbleFrame);

        // Populous mechanic: Firewarriors caught spinning mid-air (e.g. in a Tornado) can still fire fireballs!
        if (
          k.role === 'firewarrior' &&
          k.fireBlastCooldown <= 0 &&
          guardContext.onFirewarriorBlast
        ) {
          let spinTarget: THREE.Vector3 | null = null;
          let spinBestDist = getFirewarriorBlastRange(k.airborne.worldY, false);
          for (const enemy of guardContext.enemies) {
            if (!enemy.alive) continue;
            const d = Math.hypot(
              enemy.position.x - k.root.position.x,
              enemy.position.z - k.root.position.z,
            );
            if (d < spinBestDist) {
              spinBestDist = d;
              spinTarget = enemy.position;
            }
          }
          if (spinTarget) {
            k.fireBlastCooldown = FIREWARRIOR_BLAST_COOLDOWN;
            guardContext.onFirewarriorBlast(
              new THREE.Vector3(
                k.root.position.x,
                k.airborne.worldY + 0.9,
                k.root.position.z,
              ),
              spinTarget.clone(),
              k.isGhost,
            );
          }
        }

        const nx = THREE.MathUtils.clamp(
          k.root.position.x + k.airborne.vx * dt,
          -(WORLD_HALF - 1.2),
          WORLD_HALF - 1.2,
        );
        const nz = THREE.MathUtils.clamp(
          k.root.position.z + k.airborne.vz * dt,
          WORLD_MIN_Z + 1.2,
          WORLD_MAX_Z - 1.2,
        );
        k.airborne.vy -= BLAST_GRAVITY * dt;
        k.airborne.worldY += k.airborne.vy * dt;

        const sample = terrain.sampleHeight(nx, nz);
        const overWater = !sample || sample.word <= seaLevelWord + 8;

        if (overWater) {
          k.root.position.set(nx, waterY, nz);
          const heightAboveWater = Math.max(0, k.airborne.worldY - waterY);
          k.sprite.position.y = 0.02 + heightAboveWater;
          k.shadowMesh.scale.setScalar(
            Math.max(0.35, 1 - heightAboveWater * 0.09),
          );

          if (k.airborne.worldY <= waterY && k.airborne.vy <= 0) {
            guardContext.onUnitDrowned?.(nx, waterY, nz);
            onNotice?.('A Brave was launched into the water and drowned!');
            destroyKnight(k);
            continue;
          }
        } else {
          k.root.position.set(nx, sample.y, nz);
          const heightAbove = Math.max(0, k.airborne.worldY - sample.y);
          k.sprite.position.y = 0.02 + heightAbove;
          k.shadowMesh.scale.setScalar(Math.max(0.4, 1 - heightAbove * 0.09));

          if (k.airborne.worldY <= sample.y && k.airborne.vy <= 0) {
            k.airborne.active = false;
            k.sprite.position.y = 0.02;
            k.shadowMesh.scale.setScalar(1);
            syncSample(k);

            if (k.airborne.pendingFallDamage > 0) {
              const dmgDisplay = Math.round(k.airborne.pendingFallDamage * 100);
              const died = damageKnight(k.id, k.airborne.pendingFallDamage);
              if (died) {
                onNotice?.(`Brave fell to ${dmgDisplay} blast impact damage!`);
                continue;
              } else {
                onNotice?.(
                  `Brave survived indirect blast (${dmgDisplay} impact damage).`,
                );
              }
            }
          }
        }

        const isSelected = selectedIds.has(k.id);
        updateKnightSelectionRing(k, isSelected, true, dt, elapsed);
        k.guardRing.visible = k.task === 'guard_general';
        k.hoverRing.visible = false;
        continue;
      }

      // Grounded water-drowning safety check (e.g., terrain sunk into water by Erode or after Blast)
      {
        const groundSample = terrain.sampleHeight(
          k.root.position.x,
          k.root.position.z,
        );
        if (!groundSample || groundSample.word <= seaLevelWord + 8) {
          guardContext.onUnitDrowned?.(
            k.root.position.x,
            waterY,
            k.root.position.z,
          );
          onNotice?.('A follower sunk into the water and drowned!');
          destroyKnight(k);
          continue;
        }
      }

      // Direct attack-enemy task: Warriors charge in melee, Firewarriors cast ranged AoE Blast!
      if (k.task === 'attack_enemy') {
        const targetEnemy =
          guardContext.enemies.find(
            (e) => e.alive && e.id === k.targetEnemyId,
          ) ?? null;

        if (!targetEnemy) {
          k.targetEnemyId = null;
          if (k.attackMoveTarget && routeKnightTo(k, k.attackMoveTarget)) {
            k.task = 'attack_move';
          } else if (!advanceKnightActionQueue(k)) {
            k.attackMoveTarget = null;
            k.task = 'idle';
          }
        } else {
          const dx = targetEnemy.position.x - k.root.position.x;
          const dz = targetEnemy.position.z - k.root.position.z;
          const dist = Math.hypot(dx, dz);
          setKnightFacingToward(k, dx, dz);

          const unitSpeed = getRoleMoveSpeed(k.role);
          const fireRange =
            k.role === 'firewarrior'
              ? getFirewarriorBlastRange(k.root.position.y, false)
              : 0;

          if (k.role === 'firewarrior' && dist <= fireRange && dist > 2.2) {
            k.sprite.position.y = 0.02;
            if (k.fireBlastCooldown <= 0) {
              tryFirewarriorRangedBlast(
                k,
                k.root.position,
                targetEnemy.position,
              );
            } else if (k.punchAnimTimer > 0) {
              const castFrame = Math.min(
                3,
                Math.max(0, Math.floor(((0.42 - k.punchAnimTimer) / 0.42) * 4)),
              );
              applyKnightPose(k, 'attack', castFrame);
            } else {
              applyKnightPose(k, 'stand', 0);
            }
          } else if (dist > (k.role === 'firewarrior' ? fireRange * 0.88 : 1.48)) {
            k.sprite.position.y = 0.02;
            const step = unitSpeed * 1.05 * dt;
            const baseAngle = Math.atan2(dz, dx);
            const steerOffsets = [0, 0.72, -0.72, 1.35, -1.35];
            for (const angOff of steerOffsets) {
              const a = baseAngle + angOff;
              const nx = k.root.position.x + Math.cos(a) * step;
              const nz = k.root.position.z + Math.sin(a) * step;
              const s = terrain.sampleHeight(nx, nz);
              if (
                s &&
                s.walkable &&
                Math.abs(s.y - k.root.position.y) <= 0.65 &&
                !hutSystem.isPointBlockedByWall(nx, nz)
              ) {
                k.root.position.set(nx, s.y, nz);
                syncSample(k);
                break;
              }
            }
            const walkStep = getAnimationFrame(
              k,
              k.carryingWood ? 'carry_walk' : 'walk',
              Math.floor((elapsed + k.animOffset) * 10),
              4,
            );
            applyKnightPose(k, k.carryingWood ? 'carry_walk' : 'walk', walkStep);
          } else {
            performFistStrike(k, targetEnemy, elapsed);
          }

          if (!k.isGhost) {
            generatedManaBuffer += getRoleActiveManaRate(k.role) * dt;
          }
          const isSelected = selectedIds.has(k.id);
          updateKnightSelectionRing(k, isSelected, true, dt, elapsed);
          k.guardRing.visible = false;
          k.hoverRing.visible = k.id === hoveredId && !isSelected;
          continue;
        }
      }

      // Direct attack-building task: Warriors knock down enemy buildings fast; Firewarriors blast them from range!
      if (k.task === 'attack_building') {
        const targetHut = k.targetBuildingId
          ? hutSystem.getHutById(k.targetBuildingId)
          : null;
        if (!targetHut || targetHut.team === 1) {
          k.targetBuildingId = null;
          if (k.attackMoveTarget && routeKnightTo(k, k.attackMoveTarget)) {
            k.task = 'attack_move';
          } else if (!advanceKnightActionQueue(k)) {
            k.attackMoveTarget = null;
            k.task = 'idle';
          }
        } else {
          const dx = targetHut.position.x - k.root.position.x;
          const dz = targetHut.position.z - k.root.position.z;
          const dist = Math.hypot(dx, dz);
          setKnightFacingToward(k, dx, dz);
          const unitSpeed = getRoleMoveSpeed(k.role);
          const fireRange =
            k.role === 'firewarrior'
              ? getFirewarriorBlastRange(k.root.position.y, false)
              : 0;

          if (k.role === 'firewarrior' && dist <= fireRange) {
            k.sprite.position.y = 0.02;
            if (k.fireBlastCooldown <= 0) {
              tryFirewarriorRangedBlast(
                k,
                k.root.position,
                targetHut.position,
              );
            } else if (k.punchAnimTimer > 0) {
              const castFrame = Math.min(
                3,
                Math.max(0, Math.floor(((0.42 - k.punchAnimTimer) / 0.42) * 4)),
              );
              applyKnightPose(k, 'attack', castFrame);
            } else {
              applyKnightPose(k, 'stand', 0);
            }
          } else if (dist > (k.role === 'firewarrior' ? fireRange * 0.88 : 3.2)) {
            k.sprite.position.y = 0.02;
            const step = unitSpeed * 1.04 * dt;
            const baseAngle = Math.atan2(dz, dx);
            const steerOffsets = [0, 0.72, -0.72, 1.35, -1.35];
            for (const angOff of steerOffsets) {
              const a = baseAngle + angOff;
              const nx = k.root.position.x + Math.cos(a) * step;
              const nz = k.root.position.z + Math.sin(a) * step;
              const s = terrain.sampleHeight(nx, nz);
              if (
                s &&
                s.walkable &&
                Math.abs(s.y - k.root.position.y) <= 0.65
              ) {
                k.root.position.set(nx, s.y, nz);
                syncSample(k);
                break;
              }
            }
            const walkStep = getAnimationFrame(
              k,
              'walk',
              Math.floor((elapsed + k.animOffset) * 10),
              4,
            );
            applyKnightPose(k, 'walk', walkStep);
          } else {
            const attackFrame = getAnimationFrame(
              k,
              'attack',
              Math.floor((elapsed + k.animOffset) * 11),
              8,
            );
            applyKnightPose(k, 'attack', attackFrame);
            k.sprite.position.y = 0.02;
            if (k.attackCooldown <= 0) {
              k.attackCooldown = getRoleAttackCooldown(k.role);
              const siegeDamage =
                k.role === 'warrior' ? WARRIOR_BUILDING_DAMAGE_PER_HIT : 0.2;
              const destroyed = guardContext.onDamageBuilding?.(
                targetHut.id,
                siegeDamage,
                k.role === 'warrior',
              );
              if (destroyed) {
                k.targetBuildingId = null;
                if (k.attackMoveTarget && routeKnightTo(k, k.attackMoveTarget)) {
                  k.task = 'attack_move';
                } else if (!advanceKnightActionQueue(k)) {
                  k.attackMoveTarget = null;
                  k.task = 'idle';
                }
              }
            }
          }

          if (!k.isGhost) {
            generatedManaBuffer += getRoleActiveManaRate(k.role) * dt;
          }
          const isSelected = selectedIds.has(k.id);
          updateKnightSelectionRing(k, isSelected, true, dt, elapsed);
          k.guardRing.visible = false;
          k.hoverRing.visible = k.id === hoveredId && !isSelected;
          continue;
        }
      }

      // Self-defense / direct attack-wildman task: fight back against Wildmen!
      if (k.task === 'attack_wildman') {
        const targetWildman =
          guardContext.wildmen.find((w) => w.id === k.targetWildmanId) ?? null;

        if (!targetWildman) {
          k.targetWildmanId = null;
          if (!advanceKnightActionQueue(k)) {
            k.task = 'idle';
          }
        } else {
          const dx = targetWildman.position.x - k.root.position.x;
          const dz = targetWildman.position.z - k.root.position.z;
          const dist = Math.hypot(dx, dz);
          setKnightFacingToward(k, dx, dz);

          const unitSpeed = getRoleMoveSpeed(k.role);
          const fireRange =
            k.role === 'firewarrior'
              ? getFirewarriorBlastRange(k.root.position.y, false)
              : 0;

          if (k.role === 'firewarrior' && dist <= fireRange && dist > 2.2) {
            if (k.fireBlastCooldown <= 0) {
              tryFirewarriorRangedBlast(
                k,
                k.root.position,
                targetWildman.position,
              );
            } else if (k.punchAnimTimer > 0) {
              const castFrame = Math.min(
                3,
                Math.max(0, Math.floor(((0.42 - k.punchAnimTimer) / 0.42) * 4)),
              );
              applyKnightPose(k, 'attack', castFrame);
            } else {
              applyKnightPose(k, 'stand', 0);
            }
          } else if (dist > 1.48) {
            k.sprite.position.y = 0.02;
            const step = unitSpeed * 1.05 * dt;
            const baseAngle = Math.atan2(dz, dx);
            const steerOffsets = [0, 0.72, -0.72, 1.35, -1.35];
            for (const angOff of steerOffsets) {
              const a = baseAngle + angOff;
              const nx = k.root.position.x + Math.cos(a) * step;
              const nz = k.root.position.z + Math.sin(a) * step;
              const s = terrain.sampleHeight(nx, nz);
              if (
                s &&
                s.walkable &&
                Math.abs(s.y - k.root.position.y) <= 0.65 &&
                !hutSystem.isPointBlockedByWall(nx, nz)
              ) {
                k.root.position.set(nx, s.y, nz);
                syncSample(k);
                break;
              }
            }
            const walkStep = getAnimationFrame(
              k,
              k.carryingWood ? 'carry_walk' : 'walk',
              Math.floor((elapsed + k.animOffset) * 10),
              4,
            );
            applyKnightPose(k, k.carryingWood ? 'carry_walk' : 'walk', walkStep);
          } else {
            performFistStrikeOnWildman(k, targetWildman, elapsed);
          }

          if (!k.isGhost) {
            generatedManaBuffer += getRoleActiveManaRate(k.role) * dt;
          }
          const isSelected = selectedIds.has(k.id);
          updateKnightSelectionRing(k, isSelected, true, dt, elapsed);
          k.guardRing.visible = false;
          k.hoverRing.visible = k.id === hoveredId && !isSelected;
          continue;
        }
      }

      // Guarding behavior: surround the General & intercept approaching Enemies!
      if (k.task === 'guard_general') {
        let guardActive = false;
        if (!guardContext.generalAlive) {
          k.waypoints = [];
          applyKnightPose(k, k.carryingWood ? 'carry_idle' : 'stand', 0);
        } else {
          const aggroRad =
            k.role === 'firewarrior'
              ? getFirewarriorBlastRange(k.root.position.y, false)
              : GUARD_AGGRO_RADIUS;
          let threat: EnemyTarget | null = null;
          let threatDist = aggroRad;
          for (const enemy of guardContext.enemies) {
            if (!enemy.alive) continue;
            const dGen = enemy.position.distanceTo(guardContext.generalPosition);
            if (dGen < threatDist) {
              threatDist = dGen;
              threat = enemy;
            }
          }

          if (threat) {
            guardActive = true;
            const dx = threat.position.x - k.root.position.x;
            const dz = threat.position.z - k.root.position.z;
            const dist = Math.hypot(dx, dz);
            setKnightFacingToward(k, dx, dz);
            const fireRange =
              k.role === 'firewarrior'
                ? getFirewarriorBlastRange(k.root.position.y, false)
                : 0;

            if (k.role === 'firewarrior' && dist <= fireRange && dist > 2.2) {
              if (k.fireBlastCooldown <= 0) {
                tryFirewarriorRangedBlast(
                  k,
                  k.root.position,
                  threat.position,
                );
              } else if (k.punchAnimTimer > 0) {
                const castFrame = Math.min(
                  3,
                  Math.max(0, Math.floor(((0.42 - k.punchAnimTimer) / 0.42) * 4)),
                );
                applyKnightPose(k, 'attack', castFrame);
              } else {
                applyKnightPose(k, 'stand', 0);
              }
            } else if (dist > 1.48) {
              k.sprite.position.y = 0.02;
              const step = getRoleMoveSpeed(k.role) * 1.05 * dt;
              const baseAngle = Math.atan2(dz, dx);
              const steerOffsets = [0, 0.72, -0.72, 1.35, -1.35];
              for (const angOff of steerOffsets) {
                const a = baseAngle + angOff;
                const nx = k.root.position.x + Math.cos(a) * step;
                const nz = k.root.position.z + Math.sin(a) * step;
                const s = terrain.sampleHeight(nx, nz);
                if (
                  s &&
                  s.walkable &&
                  Math.abs(s.y - k.root.position.y) <= 0.65 &&
                  !hutSystem.isPointBlockedByWall(nx, nz)
                ) {
                  k.root.position.set(nx, s.y, nz);
                  syncSample(k);
                  break;
                }
              }
              const walkStep = getAnimationFrame(
                k,
                k.carryingWood ? 'carry_walk' : 'walk',
                Math.floor((elapsed + k.animOffset) * 10),
                4,
              );
              applyKnightPose(k, k.carryingWood ? 'carry_walk' : 'walk', walkStep);
            } else {
              performFistStrike(k, threat, elapsed);
            }
          } else {
            k.sprite.position.y = 0.02;
            const idx = guards.indexOf(k);
            const total = Math.max(1, guards.length);
            const angle = (idx / total) * Math.PI * 2 + Math.PI / 4;
            const slotX =
              guardContext.generalPosition.x + Math.cos(angle) * GUARD_RING_RADIUS;
            const slotZ =
              guardContext.generalPosition.z + Math.sin(angle) * GUARD_RING_RADIUS;
            const dx = slotX - k.root.position.x;
            const dz = slotZ - k.root.position.z;
            const dist = Math.hypot(dx, dz);

            if (dist > 0.28) {
              guardActive = true;
              const step = Math.min(dist, getRoleMoveSpeed(k.role) * 1.08 * dt);
              const baseAngle = Math.atan2(dz, dx);
              const steerOffsets = [0, 0.72, -0.72, 1.35, -1.35];
              for (const angOff of steerOffsets) {
                const a = baseAngle + angOff;
                const nx = k.root.position.x + Math.cos(a) * step;
                const nz = k.root.position.z + Math.sin(a) * step;
                const s = terrain.sampleHeight(nx, nz);
                if (
                  s &&
                  s.walkable &&
                  Math.abs(s.y - k.root.position.y) <= 0.65 &&
                  !hutSystem.isPointBlockedByWall(nx, nz)
                ) {
                  k.root.position.set(nx, s.y, nz);
                  syncSample(k);
                  break;
                }
              }
              setKnightFacingToward(k, dx, dz);
              const walkStep = getAnimationFrame(
                k,
                k.carryingWood ? 'carry_walk' : 'walk',
                Math.floor((elapsed + k.animOffset) * 10),
                4,
              );
              applyKnightPose(k, k.carryingWood ? 'carry_walk' : 'walk', walkStep);
            } else {
              setKnightFacingToward(k, Math.cos(angle), Math.sin(angle));
              applyKnightPose(k, k.carryingWood ? 'carry_idle' : 'stand', 0);
            }
          }
        }

        if (!k.isGhost) {
          generatedManaBuffer +=
            (guardActive
              ? getRoleActiveManaRate(k.role)
              : FOLLOWER_IDLE_MANA_RATE) * dt;
        }

        const isSelected = selectedIds.has(k.id);
        updateKnightSelectionRing(k, isSelected, true, dt, elapsed);
        k.guardRing.visible = true;
        k.hoverRing.visible = k.id === hoveredId && !isSelected;
        continue;
      }

      k.guardRing.visible = false;

      // Attack-move scanner: intercept nearby hostile enemies or enemy buildings while advancing
      if (k.task === 'attack_move') {
        let bestEnemy: EnemyTarget | null = null;
        let bestEnemyDist = k.role === 'firewarrior' ? 18 : 14.5;
        for (const enemy of guardContext.enemies) {
          if (!enemy.alive) continue;
          const d = enemy.position.distanceTo(k.root.position);
          if (d < bestEnemyDist) {
            bestEnemyDist = d;
            bestEnemy = enemy;
          }
        }
        if (bestEnemy) {
          k.task = 'attack_enemy';
          k.targetEnemyId = bestEnemy.id;
          k.waypoints = [];
        } else {
          let bestBldg: HutEntity | null = null;
          let bestBldgDist = 11.5;
          for (const h of hutSystem.getAllHuts()) {
            if (h.team === 1) continue;
            const d = h.position.distanceTo(k.root.position);
            if (d < bestBldgDist) {
              bestBldgDist = d;
              bestBldg = h;
            }
          }
          if (bestBldg) {
            k.task = 'attack_building';
            k.targetBuildingId = bestBldg.id;
            k.waypoints = [];
          }
        }
      }

      const isMoving = k.waypoints.length > 0;
      const isWorking =
        isMoving ||
        k.task === 'attack_move' ||
        k.task === 'gather_wood' ||
        k.task === 'chopping_tree' ||
        k.task === 'deliver_to_hut' ||
        k.task === 'constructing' ||
        k.task === 'enter_hut' ||
        k.task === 'queue_training' ||
        k.task === 'patrol';
      if (!k.isGhost) {
        generatedManaBuffer +=
          (isWorking ? getRoleActiveManaRate(k.role) : FOLLOWER_IDLE_MANA_RATE) *
          dt;
      }

      if (isMoving) {
        const target = k.waypoints[0];
        const dx = target.x - k.root.position.x;
        const dz = target.z - k.root.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.02) {
          setKnightFacingToward(k, dx, dz, dt);
        }

        const step = getRoleMoveSpeed(k.role) * dt;
        const nextX =
          dist <= step ? target.x : k.root.position.x + (dx / dist) * step;
        const nextZ =
          dist <= step ? target.z : k.root.position.z + (dz / dist) * step;

        if (hutSystem.isPointBlockedByWall(nextX, nextZ)) {
          k.waypoints = [];
          if (k.task === 'move' || k.task === 'attack_move') {
            if (k.dropWoodOnArrive && k.carryingWood) {
              dropCarriedWoodAtKnight(k);
            }
            k.dropWoodOnArrive = false;
            k.attackMoveTarget = null;
            if (!advanceKnightActionQueue(k)) {
              k.task = 'idle';
            }
          }
        } else if (dist <= step) {
          k.root.position.x = target.x;
          k.root.position.z = target.z;
          k.waypoints.shift();
        } else {
          k.root.position.x = nextX;
          k.root.position.z = nextZ;
        }

        const sample = terrain.sampleHeight(k.root.position.x, k.root.position.z);
        if (sample) {
          k.root.position.y = sample.y;
          k.gx = sample.gx;
          k.gz = sample.gz;
          k.word = sample.word;
          k.zoneLabel = sample.zoneLabel;
          _quatTarget.setFromUnitVectors(_up, sample.normal);
          k.groundAnchor.quaternion.slerp(_quatTarget, 1 - Math.exp(-14 * dt));
        }

        if (k.id === primarySelectedId && k.task !== 'patrol') {
          rebuildSelectedPathLine();
        }
      } else {
        // Keep stationary units grounded when terrain deforms underneath (Flatten, Raise, Earthquake, Volcano)
        const sample = terrain.sampleHeight(k.root.position.x, k.root.position.z);
        if (sample) {
          k.root.position.y = sample.y;
          k.gx = sample.gx;
          k.gz = sample.gz;
          k.word = sample.word;
          k.zoneLabel = sample.zoneLabel;
          _quatTarget.setFromUnitVectors(_up, sample.normal);
          k.groundAnchor.quaternion.slerp(_quatTarget, 1 - Math.exp(-14 * dt));
        }
      }

      k.sprite.position.y = 0.02;

      // Arrival & ongoing task work logic
      if (k.waypoints.length === 0) {
        if (k.task === 'patrol' && k.patrolLoop.length > 0) {
          k.patrolCursor = (k.patrolCursor + 1) % k.patrolLoop.length;
          k.waypoints.push(k.patrolLoop[k.patrolCursor].clone());
        } else if (k.task === 'gather_wood') {
          if (k.targetTreeId) {
            const tree = woodSystem.getTreeById(k.targetTreeId);
            if (
              tree &&
              tree.woodRemaining > 0 &&
              k.root.position.distanceTo(tree.position) <= INTERACT_DIST + 2.4
            ) {
              // Begin 4-chop cycle for 1 log!
              k.task = 'chopping_tree';
              k.chopCount = 0;
              k.chopTimer = 0;
            } else {
              k.targetTreeId = null;
              const hut = k.targetHutId ? hutSystem.getHutById(k.targetHutId) : null;
              if (hutNeedsWoodDelivery(hut, Boolean(k.targetHutId))) {
                if (!sendKnightToNearestWoodForHut(k, hut)) {
                  k.targetHutId = null;
                  if (!advanceKnightActionQueue(k)) {
                    k.task = 'idle';
                  }
                }
              } else {
                k.targetHutId = null;
                if (!advanceKnightActionQueue(k)) {
                  k.task = 'idle';
                }
              }
            }
          } else if (k.targetPileId) {
            const pile = woodSystem.getPileById(k.targetPileId);
            const inRange = Boolean(
              pile &&
                pile.woodCount > 0 &&
                k.root.position.distanceTo(pile.position) <= INTERACT_DIST + 2.2,
            );
            const harvested = inRange ? woodSystem.takeFromPile(k.targetPileId) : false;
            k.targetPileId = null;
            if (harvested) {
              k.carryingWood = true;
              k.carryWoodTimer = 0;
              if (k.actionQueue.length > 0) {
                k.targetHutId = null;
                if (!advanceKnightActionQueue(k)) {
                  k.task = 'idle';
                }
              } else {
                const assignedHut = k.targetHutId
                  ? hutSystem.getHutById(k.targetHutId)
                  : hutSystem.findNearestUnfinishedHut(k.root.position);
                if (
                  hutNeedsWoodDelivery(assignedHut, Boolean(k.targetHutId)) &&
                  (k.root.position.distanceTo(assignedHut.doorPosition) <=
                    INTERACT_DIST + 2.0 ||
                    routeKnightTo(k, assignedHut.doorPosition))
                ) {
                  k.task = 'deliver_to_hut';
                  k.targetHutId = assignedHut.id;
                } else {
                  k.task = 'idle';
                  k.targetHutId = null;
                }
              }
            } else {
              k.targetHutId = null;
              if (!advanceKnightActionQueue(k)) {
                k.task = 'idle';
              }
            }
          } else {
            k.targetHutId = null;
            if (!advanceKnightActionQueue(k)) {
              k.task = 'idle';
            }
          }
        } else if (k.task === 'chopping_tree') {
          const tree = k.targetTreeId ? woodSystem.getTreeById(k.targetTreeId) : null;
          if (
            !tree ||
            tree.woodRemaining <= 0 ||
            k.root.position.distanceTo(tree.position) > INTERACT_DIST + 2.6
          ) {
            k.chopCount = 0;
            k.chopTimer = 0;
            k.targetTreeId = null;
            const hut = k.targetHutId ? hutSystem.getHutById(k.targetHutId) : null;
            if (hutNeedsWoodDelivery(hut, Boolean(k.targetHutId))) {
              if (!sendKnightToNearestWoodForHut(k, hut)) {
                k.targetHutId = null;
                if (!advanceKnightActionQueue(k)) {
                  k.task = 'idle';
                }
              }
            } else {
              k.targetHutId = null;
              if (!advanceKnightActionQueue(k)) {
                k.task = 'idle';
              }
            }
          } else {
            setKnightFacingToward(
              k,
              tree.position.x - k.root.position.x,
              tree.position.z - k.root.position.z,
            );
            k.chopTimer += dt;

            if (k.chopTimer >= KNIGHT_CHOP_DURATION) {
              k.chopTimer -= KNIGHT_CHOP_DURATION;
              k.chopCount += 1;
              woodSystem.nudgeTree(tree.id);

              if (k.chopCount >= KNIGHT_CHOPS_PER_LOG) {
                k.chopCount = 0;
                k.chopTimer = 0;
                const harvested = woodSystem.harvestFromTree(tree.id);
                k.targetTreeId = null;
                if (harvested) {
                  k.carryingWood = true;
                  k.carryWoodTimer = 0;
                  if (k.actionQueue.length > 0) {
                    k.targetHutId = null;
                    if (!advanceKnightActionQueue(k)) {
                      k.task = 'idle';
                    }
                  } else {
                    const assignedHut = k.targetHutId
                      ? hutSystem.getHutById(k.targetHutId)
                      : hutSystem.findNearestUnfinishedHut(k.root.position);
                    if (
                      hutNeedsWoodDelivery(assignedHut, Boolean(k.targetHutId)) &&
                      (k.root.position.distanceTo(assignedHut.doorPosition) <=
                        INTERACT_DIST + 2.0 ||
                        routeKnightTo(k, assignedHut.doorPosition))
                    ) {
                      k.task = 'deliver_to_hut';
                      k.targetHutId = assignedHut.id;
                    } else {
                      k.task = 'idle';
                      k.targetHutId = null;
                    }
                  }
                } else {
                  k.targetHutId = null;
                  if (!advanceKnightActionQueue(k)) {
                    k.task = 'idle';
                  }
                }
              }
            }
          }
        } else if (k.task === 'deliver_to_hut' && k.targetHutId) {
          const hut = hutSystem.getHutById(k.targetHutId);
          if (
            hut &&
            k.carryingWood &&
            k.root.position.distanceTo(hut.doorPosition) <= INTERACT_DIST + 2.2
          ) {
            // If plan already got all wood from another Knight, drop log as pile & join construction (or run next queued action)
            if (hut.stage === 0 && hut.woodDelivered >= hut.woodRequired) {
              dropCarriedWoodAtKnight(k);
              if (k.actionQueue.length > 0) {
                k.targetHutId = null;
                if (!advanceKnightActionQueue(k)) {
                  k.task = 'idle';
                }
              } else {
                k.task = 'constructing';
              }
            } else {
              const res = hutSystem.deliverWoodToHut(hut.id);
              if (res.blockedByTree) {
                onNotice?.(
                  'Hut cannot upgrade while a tree is right next to the door. Chop or Blast the tree first.',
                );
                k.targetHutId = null;
                if (!advanceKnightActionQueue(k)) {
                  k.task = 'idle';
                }
              } else if (res.frontWoodFull) {
                onNotice?.(
                  '2/2 upgrade wood is already placed in front of this Hut.',
                );
                k.targetHutId = null;
                if (!advanceKnightActionQueue(k)) {
                  k.task = 'idle';
                }
              } else {
                k.carryingWood = false;
                k.carryWoodTimer = 0;

                if (hut.stage === 0) {
                  if (k.actionQueue.length > 0) {
                    k.targetHutId = null;
                    if (!advanceKnightActionQueue(k)) {
                      k.task = 'idle';
                    }
                  } else if (res.readyToBuild) {
                    // All required wood is now on the plan -> stay and construct it!
                    k.task = 'constructing';
                  } else if (!sendKnightToNearestWoodForHut(k, hut)) {
                    k.task = 'idle';
                    k.targetHutId = null;
                  }
                } else {
                  let continuedRepairing = false;
                  if (res.repairedNow) {
                    if (res.needsMoreRepair) {
                      onNotice?.(
                        'Brave repaired the building with a log — fetching another log...',
                      );
                      if (
                        k.actionQueue.length === 0 &&
                        sendKnightToNearestWoodForHut(k, hut)
                      ) {
                        continuedRepairing = true;
                      }
                    } else {
                      onNotice?.('Building repaired to full strength!');
                    }
                  } else if (res.upgradedNow) {
                    onNotice?.(
                      `Brave brought wood into the Hut — upgraded to Level ${hut.stage}!`,
                    );
                  } else if (res.placedFrontWood) {
                    onNotice?.(
                      res.frontWoodCount >= 2
                        ? 'Brave brought wood into the Hut (2/2) — upgrade nearly ready!'
                        : `Brave brought wood into the Hut (${res.frontWoodCount}/2) — bring 1 more wood to upgrade.`,
                    );
                  }
                  if (!continuedRepairing) {
                    if (k.actionQueue.length > 0) {
                      k.targetHutId = null;
                      if (!advanceKnightActionQueue(k)) {
                        k.task = 'idle';
                      }
                    } else {
                      // Step inside the Hut after bringing the wood in if there is occupant room
                      if (hut.kind === 'hut' && hutSystem.addOccupant(hut.id, k.id)) {
                        k.inHutId = hut.id;
                        k.root.visible = false;
                        removeFromSelection(k.id);
                      }
                      k.task = 'idle';
                      k.targetHutId = null;
                    }
                  }
                }
              }
            }
          } else {
            k.targetHutId = null;
            if (!advanceKnightActionQueue(k)) {
              k.task = 'idle';
            }
          }
        } else if (k.task === 'constructing' && k.targetHutId) {
          const hut = hutSystem.getHutById(k.targetHutId);
          const findNearestUnfinishedTower = (excludeId?: string) => {
            let best: HutEntity | null = null;
            let bestDist = Infinity;
            for (const h of hutSystem.getAllHuts()) {
              if (
                h.team === 1 &&
                h.stage === 0 &&
                h.kind === 'guard_tower' &&
                h.id !== excludeId
              ) {
                const d = k.root.position.distanceTo(h.position);
                if (d < bestDist) {
                  bestDist = d;
                  best = h;
                }
              }
            }
            return best;
          };
          if (!hut || hut.stage > 0) {
            const finishedKind = hut?.kind;
            const finishedId = hut?.id;
            k.targetHutId = null;
            if (k.actionQueue.length > 0 && advanceKnightActionQueue(k)) {
              // Advance to next queued action
            } else {
              k.task = 'idle';
              if (finishedKind === 'guard_tower') {
                const nextTower = findNearestUnfinishedTower(finishedId);
                if (nextTower) {
                  commandInteractHutInternal(k, nextTower, true);
                }
              }
            }
          } else if (hut.woodDelivered < hut.woodRequired) {
            if (!sendKnightToNearestWoodForHut(k, hut)) {
              k.targetHutId = null;
              if (!advanceKnightActionQueue(k)) {
                k.task = 'idle';
              }
            }
          } else if (
            isPointOnBuildingPlan(hut, k.root.position.x, k.root.position.z)
          ) {
            // Step the builder cleanly off the hut plan pad to their perimeter work spot before building
            routeKnightTo(k, getBuildingWorkSpot(hut, k.buildSlotIndex));
          } else if (
            k.root.position.distanceTo(getBuildingWorkSpot(hut, k.buildSlotIndex)) <=
              INTERACT_DIST + 2.1 ||
            k.root.position.distanceTo(hut.doorPosition) <= INTERACT_DIST + 2.0
          ) {
            setKnightFacingToward(
              k,
              hut.position.x - k.root.position.x,
              hut.position.z - k.root.position.z,
            );
            const blockedByPeople = isAnyPersonOnPlan(hut, guardContext);
            if (blockedByPeople) {
              hutSystem.advanceConstruction(hut.id, 0, true);
              if (elapsed - lastPlanBlockedNoticeElapsed > 4.0) {
                lastPlanBlockedNoticeElapsed = elapsed;
                onNotice?.('Move people off the hut plan before building.');
              }
            } else {
              const res = hutSystem.advanceConstruction(hut.id, dt, false);
              if (res.completedNow) {
                if (hut.kind === 'hut') {
                  // Pop out a new Knight in front of the completed Hut so it walks inside,
                  // leaving the existing builder Knight outside to keep building elsewhere!
                  const outX = hut.doorPosition.x - hut.position.x;
                  const outZ = hut.doorPosition.z - hut.position.z;
                  const outLen = Math.hypot(outX, outZ) || 1;
                  const nx = outX / outLen;
                  const nz = outZ / outLen;
                  let popX = hut.doorPosition.x + nx * 2.35;
                  let popZ = hut.doorPosition.z + nz * 2.35;
                  const popSample = terrain.sampleHeight(popX, popZ);
                  if (!popSample || !popSample.walkable) {
                    popX = hut.doorPosition.x + nx * 1.4;
                    popZ = hut.doorPosition.z + nz * 1.4;
                  }
                  let liveNonGhostPop = 0;
                  for (const kn of knights.values()) {
                    if (!kn.isGhost) liveNonGhostPop++;
                  }
                  if (liveNonGhostPop < hutSystem.getTeamPopulationCap(1)) {
                    const poppedKnight = spawnKnightAt(popX, popZ, null, 'knight');
                    poppedKnight.task = 'enter_hut';
                    poppedKnight.targetHutId = hut.id;
                    routeKnightTo(poppedKnight, hut.doorPosition);
                  }

                  // Keep existing builder Knight outside & free; honor queued actions first
                  k.targetHutId = null;
                  if (!advanceKnightActionQueue(k)) {
                    k.task = 'idle';
                    const nextPlan = hutSystem.findNearestUnfinishedHut(
                      k.root.position,
                    );
                    if (nextPlan && nextPlan.id !== hut.id) {
                      commandInteractHutInternal(k, nextPlan, true);
                    }
                  }
                } else if (hut.kind === 'guard_tower') {
                  // Do not put the builder Knight inside the finished Guard Tower;
                  // honor queued actions first, else chain to other unfinished Guard Towers/plans.
                  k.targetHutId = null;
                  if (!advanceKnightActionQueue(k)) {
                    k.task = 'idle';
                    const nextTower = findNearestUnfinishedTower(hut.id);
                    if (nextTower) {
                      commandInteractHutInternal(k, nextTower, true);
                    } else {
                      const nextPlan = hutSystem.findNearestUnfinishedHut(
                        k.root.position,
                      );
                      if (nextPlan && nextPlan.id !== hut.id) {
                        commandInteractHutInternal(k, nextPlan, true);
                      }
                    }
                  }
                } else {
                  if (hut.kind === 'warrior_hut') {
                    onNotice?.(
                      'Warrior Training Hut complete! Send a Brave inside to train Warriors.',
                    );
                  } else if (hut.kind === 'firewarrior_hut') {
                    onNotice?.(
                      'Firewarrior Training Hut complete! Send a Brave inside to train Firewarriors.',
                    );
                  }
                  k.targetHutId = null;
                  if (!advanceKnightActionQueue(k)) {
                    k.task = 'idle';
                    const nextPlan = hutSystem.findNearestUnfinishedHut(
                      k.root.position,
                    );
                    if (nextPlan && nextPlan.id !== hut.id) {
                      commandInteractHutInternal(k, nextPlan, true);
                    }
                  }
                }
              }
            }
          } else {
            if (!routeKnightTo(k, getBuildingWorkSpot(hut, k.buildSlotIndex))) {
              k.targetHutId = null;
              if (!advanceKnightActionQueue(k)) {
                k.task = 'idle';
              }
            }
          }
        } else if (k.task === 'enter_hut' && k.targetHutId) {
          const hut = hutSystem.getHutById(k.targetHutId);
          let queuedOutsideForTraining = false;
          if (
            hut &&
            hut.stage > 0 &&
            hut.team === 1 &&
            k.root.position.distanceTo(hut.doorPosition) <= INTERACT_DIST + 2.4
          ) {
            if (k.role === 'knight' && k.carryingWood && hut.kind === 'hut' && hut.stage < 3) {
              const res = hutSystem.deliverWoodToHut(hut.id);
              if (!res.blockedByTree) {
                k.carryingWood = false;
                k.carryWoodTimer = 0;
                if (res.upgradedNow) {
                  onNotice?.(
                    `Brave brought wood into the Hut — upgraded to Level ${hut.stage}!`,
                  );
                } else if (res.placedFrontWood) {
                  onNotice?.(
                    `Brave brought wood into the Hut (${res.frontWoodCount}/2) — bring 1 more wood to upgrade.`,
                  );
                }
              }
            }
            if (hutSystem.addOccupant(hut.id, k.id)) {
              if (k.carryingWood) {
                dropCarriedWoodAtKnight(k);
              }
              k.inHutId = hut.id;
              k.root.visible = false;
              clearKnightQueue(k);
              if (hut.kind === 'guard_tower') {
                hutSystem.setGuardTowerGarrisonRole(hut.id, k.role);
                if (k.role === 'warrior') {
                  onNotice?.(
                    'Warrior stationed in Guard Tower — three-bell Call to Arms [B] active!',
                  );
                } else if (k.role === 'firewarrior') {
                  onNotice?.(
                    'Firewarrior stationed in Guard Tower — extended AoE Blast range active!',
                  );
                }
              } else if (hut.kind === 'hut' && k.role === 'firewarrior') {
                onNotice?.(
                  'Firewarrior garrisoned in Hut — firing fireballs safely from cover!',
                );
              } else if (hut.kind === 'warrior_hut') {
                onNotice?.(
                  `${k.label} entered the Warrior Training Hut — channeling mana to train into a Warrior!`,
                );
              } else if (hut.kind === 'firewarrior_hut') {
                onNotice?.(
                  `${k.label} entered the Firewarrior Training Hut — channeling mana to train into a Firewarrior!`,
                );
              }
              removeFromSelection(k.id);
            } else if (
              hut.kind === 'warrior_hut' ||
              hut.kind === 'firewarrior_hut'
            ) {
              // Another Knight is already training inside -> line up outside around the Training Hut!
              assignKnightToTrainingQueue(k, hut);
              queuedOutsideForTraining = true;
            } else {
              onNotice?.(
                hut.kind === 'guard_tower'
                  ? 'Guard Tower already has a lookout stationed.'
                  : 'Hut is at maximum occupancy for its current stage.',
              );
            }
          }
          if (!queuedOutsideForTraining) {
            k.targetHutId = null;
            if (!k.inHutId && k.actionQueue.length > 0 && advanceKnightActionQueue(k)) {
              // Continue queued action
            } else {
              k.task = 'idle';
            }
          }
        } else if (k.task === 'move' || k.task === 'attack_move') {
          if (k.dropWoodOnArrive && k.carryingWood) {
            dropCarriedWoodAtKnight(k);
          }
          k.dropWoodOnArrive = false;
          k.attackMoveTarget = null;
          if (!advanceKnightActionQueue(k)) {
            k.task = 'idle';
            k.idleSeconds = 0;
          }
        } else if (k.task === 'idle' && k.role === 'knight' && !k.isGhost) {
          k.idleSeconds += dt;
          // Populous autonomous Brave life (unselected outdoor Braves only, so player commands are respected)
          if (!selectedIds.has(k.id) && k.idleSeconds >= 1.25) {
            // 1. If already carrying wood, deliver to nearest unfinished plan or upgradeable hut
            if (k.carryingWood) {
              const nearPlan = hutSystem.findNearestUnfinishedHut(k.root.position);
              if (nearPlan && nearPlan.woodDelivered < nearPlan.woodRequired) {
                k.task = 'deliver_to_hut';
                k.targetHutId = nearPlan.id;
                k.idleSeconds = 0;
                routeKnightTo(k, nearPlan.doorPosition);
              }
            } else {
              // 2. Automatically help build any nearby unfinished friendly building plan
              const nearPlan = hutSystem.findNearestUnfinishedHut(k.root.position);
              if (
                nearPlan &&
                nearPlan.position.distanceTo(k.root.position) <= 46
              ) {
                k.idleSeconds = 0;
                if (nearPlan.woodDelivered >= nearPlan.woodRequired) {
                  k.task = 'constructing';
                  k.targetHutId = nearPlan.id;
                  routeKnightTo(k, getBuildingWorkSpot(nearPlan, k.buildSlotIndex));
                } else {
                  sendKnightToNearestWoodForHut(k, nearPlan);
                }
              } else if (k.idleSeconds >= 9.0) {
                // 3. After standing idle ~9s with no plans to build, walk into a nearby friendly Hut
                // with open capacity so Braves breed & generate mana automatically like Populous
                let bestShelter: HutEntity | null = null;
                let bestDist = 38;
                for (const h of hutSystem.getAllHuts()) {
                  if (h.team !== 1 || h.kind !== 'hut' || h.stage === 0) continue;
                  const maxOcc = HUT_MAX_OCCUPANTS_BY_LEVEL[h.stage];
                  if (h.occupantIds.length >= maxOcc) continue;
                  const d = h.position.distanceTo(k.root.position);
                  if (d < bestDist) {
                    bestDist = d;
                    bestShelter = h;
                  }
                }
                if (bestShelter) {
                  k.task = 'enter_hut';
                  k.targetHutId = bestShelter.id;
                  k.idleSeconds = 0;
                  routeKnightTo(k, bestShelter.doorPosition);
                } else {
                  k.idleSeconds = 4.0; // Re-check periodically without thrashing
                }
              }
            }
          }
        }
      } else {
        k.idleSeconds = 0;
      }

      // Auto self-defense: Firewarriors auto-blast hostile foes in range; melee units fight close threats!
      let selfDefenseEnemy: EnemyTarget | null = null;
      let firewarriorAutoBlasted = false;
      if (k.waypoints.length === 0 && (k.task === 'idle' || k.task === 'patrol')) {
        if (k.role === 'firewarrior') {
          const fwRange = getFirewarriorBlastRange(k.root.position.y, false);
          let bestEnemy: EnemyTarget | null = null;
          let bestDist = fwRange;
          for (const enemy of guardContext.enemies) {
            if (!enemy.alive) continue;
            const d = enemy.position.distanceTo(k.root.position);
            if (d <= bestDist) {
              bestDist = d;
              bestEnemy = enemy;
            }
          }
          if (bestEnemy) {
            if (bestDist <= 2.1) {
              selfDefenseEnemy = bestEnemy;
            } else if (k.fireBlastCooldown <= 0) {
              firewarriorAutoBlasted = tryFirewarriorRangedBlast(
                k,
                k.root.position,
                bestEnemy.position,
              );
            } else {
              setKnightFacingToward(
                k,
                bestEnemy.position.x - k.root.position.x,
                bestEnemy.position.z - k.root.position.z,
              );
            }
          }
        } else {
          for (const enemy of guardContext.enemies) {
            if (
              enemy.alive &&
              enemy.position.distanceTo(k.root.position) <=
                (k.role === 'warrior' ? 5.2 : 2.1)
            ) {
              selfDefenseEnemy = enemy;
              break;
            }
          }
        }
      }

      // 8-Directional / Specialist Sprite Animation
      const activeConstructHut =
        k.task === 'constructing' && k.targetHutId
          ? hutSystem.getHutById(k.targetHutId)
          : null;
      const activelyBuilding = Boolean(
        activeConstructHut &&
          activeConstructHut.stage === 0 &&
          activeConstructHut.woodDelivered >= activeConstructHut.woodRequired &&
          !activeConstructHut.blockedByPeople,
      );
      if (selfDefenseEnemy) {
        const dSelf = selfDefenseEnemy.position.distanceTo(k.root.position);
        if (k.role === 'warrior' && dSelf > 1.55) {
          // Idle Warriors aggressively intercept enemies walking close by!
          k.task = 'attack_enemy';
          k.targetEnemyId = selfDefenseEnemy.id;
        } else {
          performFistStrike(k, selfDefenseEnemy, elapsed);
        }
      } else if (firewarriorAutoBlasted || k.punchAnimTimer > 0) {
        const castFrame =
          k.role === 'firewarrior' && k.punchAnimTimer > 0
            ? Math.min(
                3,
                Math.max(0, Math.floor(((0.42 - k.punchAnimTimer) / 0.42) * 4)),
              )
            : getAnimationFrame(
                k,
                'attack',
                Math.floor((elapsed + k.animOffset) * 10),
                8,
              );
        applyKnightPose(k, 'attack', castFrame);
      } else if (k.waypoints.length > 0) {
        const walkStep = getAnimationFrame(
          k,
          k.carryingWood ? 'carry_walk' : 'walk',
          Math.floor((elapsed + k.animOffset) * 10),
          4,
        );
        applyKnightPose(k, k.carryingWood ? 'carry_walk' : 'walk', walkStep);
      } else if (k.task === 'chopping_tree') {
        const workFrameCount = getAnimationFrameCount(k, 'work', 4);
        const swingIdx = Math.min(
          workFrameCount - 1,
          Math.max(
            0,
            Math.floor((k.chopTimer / KNIGHT_CHOP_DURATION) * workFrameCount),
          ),
        );
        applyKnightPose(k, 'work', swingIdx);
      } else if (activelyBuilding) {
        const workStep = getAnimationFrame(
          k,
          'work',
          Math.floor((elapsed + k.animOffset) * 7.5),
          4,
        );
        applyKnightPose(k, 'work', workStep);
      } else if (k.carryingWood) {
        applyKnightPose(k, 'carry_idle', 0);
      } else if (k.ghostGeneral) {
        applyKnightPose(k, 'idle', Math.floor((elapsed + k.animOffset) * 2.4));
      } else if (k.task === 'idle' && k.role === 'knight' && !k.isGhost) {
        // Hide idle props by default; re-enable below when active
        k.idleBasketMesh.visible = false;
        k.idleSpearGroup.visible = false;
        k.idleSpearSpark.visible = false;

        // Living settlement idle Brave behaviors:
        // 1) Visible alarmed reaction when an enemy Shaman approaches within 22 units
        let approachingEnemyShaman: EnemyTarget | null = null;
        let nearestShamanDist = 22;
        for (const enemy of guardContext.enemies) {
          if (!enemy.alive || !enemy.isGeneral) continue;
          const d = enemy.position.distanceTo(k.root.position);
          if (d < nearestShamanDist) {
            nearestShamanDist = d;
            approachingEnemyShaman = enemy;
          }
        }

        if (approachingEnemyShaman) {
          if (k.ambientIdleMode !== 'alarm_shaman') {
            k.ambientIdleMode = 'alarm_shaman';
            k.startleBounceTimer = 0.42;
          }
          const dxS = approachingEnemyShaman.position.x - k.root.position.x;
          const dzS = approachingEnemyShaman.position.z - k.root.position.z;
          setKnightFacingToward(k, dxS, dzS, dt);
          if (k.startleBounceTimer > 0) {
            k.startleBounceTimer = Math.max(0, k.startleBounceTimer - dt);
            const hopPhase = 1 - k.startleBounceTimer / 0.42;
            k.sprite.position.y = 0.02 + Math.sin(hopPhase * Math.PI) * 0.34;
          } else {
            k.sprite.position.y =
              0.02 + Math.abs(Math.sin((elapsed + k.animOffset) * 8.5)) * 0.08;
          }
          const alertFrame = getAnimationFrame(
            k,
            'attack',
            Math.floor((elapsed + k.animOffset) * 6.5),
            4,
          );
          applyKnightPose(k, 'attack', alertFrame);
        } else if (k.skyWatchTimer > 0) {
          // 2) Look up at the sky in awe when the Shaman casts a spell
          k.skyWatchTimer = Math.max(0, k.skyWatchTimer - dt);
          k.ambientIdleMode = 'watch_sky';
          setKnightFacingToward(
            k,
            k.ambientFocusX - k.root.position.x,
            k.ambientFocusZ - k.root.position.z,
            dt,
          );
          k.sprite.position.y =
            0.05 + Math.sin((elapsed + k.animOffset) * 3.8) * 0.035;
          applyKnightPose(k, 'stand', 0);
        } else {
          k.ambientIdleTimer -= dt;
          if (
            k.ambientIdleTimer <= 0 ||
            k.ambientIdleMode === 'alarm_shaman' ||
            k.ambientIdleMode === 'watch_sky'
          ) {
            k.ambientIdleTimer = 4.2 + ((k.animOffset * 1.7 + elapsed * 0.3) % 4.0);
            k.ambientTargetTreeId = null;

            const builtHuts = hutSystem
              .getAllHuts()
              .filter((h) => h.team === 1 && h.stage > 0);
            let nearestHut: HutEntity | null = null;
            let nearestHutDist = 11.5;
            let errandHut: HutEntity | null = null;
            for (const h of builtHuts) {
              const d = h.doorPosition.distanceTo(k.root.position);
              if (d < nearestHutDist) {
                nearestHutDist = d;
                nearestHut = h;
              }
              if (d > 4.2 && d <= 20.0 && !errandHut) {
                errandHut = h;
              }
            }

            const nearTree = woodSystem.findNearestStandingTree(k.root.position, 4.6);
            const roll = ((Math.sin(elapsed * 2.13 + k.animOffset * 5.7) + 1) * 0.5);

            if (errandHut && roll < 0.24 && k.ambientIdleMode !== 'carry_basket') {
              // Stroll to a neighboring hut carrying a woven village basket
              k.ambientIdleMode = 'carry_basket';
              k.ambientFocusX = errandHut.doorPosition.x;
              k.ambientFocusZ = errandHut.doorPosition.z;
              routeKnightTo(k, errandHut.doorPosition);
            } else if (nearestHut && roll < 0.52 && k.ambientIdleMode !== 'sit_fire') {
              // Sit warmly by the hut's fire pit / hearth
              k.ambientIdleMode = 'sit_fire';
              k.ambientFocusX = nearestHut.doorPosition.x;
              k.ambientFocusZ = nearestHut.doorPosition.z;
            } else if (roll < 0.78 && k.ambientIdleMode !== 'sharpen_spear') {
              // Kneel & sharpen a wooden hunting spear with whetstone glints
              k.ambientIdleMode = 'sharpen_spear';
            } else if (nearTree && k.ambientIdleMode !== 'chop_wood') {
              k.ambientIdleMode = 'chop_wood';
              k.ambientTargetTreeId = nearTree.id;
              k.ambientFocusX = nearTree.position.x;
              k.ambientFocusZ = nearTree.position.z;
            } else if (nearestHut) {
              k.ambientIdleMode = 'chat_fire';
              k.ambientFocusX = nearestHut.doorPosition.x;
              k.ambientFocusZ = nearestHut.doorPosition.z;
            } else {
              k.ambientIdleMode = 'sharpen_spear';
            }
          }

          if (k.ambientIdleMode === 'sit_fire') {
            setKnightFacingToward(
              k,
              k.ambientFocusX - k.root.position.x,
              k.ambientFocusZ - k.root.position.z,
              dt,
            );
            // Cozy crouched sitting posture beside the fire pit with gentle breathing bob
            k.sprite.position.y =
              -0.14 + Math.sin((elapsed + k.animOffset) * 2.6) * 0.025;
            applyKnightPose(k, 'stand', 0);
          } else if (k.ambientIdleMode === 'sharpen_spear') {
            k.idleSpearGroup.visible = true;
            const stroke = Math.sin((elapsed + k.animOffset) * 7.2);
            k.idleSpearGroup.rotation.z = -0.58 + stroke * 0.14;
            k.idleSpearSpark.visible = stroke > 0.78;
            k.sprite.position.y = -0.06 + Math.abs(stroke) * 0.03;
            const workStep = getAnimationFrame(
              k,
              'work',
              Math.floor((elapsed + k.animOffset) * 4.5),
              4,
            );
            applyKnightPose(k, 'work', workStep);
          } else if (k.ambientIdleMode === 'carry_basket') {
            k.idleBasketMesh.visible = true;
            k.sprite.position.y = 0.02;
            applyKnightPose(k, 'carry_idle', 0);
          } else if (k.ambientIdleMode === 'chop_wood') {
            const ambTree = k.ambientTargetTreeId
              ? woodSystem.getTreeById(k.ambientTargetTreeId)
              : null;
            if (!ambTree || ambTree.woodRemaining <= 0) {
              k.ambientIdleMode = 'none';
              k.ambientTargetTreeId = null;
              k.sprite.position.y = 0.02;
              applyKnightPose(k, 'stand', 0);
            } else {
              setKnightFacingToward(
                k,
                k.ambientFocusX - k.root.position.x,
                k.ambientFocusZ - k.root.position.z,
                dt,
              );
              const workStep = getAnimationFrame(
                k,
                'work',
                Math.floor((elapsed + k.animOffset) * 5.2),
                4,
              );
              applyKnightPose(k, 'work', workStep);
              k.sprite.position.y = 0.02;
              if (
                Math.floor((elapsed + k.animOffset) * 2.1) !==
                Math.floor((elapsed - dt + k.animOffset) * 2.1)
              ) {
                woodSystem.nudgeTree(ambTree.id);
              }
            }
          } else if (k.ambientIdleMode === 'chat_fire') {
            setKnightFacingToward(
              k,
              k.ambientFocusX - k.root.position.x,
              k.ambientFocusZ - k.root.position.z,
              dt,
            );
            k.sprite.position.y =
              0.02 + Math.max(0, Math.sin((elapsed + k.animOffset) * 5.2)) * 0.065;
            const idleFrameCount = getAnimationFrameCount(k, 'idle', 10);
            const chatFrame =
              Math.floor((elapsed + k.animOffset) * 4.2) % idleFrameCount;
            applyKnightPose(k, 'idle', chatFrame);
          } else {
            k.sprite.position.y = 0.02;
            const idleFrameCount = getAnimationFrameCount(k, 'idle', 10);
            const idlePhase =
              Math.floor((elapsed + k.animOffset) * 4.5) % (6 + idleFrameCount);
            if (idlePhase < 6) {
              applyKnightPose(k, 'stand', 0);
            } else {
              applyKnightPose(k, 'idle', idlePhase - 6);
            }
          }
        }
      } else {
        k.idleBasketMesh.visible =
          k.ambientIdleMode === 'carry_basket' && k.waypoints.length > 0;
        k.idleSpearGroup.visible = false;
        k.idleSpearSpark.visible = false;
        k.sprite.position.y = 0.02;
        const idleFrameCount = getAnimationFrameCount(k, 'idle', 10);
        const idlePhase =
          Math.floor((elapsed + k.animOffset) * 4.5) % (6 + idleFrameCount);
        if (idlePhase < 6) {
          applyKnightPose(k, 'stand', 0);
        } else {
          applyKnightPose(k, 'idle', idlePhase - 6);
        }
      }

      // Monument worship: idle followers kneel (sprite squash — the sheets
      // have no dedicated kneel frames, so a low crouch reads as prayer).
      const kneeling =
        worshipKneelIds.has(k.id) &&
        !k.inHutId &&
        !k.isGhost &&
        k.task === 'idle' &&
        k.waypoints.length === 0;
      k.sprite.scale.y = kneeling ? k.sprite.scale.x * 0.58 : k.sprite.scale.x;

      const isSelected = selectedIds.has(k.id);
      const isUnitActive =
        isWorking || Boolean(selfDefenseEnemy) || firewarriorAutoBlasted || activelyBuilding;
      updateKnightSelectionRing(k, isSelected, isUnitActive, dt, elapsed);
      k.hoverRing.visible = k.id === hoveredId && !isSelected;
    }

    if (markerTimer > 0) {
      markerTimer += dt;
      const duration = 0.65;
      const t = Math.min(markerTimer / duration, 1);
      const easeOut = 1 - (1 - t) * (1 - t);
      pulseRing.scale.setScalar(0.55 + easeOut * 1.45);
      pulseRingMat.opacity = (1 - t) * 0.92;
      centerDiamond.rotation.y = elapsed * 2.4;
      centerDiamondMat.opacity = (1 - t) * 0.9;
      if (t >= 1) {
        markerGroup.visible = false;
        markerTimer = 0;
      }
    }
  };

  const getTribeSnapshot = (): TribeSnapshot => {
    let knightCount = 0;
    let warriorCount = 0;
    let firewarriorCount = 0;
    let outdoorKnights = 0;
    let garrisonedKnights = 0;
    let idleKnights = 0;
    let guardingKnights = 0;
    let totalManaRate = 0;

    const breakdown: Record<FollowerCategory, RoleStatusBreakdown> = {
      all: { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 },
      knight: { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 },
      warrior: { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 },
      firewarrior: { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 },
    };

    for (const k of knights.values()) {
      if (k.isGhost) continue;
      const roleKey: 'knight' | 'warrior' | 'firewarrior' =
        k.role === 'warrior'
          ? 'warrior'
          : k.role === 'firewarrior'
            ? 'firewarrior'
            : 'knight';

      if (roleKey === 'warrior') warriorCount++;
      else if (roleKey === 'firewarrior') firewarriorCount++;
      else knightCount++;

      breakdown.all.total++;
      breakdown[roleKey].total++;

      if (k.inHutId) {
        garrisonedKnights++;
        breakdown.all.inHut++;
        breakdown[roleKey].inHut++;
        if (selectedIds.has(k.id)) {
          breakdown.all.selected++;
          breakdown[roleKey].selected++;
        }
        const housedHut = hutSystem.getHutById(k.inHutId);
        const restingMult =
          k.role === 'knight' &&
          housedHut &&
          housedHut.kind === 'hut' &&
          housedHut.stage !== 0
            ? HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL[housedHut.stage]
            : 1.0;
        totalManaRate +=
          k.role === 'knight'
            ? KNIGHT_ACTIVE_MANA_PER_MINUTE * restingMult
            : getRoleActiveManaPerMinute(k.role);
      } else {
        outdoorKnights++;
        if (selectedIds.has(k.id)) {
          breakdown.all.selected++;
          breakdown[roleKey].selected++;
        }
        if (k.task === 'guard_general') {
          guardingKnights++;
          breakdown.all.working++;
          breakdown[roleKey].working++;
          totalManaRate += getRoleActiveManaPerMinute(k.role);
        } else {
          const active = isFollowerWorking(k);
          if (active) {
            breakdown.all.working++;
            breakdown[roleKey].working++;
            totalManaRate += getRoleActiveManaPerMinute(k.role);
          } else {
            idleKnights++;
            breakdown.all.idle++;
            breakdown[roleKey].idle++;
            totalManaRate += FOLLOWER_IDLE_MANA_PER_MINUTE;
          }
        }
      }
    }

    const sel = primarySelectedId ? knights.get(primarySelectedId) : null;
    let selManaRate = 0;
    if (sel && !sel.isGhost) {
      if (sel.inHutId) {
        const selHut = hutSystem.getHutById(sel.inHutId);
        const restingMult =
          sel.role === 'knight' &&
          selHut &&
          selHut.kind === 'hut' &&
          selHut.stage !== 0
            ? HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL[selHut.stage]
            : 1.0;
        selManaRate =
          sel.role === 'knight'
            ? KNIGHT_ACTIVE_MANA_PER_MINUTE * restingMult
            : getRoleActiveManaPerMinute(sel.role);
      } else {
        selManaRate =
          sel.waypoints.length > 0 || sel.task !== 'idle'
            ? getRoleActiveManaPerMinute(sel.role)
            : FOLLOWER_IDLE_MANA_PER_MINUTE;
      }
    }
    const selectedKnight: SelectedKnightSnapshot | null = sel
      ? {
            id: sel.id,
            label:
              selectedIds.size > 1
                ? `${selectedIds.size} Followers Selected`
                : sel.label,
            role: sel.role,
            roleDescription: getRoleDescription(sel.role),
            task: sel.task,
            moving: sel.waypoints.length > 0,
            patrolling: sel.task === 'patrol',
            guarding: sel.task === 'guard_general',
            carryingWood: sel.carryingWood,
            queuedActionCount: sel.actionQueue.length,
            chopCount: sel.chopCount,
            chopsRequired: KNIGHT_CHOPS_PER_LOG,
            manaRate: selManaRate,
            hp: Math.ceil(sel.hp),
            maxHp: sel.maxHp,
            strength: getRoleStrength(sel.role),
            weakScale: getRoleWeakScale(sel.role),
            gx: sel.gx,
            gz: sel.gz,
            word: sel.word,
            zoneLabel: sel.zoneLabel,
            portraitDataUrl: getRolePortraitUrl(sel.role),
          }
        : null;

    return {
      population: breakdown.all.total,
      maxPopulation: hutSystem.getTeamPopulationCap(1),
      knightCount,
      warriorCount,
      firewarriorCount,
      outdoorKnights,
      garrisonedKnights,
      idleKnights,
      guardingKnights,
      selectedCount: selectedIds.size,
      totalMana,
      totalManaRate,
      portraitDataUrl: knightAtlas.portraitUrl,
      selectedKnight,
      breakdown,
    };
  };

  const getPrimaryFocusPosition = (): THREE.Vector3 => {
    if (primarySelectedId && knights.has(primarySelectedId)) {
      const sel = knights.get(primarySelectedId)!;
      if (sel.inHutId) {
        const hut = hutSystem.getHutById(sel.inHutId);
        if (hut) return hut.position;
      }
      return sel.root.position;
    }
    for (const k of knights.values()) {
      if (!k.inHutId) return k.root.position;
    }
    return hutSystem.spawnPointPosition;
  };

  const dispose = () => {
    clearAllKnights();
    sharedSpriteMat.dispose();
    warriorSpriteMat.dispose();
    firewarriorSpriteMat.dispose();
    ghostKnightSpriteMat.dispose();
    ghostWarriorSpriteMat.dispose();
    ghostFirewarriorSpriteMat.dispose();
    ghostBloomMat.dispose();
    ghostBloomTex.dispose();
    if (ghostGeneralSpriteMat) {
      ghostGeneralSpriteMat.dispose();
      ghostGeneralSpriteMat = null;
    }
    if (ghostGeneralAtlas) {
      ghostGeneralAtlas.dispose();
      ghostGeneralAtlas = null;
    }
    ghostGeneralVariantLoaded = null;
    knightAtlas.dispose();
    warriorAtlas.dispose();
    firewarriorAtlas.dispose();
    shadowTex.dispose();
    team1GlowTex.dispose();
    hitGeo.dispose();
    hitMat.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    selectRingGeo.dispose();
    selectPulseGeo.dispose();
    guardRingGeo.dispose();
    guardRingMat.dispose();
    hoverRingGeo.dispose();
    hoverRingMat.dispose();
    shieldGeo.dispose();
    shieldMat.dispose();
    pulseRingGeo.dispose();
    pulseRingMat.dispose();
    centerDiamondGeo.dispose();
    centerDiamondMat.dispose();
    pathGeo.dispose();
    pathMat.dispose();
    scene.remove(markerGroup);
    scene.remove(pathLine);
  };

  return {
    portraitDataUrl: knightAtlas.portraitUrl,
    getClickableTargets: () => {
      const out: THREE.Object3D[] = [];
      for (const k of knights.values()) {
        if (!k.inHutId) {
          out.push(k.sprite, k.hitMesh);
        }
      }
      return out;
    },
    getKnightByObject: (obj) =>
      obj.userData?.kind === 'knight'
        ? (knights.get(obj.userData.id as string) ?? null)
        : null,
    getSelectedKnight: () =>
      primarySelectedId ? (knights.get(primarySelectedId) ?? null) : null,
    getSelectedCount: () => selectedIds.size,
    getSelectedKnightIds: () => Array.from(selectedIds),
    selectKnight,
    selectKnightsByIds,
    selectAllOutdoorKnights,
    selectFollowersByCategory,
    getNextFocusPositionByCategory,
    ejectFollowerByCategory,
    killFollowersInRadius,
    setHoveredKnight: (id) => {
      hoveredId = id;
    },
    setWorshipKneelIds: (ids) => {
      worshipKneelIds.clear();
      for (const id of ids) worshipKneelIds.add(id);
    },
    spawnKnightAt,
    spawnGhostUnitsAt,
    promoteTrainedUnit,
    spawnInitialPairAt,
    spawnCustomPositions,
    commandMoveSelectedTo,
    commandAttackMoveSelectedTo,
    commandGatherTree,
    commandGatherPile,
    commandInteractHut,
    commandSelectedGatherTree,
    commandSelectedGatherPile,
    commandSelectedInteractHut,
    commandSelectedAttackEnemy,
    commandSelectedAttackBuilding,
    commandSelectedAttackWildman,
    commandSelectedGuardGeneral,
    triggerCallToArms,
    stopAllGuarding,
    getGuardingCount,
    getTargetedTreeIds: () => {
      const targeted = new Set<string>();
      for (const k of knights.values()) {
        if (k.inHutId) continue;
        if (
          k.targetTreeId &&
          (k.task === 'gather_wood' || k.task === 'chopping_tree')
        ) {
          targeted.add(k.targetTreeId);
        }
        for (const act of k.actionQueue) {
          if (act.kind === 'gather_tree') {
            targeted.add(act.treeId);
          }
        }
      }
      return targeted;
    },
    assignIdleKnightToBuild,
    toggleSelectedCirclePatrol,
    selectOccupantInHut,
    ejectKnightFromHut,
    ejectAllFromHut,
    getOccupantInfoForHut,
    getQueuedTraineeCount,
    getKnightPortraitUrl,
    releaseKnightsFromDismantledHut,
    getOutdoorKnightsForCombat: () =>
      Array.from(knights.values())
        .filter((k) => !k.inHutId)
        .map((k) => ({
          id: k.id,
          role: k.role,
          position: k.root.position,
          hasMagicalShield: k.magicalShieldTimer > 0,
        })),
    getOutdoorKnightPositionById: (knightId: string) => {
      const k = knights.get(knightId);
      if (!k || k.inHutId) return null;
      return k.root.position;
    },
    launchKnightByBlast,
    scheduleKnightDelayedBounce,
    damageKnight,
    getTotalMana: () => totalMana,
    notifyShamanSpellCast: (x: number, z: number) => {
      for (const k of knights.values()) {
        if (k.inHutId || k.isGhost || k.role !== 'knight') continue;
        if (k.task !== 'idle' || k.waypoints.length > 0) continue;
        if (Math.hypot(k.root.position.x - x, k.root.position.z - z) <= 44) {
          k.skyWatchTimer = 2.6 + (k.animOffset % 1.2);
          k.ambientFocusX = x;
          k.ambientFocusZ = z;
        }
      }
    },
    getActiveChoppingPositions: () => {
      const out: Array<{ x: number; z: number }> = [];
      for (const k of knights.values()) {
        if (k.inHutId || k.isGhost) continue;
        if (k.task === 'chopping_tree' || k.ambientIdleMode === 'chop_wood') {
          out.push({ x: k.root.position.x, z: k.root.position.z });
        }
      }
      return out;
    },
    getMovingUnitPositions: () => {
      const out: Array<{ x: number; z: number }> = [];
      for (const k of knights.values()) {
        if (k.inHutId || k.isGhost) continue;
        if (k.waypoints.length > 0) {
          out.push({ x: k.root.position.x, z: k.root.position.z });
        }
      }
      return out;
    },
    drainInitialMana,
    drainGeneratedMana: () => {
      const amount = generatedManaBuffer;
      generatedManaBuffer = 0;
      return amount;
    },
    addMana,
    spendMana,
    loseManaFraction,
    getTotalPopulation: () => {
      let realPop = 0;
      for (const k of knights.values()) {
        if (!k.isGhost) realPop++;
      }
      return realPop;
    },
    getTribeSnapshot,
    getPrimaryFocusPosition,
    update,
    dispose,
  };
}
