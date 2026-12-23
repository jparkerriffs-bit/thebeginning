import * as THREE from 'three';
import {
  animateFireball3DModel,
  createFireball3DModel,
  Fireball3DVisual,
} from './firestormModel';
import {
  animateFireGiant3DModel,
  createFireGiant3DModel,
  FireGiant3DModel,
} from './fireGiantModel';
import {
  AI_BUILD_PLAN_COOLDOWN_SECONDS,
  AI_PEACE_DURATION_SECONDS,
  BLAST_DIRECT_DAMAGE,
  BLAST_FALL_DAMAGE,
  BLAST_FALL_DAMAGE_DISPLAY,
  BLAST_GENERAL_HOSTILE_VY,
  BLAST_GRAVITY,
  BLAST_HOMING_KNOCKBACK_SPEED,
  BLAST_HOMING_LAUNCH_VY,
  BLAST_INDIRECT_FALL_DAMAGE,
  BLAST_INDIRECT_IMPACT_DAMAGE,
  BLAST_SPEED_BOOST_HORIZONTAL,
  BLAST_SPEED_BOOST_VY,
  BLAST_SPLASH_KNOCKBACK_SPEED,
  BLAST_SPLASH_LAUNCH_VY,
  computeCombatDamage,
  EARTHQUAKE_BUILDING_WOOD_DAMAGE,
  EARTHQUAKE_DURATION,
  EARTHQUAKE_FALL_DAMAGE,
  EARTHQUAKE_KNOCKBACK_SPEED,
  EARTHQUAKE_LAUNCH_VY,
  EARTHQUAKE_LINE_HALF_LENGTH,
  EARTHQUAKE_LINE_HALF_WIDTH,
  EARTHQUAKE_MANA_COST,
  EARTHQUAKE_MAX_ROW_HUTS,
  EARTHQUAKE_RADIUS,
  EARTHQUAKE_RANGE,
  EARTHQUAKE_UNIT_DAMAGE,
  ENEMY_ATTACK_COOLDOWN,
  ENEMY_GENERAL_BLAST_COOLDOWN,
  ENEMY_GENERAL_MAX_HP,
  ENEMY_MAX_HP,
  ENEMY_STRENGTH,
  ENEMY_WEAK_SCALE,
  FIREWARRIOR_ACTIVE_MANA_RATE,
  FIREWARRIOR_ATTACK_COOLDOWN,
  FIREWARRIOR_BLAST_AOE_RADIUS,
  FIREWARRIOR_BLAST_BASE_RANGE,
  FIREWARRIOR_BLAST_BUILDING_WOOD_DAMAGE,
  FIREWARRIOR_BLAST_COOLDOWN,
  FIREWARRIOR_BLAST_DAMAGE_VS_WARRIOR,
  FIREWARRIOR_BLAST_TOWER_UNIT_DAMAGE,
  FIREWARRIOR_BLAST_FALL_DAMAGE,
  FIREWARRIOR_BLAST_HILL_BONUS_PER_Y,
  FIREWARRIOR_BLAST_KNOCKBACK_SPEED,
  FIREWARRIOR_BLAST_LAUNCH_VY,
  FIREWARRIOR_BLAST_MAX_HILL_BONUS,
  FIREWARRIOR_BLAST_UNIT_DAMAGE,
  FIREWARRIOR_MAX_HP,
  FIREWARRIOR_MOVE_SPEED,
  FIREWARRIOR_STRENGTH,
  FIREWARRIOR_WEAK_SCALE,
  FOLLOWER_IDLE_MANA_RATE,
  FollowerRole,
  GENERAL_ATTACK_COOLDOWN,
  GENERAL_DEATH_MANA_LOSS_RATIO,
  GENERAL_MANA_PER_MINUTE,
  GENERAL_MANA_PER_SECOND,
  GENERAL_MAX_HP,
  GENERAL_MOVE_SPEED,
  GENERAL_REINCARNATION_SECONDS,
  GENERAL_STRENGTH,
  GENERAL_TOWER_RANGE_DISPLAY_BONUS,
  GENERAL_TOWER_SPELL_RANGE_BONUS,
  GENERAL_WEAK_SCALE,
  HUT_MAX_LEVEL,
  HUT_SWARM_ENEMY_COUNT,
  HUT_SWARM_RADIUS,
  HUT_UPGRADE_WOOD_COST,
  INITIAL_MANA,
  INITIAL_MANA_DISCHARGE_PER_SECOND,
  KNIGHT_ACTIVE_MANA_RATE,
  KNIGHT_CHOP_DURATION,
  KNIGHT_CHOPS_PER_LOG,
  KNIGHT_WEAK_SCALE,
  MANA_DISPLAY_MULTIPLIER,
  MAX_TRIBE_POPULATION,
  LIGHTNING_BOUNCE_MAX_DIST,
  LIGHTNING_BOUNCE_MIN_DIST,
  LIGHTNING_BUILDING_WOOD_DAMAGE,
  LIGHTNING_DELAY_BASE,
  LIGHTNING_DELAY_PER_UNIT,
  LIGHTNING_FRIENDLY_DIRECT_DELAY,
  LIGHTNING_FRIENDLY_SPLASH_SCALE,
  LIGHTNING_KILL_RADIUS,
  LIGHTNING_MAX_BOUNCES,
  LIGHTNING_SPLASH_FALL_DAMAGE,
  LIGHTNING_SPLASH_IMPACT_DAMAGE,
  LIGHTNING_SPLASH_KNOCKBACK_SPEED,
  LIGHTNING_SPLASH_LAUNCH_VY,
  LIGHTNING_SPLASH_RADIUS,
  LIGHTNING_STRIKE_DAMAGE,
  MAGICAL_SHIELD_PROTECT_RADIUS,
  SPELL_BY_ID,
  SPELL_DEFINITIONS,
  SpellId,
  WARRIOR_ACTIVE_MANA_RATE,
  WARRIOR_ATTACK_COOLDOWN,
  WARRIOR_MAX_HP,
  WARRIOR_MOVE_SPEED,
  WARRIOR_STRENGTH,
  WARRIOR_WEAK_SCALE,
  WILDMAN_AGGRO_RADIUS,
  WILDMAN_ATTACK_COOLDOWN,
  WILDMAN_LEASH_RADIUS,
  WILDMAN_MAX_HP,
  WILDMAN_STRENGTH,
  WILDMAN_TEAM_NAME,
} from './constants';
import {
  createEnemyKnightSpriteAtlas,
  EnemyKnightSpriteFrameCache,
} from './enemyKnightSprites';
import {
  createGeneralSpriteAtlas,
  GeneralAnimState,
  GeneralFacingDir,
  GeneralSpriteFrameCache,
  GeneralSpriteVariant,
  getGeneralMeta,
  getVisualTeamForGeneralVariant,
} from './generalSprites';
import type { GuardTowerGarrisonRole } from './huts';
import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  GRID_SIZE,
  LEVEL1_CENTER_X,
  LEVEL1_CENTER_Z,
  WORLD_HALF,
  WORLD_LAND_SCALE,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
  type AiScriptProfile,
} from './levelData';
import {
  createSpecialistSpriteAtlas,
  SpecialistAnimState,
  SpecialistSpriteAtlas,
  SpecialistSpriteFrameCache,
} from './specialistSprites';
import { TerrainSystem } from './terrain';
import {
  createContactShadowTexture,
  createTeamSelectionGlowTexture,
  TEAM_SELECTION_RING_COLORS,
} from './textures';
import {
  createWildmanSpriteAtlas,
  WildmanFacingDir,
  WildmanSpriteFrameCache,
} from './wildmanSprites';
import {
  ARMAGEDDON_BOSS_LABEL,
  ARMAGEDDON_DURATION_SECONDS,
  ARMAGEDDON_FIRE_GIANT_BASE_HP,
  ARMAGEDDON_ELDER_TEMPLE_MAX_HP,
  ARMAGEDDON_START_SPELL_CHARGES,
  ARMAGEDDON_WAVE_FIRST_SECONDS,
  ARMAGEDDON_WAVE_INTERVAL_SECONDS,
  ArmageddonChallengeConfig,
  ArmageddonStateSnapshot,
  getArmageddonWaveSpec,
} from './armageddonChallenge';

export type GeneralStatus = 'alive' | 'reincarnating' | 'dead';
export type GameOutcome = 'playing' | 'victory' | 'defeat';
export type EarthquakeOrientation = 'horizontal' | 'vertical';
export type RivalTeamId = 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type ExtraRivalTeamId = 5 | 6 | 7 | 8;
export type AllTeamId = 1 | RivalTeamId;

export interface ExtraTeamSpawnConfig {
  spawn: { x: number; z: number };
  generalPos?: { x: number; z: number } | null;
}

export type ExtraTeamsMap = Partial<Record<ExtraRivalTeamId, ExtraTeamSpawnConfig>>;

export interface BlastHomingTarget {
  kind: 'enemy' | 'wildman' | 'knight';
  id: string;
}

export interface GeneralSnapshot {
  status: GeneralStatus;
  hp: number;
  maxHp: number;
  strength: number;
  weakScale: number;
  selected: boolean;
  moving: boolean;
  airborne: boolean;
  fallDamageCancelled: boolean;
  inGuardTower: boolean;
  inHut: boolean;
  garrisonedTowerId: string | null;
  spellRangeBonus: number;
  activeSpell: SpellId | null;
  earthquakeOrientation: EarthquakeOrientation;
  chargingSpell: SpellId | null;
  chargingSpellIds: SpellId[];
  spellChargingEnabled: Record<SpellId, boolean>;
  spellCharges: Record<SpellId, number>;
  spellChargeMana: Record<SpellId, number>;
  spellChargeProgress: Record<SpellId, number>;
  spellChargeRatesPerMinute: Record<SpellId, number>;
  spellCooldowns: Record<SpellId, number>;
  manaPerMinute: number;
  generalManaPerMinute: number;
  followerManaPerMinute: number;
  manaUsedPerMinute: number;
  spellManaUsedPerMinute: number;
  trainingManaUsedPerMinute: number;
  manaStrainRatio: number;
  spellManaSharePct: number;
  trainingManaSharePct: number;
  manaWasted: boolean;
  reincarnateRemaining: number;
  reincarnateDuration: number;
  gx: number;
  gz: number;
  word: number;
  zoneLabel: string;
  generalName: string;
  portraitDataUrl: string;
  spriteVariant: GeneralSpriteVariant;
  animState: GeneralAnimState;
  animDir: GeneralFacingDir;
  animFlipX: boolean;
  rivalTribeStolenMana: number;
  wildmenCount: number;
  enemiesCount: number;
  team2GeneralStatus: GeneralStatus;
  team2FollowersCount: number;
  team3GeneralStatus: GeneralStatus;
  team3FollowersCount: number;
  team4GeneralStatus: GeneralStatus;
  team4FollowersCount: number;
  team5GeneralStatus: GeneralStatus;
  team5FollowersCount: number;
  team6GeneralStatus: GeneralStatus;
  team6FollowersCount: number;
  team7GeneralStatus: GeneralStatus;
  team7FollowersCount: number;
  team8GeneralStatus: GeneralStatus;
  team8FollowersCount: number;
  activeExtraTeams: ExtraRivalTeamId[];
  allyTeams: Record<RivalTeamId, boolean>;
  lockedAllyTeams: Record<RivalTeamId, boolean>;
  parryActive: boolean;
  parryCooldown: number;
  parryCooldownDuration: number;
  parriesCount: number;
  counterSculptCount: number;
  armageddon: ArmageddonStateSnapshot | null;
  gameOver: boolean;
  gameOutcome: GameOutcome;
  eliminatedTeam: 'team1' | 'team2' | null;
}

export interface EnemyTarget {
  id: string;
  team: RivalTeamId;
  role?: FollowerRole;
  weakScale?: number;
  position: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  isGeneral: boolean;
}

export interface WildmanTarget {
  id: string;
  teamName: typeof WILDMAN_TEAM_NAME;
  position: THREE.Vector3;
}

export interface SpellCastHooks {
  onConvertWildman: (x: number, z: number) => void;
  onBlastArea?: (x: number, z: number, radius: number) => void;
  onLightningBuildings?: (
    x: number,
    z: number,
    radius: number,
  ) => { hitCount: number; destroyedCount: number };
  onDamageBuildingsInRadius?: (
    x: number,
    z: number,
    radius: number,
    woodDamage: number,
    ignite?: boolean,
    excludeTeam?: AllTeamId,
    scatterWood?: boolean,
  ) => { hitCount: number; destroyedCount: number; playerTeamHit?: boolean };
  onSwarmEvictBuildings?: (
    x: number,
    z: number,
    radius: number,
    excludeTeam?: AllTeamId,
  ) => void;
  onDamageBuildingsInLine?: (
    x: number,
    z: number,
    halfLength: number,
    halfWidth: number,
    orientation: EarthquakeOrientation,
    woodDamage: number,
    ignite?: boolean,
    excludeTeam?: AllTeamId,
    maxDestroyCount?: number,
  ) => { hitCount: number; destroyedCount: number; playerTeamHit?: boolean };
  onEarthquakeImpact?: (
    x: number,
    z: number,
    radius: number,
    orientation?: EarthquakeOrientation,
    crackStage?: number,
    intensityScale?: number,
    reachScale?: number,
  ) => void;
  onFirestormCrater?: (x: number, z: number, radius: number) => void;
  onVolcanoImpact?: (x: number, z: number, radius: number) => void;
  onVolcanoLavaFlow?: (
    x: number,
    z: number,
    radius: number,
    duration: number,
  ) => void;
  onSpawnGhostArmy?: (x: number, z: number) => string | void;
  onLandbridgeComplete?: () => void;
  onErodePulse?: (
    x: number,
    z: number,
    radius: number,
    pulseIndex: number,
  ) => {
    poppedCount: number;
    poppedPositions: THREE.Vector3[];
    destroyedCount: number;
  };
  onPlayBlastTrick?: () => void;
}

export interface AiBuildingInfo {
  id: string;
  kind:
    | 'hut'
    | 'fence'
    | 'gate'
    | 'guard_tower'
    | 'warrior_hut'
    | 'firewarrior_hut';
  team: AllTeamId;
  stage: 0 | 1 | 2 | 3;
  position: THREE.Vector3;
  doorPosition?: THREE.Vector3;
  woodDelivered?: number;
  woodRequired?: number;
  frontWoodCount?: number;
  doorBlockedByTree?: boolean;
  enemyOccupants?: number;
  garrisonRole?: GuardTowerGarrisonRole | null;
}

export interface GeneralUpdateContext {
  followerCount: number;
  manaGeneratedThisFrame: number;
  followerManaRatePerMinute: number;
  drainInitialMana: (maxAmount: number) => number;
  activeTrainingHutCount: number;
  onAllocateTrainingMana: (amount: number) => number;
  outdoorKnights: Array<{
    id: string;
    position: THREE.Vector3;
    hasMagicalShield?: boolean;
  }>;
  getKnightPositionById: (knightId: string) => THREE.Vector3 | null;
  isBlockedByWall: (x: number, z: number) => boolean;
  findNearestStandingTree: (
    pos: THREE.Vector3,
    maxRadius: number,
  ) => { id: string; position: THREE.Vector3 } | null;
  onRustleTree: (treeId: string) => void;
  onDamageKnight: (
    knightId: string,
    amount: number,
    attacker?: { kind: 'enemy' | 'wildman'; id: string },
  ) => void;
  onLaunchKnightByBlast: (
    knightId: string,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    directDamage: number,
    fallDamage: number,
    isSpeedBoost: boolean,
  ) => boolean;
  onDelayBounceKnight?: (
    knightId: string,
    delaySeconds: number,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    directDamage: number,
    fallDamage: number,
  ) => boolean;
  onLoseQuarterMana: () => number;
  onGainMana?: (amount: number) => void;
  /** Classic direct casting: current tribe mana pool and spending. */
  getMana: () => number;
  spendMana: (amount: number) => boolean;
  onConvertWildman?: (x: number, z: number) => void;
  /** Enemy Convert impacts hypnotise nearby followers and disrupt monuments. */
  onEnemyConvertImpact?: (x: number, z: number, radius: number) => void;
  onNotice: (message: string, opts?: { involvesPlayer?: boolean }) => void;
  onPlayGeneralScream?: (pos?: { x: number; z: number }) => void;
  onPlayGhostDeath?: (pos?: { x: number; z: number }) => void;
  onPlayWildmanEat?: (volume?: number, pos?: { x: number; z: number }) => void;
  onPlayPunch?: (volume?: number, pos?: { x: number; z: number }) => void;
  onPlayDeath: (pos?: { x: number; z: number }) => void;
  onPlayReincarnate: (pos?: { x: number; z: number }) => void;
  onPlayWaterSplash?: (pos?: { x: number; z: number }) => void;
  onPlayEnemyBlast?: (pos?: { x: number; z: number }) => void;
  onPlayFirewarriorBlast?: (pos?: { x: number; z: number }) => void;
  onPlaySpellCast?: (
    spellId: SpellId | 'earthquake',
    pos?: { x: number; z: number },
  ) => void;
  onPlayLightningCharge?: (pos?: { x: number; z: number }) => void;
  onPlayLightningBounce?: (pos?: { x: number; z: number }) => void;
  onPlaySpellParry?: () => void;
  onPlayCounterSculpt?: () => void;
  onPlayWaveHorn?: () => void;
  buildings?: AiBuildingInfo[];
  canPlaceTeamBuildingAt?: (
    x: number,
    z: number,
    kind: 'hut' | 'guard_tower' | 'warrior_hut' | 'firewarrior_hut',
    ignoreTrees?: boolean,
  ) => boolean;
  placeTeamBuildingPlanAt?: (
    x: number,
    z: number,
    kind: 'hut' | 'guard_tower' | 'warrior_hut' | 'firewarrior_hut',
    team: RivalTeamId,
  ) => { id: string; position: THREE.Vector3 } | null;
  advanceTeamBuildingWork?: (
    hutId: string,
    dt: number,
  ) => { completedNow: boolean };
  onGeneralEnterGuardTower?: (towerId: string) => boolean;
  onGeneralExitGuardTower?: (towerId: string) => void;
  garrisonTeamGuardTower?: (
    towerId: string,
    role: 'firewarrior' | 'warrior',
  ) => boolean;
  findNearestWoodSource?: (
    from: THREE.Vector3,
    opts?: { sustainable?: boolean; homePos?: THREE.Vector3 },
  ) => { kind: 'tree' | 'pile'; id: string; position: THREE.Vector3 } | null;
  harvestFromTree?: (treeId: string) => boolean;
  takeFromPile?: (pileId: string) => boolean;
  deliverWoodToHut?: (hutId: string) => {
    readyToBuild: boolean;
    upgradedNow: boolean;
    blockedByTree?: boolean;
  };
  advanceConstruction?: (
    hutId: string,
    dt: number,
  ) => { completedNow: boolean };
  onDamageBuildingsInRadius?: (
    x: number,
    z: number,
    radius: number,
    woodDamage: number,
    ignite: boolean,
    excludeTeam?: AllTeamId,
    scatterWood?: boolean,
  ) => { hitCount: number; destroyedCount: number; playerTeamHit?: boolean };
  onDamageBuildingsInLine?: (
    x: number,
    z: number,
    halfLength: number,
    halfWidth: number,
    orientation: EarthquakeOrientation,
    woodDamage: number,
    ignite: boolean,
    excludeTeam?: AllTeamId,
    maxDestroyCount?: number,
  ) => { hitCount: number; destroyedCount: number; playerTeamHit?: boolean };
  onEarthquakeImpact?: (
    x: number,
    z: number,
    radius: number,
    casterTeam: RivalTeamId,
    orientation?: EarthquakeOrientation,
    crackStage?: number,
    intensityScale?: number,
    reachScale?: number,
  ) => void;
}

export interface GeneralSystem {
  portraitDataUrl: string;
  getClickableTargets: () => THREE.Object3D[];
  getEnemyClickableTargets: () => THREE.Object3D[];
  getWildmanClickableTargets: () => THREE.Object3D[];
  getEnemyByObject: (obj: THREE.Object3D) => EnemyTarget | null;
  getWildmanByObject: (obj: THREE.Object3D) => WildmanTarget | null;
  isGeneralObject: (obj: THREE.Object3D) => boolean;
  isSelected: () => boolean;
  setSelected: (selected: boolean) => void;
  setHovered: (hovered: boolean) => void;
  setSelectedEnemy: (enemyId: string | null) => void;
  setHoveredEnemy: (enemyId: string | null) => void;
  getSelectedEnemyId: () => string | null;
  getPosition: () => THREE.Vector3;
  getStatus: () => GeneralStatus;
  isGameOver: () => boolean;
  selectSpell: (spellId: SpellId | null) => boolean;
  toggleEarthquakeOrientation: () => EarthquakeOrientation;
  getEarthquakeOrientation: () => EarthquakeOrientation;
  toggleSpellCharging: (spellId: SpellId) => boolean;
  /** Direct charge grants/revokes used by monument worship rewards. */
  grantSpellCharge: (spellId: SpellId) => boolean;
  revokeSpellCharge: (spellId: SpellId) => boolean;
  unlockSpellCharging: (spellId: SpellId) => void;
  getChargingSpellIds: () => SpellId[];
  getActiveSpell: () => SpellId | null;
  isPointInSpellRange: (point: THREE.Vector3) => boolean;
  updateSpellCursor: (
    point: THREE.Vector3 | null,
    isHomingLock?: boolean,
  ) => boolean;
  commandMoveTo: (targetPoint: THREE.Vector3) => boolean;
  queueCirclePatrolArea: (center: THREE.Vector3) => 'added' | 'full' | 'unreachable';
  commandEnterGuardTower: (tower: {
    id: string;
    kind?: 'guard_tower' | 'hut';
    position: THREE.Vector3;
    doorPosition: THREE.Vector3;
  }) => boolean;
  exitGuardTower: (doorPosOverride?: THREE.Vector3) => boolean;
  getGarrisonedTowerId: () => string | null;
  getTeamPopulations: () => Record<RivalTeamId, number>;
  tryCastActiveSpellAt: (
    targetPoint: THREE.Vector3,
    hooks: SpellCastHooks,
    homingTarget?: BlastHomingTarget | null,
  ) => {
    casted: boolean;
    outOfRange?: boolean;
    noCharges?: boolean;
    onCooldown?: boolean;
    spellId?: SpellId;
    blastTrickTriggered?: boolean;
    notice?: string;
  };
  spawnWaterSplash: (x: number, y: number, z: number) => void;
  launchFirewarriorBlast: (
    casterTeam: AllTeamId,
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    dummyNoDamage?: boolean,
    inTower?: boolean,
  ) => void;
  pushEnemy: (
    enemyId: string,
    dirX: number,
    dirZ: number,
    pushForce: number,
  ) => void;
  spawnEnemyKnightAt: (x: number, z: number, team: RivalTeamId) => boolean;
  getLiveEnemies: () => EnemyTarget[];
  getLiveWildmen: () => WildmanTarget[];
  damageEnemy: (
    enemyId: string,
    amount: number,
    attackerTeam?: AllTeamId,
  ) => boolean;
  damageWildman: (wildmanId: string, amount: number) => boolean;
  warnGeneralsOfIncomingFirestorm: (
    worldX: number,
    worldZ: number,
    warnRadius: number,
  ) => boolean;
  handleFirestormImpact: (
    worldX: number,
    worldZ: number,
    killRadius: number,
    fleeRadius: number,
  ) => {
    enemyFollowersKilled: number;
    wildmenKilled: number;
    playerGeneralFled: boolean;
  };
  spawnFirestormBurnZone: (
    worldX: number,
    worldZ: number,
    radius?: number,
    duration?: number,
    casterTeam?: AllTeamId,
  ) => void;
  handleJormungandFireImpact: (
    worldX: number,
    worldZ: number,
    fireRadius: number,
  ) => {
    enemyFollowersKilled: number;
    wildmenKilled: number;
    generalsKilled: number;
    playerGeneralKilled: boolean;
  };
  handleFireGiantSmash: (
    worldX: number,
    worldZ: number,
    smashRadius: number,
    targetTeam: RivalTeamId,
  ) => {
    enemyFollowersKilled: number;
    generalsKilled: number;
  };
  getTeamDisplayLabel: (team: RivalTeamId) => string;
  toggleTeamAlliance: (team: RivalTeamId) => boolean;
  isTeamAllianceLocked: (team: RivalTeamId) => boolean;
  isTeamAllied: (team: RivalTeamId) => boolean;
  areTeamsAllied: (teamA: AllTeamId, teamB: AllTeamId) => boolean;
  getTeamFocusPosition: (team: RivalTeamId) => THREE.Vector3;
  update: (
    delta: number,
    elapsed: number,
    camera: THREE.Camera,
    context: GeneralUpdateContext,
  ) => void;
  resetForMap: (
    terrain: TerrainSystem,
    spawnX: number,
    spawnZ: number,
    enemySpawnX?: number,
    enemySpawnZ?: number,
    initialGeneralPos?: { x: number; z: number } | null,
    initialEnemyGeneralPos?: { x: number; z: number } | null,
    team3SpawnX?: number,
    team3SpawnZ?: number,
    initialTeam3GeneralPos?: { x: number; z: number } | null,
    team4SpawnX?: number,
    team4SpawnZ?: number,
    initialTeam4GeneralPos?: { x: number; z: number } | null,
    customWildmen?: Array<{ x: number; z: number }> | null,
    extraTeams?: ExtraTeamsMap,
    suppressDefaultWildmen?: boolean,
    disableRivalBaseBuilding?: boolean,
    initialAiProfiles?: Partial<Record<AllTeamId, AiScriptProfile>> | null,
  ) => void;
  triggerSpellParry: () => {
    triggered: boolean;
    parriedCount: number;
    onCooldown?: boolean;
    notice?: string;
  };
  convertWildmenAtTeam1Spawn: (
    onConvertWildman: (x: number, z: number) => void,
  ) => number;
  damageElderTemple: (amount: number) => boolean;
  getElderTemplePosition: () => THREE.Vector3 | null;
  getSnapshot: () => GeneralSnapshot;
  dispose: () => void;
}

interface AirborneState {
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  worldY: number;
  pendingFallDamage: number;
  fallDamageCancelled: boolean;
  fromHostileBlast: boolean;
  highFloat: boolean;
  floatTime: number;
}

interface WildmanEntity {
  id: string;
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  spriteCache: WildmanSpriteFrameCache;
  hitMesh: THREE.Mesh;
  home: THREE.Vector3;
  target: THREE.Vector3;
  hp: number;
  maxHp: number;
  waitTimer: number;
  eatNudgeTimer: number;
  attackCooldown: number;
  magicalShieldTimer: number;
  shieldMesh: THREE.Mesh;
  airborne: AirborneState;
  faceDirX: number;
  faceDirZ: number;
  animSeed: number;
}

const RIVAL_STARTING_KNIGHTS = 2;
const RIVAL_MAX_KNIGHTS_PER_TEAM = 34;
const RIVAL_GENERAL_ALLOWED_SPELLS: readonly SpellId[] = [
  'convert',
  'blast',
  'lightning',
  'landbridge',
  'earthquake',
];

type EnemyAiTask =
  | 'idle'
  | 'build_hut'
  | 'build_tower'
  | 'build_warrior_hut'
  | 'build_firewarrior_hut'
  | 'upgrade_hut'
  | 'attack_march'
  | 'defend_base';

interface EnemyEntity {
  id: string;
  label: string;
  team: RivalTeamId;
  role: FollowerRole;
  isGeneral: boolean;
  allowedSpells: readonly SpellId[];
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry | null;
  spriteCache: GeneralSpriteFrameCache | EnemyKnightSpriteFrameCache | null;
  fireGiantModel: FireGiant3DModel | null;
  specialistCache: SpecialistSpriteFrameCache;
  selectGlowSprite: THREE.Sprite;
  selectGlowMat: THREE.SpriteMaterial;
  selectRing: THREE.Mesh;
  selectRingMat: THREE.MeshBasicMaterial;
  selectPulseRing: THREE.Mesh;
  selectPulseMat: THREE.MeshBasicMaterial;
  hoverRing: THREE.Mesh;
  hoverRingMat: THREE.MeshBasicMaterial;
  selectAnim: number;
  shieldMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  home: THREE.Vector3;
  patrolTarget: THREE.Vector3;
  waitTimer: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  blastCooldown: number;
  convertCooldown: number;
  lightningCooldown: number;
  earthquakeCooldown: number;
  aiTask: EnemyAiTask;
  aiTargetBuildingId: string | null;
  aiBuildTargetPos: THREE.Vector3 | null;
  aiWaypoints: THREE.Vector3[];
  aiThinkTimer: number;
  aiBuildAttemptCursor: number;
  carryingWood: boolean;
  chopTimer: number;
  chopCount: number;
  targetWoodId: string | null;
  targetWoodKind: 'tree' | 'pile' | null;
  targetWoodPos: THREE.Vector3 | null;
  aiManaPool: number;
  aiSpellCharges: {
    convert: number;
    blast: number;
    lightning: number;
    earthquake: number;
  };
  aiSpellProgress: {
    convert: number;
    blast: number;
    lightning: number;
    earthquake: number;
  };
  lastAttackerTeam: AllTeamId | null;
  magicalShieldTimer: number;
  soakedTimer: number;
  castAnimTimer: number;
  attackAnimTimer: number;
  workAnimTimer: number;
  combatHpTimer: number;
  reincarnateAnimTimer: number;
  animSeed: number;
  airborne: AirborneState;
  faceDirX: number;
  faceDirZ: number;
  facingRight: boolean;
  alive: boolean;
}

type VfxKind =
  | SpellId
  | 'earthquake'
  | 'water_splash'
  | 'fall_impact'
  | 'blast_trick'
  | 'lightning_bounce';

interface ActiveLightningStrike {
  owner: 'player' | 'enemy';
  casterTeam?: AllTeamId;
  originPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  timer: number;
  totalDelay: number;
  bounceDepth: number;
  telegraphGroup: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  sparks: THREE.Mesh[];
  hooks: SpellCastHooks;
}

interface ActiveSpellVfx {
  group: THREE.Group;
  age: number;
  duration: number;
  kind: VfxKind;
  rings: THREE.Mesh[];
  motes: THREE.Mesh[];
  sprites: THREE.Sprite[];
  convertOriginX?: number;
  convertOriginZ?: number;
  convertRadius?: number;
  onConvertWildman?: (x: number, z: number) => void;
  isWaterThemed?: boolean;
}

interface FloatingTextSprite {
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
  age: number;
  duration: number;
  startY: number;
}

interface BlastFlameParticle {
  mesh: THREE.Mesh;
  phase: number;
  baseZ: number;
}

interface ConvertSmokePuff {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  baseScale: number;
}

interface ActiveFireball {
  spellKind:
    | 'blast'
    | 'convert'
    | 'firewarrior_blast'
    | 'landbridge'
    | 'earthquake';
  owner: 'player' | 'enemy';
  casterTeam?: AllTeamId;
  parried?: boolean;
  group: THREE.Group;
  visual?: Fireball3DVisual;
  blastRockGeometry?: THREE.BufferGeometry;
  blastRockMaterial?: THREE.Material;
  blastHaloMaterial?: THREE.SpriteMaterial;
  blastFlameGeometry?: THREE.BufferGeometry;
  blastFlameParticles?: BlastFlameParticle[];
  convertSmokeTexture?: THREE.CanvasTexture;
  convertSmokePuffs?: ConvertSmokePuff[];
  core: THREE.Mesh;
  outer: THREE.Mesh;
  groundGlow: THREE.Mesh;
  trail: THREE.Mesh[];
  trailHistory: THREE.Vector3[];
  casterOrigin: THREE.Vector3;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  homingTarget: BlastHomingTarget | { kind: 'general' } | null;
  /** Maximum homing lock distance from the player's cast origin, when range-limited. */
  homingRange?: number;
  age: number;
  maxLifetime: number;
  effectRadius: number;
  onBlastArea?: (x: number, z: number, radius: number) => void;
  onConvertWildman?: (x: number, z: number) => void;
  hooks?: SpellCastHooks;
  earthquakeOrientation?: EarthquakeOrientation;
  dummyNoDamage?: boolean;
  inTower?: boolean;
  castDelay?: number;
  isWaterThemed?: boolean;
  arrowGroup?: THREE.Group;
  isArcherArrow?: boolean;
}

const BLAST_FIREBALL_SPEED = 18.0; // Shared fast direct projectile speed for Blast and all spells (world units/sec)
const SWARM_CURSOR_COLOR = 0xb28cff;

function createSpellAuraSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const puffs = [
      [64, 64, 54, 34, 0.34],
      [42, 55, 28, 38, 0.25],
      [83, 68, 30, 35, 0.24],
      [59, 37, 32, 26, 0.2],
    ] as const;
    for (const [x, y, rx, ry, alpha] of puffs) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx / 54, ry / 54);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 54);
      grad.addColorStop(0, `rgba(11, 10, 18, ${alpha})`);
      grad.addColorStop(0.48, `rgba(18, 16, 27, ${alpha * 0.62})`);
      grad.addColorStop(1, 'rgba(18, 16, 27, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-54, -54, 108, 108);
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createEarthquakeCursorIconTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Dark carved obsidian spell tile frame matching SpellPanel EQ icon
    const pad = 12;
    const w = size - pad * 2;
    const h = size - pad * 2;
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      6,
      size / 2,
      size / 2,
      w * 0.62,
    );
    grad.addColorStop(0, 'rgba(38, 28, 22, 0.94)');
    grad.addColorStop(0.65, 'rgba(17, 19, 28, 0.94)');
    grad.addColorStop(1, 'rgba(8, 10, 16, 0.96)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(pad, pad, w, h, 14);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 226, 122, 0.92)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner subtle bezel
    ctx.strokeStyle = 'rgba(255, 130, 56, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pad + 6, pad + 6, w - 12, h - 12, 9);
    ctx.stroke();

    // Scale SpellPanel 48x36 viewBox EQ molten fracture glyph into canvas
    ctx.save();
    ctx.translate(16, 22);
    ctx.scale(2.0, 2.3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawMainCrack = () => {
      ctx.beginPath();
      ctx.moveTo(11, 6);
      ctx.lineTo(34, 10);
      ctx.lineTo(14, 15.5);
      ctx.lineTo(36, 20.5);
      ctx.lineTo(13, 25.5);
      ctx.lineTo(33, 30.5);
    };

    // Outer molten glow
    drawMainCrack();
    ctx.strokeStyle = 'rgba(255, 110, 36, 0.85)';
    ctx.lineWidth = 4.4;
    ctx.stroke();

    // Bright golden core crack
    drawMainCrack();
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Branch fractures
    ctx.beginPath();
    ctx.moveTo(19, 8);
    ctx.lineTo(25, 13);
    ctx.moveTo(28, 18);
    ctx.lineTo(20, 23);
    ctx.moveTo(26, 27);
    ctx.lineTo(30, 31);
    ctx.strokeStyle = '#ff8438';
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createConvertCircleSpriteTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.32, 'rgba(170, 244, 255, 0.96)');
    grad.addColorStop(0.66, 'rgba(56, 196, 255, 0.68)');
    grad.addColorStop(1, 'rgba(34, 128, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();

    // Crisp pixel-art four-point arcane star core
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 1, cy - 11, 2, 22);
    ctx.fillRect(cx - 11, cy - 1, 22, 2);
    ctx.fillStyle = '#b8f6ff';
    ctx.fillRect(cx - 3, cy - 3, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

const _up = new THREE.Vector3(0, 1, 0);
const _quatTarget = new THREE.Quaternion();
const _camRight = new THREE.Vector3();
const _camForward = new THREE.Vector3();

export function createGeneralSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
  spawnX: number,
  spawnZ: number,
  enemySpawnX = 36,
  enemySpawnZ = -19,
  initialGeneralPos?: { x: number; z: number } | null,
  initialEnemyGeneralPos?: { x: number; z: number } | null,
  team3SpawnX = -38,
  team3SpawnZ = 19,
  initialTeam3GeneralPos?: { x: number; z: number } | null,
  team4SpawnX = -38,
  team4SpawnZ = -19,
  initialTeam4GeneralPos?: { x: number; z: number } | null,
  initialCustomWildmen?: Array<{ x: number; z: number }> | null,
  playerGeneralVariant: GeneralSpriteVariant = 'black_wizard',
  initialExtraTeams?: ExtraTeamsMap,
  initialTeamAlliances?: Partial<Record<AllTeamId, number>>,
  suppressDefaultWildmen = false,
  disableRivalBaseBuilding = false,
  initialAiProfiles?: Partial<Record<AllTeamId, AiScriptProfile>> | null,
  initialArmageddonConfig?: ArmageddonChallengeConfig | null,
): GeneralSystem {
  const armageddonConfig: ArmageddonChallengeConfig | null =
    initialArmageddonConfig ?? null;
  const PARRY_WINDOW_SECONDS = 0.55;
  const PARRY_COOLDOWN_SECONDS = 1.6;
  const PARRY_RADIUS = 9.5;
  let parryActiveTimer = 0;
  let parryCooldownTimer = 0;
  let parriesCount = 0;
  let counterSculptCount = 0;
  let lastPlaySpellParryCallback: (() => void) | null = null;
  let lastPlayCounterSculptCallback: (() => void) | null = null;
  let lastPlayWaveHornCallback: (() => void) | null = null;

  // Armageddon Challenge state (Hut 6 Daily Speedrun vs Massive Fire Giant Boss & Temple)
  let armageddonElapsed = 0;
  let armageddonWaveNumber = 0;
  let armageddonNextWaveAt = ARMAGEDDON_WAVE_FIRST_SECONDS;
  let armageddonClearTimeMs: number | null = null;
  const elderTempleMaxHp = armageddonConfig
    ? Math.round(
        ARMAGEDDON_ELDER_TEMPLE_MAX_HP +
          Math.max(0, armageddonConfig.squadSize - 1) * 45,
      )
    : ARMAGEDDON_ELDER_TEMPLE_MAX_HP;
  let elderTempleHp = armageddonConfig ? elderTempleMaxHp : 0;
  let elderTempleDestroyed = !armageddonConfig;
  let elderTempleSiegeAccum = 0;

  // Fire Giant Boss High Gravity & Spell Resistance tuning
  const FIRE_GIANT_BOSS_GRAVITY_MULT = 3.4;
  const FIRE_GIANT_BOSS_KNOCKBACK_MULT = 0.24;
  const FIRE_GIANT_BOSS_LAUNCH_VY_MULT = 0.38;
  const FIRE_GIANT_BOSS_FALL_DAMAGE_MULT = 0.3;
  const FIRE_GIANT_BOSS_LIGHTNING_DIRECT_DAMAGE = 24;
  const FIRE_GIANT_BOSS_LIGHTNING_ARC_DAMAGE = 16;
  const enemyTowerFireCooldowns = new Map<string, number>();
  let elderHeavyLabelCooldown = 0;
  const isFireGiantBoss = (e: EnemyEntity): boolean =>
    Boolean(armageddonConfig && e.isGeneral && e.team === 2);

  let mapSuppressesDefaultWildmen = suppressDefaultWildmen;
  let mapDisablesRivalBaseBuilding = disableRivalBaseBuilding;
  const aiScriptProfiles: Partial<Record<AllTeamId, AiScriptProfile>> = {
    ...(initialAiProfiles ?? {}),
  };
  const aiTeamRaidCounts: Record<RivalTeamId, number> = {
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
  };
  const aiMaxConcurrentPlans = (team: RivalTeamId): number => {
    const v = aiScriptProfiles[team]?.maxBuildingsOnGo ?? 0;
    if (v <= 0) return 5;
    return Math.max(3, Math.min(6, Math.round(v / 12)));
  };
  const aiHutTargetFor = (team: RivalTeamId): number =>
    Math.max(36, aiScriptProfiles[team]?.hutTarget ?? 48);
  const aiCanRaid = (team: RivalTeamId): boolean => {
    const p = aiScriptProfiles[team];
    if (!p) return true;
    if ((p.attackPercentage ?? 100) <= 0) return false;
    // max_attacks in the original data counts simultaneous attack waves,
    // not lifetime raids â€” values of 0/1 mean "no cap" for our purposes.
    const maxAtk = p.maxAttacks ?? 0;
    return maxAtk <= 1 || aiTeamRaidCounts[team] < maxAtk;
  };
  const playerGeneralMeta = getGeneralMeta(playerGeneralVariant);
  const generalAtlas = createGeneralSpriteAtlas(playerGeneralVariant, 'texture');
  const ALL_RIVAL_TEAMS: readonly RivalTeamId[] = [2, 3, 4, 5, 6, 7, 8];
  const EXTRA_RIVAL_TEAMS: readonly ExtraRivalTeamId[] = [5, 6, 7, 8];

  const team2Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'red' ? 'black_wizard' : 'red';
  const team3Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'sunlight_wizard' ? 'black_wizard' : 'sunlight_wizard';
  const team4Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'green_wizard' ? 'black_wizard' : 'green_wizard';
  const team5Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'solar_warlord' ? 'black_wizard' : 'solar_warlord';
  const team6Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'jade_oracle' ? 'black_wizard' : 'jade_oracle';
  const team7Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'iron_dreadlord' ? 'black_wizard' : 'iron_dreadlord';
  const team8Variant: GeneralSpriteVariant =
    playerGeneralVariant === 'glacier_sovereign' ? 'black_wizard' : 'glacier_sovereign';

  const rivalGeneralVariants: Record<RivalTeamId, GeneralSpriteVariant> = {
    2: team2Variant,
    3: team3Variant,
    4: team4Variant,
    5: team5Variant,
    6: team6Variant,
    7: team7Variant,
    8: team8Variant,
  };

  const isWaterShamanVariant = (variant: GeneralSpriteVariant): boolean =>
    variant === 'black_wizard' || variant === 'blue';
  const isTeamWaterShaman = (team: AllTeamId): boolean =>
    team === 1
      ? isWaterShamanVariant(playerGeneralVariant)
      : isWaterShamanVariant(rivalGeneralVariants[team as RivalTeamId]);

  const rivalGeneralAtlases = {} as Record<RivalTeamId, ReturnType<typeof createGeneralSpriteAtlas>>;
  const rivalGeneralSpriteMats = {} as Record<RivalTeamId, THREE.SpriteMaterial>;
  for (const tid of ALL_RIVAL_TEAMS) {
    const atlas = createGeneralSpriteAtlas(rivalGeneralVariants[tid], 'geometry');
    rivalGeneralAtlases[tid] = atlas;
    rivalGeneralSpriteMats[tid] = new THREE.SpriteMaterial({
      map: atlas.texture,
      transparent: true,
      alphaTest: 0.15,
      depthWrite: true,
    });
  }
  const getRivalGeneralAtlas = (team: RivalTeamId) => rivalGeneralAtlases[team];
  const getRivalGeneralSpriteMat = (team: RivalTeamId) => rivalGeneralSpriteMats[team];

  const wildmanAtlas = createWildmanSpriteAtlas();
  const wildmanSpriteMat = new THREE.SpriteMaterial({
    map: wildmanAtlas.texture,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: true,
  });

  const rivalKnightAtlases = {} as Record<RivalTeamId, ReturnType<typeof createEnemyKnightSpriteAtlas>>;
  const rivalKnightSpriteMats = {} as Record<RivalTeamId, THREE.SpriteMaterial>;
  for (const tid of ALL_RIVAL_TEAMS) {
    const visualTeam = getVisualTeamForGeneralVariant(rivalGeneralVariants[tid]);
    const kAtlas = createEnemyKnightSpriteAtlas(visualTeam);
    rivalKnightAtlases[tid] = kAtlas;
    rivalKnightSpriteMats[tid] = new THREE.SpriteMaterial({
      map: kAtlas.texture,
      transparent: true,
      alphaTest: 0.15,
      depthWrite: true,
    });
  }
  const getEnemyKnightAtlas = (team: RivalTeamId) => rivalKnightAtlases[team];
  const getEnemyKnightSpriteMat = (team: RivalTeamId) => rivalKnightSpriteMats[team];

  // Specialist Warrior & Firewarrior sprite atlases for all rival AI tribes (Teams 2..8)
  const aiSpecialistAtlases = {} as Record<
    RivalTeamId,
    { warrior: SpecialistSpriteAtlas; firewarrior: SpecialistSpriteAtlas }
  >;
  const aiSpecialistMats = {} as Record<
    RivalTeamId,
    { warrior: THREE.SpriteMaterial; firewarrior: THREE.SpriteMaterial }
  >;
  for (const tid of ALL_RIVAL_TEAMS) {
    const visualTeam = getVisualTeamForGeneralVariant(rivalGeneralVariants[tid]);
    const wAtlas = createSpecialistSpriteAtlas('warrior', visualTeam);
    const fAtlas = createSpecialistSpriteAtlas('firewarrior', visualTeam);
    aiSpecialistAtlases[tid] = { warrior: wAtlas, firewarrior: fAtlas };
    aiSpecialistMats[tid] = {
      warrior: new THREE.SpriteMaterial({
        map: wAtlas.texture,
        transparent: true,
        alphaTest: 0.15,
        depthWrite: true,
      }),
      firewarrior: new THREE.SpriteMaterial({
        map: fAtlas.texture,
        transparent: true,
        alphaTest: 0.15,
        depthWrite: true,
      }),
    };
  }

  const teamGlowTextures: Record<AllTeamId, THREE.CanvasTexture> = {
    1: createTeamSelectionGlowTexture(1),
    2: createTeamSelectionGlowTexture(2),
    3: createTeamSelectionGlowTexture(3),
    4: createTeamSelectionGlowTexture(4),
    5: createTeamSelectionGlowTexture(5),
    6: createTeamSelectionGlowTexture(6),
    7: createTeamSelectionGlowTexture(7),
    8: createTeamSelectionGlowTexture(8),
  };

  const shadowTex = createContactShadowTexture();
  const convertSpriteTex = createConvertCircleSpriteTexture();

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Shared shadow / ring geometries
  const shadowGeo = new THREE.PlaneGeometry(1.9, 1.55);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shieldGeo = new THREE.SphereGeometry(0.98, 16, 12);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x8ef2ff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldRimGeo = new THREE.RingGeometry(0.76, 0.94, 24);
  shieldRimGeo.rotateX(-Math.PI / 2);
  const shieldRimMat = new THREE.MeshBasicMaterial({
    color: 0xbef7ff,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // =========================================================================
  // 1. THE GENERAL (PLAYER AVATAR â€” AUTHENTIC 8-DIRECTIONAL SPRITE ATLAS)
  // =========================================================================
  const generalRoot = new THREE.Group();
  worldGroup.add(generalRoot);

  const generalSpriteMat = new THREE.SpriteMaterial({
    map: generalAtlas.texture,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: true,
  });
  const generalSprite = new THREE.Sprite(generalSpriteMat);
  generalSprite.center.set(0.5, generalAtlas.spriteCenterY);
  generalSprite.scale.set(
    generalAtlas.spriteScale,
    generalAtlas.spriteScale,
    1,
  );
  generalSprite.position.set(0, 0.03, 0);
  generalSprite.renderOrder = 4;
  generalSprite.userData = { kind: 'general' };
  generalRoot.add(generalSprite);

  const setPlayerGeneralVisualVisible = (visible: boolean) => {
    generalSprite.visible = visible;
  };

  const playerVisualTeam = getVisualTeamForGeneralVariant(playerGeneralVariant);
  const generalSelectGlowMat = new THREE.SpriteMaterial({
    map: teamGlowTextures[playerVisualTeam],
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const generalSelectGlowSprite = new THREE.Sprite(generalSelectGlowMat);
  generalSelectGlowSprite.scale.set(2.95, 3.25, 1);
  generalSelectGlowSprite.position.set(0, 1.28, 0);
  generalSelectGlowSprite.renderOrder = 3;
  generalSelectGlowSprite.visible = false;
  generalRoot.add(generalSelectGlowSprite);

  const generalHitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 2.5, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  generalHitMesh.position.y = 1.25;
  generalHitMesh.userData = { kind: 'general' };
  generalRoot.userData.generalUnit = true;
  generalRoot.add(generalHitMesh);

  const generalGroundAnchor = new THREE.Group();
  generalRoot.add(generalGroundAnchor);

  const generalShadow = new THREE.Mesh(shadowGeo, shadowMat);
  generalShadow.position.y = 0.04;
  generalGroundAnchor.add(generalShadow);

  // Team 1 selection ring & pulse (matched to player's chosen General)
  const selectRingGeo = new THREE.RingGeometry(0.84, 1.06, 40);
  selectRingGeo.rotateX(-Math.PI / 2);
  const selectRingMat = new THREE.MeshBasicMaterial({
    color: TEAM_SELECTION_RING_COLORS[playerVisualTeam].ring,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
  selectRing.position.y = 0.07;
  selectRing.visible = false;
  generalGroundAnchor.add(selectRing);

  const selectPulseGeo = new THREE.RingGeometry(1.06, 1.32, 40);
  selectPulseGeo.rotateX(-Math.PI / 2);
  const selectPulseMat = new THREE.MeshBasicMaterial({
    color: TEAM_SELECTION_RING_COLORS[playerVisualTeam].pulse,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const selectPulseRing = new THREE.Mesh(selectPulseGeo, selectPulseMat);
  selectPulseRing.position.y = 0.068;
  selectPulseRing.visible = false;
  generalGroundAnchor.add(selectPulseRing);

  const hoverRingGeo = new THREE.RingGeometry(1.08, 1.18, 40);
  hoverRingGeo.rotateX(-Math.PI / 2);
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: TEAM_SELECTION_RING_COLORS[playerVisualTeam].hover,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
  hoverRing.position.y = 0.07;
  hoverRing.visible = false;
  generalGroundAnchor.add(hoverRing);

  // Subtle General HP bar floating above sprite (visible when damaged)
  const generalHpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.16),
    new THREE.MeshBasicMaterial({
      color: 0x111720,
      side: THREE.DoubleSide,
      depthTest: false,
    }),
  );
  generalHpBg.position.set(0, 2.95, 0);
  generalHpBg.renderOrder = 10;
  generalHpBg.visible = false;
  generalRoot.add(generalHpBg);

  const generalHpFillMat = new THREE.MeshBasicMaterial({
    color: 0x5ae69f,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  const generalHpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.1),
    generalHpFillMat,
  );
  generalHpFill.position.set(0, 0, 0.01);
  generalHpBg.add(generalHpFill);

  // =========================================================================
  // 2. MYSTICAL FORCE AURA (INDICATES SELECTED SPELL'S EXACT RANGE BOUNDARY)
  // Attached directly to worldGroup & conformed to the ground so it ALWAYS sits
  // on the terrain surface â€” never floating at tower elevation when garrisoned!
  // =========================================================================
  const extractFlatRingCoords = (geo: THREE.BufferGeometry): Float32Array => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const coords = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      coords[i * 2] = posAttr.getX(i);
      coords[i * 2 + 1] = posAttr.getZ(i);
    }
    return coords;
  };

  const auraGroup = new THREE.Group();
  auraGroup.name = 'SpellRangeAura';
  auraGroup.userData.groundHug = true;
  auraGroup.visible = false;
  worldGroup.add(auraGroup);

  const auraDiscGeo = new THREE.CircleGeometry(1, 64);
  auraDiscGeo.rotateX(-Math.PI / 2);
  const auraDiscMat = new THREE.MeshBasicMaterial({
    color: 0x08080c,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const auraDisc = new THREE.Mesh(auraDiscGeo, auraDiscMat);
  auraDisc.position.y = 0.11;
  auraDisc.visible = false;
  auraGroup.add(auraDisc);

  const auraOuterGeo = new THREE.RingGeometry(0.955, 1.0, 96);
  auraOuterGeo.rotateX(-Math.PI / 2);
  const auraOuterFlatCoords = extractFlatRingCoords(auraOuterGeo);
  const auraOuterMat = new THREE.MeshBasicMaterial({
    color: 0x08080c,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const auraOuter = new THREE.Mesh(auraOuterGeo, auraOuterMat);
  auraOuter.position.y = 0.14;
  auraOuter.visible = false;
  auraOuter.renderOrder = 6;
  auraOuter.frustumCulled = false;
  auraOuter.userData.sphereConform = {
    flatCoords: auraOuterFlatCoords,
    cx: 0,
    cz: 0,
    scale: 1,
    lift: 0.32,
    dirty: true,
  };
  worldGroup.add(auraOuter);

  const auraInnerGeo = new THREE.RingGeometry(0.84, 0.865, 96);
  auraInnerGeo.rotateX(-Math.PI / 2);
  const auraInnerFlatCoords = extractFlatRingCoords(auraInnerGeo);
  const auraInnerMat = new THREE.MeshBasicMaterial({
    color: 0x08080c,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const auraInner = new THREE.Mesh(auraInnerGeo, auraInnerMat);
  auraInner.position.y = 0.13;
  auraInner.visible = false;
  auraInner.renderOrder = 6;
  auraInner.frustumCulled = false;
  auraInner.userData.sphereConform = {
    flatCoords: auraInnerFlatCoords,
    cx: 0,
    cz: 0,
    scale: 1,
    lift: 0.28,
    dirty: true,
  };
  worldGroup.add(auraInner);

  const setSpellAuraVisible = (visible: boolean) => {
    auraGroup.visible = visible;
    auraOuter.visible = visible;
    auraInner.visible = visible;
  };

  // 12 orbiting mystical rune orbs riding along the spell range perimeter
  const auraMotes: THREE.Mesh[] = [];
  const auraMoteGeo = new THREE.OctahedronGeometry(0.16, 0);
  const auraMoteMat = new THREE.MeshBasicMaterial({
    color: 0x08080c,
    transparent: true,
    opacity: 0.38,
  });
  for (let i = 0; i < 12; i++) {
    const mote = new THREE.Mesh(auraMoteGeo, auraMoteMat);
    auraGroup.add(mote);
    auraMotes.push(mote);
  }

  // Soft, rotating smoke wisps give the spell range aura an arcane ground haze.
  const auraSmokeTexture = createSpellAuraSmokeTexture();
  const auraSmokeGeo = new THREE.PlaneGeometry(1, 1);
  auraSmokeGeo.rotateX(-Math.PI / 2);
  const auraSmokeMat = new THREE.MeshBasicMaterial({
    map: auraSmokeTexture,
    color: 0x17131f,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const auraSmokeWisps: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const wisp = new THREE.Mesh(auraSmokeGeo, auraSmokeMat);
    wisp.visible = false;
    auraGroup.add(wisp);
    auraSmokeWisps.push(wisp);
  }

  // Terrain target cursor reticle when casting a spell
  const spellCursorGroup = new THREE.Group();
  spellCursorGroup.visible = false;
  worldGroup.add(spellCursorGroup);

  const cursorRingGeo = new THREE.RingGeometry(0.75, 1.0, 32);
  cursorRingGeo.rotateX(-Math.PI / 2);
  const cursorRingMat = new THREE.MeshBasicMaterial({
    color: 0x52d6ff,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const cursorRing = new THREE.Mesh(cursorRingGeo, cursorRingMat);
  cursorRing.position.y = 0.16;
  spellCursorGroup.add(cursorRing);

  // Directional Earthquake preview: white transparent bar (flips on Spacebar) + crisp EQ spell icon
  const eqCursorGroup = new THREE.Group();
  eqCursorGroup.visible = false;
  spellCursorGroup.add(eqCursorGroup);

  const eqCursorBarGeo = new THREE.PlaneGeometry(
    EARTHQUAKE_LINE_HALF_LENGTH * 2,
    EARTHQUAKE_LINE_HALF_WIDTH * 1.15,
  );
  eqCursorBarGeo.rotateX(-Math.PI / 2);
  const eqCursorBarMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const eqCursorBar = new THREE.Mesh(eqCursorBarGeo, eqCursorBarMat);
  eqCursorBar.position.y = 0.16;
  eqCursorGroup.add(eqCursorBar);

  const eqCursorIconTex = createEarthquakeCursorIconTexture();
  const eqCursorIconMat = new THREE.SpriteMaterial({
    map: eqCursorIconTex,
    transparent: true,
    opacity: 0.96,
    depthTest: false,
    depthWrite: false,
  });
  const eqCursorIconSprite = new THREE.Sprite(eqCursorIconMat);
  eqCursorIconSprite.position.set(0, 1.3, 0);
  eqCursorIconSprite.scale.set(2.35, 2.35, 1);
  eqCursorIconSprite.renderOrder = 15;
  eqCursorIconSprite.visible = false;
  spellCursorGroup.add(eqCursorIconSprite);

  // Map tactical grid helper (step = 4, matching terrain.ts gridMesh)
  // Used by Lightning strike hit detection so walking units & Generals who step
  // into a struck grid tile take a direct Lightning hit.
  const MAP_TACTICAL_GRID_STEP = 4;
  const MAP_TACTICAL_TILE_W = MAP_TACTICAL_GRID_STEP * CELL_WORLD_SIZE_X;
  const MAP_TACTICAL_TILE_D = MAP_TACTICAL_GRID_STEP * CELL_WORLD_SIZE_Z;
  const MAP_TACTICAL_MAX_TILE =
    Math.floor((GRID_SIZE - 1) / MAP_TACTICAL_GRID_STEP) - 1;

  const getMapTacticalGridCell = (wx: number, wz: number) => ({
    tx: THREE.MathUtils.clamp(
      Math.floor((wx + WORLD_HALF) / MAP_TACTICAL_TILE_W),
      0,
      MAP_TACTICAL_MAX_TILE,
    ),
    tz: THREE.MathUtils.clamp(
      Math.floor((wz - WORLD_MIN_Z) / MAP_TACTICAL_TILE_D),
      0,
      MAP_TACTICAL_MAX_TILE,
    ),
  });

  const isInSameMapGridCell = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
  ): boolean => {
    const a = getMapTacticalGridCell(ax, az);
    const b = getMapTacticalGridCell(bx, bz);
    return a.tx === b.tx && a.tz === b.tz;
  };

  interface ActiveLightningGridArc {
    tx: number;
    tz: number;
    impactPos: THREE.Vector3;
    owner: 'player' | 'enemy';
    casterTeam: AllTeamId;
    age: number;
    duration: number;
    hitUnitIds: Set<string>;
  }
  const activeLightningGridArcs: ActiveLightningGridArc[] = [];

  // Reincarnation rising light beam at the Reincarnation Site
  const reincarnateBeamGroup = new THREE.Group();
  reincarnateBeamGroup.visible = false;
  worldGroup.add(reincarnateBeamGroup);

  // Golden Arcane Parry Shield Dome attached to the player Shaman during active Spell Parry window
  const parryDomeGroup = new THREE.Group();
  parryDomeGroup.visible = false;
  const parrySphereMat = new THREE.MeshBasicMaterial({
    color: 0xffdf6b,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const parrySphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 22, 16),
    parrySphereMat,
  );
  parrySphereMesh.position.y = 1.45;
  parryDomeGroup.add(parrySphereMesh);
  const parryRingMat = new THREE.MeshBasicMaterial({
    color: 0x7ef6ff,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const parryRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.75, 32),
    parryRingMat,
  );
  parryRingMesh.rotation.x = -Math.PI / 2;
  parryRingMesh.position.y = 0.14;
  parryDomeGroup.add(parryRingMesh);
  generalRoot.add(parryDomeGroup);

  // Destructible 3D Fire Giant's Temple (Armageddon Hut 6 Boss Objective)
  const elderTempleGroup = new THREE.Group();
  elderTempleGroup.visible = false;
  let elderTempleCrystal: THREE.Mesh | null = null;
  let elderTempleRing: THREE.Mesh | null = null;
  let elderTempleHpFill: THREE.Mesh | null = null;
  let elderTempleHpBg: THREE.Mesh | null = null;
  const elderTempleWorldPos = new THREE.Vector3();
  if (armageddonConfig) {
    const tPos = armageddonConfig.templePos;
    const ts = terrain.sampleHeight(tPos.x, tPos.z);
    elderTempleWorldPos.set(tPos.x, ts ? ts.y : 2.5, tPos.z);
    elderTempleGroup.position.copy(elderTempleWorldPos);
    elderTempleGroup.visible = true;

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x241922,
      roughness: 0.72,
      metalness: 0.18,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x5c0d0d,
      emissiveIntensity: 0.65,
      roughness: 0.45,
      metalness: 0.35,
    });

    // 3-tier obsidian stepped pyramid temple base
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.3, 6.4), stoneMat);
    base1.position.y = 0.65;
    elderTempleGroup.add(base1);

    const base2 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.5, 4.8), stoneMat);
    base2.position.y = 2.0;
    elderTempleGroup.add(base2);

    const sanctum = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), trimMat);
    sanctum.position.y = 3.7;
    elderTempleGroup.add(sanctum);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.1, 4), stoneMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.75;
    elderTempleGroup.add(roof);

    // 4 corner flame braziers
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff6a24,
      transparent: true,
      opacity: 0.92,
    });
    for (const [bx, bz] of [
      [-2.6, -2.6],
      [2.6, -2.6],
      [-2.6, 2.6],
      [2.6, 2.6],
    ] as const) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 2.4, 8), stoneMat);
      pillar.position.set(bx, 1.2, bz);
      elderTempleGroup.add(pillar);
      const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), flameMat);
      ember.position.set(bx, 2.75, bz);
      elderTempleGroup.add(ember);
    }

    // Hovering crimson-gold arcane obelisk crystal above roof
    elderTempleCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffc145,
        transparent: true,
        opacity: 0.95,
      }),
    );
    elderTempleCrystal.position.y = 7.8;
    elderTempleGroup.add(elderTempleCrystal);

    // Pulsing sanctuary ring on the ground
    elderTempleRing = new THREE.Mesh(
      new THREE.RingGeometry(4.1, 4.75, 36),
      new THREE.MeshBasicMaterial({
        color: 0xff3b26,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    elderTempleRing.rotation.x = -Math.PI / 2;
    elderTempleRing.position.y = 0.14;
    elderTempleGroup.add(elderTempleRing);

    // Floating Temple HP Bar above the crystal
    elderTempleHpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.34),
      new THREE.MeshBasicMaterial({
        color: 0x16090c,
        side: THREE.DoubleSide,
        depthTest: false,
      }),
    );
    elderTempleHpBg.position.set(0, 9.5, 0);
    elderTempleHpBg.renderOrder = 14;
    elderTempleGroup.add(elderTempleHpBg);

    elderTempleHpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 0.22),
      new THREE.MeshBasicMaterial({
        color: 0xff4b2b,
        side: THREE.DoubleSide,
        depthTest: false,
      }),
    );
    elderTempleHpFill.position.set(0, 0, 0.01);
    elderTempleHpBg.add(elderTempleHpFill);

    worldGroup.add(elderTempleGroup);
  }

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x73d4ff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.35, 14, 16, 1, true),
    beamMat,
  );
  beamCyl.position.y = 7;
  reincarnateBeamGroup.add(beamCyl);

  const beamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff0b3,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.48, 14, 12, 1, true),
    beamCoreMat,
  );
  beamCore.position.y = 7;
  reincarnateBeamGroup.add(beamCore);

  // Team 2 (Rival General) crimson reincarnation light beam at Team 2's Spawn Point
  const enemyReincarnateBeamGroup = new THREE.Group();
  enemyReincarnateBeamGroup.visible = false;
  worldGroup.add(enemyReincarnateBeamGroup);

  const enemyBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff4757,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const enemyBeamCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.35, 14, 16, 1, true),
    enemyBeamMat,
  );
  enemyBeamCyl.position.y = 7;
  enemyReincarnateBeamGroup.add(enemyBeamCyl);

  const enemyBeamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffcfa0,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const enemyBeamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.48, 14, 12, 1, true),
    enemyBeamCoreMat,
  );
  enemyBeamCore.position.y = 7;
  enemyReincarnateBeamGroup.add(enemyBeamCore);

  // Team 3 (Sunlight Wizard) golden sun reincarnation beam at Team 3's Spawn Point
  const team3ReincarnateBeamGroup = new THREE.Group();
  team3ReincarnateBeamGroup.visible = false;
  worldGroup.add(team3ReincarnateBeamGroup);

  const team3BeamMat = new THREE.MeshBasicMaterial({
    color: 0xffd23f,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const team3BeamCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.35, 14, 16, 1, true),
    team3BeamMat,
  );
  team3BeamCyl.position.y = 7;
  team3ReincarnateBeamGroup.add(team3BeamCyl);

  const team3BeamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff6c2,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const team3BeamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.48, 14, 12, 1, true),
    team3BeamCoreMat,
  );
  team3BeamCore.position.y = 7;
  team3ReincarnateBeamGroup.add(team3BeamCore);

  // Team 4 (Loki) emerald reincarnation beam at Team 4's Spawn Point
  const team4ReincarnateBeamGroup = new THREE.Group();
  team4ReincarnateBeamGroup.visible = false;
  worldGroup.add(team4ReincarnateBeamGroup);

  const team4BeamMat = new THREE.MeshBasicMaterial({
    color: 0x2ecc71,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const team4BeamCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.35, 14, 16, 1, true),
    team4BeamMat,
  );
  team4BeamCyl.position.y = 7;
  team4ReincarnateBeamGroup.add(team4BeamCyl);

  const team4BeamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xb8ffd4,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const team4BeamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.48, 14, 12, 1, true),
    team4BeamCoreMat,
  );
  team4BeamCore.position.y = 7;
  team4ReincarnateBeamGroup.add(team4BeamCore);

  // Teams 5â€“8 (Solar Warlord, Jade Oracle, Iron Dreadlord, Glacier Sovereign) reincarnation beams
  const extraBeamColors: Record<ExtraRivalTeamId, [number, number]> = {
    5: [0xff9d2e, 0xffe4a3],
    6: [0x22e0b4, 0xb8fff0],
    7: [0xe84a90, 0xffbddb],
    8: [0x54d8ff, 0xd4f7ff],
  };
  const extraReincarnateBeams = {} as Record<
    ExtraRivalTeamId,
    {
      group: THREE.Group;
      mat: THREE.MeshBasicMaterial;
      cyl: THREE.Mesh;
      coreMat: THREE.MeshBasicMaterial;
      core: THREE.Mesh;
      spawnPoint: THREE.Vector3;
      active: boolean;
      reincarnating: boolean;
      timer: number;
    }
  >;
  for (const tid of EXTRA_RIVAL_TEAMS) {
    const [outerCol, innerCol] = extraBeamColors[tid];
    const bGroup = new THREE.Group();
    bGroup.visible = false;
    worldGroup.add(bGroup);
    const bMat = new THREE.MeshBasicMaterial({
      color: outerCol,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.35, 14, 16, 1, true),
      bMat,
    );
    bCyl.position.y = 7;
    bGroup.add(bCyl);
    const bCoreMat = new THREE.MeshBasicMaterial({
      color: innerCol,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.48, 14, 12, 1, true),
      bCoreMat,
    );
    bCore.position.y = 7;
    bGroup.add(bCore);
    const initCfg = initialExtraTeams?.[tid];
    extraReincarnateBeams[tid] = {
      group: bGroup,
      mat: bMat,
      cyl: bCyl,
      coreMat: bCoreMat,
      core: bCore,
      spawnPoint: new THREE.Vector3(initCfg?.spawn.x ?? 0, 0, initCfg?.spawn.z ?? 0),
      active: Boolean(initCfg),
      reincarnating: false,
      timer: 0,
    };
  }

  // =========================================================================
  // 3. STATE & MUTABLE ENTITIES
  // =========================================================================
  const spawnPoint = new THREE.Vector3(spawnX, 0, spawnZ);
  const enemySpawnPoint = new THREE.Vector3(enemySpawnX, 0, enemySpawnZ);
  const team3SpawnPoint = new THREE.Vector3(team3SpawnX, 0, team3SpawnZ);
  const team4SpawnPoint = new THREE.Vector3(team4SpawnX, 0, team4SpawnZ);
  let enemyGeneralReincarnating = false;
  let enemyReincarnateTimer = 0;
  let team3GeneralReincarnating = false;
  let team3ReincarnateTimer = 0;
  let team4GeneralReincarnating = false;
  let team4ReincarnateTimer = 0;
  let status: GeneralStatus = 'alive';
  let hp = GENERAL_MAX_HP;
  let generalAttackCooldown = 0;
  let selected = true; // Start with the General ready to lead her tribe!
  let hovered = false;
  let selectedEnemyId: string | null = null;
  let hoveredEnemyId: string | null = null;
  let faceDirX = 0;
  let faceDirZ = 1;
  let castAnimTimer = 0;
  let blastArcaneCastTimer = 0;
  let generalSoakedTimer = 0;
  let waterSoakLabelCooldown = 0;
  const WATER_BLAST_SOAK_DURATION = 2.75;
  const WATER_BLAST_SOAK_SPEED_MULT = 0.76;
  let attackAnimTimer = 0;
  let lastGeneralAnimState: GeneralAnimState = 'idle';
  let lastGeneralAnimDir: GeneralFacingDir = 0;
  let lastGeneralAnimFlipX = false;
  let generalCombatHpTimer = 0;
  let generalLavaFleeCooldown = 0;
  let generalLavaScreamCooldown = 0;
  let reincarnateAnimTimer = 0;
  let selectAnim = 1;
  let activeSpell: SpellId | null = null;
  let earthquakeOrientation: EarthquakeOrientation = 'horizontal';
  interface PendingSpellOrder {
    spellId: SpellId;
    targetPoint: THREE.Vector3;
    hooks: SpellCastHooks;
    homingTarget: BlastHomingTarget | null;
    repathTimer: number;
    earthquakeOrientation?: EarthquakeOrientation;
  }
  let pendingSpellOrder: PendingSpellOrder | null = null;
  let auraCurrentRadius = 0.1;
  let reincarnateTimer = 0;
  let rivalTribeStolenMana = 0;
  let lastNoticeCallback: ((message: string) => void) | null = null;
  let lastPlayDeathCallback: (() => void) | null = null;
  let lastPlayGeneralScreamCallback: (() => void) | null = null;
  let generalScreamCooldown = 0;
  let generalCloseEncounterScreamCooldown = 0;
  let rivalGeneralScreamCooldown = 0;

  const triggerGeneralScream = (
    isPlayerGeneral = true,
    cooldownOverride?: number,
  ): void => {
    if (isPlayerGeneral) {
      if (generalScreamCooldown > 0) return;
      generalScreamCooldown = cooldownOverride ?? 1.8;
      generalCloseEncounterScreamCooldown = Math.max(
        generalCloseEncounterScreamCooldown,
        3.6,
      );
      lastPlayGeneralScreamCallback?.();
    } else {
      if (rivalGeneralScreamCooldown > 0) return;
      rivalGeneralScreamCooldown = cooldownOverride ?? 2.2;
      lastPlayGeneralScreamCallback?.();
    }
  };
  let lastGainManaCallback: ((amount: number) => void) | null = null;
  let lastGetManaCallback: (() => number) | null = null;
  let lastSpendManaCallback: ((amount: number) => boolean) | null = null;
  let lastExitGuardTowerCallback: ((towerId: string) => void) | null = null;
  let garrisonedTowerId: string | null = null;
  let garrisonedBuildingKind: 'guard_tower' | 'hut' | null = null;
  const garrisonedTowerPos = new THREE.Vector3();
  const garrisonedTowerDoorPos = new THREE.Vector3();
  let pendingEnterTower: {
    id: string;
    kind: 'guard_tower' | 'hut';
    position: THREE.Vector3;
    doorPosition: THREE.Vector3;
  } | null = null;
  const lastTeamTotalPop: Record<RivalTeamId, number> = {
    2: RIVAL_STARTING_KNIGHTS,
    3: RIVAL_STARTING_KNIGHTS,
    4: RIVAL_STARTING_KNIGHTS,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
  };
  const pendingReincarnateBonusMana: Record<RivalTeamId, number> = {
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
  };
  let gameOver = false;
  let gameOutcome: GameOutcome = 'playing';
  let eliminatedTeam: 'team1' | 'team2' | null = null;
  let team2HadUnits = false;
  let waypoints: THREE.Vector3[] = [];
  const generalPatrolAreas: THREE.Vector3[] = [];
  const generalPatrolLoop: THREE.Vector3[] = [];
  let generalPatrolCursor = 0;
  let generalPatrolActive = false;
  let gx = 128;
  let gz = 128;
  let word = 240;
  let zoneLabel = 'Plane 6 (SE)';

  // Ground marker showing where an out-of-range queued spell will fire once the General walks into range
  const pendingSpellRingGeo = new THREE.RingGeometry(0.62, 0.92, 28);
  pendingSpellRingGeo.rotateX(-Math.PI / 2);
  const pendingSpellRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd75e,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pendingSpellRing = new THREE.Mesh(
    pendingSpellRingGeo,
    pendingSpellRingMat,
  );
  pendingSpellRing.visible = false;
  worldGroup.add(pendingSpellRing);

  let lastManaPerMinute = GENERAL_MANA_PER_MINUTE;
  let lastGeneralManaPerMinute = GENERAL_MANA_PER_MINUTE;
  let lastFollowerManaPerMinute = 0;
  let lastManaUsedPerMinute = 0;
  let lastSpellManaUsedPerMinute = 0;
  let lastTrainingManaUsedPerMinute = 0;
  let lastManaStrainRatio = 0;
  let lastSpellManaSharePct = 100;
  let lastTrainingManaSharePct = 0;
  let lastManaWasted = false;
  const lastSpellChargeRatesPerMinute: Record<SpellId, number> = {
    convert: 0,
    blast: 0,
    ghost_army: 0,
    swarm: 0,
    landbridge: 0,
    lightning: 0,
    tornado: 0,
    flatten: 0,
    erode: 0,
    earthquake: 0,
    firestorm: 0,
    volcano: 0,
  };

  const createIdleAirborne = (): AirborneState => ({
    active: false,
    vx: 0,
    vy: 0,
    vz: 0,
    worldY: 0,
    pendingFallDamage: 0,
    fallDamageCancelled: false,
    fromHostileBlast: false,
    highFloat: false,
    floatTime: 0,
  });

  const generalAirborne: AirborneState = createIdleAirborne();

  const spellChargingEnabled: Record<SpellId, boolean> = {
    convert: true,
    blast: true,
    ghost_army: false,
    swarm: false,
    landbridge: false,
    lightning: false,
    tornado: false,
    flatten: false,
    erode: false,
    earthquake: false,
    firestorm: false,
    volcano: false,
  };
  const spellCharges: Record<SpellId, number> = {
    convert:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.convert !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.convert
        : SPELL_BY_ID.convert.startingCharges,
    blast:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.blast !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.blast
        : SPELL_BY_ID.blast.startingCharges,
    ghost_army:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.ghost_army !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.ghost_army
        : SPELL_BY_ID.ghost_army.startingCharges,
    swarm:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.swarm !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.swarm
        : SPELL_BY_ID.swarm.startingCharges,
    landbridge:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.landbridge !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.landbridge
        : SPELL_BY_ID.landbridge.startingCharges,
    lightning:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.lightning !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.lightning
        : SPELL_BY_ID.lightning.startingCharges,
    tornado: SPELL_BY_ID.tornado.startingCharges,
    flatten:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.flatten !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.flatten
        : SPELL_BY_ID.flatten.startingCharges,
    erode:
      armageddonConfig && ARMAGEDDON_START_SPELL_CHARGES.erode !== undefined
        ? ARMAGEDDON_START_SPELL_CHARGES.erode
        : SPELL_BY_ID.erode.startingCharges,
    earthquake: SPELL_BY_ID.earthquake.startingCharges,
    firestorm: SPELL_BY_ID.firestorm.startingCharges,
    volcano: SPELL_BY_ID.volcano.startingCharges,
  };
  const spellChargeMana: Record<SpellId, number> = {
    convert: 0,
    blast: 0,
    ghost_army: 0,
    swarm: 0,
    landbridge: 0,
    lightning: 0,
    tornado: 0,
    flatten: 0,
    erode: 0,
    earthquake: 0,
    firestorm: 0,
    volcano: 0,
  };

  const spellCooldowns: Record<SpellId, number> = {
    convert: 0,
    blast: 0,
    ghost_army: 0,
    swarm: 0,
    landbridge: 0,
    lightning: 0,
    tornado: 0,
    flatten: 0,
    erode: 0,
    earthquake: 0,
    firestorm: 0,
    volcano: 0,
  };

  interface EarthquakeLavaSegment {
    wx: number;
    wz: number;
    revealAt: number;
    baseLen: number;
    baseWidth: number;
    yaw: number;
    crustMesh: THREE.Mesh;
    lavaMesh: THREE.Mesh;
    coreMesh: THREE.Mesh;
  }

  interface EarthquakeLavaEmber {
    mesh: THREE.Mesh;
    wx: number;
    wz: number;
    baseY: number;
    revealAt: number;
    phase: number;
    speed: number;
    riseMax: number;
  }

  interface ActiveEarthquakeHazard {
    group: THREE.Group;
    center: THREE.Vector3;
    lavaRadius: number;
    orientation: EarthquakeOrientation;
    halfLength: number;
    halfWidth: number;
    owner: 'player' | 'enemy';
    casterTeam: AllTeamId;
    age: number;
    duration: number;
    crackStage: number;
    aftershockStage: number;
    lavaMeshes: THREE.Mesh[];
    segments: EarthquakeLavaSegment[];
    embers: EarthquakeLavaEmber[];
    onCrackProgress?: (
      crackStage: number,
      intensityScale: number,
      reachScale: number,
    ) => void;
  }

  let matchElapsed = 0;
  const aiTeamNextBuildAt: Record<RivalTeamId, number> = {
    2: 1.5,
    3: 2.0,
    4: 2.5,
    5: 3.0,
    6: 3.5,
    7: 4.0,
    8: 4.5,
  };
  const aiTeamNextTrainAt: Record<RivalTeamId, number> = {
    2: 45.0,
    3: 48.0,
    4: 51.0,
    5: 54.0,
    6: 57.0,
    7: 60.0,
    8: 63.0,
  };
  const wildmen = new Map<string, WildmanEntity>();
  const enemies = new Map<string, EnemyEntity>();
  const activeVfx: ActiveSpellVfx[] = [];
  const activeFireballs: ActiveFireball[] = [];
  const activeLightningStrikes: ActiveLightningStrike[] = [];
  const activeEarthquakeHazards: ActiveEarthquakeHazard[] = [];
  interface ActiveGhostDecoy {
    group: THREE.Group;
    pos: THREE.Vector3;
    dirX: number;
    dirZ: number;
    age: number;
    duration: number;
    casterTeam: AllTeamId;
    auraRing: THREE.Mesh;
    bodyMesh: THREE.Mesh;
  }
  interface ActiveTornadoHazard {
    group: THREE.Group;
    funnelRings: THREE.Mesh[];
    debrisGroup: THREE.Group;
    trailDebris: Array<{ mesh: THREE.Mesh; age: number; maxAge: number }>;
    pos: THREE.Vector3;
    velX: number;
    velZ: number;
    dirX: number;
    dirZ: number;
    age: number;
    duration: number;
    damageTick: number;
    trailTick: number;
    casterTeam: AllTeamId;
    isWaterThemed: boolean;
    hooks: SpellCastHooks;
  }
  interface ActiveMeteorDrop {
    group: THREE.Group;
    visual: Fireball3DVisual;
    startPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    age: number;
    flightTime: number;
    radius: number;
    isVolcanoBomb: boolean;
    casterTeam: AllTeamId;
    hooks: SpellCastHooks;
  }
  interface ActiveFirestormBarrage {
    center: THREE.Vector3;
    radius: number;
    age: number;
    duration: number;
    nextMeteorAt: number;
    casterTeam: AllTeamId;
    hooks: SpellCastHooks;
  }
  interface ActiveVolcanoHazard {
    group: THREE.Group;
    lavaMesh: THREE.Mesh;
    lavaFlowRing: THREE.Mesh;
    smokeMeshes: THREE.Mesh[];
    center: THREE.Vector3;
    radius: number;
    maxLavaFlowRadius: number;
    lavaFlowStarted: boolean;
    lavaDamageTick: number;
    age: number;
    duration: number;
    nextBombAt: number;
    casterTeam: AllTeamId;
    isWaterThemed: boolean;
    hooks: SpellCastHooks;
  }
  interface ActiveSwarmHazard {
    group: THREE.Group;
    bugs: THREE.Mesh[];
    center: THREE.Vector3;
    radius: number;
    age: number;
    duration: number;
    tickTimer: number;
    casterTeam: AllTeamId;
    hooks: SpellCastHooks;
  }
  interface ActiveFirestormBurnZone {
    group: THREE.Group;
    center: THREE.Vector3;
    radius: number;
    age: number;
    duration: number;
    casterTeam: AllTeamId;
    embers: EarthquakeLavaEmber[];
  }
  interface ErodeDebrisClod {
    mesh: THREE.Mesh;
    angle: number;
    radiusFrac: number;
    speed: number;
    phase: number;
    maxRise: number;
  }
  interface ActiveErodeHazard {
    group: THREE.Group;
    outerRing: THREE.Mesh;
    innerRing: THREE.Mesh;
    floodDisc?: THREE.Mesh;
    floodFoamRing?: THREE.Mesh;
    clods: ErodeDebrisClod[];
    center: THREE.Vector3;
    radius: number;
    age: number;
    duration: number;
    nextPulseAt: number;
    pulseIndex: number;
    totalPulses: number;
    seed: number;
    comboMult: number;
    drownedTotal: number;
    submergedAny: boolean;
    casterTeam: AllTeamId;
    isWaterThemed: boolean;
    hooks: SpellCastHooks;
  }
  interface RecentEarthquakeZone {
    x: number;
    z: number;
    radius: number;
    expiresAt: number;
  }

  // Soft feathered textures for Earthquake fault fissures so they blend seamlessly
  // into the translucent magma or abyssal hydro-trench glow instead of flat rectangles.
  const createFeatheredFissureTexture = (
    kind: 'crust' | 'lava' | 'water_crust' | 'water_surge',
  ): THREE.CanvasTexture => {
    const w = 128;
    const h = 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(1, h / w);
    const r = w * 0.48;
    const grad = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r);
    if (kind === 'crust') {
      grad.addColorStop(0, 'rgba(18, 10, 7, 0.85)');
      grad.addColorStop(0.55, 'rgba(22, 13, 9, 0.55)');
      grad.addColorStop(0.85, 'rgba(26, 16, 11, 0.18)');
      grad.addColorStop(1, 'rgba(26, 16, 11, 0)');
    } else if (kind === 'water_crust') {
      grad.addColorStop(0, 'rgba(6, 32, 62, 0.88)');
      grad.addColorStop(0.55, 'rgba(10, 56, 98, 0.58)');
      grad.addColorStop(0.85, 'rgba(18, 92, 146, 0.22)');
      grad.addColorStop(1, 'rgba(18, 92, 146, 0)');
    } else if (kind === 'water_surge') {
      grad.addColorStop(0, 'rgba(220, 252, 255, 0.94)');
      grad.addColorStop(0.32, 'rgba(56, 206, 255, 0.78)');
      grad.addColorStop(0.7, 'rgba(18, 118, 220, 0.34)');
      grad.addColorStop(1, 'rgba(10, 70, 168, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 232, 130, 0.92)');
      grad.addColorStop(0.32, 'rgba(255, 126, 24, 0.72)');
      grad.addColorStop(0.7, 'rgba(220, 48, 8, 0.30)');
      grad.addColorStop(1, 'rgba(180, 22, 4, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const eqFissureCrustTex = createFeatheredFissureTexture('crust');
  const eqFissureLavaTex = createFeatheredFissureTexture('lava');
  const eqFissureWaterCrustTex = createFeatheredFissureTexture('water_crust');
  const eqFissureWaterTex = createFeatheredFissureTexture('water_surge');

  const activeGhostDecoys: ActiveGhostDecoy[] = [];
  const activeTornadoHazards: ActiveTornadoHazard[] = [];
  const activeSwarmHazards: ActiveSwarmHazard[] = [];
  const activeMeteorDrops: ActiveMeteorDrop[] = [];
  const activeFirestormBarrages: ActiveFirestormBarrage[] = [];
  const activeFirestormBurnZones: ActiveFirestormBurnZone[] = [];
  const activeVolcanoHazards: ActiveVolcanoHazard[] = [];
  const activeErodeHazards: ActiveErodeHazard[] = [];
  const recentEarthquakeZones: RecentEarthquakeZone[] = [];
  const floatingTexts: FloatingTextSprite[] = [];
  let nextEntitySeq = 1;

  const disposeEarthquakeHazard = (hz: ActiveEarthquakeHazard) => {
    worldGroup.remove(hz.group);
    hz.group.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
      }
    });
  };

  const disposeSimpleHazardGroup = (grp: THREE.Group) => {
    worldGroup.remove(grp);
    grp.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        if (!node.geometry.userData?.sharedAsset) {
          node.geometry.dispose();
        }
        const mat = node.material as THREE.Material;
        if (!mat.userData?.sharedAsset) {
          mat.dispose();
        }
      } else if (node instanceof THREE.Sprite) {
        const mat = node.material as THREE.SpriteMaterial;
        if (!mat.userData?.sharedAsset) {
          mat.dispose();
        }
      }
    });
  };

  const clearExtendedSpellHazards = () => {
    for (const g of activeGhostDecoys) disposeSimpleHazardGroup(g.group);
    activeGhostDecoys.length = 0;
    for (const t of activeTornadoHazards) {
      disposeSimpleHazardGroup(t.group);
      for (const td of t.trailDebris) {
        worldGroup.remove(td.mesh);
        td.mesh.geometry.dispose();
        (td.mesh.material as THREE.Material).dispose();
      }
    }
    activeTornadoHazards.length = 0;
    for (const sw of activeSwarmHazards) disposeSimpleHazardGroup(sw.group);
    activeSwarmHazards.length = 0;
    for (const m of activeMeteorDrops) disposeSimpleHazardGroup(m.group);
    activeMeteorDrops.length = 0;
    activeFirestormBarrages.length = 0;
    for (const bz of activeFirestormBurnZones) disposeSimpleHazardGroup(bz.group);
    activeFirestormBurnZones.length = 0;
    for (const v of activeVolcanoHazards) disposeSimpleHazardGroup(v.group);
    activeVolcanoHazards.length = 0;
    for (const er of activeErodeHazards) disposeSimpleHazardGroup(er.group);
    activeErodeHazards.length = 0;
    recentEarthquakeZones.length = 0;
  };

  const spawnFirestormBurnZone = (
    worldX: number,
    worldZ: number,
    radius = 4.0,
    duration = 15.0,
    casterTeam: AllTeamId = 1,
  ) => {
    const sCenter = terrain.sampleHeight(worldX, worldZ);
    if (!sCenter || sCenter.word <= terrain.getLevelMap().seaLevelWord + 12) {
      return;
    }

    // Refresh/merge into an overlapping burn patch so dense Firestorm barrages stay smooth
    for (const existing of activeFirestormBurnZones) {
      if (
        Math.hypot(existing.center.x - worldX, existing.center.z - worldZ) <=
        Math.max(2.6, radius * 0.65)
      ) {
        existing.age = 0;
        existing.duration = Math.max(existing.duration, duration);
        existing.radius = Math.max(existing.radius, radius);
        return;
      }
    }

    // Identity container so planetBridge warps each rising ember/mist droplet directly onto the curved sphere surface
    const g = new THREE.Group();
    const isWaterZone = isTeamWaterShaman(casterTeam);
    const embers: EarthquakeLavaEmber[] = [];
    const emberCount = isWaterZone ? 6 : 5;
    for (let k = 0; k < emberCount; k++) {
      const ang = (k / emberCount) * Math.PI * 2 + Math.random() * 0.6;
      const dist = (0.2 + Math.random() * 0.62) * radius;
      const wx = worldX + Math.cos(ang) * dist;
      const wz = worldZ + Math.sin(ang) * dist;
      const s = terrain.sampleHeight(wx, wz);
      const baseY = s ? s.y : sCenter.y;
      const emberMesh = new THREE.Mesh(
        isWaterZone
          ? new THREE.SphereGeometry(0.14 + (k % 3) * 0.04, 8, 6)
          : new THREE.OctahedronGeometry(0.13 + (k % 3) * 0.035, 0),
        new THREE.MeshBasicMaterial({
          color: isWaterZone
            ? k % 2 === 0
              ? 0xbcf8ff
              : 0x26baff
            : k % 2 === 0
              ? 0xffc648
              : 0xff6218,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      emberMesh.position.set(wx, baseY + 0.14, wz);
      emberMesh.renderOrder = 5;
      g.add(emberMesh);
      embers.push({
        mesh: emberMesh,
        wx,
        wz,
        baseY,
        revealAt: k * 0.14,
        phase: k * 1.41 + worldX * 0.17,
        speed: 0.72 + (k % 3) * 0.24,
        riseMax: 1.35 + (k % 3) * 0.4,
      });
    }

    worldGroup.add(g);
    activeFirestormBurnZones.push({
      group: g,
      center: new THREE.Vector3(worldX, sCenter.y, worldZ),
      radius,
      age: 0,
      duration,
      casterTeam,
      embers,
    });
  };

  const spawnGhostArmySquad = (
    center: THREE.Vector3,
    forwardX: number,
    forwardZ: number,
    casterTeam: AllTeamId,
  ) => {
    const fLen = Math.max(0.001, Math.hypot(forwardX, forwardZ));
    const fx = forwardX / fLen;
    const fz = forwardZ / fLen;
    const rx = -fz;
    const rz = fx;
    const offsets = [
      [0, 0],
      [-1.5, -1.1],
      [1.5, -1.1],
      [-2.8, -2.2],
      [2.8, -2.2],
    ];
    for (const [side, back] of offsets) {
      const gxPos = center.x + rx * side + fx * back;
      const gzPos = center.z + rz * side + fz * back;
      const s = terrain.sampleHeight(gxPos, gzPos);
      const gyPos = s ? Math.max(s.y, terrain.getLevelMap().waterY) : center.y;
      const grp = new THREE.Group();
      grp.position.set(gxPos, gyPos, gzPos);

      const auraGeo = new THREE.RingGeometry(0.45, 0.85, 18);
      auraGeo.rotateX(-Math.PI / 2);
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const auraRing = new THREE.Mesh(auraGeo, auraMat);
      auraRing.position.y = 0.06;
      grp.add(auraRing);

      // Spectral translucent warrior silhouette (cloak body + helm + glowing sword)
      const bodyGeo = new THREE.ConeGeometry(0.48, 1.85, 7);
      const bodyMat = new THREE.MeshBasicMaterial({
        color: 0x5beaff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = 1.05;
      grp.add(bodyMesh);

      const headGeo = new THREE.SphereGeometry(0.28, 10, 8);
      const headMat = new THREE.MeshBasicMaterial({
        color: 0xc8fdff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const headMesh = new THREE.Mesh(headGeo, headMat);
      headMesh.position.y = 2.08;
      grp.add(headMesh);

      worldGroup.add(grp);
      activeGhostDecoys.push({
        group: grp,
        pos: new THREE.Vector3(gxPos, gyPos, gzPos),
        dirX: fx,
        dirZ: fz,
        age: 0,
        duration: 22.0,
        casterTeam,
        auraRing,
        bodyMesh,
      });
    }
  };

  const spawnSwarmCloud = (
    center: THREE.Vector3,
    radius: number,
    casterTeam: AllTeamId,
    hooks: SpellCastHooks,
  ) => {
    const isWaterSwarm = isTeamWaterShaman(casterTeam);
    const grp = new THREE.Group();
    const s = terrain.sampleHeight(center.x, center.z);
    const baseY = s ? Math.max(s.y, terrain.getLevelMap().waterY) : center.y;
    grp.position.set(center.x, baseY, center.z);

    // Translucent buzzing aura ring (or swirling brine-foam vortex ring for Water Shaman)
    const ringGeo = new THREE.RingGeometry(radius * 0.45, radius * 0.92, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isWaterSwarm ? 0x32c8ff : 0x8be252,
      transparent: true,
      opacity: isWaterSwarm ? 0.36 : 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.22;
    grp.add(ring);

    const bugs: THREE.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const bugGeo = isWaterSwarm
        ? new THREE.SphereGeometry(0.15 + (i % 3) * 0.03, 7, 6)
        : new THREE.OctahedronGeometry(0.16, 0);
      const bugMat = new THREE.MeshBasicMaterial({
        color: isWaterSwarm
          ? i % 3 === 0
            ? 0xd6fbff
            : i % 3 === 1
              ? 0x2ec4ff
              : 0x0e6cc4
          : i % 3 === 0
            ? 0xd9ff4d
            : i % 3 === 1
              ? 0x4db830
              : 0x242818,
        transparent: isWaterSwarm,
        opacity: isWaterSwarm ? 0.88 : 1.0,
      });
      const bug = new THREE.Mesh(bugGeo, bugMat);
      const ang = (i / 24) * Math.PI * 2;
      const r = 0.8 + (i % 5) * (radius * 0.16);
      bug.position.set(Math.cos(ang) * r, 0.9 + (i % 4) * 0.55, Math.sin(ang) * r);
      grp.add(bug);
      bugs.push(bug);
    }
    worldGroup.add(grp);

    // Immediately flush units out of nearby Huts & Guard Towers on cast
    hooks.onSwarmEvictBuildings?.(center.x, center.z, radius, casterTeam);

    activeSwarmHazards.push({
      group: grp,
      bugs,
      center: new THREE.Vector3(center.x, baseY, center.z),
      radius,
      age: 0,
      duration: 5.5,
      tickTimer: 0,
      casterTeam,
      hooks,
    });
  };

  const spawnTornadoCyclone = (
    center: THREE.Vector3,
    forwardX: number,
    forwardZ: number,
    casterTeam: AllTeamId,
    hooks: SpellCastHooks,
  ) => {
    const isWaterSpout = isTeamWaterShaman(casterTeam);
    const grp = new THREE.Group();
    const s = terrain.sampleHeight(center.x, center.z);
    const baseY = s ? Math.max(s.y, terrain.getLevelMap().waterY) : center.y;
    grp.position.set(center.x, baseY, center.z);

    // Waterspout funnel for Water Shaman vs pure wind-and-dust cyclone for other tribes
    const funnelRings: THREE.Mesh[] = [];
    for (let tier = 0; tier < 8; tier++) {
      const t = tier / 7;
      const rBottom = 0.55 + t * t * 2.4;
      const rTop = 0.92 + t * t * 3.1;
      const ringGeo = new THREE.CylinderGeometry(rTop, rBottom, 1.38, 18, 1, true);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isWaterSpout
          ? tier % 3 === 0
            ? 0x8ef4ff
            : tier % 3 === 1
              ? 0x2ec4ff
              : 0x1278d4
          : tier % 2 === 0
            ? 0xd2dce4
            : 0x899aa6,
        transparent: true,
        opacity: (isWaterSpout ? 0.54 : 0.42) - t * 0.03,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.65 + tier * 1.18;
      grp.add(ring);
      funnelRings.push(ring);
    }

    // Swirling touch-down base collar: foaming sea-spray vortex for Waterspout, dust collar for Tornado
    const baseCollarGeo = new THREE.CylinderGeometry(
      isWaterSpout ? 2.4 : 2.15,
      isWaterSpout ? 3.25 : 2.85,
      isWaterSpout ? 0.92 : 0.72,
      18,
      1,
      true,
    );
    const baseCollarMat = new THREE.MeshBasicMaterial({
      color: isWaterSpout ? 0x3acfff : 0x9c8b74,
      transparent: true,
      opacity: isWaterSpout ? 0.5 : 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseCollar = new THREE.Mesh(baseCollarGeo, baseCollarMat);
    baseCollar.position.y = isWaterSpout ? 0.44 : 0.36;
    grp.add(baseCollar);
    funnelRings.push(baseCollar);

    if (isWaterSpout) {
      // Frothy white seafoam spray ring churning around the Waterspout base
      const foamBaseGeo = new THREE.RingGeometry(1.4, 3.35, 28);
      foamBaseGeo.rotateX(-Math.PI / 2);
      const foamBaseMat = new THREE.MeshBasicMaterial({
        color: 0xdcfcff,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const foamBase = new THREE.Mesh(foamBaseGeo, foamBaseMat);
      foamBase.position.y = 0.14;
      grp.add(foamBase);
      funnelRings.push(foamBase);
    }

    const debrisGroup = new THREE.Group();
    const debrisCount = isWaterSpout ? 18 : 12;
    for (let d = 0; d < debrisCount; d++) {
      const ang = (d / debrisCount) * Math.PI * 2;
      const rad = 1.3 + (d % 4) * 0.72;
      const chunkGeo = isWaterSpout
        ? new THREE.SphereGeometry(0.18 + (d % 3) * 0.06, 7, 6)
        : new THREE.DodecahedronGeometry(0.22, 0);
      const chunkMat = new THREE.MeshBasicMaterial({
        color: isWaterSpout
          ? d % 3 === 0
            ? 0xe8feff
            : d % 3 === 1
              ? 0x62e2ff
              : 0x1b92e6
          : d % 2 === 0
            ? 0xb5a692
            : 0x6b5842,
        transparent: true,
        opacity: isWaterSpout ? 0.86 : 0.78,
      });
      const chunk = new THREE.Mesh(chunkGeo, chunkMat);
      chunk.position.set(Math.cos(ang) * rad, 0.9 + (d % 6) * 1.32, Math.sin(ang) * rad);
      debrisGroup.add(chunk);
    }
    grp.add(debrisGroup);
    worldGroup.add(grp);

    // Direct-click sweep-up: if cast directly on a building, immediately tear it up into the funnel!
    const directSweep = hooks.onDamageBuildingsInRadius?.(
      center.x,
      center.z,
      3.8,
      99,
      false,
      undefined,
      true,
    );
    if (directSweep && directSweep.destroyedCount > 0) {
      // Lift torn wooden planks & roof thatch visibly up inside the spinning funnel
      for (let p = 0; p < 10; p++) {
        const ang = (p / 10) * Math.PI * 2;
        const rad = 1.3 + (p % 4) * 0.68;
        const plankGeo = new THREE.BoxGeometry(0.75, 0.14, 0.22);
        const plankMat = new THREE.MeshBasicMaterial({
          color: p % 3 === 0 ? 0xb89660 : 0x7a5432,
          transparent: true,
          opacity: 0.9,
        });
        const plank = new THREE.Mesh(plankGeo, plankMat);
        plank.position.set(
          Math.cos(ang) * rad,
          1.4 + (p % 5) * 1.45,
          Math.sin(ang) * rad,
        );
        plank.rotation.set(p * 0.7, ang, p * 0.5);
        debrisGroup.add(plank);
      }
    }

    const fLen = Math.max(0.001, Math.hypot(forwardX, forwardZ));
    const dirX = forwardX / fLen;
    const dirZ = forwardZ / fLen;
    activeTornadoHazards.push({
      group: grp,
      funnelRings,
      debrisGroup,
      trailDebris: [],
      pos: new THREE.Vector3(center.x, baseY, center.z),
      velX: dirX * 5.6,
      velZ: dirZ * 5.6,
      dirX,
      dirZ,
      age: 0,
      duration: 7.5,
      damageTick: 0,
      trailTick: 0,
      casterTeam,
      isWaterThemed: isWaterSpout,
      hooks,
    });
  };

  const spawnFallingMeteor = (
    targetX: number,
    targetZ: number,
    originPos: THREE.Vector3 | null,
    isVolcanoBomb: boolean,
    casterTeam: AllTeamId,
    hooks: SpellCastHooks,
  ) => {
    const s = terrain.sampleHeight(targetX, targetZ);
    const ty = s ? Math.max(s.y, terrain.getLevelMap().waterY) : 0;
    const startPos = originPos
      ? originPos.clone()
      : new THREE.Vector3(
          targetX + (Math.random() - 0.5) * 11.5,
          ty + 25 + Math.random() * 6,
          targetZ + (Math.random() - 0.5) * 11.5,
        );
    const targetPos = new THREE.Vector3(targetX, ty, targetZ);

    const visual = createFireball3DModel(
      isVolcanoBomb ? 0.92 : 1.18,
      isTeamWaterShaman(casterTeam) ? 'water' : 'fire',
    );
    const grp = visual.group;
    grp.position.copy(startPos);

    // Orient leading blazing/hydro core (+Z) along initial trajectory
    const initVx = targetPos.x - startPos.x;
    const initVz = targetPos.z - startPos.z;
    const initVy =
      targetPos.y - startPos.y + (isVolcanoBomb ? 11.5 * Math.PI : 0);
    grp.lookAt(startPos.x + initVx, startPos.y + initVy, startPos.z + initVz);

    worldGroup.add(grp);
    activeMeteorDrops.push({
      group: grp,
      visual,
      startPos,
      targetPos,
      age: 0,
      flightTime: isVolcanoBomb ? 0.85 : 0.56,
      radius: isVolcanoBomb ? 3.8 : 4.3,
      isVolcanoBomb,
      casterTeam,
      hooks,
    });
  };

  const spawnVolcanoEruption = (
    center: THREE.Vector3,
    casterTeam: AllTeamId,
    hooks: SpellCastHooks,
  ) => {
    // Phase 1: Volcano rises into a steep hill shooting fireballs; Phase 2: molten lava flows out ~4 planes (~17.5 units) all around
    const volcanoHillRadius = 11.5;
    const lavaSpreadRadius = 17.5;
    hooks.onVolcanoImpact?.(center.x, center.z, volcanoHillRadius);
    hooks.onDamageBuildingsInRadius?.(center.x, center.z, volcanoHillRadius, 4, true);

    const s = terrain.sampleHeight(center.x, center.z);
    const peakY = s ? s.y : center.y + 4.5;

    // Immediate volcanic shockwave kills/launches hostile units caught on the erupting hill
    for (const enemy of Array.from(enemies.values())) {
      if (!enemy.alive || areTeamsAllied(casterTeam, enemy.team)) continue;
      const dx = enemy.root.position.x - center.x;
      const dz = enemy.root.position.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 9.5) {
        if (dist <= 5.0) {
          damageEnemy(enemy.id, 999, casterTeam);
        } else {
          launchAirborne(
            enemy.airborne,
            enemy.root.position.y,
            dx,
            dz,
            13.5,
            12.5,
            8.5,
            true,
          );
          damageEnemy(enemy.id, 4.0, casterTeam);
        }
      }
    }
    for (const w of Array.from(wildmen.values())) {
      const dx = w.root.position.x - center.x;
      const dz = w.root.position.z - center.z;
      if (Math.hypot(dx, dz) <= 9.5) {
        damageWildman(w.id, 999);
      }
    }

    const isWaterVolcano = isTeamWaterShaman(casterTeam);
    const grp = new THREE.Group();
    grp.position.set(center.x, peakY, center.z);

    // Glowing caldera pool (or churning cerulean hydro-geyser summit pool for Water Shaman)
    const lavaGeo = new THREE.CircleGeometry(2.8, 20);
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaMat = new THREE.MeshBasicMaterial({
      color: isWaterVolcano ? 0x24c2ff : 0xff5a12,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
    lavaMesh.position.y = 0.25;
    grp.add(lavaMesh);

    // Expanding glowing wave that pours down the hill out to ~4 planes
    const flowGeo = new THREE.RingGeometry(0.45, 1.0, 32);
    flowGeo.rotateX(-Math.PI / 2);
    const flowMat = new THREE.MeshBasicMaterial({
      color: isWaterVolcano ? 0x3ad2ff : 0xff5210,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lavaFlowRing = new THREE.Mesh(flowGeo, flowMat);
    lavaFlowRing.position.y = -peakY + (s ? Math.max(terrain.getLevelMap().waterY, s.y - 2.6) : 0.4) + 0.25;
    grp.add(lavaFlowRing);

    const smokeMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const smGeo = isWaterVolcano
        ? new THREE.SphereGeometry(1.0 + i * 0.3, 10, 8)
        : new THREE.DodecahedronGeometry(1.0 + i * 0.34, 0);
      const smMat = new THREE.MeshBasicMaterial({
        color: isWaterVolcano
          ? i < 2
            ? 0x56d8ff
            : 0xd4fbff
          : i < 2
            ? 0xff7a29
            : 0x3a2a24,
        transparent: true,
        opacity: i < 2 ? 0.74 : 0.52,
        depthWrite: false,
      });
      const sm = new THREE.Mesh(smGeo, smMat);
      sm.position.set(0, 0.8 + i * 1.4, 0);
      grp.add(sm);
      smokeMeshes.push(sm);
    }

    worldGroup.add(grp);
    activeVolcanoHazards.push({
      group: grp,
      lavaMesh,
      lavaFlowRing,
      smokeMeshes,
      center: new THREE.Vector3(center.x, peakY, center.z),
      radius: volcanoHillRadius,
      maxLavaFlowRadius: lavaSpreadRadius,
      lavaFlowStarted: false,
      lavaDamageTick: 0,
      age: 0,
      duration: 9.5,
      nextBombAt: 0.18,
      casterTeam,
      isWaterThemed: isWaterVolcano,
      hooks,
    });
  };

  const isPointInEarthquakeRow = (
    px: number,
    pz: number,
    cx: number,
    cz: number,
    orientation: EarthquakeOrientation,
    halfLength: number,
    halfWidth: number,
  ): boolean => {
    const dx = Math.abs(px - cx);
    const dz = Math.abs(pz - cz);
    const along = orientation === 'horizontal' ? dx : dz;
    const across = orientation === 'horizontal' ? dz : dx;
    return along <= halfLength && across <= halfWidth;
  };

  const spawnEarthquakeLavaHazard = (
    center: THREE.Vector3,
    owner: 'player' | 'enemy',
    casterTeam: AllTeamId,
    orientation: EarthquakeOrientation = 'horizontal',
    onCrackProgress?: (
      crackStage: number,
      intensityScale: number,
      reachScale: number,
    ) => void,
  ) => {
    // Keep container at identity transform (0,0,0) so planetBridge warps EVERY
    // individual fissure & surge tile directly onto the live curved terrain surface!
    const isWaterEq = isTeamWaterShaman(casterTeam);
    const g = new THREE.Group();
    const sCenter = terrain.sampleHeight(center.x, center.z);
    const baseCenterY = sCenter ? sCenter.y : center.y;
    const lavaMeshes: THREE.Mesh[] = [];
    const segments: EarthquakeLavaSegment[] = [];
    const embers: EarthquakeLavaEmber[] = [];

    const segCount = 18;
    const halfAlong = Math.max(EARTHQUAKE_RADIUS * 1.32, EARTHQUAKE_LINE_HALF_LENGTH * 1.08);
    const seedPhase = center.x * 0.13 + center.z * 0.17;
    const axisYaw = orientation === 'horizontal' ? 0 : Math.PI / 2;

    const evalMeander = (along: number): number =>
      Math.sin(along * 0.24 + seedPhase) * 1.05 +
      Math.cos(along * 0.57 - seedPhase * 0.7) * 0.5;

    for (let k = 0; k < segCount; k++) {
      const u = (k + 0.5) / segCount; // 0..1 along fault
      const signedNorm = u * 2 - 1; // -1..+1
      const distNorm = Math.abs(signedNorm); // 0 at center, 1 at ends
      const along = signedNorm * halfAlong;
      const meander = evalMeander(along);
      const nextMeander = evalMeander(along + 0.55);
      const localSlope = Math.atan2(nextMeander - meander, 0.55);

      const wx =
        orientation === 'horizontal' ? center.x + along : center.x + meander;
      const wz =
        orientation === 'horizontal' ? center.z + meander : center.z + along;
      const sample = terrain.sampleHeight(wx, wz);
      const groundY = sample ? sample.y : baseCenterY;

      const taper = Math.max(0.28, 1 - distNorm * distNorm * 0.76);
      const segLen = ((halfAlong * 2) / segCount) * 1.55;
      const segWidth = (1.65 + (1 - distNorm) * 1.35) * taper;
      const yaw =
        orientation === 'horizontal'
          ? axisYaw - localSlope
          : axisYaw + localSlope;

      // Soft feathered fissure bed (deep ocean trench for Water Shaman, charred crust for others)
      const crustGeo = new THREE.PlaneGeometry(segLen * 1.2, segWidth * 1.45);
      crustGeo.rotateX(-Math.PI / 2);
      const crustMat = new THREE.MeshBasicMaterial({
        map: isWaterEq ? eqFissureWaterCrustTex : eqFissureCrustTex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const crustMesh = new THREE.Mesh(crustGeo, crustMat);
      crustMesh.position.set(wx, groundY + 0.035, wz);
      crustMesh.rotation.y = yaw;
      crustMesh.scale.set(0.01, 1, 0.01);
      crustMesh.renderOrder = 2;
      crustMesh.userData.groundHug = true;
      g.add(crustMesh);

      // Soft feathered glowing seam (surging cerulean tide for Water Shaman, orange magma for others)
      const lavaGeo = new THREE.PlaneGeometry(segLen * 1.08, segWidth * 0.95);
      lavaGeo.rotateX(-Math.PI / 2);
      const lavaMat = new THREE.MeshBasicMaterial({
        map: isWaterEq ? eqFissureWaterTex : eqFissureLavaTex,
        color: isWaterEq
          ? k % 3 === 0
            ? 0x2ec8ff
            : 0x0f82e6
          : k % 3 === 0
            ? 0xff7b22
            : 0xff5a14,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
      lavaMesh.position.set(wx, groundY + 0.055, wz);
      lavaMesh.rotation.y = yaw;
      lavaMesh.scale.set(0.01, 1, 0.01);
      lavaMesh.renderOrder = 3;
      lavaMesh.userData.groundHug = true;
      g.add(lavaMesh);
      lavaMeshes.push(lavaMesh);

      // Narrow glowing inner crack line (seafoam cyan for Water Shaman, warm gold for others)
      const coreGeo = new THREE.PlaneGeometry(segLen * 0.95, segWidth * 0.44);
      coreGeo.rotateX(-Math.PI / 2);
      const coreMat = new THREE.MeshBasicMaterial({
        map: isWaterEq ? eqFissureWaterTex : eqFissureLavaTex,
        color: isWaterEq
          ? k % 2 === 0
            ? 0xd6fcff
            : 0x76ecff
          : k % 2 === 0
            ? 0xffe074
            : 0xffbe38,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.set(wx, groundY + 0.075, wz);
      coreMesh.rotation.y = yaw + (k % 2 === 0 ? 0.07 : -0.07);
      coreMesh.scale.set(0.01, 1, 0.01);
      coreMesh.renderOrder = 4;
      coreMesh.userData.groundHug = true;
      g.add(coreMesh);
      lavaMeshes.push(coreMesh);

      // Stagger reveal from center (0.0s) outward to tips (~1.45s) so ground cracks open progressively!
      const revealAt = distNorm * 1.42;
      segments.push({
        wx,
        wz,
        revealAt,
        baseLen: 1,
        baseWidth: 1,
        yaw,
        crustMesh,
        lavaMesh,
        coreMesh,
      });

      // Add a rising water-spray mist mote (or molten ember spark) on alternate segments
      if (k % 2 === 1 && embers.length < 10) {
        const emberMesh = new THREE.Mesh(
          isWaterEq
            ? new THREE.SphereGeometry(0.16 + (k % 3) * 0.04, 8, 6)
            : new THREE.OctahedronGeometry(0.16 + (k % 3) * 0.04, 0),
          new THREE.MeshBasicMaterial({
            color: isWaterEq
              ? k % 4 === 1
                ? 0xc8fbff
                : 0x36c8ff
              : k % 4 === 1
                ? 0xffd654
                : 0xff6b1a,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        emberMesh.position.set(wx, groundY + 0.15, wz);
        emberMesh.renderOrder = 5;
        g.add(emberMesh);
        embers.push({
          mesh: emberMesh,
          wx,
          wz,
          baseY: groundY,
          revealAt: revealAt + 0.12,
          phase: k * 1.37,
          speed: 0.75 + (k % 3) * 0.25,
          riseMax: 1.6 + (k % 4) * 0.45,
        });
      }
    }

    worldGroup.add(g);
    activeEarthquakeHazards.push({
      group: g,
      center: new THREE.Vector3(center.x, baseCenterY, center.z),
      lavaRadius: Math.max(9.2, EARTHQUAKE_RADIUS * 1.18),
      orientation,
      halfLength: EARTHQUAKE_LINE_HALF_LENGTH * 1.35,
      halfWidth: Math.max(6.2, EARTHQUAKE_LINE_HALF_WIDTH * 2.1),
      owner,
      casterTeam,
      age: 0,
      duration: Math.max(12.0, EARTHQUAKE_DURATION * 2.2),
      crackStage: 0,
      aftershockStage: 0,
      lavaMeshes,
      segments,
      embers,
      onCrackProgress,
    });
    recentEarthquakeZones.push({
      x: center.x,
      z: center.z,
      radius: Math.max(10.0, EARTHQUAKE_RADIUS * 1.35),
      expiresAt: matchElapsed + 28.0,
    });
  };

  const spawnErodeHazard = (
    center: THREE.Vector3,
    radius: number,
    casterTeam: AllTeamId,
    hooks: SpellCastHooks,
    comboMult: number,
  ) => {
    const isWaterErode = isTeamWaterShaman(casterTeam);
    const sCenter = terrain.sampleHeight(center.x, center.z);
    const baseY = sCenter ? sCenter.y : center.y;
    const g = new THREE.Group();
    g.position.set(center.x, baseY, center.z);

    let floodDisc: THREE.Mesh | undefined;
    let floodFoamRing: THREE.Mesh | undefined;
    if (isWaterErode) {
      // Rising flooded ocean-floor basin sheen covering the eroding area
      const discGeo = new THREE.CircleGeometry(radius * 0.96, 36);
      discGeo.rotateX(-Math.PI / 2);
      floodDisc = new THREE.Mesh(
        discGeo,
        new THREE.MeshBasicMaterial({
          color: 0x0d76b8,
          transparent: true,
          opacity: 0.46,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      floodDisc.position.y = 0.11;
      g.add(floodDisc);

      // Churning seafoam shoreline collar pulsing outward as water floods the basin
      const foamGeo = new THREE.RingGeometry(radius * 0.56, radius * 0.92, 36);
      foamGeo.rotateX(-Math.PI / 2);
      floodFoamRing = new THREE.Mesh(
        foamGeo,
        new THREE.MeshBasicMaterial({
          color: 0xd0fbff,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      floodFoamRing.position.y = 0.13;
      g.add(floodFoamRing);
    }

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.78, radius * 1.02, 40),
      new THREE.MeshBasicMaterial({
        color: isWaterErode
          ? comboMult > 1.05
            ? 0x7ef6ff
            : 0x2ec4ff
          : comboMult > 1.05
            ? 0xffb36b
            : 0x7cb8ff,
        transparent: true,
        opacity: isWaterErode ? 0.56 : 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.14;
    g.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.28, radius * 0.54, 32),
      new THREE.MeshBasicMaterial({
        color: isWaterErode ? 0x6ce8ff : 0xc89d66,
        transparent: true,
        opacity: isWaterErode ? 0.5 : 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.16;
    g.add(innerRing);

    const clods: ErodeDebrisClod[] = [];
    const clodCount = isWaterErode ? 20 : 16;
    for (let i = 0; i < clodCount; i++) {
      const isSurf = i % 3 === 0;
      const clodMesh = new THREE.Mesh(
        isWaterErode
          ? new THREE.SphereGeometry(isSurf ? 0.22 : 0.27, 8, 6)
          : new THREE.DodecahedronGeometry(isSurf ? 0.24 : 0.28, 0),
        new THREE.MeshBasicMaterial({
          color: isWaterErode
            ? isSurf
              ? 0xe8feff
              : i % 2 === 0
                ? 0x4ad6ff
                : 0x1082d4
            : isSurf
              ? 0x9bd4ff
              : i % 2 === 0
                ? 0x8a6a47
                : 0x5c4632,
          transparent: true,
          opacity: isWaterErode ? 0.9 : 0.85,
          depthWrite: false,
        }),
      );
      g.add(clodMesh);
      clods.push({
        mesh: clodMesh,
        angle: (i / clodCount) * Math.PI * 2,
        radiusFrac: 0.16 + ((i * 37) % 100) / 118,
        speed: (isSurf ? -1.4 : 1.15) * (0.85 + (i % 4) * 0.18),
        phase: i * 1.17,
        maxRise: (isWaterErode ? 1.45 : 1.1) + (i % 4) * 0.42,
      });
    }

    worldGroup.add(g);
    activeErodeHazards.push({
      group: g,
      outerRing,
      innerRing,
      floodDisc,
      floodFoamRing,
      clods,
      center: new THREE.Vector3(center.x, baseY, center.z),
      radius,
      age: 0,
      duration: 5.0,
      nextPulseAt: 0.0,
      pulseIndex: 0,
      totalPulses: 10,
      seed: 1.1 + Math.random() * 97.3,
      comboMult,
      drownedTotal: 0,
      submergedAny: false,
      casterTeam,
      isWaterThemed: isWaterErode,
      hooks,
    });
  };

  const setGeneralFacingToward = (dx: number, dz: number) => {
    const len = Math.hypot(dx, dz);
    if (len > 0.02) {
      faceDirX = dx / len;
      faceDirZ = dz / len;
    }
  };

  const computeCameraRelativeFacing = (
    camera: THREE.Camera,
  ): { dir: GeneralFacingDir; flipX: boolean } => {
    _camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    _camRight.y = 0;
    if (_camRight.lengthSq() > 1e-6) _camRight.normalize();
    else _camRight.set(1, 0, 0);

    camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() > 1e-6) _camForward.normalize();
    else _camForward.set(0, 0, -1);

    // Vector pointing toward the camera on the XZ plane = -_camForward
    const rightDot = faceDirX * _camRight.x + faceDirZ * _camRight.z;
    const frontDot = faceDirX * -_camForward.x + faceDirZ * -_camForward.z;
    const angle = Math.atan2(Math.abs(rightDot), frontDot); // 0 = front, PI = back
    const dir = Math.min(
      4,
      Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
    ) as GeneralFacingDir;
    const flipX = dir > 0 && dir < 4 && rightDot < 0;
    return { dir, flipX };
  };

  const setEnemyFacingToward = (e: EnemyEntity, dx: number, dz: number) => {
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      e.faceDirX = dx / len;
      e.faceDirZ = dz / len;
      e.facingRight = dx >= 0;
    }
  };

  const computeEnemyCameraFacing = (
    e: EnemyEntity,
    camera: THREE.Camera,
  ): { dir: GeneralFacingDir; flipX: boolean } => {
    _camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    _camRight.y = 0;
    if (_camRight.lengthSq() > 1e-6) _camRight.normalize();
    else _camRight.set(1, 0, 0);

    camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() > 1e-6) _camForward.normalize();
    else _camForward.set(0, 0, -1);

    const rightDot = e.faceDirX * _camRight.x + e.faceDirZ * _camRight.z;
    const frontDot = e.faceDirX * -_camForward.x + e.faceDirZ * -_camForward.z;
    const angle = Math.atan2(Math.abs(rightDot), frontDot);
    const dir = Math.min(
      4,
      Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
    ) as GeneralFacingDir;
    const flipX = dir > 0 && dir < 4 && rightDot < 0;
    return { dir, flipX };
  };

  const setWildmanFacingToward = (w: WildmanEntity, dx: number, dz: number) => {
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      w.faceDirX = dx / len;
      w.faceDirZ = dz / len;
    }
  };

  const computeWildmanCameraFacing = (
    w: WildmanEntity,
    camera: THREE.Camera,
  ): { dir: WildmanFacingDir; flipX: boolean } => {
    _camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    _camRight.y = 0;
    if (_camRight.lengthSq() > 1e-6) _camRight.normalize();
    else _camRight.set(1, 0, 0);

    camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() > 1e-6) _camForward.normalize();
    else _camForward.set(0, 0, -1);

    const rightDot = w.faceDirX * _camRight.x + w.faceDirZ * _camRight.z;
    const frontDot = w.faceDirX * -_camForward.x + w.faceDirZ * -_camForward.z;
    const angle = Math.atan2(Math.abs(rightDot), frontDot);
    const dir = Math.min(
      4,
      Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
    ) as WildmanFacingDir;
    const flipX = dir > 0 && dir < 4 && rightDot < 0;
    return { dir, flipX };
  };

  const getChargingSpellIds = (): SpellId[] => {
    const ids: SpellId[] = [];
    for (const def of SPELL_DEFINITIONS) {
      if (spellChargingEnabled[def.id] && spellCharges[def.id] < def.maxCharges) {
        ids.push(def.id);
      }
    }
    return ids;
  };

  const toggleSpellCharging = (spellId: SpellId): boolean => {
    spellChargingEnabled[spellId] = !spellChargingEnabled[spellId];
    return spellChargingEnabled[spellId];
  };

  // Monument worship can grant a ready-to-cast charge directly. The hard cap
  // is four per spell slot, matching the classic maximum.
  const grantSpellCharge = (spellId: SpellId): boolean => {
    const def = SPELL_BY_ID[spellId];
    if (!def || spellCharges[spellId] >= def.maxCharges) return false;
    spellCharges[spellId] = Math.min(def.maxCharges, spellCharges[spellId] + 1);
    if (spellCharges[spellId] >= def.maxCharges) {
      spellChargeMana[spellId] = 0;
    }
    return true;
  };

  const revokeSpellCharge = (spellId: SpellId): boolean => {
    const def = SPELL_BY_ID[spellId];
    if (!def || spellCharges[spellId] <= 0) return false;
    spellCharges[spellId] = Math.max(0, spellCharges[spellId] - 1);
    return true;
  };

  const unlockSpellCharging = (spellId: SpellId): void => {
    if (SPELL_BY_ID[spellId]) spellChargingEnabled[spellId] = true;
  };

  const resetSpellCharges = () => {
    for (const def of SPELL_DEFINITIONS) {
      spellChargingEnabled[def.id] = def.id === 'convert' || def.id === 'blast';
      spellCharges[def.id] = def.startingCharges;
      spellChargeMana[def.id] = 0;
      spellCooldowns[def.id] = 0;
    }
  };

  /**
   * Computes population- and spell-cost-aware channeling efficiency for a spell:
   * - Charging too many spells at once splits mana and adds channeling strain (>2 spells).
   * - High-cost spells (Earthquake, Lightning, Landbridge) charge slower at low population
   *   proportional to their mana cost relative to total tribe mana generation, then speed up
   *   as followers grow.
   */
  const computeSpellChargeEfficiency = (
    spellId: SpellId,
    concurrentCount: number,
    tribeManaPerMin: number,
  ): number => {
    const def = SPELL_BY_ID[spellId];
    // Concurrency overhead when charging 3+ spells simultaneously
    const concurrencyEfficiency =
      concurrentCount <= 2
        ? 1.0
        : Math.max(0.56, 1.0 - (concurrentCount - 2) * 0.15);
    // Ideal tribe mana/min to channel this spell at full 100% rate scales directly with manaCost
    const idealManaPerMin = def.manaCost * 0.45;
    const popCostEfficiency = THREE.MathUtils.clamp(
      tribeManaPerMin / Math.max(1, idealManaPerMin),
      0.32,
      1.0,
    );
    return concurrencyEfficiency * popCostEfficiency;
  };

  /**
   * Step 2 of Mana Allocation (Even Sub-Division):
   * Divides the spell half equally across every spell currently toggled ON to charge.
   * Overflow from a spell reaching max charges redistributes evenly to the remaining active spells.
   */
  const allocateSpellMana = (
    amount: number,
    _tribeManaPerMin = lastManaPerMinute,
  ): number => {
    if (amount <= 0) return 0;
    let remaining = amount;
    let consumed = 0;
    let guard = 0;
    while (remaining > 1e-5 && guard < 8) {
      guard++;
      const activeIds = getChargingSpellIds();
      if (activeIds.length === 0) break;

      const equalShare = remaining / activeIds.length;
      let leftover = 0;

      for (const id of activeIds) {
        const def = SPELL_BY_ID[id];
        let toAdd = equalShare;
        while (toAdd > 1e-5 && spellCharges[id] < def.maxCharges) {
          const needed = def.manaCost - spellChargeMana[id];
          if (toAdd >= needed) {
            toAdd -= needed;
            consumed += needed;
            spellCharges[id] = Math.min(def.maxCharges, spellCharges[id] + 1);
            spellChargeMana[id] = 0;
          } else {
            spellChargeMana[id] += toAdd;
            consumed += toAdd;
            toAdd = 0;
          }
        }
        // Redistribute unspent overflow from a spell that hit max charges
        if (spellCharges[id] >= def.maxCharges && toAdd > 1e-5) {
          leftover += toAdd;
        }
      }

      remaining = leftover;
    }
    return consumed;
  };

  /**
   * Authentic Populous death rule: when a General dies while holding partially
   * charged spell progress, ALL unspent partial progress is lost (completed full
   * charges remain intact), and 25% of that partial spell mana is claimed by the killer.
   */
  const loseQuarterStoredSpellMana = (): number => {
    let totalPartialLost = 0;
    for (const def of SPELL_DEFINITIONS) {
      if (spellChargeMana[def.id] > 0) {
        totalPartialLost += spellChargeMana[def.id];
        spellChargeMana[def.id] = 0;
      }
    }
    return Math.round(totalPartialLost * GENERAL_DEATH_MANA_LOSS_RATIO);
  };

  const spawnIncantationLabel = (
    text: string,
    pos: THREE.Vector3,
    colorCss: string,
    yOffset = 3.0,
  ) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 34px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10, 14, 22, 0.92)';
    ctx.strokeText(text, 128, 34);
    ctx.fillStyle = colorCss;
    ctx.fillText(text, 128, 34);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.4, 0.85, 1);
    sprite.position.set(pos.x, pos.y + yOffset, pos.z);
    sprite.renderOrder = 20;
    worldGroup.add(sprite);

    floatingTexts.push({
      sprite,
      tex,
      age: 0,
      duration: 1.05,
      startY: pos.y + yOffset,
    });
  };

  const syncGeneralSample = () => {
    const sample = terrain.sampleHeight(
      generalRoot.position.x,
      generalRoot.position.z,
    );
    if (sample) {
      generalRoot.position.y = sample.y;
      gx = sample.gx;
      gz = sample.gz;
      word = sample.word;
      zoneLabel = sample.zoneLabel;
      _quatTarget.setFromUnitVectors(_up, sample.normal);
      generalGroundAnchor.quaternion.copy(_quatTarget);
    }
  };

  const resetGeneralAirborneVisuals = () => {
    generalAirborne.active = false;
    generalAirborne.pendingFallDamage = 0;
    generalAirborne.fallDamageCancelled = false;
    generalAirborne.fromHostileBlast = false;
    generalSprite.position.y = 0.03;
    generalSpriteMat.rotation = 0;
    generalHitMesh.position.y = 1.25;
    generalHpBg.position.y = 2.95;
    generalShadow.scale.setScalar(1);
  };

  const placeGeneralAtSpawn = (
    sx: number,
    sz: number,
    playReincarnateShimmer = false,
    customStartPos?: { x: number; z: number } | null,
  ) => {
    const s = terrain.sampleHeight(sx, sz);
    spawnPoint.set(sx, s ? s.y : 0, sz);
    reincarnateBeamGroup.position.copy(spawnPoint);

    const startX = customStartPos ? customStartPos.x : sx;
    const startZ = customStartPos ? customStartPos.z : sz + 0.25;
    const startSample = terrain.sampleHeight(startX, startZ);
    generalRoot.position.set(
      startX,
      startSample ? startSample.y : spawnPoint.y,
      startZ,
    );
    pendingEnterTower = null;
    if (garrisonedTowerId) {
      const prevTower = garrisonedTowerId;
      garrisonedTowerId = null;
      garrisonedBuildingKind = null;
      lastExitGuardTowerCallback?.(prevTower);
    }
    setPlayerGeneralVisualVisible(true);
    generalShadow.visible = true;
    generalRoot.visible = true;
    status = 'alive';
    hp = GENERAL_MAX_HP;
    waypoints = [];
    faceDirX = 0;
    faceDirZ = 1;
    castAnimTimer = 0;
    attackAnimTimer = 0;
    generalCombatHpTimer = 0;
    reincarnateAnimTimer = playReincarnateShimmer ? 0.65 : 0;
    reincarnateTimer = 0;
    reincarnateBeamGroup.visible = false;
    resetGeneralAirborneVisuals();
    syncGeneralSample();
    generalAtlas.applyFrame(
      playReincarnateShimmer ? 'reincarnate' : 'idle',
      0,
      0,
      false,
    );
  };

  // =========================================================================
  // 4. WILDMEN (FOR CONVERT / BLAST) & RIVAL TRIBE WARBAND + ENEMY GENERAL
  // =========================================================================
  const disposeWildmanEntity = (w: WildmanEntity) => {
    worldGroup.remove(w.root);
    w.spriteGeo.dispose();
    w.hitMesh.geometry.dispose();
    (w.hitMesh.material as THREE.Material).dispose();
  };

  const disposeEnemyEntity = (e: EnemyEntity) => {
    worldGroup.remove(e.root);
    if (e.fireGiantModel) {
      e.fireGiantModel.dispose();
      e.fireGiantModel = null;
    }
    if (e.spriteGeo) {
      e.spriteGeo.dispose();
    }
    e.selectGlowMat.dispose();
    e.selectRingMat.dispose();
    e.selectPulseMat.dispose();
    e.hoverRingMat.dispose();
    e.hitMesh.geometry.dispose();
    (e.hitMesh.material as THREE.Material).dispose();
    e.hpBg.geometry.dispose();
    (e.hpBg.material as THREE.Material).dispose();
    e.hpBarFill.geometry.dispose();
    (e.hpBarFill.material as THREE.Material).dispose();
  };

  const clearNpcEntities = () => {
    for (const w of wildmen.values()) {
      disposeWildmanEntity(w);
    }
    wildmen.clear();

    // Track which AI building plans have already received construction progress this frame
    // so multiple hammering AI Knights never stack to finish huts 5x faster than intended!
    const advancedAiBuildingIdsThisFrame = new Set<string>();

    for (const e of enemies.values()) {
      disposeEnemyEntity(e);
    }
    enemies.clear();
    selectedEnemyId = null;
    hoveredEnemyId = null;
  };

  const spawnWildman = (x: number, z: number) => {
    const s = terrain.sampleHeight(x, z);
    if (!s || !s.walkable) return;
    const id = `wild_${nextEntitySeq++}`;
    const root = new THREE.Group();
    root.position.set(x, s.y, z);

    const spriteGeo = wildmanAtlas.createSpriteGeometry();
    const spriteCache: WildmanSpriteFrameCache = {
      lastSlot: -1,
      lastFlip: false,
    };
    const sprite = new THREE.Sprite(wildmanSpriteMat);
    sprite.geometry = spriteGeo;
    sprite.center.set(0.5, wildmanAtlas.spriteCenterY);
    sprite.scale.set(wildmanAtlas.spriteScale, wildmanAtlas.spriteScale, 1);
    sprite.position.y = 0.02;
    sprite.renderOrder = 3;
    sprite.userData = { kind: 'wildman', id };
    wildmanAtlas.applyFrameToGeometry(
      spriteGeo,
      spriteCache,
      'stand',
      0,
      0,
      false,
    );
    root.add(sprite);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 2.0, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y = 1.0;
    hitMesh.userData = { kind: 'wildman', id };
    root.add(hitMesh);

    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.scale.setScalar(0.8);
    sh.position.y = 0.04;
    root.add(sh);

    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.y = 1.02;
    shieldMesh.visible = false;
    shieldMesh.renderOrder = 5;
    root.add(shieldMesh);

    const initAngle = Math.random() * Math.PI * 2;
    worldGroup.add(root);
    wildmen.set(id, {
      id,
      root,
      shadowMesh: sh,
      sprite,
      spriteGeo,
      spriteCache,
      hitMesh,
      home: new THREE.Vector3(x, s.y, z),
      target: new THREE.Vector3(x, s.y, z),
      hp: WILDMAN_MAX_HP,
      maxHp: WILDMAN_MAX_HP,
      waitTimer: 1 + Math.random() * 2,
      eatNudgeTimer: 0.4 + Math.random() * 0.6,
      attackCooldown: 0,
      magicalShieldTimer: 0,
      shieldMesh,
      airborne: createIdleAirborne(),
      faceDirX: Math.cos(initAngle),
      faceDirZ: Math.sin(initAngle),
      animSeed: Math.random() * 10,
    });
  };

  const RIVAL_TEAM_NAMES: Record<
    RivalTeamId,
    { idGen: string; idKnight: string; genLabel: string; knightLabel: string; prefix: string; hpColor: number; accent: string }
  > = {
    2: { idGen: 'team2_red_wizard', idKnight: 'red_knight', genLabel: 'Red Wizard', knightLabel: 'Red Brave', prefix: 'Red', hpColor: 0xff4d7a, accent: '#ff6b8b' },
    3: { idGen: 'team3_sunlight_wizard', idKnight: 'sunlight_knight', genLabel: 'Sunlight Wizard', knightLabel: 'Sunlight Brave', prefix: 'Sunlight', hpColor: 0xffc83d, accent: '#ffd23f' },
    4: { idGen: 'team4_green_wizard', idKnight: 'green_knight', genLabel: 'Loki', knightLabel: 'Loki Brave', prefix: 'Loki', hpColor: 0x2ecc71, accent: '#4ef289' },
    5: { idGen: 'team5_solar_warlord', idKnight: 'solar_knight', genLabel: 'Solar Warlord', knightLabel: 'Solar Brave', prefix: 'Solar', hpColor: 0xff9d2e, accent: '#ffb347' },
    6: { idGen: 'team6_jade_oracle', idKnight: 'jade_knight', genLabel: 'Jade Oracle', knightLabel: 'Jade Brave', prefix: 'Jade', hpColor: 0x22e0b4, accent: '#45f2c8' },
    7: { idGen: 'team7_iron_dreadlord', idKnight: 'dread_knight', genLabel: 'Iron Dreadlord', knightLabel: 'Dread Brave', prefix: 'Dread', hpColor: 0xe84a90, accent: '#ff7eb6' },
    8: { idGen: 'team8_glacier_sovereign', idKnight: 'glacier_knight', genLabel: 'Jotunn God of Ice & Snow', knightLabel: 'Jotunn Brave', prefix: 'Jotunn', hpColor: 0x54d8ff, accent: '#80e5ff' },
  };

  const spawnEnemy = (
    x: number,
    z: number,
    isGeneral = false,
    playReincarnateShimmer = false,
    _initialMagicalShield = 0,
    team: RivalTeamId = 2,
  ) => {
    // Each rival tribe fields max RIVAL_MAX_KNIGHTS_PER_TEAM Knights alive outdoors at a time
    if (!isGeneral) {
      if (countLiveTeamFollowers(team) >= RIVAL_MAX_KNIGHTS_PER_TEAM) return;
    }
    const s = terrain.sampleHeight(x, z);
    if (!s || !s.walkable) return;
    const teamMeta = RIVAL_TEAM_NAMES[team];
    const id = `${isGeneral ? teamMeta.idGen : teamMeta.idKnight}_${nextEntitySeq++}`;
    const label = isGeneral ? teamMeta.genLabel : teamMeta.knightLabel;
    const root = new THREE.Group();
    root.position.set(x, s.y, z);

    let sprite: THREE.Sprite;
    let spriteGeo: THREE.BufferGeometry;
    let spriteCache: GeneralSpriteFrameCache | EnemyKnightSpriteFrameCache;

    if (isGeneral) {
      const genAtlas = getRivalGeneralAtlas(team);
      const genSpriteMat = getRivalGeneralSpriteMat(team);
      spriteGeo = genAtlas.createSpriteGeometry();
      spriteCache = { lastSlot: -1, lastFlip: false };
      sprite = new THREE.Sprite(genSpriteMat);
      sprite.geometry = spriteGeo;
      sprite.center.set(0.5, genAtlas.spriteCenterY);
      sprite.scale.set(genAtlas.spriteScale, genAtlas.spriteScale, 1);
      sprite.position.y = 0.03;
      sprite.renderOrder = 3;
      sprite.userData = { kind: 'enemy', id };
      genAtlas.applyFrameToGeometry(
        spriteGeo,
        spriteCache,
        playReincarnateShimmer ? 'reincarnate' : 'idle',
        0,
        0,
        false,
      );
      root.add(sprite);
    } else {
      const kAtlas = getEnemyKnightAtlas(team);
      const kMat = getEnemyKnightSpriteMat(team);
      spriteGeo = kAtlas.createSpriteGeometry();
      spriteCache = { lastSlot: -1, lastFlip: false };
      sprite = new THREE.Sprite(kMat);
      sprite.geometry = spriteGeo;
      sprite.center.set(0.5, kAtlas.spriteCenterY);
      sprite.scale.set(kAtlas.spriteScale, kAtlas.spriteScale, 1);
      sprite.position.y = 0.02;
      sprite.renderOrder = 3;
      sprite.userData = { kind: 'enemy', id };
      kAtlas.applyFrameToGeometry(
        spriteGeo,
        spriteCache,
        'stand',
        0,
        0,
        false,
      );
      root.add(sprite);
    }

    // Armageddon boss is the colossal articulated Fire Giant instead of the
    // rival Shaman sprite. Keep the hidden sprite for legacy click/raycast wiring.
    const isBossVisual = Boolean(
      armageddonConfig && isGeneral && team === 2,
    );
    let fireGiantModel: FireGiant3DModel | null = null;
    if (isBossVisual) {
      fireGiantModel = createFireGiant3DModel(1.0);
      fireGiantModel.root.position.y = sprite.position.y;
      fireGiantModel.root.userData = { kind: 'enemy', id };
      root.add(fireGiantModel.root);
      sprite.visible = false;
    }

    // Team-colored selection glow aura behind sprite (Team 2 = Red, Team 3 = Yellow, Team 4 = Green)
    const selectGlowMat = new THREE.SpriteMaterial({
      map: teamGlowTextures[team],
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const selectGlowSprite = new THREE.Sprite(selectGlowMat);
    selectGlowSprite.scale.set(
      isGeneral ? 2.95 : 2.55,
      isGeneral ? 3.25 : 2.75,
      1,
    );
    selectGlowSprite.position.set(0, isGeneral ? 1.28 : 1.08, 0);
    selectGlowSprite.renderOrder = 2;
    selectGlowSprite.visible = false;
    root.add(selectGlowSprite);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, isGeneral ? 2.6 : 2.3, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y = isGeneral ? 1.3 : 1.15;
    hitMesh.userData = { kind: 'enemy', id };
    root.add(hitMesh);

    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.scale.setScalar(isGeneral ? 1.0 : 0.88);
    sh.position.y = 0.04;
    root.add(sh);

    // Team-colored ground selection & hover rings
    const ringColors = TEAM_SELECTION_RING_COLORS[team];
    const selectRingMat = new THREE.MeshBasicMaterial({
      color: ringColors.ring,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
    selectRing.position.y = 0.065;
    selectRing.visible = false;
    root.add(selectRing);

    const selectPulseMat = new THREE.MeshBasicMaterial({
      color: ringColors.pulse,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const selectPulseRing = new THREE.Mesh(selectPulseGeo, selectPulseMat);
    selectPulseRing.position.y = 0.062;
    selectPulseRing.visible = false;
    root.add(selectPulseRing);

    const hoverRingMat = new THREE.MeshBasicMaterial({
      color: ringColors.hover,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    hoverRing.position.y = 0.065;
    hoverRing.scale.setScalar(isGeneral ? 1.0 : 0.82);
    hoverRing.visible = false;
    root.add(hoverRing);

    const isFireGiantBoss = Boolean(armageddonConfig && isGeneral && team === 2);
    if (isFireGiantBoss) {
      sprite.scale.multiplyScalar(2.15);
      hitMesh.scale.set(1.85, 2.0, 1.85);
      hitMesh.position.y = 2.6;
      sh.scale.setScalar(2.15);
      const bossAuraRing = new THREE.Mesh(
        new THREE.RingGeometry(1.55, 2.15, 28),
        new THREE.MeshBasicMaterial({
          color: 0xff4b2b,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      bossAuraRing.rotation.x = -Math.PI / 2;
      bossAuraRing.position.y = 0.08;
      root.add(bossAuraRing);
    }

    // Compact health bar (crimson for Team 2, golden-amber for Team 3, emerald for Team 4)
    const maxHp = isFireGiantBoss
      ? Math.round(
          ARMAGEDDON_FIRE_GIANT_BASE_HP +
            Math.max(0, (armageddonConfig?.squadSize ?? 1) - 1) * 35,
        )
      : isGeneral
        ? ENEMY_GENERAL_MAX_HP
        : ENEMY_MAX_HP;
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(isFireGiantBoss ? 2.5 : isGeneral ? 1.35 : 1.15, isFireGiantBoss ? 0.24 : 0.14),
      new THREE.MeshBasicMaterial({
        color: 0x1a0c0e,
        side: THREE.DoubleSide,
        depthTest: false,
      }),
    );
    hpBg.position.set(0, isFireGiantBoss ? 5.65 : isGeneral ? 2.95 : 2.65, 0);
    hpBg.renderOrder = 10;
    hpBg.visible = isFireGiantBoss;
    root.add(hpBg);

    const hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(isFireGiantBoss ? 2.38 : isGeneral ? 1.28 : 1.08, isFireGiantBoss ? 0.16 : 0.09),
      new THREE.MeshBasicMaterial({
        color: isFireGiantBoss
          ? 0xff5a26
          : team === 2 && !isGeneral
            ? 0xef5350
            : RIVAL_TEAM_NAMES[team].hpColor,
        side: THREE.DoubleSide,
        depthTest: false,
      }),
    );
    hpBarFill.position.set(0, 0, 0.01);
    hpBg.add(hpBarFill);

    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.y = isFireGiantBoss ? 2.4 : isGeneral ? 1.25 : 1.1;
    shieldMesh.visible = false;
    shieldMesh.renderOrder = 5;
    const shieldFoot = new THREE.Mesh(shieldRimGeo, shieldRimMat);
    shieldFoot.position.y = -(isFireGiantBoss ? 2.25 : isGeneral ? 1.17 : 1.02);
    shieldMesh.add(shieldFoot);
    root.add(shieldMesh);

    worldGroup.add(root);
    enemies.set(id, {
      id,
      label: isFireGiantBoss ? 'FIRE GIANT' : label,
      team,
      role: 'knight',
      isGeneral,
      allowedSpells: isGeneral ? RIVAL_GENERAL_ALLOWED_SPELLS : [],
      root,
      shadowMesh: sh,
      sprite,
      spriteGeo,
      spriteCache,
      fireGiantModel,
      specialistCache: { lastSlot: -1, lastFlip: false },
      selectGlowSprite,
      selectGlowMat,
      selectRing,
      selectRingMat,
      selectPulseRing,
      selectPulseMat,
      hoverRing,
      hoverRingMat,
      selectAnim: 0,
      shieldMesh,
      hitMesh,
      hpBg,
      hpBarFill,
      home: new THREE.Vector3(x, s.y, z),
      patrolTarget: new THREE.Vector3(x, s.y, z),
      waitTimer: 1 + Math.random() * 2,
      hp: maxHp,
      maxHp,
      attackCooldown: 0,
      blastCooldown: isFireGiantBoss ? 0.8 : 1.5,
      convertCooldown: 1.2,
      lightningCooldown: isFireGiantBoss ? 2.2 : 4.0,
      earthquakeCooldown: isFireGiantBoss ? 4.5 : 8.0,
      aiTask: 'idle',
      aiTargetBuildingId: null,
      aiBuildTargetPos: null,
      aiWaypoints: [],
      aiThinkTimer: 0.25 + Math.random() * 0.45,
      aiBuildAttemptCursor: Math.floor(Math.random() * 6),
      carryingWood: false,
      chopTimer: 0,
      chopCount: 0,
      targetWoodId: null,
      targetWoodKind: null,
      targetWoodPos: null,
      aiManaPool: isGeneral
        ? INITIAL_MANA +
          (() => {
            const bonus = pendingReincarnateBonusMana[team] ?? 0;
            pendingReincarnateBonusMana[team] = 0;
            return bonus;
          })()
        : 0,
      aiSpellCharges: {
        convert: isGeneral ? SPELL_BY_ID.convert.startingCharges : 0,
        blast: isGeneral ? SPELL_BY_ID.blast.startingCharges : 0,
        lightning: isGeneral ? SPELL_BY_ID.lightning.startingCharges : 0,
        earthquake: isGeneral ? SPELL_BY_ID.earthquake.startingCharges : 0,
      },
      aiSpellProgress: {
        convert: 0,
        blast: 0,
        lightning: 0,
        earthquake: 0,
      },
      lastAttackerTeam: null,
      magicalShieldTimer: 0,
      soakedTimer: 0,
      castAnimTimer: 0,
      attackAnimTimer: 0,
      workAnimTimer: 0,
      combatHpTimer: 0,
      reincarnateAnimTimer: playReincarnateShimmer ? 0.65 : 0,
      animSeed: Math.random() * 10,
      airborne: createIdleAirborne(),
      faceDirX: 0,
      faceDirZ: 1,
      facingRight: false,
      alive: true,
    });
    if (isGeneral) {
      pendingReincarnateBonusMana[team] = 0;
    }
    if (team === 2) {
      team2HadUnits = true;
    }
  };

  const spawnEnemyKnightAt = (
    x: number,
    z: number,
    team: RivalTeamId,
  ): boolean => {
    if (countLiveTeamFollowers(team) >= RIVAL_MAX_KNIGHTS_PER_TEAM) {
      return false;
    }
    const s = terrain.sampleHeight(x, z);
    if (!s || !s.walkable) return false;
    spawnEnemy(x, z, false, false, 0, team);
    return true;
  };

  const promoteAiFollowerRole = (
    e: EnemyEntity,
    role: 'warrior' | 'firewarrior',
  ) => {
    if (e.isGeneral || e.role === role) return;
    const atlas = aiSpecialistAtlases[e.team][role];
    const mat = aiSpecialistMats[e.team][role];
    if (e.spriteGeo) e.spriteGeo.dispose();
    const newGeo = atlas.createSpriteGeometry();
    e.spriteGeo = newGeo;
    e.sprite.geometry = newGeo;
    e.sprite.material = mat;
    e.sprite.center.set(0.5, atlas.spriteCenterY);
    e.sprite.scale.set(atlas.spriteScale, atlas.spriteScale, 1);
    e.specialistCache.lastSlot = -1;
    e.specialistCache.lastFlip = false;
    atlas.applyFrameToGeometry(e.spriteGeo, e.specialistCache, 'stand', 0, false);
    e.role = role;
    const teamPrefix = RIVAL_TEAM_NAMES[e.team].prefix;
    e.label = `${teamPrefix} ${role === 'warrior' ? 'Warrior' : 'Firewarrior'}`;
    e.maxHp = role === 'warrior' ? WARRIOR_MAX_HP : FIREWARRIOR_MAX_HP;
    e.hp = e.maxHp;
    e.aiTask = 'idle';
    e.aiTargetBuildingId = null;
    e.aiBuildTargetPos = null;
    e.aiWaypoints = [];
  };

  const syncEnemySpawnPoint = (ex: number, ez: number) => {
    const s = terrain.sampleHeight(ex, ez);
    enemySpawnPoint.set(ex, s ? s.y : 0, ez);
    enemyReincarnateBeamGroup.position.copy(enemySpawnPoint);
    enemyGeneralReincarnating = false;
    enemyReincarnateTimer = 0;
    enemyReincarnateBeamGroup.visible = false;
  };

  const syncTeam3SpawnPoint = (tx: number, tz: number) => {
    const s = terrain.sampleHeight(tx, tz);
    team3SpawnPoint.set(tx, s ? s.y : 0, tz);
    team3ReincarnateBeamGroup.position.copy(team3SpawnPoint);
    team3GeneralReincarnating = false;
    team3ReincarnateTimer = 0;
    team3ReincarnateBeamGroup.visible = false;
  };

  const syncTeam4SpawnPoint = (tx: number, tz: number) => {
    const s = terrain.sampleHeight(tx, tz);
    team4SpawnPoint.set(tx, s ? s.y : 0, tz);
    team4ReincarnateBeamGroup.position.copy(team4SpawnPoint);
    team4GeneralReincarnating = false;
    team4ReincarnateTimer = 0;
    team4ReincarnateBeamGroup.visible = false;
  };

  const syncExtraTeamSpawnPoint = (
    team: ExtraRivalTeamId,
    cfg?: ExtraTeamSpawnConfig,
  ) => {
    const slot = extraReincarnateBeams[team];
    slot.reincarnating = false;
    slot.timer = 0;
    slot.group.visible = false;
    if (cfg) {
      const s = terrain.sampleHeight(cfg.spawn.x, cfg.spawn.z);
      slot.spawnPoint.set(cfg.spawn.x, s ? s.y : 0, cfg.spawn.z);
      slot.group.position.copy(slot.spawnPoint);
      slot.active = true;
    } else {
      slot.active = false;
    }
  };

  const countLiveTeamFollowers = (team: RivalTeamId): number => {
    let count = 0;
    for (const e of enemies.values()) {
      if (e.alive && e.team === team && !e.isGeneral) count++;
    }
    return count;
  };

  const countLiveTeam2Followers = (): number => countLiveTeamFollowers(2);
  const teamAllianceGroups: Record<AllTeamId, number> = armageddonConfig
    ? { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }
    : {
        1: initialTeamAlliances?.[1] ?? 0,
        2: initialTeamAlliances?.[2] ?? 0,
        3: initialTeamAlliances?.[3] ?? 0,
        4: initialTeamAlliances?.[4] ?? 0,
        5: initialTeamAlliances?.[5] ?? 0,
        6: initialTeamAlliances?.[6] ?? 0,
        7: initialTeamAlliances?.[7] ?? 0,
        8: initialTeamAlliances?.[8] ?? 0,
      };
  const allyTeams: Record<RivalTeamId, boolean> = armageddonConfig
    ? {
        2: false,
        3: true,
        4: true,
        5: true,
        6: true,
        7: true,
        8: true,
      }
    : {
        2: teamAllianceGroups[1] > 0 && teamAllianceGroups[2] === teamAllianceGroups[1],
        3: teamAllianceGroups[1] > 0 && teamAllianceGroups[3] === teamAllianceGroups[1],
        4: teamAllianceGroups[1] > 0 && teamAllianceGroups[4] === teamAllianceGroups[1],
        5: teamAllianceGroups[1] > 0 && teamAllianceGroups[5] === teamAllianceGroups[1],
        6: teamAllianceGroups[1] > 0 && teamAllianceGroups[6] === teamAllianceGroups[1],
        7: teamAllianceGroups[1] > 0 && teamAllianceGroups[7] === teamAllianceGroups[1],
        8: teamAllianceGroups[1] > 0 && teamAllianceGroups[8] === teamAllianceGroups[1],
      };

  const startingAllyTeams: Record<RivalTeamId, boolean> = {
    2: Boolean(allyTeams[2]),
    3: Boolean(allyTeams[3]),
    4: Boolean(allyTeams[4]),
    5: Boolean(allyTeams[5]),
    6: Boolean(allyTeams[6]),
    7: Boolean(allyTeams[7]),
    8: Boolean(allyTeams[8]),
  };

  const isTeamAllianceLocked = (team: RivalTeamId): boolean =>
    Boolean(startingAllyTeams[team]);

  const isTeamAllied = (team: RivalTeamId): boolean =>
    armageddonConfig ? team !== 2 : Boolean(allyTeams[team]);

  const areTeamsAllied = (teamA: AllTeamId, teamB: AllTeamId): boolean => {
    if (teamA === teamB) return true;
    if (armageddonConfig) {
      // On Armageddon, Team 2 (Elder Shaman / Fire Giant) stands alone; every other tribe is allied.
      return teamA !== 2 && teamB !== 2;
    }
    if (teamA === 1) return Boolean(allyTeams[teamB as RivalTeamId]);
    if (teamB === 1) return Boolean(allyTeams[teamA as RivalTeamId]);
    const gA = teamAllianceGroups[teamA];
    return gA > 0 && gA === teamAllianceGroups[teamB];
  };

  const hasLiveTeamGeneral = (team: RivalTeamId): boolean => {
    for (const e of enemies.values()) {
      if (e.alive && e.team === team && e.isGeneral) return true;
    }
    return false;
  };

  const getTeamGeneralStatus = (team: RivalTeamId): GeneralStatus => {
    if (hasLiveTeamGeneral(team)) return 'alive';
    if (team === 2 && enemyGeneralReincarnating) return 'reincarnating';
    if (team === 3 && team3GeneralReincarnating) return 'reincarnating';
    if (team === 4 && team4GeneralReincarnating) return 'reincarnating';
    if (team >= 5 && extraReincarnateBeams[team as ExtraRivalTeamId].reincarnating) {
      return 'reincarnating';
    }
    return 'dead';
  };

  const getTeam2GeneralStatus = (): GeneralStatus => getTeamGeneralStatus(2);

  const toggleTeamAlliance = (team: RivalTeamId): boolean => {
    if (armageddonConfig) {
      allyTeams[team] = team !== 2;
      return allyTeams[team];
    }
    if (startingAllyTeams[team]) {
      allyTeams[team] = true;
      return true;
    }
    allyTeams[team] = !allyTeams[team];
    return allyTeams[team];
  };

  const getTeamFocusPosition = (team: RivalTeamId): THREE.Vector3 => {
    for (const e of enemies.values()) {
      if (e.alive && e.team === team && e.isGeneral) return e.root.position;
    }
    for (const e of enemies.values()) {
      if (e.alive && e.team === team) return e.root.position;
    }
    if (team === 2) return enemySpawnPoint;
    if (team === 3) return team3SpawnPoint;
    if (team === 4) return team4SpawnPoint;
    const slot = extraReincarnateBeams[team as ExtraRivalTeamId];
    return slot.active ? slot.spawnPoint : spawnPoint;
  };

  const endGameForTeam = (
    team: 'team1' | 'team2',
    onNotice?: (message: string) => void,
  ) => {
    if (gameOver) return;
    gameOver = true;
    eliminatedTeam = team;
    gameOutcome = team === 'team1' ? 'defeat' : 'victory';
    activeSpell = null;
    pendingSpellOrder = null;
    pendingSpellRing.visible = false;
    setSpellAuraVisible(false);
    spellCursorGroup.visible = false;
    if (team === 'team1') {
      status = 'dead';
      reincarnateTimer = 0;
      reincarnateBeamGroup.visible = false;
      onNotice?.(
        'Team 1 eliminated! All Team 1 Braves and the Water Shaman are gone.',
      );
    } else {
      enemyGeneralReincarnating = false;
      enemyReincarnateTimer = 0;
      enemyReincarnateBeamGroup.visible = false;
      if (armageddonConfig && armageddonClearTimeMs === null) {
        armageddonClearTimeMs = Math.max(1000, Math.round(armageddonElapsed * 1000));
      }
      onNotice?.(
        armageddonConfig
          ? 'ARMAGEDDON CONQUERED! Fire Giant Temple toppled & Boss Tribe eliminated!'
          : 'Team 2 eliminated! All Red Braves and the Red Wizard are gone â€” Victory!',
      );
    }
  };

  const triggerEnemyGeneralReincarnation = () => {
    lastPlayDeathCallback?.();
    if (armageddonConfig) {
      if (!elderTempleDestroyed && elderTempleHp > 0) {
        enemyGeneralReincarnating = true;
        enemyReincarnateTimer = 8.0; // Rapid boss reincarnation while Fire Giant Temple stands!
        enemyReincarnateBeamGroup.position.copy(elderTempleWorldPos);
        enemyReincarnateBeamGroup.visible = true;
        lastNoticeCallback?.(
          'FIRE GIANT reincarnating at its Temple (8s)! Topple the Fire Giant Temple to end its immortality!',
        );
        return;
      }
      // Once the Fire Giant Temple is toppled, killing the Fire Giant ends the Armageddon boss!
      enemyGeneralReincarnating = false;
      enemyReincarnateTimer = 0;
      enemyReincarnateBeamGroup.visible = false;
      endGameForTeam('team2', lastNoticeCallback ?? undefined);
      return;
    }
    if (countLiveTeam2Followers() > 0) {
      enemyGeneralReincarnating = true;
      enemyReincarnateTimer = GENERAL_REINCARNATION_SECONDS;
      enemyReincarnateBeamGroup.position.copy(enemySpawnPoint);
      enemyReincarnateBeamGroup.visible = true;
    } else {
      enemyGeneralReincarnating = false;
      enemyReincarnateTimer = 0;
      enemyReincarnateBeamGroup.visible = false;
      if (team2HadUnits) {
        endGameForTeam('team2');
      }
    }
  };

  const triggerTeam3GeneralReincarnation = () => {
    lastPlayDeathCallback?.();
    team3GeneralReincarnating = true;
    team3ReincarnateTimer = GENERAL_REINCARNATION_SECONDS;
    team3ReincarnateBeamGroup.position.copy(team3SpawnPoint);
    team3ReincarnateBeamGroup.visible = true;
  };

  const triggerTeam4GeneralReincarnation = () => {
    lastPlayDeathCallback?.();
    team4GeneralReincarnating = true;
    team4ReincarnateTimer = GENERAL_REINCARNATION_SECONDS;
    team4ReincarnateBeamGroup.position.copy(team4SpawnPoint);
    team4ReincarnateBeamGroup.visible = true;
  };

  const triggerExtraTeamGeneralReincarnation = (team: ExtraRivalTeamId) => {
    const slot = extraReincarnateBeams[team];
    if (!slot.active) return;
    lastPlayDeathCallback?.();
    slot.reincarnating = true;
    slot.timer = GENERAL_REINCARNATION_SECONDS;
    slot.group.position.copy(slot.spawnPoint);
    slot.group.visible = true;
  };

  const spawnRivalKnightsNearSpawn = (
    team: RivalTeamId,
    spawnPt: THREE.Vector3,
    maxCount = RIVAL_MAX_KNIGHTS_PER_TEAM,
  ) => {
    const needed = Math.max(
      0,
      Math.min(maxCount, RIVAL_MAX_KNIGHTS_PER_TEAM - countLiveTeamFollowers(team)),
    );
    if (needed <= 0) return;

    // Candidate flanking positions right around the rival tribe's General Spawn Area
    const offsets: Array<[number, number]> = [
      [-2.6, 3.4],
      [2.6, 3.4],
      [-3.2, 0.8],
      [3.2, 0.8],
      [-2.4, -3.2],
      [2.4, -3.2],
      [0, 3.8],
      [0, -3.6],
    ];
    let spawned = 0;
    for (const [ox, oz] of offsets) {
      if (spawned >= needed) break;
      const sx = spawnPt.x + ox;
      const sz = spawnPt.z + oz;
      const s = terrain.sampleHeight(sx, sz);
      if (!s || !s.walkable) continue;
      spawnEnemy(sx, sz, false, false, 0, team);
      spawned++;
    }
  };

  // Authentic Populous rule: any Wildmen standing inside a General's Spawn Area /
  // Reincarnation Site when that General spawns or reincarnates are automatically
  // converted into that tribe's Knights.
  const REINCARNATION_SITE_CONVERT_RADIUS = 6.2;

  const convertWildmenInSpawnArea = (
    team: AllTeamId,
    cx: number,
    cz: number,
    onConvertTeam1?: (x: number, z: number) => void,
    onNotice?: (message: string, opts?: { involvesPlayer?: boolean }) => void,
    playVfx = true,
  ): number => {
    if (team === 1 && !onConvertTeam1) return 0;
    let converted = 0;
    const toConvert: WildmanEntity[] = [];
    for (const w of wildmen.values()) {
      const dist = Math.hypot(w.root.position.x - cx, w.root.position.z - cz);
      if (dist <= REINCARNATION_SITE_CONVERT_RADIUS) {
        toConvert.push(w);
      }
    }
    for (const w of toConvert) {
      const wx = w.root.position.x;
      const wz = w.root.position.z;
      if (team === 1) {
        onConvertTeam1?.(wx, wz);
        disposeWildmanEntity(w);
        wildmen.delete(w.id);
        converted++;
      } else {
        if (countLiveTeamFollowers(team) >= RIVAL_MAX_KNIGHTS_PER_TEAM) break;
        const prevSize = enemies.size;
        spawnEnemy(wx, wz, false, false, 0, team);
        if (enemies.size > prevSize) {
          disposeWildmanEntity(w);
          wildmen.delete(w.id);
          converted++;
        }
      }
    }
    if (converted > 0) {
      if (playVfx) {
        const s = terrain.sampleHeight(cx, cz);
        spawnSpellVfx(
          'convert',
          new THREE.Vector3(cx, s ? s.y : 0.4, cz),
        );
      }
      if (onNotice) {
        if (team === 1) {
          onNotice(
            `Reincarnation Site converted ${converted} Wildman${converted > 1 ? 'en' : ''} into your Braves!`,
          );
        } else {
          onNotice(
            `${getTeamLabel(team)} Spawn Site converted ${converted} Wildman${converted > 1 ? 'en' : ''} into Braves!`,
            { involvesPlayer: false },
          );
        }
      }
    }
    return converted;
  };

  const populateWorldNpcs = (
    customEnemyGeneralPos?: { x: number; z: number } | null,
    customTeam3GeneralPos?: { x: number; z: number } | null,
    customTeam4GeneralPos?: { x: number; z: number } | null,
    customWildmen?: Array<{ x: number; z: number }> | null,
    extraTeams?: ExtraTeamsMap,
  ) => {
    clearNpcEntities();
    team2HadUnits = false;
    syncEnemySpawnPoint(enemySpawnPoint.x, enemySpawnPoint.z);
    syncTeam3SpawnPoint(team3SpawnPoint.x, team3SpawnPoint.z);
    syncTeam4SpawnPoint(team4SpawnPoint.x, team4SpawnPoint.z);
    for (const tid of EXTRA_RIVAL_TEAMS) {
      syncExtraTeamSpawnPoint(tid, extraTeams?.[tid]);
    }

    // Neutral Wildmen: use Level Editor placements if provided, otherwise default roaming spots
    if (customWildmen && customWildmen.length > 0) {
      for (const wp of customWildmen) {
        spawnWildman(wp.x, wp.z);
      }
    } else if (!mapSuppressesDefaultWildmen) {
      const cz = LEVEL1_CENTER_Z;
      const sc = WORLD_LAND_SCALE;
      const wildSpots: Array<[number, number]> = [
        [0, cz - 41.0 * sc],
        [0, cz + 41.0 * sc],
        [-41.0 * sc, cz],
        [41.0 * sc, cz],
        [-10.5 * sc, cz - 10.5 * sc],
        [10.5 * sc, cz + 10.5 * sc],
        [11.0 * sc, cz - 9.5 * sc],
        [-11.0 * sc, cz + 9.5 * sc],
      ];
      for (const [wx, wz] of wildSpots) {
        spawnWildman(wx, wz);
      }
    }

    // Team 2 General (Red Wizard) & starting Red Knights (same starting pair as Player)
    const enemyGenX = customEnemyGeneralPos
      ? customEnemyGeneralPos.x
      : enemySpawnPoint.x;
    const enemyGenZ = customEnemyGeneralPos
      ? customEnemyGeneralPos.z
      : enemySpawnPoint.z + 0.25;
    spawnEnemy(enemyGenX, enemyGenZ, true, false, 0, 2);
    spawnRivalKnightsNearSpawn(
      2,
      enemySpawnPoint,
      armageddonConfig ? 6 : RIVAL_STARTING_KNIGHTS,
    );

    if (armageddonConfig) {
      enemyTowerFireCooldowns.clear();
      // Station an opening citadel defense garrison (Warriors at bridge choke points + Firewarriors on upper perimeter)
      const citadelGuards: Array<{
        ox: number;
        oz: number;
        role: 'warrior' | 'firewarrior';
      }> = [
        // South bridge choke point Warriors
        { ox: -3.5, oz: 19.5, role: 'warrior' },
        { ox: 3.5, oz: 19.5, role: 'warrior' },
        // Southwest & Southeast bridge choke point Warriors
        { ox: -18.5, oz: 12.0, role: 'warrior' },
        { ox: 18.5, oz: 12.0, role: 'warrior' },
        // Inner courtyard flank Warriors
        { ox: -11.0, oz: 15.0, role: 'warrior' },
        { ox: 11.0, oz: 15.0, role: 'warrior' },
        // Elevated perimeter Firewarriors covering all approaches
        { ox: -7.0, oz: 17.0, role: 'firewarrior' },
        { ox: 7.0, oz: 17.0, role: 'firewarrior' },
        { ox: -19.5, oz: 5.0, role: 'firewarrior' },
        { ox: 19.5, oz: 5.0, role: 'firewarrior' },
      ];
      for (const g of citadelGuards) {
        const gx = enemySpawnPoint.x + g.ox;
        const gz = enemySpawnPoint.z + g.oz;
        const s = terrain.sampleHeight(gx, gz);
        if (!s || !s.walkable) continue;
        const prevSize = enemies.size;
        spawnEnemy(gx, gz, false, false, 0, 2);
        const created =
          enemies.size > prevSize
            ? Array.from(enemies.values())[enemies.size - 1]
            : null;
        if (created) {
          promoteAiFollowerRole(created, g.role);
          created.aiTask = 'defend_base';
          created.home.set(gx, s.y, gz);
          created.patrolTarget.set(gx, s.y, gz);
        }
      }
    }

    // Team 3 General (Sunlight Wizard) & starting Sunlight Knights
    const team3GenX = customTeam3GeneralPos
      ? customTeam3GeneralPos.x
      : team3SpawnPoint.x;
    const team3GenZ = customTeam3GeneralPos
      ? customTeam3GeneralPos.z
      : team3SpawnPoint.z + 0.25;
    spawnEnemy(team3GenX, team3GenZ, true, false, 0, 3);
    spawnRivalKnightsNearSpawn(3, team3SpawnPoint, RIVAL_STARTING_KNIGHTS);

    // Team 4 General (Loki) & starting Loki Knights
    const team4GenX = customTeam4GeneralPos
      ? customTeam4GeneralPos.x
      : team4SpawnPoint.x;
    const team4GenZ = customTeam4GeneralPos
      ? customTeam4GeneralPos.z
      : team4SpawnPoint.z + 0.25;
    spawnEnemy(team4GenX, team4GenZ, true, false, 0, 4);
    spawnRivalKnightsNearSpawn(4, team4SpawnPoint, RIVAL_STARTING_KNIGHTS);

    // Teams 5â€“8 (Solar Warlord, Jade Oracle, Iron Dreadlord, Glacier Sovereign) â€” spawned wherever placed!
    for (const tid of EXTRA_RIVAL_TEAMS) {
      const cfg = extraTeams?.[tid];
      if (!cfg) {
        lastTeamTotalPop[tid] = 0;
        continue;
      }
      const slot = extraReincarnateBeams[tid];
      const genX = cfg.generalPos ? cfg.generalPos.x : slot.spawnPoint.x;
      const genZ = cfg.generalPos ? cfg.generalPos.z : slot.spawnPoint.z + 0.25;
      spawnEnemy(genX, genZ, true, false, 0, tid);
      spawnRivalKnightsNearSpawn(tid, slot.spawnPoint, RIVAL_STARTING_KNIGHTS);
      lastTeamTotalPop[tid] = RIVAL_STARTING_KNIGHTS;
    }

    // Auto-convert any Wildmen starting inside rival General Spawn / Reincarnation Sites
    convertWildmenInSpawnArea(2, enemySpawnPoint.x, enemySpawnPoint.z, undefined, undefined, false);
    convertWildmenInSpawnArea(3, team3SpawnPoint.x, team3SpawnPoint.z, undefined, undefined, false);
    convertWildmenInSpawnArea(4, team4SpawnPoint.x, team4SpawnPoint.z, undefined, undefined, false);
    for (const tid of EXTRA_RIVAL_TEAMS) {
      if (!extraTeams?.[tid]) continue;
      const slot = extraReincarnateBeams[tid];
      convertWildmenInSpawnArea(tid, slot.spawnPoint.x, slot.spawnPoint.z, undefined, undefined, false);
    }
  };

  placeGeneralAtSpawn(spawnX, spawnZ, false, initialGeneralPos);
  populateWorldNpcs(
    initialEnemyGeneralPos,
    initialTeam3GeneralPos,
    initialTeam4GeneralPos,
    initialCustomWildmen,
    initialExtraTeams,
  );

  // =========================================================================
  // 5. SPELL, WATER SPLASH, IMPACT & BLAST TRICK VFX BUILDERS
  // =========================================================================
  const spawnSpellVfx = (
    kind: VfxKind,
    pos: THREE.Vector3,
    convertZone?: {
      radius: number;
      onConvertWildman?: (x: number, z: number) => void;
    },
    blastOwner: 'player' | 'enemy' = 'player',
    bounceToPos?: THREE.Vector3,
    eqOrientation: EarthquakeOrientation = 'horizontal',
    isWaterThemed = blastOwner === 'player' && isWaterShamanVariant(playerGeneralVariant),
  ) => {
    const isWaterVfx = isWaterThemed;
    const isBlackBlast = kind === 'blast' && blastOwner === 'player' && !isWaterVfx;
    const colorHex =
      kind === 'water_splash'
        ? 0x9ceeff
        : kind === 'fall_impact'
          ? 0xd6b78a
          : kind === 'blast_trick'
            ? 0x6ef0ff
            : kind === 'lightning_bounce'
              ? 0x9bf4ff
              : kind === 'earthquake'
                ? isWaterVfx
                  ? 0x26bfff
                  : 0xff7e33
                : kind === 'landbridge' && isWaterVfx
                  ? 0x2ec8ff
                  : kind === 'blast' && isWaterVfx
                    ? 0x24baff
                    : isBlackBlast
                      ? 0x16141d
                      : SPELL_BY_ID[kind].colorHex;

    const g = new THREE.Group();
    const isEarthquakeVfx = kind === 'earthquake';
    const eqSample = isEarthquakeVfx ? terrain.sampleHeight(pos.x, pos.z) : null;
    const eqGroundY = eqSample ? eqSample.y : pos.y;
    if (!isEarthquakeVfx) {
      g.position.set(pos.x, pos.y + 0.1, pos.z);
    }
    const rings: THREE.Mesh[] = [];
    const motes: THREE.Mesh[] = [];
    const sprites: THREE.Sprite[] = [];

    const ringGeo = new THREE.RingGeometry(0.4, 0.72, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    if (isEarthquakeVfx) {
      ring.position.set(pos.x, eqGroundY + 0.05, pos.z);
      ring.userData.groundHug = true;
    } else {
      ring.position.y = 0.08;
    }
    g.add(ring);
    rings.push(ring);

    if (kind === 'water_splash') {
      const outerSplash = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      outerSplash.position.y = 0.12;
      g.add(outerSplash);
      rings.push(outerSplash);

      for (let i = 0; i < 8; i++) {
        const drop = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 8, 6),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xffffff : 0x8ae8ff,
            transparent: true,
            opacity: 0.92,
          }),
        );
        drop.userData.angle = (i / 8) * Math.PI * 2;
        drop.userData.speed = 1.6 + (i % 3) * 0.55;
        drop.userData.peak = 1.5 + (i % 2) * 0.8;
        g.add(drop);
        motes.push(drop);
      }
    } else if (kind === 'blast_trick') {
      const innerRing = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: 0xf6c959,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      innerRing.position.y = 0.25;
      g.add(innerRing);
      rings.push(innerRing);
    } else if (kind === 'fall_impact') {
      // Dusty impact burst
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xd9c29e,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      puff.position.y = 0.25;
      g.add(puff);
      motes.push(puff);
    } else if (kind === 'convert') {
      const def = SPELL_BY_ID.convert;
      const innerRing = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: 0xc2f6ff,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      innerRing.position.y = 0.14;
      g.add(innerRing);
      rings.push(innerRing);

      // Expanded sprite circle + subtle inner ring covering the Convert cast area
      const outerCount = 16;
      const innerCount = 6;
      const circleRadius = def.effectRadius * 1.0;
      for (let i = 0; i < outerCount; i++) {
        const baseAngle = (i / outerCount) * Math.PI * 2;
        const sprMat = new THREE.SpriteMaterial({
          map: convertSpriteTex,
          color: i % 2 === 0 ? 0xffffff : 0x7eeeff,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        const spr = new THREE.Sprite(sprMat);
        const startR = circleRadius * 0.36;
        spr.position.set(
          Math.cos(baseAngle) * startR,
          0.42,
          Math.sin(baseAngle) * startR,
        );
        const baseScale = i % 2 === 0 ? 1.32 : 1.06;
        spr.scale.set(baseScale, baseScale, 1);
        spr.renderOrder = 6;
        spr.userData = {
          baseAngle,
          circleRadius,
          baseScale,
          spinDir: 1,
          phase: (i / outerCount) * Math.PI * 2,
          originX: pos.x,
          originY: pos.y,
          originZ: pos.z,
        };
        g.add(spr);
        sprites.push(spr);
      }
      for (let i = 0; i < innerCount; i++) {
        const baseAngle = (i / innerCount) * Math.PI * 2 + 0.3;
        const sprMat = new THREE.SpriteMaterial({
          map: convertSpriteTex,
          color: 0x9cf3ff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const spr = new THREE.Sprite(sprMat);
        const innerRadius = circleRadius * 0.54;
        spr.position.set(
          Math.cos(baseAngle) * innerRadius * 0.36,
          0.4,
          Math.sin(baseAngle) * innerRadius * 0.36,
        );
        const baseScale = 1.08;
        spr.scale.set(baseScale, baseScale, 1);
        spr.renderOrder = 6;
        spr.userData = {
          baseAngle,
          circleRadius: innerRadius,
          baseScale,
          spinDir: -0.8,
          phase: (i / innerCount) * Math.PI * 2 + 1.1,
          originX: pos.x,
          originY: pos.y,
          originZ: pos.z,
        };
        g.add(spr);
        sprites.push(spr);
      }
      if (isWaterVfx) {
        // Rippling ocean-aqua droplet spray orbiting the watery Convert circle
        const rippleRing = new THREE.Mesh(
          ringGeo.clone(),
          new THREE.MeshBasicMaterial({
            color: 0x22b8ff,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        rippleRing.position.y = 0.1;
        g.add(rippleRing);
        rings.push(rippleRing);

        for (let i = 0; i < 10; i++) {
          const drop = new THREE.Mesh(
            new THREE.SphereGeometry(0.14 + (i % 3) * 0.03, 8, 6),
            new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? 0xd8fcff : 0x3acfff,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
            }),
          );
          drop.userData = {
            isWaterDrop: true,
            angle: (i / 10) * Math.PI * 2 + 0.25,
            speed: 1.8 + (i % 3) * 0.9,
            peak: 1.35 + (i % 3) * 0.55,
          };
          g.add(drop);
          motes.push(drop);
        }
      }
    } else if (kind === 'blast') {
      if (isWaterVfx) {
        const foamRing = new THREE.Mesh(
          ringGeo.clone(),
          new THREE.MeshBasicMaterial({
            color: 0xc8fbff,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        foamRing.position.y = 0.14;
        g.add(foamRing);
        rings.push(foamRing);

        const waterDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.06, 16, 12),
          new THREE.MeshBasicMaterial({
            color: 0x2ec8ff,
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
          }),
        );
        waterDome.position.y = 0.45;
        g.add(waterDome);
        motes.push(waterDome);

        // Pressurized Water Blast splash droplets arcing outward
        for (let i = 0; i < 10; i++) {
          const drop = new THREE.Mesh(
            new THREE.SphereGeometry(0.15 + (i % 3) * 0.04, 8, 6),
            new THREE.MeshBasicMaterial({
              color: i % 3 === 0 ? 0xe8feff : i % 3 === 1 ? 0x5ee0ff : 0x1892e8,
              transparent: true,
              opacity: 0.94,
              depthWrite: false,
            }),
          );
          drop.userData = {
            isWaterDrop: true,
            angle: (i / 10) * Math.PI * 2 + (i % 2) * 0.18,
            speed: 2.2 + (i % 3) * 0.85,
            peak: 1.65 + (i % 3) * 0.65,
          };
          g.add(drop);
          motes.push(drop);
        }
      } else {
        if (isBlackBlast) {
          const goldRing = new THREE.Mesh(
            ringGeo.clone(),
            new THREE.MeshBasicMaterial({
              color: 0xd4a442,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          goldRing.position.y = 0.12;
          g.add(goldRing);
          rings.push(goldRing);
        }
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(1.04, 16, 12),
          new THREE.MeshBasicMaterial({
            color: isBlackBlast ? 0x121018 : 0xff9a44,
            transparent: true,
            opacity: isBlackBlast ? 0.78 : 0.65,
            depthWrite: false,
          }),
        );
        dome.position.y = 0.45;
        g.add(dome);
        motes.push(dome);
      }
    } else if (kind === 'lightning') {
      const innerRing = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: 0xe6f8ff,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      innerRing.position.y = 0.14;
      g.add(innerRing);
      rings.push(innerRing);

      // Sea-storm splash ring for Water Shaman vs scorching fire ring for others
      const emberRing = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: isWaterVfx ? 0x24baff : 0xffa84c,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      emberRing.position.y = 0.11;
      g.add(emberRing);
      rings.push(emberRing);

      if (isWaterVfx) {
        // Sea-squall rain spray bursting off the lightning strike
        for (let i = 0; i < 8; i++) {
          const drop = new THREE.Mesh(
            new THREE.SphereGeometry(0.14, 7, 6),
            new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? 0xdcfcff : 0x42d2ff,
              transparent: true,
              opacity: 0.92,
              depthWrite: false,
            }),
          );
          drop.userData = {
            isWaterDrop: true,
            angle: (i / 8) * Math.PI * 2,
            speed: 2.1 + (i % 3) * 0.65,
            peak: 1.7 + (i % 2) * 0.65,
          };
          g.add(drop);
          motes.push(drop);
        }
      }

      // Jagged sky-to-ground electric bolt built from glowing core + outer cyan-violet halo segments
      const segments = 10;
      const topY = 20.5;
      let prevX = 0;
      let prevY = 0.05;
      let prevZ = 0;
      for (let sIdx = 1; sIdx <= segments; sIdx++) {
        const frac = sIdx / segments;
        const nextY = frac * topY;
        const jitter = sIdx === segments ? 0 : 0.85 * (1 - Math.abs(frac - 0.5));
        const nextX = (Math.random() - 0.5) * 2 * jitter;
        const nextZ = (Math.random() - 0.5) * 2 * jitter;

        const pA = new THREE.Vector3(prevX, prevY, prevZ);
        const pB = new THREE.Vector3(nextX, nextY, nextZ);
        const segVec = pB.clone().sub(pA);
        const segLen = segVec.length();
        const segDir = segVec.clone().normalize();
        const segMid = pA.clone().addScaledVector(segVec, 0.5);

        const boltSeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.15, segLen, 6),
          new THREE.MeshBasicMaterial({
            color: sIdx % 2 === 0 ? 0xffffff : 0xcaf3ff,
            transparent: true,
            opacity: 0.99,
            depthWrite: false,
          }),
        );
        boltSeg.position.copy(segMid);
        boltSeg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), segDir);
        boltSeg.userData.isBolt = true;
        g.add(boltSeg);
        motes.push(boltSeg);

        const haloSeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.34, segLen, 6),
          new THREE.MeshBasicMaterial({
            color: 0x5cc8ff,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          }),
        );
        haloSeg.position.copy(segMid);
        haloSeg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), segDir);
        haloSeg.userData.isBolt = true;
        g.add(haloSeg);
        motes.push(haloSeg);

        // Secondary forked branches near mid-bolt
        if (sIdx === 3 || sIdx === 5 || sIdx === 7) {
          const forkEnd = new THREE.Vector3(
            nextX + (sIdx % 2 === 1 ? 1.65 : -1.55),
            nextY - 2.6,
            nextZ + (sIdx === 5 ? -1.2 : 1.15),
          );
          const fVec = forkEnd.clone().sub(pB);
          const forkMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.085, fVec.length(), 5),
            new THREE.MeshBasicMaterial({
              color: 0x8be2ff,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
            }),
          );
          forkMesh.position.copy(pB).addScaledVector(fVec, 0.5);
          forkMesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            fVec.clone().normalize(),
          );
          forkMesh.userData.isBolt = true;
          g.add(forkMesh);
          motes.push(forkMesh);
        }

        prevX = nextX;
        prevY = nextY;
        prevZ = nextZ;
      }

      // Ground electric impact flash orb
      const impactFlash = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 14, 10),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        }),
      );
      impactFlash.position.y = 0.52;
      impactFlash.userData.isFlash = true;
      g.add(impactFlash);
      motes.push(impactFlash);
    } else if (kind === 'lightning_bounce') {
      // Magical Shield deflection flash + arcing jagged bolt from shield to random landing spot
      const shieldFlash = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 16, 12),
        new THREE.MeshBasicMaterial({
          color: 0xaef8ff,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      shieldFlash.position.y = 1.05;
      shieldFlash.userData.isFlash = true;
      g.add(shieldFlash);
      motes.push(shieldFlash);

      if (bounceToPos) {
        const localEnd = new THREE.Vector3(
          bounceToPos.x - pos.x,
          bounceToPos.y - pos.y + 0.35,
          bounceToPos.z - pos.z,
        );
        const arcSegs = 7;
        let prev = new THREE.Vector3(0, 1.15, 0);
        for (let sIdx = 1; sIdx <= arcSegs; sIdx++) {
          const frac = sIdx / arcSegs;
          const archY = Math.sin(frac * Math.PI) * 2.4;
          const jitter = sIdx === arcSegs ? 0 : 0.48;
          const next = new THREE.Vector3(
            localEnd.x * frac + (Math.random() - 0.5) * jitter,
            THREE.MathUtils.lerp(1.15, localEnd.y, frac) +
              archY +
              (Math.random() - 0.5) * jitter * 0.5,
            localEnd.z * frac + (Math.random() - 0.5) * jitter,
          );
          const segVec = next.clone().sub(prev);
          const segLen = Math.max(0.05, segVec.length());
          const segMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, segLen, 5),
            new THREE.MeshBasicMaterial({
              color: sIdx % 2 === 0 ? 0xffffff : 0x7ef0ff,
              transparent: true,
              opacity: 0.96,
              depthWrite: false,
            }),
          );
          segMesh.position.copy(prev).addScaledVector(segVec, 0.5);
          segMesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            segVec.clone().normalize(),
          );
          segMesh.userData.isBolt = true;
          g.add(segMesh);
          motes.push(segMesh);
          prev = next;
        }
      }
    } else if (kind === 'landbridge') {
      // Foaming ocean-surge upheaval for Water Shaman vs emerald-gold earthen upheaval for others
      const innerRing = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: isWaterVfx ? 0xc8fbff : 0xa6ffbf,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      innerRing.position.y = 0.16;
      g.add(innerRing);
      rings.push(innerRing);

      for (let i = 0; i < (isWaterVfx ? 10 : 8); i++) {
        const ang = (i / (isWaterVfx ? 10 : 8)) * Math.PI * 2 + Math.random() * 0.35;
        const clod = new THREE.Mesh(
          isWaterVfx
            ? new THREE.SphereGeometry(0.17 + (i % 3) * 0.05, 8, 6)
            : new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.06, 0),
          new THREE.MeshBasicMaterial({
            color: isWaterVfx
              ? i % 3 === 0
                ? 0xe8feff
                : i % 3 === 1
                  ? 0x4cd6ff
                  : 0x1686d8
              : i % 3 === 0
                ? 0x66f09e
                : i % 3 === 1
                  ? 0xc29e68
                  : 0x7b8a64,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
          }),
        );
        clod.userData = {
          angle: ang,
          speed: 1.0 + Math.random() * 1.4,
          peak: 1.3 + Math.random() * 1.35,
        };
        g.add(clod);
        motes.push(clod);
      }
    } else if (kind === 'earthquake') {
      // Ground-hugging shockwave & erupting geyser spray (Water Shaman) or earth boulders (others)
      const outerShock = new THREE.Mesh(
        ringGeo.clone(),
        new THREE.MeshBasicMaterial({
          color: isWaterVfx ? 0xb8f6ff : 0xd9a86c,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      outerShock.position.set(pos.x, eqGroundY + 0.06, pos.z);
      outerShock.userData.groundHug = true;
      g.add(outerShock);
      rings.push(outerShock);

      // 14 erupting water geyser plumes (Water Shaman) or shattered earth boulders
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
        const alongBias =
          eqOrientation === 'horizontal'
            ? (Math.random() - 0.5) * 6.5
            : (Math.random() - 0.5) * 2.2;
        const acrossBias =
          eqOrientation === 'horizontal'
            ? (Math.random() - 0.5) * 2.2
            : (Math.random() - 0.5) * 6.5;
        const bx = pos.x + alongBias;
        const bz = pos.z + acrossBias;
        const bSample = terrain.sampleHeight(bx, bz);
        const by = bSample ? bSample.y : eqGroundY;
        const boulder = new THREE.Mesh(
          isWaterVfx
            ? new THREE.SphereGeometry(0.22 + (i % 3) * 0.08, 8, 6)
            : new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.1, 0),
          new THREE.MeshBasicMaterial({
            color: isWaterVfx
              ? i % 3 === 0
                ? 0xdcfcff
                : i % 3 === 1
                  ? 0x3acbff
                  : 0x0e74c8
              : i % 3 === 0
                ? 0x6f5a46
                : i % 3 === 1
                  ? 0x3f332c
                  : 0xb8844c,
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
          }),
        );
        boulder.position.set(bx, by + 0.1, bz);
        boulder.userData = {
          isBoulder: true,
          originX: bx,
          originY: by,
          originZ: bz,
          angle: ang,
          speed: 2.0 + Math.random() * 4.2,
          peak: 1.8 + Math.random() * 2.4,
        };
        g.add(boulder);
        motes.push(boulder);
      }
    }

    worldGroup.add(g);
    activeVfx.push({
      group: g,
      age: 0,
      duration:
        kind === 'convert'
          ? 1.45
          : kind === 'earthquake'
            ? 1.55
            : kind === 'lightning'
              ? 0.68
              : kind === 'lightning_bounce'
                ? 0.45
                : kind === 'landbridge'
                  ? 0.95
                  : kind === 'water_splash'
                    ? 0.95
                    : kind === 'fall_impact'
                      ? 0.5
                      : 0.85,
      kind,
      rings,
      motes,
      sprites,
      convertOriginX: convertZone ? pos.x : undefined,
      convertOriginZ: convertZone ? pos.z : undefined,
      convertRadius: convertZone?.radius,
      onConvertWildman: convertZone?.onConvertWildman,
      isWaterThemed: isWaterVfx,
    });
  };

  const disposeLightningStrike = (strike: ActiveLightningStrike) => {
    worldGroup.remove(strike.telegraphGroup);
    strike.telegraphGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
      }
    });
  };

  const queueLightningStrike = (
    owner: 'player' | 'enemy',
    originPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    delaySeconds: number,
    bounceDepth: number,
    hooks: SpellCastHooks,
    casterTeam: AllTeamId = owner === 'player' ? 1 : 2,
  ) => {
    const lockedPos = targetPos.clone();
    const s = terrain.sampleHeight(lockedPos.x, lockedPos.z);
    if (s) lockedPos.y = s.y;

    const tg = new THREE.Group();
    tg.position.set(lockedPos.x, lockedPos.y + 0.12, lockedPos.z);

    const outerGeo = new THREE.RingGeometry(1.18, 1.45, 28);
    outerGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: 0x74d8ff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    tg.add(outerRing);

    const innerGeo = new THREE.RingGeometry(0.28, 0.52, 24);
    innerGeo.rotateX(-Math.PI / 2);
    const innerRing = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe6f9ff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    innerRing.position.y = 0.03;
    tg.add(innerRing);

    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffffff : 0x74d8ff,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        }),
      );
      spark.userData.angle = (i / 4) * Math.PI * 2;
      tg.add(spark);
      sparks.push(spark);
    }

    worldGroup.add(tg);
    activeLightningStrikes.push({
      owner,
      casterTeam,
      originPos: originPos.clone(),
      targetPos: lockedPos,
      timer: Math.max(0.08, delaySeconds),
      totalDelay: Math.max(0.08, delaySeconds),
      bounceDepth,
      telegraphGroup: tg,
      outerRing,
      innerRing,
      sparks,
      hooks,
    });
  };

  const spawnWaterSplash = (x: number, y: number, z: number) => {
    spawnSpellVfx('water_splash', new THREE.Vector3(x, y, z));
  };

  const disposeFireball = (fb: ActiveFireball) => {
    worldGroup.remove(fb.group);
    const sharedModelNodes = new Set<THREE.Object3D>();
    fb.visual?.group.traverse((node) => sharedModelNodes.add(node));
    fb.group.traverse((node) => {
      if (node instanceof THREE.Mesh && !sharedModelNodes.has(node)) {
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
      }
    });
    fb.blastRockGeometry?.dispose();
    fb.blastRockMaterial?.dispose();
    fb.blastHaloMaterial?.dispose();
    fb.blastFlameGeometry?.dispose();
    for (const particle of fb.blastFlameParticles ?? []) {
      (particle.mesh.material as THREE.Material).dispose();
    }
    for (const puff of fb.convertSmokePuffs ?? []) {
      puff.material.dispose();
    }
    fb.convertSmokeTexture?.dispose();
  };

  const launchBlastFireball = (
    owner: 'player' | 'enemy',
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    effectRadius: number,
    homingTarget: BlastHomingTarget | { kind: 'general' } | null,
    onBlastArea?: (x: number, z: number, radius: number) => void,
    spellKind:
      | 'blast'
      | 'convert'
      | 'firewarrior_blast'
      | 'landbridge'
      | 'earthquake' = 'blast',
    onConvertWildman?: (x: number, z: number) => void,
    casterTeam: AllTeamId = owner === 'player' ? 1 : 2,
    hooks?: SpellCastHooks,
    eqOrient?: EarthquakeOrientation,
    dummyNoDamage = false,
    inTower = false,
  ) => {
    const startPos = new THREE.Vector3(
      casterPos.x,
      casterPos.y + 1.15,
      casterPos.z,
    );

    const g = new THREE.Group();
    const isEnemyCast = owner === 'enemy';
    const isSunlightCast = isEnemyCast && casterTeam === 3;
    const isGreenCast = isEnemyCast && casterTeam === 4;
    const isConvert = spellKind === 'convert';
    const isLandbridge = spellKind === 'landbridge';
    const isEarthquake = spellKind === 'earthquake';
    const isFirewarriorBlast = spellKind === 'firewarrior_blast';
    const isLokiArcherShot =
      isFirewarriorBlast &&
      (casterTeam === 4 ||
        (casterTeam === 1 && playerGeneralVariant === 'green_wizard'));
    const isWaterSpell = !isFirewarriorBlast && isTeamWaterShaman(casterTeam);
    const isWaterBlast = spellKind === 'blast' && isWaterSpell;
    const isBlackFireball =
      !isConvert &&
      !isLandbridge &&
      !isEarthquake &&
      !isFirewarriorBlast &&
      !isEnemyCast &&
      !isWaterBlast;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(
        isFirewarriorBlast
          ? 0.25
          : spellKind === 'blast'
            ? isBlackFireball || isWaterBlast
              ? 0.42
              : 0.38
            : 0.3,
        12,
        10,
      ),
      new THREE.MeshBasicMaterial({
        color: isFirewarriorBlast
          ? 0xfff0a8
          : isConvert
            ? 0xe8fbff
            : isLandbridge
              ? isWaterSpell
                ? 0xdcfcff
                : 0xdcffea
              : isEarthquake
                ? isWaterSpell
                  ? 0xd6fcff
                  : 0xfff0b8
                : isWaterBlast
                  ? 0xe8feff
                  : isGreenCast
                    ? 0xd2ffe6
                    : isSunlightCast
                      ? 0xfff7c2
                      : isEnemyCast
                        ? 0xffd0e0
                        : 0x08080c,
      }),
    );
    g.add(core);

    const outer = new THREE.Mesh(
      new THREE.SphereGeometry(
        isFirewarriorBlast
          ? 0.42
          : spellKind === 'blast'
            ? isBlackFireball || isWaterBlast
              ? 0.66
              : 0.62
            : 0.5,
        12,
        10,
      ),
      new THREE.MeshBasicMaterial({
        color: isFirewarriorBlast
          ? 0xff6f1c
          : isConvert
            ? isWaterSpell
              ? 0x22c0ff
              : 0x38cfff
            : isLandbridge
              ? isWaterSpell
                ? 0x24baff
                : 0x4ae08a
              : isEarthquake
                ? isWaterSpell
                  ? 0x1aa8ff
                  : 0xff5a26
                : isWaterBlast
                  ? 0x24beff
                  : isGreenCast
                    ? 0x2ecc71
                    : isSunlightCast
                      ? 0xffc83d
                      : isEnemyCast
                        ? 0xe62958
                        : 0x1d1a26,
        transparent: true,
        opacity: isBlackFireball || isWaterBlast ? 0.76 : 0.82,
        depthWrite: false,
      }),
    );
    g.add(outer);

    const groundGlowGeo = new THREE.CircleGeometry(
      isFirewarriorBlast ? 0.54 : 0.68,
      18,
    );
    groundGlowGeo.rotateX(-Math.PI / 2);
    const groundGlow = new THREE.Mesh(
      groundGlowGeo,
      new THREE.MeshBasicMaterial({
        color: isFirewarriorBlast
          ? 0xff8c2b
          : isConvert
            ? 0x52d6ff
            : isLandbridge
              ? isWaterSpell
                ? 0x38ccff
                : 0x52e08a
              : isEarthquake
                ? isWaterSpell
                  ? 0x28bfff
                  : 0xff6a2b
                : isWaterBlast
                  ? 0x3ad2ff
                  : isGreenCast
                    ? 0x4ef289
                    : isSunlightCast
                      ? 0xffd23f
                      : isEnemyCast
                        ? 0xff3d6e
                        : 0x121018,
        transparent: true,
        opacity: isBlackFireball ? 0.52 : 0.46,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    g.add(groundGlow);

    const visual =
      spellKind === 'blast' && (isBlackFireball || isWaterBlast)
        ? createFireball3DModel(isWaterBlast ? 0.48 : 0.52, isWaterBlast ? 'water' : 'fire')
        : undefined;
    const convertSmokeTexture = isConvert
      ? createSpellAuraSmokeTexture()
      : undefined;
    const convertSmokePuffs: ConvertSmokePuff[] = [];
    if (convertSmokeTexture) {
      for (let p = 0; p < 6; p++) {
        const material = new THREE.SpriteMaterial({
          map: convertSmokeTexture,
          color: isWaterSpell
            ? p % 2 === 0
              ? 0x8ef4ff
              : 0x32bfff
            : 0x9288b8,
          transparent: true,
          opacity: isWaterSpell ? 0.42 : 0.32,
          depthWrite: false,
          blending: isWaterSpell ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
        const sprite = new THREE.Sprite(material);
        const baseScale = 1.0 + (p % 3) * 0.18;
        sprite.position.copy(startPos);
        sprite.scale.set(baseScale, baseScale, 1);
        g.add(sprite);
        convertSmokePuffs.push({ sprite, material, baseScale });
      }
    }
    let blastRockGeometry: THREE.BufferGeometry | undefined;
    let blastRockMaterial: THREE.Material | undefined;
    let blastHaloMaterial: THREE.SpriteMaterial | undefined;
    let blastFlameGeometry: THREE.BufferGeometry | undefined;
    const blastFlameParticles: BlastFlameParticle[] = [];
    if (visual) {
      g.add(visual.group);
      visual.group.position.copy(startPos);
      // Keep the projectile plume horizontal to the ground plane; the
      // vertical terrain offset should not tip the model upright.
      visual.group.rotation.y = Math.atan2(
        targetPos.x - startPos.x,
        targetPos.z - startPos.z,
      );
      if (isWaterBlast) {
        // Pressurized Water Blast: glossy crystalline aqua hydro-orb + swirling seafoam jets
        blastRockGeometry = new THREE.IcosahedronGeometry(0.86, 2);
        blastRockMaterial = new THREE.MeshStandardMaterial({
          color: 0x2ec8ff,
          emissive: 0x0e7be0,
          emissiveIntensity: 0.72,
          roughness: 0.14,
          metalness: 0.08,
          transparent: true,
          opacity: 0.9,
        });
        visual.coreMesh.geometry = blastRockGeometry;
        visual.coreMesh.material = blastRockMaterial;
        visual.coreMesh.position.set(0, 0, 0.1);
        blastHaloMaterial = (visual.haloSprite.material as THREE.SpriteMaterial).clone();
        blastHaloMaterial.color.setHex(0x6eeaff);
        blastHaloMaterial.opacity = 0.78;
        visual.haloSprite.material = blastHaloMaterial;
        visual.haloSprite.visible = true;
        visual.crownGroup.visible = true;
        visual.tailGroup.visible = true;
        for (const shard of visual.shards) shard.mesh.visible = true;

        // Trailing water spray droplets whipping behind the hydro-orb
        blastFlameGeometry = new THREE.SphereGeometry(0.16, 7, 6);
        const waterColors = [0xe8feff, 0x7ef2ff, 0x2ec4ff, 0xc8fbff, 0x168be8, 0x5ae0ff, 0xa8f6ff];
        for (let p = 0; p < waterColors.length; p++) {
          const particle = new THREE.Mesh(
            blastFlameGeometry,
            new THREE.MeshBasicMaterial({
              color: waterColors[p],
              transparent: true,
              opacity: 0.85,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          const phase = (p / waterColors.length) * Math.PI * 2;
          const baseZ = -0.42 - (p % 4) * 0.24;
          particle.position.set(Math.cos(phase) * 0.22, Math.sin(phase) * 0.2, baseZ);
          particle.scale.setScalar(0.58 + (p % 3) * 0.18);
          visual.group.add(particle);
          blastFlameParticles.push({ mesh: particle, phase, baseZ });
        }
      } else {
        // Replace the bright core/crown with a rough charcoal rock for non-water black fireball
        blastRockGeometry = new THREE.DodecahedronGeometry(0.94, 0);
        const rockPositions = blastRockGeometry.getAttribute('position');
        for (let v = 0; v < rockPositions.count; v++) {
          const x = rockPositions.getX(v);
          const y = rockPositions.getY(v);
          const z = rockPositions.getZ(v);
          const roughness = 0.86 + (Math.sin(v * 12.9898) + 1) * 0.08;
          rockPositions.setXYZ(v, x * roughness, y * roughness, z * roughness);
        }
        blastRockGeometry.computeVertexNormals();
        blastRockMaterial = new THREE.MeshStandardMaterial({
          color: 0x393343,
          emissive: 0x32125f,
          emissiveIntensity: 0.58,
          roughness: 0.96,
          metalness: 0.04,
          flatShading: true,
        });
        visual.coreMesh.geometry = blastRockGeometry;
        visual.coreMesh.material = blastRockMaterial;
        visual.coreMesh.position.set(0, 0, 0.08);
        blastHaloMaterial = (visual.haloSprite.material as THREE.SpriteMaterial).clone();
        blastHaloMaterial.color.setHex(0x9c70ff);
        blastHaloMaterial.opacity = 0.68;
        visual.haloSprite.material = blastHaloMaterial;
        visual.haloSprite.visible = true;
        visual.crownGroup.visible = false;
        visual.tailGroup.visible = false;
        for (const shard of visual.shards) shard.mesh.visible = false;

        // Arcane flame tongues trail behind the rock like magical motes.
        blastFlameGeometry = new THREE.ConeGeometry(0.17, 0.52, 5, 1);
        blastFlameGeometry.rotateX(-Math.PI / 2);
        const flameColors = [0xc5a0ff, 0x8a55ff, 0x58dfff, 0xe0caff, 0x7440df, 0x83cfff, 0xb27cff];
        for (let p = 0; p < flameColors.length; p++) {
          const particle = new THREE.Mesh(
            blastFlameGeometry,
            new THREE.MeshBasicMaterial({
              color: flameColors[p],
              transparent: true,
              opacity: 0.8,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          const phase = (p / flameColors.length) * Math.PI * 2;
          const baseZ = -0.38 - (p % 4) * 0.22;
          particle.position.set(Math.cos(phase) * 0.16, Math.sin(phase) * 0.14, baseZ);
          particle.scale.setScalar(0.55 + (p % 3) * 0.16);
          visual.group.add(particle);
          blastFlameParticles.push({ mesh: particle, phase, baseZ });
        }
      }
      core.visible = false;
      outer.visible = false;
      groundGlow.visible = isWaterBlast;
    }

    let arrowGroup: THREE.Group | undefined;
    if (isLokiArcherShot) {
      arrowGroup = new THREE.Group();
      // Cedar arrow shaft aligned along +Z
      const shaftGeo = new THREE.CylinderGeometry(0.036, 0.032, 1.48, 6);
      shaftGeo.rotateX(Math.PI / 2);
      const shaftMat = new THREE.MeshStandardMaterial({
        color: 0x8b5a2b,
        roughness: 0.82,
        metalness: 0.05,
      });
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      arrowGroup.add(shaft);

      // Forged steel broadhead tip pointing along +Z
      const headGeo = new THREE.ConeGeometry(0.095, 0.34, 4);
      headGeo.rotateX(Math.PI / 2);
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xdbe5ec,
        emissive: 0x34d399,
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.72,
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.z = 0.86;
      arrowGroup.add(head);

      // Crossed emerald-and-white tail fletching vanes at -Z
      const vaneGeo = new THREE.BoxGeometry(0.24, 0.018, 0.32);
      const vaneMatA = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const vaneMatB = new THREE.MeshBasicMaterial({ color: 0xf0fdf4 });
      const vaneH = new THREE.Mesh(vaneGeo, vaneMatA);
      vaneH.position.z = -0.62;
      arrowGroup.add(vaneH);
      const vaneV = new THREE.Mesh(vaneGeo, vaneMatB);
      vaneV.rotation.z = Math.PI / 2;
      vaneV.position.z = -0.62;
      arrowGroup.add(vaneV);

      arrowGroup.position.copy(startPos);
      arrowGroup.lookAt(targetPos.x, targetPos.y + 0.9, targetPos.z);
      g.add(arrowGroup);

      core.visible = false;
      outer.visible = false;
      groundGlow.visible = false;
    }

    const trail: THREE.Mesh[] = [];
    const trailHistory: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const r = (isFirewarriorBlast ? 0.2 : 0.26) * (1 - i * 0.13);
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(r, 8, 6),
        new THREE.MeshBasicMaterial({
          color: isLokiArcherShot
            ? i < 2
              ? 0xa7f3d0
              : 0x34d399
            : isFirewarriorBlast
            ? i < 2
              ? 0xffc64b
              : 0xe64a19
            : isConvert
              ? i < 2
                ? 0x9cf3ff
                : 0x2688ff
              : isLandbridge
                ? isWaterSpell
                  ? i < 2
                    ? 0xc8fbff
                    : 0x22b0ff
                  : i < 2
                    ? 0xa4ffd0
                    : 0x2bbf6b
                : isEarthquake
                  ? isWaterSpell
                    ? i < 2
                      ? 0xc8fbff
                      : 0x1c96f2
                    : i < 2
                      ? 0xffc857
                      : 0xd94816
                  : isWaterBlast
                    ? i < 2
                      ? 0xd6fcff
                      : 0x22b4ff
                    : isGreenCast
                      ? i < 2
                        ? 0x6bffa8
                        : 0x148c44
                      : isSunlightCast
                        ? i < 2
                          ? 0xffe066
                          : 0xd98a0b
                        : isEnemyCast
                          ? i < 2
                            ? 0xff547c
                            : 0xaa1a42
                          : i < 2
                            ? 0x121018
                            : i < 4
                              ? 0x262230
                              : 0x473d34,
          transparent: true,
          opacity: isLokiArcherShot
            ? Math.max(0.08, 0.42 - i * 0.065)
            : (isBlackFireball || isWaterSpell ? 0.82 : 0.74) - i * 0.11,
          depthWrite: false,
        }),
      );
      if (isLokiArcherShot) ember.scale.setScalar(0.55);
      ember.position.copy(startPos);
      if (visual) ember.visible = false;
      if (isConvert && !isWaterSpell) ember.visible = false;
      g.add(ember);
      trail.push(ember);
      trailHistory.push(startPos.clone());
    }

    core.position.copy(startPos);
    outer.position.copy(startPos);
    groundGlow.userData.groundHug = true;
    const targetGroundS = terrain.sampleHeight(targetPos.x, targetPos.z);
    if (isEarthquake) {
      // Show subtle ground seismic tremor glow right where Earthquake will hit during cast wind-up
      groundGlow.position.set(
        targetPos.x,
        (targetGroundS ? targetGroundS.y : targetPos.y) + 0.06,
        targetPos.z,
      );
      groundGlow.scale.setScalar(1.4);
    } else {
      groundGlow.position.set(startPos.x, casterPos.y + 0.06, startPos.z);
    }

    worldGroup.add(g);
    const fireball: ActiveFireball = {
      spellKind,
      owner,
      casterTeam,
      group: g,
      visual,
      blastRockGeometry,
      blastRockMaterial,
      blastHaloMaterial,
      blastFlameGeometry,
      blastFlameParticles,
      convertSmokeTexture,
      convertSmokePuffs,
      core,
      outer,
      groundGlow,
      trail,
      trailHistory,
      casterOrigin: casterPos.clone(),
      currentPos: startPos.clone(),
      targetPos: new THREE.Vector3(
        targetPos.x,
        targetGroundS ? targetGroundS.y : targetPos.y,
        targetPos.z,
      ),
      homingTarget,
      age: 0,
      maxLifetime: 4.5,
      effectRadius,
      onBlastArea,
      onConvertWildman,
      hooks,
      earthquakeOrientation: eqOrient,
      dummyNoDamage,
      inTower,
      castDelay: isEarthquake ? 0.34 : 0,
      isWaterThemed: isWaterSpell,
      arrowGroup,
      isArcherArrow: isLokiArcherShot,
    };
    activeFireballs.push(fireball);
    return fireball;
  };

  const launchFirewarriorBlast = (
    casterTeam: AllTeamId,
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    dummyNoDamage = false,
    inTower = false,
  ) => {
    launchBlastFireball(
      casterTeam === 1 ? 'player' : 'enemy',
      origin,
      targetPos,
      FIREWARRIOR_BLAST_AOE_RADIUS,
      null,
      undefined,
      'firewarrior_blast',
      undefined,
      casterTeam,
      undefined,
      undefined,
      dummyNoDamage,
      inTower,
    );
  };

  const pushEnemy = (
    enemyId: string,
    dirX: number,
    dirZ: number,
    pushForce: number,
  ) => {
    const enemy = enemies.get(enemyId);
    if (!enemy || !enemy.alive || enemy.airborne.active) return;
    const len = Math.max(0.001, Math.hypot(dirX, dirZ));
    const nx = enemy.root.position.x + (dirX / len) * pushForce;
    const nz = enemy.root.position.z + (dirZ / len) * pushForce;
    const s = terrain.sampleHeight(nx, nz);
    const seaWord = terrain.getLevelMap().seaLevelWord;
    if (!s || s.word <= seaWord + 2) {
      // Shoved straight into water -> splash & drown!
      const waterY = terrain.getLevelMap().waterY;
      enemy.root.position.set(nx, waterY, nz);
      spawnWaterSplash(nx, waterY, nz);
      damageEnemy(enemy.id, 999, 1);
      return;
    }
    enemy.root.position.set(nx, s.y, nz);
    enemy.aiWaypoints = [];
  };

  // =========================================================================
  // 6. CORE INTERACTION API
  // =========================================================================
  const syncEarthquakeCursorOrientation = () => {
    eqCursorGroup.rotation.y =
      earthquakeOrientation === 'horizontal' ? 0 : Math.PI / 2;
  };

  const getSpellCursorColor = (spellId: SpellId): number =>
    spellId === 'swarm' ? SWARM_CURSOR_COLOR : SPELL_BY_ID[spellId].colorHex;

  const toggleEarthquakeOrientation = (): EarthquakeOrientation => {
    earthquakeOrientation =
      earthquakeOrientation === 'horizontal' ? 'vertical' : 'horizontal';
    syncEarthquakeCursorOrientation();
    return earthquakeOrientation;
  };

  const selectSpell = (spellId: SpellId | null): boolean => {
    if (spellId === null) {
      activeSpell = null;
      spellCursorGroup.visible = false;
      eqCursorGroup.visible = false;
      eqCursorIconSprite.visible = false;
      return true;
    }
    if (status !== 'alive' || gameOver) {
      return false;
    }
    activeSpell = activeSpell === spellId ? null : spellId;
    if (activeSpell) {
      const def = SPELL_BY_ID[activeSpell];
      auraDiscMat.color.setHex(0x08080c);
      auraOuterMat.color.setHex(0x08080c);
      auraInnerMat.color.setHex(0x08080c);
      auraMoteMat.color.setHex(0x08080c);
      cursorRingMat.color.setHex(getSpellCursorColor(activeSpell));
      cursorRing.scale.setScalar(def.effectRadius * 0.42);
      cursorRing.visible = activeSpell !== 'earthquake';
      eqCursorGroup.visible = activeSpell === 'earthquake';
      eqCursorIconSprite.visible = activeSpell === 'earthquake';
      syncEarthquakeCursorOrientation();
      setSpellAuraVisible(true);
    } else {
      setSpellAuraVisible(false);
      spellCursorGroup.visible = false;
      eqCursorGroup.visible = false;
      eqCursorIconSprite.visible = false;
    }
    return true;
  };

  const getEffectiveSpellRange = (spellId: SpellId): number => {
    const baseRange = SPELL_BY_ID[spellId].range;
    const towerBonus =
      garrisonedTowerId !== null && garrisonedBuildingKind === 'guard_tower'
        ? GENERAL_TOWER_SPELL_RANGE_BONUS
        : 0;
    return baseRange + towerBonus;
  };

  const exitGuardTower = (
    doorPosOverride?: THREE.Vector3,
    silent = false,
  ): boolean => {
    if (!garrisonedTowerId) return false;
    const prevId = garrisonedTowerId;
    const prevKind = garrisonedBuildingKind;
    garrisonedTowerId = null;
    garrisonedBuildingKind = null;
    pendingEnterTower = null;
    setPlayerGeneralVisualVisible(true);
    generalShadow.visible = true;
    generalHitMesh.position.y = 1.25;
    const exitSpot = doorPosOverride ?? garrisonedTowerDoorPos;
    const s = terrain.sampleHeight(exitSpot.x, exitSpot.z);
    generalRoot.position.set(
      exitSpot.x,
      s ? s.y : exitSpot.y,
      exitSpot.z,
    );
    syncGeneralSample();
    lastExitGuardTowerCallback?.(prevId);
    if (!silent) {
      lastNoticeCallback?.(
        prevKind === 'hut'
          ? 'Water Shaman exited the Hut.'
          : 'Water Shaman exited the Guard Tower.',
      );
    }
    return true;
  };

  const commandEnterGuardTower = (tower: {
    id: string;
    kind?: 'guard_tower' | 'hut';
    position: THREE.Vector3;
    doorPosition: THREE.Vector3;
  }): boolean => {
    if (status !== 'alive' || gameOver) return false;
    if (garrisonedTowerId === tower.id) return true;
    if (garrisonedTowerId) {
      exitGuardTower(undefined, true);
    }
    pendingSpellOrder = null;
    pendingSpellRing.visible = false;
    pendingEnterTower = {
      id: tower.id,
      kind: tower.kind ?? 'guard_tower',
      position: tower.position.clone(),
      doorPosition: tower.doorPosition.clone(),
    };
    const path = terrain.buildPath(generalRoot.position, tower.doorPosition);
    if (path.length > 0) {
      waypoints = path;
      return true;
    }
    if (generalRoot.position.distanceTo(tower.doorPosition) <= 4.0) {
      waypoints = [tower.doorPosition.clone()];
      return true;
    }
    pendingEnterTower = null;
    return false;
  };

  const isPointWithinSpellRange = (
    spellId: SpellId,
    point: THREE.Vector3,
  ): boolean => {
    if (status !== 'alive') return false;
    const dist = Math.hypot(
      point.x - generalRoot.position.x,
      point.z - generalRoot.position.z,
    );
    return dist <= getEffectiveSpellRange(spellId) + 0.25;
  };

  const isPointInSpellRange = (point: THREE.Vector3): boolean => {
    if (!activeSpell || status !== 'alive') return false;
    return isPointWithinSpellRange(activeSpell, point);
  };

  const updateSpellCursor = (
    point: THREE.Vector3 | null,
    isHomingLock = false,
  ): boolean => {
    if (!activeSpell || !point || status !== 'alive') {
      spellCursorGroup.visible = false;
      return false;
    }
    const def = SPELL_BY_ID[activeSpell];
    const inRange = isPointInSpellRange(point);
    const s = terrain.sampleHeight(point.x, point.z);
    const waterSurfaceY = terrain.getLevelMap().waterY + 0.08;
    const cursorY =
      activeSpell === 'landbridge'
        ? Math.max(s ? s.y : point.y, waterSurfaceY)
        : s
          ? s.y
          : point.y;
    spellCursorGroup.visible = true;
    spellCursorGroup.position.set(point.x, cursorY, point.z);
    if (activeSpell === 'earthquake') {
      cursorRing.visible = false;
      eqCursorGroup.visible = true;
      eqCursorIconSprite.visible = true;
      syncEarthquakeCursorOrientation();
      eqCursorBarMat.color.setHex(inRange ? 0xffffff : 0xffc8c8);
      eqCursorBarMat.opacity = inRange ? 0.36 : 0.18;
      eqCursorIconMat.opacity = inRange ? 0.96 : 0.6;
    } else if (
      isHomingLock &&
      (activeSpell === 'blast' || activeSpell === 'convert')
    ) {
      cursorRing.visible = true;
      eqCursorGroup.visible = false;
      eqCursorIconSprite.visible = false;
      cursorRing.scale.setScalar(inRange ? 1.2 : 1.05);
      cursorRingMat.color.setHex(
        inRange
          ? activeSpell === 'convert'
            ? 0xaef6ff
            : 0xffe066
          : 0xef5b5b,
      );
      cursorRingMat.opacity = inRange ? 0.96 : 0.6;
    } else {
      cursorRing.visible = true;
      eqCursorGroup.visible = false;
      eqCursorIconSprite.visible = false;
      cursorRing.scale.setScalar(def.effectRadius * 0.42);
      cursorRingMat.color.setHex(inRange ? getSpellCursorColor(activeSpell) : 0xef5b5b);
      cursorRingMat.opacity = inRange
        ? activeSpell === 'swarm' ? 0.82 : 0.9
        : 0.55;
    }
    return inRange;
  };

  const commandMoveTo = (
    targetPoint: THREE.Vector3,
    keepPendingSpell = false,
  ): boolean => {
    if (status !== 'alive' || gameOver) return false;
    generalPatrolActive = false;
    generalPatrolAreas.length = 0;
    generalPatrolLoop.length = 0;
    if (!keepPendingSpell) {
      pendingSpellOrder = null;
      pendingSpellRing.visible = false;
      pendingEnterTower = null;
    }
    if (garrisonedTowerId) {
      exitGuardTower(undefined, true);
    }
    const path = terrain.buildPath(generalRoot.position, targetPoint);
    if (path.length === 0) return false;
    waypoints = path;
    return true;
  };

  const queueCirclePatrolArea = (
    center: THREE.Vector3,
  ): 'added' | 'full' | 'unreachable' => {
    if (status !== 'alive' || gameOver) return 'unreachable';
    if (generalPatrolAreas.length >= 6) return 'full';
    const circle: THREE.Vector3[] = [];
    const radius = 5.0;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const x = center.x + Math.cos(angle) * radius;
      const z = center.z + Math.sin(angle) * radius;
      const sample = terrain.sampleHeight(x, z);
      if (sample?.walkable) circle.push(new THREE.Vector3(x, sample.y, z));
    }
    if (circle.length < 4) return 'unreachable';
    if (!generalPatrolActive) {
      const initialIndex = circle.findIndex((point) =>
        terrain.buildPath(generalRoot.position, point).length > 0,
      );
      if (initialIndex < 0) return 'unreachable';
      generalPatrolLoop.push(...circle);
      generalPatrolCursor = initialIndex;
      waypoints = terrain.buildPath(generalRoot.position, circle[initialIndex]);
      generalPatrolActive = true;
    } else {
      generalPatrolLoop.push(...circle);
    }
    generalPatrolAreas.push(center.clone());
    return 'added';
  };

  const advanceGeneralPatrol = (): void => {
    if (!generalPatrolActive || generalPatrolLoop.length === 0) return;
    for (let i = 0; i < generalPatrolLoop.length; i += 1) {
      generalPatrolCursor = (generalPatrolCursor + 1) % generalPatrolLoop.length;
      const path = terrain.buildPath(
        generalRoot.position,
        generalPatrolLoop[generalPatrolCursor],
      );
      if (path.length > 0) {
        waypoints = path;
        return;
      }
    }
    generalPatrolActive = false;
    generalPatrolAreas.length = 0;
    generalPatrolLoop.length = 0;
  };

  const commandWalkTowardSpellTarget = (
    spellId: SpellId,
    targetPoint: THREE.Vector3,
  ): boolean => {
    if (status !== 'alive' || gameOver) return false;
    generalPatrolActive = false;
    generalPatrolAreas.length = 0;
    generalPatrolLoop.length = 0;
    pendingEnterTower = null;
    if (garrisonedTowerId) {
      exitGuardTower(undefined, true);
    }
    // Try direct path to the target point first
    const direct = terrain.buildPath(generalRoot.position, targetPoint);
    if (direct.length > 0) {
      waypoints = direct;
      return true;
    }
    // If targetPoint is on water/cliff, find a reachable walkable spot stepping back toward General within spell range
    const effRange = getEffectiveSpellRange(spellId);
    const toGenX = generalRoot.position.x - targetPoint.x;
    const toGenZ = generalRoot.position.z - targetPoint.z;
    const totalDist = Math.max(0.01, Math.hypot(toGenX, toGenZ));
    const ux = toGenX / totalDist;
    const uz = toGenZ / totalDist;
    const candidate = new THREE.Vector3();

    const stepDists = [
      Math.min(effRange * 0.55, totalDist * 0.5),
      Math.min(effRange * 0.82, totalDist * 0.7),
      Math.min(effRange * 0.95, totalDist * 0.85),
    ];
    for (const backDist of stepDists) {
      for (const angleOffset of [0, 0.35, -0.35, 0.75, -0.75]) {
        const cosA = Math.cos(angleOffset);
        const sinA = Math.sin(angleOffset);
        const rx = ux * cosA - uz * sinA;
        const rz = ux * sinA + uz * cosA;
        const cx = targetPoint.x + rx * backDist;
        const cz = targetPoint.z + rz * backDist;
        const s = terrain.sampleHeight(cx, cz);
        if (!s || !s.walkable) continue;
        candidate.set(cx, s.y, cz);
        const path = terrain.buildPath(generalRoot.position, candidate);
        if (path.length > 0) {
          waypoints = path;
          return true;
        }
      }
    }
    return false;
  };

  const damageElderTemple = (amount: number): boolean => {
    if (!armageddonConfig || elderTempleDestroyed || amount <= 0) return false;
    elderTempleHp = Math.max(0, elderTempleHp - amount);
    if (elderTempleHpFill) {
      const ratio = Math.max(0.01, elderTempleHp / Math.max(1, elderTempleMaxHp));
      elderTempleHpFill.scale.x = ratio;
      elderTempleHpFill.position.x = -(1 - ratio) * 2.0;
    }
    if (elderTempleHp <= 0) {
      elderTempleDestroyed = true;
      elderTempleGroup.visible = false;
      spawnSpellVfx('earthquake', elderTempleWorldPos);
      spawnSpellVfx('blast', elderTempleWorldPos);
      spawnIncantationLabel(
        'ELDER TEMPLE TOPPLED!',
        elderTempleWorldPos,
        '#ffd966',
        5.5,
      );
      lastPlayWaveHornCallback?.();
      lastNoticeCallback?.(
        'FIRE GIANT TEMPLE TOPPLED! The Fire Giant can no longer reincarnate â€” finish it off!',
      );
      if (!hasLiveTeamGeneral(2)) {
        endGameForTeam('team2', lastNoticeCallback ?? undefined);
      }
      return true;
    }
    return false;
  };

  const reflectEnemyFireball = (fb: ActiveFireball): boolean => {
    if (fb.owner !== 'enemy' || fb.parried) return false;
    if (
      fb.spellKind !== 'blast' &&
      fb.spellKind !== 'firewarrior_blast' &&
      fb.spellKind !== 'earthquake'
    ) {
      return false;
    }
    const origTeam = (fb.casterTeam ?? 2) as RivalTeamId;
    const origCasterPos = fb.casterOrigin.clone();
    // Try to lock onto the enemy General of the casting tribe (or fallback to caster origin)
    let targetEnemy: EnemyEntity | null = null;
    for (const e of enemies.values()) {
      if (e.alive && e.team === origTeam && e.isGeneral) {
        targetEnemy = e;
        break;
      }
    }
    if (!targetEnemy) {
      let bestD = 24;
      for (const e of enemies.values()) {
        if (!e.alive || e.team !== origTeam) continue;
        const d = e.root.position.distanceTo(origCasterPos);
        if (d < bestD) {
          bestD = d;
          targetEnemy = e;
        }
      }
    }

    fb.owner = 'player';
    fb.casterTeam = 1;
    fb.parried = true;
    fb.casterOrigin.copy(fb.currentPos);
    fb.age = 0;
    fb.maxLifetime = 3.2;
    fb.group.scale.multiplyScalar(1.25);
    if (targetEnemy) {
      fb.homingTarget = { kind: 'enemy', id: targetEnemy.id };
      fb.targetPos.copy(targetEnemy.root.position);
      fb.homingRange = 45;
    } else {
      fb.homingTarget = null;
      fb.targetPos.copy(origCasterPos);
    }

    parriesCount++;
    if (allocateSpellMana(SPELL_BY_ID.blast.manaCost) <= 0) {
      grantSpellCharge('blast');
    }
    spawnSpellVfx('blast_trick', fb.currentPos);
    spawnIncantationLabel(
      fb.spellKind === 'earthquake' ? 'QUAKE PARRIED!' : 'SPELL PARRIED!',
      fb.currentPos,
      '#ffe57f',
      2.2,
    );
    lastPlaySpellParryCallback?.();
    return true;
  };

  const reflectEnemyLightningAtIndex = (idx: number): boolean => {
    const strike = activeLightningStrikes[idx];
    if (!strike || strike.owner !== 'enemy') return false;
    const origTeam = (strike.casterTeam ?? 2) as RivalTeamId;
    const reflectFrom = strike.targetPos.clone();
    let reflectTarget = strike.originPos.clone();
    for (const e of enemies.values()) {
      if (e.alive && e.team === origTeam && e.isGeneral) {
        reflectTarget = e.root.position.clone();
        break;
      }
    }
    disposeLightningStrike(strike);
    activeLightningStrikes.splice(idx, 1);

    parriesCount++;
    if (allocateSpellMana(SPELL_BY_ID.blast.manaCost) <= 0) {
      grantSpellCharge('blast');
    }
    spawnSpellVfx('blast_trick', reflectFrom);
    spawnIncantationLabel('LIGHTNING PARRIED!', reflectFrom, '#7ef6ff', 2.6);
    lastPlaySpellParryCallback?.();

    queueLightningStrike(
      'player',
      reflectFrom,
      reflectTarget,
      0.22,
      0,
      {
        onConvertWildman: () => {},
      },
      1,
    );
    return true;
  };

  const parrySpellsNearPoint = (center: THREE.Vector3, radius: number): number => {
    let count = 0;
    for (const fb of activeFireballs) {
      if (fb.owner !== 'enemy' || fb.parried) continue;
      if (
        Math.hypot(fb.currentPos.x - center.x, fb.currentPos.z - center.z) <= radius
      ) {
        if (reflectEnemyFireball(fb)) count++;
      }
    }
    for (let i = activeLightningStrikes.length - 1; i >= 0; i--) {
      const st = activeLightningStrikes[i];
      if (st.owner !== 'enemy') continue;
      if (
        Math.hypot(st.targetPos.x - center.x, st.targetPos.z - center.z) <= radius
      ) {
        if (reflectEnemyLightningAtIndex(i)) count++;
      }
    }
    return count;
  };

  const triggerSpellParry = (): {
    triggered: boolean;
    parriedCount: number;
    onCooldown?: boolean;
    notice?: string;
  } => {
    if (status !== 'alive' || gameOver) {
      return { triggered: false, parriedCount: 0 };
    }
    if (parryCooldownTimer > 0) {
      return {
        triggered: false,
        parriedCount: 0,
        onCooldown: true,
        notice: `Spell Parry recharging (${parryCooldownTimer.toFixed(1)}s)...`,
      };
    }
    parryActiveTimer = PARRY_WINDOW_SECONDS;
    parryCooldownTimer = PARRY_COOLDOWN_SECONDS;
    parryDomeGroup.visible = true;
    const immediate = parrySpellsNearPoint(generalRoot.position, PARRY_RADIUS);
    if (immediate > 0) {
      return {
        triggered: true,
        parriedCount: immediate,
        notice: `PERFECT PARRY! Reflected ${immediate} incoming enemy spell${immediate > 1 ? 's' : ''} (+1 Blast charge)!`,
      };
    }
    spawnIncantationLabel('PARRY WARD!', generalRoot.position, '#ffe57f', 2.8);
    return {
      triggered: true,
      parriedCount: 0,
      notice: 'Arcane Parry Ward raised (0.55s deflect window)!',
    };
  };

  const applyCounterSculptImpact = (
    castPos: THREE.Vector3,
    radius: number,
    kind: 'trench' | 'bridge',
  ): { drowned: number; staggered: number } => {
    const seaWord = terrain.getLevelMap().seaLevelWord;
    const wY = terrain.getLevelMap().waterY;
    let drowned = 0;
    let staggered = 0;

    for (const enemy of Array.from(enemies.values())) {
      if (!enemy.alive || allyTeams[enemy.team]) continue;
      const d = Math.hypot(
        enemy.root.position.x - castPos.x,
        enemy.root.position.z - castPos.z,
      );
      if (d > radius + 0.8) continue;

      const s = terrain.sampleHeight(enemy.root.position.x, enemy.root.position.z);
      const nowOverWater = !s || s.word <= seaWord + 8;
      enemy.lastAttackerTeam = 1;

      if (nowOverWater) {
        drowned++;
        spawnWaterSplash(enemy.root.position.x, wY, enemy.root.position.z);
        if (!enemy.isGeneral) {
          // Enemy raiders plunge straight into the drowning trench or collapsed bridge!
          enemy.alive = false;
          if (selectedEnemyId === enemy.id) selectedEnemyId = null;
          if (hoveredEnemyId === enemy.id) hoveredEnemyId = null;
          disposeEnemyEntity(enemy);
          enemies.delete(enemy.id);
        } else {
          // Enemy Shaman / Elder Boss plunges into the sea!
          launchAirborne(
            enemy.airborne,
            enemy.root.position.y + 0.35,
            (enemy.root.position.x - castPos.x) * 0.25,
            (enemy.root.position.z - castPos.z) * 0.25,
            1.4,
            3.2,
            0,
            true,
          );
        }
      } else if (s) {
        // Stagger raiders caught on the newly carved trench slope
        staggered++;
        enemy.root.position.y = s.y;
        enemy.aiWaypoints = [];
        launchAirborne(
          enemy.airborne,
          s.y,
          castPos.x - enemy.root.position.x,
          castPos.z - enemy.root.position.z,
          4.2,
          5.8,
          0,
          true,
        );
      }
    }

    if (drowned > 0 || staggered > 0) {
      counterSculptCount += drowned + staggered;
      spawnIncantationLabel(
        kind === 'bridge' ? 'BRIDGE COLLAPSED!' : 'TRENCH DROP!',
        castPos,
        kind === 'bridge' ? '#ffd966' : '#7cb8ff',
        2.9,
      );
      lastPlayCounterSculptCallback?.();
    }
    return { drowned, staggered };
  };

  const executeSpellCast = (
    spellId: SpellId,
    targetPoint: THREE.Vector3,
    hooks: SpellCastHooks,
    homingTarget: BlastHomingTarget | null = null,
    castEqOrientation: EarthquakeOrientation = earthquakeOrientation,
  ) => {
    const def = SPELL_BY_ID[spellId];
    const castPos = targetPoint.clone();
    const s = terrain.sampleHeight(castPos.x, castPos.z);
    if (s) castPos.y = s.y;

    // Consume 1 ready spell charge and trigger the spell's short recast cooldown.
    spellCharges[spellId] = Math.max(0, spellCharges[spellId] - 1);
    spellCooldowns[spellId] = def.cooldown;

    // BLAST TRICK (Fall Damage Cancel): Casting ANY spell mid-air cancels incoming 700 fall damage!
    let blastTrickTriggered = false;
    if (
      generalAirborne.active &&
      generalAirborne.pendingFallDamage > 0 &&
      !generalAirborne.fallDamageCancelled
    ) {
      generalAirborne.fallDamageCancelled = true;
      blastTrickTriggered = true;
      spawnSpellVfx(
        'blast_trick',
        new THREE.Vector3(
          generalRoot.position.x,
          generalAirborne.worldY,
          generalRoot.position.z,
        ),
      );
      spawnIncantationLabel(
        'FALL CANCELLED!',
        new THREE.Vector3(
          generalRoot.position.x,
          generalAirborne.worldY,
          generalRoot.position.z,
        ),
        '#7ef6ff',
        2.5,
      );
      hooks.onPlayBlastTrick?.();
    }

    const castOriginY = generalAirborne.active
      ? generalAirborne.worldY
      : generalRoot.position.y +
        (garrisonedTowerId
          ? garrisonedBuildingKind === 'hut'
            ? 2.6
            : 4.3
          : 0);

    // Chant the spell incantation above the General (e.g. "Ta-ka!" for Blast)
    spawnIncantationLabel(
      `"${def.incantation}!"`,
      new THREE.Vector3(
        generalRoot.position.x,
        castOriginY,
        generalRoot.position.z,
      ),
      def.accentColor,
      blastTrickTriggered ? 3.5 : garrisonedTowerId ? 2.1 : 2.9,
    );

    // Face toward cast location & play cast animation (same fast timing for Convert & Blast)
    const dx = castPos.x - generalRoot.position.x;
    const dz = castPos.z - generalRoot.position.z;
    setGeneralFacingToward(dx, dz);
    castAnimTimer = 0.85;
    blastArcaneCastTimer = spellId === 'blast' ? 0.85 : 0;
    if (spellId === 'blast' || spellId === 'lightning') {
      generalCombatHpTimer = 2.4;
    }

    let notice = `Water Shaman chanted "${def.incantation}!"`;

    const launchOrigin = new THREE.Vector3(
      generalRoot.position.x,
      castOriginY,
      generalRoot.position.z,
    );

    if (spellId === 'convert') {
      const fireball = launchBlastFireball(
        'player',
        launchOrigin,
        castPos,
        def.effectRadius,
        homingTarget,
        undefined,
        'convert',
        hooks.onConvertWildman,
      );
      if (homingTarget) {
        fireball.homingRange = getEffectiveSpellRange(spellId);
      }
      notice = homingTarget
        ? `"Tsunama!" Convert orb locked onto Wildman!`
        : `"Tsunama!" Convert orb launched!`;
    } else if (spellId === 'blast') {
      // Active Spell Counter-Parry: casting Blast into incoming spells deflects them back!
      const parriedNearSelf = parrySpellsNearPoint(generalRoot.position, 6.8);
      const parriedNearTarget = parrySpellsNearPoint(castPos, 4.5);
      const totalParried = parriedNearSelf + parriedNearTarget;

      const fireball = launchBlastFireball(
        'player',
        launchOrigin,
        castPos,
        def.effectRadius,
        homingTarget,
        hooks.onBlastArea,
        'blast',
      );
      if (homingTarget) {
        fireball.homingRange = getEffectiveSpellRange(spellId);
      }
      notice =
        totalParried > 0
          ? `BLAST PARRY! Reflected ${totalParried} hostile spell${totalParried > 1 ? 's' : ''} back at the caster!`
          : homingTarget
            ? `"Ta-ka!" Homing Blast locked onto target!`
            : `"Ta-ka!" Splash Blast launched!`;
    } else if (spellId === 'lightning') {
      // Active Lightning Counter-Parry: intercept incoming enemy Lightning telegraphs or projectiles!
      const parriedNearSelf = parrySpellsNearPoint(generalRoot.position, 7.2);
      const parriedNearTarget = parrySpellsNearPoint(castPos, 6.2);
      const totalParried = parriedNearSelf + parriedNearTarget;

      // Classic Lightning strikes instantly at the clicked point.
      const strikeDelay = 0.05;
      queueLightningStrike(
        'player',
        launchOrigin,
        castPos,
        strikeDelay,
        0,
        hooks,
      );
      notice =
        totalParried > 0
          ? `LIGHTNING PARRY! Reflected ${totalParried} hostile spell${totalParried > 1 ? 's' : ''} and called down sky fire!`
          : `"Shoka!" Lightning called down (${strikeDelay.toFixed(2)}s strike delay)!`;
    } else if (spellId === 'landbridge') {
      launchBlastFireball(
        'player',
        launchOrigin,
        castPos,
        def.effectRadius,
        null,
        undefined,
        'landbridge',
        undefined,
        1,
        hooks,
      );
      notice = `"Tuscatsi!" Landbridge surging toward target!`;
    } else if (spellId === 'ghost_army') {
      spawnSpellVfx('convert', castPos);
      const spawnedMsg = hooks.onSpawnGhostArmy?.(castPos.x, castPos.z);
      notice =
        spawnedMsg ||
        `"Tusa!" Ghost Army summoned â€” 6 spectral Braves materialize!`;
    } else if (spellId === 'tornado') {
      spawnTornadoCyclone(castPos, dx, dz, 1, hooks);
      notice = `"Joo-wai!" Roaming Tornado unleashed â€” sweeping up structures along its path!`;
    } else if (spellId === 'swarm') {
      spawnSpellVfx('convert', castPos);
      spawnSwarmCloud(castPos, def.effectRadius, 1, hooks);
      notice = `"Vunaga!" Swarm unleashed â€” flushing enemies out of Huts and scattering defenders!`;
    } else if (spellId === 'erode') {
      // Check Earthquake + Erode combo: casting Erode onto recently fractured high ground compounds erosion!
      let comboMult = 1.0;
      for (const hz of activeEarthquakeHazards) {
        if (
          Math.hypot(castPos.x - hz.center.x, castPos.z - hz.center.z) <=
          hz.lavaRadius + def.effectRadius * 0.75
        ) {
          comboMult = 1.48;
          break;
        }
      }
      if (comboMult === 1.0) {
        for (const rz of recentEarthquakeZones) {
          if (
            matchElapsed <= rz.expiresAt &&
            Math.hypot(castPos.x - rz.x, castPos.z - rz.z) <=
              rz.radius + def.effectRadius * 0.75
          ) {
            comboMult = 1.45;
            break;
          }
        }
      }

      spawnErodeHazard(castPos, def.effectRadius, 1, hooks, comboMult);
      spawnSpellVfx('water_splash', castPos);
      if (comboMult > 1.05) {
        spawnIncantationLabel(
          'SEISMIC EROSION COMBO!',
          castPos,
          '#ffb86b',
          3.1,
        );
      }
      notice =
        comboMult > 1.05
          ? `"Kwa-sa!" Earthquake + Erode combo! Fractured ground is crumbling rapidly over 5s!`
          : `"Kwa-sa!" Erode weathering the land unevenly over 5s â€” foundations cracking and sinking!`;
    } else if (spellId === 'flatten') {
      const flatRes = terrain.castFlatten(castPos.x, castPos.z, def.effectRadius);
      spawnSpellVfx(flatRes.bridgeCollapsed ? 'water_splash' : 'landbridge', castPos);
      syncGeneralSample();
      hooks.onLandbridgeComplete?.();
      if (flatRes.modified) {
        const popped = hooks.onErodePulse?.(castPos.x, castPos.z, def.effectRadius, 4);
        if (popped && popped.poppedPositions.length > 0) {
          for (const bp of popped.poppedPositions) {
            spawnSpellVfx('landbridge', new THREE.Vector3(bp.x, bp.y, bp.z));
          }
        }
      }
      const sculptHit = flatRes.bridgeCollapsed
        ? applyCounterSculptImpact(castPos, def.effectRadius, 'bridge')
        : { drowned: 0, staggered: 0 };
      notice = flatRes.bridgeCollapsed
        ? sculptHit.drowned > 0
          ? `BRIDGE COLLAPSED! Flattened causeway dropped ${sculptHit.drowned} foe${sculptHit.drowned > 1 ? 's' : ''} straight into the sea!`
          : `"Panheathu!" Narrow landbridge collapsed into the sea!`
        : flatRes.raisedShore
          ? `"Panheathu!" Shoreline raised and flattened into buildable ground!`
          : flatRes.modified
            ? `"Panheathu!" Terrain flattened into buildable ground!`
            : `"Panheathu!" Ground is already flat (or cast on a bridge/shoreline).`;
    } else if (spellId === 'firestorm') {
      spawnSpellVfx('blast', castPos);
      activeFirestormBarrages.push({
        center: castPos.clone(),
        radius: def.effectRadius,
        age: 0,
        duration: 6.0,
        nextMeteorAt: 0.05,
        casterTeam: 1,
        hooks,
      });
      if (
        armageddonConfig &&
        !elderTempleDestroyed &&
        Math.hypot(
          castPos.x - elderTempleWorldPos.x,
          castPos.z - elderTempleWorldPos.z,
        ) <= def.effectRadius + 4.5
      ) {
        damageElderTemple(38);
      }
      notice = `"Firo!" Blazing Firestorm meteor barrage raining from the sky!`;
    } else if (spellId === 'volcano') {
      spawnSpellVfx('earthquake', castPos);
      spawnVolcanoEruption(castPos, 1, hooks);
      if (
        armageddonConfig &&
        !elderTempleDestroyed &&
        Math.hypot(
          castPos.x - elderTempleWorldPos.x,
          castPos.z - elderTempleWorldPos.z,
        ) <= def.effectRadius + 5.0
      ) {
        damageElderTemple(65);
      }
      notice = `"Paarataankaa!" Cataclysmic Volcano erupted!`;
    } else if (spellId === 'earthquake') {
      launchBlastFireball(
        'player',
        launchOrigin,
        castPos,
        def.effectRadius,
        null,
        undefined,
        'earthquake',
        undefined,
        1,
        hooks,
        castEqOrientation,
      );
      const axisLabel =
        castEqOrientation === 'horizontal' ? 'Horizontal' : 'Vertical';
      notice = `"Lakaii!" ${axisLabel} Earthquake unleashed!`;
    }

    if (blastTrickTriggered) {
      notice = `Blast Trick! Mid-air ${def.name} cancelled ${BLAST_FALL_DAMAGE_DISPLAY} fall damage!`;
    }

    return {
      casted: true,
      spellId,
      blastTrickTriggered,
      notice,
    };
  };

  const tryCastActiveSpellAt = (
    targetPoint: THREE.Vector3,
    hooks: SpellCastHooks,
    homingTarget: BlastHomingTarget | null = null,
  ) => {
    if (!activeSpell || status !== 'alive' || gameOver) {
      return { casted: false };
    }
    const def = SPELL_BY_ID[activeSpell];
    const seaLevel = terrain.getLevelMap().seaLevelWord;

    if (activeSpell === 'earthquake' || activeSpell === 'volcano') {
      const sample = terrain.sampleHeight(targetPoint.x, targetPoint.z);
      if (!sample || sample.word <= seaLevel + 14) {
        return {
          casted: false,
          notice:
            activeSpell === 'volcano'
              ? `Volcano ("Paarataankaa") can only be cast on land â€” cannot erupt in open water.`
              : `Earthquake ("Lakaii") only affects land â€” cannot be cast on open water.`,
        };
      }
    } else if (activeSpell === 'erode') {
      const centerSample = terrain.sampleHeight(targetPoint.x, targetPoint.z);
      let hasLandInArea = Boolean(centerSample && centerSample.word > seaLevel + 8);
      if (!hasLandInArea) {
        const probeR = def.effectRadius * 0.85;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const ps = terrain.sampleHeight(
            targetPoint.x + Math.cos(ang) * probeR,
            targetPoint.z + Math.sin(ang) * probeR,
          );
          if (ps && ps.word > seaLevel + 8) {
            hasLandInArea = true;
            break;
          }
        }
      }
      if (!hasLandInArea) {
        return {
          casted: false,
          notice: `Erode ("Kwa-sa") requires land or shoreline within its area â€” cannot erode open sea.`,
        };
      }
    }

    if (spellCharges[activeSpell] <= 0) {
      const pct = Math.round(
        (spellChargeMana[activeSpell] / Math.max(1, def.manaCost)) * 100,
      );
      const isEnabled = Boolean(spellChargingEnabled[activeSpell]);
      return {
        casted: false,
        noCharges: true,
        notice: isEnabled
          ? `${def.name} is still charging (${pct}%).`
          : `${def.name} has no charges — right-click it in the Spell Panel to start charging.`,
      };
    }

    if (spellCooldowns[activeSpell] > 0.05) {
      return {
        casted: false,
        onCooldown: true,
        notice: `${def.name} recharging (${spellCooldowns[activeSpell].toFixed(1)}s)...`,
      };
    }

    if (!isPointWithinSpellRange(activeSpell, targetPoint)) {
      pendingSpellOrder = {
        spellId: activeSpell,
        targetPoint: targetPoint.clone(),
        hooks,
        homingTarget,
        repathTimer: 0.45,
        earthquakeOrientation:
          activeSpell === 'earthquake' ? earthquakeOrientation : undefined,
      };
      if (!generalAirborne.active) {
        const hasPath = commandWalkTowardSpellTarget(activeSpell, targetPoint);
        if (!hasPath) {
          pendingSpellOrder = null;
          pendingSpellRing.visible = false;
          return {
            casted: false,
            outOfRange: true,
            notice: `Cannot reach target for ${def.name} â€” path blocked.`,
          };
        }
      }
      return {
        casted: false,
        outOfRange: true,
        notice: `Target outside ${def.name} Range ${def.rangeDisplay} â€” Water Shaman moving into range to cast.`,
      };
    }

    pendingSpellOrder = null;
    pendingSpellRing.visible = false;
    let resolvedHoming = homingTarget;
    if (
      !resolvedHoming &&
      (activeSpell === 'blast' || activeSpell === 'convert')
    ) {
      let bestDist = def.effectRadius;
      let best: BlastHomingTarget | null = null;
      for (const e of enemies.values()) {
        if (!e.alive) continue;
        const d = Math.hypot(
          e.root.position.x - targetPoint.x,
          e.root.position.z - targetPoint.z,
        );
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'enemy', id: e.id };
        }
      }
      if (!best) {
        for (const w of wildmen.values()) {
          if (w.hp <= 0) continue;
          const d = Math.hypot(
            w.root.position.x - targetPoint.x,
            w.root.position.z - targetPoint.z,
          );
          if (d < bestDist) {
            bestDist = d;
            best = { kind: 'wildman', id: w.id };
          }
        }
      }
      resolvedHoming = best;
    }
    return executeSpellCast(activeSpell, targetPoint, hooks, resolvedHoming);
  };

  const getEnemyGeneralTitle = (team: RivalTeamId): string =>
    RIVAL_TEAM_NAMES[team].genLabel;

  const getKillingTeamTitle = (team: AllTeamId): string =>
    team === 1 ? 'Your Tribe' : `${RIVAL_TEAM_NAMES[team].prefix} Tribe`;

  const awardEnemyGeneralManaToKiller = (
    deadGeneral: EnemyEntity,
    killerTeam: AllTeamId | null,
  ) => {
    if (!deadGeneral.isGeneral) return;
    if (!killerTeam || killerTeam === deadGeneral.team) return;

    // Killing an enemy General transfers 25% of her partially charged spell mana to the killing tribe!
    const partialSpellMana =
      deadGeneral.aiSpellProgress.blast +
      deadGeneral.aiSpellProgress.lightning +
      deadGeneral.aiSpellProgress.earthquake +
      deadGeneral.aiManaPool;
    const claimedMana = Math.max(
      25,
      Math.round(partialSpellMana * GENERAL_DEATH_MANA_LOSS_RATIO),
    );
    const displayClaimed = Math.round(claimedMana * MANA_DISPLAY_MULTIPLIER);
    const victimName = getEnemyGeneralTitle(deadGeneral.team);
    const deathPos = deadGeneral.root.position.clone();

    if (killerTeam === 1) {
      if (status === 'alive') {
        allocateSpellMana(claimedMana, lastManaPerMinute);
      }
      spawnIncantationLabel(
        `+${displayClaimed.toLocaleString()} MANA!`,
        deathPos,
        '#ffe47a',
        3.4,
      );
      lastNoticeCallback?.(
        `Your tribe slew the ${victimName} and claimed 25% (${displayClaimed.toLocaleString()} Mana) of her spell charge!`,
      );
    } else {
      let killerGen: EnemyEntity | null = null;
      for (const candidate of enemies.values()) {
        if (candidate.alive && candidate.isGeneral && candidate.team === killerTeam) {
          killerGen = candidate;
          break;
        }
      }
      if (killerGen) {
        killerGen.aiManaPool += claimedMana;
      } else {
        pendingReincarnateBonusMana[killerTeam] += claimedMana;
      }
      const accent =
        killerTeam === 4
          ? '#6ef09c'
          : killerTeam === 3
            ? '#ffe066'
            : '#ff7070';
      spawnIncantationLabel(
        `+${displayClaimed.toLocaleString()} MANA!`,
        deathPos,
        accent,
        3.3,
      );
      lastNoticeCallback?.(
        `${getKillingTeamTitle(killerTeam)} slew the ${victimName} and claimed ${displayClaimed.toLocaleString()} Mana!`,
      );
    }
  };

  const damageEnemy = (
    enemyId: string,
    amount: number,
    attackerTeam?: AllTeamId,
  ): boolean => {
    const enemy = enemies.get(enemyId);
    if (!enemy || !enemy.alive) return false;
    if (attackerTeam && attackerTeam !== enemy.team) {
      enemy.lastAttackerTeam = attackerTeam;
    }
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.combatHpTimer = 2.4;
    const pct = enemy.hp / enemy.maxHp;
    enemy.hpBarFill.scale.x = Math.max(0.001, pct);
    const halfWidth = isFireGiantBoss(enemy)
      ? 1.19
      : enemy.isGeneral
        ? 0.64
        : 0.54;
    enemy.hpBarFill.position.x = -(1 - pct) * halfWidth;

    if (enemy.isGeneral && enemy.hp > 0 && amount > 0) {
      triggerGeneralScream(false);
    }

    if (enemy.hp <= 0) {
      const wasGeneral = enemy.isGeneral;
      const enemyTeam = enemy.team;
      const killerTeam = attackerTeam ?? enemy.lastAttackerTeam;
      enemy.alive = false;
      if (selectedEnemyId === enemyId) selectedEnemyId = null;
      if (hoveredEnemyId === enemyId) hoveredEnemyId = null;
      if (wasGeneral) {
        awardEnemyGeneralManaToKiller(enemy, killerTeam);
      }
      disposeEnemyEntity(enemy);
      enemies.delete(enemyId);
      if (wasGeneral) {
        if (enemyTeam >= 5) {
          triggerExtraTeamGeneralReincarnation(enemyTeam as ExtraRivalTeamId);
        } else if (enemyTeam === 4) {
          triggerTeam4GeneralReincarnation();
        } else if (enemyTeam === 3) {
          triggerTeam3GeneralReincarnation();
        } else {
          triggerEnemyGeneralReincarnation();
        }
      }
      return true;
    }
    return false;
  };

  const damageWildman = (wildmanId: string, amount: number): boolean => {
    const w = wildmen.get(wildmanId);
    if (!w) return false;
    w.hp = Math.max(0, w.hp - amount);
    if (w.hp <= 0) {
      disposeWildmanEntity(w);
      wildmen.delete(wildmanId);
      return true;
    }
    return false;
  };

  const findSafeFleePoint = (
    fromPos: THREE.Vector3,
    hazardX: number,
    hazardZ: number,
    fleeDist = 12.5,
  ): THREE.Vector3 | null => {
    let awayX = fromPos.x - hazardX;
    let awayZ = fromPos.z - hazardZ;
    const len = Math.hypot(awayX, awayZ);
    if (len < 0.05) {
      const randAngle = Math.random() * Math.PI * 2;
      awayX = Math.cos(randAngle);
      awayZ = Math.sin(randAngle);
    } else {
      awayX /= len;
      awayZ /= len;
    }
    const baseAngle = Math.atan2(awayZ, awayX);
    const angleOffsets = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, Math.PI];
    const dists = [fleeDist, fleeDist * 0.72, fleeDist * 1.25];
    for (const d of dists) {
      for (const offset of angleOffsets) {
        const a = baseAngle + offset;
        const tx = fromPos.x + Math.cos(a) * d;
        const tz = fromPos.z + Math.sin(a) * d;
        const s = terrain.sampleHeight(tx, tz);
        if (s && s.walkable) {
          return new THREE.Vector3(tx, s.y, tz);
        }
      }
    }
    return null;
  };

  const warnGeneralsOfIncomingFirestorm = (
    worldX: number,
    worldZ: number,
    warnRadius: number,
  ): boolean => {
    let playerGeneralFled = false;

    // 1. Player Water Shaman instinctively runs away from incoming Firestorm fireball
    if (status === 'alive' && !gameOver) {
      const dist = Math.hypot(
        generalRoot.position.x - worldX,
        generalRoot.position.z - worldZ,
      );
      if (dist <= warnRadius) {
        const safe = findSafeFleePoint(generalRoot.position, worldX, worldZ, 13.0);
        if (safe) {
          commandMoveTo(safe, false);
          playerGeneralFled = true;
        }
      }
    }

    // 2. AI Generals (Teams 2, 3, 4) also bolt away from incoming Firestorm fireballs
    for (const enemy of enemies.values()) {
      if (!enemy.alive || !enemy.isGeneral) continue;
      const dist = Math.hypot(
        enemy.root.position.x - worldX,
        enemy.root.position.z - worldZ,
      );
      if (dist <= warnRadius) {
        const safe = findSafeFleePoint(enemy.root.position, worldX, worldZ, 13.0);
        if (safe) {
          enemy.patrolTarget.copy(safe);
          enemy.aiWaypoints = terrain.buildPath(enemy.root.position, safe);
          enemy.waitTimer = 0;
        }
      }
    }

    return playerGeneralFled;
  };

  const handleFirestormImpact = (
    worldX: number,
    worldZ: number,
    blastRadius: number,
    fleeRadius: number,
  ): {
    enemyFollowersKilled: number;
    wildmenKilled: number;
    playerGeneralFled: boolean;
  } => {
    let enemyFollowersKilled = 0;
    let wildmenKilled = 0;

    // Kill all rival followers (non-Generals) caught inside the Firestorm impact zone
    const enemyIdsToKill: string[] = [];
    for (const enemy of enemies.values()) {
      if (!enemy.alive || enemy.isGeneral) continue;
      const dist = Math.hypot(
        enemy.root.position.x - worldX,
        enemy.root.position.z - worldZ,
      );
      if (dist <= blastRadius) {
        enemyIdsToKill.push(enemy.id);
      }
    }
    for (const id of enemyIdsToKill) {
      if (damageEnemy(id, 999)) {
        enemyFollowersKilled++;
      }
    }

    // Kill all Wildmen caught inside the Firestorm impact zone
    const wildmanIdsToKill: string[] = [];
    for (const w of wildmen.values()) {
      const dist = Math.hypot(
        w.root.position.x - worldX,
        w.root.position.z - worldZ,
      );
      if (dist <= blastRadius) {
        wildmanIdsToKill.push(w.id);
      }
    }
    for (const id of wildmanIdsToKill) {
      if (damageWildman(id, 999)) {
        wildmenKilled++;
      }
    }

    // Any General near the impact sprints away cleanly
    const playerGeneralFled = warnGeneralsOfIncomingFirestorm(
      worldX,
      worldZ,
      fleeRadius,
    );

    return { enemyFollowersKilled, wildmenKilled, playerGeneralFled };
  };

  const getTeamLabel = (team: RivalTeamId): string =>
    `Team ${team}'s ${RIVAL_TEAM_NAMES[team].genLabel}`;

  /**
   * JÃ¶rmungandr coastal fire-breath sweep: kills followers and Wildmen caught on
   * the burning shoreline and scorches / kills Generals standing in the fire.
   */
  const handleJormungandFireImpact = (
    worldX: number,
    worldZ: number,
    fireRadius: number,
  ): {
    enemyFollowersKilled: number;
    wildmenKilled: number;
    generalsKilled: number;
    playerGeneralKilled: boolean;
  } => {
    let enemyFollowersKilled = 0;
    let wildmenKilled = 0;
    let generalsKilled = 0;
    let playerGeneralKilled = false;

    // 1. Player General caught in JÃ¶rmungandr's dragonfire on the shore
    if (status === 'alive') {
      const dx = generalRoot.position.x - worldX;
      const dz = generalRoot.position.z - worldZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= fireRadius) {
        hp = Math.max(0, hp - 10.5);
        generalCombatHpTimer = 2.6;
        if (hp <= 0) {
          playerGeneralKilled = true;
          generalsKilled++;
          status = 'reincarnating';
          reincarnateTimer = GENERAL_REINCARNATION_SECONDS;
          activeSpell = null;
          pendingSpellOrder = null;
          pendingSpellRing.visible = false;
          waypoints = [];
          setSpellAuraVisible(false);
          spellCursorGroup.visible = false;
          generalRoot.visible = false;
          reincarnateBeamGroup.visible = true;
          lastPlayDeathCallback?.();
          lastNoticeCallback?.(
            'JÃ¶rmungandrâ€™s sky fire incinerated your Water Shaman!',
          );
        } else {
          triggerGeneralScream(true);
          waypoints = [];
          launchAirborne(
            generalAirborne,
            generalRoot.position.y,
            dist > 0.1 ? dx : Math.random() - 0.5,
            dist > 0.1 ? dz : Math.random() - 0.5,
            9.2,
            9.4,
            3.2,
            true,
          );
        }
      }
    }

    // 2. Rival followers & Generals caught on the burning bank
    const enemyTargets: EnemyEntity[] = [];
    for (const enemy of enemies.values()) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(
        enemy.root.position.x - worldX,
        enemy.root.position.z - worldZ,
      );
      if (dist <= fireRadius) {
        enemyTargets.push(enemy);
      }
    }
    for (const enemy of enemyTargets) {
      const dmg = enemy.isGeneral ? 10.5 : 999;
      const died = damageEnemy(enemy.id, dmg);
      if (died) {
        if (enemy.isGeneral) {
          generalsKilled++;
          lastNoticeCallback?.(
            `JÃ¶rmungandrâ€™s sky fire slew the ${getTeamLabel(enemy.team)}!`,
          );
        } else {
          enemyFollowersKilled++;
        }
      } else if (enemy.isGeneral) {
        const dx = enemy.root.position.x - worldX;
        const dz = enemy.root.position.z - worldZ;
        const dist = Math.hypot(dx, dz);
        launchAirborne(
          enemy.airborne,
          enemy.root.position.y,
          dist > 0.1 ? dx : Math.random() - 0.5,
          dist > 0.1 ? dz : Math.random() - 0.5,
          9.0,
          9.2,
          3.2,
          true,
        );
      }
    }

    // 3. Nature Wildmen caught on the burning bank
    const wildmanIdsToKill: string[] = [];
    for (const w of wildmen.values()) {
      const dist = Math.hypot(
        w.root.position.x - worldX,
        w.root.position.z - worldZ,
      );
      if (dist <= fireRadius) {
        wildmanIdsToKill.push(w.id);
      }
    }
    for (const id of wildmanIdsToKill) {
      if (damageWildman(id, 999)) {
        wildmenKilled++;
      }
    }

    return {
      enemyFollowersKilled,
      wildmenKilled,
      generalsKilled,
      playerGeneralKilled,
    };
  };

  /**
   * Colossal Fire Giant greatsword smash: crushes followers and launches/wounds
   * the rival General of the target enemy tribe.
   */
  const handleFireGiantSmash = (
    worldX: number,
    worldZ: number,
    smashRadius: number,
    targetTeam: RivalTeamId,
  ): { enemyFollowersKilled: number; generalsKilled: number } => {
    let enemyFollowersKilled = 0;
    let generalsKilled = 0;
    const targets: EnemyEntity[] = [];
    for (const enemy of enemies.values()) {
      if (!enemy.alive || enemy.team !== targetTeam) continue;
      const dist = Math.hypot(
        enemy.root.position.x - worldX,
        enemy.root.position.z - worldZ,
      );
      if (dist <= smashRadius) {
        targets.push(enemy);
      }
    }
    for (const enemy of targets) {
      const dmg = enemy.isGeneral ? 8.5 : 999;
      const died = damageEnemy(enemy.id, dmg);
      if (died) {
        if (enemy.isGeneral) {
          generalsKilled++;
          lastNoticeCallback?.(
            `A colossal Fire Giant crushed the ${getTeamLabel(enemy.team)}!`,
          );
        } else {
          enemyFollowersKilled++;
        }
      } else if (enemy.isGeneral) {
        const dx = enemy.root.position.x - worldX;
        const dz = enemy.root.position.z - worldZ;
        const dist = Math.hypot(dx, dz);
        launchAirborne(
          enemy.airborne,
          enemy.root.position.y,
          dist > 0.1 ? dx : Math.random() - 0.5,
          dist > 0.1 ? dz : Math.random() - 0.5,
          10.5,
          10.2,
          3.4,
          true,
        );
      }
    }
    return { enemyFollowersKilled, generalsKilled };
  };

  const launchAirborne = (
    airborne: AirborneState,
    currentGroundY: number,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    fallDamage: number,
    fromHostileBlast: boolean,
  ) => {
    if (airborne === generalAirborne && garrisonedTowerId) {
      exitGuardTower(undefined, true);
    }
    const len = Math.max(0.001, Math.hypot(dirX, dirZ));
    airborne.active = true;
    airborne.vx = (dirX / len) * horizontalSpeed;
    airborne.vz = (dirZ / len) * horizontalSpeed;
    airborne.vy = verticalSpeed;
    airborne.worldY = currentGroundY + 0.08;
    airborne.pendingFallDamage = fallDamage;
    airborne.fallDamageCancelled = false;
    airborne.fromHostileBlast = fromHostileBlast;
    airborne.highFloat = verticalSpeed >= 8.2;
    airborne.floatTime = 0;
  };

  const launchEnemyAirborne = (
    enemy: EnemyEntity,
    dirX: number,
    dirZ: number,
    horizontalSpeed: number,
    verticalSpeed: number,
    fallDamage: number,
    fromHostileBlast: boolean,
  ) => {
    const isElder = isFireGiantBoss(enemy);
    const hSpeed = isElder
      ? horizontalSpeed * FIRE_GIANT_BOSS_KNOCKBACK_MULT
      : horizontalSpeed;
    const vSpeed = isElder
      ? verticalSpeed * FIRE_GIANT_BOSS_LAUNCH_VY_MULT
      : verticalSpeed;
    const fDmg = isElder
      ? fallDamage * FIRE_GIANT_BOSS_FALL_DAMAGE_MULT
      : fallDamage;
    launchAirborne(
      enemy.airborne,
      enemy.root.position.y,
      dirX,
      dirZ,
      hSpeed,
      vSpeed,
      fDmg,
      fromHostileBlast,
    );
    if (isElder && fromHostileBlast && elderHeavyLabelCooldown <= 0) {
      elderHeavyLabelCooldown = 1.6;
      spawnIncantationLabel('HEAVY GRAVITY!', enemy.root.position, '#fbbf24', 5.2);
    }
  };

  const handleGeneralKilled = (
    context: GeneralUpdateContext,
    cause?: string,
  ) => {
    pendingEnterTower = null;
    if (garrisonedTowerId) {
      exitGuardTower(undefined, true);
    }
    hp = 0;
    waypoints = [];
    activeSpell = null;
    pendingSpellOrder = null;
    pendingSpellRing.visible = false;
    setSpellAuraVisible(false);
    spellCursorGroup.visible = false;
    generalRoot.visible = false;
    resetGeneralAirborneVisuals();
    context.onPlayDeath();

    // When a General dies, a quarter (25%) of her Mana is taken by the killing tribe!
    const takenSpellMana = loseQuarterStoredSpellMana();
    const takenTribeMana = context.onLoseQuarterMana();
    const takenMana = Math.max(takenSpellMana, takenTribeMana);
    rivalTribeStolenMana += takenMana;

    const fallPrefix = cause ?? 'The Water Shaman fell!';
    if (context.followerCount > 0) {
      status = 'reincarnating';
      reincarnateTimer = GENERAL_REINCARNATION_SECONDS;
      reincarnateBeamGroup.visible = true;
      context.onNotice(
        `${fallPrefix} Rival Tribe claimed ${takenMana.toLocaleString()} Mana (25%). Reincarnating...`,
      );
    } else {
      endGameForTeam('team1');
      context.onNotice(
        `${fallPrefix} All Team 1 Braves and the Water Shaman are gone â€” Game Over.`,
      );
    }
  };

  // =========================================================================
  // 7. PER-FRAME UPDATE LOOP
  // =========================================================================
  const update = (
    delta: number,
    elapsed: number,
    camera: THREE.Camera,
    context: GeneralUpdateContext,
  ) => {
    lastNoticeCallback = context.onNotice;
    lastPlayDeathCallback = context.onPlayDeath;
    lastPlayGeneralScreamCallback = context.onPlayGeneralScream ?? null;
    lastGainManaCallback = context.onGainMana ?? null;
    lastGetManaCallback = context.getMana;
    lastSpendManaCallback = context.spendMana;
    lastExitGuardTowerCallback = context.onGeneralExitGuardTower ?? null;
    lastPlaySpellParryCallback = context.onPlaySpellParry ?? null;
    lastPlayCounterSculptCallback = context.onPlayCounterSculpt ?? null;
    lastPlayWaveHornCallback = context.onPlayWaveHorn ?? null;
    const dt = Math.min(delta, 0.08);
    generalScreamCooldown = Math.max(0, generalScreamCooldown - dt);
    generalCloseEncounterScreamCooldown = Math.max(
      0,
      generalCloseEncounterScreamCooldown - dt,
    );
    rivalGeneralScreamCooldown = Math.max(0, rivalGeneralScreamCooldown - dt);
    elderHeavyLabelCooldown = Math.max(0, elderHeavyLabelCooldown - dt);

    // Spell Parry Reflex Dome cooldown & active continuous deflection window
    parryCooldownTimer = Math.max(0, parryCooldownTimer - dt);
    if (parryActiveTimer > 0) {
      parryActiveTimer = Math.max(0, parryActiveTimer - dt);
      parryDomeGroup.visible = status === 'alive' && parryActiveTimer > 0;
      const pulse = 0.92 + Math.sin(elapsed * 26) * 0.1;
      parrySphereMesh.scale.setScalar(pulse);
      parryRingMesh.rotation.z = elapsed * 5.2;
      if (status === 'alive') {
        const deflected = parrySpellsNearPoint(generalRoot.position, PARRY_RADIUS);
        if (deflected > 0) {
          context.onNotice(
            `PARRY REFLECTED ${deflected} enemy spell${deflected > 1 ? 's' : ''} (+1 Blast charge)!`,
          );
        }
      }
    } else {
      parryDomeGroup.visible = false;
    }

    // Armageddon Hut 6 Runtime: 10-minute timer, deterministic synchronized waves, and Fire Giant Temple siege
    if (armageddonConfig && !gameOver) {
      armageddonElapsed += dt;
      if (armageddonElapsed >= armageddonConfig.durationSeconds) {
        endGameForTeam('team1', context.onNotice);
        context.onNotice(
          '10:00 Armageddon Timer expired! The Fire Giant overwhelmed the island.',
        );
      }

      // Animate & billboard Fire Giant's Temple crystal + HP bar
      if (!elderTempleDestroyed && elderTempleGroup.visible) {
        if (elderTempleCrystal) {
          elderTempleCrystal.rotation.y = elapsed * 1.45;
          elderTempleCrystal.position.y = 7.8 + Math.sin(elapsed * 3.1) * 0.32;
        }
        if (elderTempleRing) {
          const sPulse = 1 + Math.sin(elapsed * 3.8) * 0.06;
          elderTempleRing.scale.setScalar(sPulse);
        }
        if (elderTempleHpBg) {
          elderTempleHpBg.quaternion.copy(camera.quaternion);
        }
        // Allied outdoor Knights / Warriors / Firewarriors & allied AI units siege the Fire Giant Temple when close!
        elderTempleSiegeAccum += dt;
        if (elderTempleSiegeAccum >= 0.65) {
          elderTempleSiegeAccum = 0;
          let siegeDmg = 0;
          for (const k of context.outdoorKnights) {
            if (
              Math.hypot(
                k.position.x - elderTempleWorldPos.x,
                k.position.z - elderTempleWorldPos.z,
              ) <= 6.2
            ) {
              siegeDmg += 3.2;
            }
          }
          for (const ally of enemies.values()) {
            if (!ally.alive || ally.team === 2 || !allyTeams[ally.team]) continue;
            if (
              Math.hypot(
                ally.root.position.x - elderTempleWorldPos.x,
                ally.root.position.z - elderTempleWorldPos.z,
              ) <= 6.8
            ) {
              siegeDmg += ally.role === 'firewarrior' ? 3.5 : 2.2;
            }
          }
          if (siegeDmg > 0) {
            damageElderTemple(siegeDmg);
          }
        }
      }

      // Synchronized deterministic wave timer (identical for every challenger on the daily seed!)
      if (!gameOver && armageddonElapsed >= armageddonNextWaveAt) {
        armageddonWaveNumber++;
        armageddonNextWaveAt += ARMAGEDDON_WAVE_INTERVAL_SECONDS;
        const spec = getArmageddonWaveSpec(
          armageddonWaveNumber,
          armageddonConfig.squadSize,
        );
        const totalWaveUnits = spec.warriors + spec.firewarriors;
        const spawnWaveUnit = (
          role: 'warrior' | 'firewarrior',
          idxOffset: number,
        ) => {
          // Spread wave spawns across the southern citadel front so units never stack on one tile
          const spreadT =
            totalWaveUnits <= 1 ? 0.5 : idxOffset / (totalWaveUnits - 1);
          const arcAng = THREE.MathUtils.lerp(
            Math.PI * 0.22,
            Math.PI * 0.78,
            spreadT,
          );
          const ringRad = 15.5 + (idxOffset % 3) * 2.4;
          let sx = enemySpawnPoint.x + Math.cos(arcAng) * ringRad;
          let sz = enemySpawnPoint.z + Math.sin(arcAng) * ringRad;
          let s = terrain.sampleHeight(sx, sz);
          if (!s || !s.walkable) {
            const fallbackAng = (idxOffset * 2.39996) % (Math.PI * 2);
            sx = enemySpawnPoint.x + Math.cos(fallbackAng) * 7.5;
            sz = enemySpawnPoint.z + Math.sin(fallbackAng) * 7.5;
            s = terrain.sampleHeight(sx, sz);
          }
          const prevSize = enemies.size;
          spawnEnemy(sx, sz, false, false, 0, 2);
          const created =
            enemies.size > prevSize
              ? Array.from(enemies.values())[enemies.size - 1]
              : null;
          if (created) {
            promoteAiFollowerRole(created, role);
            created.aiTask = 'attack_march';
            created.waitTimer = 0;
            // Spread rush targets slightly around the player/allied bases so Warriors & Firewarriors advance in a clean front
            const jitterAng = idxOffset * 2.1;
            const jitterR = 2.0 + (idxOffset % 3) * 1.4;
            const baseTarget =
              idxOffset % 4 === 2
                ? team3SpawnPoint
                : idxOffset % 4 === 3
                  ? team4SpawnPoint
                  : spawnPoint;
            const rushGoal = new THREE.Vector3(
              baseTarget.x + Math.cos(jitterAng) * jitterR,
              baseTarget.y,
              baseTarget.z + Math.sin(jitterAng) * jitterR,
            );
            created.patrolTarget.copy(rushGoal);
            const rushPath = terrain.buildPath(created.root.position, rushGoal);
            if (rushPath.length > 0) {
              created.aiWaypoints = rushPath;
            }
          }
        };
        let unitIdx = 0;
        for (let w = 0; w < spec.warriors; w++)
          spawnWaveUnit('warrior', unitIdx++);
        for (let fw = 0; fw < spec.firewarriors; fw++)
          spawnWaveUnit('firewarrior', unitIdx++);

        lastPlayWaveHornCallback?.();
        spawnIncantationLabel(
          `WAVE ${spec.waveNumber}: ${spec.title.toUpperCase()}!`,
          elderTempleWorldPos,
          '#ff6a33',
          5.0,
        );
        context.onNotice(
          `WAVE ${spec.waveNumber} (${spec.title}): ${spec.warriors} Warriors & ${spec.firewarriors} Firewarriors rushing from the Elder Citadel!`,
        );
      }
    }

    // Rival Firewarrior Guard Tower Perimeter Artillery:
    // Any completed rival guard tower garrisoned with a Firewarrior rains elevated Blasts on approaching hostiles!
    if (!gameOver && context.buildings && context.buildings.length > 0) {
      const liveTowerIds = new Set<string>();
      for (const b of context.buildings) {
        if (
          b.team < 2 ||
          b.stage <= 0 ||
          b.kind !== 'guard_tower' ||
          b.garrisonRole !== 'firewarrior'
        ) {
          continue;
        }
        liveTowerIds.add(b.id);
        const prevCd = enemyTowerFireCooldowns.get(b.id) ?? 0.6 + Math.random() * 1.0;
        const nextCd = prevCd - dt;
        if (nextCd > 0) {
          enemyTowerFireCooldowns.set(b.id, nextCd);
          continue;
        }
        const towerTop = new THREE.Vector3(
          b.position.x,
          b.position.y + 4.4,
          b.position.z,
        );
        const hillBonus = THREE.MathUtils.clamp(
          Math.max(0, towerTop.y - 2.2) * FIREWARRIOR_BLAST_HILL_BONUS_PER_Y,
          0,
          FIREWARRIOR_BLAST_MAX_HILL_BONUS + 4.5,
        );
        const towerRange = FIREWARRIOR_BLAST_BASE_RANGE + 8.5 + hillBonus;
        let bestTarget: THREE.Vector3 | null = null;
        let bestDist = towerRange;

        const towerHostileToPlayer = !areTeamsAllied(b.team, 1);
        if (
          towerHostileToPlayer &&
          status === 'alive' &&
          garrisonedBuildingKind !== 'hut'
        ) {
          const dg = Math.hypot(
            generalRoot.position.x - b.position.x,
            generalRoot.position.z - b.position.z,
          );
          if (dg <= bestDist) {
            bestDist = dg;
            bestTarget = generalRoot.position;
          }
        }
        if (towerHostileToPlayer) {
          for (const k of context.outdoorKnights) {
            const dk = Math.hypot(
              k.position.x - b.position.x,
              k.position.z - b.position.z,
            );
            if (dk < bestDist) {
              bestDist = dk;
              bestTarget = k.position;
            }
          }
        }
        for (const other of enemies.values()) {
          if (!other.alive || areTeamsAllied(b.team, other.team)) continue;
          const dr = Math.hypot(
            other.root.position.x - b.position.x,
            other.root.position.z - b.position.z,
          );
          if (dr < bestDist) {
            bestDist = dr;
            bestTarget = other.root.position;
          }
        }

        if (bestTarget) {
          enemyTowerFireCooldowns.set(b.id, 2.45 + Math.random() * 0.45);
          context.onPlayFirewarriorBlast?.(towerTop);
          launchFirewarriorBlast(b.team, towerTop, bestTarget);
        } else {
          enemyTowerFireCooldowns.set(b.id, 0.35);
        }
      }
      for (const id of Array.from(enemyTowerFireCooldowns.keys())) {
        if (!liveTowerIds.has(id)) enemyTowerFireCooldowns.delete(id);
      }
    }
    const prevPlayerGeneralHp = hp;
    const wasPlayerGeneralAirborne = generalAirborne.active;
    const emitSpatialPunch = (worldPos: THREE.Vector3) => {
      if (!context.onPlayPunch) return;
      const screenPos = worldPos.clone().project(camera);
      if (
        Math.abs(screenPos.x) > 1.1 ||
        Math.abs(screenPos.y) > 1.1 ||
        screenPos.z < -1 ||
        screenPos.z > 1
      ) {
        return;
      }
      const dist = worldPos.distanceTo(camera.position);
      const vol = THREE.MathUtils.clamp(1.08 - dist / 65, 0.35, 0.92);
      context.onPlayPunch(vol);
    };
    if (!gameOver) {
      matchElapsed += dt;
    }
    const levelMap = terrain.getLevelMap();
    const waterY = levelMap.waterY;
    const seaLevelWord = levelMap.seaLevelWord;

    // Two-Step Mana Allocation with Population & Spell-Cost Scaling:
    // General alive grants 66.6 mana/min + followers grant their per-minute rates.
    // Step 1: 50/50 split between charging Spells and active Training Huts (100% if only one active; wasted if neither).
    // Step 2: Divided across all charging spells, slowing down when charging too many spells
    //         at once or when high-cost spells exceed low-population mana capacity.
    const generalAlive = status === 'alive';
    const generalManaThisFrame = generalAlive ? GENERAL_MANA_PER_SECOND * dt : 0;
    const totalGeneratedThisFrame =
      context.manaGeneratedThisFrame + generalManaThisFrame;
    lastGeneralManaPerMinute = generalAlive ? GENERAL_MANA_PER_MINUTE : 0;
    lastFollowerManaPerMinute = context.followerManaRatePerMinute;
    lastManaPerMinute = lastGeneralManaPerMinute + lastFollowerManaPerMinute;

    // Two-Step Mana Allocation:
    // Step 1: 50/50 split between actively charging Spells (only spells toggled ON and below max charges)
    //         and active Training Huts (100% if only one is active; wasted if both are off).
    // Step 2: Spell share divides evenly across all spells currently toggled ON to charge.
    const chargingIds = generalAlive ? getChargingSpellIds() : [];
    const hasSpellDemand = chargingIds.length > 0;
    const hasTrainingDemand = context.activeTrainingHutCount > 0;

    for (const def of SPELL_DEFINITIONS) {
      lastSpellChargeRatesPerMinute[def.id] = 0;
      spellCooldowns[def.id] = Math.max(0, spellCooldowns[def.id] - dt);
    }

    if (hasSpellDemand || hasTrainingDemand) {
      const fromInitialReserve = context.drainInitialMana(
        INITIAL_MANA_DISCHARGE_PER_SECOND * dt,
      );
      const availableMana = totalGeneratedThisFrame + fromInitialReserve;
      let spellManaShare = 0;
      let trainingManaShare = 0;
      if (hasSpellDemand && hasTrainingDemand) {
        spellManaShare = availableMana * 0.5;
        trainingManaShare = availableMana * 0.5;
        lastSpellManaSharePct = 50;
        lastTrainingManaSharePct = 50;
      } else if (hasSpellDemand) {
        spellManaShare = availableMana;
        lastSpellManaSharePct = 100;
        lastTrainingManaSharePct = 0;
      } else {
        trainingManaShare = availableMana;
        lastSpellManaSharePct = 0;
        lastTrainingManaSharePct = 100;
      }

      let spellConsumed = 0;
      if (spellManaShare > 0) {
        spellConsumed = allocateSpellMana(spellManaShare, lastManaPerMinute);
        const overflow = Math.max(0, spellManaShare - spellConsumed);
        if (overflow > 1e-5 && hasTrainingDemand) {
          trainingManaShare += overflow;
        }
      }
      if (trainingManaShare > 0) {
        context.onAllocateTrainingMana(trainingManaShare);
      }

      const spellPoolPerMin =
        dt > 0 ? (spellConsumed * 60) / dt : 0;
      if (chargingIds.length > 0 && spellPoolPerMin > 0) {
        const perSpellRate = spellPoolPerMin / chargingIds.length;
        for (const id of chargingIds) {
          lastSpellChargeRatesPerMinute[id] = perSpellRate;
        }
      }
      const trainingPoolPerMin =
        hasTrainingDemand && dt > 0 ? (trainingManaShare * 60) / dt : 0;
      lastSpellManaUsedPerMinute = spellPoolPerMin;
      lastTrainingManaUsedPerMinute = trainingPoolPerMin;
      lastManaUsedPerMinute =
        lastSpellManaUsedPerMinute + lastTrainingManaUsedPerMinute;
      lastManaStrainRatio =
        chargingIds.length > 2 ? Math.min(1, (chargingIds.length - 2) * 0.25) : 0;
      lastManaWasted = false;
    } else {
      // All spells cut OFF (or General dead) and no training huts active -> generated mana is unused
      lastSpellManaSharePct = 0;
      lastTrainingManaSharePct = 0;
      lastSpellManaUsedPerMinute = 0;
      lastTrainingManaUsedPerMinute = 0;
      lastManaUsedPerMinute = 0;
      lastManaStrainRatio = 0;
      lastManaWasted = true;
    }
    castAnimTimer = Math.max(0, castAnimTimer - dt);
    blastArcaneCastTimer = Math.max(0, blastArcaneCastTimer - dt);
    generalSoakedTimer = Math.max(0, generalSoakedTimer - dt);
    waterSoakLabelCooldown = Math.max(0, waterSoakLabelCooldown - dt);
    attackAnimTimer = Math.max(0, attackAnimTimer - dt);
    generalCombatHpTimer = Math.max(0, generalCombatHpTimer - dt);
    generalLavaFleeCooldown = Math.max(0, generalLavaFleeCooldown - dt);
    generalLavaScreamCooldown = Math.max(0, generalLavaScreamCooldown - dt);
    reincarnateAnimTimer = Math.max(0, reincarnateAnimTimer - dt);

    // Reincarnation countdown at the Reincarnation Site
    if (status === 'reincarnating') {
      lastGeneralAnimState = 'reincarnate';
      if (context.followerCount <= 0) {
        endGameForTeam('team1', context.onNotice);
      } else {
        reincarnateTimer -= dt;
        reincarnateBeamGroup.rotation.y = elapsed * 2.2;
        const pulse = 0.85 + Math.sin(elapsed * 8) * 0.2;
        beamCyl.scale.set(pulse, 1, pulse);
        if (reincarnateTimer <= 0) {
          placeGeneralAtSpawn(spawnPoint.x, spawnPoint.z, true);
          context.onPlayReincarnate();
          context.onNotice(
            'The Water Shaman has reincarnated at the Reincarnation Site!',
          );
          convertWildmenInSpawnArea(
            1,
            spawnPoint.x,
            spawnPoint.z,
            context.onConvertWildman,
            context.onNotice,
            true,
          );
        }
      }
    } else if (status === 'dead' && context.followerCount <= 0 && !gameOver) {
      endGameForTeam('team1', context.onNotice);
    }

    if (gameOver) {
      return;
    }

    // General movement, airborne Blast Trick physics, 8-way sprite animation, HP bar & mystical spell range aura
    if (status === 'alive') {
      if (generalAirborne.active) {
        generalAirborne.floatTime += dt;
        const isHighFloat = generalAirborne.highFloat;
        if (isHighFloat) {
          // Gentle aerodynamic drag while sailing high across the sky
          const drag = Math.max(0.75, 1 - 0.16 * dt);
          generalAirborne.vx *= drag;
          generalAirborne.vz *= drag;
        }
        const nx = THREE.MathUtils.clamp(
          generalRoot.position.x + generalAirborne.vx * dt,
          -(WORLD_HALF - 1.2),
          WORLD_HALF - 1.2,
        );
        const nz = THREE.MathUtils.clamp(
          generalRoot.position.z + generalAirborne.vz * dt,
          WORLD_MIN_Z + 1.2,
          WORLD_MAX_Z - 1.2,
        );
        if (isHighFloat) {
          // Buoyant Shaman blast physics: high soaring apex + slow-float glide until touching land or water
          const gravMult = generalAirborne.vy > 2.0 ? 0.58 : 0.22;
          generalAirborne.vy -= BLAST_GRAVITY * gravMult * dt;
          if (generalAirborne.vy < -2.65) {
            generalAirborne.vy = -2.65;
          }
        } else {
          generalAirborne.vy -= BLAST_GRAVITY * dt;
        }
        generalAirborne.worldY += generalAirborne.vy * dt;

        const sample = terrain.sampleHeight(nx, nz);
        const overWater = !sample || sample.word <= seaLevelWord + 8;

        if (overWater) {
          generalRoot.position.set(nx, waterY, nz);
          const hAbove = Math.max(0, generalAirborne.worldY - waterY);
          generalSprite.position.y = 0.03 + hAbove;
          generalHitMesh.position.y = 1.25 + hAbove;
          generalHpBg.position.y = 2.95 + hAbove;
          generalShadow.scale.setScalar(Math.max(0.35, 1 - hAbove * 0.08));
          generalSpriteMat.rotation = 0;

          if (generalAirborne.worldY <= waterY && generalAirborne.vy <= 0) {
            spawnWaterSplash(nx, waterY, nz);
            context.onPlayWaterSplash?.({ x: nx, z: nz });
            handleGeneralKilled(
              context,
              'The Water Shaman was blasted into the water and drowned!',
            );
          }
        } else {
          generalRoot.position.set(nx, sample.y, nz);
          const hAbove = Math.max(0, generalAirborne.worldY - sample.y);
          generalSprite.position.y = 0.03 + hAbove;
          generalHitMesh.position.y = 1.25 + hAbove;
          generalHpBg.position.y = 2.95 + hAbove;
          generalShadow.scale.setScalar(Math.max(0.4, 1 - hAbove * 0.08));
          generalSpriteMat.rotation = 0;

          if (generalAirborne.worldY <= sample.y && generalAirborne.vy <= 0) {
            const pendingDmg = generalAirborne.fallDamageCancelled
              ? 0
              : generalAirborne.pendingFallDamage;
            const wasCancelled = generalAirborne.fallDamageCancelled;
            resetGeneralAirborneVisuals();
            syncGeneralSample();

            if (pendingDmg > 0) {
              spawnSpellVfx('fall_impact', generalRoot.position);
              hp = Math.max(0, hp - pendingDmg);
              if (hp <= 0) {
                handleGeneralKilled(
                  context,
                  `The Water Shaman took ${BLAST_FALL_DAMAGE_DISPLAY} fall damage and fell!`,
                );
              } else {
                context.onNotice(
                  `Water Shaman took ${BLAST_FALL_DAMAGE_DISPLAY} fall damage on impact! (Cast any spell mid-air to cancel)`,
                );
              }
            } else if (wasCancelled) {
              context.onNotice('Blast Trick landed safely â€” 0 fall damage!');
            }
          }
        }

        if (status === 'alive' && generalAirborne.active) {
          setGeneralFacingToward(generalAirborne.vx, generalAirborne.vz);
          const { dir, flipX } = computeCameraRelativeFacing(camera);
          const animState: GeneralAnimState =
            castAnimTimer > 0 ? 'cast' : 'airborne';
          lastGeneralAnimState = animState;
          lastGeneralAnimDir = dir;
          lastGeneralAnimFlipX = flipX;
          const frameCount = generalAtlas.getFrameCount(animState, dir);
          const frameIdx =
            animState === 'cast'
              ? Math.min(
                  frameCount - 1,
                  Math.max(
                    0,
                    Math.floor(((0.85 - castAnimTimer) / 0.85) * frameCount),
                  ),
                )
              : Math.floor(elapsed * 9.5) % frameCount;
          generalAtlas.applyFrame(animState, dir, frameIdx, flipX);
        }
      } else {
        if (waypoints.length === 0 && generalPatrolActive) {
          advanceGeneralPatrol();
        }
        const isMoving = waypoints.length > 0;
        if (isMoving) {
          const target = waypoints[0];
          const dx = target.x - generalRoot.position.x;
          const dz = target.z - generalRoot.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist > 0.02) {
            setGeneralFacingToward(dx, dz);
          }

          const step =
            GENERAL_MOVE_SPEED *
            (generalSoakedTimer > 0 ? WATER_BLAST_SOAK_SPEED_MULT : 1) *
            dt;
          const nextX =
            dist <= step
              ? target.x
              : generalRoot.position.x + (dx / dist) * step;
          const nextZ =
            dist <= step
              ? target.z
              : generalRoot.position.z + (dz / dist) * step;
          const curWalkSample = terrain.sampleHeight(
            generalRoot.position.x,
            generalRoot.position.z,
          );
          const nextWalkSample = terrain.sampleHeight(nextX, nextZ);
          const blockedByCliffDrop =
            Boolean(curWalkSample?.walkable) &&
            (!nextWalkSample ||
              !nextWalkSample.walkable ||
              Math.abs(nextWalkSample.y - (curWalkSample?.y ?? nextWalkSample.y)) >
                0.85);
          if (context.isBlockedByWall(nextX, nextZ) || blockedByCliffDrop) {
            waypoints = [];
          } else if (dist <= step) {
            generalRoot.position.x = target.x;
            generalRoot.position.z = target.z;
            waypoints.shift();
          } else {
            generalRoot.position.x = nextX;
            generalRoot.position.z = nextZ;
          }
          syncGeneralSample();
        }

        // Drown grounded Water Shaman immediately if terrain beneath her is submerged (e.g., Erode/Blast)
        if (!garrisonedTowerId && status === 'alive') {
          const groundSample = terrain.sampleHeight(
            generalRoot.position.x,
            generalRoot.position.z,
          );
          if (!groundSample || groundSample.word <= seaLevelWord + 8) {
            spawnWaterSplash(
              generalRoot.position.x,
              waterY,
              generalRoot.position.z,
            );
            context.onPlayWaterSplash?.({
              x: generalRoot.position.x,
              z: generalRoot.position.z,
            });
            handleGeneralKilled(
              context,
              'The Water Shaman sunk into the water and drowned!',
            );
          }
        }

        // Complete pending Guard Tower or Hut garrison entry when Water Shaman arrives at door
        if (pendingEnterTower && !garrisonedTowerId) {
          const matchedBuilding = context.buildings?.find(
            (b) =>
              b.id === pendingEnterTower!.id &&
              b.team === 1 &&
              (b.kind === 'guard_tower' || b.kind === 'hut') &&
              b.stage > 0,
          );
          const towerStillValid = !context.buildings || Boolean(matchedBuilding);
          if (!towerStillValid) {
            pendingEnterTower = null;
          } else {
            const distDoor = Math.hypot(
              generalRoot.position.x - pendingEnterTower.doorPosition.x,
              generalRoot.position.z - pendingEnterTower.doorPosition.z,
            );
            const distCenter = Math.hypot(
              generalRoot.position.x - pendingEnterTower.position.x,
              generalRoot.position.z - pendingEnterTower.position.z,
            );
            if (distDoor <= 2.35 || distCenter <= 3.15) {
              const entered = context.onGeneralEnterGuardTower
                ? context.onGeneralEnterGuardTower(pendingEnterTower.id)
                : false;
              if (entered) {
                const enteredKind: 'guard_tower' | 'hut' =
                  matchedBuilding?.kind === 'hut'
                    ? 'hut'
                    : pendingEnterTower.kind;
                garrisonedTowerId = pendingEnterTower.id;
                garrisonedBuildingKind = enteredKind;
                garrisonedTowerPos.copy(pendingEnterTower.position);
                garrisonedTowerDoorPos.copy(pendingEnterTower.doorPosition);
                pendingEnterTower = null;
                waypoints = [];
                generalRoot.position.copy(garrisonedTowerPos);
                setPlayerGeneralVisualVisible(false);
                generalShadow.visible = false;
                generalHitMesh.position.y = enteredKind === 'hut' ? 2.6 : 4.35;
                syncGeneralSample();
                context.onNotice(
                  enteredKind === 'hut'
                    ? 'Water Shaman entered Hut â€” casting spells safely from cover!'
                    : 'Water Shaman entered Guard Tower â€” spell casting range increased!',
                );
              } else {
                pendingEnterTower = null;
                waypoints = [];
              }
            }
          }
        }

        // If garrisoned inside a Guard Tower or Hut, validate it still stands & check for Hut swarming
        if (garrisonedTowerId) {
          const towerInfo = context.buildings?.find(
            (b) =>
              b.id === garrisonedTowerId &&
              b.team === 1 &&
              (b.kind === 'guard_tower' || b.kind === 'hut') &&
              b.stage > 0,
          );
          if (context.buildings && !towerInfo) {
            exitGuardTower(undefined, true);
          } else if (garrisonedBuildingKind === 'hut') {
            let swarmCount = 0;
            for (const enemy of enemies.values()) {
              if (!enemy.alive || areTeamsAllied(enemy.team, 1)) continue;
              if (
                enemy.root.position.distanceTo(garrisonedTowerPos) <=
                HUT_SWARM_RADIUS
              ) {
                swarmCount++;
              }
            }
            if (swarmCount >= HUT_SWARM_ENEMY_COUNT) {
              exitGuardTower(undefined, true);
              context.onNotice(
                'Enemies swarmed your Hut â€” Water Shaman forced out into the open!',
              );
            } else {
              generalRoot.position.copy(garrisonedTowerPos);
              setPlayerGeneralVisualVisible(false);
              generalShadow.visible = false;
            }
          } else {
            generalRoot.position.set(
              garrisonedTowerPos.x,
              garrisonedTowerPos.y + 3.66,
              garrisonedTowerPos.z,
            );
            setPlayerGeneralVisualVisible(true);
            generalSprite.quaternion.copy(camera.quaternion);
            generalShadow.visible = false;
          }
        }

        // Auto-cast queued out-of-range spell the instant General walks into range!
        if (pendingSpellOrder) {
          const order = pendingSpellOrder;
          const def = SPELL_BY_ID[order.spellId];

          // Track moving homing target while walking toward it
          if (order.homingTarget?.kind === 'enemy') {
            const e = enemies.get(order.homingTarget.id);
            if (e && e.alive) {
              order.targetPoint.copy(e.root.position);
            } else {
              order.homingTarget = null;
            }
          } else if (order.homingTarget?.kind === 'wildman') {
            const w = wildmen.get(order.homingTarget.id);
            if (w) {
              order.targetPoint.copy(w.root.position);
            } else {
              order.homingTarget = null;
            }
          }

          // Update pulsing target marker on the ground
          const ts = terrain.sampleHeight(order.targetPoint.x, order.targetPoint.z);
          pendingSpellRing.visible = true;
          pendingSpellRing.position.set(
            order.targetPoint.x,
            (ts ? ts.y : order.targetPoint.y) + 0.08,
            order.targetPoint.z,
          );
          pendingSpellRingMat.color.setHex(def.colorHex);
          const pulse = 0.92 + Math.sin(elapsed * 7.5) * 0.14;
          pendingSpellRing.scale.setScalar(pulse);

          if (isPointWithinSpellRange(order.spellId, order.targetPoint)) {
            waypoints = [];
            if (spellCharges[order.spellId] <= 0) {
              pendingSpellOrder = null;
              pendingSpellRing.visible = false;
            } else if (spellCooldowns[order.spellId] <= 0.05) {
              pendingSpellOrder = null;
              pendingSpellRing.visible = false;
              const res = executeSpellCast(
                order.spellId,
                order.targetPoint,
                order.hooks,
                order.homingTarget,
                order.earthquakeOrientation ?? earthquakeOrientation,
              );
              if (order.spellId === 'lightning') {
                context.onPlayLightningCharge?.();
              } else {
                context.onPlaySpellCast?.(order.spellId, order.targetPoint);
              }
              if (res.notice) context.onNotice(res.notice);
            }
          } else {
            order.repathTimer -= dt;
            if (waypoints.length === 0) {
              // Retry once in case moving target shifted; otherwise cancel if unreachable
              if (!commandWalkTowardSpellTarget(order.spellId, order.targetPoint)) {
                pendingSpellOrder = null;
                pendingSpellRing.visible = false;
                context.onNotice(
                  `Target is unreachable â€” outside ${def.name} Range ${def.rangeDisplay}.`,
                );
              }
            } else if (order.homingTarget && order.repathTimer <= 0) {
              order.repathTimer = 0.5;
              commandWalkTowardSpellTarget(order.spellId, order.targetPoint);
            }
          }
        } else {
          pendingSpellRing.visible = false;
        }

        // General melee self-defense strike against foes & Nature Wildmen closing in (only when outside a Guard Tower)
        generalAttackCooldown = Math.max(0, generalAttackCooldown - dt);
        if (generalAttackCooldown <= 0 && !garrisonedTowerId) {
          let struckMelee = false;
          for (const enemy of enemies.values()) {
            if (!enemy.alive || enemy.airborne.active || allyTeams[enemy.team]) continue;
            if (enemy.root.position.distanceTo(generalRoot.position) <= 1.85) {
              generalAttackCooldown = GENERAL_ATTACK_COOLDOWN;
              setGeneralFacingToward(
                enemy.root.position.x - generalRoot.position.x,
                enemy.root.position.z - generalRoot.position.z,
              );
              attackAnimTimer = 0.42;
              generalCombatHpTimer = 2.4;
              const genDmg = computeCombatDamage(
                GENERAL_STRENGTH,
                ENEMY_WEAK_SCALE,
                1,
              );
              damageEnemy(enemy.id, genDmg, 1);
              emitSpatialPunch(generalRoot.position);
              struckMelee = true;
              break;
            }
          }
          if (!struckMelee) {
            for (const w of Array.from(wildmen.values())) {
              if (w.airborne.active) continue;
              if (w.root.position.distanceTo(generalRoot.position) <= 1.85) {
                generalAttackCooldown = GENERAL_ATTACK_COOLDOWN;
                setGeneralFacingToward(
                  w.root.position.x - generalRoot.position.x,
                  w.root.position.z - generalRoot.position.z,
                );
                attackAnimTimer = 0.42;
                generalCombatHpTimer = 2.4;
                const genDmg = computeCombatDamage(
                  GENERAL_STRENGTH,
                  KNIGHT_WEAK_SCALE,
                  1,
                );
                damageWildman(w.id, genDmg);
                emitSpatialPunch(generalRoot.position);
                break;
              }
            }
          }
        }

        // Pick 8-directional sprite frame based on current General action
        const { dir, flipX } = computeCameraRelativeFacing(camera);
        lastGeneralAnimDir = dir;
        lastGeneralAnimFlipX = flipX;
        generalSpriteMat.color.setHex(
          blastArcaneCastTimer > 0
            ? isWaterShamanVariant(playerGeneralVariant)
              ? 0x8ceeff
              : 0xd6c2ff
            : generalSoakedTimer > 0
              ? 0x9be8ff
              : 0xffffff,
        );
        if (reincarnateAnimTimer > 0) {
          lastGeneralAnimState = 'reincarnate';
          const count = generalAtlas.getFrameCount('reincarnate', dir);
          const idx = Math.min(
            count - 1,
            Math.max(
              0,
              Math.floor(((0.65 - reincarnateAnimTimer) / 0.65) * count),
            ),
          );
          generalAtlas.applyFrame('reincarnate', dir, idx, false);
        } else if (castAnimTimer > 0) {
          lastGeneralAnimState = 'cast';
          const count = generalAtlas.getFrameCount('cast', dir);
          const idx = Math.min(
            count - 1,
            Math.max(0, Math.floor(((0.85 - castAnimTimer) / 0.85) * count)),
          );
          generalAtlas.applyFrame('cast', dir, idx, flipX);
        } else if (attackAnimTimer > 0) {
          lastGeneralAnimState = 'attack';
          const count = generalAtlas.getFrameCount('attack', dir);
          const idx = Math.min(
            count - 1,
            Math.max(
              0,
              Math.floor(((0.42 - attackAnimTimer) / 0.42) * count),
            ),
          );
          generalAtlas.applyFrame('attack', dir, idx, flipX);
        } else if (isMoving || waypoints.length > 0) {
          lastGeneralAnimState = 'walk';
          const count = generalAtlas.getFrameCount('walk', dir);
          const walkStep = Math.floor(elapsed * 11.0) % count;
          generalAtlas.applyFrame('walk', dir, walkStep, flipX);
        } else {
          lastGeneralAnimState = 'idle';
          const count = generalAtlas.getFrameCount('idle', dir);
          const idleStep = Math.floor(elapsed * 2.4) % count;
          generalAtlas.applyFrame('idle', dir, idleStep, flipX);
        }
      }

      if (status === 'alive') {
        // Passive gentle regeneration when out of danger
        if (hp > 0 && hp < GENERAL_MAX_HP) {
          hp = Math.min(GENERAL_MAX_HP, hp + 0.35 * dt);
        }

        // Show billboard HP bar only while actively attacking or in combat
        generalHpBg.visible = generalCombatHpTimer > 0 || attackAnimTimer > 0;
        if (generalHpBg.visible) {
          generalHpBg.quaternion.copy(camera.quaternion);
          const pct = hp / GENERAL_MAX_HP;
          generalHpFill.scale.x = Math.max(0.001, pct);
          generalHpFill.position.x = -(1 - pct) * 0.66;
          generalHpFillMat.color.setHex(
            pct > 0.5 ? 0x5ae69f : pct > 0.25 ? 0xf6c959 : 0xef5350,
          );
        }

        // Selection / hover rings & Team 1 Black glow aura around the Water Shaman
        selectAnim = THREE.MathUtils.damp(selectAnim, selected ? 1 : 0, 14, dt);
        if (selectAnim > 0.01 && !garrisonedTowerId) {
          const isGeneralActive =
            waypoints.length > 0 ||
            castAnimTimer > 0 ||
            attackAnimTimer > 0 ||
            activeSpell !== null ||
            generalAirborne.active;
          selectRing.visible = true;
          selectPulseRing.visible = true;
          generalSelectGlowSprite.visible = true;
          const phase = elapsed * (isGeneralActive ? 6.0 : 3.2);
          const wave = 0.5 + 0.5 * Math.sin(phase);
          const breath = selected
            ? 1 + Math.sin(phase) * (isGeneralActive ? 0.055 : 0.03)
            : 1;
          const ringOpacity = isGeneralActive
            ? 0.54 + 0.42 * wave
            : 0.74 + 0.22 * wave;
          selectRing.scale.setScalar(selectAnim * breath);
          selectRingMat.opacity = ringOpacity * selectAnim;

          const pulseT = (elapsed * (isGeneralActive ? 1.5 : 0.78)) % 1;
          selectPulseRing.scale.setScalar(
            selectAnim * (0.94 + pulseT * (isGeneralActive ? 0.44 : 0.24)),
          );
          selectPulseMat.opacity =
            (1 - pulseT) * (isGeneralActive ? 0.62 : 0.34) * selectAnim;

          const glowBreath = 1 + Math.sin(phase) * (isGeneralActive ? 0.075 : 0.045);
          generalSelectGlowSprite.position.y = generalSprite.position.y + 1.25;
          generalSelectGlowSprite.scale.set(
            2.95 * selectAnim * glowBreath,
            3.25 * selectAnim * glowBreath,
            1,
          );
          generalSelectGlowMat.opacity = (0.8 + 0.18 * wave) * selectAnim;
        } else {
          selectRing.visible = false;
          selectPulseRing.visible = false;
          generalSelectGlowSprite.visible = false;
          generalSelectGlowMat.opacity = 0;
        }
        hoverRing.visible = hovered && !selected && !garrisonedTowerId;

        // Mystical Force Spell Range Aura around the General â€” ALWAYS projected on the ground
        // surface (even when garrisoned high atop a Guard Tower or airborne from Blast!)
        if (activeSpell && Number.isFinite(getEffectiveSpellRange(activeSpell))) {
          setSpellAuraVisible(true);
          auraCurrentRadius = THREE.MathUtils.damp(
            auraCurrentRadius,
            getEffectiveSpellRange(activeSpell),
            10,
            dt,
          );
          const gx = generalRoot.position.x;
          const gz = generalRoot.position.z;
          const auraGroundSample = terrain.sampleHeight(gx, gz);
          const auraGroundY = auraGroundSample ? auraGroundSample.y : waterY;
          auraGroup.position.set(gx, auraGroundY, gz);
          auraDisc.scale.setScalar(auraCurrentRadius);
          auraDiscMat.opacity = 0;
          auraOuterMat.opacity = 0.32 + Math.sin(elapsed * 4.2) * 0.08;

          // Update flat-mode placement (when matrixAutoUpdate is still true) and 3D sphere-conform spec
          if (auraOuter.matrixAutoUpdate) {
            auraOuter.position.set(gx, auraGroundY + 0.14, gz);
            auraOuter.scale.setScalar(auraCurrentRadius);
          }
          if (auraInner.matrixAutoUpdate) {
            auraInner.position.set(gx, auraGroundY + 0.13, gz);
            auraInner.scale.setScalar(auraCurrentRadius);
          }
          const outerSpec = auraOuter.userData.sphereConform as
            | { cx: number; cz: number; scale: number; dirty: boolean }
            | undefined;
          if (outerSpec) {
            const moved =
              Math.abs(outerSpec.cx - gx) > 0.01 ||
              Math.abs(outerSpec.cz - gz) > 0.01 ||
              Math.abs(outerSpec.scale - auraCurrentRadius) > 0.01;
            if (moved) {
              outerSpec.cx = gx;
              outerSpec.cz = gz;
              outerSpec.scale = auraCurrentRadius;
              outerSpec.dirty = true;
            }
          }
          const innerSpec = auraInner.userData.sphereConform as
            | { cx: number; cz: number; scale: number; dirty: boolean }
            | undefined;
          if (innerSpec) {
            const moved =
              Math.abs(innerSpec.cx - gx) > 0.01 ||
              Math.abs(innerSpec.cz - gz) > 0.01 ||
              Math.abs(innerSpec.scale - auraCurrentRadius) > 0.01;
            if (moved) {
              innerSpec.cx = gx;
              innerSpec.cz = gz;
              innerSpec.scale = auraCurrentRadius;
              innerSpec.dirty = true;
            }
          }

          for (let i = 0; i < auraMotes.length; i++) {
            const angle = elapsed * 0.55 + (i / auraMotes.length) * Math.PI * 2;
            const r = auraCurrentRadius;
            auraMotes[i].position.set(
              Math.cos(angle) * r,
              0.32 + Math.sin(elapsed * 3.2 + i) * 0.14,
              Math.sin(angle) * r,
            );
            auraMotes[i].rotation.y = elapsed * 2 + i;
          }
          for (let i = 0; i < auraSmokeWisps.length; i++) {
            const phase = elapsed * 0.16 + (i / auraSmokeWisps.length) * Math.PI * 2;
            const wobble = Math.sin(elapsed * 0.8 + i * 1.7);
            const r = auraCurrentRadius * (0.88 + Math.sin(phase * 1.4) * 0.035);
            const wisp = auraSmokeWisps[i];
            wisp.visible = true;
            wisp.position.set(
              Math.cos(phase) * r,
              0.22 + (wobble + 1) * 0.36,
              Math.sin(phase) * r,
            );
            wisp.rotation.y = -phase * 0.7;
            const size = 5.5 + (wobble + 1) * 1.2;
            wisp.scale.set(size, 1, size * 0.72);
          }
        } else {
          setSpellAuraVisible(false);
          auraCurrentRadius = 0.5;
        }
      }
    }

    // Wildmen: airborne knockback/drowning/700 fall dmg, Strength 2 aggro, or tree foraging
    for (const w of Array.from(wildmen.values())) {
      w.attackCooldown = Math.max(0, w.attackCooldown - dt);
      if (w.magicalShieldTimer > 0) {
        w.magicalShieldTimer = Math.max(0, w.magicalShieldTimer - dt);
      }
      w.shieldMesh.visible = w.magicalShieldTimer > 0;
      if (w.shieldMesh.visible) {
        w.shieldMesh.scale.setScalar(
          0.95 + Math.sin(elapsed * 5 + w.animSeed) * 0.06,
        );
      }

      if (w.airborne.active) {
        const nx = THREE.MathUtils.clamp(
          w.root.position.x + w.airborne.vx * dt,
          -(WORLD_HALF - 1.2),
          WORLD_HALF - 1.2,
        );
        const nz = THREE.MathUtils.clamp(
          w.root.position.z + w.airborne.vz * dt,
          WORLD_MIN_Z + 1.2,
          WORLD_MAX_Z - 1.2,
        );
        w.airborne.vy -= BLAST_GRAVITY * dt;
        w.airborne.worldY += w.airborne.vy * dt;

        const sample = terrain.sampleHeight(nx, nz);
        const overWater = !sample || sample.word <= seaLevelWord + 8;

        if (overWater) {
          w.root.position.set(nx, waterY, nz);
          const hAbove = Math.max(0, w.airborne.worldY - waterY);
          w.sprite.position.y = 0.02 + hAbove;
          w.hitMesh.position.y = 1.0 + hAbove;
          w.shadowMesh.scale.setScalar(Math.max(0.3, 0.8 - hAbove * 0.07));
          setWildmanFacingToward(w, w.airborne.vx, w.airborne.vz);
          const { dir, flipX } = computeWildmanCameraFacing(w, camera);
          const count = wildmanAtlas.getFrameCount('flail', dir);
          const frameIdx = Math.floor((elapsed + w.animSeed) * 10) % count;
          wildmanAtlas.applyFrameToGeometry(
            w.spriteGeo,
            w.spriteCache,
            'flail',
            dir,
            frameIdx,
            flipX,
          );

          if (w.airborne.worldY <= waterY && w.airborne.vy <= 0) {
            spawnWaterSplash(nx, waterY, nz);
            context.onPlayWaterSplash?.({ x: nx, z: nz });
            context.onNotice('Wildman was launched into the water and drowned!', {
              involvesPlayer: false,
            });
            disposeWildmanEntity(w);
            wildmen.delete(w.id);
            continue;
          }
        } else {
          w.root.position.set(nx, sample.y, nz);
          const hAbove = Math.max(0, w.airborne.worldY - sample.y);
          w.sprite.position.y = 0.02 + hAbove;
          w.hitMesh.position.y = 1.0 + hAbove;
          w.shadowMesh.scale.setScalar(Math.max(0.35, 0.8 - hAbove * 0.07));
          setWildmanFacingToward(w, w.airborne.vx, w.airborne.vz);
          const { dir, flipX } = computeWildmanCameraFacing(w, camera);
          const count = wildmanAtlas.getFrameCount('airborne', dir);
          const frameIdx = Math.floor((elapsed + w.animSeed) * 12) % count;
          wildmanAtlas.applyFrameToGeometry(
            w.spriteGeo,
            w.spriteCache,
            'airborne',
            dir,
            frameIdx,
            flipX,
          );

          if (w.airborne.worldY <= sample.y && w.airborne.vy <= 0) {
            w.airborne.active = false;
            w.sprite.position.y = 0.02;
            w.hitMesh.position.y = 1.0;
            w.shadowMesh.scale.setScalar(0.8);
            spawnSpellVfx('fall_impact', w.root.position);
            if (w.airborne.pendingFallDamage > 0) {
              const died = damageWildman(w.id, w.airborne.pendingFallDamage);
              if (died) {
                context.onNotice(
                  `Wildman killed on impact (${BLAST_FALL_DAMAGE_DISPLAY} fall damage)!`,
                  { involvesPlayer: false },
                );
                continue;
              }
            }
          }
        }
        continue;
      }

      // "Nature" Team Wildmen: hostile toward ALL followers AND ALL Generals from every tribe!
      let aggroPos: THREE.Vector3 | null = null;
      let aggroKind: 'general' | 'knight' | 'enemy' | null = null;
      let aggroKnightId: string | null = null;
      let aggroEnemyId: string | null = null;
      let bestAggroDist = WILDMAN_AGGRO_RADIUS;

      if (w.root.position.distanceTo(w.home) <= WILDMAN_LEASH_RADIUS) {
        if (status === 'alive' && !generalAirborne.active && !garrisonedTowerId) {
          const dg = w.root.position.distanceTo(generalRoot.position);
          if (dg < bestAggroDist) {
            bestAggroDist = dg;
            aggroPos = generalRoot.position;
            aggroKind = 'general';
          }
        }
        for (const k of context.outdoorKnights) {
          const dk = w.root.position.distanceTo(k.position);
          if (dk < bestAggroDist) {
            bestAggroDist = dk;
            aggroPos = k.position;
            aggroKind = 'knight';
            aggroKnightId = k.id;
            aggroEnemyId = null;
          }
        }
        for (const enemy of enemies.values()) {
          if (!enemy.alive || enemy.airborne.active) continue;
          const de = w.root.position.distanceTo(enemy.root.position);
          if (de < bestAggroDist) {
            bestAggroDist = de;
            aggroPos = enemy.root.position;
            aggroKind = 'enemy';
            aggroEnemyId = enemy.id;
            aggroKnightId = null;
          }
        }
      }

      if (aggroPos && aggroKind) {
        const dx = aggroPos.x - w.root.position.x;
        const dz = aggroPos.z - w.root.position.z;
        const distToTarget = Math.hypot(dx, dz);
        setWildmanFacingToward(w, dx, dz);
        const { dir, flipX } = computeWildmanCameraFacing(w, camera);

        if (distToTarget > 1.48) {
          w.sprite.position.y = 0.02;
          const step = 3.55 * dt;
          const nx = w.root.position.x + (dx / distToTarget) * step;
          const nz = w.root.position.z + (dz / distToTarget) * step;
          const s = terrain.sampleHeight(nx, nz);
          if (s && s.walkable && !context.isBlockedByWall(nx, nz)) {
            w.root.position.set(nx, s.y, nz);
          }
          const count = wildmanAtlas.getFrameCount('walk', dir);
          const walkStep = Math.floor((elapsed + w.animSeed) * 10) % count;
          wildmanAtlas.applyFrameToGeometry(
            w.spriteGeo,
            w.spriteCache,
            'walk',
            dir,
            walkStep,
            flipX,
          );
        } else {
          const count = wildmanAtlas.getFrameCount('attack', dir);
          const strikeStep = Math.floor((elapsed + w.animSeed) * 7.5) % count;
          wildmanAtlas.applyFrameToGeometry(
            w.spriteGeo,
            w.spriteCache,
            'attack',
            dir,
            strikeStep,
            flipX,
          );
          w.sprite.position.y = 0.02;

          if (w.attackCooldown <= 0) {
            w.attackCooldown = WILDMAN_ATTACK_COOLDOWN;
            emitSpatialPunch(w.root.position);
            if (aggroKind === 'general' && status === 'alive') {
              const dmg = computeCombatDamage(
                WILDMAN_STRENGTH,
                GENERAL_WEAK_SCALE,
                1,
              );
              hp = Math.max(0, hp - dmg);
              generalCombatHpTimer = 2.4;
              if (hp <= 0) {
                handleGeneralKilled(
                  context,
                  `${WILDMAN_TEAM_NAME} Wildmen overwhelmed your Water Shaman!`,
                );
              }
            } else if (aggroKind === 'knight' && aggroKnightId) {
              const dmg = computeCombatDamage(
                WILDMAN_STRENGTH,
                KNIGHT_WEAK_SCALE,
                1,
              );
              context.onDamageKnight(aggroKnightId, dmg, {
                kind: 'wildman',
                id: w.id,
              });
            } else if (aggroKind === 'enemy' && aggroEnemyId) {
              const targetEnemy = enemies.get(aggroEnemyId);
              if (targetEnemy && targetEnemy.alive) {
                const targetWeakScale = targetEnemy.isGeneral
                  ? GENERAL_WEAK_SCALE
                  : targetEnemy.role === 'warrior'
                    ? WARRIOR_WEAK_SCALE
                    : targetEnemy.role === 'firewarrior'
                      ? FIREWARRIOR_WEAK_SCALE
                      : ENEMY_WEAK_SCALE;
                const dmg = computeCombatDamage(
                  WILDMAN_STRENGTH,
                  targetWeakScale,
                  1,
                );
                const killed = damageEnemy(targetEnemy.id, dmg);
                if (killed && targetEnemy.isGeneral) {
                  context.onNotice(
                    `${WILDMAN_TEAM_NAME} Wildmen slew the ${getTeamLabel(targetEnemy.team)}!`,
                    { involvesPlayer: false },
                  );
                }
              }
            }
          }
        }
        continue;
      }

      const dist = w.root.position.distanceTo(w.target);
      if (dist < 0.28) {
        w.waitTimer -= dt;
        const nearbyTree = context.findNearestStandingTree(w.root.position, 2.55);
        if (nearbyTree) {
          setWildmanFacingToward(
            w,
            nearbyTree.position.x - w.root.position.x,
            nearbyTree.position.z - w.root.position.z,
          );
          const { dir, flipX } = computeWildmanCameraFacing(w, camera);
          const count = wildmanAtlas.getFrameCount('forage', dir);
          const eatFrame = Math.floor((elapsed + w.animSeed) * 4.5) % count;
          wildmanAtlas.applyFrameToGeometry(
            w.spriteGeo,
            w.spriteCache,
            'forage',
            dir,
            eatFrame,
            flipX,
          );
          w.sprite.position.y = 0.02;

          w.eatNudgeTimer -= dt;
          if (w.eatNudgeTimer <= 0) {
            w.eatNudgeTimer = 1.15 + Math.random() * 0.65;
            context.onRustleTree(nearbyTree.id);
            const screenPos = w.root.position.clone().project(camera);
            if (
              Math.abs(screenPos.x) <= 1.05 &&
              Math.abs(screenPos.y) <= 1.05 &&
              screenPos.z >= -1 &&
              screenPos.z <= 1
            ) {
              const dist = w.root.position.distanceTo(camera.position);
              const vol = THREE.MathUtils.clamp(1.08 - dist / 65, 0.35, 0.88);
              context.onPlayWildmanEat?.(vol, w.root.position);
            }
          }
        } else {
          w.sprite.position.y = 0.02;
          const { dir, flipX } = computeWildmanCameraFacing(w, camera);
          wildmanAtlas.applyFrameToGeometry(
            w.spriteGeo,
            w.spriteCache,
            'stand',
            dir,
            0,
            flipX,
          );
        }

        if (w.waitTimer <= 0) {
          const forageTree =
            Math.random() < 0.68
              ? context.findNearestStandingTree(w.home, 8.5)
              : null;
          let tx = w.home.x;
          let tz = w.home.z;
          if (forageTree) {
            const ang = Math.random() * Math.PI * 2;
            const standDist = 1.35 + Math.random() * 0.45;
            tx = forageTree.position.x + Math.cos(ang) * standDist;
            tz = forageTree.position.z + Math.sin(ang) * standDist;
          } else {
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.5 + Math.random() * 3.8;
            tx = w.home.x + Math.cos(ang) * rad;
            tz = w.home.z + Math.sin(ang) * rad;
          }
          const s = terrain.sampleHeight(tx, tz);
          if (s && s.walkable) {
            w.target.set(tx, s.y, tz);
          }
          w.waitTimer = forageTree
            ? 3.8 + Math.random() * 2.8
            : 1.8 + Math.random() * 2.2;
        }
      } else {
        w.sprite.position.y = 0.02;
        const dx = w.target.x - w.root.position.x;
        const dz = w.target.z - w.root.position.z;
        const step = 2.1 * dt;
        w.root.position.x += (dx / dist) * step;
        w.root.position.z += (dz / dist) * step;
        const s = terrain.sampleHeight(w.root.position.x, w.root.position.z);
        if (s) w.root.position.y = s.y;
        setWildmanFacingToward(w, dx, dz);
        const { dir, flipX } = computeWildmanCameraFacing(w, camera);
        const count = wildmanAtlas.getFrameCount('walk', dir);
        const walkStep = Math.floor((elapsed + w.animSeed) * 7.5) % count;
        wildmanAtlas.applyFrameToGeometry(
          w.spriteGeo,
          w.spriteCache,
          'walk',
          dir,
          walkStep,
          flipX,
        );
      }
    }

    // Team 2 Red Wizard / Fire Giant Reincarnation & Elimination Check
    if (enemyGeneralReincarnating) {
      if (armageddonConfig ? elderTempleDestroyed : countLiveTeam2Followers() <= 0) {
        endGameForTeam('team2', context.onNotice);
      } else {
        enemyReincarnateTimer -= dt;
        enemyReincarnateBeamGroup.rotation.y = -elapsed * 2.2;
        enemyBeamMat.opacity = 0.35 + Math.sin(elapsed * 8) * 0.14;
        if (enemyReincarnateTimer <= 0) {
          enemyGeneralReincarnating = false;
          enemyReincarnateTimer = 0;
          enemyReincarnateBeamGroup.visible = false;
          const spawnX = armageddonConfig ? elderTempleWorldPos.x : enemySpawnPoint.x;
          const spawnZ = armageddonConfig
            ? elderTempleWorldPos.z + 2.4
            : enemySpawnPoint.z + 0.25;
          spawnEnemy(spawnX, spawnZ, true, true, 0, 2);
          convertWildmenInSpawnArea(2, spawnX, spawnZ, undefined, context.onNotice, true);
          context.onNotice(
            armageddonConfig
              ? 'FIRE GIANT has reincarnated at the Temple! Topple the Temple to end its reign!'
              : "Team 2's Red Wizard has reincarnated at her Spawn Point!",
            armageddonConfig ? undefined : { involvesPlayer: false },
          );
        }
      }
    } else if (
      !gameOver &&
      team2HadUnits &&
      !hasLiveTeamGeneral(2) &&
      (armageddonConfig ? elderTempleDestroyed : countLiveTeam2Followers() <= 0)
    ) {
      endGameForTeam('team2', context.onNotice);
    }

    // Team 3 Sunlight Wizard Reincarnation at Team 3's General Spawn Area
    if (team3GeneralReincarnating) {
      team3ReincarnateTimer -= dt;
      team3ReincarnateBeamGroup.rotation.y = elapsed * 2.2;
      team3BeamMat.opacity = 0.35 + Math.sin(elapsed * 8) * 0.14;
      if (team3ReincarnateTimer <= 0) {
        team3GeneralReincarnating = false;
        team3ReincarnateTimer = 0;
        team3ReincarnateBeamGroup.visible = false;
        spawnEnemy(team3SpawnPoint.x, team3SpawnPoint.z + 0.25, true, true, 0, 3);
        convertWildmenInSpawnArea(
          3,
          team3SpawnPoint.x,
          team3SpawnPoint.z,
          undefined,
          context.onNotice,
          true,
        );
        context.onNotice(
          "Team 3's Sunlight Wizard has reincarnated at their Spawn Area!",
          { involvesPlayer: false },
        );
      }
    }

    // Team 4 Loki Reincarnation at Team 4's General Spawn Area
    if (team4GeneralReincarnating) {
      team4ReincarnateTimer -= dt;
      team4ReincarnateBeamGroup.rotation.y = elapsed * 2.2;
      team4BeamMat.opacity = 0.35 + Math.sin(elapsed * 8) * 0.14;
      if (team4ReincarnateTimer <= 0) {
        team4GeneralReincarnating = false;
        team4ReincarnateTimer = 0;
        team4ReincarnateBeamGroup.visible = false;
        spawnEnemy(team4SpawnPoint.x, team4SpawnPoint.z + 0.25, true, true, 0, 4);
        convertWildmenInSpawnArea(
          4,
          team4SpawnPoint.x,
          team4SpawnPoint.z,
          undefined,
          context.onNotice,
          true,
        );
        context.onNotice(
          "Team 4's Loki has reincarnated at their Spawn Area!",
          { involvesPlayer: false },
        );
      }
    }

    // Teams 5â€“8 General Reincarnation at each active tribe's Spawn Area
    for (const tid of EXTRA_RIVAL_TEAMS) {
      const slot = extraReincarnateBeams[tid];
      if (!slot.active || !slot.reincarnating) continue;
      slot.timer -= dt;
      slot.group.rotation.y = elapsed * 2.2;
      slot.mat.opacity = 0.35 + Math.sin(elapsed * 8) * 0.14;
      if (slot.timer <= 0) {
        slot.reincarnating = false;
        slot.timer = 0;
        slot.group.visible = false;
        spawnEnemy(slot.spawnPoint.x, slot.spawnPoint.z + 0.25, true, true, 0, tid);
        convertWildmenInSpawnArea(
          tid,
          slot.spawnPoint.x,
          slot.spawnPoint.z,
          undefined,
          context.onNotice,
          true,
        );
        context.onNotice(
          `Team ${tid}'s ${RIVAL_TEAM_NAMES[tid].genLabel} has reincarnated at their Spawn Area!`,
          { involvesPlayer: false },
        );
      }
    }

    // Helper functions for smart AI tribe spawns, Hut site rings, and strategic lane Guard Tower sites
    const getTribeSpawnPoint = (team: AllTeamId): THREE.Vector3 => {
      if (team === 1) return spawnPoint;
      if (team === 2) return enemySpawnPoint;
      if (team === 3) return team3SpawnPoint;
      if (team === 4) return team4SpawnPoint;
      return extraReincarnateBeams[team as ExtraRivalTeamId].spawnPoint;
    };

    const getTeamAccentColor = (team: RivalTeamId): string =>
      RIVAL_TEAM_NAMES[team].accent;

    const allBuildings = context.buildings ?? [];
    const advancedAiBuildingIdsThisFrame = new Set<string>();
    const getTeamBuildingCounts = (team: RivalTeamId) => {
      let hutsTotal = 0;
      let completedHuts = 0;
      let hutStageSum = 0;
      let housedOccupants = 0;
      let towersTotal = 0;
      let warriorHutsTotal = 0;
      let completedWarriorHuts = 0;
      let firewarriorHutsTotal = 0;
      let completedFirewarriorHuts = 0;
      let completedTowers = 0;
      let garrisonedFirewarriorTowers = 0;
      const unfinished: AiBuildingInfo[] = [];
      const upgradeableHuts: AiBuildingInfo[] = [];
      const completedHutList: AiBuildingInfo[] = [];
      const completedTowerList: AiBuildingInfo[] = [];
      const ungarrisonedTowers: AiBuildingInfo[] = [];
      for (const b of allBuildings) {
        if (b.team !== team) continue;
        if (b.kind === 'hut') {
          hutsTotal++;
          if (b.stage > 0) {
            completedHuts++;
            completedHutList.push(b);
            hutStageSum += b.stage;
            housedOccupants += b.enemyOccupants ?? 1;
            if (
              b.stage < HUT_MAX_LEVEL &&
              (b.frontWoodCount ?? 0) < HUT_UPGRADE_WOOD_COST &&
              !b.doorBlockedByTree
            ) {
              upgradeableHuts.push(b);
            }
          } else {
            unfinished.push(b);
          }
        } else if (b.kind === 'guard_tower') {
          towersTotal++;
          if (b.stage === 0) {
            unfinished.push(b);
          } else {
            completedTowers++;
            completedTowerList.push(b);
            if (b.garrisonRole === 'firewarrior') {
              garrisonedFirewarriorTowers++;
            } else if (!b.garrisonRole) {
              ungarrisonedTowers.push(b);
            }
          }
        } else if (b.kind === 'warrior_hut') {
          warriorHutsTotal++;
          if (b.stage > 0) completedWarriorHuts++;
          else unfinished.push(b);
        } else if (b.kind === 'firewarrior_hut') {
          firewarriorHutsTotal++;
          if (b.stage > 0) completedFirewarriorHuts++;
          else unfinished.push(b);
        }
      }
      return {
        hutsTotal,
        completedHuts,
        hutStageSum,
        housedOccupants,
        towersTotal,
        completedTowers,
        garrisonedFirewarriorTowers,
        warriorHutsTotal,
        completedWarriorHuts,
        firewarriorHutsTotal,
        completedFirewarriorHuts,
        unfinished,
        upgradeableHuts,
        completedHutList,
        completedTowerList,
        ungarrisonedTowers,
      };
    };

    const getTeamTotalPopulation = (team: RivalTeamId): number => {
      const stats = getTeamBuildingCounts(team);
      return Math.min(
        MAX_TRIBE_POPULATION,
        countLiveTeamFollowers(team) + stats.housedOccupants,
      );
    };

    // Refresh total capped team populations (outdoor followers + housed hut occupants, max 199)
    for (const tid of ALL_RIVAL_TEAMS) {
      if (tid >= 5 && !extraReincarnateBeams[tid as ExtraRivalTeamId].active) {
        lastTeamTotalPop[tid] = 0;
      } else {
        lastTeamTotalPop[tid] = getTeamTotalPopulation(tid);
      }
    }

    const hasBuildingNear = (x: number, z: number, minDist: number): boolean => {
      for (const b of allBuildings) {
        if (Math.hypot(b.position.x - x, b.position.z - z) < minDist) {
          return true;
        }
      }
      return false;
    };

    const getNearestHostileBase = (team: RivalTeamId): THREE.Vector3 => {
      const home = getTribeSpawnPoint(team);
      let bestTarget: THREE.Vector3 | null = null;
      let bestDist = Infinity;

      // Check Team 1 (player) base if hostile
      if (!areTeamsAllied(team, 1)) {
        const d = home.distanceTo(spawnPoint);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = spawnPoint;
        }
      }

      // Check all active hostile rival bases
      for (const otherTeam of ALL_RIVAL_TEAMS) {
        if (otherTeam === team || areTeamsAllied(team, otherTeam)) continue;
        if (
          otherTeam >= 5 &&
          !extraReincarnateBeams[otherTeam as ExtraRivalTeamId].active
        ) {
          continue;
        }
        const otherPos = getTribeSpawnPoint(otherTeam);
        const d = home.distanceTo(otherPos);
        if (d > 4 && d < bestDist) {
          bestDist = d;
          bestTarget = otherPos;
        }
      }

      return (
        bestTarget ?? new THREE.Vector3(LEVEL1_CENTER_X, home.y, LEVEL1_CENTER_Z)
      );
    };

    const hasClaimedBuildTargetNear = (
      team: RivalTeamId,
      x: number,
      z: number,
      minDist: number,
    ): boolean => {
      for (const mate of enemies.values()) {
        if (!mate.alive || mate.isGeneral || mate.team !== team) continue;
        if (!mate.aiBuildTargetPos) continue;
        if (
          Math.hypot(mate.aiBuildTargetPos.x - x, mate.aiBuildTargetPos.z - z) <
          minDist
        ) {
          return true;
        }
      }
      return false;
    };

    const hasHutFootprintConflict = (
      x: number,
      z: number,
      isFirewarriorHut: boolean,
    ): boolean => {
      const halfNew = isFirewarriorHut ? 4.0 : 3.0;
      for (const b of allBuildings) {
        const dx = Math.abs(x - b.position.x);
        const dz = Math.abs(z - b.position.z);
        if (b.kind === 'guard_tower') {
          const boxLim = isFirewarriorHut ? 5.9 : 4.9;
          const radLim = isFirewarriorHut ? 6.4 : 5.4;
          if (dx < boxLim && dz < boxLim && Math.hypot(dx, dz) < radLim) {
            return true;
          }
        } else {
          const halfOther = b.kind === 'firewarrior_hut' ? 4.0 : 3.0;
          const minSpacing = halfNew + halfOther - 0.1;
          if (dx < minSpacing && dz < minSpacing) {
            return true;
          }
        }
      }
      return false;
    };

    const isWaterOrDropAt = (x: number, z: number, refY: number): boolean => {
      const s = terrain.sampleHeight(x, z);
      if (!s || !s.walkable || s.word <= seaLevelWord + 12) return true;
      return s.y < refY - 1.15;
    };

    const isNarrowBridgeNeckAt = (
      sx: number,
      sz: number,
      refY: number,
    ): boolean => {
      // Narrow causeway running East-West (water/drop on both North & South flanks)
      const ewBridge =
        (isWaterOrDropAt(sx, sz - 8.5, refY) && isWaterOrDropAt(sx, sz + 8.5, refY)) ||
        (isWaterOrDropAt(sx, sz - 11.0, refY) && isWaterOrDropAt(sx, sz + 11.0, refY));
      if (ewBridge) return true;
      // Narrow causeway running North-South (water/drop on both West & East flanks)
      const nsBridge =
        (isWaterOrDropAt(sx - 8.5, sz, refY) && isWaterOrDropAt(sx + 8.5, sz, refY)) ||
        (isWaterOrDropAt(sx - 11.0, sz, refY) && isWaterOrDropAt(sx + 11.0, sz, refY));
      return nsBridge;
    };

    const buildParallelHutRowCandidates = (
      team: RivalTeamId,
      isFirewarriorHut: boolean,
    ): Array<{ x: number; z: number; rowRank: number; dist: number }> => {
      const home = getTribeSpawnPoint(team);
      const gridOriginX = Math.round(home.x / 2) * 2;
      const gridOriginZ = Math.round(home.z / 2) * 2;
      // Expand outward across the broad plateau behind spawn (+1, +2, +3, +4...)
      // as well as the front inner row (-1) just behind the Guard Tower ridge.
      const awayCenterZ = home.z >= LEVEL1_CENTER_Z ? 1 : -1;
      const colSignX = home.x >= LEVEL1_CENTER_X ? -1 : 1;
      const minSpawnClear = isFirewarriorHut ? 8.2 : 7.0;

      // Exact Populous-style parallel hut rows:
      // - 6.0 world units side-by-side along each straight X row
      // - 8.0 world units between parallel Z rows (clean 1-tile doorway walking alley)
      const colStep = isFirewarriorHut ? 8.0 : 6.0;
      const rowStep = 8.0;
      // Complete Row 0 beside the Reincarnation Site, then Row +1 behind it,
      // then the inner front Row -1 beside the tower rim, then march cleanly
      // outward Row +2, +3, +4, +5 across the entire plateau!
      const rowOrder = [0, 1, -1, 2, 3, 4, -2, 5, -3, 6, -4];
      const colOrder = [
        0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10,
        -10,
      ];

      const rowCandidates: Array<{
        x: number;
        z: number;
        rowRank: number;
        dist: number;
      }> = [];
      for (let ri = 0; ri < rowOrder.length; ri++) {
        const r = rowOrder[ri] * awayCenterZ;
        const oz = r * rowStep;
        for (let ci = 0; ci < colOrder.length; ci++) {
          const c = colOrder[ci] * colSignX;
          const ox = c * colStep;
          const dist = Math.hypot(ox, oz);
          if (dist < minSpawnClear || dist > 54) continue;
          rowCandidates.push({
            x: gridOriginX + ox,
            z: gridOriginZ + oz,
            rowRank: ri,
            dist,
          });
        }
      }
      // Strict row-by-row order: finish each parallel line cleanly before moving to the next!
      rowCandidates.sort((a, b) => {
        if (a.rowRank !== b.rowRank) return a.rowRank - b.rowRank;
        return a.dist - b.dist;
      });
      return rowCandidates;
    };

    const pickHomeHutCandidate = (
      team: RivalTeamId,
      _cursor: number,
      isFirewarriorHut = false,
      kindOverride?: 'hut' | 'warrior_hut' | 'firewarrior_hut',
    ): THREE.Vector3 | null => {
      const home = getTribeSpawnPoint(team);
      const buildingKind: 'hut' | 'warrior_hut' | 'firewarrior_hut' =
        kindOverride ?? (isFirewarriorHut ? 'firewarrior_hut' : 'hut');
      const minSpawnClear = isFirewarriorHut ? 8.2 : 7.0;
      const treeClearR = isFirewarriorHut ? 3.55 : 2.55;
      const footHalf = isFirewarriorHut ? 3.8 : 2.9;

      const isGoodRowHutPlot = (tx: number, tz: number): THREE.Vector3 | null => {
        const sx = Math.round(tx / 2) * 2;
        const sz = Math.round(tz / 2) * 2;
        if (Math.hypot(sx - home.x, sz - home.z) < minSpawnClear) return null;
        const s = terrain.sampleHeight(sx, sz);
        if (!s || !s.walkable) return null;
        // Keep huts on the home peninsula (never jump across a water bay or onto narrow bridges!)
        if (isNarrowBridgeNeckAt(sx, sz, s.y)) return null;
        for (const t of [0.35, 0.65]) {
          const ms = terrain.sampleHeight(
            home.x + (sx - home.x) * t,
            home.z + (sz - home.z) * t,
          );
          if (!ms || !ms.walkable || ms.word <= seaLevelWord + 10) return null;
        }
        if (hasClaimedBuildTargetNear(team, sx, sz, isFirewarriorHut ? 7.2 : 5.6)) {
          return null;
        }
        // Use the exact placement validator from huts.ts so chosen plots NEVER fail on arrival!
        if (context.canPlaceTeamBuildingAt) {
          if (!context.canPlaceTeamBuildingAt(sx, sz, buildingKind, false)) {
            return null;
          }
        } else {
          if (s.normal.y < 0.83) return null;
          const c1 = terrain.sampleHeight(sx - footHalf, sz - footHalf);
          const c2 = terrain.sampleHeight(sx + footHalf, sz - footHalf);
          const c3 = terrain.sampleHeight(sx - footHalf, sz + footHalf);
          const c4 = terrain.sampleHeight(sx + footHalf, sz + footHalf);
          if (
            !c1 || !c1.walkable || Math.abs(c1.y - s.y) > 0.68 ||
            !c2 || !c2.walkable || Math.abs(c2.y - s.y) > 0.68 ||
            !c3 || !c3.walkable || Math.abs(c3.y - s.y) > 0.68 ||
            !c4 || !c4.walkable || Math.abs(c4.y - s.y) > 0.68
          ) {
            return null;
          }
          if (hasHutFootprintConflict(sx, sz, isFirewarriorHut)) return null;
          if (context.findNearestStandingTree(new THREE.Vector3(sx, s.y, sz), treeClearR)) {
            return null;
          }
        }
        const pos = new THREE.Vector3(sx, s.y, sz);
        if (terrain.buildPath(home, pos).length === 0) return null;
        return pos;
      };

      const rowCandidates = buildParallelHutRowCandidates(team, isFirewarriorHut);

      for (let i = 0; i < rowCandidates.length; i++) {
        const cand = rowCandidates[i];
        const found = isGoodRowHutPlot(cand.x, cand.z);
        if (found) return found;
      }

      // Only allow an alternate +2 tile offset for the oversized 4x4 Firewarrior Hut
      // if all strict row-aligned slots are occupied (keeps regular hut rows razor-straight!).
      if (isFirewarriorHut) {
        for (const [ox, oz] of [
          [2, 0],
          [0, 2],
          [-2, 0],
          [0, -2],
        ] as const) {
          for (let i = 0; i < rowCandidates.length; i++) {
            const cand = rowCandidates[i];
            const found = isGoodRowHutPlot(cand.x + ox, cand.z + oz);
            if (found) return found;
          }
        }
      }

      return null;
    };

    const findTreeBlockingParallelHutRow = (
      team: RivalTeamId,
    ): { id: string; position: THREE.Vector3 } | null => {
      if (!context.canPlaceTeamBuildingAt) return null;
      const home = getTribeSpawnPoint(team);
      const rowCandidates = buildParallelHutRowCandidates(team, false);
      let checked = 0;
      for (let i = 0; i < rowCandidates.length && checked < 64; i++) {
        const cand = rowCandidates[i];
        if (cand.dist > 52) continue;
        const sx = Math.round(cand.x / 2) * 2;
        const sz = Math.round(cand.z / 2) * 2;
        const s = terrain.sampleHeight(sx, sz);
        if (!s || !s.walkable) continue;
        if (isNarrowBridgeNeckAt(sx, sz, s.y)) continue;
        checked++;
        // Look for a valid parallel-row hut slot blocked ONLY by a standing tree!
        if (
          context.canPlaceTeamBuildingAt(sx, sz, 'hut', true) &&
          !context.canPlaceTeamBuildingAt(sx, sz, 'hut', false)
        ) {
          const tree = context.findNearestStandingTree(
            new THREE.Vector3(sx, s.y, sz),
            2.8,
          );
          if (tree && terrain.buildPath(home, tree.position).length > 0) {
            return { id: tree.id, position: tree.position.clone() };
          }
        }
      }
      return null;
    };

    const pickLaneGuardTowerCandidate = (
      team: RivalTeamId,
      _cursor: number,
    ): THREE.Vector3 | null => {
      const home = getTribeSpawnPoint(team);
      const enemyBase = getNearestHostileBase(team);
      const centerPos = new THREE.Vector3(LEVEL1_CENTER_X, home.y, LEVEL1_CENTER_Z);

      // Compute primary hostile/center direction so coastal-rim towers hug the
      // enemy-facing & bridge-facing sides of the island rather than the far back ocean
      const toCenterX = centerPos.x - home.x;
      const toCenterZ = centerPos.z - home.z;
      const toCenterLen = Math.hypot(toCenterX, toCenterZ) || 1;
      const centerDirX = toCenterX / toCenterLen;
      const centerDirZ = toCenterZ / toCenterLen;

      // Count friendly Guard Towers per 45-degree compass sector around home so towers
      // spread cleanly across BOTH land bridges AND the coastal defensive ridge!
      const sectorCounts = new Int32Array(8);
      const friendlyTowers: THREE.Vector3[] = [];
      for (const b of allBuildings) {
        if (b.team === team && b.kind === 'guard_tower') {
          friendlyTowers.push(b.position);
          const ang = Math.atan2(b.position.z - home.z, b.position.x - home.x);
          const sec = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
          sectorCounts[sec]++;
        }
      }
      // Also count claimed in-flight tower targets in sector balance
      for (const mate of enemies.values()) {
        if (
          mate.alive &&
          !mate.isGeneral &&
          mate.team === team &&
          mate.aiTask === 'build_tower' &&
          mate.aiBuildTargetPos
        ) {
          const ang = Math.atan2(
            mate.aiBuildTargetPos.z - home.z,
            mate.aiBuildTargetPos.x - home.x,
          );
          const sec = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
          sectorCounts[sec]++;
        }
      }

      const hasFriendlyTowerNear = (
        x: number,
        z: number,
        minDist: number,
      ): boolean => {
        for (const tp of friendlyTowers) {
          if (Math.hypot(tp.x - x, tp.z - z) < minDist) return true;
        }
        return false;
      };

      const hasNonTowerBuildingNear = (
        x: number,
        z: number,
        minDist: number,
      ): boolean => {
        for (const b of allBuildings) {
          if (b.kind === 'guard_tower') continue;
          if (Math.hypot(b.position.x - x, b.position.z - z) < minDist) {
            return true;
          }
        }
        return false;
      };

      const compass8: ReadonlyArray<readonly [number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0.707, 0.707],
        [-0.707, 0.707],
        [0.707, -0.707],
        [-0.707, -0.707],
      ];

      const scoredCandidates: Array<{ pos: THREE.Vector3; score: number }> = [];
      const seenGrid = new Set<string>();

      const evaluateTowerSpot = (rawX: number, rawZ: number) => {
        const sx = Math.round(rawX / 2) * 2;
        const sz = Math.round(rawZ / 2) * 2;
        const key = `${sx},${sz}`;
        if (seenGrid.has(key)) return;
        seenGrid.add(key);

        const rx = sx - home.x;
        const rz = sz - home.z;
        const distHome = Math.hypot(rx, rz);
        if (distHome < 12.5 || distHome > 68) return;

        const s = terrain.sampleHeight(sx, sz);
        if (!s || !s.walkable) return;

        // Exact placement check from huts.ts so chosen tower spots ALWAYS succeed!
        if (context.canPlaceTeamBuildingAt) {
          if (!context.canPlaceTeamBuildingAt(sx, sz, 'guard_tower', false)) {
            return;
          }
        } else {
          if (s.normal.y < 0.74) return;
          if (
            context.findNearestStandingTree(new THREE.Vector3(sx, s.y, sz), 2.0)
          ) {
            return;
          }
        }

        if (hasNonTowerBuildingNear(sx, sz, 5.0)) return;
        if (hasClaimedBuildTargetNear(team, sx, sz, 8.2)) return;

        const dirX = rx / distHome;
        const dirZ = rz / distHome;
        const perpX = -dirZ;
        const perpZ = dirX;

        // 1. Detect narrow land bridges / causeways (water/drop on BOTH sides)
        const isCardinalBridge = isNarrowBridgeNeckAt(sx, sz, s.y);
        const isRadialBridge =
          isWaterOrDropAt(sx + perpX * 8.0, sz + perpZ * 8.0, s.y) &&
          isWaterOrDropAt(sx - perpX * 8.0, sz - perpZ * 8.0, s.y);
        const isBridge = isCardinalBridge || isRadialBridge;

        // 2. Detect outer coastal cliff rim & bay shoulders (water/drop 7..10.5 units away)
        let rimDropCount = 0;
        let rimFacesEnemyOrCenter = false;
        for (const [cx, cz] of compass8) {
          if (
            isWaterOrDropAt(sx + cx * 7.5, sz + cz * 7.5, s.y) ||
            isWaterOrDropAt(sx + cx * 10.5, sz + cz * 10.5, s.y)
          ) {
            rimDropCount++;
            if (cx * centerDirX + cz * centerDirZ > -0.15) {
              rimFacesEnemyOrCenter = true;
            }
          }
        }
        const isCoastalRim = rimDropCount >= 1 && rimDropCount <= 6;
        const facingCenterDot = dirX * centerDirX + dirZ * centerDirZ;

        // 3. Detect elevated hill crest overlooking a bridge entrance / bay
        const isHighCrest =
          s.y >= home.y + 0.32 && distHome >= 17 && distHome <= 46 && facingCenterDot > -0.2;

        // Strictly reject interior flat plateau tiles so Guard Towers NEVER clutter hut rows!
        if (!isBridge && !isCoastalRim && !isHighCrest) return;
        // On non-bridge coastal rims, keep towers strictly on the defensive/center/bridge half of the island
        if (!isBridge && !isHighCrest && (!rimFacesEnemyOrCenter || facingCenterDot < -0.18)) {
          return;
        }
        // Keep close-in spots (12.5..17.5) strictly on an outer cliff rim facing outward
        if (distHome < 17.5 && (!isCoastalRim || !rimFacesEnemyOrCenter)) return;

        // Spacing between friendly towers: 10.5 along bridges, 8.2 along perimeter ridges
        const towerSpacing = isBridge ? 10.5 : 8.2;
        if (hasFriendlyTowerNear(sx, sz, towerSpacing)) return;

        const ang = Math.atan2(rz, rx);
        const sec = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
        const secCount = sectorCounts[sec];

        let score = 0;
        if (isBridge) {
          score += 40; // Top priority: march towers out along BOTH land bridges!
          score -= Math.abs(distHome - 38) * 0.25;
        } else if (isCoastalRim && rimFacesEnemyOrCenter) {
          score += 28; // Prime coastal ridge / bay shoulder overlooking enemy approach!
          if (rimDropCount >= 2 && rimDropCount <= 4) score += 6; // Crisp cliff edge / shoulder
          score -= Math.abs(distHome - 24) * 0.22;
        } else if (isHighCrest) {
          score += 24; // High ridge crest guarding bridge entrance!
          score -= Math.abs(distHome - 28) * 0.22;
        } else {
          score += 14;
          score -= Math.abs(distHome - 30) * 0.25;
        }

        // High ground bonus
        score += Math.max(0, (s.y - home.y) * 3.0);
        // Facing enemy / center / bridges bonus
        score += facingCenterDot * 7.5;
        // Sector spreading bonus: ensures BOTH bridges AND the ridge rim all get fortified!
        if (secCount === 0) score += 18;
        else if (secCount === 1) score += 8;
        else score -= (secCount - 1) * 11;

        scoredCandidates.push({ pos: new THREE.Vector3(sx, s.y, sz), score });
      };

      // 1. Dense grid scan across the entire island rim, shoulders, crests, and both bridges
      const originX = Math.round(home.x / 2) * 2;
      const originZ = Math.round(home.z / 2) * 2;
      for (let dz = -64; dz <= 64; dz += 4) {
        for (let dx = -64; dx <= 64; dx += 4) {
          const dSq = dx * dx + dz * dz;
          if (dSq < 12 * 12 || dSq > 68 * 68) continue;
          evaluateTowerSpot(originX + dx, originZ + dz);
        }
      }

      // 2. Extra fine scan along rays toward center and all hostile bases (catches narrow bridges)
      const strategicTargets: THREE.Vector3[] = [centerPos, enemyBase];
      for (const otherTeam of ALL_RIVAL_TEAMS) {
        if (otherTeam === team || areTeamsAllied(team, otherTeam)) continue;
        if (
          otherTeam >= 5 &&
          !extraReincarnateBeams[otherTeam as ExtraRivalTeamId].active
        ) {
          continue;
        }
        strategicTargets.push(getTribeSpawnPoint(otherTeam));
      }
      if (!areTeamsAllied(team, 1)) {
        strategicTargets.push(spawnPoint);
      }
      for (const target of strategicTargets) {
        const dx = target.x - home.x;
        const dz = target.z - home.z;
        const len = Math.hypot(dx, dz);
        if (len < 14) continue;
        const ux = dx / len;
        const uz = dz / len;
        const px = -uz;
        const pz = ux;
        for (let d = 16; d <= Math.min(66, len * 0.6); d += 4) {
          for (const lat of [0, 4, -4]) {
            evaluateTowerSpot(
              home.x + ux * d + px * lat,
              home.z + uz * d + pz * lat,
            );
          }
        }
      }

      scoredCandidates.sort((a, b) => b.score - a.score);
      const topWindow = Math.min(scoredCandidates.length, 32);
      for (let i = 0; i < topWindow; i++) {
        const cand = scoredCandidates[i];
        if (terrain.buildPath(home, cand.pos).length > 0) {
          return cand.pos;
        }
      }

      return null;
    };

    const executeEnemyEarthquake = (
      casterTeam: RivalTeamId,
      impactCenter: THREE.Vector3,
      aiOri: EarthquakeOrientation,
    ) => {
      const center = impactCenter.clone();
      const s = terrain.sampleHeight(center.x, center.z);
      if (!s || s.word <= seaLevelWord + 14) return;
      center.y = s.y;

      spawnSpellVfx(
        'earthquake',
        center,
        undefined,
        'enemy',
        undefined,
        aiOri,
        isTeamWaterShaman(casterTeam),
      );
      context.onPlaySpellCast?.('earthquake', center);
      // Stage 0 initial crack at center; stages 1 & 2 progressively tear open the fault!
      context.onEarthquakeImpact?.(
        center.x,
        center.z,
        EARTHQUAKE_RADIUS,
        casterTeam,
        aiOri,
        0,
        0.34,
        0.48,
      );
      spawnEarthquakeLavaHazard(
        center,
        'enemy',
        casterTeam,
        aiOri,
        (stage, intensityScale, reachScale) => {
          context.onEarthquakeImpact?.(
            center.x,
            center.z,
            EARTHQUAKE_RADIUS,
            casterTeam,
            aiOri,
            stage,
            intensityScale,
            reachScale,
          );
        },
      );

      // Heavy structural damage to 2-3 hostile huts/towers aligned along the quake row
      const bldgRes =
        context.onDamageBuildingsInLine?.(
          center.x,
          center.z,
          EARTHQUAKE_LINE_HALF_LENGTH,
          EARTHQUAKE_LINE_HALF_WIDTH,
          aiOri,
          EARTHQUAKE_BUILDING_WOOD_DAMAGE,
          true,
          casterTeam,
          EARTHQUAKE_MAX_ROW_HUTS,
        ) ??
        context.onDamageBuildingsInRadius?.(
          center.x,
          center.z,
          EARTHQUAKE_RADIUS,
          EARTHQUAKE_BUILDING_WOOD_DAMAGE,
          true,
          casterTeam,
        ) ?? { hitCount: 0, destroyedCount: 0 };

      const casterLabel = getTeamLabel(casterTeam);
      let playerAffected = false;

      // 1. Player General (skip if allied with caster)
      if (status === 'alive' && !areTeamsAllied(casterTeam, 1)) {
        const dx = generalRoot.position.x - center.x;
        const dz = generalRoot.position.z - center.z;
        const d = Math.hypot(dx, dz);
        if (d <= EARTHQUAKE_RADIUS) {
          playerAffected = true;
          const falloff = THREE.MathUtils.lerp(1.0, 0.55, d / EARTHQUAKE_RADIUS);
          hp = Math.max(0, hp - EARTHQUAKE_UNIT_DAMAGE * falloff);
          generalCombatHpTimer = 2.6;
          if (hp <= 0) {
            handleGeneralKilled(
              context,
              `${casterLabel}'s Earthquake shattered your Water Shaman!`,
            );
          } else {
            const dirX = Math.hypot(dx, dz) > 0.1 ? dx : Math.random() - 0.5;
            const dirZ = Math.hypot(dx, dz) > 0.1 ? dz : Math.random() - 0.5;
            waypoints = [];
            launchAirborne(
              generalAirborne,
              generalRoot.position.y,
              dirX,
              dirZ,
              EARTHQUAKE_KNOCKBACK_SPEED * falloff,
              EARTHQUAKE_LAUNCH_VY * falloff,
              EARTHQUAKE_FALL_DAMAGE * falloff,
              true,
            );
          }
        }
      }

      // 2. Player Knights (skip if allied with caster)
      if (!areTeamsAllied(casterTeam, 1)) {
        for (const k of context.outdoorKnights) {
          const dx = k.position.x - center.x;
          const dz = k.position.z - center.z;
          const d = Math.hypot(dx, dz);
          if (d > EARTHQUAKE_RADIUS) continue;
          playerAffected = true;
          const falloff = THREE.MathUtils.lerp(1.0, 0.5, d / EARTHQUAKE_RADIUS);
          const dirX = Math.hypot(dx, dz) > 0.1 ? dx : Math.random() - 0.5;
          const dirZ = Math.hypot(dx, dz) > 0.1 ? dz : Math.random() - 0.5;
          context.onLaunchKnightByBlast(
            k.id,
            dirX,
            dirZ,
            EARTHQUAKE_KNOCKBACK_SPEED * falloff,
            EARTHQUAKE_LAUNCH_VY * falloff,
            EARTHQUAKE_UNIT_DAMAGE * falloff,
            EARTHQUAKE_FALL_DAMAGE * falloff,
            false,
          );
        }
      }

      // 3. Rival AI tribes (hostile teams only)
      for (const other of Array.from(enemies.values())) {
        if (!other.alive || areTeamsAllied(casterTeam, other.team)) continue;
        const dx = other.root.position.x - center.x;
        const dz = other.root.position.z - center.z;
        const d = Math.hypot(dx, dz);
        if (d > EARTHQUAKE_RADIUS) continue;
        const falloff = THREE.MathUtils.lerp(1.0, 0.5, d / EARTHQUAKE_RADIUS);
        other.lastAttackerTeam = casterTeam;
        const died = damageEnemy(
          other.id,
          EARTHQUAKE_UNIT_DAMAGE * falloff,
          casterTeam,
        );
        if (!died) {
          const dirX = Math.hypot(dx, dz) > 0.1 ? dx : Math.random() - 0.5;
          const dirZ = Math.hypot(dx, dz) > 0.1 ? dz : Math.random() - 0.5;
          launchAirborne(
            other.airborne,
            other.root.position.y,
            dirX,
            dirZ,
            EARTHQUAKE_KNOCKBACK_SPEED * falloff,
            EARTHQUAKE_LAUNCH_VY * falloff,
            EARTHQUAKE_FALL_DAMAGE * falloff,
            true,
          );
        }
      }

      if (playerAffected || bldgRes.destroyedCount > 0 || bldgRes.hitCount > 0) {
        const suffix =
          bldgRes.destroyedCount > 0
            ? ` collapsing ${bldgRes.destroyedCount} structure${bldgRes.destroyedCount > 1 ? 's' : ''}!`
            : bldgRes.hitCount > 0
              ? ` shaking ${bldgRes.hitCount} structure${bldgRes.hitCount > 1 ? 's' : ''}!`
              : '!';
        context.onNotice(`${casterLabel} unleashed an Earthquake${suffix}`, {
          involvesPlayer: playerAffected || bldgRes.playerTeamHit === true,
        });
      }
    };

    const advanceAlongWaypoints = (
      e: EnemyEntity,
      speed: number,
    ): boolean => {
      if (e.aiWaypoints.length === 0) return false;
      const wp = e.aiWaypoints[0];
      const dx = wp.x - e.root.position.x;
      const dz = wp.z - e.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.35) {
        e.aiWaypoints.shift();
        return e.aiWaypoints.length > 0;
      }
      const effectiveSpeed =
        speed * (e.soakedTimer > 0 ? WATER_BLAST_SOAK_SPEED_MULT : 1);
      const step = Math.min(dist, effectiveSpeed * dt);
      let nx = e.root.position.x + (dx / dist) * step;
      let nz = e.root.position.z + (dz / dist) * step;

      // Gentle ground separation so rushing Warriors & Firewarriors spread into a clean formation instead of stacking
      let sepX = 0;
      let sepZ = 0;
      for (const peer of enemies.values()) {
        if (peer === e || !peer.alive || peer.airborne.active || peer.team !== e.team) {
          continue;
        }
        const pdx = nx - peer.root.position.x;
        const pdz = nz - peer.root.position.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.001 && pd < 1.15) {
          const push = ((1.15 - pd) / 1.15) * 1.8 * dt;
          sepX += (pdx / pd) * push;
          sepZ += (pdz / pd) * push;
        }
      }
      if (sepX !== 0 || sepZ !== 0) {
        const candX = nx + sepX;
        const candZ = nz + sepZ;
        const sepSample = terrain.sampleHeight(candX, candZ);
        if (sepSample && sepSample.walkable && !context.isBlockedByWall(candX, candZ)) {
          nx = candX;
          nz = candZ;
        }
      }

      const s = terrain.sampleHeight(nx, nz);
      if (s && s.walkable && !context.isBlockedByWall(nx, nz)) {
        e.root.position.set(nx, s.y, nz);
        setEnemyFacingToward(e, dx, dz);
        return true;
      }
      // Re-path if blocked
      e.aiWaypoints = [];
      return false;
    };

    // Team 2 (Red Wizard & Red Knights) + Team 3 (Sunlight Wizard) + Team 4 (Loki) AI + Blast Airborne/Drowning/Fall Damage
    for (const e of Array.from(enemies.values())) {
      if (!e.alive) continue;
      const isFireGiantBoss = Boolean(armageddonConfig && e.isGeneral && e.team === 2);
      const bossCdDt = isFireGiantBoss ? dt * 1.82 : dt;
      e.attackCooldown = Math.max(0, e.attackCooldown - bossCdDt);
      e.blastCooldown = Math.max(0, e.blastCooldown - bossCdDt);
      e.convertCooldown = Math.max(0, e.convertCooldown - bossCdDt);
      e.lightningCooldown = Math.max(0, e.lightningCooldown - bossCdDt);
      e.earthquakeCooldown = Math.max(0, e.earthquakeCooldown - bossCdDt);
      e.aiThinkTimer = Math.max(0, e.aiThinkTimer - dt);
      e.magicalShieldTimer = 0;
      e.soakedTimer = Math.max(0, e.soakedTimer - dt);
      e.castAnimTimer = Math.max(0, e.castAnimTimer - dt);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      e.workAnimTimer = Math.max(0, e.workAnimTimer - dt);
      e.combatHpTimer = Math.max(0, e.combatHpTimer - dt);
      e.reincarnateAnimTimer = Math.max(0, e.reincarnateAnimTimer - dt);
      e.hpBg.visible = isFireGiantBoss || e.combatHpTimer > 0 || e.attackAnimTimer > 0;
      if (e.hpBg.visible) {
        e.hpBg.quaternion.copy(camera.quaternion);
      }
      if (e.soakedTimer > 0) {
        e.shieldMesh.visible = true;
        const soakPulse = 0.88 + Math.sin(elapsed * 8.5 + e.animSeed) * 0.08;
        e.shieldMesh.scale.setScalar(soakPulse);
      } else {
        e.shieldMesh.visible = false;
      }

      // Team-colored selection glow aura & rings for Rival Generals and Knights
      // Team 2 = Red, Team 3 = Yellow, Team 4 = Green
      const isEnemySelected = selectedEnemyId === e.id;
      const isEnemyHovered = hoveredEnemyId === e.id;
      e.selectAnim = THREE.MathUtils.damp(
        e.selectAnim,
        isEnemySelected ? 1 : 0,
        14,
        dt,
      );
      if (e.selectAnim > 0.01) {
        const ringBase = e.isGeneral ? 1.0 : 0.8;
        const phase = elapsed * 3.8;
        const wave = 0.5 + 0.5 * Math.sin(phase);
        const breath = 1 + Math.sin(phase) * 0.04;
        e.selectRing.visible = true;
        e.selectPulseRing.visible = true;
        e.selectGlowSprite.visible = true;
        e.selectRing.scale.setScalar(e.selectAnim * ringBase * breath);
        e.selectRingMat.opacity = (0.68 + 0.28 * wave) * e.selectAnim;
        const pulseT = (elapsed * 0.95) % 1;
        e.selectPulseRing.scale.setScalar(
          e.selectAnim * ringBase * (0.94 + pulseT * 0.34),
        );
        e.selectPulseMat.opacity = (1 - pulseT) * 0.45 * e.selectAnim;
        const glowW = (e.isGeneral ? 2.95 : 2.55) * e.selectAnim * breath;
        const glowH = (e.isGeneral ? 3.25 : 2.75) * e.selectAnim * breath;
        e.selectGlowSprite.position.y =
          e.sprite.position.y + (e.isGeneral ? 1.25 : 1.06);
        e.selectGlowSprite.scale.set(glowW, glowH, 1);
        e.selectGlowMat.opacity = (0.78 + 0.2 * wave) * e.selectAnim;
      } else {
        e.selectRing.visible = false;
        e.selectPulseRing.visible = false;
        e.selectGlowSprite.visible = false;
        e.selectGlowMat.opacity = 0;
      }
      e.hoverRing.visible = isEnemyHovered && !isEnemySelected;

      // AI General passive regeneration & EXACT 1.0x Populous Mana Formula (identical to Player!)
      if (e.isGeneral) {
        if (e.hp > 0 && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + 0.28 * dt);
        }
        const teamStats = getTeamBuildingCounts(e.team);
        let workingKnights = 0;
        let movingSpecialists = 0;
        let idleKnights = 0;
        for (const mate of enemies.values()) {
          if (!mate.alive || mate.isGeneral || mate.team !== e.team) continue;
          const active =
            mate.aiTask === 'build_hut' ||
            mate.aiTask === 'build_tower' ||
            mate.aiTask === 'build_warrior_hut' ||
            mate.aiTask === 'build_firewarrior_hut' ||
            mate.aiTask === 'upgrade_hut' ||
            mate.aiWaypoints.length > 0;
          if (mate.role === 'warrior' || mate.role === 'firewarrior') {
            if (active) movingSpecialists++;
            else idleKnights++;
          } else if (active) {
            workingKnights++;
          } else {
            idleKnights++;
          }
        }
        // Cap total mana-generating tribe population at 199 (identical to Populous max population)
        const activeKnights = Math.min(
          MAX_TRIBE_POPULATION,
          workingKnights + teamStats.housedOccupants,
        );
        const remAfterKnights = Math.max(0, MAX_TRIBE_POPULATION - activeKnights);
        const countedSpecialists = Math.min(remAfterKnights, movingSpecialists);
        const remainingPopSlots = Math.max(
          0,
          remAfterKnights - countedSpecialists,
        );
        const countedIdle = Math.min(remainingPopSlots, idleKnights);

        // Exact Populous rates: 66.6/min General + 34.6/min working Knight + 11.3/min Warrior/FW + 9.1/min idle
        // Armageddon Fire Giant boss receives 3.4x boosted mana regeneration!
        const manaGenRate =
          (GENERAL_MANA_PER_SECOND +
            activeKnights * KNIGHT_ACTIVE_MANA_RATE +
            countedSpecialists * WARRIOR_ACTIVE_MANA_RATE +
            countedIdle * FOLLOWER_IDLE_MANA_RATE) *
          (isFireGiantBoss ? 3.4 : 1);
        const reserveFlow = Math.min(
          e.aiManaPool,
          INITIAL_MANA_DISCHARGE_PER_SECOND * (isFireGiantBoss ? 2.4 : 1) * dt,
        );
        e.aiManaPool -= reserveFlow;
        const chargeBudget = manaGenRate * dt + reserveFlow;

        // Equal queue division across unfull spells (Convert + Blast + Lightning + Earthquake)
        const chargeTargets: Array<{
          key: 'convert' | 'blast' | 'lightning' | 'earthquake';
          cost: number;
          cap: number;
        }> = [
          ...(wildmen.size > 0
            ? [
                {
                  key: 'convert' as const,
                  cost: SPELL_BY_ID.convert.manaCost,
                  cap: SPELL_BY_ID.convert.maxCharges,
                },
              ]
            : []),
          {
            key: 'blast',
            cost: SPELL_BY_ID.blast.manaCost,
            cap: SPELL_BY_ID.blast.maxCharges,
          },
          {
            key: 'lightning',
            cost: SPELL_BY_ID.lightning.manaCost,
            cap: SPELL_BY_ID.lightning.maxCharges,
          },
          {
            key: 'earthquake',
            cost: EARTHQUAKE_MANA_COST,
            cap: SPELL_BY_ID.earthquake.maxCharges,
          },
        ];
        const openSpells = chargeTargets.filter(
          (sp) => e.aiSpellCharges[sp.key] < sp.cap,
        );
        if (openSpells.length > 0 && chargeBudget > 0) {
          const share = chargeBudget / openSpells.length;
          for (const sp of openSpells) {
            e.aiSpellProgress[sp.key] += share;
            while (
              e.aiSpellProgress[sp.key] >= sp.cost &&
              e.aiSpellCharges[sp.key] < sp.cap
            ) {
              e.aiSpellProgress[sp.key] -= sp.cost;
              e.aiSpellCharges[sp.key]++;
            }
            if (e.aiSpellCharges[sp.key] >= sp.cap) {
              e.aiSpellProgress[sp.key] = 0;
            }
          }
        }
      }

      // Rival General actively Converts Wildmen into their tribe's Knights (respecting 199 pop cap!)
      if (
        e.isGeneral &&
        !e.airborne.active &&
        e.convertCooldown <= 0 &&
        e.aiSpellCharges.convert > 0 &&
        e.allowedSpells.includes('convert') &&
        wildmen.size > 0
      ) {
        const canRecruitKnight =
          getTeamTotalPopulation(e.team) < MAX_TRIBE_POPULATION &&
          countLiveTeamFollowers(e.team) < RIVAL_MAX_KNIGHTS_PER_TEAM;
        if (canRecruitKnight) {
          let bestWild: WildmanEntity | null = null;
          let bestScore = -1;
          for (const w of wildmen.values()) {
            const d = w.root.position.distanceTo(e.root.position);
            if (d > SPELL_BY_ID.convert.range) continue;
            // Prefer clusters of wildmen so 1 Convert spell converts multiple wildmen at once!
            let cluster = 0;
            for (const otherW of wildmen.values()) {
              if (
                otherW.root.position.distanceTo(w.root.position) <=
                SPELL_BY_ID.convert.effectRadius * 1.15
              ) {
                cluster++;
              }
            }
            const score = cluster * 10 - d * 0.25;
            if (score > bestScore) {
              bestScore = score;
              bestWild = w;
            }
          }
          if (bestWild) {
            const casterTeam = e.team;
            e.aiSpellCharges.convert = Math.max(0, e.aiSpellCharges.convert - 1);
            e.convertCooldown = SPELL_BY_ID.convert.cooldown + 0.5;
            e.castAnimTimer = 0.85;
            setEnemyFacingToward(
              e,
              bestWild.root.position.x - e.root.position.x,
              bestWild.root.position.z - e.root.position.z,
            );
            spawnIncantationLabel(
              '"Tsunama!"',
              e.root.position,
              getTeamAccentColor(casterTeam),
              3.1,
            );
            launchBlastFireball(
              'enemy',
              e.root.position,
              bestWild.root.position,
              SPELL_BY_ID.convert.effectRadius,
              null,
              undefined,
              'convert',
              (wx, wz) => {
                if (
                  getTeamTotalPopulation(casterTeam) < MAX_TRIBE_POPULATION &&
                  countLiveTeamFollowers(casterTeam) < RIVAL_MAX_KNIGHTS_PER_TEAM
                ) {
                  spawnEnemy(wx, wz, false, false, 0, casterTeam);
                }
              },
              casterTeam,
            );
          } else {
            e.convertCooldown = 0.75;
          }
        } else {
          e.convertCooldown = 3.0;
        }
      }

      if (e.airborne.active) {
        e.airborne.floatTime += dt;
        const isShamanHighFloat =
          e.isGeneral && !isFireGiantBoss && e.airborne.highFloat;
        if (isShamanHighFloat) {
          const drag = Math.max(0.75, 1 - 0.16 * dt);
          e.airborne.vx *= drag;
          e.airborne.vz *= drag;
        }
        const nx = THREE.MathUtils.clamp(
          e.root.position.x + e.airborne.vx * dt,
          -(WORLD_HALF - 1.2),
          WORLD_HALF - 1.2,
        );
        const nz = THREE.MathUtils.clamp(
          e.root.position.z + e.airborne.vz * dt,
          WORLD_MIN_Z + 1.2,
          WORLD_MAX_Z - 1.2,
        );
        if (isShamanHighFloat) {
          const gravMult = e.airborne.vy > 2.0 ? 0.58 : 0.22;
          e.airborne.vy -= BLAST_GRAVITY * gravMult * dt;
          if (e.airborne.vy < -2.65) {
            e.airborne.vy = -2.65;
          }
        } else {
          const enemyGravity = isFireGiantBoss
            ? BLAST_GRAVITY * FIRE_GIANT_BOSS_GRAVITY_MULT
            : BLAST_GRAVITY;
          e.airborne.vy -= enemyGravity * dt;
        }
        e.airborne.worldY += e.airborne.vy * dt;

        const sample = terrain.sampleHeight(nx, nz);
        const overWater = !sample || sample.word <= seaLevelWord + 8;
        const baseShadow = isFireGiantBoss ? 2.15 : e.isGeneral ? 1.0 : 0.88;
        const baseHitY = isFireGiantBoss ? 2.6 : e.isGeneral ? 1.3 : 1.15;
        const baseHpY = isFireGiantBoss ? 5.65 : e.isGeneral ? 2.95 : 2.65;
        const baseSpriteY = e.isGeneral ? 0.03 : 0.02;

        if (overWater) {
          e.root.position.set(nx, waterY, nz);
          const hAbove = Math.max(0, e.airborne.worldY - waterY);
          e.sprite.position.y = baseSpriteY + hAbove;
          if (e.fireGiantModel) e.fireGiantModel.root.position.y = e.sprite.position.y;
          e.hitMesh.position.y = baseHitY + hAbove;
          e.hpBg.position.y = baseHpY + hAbove;
          e.shadowMesh.scale.setScalar(
            Math.max(0.35, baseShadow - hAbove * 0.07),
          );

          if (e.airborne.worldY <= waterY && e.airborne.vy <= 0) {
            spawnWaterSplash(nx, waterY, nz);
            context.onPlayWaterSplash?.({ x: nx, z: nz });
            const wasGeneral = e.isGeneral;
            const enemyTeam = e.team;
            const killerTeam = e.lastAttackerTeam;
            if (wasGeneral && killerTeam && killerTeam !== enemyTeam) {
              awardEnemyGeneralManaToKiller(e, killerTeam);
            } else {
              context.onNotice(
                e.isGeneral
                  ? `${getTeamLabel(e.team)} was launched into the sea and drowned!`
                  : `${e.label} was launched into the sea and drowned!`,
                { involvesPlayer: killerTeam === 1 },
              );
            }
            e.alive = false;
            if (selectedEnemyId === e.id) selectedEnemyId = null;
            if (hoveredEnemyId === e.id) hoveredEnemyId = null;
            disposeEnemyEntity(e);
            enemies.delete(e.id);
            if (wasGeneral) {
              if (enemyTeam === 4) {
                triggerTeam4GeneralReincarnation();
              } else if (enemyTeam === 3) {
                triggerTeam3GeneralReincarnation();
              } else {
                triggerEnemyGeneralReincarnation();
              }
            }
            continue;
          }
        } else {
          e.root.position.set(nx, sample.y, nz);
          const hAbove = Math.max(0, e.airborne.worldY - sample.y);
          e.sprite.position.y = baseSpriteY + hAbove;
          if (e.fireGiantModel) e.fireGiantModel.root.position.y = e.sprite.position.y;
          e.hitMesh.position.y = baseHitY + hAbove;
          e.hpBg.position.y = baseHpY + hAbove;
          e.shadowMesh.scale.setScalar(
            Math.max(0.4, baseShadow - hAbove * 0.07),
          );

          if (e.airborne.worldY <= sample.y && e.airborne.vy <= 0) {
            e.airborne.active = false;
            e.sprite.position.y = baseSpriteY;
            if (e.fireGiantModel) e.fireGiantModel.root.position.y = baseSpriteY;
            e.hitMesh.position.y = baseHitY;
            e.hpBg.position.y = baseHpY;
            e.shadowMesh.scale.setScalar(baseShadow);
            spawnSpellVfx('fall_impact', e.root.position);

            if (e.airborne.pendingFallDamage > 0) {
              const died = damageEnemy(
                e.id,
                e.airborne.pendingFallDamage,
                e.lastAttackerTeam ?? undefined,
              );
              if (died) {
                if (!e.isGeneral) {
                  context.onNotice(
                    `${e.label} defeated by ${BLAST_FALL_DAMAGE_DISPLAY} fall damage!`,
                    { involvesPlayer: e.lastAttackerTeam === 1 },
                  );
                }
                continue;
              }
            }
          }
        }

        if (e.alive && e.airborne.active && e.spriteGeo && e.spriteCache) {
          setEnemyFacingToward(e, e.airborne.vx, e.airborne.vz);
          const { dir, flipX } = computeEnemyCameraFacing(e, camera);
          if (e.isGeneral) {
            const genAtlas = getRivalGeneralAtlas(e.team);
            const animState: GeneralAnimState =
              e.castAnimTimer > 0 ? 'cast' : 'airborne';
            const count = genAtlas.getFrameCount(animState, dir);
            const frameIdx =
              animState === 'cast'
                ? Math.min(
                    count - 1,
                    Math.max(
                      0,
                      Math.floor(((0.85 - e.castAnimTimer) / 0.85) * count),
                    ),
                  )
                : Math.floor((elapsed + e.animSeed) * 9.5) % count;
            genAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.spriteCache,
              animState,
              dir,
              frameIdx,
              flipX,
            );
          } else if (e.role === 'warrior' || e.role === 'firewarrior') {
            const specAtlas = aiSpecialistAtlases[e.team][e.role];
            const frameIdx = Math.floor(elapsed * 9.5) % 4;
            specAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.specialistCache,
              'airborne',
              frameIdx,
              flipX,
              dir,
            );
          } else {
            const kAtlas = getEnemyKnightAtlas(e.team);
            const count = kAtlas.getFrameCount('airborne', dir);
            const frameIdx = Math.floor(elapsed * 9.5) % count;
            kAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.spriteCache,
              'airborne',
              dir,
              frameIdx,
              flipX,
            );
          }
        }
        continue;
      }

      // Grounded safety check: drown any enemy Shaman or Knight/Follower standing on submerged water
      {
        const groundSample = terrain.sampleHeight(
          e.root.position.x,
          e.root.position.z,
        );
        if (!groundSample || groundSample.word <= seaLevelWord + 8) {
          spawnWaterSplash(e.root.position.x, waterY, e.root.position.z);
          context.onPlayWaterSplash?.({
            x: e.root.position.x,
            z: e.root.position.z,
          });
          const wasGeneral = e.isGeneral;
          const enemyTeam = e.team;
          const killerTeam = e.lastAttackerTeam;
          if (wasGeneral && killerTeam && killerTeam !== enemyTeam) {
            awardEnemyGeneralManaToKiller(e, killerTeam);
          } else {
            context.onNotice(
              e.isGeneral
                ? `${getTeamLabel(e.team)} sunk into the water and drowned!`
                : `${e.label} sunk into the water and drowned!`,
              { involvesPlayer: killerTeam === 1 },
            );
          }
          e.alive = false;
          if (selectedEnemyId === e.id) selectedEnemyId = null;
          if (hoveredEnemyId === e.id) hoveredEnemyId = null;
          disposeEnemyEntity(e);
          enemies.delete(e.id);
          if (wasGeneral) {
            if (enemyTeam === 4) {
              triggerTeam4GeneralReincarnation();
            } else if (enemyTeam === 3) {
              triggerTeam3GeneralReincarnation();
            } else {
              triggerEnemyGeneralReincarnation();
            }
          }
          continue;
        }
      }

      // Scan ALL hostile targets (Team 1 Player, rival AI teams, and close-range Nature Wildmen!)
      let targetPos: THREE.Vector3 | null = null;
      let targetKind: 'general' | 'knight' | 'rival' | 'wildman' | null = null;
      let targetKnightId: string | null = null;
      let targetRivalId: string | null = null;
      let targetWildmanId: string | null = null;
      const detectRadius = e.isGeneral ? 18.5 : 8.5;
      let bestDist = detectRadius;

      const hostileToPlayer = !areTeamsAllied(e.team, 1);

      if (
        hostileToPlayer &&
        status === 'alive' &&
        garrisonedBuildingKind !== 'hut' &&
        (!garrisonedTowerId || e.isGeneral || e.role === 'firewarrior')
      ) {
        const dg = e.root.position.distanceTo(generalRoot.position);
        if (dg < bestDist) {
          bestDist = dg;
          targetPos = generalRoot.position;
          targetKind = 'general';
        }
      }

      if (hostileToPlayer) {
        for (const k of context.outdoorKnights) {
          const dk = e.root.position.distanceTo(k.position);
          if (dk < bestDist) {
            bestDist = dk;
            targetPos = k.position;
            targetKind = 'knight';
            targetKnightId = k.id;
          }
        }
      }

      for (const other of enemies.values()) {
        if (!other.alive || areTeamsAllied(e.team, other.team)) continue;
        const dr = e.root.position.distanceTo(other.root.position);
        if (dr < bestDist) {
          bestDist = dr;
          targetPos = other.root.position;
          targetKind = 'rival';
          targetRivalId = other.id;
        }
      }

      // Rival units defend themselves against close-range attacking Nature Wildmen
      for (const w of wildmen.values()) {
        if (w.airborne.active) continue;
        const dw = e.root.position.distanceTo(w.root.position);
        if (dw < Math.min(bestDist, 3.6)) {
          bestDist = dw;
          targetPos = w.root.position;
          targetKind = 'wildman';
          targetWildmanId = w.id;
        }
      }

      let isWalking = false;

      if (e.isGeneral) {
        // =================================================================
        // SMART AI GENERAL BRAIN: 3-Minute Build-Up Truce + Exact Mana Spells + Base Defense & Raids
        // =================================================================
        const accentColor = getTeamAccentColor(e.team);
        const homeSpawn = getTribeSpawnPoint(e.team);
        const inEarlyPeaceTruce = matchElapsed < AI_PEACE_DURATION_SECONDS;

        // During the first 3 minutes, AI Generals do NOT attack unless an intruder walks right into their base!
        const targetInvadingHome = Boolean(
          targetPos && targetPos.distanceTo(homeSpawn) <= 20,
        );
        const canAttackNow = !inEarlyPeaceTruce || targetInvadingHome;

        // Smart Earthquake Target Selection:
        // Put Earthquakes INSIDE enemy bases (clusters of Huts / Training Huts),
        // NOT on isolated Guard Towers â€” unless there are many Guard Towers garrisoned with Firewarriors!
        let bestEarthquakeBldg: AiBuildingInfo | null = null;
        let bestEarthquakeScore = 0;
        let nearHostileBldg: AiBuildingInfo | null = null;
        let nearHostileBldgDist = SPELL_BY_ID.lightning.range;

        if (!inEarlyPeaceTruce) {
          for (const b of allBuildings) {
            if (areTeamsAllied(e.team, b.team) || b.stage === 0) continue;
            const db = Math.hypot(
              b.position.x - e.root.position.x,
              b.position.z - e.root.position.z,
            );
            if (db < nearHostileBldgDist) {
              nearHostileBldgDist = db;
              nearHostileBldg = b;
            }
            if (db > EARTHQUAKE_RANGE) continue;

            let baseBuildingsInQuake = 0;
            let towersInQuake = 0;
            let firewarriorTowersInQuake = 0;
            for (const otherB of allBuildings) {
              if (areTeamsAllied(e.team, otherB.team) || otherB.stage === 0) continue;
              const dQuake = Math.hypot(
                otherB.position.x - b.position.x,
                otherB.position.z - b.position.z,
              );
              if (dQuake > EARTHQUAKE_RADIUS * 0.95) continue;
              if (
                otherB.kind === 'hut' ||
                otherB.kind === 'warrior_hut' ||
                otherB.kind === 'firewarrior_hut'
              ) {
                baseBuildingsInQuake++;
              } else if (otherB.kind === 'guard_tower') {
                towersInQuake++;
                if (otherB.garrisonRole === 'firewarrior') {
                  firewarriorTowersInQuake++;
                }
              }
            }

            // Valid Earthquake target:
            // (A) Inside enemy base hitting at least 1 Hut/Training Hut (strongly preferring dense base clusters), OR
            // (B) A large cluster of >= 3 Guard Towers with >= 2 Firewarrior garrisons!
            let score = 0;
            if (baseBuildingsInQuake >= 1) {
              score = baseBuildingsInQuake * 10 + towersInQuake * 1.5;
            } else if (towersInQuake >= 3 && firewarriorTowersInQuake >= 2) {
              score = 8 + firewarriorTowersInQuake * 4 + towersInQuake;
            }
            if (score > bestEarthquakeScore) {
              bestEarthquakeScore = score;
              bestEarthquakeBldg = b;
            }
          }
        }

        // Count hostile units clustered near targetPos for smart AoE Earthquake / Lightning decisions
        let clusterCount = 0;
        if (targetPos && canAttackNow) {
          if (
            status === 'alive' &&
            generalRoot.position.distanceTo(targetPos) <= EARTHQUAKE_RADIUS * 0.85
          ) {
            clusterCount++;
          }
          for (const k of context.outdoorKnights) {
            if (k.position.distanceTo(targetPos) <= EARTHQUAKE_RADIUS * 0.85) {
              clusterCount++;
            }
          }
          for (const other of enemies.values()) {
            if (
              other.alive &&
              !areTeamsAllied(e.team, other.team) &&
              other.root.position.distanceTo(targetPos) <= EARTHQUAKE_RADIUS * 0.85
            ) {
              clusterCount++;
            }
          }
        }

        // 1. EARTHQUAKE ("Lakaii!") â€” cast inside enemy bases (Huts/Training Huts) or dense Firewarrior tower nests!
        const hasBaseQuakeTarget = Boolean(bestEarthquakeBldg);
        const hasDenseArmyTarget = Boolean(
          targetPos &&
            bestDist <= EARTHQUAKE_RANGE &&
            (clusterCount >= 4 || (targetKind === 'general' && clusterCount >= 2)),
        );
        if (
          canAttackNow &&
          e.aiSpellCharges.earthquake >= 1 &&
          e.earthquakeCooldown <= 0 &&
          (hasBaseQuakeTarget || hasDenseArmyTarget)
        ) {
          const quakeTarget = bestEarthquakeBldg
            ? bestEarthquakeBldg.position
            : targetPos!;
          e.aiSpellCharges.earthquake -= 1;
          e.earthquakeCooldown = 14.5;
          e.lightningCooldown = Math.max(e.lightningCooldown, 2.2);
          e.blastCooldown = Math.max(e.blastCooldown, 1.8);
          e.castAnimTimer = 0.85;
          e.combatHpTimer = 2.6;
          setEnemyFacingToward(
            e,
            quakeTarget.x - e.root.position.x,
            quakeTarget.z - e.root.position.z,
          );
          spawnIncantationLabel('"Lakaii!"', e.root.position, accentColor, 3.25);
          const aiEqOri: EarthquakeOrientation =
            Math.random() < 0.5 ? 'horizontal' : 'vertical';
          launchBlastFireball(
            'enemy',
            e.root.position,
            quakeTarget,
            EARTHQUAKE_RADIUS,
            null,
            undefined,
            'earthquake',
            undefined,
            e.team,
            undefined,
            aiEqOri,
          );
        } else if (
          // 2. LIGHTNING ("Shoka!") â€” long-range strike on enemy General, troops, or buildings!
          canAttackNow &&
          e.aiSpellCharges.lightning >= 1 &&
          e.lightningCooldown <= 0 &&
          ((targetPos && bestDist <= SPELL_BY_ID.lightning.range && bestDist > 3.6) ||
            (nearHostileBldg && nearHostileBldgDist <= SPELL_BY_ID.lightning.range))
        ) {
          const boltTarget =
            targetPos && bestDist <= SPELL_BY_ID.lightning.range
              ? targetPos
              : nearHostileBldg!.position;
          const boltDist = Math.hypot(
            boltTarget.x - e.root.position.x,
            boltTarget.z - e.root.position.z,
          );
          e.aiSpellCharges.lightning -= 1;
          e.lightningCooldown = 7.5;
          e.blastCooldown = Math.max(e.blastCooldown, 1.6);
          e.castAnimTimer = 0.85;
          e.combatHpTimer = 2.4;
          setEnemyFacingToward(
            e,
            boltTarget.x - e.root.position.x,
            boltTarget.z - e.root.position.z,
          );
          spawnIncantationLabel('"Shoka!"', e.root.position, accentColor, 3.1);
          const casterTeamForBolt = e.team;
          queueLightningStrike(
            'enemy',
            e.root.position,
            boltTarget,
            LIGHTNING_DELAY_BASE + boltDist * LIGHTNING_DELAY_PER_UNIT,
            0,
            {
              onConvertWildman: () => {},
              onLightningBuildings: (bx, bz, br) =>
                context.onDamageBuildingsInRadius?.(
                  bx,
                  bz,
                  br,
                  LIGHTNING_BUILDING_WOOD_DAMAGE,
                  true,
                  casterTeamForBolt,
                ) ?? { hitCount: 0, destroyedCount: 0 },
            },
            e.team,
          );
        } else if (
          // 3. BLAST ("Ta-ka!") â€” fast tactical fireball to knock foes back or drown them!
          canAttackNow &&
          e.aiSpellCharges.blast >= 1 &&
          e.blastCooldown <= 0 &&
          targetPos &&
          bestDist <= SPELL_BY_ID.blast.range
        ) {
          const canBlastTarget =
            (targetKind === 'general' && !generalAirborne.active) ||
            (targetKind === 'knight' && Boolean(targetKnightId)) ||
            (targetKind === 'rival' && Boolean(targetRivalId));
          if (canBlastTarget) {
            e.aiSpellCharges.blast -= 1;
            e.blastCooldown = Math.max(2.6, ENEMY_GENERAL_BLAST_COOLDOWN * 0.65);
            e.castAnimTimer = 0.85;
            e.combatHpTimer = 2.4;
            setEnemyFacingToward(
              e,
              targetPos.x - e.root.position.x,
              targetPos.z - e.root.position.z,
            );
            spawnIncantationLabel('"Ta-ka!"', e.root.position, accentColor, 3.1);
            context.onPlayEnemyBlast?.(e.root.position);
            launchBlastFireball(
              'enemy',
              e.root.position,
              targetPos,
              SPELL_BY_ID.blast.effectRadius,
              targetKind === 'general'
                ? { kind: 'general' }
                : targetKind === 'knight'
                  ? { kind: 'knight', id: targetKnightId! }
                  : { kind: 'enemy', id: targetRivalId! },
              undefined,
              'blast',
              undefined,
              e.team,
            );
          }
        }

        // Tactical movement & melee combat: stand and fight attackers at close range (including Ghost Army)
        // instead of moonwalking backwards, and always face the direction of travel if retreating on low HP!
        if (targetPos && targetKind && canAttackNow) {
          const dx = targetPos.x - e.root.position.x;
          const dz = targetPos.z - e.root.position.z;
          const dist = Math.hypot(dx, dz);

          const lowHpRetreat = e.hp < e.maxHp * 0.36 && dist > 2.6 && dist < 10.0;
          const hasReadyRangedSpell =
            (e.aiSpellCharges.blast > 0 && e.blastCooldown <= 0) ||
            (e.aiSpellCharges.lightning > 0 && e.lightningCooldown <= 0) ||
            (e.aiSpellCharges.earthquake > 0 && e.earthquakeCooldown <= 0);

          if (dist <= 2.45) {
            // Close-quarters melee combat: face attacker and strike back directly!
            setEnemyFacingToward(e, dx, dz);
            if (e.attackCooldown <= 0) {
              e.attackCooldown = ENEMY_ATTACK_COOLDOWN;
              e.attackAnimTimer = 0.42;
              e.combatHpTimer = 2.4;
              emitSpatialPunch(e.root.position);
              if (targetKind === 'general' && status === 'alive') {
                const dmg = computeCombatDamage(ENEMY_STRENGTH, GENERAL_WEAK_SCALE, 1);
                hp = Math.max(0, hp - dmg);
                generalCombatHpTimer = 2.4;
                if (hp <= 0) handleGeneralKilled(context);
              } else if (targetKind === 'knight' && targetKnightId) {
                const dmg = computeCombatDamage(ENEMY_STRENGTH, KNIGHT_WEAK_SCALE, 1);
                context.onDamageKnight(targetKnightId, dmg, {
                  kind: 'enemy',
                  id: e.id,
                });
              } else if (targetKind === 'rival' && targetRivalId) {
                const dmg = computeCombatDamage(ENEMY_STRENGTH, ENEMY_WEAK_SCALE, 1);
                damageEnemy(targetRivalId, dmg, e.team);
              }
            }
          } else if (lowHpRetreat) {
            // Turn and run forward away from danger (never walk backwards!)
            const rx = e.root.position.x - targetPos.x;
            const rz = e.root.position.z - targetPos.z;
            const rLen = Math.max(0.01, Math.hypot(rx, rz));
            setEnemyFacingToward(e, rx, rz);
            const step = 4.6 * dt;
            const nx = e.root.position.x + (rx / rLen) * step;
            const nz = e.root.position.z + (rz / rLen) * step;
            const s = terrain.sampleHeight(nx, nz);
            if (s && s.walkable && !context.isBlockedByWall(nx, nz)) {
              e.root.position.set(nx, s.y, nz);
              isWalking = true;
            }
          } else if (dist > 8.2 || !hasReadyRangedSpell) {
            // Advance toward the attacker to engage in melee or enter spell range
            setEnemyFacingToward(e, dx, dz);
            const step = 4.6 * dt;
            const nx = e.root.position.x + (dx / dist) * step;
            const nz = e.root.position.z + (dz / dist) * step;
            const s = terrain.sampleHeight(nx, nz);
            if (s && s.walkable && !context.isBlockedByWall(nx, nz)) {
              e.root.position.set(nx, s.y, nz);
              isWalking = true;
            } else if (e.aiThinkTimer <= 0) {
              e.aiThinkTimer = 1.2;
              e.aiWaypoints = terrain.buildPath(e.root.position, targetPos);
            }
          } else {
            setEnemyFacingToward(e, dx, dz);
          }
        } else if (nearHostileBldg && !inEarlyPeaceTruce) {
          setEnemyFacingToward(
            e,
            nearHostileBldg.position.x - e.root.position.x,
            nearHostileBldg.position.z - e.root.position.z,
          );
          if (nearHostileBldgDist > 11.0) {
            const dx = nearHostileBldg.position.x - e.root.position.x;
            const dz = nearHostileBldg.position.z - e.root.position.z;
            const step = 4.4 * dt;
            const nx = e.root.position.x + (dx / nearHostileBldgDist) * step;
            const nz = e.root.position.z + (dz / nearHostileBldgDist) * step;
            const s = terrain.sampleHeight(nx, nz);
            if (s && s.walkable && !context.isBlockedByWall(nx, nz)) {
              e.root.position.set(nx, s.y, nz);
              isWalking = true;
            }
          }
        } else {
          if (e.aiWaypoints.length > 0) {
            isWalking = advanceAlongWaypoints(e, 4.9);
          }

          if (e.aiThinkTimer <= 0) {
            e.aiThinkTimer = 1.4 + Math.random() * 0.7;

            // Check if any hostile unit is actually invading our own base!
            const defenseRadius =
              inEarlyPeaceTruce
                ? 20
                : 26 + (aiScriptProfiles[e.team]?.defenseRadIncr ?? 0);
            let baseThreat: THREE.Vector3 | null = null;
            if (
              hostileToPlayer &&
              status === 'alive' &&
              generalRoot.position.distanceTo(homeSpawn) < defenseRadius
            ) {
              baseThreat = generalRoot.position;
            }
            if (!baseThreat && hostileToPlayer) {
              for (const k of context.outdoorKnights) {
                if (k.position.distanceTo(homeSpawn) < defenseRadius) {
                  baseThreat = k.position;
                  break;
                }
              }
            }
            if (!baseThreat) {
              for (const other of enemies.values()) {
                if (
                  other.alive &&
                  !areTeamsAllied(e.team, other.team) &&
                  other.root.position.distanceTo(homeSpawn) < defenseRadius
                ) {
                  baseThreat = other.root.position;
                  break;
                }
              }
            }

            const totalCharges =
              e.aiSpellCharges.blast +
              e.aiSpellCharges.lightning +
              e.aiSpellCharges.earthquake;
            const teamStats = getTeamBuildingCounts(e.team);

            if (baseThreat) {
              e.aiTask = 'defend_base';
              const path = terrain.buildPath(e.root.position, baseThreat);
              if (path.length > 0) e.aiWaypoints = path;
            } else if (
              e.hp < e.maxHp * 0.5 &&
              e.root.position.distanceTo(homeSpawn) > 10
            ) {
              e.aiTask = 'defend_base';
              const path = terrain.buildPath(e.root.position, homeSpawn);
              if (path.length > 0) e.aiWaypoints = path;
            } else if (
              !inEarlyPeaceTruce &&
              totalCharges >= 1 &&
              teamStats.completedHuts >= 1 &&
              e.aiWaypoints.length === 0 &&
              aiCanRaid(e.team)
            ) {
              // After the 3-minute truce ends, launch smart offensive raids!
              const raidCandidates: THREE.Vector3[] = [];
              if (armageddonConfig && !elderTempleDestroyed && e.team !== 2) {
                raidCandidates.push(elderTempleWorldPos);
              }
              for (const b of allBuildings) {
                if (!areTeamsAllied(e.team, b.team) && b.stage > 0) {
                  raidCandidates.push(b.position);
                }
              }
              if (hostileToPlayer && status === 'alive') {
                raidCandidates.push(generalRoot.position);
              }
              for (const other of enemies.values()) {
                if (other.alive && !areTeamsAllied(e.team, other.team) && other.isGeneral) {
                  raidCandidates.push(other.root.position);
                }
              }
              raidCandidates.sort(
                (a, b) =>
                  a.distanceTo(e.root.position) - b.distanceTo(e.root.position),
              );
              const pickIdx = Math.min(
                raidCandidates.length - 1,
                Math.floor(Math.random() * Math.min(3, raidCandidates.length)),
              );
              const chosen = raidCandidates[pickIdx];
              if (chosen) {
                e.aiTask = 'attack_march';
                aiTeamRaidCounts[e.team]++;
                const path = terrain.buildPath(e.root.position, chosen);
                if (path.length > 0) {
                  e.aiWaypoints = path;
                }
              }
            } else if (
              wildmen.size > 0 &&
              (e.aiSpellCharges.convert > 0 ||
                e.aiSpellProgress.convert >= SPELL_BY_ID.convert.manaCost * 0.4) &&
              getTeamTotalPopulation(e.team) < MAX_TRIBE_POPULATION &&
              countLiveTeamFollowers(e.team) < RIVAL_MAX_KNIGHTS_PER_TEAM
            ) {
              // Actively hunt & convert Wildmen right from the start of the match!
              let bestWildTarget: WildmanEntity | null = null;
              let bestWildDist = 95;
              for (const w of wildmen.values()) {
                const dw = w.root.position.distanceTo(e.root.position);
                if (dw < bestWildDist) {
                  bestWildDist = dw;
                  bestWildTarget = w;
                }
              }
              if (bestWildTarget) {
                if (bestWildDist > SPELL_BY_ID.convert.range * 0.78) {
                  const path = terrain.buildPath(
                    e.root.position,
                    bestWildTarget.root.position,
                  );
                  if (path.length > 0) {
                    e.aiWaypoints = path;
                  }
                } else {
                  e.aiWaypoints = [];
                }
              }
            } else if (e.aiWaypoints.length === 0) {
              // Stay near expanding village during 3-minute build-up (overseeing huts & converting wildmen)
              const ang = Math.random() * Math.PI * 2;
              const rad = 4.0 + Math.random() * 8.0;
              const tx = homeSpawn.x + Math.cos(ang) * rad;
              const tz = homeSpawn.z + Math.sin(ang) * rad;
              const s = terrain.sampleHeight(tx, tz);
              if (s && s.walkable) {
                e.aiWaypoints = [new THREE.Vector3(tx, s.y, tz)];
              }
            }
          }
        }
      } else {
        // =================================================================
        // ENEMY FOLLOWER AI (Knights, Warriors, Firewarriors):
        // Balanced Hut/Training Hut/Tower Cadence + Specialist Combat!
        // =================================================================
        const isFirewarrior = e.role === 'firewarrior';
        const isWarrior = e.role === 'warrior';
        const baseUnitMoveSpeed = isWarrior
          ? WARRIOR_MOVE_SPEED
          : isFirewarrior
            ? FIREWARRIOR_MOVE_SPEED
            : 4.35;
        const unitMoveSpeed =
          baseUnitMoveSpeed *
          (e.soakedTimer > 0 ? WATER_BLAST_SOAK_SPEED_MULT : 1);
        const unitStrength = isWarrior
          ? WARRIOR_STRENGTH
          : isFirewarrior
            ? FIREWARRIOR_STRENGTH
            : ENEMY_STRENGTH;
        const unitAtkCd = isWarrior
          ? WARRIOR_ATTACK_COOLDOWN
          : isFirewarrior
            ? FIREWARRIOR_ATTACK_COOLDOWN
            : ENEMY_ATTACK_COOLDOWN;
        const fwHillBonus = THREE.MathUtils.clamp(
          Math.max(0, e.root.position.y - 2.2) * FIREWARRIOR_BLAST_HILL_BONUS_PER_Y,
          0,
          FIREWARRIOR_BLAST_MAX_HILL_BONUS,
        );
        const fwRange = FIREWARRIOR_BLAST_BASE_RANGE + fwHillBonus;

        // Firewarriors engage enemies from long range with AoE Blasts!
        if (isFirewarrior && targetPos && targetKind && bestDist <= fwRange) {
          const dx = targetPos.x - e.root.position.x;
          const dz = targetPos.z - e.root.position.z;
          setEnemyFacingToward(e, dx, dz);
          if (bestDist <= 2.0 && e.attackCooldown <= 0) {
            e.attackCooldown = unitAtkCd;
            e.attackAnimTimer = 0.42;
            e.combatHpTimer = 2.4;
            emitSpatialPunch(e.root.position);
            if (targetKind === 'general' && status === 'alive') {
              const dmg = computeCombatDamage(unitStrength, GENERAL_WEAK_SCALE, 1);
              hp = Math.max(0, hp - dmg);
              generalCombatHpTimer = 2.4;
              if (hp <= 0) handleGeneralKilled(context);
            } else if (targetKind === 'knight' && targetKnightId) {
              const dmg = computeCombatDamage(unitStrength, KNIGHT_WEAK_SCALE, 1);
              context.onDamageKnight(targetKnightId, dmg, {
                kind: 'enemy',
                id: e.id,
              });
            } else if (targetKind === 'rival' && targetRivalId) {
              const dmg = computeCombatDamage(unitStrength, ENEMY_WEAK_SCALE, 1);
              damageEnemy(targetRivalId, dmg, e.team);
            }
          } else if (e.blastCooldown <= 0) {
            e.blastCooldown = FIREWARRIOR_BLAST_COOLDOWN;
            e.attackAnimTimer = 0.42;
            e.combatHpTimer = 2.4;
            context.onPlayFirewarriorBlast?.(e.root.position);
            launchFirewarriorBlast(e.team, e.root.position, targetPos);
          }
        } else if (targetPos && targetKind && bestDist <= (isWarrior ? 11.5 : 8.5)) {
          // Engage nearby enemy intruders in melee!
          const dx = targetPos.x - e.root.position.x;
          const dz = targetPos.z - e.root.position.z;
          const dist = Math.hypot(dx, dz);
          setEnemyFacingToward(e, dx, dz);

          if (dist > 1.55) {
            isWalking = true;
            const step = unitMoveSpeed * dt;
            const nx = e.root.position.x + (dx / dist) * step;
            const nz = e.root.position.z + (dz / dist) * step;
            const s = terrain.sampleHeight(nx, nz);
            if (s && s.walkable && !context.isBlockedByWall(nx, nz)) {
              e.root.position.set(nx, s.y, nz);
            }
          } else if (e.attackCooldown <= 0) {
            e.attackCooldown = unitAtkCd;
            e.attackAnimTimer = 0.42;
            e.combatHpTimer = 2.4;
            emitSpatialPunch(e.root.position);
            if (targetKind === 'general' && status === 'alive') {
              const dmg = computeCombatDamage(unitStrength, GENERAL_WEAK_SCALE, 1);
              hp = Math.max(0, hp - dmg);
              generalCombatHpTimer = 2.4;
              if (hp <= 0) handleGeneralKilled(context);
            } else if (targetKind === 'knight' && targetKnightId) {
              const dmg = computeCombatDamage(unitStrength, KNIGHT_WEAK_SCALE, 1);
              context.onDamageKnight(targetKnightId, dmg, {
                kind: 'enemy',
                id: e.id,
              });
            } else if (targetKind === 'rival' && targetRivalId) {
              const dmg = computeCombatDamage(unitStrength, ENEMY_WEAK_SCALE, 1);
              damageEnemy(targetRivalId, dmg, e.team);
            } else if (targetKind === 'wildman' && targetWildmanId) {
              const dmg = computeCombatDamage(unitStrength, KNIGHT_WEAK_SCALE, 1);
              damageWildman(targetWildmanId, dmg);
            }
          }
        } else if (e.role !== 'knight') {
          // AI Warriors & Firewarriors cannot build:
          // - Armageddon wave raiders rush immediately; citadel guards hold outer posts
          // - Firewarriors automatically march into & garrison ungarrisoned Guard Towers to rain blasts!
          // - Warriors hold defensive posts in front of Guard Towers & enemy-facing perimeter, while surplus Warriors raid!
          const isArmageddonRushWave = Boolean(
            armageddonConfig && e.team === 2 && e.aiTask === 'attack_march',
          );
          const isArmageddonCitadelGuard = Boolean(
            armageddonConfig && e.team === 2 && e.aiTask === 'defend_base',
          );

          // AI Firewarriors actively garrison open Guard Towers facing the enemy!
          if (
            e.role === 'firewarrior' &&
            !isArmageddonRushWave &&
            !isArmageddonCitadelGuard &&
            context.garrisonTeamGuardTower
          ) {
            const teamStats = getTeamBuildingCounts(e.team);
            let targetTower = e.aiTargetBuildingId
              ? teamStats.ungarrisonedTowers.find(
                  (t) => t.id === e.aiTargetBuildingId,
                ) ?? null
              : null;
            if (!targetTower && teamStats.ungarrisonedTowers.length > 0) {
              // Claim nearest ungarrisoned Guard Tower not already claimed by another Firewarrior
              let bestDist = Infinity;
              for (const tw of teamStats.ungarrisonedTowers) {
                let claimed = false;
                for (const mate of enemies.values()) {
                  if (
                    mate.alive &&
                    mate.id !== e.id &&
                    mate.team === e.team &&
                    mate.role === 'firewarrior' &&
                    mate.aiTargetBuildingId === tw.id
                  ) {
                    claimed = true;
                    break;
                  }
                }
                if (claimed) continue;
                const d = Math.hypot(
                  tw.position.x - e.root.position.x,
                  tw.position.z - e.root.position.z,
                );
                if (d < bestDist) {
                  bestDist = d;
                  targetTower = tw;
                }
              }
              if (targetTower) {
                e.aiTargetBuildingId = targetTower.id;
                e.aiWaypoints = terrain.buildPath(
                  e.root.position,
                  targetTower.doorPosition ?? targetTower.position,
                );
              }
            }

            if (targetTower) {
              const entryPos = targetTower.doorPosition ?? targetTower.position;
              const dTower = Math.hypot(
                entryPos.x - e.root.position.x,
                entryPos.z - e.root.position.z,
              );
              if (dTower <= 3.1) {
                if (context.garrisonTeamGuardTower(targetTower.id, 'firewarrior')) {
                  e.alive = false;
                  if (selectedEnemyId === e.id) selectedEnemyId = null;
                  if (hoveredEnemyId === e.id) hoveredEnemyId = null;
                  disposeEnemyEntity(e);
                  enemies.delete(e.id);
                  continue;
                }
                e.aiTargetBuildingId = null;
              } else {
                if (e.aiWaypoints.length === 0) {
                  const p = terrain.buildPath(e.root.position, entryPos);
                  e.aiWaypoints = p.length > 0 ? p : [entryPos.clone()];
                }
                isWalking = advanceAlongWaypoints(e, unitMoveSpeed);
                e.aiThinkTimer = 0.6;
              }
            } else {
              e.aiTargetBuildingId = null;
            }
          }

          if (e.aiWaypoints.length > 0) {
            isWalking = advanceAlongWaypoints(e, unitMoveSpeed);
          } else if (e.aiThinkTimer <= 0) {
            e.aiThinkTimer = isArmageddonRushWave
              ? 1.1 + Math.random() * 0.9
              : 1.9 + Math.random() * 1.4;
            const home = getTribeSpawnPoint(e.team);
            const enemyBase = getNearestHostileBase(e.team);
            const teamStats = getTeamBuildingCounts(e.team);

            // Count how many Warriors of this team are already defending vs raiding
            let warriorOrdinal = 0;
            if (e.role === 'warrior') {
              for (const mate of enemies.values()) {
                if (!mate.alive || mate.isGeneral || mate.team !== e.team) continue;
                if (mate.role !== 'warrior') continue;
                if (mate.id === e.id) break;
                warriorOrdinal++;
              }
            }
            const defenseWarriorQuota = Math.min(
              4,
              Math.max(2, teamStats.completedTowers),
            );
            const isTowerDefender =
              !isArmageddonRushWave &&
              !isArmageddonCitadelGuard &&
              (e.role === 'warrior'
                ? warriorOrdinal < defenseWarriorQuota ||
                  matchElapsed < AI_PEACE_DURATION_SECONDS
                : matchElapsed < AI_PEACE_DURATION_SECONDS);

            if (
              isArmageddonRushWave ||
              (!isArmageddonCitadelGuard &&
                !isTowerDefender &&
                matchElapsed >= AI_PEACE_DURATION_SECONDS)
            ) {
              const hostileBldgs = allBuildings.filter(
                (b) => !areTeamsAllied(e.team, b.team) && b.stage > 0,
              );
              const pickTarget =
                armageddonConfig && !elderTempleDestroyed && e.team !== 2 && Math.random() < 0.6
                  ? elderTempleWorldPos
                  : hostileBldgs.length > 0
                    ? hostileBldgs[Math.floor(Math.random() * hostileBldgs.length)].position
                    : hostileToPlayer && status === 'alive'
                      ? generalRoot.position
                      : enemyBase;
              const path = terrain.buildPath(e.root.position, pickTarget);
              if (path.length > 0) e.aiWaypoints = path;
            } else if (isArmageddonCitadelGuard) {
              // Patrol tightly around assigned outer bridge / perimeter post
              const ang = Math.random() * Math.PI * 2;
              const rad = 1.8 + Math.random() * 3.8;
              const tx = e.home.x + Math.cos(ang) * rad;
              const tz = e.home.z + Math.sin(ang) * rad;
              const s = terrain.sampleHeight(tx, tz);
              if (s && s.walkable) {
                e.aiWaypoints = [new THREE.Vector3(tx, s.y, tz)];
              }
            } else {
              // Defend right in front of enemy-facing Guard Towers (Warriors) or behind towers (Firewarriors)!
              const dxE = enemyBase.x - home.x;
              const dzE = enemyBase.z - home.z;
              const dLen = Math.max(0.01, Math.hypot(dxE, dzE));
              const dirX = dxE / dLen;
              const dirZ = dzE / dLen;

              let anchorPos = new THREE.Vector3(
                home.x + dirX * 14.0,
                home.y,
                home.z + dirZ * 14.0,
              );
              if (teamStats.completedTowerList.length > 0) {
                const assignedTower =
                  teamStats.completedTowerList[
                    warriorOrdinal % teamStats.completedTowerList.length
                  ];
                // Warriors screen slightly in front of the tower; un-garrisoned Firewarriors hold beside it
                const screenOffset = e.role === 'warrior' ? 3.8 : -2.4;
                anchorPos = new THREE.Vector3(
                  assignedTower.position.x + dirX * screenOffset,
                  assignedTower.position.y,
                  assignedTower.position.z + dirZ * screenOffset,
                );
              }
              const jitterAng = Math.random() * Math.PI * 2;
              const jitterR = 1.6 + Math.random() * 3.4;
              const tx = anchorPos.x + Math.cos(jitterAng) * jitterR;
              const tz = anchorPos.z + Math.sin(jitterAng) * jitterR;
              const s = terrain.sampleHeight(tx, tz);
              if (s && s.walkable) {
                const p = terrain.buildPath(
                  e.root.position,
                  new THREE.Vector3(tx, s.y, tz),
                );
                if (p.length > 0) e.aiWaypoints = p;
              }
            }
          }
        } else {
          // AI Knight (Builder) â€” Human-Like Sustainable Wood Farming, Row-Grid Building & Fast 199-Pop Boom!
          const runAiWoodHarvest = (worker: EnemyEntity): boolean => {
            if (!context.findNearestWoodSource) return false;
            if (!worker.targetWoodId || !worker.targetWoodPos || !worker.targetWoodKind) {
              // When expanding parallel hut rows, periodically harvest trees standing directly
              // on the next row slots so builders clear building room while leaving edge forests intact!
              const blockingRowTree =
                Math.random() < 0.55
                  ? findTreeBlockingParallelHutRow(worker.team)
                  : null;
              if (blockingRowTree) {
                worker.targetWoodId = blockingRowTree.id;
                worker.targetWoodKind = 'tree';
                worker.targetWoodPos = blockingRowTree.position.clone();
              } else {
                const src = context.findNearestWoodSource(worker.root.position, {
                  sustainable: true,
                  homePos: getTribeSpawnPoint(worker.team),
                });
                if (!src) return false;
                worker.targetWoodId = src.id;
                worker.targetWoodKind = src.kind;
                worker.targetWoodPos = src.position.clone();
              }
              worker.chopTimer = 0;
              worker.chopCount = 0;
              const p = terrain.buildPath(worker.root.position, worker.targetWoodPos);
              worker.aiWaypoints = p.length > 0 ? p : [worker.targetWoodPos.clone()];
            }
            const distWood = Math.hypot(
              worker.targetWoodPos.x - worker.root.position.x,
              worker.targetWoodPos.z - worker.root.position.z,
            );
            if (distWood <= 2.35) {
              worker.aiWaypoints = [];
              setEnemyFacingToward(
                worker,
                worker.targetWoodPos.x - worker.root.position.x,
                worker.targetWoodPos.z - worker.root.position.z,
              );
              if (worker.targetWoodKind === 'pile') {
                const took = context.takeFromPile?.(worker.targetWoodId) ?? false;
                worker.targetWoodId = null;
                worker.targetWoodKind = null;
                worker.targetWoodPos = null;
                if (took) {
                  worker.carryingWood = true;
                }
                return false;
              }
              // Exact same tree-chopping speed as a regular player Knight (4 chops x 0.85s = 3.4s per log)
              worker.chopTimer += dt;
              if (worker.workAnimTimer <= 0.05) {
                worker.workAnimTimer = 0.42;
              }
              if (worker.chopTimer >= KNIGHT_CHOP_DURATION) {
                worker.chopTimer = 0;
                worker.chopCount++;
                context.onRustleTree(worker.targetWoodId);
                if (worker.chopCount >= KNIGHT_CHOPS_PER_LOG) {
                  const harvested =
                    context.harvestFromTree?.(worker.targetWoodId) ?? false;
                  worker.chopCount = 0;
                  worker.targetWoodId = null;
                  worker.targetWoodKind = null;
                  worker.targetWoodPos = null;
                  if (harvested) {
                    worker.carryingWood = true;
                  }
                }
              }
              return false;
            }
            if (worker.aiWaypoints.length === 0) {
              const p = terrain.buildPath(worker.root.position, worker.targetWoodPos);
              if (p.length > 0) {
                worker.aiWaypoints = p;
              } else {
                // Wood source unreachable -> clear and re-search
                worker.targetWoodId = null;
                worker.targetWoodKind = null;
                worker.targetWoodPos = null;
                return false;
              }
            }
            return advanceAlongWaypoints(worker, 4.4);
          };

          const activePlan = e.aiTargetBuildingId
            ? allBuildings.find(
                (b) => b.id === e.aiTargetBuildingId && b.stage === 0,
              ) ?? null
            : null;
          const activeUpgradeHut =
            !activePlan && e.aiTask === 'upgrade_hut' && e.aiTargetBuildingId
              ? allBuildings.find(
                  (b) =>
                    b.id === e.aiTargetBuildingId &&
                    b.kind === 'hut' &&
                    b.stage > 0 &&
                    b.stage < HUT_MAX_LEVEL &&
                    (b.frontWoodCount ?? 0) < HUT_UPGRADE_WOOD_COST &&
                    !b.doorBlockedByTree,
                ) ?? null
              : null;

          if (activePlan) {
            const needWood =
              (activePlan.woodDelivered ?? 0) < (activePlan.woodRequired ?? 4);
            const dropTarget = activePlan.doorPosition ?? activePlan.position;
            const workReach =
              activePlan.kind === 'firewarrior_hut' ? 5.35 : 4.45;

            if (needWood && context.deliverWoodToHut && context.findNearestWoodSource) {
              if (e.carryingWood) {
                const distDrop = Math.hypot(
                  dropTarget.x - e.root.position.x,
                  dropTarget.z - e.root.position.z,
                );
                if (distDrop <= workReach) {
                  e.aiWaypoints = [];
                  context.deliverWoodToHut(activePlan.id);
                  e.carryingWood = false;
                  e.targetWoodId = null;
                  e.targetWoodKind = null;
                  e.targetWoodPos = null;
                } else {
                  if (e.aiWaypoints.length === 0) {
                    const p = terrain.buildPath(e.root.position, dropTarget);
                    e.aiWaypoints = p.length > 0 ? p : [dropTarget.clone()];
                  }
                  isWalking = advanceAlongWaypoints(e, 4.35);
                }
              } else {
                isWalking = runAiWoodHarvest(e);
              }
            } else {
              // All required logs delivered -> hammer at exact regular player construction speed!
              const distToPlan = Math.hypot(
                activePlan.position.x - e.root.position.x,
                activePlan.position.z - e.root.position.z,
              );
              if (distToPlan <= workReach) {
                e.aiWaypoints = [];
                setEnemyFacingToward(
                  e,
                  activePlan.position.x - e.root.position.x,
                  activePlan.position.z - e.root.position.z,
                );
                if (e.workAnimTimer <= 0.05) {
                  e.workAnimTimer = 0.42;
                }
                const workRes = context.advanceConstruction
                  ? context.advanceConstruction(activePlan.id, dt)
                  : !advancedAiBuildingIdsThisFrame.has(activePlan.id)
                    ? (() => {
                        advancedAiBuildingIdsThisFrame.add(activePlan.id);
                        return context.advanceTeamBuildingWork?.(
                          activePlan.id,
                          dt,
                        );
                      })()
                    : undefined;
                if (workRes?.completedNow) {
                  const postPop = getTeamTotalPopulation(e.team);
                  aiTeamNextBuildAt[e.team] =
                    matchElapsed +
                    (postPop < MAX_TRIBE_POPULATION
                      ? 0.4
                      : AI_BUILD_PLAN_COOLDOWN_SECONDS);
                  e.aiTargetBuildingId = null;
                  e.aiBuildTargetPos = null;
                  e.aiTask = 'idle';
                  e.aiThinkTimer = 0.25 + Math.random() * 0.25;
                }
              } else {
                if (e.aiWaypoints.length === 0) {
                  const path = terrain.buildPath(e.root.position, dropTarget);
                  e.aiWaypoints = path.length > 0 ? path : [dropTarget.clone()];
                }
                isWalking = advanceAlongWaypoints(e, 4.35);
              }
            }
          } else if (activeUpgradeHut && context.deliverWoodToHut) {
            // Haul real wood logs to completed Huts so they upgrade to Level 2 & Level 3 at exact player speed!
            const dropTarget =
              activeUpgradeHut.doorPosition ?? activeUpgradeHut.position;
            if (e.carryingWood) {
              const distDoor = Math.hypot(
                dropTarget.x - e.root.position.x,
                dropTarget.z - e.root.position.z,
              );
              if (distDoor <= 3.6) {
                e.aiWaypoints = [];
                context.deliverWoodToHut(activeUpgradeHut.id);
                e.carryingWood = false;
                e.targetWoodId = null;
                e.targetWoodKind = null;
                e.targetWoodPos = null;
                e.aiTargetBuildingId = null;
                e.aiTask = 'idle';
                e.aiThinkTimer = 0.45;
              } else {
                if (e.aiWaypoints.length === 0) {
                  const p = terrain.buildPath(e.root.position, dropTarget);
                  e.aiWaypoints = p.length > 0 ? p : [dropTarget.clone()];
                }
                isWalking = advanceAlongWaypoints(e, 4.35);
              }
            } else {
              isWalking = runAiWoodHarvest(e);
            }
          } else if (
            e.aiBuildTargetPos &&
            (e.aiTask === 'build_hut' ||
              e.aiTask === 'build_tower' ||
              e.aiTask === 'build_warrior_hut' ||
              e.aiTask === 'build_firewarrior_hut')
          ) {
            const distToSite = Math.hypot(
              e.aiBuildTargetPos.x - e.root.position.x,
              e.aiBuildTargetPos.z - e.root.position.z,
            );
            if (distToSite <= 3.8) {
              const kind:
                | 'hut'
                | 'guard_tower'
                | 'warrior_hut'
                | 'firewarrior_hut' =
                e.aiTask === 'build_tower'
                  ? 'guard_tower'
                  : e.aiTask === 'build_warrior_hut'
                    ? 'warrior_hut'
                    : e.aiTask === 'build_firewarrior_hut'
                      ? 'firewarrior_hut'
                      : 'hut';
              const placed = context.placeTeamBuildingPlanAt?.(
                e.aiBuildTargetPos.x,
                e.aiBuildTargetPos.z,
                kind,
                e.team,
              );
              if (placed) {
                e.aiTargetBuildingId = placed.id;
                e.aiWaypoints = [];
              } else {
                e.aiBuildAttemptCursor++;
                e.aiBuildTargetPos = null;
                e.aiTask = 'idle';
                e.aiThinkTimer = 1.0;
              }
            } else {
              if (e.aiWaypoints.length === 0) {
                const path = terrain.buildPath(
                  e.root.position,
                  e.aiBuildTargetPos,
                );
                if (path.length > 0) {
                  e.aiWaypoints = path;
                } else {
                  e.aiBuildAttemptCursor++;
                  e.aiBuildTargetPos = null;
                  e.aiTask = 'idle';
                  e.aiThinkTimer = 1.0;
                }
              }
              isWalking = advanceAlongWaypoints(e, 4.35);
            }
          } else {
            if (e.aiWaypoints.length > 0) {
              isWalking = advanceAlongWaypoints(e, 4.1);
            }
            if (e.aiThinkTimer <= 0 && !mapDisablesRivalBaseBuilding) {
              e.aiThinkTimer = 0.65 + Math.random() * 0.45;
              e.aiTargetBuildingId = null;
              e.aiTask = 'idle';

              const stats = getTeamBuildingCounts(e.team);
              const teamTotalPop = getTeamTotalPopulation(e.team);

              let teamWarriors = 0;
              let teamFirewarriors = 0;
              let teamKnights = 0;
              for (const mate of enemies.values()) {
                if (!mate.alive || mate.isGeneral || mate.team !== e.team) continue;
                if (mate.role === 'warrior') teamWarriors++;
                else if (mate.role === 'firewarrior') teamFirewarriors++;
                else teamKnights++;
              }

              // Periodically train an AI Knight into a Firewarrior (for Towers & defense) or Warrior (base defense & raids) once Training Huts exist!
              // Keep enough builder Knights active so booming to 199 pop never stalls!
              const totalFirewarriorsActive =
                teamFirewarriors + stats.garrisonedFirewarriorTowers;
              const desiredFirewarriors = Math.min(
                12,
                Math.max(4, stats.completedTowers + 2),
              );
              const desiredWarriors = Math.min(
                10,
                Math.max(4, stats.completedTowers + 2),
              );
              const minReserveBuilders = teamTotalPop < MAX_TRIBE_POPULATION ? 5 : 3;
              if (
                matchElapsed >= aiTeamNextTrainAt[e.team] &&
                teamKnights >= minReserveBuilders
              ) {
                const needsTowerGunners =
                  stats.completedFirewarriorHuts > 0 &&
                  stats.ungarrisonedTowers.length > 0 &&
                  teamFirewarriors < stats.ungarrisonedTowers.length;
                const promoteOrder: ('firewarrior' | 'warrior')[] =
                  needsTowerGunners || totalFirewarriorsActive <= teamWarriors
                    ? ['firewarrior', 'warrior']
                    : ['warrior', 'firewarrior'];
                let promotedRole = false;
                for (const role of promoteOrder) {
                  const roleReady =
                    role === 'firewarrior'
                      ? stats.completedFirewarriorHuts > 0 &&
                        totalFirewarriorsActive < desiredFirewarriors
                      : stats.completedWarriorHuts > 0 &&
                        teamWarriors < desiredWarriors;
                  if (roleReady) {
                    aiTeamNextTrainAt[e.team] =
                      matchElapsed +
                      (needsTowerGunners
                        ? 11.0
                        : role === 'firewarrior'
                          ? 18.0
                          : 19.0);
                    promoteAiFollowerRole(e, role);
                    promotedRole = true;
                    break;
                  }
                }
                if (promotedRole) continue;
              }

              // 1. Help finish an existing stage-0 plan (up to 3 Knights per plan for fast human hauling & hammering!)
              let planToHelp: AiBuildingInfo | null = null;
              for (const plan of stats.unfinished) {
                let assignedHere = 0;
                for (const mate of enemies.values()) {
                  if (
                    mate.alive &&
                    !mate.isGeneral &&
                    mate.team === e.team &&
                    mate.id !== e.id &&
                    mate.aiTargetBuildingId === plan.id
                  ) {
                    assignedHere++;
                  }
                }
                const maxHelpers =
                  plan.kind === 'firewarrior_hut' ? 4 : 3;
                if (assignedHere < maxHelpers) {
                  planToHelp = plan;
                  break;
                }
              }

              if (planToHelp) {
                e.aiTargetBuildingId = planToHelp.id;
                e.aiTask =
                  planToHelp.kind === 'guard_tower'
                    ? 'build_tower'
                    : planToHelp.kind === 'warrior_hut'
                      ? 'build_warrior_hut'
                      : planToHelp.kind === 'firewarrior_hut'
                        ? 'build_firewarrior_hut'
                        : 'build_hut';
                e.aiWaypoints = [];
              } else {
                // Count how many other Knights are already placing a new plan or upgrading huts
                let otherPlanners = 0;
                let otherUpgraders = 0;
                for (const mate of enemies.values()) {
                  if (
                    mate.alive &&
                    !mate.isGeneral &&
                    mate.team === e.team &&
                    mate.id !== e.id
                  ) {
                    if (
                      !mate.aiTargetBuildingId &&
                      (mate.aiTask === 'build_hut' ||
                        mate.aiTask === 'build_tower' ||
                        mate.aiTask === 'build_warrior_hut' ||
                        mate.aiTask === 'build_firewarrior_hut')
                    ) {
                      otherPlanners++;
                    } else if (mate.aiTask === 'upgrade_hut') {
                      otherUpgraders++;
                    }
                  }
                }

                // Fast human-like boom to 199 population:
                // - Lay neat parallel rows of Huts across the plateau using sustainably farmed wood
                // - Upgrade existing Huts to Lv2 & Lv3 (+5/+7 pop cap & 2x breeding speed!) in parallel
                // - ALWAYS build Firewarrior Hut FIRST (after 2 huts or 12s)
                // - Build Warrior Hut under 1-2 minutes (~55-79s)
                // - Build outer-perimeter & bridge Guard Towers (manned by Firewarriors, screened by Warriors)
                const TARGET_AI_HUTS = aiHutTargetFor(e.team);
                const TARGET_AI_TOWERS = 12;
                const needsMorePop = teamTotalPop < MAX_TRIBE_POPULATION;
                const boomingMode = needsMorePop && stats.hutsTotal < TARGET_AI_HUTS;
                const maxConcurrentPlans = boomingMode
                  ? Math.max(2, Math.min(6, Math.max(2, Math.floor(teamKnights * 0.6))))
                  : teamKnights >= 3
                    ? aiMaxConcurrentPlans(e.team)
                    : 1;
                const canStartNewPlan =
                  stats.unfinished.length + otherPlanners < maxConcurrentPlans &&
                  (boomingMode || matchElapsed >= aiTeamNextBuildAt[e.team]);

                const desiredTowersForHuts =
                  stats.hutsTotal >= 4 && stats.firewarriorHutsTotal > 0
                    ? Math.min(
                        TARGET_AI_TOWERS,
                        Math.max(1, Math.floor(stats.hutsTotal / 2)),
                      )
                    : 0;
                const shouldBuildFirewarriorHut =
                  stats.firewarriorHutsTotal === 0 &&
                  (stats.completedHuts >= 2 ||
                    stats.hutsTotal >= 2 ||
                    matchElapsed >= 12);
                const warriorHutUnlockAt = 55 + (e.team % 3) * 12; // 55s..79s (reliably under 1-2 mins!)
                const shouldBuildWarriorHut =
                  stats.warriorHutsTotal === 0 &&
                  stats.firewarriorHutsTotal > 0 &&
                  matchElapsed >= warriorHutUnlockAt;
                const shouldBuildTower =
                  stats.hutsTotal >= 4 &&
                  stats.firewarriorHutsTotal > 0 &&
                  stats.towersTotal < TARGET_AI_TOWERS &&
                  (!needsMorePop ||
                    stats.hutsTotal >= TARGET_AI_HUTS ||
                    stats.towersTotal < desiredTowersForHuts);

                let assignedNewPlan = false;

                // Start upgrading completed Huts early (at 3+ huts) in parallel with hut expansion so breeding & pop cap skyrocket to 199!
                const maxParallelUpgraders = Math.max(
                  2,
                  Math.floor(teamKnights * 0.42),
                );
                const upgradeTarget =
                  needsMorePop &&
                  stats.completedHuts >= 3 &&
                  stats.upgradeableHuts.length > 0 &&
                  otherUpgraders < maxParallelUpgraders
                    ? stats.upgradeableHuts.find((uh) => {
                        let assignedUpg = 0;
                        for (const mate of enemies.values()) {
                          if (
                            mate.alive &&
                            !mate.isGeneral &&
                            mate.team === e.team &&
                            mate.id !== e.id &&
                            mate.aiTask === 'upgrade_hut' &&
                            mate.aiTargetBuildingId === uh.id
                          ) {
                            assignedUpg++;
                          }
                        }
                        return assignedUpg === 0;
                      }) ?? null
                    : null;

                if (canStartNewPlan && stats.hutsTotal < 2 && needsMorePop) {
                  // Immediately lay down the first neat row of huts beside the Reincarnation Site!
                  const hutSpot = pickHomeHutCandidate(
                    e.team,
                    e.aiBuildAttemptCursor++,
                    false,
                    'hut',
                  );
                  if (hutSpot) {
                    e.aiTask = 'build_hut';
                    e.aiBuildTargetPos = hutSpot;
                    e.aiWaypoints = terrain.buildPath(e.root.position, hutSpot);
                    assignedNewPlan = true;
                  }
                } else if (canStartNewPlan && shouldBuildFirewarriorHut) {
                  // ALWAYS build the Firewarrior Hut first!
                  const spot = pickHomeHutCandidate(
                    e.team,
                    e.aiBuildAttemptCursor++,
                    true,
                    'firewarrior_hut',
                  );
                  if (spot) {
                    e.aiTask = 'build_firewarrior_hut';
                    e.aiBuildTargetPos = spot;
                    e.aiWaypoints = terrain.buildPath(e.root.position, spot);
                    assignedNewPlan = true;
                  }
                } else if (canStartNewPlan && shouldBuildWarriorHut) {
                  // Build Warrior Hut under 1-2 minutes into the match!
                  const spot = pickHomeHutCandidate(
                    e.team,
                    e.aiBuildAttemptCursor++,
                    false,
                    'warrior_hut',
                  );
                  if (spot) {
                    e.aiTask = 'build_warrior_hut';
                    e.aiBuildTargetPos = spot;
                    e.aiWaypoints = terrain.buildPath(e.root.position, spot);
                    assignedNewPlan = true;
                  }
                } else if (
                  canStartNewPlan &&
                  shouldBuildTower &&
                  (stats.hutsTotal >= 6 || stats.towersTotal === 0)
                ) {
                  // Build outer-perimeter & bridge choke-point Guard Towers!
                  const towerSpot = pickLaneGuardTowerCandidate(
                    e.team,
                    e.aiBuildAttemptCursor++,
                  );
                  if (towerSpot) {
                    e.aiTask = 'build_tower';
                    e.aiBuildTargetPos = towerSpot;
                    e.aiWaypoints = terrain.buildPath(e.root.position, towerSpot);
                    assignedNewPlan = true;
                  }
                } else if (
                  upgradeTarget &&
                  stats.hutsTotal >= 5 &&
                  (stats.unfinished.length >= 2 || Math.random() < 0.45)
                ) {
                  e.aiTask = 'upgrade_hut';
                  e.aiTargetBuildingId = upgradeTarget.id;
                  e.aiWaypoints = [];
                  assignedNewPlan = true;
                }

                // Rapid neat row-grid Hut boom all the way to 199 population!
                if (
                  !assignedNewPlan &&
                  canStartNewPlan &&
                  needsMorePop &&
                  stats.hutsTotal < TARGET_AI_HUTS
                ) {
                  const hutSpot = pickHomeHutCandidate(
                    e.team,
                    e.aiBuildAttemptCursor++,
                    false,
                  );
                  if (hutSpot) {
                    e.aiTask = 'build_hut';
                    e.aiBuildTargetPos = hutSpot;
                    e.aiWaypoints = terrain.buildPath(e.root.position, hutSpot);
                    assignedNewPlan = true;
                  }
                }

                // Fallback: build additional outer-perimeter/bridge Guard Towers or upgrade Huts
                if (!assignedNewPlan && canStartNewPlan && shouldBuildTower) {
                  const towerSpot = pickLaneGuardTowerCandidate(
                    e.team,
                    e.aiBuildAttemptCursor++,
                  );
                  if (towerSpot) {
                    e.aiTask = 'build_tower';
                    e.aiBuildTargetPos = towerSpot;
                    e.aiWaypoints = terrain.buildPath(e.root.position, towerSpot);
                    assignedNewPlan = true;
                  }
                }

                if (!assignedNewPlan && upgradeTarget) {
                  e.aiTask = 'upgrade_hut';
                  e.aiTargetBuildingId = upgradeTarget.id;
                  e.aiWaypoints = [];
                  assignedNewPlan = true;
                }

                if (!assignedNewPlan && e.aiWaypoints.length === 0) {
                  // Patrol around village while waiting on build cooldown or at 199 cap
                  const home = getTribeSpawnPoint(e.team);
                  const ang = Math.random() * Math.PI * 2;
                  const rad = 6 + Math.random() * 14;
                  const tx = home.x + Math.cos(ang) * rad;
                  const tz = home.z + Math.sin(ang) * rad;
                  const s = terrain.sampleHeight(tx, tz);
                  if (s && s.walkable) {
                    e.aiWaypoints = [new THREE.Vector3(tx, s.y, tz)];
                  }
                }
              }
            }
          }
        }
      }

      if (e.fireGiantModel) {
        const targetYaw = Math.atan2(e.faceDirX, e.faceDirZ);
        let yawDelta = targetYaw - e.fireGiantModel.root.rotation.y;
        while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
        while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        e.fireGiantModel.root.rotation.y +=
          yawDelta * Math.min(1, dt * 8);
        animateFireGiant3DModel(
          e.fireGiantModel,
          elapsed,
          (elapsed + e.animSeed) * 5.2,
          isWalking,
          e.attackAnimTimer > 0 ? e.attackAnimTimer / 0.42 : 0,
          e.animSeed,
        );
      } else if (e.isGeneral && e.spriteGeo && e.spriteCache) {
        const genAtlas = getRivalGeneralAtlas(e.team);
        const { dir, flipX } = computeEnemyCameraFacing(e, camera);
        if (e.reincarnateAnimTimer > 0) {
          const count = genAtlas.getFrameCount('reincarnate', dir);
          const idx = Math.min(
            count - 1,
            Math.max(
              0,
              Math.floor(((0.65 - e.reincarnateAnimTimer) / 0.65) * count),
            ),
          );
          genAtlas.applyFrameToGeometry(
            e.spriteGeo,
            e.spriteCache,
            'reincarnate',
            dir,
            idx,
            false,
          );
        } else if (e.castAnimTimer > 0) {
          const count = genAtlas.getFrameCount('cast', dir);
          const idx = Math.min(
            count - 1,
            Math.max(0, Math.floor(((0.85 - e.castAnimTimer) / 0.85) * count)),
          );
          genAtlas.applyFrameToGeometry(
            e.spriteGeo,
            e.spriteCache,
            'cast',
            dir,
            idx,
            flipX,
          );
        } else if (e.attackAnimTimer > 0) {
          const count = genAtlas.getFrameCount('attack', dir);
          const idx = Math.min(
            count - 1,
            Math.max(
              0,
              Math.floor(((0.42 - e.attackAnimTimer) / 0.42) * count),
            ),
          );
          genAtlas.applyFrameToGeometry(
            e.spriteGeo,
            e.spriteCache,
            'attack',
            dir,
            idx,
            flipX,
          );
        } else if (isWalking) {
          const count = genAtlas.getFrameCount('walk', dir);
          const walkStep = Math.floor((elapsed + e.animSeed) * 10.5) % count;
          genAtlas.applyFrameToGeometry(
            e.spriteGeo,
            e.spriteCache,
            'walk',
            dir,
            walkStep,
            flipX,
          );
        } else {
          const count = genAtlas.getFrameCount('idle', dir);
          const idleStep = Math.floor((elapsed + e.animSeed) * 2.4) % count;
          genAtlas.applyFrameToGeometry(
            e.spriteGeo,
            e.spriteCache,
            'idle',
            dir,
            idleStep,
            flipX,
          );
        }
      } else if (!e.isGeneral && e.spriteGeo && e.spriteCache) {
        if (e.role === 'warrior' || e.role === 'firewarrior') {
          const specAtlas = aiSpecialistAtlases[e.team][e.role];
          const { dir, flipX } = computeEnemyCameraFacing(e, camera);
          const specState: SpecialistAnimState =
            e.attackAnimTimer > 0 ? 'attack' : isWalking ? 'walk' : 'stand';
          const specFrame =
            e.attackAnimTimer > 0
              ? Math.min(
                  3,
                  Math.max(
                    0,
                    Math.floor(((0.42 - e.attackAnimTimer) / 0.42) * 4),
                  ),
                )
              : Math.floor((elapsed + e.animSeed) * 9) % 4;
          specAtlas.applyFrameToGeometry(
            e.spriteGeo,
            e.specialistCache,
            specState,
            specFrame,
            flipX,
            dir,
          );
        } else {
          const kAtlas = getEnemyKnightAtlas(e.team);
          const { dir, flipX } = computeEnemyCameraFacing(e, camera);
          if (e.attackAnimTimer > 0) {
            const count = kAtlas.getFrameCount('attack', dir);
            const idx = Math.min(
              count - 1,
              Math.max(
                0,
                Math.floor(((0.42 - e.attackAnimTimer) / 0.42) * count),
              ),
            );
            kAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.spriteCache,
              'attack',
              dir,
              idx,
              flipX,
            );
          } else if (e.workAnimTimer > 0) {
            const count = kAtlas.getFrameCount('work', dir);
            const workStep = Math.floor((elapsed + e.animSeed) * 7.5) % count;
            kAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.spriteCache,
              'work',
              dir,
              workStep,
              flipX,
            );
          } else if (isWalking) {
            const moveState = e.carryingWood ? 'carry_walk' : 'walk';
            const count = kAtlas.getFrameCount(moveState, dir);
            const walkStep = Math.floor((elapsed + e.animSeed) * 9.5) % count;
            kAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.spriteCache,
              moveState,
              dir,
              walkStep,
              flipX,
            );
          } else if (e.carryingWood) {
            kAtlas.applyFrameToGeometry(
              e.spriteGeo,
              e.spriteCache,
              'carry_idle',
              dir,
              0,
              flipX,
            );
          } else {
            const idleCount = kAtlas.getFrameCount('idle', dir);
            const idlePhase =
              Math.floor((elapsed + e.animSeed) * 4.5) % (6 + idleCount);
            if (idlePhase < 6) {
              kAtlas.applyFrameToGeometry(
                e.spriteGeo,
                e.spriteCache,
                'stand',
                dir,
                0,
                flipX,
              );
            } else {
              kAtlas.applyFrameToGeometry(
                e.spriteGeo,
                e.spriteCache,
                'idle',
                dir,
                idlePhase - 6,
                flipX,
              );
            }
          }
        }
      }
    }

    // Update in-flight Blast Fireballs (player homing locks stop at cast range; Splash detonates at ground)
    for (let i = activeFireballs.length - 1; i >= 0; i--) {
      const fb = activeFireballs[i];

      // Crisp Blast-like casting wind-up delay before Earthquake orb dives onto the ground
      if (fb.castDelay && fb.castDelay > 0) {
        fb.castDelay = Math.max(0, fb.castDelay - dt);
        const chargePulse = 1.1 + Math.sin(elapsed * 34 + i) * 0.25;
        fb.core.position.copy(fb.currentPos);
        fb.outer.position.copy(fb.currentPos);
        fb.core.scale.setScalar(chargePulse);
        fb.outer.scale.setScalar(chargePulse * 1.2);
        const tGround = terrain.sampleHeight(fb.targetPos.x, fb.targetPos.z);
        fb.groundGlow.position.set(
          fb.targetPos.x,
          (tGround ? tGround.y : fb.targetPos.y) + 0.06,
          fb.targetPos.z,
        );
        fb.groundGlow.scale.setScalar(1.35 + Math.sin(elapsed * 26) * 0.35);
        continue;
      }

      fb.age += dt;

      // Update live homing destination if locked onto a unit
      if (fb.homingTarget) {
        let homingPosition: THREE.Vector3 | null = null;
        if (fb.homingTarget.kind === 'enemy') {
          const e = enemies.get(fb.homingTarget.id);
          if (e && e.alive) {
            homingPosition = new THREE.Vector3(
              e.root.position.x,
              e.airborne.active ? e.airborne.worldY : e.root.position.y,
              e.root.position.z,
            );
          }
        } else if (fb.homingTarget.kind === 'wildman') {
          const w = wildmen.get(fb.homingTarget.id);
          if (w) {
            homingPosition = new THREE.Vector3(
              w.root.position.x,
              w.airborne.active ? w.airborne.worldY : w.root.position.y,
              w.root.position.z,
            );
          }
        } else if (fb.homingTarget.kind === 'knight') {
          const kPos = context.getKnightPositionById(fb.homingTarget.id);
          if (kPos) {
            homingPosition = kPos;
          }
        } else if (fb.homingTarget.kind === 'general' && status === 'alive') {
          homingPosition = new THREE.Vector3(
            generalRoot.position.x,
            generalAirborne.active ? generalAirborne.worldY : generalRoot.position.y,
            generalRoot.position.z,
          );
        }

        if (homingPosition) {
          const homingDistance = Math.hypot(
            homingPosition.x - fb.casterOrigin.x,
            homingPosition.z - fb.casterOrigin.z,
          );
          if (
            fb.owner === 'player' &&
            fb.homingRange !== undefined &&
            homingDistance > fb.homingRange
          ) {
            // Keep the projectile's last in-range aim point; don't let a moving
            // lock pull it beyond the range shown around the General.
            fb.homingTarget = null;
          } else {
            fb.targetPos.copy(homingPosition);
          }
        } else {
          fb.homingTarget = null;
        }
      }

      // Earthquake strikes strictly on the ground surface instead of floating on a higher plane
      const aimY =
        fb.spellKind === 'earthquake'
          ? fb.targetPos.y + 0.05
          : fb.targetPos.y + 0.9;
      const toX = fb.targetPos.x - fb.currentPos.x;
      const toY = aimY - fb.currentPos.y;
      const toZ = fb.targetPos.z - fb.currentPos.z;
      const distRemaining = Math.hypot(toX, toY, toZ);
      const step = BLAST_FIREBALL_SPEED * (fb.parried ? 1.45 : 1) * dt;

      // Mid-air Spell Parry Clash: a player Blast intercepting an enemy Blast/Earthquake/FW bolt reflects it!
      if (fb.owner === 'player' && fb.spellKind === 'blast') {
        for (const other of activeFireballs) {
          if (other === fb || other.owner !== 'enemy' || other.parried) continue;
          if (
            other.spellKind !== 'blast' &&
            other.spellKind !== 'firewarrior_blast' &&
            other.spellKind !== 'earthquake'
          ) {
            continue;
          }
          if (other.currentPos.distanceTo(fb.currentPos) <= 2.8) {
            reflectEnemyFireball(other);
            lastPlaySpellParryCallback?.();
            context.onNotice('Mid-air Blast Clash! Enemy spell parried back at the caster!');
            break;
          }
        }
      }

      if (distRemaining <= Math.max(0.55, step) || fb.age >= fb.maxLifetime) {
        const impactPos = fb.targetPos.clone();

        if (fb.spellKind === 'convert') {
          // CONVERT IMPACT: spawn lingering sprite circle & convert Wildmen inside while active!
          const impactSample = terrain.sampleHeight(impactPos.x, impactPos.z);
          if (impactSample) impactPos.y = impactSample.y;
          spawnSpellVfx(
            'convert',
            impactPos,
            {
              radius: fb.effectRadius,
              onConvertWildman: fb.onConvertWildman,
            },
            fb.owner,
            undefined,
            'horizontal',
            Boolean(fb.isWaterThemed),
          );
          if (fb.owner !== 'player') {
            context.onEnemyConvertImpact?.(
              impactPos.x,
              impactPos.z,
              fb.effectRadius,
            );
          }

          let converted = 0;
          for (const [wid, w] of Array.from(wildmen.entries())) {
            const isHomed =
              fb.homingTarget?.kind === 'wildman' &&
              fb.homingTarget.id === wid;
            const d = Math.hypot(
              w.root.position.x - impactPos.x,
              w.root.position.z - impactPos.z,
            );
            if (isHomed || d <= fb.effectRadius) {
              fb.onConvertWildman?.(w.root.position.x, w.root.position.z);
              disposeWildmanEntity(w);
              wildmen.delete(wid);
              converted++;
            }
          }
          if (converted > 0) {
            if (fb.owner === 'player') {
              context.onNotice(
                `Convert brought ${converted} Wildman${converted > 1 ? 'en' : ''} into your faith as Brave${converted > 1 ? 's' : ''}!`,
              );
            } else {
              context.onNotice(
                `Red Wizard converted ${converted} Wildman${converted > 1 ? 'en' : ''} into ${converted > 1 ? 'Red Braves' : 'a Red Brave'}!`,
                { involvesPlayer: false },
              );
            }
          }

          disposeFireball(fb);
          activeFireballs.splice(i, 1);
          continue;
        }

        if (fb.spellKind === 'landbridge') {
          const result = terrain.castLandbridge(
            fb.casterOrigin.x,
            fb.casterOrigin.z,
            impactPos.x,
            impactPos.z,
          );
          for (const bp of result.bridgePoints) {
            spawnSpellVfx(
              'landbridge',
              bp,
              undefined,
              fb.owner,
              undefined,
              'horizontal',
              Boolean(fb.isWaterThemed),
            );
          }
          syncGeneralSample();
          fb.hooks?.onLandbridgeComplete?.();
          context.onNotice(
            result.modified
              ? `"Tuscatsi!" Earth surged upward to forge a walkable Landbridge!`
              : `"Tuscatsi!" Landbridge fortified the high ground!`,
            { involvesPlayer: fb.owner === 'player' },
          );
          disposeFireball(fb);
          activeFireballs.splice(i, 1);
          continue;
        }

        if (fb.spellKind === 'earthquake') {
          const castEqOrientation: EarthquakeOrientation =
            fb.earthquakeOrientation ?? 'horizontal';
          const preSample = terrain.sampleHeight(impactPos.x, impactPos.z);
          if (preSample) impactPos.y = preSample.y;

          if (fb.owner === 'enemy') {
            executeEnemyEarthquake(
              (fb.casterTeam ?? 2) as RivalTeamId,
              impactPos,
              castEqOrientation,
            );
            syncGeneralSample();
            disposeFireball(fb);
            activeFireballs.splice(i, 1);
            continue;
          }

          const seaWord = terrain.getLevelMap().seaLevelWord;
          const isHighLand = Boolean(preSample && preSample.word >= seaWord + 185);
          spawnSpellVfx(
            'earthquake',
            impactPos,
            undefined,
            'player',
            undefined,
            castEqOrientation,
          );
          // Stage 0 initial ground crack at center; stages 1 & 2 progressively split outward!
          const impactHooks = fb.hooks;
          impactHooks?.onEarthquakeImpact?.(
            impactPos.x,
            impactPos.z,
            EARTHQUAKE_RADIUS,
            castEqOrientation,
            0,
            0.34,
            0.48,
          );
          // Authentic Populous: Earthquake tears up ANY buildings and units in the rift (indiscriminate!)
          if (impactHooks?.onDamageBuildingsInLine) {
            impactHooks.onDamageBuildingsInLine(
              impactPos.x,
              impactPos.z,
              EARTHQUAKE_LINE_HALF_LENGTH,
              EARTHQUAKE_LINE_HALF_WIDTH,
              castEqOrientation,
              EARTHQUAKE_BUILDING_WOOD_DAMAGE,
              true,
              undefined,
              EARTHQUAKE_MAX_ROW_HUTS,
            );
          } else {
            impactHooks?.onDamageBuildingsInRadius?.(
              impactPos.x,
              impactPos.z,
              EARTHQUAKE_RADIUS,
              EARTHQUAKE_BUILDING_WOOD_DAMAGE,
              true,
              undefined,
            );
          }

          if (
            armageddonConfig &&
            !elderTempleDestroyed &&
            Math.hypot(
              elderTempleWorldPos.x - impactPos.x,
              elderTempleWorldPos.z - impactPos.z,
            ) <=
              EARTHQUAKE_RADIUS + 4.2
          ) {
            damageElderTemple(36);
          }

          // Indiscriminate Earthquake shockwave also launches Player General & Knights if caught in the fault
          if (status === 'alive' && !generalAirborne.active && garrisonedBuildingKind !== 'hut') {
            if (
              isPointInEarthquakeRow(
                generalRoot.position.x,
                generalRoot.position.z,
                impactPos.x,
                impactPos.z,
                castEqOrientation,
                EARTHQUAKE_LINE_HALF_LENGTH + 1.0,
                EARTHQUAKE_LINE_HALF_WIDTH + 1.4,
              )
            ) {
              const gdx = generalRoot.position.x - impactPos.x;
              const gdz = generalRoot.position.z - impactPos.z;
              const gdist = Math.hypot(gdx, gdz);
              const gFalloff = THREE.MathUtils.lerp(
                1.0,
                0.6,
                Math.min(1, gdist / (EARTHQUAKE_LINE_HALF_LENGTH + 1.0)),
              );
              hp = Math.max(0, hp - EARTHQUAKE_UNIT_DAMAGE * gFalloff * 0.75);
              generalCombatHpTimer = 2.4;
              if (hp <= 0) {
                handleGeneralKilled(
                  context,
                  'The Water Shaman was swallowed by the Earthquake rift!',
                );
              } else {
                waypoints = [];
                launchAirborne(
                  generalAirborne,
                  generalRoot.position.y,
                  gdist > 0.1 ? gdx : Math.random() - 0.5,
                  gdist > 0.1 ? gdz : Math.random() - 0.5,
                  EARTHQUAKE_KNOCKBACK_SPEED * gFalloff,
                  EARTHQUAKE_LAUNCH_VY * gFalloff,
                  EARTHQUAKE_FALL_DAMAGE * gFalloff,
                  true,
                );
              }
            }
          }
          for (const k of context.outdoorKnights) {
            if (
              !isPointInEarthquakeRow(
                k.position.x,
                k.position.z,
                impactPos.x,
                impactPos.z,
                castEqOrientation,
                EARTHQUAKE_LINE_HALF_LENGTH + 1.0,
                EARTHQUAKE_LINE_HALF_WIDTH + 1.4,
              )
            ) {
              continue;
            }
            const kdx = k.position.x - impactPos.x;
            const kdz = k.position.z - impactPos.z;
            const kdist = Math.hypot(kdx, kdz);
            const kFalloff = THREE.MathUtils.lerp(
              1.0,
              0.6,
              Math.min(1, kdist / (EARTHQUAKE_LINE_HALF_LENGTH + 1.0)),
            );
            context.onLaunchKnightByBlast(
              k.id,
              kdist > 0.1 ? kdx : Math.random() - 0.5,
              kdist > 0.1 ? kdz : Math.random() - 0.5,
              EARTHQUAKE_KNOCKBACK_SPEED * kFalloff,
              EARTHQUAKE_LAUNCH_VY * kFalloff,
              EARTHQUAKE_UNIT_DAMAGE * kFalloff,
              EARTHQUAKE_FALL_DAMAGE * kFalloff,
              false,
            );
          }

          for (const enemy of Array.from(enemies.values())) {
            if (!enemy.alive) continue;
            if (
              !isPointInEarthquakeRow(
                enemy.root.position.x,
                enemy.root.position.z,
                impactPos.x,
                impactPos.z,
                castEqOrientation,
                EARTHQUAKE_LINE_HALF_LENGTH + 1.0,
                EARTHQUAKE_LINE_HALF_WIDTH + 1.4,
              )
            ) {
              continue;
            }
            const edx = enemy.root.position.x - impactPos.x;
            const edz = enemy.root.position.z - impactPos.z;
            const dist = Math.hypot(edx, edz);
            const falloff = THREE.MathUtils.lerp(
              1.0,
              0.6,
              Math.min(1, dist / (EARTHQUAKE_LINE_HALF_LENGTH + 1.0)),
            );
            enemy.lastAttackerTeam = 1;
            const eqDmg = isFireGiantBoss(enemy)
              ? EARTHQUAKE_UNIT_DAMAGE * falloff * 0.55
              : EARTHQUAKE_UNIT_DAMAGE * falloff;
            const died = damageEnemy(enemy.id, eqDmg, 1);
            if (!died) {
              const dirX = dist > 0.1 ? edx : Math.random() - 0.5;
              const dirZ = dist > 0.1 ? edz : Math.random() - 0.5;
              launchEnemyAirborne(
                enemy,
                dirX,
                dirZ,
                EARTHQUAKE_KNOCKBACK_SPEED * falloff,
                EARTHQUAKE_LAUNCH_VY * falloff,
                EARTHQUAKE_FALL_DAMAGE * falloff,
                true,
              );
            }
          }
          for (const w of Array.from(wildmen.values())) {
            if (
              !isPointInEarthquakeRow(
                w.root.position.x,
                w.root.position.z,
                impactPos.x,
                impactPos.z,
                castEqOrientation,
                EARTHQUAKE_LINE_HALF_LENGTH + 1.0,
                EARTHQUAKE_LINE_HALF_WIDTH + 1.4,
              )
            ) {
              continue;
            }
            const wdx = w.root.position.x - impactPos.x;
            const wdz = w.root.position.z - impactPos.z;
            const dist = Math.hypot(wdx, wdz);
            const falloff = THREE.MathUtils.lerp(
              1.0,
              0.6,
              Math.min(1, dist / (EARTHQUAKE_LINE_HALF_LENGTH + 1.0)),
            );
            const died = damageWildman(w.id, EARTHQUAKE_UNIT_DAMAGE * falloff);
            if (!died) {
              const dirX = dist > 0.1 ? wdx : Math.random() - 0.5;
              const dirZ = dist > 0.1 ? wdz : Math.random() - 0.5;
              launchAirborne(
                w.airborne,
                w.root.position.y,
                dirX,
                dirZ,
                EARTHQUAKE_KNOCKBACK_SPEED * falloff,
                EARTHQUAKE_LAUNCH_VY * falloff,
                EARTHQUAKE_FALL_DAMAGE * falloff,
                true,
              );
            }
          }

          const axisLabel =
            castEqOrientation === 'horizontal' ? 'Horizontal' : 'Vertical';
          // Earthquake progressively cracks the ground & leaves a glowing terrain-hugging lava fault
          const eqX = impactPos.x;
          const eqZ = impactPos.z;
          spawnEarthquakeLavaHazard(
            impactPos,
            'player',
            1,
            castEqOrientation,
            (stage, intensityScale, reachScale) => {
              impactHooks?.onEarthquakeImpact?.(
                eqX,
                eqZ,
                EARTHQUAKE_RADIUS,
                castEqOrientation,
                stage,
                intensityScale,
                reachScale,
              );
            },
          );
          if (isHighLand) {
            context.onNotice(
              `"Lakaii!" ${axisLabel} Earthquake cracked the ground open with molten lava!`,
            );
          } else {
            context.onNotice(
              `"Lakaii!" ${axisLabel} Earthquake scorched the row with molten lava!`,
            );
          }
          syncGeneralSample();
          disposeFireball(fb);
          activeFireballs.splice(i, 1);
          continue;
        }

        // FIREWARRIOR AoE BLAST IMPACT (hits EVERY hostile unit in the impact square + damages buildings!)
        if (fb.spellKind === 'firewarrior_blast') {
          spawnSpellVfx('blast', impactPos, undefined, fb.owner);
          // Ghost Firewarriors fire realistic dummy fireballs that deal ZERO blast damage!
          if (fb.dummyNoDamage) {
            disposeFireball(fb);
            activeFireballs.splice(i, 1);
            continue;
          }
          const casterTeam = fb.casterTeam ?? (fb.owner === 'player' ? 1 : 2);
          const aoeRadius = fb.effectRadius;

          // 1. Damage hostile buildings in AoE radius
          context.onDamageBuildingsInRadius?.(
            impactPos.x,
            impactPos.z,
            aoeRadius,
            FIREWARRIOR_BLAST_BUILDING_WOOD_DAMAGE,
            true,
            casterTeam,
          );
          if (
            armageddonConfig &&
            !elderTempleDestroyed &&
            (casterTeam === 1 || allyTeams[casterTeam as RivalTeamId]) &&
            Math.hypot(
              elderTempleWorldPos.x - impactPos.x,
              elderTempleWorldPos.z - impactPos.z,
            ) <=
              aoeRadius + 3.6
          ) {
            damageElderTemple(10);
          }

          const computeFirewarriorKnockDir = (
            targetX: number,
            targetZ: number,
            distToImpact: number,
          ): { dirX: number; dirZ: number } => {
            let dirX = targetX - impactPos.x;
            let dirZ = targetZ - impactPos.z;
            if (distToImpact <= 1.15 || Math.hypot(dirX, dirZ) < 0.08) {
              dirX = targetX - fb.casterOrigin.x;
              dirZ = targetZ - fb.casterOrigin.z;
              if (Math.hypot(dirX, dirZ) < 0.08) {
                dirX = impactPos.x - fb.casterOrigin.x;
                dirZ = impactPos.z - fb.casterOrigin.z;
              }
            }
            return { dirX, dirZ };
          };

          // 2. AoE damage + Blast-like airborne knockback to all hostile rival/AI units (Followers & Generals)
          for (const enemy of Array.from(enemies.values())) {
            if (!enemy.alive || areTeamsAllied(casterTeam, enemy.team)) continue;
            const d = Math.hypot(
              enemy.root.position.x - impactPos.x,
              enemy.root.position.z - impactPos.z,
            );
            if (d > aoeRadius) continue;
            const distNorm = Math.min(1, d / aoeRadius);
            const falloff = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
            const launchPower = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
            const { dirX, dirZ } = computeFirewarriorKnockDir(
              enemy.root.position.x,
              enemy.root.position.z,
              d,
            );
            enemy.lastAttackerTeam = casterTeam;
            // Original: SW_BLAST_DAMAGE=100, SW_BLAST_DAMAGE_TOWER=400, SW_BLAST_DAMAGE_WARR=5
            const baseFwDmg = fb.inTower ? FIREWARRIOR_BLAST_TOWER_UNIT_DAMAGE : FIREWARRIOR_BLAST_UNIT_DAMAGE;
            const roleAdjusted = enemy.role === 'warrior'
              ? Math.min(baseFwDmg, FIREWARRIOR_BLAST_DAMAGE_VS_WARRIOR)
              : baseFwDmg;
            const fwDmg = isFireGiantBoss(enemy)
              ? roleAdjusted * falloff * 0.6
              : roleAdjusted * falloff;
            const diedDirect = damageEnemy(enemy.id, fwDmg, casterTeam);
            if (!diedDirect) {
              launchEnemyAirborne(
                enemy,
                dirX,
                dirZ,
                FIREWARRIOR_BLAST_KNOCKBACK_SPEED * launchPower,
                FIREWARRIOR_BLAST_LAUNCH_VY * launchPower,
                FIREWARRIOR_BLAST_FALL_DAMAGE * falloff,
                true,
              );
            }
          }

          // 3. AoE damage + Blast-like knockback to Wildmen (if cast by Player Firewarriors)
          if (casterTeam === 1) {
            for (const w of Array.from(wildmen.values())) {
              const d = Math.hypot(
                w.root.position.x - impactPos.x,
                w.root.position.z - impactPos.z,
              );
              if (d <= aoeRadius) {
                const distNorm = Math.min(1, d / aoeRadius);
                const falloff = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
                const launchPower = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
                const { dirX, dirZ } = computeFirewarriorKnockDir(
                  w.root.position.x,
                  w.root.position.z,
                  d,
                );
                const diedDirect = damageWildman(
                  w.id,
                  FIREWARRIOR_BLAST_UNIT_DAMAGE * falloff,
                );
                if (!diedDirect) {
                  launchAirborne(
                    w.airborne,
                    w.root.position.y,
                    dirX,
                    dirZ,
                    FIREWARRIOR_BLAST_KNOCKBACK_SPEED * launchPower,
                    FIREWARRIOR_BLAST_LAUNCH_VY * launchPower,
                    FIREWARRIOR_BLAST_FALL_DAMAGE * falloff,
                    true,
                  );
                }
              }
            }
          } else if (!areTeamsAllied(casterTeam, 1)) {
            // 4. Hostile AI Firewarrior AoE Blast hitting Player General & Player Followers with Blast-like knockback!
            // General garrisoned inside a Hut is sheltered from direct hits until the Hut is destroyed or swarmed.
            if (status === 'alive' && garrisonedBuildingKind !== 'hut') {
              const dg = Math.hypot(
                generalRoot.position.x - impactPos.x,
                generalRoot.position.z - impactPos.z,
              );
              if (dg <= aoeRadius) {
                const distNorm = Math.min(1, dg / aoeRadius);
                const falloff = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
                const launchPower = THREE.MathUtils.lerp(1.0, 0.76, distNorm);
                const { dirX, dirZ } = computeFirewarriorKnockDir(
                  generalRoot.position.x,
                  generalRoot.position.z,
                  dg,
                );
                hp = Math.max(0, hp - FIREWARRIOR_BLAST_UNIT_DAMAGE * falloff);
                generalCombatHpTimer = 2.4;
                if (hp <= 0) {
                  handleGeneralKilled(
                    context,
                    `${getTeamLabel(casterTeam)} Firewarriors blasted your Water Shaman!`,
                  );
                } else {
                  waypoints = [];
                  launchAirborne(
                    generalAirborne,
                    generalRoot.position.y,
                    dirX,
                    dirZ,
                    FIREWARRIOR_BLAST_KNOCKBACK_SPEED * launchPower,
                    FIREWARRIOR_BLAST_LAUNCH_VY * Math.max(0.85, launchPower),
                    FIREWARRIOR_BLAST_FALL_DAMAGE * falloff,
                    true,
                  );
                }
              }
            }
            for (const k of context.outdoorKnights) {
              const dk = Math.hypot(
                k.position.x - impactPos.x,
                k.position.z - impactPos.z,
              );
              if (dk <= aoeRadius) {
                const distNorm = Math.min(1, dk / aoeRadius);
                const falloff = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
                const launchPower = THREE.MathUtils.lerp(1.0, 0.72, distNorm);
                const { dirX, dirZ } = computeFirewarriorKnockDir(
                  k.position.x,
                  k.position.z,
                  dk,
                );
                context.onLaunchKnightByBlast(
                  k.id,
                  dirX,
                  dirZ,
                  FIREWARRIOR_BLAST_KNOCKBACK_SPEED * launchPower,
                  FIREWARRIOR_BLAST_LAUNCH_VY * launchPower,
                  FIREWARRIOR_BLAST_UNIT_DAMAGE * falloff,
                  FIREWARRIOR_BLAST_FALL_DAMAGE * falloff,
                  false,
                );
              }
            }
          }

          disposeFireball(fb);
          activeFireballs.splice(i, 1);
          continue;
        }

        // DETONATE BLAST!
        const isWaterBlastImpact = Boolean(fb.isWaterThemed);
        spawnSpellVfx(
          'blast',
          impactPos,
          undefined,
          fb.owner,
          undefined,
          'horizontal',
          isWaterBlastImpact,
        );

        if (fb.owner === 'player') {
          let foesHit = 0;
          let alliesBoosted = 0;
          let waterSoakTagged = false;
          if (
            armageddonConfig &&
            !elderTempleDestroyed &&
            Math.hypot(
              elderTempleWorldPos.x - impactPos.x,
              elderTempleWorldPos.z - impactPos.z,
            ) <=
              fb.effectRadius + 3.8
          ) {
            damageElderTemple(fb.parried ? 26 : 18);
          }

          // 1. Enemies (Homed enemy knocked FORWARD away from caster; Splash enemies knocked AWAY from ground impact)
          for (const enemy of Array.from(enemies.values())) {
            if (!enemy.alive || allyTeams[enemy.team]) continue;
            const isHomed =
              fb.homingTarget?.kind === 'enemy' &&
              fb.homingTarget.id === enemy.id;
            const d = Math.hypot(
              enemy.root.position.x - impactPos.x,
              enemy.root.position.z - impactPos.z,
            );
            if (!isHomed && d > fb.effectRadius) continue;

            foesHit++;
            let dirX: number;
            let dirZ: number;
            let hSpeed: number;
            let vSpeed: number;
            if (isHomed) {
              // Homing knocks target FORWARD (away from the General!)
              dirX = enemy.root.position.x - fb.casterOrigin.x;
              dirZ = enemy.root.position.z - fb.casterOrigin.z;
              hSpeed = BLAST_HOMING_KNOCKBACK_SPEED;
              vSpeed = BLAST_HOMING_LAUNCH_VY;
            } else {
              // Splash knocks target AWAY from ground click (opposite direction!)
              dirX = enemy.root.position.x - impactPos.x;
              dirZ = enemy.root.position.z - impactPos.z;
              const power = THREE.MathUtils.lerp(
                1.0,
                0.76,
                Math.min(1, d / fb.effectRadius),
              );
              hSpeed = BLAST_SPLASH_KNOCKBACK_SPEED * power;
              vSpeed = BLAST_SPLASH_LAUNCH_VY * power;
            }
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - fb.casterOrigin.x;
              dirZ = impactPos.z - fb.casterOrigin.z;
            }

            enemy.lastAttackerTeam = 1;
            const blastDmg = isFireGiantBoss(enemy)
              ? BLAST_DIRECT_DAMAGE * 0.5
              : BLAST_DIRECT_DAMAGE;
            const diedDirect = damageEnemy(enemy.id, blastDmg, 1);
            if (!diedDirect) {
              if (isWaterBlastImpact) {
                enemy.soakedTimer = Math.max(
                  enemy.soakedTimer,
                  WATER_BLAST_SOAK_DURATION,
                );
                if (
                  !waterSoakTagged &&
                  (enemy.isGeneral || waterSoakLabelCooldown <= 0)
                ) {
                  waterSoakTagged = true;
                  waterSoakLabelCooldown = 1.15;
                  spawnIncantationLabel(
                    'SOAKED!',
                    enemy.root.position,
                    '#8ef4ff',
                    2.4,
                  );
                }
              }
              launchEnemyAirborne(
                enemy,
                dirX,
                dirZ,
                hSpeed,
                vSpeed,
                BLAST_FALL_DAMAGE,
                true,
              );
            }
          }

          // 2. Wildmen (Standard 6-HP followers: 700 fall damage kills in one hit, or instant drown in water!)
          for (const w of Array.from(wildmen.values())) {
            const isHomed =
              fb.homingTarget?.kind === 'wildman' &&
              fb.homingTarget.id === w.id;
            const d = Math.hypot(
              w.root.position.x - impactPos.x,
              w.root.position.z - impactPos.z,
            );
            if (!isHomed && d > fb.effectRadius) continue;

            foesHit++;
            let dirX: number;
            let dirZ: number;
            let hSpeed: number;
            let vSpeed: number;
            if (isHomed) {
              dirX = w.root.position.x - fb.casterOrigin.x;
              dirZ = w.root.position.z - fb.casterOrigin.z;
              hSpeed = BLAST_HOMING_KNOCKBACK_SPEED;
              vSpeed = BLAST_HOMING_LAUNCH_VY;
            } else {
              dirX = w.root.position.x - impactPos.x;
              dirZ = w.root.position.z - impactPos.z;
              const power = THREE.MathUtils.lerp(
                1.0,
                0.76,
                Math.min(1, d / fb.effectRadius),
              );
              hSpeed = BLAST_SPLASH_KNOCKBACK_SPEED * power;
              vSpeed = BLAST_SPLASH_LAUNCH_VY * power;
            }
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - fb.casterOrigin.x;
              dirZ = impactPos.z - fb.casterOrigin.z;
            }

            const diedDirect = damageWildman(w.id, BLAST_DIRECT_DAMAGE);
            if (!diedDirect) {
              launchAirborne(
                w.airborne,
                w.root.position.y,
                dirX,
                dirZ,
                hSpeed,
                vSpeed,
                BLAST_FALL_DAMAGE,
                true,
              );
            }
          }

          // 3. SPEED BOOSTING: Friendly Knights hit by player Blast launch forward with 0 fall damage!
          for (const k of context.outdoorKnights) {
            const isHomed =
              fb.homingTarget?.kind === 'knight' &&
              fb.homingTarget.id === k.id;
            const d = Math.hypot(
              k.position.x - impactPos.x,
              k.position.z - impactPos.z,
            );
            if (!isHomed && d > fb.effectRadius) continue;

            let dirX: number;
            let dirZ: number;
            if (isHomed) {
              dirX = k.position.x - fb.casterOrigin.x;
              dirZ = k.position.z - fb.casterOrigin.z;
            } else {
              // Cast behind your Knights -> launches them straight forward!
              dirX = k.position.x - impactPos.x;
              dirZ = k.position.z - impactPos.z;
            }
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - fb.casterOrigin.x;
              dirZ = impactPos.z - fb.casterOrigin.z;
            }
            const power = isHomed
              ? 1.0
              : THREE.MathUtils.lerp(1.0, 0.8, Math.min(1, d / fb.effectRadius));
            context.onLaunchKnightByBlast(
              k.id,
              dirX,
              dirZ,
              BLAST_SPEED_BOOST_HORIZONTAL * power,
              BLAST_SPEED_BOOST_VY * power,
              0,
              0,
              true,
            );
            alliesBoosted++;
          }

          fb.onBlastArea?.(impactPos.x, impactPos.z, fb.effectRadius * 0.85);

          if (foesHit > 0 && alliesBoosted > 0) {
            context.onNotice(
              `Blast launched ${foesHit} foe${foesHit > 1 ? 's' : ''} & speed-boosted ${alliesBoosted} Brave${alliesBoosted > 1 ? 's' : ''}!`,
            );
          } else if (alliesBoosted > 0) {
            context.onNotice(
              `Blast speed-boosted ${alliesBoosted} Brave${alliesBoosted > 1 ? 's' : ''} forward!`,
            );
          } else if (foesHit > 0) {
            context.onNotice(
              `Blast launched ${foesHit} target${foesHit > 1 ? 's' : ''} airborne!`,
            );
          }
        } else {
          // ENEMY GENERAL BLAST DETONATION!
          const blastCasterTeam: AllTeamId = fb.casterTeam ?? 2;
          const blastHostileToPlayer = !areTeamsAllied(blastCasterTeam, 1);
          if (
            status === 'alive' &&
            blastHostileToPlayer &&
            garrisonedBuildingKind !== 'hut'
          ) {
            const isHomedGen = fb.homingTarget?.kind === 'general';
            const dGen = Math.hypot(
              generalRoot.position.x - impactPos.x,
              generalRoot.position.z - impactPos.z,
            );
            if (isHomedGen || dGen <= fb.effectRadius) {
              let dirX = isHomedGen
                ? generalRoot.position.x - fb.casterOrigin.x
                : generalRoot.position.x - impactPos.x;
              let dirZ = isHomedGen
                ? generalRoot.position.z - fb.casterOrigin.z
                : generalRoot.position.z - impactPos.z;
              if (Math.hypot(dirX, dirZ) < 0.08) {
                dirX = impactPos.x - fb.casterOrigin.x;
                dirZ = impactPos.z - fb.casterOrigin.z;
              }
              const casterLabel =
                fb.casterTeam === 4
                  ? "Team 4's Loki"
                  : fb.casterTeam === 3
                    ? "Team 3's Sunlight Wizard"
                    : "Team 2's Red Wizard";
              hp = Math.max(0, hp - BLAST_DIRECT_DAMAGE);
              generalCombatHpTimer = 2.4;
              if (hp <= 0) {
                handleGeneralKilled(
                  context,
                  `${casterLabel} blasted your Water Shaman down!`,
                );
              } else {
                if (isWaterBlastImpact) {
                  generalSoakedTimer = Math.max(
                    generalSoakedTimer,
                    WATER_BLAST_SOAK_DURATION,
                  );
                }
                waypoints = [];
                launchAirborne(
                  generalAirborne,
                  generalRoot.position.y,
                  dirX,
                  dirZ,
                  BLAST_HOMING_KNOCKBACK_SPEED * 0.9,
                  BLAST_GENERAL_HOSTILE_VY,
                  BLAST_FALL_DAMAGE,
                  true,
                );
                context.onNotice(
                  `${casterLabel} blasted you airborne! Cast ANY spell mid-air to cancel ${BLAST_FALL_DAMAGE_DISPLAY} fall damage!`,
                );
              }
            }
          }

          if (blastHostileToPlayer) {
            for (const k of context.outdoorKnights) {
              const isHomedK =
                fb.homingTarget?.kind === 'knight' &&
                fb.homingTarget.id === k.id;
              const d = Math.hypot(
                k.position.x - impactPos.x,
                k.position.z - impactPos.z,
              );
              if (!isHomedK && d > fb.effectRadius) continue;

              const isDirectHit = isHomedK || d <= 1.15;
              let dirX = isHomedK
                ? k.position.x - fb.casterOrigin.x
                : k.position.x - impactPos.x;
              let dirZ = isHomedK
                ? k.position.z - fb.casterOrigin.z
                : k.position.z - impactPos.z;
              if (Math.hypot(dirX, dirZ) < 0.08) {
                dirX = impactPos.x - fb.casterOrigin.x;
                dirZ = impactPos.z - fb.casterOrigin.z;
              }

              if (isDirectHit) {
                context.onLaunchKnightByBlast(
                  k.id,
                  dirX,
                  dirZ,
                  BLAST_HOMING_KNOCKBACK_SPEED,
                  BLAST_HOMING_LAUNCH_VY,
                  BLAST_DIRECT_DAMAGE,
                  BLAST_FALL_DAMAGE,
                  false,
                );
              } else {
                // Indirect splash blast deals lower, distance-scaled impact & fall damage than a direct blast
                const distNorm = Math.min(1, d / fb.effectRadius);
                const splashScale = THREE.MathUtils.lerp(1.0, 0.45, distNorm);
                const launchPower = THREE.MathUtils.lerp(0.92, 0.58, distNorm);
                context.onLaunchKnightByBlast(
                  k.id,
                  dirX,
                  dirZ,
                  BLAST_SPLASH_KNOCKBACK_SPEED * launchPower,
                  BLAST_SPLASH_LAUNCH_VY * launchPower,
                  BLAST_INDIRECT_IMPACT_DAMAGE * splashScale,
                  BLAST_INDIRECT_FALL_DAMAGE * splashScale,
                  false,
                );
              }
            }
          }

          // Enemy Blast also hits hostile rival AI tribes!
          for (const rival of Array.from(enemies.values())) {
            if (!rival.alive || areTeamsAllied(blastCasterTeam, rival.team)) continue;
            const isHomedRival =
              fb.homingTarget?.kind === 'enemy' &&
              fb.homingTarget.id === rival.id;
            const d = Math.hypot(
              rival.root.position.x - impactPos.x,
              rival.root.position.z - impactPos.z,
            );
            if (!isHomedRival && d > fb.effectRadius) continue;
            let dirX = isHomedRival
              ? rival.root.position.x - fb.casterOrigin.x
              : rival.root.position.x - impactPos.x;
            let dirZ = isHomedRival
              ? rival.root.position.z - fb.casterOrigin.z
              : rival.root.position.z - impactPos.z;
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - fb.casterOrigin.x;
              dirZ = impactPos.z - fb.casterOrigin.z;
            }
            if (fb.casterTeam) {
              rival.lastAttackerTeam = fb.casterTeam;
            }
            const diedDirect = damageEnemy(
              rival.id,
              BLAST_DIRECT_DAMAGE,
              fb.casterTeam,
            );
            if (!diedDirect) {
              if (isWaterBlastImpact) {
                rival.soakedTimer = Math.max(
                  rival.soakedTimer,
                  WATER_BLAST_SOAK_DURATION,
                );
              }
              launchAirborne(
                rival.airborne,
                rival.root.position.y,
                dirX,
                dirZ,
                BLAST_HOMING_KNOCKBACK_SPEED * 0.9,
                BLAST_HOMING_LAUNCH_VY * 0.95,
                BLAST_FALL_DAMAGE * 0.85,
                true,
              );
            }
          }
        }

        disposeFireball(fb);
        activeFireballs.splice(i, 1);
        continue;
      }

      // Advance straight forward toward live target position
      fb.currentPos.x += (toX / distRemaining) * step;
      fb.currentPos.y += (toY / distRemaining) * step;
      fb.currentPos.z += (toZ / distRemaining) * step;

      if (fb.visual) {
        fb.visual.group.position.copy(fb.currentPos);
        fb.visual.group.rotation.y = Math.atan2(
          fb.targetPos.x - fb.currentPos.x,
          fb.targetPos.z - fb.currentPos.z,
        );
        animateFireball3DModel(fb.visual, elapsed);
        for (const particle of fb.blastFlameParticles ?? []) {
          const flicker = elapsed * 8 + particle.phase;
          particle.mesh.position.set(
            Math.cos(flicker) * 0.18,
            Math.sin(flicker * 0.83) * 0.16,
            particle.baseZ - (0.5 + 0.5 * Math.sin(flicker * 1.4)) * 0.12,
          );
          particle.mesh.rotation.z = Math.sin(flicker * 0.7) * 0.42;
          (particle.mesh.material as THREE.MeshBasicMaterial).opacity =
            0.48 + (0.5 + 0.5 * Math.sin(flicker * 1.7)) * 0.42;
        }
      }

      if (fb.arrowGroup) {
        fb.arrowGroup.position.copy(fb.currentPos);
        fb.arrowGroup.lookAt(fb.targetPos.x, aimY, fb.targetPos.z);
      }

      fb.core.position.copy(fb.currentPos);
      fb.outer.position.copy(fb.currentPos);
      const pulse = 1 + Math.sin(elapsed * 28 + i) * 0.14;
      fb.outer.scale.setScalar(pulse);
      fb.core.scale.setScalar(0.95 + Math.cos(elapsed * 32) * 0.08);

      const gs = terrain.sampleHeight(fb.currentPos.x, fb.currentPos.z);
      fb.groundGlow.position.set(
        fb.currentPos.x,
        (gs ? Math.max(waterY, gs.y) : waterY) + 0.1,
        fb.currentPos.z,
      );

      // Update ember trail history smoothly
      fb.trailHistory.unshift(fb.currentPos.clone());
      if (fb.trailHistory.length > fb.trail.length + 1) {
        fb.trailHistory.pop();
      }
      for (let j = 0; j < fb.trail.length; j++) {
        const histIdx = Math.min(fb.trailHistory.length - 1, j + 1);
        fb.trail[j].position.copy(fb.trailHistory[histIdx]);
      }
      for (let j = 0; j < (fb.convertSmokePuffs?.length ?? 0); j++) {
        const puff = fb.convertSmokePuffs![j];
        const histIdx = Math.min(fb.trailHistory.length - 1, j + 1);
        const phase = elapsed * 3.2 + j * 1.4;
        const ageFade = 1 - j / (fb.convertSmokePuffs!.length + 1);
        puff.sprite.position.copy(fb.trailHistory[histIdx]);
        puff.sprite.position.y += Math.sin(phase) * 0.18;
        const billow = 1 + 0.18 * Math.sin(phase * 0.75);
        puff.sprite.scale.set(
          puff.baseScale * (1 + j * 0.13) * billow,
          puff.baseScale * (1 + j * 0.13) * (1.12 - j * 0.025) * billow,
          1,
        );
        puff.material.opacity = (0.12 + ageFade * 0.24) * (0.85 + 0.15 * Math.sin(phase));
        puff.material.rotation = Math.sin(phase * 0.45 + j) * 0.35;
      }
    }

    // Update delayed Lightning ("Light") strikes (distance-scaled delay, Magical Shield bounce, 1-shot kill, splash deflection, friendly delayed bounce, building ignition)
    for (let i = activeLightningStrikes.length - 1; i >= 0; i--) {
      const strike = activeLightningStrikes[i];
      strike.timer -= dt;
      const prog = THREE.MathUtils.clamp(
        1 - strike.timer / strike.totalDelay,
        0,
        1,
      );

      // Animate tightening electric charge telegraph on the locked target ground
      const shrink = THREE.MathUtils.lerp(1.18, 0.32, prog);
      strike.outerRing.scale.setScalar(shrink);
      (strike.outerRing.material as THREE.MeshBasicMaterial).opacity =
        0.55 + prog * 0.42;
      strike.innerRing.scale.setScalar(0.6 + Math.sin(elapsed * 26) * 0.16);
      for (let sIdx = 0; sIdx < strike.sparks.length; sIdx++) {
        const sp = strike.sparks[sIdx];
        const ang = (sp.userData.angle as number) + elapsed * 7.5;
        const r = shrink * 1.15;
        sp.position.set(
          Math.cos(ang) * r,
          0.18 + prog * 1.15 + Math.sin(elapsed * 22 + sIdx) * 0.14,
          Math.sin(ang) * r,
        );
      }

      if (strike.timer > 0) continue;

      const impactPos = strike.targetPos.clone();
      const sImpact = terrain.sampleHeight(impactPos.x, impactPos.z);
      if (sImpact) impactPos.y = sImpact.y;

      disposeLightningStrike(strike);
      activeLightningStrikes.splice(i, 1);

      // Collect all currently active Magical Shield bearer positions (followers only)
      const shieldBearers: THREE.Vector3[] = [];
      for (const e of enemies.values()) {
        if (e.alive && e.magicalShieldTimer > 0) {
          shieldBearers.push(e.root.position);
        }
      }
      for (const w of wildmen.values()) {
        if (w.magicalShieldTimer > 0) {
          shieldBearers.push(w.root.position);
        }
      }
      for (const k of context.outdoorKnights) {
        if (k.hasMagicalShield) {
          shieldBearers.push(k.position);
        }
      }

      const isProtectedByMagicalShield = (
        pos: THREE.Vector3,
        selfShielded: boolean,
      ): boolean => {
        if (selfShielded) return true;
        for (const sb of shieldBearers) {
          if (
            Math.hypot(pos.x - sb.x, pos.z - sb.z) <=
            MAGICAL_SHIELD_PROTECT_RADIUS
          ) {
            return true;
          }
        }
        return false;
      };

      // Check if any direct-hit follower (within kill radius OR inside the same tactical grid cell) is protected by Magical Shield
      const isDirectGridHit = (px: number, pz: number, dist: number): boolean =>
        dist <= LIGHTNING_KILL_RADIUS ||
        isInSameMapGridCell(px, pz, impactPos.x, impactPos.z);

      let bouncedFromPos: THREE.Vector3 | null = null;
      for (const e of enemies.values()) {
        if (!e.alive) continue;
        if (strike.owner === 'enemy' && e.isGeneral) continue;
        const d = Math.hypot(
          e.root.position.x - impactPos.x,
          e.root.position.z - impactPos.z,
        );
        if (
          isDirectGridHit(e.root.position.x, e.root.position.z, d) &&
          isProtectedByMagicalShield(e.root.position, e.magicalShieldTimer > 0)
        ) {
          bouncedFromPos = e.root.position.clone();
          break;
        }
      }
      if (!bouncedFromPos) {
        for (const w of wildmen.values()) {
          const d = Math.hypot(
            w.root.position.x - impactPos.x,
            w.root.position.z - impactPos.z,
          );
          if (
            isDirectGridHit(w.root.position.x, w.root.position.z, d) &&
            isProtectedByMagicalShield(w.root.position, w.magicalShieldTimer > 0)
          ) {
            bouncedFromPos = w.root.position.clone();
            break;
          }
        }
      }
      if (!bouncedFromPos) {
        for (const k of context.outdoorKnights) {
          const d = Math.hypot(
            k.position.x - impactPos.x,
            k.position.z - impactPos.z,
          );
          if (
            isDirectGridHit(k.position.x, k.position.z, d) &&
            isProtectedByMagicalShield(k.position, Boolean(k.hasMagicalShield))
          ) {
            bouncedFromPos = k.position.clone();
            break;
          }
        }
      }

      const isWaterLightning = isTeamWaterShaman(
        strike.casterTeam ?? (strike.owner === 'player' ? 1 : 2),
      );
      if (bouncedFromPos) {
        spawnSpellVfx(
          'lightning',
          bouncedFromPos,
          undefined,
          strike.owner,
          undefined,
          'horizontal',
          isWaterLightning,
        );
        context.onPlayLightningBounce?.();
        spawnIncantationLabel('SHIELD BOUNCE!', bouncedFromPos, '#9bf4ff', 3.0);

        if (strike.bounceDepth < LIGHTNING_MAX_BOUNCES) {
          const randAngle = Math.random() * Math.PI * 2;
          const randDist = THREE.MathUtils.lerp(
            LIGHTNING_BOUNCE_MIN_DIST,
            LIGHTNING_BOUNCE_MAX_DIST,
            Math.random(),
          );
          const bx = THREE.MathUtils.clamp(
            bouncedFromPos.x + Math.cos(randAngle) * randDist,
            -(WORLD_HALF - 1.5),
            WORLD_HALF - 1.5,
          );
          const bz = THREE.MathUtils.clamp(
            bouncedFromPos.z + Math.sin(randAngle) * randDist,
            WORLD_MIN_Z + 1.5,
            WORLD_MAX_Z - 1.5,
          );
          const bs = terrain.sampleHeight(bx, bz);
          const bounceTarget = new THREE.Vector3(
            bx,
            bs ? bs.y : bouncedFromPos.y,
            bz,
          );
          spawnSpellVfx(
            'lightning_bounce',
            bouncedFromPos,
            undefined,
            strike.owner,
            bounceTarget,
            'horizontal',
            isWaterLightning,
          );
          queueLightningStrike(
            strike.owner,
            bouncedFromPos,
            bounceTarget,
            0.16,
            strike.bounceDepth + 1,
            strike.hooks,
            strike.casterTeam,
          );
          context.onNotice(
            'Magical Shield deflected Lightning in a random direction!',
            { involvesPlayer: strike.owner === 'player' },
          );
        }
        continue;
      }

      // NORMAL LIGHTNING STRIKE RESOLUTION
      spawnSpellVfx(
        'lightning',
        impactPos,
        undefined,
        strike.owner,
        undefined,
        'horizontal',
        isWaterLightning,
      );
      context.onPlaySpellCast?.('lightning', impactPos);

      // Ignite buildings on fire & deal 1 wood of damage
      const bldgRes = strike.hooks.onLightningBuildings?.(
        impactPos.x,
        impactPos.z,
        1.85,
      ) ?? { hitCount: 0, destroyedCount: 0 };

      // Blast trees in tight radius around the bolt
      strike.hooks.onBlastArea?.(impactPos.x, impactPos.z, 2.4);

      let killedCount = 0;
      let killedGeneralLabel: string | null = null;
      let splashedFoes = 0;
      let friendlyBounced = 0;
      let friendlySplashed = 0;

      const impactCell = getMapTacticalGridCell(impactPos.x, impactPos.z);
      const struckUnitIds = new Set<string>();

      if (strike.owner === 'player') {
        if (
          armageddonConfig &&
          !elderTempleDestroyed &&
          Math.hypot(
            elderTempleWorldPos.x - impactPos.x,
            elderTempleWorldPos.z - impactPos.z,
          ) <=
            LIGHTNING_SPLASH_RADIUS + 4.0
        ) {
          damageElderTemple(28);
        }
        // Caster General is completely immune! Surrounding followers & enemies take the strike.

        // 1. Opposing Enemies (skip allied tribes) â€” direct hit if within kill radius OR inside the struck grid tile!
        for (const enemy of Array.from(enemies.values())) {
          if (!enemy.alive || allyTeams[enemy.team]) continue;
          const dx = enemy.root.position.x - impactPos.x;
          const dz = enemy.root.position.z - impactPos.z;
          const d = Math.hypot(dx, dz);
          const direct = isDirectGridHit(
            enemy.root.position.x,
            enemy.root.position.z,
            d,
          );
          if (!direct && d > LIGHTNING_SPLASH_RADIUS) continue;
          struckUnitIds.add(enemy.id);

          if (direct) {
            const wasGen = enemy.isGeneral;
            const genLabel = enemy.label;
            const posCopy = enemy.root.position.clone();
            const isElder = isFireGiantBoss(enemy);
            const strikeDmg = isElder
              ? FIRE_GIANT_BOSS_LIGHTNING_DIRECT_DAMAGE
              : LIGHTNING_STRIKE_DAMAGE;
            if (damageEnemy(enemy.id, strikeDmg, 1)) {
              killedCount++;
              if (wasGen) killedGeneralLabel = genLabel;
              spawnIncantationLabel('ZAPPED!', posCopy, '#b8f2ff', 2.9);
            } else if (isElder) {
              const dirX = Math.hypot(dx, dz) > 0.08 ? dx : impactPos.x - strike.originPos.x;
              const dirZ = Math.hypot(dx, dz) > 0.08 ? dz : impactPos.z - strike.originPos.z;
              launchEnemyAirborne(
                enemy,
                dirX,
                dirZ,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.65,
                LIGHTNING_SPLASH_LAUNCH_VY * 0.65,
                0,
                true,
              );
              spawnIncantationLabel('GROUNDED!', posCopy, '#93c5fd', 5.4);
            }
          } else {
            // Blast-like splash deflection strictly AWAY from the bolt's fire (can push into water or shoot a walking Enemy General forward!)
            let dirX = dx;
            let dirZ = dz;
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - strike.originPos.x;
              dirZ = impactPos.z - strike.originPos.z;
            }
            const distNorm = Math.min(1, d / LIGHTNING_SPLASH_RADIUS);
            const falloff = THREE.MathUtils.lerp(1.0, 0.45, distNorm);
            const launchPower = THREE.MathUtils.lerp(1.0, 0.65, distNorm);

            splashedFoes++;
            enemy.lastAttackerTeam = 1;
            const splashDmg = isFireGiantBoss(enemy)
              ? LIGHTNING_SPLASH_IMPACT_DAMAGE * falloff * 0.45
              : LIGHTNING_SPLASH_IMPACT_DAMAGE * falloff;
            const diedDirect = damageEnemy(enemy.id, splashDmg, 1);
            if (diedDirect) {
              killedCount++;
              if (enemy.isGeneral) killedGeneralLabel = enemy.label;
            } else {
              launchEnemyAirborne(
                enemy,
                dirX,
                dirZ,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * launchPower,
                LIGHTNING_SPLASH_LAUNCH_VY * launchPower,
                LIGHTNING_SPLASH_FALL_DAMAGE * falloff,
                true,
              );
            }
          }
        }

        // 2. Neutral Wildmen
        for (const w of Array.from(wildmen.values())) {
          const dx = w.root.position.x - impactPos.x;
          const dz = w.root.position.z - impactPos.z;
          const d = Math.hypot(dx, dz);
          const direct = isDirectGridHit(w.root.position.x, w.root.position.z, d);
          if (!direct && d > LIGHTNING_SPLASH_RADIUS) continue;
          struckUnitIds.add(w.id);

          if (direct) {
            const posCopy = w.root.position.clone();
            if (damageWildman(w.id, LIGHTNING_STRIKE_DAMAGE)) {
              killedCount++;
              spawnIncantationLabel('ZAPPED!', posCopy, '#b8f2ff', 2.6);
            }
          } else {
            let dirX = dx;
            let dirZ = dz;
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - strike.originPos.x;
              dirZ = impactPos.z - strike.originPos.z;
            }
            const distNorm = Math.min(1, d / LIGHTNING_SPLASH_RADIUS);
            const falloff = THREE.MathUtils.lerp(1.0, 0.45, distNorm);
            const launchPower = THREE.MathUtils.lerp(1.0, 0.65, distNorm);

            splashedFoes++;
            const diedDirect = damageWildman(
              w.id,
              LIGHTNING_SPLASH_IMPACT_DAMAGE * falloff,
            );
            if (diedDirect) {
              killedCount++;
            } else {
              launchAirborne(
                w.airborne,
                w.root.position.y,
                dirX,
                dirZ,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * launchPower,
                LIGHTNING_SPLASH_LAUNCH_VY * launchPower,
                LIGHTNING_SPLASH_FALL_DAMAGE * falloff,
                true,
              );
            }
          }
        }

        // 3. Friendly Followers (lesser effect: reduced splash; direct hit causes a delayed bounce away!)
        for (const k of context.outdoorKnights) {
          const dx = k.position.x - impactPos.x;
          const dz = k.position.z - impactPos.z;
          const d = Math.hypot(dx, dz);
          const direct = isDirectGridHit(k.position.x, k.position.z, d);
          if (!direct && d > LIGHTNING_SPLASH_RADIUS) continue;
          struckUnitIds.add(k.id);

          let dirX = dx;
          let dirZ = dz;
          if (Math.hypot(dirX, dirZ) < 0.08) {
            dirX = k.position.x - generalRoot.position.x;
            dirZ = k.position.z - generalRoot.position.z;
          }
          if (Math.hypot(dirX, dirZ) < 0.08) {
            dirX = 0.6;
            dirZ = 0.8;
          }

          if (direct) {
            if (context.onDelayBounceKnight) {
              context.onDelayBounceKnight(
                k.id,
                LIGHTNING_FRIENDLY_DIRECT_DELAY,
                dirX,
                dirZ,
                6.8,
                7.4,
                0.9,
                0.6,
              );
            } else {
              context.onLaunchKnightByBlast(
                k.id,
                dirX,
                dirZ,
                6.8,
                7.4,
                0.9,
                0.6,
                false,
              );
            }
            friendlyBounced++;
          } else {
            const distNorm = Math.min(1, d / LIGHTNING_SPLASH_RADIUS);
            const falloff =
              THREE.MathUtils.lerp(1.0, 0.45, distNorm) *
              LIGHTNING_FRIENDLY_SPLASH_SCALE;
            const launchPower = THREE.MathUtils.lerp(0.62, 0.36, distNorm);
            context.onLaunchKnightByBlast(
              k.id,
              dirX,
              dirZ,
              LIGHTNING_SPLASH_KNOCKBACK_SPEED * launchPower,
              LIGHTNING_SPLASH_LAUNCH_VY * launchPower,
              LIGHTNING_SPLASH_IMPACT_DAMAGE * falloff,
              LIGHTNING_SPLASH_FALL_DAMAGE * falloff * 0.5,
              false,
            );
            friendlySplashed++;
          }
        }
      } else {
        // Enemy General Lightning impact (skip allied tribes)
        const boltCasterTeam: AllTeamId = strike.casterTeam ?? 2;
        const boltHostileToPlayer = !areTeamsAllied(boltCasterTeam, 1);
        const casterLabel =
          strike.casterTeam === 4
            ? "Team 4's Loki"
            : strike.casterTeam === 3
              ? "Team 3's Sunlight Wizard"
              : "Team 2's Red Wizard";
        if (status === 'alive' && boltHostileToPlayer) {
          const dx = generalRoot.position.x - impactPos.x;
          const dz = generalRoot.position.z - impactPos.z;
          const d = Math.hypot(dx, dz);
          const direct = isDirectGridHit(
            generalRoot.position.x,
            generalRoot.position.z,
            d,
          );
          if (direct || d <= LIGHTNING_SPLASH_RADIUS) {
            struckUnitIds.add('__player_general__');
            const dmg = direct ? BLAST_DIRECT_DAMAGE * 1.5 : BLAST_DIRECT_DAMAGE * 0.8;
            hp = Math.max(0, hp - dmg);
            generalCombatHpTimer = 2.4;
            if (hp <= 0) {
              handleGeneralKilled(
                context,
                `${casterLabel} struck your Water Shaman down with Lightning!`,
              );
            } else {
              let dirX = dx;
              let dirZ = dz;
              if (Math.hypot(dirX, dirZ) < 0.08) {
                dirX = impactPos.x - strike.originPos.x;
                dirZ = impactPos.z - strike.originPos.z;
              }
              waypoints = [];
              launchAirborne(
                generalAirborne,
                generalRoot.position.y,
                dirX,
                dirZ,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.75,
                BLAST_GENERAL_HOSTILE_VY,
                BLAST_FALL_DAMAGE,
                true,
              );
              context.onNotice(`${casterLabel} jolted your Water Shaman with Lightning!`);
            }
          }
        }
        if (boltHostileToPlayer) {
          for (const k of context.outdoorKnights) {
            const dx = k.position.x - impactPos.x;
            const dz = k.position.z - impactPos.z;
            const d = Math.hypot(dx, dz);
            const direct = isDirectGridHit(k.position.x, k.position.z, d);
            if (!direct && d > LIGHTNING_SPLASH_RADIUS) continue;
            struckUnitIds.add(k.id);
            let dirX = dx;
            let dirZ = dz;
            if (Math.hypot(dirX, dirZ) < 0.08) {
              dirX = impactPos.x - strike.originPos.x;
              dirZ = impactPos.z - strike.originPos.z;
            }
            context.onLaunchKnightByBlast(
              k.id,
              dirX,
              dirZ,
              LIGHTNING_SPLASH_KNOCKBACK_SPEED * (direct ? 0.85 : 0.6),
              LIGHTNING_SPLASH_LAUNCH_VY * (direct ? 0.85 : 0.6),
              direct ? LIGHTNING_SPLASH_IMPACT_DAMAGE * 1.4 : LIGHTNING_SPLASH_IMPACT_DAMAGE * 0.7,
              LIGHTNING_SPLASH_FALL_DAMAGE * 0.75,
              false,
            );
          }
        }
        // Enemy Lightning also zaps & deflects hostile rival AI tribes!
        for (const rival of Array.from(enemies.values())) {
          if (!rival.alive || areTeamsAllied(boltCasterTeam, rival.team)) continue;
          const dx = rival.root.position.x - impactPos.x;
          const dz = rival.root.position.z - impactPos.z;
          const d = Math.hypot(dx, dz);
          const direct = isDirectGridHit(
            rival.root.position.x,
            rival.root.position.z,
            d,
          );
          if (!direct && d > LIGHTNING_SPLASH_RADIUS) continue;
          struckUnitIds.add(rival.id);
          if (direct) {
            const isElder = isFireGiantBoss(rival);
            const strikeDmg = isElder
              ? FIRE_GIANT_BOSS_LIGHTNING_DIRECT_DAMAGE
              : LIGHTNING_STRIKE_DAMAGE;
            const died = damageEnemy(rival.id, strikeDmg, strike.casterTeam);
            if (!died && isElder) {
              const dirX = Math.hypot(dx, dz) > 0.08 ? dx : impactPos.x - strike.originPos.x;
              const dirZ = Math.hypot(dx, dz) > 0.08 ? dz : impactPos.z - strike.originPos.z;
              launchEnemyAirborne(
                rival,
                dirX,
                dirZ,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.65,
                LIGHTNING_SPLASH_LAUNCH_VY * 0.65,
                0,
                true,
              );
            }
          } else {
            const dirX = Math.hypot(dx, dz) > 0.08 ? dx : impactPos.x - strike.originPos.x;
            const dirZ = Math.hypot(dx, dz) > 0.08 ? dz : impactPos.z - strike.originPos.z;
            if (strike.casterTeam) {
              rival.lastAttackerTeam = strike.casterTeam;
            }
            const splashDmg = isFireGiantBoss(rival)
              ? LIGHTNING_SPLASH_IMPACT_DAMAGE * 0.45
              : LIGHTNING_SPLASH_IMPACT_DAMAGE;
            const died = damageEnemy(
              rival.id,
              splashDmg,
              strike.casterTeam,
            );
            if (!died) {
              launchEnemyAirborne(
                rival,
                dirX,
                dirZ,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.75,
                LIGHTNING_SPLASH_LAUNCH_VY * 0.75,
                LIGHTNING_SPLASH_FALL_DAMAGE * 0.7,
                true,
              );
            }
          }
        }
      }

      // Summarize strike outcome concisely
      const parts: string[] = [];
      if (killedGeneralLabel) {
        parts.push(`one-shot the ${killedGeneralLabel}`);
      } else if (killedCount > 0) {
        parts.push(`felled ${killedCount} target${killedCount > 1 ? 's' : ''}`);
      }
      if (splashedFoes > 0) {
        parts.push(
          `deflected ${splashedFoes} foe${splashedFoes > 1 ? 's' : ''}`,
        );
      }
      if (bldgRes.destroyedCount > 0) {
        parts.push(
          `burned down ${bldgRes.destroyedCount} structure${bldgRes.destroyedCount > 1 ? 's' : ''}`,
        );
      } else if (bldgRes.hitCount > 0) {
        parts.push(
          `set ${bldgRes.hitCount} structure${bldgRes.hitCount > 1 ? 's' : ''} ablaze (-1 Wood)`,
        );
      }
      if (friendlyBounced > 0 || friendlySplashed > 0) {
        parts.push(
          `jolted ${friendlyBounced + friendlySplashed} friendly Brave${friendlyBounced + friendlySplashed > 1 ? 's' : ''}`,
        );
      }
      if (parts.length > 0 && strike.owner === 'player') {
        context.onNotice(`Lightning ${parts.join(', ')}!`);
      }

      // Keep the struck tactical grid cell electrically live for 0.35s so any walking
      // unit or walking General stepping into that grid tile right as Lightning hits gets zapped!
      activeLightningGridArcs.push({
        tx: impactCell.tx,
        tz: impactCell.tz,
        impactPos: impactPos.clone(),
        owner: strike.owner,
        casterTeam: strike.casterTeam ?? (strike.owner === 'player' ? 1 : 2),
        age: 0,
        duration: 0.35,
        hitUnitIds: struckUnitIds,
      });
    }

    // Residual tactical-grid Lightning arc: catches walking units & Generals stepping into a struck grid tile
    for (let i = activeLightningGridArcs.length - 1; i >= 0; i--) {
      const arc = activeLightningGridArcs[i];
      arc.age += dt;
      if (arc.age >= arc.duration) {
        activeLightningGridArcs.splice(i, 1);
        continue;
      }
      if (arc.owner === 'player') {
        for (const enemy of Array.from(enemies.values())) {
          if (
            !enemy.alive ||
            allyTeams[enemy.team] ||
            arc.hitUnitIds.has(enemy.id)
          ) {
            continue;
          }
          const cell = getMapTacticalGridCell(
            enemy.root.position.x,
            enemy.root.position.z,
          );
          if (cell.tx === arc.tx && cell.tz === arc.tz) {
            arc.hitUnitIds.add(enemy.id);
            const posCopy = enemy.root.position.clone();
            const arcDmg = isFireGiantBoss(enemy)
              ? FIRE_GIANT_BOSS_LIGHTNING_ARC_DAMAGE
              : LIGHTNING_STRIKE_DAMAGE;
            if (damageEnemy(enemy.id, arcDmg, 1)) {
              spawnIncantationLabel('ZAPPED!', posCopy, '#b8f2ff', 2.9);
            }
          }
        }
        for (const w of Array.from(wildmen.values())) {
          if (arc.hitUnitIds.has(w.id)) continue;
          const cell = getMapTacticalGridCell(
            w.root.position.x,
            w.root.position.z,
          );
          if (cell.tx === arc.tx && cell.tz === arc.tz) {
            arc.hitUnitIds.add(w.id);
            const posCopy = w.root.position.clone();
            if (damageWildman(w.id, LIGHTNING_STRIKE_DAMAGE)) {
              spawnIncantationLabel('ZAPPED!', posCopy, '#b8f2ff', 2.6);
            }
          }
        }
      } else {
        const hostileToPlayer = !areTeamsAllied(arc.casterTeam, 1);
        if (
          status === 'alive' &&
          hostileToPlayer &&
          !arc.hitUnitIds.has('__player_general__')
        ) {
          const cell = getMapTacticalGridCell(
            generalRoot.position.x,
            generalRoot.position.z,
          );
          if (cell.tx === arc.tx && cell.tz === arc.tz) {
            arc.hitUnitIds.add('__player_general__');
            hp = Math.max(0, hp - BLAST_DIRECT_DAMAGE * 1.5);
            generalCombatHpTimer = 2.4;
            if (hp <= 0) {
              handleGeneralKilled(
                context,
                'Your Water Shaman walked into a Lightning strike!',
              );
            } else {
              launchAirborne(
                generalAirborne,
                generalRoot.position.y,
                generalRoot.position.x - arc.impactPos.x || 0.5,
                generalRoot.position.z - arc.impactPos.z || 0.5,
                LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.75,
                BLAST_GENERAL_HOSTILE_VY,
                BLAST_FALL_DAMAGE,
                true,
              );
            }
          }
        }
        for (const rival of Array.from(enemies.values())) {
          if (
            !rival.alive ||
            areTeamsAllied(arc.casterTeam, rival.team) ||
            arc.hitUnitIds.has(rival.id)
          ) {
            continue;
          }
          const cell = getMapTacticalGridCell(
            rival.root.position.x,
            rival.root.position.z,
          );
          if (cell.tx === arc.tx && cell.tz === arc.tz) {
            arc.hitUnitIds.add(rival.id);
            const arcDmg = isFireGiantBoss(rival)
              ? FIRE_GIANT_BOSS_LIGHTNING_ARC_DAMAGE
              : LIGHTNING_STRIKE_DAMAGE;
            damageEnemy(rival.id, arcDmg, arc.casterTeam);
          }
        }
      }
    }

    // Update floating incantation / Blast Trick text labels
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.age += dt;
      const t = Math.min(1, ft.age / ft.duration);
      ft.sprite.position.y = ft.startY + t * 1.65;
      (ft.sprite.material as THREE.SpriteMaterial).opacity =
        t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
      if (ft.age >= ft.duration) {
        worldGroup.remove(ft.sprite);
        ft.tex.dispose();
        (ft.sprite.material as THREE.Material).dispose();
        floatingTexts.splice(i, 1);
      }
    }

    // Update active spell / water-splash / fall-impact / Blast Trick VFX
    for (let i = activeVfx.length - 1; i >= 0; i--) {
      const fx = activeVfx[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      const radiusMult =
        fx.kind === 'water_splash'
          ? 2.8
          : fx.kind === 'fall_impact'
            ? 2.0
            : fx.kind === 'blast_trick'
              ? 3.2
              : fx.kind === 'lightning_bounce'
                ? 2.6
                : fx.kind === 'earthquake'
                  ? EARTHQUAKE_RADIUS * 1.4
                  : SPELL_BY_ID[fx.kind].effectRadius * 1.25;

      for (let rIdx = 0; rIdx < fx.rings.length; rIdx++) {
        const ring = fx.rings[rIdx];
        const s =
          fx.kind === 'convert'
            ? 0.55 + Math.min(1, t * 2.4) * (SPELL_BY_ID.convert.effectRadius * 1.15) * (rIdx === 1 ? 0.72 : 1.0)
            : 0.5 + t * radiusMult * (rIdx === 1 ? 0.72 : 1.0);
        ring.scale.setScalar(s);
        (ring.material as THREE.MeshBasicMaterial).opacity =
          fx.kind === 'convert'
            ? Math.max(0, (1 - t * 0.95) * 0.85)
            : (1 - t) * 0.9;
      }

      if (fx.kind === 'convert' && fx.sprites.length > 0) {
        const expandT = Math.min(1, t / 0.22);
        const easedExpand = 1 - Math.pow(1 - expandT, 3);
        const fadeOut = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
        for (const spr of fx.sprites) {
          const baseAngle = spr.userData.baseAngle as number;
          const circleRadius = spr.userData.circleRadius as number;
          const baseScale = spr.userData.baseScale as number;
          const phase = spr.userData.phase as number;
          const originX = spr.userData.originX as number;
          const originY = spr.userData.originY as number;
          const originZ = spr.userData.originZ as number;

          const spinDir = (spr.userData.spinDir as number | undefined) ?? 1;
          const angle = baseAngle + t * 2.1 * spinDir;
          const r = circleRadius * (0.36 + 0.64 * easedExpand);
          const ox = Math.cos(angle) * r;
          const oz = Math.sin(angle) * r;
          const sample = terrain.sampleHeight(originX + ox, originZ + oz);
          const localGroundY = sample ? sample.y - originY : 0;
          const lift = 0.35 + t * 0.95 + Math.sin(t * Math.PI * 3.5 + phase) * 0.14;
          spr.position.set(ox, localGroundY + lift, oz);

          const pulse = 0.85 + Math.sin(t * 16 + phase) * 0.2;
          const sc = baseScale * (0.55 + 0.45 * easedExpand) * pulse * (0.6 + 0.4 * fadeOut);
          spr.scale.set(sc, sc, 1);
          (spr.material as THREE.SpriteMaterial).opacity = fadeOut * 0.96;
        }

        // Lingering Convert: while the convert circle sprites remain active, convert any Wildmen inside the circle
        if (
          fx.age < fx.duration &&
          fx.convertOriginX !== undefined &&
          fx.convertOriginZ !== undefined &&
          fx.convertRadius !== undefined &&
          fx.onConvertWildman
        ) {
          let lingeredConverted = 0;
          for (const [wid, w] of Array.from(wildmen.entries())) {
            const d = Math.hypot(
              w.root.position.x - fx.convertOriginX,
              w.root.position.z - fx.convertOriginZ,
            );
            if (d <= fx.convertRadius) {
              fx.onConvertWildman(w.root.position.x, w.root.position.z);
              disposeWildmanEntity(w);
              wildmen.delete(wid);
              lingeredConverted++;
            }
          }
          if (lingeredConverted > 0) {
            context.onNotice(
              `Convert brought ${lingeredConverted} Wildman${lingeredConverted > 1 ? 'en' : ''} into your faith as Brave${lingeredConverted > 1 ? 's' : ''}!`,
            );
          }
        }
      }

      if (fx.kind === 'water_splash' || fx.kind === 'landbridge') {
        for (const drop of fx.motes) {
          const a = drop.userData.angle as number;
          const spd = drop.userData.speed as number;
          const peak = drop.userData.peak as number;
          drop.position.set(
            Math.cos(a) * spd * t,
            Math.max(0, 4 * peak * t * (1 - t)),
            Math.sin(a) * spd * t,
          );
          (drop.material as THREE.MeshBasicMaterial).opacity = Math.max(
            0,
            1 - t * 1.05,
          );
        }
      } else if (fx.kind === 'earthquake') {
        for (const m of fx.motes) {
          if (m.userData.isBoulder) {
            const a = m.userData.angle as number;
            const spd = m.userData.speed as number;
            const peak = m.userData.peak as number;
            const ox = (m.userData.originX as number | undefined) ?? 0;
            const oy = (m.userData.originY as number | undefined) ?? 0;
            const oz = (m.userData.originZ as number | undefined) ?? 0;
            m.position.set(
              ox + Math.cos(a) * spd * t,
              oy + Math.max(0, 4 * peak * t * (1 - t)),
              oz + Math.sin(a) * spd * t,
            );
            m.rotation.x += dt * 5.2;
            m.rotation.z += dt * 4.4;
            (m.material as THREE.MeshBasicMaterial).opacity = Math.max(
              0,
              1 - t * 1.05,
            );
          }
        }
      } else {
        for (const m of fx.motes) {
          if (m.userData.isWaterDrop) {
            const a = m.userData.angle as number;
            const spd = m.userData.speed as number;
            const peak = m.userData.peak as number;
            m.position.set(
              Math.cos(a) * spd * t,
              Math.max(0, 4 * peak * t * (1 - t)),
              Math.sin(a) * spd * t,
            );
            (m.material as THREE.MeshBasicMaterial).opacity = Math.max(
              0,
              1 - t * 1.08,
            );
            continue;
          }
          if (fx.kind === 'blast') {
            m.scale.setScalar(0.8 + t * SPELL_BY_ID.blast.effectRadius * 0.9);
          } else if (fx.kind === 'fall_impact') {
            m.scale.setScalar(0.7 + t * 1.8);
          } else if (
            fx.kind === 'lightning' ||
            fx.kind === 'lightning_bounce'
          ) {
            if (m.userData.isFlash) {
              m.scale.setScalar(0.7 + t * 2.2);
              (m.material as THREE.MeshBasicMaterial).opacity = Math.max(
                0,
                1 - t * 1.4,
              );
              continue;
            }
            const flicker = Math.sin(t * 68) > -0.25 ? 1 : 0.35;
            (m.material as THREE.MeshBasicMaterial).opacity = Math.max(
              0,
              (1 - t * 1.2) * flicker,
            );
            continue;
          }
          (m.material as THREE.MeshBasicMaterial).opacity = Math.max(
            0,
            1 - t * 1.15,
          );
        }
      }

      if (fx.age >= fx.duration) {
        worldGroup.remove(fx.group);
        fx.group.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.geometry.dispose();
            (node.material as THREE.Material).dispose();
          } else if (node instanceof THREE.Sprite) {
            (node.material as THREE.Material).dispose();
          }
        });
        activeVfx.splice(i, 1);
      }
    }

    // Update progressive Earthquake cracks & molten lava faults (slowly splits the ground outward & hugs live terrain!)
    for (let i = activeEarthquakeHazards.length - 1; i >= 0; i--) {
      const hz = activeEarthquakeHazards[i];
      hz.age += dt;
      const t = Math.min(1, hz.age / hz.duration);
      const fade = t > 0.76 ? Math.max(0, (1 - t) / 0.24) : 1;

      // Progressive ground cracking stages (Stage 1 at 0.58s, Stage 2 at 1.22s)
      let reSeatTerrain = false;
      if (hz.crackStage === 0 && hz.age >= 0.58) {
        hz.crackStage = 1;
        hz.onCrackProgress?.(1, 0.34, 0.78);
        reSeatTerrain = true;
      } else if (hz.crackStage === 1 && hz.age >= 1.22) {
        hz.crackStage = 2;
        hz.onCrackProgress?.(2, 0.32, 1.0);
        reSeatTerrain = true;
      }

      for (let sIdx = 0; sIdx < hz.segments.length; sIdx++) {
        const seg = hz.segments[sIdx];
        if (reSeatTerrain) {
          const sLive = terrain.sampleHeight(seg.wx, seg.wz);
          if (sLive) {
            seg.crustMesh.position.y = sLive.y + 0.035;
            seg.lavaMesh.position.y = sLive.y + 0.055;
            seg.coreMesh.position.y = sLive.y + 0.075;
          }
        }
        // Smooth outward cracking reveal: ground first splits into a dark hairline crack,
        // then slowly widens and fills with translucent glowing magma!
        const crustOpen = THREE.MathUtils.clamp((hz.age - seg.revealAt) / 0.48, 0, 1);
        const crustEase = crustOpen * crustOpen * (3 - 2 * crustOpen);
        const lavaOpen = THREE.MathUtils.clamp((hz.age - (seg.revealAt + 0.16)) / 0.62, 0, 1);
        const lavaEase = lavaOpen * lavaOpen * (3 - 2 * lavaOpen);

        const magmaPulse = 0.84 + Math.sin(elapsed * 11 + sIdx * 0.65 + i) * 0.16;
        seg.crustMesh.scale.set(
          Math.max(0.01, crustEase),
          1,
          Math.max(0.01, 0.22 + 0.78 * crustEase),
        );
        (seg.crustMesh.material as THREE.MeshBasicMaterial).opacity =
          0.62 * crustEase * fade;

        seg.lavaMesh.scale.set(
          Math.max(0.01, lavaEase),
          1,
          Math.max(0.01, 0.16 + 0.84 * lavaEase),
        );
        (seg.lavaMesh.material as THREE.MeshBasicMaterial).opacity =
          0.58 * lavaEase * magmaPulse * fade;

        seg.coreMesh.scale.set(
          Math.max(0.01, lavaEase * (0.94 + Math.sin(elapsed * 15 + sIdx) * 0.06)),
          1,
          Math.max(0.01, (0.12 + 0.88 * lavaEase) * (0.88 + Math.cos(elapsed * 13 + sIdx) * 0.12)),
        );
        (seg.coreMesh.material as THREE.MeshBasicMaterial).opacity =
          0.66 * lavaEase * magmaPulse * fade;
      }

      // Animate rising molten ember sparks along the cracked lava seam
      for (const em of hz.embers) {
        if (reSeatTerrain) {
          const sLive = terrain.sampleHeight(em.wx, em.wz);
          if (sLive) em.baseY = sLive.y;
        }
        const activeT = hz.age - em.revealAt;
        if (activeT <= 0 || fade <= 0.02) {
          em.mesh.visible = false;
          continue;
        }
        em.mesh.visible = true;
        const cycle = (activeT * em.speed + em.phase * 0.23) % 1.0;
        const swayX = Math.sin(elapsed * 4.5 + em.phase) * 0.35;
        const swayZ = Math.cos(elapsed * 3.8 + em.phase) * 0.35;
        em.mesh.position.set(
          em.wx + swayX,
          em.baseY + 0.12 + cycle * em.riseMax,
          em.wz + swayZ,
        );
        em.mesh.rotation.y += dt * 4.5;
        const emScale = Math.sin(cycle * Math.PI) * (0.75 + 0.35 * fade);
        em.mesh.scale.setScalar(Math.max(0.05, emScale));
        (em.mesh.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(cycle * Math.PI) * 0.9 * fade;
      }

      // Aftershock building tremors along the directional row at 1.6s and 3.4s
      if (hz.aftershockStage === 0 && hz.age >= 1.6) {
        hz.aftershockStage = 1;
        if (context.onDamageBuildingsInLine) {
          context.onDamageBuildingsInLine(
            hz.center.x,
            hz.center.z,
            EARTHQUAKE_LINE_HALF_LENGTH,
            EARTHQUAKE_LINE_HALF_WIDTH,
            hz.orientation,
            2,
            true,
            hz.casterTeam,
            1,
          );
        } else {
          context.onDamageBuildingsInRadius?.(
            hz.center.x,
            hz.center.z,
            EARTHQUAKE_RADIUS * 0.9,
            2,
            true,
            hz.casterTeam,
          );
        }
      } else if (hz.aftershockStage === 1 && hz.age >= 3.4) {
        hz.aftershockStage = 2;
        if (context.onDamageBuildingsInLine) {
          context.onDamageBuildingsInLine(
            hz.center.x,
            hz.center.z,
            EARTHQUAKE_LINE_HALF_LENGTH,
            EARTHQUAKE_LINE_HALF_WIDTH,
            hz.orientation,
            2,
            true,
            hz.casterTeam,
            1,
          );
        } else {
          context.onDamageBuildingsInRadius?.(
            hz.center.x,
            hz.center.z,
            EARTHQUAKE_RADIUS * 0.9,
            2,
            true,
            hz.casterTeam,
          );
        }
      }

      // Lava zone around the Earthquake fault: melts regular followers quickly, while Generals
      // instinctively run away from the lava (and can cast Blast to escape) instead of dying instantly!
      if (hz.age >= 0.04 && hz.age < hz.duration - 0.15) {
        const followerLavaTickDamage = 24.0 * dt;
        const generalLavaTickDamage = 2.8 * dt;
        const isInLavaZone = (px: number, pz: number): boolean =>
          isPointInEarthquakeRow(
            px,
            pz,
            hz.center.x,
            hz.center.z,
            hz.orientation,
            hz.halfLength,
            hz.halfWidth,
          ) || Math.hypot(px - hz.center.x, pz - hz.center.z) <= hz.lavaRadius;

        if (status === 'alive' && !generalAirborne.active) {
          const gDist = Math.hypot(
            generalRoot.position.x - hz.center.x,
            generalRoot.position.z - hz.center.z,
          );
          if (isInLavaZone(generalRoot.position.x, generalRoot.position.z)) {
            // Keep General alive long enough to run out or Blast-jump to safety
            hp = Math.max(1.2, hp - generalLavaTickDamage);
            generalCombatHpTimer = 2.4;
            if (generalLavaScreamCooldown <= 0) {
              generalLavaScreamCooldown = 1.8;
              context.onPlayGeneralScream?.(generalRoot.position);
            }
            if (generalLavaFleeCooldown <= 0) {
              generalLavaFleeCooldown = 0.45;
              const safe = findSafeFleePoint(
                generalRoot.position,
                hz.center.x,
                hz.center.z,
                Math.max(hz.lavaRadius + 6.5, 14.5),
              );
              if (safe) {
                commandMoveTo(safe, false);
              }
            }
          } else if (
            gDist <= hz.lavaRadius + 3.2 &&
            waypoints.length > 0 &&
            isInLavaZone(
              waypoints[waypoints.length - 1].x,
              waypoints[waypoints.length - 1].z,
            ) &&
            generalLavaFleeCooldown <= 0
          ) {
            // Proactively steer around the lava zone if a path heads into it
            generalLavaFleeCooldown = 0.5;
            const safe = findSafeFleePoint(
              generalRoot.position,
              hz.center.x,
              hz.center.z,
              Math.max(hz.lavaRadius + 6.5, 14.5),
            );
            if (safe) {
              commandMoveTo(safe, false);
            }
          }
        }
        for (const k of context.outdoorKnights) {
          if (isInLavaZone(k.position.x, k.position.z)) {
            context.onDamageKnight(k.id, followerLavaTickDamage);
          }
        }
        for (const enemy of Array.from(enemies.values())) {
          if (!enemy.alive || enemy.airborne.active) continue;
          const inLava = isInLavaZone(
            enemy.root.position.x,
            enemy.root.position.z,
          );
          if (inLava) {
            if (enemy.isGeneral) {
              // AI General avoids lava, sprints out, and casts Blast to leap free!
              enemy.hp = Math.max(1.2, enemy.hp - generalLavaTickDamage);
              const safe = findSafeFleePoint(
                enemy.root.position,
                hz.center.x,
                hz.center.z,
                Math.max(hz.lavaRadius + 7.0, 15.0),
              );
              if (safe) {
                enemy.patrolTarget.copy(safe);
                enemy.aiWaypoints = [safe];
                enemy.waitTimer = 0;
              }
              if (enemy.blastCooldown <= 0) {
                enemy.blastCooldown = 3.2;
                const escDx = enemy.root.position.x - hz.center.x;
                const escDz = enemy.root.position.z - hz.center.z;
                const escLen = Math.hypot(escDx, escDz) || 1;
                const dirX = escDx / escLen;
                const dirZ = escDz / escLen;
                launchAirborne(
                  enemy.airborne,
                  enemy.root.position.y,
                  dirX,
                  dirZ,
                  10.5,
                  9.2,
                  0,
                  false,
                );
                spawnSpellVfx('blast', enemy.root.position, undefined, 'enemy');
                context.onPlayEnemyBlast?.(enemy.root.position);
              }
            } else {
              damageEnemy(enemy.id, followerLavaTickDamage, hz.casterTeam);
              const safe = findSafeFleePoint(
                enemy.root.position,
                hz.center.x,
                hz.center.z,
                hz.lavaRadius + 5.0,
              );
              if (safe) {
                enemy.patrolTarget.copy(safe);
                enemy.aiWaypoints = [safe];
              }
            }
          }
        }
        for (const w of Array.from(wildmen.values())) {
          if (w.airborne.active) continue;
          if (isInLavaZone(w.root.position.x, w.root.position.z)) {
            damageWildman(w.id, followerLavaTickDamage);
          }
        }
      }

      if (hz.age >= hz.duration) {
        disposeEarthquakeHazard(hz);
        activeEarthquakeHazards.splice(i, 1);
      }
    }

    // Update Ghost Army spectral decoys
    for (let i = activeGhostDecoys.length - 1; i >= 0; i--) {
      const decoy = activeGhostDecoys[i];
      decoy.age += dt;
      // Steer toward nearest live hostile enemy within 24 units, else march forward
      let nearestEnemy: EnemyEntity | null = null;
      let nearestDist = 24;
      for (const e of enemies.values()) {
        if (!e.alive || areTeamsAllied(decoy.casterTeam, e.team)) continue;
        const d = Math.hypot(
          e.root.position.x - decoy.pos.x,
          e.root.position.z - decoy.pos.z,
        );
        if (d < nearestDist) {
          nearestDist = d;
          nearestEnemy = e;
        }
      }
      if (nearestEnemy) {
        const toX = nearestEnemy.root.position.x - decoy.pos.x;
        const toZ = nearestEnemy.root.position.z - decoy.pos.z;
        const len = Math.max(0.001, Math.hypot(toX, toZ));
        decoy.dirX = toX / len;
        decoy.dirZ = toZ / len;
      }
      const step = 4.2 * dt;
      const nx = decoy.pos.x + decoy.dirX * step;
      const nz = decoy.pos.z + decoy.dirZ * step;
      const ns = terrain.sampleHeight(nx, nz);
      if (ns && ns.walkable) {
        decoy.pos.set(nx, ns.y, nz);
      }
      decoy.group.position.set(
        decoy.pos.x,
        decoy.pos.y + Math.sin(elapsed * 5 + i) * 0.14,
        decoy.pos.z,
      );
      decoy.auraRing.rotation.z = elapsed * 2.5 + i;
      (decoy.bodyMesh.material as THREE.MeshBasicMaterial).opacity =
        0.5 + 0.16 * Math.sin(elapsed * 6 + i);

      // Pop into a spectral burst only when struck/killed by a hostile enemy
      if (nearestEnemy && nearestDist <= 1.65) {
        context.onPlayGhostDeath?.(decoy.pos);
        spawnSpellVfx('convert', decoy.pos);
        disposeSimpleHazardGroup(decoy.group);
        activeGhostDecoys.splice(i, 1);
        continue;
      }
    }

    // Update roaming Tornado cyclones
    for (let i = activeTornadoHazards.length - 1; i >= 0; i--) {
      const tor = activeTornadoHazards[i];
      tor.age += dt;
      tor.damageTick += dt;
      tor.trailTick += dt;

      // Travel along cast path with organic S-curve meandering (gently curving toward nearby enemies)
      const perpX = -tor.dirZ;
      const perpZ = tor.dirX;
      const sway = Math.sin(tor.age * 2.2 + i * 1.9) * 2.4;
      let pullX = tor.dirX * 5.2 + perpX * sway;
      let pullZ = tor.dirZ * 5.2 + perpZ * sway;
      let bestDist = 18;
      for (const e of enemies.values()) {
        if (!e.alive || areTeamsAllied(tor.casterTeam, e.team)) continue;
        const dx = e.root.position.x - tor.pos.x;
        const dz = e.root.position.z - tor.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.2 && d < bestDist) {
          bestDist = d;
          pullX = (dx / d) * 6.0;
          pullZ = (dz / d) * 6.0;
        }
      }
      tor.velX = THREE.MathUtils.lerp(tor.velX, pullX, Math.min(1, dt * 1.5));
      tor.velZ = THREE.MathUtils.lerp(tor.velZ, pullZ, Math.min(1, dt * 1.5));
      tor.pos.x += tor.velX * dt;
      tor.pos.z += tor.velZ * dt;
      const ts = terrain.sampleHeight(tor.pos.x, tor.pos.z);
      const ty = ts ? Math.max(ts.y, waterY) : tor.pos.y;
      tor.pos.y = ty;
      tor.group.position.set(tor.pos.x, ty, tor.pos.z);

      const scaleFade =
        tor.age < 0.35
          ? tor.age / 0.35
          : tor.age > tor.duration - 0.85
            ? Math.max(0.05, (tor.duration - tor.age) / 0.85)
            : 1;
      tor.group.scale.setScalar(scaleFade);
      tor.debrisGroup.rotation.y += dt * 7.8;
      tor.funnelRings.forEach((ring, idx) => {
        ring.rotation.y += dt * (8.5 - idx * 0.55);
        const wobbleLimit = tor.isWaterThemed
          ? tor.funnelRings.length - 2
          : tor.funnelRings.length - 1;
        if (idx < wobbleLimit) {
          ring.position.x = Math.sin(elapsed * 6 + idx * 0.9) * (0.14 + idx * 0.06);
          ring.position.z = Math.cos(elapsed * 5.2 + idx * 0.9) * (0.14 + idx * 0.06);
        }
      });

      // Leave frothy seafoam puddle/spray trail behind Waterspout, or dust trail behind Tornado
      if (tor.trailTick >= 0.26 && tor.age < tor.duration - 0.45 && ts && ts.word > terrain.getLevelMap().seaLevelWord + 10) {
        tor.trailTick = 0;
        const puffGeo = tor.isWaterThemed
          ? new THREE.SphereGeometry(0.46 + Math.random() * 0.26, 8, 6)
          : new THREE.DodecahedronGeometry(0.45 + Math.random() * 0.25, 0);
        const puffMat = new THREE.MeshBasicMaterial({
          color: tor.isWaterThemed
            ? Math.random() < 0.5
              ? 0x42d2ff
              : 0xd4fbff
            : Math.random() < 0.5
              ? 0x7b6952
              : 0x9e8f7b,
          transparent: true,
          opacity: tor.isWaterThemed ? 0.56 : 0.46,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(puffGeo, puffMat);
        puff.scale.set(1.35, tor.isWaterThemed ? 0.24 : 0.32, 1.35);
        puff.position.set(
          tor.pos.x + (Math.random() - 0.5) * 1.6,
          ty + 0.12,
          tor.pos.z + (Math.random() - 0.5) * 1.6,
        );
        puff.rotation.y = Math.random() * Math.PI * 2;
        worldGroup.add(puff);
        tor.trailDebris.push({ mesh: puff, age: 0, maxAge: 2.6 });
      }

      for (let tdIdx = tor.trailDebris.length - 1; tdIdx >= 0; tdIdx--) {
        const td = tor.trailDebris[tdIdx];
        td.age += dt;
        const frac = td.age / td.maxAge;
        const mat = td.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 0.46 * (1 - frac));
        td.mesh.position.y += dt * 0.14;
        if (td.age >= td.maxAge) {
          worldGroup.remove(td.mesh);
          td.mesh.geometry.dispose();
          mat.dispose();
          tor.trailDebris.splice(tdIdx, 1);
        }
      }

      if (tor.damageTick >= 0.45) {
        tor.damageTick = 0;
        // Authentic Populous: Tornado is indiscriminate â€” tears up ANY buildings, uproots trees, and flings ALL units!
        tor.hooks.onDamageBuildingsInRadius?.(
          tor.pos.x,
          tor.pos.z,
          3.8,
          1,
          false,
          undefined,
          true,
        );
        tor.hooks.onBlastArea?.(tor.pos.x, tor.pos.z, 3.6);
        if (status === 'alive' && !generalAirborne.active && garrisonedBuildingKind !== 'hut') {
          const gdx = generalRoot.position.x - tor.pos.x;
          const gdz = generalRoot.position.z - tor.pos.z;
          if (Math.hypot(gdx, gdz) <= 4.8) {
            const flingAngle = Math.atan2(gdz, gdx) + 0.9;
            waypoints = [];
            launchAirborne(
              generalAirborne,
              generalRoot.position.y,
              Math.cos(flingAngle),
              Math.sin(flingAngle),
              10.2,
              12.2,
              5.5,
              true,
            );
          }
        }
        for (const k of context.outdoorKnights) {
          const kdx = k.position.x - tor.pos.x;
          const kdz = k.position.z - tor.pos.z;
          if (Math.hypot(kdx, kdz) <= 5.0) {
            const flingAngle = Math.atan2(kdz, kdx) + 0.9;
            context.onLaunchKnightByBlast(
              k.id,
              Math.cos(flingAngle),
              Math.sin(flingAngle),
              10.5,
              12.5,
              1.1,
              6.5,
              false,
            );
          }
        }
        for (const e of Array.from(enemies.values())) {
          if (!e.alive || e.airborne.active) continue;
          const dx = e.root.position.x - tor.pos.x;
          const dz = e.root.position.z - tor.pos.z;
          const d = Math.hypot(dx, dz);
          if (d <= 5.2) {
            const flingAngle = Math.atan2(dz, dx) + 0.9;
            launchEnemyAirborne(
              e,
              Math.cos(flingAngle),
              Math.sin(flingAngle),
              10.5,
              12.5,
              6.5,
              true,
            );
            damageEnemy(e.id, 1.35, tor.casterTeam);
          }
        }
        for (const w of Array.from(wildmen.values())) {
          if (w.airborne.active) continue;
          const dx = w.root.position.x - tor.pos.x;
          const dz = w.root.position.z - tor.pos.z;
          if (Math.hypot(dx, dz) <= 5.0) {
            launchAirborne(
              w.airborne,
              w.root.position.y,
              dx || 1,
              dz || 0,
              9.5,
              11.5,
              6.0,
              true,
            );
          }
        }
      }

      if (tor.age >= tor.duration) {
        disposeSimpleHazardGroup(tor.group);
        for (const td of tor.trailDebris) {
          worldGroup.remove(td.mesh);
          td.mesh.geometry.dispose();
          (td.mesh.material as THREE.Material).dispose();
        }
        activeTornadoHazards.splice(i, 1);
      }
    }

    // Update active Swarm clouds ("Vunaga!" â€” non-lethal Populous panic: flushes huts/towers, interrupts & scatters units)
    for (let i = activeSwarmHazards.length - 1; i >= 0; i--) {
      const sw = activeSwarmHazards[i];
      sw.age += dt;
      sw.tickTimer += dt;
      sw.bugs.forEach((bug, idx) => {
        const ang = elapsed * (5.2 + (idx % 4) * 1.1) + idx * 0.9;
        const rad = 0.7 + ((idx * 1.37) % Math.max(1.5, sw.radius * 0.88));
        bug.position.set(
          Math.cos(ang) * rad,
          0.75 + Math.sin(elapsed * 8.5 + idx) * 0.65 + (idx % 3) * 0.4,
          Math.sin(ang) * rad,
        );
      });
      if (sw.tickTimer >= 0.45) {
        sw.tickTimer = 0;
        sw.hooks.onSwarmEvictBuildings?.(
          sw.center.x,
          sw.center.z,
          sw.radius,
          sw.casterTeam,
        );
        for (const e of Array.from(enemies.values())) {
          if (!e.alive || areTeamsAllied(sw.casterTeam, e.team)) continue;
          const edx = e.root.position.x - sw.center.x;
          const edz = e.root.position.z - sw.center.z;
          const dist = Math.hypot(edx, edz);
          if (dist <= sw.radius + 1.4) {
            const panicAng = Math.atan2(edz, edx) + (Math.random() - 0.5) * 1.25;
            const fleeDist = sw.radius + 5.5 + Math.random() * 4.0;
            const tx = THREE.MathUtils.clamp(
              sw.center.x + Math.cos(panicAng) * fleeDist,
              -(WORLD_HALF - 4),
              WORLD_HALF - 4,
            );
            const tz = THREE.MathUtils.clamp(
              sw.center.z + Math.sin(panicAng) * fleeDist,
              WORLD_MIN_Z + 4,
              WORLD_MAX_Z - 4,
            );
            const ts = terrain.sampleHeight(tx, tz);
            if (ts && ts.walkable) {
              e.patrolTarget.set(tx, ts.y, tz);
              e.aiWaypoints = [new THREE.Vector3(tx, ts.y, tz)];
              e.waitTimer = 0;
            }
            // Interrupt shooting/casting while swatting the swarm (non-lethal, authentic Populous)
            e.attackCooldown = Math.max(e.attackCooldown, 1.15);
            e.blastCooldown = Math.max(e.blastCooldown, 1.6);
          }
        }
        // Also scatter panicked Wildmen caught in the Swarm cloud
        for (const w of wildmen.values()) {
          const wdx = w.root.position.x - sw.center.x;
          const wdz = w.root.position.z - sw.center.z;
          if (Math.hypot(wdx, wdz) <= sw.radius + 1.4) {
            const panicAng = Math.atan2(wdz, wdx) + (Math.random() - 0.5) * 1.25;
            const fleeDist = sw.radius + 5.0 + Math.random() * 3.5;
            const tx = THREE.MathUtils.clamp(
              sw.center.x + Math.cos(panicAng) * fleeDist,
              -(WORLD_HALF - 4),
              WORLD_HALF - 4,
            );
            const tz = THREE.MathUtils.clamp(
              sw.center.z + Math.sin(panicAng) * fleeDist,
              WORLD_MIN_Z + 4,
              WORLD_MAX_Z - 4,
            );
            const ts = terrain.sampleHeight(tx, tz);
            if (ts && ts.walkable) {
              w.target.set(tx, ts.y, tz);
              w.waitTimer = 0;
            }
          }
        }
      }
      if (sw.age >= sw.duration) {
        disposeSimpleHazardGroup(sw.group);
        activeSwarmHazards.splice(i, 1);
      }
    }

    // Update active Firestorm barrages (spawning meteors over 6s)
    for (let i = activeFirestormBarrages.length - 1; i >= 0; i--) {
      const bar = activeFirestormBarrages[i];
      bar.age += dt;
      if (bar.age >= bar.nextMeteorAt && bar.age < bar.duration - 0.35) {
        bar.nextMeteorAt = bar.age + 0.34;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * bar.radius;
        spawnFallingMeteor(
          bar.center.x + Math.cos(ang) * dist,
          bar.center.z + Math.sin(ang) * dist,
          null,
          false,
          bar.casterTeam,
          bar.hooks,
        );
      }
      if (bar.age >= bar.duration) {
        activeFirestormBarrages.splice(i, 1);
      }
    }

    // Update active Erode weathering zones (5.0s gradual uneven land sinking, building splitting, and coastal drowning)
    for (let i = activeErodeHazards.length - 1; i >= 0; i--) {
      const er = activeErodeHazards[i];
      er.age += dt;
      const t = Math.min(1, er.age / er.duration);
      const fade = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1;

      const liveCenterSample = terrain.sampleHeight(er.center.x, er.center.z);
      const centerGroundY = liveCenterSample
        ? Math.max(terrain.getLevelMap().waterY, liveCenterSample.y)
        : er.center.y;
      er.group.position.y = centerGroundY;
      er.outerRing.rotation.z += dt * 0.75;
      er.innerRing.rotation.z -= dt * 1.15;
      const ringPulse = 0.94 + Math.sin(elapsed * 6.5 + i) * 0.06;
      er.outerRing.scale.setScalar(ringPulse);
      er.innerRing.scale.setScalar(0.92 + Math.cos(elapsed * 7.8 + i) * 0.08);
      (er.outerRing.material as THREE.MeshBasicMaterial).opacity =
        (er.isWaterThemed ? 0.56 : 0.42) * fade;
      (er.innerRing.material as THREE.MeshBasicMaterial).opacity =
        (er.isWaterThemed ? 0.5 : 0.36) * fade;
      if (er.floodDisc) {
        const floodExpand = 0.52 + Math.min(1, t * 1.45) * 0.52;
        er.floodDisc.scale.setScalar(
          floodExpand * (0.97 + Math.sin(elapsed * 4.8 + i) * 0.03),
        );
        (er.floodDisc.material as THREE.MeshBasicMaterial).opacity =
          (0.32 + Math.min(1, t * 1.6) * 0.24) * fade;
      }
      if (er.floodFoamRing) {
        er.floodFoamRing.rotation.z += dt * 0.9;
        const foamWave = 0.65 + ((elapsed * 0.85 + i * 0.37) % 1) * 0.42;
        er.floodFoamRing.scale.setScalar(foamWave);
        (er.floodFoamRing.material as THREE.MeshBasicMaterial).opacity =
          0.54 * (1 - ((elapsed * 0.85 + i * 0.37) % 1) * 0.55) * fade;
      }

      for (const clod of er.clods) {
        const ang = clod.angle + er.age * clod.speed;
        const rDist = er.radius * clod.radiusFrac * (0.85 + 0.15 * Math.sin(er.age * 2.4 + clod.phase));
        const cx = Math.cos(ang) * rDist;
        const cz = Math.sin(ang) * rDist;
        const sLocal = terrain.sampleHeight(er.center.x + cx, er.center.z + cz);
        const localBaseY =
          (sLocal ? Math.max(terrain.getLevelMap().waterY, sLocal.y) : centerGroundY) -
          centerGroundY;
        const cycle = (er.age * 1.45 + clod.phase * 0.31) % 1.0;
        const arcY = Math.sin(cycle * Math.PI) * clod.maxRise;
        clod.mesh.position.set(cx, localBaseY + 0.15 + arcY, cz);
        clod.mesh.rotation.x += dt * 4.5;
        clod.mesh.rotation.y += dt * 3.8;
        clod.mesh.scale.setScalar(Math.max(0.08, Math.sin(cycle * Math.PI) * 1.1 * fade));
        (clod.mesh.material as THREE.MeshBasicMaterial).opacity = 0.82 * fade;
      }

      if (er.pulseIndex < er.totalPulses && er.age >= er.nextPulseAt) {
        const stepIdx = er.pulseIndex;
        er.pulseIndex++;
        er.nextPulseAt = er.pulseIndex * (er.duration / er.totalPulses);

        const erodeRes = terrain.castErode(er.center.x, er.center.z, er.radius, {
          stepStrength: 0.138,
          pulseIndex: stepIdx,
          seed: er.seed,
          comboMult: er.comboMult,
        });

        if (erodeRes.modified) {
          syncGeneralSample();
          const seaWord = terrain.getLevelMap().seaLevelWord;
          const wY = terrain.getLevelMap().waterY;

          if (erodeRes.sunkToWater) {
            er.submergedAny = true;
            for (const sp of erodeRes.submergedPoints.slice(0, 3)) {
              spawnWaterSplash(sp.x, wY, sp.z);
            }
          } else if (er.isWaterThemed && stepIdx % 2 === 0) {
            // Surging flood splash plumes as the ocean floor wells up through the eroding area
            const splashAng = stepIdx * 2.1 + er.seed;
            const splashDist = er.radius * (0.2 + (stepIdx % 3) * 0.22);
            const sx = er.center.x + Math.cos(splashAng) * splashDist;
            const sz = er.center.z + Math.sin(splashAng) * splashDist;
            const ss = terrain.sampleHeight(sx, sz);
            spawnWaterSplash(sx, ss ? Math.max(wY, ss.y) : centerGroundY, sz);
          }

          // Progressively tilt, pop buildings in half, and collapse unstable or submerged structures!
          const bRes = er.hooks.onErodePulse?.(
            er.center.x,
            er.center.z,
            er.radius,
            stepIdx,
          );
          if (!bRes) {
            er.hooks.onLandbridgeComplete?.();
          } else if (bRes.poppedPositions.length > 0) {
            for (const pPos of bRes.poppedPositions.slice(0, 3)) {
              spawnSpellVfx(er.isWaterThemed ? 'water_splash' : 'landbridge', pPos);
            }
          }

          // Gradually seat units onto the sinking ground & drown any caught as land drops underwater!
          for (const enemy of Array.from(enemies.values())) {
            if (!enemy.alive) continue;
            const d = Math.hypot(
              enemy.root.position.x - er.center.x,
              enemy.root.position.z - er.center.z,
            );
            if (d > er.radius + 1.0) continue;
            const s = terrain.sampleHeight(
              enemy.root.position.x,
              enemy.root.position.z,
            );
            if (!s || s.word <= seaWord + 8) {
              if (enemy.airborne.active && enemy.airborne.worldY > wY + 0.15) {
                continue;
              }
              spawnWaterSplash(enemy.root.position.x, wY, enemy.root.position.z);
              context.onPlayWaterSplash?.({
                x: enemy.root.position.x,
                z: enemy.root.position.z,
              });
              enemy.lastAttackerTeam = er.casterTeam;
              const wasGeneral = enemy.isGeneral;
              const enemyTeam = enemy.team;
              const killerTeam = er.casterTeam;
              er.drownedTotal++;
              if (wasGeneral && killerTeam && killerTeam !== enemyTeam) {
                awardEnemyGeneralManaToKiller(enemy, killerTeam);
              } else if (wasGeneral) {
                context.onNotice(
                  `${getTeamLabel(enemyTeam)} was sunk into the water by Erode and drowned!`,
                  { involvesPlayer: killerTeam === 1 },
                );
              }
              enemy.alive = false;
              if (selectedEnemyId === enemy.id) selectedEnemyId = null;
              if (hoveredEnemyId === enemy.id) hoveredEnemyId = null;
              disposeEnemyEntity(enemy);
              enemies.delete(enemy.id);
              if (wasGeneral) {
                if (enemyTeam === 4) {
                  triggerTeam4GeneralReincarnation();
                } else if (enemyTeam === 3) {
                  triggerTeam3GeneralReincarnation();
                } else {
                  triggerEnemyGeneralReincarnation();
                }
              }
            } else if (!enemy.airborne.active) {
              enemy.root.position.y = s.y;
            }
          }

          // Drown player's Water Shaman if Erode sinks the ground beneath her into water
          if (status === 'alive' && !garrisonedTowerId) {
            const dGen = Math.hypot(
              generalRoot.position.x - er.center.x,
              generalRoot.position.z - er.center.z,
            );
            if (dGen <= er.radius + 1.0) {
              const sGen = terrain.sampleHeight(
                generalRoot.position.x,
                generalRoot.position.z,
              );
              if (!sGen || sGen.word <= seaWord + 8) {
                if (
                  !generalAirborne.active ||
                  generalAirborne.worldY <= wY + 0.15
                ) {
                  spawnWaterSplash(
                    generalRoot.position.x,
                    wY,
                    generalRoot.position.z,
                  );
                  context.onPlayWaterSplash?.({
                    x: generalRoot.position.x,
                    z: generalRoot.position.z,
                  });
                  handleGeneralKilled(
                    context,
                    'The Water Shaman was sunk into the water by Erode and drowned!',
                  );
                }
              } else if (!generalAirborne.active) {
                generalRoot.position.y = sGen.y;
              }
            }
          }

          // Drown player Knights if low land beneath them submerges underwater
          for (const k of context.outdoorKnights) {
            const d = Math.hypot(
              k.position.x - er.center.x,
              k.position.z - er.center.z,
            );
            if (d > er.radius + 1.0) continue;
            const s = terrain.sampleHeight(k.position.x, k.position.z);
            if (!s || s.word <= seaWord + 8) {
              spawnWaterSplash(k.position.x, wY, k.position.z);
              context.onPlayWaterSplash?.({
                x: k.position.x,
                z: k.position.z,
              });
              context.onDamageKnight(k.id, 99999);
            }
          }

          // Drown Wildmen if their ground sinks below sea level
          for (const w of Array.from(wildmen.values())) {
            if (w.hp <= 0) continue;
            const d = Math.hypot(
              w.root.position.x - er.center.x,
              w.root.position.z - er.center.z,
            );
            if (d > er.radius + 1.0) continue;
            const s = terrain.sampleHeight(w.root.position.x, w.root.position.z);
            if (!s || s.word <= seaWord + 8) {
              spawnWaterSplash(w.root.position.x, wY, w.root.position.z);
              damageWildman(w.id, 99999);
            } else if (!w.airborne.active) {
              w.root.position.y = s.y;
            }
          }

          // Gradual structural erosion on the Armageddon Fire Giant Temple over 5 seconds
          if (
            armageddonConfig &&
            !elderTempleDestroyed &&
            Math.hypot(
              er.center.x - elderTempleWorldPos.x,
              er.center.z - elderTempleWorldPos.z,
            ) <= er.radius + 3.5
          ) {
            damageElderTemple(er.comboMult > 1.05 ? 3.5 : 2.4);
          }
        }
      }

      if (er.age >= er.duration) {
        if (er.drownedTotal > 0) {
          counterSculptCount += er.drownedTotal;
          context.onNotice(
            `ERODE SUBMERGED! Sinking terrain drowned ${er.drownedTotal} hostile unit${er.drownedTotal > 1 ? 's' : ''}!`,
          );
        }
        disposeSimpleHazardGroup(er.group);
        activeErodeHazards.splice(i, 1);
      }
    }

    // Prune expired recent Earthquake zones used for Earthquake + Erode combo detection
    for (let i = recentEarthquakeZones.length - 1; i >= 0; i--) {
      if (matchElapsed > recentEarthquakeZones[i].expiresAt) {
        recentEarthquakeZones.splice(i, 1);
      }
    }

    // Update active Volcano eruptions (Phase 1: Hill + fireballs; Phase 2: Molten lava flowing out ~4 planes burning land & huts!)
    for (let i = activeVolcanoHazards.length - 1; i >= 0; i--) {
      const vol = activeVolcanoHazards[i];
      vol.age += dt;
      const pulse = 0.92 + 0.14 * Math.sin(elapsed * 9.0);
      vol.lavaMesh.scale.setScalar(pulse);
      vol.smokeMeshes.forEach((sm, idx) => {
        const cycle = (elapsed * 1.4 + idx * 0.37) % 1;
        sm.position.y = 0.8 + cycle * 9.5;
        sm.position.x = Math.sin(elapsed * 2 + idx) * (0.4 + cycle * 1.4);
        sm.position.z = Math.cos(elapsed * 1.8 + idx) * (0.4 + cycle * 1.4);
        sm.scale.setScalar(0.65 + cycle * 1.4);
        (sm.material as THREE.MeshBasicMaterial).opacity =
          (1 - cycle) * (idx < 2 ? 0.65 : 0.42);
      });

      // Phase 1 (0..6.2s): Shoot arcing fireballs out of the volcanic hill summit!
      if (vol.age >= vol.nextBombAt && vol.age < 6.2) {
        vol.nextBombAt = vol.age + 0.36;
        const ang = Math.random() * Math.PI * 2;
        const dist = 3.5 + Math.random() * (vol.maxLavaFlowRadius * 0.92);
        const bombOrigin = new THREE.Vector3(
          vol.center.x,
          vol.center.y + 1.3,
          vol.center.z,
        );
        spawnFallingMeteor(
          vol.center.x + Math.cos(ang) * dist,
          vol.center.z + Math.sin(ang) * dist,
          bombOrigin,
          true,
          vol.casterTeam,
          vol.hooks,
        );
      }

      // Phase 2 (2.0..9.5s): Molten lava pours out ~4 planes all the way around, burning land unusable & destroying/burning huts!
      if (vol.age >= 2.0) {
        const flowT = Math.min(1, (vol.age - 2.0) / 3.8);
        const currentFlowRadius = THREE.MathUtils.lerp(
          3.2,
          vol.maxLavaFlowRadius,
          flowT,
        );
        vol.lavaFlowRing.scale.setScalar(currentFlowRadius);
        const fadeOut = vol.age > vol.duration - 1.5 ? Math.max(0, (vol.duration - vol.age) / 1.5) : 1;
        (vol.lavaFlowRing.material as THREE.MeshBasicMaterial).opacity =
          0.62 * fadeOut * (0.85 + 0.15 * Math.sin(elapsed * 8));

        if (!vol.lavaFlowStarted) {
          vol.lavaFlowStarted = true;
          vol.hooks.onVolcanoLavaFlow?.(
            vol.center.x,
            vol.center.z,
            vol.maxLavaFlowRadius,
            45.0,
          );
          vol.hooks.onBlastArea?.(
            vol.center.x,
            vol.center.z,
            vol.maxLavaFlowRadius,
          );
        }

        vol.lavaDamageTick += dt;
        if (vol.lavaDamageTick >= 0.45) {
          vol.lavaDamageTick = 0;
          // Lava destroys & burns huts all around the 4 planes
          vol.hooks.onDamageBuildingsInRadius?.(
            vol.center.x,
            vol.center.z,
            currentFlowRadius,
            4,
            true,
          );
          // Player General hitting Volcano lava: run around avoiding the lava (player can still cast Blast to leap out!)
          if (status === 'alive' && !generalAirborne.active) {
            const gDist = Math.hypot(
              generalRoot.position.x - vol.center.x,
              generalRoot.position.z - vol.center.z,
            );
            if (gDist <= currentFlowRadius) {
              hp = Math.max(1.2, hp - 1.25);
              generalCombatHpTimer = 2.4;
              if (generalLavaScreamCooldown <= 0) {
                generalLavaScreamCooldown = 1.8;
                context.onPlayGeneralScream?.();
              }
              const safe = findSafeFleePoint(
                generalRoot.position,
                vol.center.x,
                vol.center.z,
                Math.max(vol.maxLavaFlowRadius + 5.5, currentFlowRadius + 6.5),
              );
              if (safe) {
                commandMoveTo(safe, false);
              }
            }
          }
          for (const k of context.outdoorKnights) {
            const kd = Math.hypot(
              k.position.x - vol.center.x,
              k.position.z - vol.center.z,
            );
            if (kd <= currentFlowRadius) {
              context.onDamageKnight(k.id, 4.5);
            }
          }
          for (const e of Array.from(enemies.values())) {
            if (!e.alive || e.airborne.active) continue;
            const d = Math.hypot(
              e.root.position.x - vol.center.x,
              e.root.position.z - vol.center.z,
            );
            if (d <= currentFlowRadius) {
              if (e.isGeneral) {
                e.hp = Math.max(1.2, e.hp - 1.25);
                const safe = findSafeFleePoint(
                  e.root.position,
                  vol.center.x,
                  vol.center.z,
                  Math.max(vol.maxLavaFlowRadius + 6.0, currentFlowRadius + 7.0),
                );
                if (safe) {
                  e.patrolTarget.copy(safe);
                  e.aiWaypoints = [safe];
                  e.waitTimer = 0;
                }
                if (e.blastCooldown <= 0) {
                  e.blastCooldown = 3.2;
                  const escDx = e.root.position.x - vol.center.x;
                  const escDz = e.root.position.z - vol.center.z;
                  const escLen = Math.hypot(escDx, escDz) || 1;
                  launchAirborne(
                    e.airborne,
                    e.root.position.y,
                    escDx / escLen,
                    escDz / escLen,
                    11.0,
                    9.5,
                    0,
                    false,
                  );
                  spawnSpellVfx('blast', e.root.position, undefined, 'enemy');
                  context.onPlayEnemyBlast?.(e.root.position);
                }
              } else {
                damageEnemy(e.id, 4.5, vol.casterTeam);
              }
            }
          }
          for (const w of Array.from(wildmen.values())) {
            const d = Math.hypot(
              w.root.position.x - vol.center.x,
              w.root.position.z - vol.center.z,
            );
            if (d <= currentFlowRadius) {
              damageWildman(w.id, 999);
            }
          }
        }
      }

      if (vol.age >= vol.duration) {
        disposeSimpleHazardGroup(vol.group);
        activeVolcanoHazards.splice(i, 1);
      }
    }

    // Update falling Firestorm meteors & arcing Volcano lava bombs
    for (let i = activeMeteorDrops.length - 1; i >= 0; i--) {
      const m = activeMeteorDrops[i];
      m.age += dt;
      const t = Math.min(1, m.age / m.flightTime);
      const px = THREE.MathUtils.lerp(m.startPos.x, m.targetPos.x, t);
      const pz = THREE.MathUtils.lerp(m.startPos.z, m.targetPos.z, t);
      const arcBoost = m.isVolcanoBomb ? Math.sin(t * Math.PI) * 11.5 : 0;
      const py = THREE.MathUtils.lerp(m.startPos.y, m.targetPos.y, t) + arcBoost;
      m.group.position.set(px, py, pz);

      // Align the 3D fireball's blazing nose (+Z) along the live flight tangent
      const vx = m.targetPos.x - m.startPos.x;
      const vz = m.targetPos.z - m.startPos.z;
      const vy =
        m.targetPos.y -
        m.startPos.y +
        (m.isVolcanoBomb ? Math.cos(t * Math.PI) * Math.PI * 11.5 : 0);
      if (vx * vx + vy * vy + vz * vz > 0.0001) {
        m.group.lookAt(px + vx, py + vy, pz + vz);
      }
      animateFireball3DModel(m.visual, elapsed);

      if (t >= 1) {
        const isWaterMeteor = isTeamWaterShaman(m.casterTeam);
        spawnSpellVfx(
          'blast',
          m.targetPos,
          undefined,
          m.casterTeam === 1 ? 'player' : 'enemy',
          undefined,
          'horizontal',
          isWaterMeteor,
        );
        if (isWaterMeteor) {
          spawnWaterSplash(m.targetPos.x, m.targetPos.y, m.targetPos.z);
        }
        m.hooks.onFirestormCrater?.(m.targetPos.x, m.targetPos.z, 2.2);
        // Authentic Populous: Firestorm & Volcano meteors burn trees & indiscriminately destroy buildings/units!
        m.hooks.onBlastArea?.(
          m.targetPos.x,
          m.targetPos.z,
          m.isVolcanoBomb ? 3.2 : 2.8,
        );
        spawnFirestormBurnZone(
          m.targetPos.x,
          m.targetPos.z,
          m.isVolcanoBomb ? 4.2 : 3.9,
          15.0,
          m.casterTeam,
        );
        m.hooks.onDamageBuildingsInRadius?.(
          m.targetPos.x,
          m.targetPos.z,
          m.radius,
          m.isVolcanoBomb ? 4 : 2,
          true,
          undefined,
        );
        handleFirestormImpact(m.targetPos.x, m.targetPos.z, m.radius, m.radius + 3.5);
        // Indiscriminate meteor impact on Player General & outdoor Knights
        if (status === 'alive' && !generalAirborne.active && garrisonedBuildingKind !== 'hut') {
          const gdx = generalRoot.position.x - m.targetPos.x;
          const gdz = generalRoot.position.z - m.targetPos.z;
          if (Math.hypot(gdx, gdz) <= m.radius + 1.2) {
            hp = Math.max(0, hp - 2.5);
            generalCombatHpTimer = 2.4;
            if (hp <= 0) {
              handleGeneralKilled(
                context,
                m.isVolcanoBomb
                  ? 'The Water Shaman was struck down by volcanic fire!'
                  : 'The Water Shaman was struck down by a Firestorm meteor!',
              );
            } else {
              waypoints = [];
              launchAirborne(
                generalAirborne,
                generalRoot.position.y,
                gdx || 1,
                gdz || 0,
                10.5,
                9.5,
                5.5,
                true,
              );
            }
          }
        }
        for (const k of context.outdoorKnights) {
          if (
            Math.hypot(
              k.position.x - m.targetPos.x,
              k.position.z - m.targetPos.z,
            ) <=
            m.radius + 1.2
          ) {
            context.onDamageKnight(k.id, 999);
          }
        }
        for (const e of Array.from(enemies.values())) {
          if (!e.alive) continue;
          const dx = e.root.position.x - m.targetPos.x;
          const dz = e.root.position.z - m.targetPos.z;
          const d = Math.hypot(dx, dz);
          if (d <= m.radius + 1.5) {
            if (!e.isGeneral) {
              damageEnemy(e.id, 999, m.casterTeam);
            } else {
              launchEnemyAirborne(
                e,
                dx || 1,
                dz || 0,
                10.5,
                9.5,
                5.5,
                true,
              );
              damageEnemy(e.id, 2.5, m.casterTeam);
            }
          }
        }
        for (const w of Array.from(wildmen.values())) {
          if (
            Math.hypot(
              w.root.position.x - m.targetPos.x,
              w.root.position.z - m.targetPos.z,
            ) <=
            m.radius + 1.2
          ) {
            damageWildman(w.id, 999);
          }
        }
        disposeSimpleHazardGroup(m.group);
        activeMeteorDrops.splice(i, 1);
      }
    }

    // Update 15-second Firestorm burning-ground zones (damages any unit standing on it, like Earthquake)
    for (let i = activeFirestormBurnZones.length - 1; i >= 0; i--) {
      const bz = activeFirestormBurnZones[i];
      bz.age += dt;
      const t = Math.min(1, bz.age / bz.duration);
      const fade = t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

      for (const em of bz.embers) {
        const activeT = bz.age - em.revealAt;
        if (activeT <= 0 || fade <= 0.02) {
          em.mesh.visible = false;
          continue;
        }
        em.mesh.visible = true;
        const cycle = (activeT * em.speed + em.phase * 0.23) % 1.0;
        const swayX = Math.sin(elapsed * 4.2 + em.phase) * 0.28;
        const swayZ = Math.cos(elapsed * 3.6 + em.phase) * 0.28;
        em.mesh.position.set(
          em.wx + swayX,
          em.baseY + 0.1 + cycle * em.riseMax,
          em.wz + swayZ,
        );
        em.mesh.rotation.y += dt * 4.2;
        const emScale = Math.sin(cycle * Math.PI) * (0.72 + 0.3 * fade);
        em.mesh.scale.setScalar(Math.max(0.05, emScale));
        (em.mesh.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(cycle * Math.PI) * 0.78 * fade;
      }

      if (bz.age >= 0.05 && bz.age < bz.duration - 0.15) {
        const followerBurnDamage = 16.0 * dt;
        const generalBurnDamage = 2.4 * dt;
        const burnRadius = bz.radius;

        if (status === 'alive' && !generalAirborne.active) {
          const gDist = Math.hypot(
            generalRoot.position.x - bz.center.x,
            generalRoot.position.z - bz.center.z,
          );
          if (gDist <= burnRadius) {
            hp = Math.max(1.2, hp - generalBurnDamage);
            generalCombatHpTimer = 2.4;
            if (generalLavaScreamCooldown <= 0) {
              generalLavaScreamCooldown = 1.8;
              context.onPlayGeneralScream?.(generalRoot.position);
            }
            if (generalLavaFleeCooldown <= 0) {
              generalLavaFleeCooldown = 0.45;
              const safe = findSafeFleePoint(
                generalRoot.position,
                bz.center.x,
                bz.center.z,
                Math.max(burnRadius + 5.5, 10.5),
              );
              if (safe) {
                commandMoveTo(safe, false);
              }
            }
          }
        }

        for (const k of context.outdoorKnights) {
          if (
            Math.hypot(k.position.x - bz.center.x, k.position.z - bz.center.z) <=
            burnRadius
          ) {
            context.onDamageKnight(k.id, followerBurnDamage);
          }
        }

        for (const enemy of Array.from(enemies.values())) {
          if (!enemy.alive || enemy.airborne.active) continue;
          const dist = Math.hypot(
            enemy.root.position.x - bz.center.x,
            enemy.root.position.z - bz.center.z,
          );
          if (dist <= burnRadius) {
            if (enemy.isGeneral) {
              enemy.hp = Math.max(1.2, enemy.hp - generalBurnDamage);
              const safe = findSafeFleePoint(
                enemy.root.position,
                bz.center.x,
                bz.center.z,
                Math.max(burnRadius + 6.0, 11.5),
              );
              if (safe) {
                enemy.patrolTarget.copy(safe);
                enemy.aiWaypoints = [safe];
                enemy.waitTimer = 0;
              }
            } else {
              damageEnemy(enemy.id, followerBurnDamage, bz.casterTeam);
              const safe = findSafeFleePoint(
                enemy.root.position,
                bz.center.x,
                bz.center.z,
                burnRadius + 4.5,
              );
              if (safe) {
                enemy.patrolTarget.copy(safe);
                enemy.aiWaypoints = [safe];
              }
            }
          }
        }

        for (const w of Array.from(wildmen.values())) {
          if (w.airborne.active) continue;
          if (
            Math.hypot(
              w.root.position.x - bz.center.x,
              w.root.position.z - bz.center.z,
            ) <= burnRadius
          ) {
            damageWildman(w.id, followerBurnDamage);
          }
        }
      }

      if (bz.age >= bz.duration) {
        disposeSimpleHazardGroup(bz.group);
        activeFirestormBurnZones.splice(i, 1);
      }
    }

    // Play General scream when attacked, blasted/launched, or caught in a close encounter
    if (status === 'alive') {
      const tookDamage = hp < prevPlayerGeneralHp && hp > 0;
      const justBlastedAirborne =
        !wasPlayerGeneralAirborne && generalAirborne.active;
      if (tookDamage || justBlastedAirborne) {
        triggerGeneralScream(true);
      } else if (
        !garrisonedTowerId &&
        generalScreamCooldown <= 0 &&
        generalCloseEncounterScreamCooldown <= 0
      ) {
        for (const enemy of enemies.values()) {
          if (!enemy.alive || areTeamsAllied(enemy.team, 1)) continue;
          const dist = Math.hypot(
            enemy.root.position.x - generalRoot.position.x,
            enemy.root.position.z - generalRoot.position.z,
          );
          if (dist <= 2.65) {
            triggerGeneralScream(true, 2.2);
            generalCloseEncounterScreamCooldown = 4.5;
            break;
          }
        }
      }
    }
  };

  const resetForMap = (
    _nextTerrain: TerrainSystem,
    nextSpawnX: number,
    nextSpawnZ: number,
    nextEnemySpawnX = 36,
    nextEnemySpawnZ = -19,
    nextGeneralPos?: { x: number; z: number } | null,
    nextEnemyGeneralPos?: { x: number; z: number } | null,
    nextTeam3SpawnX = -38,
    nextTeam3SpawnZ = 19,
    nextTeam3GeneralPos?: { x: number; z: number } | null,
    nextTeam4SpawnX = -38,
    nextTeam4SpawnZ = -19,
    nextTeam4GeneralPos?: { x: number; z: number } | null,
    nextCustomWildmen?: Array<{ x: number; z: number }> | null,
    nextExtraTeams?: ExtraTeamsMap,
    nextSuppressDefaultWildmen = false,
    nextDisableRivalBaseBuilding = false,
    nextAiProfiles?: Partial<Record<AllTeamId, AiScriptProfile>> | null,
  ) => {
    for (const fb of activeFireballs) disposeFireball(fb);
    activeFireballs.length = 0;
    for (const st of activeLightningStrikes) disposeLightningStrike(st);
    activeLightningStrikes.length = 0;
    activeLightningGridArcs.length = 0;
    for (const hz of activeEarthquakeHazards) disposeEarthquakeHazard(hz);
    activeEarthquakeHazards.length = 0;
    clearExtendedSpellHazards();
    for (const ft of floatingTexts) {
      worldGroup.remove(ft.sprite);
      ft.tex.dispose();
      (ft.sprite.material as THREE.Material).dispose();
    }
    floatingTexts.length = 0;
    matchElapsed = 0;
    for (const tid of ALL_RIVAL_TEAMS) {
      aiTeamNextBuildAt[tid] = 0;
      aiTeamNextTrainAt[tid] = 16 + tid * 2;
      aiTeamRaidCounts[tid] = 0;
      pendingReincarnateBonusMana[tid] = 0;
      lastTeamTotalPop[tid] = tid <= 4 ? RIVAL_STARTING_KNIGHTS : 0;
    }
    for (const key of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
      delete aiScriptProfiles[key];
    }
    if (nextAiProfiles) {
      Object.assign(aiScriptProfiles, nextAiProfiles);
    }
    gameOver = false;
    gameOutcome = 'playing';
    eliminatedTeam = null;
    team2HadUnits = false;
    rivalTribeStolenMana = 0;
    activeSpell = null;
    pendingSpellOrder = null;
    pendingEnterTower = null;
    garrisonedTowerId = null;
    garrisonedBuildingKind = null;
    setPlayerGeneralVisualVisible(true);
    generalShadow.visible = true;
    pendingSpellRing.visible = false;
    setSpellAuraVisible(false);
    spellCursorGroup.visible = false;
    selected = true;
    resetSpellCharges();
    mapSuppressesDefaultWildmen = nextSuppressDefaultWildmen;
    mapDisablesRivalBaseBuilding = nextDisableRivalBaseBuilding;
    placeGeneralAtSpawn(nextSpawnX, nextSpawnZ, false, nextGeneralPos);
    enemySpawnPoint.set(nextEnemySpawnX, 0, nextEnemySpawnZ);
    team3SpawnPoint.set(nextTeam3SpawnX, 0, nextTeam3SpawnZ);
    team4SpawnPoint.set(nextTeam4SpawnX, 0, nextTeam4SpawnZ);
    populateWorldNpcs(
      nextEnemyGeneralPos,
      nextTeam3GeneralPos,
      nextTeam4GeneralPos,
      nextCustomWildmen,
      nextExtraTeams,
    );
  };

  const getSnapshot = (): GeneralSnapshot => {
    const chargingIds = status === 'alive' ? getChargingSpellIds() : [];
    const activeExtraTeams = EXTRA_RIVAL_TEAMS.filter(
      (tid) => extraReincarnateBeams[tid].active,
    );
    return {
      status,
      hp: Math.ceil(hp),
      maxHp: GENERAL_MAX_HP,
      strength: GENERAL_STRENGTH,
      weakScale: GENERAL_WEAK_SCALE,
      selected,
      moving: waypoints.length > 0,
      airborne: generalAirborne.active,
      fallDamageCancelled: generalAirborne.fallDamageCancelled,
      inGuardTower:
        garrisonedTowerId !== null && garrisonedBuildingKind === 'guard_tower',
      inHut: garrisonedTowerId !== null && garrisonedBuildingKind === 'hut',
      garrisonedTowerId,
      spellRangeBonus:
        garrisonedTowerId !== null && garrisonedBuildingKind === 'guard_tower'
          ? GENERAL_TOWER_RANGE_DISPLAY_BONUS
          : 0,
      activeSpell,
      earthquakeOrientation,
      chargingSpell: chargingIds[0] ?? null,
      chargingSpellIds: chargingIds,
      spellChargingEnabled: { ...spellChargingEnabled },
      spellCharges: { ...spellCharges },
      spellChargeMana: { ...spellChargeMana },
      spellChargeProgress: {
        convert:
          spellCharges.convert >= SPELL_BY_ID.convert.maxCharges
            ? 1
            : spellChargeMana.convert / SPELL_BY_ID.convert.manaCost,
        blast:
          spellCharges.blast >= SPELL_BY_ID.blast.maxCharges
            ? 1
            : spellChargeMana.blast / SPELL_BY_ID.blast.manaCost,
        ghost_army:
          spellCharges.ghost_army >= SPELL_BY_ID.ghost_army.maxCharges
            ? 1
            : spellChargeMana.ghost_army / SPELL_BY_ID.ghost_army.manaCost,
        swarm:
          spellCharges.swarm >= SPELL_BY_ID.swarm.maxCharges
            ? 1
            : spellChargeMana.swarm / SPELL_BY_ID.swarm.manaCost,
        landbridge:
          spellCharges.landbridge >= SPELL_BY_ID.landbridge.maxCharges
            ? 1
            : spellChargeMana.landbridge / SPELL_BY_ID.landbridge.manaCost,
        lightning:
          spellCharges.lightning >= SPELL_BY_ID.lightning.maxCharges
            ? 1
            : spellChargeMana.lightning / SPELL_BY_ID.lightning.manaCost,
        tornado:
          spellCharges.tornado >= SPELL_BY_ID.tornado.maxCharges
            ? 1
            : spellChargeMana.tornado / SPELL_BY_ID.tornado.manaCost,
        flatten:
          spellCharges.flatten >= SPELL_BY_ID.flatten.maxCharges
            ? 1
            : spellChargeMana.flatten / SPELL_BY_ID.flatten.manaCost,
        erode:
          spellCharges.erode >= SPELL_BY_ID.erode.maxCharges
            ? 1
            : spellChargeMana.erode / SPELL_BY_ID.erode.manaCost,
        earthquake:
          spellCharges.earthquake >= SPELL_BY_ID.earthquake.maxCharges
            ? 1
            : spellChargeMana.earthquake / SPELL_BY_ID.earthquake.manaCost,
        firestorm:
          spellCharges.firestorm >= SPELL_BY_ID.firestorm.maxCharges
            ? 1
            : spellChargeMana.firestorm / SPELL_BY_ID.firestorm.manaCost,
        volcano:
          spellCharges.volcano >= SPELL_BY_ID.volcano.maxCharges
            ? 1
            : spellChargeMana.volcano / SPELL_BY_ID.volcano.manaCost,
      },
      spellChargeRatesPerMinute: { ...lastSpellChargeRatesPerMinute },
      spellCooldowns: { ...spellCooldowns },
      manaPerMinute: lastManaPerMinute,
      generalManaPerMinute: lastGeneralManaPerMinute,
      followerManaPerMinute: lastFollowerManaPerMinute,
      manaUsedPerMinute: lastManaUsedPerMinute,
      spellManaUsedPerMinute: lastSpellManaUsedPerMinute,
      trainingManaUsedPerMinute: lastTrainingManaUsedPerMinute,
      manaStrainRatio: lastManaStrainRatio,
      spellManaSharePct: lastSpellManaSharePct,
      trainingManaSharePct: lastTrainingManaSharePct,
      manaWasted: lastManaWasted,
      reincarnateRemaining: Math.max(0, reincarnateTimer),
      reincarnateDuration: GENERAL_REINCARNATION_SECONDS,
      gx,
      gz,
      word,
      zoneLabel,
      generalName: playerGeneralMeta.name,
      portraitDataUrl: generalAtlas.portraitUrl,
      spriteVariant: playerGeneralVariant,
      animState: lastGeneralAnimState,
      animDir: lastGeneralAnimDir,
      animFlipX: lastGeneralAnimFlipX,
      rivalTribeStolenMana,
      wildmenCount: wildmen.size,
      enemiesCount: enemies.size,
      team2GeneralStatus: getTeam2GeneralStatus(),
      team2FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeam2Followers(), lastTeamTotalPop[2]),
      ),
      team3GeneralStatus: getTeamGeneralStatus(3),
      team3FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeamFollowers(3), lastTeamTotalPop[3]),
      ),
      team4GeneralStatus: getTeamGeneralStatus(4),
      team4FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeamFollowers(4), lastTeamTotalPop[4]),
      ),
      team5GeneralStatus: getTeamGeneralStatus(5),
      team5FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeamFollowers(5), lastTeamTotalPop[5]),
      ),
      team6GeneralStatus: getTeamGeneralStatus(6),
      team6FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeamFollowers(6), lastTeamTotalPop[6]),
      ),
      team7GeneralStatus: getTeamGeneralStatus(7),
      team7FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeamFollowers(7), lastTeamTotalPop[7]),
      ),
      team8GeneralStatus: getTeamGeneralStatus(8),
      team8FollowersCount: Math.min(
        MAX_TRIBE_POPULATION,
        Math.max(countLiveTeamFollowers(8), lastTeamTotalPop[8]),
      ),
      activeExtraTeams,
      allyTeams: { ...allyTeams },
      lockedAllyTeams: { ...startingAllyTeams },
      parryActive: parryActiveTimer > 0,
      parryCooldown: Math.max(0, parryCooldownTimer),
      parryCooldownDuration: PARRY_COOLDOWN_SECONDS,
      parriesCount,
      counterSculptCount,
      armageddon: armageddonConfig
        ? (() => {
            let fireGiantHp = 0;
            let fireGiantMaxHp = Math.round(
              ARMAGEDDON_FIRE_GIANT_BASE_HP +
                Math.max(0, armageddonConfig.squadSize - 1) * 28,
            );
            let fireGiantAlive = false;
            for (const e of enemies.values()) {
              if (e.alive && e.isGeneral && e.team === 2) {
                fireGiantHp = Math.ceil(e.hp);
                fireGiantMaxHp = Math.ceil(e.maxHp);
                fireGiantAlive = true;
                break;
              }
            }
            return {
              active: true,
              dateKey: armageddonConfig.dateKey,
              seedCode: armageddonConfig.seedCode,
              elapsedSeconds: armageddonElapsed,
              remainingSeconds: Math.max(
                0,
                armageddonConfig.durationSeconds - armageddonElapsed,
              ),
              durationSeconds: armageddonConfig.durationSeconds,
              waveNumber: armageddonWaveNumber,
              nextWaveInSeconds: Math.max(
                0,
                armageddonNextWaveAt - armageddonElapsed,
              ),
              fireGiantHp,
              fireGiantMaxHp,
              fireGiantAlive,
              templeHp: Math.max(0, Math.ceil(elderTempleHp)),
              templeMaxHp: elderTempleMaxHp,
              templeDestroyed: elderTempleDestroyed,
              templePos: {
                x: elderTempleWorldPos.x,
                z: elderTempleWorldPos.z,
              },
              squadSize: armageddonConfig.squadSize,
              clearTimeMs: armageddonClearTimeMs,
            };
          })()
        : null,
      gameOver,
      gameOutcome,
      eliminatedTeam,
    };
  };

  const dispose = () => {
    clearNpcEntities();
    for (const fb of activeFireballs) disposeFireball(fb);
    activeFireballs.length = 0;
    for (const st of activeLightningStrikes) disposeLightningStrike(st);
    activeLightningStrikes.length = 0;
    activeLightningGridArcs.length = 0;
    for (const hz of activeEarthquakeHazards) disposeEarthquakeHazard(hz);
    activeEarthquakeHazards.length = 0;
    clearExtendedSpellHazards();
    for (const ft of floatingTexts) {
      worldGroup.remove(ft.sprite);
      ft.tex.dispose();
      (ft.sprite.material as THREE.Material).dispose();
    }
    floatingTexts.length = 0;
    for (const fx of activeVfx) {
      worldGroup.remove(fx.group);
      fx.group.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          (node.material as THREE.Material).dispose();
        } else if (node instanceof THREE.Sprite) {
          (node.material as THREE.Material).dispose();
        }
      });
    }
    activeVfx.length = 0;

    generalAtlas.dispose();
    generalSpriteMat.dispose();
    // cleanup complete
    for (const tid of ALL_RIVAL_TEAMS) {
      rivalGeneralAtlases[tid].dispose();
      rivalGeneralSpriteMats[tid].dispose();
      rivalKnightAtlases[tid].dispose();
      rivalKnightSpriteMats[tid].dispose();
      aiSpecialistAtlases[tid].warrior.dispose();
      aiSpecialistAtlases[tid].firewarrior.dispose();
      aiSpecialistMats[tid].warrior.dispose();
      aiSpecialistMats[tid].firewarrior.dispose();
    }
    wildmanAtlas.dispose();
    wildmanSpriteMat.dispose();
    for (const tid of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
      teamGlowTextures[tid].dispose();
    }
    generalSelectGlowMat.dispose();
    shadowTex.dispose();
    convertSpriteTex.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    shieldGeo.dispose();
    shieldMat.dispose();
    shieldRimGeo.dispose();
    shieldRimMat.dispose();
    generalHitMesh.geometry.dispose();
    (generalHitMesh.material as THREE.Material).dispose();
    selectRingGeo.dispose();
    selectRingMat.dispose();
    selectPulseGeo.dispose();
    selectPulseMat.dispose();
    hoverRingGeo.dispose();
    hoverRingMat.dispose();
    generalHpBg.geometry.dispose();
    (generalHpBg.material as THREE.Material).dispose();
    generalHpFill.geometry.dispose();
    generalHpFillMat.dispose();
    auraDiscGeo.dispose();
    auraDiscMat.dispose();
    auraOuterGeo.dispose();
    auraOuterMat.dispose();
    auraInnerGeo.dispose();
    auraInnerMat.dispose();
    auraMoteGeo.dispose();
    auraMoteMat.dispose();
    auraSmokeGeo.dispose();
    auraSmokeTexture.dispose();
    auraSmokeMat.dispose();
    cursorRingGeo.dispose();
    cursorRingMat.dispose();
    eqCursorBarGeo.dispose();
    eqCursorBarMat.dispose();
    eqCursorIconTex.dispose();
    eqCursorIconMat.dispose();
    pendingSpellRingGeo.dispose();
    pendingSpellRingMat.dispose();
    beamCyl.geometry.dispose();
    beamMat.dispose();
    beamCore.geometry.dispose();
    beamCoreMat.dispose();
    enemyBeamCyl.geometry.dispose();
    enemyBeamMat.dispose();
    enemyBeamCore.geometry.dispose();
    enemyBeamCoreMat.dispose();
    team3BeamCyl.geometry.dispose();
    team3BeamMat.dispose();
    team3BeamCore.geometry.dispose();
    team3BeamCoreMat.dispose();
    team4BeamCyl.geometry.dispose();
    team4BeamMat.dispose();
    team4BeamCore.geometry.dispose();
    team4BeamCoreMat.dispose();
    for (const tid of EXTRA_RIVAL_TEAMS) {
      const slot = extraReincarnateBeams[tid];
      slot.cyl.geometry.dispose();
      slot.mat.dispose();
      slot.core.geometry.dispose();
      slot.coreMat.dispose();
    }
    eqFissureCrustTex.dispose();
    eqFissureLavaTex.dispose();
    eqFissureWaterCrustTex.dispose();
    eqFissureWaterTex.dispose();
    parrySphereMesh.geometry.dispose();
    parrySphereMat.dispose();
    parryRingMesh.geometry.dispose();
    parryRingMat.dispose();
    elderTempleGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        if (Array.isArray(node.material)) {
          node.material.forEach((m) => m.dispose());
        } else {
          (node.material as THREE.Material).dispose();
        }
      }
    });
    scene.remove(worldGroup);
  };

  return {
    portraitDataUrl: generalAtlas.portraitUrl,
    getClickableTargets: () =>
      status === 'alive' ? [generalSprite, generalHitMesh] : [],
    getEnemyClickableTargets: () => {
      const out: THREE.Object3D[] = [];
      for (const e of enemies.values()) {
        if (e.alive) out.push(e.sprite, e.hitMesh);
      }
      return out;
    },
    getWildmanClickableTargets: () => {
      const out: THREE.Object3D[] = [];
      for (const w of wildmen.values()) {
        out.push(w.sprite, w.hitMesh);
      }
      return out;
    },
    getEnemyByObject: (obj) => {
      if (obj.userData?.kind !== 'enemy') return null;
      const e = enemies.get(obj.userData.id as string);
      if (!e || !e.alive) return null;
      return {
        id: e.id,
        team: e.team,
        position: e.root.position,
        hp: e.hp,
        maxHp: e.maxHp,
        alive: e.alive,
        isGeneral: e.isGeneral,
      };
    },
    getWildmanByObject: (obj) => {
      if (obj.userData?.kind !== 'wildman') return null;
      const w = wildmen.get(obj.userData.id as string);
      if (!w) return null;
      return {
        id: w.id,
        teamName: WILDMAN_TEAM_NAME,
        position: w.root.position,
      };
    },
    isGeneralObject: (obj) => obj.userData?.kind === 'general',
    isSelected: () => selected && status === 'alive',
    setSelected: (next) => {
      selected = next && status === 'alive';
      if (selected) {
        selectedEnemyId = null;
      } else {
        activeSpell = null;
        auraGroup.visible = false;
        spellCursorGroup.visible = false;
      }
    },
    setHovered: (next) => {
      hovered = next;
    },
    setSelectedEnemy: (enemyId) => {
      selectedEnemyId =
        enemyId && enemies.has(enemyId) && enemies.get(enemyId)!.alive
          ? enemyId
          : null;
      if (selectedEnemyId) {
        selected = false;
        activeSpell = null;
        auraGroup.visible = false;
        spellCursorGroup.visible = false;
      }
    },
    setHoveredEnemy: (enemyId) => {
      hoveredEnemyId =
        enemyId && enemies.has(enemyId) && enemies.get(enemyId)!.alive
          ? enemyId
          : null;
    },
    getSelectedEnemyId: () => selectedEnemyId,
    getPosition: () => generalRoot.position,
    getStatus: () => status,
    isGameOver: () => gameOver,
    selectSpell,
    toggleEarthquakeOrientation,
    getEarthquakeOrientation: () => earthquakeOrientation,
    toggleSpellCharging,
    grantSpellCharge,
    revokeSpellCharge,
    unlockSpellCharging,
    getChargingSpellIds,
    getActiveSpell: () => activeSpell,
    isPointInSpellRange,
    updateSpellCursor,
    commandMoveTo,
    queueCirclePatrolArea,
    commandEnterGuardTower,
    exitGuardTower: (doorPosOverride?: THREE.Vector3) =>
      exitGuardTower(doorPosOverride, false),
    getGarrisonedTowerId: () => garrisonedTowerId,
    getTeamPopulations: () => ({
      2: lastTeamTotalPop[2],
      3: lastTeamTotalPop[3],
      4: lastTeamTotalPop[4],
      5: lastTeamTotalPop[5],
      6: lastTeamTotalPop[6],
      7: lastTeamTotalPop[7],
      8: lastTeamTotalPop[8],
    }),
    tryCastActiveSpellAt,
    spawnWaterSplash,
    launchFirewarriorBlast,
    pushEnemy,
    spawnEnemyKnightAt,
    getLiveEnemies: () =>
      Array.from(enemies.values())
        .filter((e) => e.alive)
        .map((e) => ({
          id: e.id,
          team: e.team,
          role: e.role,
          weakScale: e.isGeneral
            ? GENERAL_WEAK_SCALE
            : e.role === 'warrior'
              ? WARRIOR_WEAK_SCALE
              : e.role === 'firewarrior'
                ? FIREWARRIOR_WEAK_SCALE
                : ENEMY_WEAK_SCALE,
          position: e.root.position,
          hp: e.hp,
          maxHp: e.maxHp,
          alive: e.alive,
          isGeneral: e.isGeneral,
        })),
    getLiveWildmen: () =>
      Array.from(wildmen.values()).map((w) => ({
        id: w.id,
        teamName: WILDMAN_TEAM_NAME,
        position: w.root.position,
      })),
    damageEnemy,
    damageWildman,
    warnGeneralsOfIncomingFirestorm,
    handleFirestormImpact,
    spawnFirestormBurnZone,
    handleJormungandFireImpact,
    handleFireGiantSmash,
    getTeamDisplayLabel: (team: RivalTeamId) => getTeamLabel(team),
    toggleTeamAlliance,
    isTeamAllianceLocked,
    isTeamAllied,
    areTeamsAllied,
    getTeamFocusPosition,
    update,
    resetForMap,
    triggerSpellParry,
    convertWildmenAtTeam1Spawn: (onConvertWildman) =>
      convertWildmenInSpawnArea(
        1,
        spawnPoint.x,
        spawnPoint.z,
        onConvertWildman,
        undefined,
        false,
      ),
    damageElderTemple: (amount: number) => damageElderTemple(amount),
    getElderTemplePosition: () =>
      armageddonConfig && !elderTempleDestroyed
        ? elderTempleWorldPos.clone()
        : null,
    getSnapshot,
    dispose,
  };
}

