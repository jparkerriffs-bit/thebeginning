import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEffects } from '../audio';
import {
  getResolutionPreset,
  resolveEffectivePixelRatio,
  shouldEnableShadows,
} from '../graphicsQuality';
import { SPELL_BY_ID } from '../constants';
import { createRtsCameraController, RtsCameraController } from '../cameraController';
import {
  EnemyKnightAnimState,
  EnemyKnightFacingDir,
  EnemyKnightSpriteAtlas,
  EnemyKnightSpriteFrameCache,
  createEnemyKnightSpriteAtlas,
} from '../enemyKnightSprites';
import {
  ElderDragon3DModel,
  animateElderDragon3DModel,
  createElderDragon3DModel,
} from '../elderDragonModel';
import {
  GeneralAnimState,
  GeneralFacingDir,
  GeneralSpriteAtlas,
  GeneralSpriteFrameCache,
  GeneralSpriteVariant,
  createGeneralSpriteAtlas,
  loadSelectedGeneralVariant,
} from '../generalSprites';
import {
  createGeneralSpawnPointMesh,
  createSuppliedModelBuildingVisual,
} from '../huts';
import {
  KnightAnimState,
  KnightFacingDir,
  KnightSpriteAtlas,
  KnightSpriteFrameCache,
  createKnightSpriteAtlas,
} from '../knightSprites';
import { WORLD_NORTH_SHIFT } from '../levelData';
import {
  SpecialistAnimState,
  SpecialistFacingDir,
  SpecialistSpriteAtlas,
  SpecialistSpriteFrameCache,
  createSpecialistSpriteAtlas,
} from '../specialistSprites';
import {
  createContactShadowTexture,
  createTeamSelectionGlowTexture,
} from '../textures';
import { createWoodResourceSystem, WoodResourceSystem } from '../trees';
import {
  WildmanAnimState,
  WildmanFacingDir,
  WildmanSpriteAtlas,
  WildmanSpriteFrameCache,
  createWildmanSpriteAtlas,
} from '../wildmanSprites';
import {
  BLUE_BASE_POS,
  createShamansRiftTrees,
  LANE_WAYPOINTS,
  OBJECTIVE_COORDS,
  RED_BASE_POS,
  RIFT_MAP_BOUNDS,
  ShamansRiftTerrainController,
  TOWER_SITES,
} from './terrain';
import {
  CataclysmRelicType,
  RiftLane,
  RiftMinimapDot,
  RiftSpellHudItem,
  RiftSpellId,
  RiftTeam,
  ShamansRiftHudSnapshot,
} from './types';

const WAVE_INTERVAL_SEC = 30;
const FIRST_WAVE_DELAY_SEC = 3.5;
const RANGE_BONUS_PER_ELEVATION = 2.4;
const DROWN_DEPTH_THRESHOLD = 0.85;
const WATER_SUBMERGE_THRESHOLD = 0.05;

const _camRight = new THREE.Vector3();
const _camForward = new THREE.Vector3();

function computeCameraRelativeFacing(
  faceDirX: number,
  faceDirZ: number,
  camera: THREE.Camera,
): { dir: 0 | 1 | 2 | 3 | 4; flipX: boolean } {
  _camRight.setFromMatrixColumn(camera.matrixWorld, 0);
  _camRight.y = 0;
  if (_camRight.lengthSq() > 1e-6) _camRight.normalize();
  else _camRight.set(1, 0, 0);

  camera.getWorldDirection(_camForward);
  _camForward.y = 0;
  if (_camForward.lengthSq() > 1e-6) _camForward.normalize();
  else _camForward.set(0, 0, -1);

  const rightDot = faceDirX * _camRight.x + faceDirZ * _camRight.z;
  const frontDot = faceDirX * -_camForward.x + faceDirZ * -_camForward.z;
  const angle = Math.atan2(Math.abs(rightDot), frontDot);
  const dir = Math.min(
    4,
    Math.max(0, Math.floor((angle + Math.PI / 8) / (Math.PI / 4))),
  ) as 0 | 1 | 2 | 3 | 4;
  const flipX = dir > 0 && dir < 4 && rightDot < 0;
  return { dir, flipX };
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface SpellConfig {
  id: RiftSpellId;
  name: string;
  shortDesc: string;
  manaCost: number;
  cooldownSec: number;
  castRange: number;
  radius: number;
  ringColor: number;
}

const WATER_BLAST_SOAK_DURATION = 2.75;
const WATER_BLAST_SOAK_SPEED_MULT = 0.76;

// Authentic main-game spell physics & combat constants (matches src/game/general.ts & constants.ts)
const BLAST_FIREBALL_SPEED = 18.0;
const BLAST_GRAVITY = 22.0;
const BLAST_HOMING_KNOCKBACK_SPEED = 9.5;
const BLAST_HOMING_LAUNCH_VY = 10.6;
const BLAST_SPLASH_KNOCKBACK_SPEED = 10.8;
const BLAST_SPLASH_LAUNCH_VY = 10.8;
const BLAST_SPEED_BOOST_HORIZONTAL = 12.8;
const BLAST_SPEED_BOOST_VY = 8.4;
const BLAST_GENERAL_HOSTILE_VY = 11.8;

const LIGHTNING_KILL_RADIUS = 1.65;
const LIGHTNING_SPLASH_RADIUS = 4.6;
const LIGHTNING_SPLASH_KNOCKBACK_SPEED = 11.2;
const LIGHTNING_SPLASH_LAUNCH_VY = 10.6;
const LIGHTNING_BOUNCE_MIN_DIST = 4.6;
const LIGHTNING_BOUNCE_MAX_DIST = 7.4;
const LIGHTNING_MAX_BOUNCES = 2;
const LIGHTNING_BOUNCE_DELAY = 0.26;

const ERODE_DURATION_SEC = 5.0;
const ERODE_PULSE_COUNT = 8;
const ERODE_STEP_STRENGTH = 0.145;

const SPELL_CONFIGS: Record<RiftSpellId, SpellConfig> = {
  blast: {
    id: 'blast',
    name: 'Blast',
    shortDesc: 'Homing/splash knockback orb · Parry & mid-air Blast Trick',
    manaCost: 14,
    cooldownSec: 0.8,
    castRange: 34,
    radius: 5.4,
    ringColor: SPELL_BY_ID.blast.colorHex,
  },
  lightning: {
    id: 'lightning',
    name: 'Lightning',
    shortDesc: 'Telegraphed chain sky strike with up to 2 bounces',
    manaCost: 34,
    cooldownSec: 10.0,
    castRange: 42,
    radius: LIGHTNING_SPLASH_RADIUS,
    ringColor: SPELL_BY_ID.lightning.colorHex,
  },
  landbridge: {
    id: 'landbridge',
    name: 'Landbridge',
    shortDesc: 'Point-to-point earthen causeway orb across water & cliffs',
    manaCost: 22,
    cooldownSec: 2.0,
    castRange: 40,
    radius: 4.2,
    ringColor: SPELL_BY_ID.landbridge.colorHex,
  },
  erode: {
    id: 'erode',
    name: 'Erode',
    shortDesc: '5s progressive weathering & ocean-floor flood',
    manaCost: 22,
    cooldownSec: 2.0,
    castRange: 46,
    radius: 10.5,
    ringColor: SPELL_BY_ID.erode.colorHex,
  },
  cataclysm: {
    id: 'cataclysm',
    name: 'Cataclysm Relic',
    shortDesc: 'Global Volcano or Earthquake from Vault',
    manaCost: 0,
    cooldownSec: 1.5,
    castRange: 999,
    radius: 17.0,
    ringColor: SPELL_BY_ID.volcano.colorHex,
  },
};

interface HpBarHandle {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  width: number;
  setRatio: (hpRatio: number, shieldRatio?: number) => void;
}

function createHpBar(width: number, height: number, fillHex: number): HpBarHandle {
  const group = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.22, height + 0.16),
    new THREE.MeshBasicMaterial({
      color: 0x090d14,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    }),
  );
  bg.renderOrder = 20;
  group.add(bg);

  const fillMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: fillHex, depthTest: false }),
  );
  fillMesh.position.z = 0.01;
  fillMesh.renderOrder = 21;
  group.add(fillMesh);

  const shieldMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height * 0.52),
    new THREE.MeshBasicMaterial({ color: 0xfde047, depthTest: false }),
  );
  shieldMesh.position.z = 0.02;
  shieldMesh.position.y = height * 0.3;
  shieldMesh.visible = false;
  shieldMesh.renderOrder = 22;
  group.add(shieldMesh);

  return {
    group,
    fillMesh,
    shieldMesh,
    width,
    setRatio(hpRatio: number, shieldRatio = 0) {
      const clamped = Math.max(0.001, Math.min(1, hpRatio));
      fillMesh.scale.x = clamped;
      fillMesh.position.x = -width * 0.5 * (1 - clamped);
      if (shieldRatio > 0.01) {
        const sc = Math.max(0.01, Math.min(1, shieldRatio));
        shieldMesh.visible = true;
        shieldMesh.scale.x = sc;
        shieldMesh.position.x = -width * 0.5 * (1 - sc);
      } else {
        shieldMesh.visible = false;
      }
    },
  };
}

interface ShamanEntity {
  team: RiftTeam;
  x: number;
  z: number;
  y: number;
  faceDirX: number;
  faceDirZ: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  level: number;
  xp: number;
  xpToNext: number;
  alive: boolean;
  respawnSec: number;
  kills: number;
  deaths: number;
  cs: number;
  baseMoveSpeed: number;
  baseAttackRange: number;
  attackDamage: number;
  attackCooldown: number;
  castAnimTimer: number;
  isMoving: boolean;
  targetPos: { x: number; z: number } | null;
  airborne: boolean;
  vx: number;
  vy: number;
  vz: number;
  fallDamage: number;
  airborneByTeam: RiftTeam | null;
  airborneHostile: boolean;
  windBuffSec: number;
  earthBuffSec: number;
  soakedSec: number;
  earthStepCooldown: number;
  tidalWavesLeft: number;
  relic: CataclysmRelicType | null;
  cooldowns: Record<RiftSpellId, number>;
  group: THREE.Group;
  shadowMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  spriteMat: THREE.SpriteMaterial;
  spriteCache: GeneralSpriteFrameCache;
  windAura: THREE.Mesh;
  earthAura: THREE.Mesh;
  hpBar: HpBarHandle;
  aiThinkTimer: number;
}

interface MinionEntity {
  id: number;
  team: RiftTeam;
  lane: RiftLane;
  kind: 'brave' | 'firewarrior';
  x: number;
  z: number;
  y: number;
  faceDirX: number;
  faceDirZ: number;
  hp: number;
  maxHp: number;
  shield: number;
  moveSpeed: number;
  baseRange: number;
  damage: number;
  attackCooldown: number;
  attackAnimTimer: number;
  soakedSec: number;
  isMoving: boolean;
  airborne: boolean;
  vx: number;
  vy: number;
  vz: number;
  fallDamage: number;
  airborneByTeam: RiftTeam | null;
  animSeed: number;
  waypointIndex: number;
  group: THREE.Group;
  shadowMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  knightCache?: KnightSpriteFrameCache;
  enemyKnightCache?: EnemyKnightSpriteFrameCache;
  specialistCache?: SpecialistSpriteFrameCache;
  shieldRing: THREE.Mesh;
  hpBar: HpBarHandle;
}

interface TowerEntity {
  id: string;
  team: RiftTeam;
  lane: RiftLane;
  tier: 1 | 2 | 3;
  x: number;
  z: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  baseRange: number;
  damage: number;
  attackCooldown: number;
  group: THREE.Group;
  rangeRing: THREE.Mesh;
  hpBar: HpBarHandle;
}

interface NexusEntity {
  team: RiftTeam;
  x: number;
  z: number;
  y: number;
  hp: number;
  maxHp: number;
  group: THREE.Group;
  hpBar: HpBarHandle;
}

interface WildmanUnit {
  id: number;
  campIndex: number;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  y: number;
  faceDirX: number;
  faceDirZ: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  attackCooldown: number;
  attackAnimTimer: number;
  airborne: boolean;
  vx: number;
  vy: number;
  vz: number;
  fallDamage: number;
  airborneByTeam: RiftTeam | null;
  animSeed: number;
  group: THREE.Group;
  shadowMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  spriteGeo: THREE.BufferGeometry;
  spriteCache: WildmanSpriteFrameCache;
  hpBar: HpBarHandle;
}

interface ManaCrystalDrop {
  id: number;
  x: number;
  z: number;
  y: number;
  life: number;
  mesh: THREE.Mesh;
}

interface ProjectileEntity {
  team: RiftTeam | 'neutral';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

interface ShockwaveEntity {
  team: RiftTeam;
  lane: RiftLane;
  waypointIndex: number;
  x: number;
  z: number;
  speed: number;
  pulseAccum: number;
  mesh: THREE.Group;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface TransientRingVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface TransientBoltVfx {
  group: THREE.Group;
  life: number;
  maxLife: number;
}

interface PendingSpellOrder {
  spellId: RiftSpellId;
  x: number;
  z: number;
  keepArmed: boolean;
}

type SpellHomingTarget =
  | { type: 'shaman'; team: RiftTeam }
  | { type: 'minion'; id: number }
  | { type: 'wildman'; id: number };

interface ActiveSpellOrb {
  kind: 'blast' | 'landbridge';
  casterTeam: RiftTeam;
  isWater: boolean;
  originX: number;
  originZ: number;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetZ: number;
  homingTarget: SpellHomingTarget | null;
  speed: number;
  radius: number;
  damage: number;
  soakDuration: number;
  parried: boolean;
  trailAccum: number;
  group: THREE.Group;
}

interface ActiveLightningStrike {
  casterTeam: RiftTeam;
  isWater: boolean;
  x: number;
  z: number;
  delay: number;
  totalDelay: number;
  bounceDepth: number;
  hitKeys: Set<string>;
  casterLevel: number;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  sparks: THREE.Mesh[];
}

interface ActiveErodeHazard {
  casterTeam: RiftTeam;
  isWater: boolean;
  x: number;
  z: number;
  radius: number;
  elapsed: number;
  duration: number;
  pulsesDone: number;
  seed: number;
  group: THREE.Group;
  discMesh: THREE.Mesh;
  foamRing: THREE.Mesh;
  outerRing: THREE.Mesh;
}

export class ShamansRiftEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: ShamansRiftHudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private camCtrl: RtsCameraController;
  private envTarget: THREE.WebGLRenderTarget;
  private terrain: ShamansRiftTerrainController;
  private trees: WoodResourceSystem;
  private sfx: SoundEffects;

  // Authentic Game Sprite Atlases & Shared Materials/Textures
  private blueShamanAtlas: GeneralSpriteAtlas;
  private redShamanAtlas: GeneralSpriteAtlas;
  private blueBraveAtlas: KnightSpriteAtlas;
  private redBraveAtlas: EnemyKnightSpriteAtlas;
  private blueFirewarriorAtlas: SpecialistSpriteAtlas;
  private redFirewarriorAtlas: SpecialistSpriteAtlas;
  private wildmanAtlas: WildmanSpriteAtlas;
  private blueShamanMat: THREE.SpriteMaterial;
  private redShamanMat: THREE.SpriteMaterial;
  private blueBraveMat: THREE.SpriteMaterial;
  private redBraveMat: THREE.SpriteMaterial;
  private blueFirewarriorMat: THREE.SpriteMaterial;
  private redFirewarriorMat: THREE.SpriteMaterial;
  private wildmanMat: THREE.SpriteMaterial;
  private contactShadowTex: THREE.CanvasTexture;
  private blueGlowTex: THREE.CanvasTexture;
  private redGlowTex: THREE.CanvasTexture;

  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private lastFrameMs = 0;
  private simTime = 0;
  private hudEmitAccum = 0;

  // Raycasting & targeting previews
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hoverWorld = new THREE.Vector3(0, 0, 0);
  private hasHoverPoint = false;
  private spellPreviewRing: THREE.Mesh;
  private castRangeRing: THREE.Mesh;
  private castRangeInnerRing: THREE.Mesh;
  private castRangeRingCurrent = 0;
  private bridgePreviewMesh: THREE.Mesh;
  private moveMarkerRing: THREE.Mesh;
  private moveMarkerLife = 0;
  private rightDownPos = { x: 0, y: 0 };

  // Match State
  private matchResult: 'playing' | 'victory' | 'defeat' = 'playing';
  private activeSpell: RiftSpellId | null = null;
  private pendingSpellOrder: PendingSpellOrder | null = null;
  private shamanVariant: GeneralSpriteVariant;
  private nextWaveTimer = FIRST_WAVE_DELAY_SEC;
  private waveNumber = 0;
  private nextEntityId = 1;
  private bannerCounter = 0;
  private activeBanner: ShamansRiftHudSnapshot['banner'] = null;
  private bannerRemainingSec = 0;
  private lastSinkCastByBlueTime = -999;
  private lastSinkCastByRedTime = -999;
  private nextRelicChoice: CataclysmRelicType = 'volcano';

  // Entities
  private blueShaman!: ShamanEntity;
  private redShaman!: ShamanEntity;
  private towers: TowerEntity[] = [];
  private nexuses: Record<RiftTeam, NexusEntity> = {} as Record<RiftTeam, NexusEntity>;
  private minions: MinionEntity[] = [];
  private wildmen: WildmanUnit[] = [];
  private campRespawnTimers: number[] = [];
  private manaCrystals: ManaCrystalDrop[] = [];
  private projectiles: ProjectileEntity[] = [];
  private activeSpellOrbs: ActiveSpellOrb[] = [];
  private activeLightningStrikes: ActiveLightningStrike[] = [];
  private activeErodeHazards: ActiveErodeHazard[] = [];
  private shockwaves: ShockwaveEntity[] = [];
  private particles: ParticleBurst[] = [];
  private transientRings: TransientRingVfx[] = [];
  private transientBolts: TransientBoltVfx[] = [];

  // Neutral Jungle Objectives
  private stoneHead = {
    x: OBJECTIVE_COORDS.stoneHead.x,
    z: OBJECTIVE_COORDS.stoneHead.z,
    charge: 0,
    channelingTeam: null as RiftTeam | null,
    cooldownSec: 0,
    mesh: new THREE.Group(),
    glowMat: null as THREE.MeshBasicMaterial | null,
  };

  private vault = {
    x: OBJECTIVE_COORDS.vault.x,
    z: OBJECTIVE_COORDS.vault.z,
    hp: 420,
    maxHp: 420,
    alive: true,
    respawnSec: 0,
    mesh: new THREE.Group(),
    crystal: null as THREE.Mesh | null,
    hpBar: null as HpBarHandle | null,
  };

  private swampAltar = {
    x: OBJECTIVE_COORDS.swampAltar.x,
    z: OBJECTIVE_COORDS.swampAltar.z,
    gx: OBJECTIVE_COORDS.swampAltar.x,
    gz: OBJECTIVE_COORDS.swampAltar.z,
    hp: 920,
    maxHp: 920,
    alive: true,
    respawnSec: 0,
    surgeCount: 0,
    attackCooldown: 0,
    swingAnim: 0,
    altarMesh: new THREE.Group(),
    guardianModel: null as ElderDragon3DModel | null,
    guardianGroup: new THREE.Group(),
    hpBar: null as HpBarHandle | null,
  };

  private windTotem = {
    x: OBJECTIVE_COORDS.windTotem.x,
    z: OBJECTIVE_COORDS.windTotem.z,
    owner: null as RiftTeam | null,
    captureProgress: 0,
    capturingTeam: null as RiftTeam | null,
    respawnSec: 0,
    mesh: new THREE.Group(),
  };

  private earthShrine = {
    x: OBJECTIVE_COORDS.earthShrine.x,
    z: OBJECTIVE_COORDS.earthShrine.z,
    owner: null as RiftTeam | null,
    captureProgress: 0,
    capturingTeam: null as RiftTeam | null,
    respawnSec: 0,
    mesh: new THREE.Group(),
  };

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: ShamansRiftHudSnapshot) => void,
    initialVariant?: GeneralSpriteVariant,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.shamanVariant = initialVariant ?? loadSelectedGeneralVariant();
    this.sfx = new SoundEffects();

    const isSoftwareGl = detectSoftwareWebGL();

    // 1. Exact Populous Renderer, Sky-Realm Atmosphere & PMREM Environment (matches rtsEngine.ts)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const initResPreset = getResolutionPreset();
    this.renderer.setPixelRatio(
      resolveEffectivePixelRatio(initResPreset, isSoftwareGl),
    );
    this.renderer.shadowMap.enabled = shouldEnableShadows(
      initResPreset,
      isSoftwareGl,
    );
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      Math.max(container.clientWidth, 320),
      Math.max(container.clientHeight, 240),
      false,
    );

    const skyColor = new THREE.Color(0x3a6fa8);
    this.renderer.setClearColor(skyColor, 1);
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.backgroundColor = '#3a6fa8';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = skyColor.clone();
    this.scene.fog = new THREE.FogExp2(0x4b7eb5, 0.00125);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.44;
    pmremGenerator.dispose();

    // 2. Exact High-Altitude Floating Sky-Island 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xaad2ff, 0x3b4d63, 1.08);
    hemiLight.position.set(0, 60, 0);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xeef6ff, 1.65);
    sunLight.position.set(70, 96, 36);
    sunLight.target.position.set(0, 0, -WORLD_NORTH_SHIFT);
    this.scene.add(sunLight.target);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 380;
    sunLight.shadow.camera.left = -178;
    sunLight.shadow.camera.right = 178;
    sunLight.shadow.camera.top = 152;
    sunLight.shadow.camera.bottom = -152;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x5e86bf, 0.58);
    rimLight.position.set(-28, 18, -26);
    this.scene.add(rimLight);

    // 3. Real Populous Terrain System & Summoner's Rift Forest Trees
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.terrain = new ShamansRiftTerrainController(maxAniso);
    this.scene.add(this.terrain.system.group);
    this.trees = createWoodResourceSystem(
      this.scene,
      this.terrain.system,
      createShamansRiftTrees(),
    );

    // 4. Camera & Exact Real Game Camera Controller
    this.camera = new THREE.PerspectiveCamera(
      48,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 240),
      0.5,
      1550,
    );
    this.camCtrl = createRtsCameraController({
      camera: this.camera,
      domElement: canvas,
      initialX: BLUE_BASE_POS.x + 8,
      initialZ: BLUE_BASE_POS.z - 8,
      sampleGroundY: (x, z) => Math.max(this.terrain.waterY, this.terrain.getHeight(x, z)),
    });

    // 5. Load Authentic Sprite Atlases & Shared SpriteMaterials (exact match to general.ts)
    this.blueShamanAtlas = createGeneralSpriteAtlas(this.shamanVariant, 'geometry');
    this.redShamanAtlas = createGeneralSpriteAtlas(
      this.shamanVariant === 'red' ? 'black_wizard' : 'red',
      'geometry',
    );
    this.blueBraveAtlas = createKnightSpriteAtlas(1);
    this.redBraveAtlas = createEnemyKnightSpriteAtlas(2);
    this.blueFirewarriorAtlas = createSpecialistSpriteAtlas('firewarrior', 1);
    this.redFirewarriorAtlas = createSpecialistSpriteAtlas('firewarrior', 2);
    this.wildmanAtlas = createWildmanSpriteAtlas();

    const makeSpriteMat = (tex: THREE.Texture) =>
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.15,
        depthWrite: true,
      });
    this.blueShamanMat = makeSpriteMat(this.blueShamanAtlas.texture);
    this.redShamanMat = makeSpriteMat(this.redShamanAtlas.texture);
    this.blueBraveMat = makeSpriteMat(this.blueBraveAtlas.texture);
    this.redBraveMat = makeSpriteMat(this.redBraveAtlas.texture);
    this.blueFirewarriorMat = makeSpriteMat(this.blueFirewarriorAtlas.texture);
    this.redFirewarriorMat = makeSpriteMat(this.redFirewarriorAtlas.texture);
    this.wildmanMat = makeSpriteMat(this.wildmanAtlas.texture);

    this.contactShadowTex = createContactShadowTexture();
    this.blueGlowTex = createTeamSelectionGlowTexture(1);
    this.redGlowTex = createTeamSelectionGlowTexture(2);

    // 6. Targeting Rings & Move Marker
    const ringGeo = new THREE.RingGeometry(0.75, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.spellPreviewRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.spellPreviewRing.visible = false;
    this.spellPreviewRing.renderOrder = 15;
    this.scene.add(this.spellPreviewRing);

    // Regular-game spell-range aura (src/game/general.ts): outer + inner rings
    // in the spell's color around the selected General/Shaman.
    const castRangeGeo = new THREE.RingGeometry(0.955, 1.0, 96);
    castRangeGeo.rotateX(-Math.PI / 2);
    this.castRangeRing = new THREE.Mesh(
      castRangeGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.castRangeRing.visible = false;
    this.castRangeRing.renderOrder = 13;
    this.scene.add(this.castRangeRing);

    const castRangeInnerGeo = new THREE.RingGeometry(0.84, 0.865, 96);
    castRangeInnerGeo.rotateX(-Math.PI / 2);
    this.castRangeInnerRing = new THREE.Mesh(
      castRangeInnerGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.castRangeInnerRing.visible = false;
    this.castRangeInnerRing.renderOrder = 13;
    this.scene.add(this.castRangeInnerRing);

    const bridgeGeo = new THREE.PlaneGeometry(1, 1);
    bridgeGeo.rotateX(-Math.PI / 2);
    this.bridgePreviewMesh = new THREE.Mesh(
      bridgeGeo,
      new THREE.MeshBasicMaterial({
        color: 0x84cc16,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.bridgePreviewMesh.visible = false;
    this.bridgePreviewMesh.renderOrder = 14;
    this.scene.add(this.bridgePreviewMesh);

    const moveGeo = new THREE.RingGeometry(0.7, 1.15, 28);
    moveGeo.rotateX(-Math.PI / 2);
    this.moveMarkerRing = new THREE.Mesh(
      moveGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.moveMarkerRing.visible = false;
    this.scene.add(this.moveMarkerRing);

    // 7. Build Real General Spawn Areas, Guard/Drum Towers, Objectives, Shamans & Wildmen
    this.buildBasesAndTowers();
    this.buildObjectives();
    this.buildShamans();
    this.spawnAllWildmenCamps();

    // 8. Input & Lifecycle Listeners
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.pushBanner(
      'Shamans Rift — [1] Blast · [2] Lightning · [3] Landbridge · [4] Erode!',
      'info',
    );
    this.centerCameraOnPlayer();
    this.camCtrl.update(0.016);
    this.emitHud();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  // --- Public HUD API ---

  selectSpell(spellId: RiftSpellId | null): void {
    // Matches general.ts selectSpell: no arming a spell while dead or finished.
    if (spellId !== null && (!this.blueShaman.alive || this.matchResult !== 'playing')) {
      return;
    }
    if (spellId === 'cataclysm' && !this.blueShaman.relic) {
      this.activeSpell = null;
      this.emitHud();
      return;
    }
    const next = this.activeSpell === spellId ? null : spellId;
    this.activeSpell = next;
    if (next) this.sfx.playSpellSelect();
    this.emitHud();
  }

  setShamanVariant(variant: GeneralSpriteVariant): void {
    if (variant === this.shamanVariant) return;
    this.shamanVariant = variant;

    const oldAtlas = this.blueShamanAtlas;
    const nextAtlas = createGeneralSpriteAtlas(variant, 'geometry');
    this.blueShamanAtlas = nextAtlas;

    this.blueShaman.spriteMat.map = nextAtlas.texture;
    this.blueShaman.spriteMat.needsUpdate = true;
    this.blueShaman.sprite.center.set(0.5, nextAtlas.spriteCenterY);
    this.blueShaman.sprite.scale.set(nextAtlas.spriteScale, nextAtlas.spriteScale, 1);
    this.blueShaman.sprite.position.y = 0.03;
    this.blueShaman.spriteCache.lastSlot = -1;

    oldAtlas.dispose();
    this.sfx.playGeneralSelect();
    this.emitHud();
  }

  panCameraTo(x: number, z: number): void {
    this.camCtrl.focusOn(x, z);
  }

  centerCameraOnPlayer(): void {
    if (!this.blueShaman) return;
    this.camCtrl.focusOn(this.blueShaman.x, this.blueShaman.z);
  }

  resetMatch(): void {
    for (const m of this.minions) this.scene.remove(m.group);
    this.minions = [];
    for (const c of this.manaCrystals) this.scene.remove(c.mesh);
    this.manaCrystals = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const orb of this.activeSpellOrbs) this.disposeGroupFromScene(orb.group);
    this.activeSpellOrbs = [];
    for (const strike of this.activeLightningStrikes) this.disposeGroupFromScene(strike.group);
    this.activeLightningStrikes = [];
    for (const erode of this.activeErodeHazards) this.disposeGroupFromScene(erode.group);
    this.activeErodeHazards = [];
    for (const s of this.shockwaves) this.scene.remove(s.mesh);
    this.shockwaves = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    for (const r of this.transientRings) this.scene.remove(r.mesh);
    this.transientRings = [];
    for (const b of this.transientBolts) this.scene.remove(b.group);
    this.transientBolts = [];
    for (const w of this.wildmen) this.scene.remove(w.group);
    this.wildmen = [];

    this.terrain.resetToBase();
    this.trees.resetForMap(this.terrain.system, createShamansRiftTrees());
    this.matchResult = 'playing';
    this.activeSpell = null;
    this.pendingSpellOrder = null;
    this.simTime = 0;
    this.waveNumber = 0;
    this.nextWaveTimer = FIRST_WAVE_DELAY_SEC;

    for (const team of ['blue', 'red'] as const) {
      const nx = this.nexuses[team];
      nx.hp = nx.maxHp;
      nx.y = this.terrain.getHeight(nx.x, nx.z);
      nx.group.position.set(nx.x, nx.y, nx.z);
      nx.hpBar.setRatio(1);
    }

    for (const t of this.towers) {
      t.alive = true;
      t.hp = t.maxHp;
      t.attackCooldown = 0;
      t.y = this.terrain.getHeight(t.x, t.z);
      t.group.visible = true;
      t.group.position.set(t.x, t.y, t.z);
      t.hpBar.setRatio(1);
    }

    this.stoneHead.charge = 0;
    this.stoneHead.channelingTeam = null;
    this.stoneHead.cooldownSec = 0;

    this.vault.alive = true;
    this.vault.hp = this.vault.maxHp;
    this.vault.respawnSec = 0;
    this.vault.mesh.visible = true;
    this.vault.hpBar?.setRatio(1);

    this.swampAltar.alive = true;
    this.swampAltar.hp = this.swampAltar.maxHp;
    this.swampAltar.respawnSec = 0;
    this.swampAltar.surgeCount = 0;
    this.swampAltar.gx = this.swampAltar.x;
    this.swampAltar.gz = this.swampAltar.z;
    this.swampAltar.guardianGroup.visible = true;
    this.swampAltar.hpBar?.setRatio(1);

    this.windTotem.owner = null;
    this.windTotem.captureProgress = 0;
    this.windTotem.capturingTeam = null;
    this.windTotem.respawnSec = 0;

    this.earthShrine.owner = null;
    this.earthShrine.captureProgress = 0;
    this.earthShrine.capturingTeam = null;
    this.earthShrine.respawnSec = 0;

    this.resetShamanState(this.blueShaman, BLUE_BASE_POS.x + 8, BLUE_BASE_POS.z - 8);
    this.resetShamanState(this.redShaman, RED_BASE_POS.x - 8, RED_BASE_POS.z + 8);
    this.spawnAllWildmenCamps();

    this.centerCameraOnPlayer();
    this.pushBanner('Map Reset — Fresh Shamans Rift Archipelago Ready!', 'info');
    this.emitHud();
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.camCtrl.dispose();

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.blueShamanAtlas.dispose();
    this.redShamanAtlas.dispose();
    this.blueBraveAtlas.dispose();
    this.redBraveAtlas.dispose();
    this.blueFirewarriorAtlas.dispose();
    this.redFirewarriorAtlas.dispose();
    this.wildmanAtlas.dispose();
    this.blueShamanMat.dispose();
    this.redShamanMat.dispose();
    this.blueBraveMat.dispose();
    this.redBraveMat.dispose();
    this.blueFirewarriorMat.dispose();
    this.redFirewarriorMat.dispose();
    this.wildmanMat.dispose();
    this.contactShadowTex.dispose();
    this.blueGlowTex.dispose();
    this.redGlowTex.dispose();
    for (const orb of this.activeSpellOrbs) this.disposeGroupFromScene(orb.group);
    this.activeSpellOrbs = [];
    for (const strike of this.activeLightningStrikes) this.disposeGroupFromScene(strike.group);
    this.activeLightningStrikes = [];
    for (const erode of this.activeErodeHazards) this.disposeGroupFromScene(erode.group);
    this.activeErodeHazards = [];
    this.castRangeRing.geometry.dispose();
    (this.castRangeRing.material as THREE.Material).dispose();
    this.castRangeInnerRing.geometry.dispose();
    (this.castRangeInnerRing.material as THREE.Material).dispose();
    this.swampAltar.guardianModel?.dispose();
    this.swampAltar.guardianModel = null;

    this.envTarget.dispose();
    this.trees.dispose();
    this.terrain.dispose();

    this.renderer.dispose();
    if (canvas.parentElement) canvas.parentElement.removeChild(canvas);
  }

  // --- Authentic Builders ---

  private buildBasesAndTowers(): void {
    // 1. Authentic General Spawn Areas (Reincarnation Sites / Nexuses) on carved stone base plazas
    for (const team of ['blue', 'red'] as const) {
      const pos = team === 'blue' ? BLUE_BASE_POS : RED_BASE_POS;
      const { group } = createGeneralSpawnPointMesh(team === 'blue' ? 'team1' : 'team2');

      // Carved stone citadel plaza disc & rune trim (matches Summoner's Rift SW/NE stone terraces)
      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(23.5, 24.5, 0.35, 28),
        new THREE.MeshStandardMaterial({
          color: team === 'blue' ? 0x5c6870 : 0x6b5c60,
          roughness: 0.9,
          metalness: 0.08,
        }),
      );
      plaza.position.y = -0.05;
      plaza.receiveShadow = true;
      group.add(plaza);

      const plazaRim = new THREE.Mesh(
        new THREE.RingGeometry(22.4, 23.6, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: team === 'blue' ? 0x38bdf8 : 0xf43f5e,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      plazaRim.position.y = 0.16;
      group.add(plazaRim);

      const hpBar = createHpBar(6.8, 0.56, team === 'blue' ? 0x38bdf8 : 0xf43f5e);
      hpBar.group.position.y = 7.4;
      group.add(hpBar.group);

      const y = this.terrain.getHeight(pos.x, pos.z);
      group.position.set(pos.x, y, pos.z);
      this.scene.add(group);

      this.nexuses[team] = {
        team,
        x: pos.x,
        z: pos.z,
        y,
        hp: 1800,
        maxHp: 1800,
        group,
        hpBar,
      };
    }

    // 2. Authentic Guard / Drum Tower Models perched on elevated lane & base-gate mounds
    for (const spec of TOWER_SITES) {
      const teamNum = spec.team === 'blue' ? 1 : 2;
      const { group } = createSuppliedModelBuildingVisual('guard_tower', 1, teamNum);
      group.scale.setScalar(spec.tier === 3 ? 1.24 : 1.15);

      // Live tactical ground range ring showing High Ground elevation bonus
      const rangeGeo = new THREE.RingGeometry(0.965, 1.0, 48);
      rangeGeo.rotateX(-Math.PI / 2);
      const rangeRing = new THREE.Mesh(
        rangeGeo,
        new THREE.MeshBasicMaterial({
          color: spec.team === 'red' ? 0xf43f5e : 0x38bdf8,
          transparent: true,
          opacity: spec.team === 'red' ? 0.25 : 0.13,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      rangeRing.position.y = -2.2;
      group.add(rangeRing);

      const hpBar = createHpBar(4.2, 0.42, spec.team === 'blue' ? 0x38bdf8 : 0xf43f5e);
      hpBar.group.position.y = 7.2;
      group.add(hpBar.group);

      const y = this.terrain.getHeight(spec.x, spec.z);
      group.position.set(spec.x, y, spec.z);
      this.scene.add(group);

      const towerHp = spec.tier === 1 ? 750 : spec.tier === 2 ? 900 : 1050;
      this.towers.push({
        id: spec.id,
        team: spec.team,
        lane: spec.lane,
        tier: spec.tier,
        x: spec.x,
        z: spec.z,
        y,
        hp: towerHp,
        maxHp: towerHp,
        alive: true,
        baseRange: 13.5,
        damage: 34,
        attackCooldown: 0,
        group,
        rangeRing,
        hpBar,
      });
    }
  }

  private buildObjectives(): void {
    // 1. Worship Stone Head (matches worship.ts stone_head geometry)
    {
      const g = this.stoneHead.mesh;
      const mat = new THREE.MeshStandardMaterial({
        color: 0x8f8a7d,
        roughness: 0.86,
        metalness: 0.04,
        flatShading: true,
      });
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 0), mat);
      head.position.y = 2.75;
      head.scale.set(1, 1.08, 0.82);
      head.castShadow = true;
      g.add(head);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 0.65), mat);
      brow.position.set(0, 3.1, 1.35);
      brow.castShadow = true;
      g.add(brow);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 0.8, 8), mat);
      base.position.y = 0.4;
      base.castShadow = true;
      g.add(base);

      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.stoneHead.glowMat = glowMat;
      const ring = new THREE.Mesh(new THREE.RingGeometry(7.3, 7.9, 44).rotateX(-Math.PI / 2), glowMat);
      ring.position.y = 0.25;
      g.add(ring);

      const y = this.terrain.getHeight(this.stoneHead.x, this.stoneHead.z);
      g.position.set(this.stoneHead.x, y, this.stoneHead.z);
      this.scene.add(g);
    }

    // 2. Vault of Knowledge (matches worship.ts vault geometry)
    {
      const g = this.vault.mesh;
      const mat = new THREE.MeshStandardMaterial({
        color: 0x9b7c42,
        roughness: 0.72,
        metalness: 0.18,
        flatShading: true,
      });
      const chest = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.65, 2.2), mat);
      chest.position.y = 0.85;
      chest.castShadow = true;
      g.add(chest);

      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(1.12, 1.12, 3.4, 10, 1, false, 0, Math.PI),
        mat,
      );
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 1.68;
      lid.castShadow = true;
      g.add(lid);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.05, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xfb7185,
          emissiveIntensity: 0.9,
        }),
      );
      crystal.position.y = 4.2;
      g.add(crystal);
      this.vault.crystal = crystal;

      const hpBar = createHpBar(4.2, 0.42, 0xf59e0b);
      hpBar.group.position.y = 6.0;
      g.add(hpBar.group);
      this.vault.hpBar = hpBar;

      const y = this.terrain.getHeight(this.vault.x, this.vault.z);
      g.position.set(this.vault.x, y, this.vault.z);
      this.scene.add(g);
    }

    // 3. The Swamp Altar + Real Articulated 3D Elder Dragon Boss (ElderDragon3DModel)
    {
      const altar = this.swampAltar.altarMesh;
      const slab = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 5.4, 0.85, 10),
        new THREE.MeshStandardMaterial({ color: 0x2e4332, roughness: 0.92 }),
      );
      slab.position.y = 0.42;
      slab.receiveShadow = true;
      altar.add(slab);

      const poolRing = new THREE.Mesh(
        new THREE.RingGeometry(5.6, 6.2, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x2dd4bf,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      poolRing.position.y = 0.22;
      altar.add(poolRing);

      const y = this.terrain.getHeight(this.swampAltar.x, this.swampAltar.z);
      altar.position.set(this.swampAltar.x, y, this.swampAltar.z);
      this.scene.add(altar);

      // MOBA-instance boss: the Elder Dragon (src/game/elderDragonModel.ts).
      // The regular game's Fire Giant is untouched outside Shamans Rift.
      const dragon = createElderDragon3DModel(0.95);
      this.swampAltar.guardianModel = dragon;
      this.swampAltar.guardianGroup.add(dragon.root);

      const hpBar = createHpBar(5.2, 0.48, 0x14b8a6);
      hpBar.group.position.y = 7.6;
      this.swampAltar.guardianGroup.add(hpBar.group);
      this.swampAltar.hpBar = hpBar;

      this.swampAltar.guardianGroup.position.set(this.swampAltar.x, y, this.swampAltar.z);
      this.scene.add(this.swampAltar.guardianGroup);
    }

    // 4. Totem of the Wind (matches worship.ts totem_pole geometry)
    {
      const g = this.windTotem.mesh;
      const mat = new THREE.MeshStandardMaterial({
        color: 0x7a5c3c,
        roughness: 0.85,
        flatShading: true,
      });
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68 - i * 0.05, 0.78 - i * 0.05, 1.15, 7),
          mat,
        );
        seg.position.y = 0.6 + i * 1.15;
        seg.rotation.y = i * 0.35;
        seg.castShadow = true;
        g.add(seg);
      }
      const wings = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.36, 0.45), mat);
      wings.position.y = 4.1;
      wings.castShadow = true;
      g.add(wings);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(6.1, 6.6, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.y = 0.25;
      g.add(ring);

      const y = this.terrain.getHeight(this.windTotem.x, this.windTotem.z);
      g.position.set(this.windTotem.x, y, this.windTotem.z);
      this.scene.add(g);
    }

    // 5. Earth Spirit Shrine (matches worship.ts obelisk geometry)
    {
      const g = this.earthShrine.mesh;
      const mat = new THREE.MeshStandardMaterial({
        color: 0x5c7a56,
        roughness: 0.84,
        flatShading: true,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 4.4, 4), mat);
      shaft.position.y = 2.2;
      shaft.rotation.y = Math.PI / 4;
      shaft.castShadow = true;
      g.add(shaft);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.95, 4), mat);
      cap.position.y = 4.8;
      cap.rotation.y = Math.PI / 4;
      g.add(cap);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(6.1, 6.6, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.y = 0.25;
      g.add(ring);

      const y = this.terrain.getHeight(this.earthShrine.x, this.earthShrine.z);
      g.position.set(this.earthShrine.x, y, this.earthShrine.z);
      this.scene.add(g);
    }
  }

  private createShamanEntity(
    team: RiftTeam,
    atlas: GeneralSpriteAtlas,
    x: number,
    z: number,
  ): ShamanEntity {
    const group = new THREE.Group();

    // Ground contact shadow + authentic glowing team selection ring
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    shadow.position.y = 0.08;
    group.add(shadow);

    const teamRing = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: team === 'blue' ? this.blueGlowTex : this.redGlowTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    teamRing.position.y = 0.11;
    group.add(teamRing);

    const windAura = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.45, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    windAura.position.y = 0.2;
    windAura.visible = false;
    group.add(windAura);

    const earthAura = new THREE.Mesh(
      new THREE.RingGeometry(2.55, 2.9, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    earthAura.position.y = 0.24;
    earthAura.visible = false;
    group.add(earthAura);

    // Authentic 5-direction Shaman THREE.Sprite anchored at feet (matches general.ts)
    const spriteGeo = atlas.createSpriteGeometry();
    const spriteMat = team === 'blue' ? this.blueShamanMat : this.redShamanMat;
    const sprite = new THREE.Sprite(spriteMat);
    sprite.geometry = spriteGeo;
    sprite.center.set(0.5, atlas.spriteCenterY);
    sprite.scale.set(atlas.spriteScale, atlas.spriteScale, 1);
    sprite.position.y = 0.03;
    sprite.renderOrder = 3;
    group.add(sprite);

    const spriteCache: GeneralSpriteFrameCache = { lastSlot: -1, lastFlip: false };
    atlas.applyFrameToGeometry(spriteGeo, spriteCache, 'idle', 0, 0, false);

    const hpBar = createHpBar(3.4, 0.36, team === 'blue' ? 0x38bdf8 : 0xf43f5e);
    hpBar.group.position.y = 3.5;
    group.add(hpBar.group);

    const y = this.terrain.getHeight(x, z);
    group.position.set(x, y, z);
    this.scene.add(group);

    return {
      team,
      x,
      z,
      y,
      faceDirX: team === 'blue' ? 0.7 : -0.7,
      faceDirZ: team === 'blue' ? -0.7 : 0.7,
      hp: 540,
      maxHp: 540,
      mana: 160,
      maxMana: 160,
      level: 1,
      xp: 0,
      xpToNext: 120,
      alive: true,
      respawnSec: 0,
      kills: 0,
      deaths: 0,
      cs: 0,
      baseMoveSpeed: team === 'blue' ? 12.8 : 11.4,
      baseAttackRange: 11.5,
      attackDamage: team === 'blue' ? 38 : 34,
      attackCooldown: 0,
      castAnimTimer: 0,
      isMoving: false,
      targetPos: null,
      airborne: false,
      vx: 0,
      vy: 0,
      vz: 0,
      fallDamage: 0,
      airborneByTeam: null,
      airborneHostile: false,
      windBuffSec: 0,
      earthBuffSec: 0,
      soakedSec: 0,
      earthStepCooldown: 0,
      tidalWavesLeft: 0,
      relic: null,
      cooldowns: { blast: 0, lightning: 0, landbridge: 0, erode: 0, cataclysm: 0 },
      group,
      shadowMesh: shadow,
      sprite,
      spriteGeo,
      spriteMat,
      spriteCache,
      windAura,
      earthAura,
      hpBar,
      aiThinkTimer: 1.5,
    };
  }

  private buildShamans(): void {
    this.blueShaman = this.createShamanEntity(
      'blue',
      this.blueShamanAtlas,
      BLUE_BASE_POS.x + 8,
      BLUE_BASE_POS.z - 8,
    );
    this.redShaman = this.createShamanEntity(
      'red',
      this.redShamanAtlas,
      RED_BASE_POS.x - 8,
      RED_BASE_POS.z + 8,
    );
  }

  private resetShamanState(s: ShamanEntity, x: number, z: number): void {
    s.x = x;
    s.z = z;
    s.y = this.terrain.getHeight(x, z);
    s.level = 1;
    s.xp = 0;
    s.xpToNext = 120;
    s.maxHp = 540;
    s.hp = 540;
    s.maxMana = 160;
    s.mana = 160;
    s.attackDamage = s.team === 'blue' ? 38 : 34;
    s.alive = true;
    s.respawnSec = 0;
    s.kills = 0;
    s.deaths = 0;
    s.cs = 0;
    s.castAnimTimer = 0;
    s.isMoving = false;
    s.targetPos = null;
    s.airborne = false;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.fallDamage = 0;
    s.airborneByTeam = null;
    s.airborneHostile = false;
    s.windBuffSec = 0;
    s.earthBuffSec = 0;
    s.soakedSec = 0;
    s.tidalWavesLeft = 0;
    s.relic = null;
    s.cooldowns = { blast: 0, lightning: 0, landbridge: 0, erode: 0, cataclysm: 0 };
    s.group.visible = true;
    s.group.position.set(s.x, s.y, s.z);
    s.shadowMesh.position.y = 0.08;
    s.windAura.visible = false;
    s.earthAura.visible = false;
    s.hpBar.setRatio(1);
  }

  private spawnAllWildmenCamps(): void {
    this.campRespawnTimers = OBJECTIVE_COORDS.wildmenCamps.map(() => 0);
    OBJECTIVE_COORDS.wildmenCamps.forEach((camp, idx) => {
      this.spawnWildmanCamp(idx, camp.x, camp.z);
    });
  }

  private spawnWildmanCamp(campIndex: number, cx: number, cz: number): void {
    const offsets = [
      { dx: -2.2, dz: -1.4 },
      { dx: 2.2, dz: 1.5 },
    ];
    for (const off of offsets) {
      const x = cx + off.dx;
      const z = cz + off.dz;
      const y = this.terrain.getHeight(x, z);
      const group = new THREE.Group();

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: this.contactShadowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      shadow.position.y = 0.08;
      group.add(shadow);

      // Authentic Populous Wildman THREE.Sprite anchored at feet
      const spriteGeo = this.wildmanAtlas.createSpriteGeometry();
      const sprite = new THREE.Sprite(this.wildmanMat);
      sprite.geometry = spriteGeo;
      sprite.center.set(0.5, this.wildmanAtlas.spriteCenterY);
      sprite.scale.set(this.wildmanAtlas.spriteScale, this.wildmanAtlas.spriteScale, 1);
      sprite.position.y = 0.02;
      sprite.renderOrder = 3;
      group.add(sprite);

      const spriteCache: WildmanSpriteFrameCache = { lastSlot: -1, lastFlip: false };
      this.wildmanAtlas.applyFrameToGeometry(spriteGeo, spriteCache, 'stand', 0, 0, false);

      const hpBar = createHpBar(2.0, 0.24, 0xfbbf24);
      hpBar.group.position.y = 2.45;
      group.add(hpBar.group);

      group.position.set(x, y, z);
      this.scene.add(group);

      this.wildmen.push({
        id: this.nextEntityId++,
        campIndex,
        homeX: x,
        homeZ: z,
        x,
        z,
        y,
        faceDirX: 0,
        faceDirZ: 1,
        hp: 155,
        maxHp: 155,
        alive: true,
        attackCooldown: 0,
        attackAnimTimer: 0,
        airborne: false,
        vx: 0,
        vy: 0,
        vz: 0,
        fallDamage: 0,
        airborneByTeam: null,
        animSeed: Math.random() * 10,
        group,
        shadowMesh: shadow,
        sprite,
        spriteGeo,
        spriteCache,
        hpBar,
      });
    }
  }

  private spawnMinionWave(): void {
    this.waveNumber += 1;
    this.sfx.playWaveHorn();
    const lanes: RiftLane[] = ['top', 'mid', 'bot'];

    for (const team of ['blue', 'red'] as const) {
      const shaman = team === 'blue' ? this.blueShaman : this.redShaman;
      const tidalEmpowered = shaman.tidalWavesLeft > 0;
      if (tidalEmpowered) shaman.tidalWavesLeft -= 1;

      const composition: Array<'brave' | 'firewarrior'> = tidalEmpowered
        ? ['firewarrior', 'firewarrior', 'firewarrior', 'firewarrior']
        : ['brave', 'brave', 'brave', 'firewarrior'];

      for (const lane of lanes) {
        const wps = LANE_WAYPOINTS[lane];
        const startWp = team === 'blue' ? wps[0] : wps[wps.length - 1];
        const nextWp = team === 'blue' ? wps[1] : wps[wps.length - 2];
        const dirX = nextWp.x - startWp.x;
        const dirZ = nextWp.z - startWp.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        const nx = dirX / len;
        const nz = dirZ / len;
        const perpX = -nz;
        const perpZ = nx;

        composition.forEach((kind, idx) => {
          const lateral = (idx - 1.5) * 2.0;
          const forward = 9.5 + (kind === 'brave' ? 2.2 : -1.2);
          const x = startWp.x + nx * forward + perpX * lateral;
          const z = startWp.z + nz * forward + perpZ * lateral;
          this.spawnMinion(team, lane, kind, x, z, nx, nz);
        });
      }
    }
  }

  private spawnMinion(
    team: RiftTeam,
    lane: RiftLane,
    kind: 'brave' | 'firewarrior',
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
  ): void {
    const group = new THREE.Group();

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    shadow.position.y = 0.08;
    group.add(shadow);

    let spriteGeo: THREE.BufferGeometry;
    let spriteMat: THREE.SpriteMaterial;
    let spriteScale: number;
    let spriteCenterY: number;
    let knightCache: KnightSpriteFrameCache | undefined;
    let enemyKnightCache: EnemyKnightSpriteFrameCache | undefined;
    let specialistCache: SpecialistSpriteFrameCache | undefined;

    if (kind === 'firewarrior') {
      const atlas = team === 'blue' ? this.blueFirewarriorAtlas : this.redFirewarriorAtlas;
      spriteGeo = atlas.createSpriteGeometry();
      spriteMat = team === 'blue' ? this.blueFirewarriorMat : this.redFirewarriorMat;
      spriteScale = atlas.spriteScale;
      spriteCenterY = atlas.spriteCenterY;
      specialistCache = { lastSlot: -1, lastFlip: false };
      atlas.applyFrameToGeometry(spriteGeo, specialistCache, 'stand', 0, false, 0);
    } else if (team === 'blue') {
      spriteGeo = this.blueBraveAtlas.createSpriteGeometry();
      spriteMat = this.blueBraveMat;
      spriteScale = this.blueBraveAtlas.spriteScale;
      spriteCenterY = this.blueBraveAtlas.spriteCenterY;
      knightCache = { lastSlot: -1, lastFlip: false };
      this.blueBraveAtlas.applyFrameToGeometry(spriteGeo, knightCache, 'stand', 0, 0, false);
    } else {
      spriteGeo = this.redBraveAtlas.createSpriteGeometry();
      spriteMat = this.redBraveMat;
      spriteScale = this.redBraveAtlas.spriteScale;
      spriteCenterY = this.redBraveAtlas.spriteCenterY;
      enemyKnightCache = { lastSlot: -1, lastFlip: false };
      this.redBraveAtlas.applyFrameToGeometry(spriteGeo, enemyKnightCache, 'stand', 0, 0, false);
    }

    const sprite = new THREE.Sprite(spriteMat);
    sprite.geometry = spriteGeo;
    sprite.center.set(0.5, spriteCenterY);
    sprite.scale.set(spriteScale, spriteScale, 1);
    sprite.position.y = 0.02;
    sprite.renderOrder = 3;
    group.add(sprite);

    const shieldRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.18, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    shieldRing.position.y = 0.16;
    shieldRing.visible = false;
    group.add(shieldRing);

    const hpBar = createHpBar(1.85, 0.22, team === 'blue' ? 0x60a5fa : 0xf87171);
    hpBar.group.position.y = 2.65;
    group.add(hpBar.group);

    const y = this.terrain.getHeight(x, z);
    group.position.set(x, y, z);
    this.scene.add(group);

    const wps = LANE_WAYPOINTS[lane];
    this.minions.push({
      id: this.nextEntityId++,
      team,
      lane,
      kind,
      x,
      z,
      y,
      faceDirX: dirX,
      faceDirZ: dirZ,
      hp: kind === 'brave' ? 145 : 105,
      maxHp: kind === 'brave' ? 145 : 105,
      shield: 0,
      moveSpeed: kind === 'brave' ? 7.0 : 6.5,
      baseRange: kind === 'brave' ? 3.2 : 10.6,
      damage: kind === 'brave' ? 14 : 21,
      attackCooldown: Math.random() * 0.4,
      attackAnimTimer: 0,
      soakedSec: 0,
      isMoving: true,
      airborne: false,
      vx: 0,
      vy: 0,
      vz: 0,
      fallDamage: 0,
      airborneByTeam: null,
      animSeed: Math.random() * 10,
      waypointIndex: team === 'blue' ? 1 : wps.length - 2,
      group,
      shadowMesh: shadow,
      sprite,
      spriteGeo,
      knightCache,
      enemyKnightCache,
      specialistCache,
      shieldRing,
      hpBar,
    });
  }

  // --- Combat, Spells & Elevation ---

  private getEffectiveRange(baseRange: number, attackerY: number, targetY: number): number {
    const elevDiff = Math.max(0, attackerY - targetY);
    return baseRange + elevDiff * RANGE_BONUS_PER_ELEVATION;
  }

  private grantXp(shaman: ShamanEntity, amount: number): void {
    shaman.xp += amount;
    while (shaman.xp >= shaman.xpToNext) {
      shaman.xp -= shaman.xpToNext;
      shaman.level += 1;
      shaman.xpToNext = Math.round(shaman.xpToNext * 1.35);
      shaman.maxHp += 65;
      shaman.hp = Math.min(shaman.maxHp, shaman.hp + 95);
      shaman.maxMana += 22;
      shaman.mana = Math.min(shaman.maxMana, shaman.mana + 45);
      shaman.attackDamage += 6;
      this.spawnBurst(shaman.x, shaman.y + 2, shaman.z, 0xfde047, 14, 7.5);
      if (shaman.team === 'blue') {
        this.pushBanner(`Level Up! Your Shaman reached Level ${shaman.level}`, 'blue');
      }
    }
  }

  private disposeGroupFromScene(group: THREE.Group): void {
    this.scene.remove(group);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else (obj.material as THREE.Material).dispose();
      }
    });
  }

  // Matches general.ts getEffectiveSpellRange: flat spell range (Cataclysm is
  // global), with no elevation bonus.
  private getEffectiveSpellCastRange(
    _shaman: ShamanEntity,
    spellId: RiftSpellId,
    _targetX?: number,
    _targetZ?: number,
  ): number {
    return SPELL_CONFIGS[spellId].castRange;
  }

  // Matches general.ts Erode/Earthquake/Volcano land validation: the target
  // (or its immediate area) must be land/shoreline, not open water.
  private hasLandNear(x: number, z: number, radius: number): boolean {
    if (this.terrain.getHeight(x, z) > this.terrain.waterY + 0.15) return true;
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      if (
        this.terrain.getHeight(x + Math.cos(ang) * radius, z + Math.sin(ang) * radius) >
        this.terrain.waterY + 0.15
      ) {
        return true;
      }
    }
    return false;
  }

  private launchShamanAirborne(
    target: ShamanEntity,
    vx: number,
    vy: number,
    vz: number,
    fallDamage: number,
    byTeam: RiftTeam | null,
    hostile: boolean,
  ): void {
    if (!target.alive) return;
    target.airborne = true;
    target.vx = vx;
    target.vy = vy;
    target.vz = vz;
    target.fallDamage = Math.max(target.fallDamage, fallDamage);
    target.airborneByTeam = byTeam;
    target.airborneHostile = hostile;
    target.targetPos = null;
    if (target.team === 'blue' && hostile) {
      this.pendingSpellOrder = null;
    }
    if (hostile) {
      this.sfx.playGeneralScream();
    }
  }

  private launchMinionAirborne(
    m: MinionEntity,
    vx: number,
    vy: number,
    vz: number,
    fallDamage: number,
    byTeam: RiftTeam | null,
  ): void {
    if (m.hp <= 0) return;
    m.airborne = true;
    m.vx = vx;
    m.vy = vy;
    m.vz = vz;
    m.fallDamage = Math.max(m.fallDamage, fallDamage);
    m.airborneByTeam = byTeam;
    m.isMoving = false;
  }

  private launchWildmanAirborne(
    w: WildmanUnit,
    vx: number,
    vy: number,
    vz: number,
    fallDamage: number,
    byTeam: RiftTeam | null,
  ): void {
    if (!w.alive) return;
    w.airborne = true;
    w.vx = vx;
    w.vy = vy;
    w.vz = vz;
    w.fallDamage = Math.max(w.fallDamage, fallDamage);
    w.airborneByTeam = byTeam;
  }

  /**
   * Active Counter-Parry (matches src/game/general.ts):
   * Casting Blast or Lightning near an incoming hostile spell orb or Lightning telegraph
   * reflects the orb back toward its caster or disrupts the incoming strike.
   */
  private tryParryHostileSpells(
    caster: ShamanEntity,
    clickX: number,
    clickZ: number,
  ): boolean {
    const enemyTeam: RiftTeam = caster.team === 'blue' ? 'red' : 'blue';
    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    let parriedAny = false;

    for (const orb of this.activeSpellOrbs) {
      if (orb.casterTeam !== enemyTeam || orb.parried) continue;
      const distToCaster = Math.hypot(orb.x - caster.x, orb.z - caster.z);
      const distToClick = Math.hypot(orb.x - clickX, orb.z - clickZ);
      if (distToCaster <= 5.5 || distToClick <= 4.6) {
        orb.casterTeam = caster.team;
        orb.parried = true;
        orb.speed *= 1.28;
        orb.originX = orb.x;
        orb.originZ = orb.z;
        orb.targetX = enemyShaman.x;
        orb.targetZ = enemyShaman.z;
        orb.homingTarget = enemyShaman.alive ? { type: 'shaman', team: enemyTeam } : null;
        this.spawnShockRing(orb.x, orb.y, orb.z, 0xfde047, 0.9, 4.8, 0.34);
        this.spawnBurst(orb.x, orb.y, orb.z, 0x67e8f9, 14, 10);
        parriedAny = true;
      }
    }

    const keepStrikes: ActiveLightningStrike[] = [];
    for (const strike of this.activeLightningStrikes) {
      if (strike.casterTeam === enemyTeam) {
        const distToCaster = Math.hypot(strike.x - caster.x, strike.z - caster.z);
        const distToClick = Math.hypot(strike.x - clickX, strike.z - clickZ);
        if (distToCaster <= 5.5 || distToClick <= 4.8) {
          const sy = Math.max(this.terrain.waterY + 0.3, this.terrain.getHeight(strike.x, strike.z) + 0.4);
          this.spawnShockRing(strike.x, sy, strike.z, 0xfde047, 1.0, 5.2, 0.36);
          this.spawnBurst(strike.x, sy + 0.5, strike.z, 0x67e8f9, 14, 10);
          this.disposeGroupFromScene(strike.group);
          parriedAny = true;
          continue;
        }
      }
      keepStrikes.push(strike);
    }
    this.activeLightningStrikes = keepStrikes;

    if (parriedAny) {
      this.sfx.playSpellParry();
      this.pushBanner(
        `${caster.team === 'blue' ? 'BLUE' : 'RED'} SPELL PARRY! Hostile magic deflected!`,
        'gold',
      );
    }
    return parriedAny;
  }

  private findHomingBlastTarget(
    casterTeam: RiftTeam,
    clickX: number,
    clickZ: number,
  ): SpellHomingTarget | null {
    const enemyTeam: RiftTeam = casterTeam === 'blue' ? 'red' : 'blue';
    const lockRadius = 3.4;
    let bestDist = lockRadius;
    let best: SpellHomingTarget | null = null;

    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    if (enemyShaman.alive) {
      const d = Math.hypot(enemyShaman.x - clickX, enemyShaman.z - clickZ);
      if (d <= bestDist) {
        bestDist = d;
        best = { type: 'shaman', team: enemyTeam };
      }
    }

    for (const m of this.minions) {
      if (m.team !== enemyTeam || m.hp <= 0) continue;
      const d = Math.hypot(m.x - clickX, m.z - clickZ);
      if (d <= bestDist) {
        bestDist = d;
        best = { type: 'minion', id: m.id };
      }
    }

    for (const w of this.wildmen) {
      if (!w.alive) continue;
      const d = Math.hypot(w.x - clickX, w.z - clickZ);
      if (d <= bestDist) {
        bestDist = d;
        best = { type: 'wildman', id: w.id };
      }
    }

    return best;
  }

  private tryCastSpell(
    shaman: ShamanEntity,
    spellId: RiftSpellId,
    tx: number,
    tz: number,
  ): boolean {
    if (!shaman.alive || this.matchResult !== 'playing') return false;
    const cfg = SPELL_CONFIGS[spellId];
    if (shaman.cooldowns[spellId] > 0) return false;
    if (shaman.mana < cfg.manaCost) return false;
    if (spellId === 'cataclysm' && !shaman.relic) return false;

    // Mid-air Blast Trick (matches src/game/general.ts): casting Blast while launched by a foe cancels knockback!
    let performedBlastTrick = false;
    if (shaman.airborne) {
      if (spellId === 'blast' && shaman.airborneHostile) {
        shaman.vx *= 0.14;
        shaman.vz *= 0.14;
        shaman.vy = Math.min(shaman.vy, 2.2);
        shaman.airborneHostile = false;
        shaman.fallDamage = 0;
        performedBlastTrick = true;
        this.sfx.playBlastTrick();
        this.spawnShockRing(shaman.x, shaman.y + 0.6, shaman.z, 0x67e8f9, 0.8, 4.4, 0.36);
        this.spawnBurst(shaman.x, shaman.y + 1.0, shaman.z, 0xfde047, 16, 9.5);
        if (shaman.team === 'blue') {
          this.pushBanner('BLAST TRICK! Mid-air knockback canceled!', 'gold');
        }
      } else {
        return false;
      }
    }

    // Matches general.ts tryCastActiveSpellAt: an out-of-range target never
    // casts (the caller queues a walk-into-range pending order instead) and
    // costs no mana/cooldown. Land-only spells reject open water.
    const effRange = this.getEffectiveSpellCastRange(shaman, spellId, tx, tz);
    const dist = Math.hypot(tx - shaman.x, tz - shaman.z);
    if (
      spellId !== 'cataclysm' &&
      !performedBlastTrick &&
      dist > effRange + 0.25
    ) {
      return false;
    }
    if (spellId === 'erode' && !this.hasLandNear(tx, tz, cfg.radius * 0.85)) {
      return false;
    }
    if (
      spellId === 'cataclysm' &&
      this.terrain.getHeight(tx, tz) <= this.terrain.waterY + 0.3
    ) {
      return false;
    }
    const castX = tx;
    const castZ = tz;

    shaman.mana -= cfg.manaCost;
    shaman.cooldowns[spellId] = cfg.cooldownSec;
    shaman.castAnimTimer = 0.72;
    const fLen = Math.hypot(castX - shaman.x, castZ - shaman.z);
    if (fLen > 0.1) {
      shaman.faceDirX = (castX - shaman.x) / fLen;
      shaman.faceDirZ = (castZ - shaman.z) / fLen;
    }

    const isWaterShaman = shaman.team === 'blue' && this.shamanVariant === 'blue';

    if (spellId === 'blast') {
      this.tryParryHostileSpells(shaman, castX, castZ);
      this.sfx.playSpellCast('blast');
      if (isWaterShaman) this.sfx.playWaterSplash();
      if (shaman.team === 'blue') this.lastSinkCastByBlueTime = this.simTime;
      else this.lastSinkCastByRedTime = this.simTime;

      const homingTarget = performedBlastTrick
        ? null
        : this.findHomingBlastTarget(shaman.team, castX, castZ);
      const blastDmg = 46 + shaman.level * 5;
      this.launchSpellOrb({
        kind: 'blast',
        caster: shaman,
        isWater: isWaterShaman,
        targetX: castX,
        targetZ: castZ,
        homingTarget,
        radius: cfg.radius,
        damage: blastDmg,
        soakDuration: isWaterShaman ? WATER_BLAST_SOAK_DURATION : 0,
      });
    } else if (spellId === 'lightning') {
      this.tryParryHostileSpells(shaman, castX, castZ);
      this.sfx.playLightningCharge();
      if (shaman.team === 'blue') this.lastSinkCastByBlueTime = this.simTime;
      else this.lastSinkCastByRedTime = this.simTime;

      const castDist = Math.hypot(castX - shaman.x, castZ - shaman.z);
      const strikeDelay = Math.max(0.16, castDist / BLAST_FIREBALL_SPEED);
      this.queueLightningStrike(
        shaman.team,
        isWaterShaman,
        castX,
        castZ,
        strikeDelay,
        0,
        new Set<string>(),
        shaman.level,
      );
    } else if (spellId === 'landbridge') {
      this.sfx.playSpellCast('landbridge');
      this.launchSpellOrb({
        kind: 'landbridge',
        caster: shaman,
        isWater: isWaterShaman,
        targetX: castX,
        targetZ: castZ,
        homingTarget: null,
        radius: cfg.radius,
        damage: 0,
        soakDuration: 0,
      });
    } else if (spellId === 'erode') {
      if (shaman.team === 'blue') this.lastSinkCastByBlueTime = this.simTime;
      else this.lastSinkCastByRedTime = this.simTime;
      this.sfx.playSpellCast('erode');
      if (isWaterShaman) this.sfx.playWaterSplash();
      this.spawnErodeHazard(shaman.team, isWaterShaman, castX, castZ, cfg.radius);
    } else if (spellId === 'cataclysm' && shaman.relic) {
      const relic = shaman.relic;
      shaman.relic = null;
      if (relic === 'volcano') {
        this.terrain.castVolcano(castX, castZ, this.simTime);
        this.sfx.playSpellCast('volcano');
        this.camCtrl.triggerShake(castX, castZ, 1.35, 1.0);
        this.spawnBurst(castX, this.terrain.waterY + 4.5, castZ, 0xf97316, 36, 15);
        this.dealCataclysmDamage(shaman, castX, castZ, 17, 210);
        this.pushBanner(
          `${shaman.team === 'blue' ? 'Blue' : 'Red'} Shaman erupted a Global VOLCANO!`,
          'gold',
        );
      } else {
        this.terrain.castEarthquake(castX, castZ, this.simTime);
        this.sfx.playEarthquake();
        this.camCtrl.triggerShake(castX, castZ, 1.45, 1.1);
        this.spawnBurst(castX, this.terrain.waterY + 2.0, castZ, 0xa855f7, 34, 14);
        this.dealCataclysmDamage(shaman, castX, castZ, 19, 185);
        this.pushBanner(
          `${shaman.team === 'blue' ? 'Blue' : 'Red'} Shaman unleashed a Global EARTHQUAKE!`,
          'gold',
        );
      }
    }

    return true;
  }

  private launchSpellOrb(opts: {
    kind: 'blast' | 'landbridge';
    caster: ShamanEntity;
    isWater: boolean;
    targetX: number;
    targetZ: number;
    homingTarget: SpellHomingTarget | null;
    radius: number;
    damage: number;
    soakDuration: number;
  }): void {
    const group = new THREE.Group();
    const coreColor =
      opts.kind === 'landbridge'
        ? opts.isWater
          ? 0x2dd4bf
          : 0xa3e635
        : opts.isWater
          ? 0xe0f2fe
          : 0xfef08a;
    const haloColor =
      opts.kind === 'landbridge'
        ? opts.isWater
          ? 0x0ea5e9
          : 0x65a30d
        : opts.isWater
          ? 0x38bdf8
          : 0xf97316;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(opts.kind === 'landbridge' ? 0.56 : 0.48, 12, 12),
      new THREE.MeshBasicMaterial({ color: coreColor }),
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(opts.kind === 'landbridge' ? 1.05 : 0.92, 12, 12),
      new THREE.MeshBasicMaterial({
        color: haloColor,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
    );
    group.add(core);
    group.add(halo);

    const startY = opts.caster.y + 2.3;
    group.position.set(opts.caster.x, startY, opts.caster.z);
    this.scene.add(group);

    this.activeSpellOrbs.push({
      kind: opts.kind,
      casterTeam: opts.caster.team,
      isWater: opts.isWater,
      originX: opts.caster.x,
      originZ: opts.caster.z,
      x: opts.caster.x,
      y: startY,
      z: opts.caster.z,
      targetX: opts.targetX,
      targetZ: opts.targetZ,
      homingTarget: opts.homingTarget,
      speed: BLAST_FIREBALL_SPEED,
      radius: opts.radius,
      damage: opts.damage,
      soakDuration: opts.soakDuration,
      parried: false,
      trailAccum: 0,
      group,
    });
  }

  private getHomingTargetCoords(
    target: SpellHomingTarget | null,
  ): { x: number; y: number; z: number } | null {
    if (!target) return null;
    if (target.type === 'shaman') {
      const s = target.team === 'blue' ? this.blueShaman : this.redShaman;
      return s.alive ? { x: s.x, y: s.y + 1.8, z: s.z } : null;
    }
    if (target.type === 'minion') {
      const m = this.minions.find((u) => u.id === target.id && u.hp > 0);
      return m ? { x: m.x, y: m.y + 1.3, z: m.z } : null;
    }
    const w = this.wildmen.find((u) => u.id === target.id && u.alive);
    return w ? { x: w.x, y: w.y + 1.3, z: w.z } : null;
  }

  private updateSpellOrbs(dt: number): void {
    const keep: ActiveSpellOrb[] = [];
    for (const orb of this.activeSpellOrbs) {
      const tracked = this.getHomingTargetCoords(orb.homingTarget);
      if (tracked) {
        orb.targetX = tracked.x;
        orb.targetZ = tracked.z;
      }

      const dx = orb.targetX - orb.x;
      const dz = orb.targetZ - orb.z;
      const dist = Math.hypot(dx, dz);
      const step = orb.speed * dt;

      if (dist <= Math.max(0.85, step)) {
        orb.x = orb.targetX;
        orb.z = orb.targetZ;
        if (orb.kind === 'blast') {
          this.resolveBlastImpact(orb);
        } else {
          this.resolveLandbridgeImpact(orb);
        }
        this.disposeGroupFromScene(orb.group);
        continue;
      }

      orb.x += (dx / dist) * step;
      orb.z += (dz / dist) * step;
      const groundY = Math.max(this.terrain.waterY + 0.3, this.terrain.getHeight(orb.x, orb.z));
      const targetY = tracked ? tracked.y : groundY + 1.6;
      orb.y += (targetY - orb.y) * Math.min(1, dt * 8);
      orb.group.position.set(orb.x, orb.y, orb.z);
      orb.group.rotation.y += dt * 7;

      orb.trailAccum += dt;
      if (orb.trailAccum >= 0.045) {
        orb.trailAccum = 0;
        const trailHex =
          orb.kind === 'landbridge'
            ? orb.isWater
              ? 0x2dd4bf
              : 0x84cc16
            : orb.isWater
              ? 0x38bdf8
              : 0xf97316;
        this.spawnBurst(orb.x, orb.y, orb.z, trailHex, 1, 2.6);
      }

      keep.push(orb);
    }
    this.activeSpellOrbs = keep;
  }

  private resolveLandbridgeImpact(orb: ActiveSpellOrb): void {
    const res = this.terrain.castLandbridge(
      orb.originX,
      orb.originZ,
      orb.x,
      orb.z,
      this.simTime,
    );
    const sparkColor = orb.isWater ? 0x2dd4bf : 0x84cc16;
    const pts = res.bridgePoints;
    if (pts.length > 0) {
      const stride = Math.max(1, Math.floor(pts.length / 7));
      for (let i = 0; i < pts.length; i += stride) {
        const p = pts[i];
        const py = Math.max(this.terrain.waterY + 0.25, this.terrain.getHeight(p.x, p.z) + 0.3);
        this.spawnShockRing(p.x, py, p.z, sparkColor, 0.8, 3.2, 0.48);
        this.spawnBurst(p.x, py + 0.4, p.z, sparkColor, 4, 6.2);
      }
    } else {
      const py = Math.max(this.terrain.waterY + 0.25, this.terrain.getHeight(orb.x, orb.z) + 0.3);
      this.spawnShockRing(orb.x, py, orb.z, sparkColor, 1.0, 4.0, 0.42);
      this.spawnBurst(orb.x, py + 0.4, orb.z, sparkColor, 12, 7.0);
    }
  }

  private resolveBlastImpact(orb: ActiveSpellOrb): void {
    const caster = orb.casterTeam === 'blue' ? this.blueShaman : this.redShaman;
    const enemyTeam: RiftTeam = orb.casterTeam === 'blue' ? 'red' : 'blue';
    const cx = orb.x;
    const cz = orb.z;
    const radius = orb.radius;
    const impactY = Math.max(this.terrain.waterY + 0.3, this.terrain.getHeight(cx, cz) + 0.35);

    const ringColor = orb.isWater ? 0x67e8f9 : 0xfde047;
    const burstColor = orb.isWater ? 0x38bdf8 : 0xf97316;
    this.spawnShockRing(cx, impactY, cz, ringColor, 1.0, radius * 1.15, 0.36);
    this.spawnBurst(cx, impactY + 0.4, cz, burstColor, orb.isWater ? 20 : 15, 9.8);
    if (orb.isWater) this.sfx.playWaterSplash();

    const travelDx = cx - orb.originX;
    const travelDz = cz - orb.originZ;
    const travelLen = Math.hypot(travelDx, travelDz) || 1;
    const fwdX = travelDx / travelLen;
    const fwdZ = travelDz / travelLen;
    const isHoming = orb.homingTarget !== null;

    const computeKnockbackVec = (
      ux: number,
      uz: number,
      dist: number,
      isDirectHoming: boolean,
    ): { vx: number; vy: number; vz: number } => {
      if (isDirectHoming) {
        return {
          vx: fwdX * BLAST_HOMING_KNOCKBACK_SPEED,
          vy: BLAST_HOMING_LAUNCH_VY,
          vz: fwdZ * BLAST_HOMING_KNOCKBACK_SPEED,
        };
      }
      const dx = ux - cx;
      const dz = uz - cz;
      const dirX = dist > 0.12 ? dx / dist : fwdX;
      const dirZ = dist > 0.12 ? dz / dist : fwdZ;
      const falloff = Math.max(0.55, 1 - dist / (radius * 1.25));
      return {
        vx: dirX * BLAST_SPLASH_KNOCKBACK_SPEED * falloff,
        vy: BLAST_SPLASH_LAUNCH_VY * Math.max(0.78, falloff),
        vz: dirZ * BLAST_SPLASH_KNOCKBACK_SPEED * falloff,
      };
    };

    // 1. Allied Blast Speed-Boost Hop (casting Blast behind self or allied minions)
    if (!isHoming) {
      if (caster.alive && !caster.airborne) {
        const dSelf = Math.hypot(caster.x - cx, caster.z - cz);
        if (dSelf <= radius * 0.95 && dSelf > 0.15) {
          const bx = (caster.x - cx) / dSelf;
          const bz = (caster.z - cz) / dSelf;
          this.launchShamanAirborne(
            caster,
            bx * BLAST_SPEED_BOOST_HORIZONTAL,
            BLAST_SPEED_BOOST_VY,
            bz * BLAST_SPEED_BOOST_HORIZONTAL,
            0,
            null,
            false,
          );
        }
      }
      for (const ally of this.minions) {
        if (ally.team !== orb.casterTeam || ally.hp <= 0 || ally.airborne) continue;
        const dAlly = Math.hypot(ally.x - cx, ally.z - cz);
        if (dAlly <= radius * 0.92 && dAlly > 0.15) {
          const bx = (ally.x - cx) / dAlly;
          const bz = (ally.z - cz) / dAlly;
          this.launchMinionAirborne(
            ally,
            bx * BLAST_SPEED_BOOST_HORIZONTAL * 0.92,
            BLAST_SPEED_BOOST_VY,
            bz * BLAST_SPEED_BOOST_HORIZONTAL * 0.92,
            0,
            null,
          );
        }
      }
    }

    // 2. Hostile Shaman
    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    if (enemyShaman.alive) {
      const d = Math.hypot(enemyShaman.x - cx, enemyShaman.z - cz);
      if (d <= radius) {
        const directHoming = isHoming && orb.homingTarget?.type === 'shaman';
        const kb = computeKnockbackVec(enemyShaman.x, enemyShaman.z, d, directHoming);
        this.launchShamanAirborne(
          enemyShaman,
          kb.vx,
          BLAST_GENERAL_HOSTILE_VY,
          kb.vz,
          16,
          orb.casterTeam,
          true,
        );
        if (orb.soakDuration > 0) {
          enemyShaman.soakedSec = Math.max(enemyShaman.soakedSec, orb.soakDuration);
        }
        this.damageShaman(enemyShaman, orb.damage, orb.casterTeam);
      }
    }

    // 3. Hostile Minions
    for (const m of this.minions) {
      if (m.team !== enemyTeam || m.hp <= 0) continue;
      const d = Math.hypot(m.x - cx, m.z - cz);
      if (d <= radius) {
        const directHoming = isHoming && orb.homingTarget?.type === 'minion' && orb.homingTarget.id === m.id;
        const kb = computeKnockbackVec(m.x, m.z, d, directHoming);
        this.launchMinionAirborne(m, kb.vx, kb.vy, kb.vz, 14, orb.casterTeam);
        if (orb.soakDuration > 0) m.soakedSec = Math.max(m.soakedSec, orb.soakDuration);
        this.damageMinion(m, orb.damage, orb.casterTeam);
      }
    }

    // 4. Neutral Wildmen
    for (const w of this.wildmen) {
      if (!w.alive) continue;
      const d = Math.hypot(w.x - cx, w.z - cz);
      if (d <= radius) {
        const directHoming = isHoming && orb.homingTarget?.type === 'wildman' && orb.homingTarget.id === w.id;
        const kb = computeKnockbackVec(w.x, w.z, d, directHoming);
        this.launchWildmanAirborne(w, kb.vx, kb.vy, kb.vz, 14, orb.casterTeam);
        this.damageWildman(w, orb.damage, orb.casterTeam);
      }
    }

    // 5. Objectives, Towers & Nexus
    if (this.vault.alive && Math.hypot(this.vault.x - cx, this.vault.z - cz) <= radius + 1.8) {
      this.damageVault(orb.damage * 0.95, orb.casterTeam);
    }
    if (
      this.swampAltar.alive &&
      Math.hypot(this.swampAltar.gx - cx, this.swampAltar.gz - cz) <= radius + 2.2
    ) {
      this.damageSwampGuardian(orb.damage * 0.9, orb.casterTeam);
    }
    for (const t of this.towers) {
      if (t.alive && t.team === enemyTeam && Math.hypot(t.x - cx, t.z - cz) <= radius + 2.2) {
        this.damageTower(t, orb.damage * 0.72, orb.casterTeam);
      }
    }
    const enemyNx = this.nexuses[enemyTeam];
    if (Math.hypot(enemyNx.x - cx, enemyNx.z - cz) <= radius + 4.0) {
      this.damageNexus(enemyNx, orb.damage * 0.7);
    }
  }

  private queueLightningStrike(
    casterTeam: RiftTeam,
    isWater: boolean,
    x: number,
    z: number,
    delay: number,
    bounceDepth: number,
    hitKeys: Set<string>,
    casterLevel: number,
  ): void {
    const group = new THREE.Group();
    const gy = Math.max(this.terrain.waterY + 0.16, this.terrain.getHeight(x, z) + 0.24);
    const ringHex = isWater ? 0x38bdf8 : 0x7dd3fc;

    const outerGeo = new THREE.RingGeometry(LIGHTNING_SPLASH_RADIUS * 0.88, LIGHTNING_SPLASH_RADIUS, 40);
    outerGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: ringHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerRing.scale.setScalar(1.18);
    outerRing.renderOrder = 16;
    group.add(outerRing);

    const innerGeo = new THREE.RingGeometry(LIGHTNING_KILL_RADIUS * 0.75, LIGHTNING_KILL_RADIUS, 28);
    innerGeo.rotateX(-Math.PI / 2);
    const innerRing = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    innerRing.position.y = 0.04;
    innerRing.renderOrder = 17;
    group.add(innerRing);

    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
      );
      sp.position.y = 0.55;
      group.add(sp);
      sparks.push(sp);
    }

    group.position.set(x, gy, z);
    this.scene.add(group);

    this.activeLightningStrikes.push({
      casterTeam,
      isWater,
      x,
      z,
      delay,
      totalDelay: Math.max(0.08, delay),
      bounceDepth,
      hitKeys,
      casterLevel,
      group,
      outerRing,
      innerRing,
      sparks,
    });
  }

  private updateLightningStrikes(dt: number): void {
    const keep: ActiveLightningStrike[] = [];
    const ready: ActiveLightningStrike[] = [];

    for (const strike of this.activeLightningStrikes) {
      strike.delay -= dt;
      if (strike.delay <= 0) {
        ready.push(strike);
        continue;
      }

      const progress = 1 - strike.delay / strike.totalDelay;
      const gy = Math.max(this.terrain.waterY + 0.16, this.terrain.getHeight(strike.x, strike.z) + 0.24);
      strike.group.position.set(strike.x, gy, strike.z);

      // Authentic shrinking outer telegraph (1.18 -> 0.32) + pulsing core + 4 orbiting sparks
      const outerScale = 1.18 + (0.32 - 1.18) * progress;
      strike.outerRing.scale.set(outerScale, outerScale, 1);
      const pulse = 0.92 + Math.sin(this.simTime * 26) * 0.16;
      strike.innerRing.scale.set(pulse, pulse, 1);

      const orbitR = LIGHTNING_SPLASH_RADIUS * Math.max(0.32, outerScale);
      for (let i = 0; i < strike.sparks.length; i++) {
        const ang = this.simTime * 11 + (i * Math.PI) / 2;
        strike.sparks[i].position.set(Math.cos(ang) * orbitR, 0.55 + Math.sin(ang * 2) * 0.2, Math.sin(ang) * orbitR);
      }

      keep.push(strike);
    }

    this.activeLightningStrikes = keep;

    for (const strike of ready) {
      this.disposeGroupFromScene(strike.group);
      this.resolveLightningImpact(strike);
    }
  }

  private resolveLightningImpact(strike: ActiveLightningStrike): void {
    const cx = strike.x;
    const cz = strike.z;
    const enemyTeam: RiftTeam = strike.casterTeam === 'blue' ? 'red' : 'blue';
    const groundY = Math.max(this.terrain.waterY + 0.15, this.terrain.getHeight(cx, cz));

    const coreColor = strike.isWater ? 0x67e8f9 : 0xe0f2fe;
    const glowColor = strike.isWater ? 0x0ea5e9 : 0x38bdf8;
    this.spawnLightningBoltVfx(cx, groundY, cz, coreColor, glowColor);
    this.spawnShockRing(cx, groundY + 0.3, cz, coreColor, 1.2, LIGHTNING_SPLASH_RADIUS * 1.25, 0.42);
    this.spawnBurst(cx, groundY + 0.8, cz, coreColor, 24, 13);

    if (strike.bounceDepth === 0) {
      this.sfx.playSpellCast('lightning');
    } else {
      this.sfx.playLightningBounce();
    }
    this.camCtrl.triggerShake(cx, cz, strike.bounceDepth === 0 ? 0.95 : 0.55, 0.45);

    const directShamanDmg = 132 + strike.casterLevel * 12;
    const splashDmg = 64 + strike.casterLevel * 6;
    const soakSec = strike.isWater ? WATER_BLAST_SOAK_DURATION : 0;

    // 1. Enemy Shaman
    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    if (enemyShaman.alive) {
      const d = Math.hypot(enemyShaman.x - cx, enemyShaman.z - cz);
      if (d <= LIGHTNING_KILL_RADIUS) {
        strike.hitKeys.add(`shaman_${enemyTeam}`);
        const ang = Math.atan2(enemyShaman.z - cz, enemyShaman.x - cx);
        this.launchShamanAirborne(
          enemyShaman,
          Math.cos(ang) * LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.72,
          BLAST_GENERAL_HOSTILE_VY,
          Math.sin(ang) * LIGHTNING_SPLASH_KNOCKBACK_SPEED * 0.72,
          18,
          strike.casterTeam,
          true,
        );
        if (soakSec > 0) enemyShaman.soakedSec = Math.max(enemyShaman.soakedSec, soakSec);
        this.damageShaman(enemyShaman, directShamanDmg, strike.casterTeam);
      } else if (d <= LIGHTNING_SPLASH_RADIUS) {
        strike.hitKeys.add(`shaman_${enemyTeam}`);
        const dirX = (enemyShaman.x - cx) / d;
        const dirZ = (enemyShaman.z - cz) / d;
        this.launchShamanAirborne(
          enemyShaman,
          dirX * LIGHTNING_SPLASH_KNOCKBACK_SPEED,
          BLAST_GENERAL_HOSTILE_VY,
          dirZ * LIGHTNING_SPLASH_KNOCKBACK_SPEED,
          16,
          strike.casterTeam,
          true,
        );
        if (soakSec > 0) enemyShaman.soakedSec = Math.max(enemyShaman.soakedSec, soakSec);
        this.damageShaman(enemyShaman, splashDmg, strike.casterTeam);
      }
    }

    // 2. Enemy Minions (direct core = lethal electrocution; splash ring = airborne knockback)
    for (const m of this.minions) {
      if (m.team !== enemyTeam || m.hp <= 0) continue;
      const d = Math.hypot(m.x - cx, m.z - cz);
      if (d <= LIGHTNING_KILL_RADIUS) {
        strike.hitKeys.add(`minion_${m.id}`);
        this.damageMinion(m, 260, strike.casterTeam);
      } else if (d <= LIGHTNING_SPLASH_RADIUS) {
        strike.hitKeys.add(`minion_${m.id}`);
        const dirX = d > 0.08 ? (m.x - cx) / d : 1;
        const dirZ = d > 0.08 ? (m.z - cz) / d : 0;
        this.launchMinionAirborne(
          m,
          dirX * LIGHTNING_SPLASH_KNOCKBACK_SPEED,
          LIGHTNING_SPLASH_LAUNCH_VY,
          dirZ * LIGHTNING_SPLASH_KNOCKBACK_SPEED,
          18,
          strike.casterTeam,
        );
        if (soakSec > 0) m.soakedSec = Math.max(m.soakedSec, soakSec);
        this.damageMinion(m, splashDmg, strike.casterTeam);
      }
    }

    // 3. Neutral Wildmen
    for (const w of this.wildmen) {
      if (!w.alive) continue;
      const d = Math.hypot(w.x - cx, w.z - cz);
      if (d <= LIGHTNING_KILL_RADIUS) {
        strike.hitKeys.add(`wildman_${w.id}`);
        this.damageWildman(w, 240, strike.casterTeam);
      } else if (d <= LIGHTNING_SPLASH_RADIUS) {
        strike.hitKeys.add(`wildman_${w.id}`);
        const dirX = d > 0.08 ? (w.x - cx) / d : 1;
        const dirZ = d > 0.08 ? (w.z - cz) / d : 0;
        this.launchWildmanAirborne(
          w,
          dirX * LIGHTNING_SPLASH_KNOCKBACK_SPEED,
          LIGHTNING_SPLASH_LAUNCH_VY,
          dirZ * LIGHTNING_SPLASH_KNOCKBACK_SPEED,
          16,
          strike.casterTeam,
        );
        this.damageWildman(w, splashDmg, strike.casterTeam);
      }
    }

    // 4. Structures & Neutral Bosses
    if (this.vault.alive && Math.hypot(this.vault.x - cx, this.vault.z - cz) <= LIGHTNING_SPLASH_RADIUS + 1.8) {
      this.damageVault(directShamanDmg * 0.9, strike.casterTeam);
    }
    if (
      this.swampAltar.alive &&
      Math.hypot(this.swampAltar.gx - cx, this.swampAltar.gz - cz) <= LIGHTNING_SPLASH_RADIUS + 2.2
    ) {
      this.damageSwampGuardian(directShamanDmg * 0.85, strike.casterTeam);
    }
    for (const t of this.towers) {
      if (t.alive && t.team === enemyTeam && Math.hypot(t.x - cx, t.z - cz) <= LIGHTNING_SPLASH_RADIUS + 2.4) {
        strike.hitKeys.add(`tower_${t.id}`);
        this.damageTower(t, directShamanDmg * 0.78, strike.casterTeam);
      }
    }
    const enemyNx = this.nexuses[enemyTeam];
    if (Math.hypot(enemyNx.x - cx, enemyNx.z - cz) <= LIGHTNING_SPLASH_RADIUS + 4.0) {
      this.damageNexus(enemyNx, directShamanDmg * 0.7);
    }

    // 5. Chain Lightning Bounce (up to LIGHTNING_MAX_BOUNCES = 2, matching src/game/general.ts)
    if (strike.bounceDepth < LIGHTNING_MAX_BOUNCES) {
      const candidates: Array<{ key: string; x: number; z: number; dist: number }> = [];
      const consider = (key: string, x: number, z: number) => {
        if (strike.hitKeys.has(key)) return;
        const d = Math.hypot(x - cx, z - cz);
        if (d >= 1.4 && d <= LIGHTNING_BOUNCE_MAX_DIST + 1.2) {
          candidates.push({ key, x, z, dist: d });
        }
      };

      if (enemyShaman.alive) consider(`shaman_${enemyTeam}`, enemyShaman.x, enemyShaman.z);
      for (const m of this.minions) {
        if (m.team === enemyTeam && m.hp > 0) consider(`minion_${m.id}`, m.x, m.z);
      }
      for (const w of this.wildmen) {
        if (w.alive) consider(`wildman_${w.id}`, w.x, w.z);
      }
      for (const t of this.towers) {
        if (t.alive && t.team === enemyTeam) consider(`tower_${t.id}`, t.x, t.z);
      }

      if (candidates.length > 0) {
        // Prefer targets inside the classic 4.6..7.4 bounce ring first
        const inBand = candidates.filter(
          (c) => c.dist >= LIGHTNING_BOUNCE_MIN_DIST && c.dist <= LIGHTNING_BOUNCE_MAX_DIST,
        );
        const pool = inBand.length > 0 ? inBand : candidates;
        pool.sort((a, b) => a.dist - b.dist);
        const next = pool[0];
        strike.hitKeys.add(next.key);
        this.queueLightningStrike(
          strike.casterTeam,
          strike.isWater,
          next.x,
          next.z,
          LIGHTNING_BOUNCE_DELAY,
          strike.bounceDepth + 1,
          strike.hitKeys,
          strike.casterLevel,
        );
      }
    }
  }

  private spawnErodeHazard(
    casterTeam: RiftTeam,
    isWater: boolean,
    x: number,
    z: number,
    radius: number,
  ): void {
    const group = new THREE.Group();
    const gy = Math.max(this.terrain.waterY + 0.14, this.terrain.getHeight(x, z) + 0.18);

    const discGeo = new THREE.CircleGeometry(radius * 0.82, 36);
    discGeo.rotateX(-Math.PI / 2);
    const discMesh = new THREE.Mesh(
      discGeo,
      new THREE.MeshBasicMaterial({
        color: isWater ? 0x0284c7 : 0x785a3a,
        transparent: true,
        opacity: isWater ? 0.36 : 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    discMesh.renderOrder = 12;
    group.add(discMesh);

    const foamGeo = new THREE.RingGeometry(radius * 0.7, radius * 0.86, 40);
    foamGeo.rotateX(-Math.PI / 2);
    const foamRing = new THREE.Mesh(
      foamGeo,
      new THREE.MeshBasicMaterial({
        color: isWater ? 0xbae6fd : 0xd6b47c,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    foamRing.position.y = 0.06;
    foamRing.renderOrder = 13;
    group.add(foamRing);

    const outerGeo = new THREE.RingGeometry(radius * 0.92, radius, 44);
    outerGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: isWater ? 0x38bdf8 : 0x06b6d4,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerRing.position.y = 0.09;
    outerRing.renderOrder = 14;
    group.add(outerRing);

    group.position.set(x, gy, z);
    this.scene.add(group);

    this.activeErodeHazards.push({
      casterTeam,
      isWater,
      x,
      z,
      radius,
      elapsed: 0,
      duration: ERODE_DURATION_SEC,
      pulsesDone: 0,
      seed: Math.floor(Math.random() * 10000),
      group,
      discMesh,
      foamRing,
      outerRing,
    });
  }

  private updateErodeHazards(dt: number): void {
    const keep: ActiveErodeHazard[] = [];
    const pulseInterval = ERODE_DURATION_SEC / ERODE_PULSE_COUNT;

    for (const h of this.activeErodeHazards) {
      h.elapsed += dt;
      if (h.elapsed >= h.duration) {
        this.disposeGroupFromScene(h.group);
        continue;
      }

      const gy = Math.max(this.terrain.waterY + 0.14, this.terrain.getHeight(h.x, h.z) + 0.18);
      h.group.position.set(h.x, gy, h.z);
      const remain = 1 - h.elapsed / h.duration;
      const swirl = 0.94 + Math.sin(this.simTime * 7.5 + h.seed) * 0.07;
      h.foamRing.rotation.y += dt * (h.isWater ? 1.8 : 0.9);
      h.foamRing.scale.set(swirl, swirl, 1);
      h.outerRing.rotation.y -= dt * 1.1;
      (h.discMesh.material as THREE.MeshBasicMaterial).opacity =
        (h.isWater ? 0.36 : 0.24) * Math.min(1, remain * 2.5);
      (h.foamRing.material as THREE.MeshBasicMaterial).opacity = 0.72 * Math.min(1, remain * 2.5);
      (h.outerRing.material as THREE.MeshBasicMaterial).opacity = 0.82 * Math.min(1, remain * 2.5);

      const expectedPulses = Math.min(
        ERODE_PULSE_COUNT,
        Math.floor(h.elapsed / pulseInterval) + 1,
      );
      while (h.pulsesDone < expectedPulses) {
        const res = this.terrain.castErodePulse(h.x, h.z, h.radius, this.simTime, {
          stepStrength: ERODE_STEP_STRENGTH,
          pulseIndex: h.pulsesDone,
          seed: h.seed,
        });
        h.pulsesDone += 1;

        if (h.casterTeam === 'blue') this.lastSinkCastByBlueTime = this.simTime;
        else this.lastSinkCastByRedTime = this.simTime;

        const surfY = Math.max(this.terrain.waterY + 0.25, this.terrain.getHeight(h.x, h.z) + 0.35);
        this.spawnBurst(
          h.x + (Math.random() - 0.5) * h.radius * 0.7,
          surfY,
          h.z + (Math.random() - 0.5) * h.radius * 0.7,
          h.isWater ? 0x38bdf8 : 0x8d6e4c,
          h.isWater ? 6 : 5,
          6.8,
        );

        if (res.sunkToWater) {
          this.sfx.playWaterSplash();
          const splashPts = res.submergedPoints.slice(0, 4);
          for (const sp of splashPts) {
            this.spawnShockRing(sp.x, this.terrain.waterY + 0.2, sp.z, 0x7dd3fc, 0.7, 2.8, 0.42);
            this.spawnBurst(sp.x, this.terrain.waterY + 0.35, sp.z, 0x38bdf8, 5, 7.2);
          }
        }

        // Immediately drown Shamans & Minions (Knights/Firewarriors) sunk into water by Erode
        for (const shaman of [this.blueShaman, this.redShaman]) {
          if (!shaman.alive) continue;
          if (Math.hypot(shaman.x - h.x, shaman.z - h.z) > h.radius + 1.0) continue;
          const groundY = this.terrain.getHeight(shaman.x, shaman.z);
          if (
            groundY <= this.terrain.waterY - WATER_SUBMERGE_THRESHOLD &&
            (!shaman.airborne || shaman.y <= this.terrain.waterY + 0.15)
          ) {
            this.drownShaman(
              shaman,
              h.casterTeam,
              `${shaman.team === 'blue' ? 'Blue' : 'Red'} Shaman was sunk into the water by Erode and drowned!`,
            );
          }
        }
        for (const m of this.minions) {
          if (m.hp <= 0) continue;
          if (Math.hypot(m.x - h.x, m.z - h.z) > h.radius + 1.0) continue;
          const groundY = this.terrain.getHeight(m.x, m.z);
          if (
            groundY <= this.terrain.waterY - WATER_SUBMERGE_THRESHOLD &&
            (!m.airborne || m.y <= this.terrain.waterY + 0.15)
          ) {
            this.sfx.playWaterSplash();
            this.spawnBurst(m.x, this.terrain.waterY + 0.35, m.z, 0x38bdf8, 10, 7.2);
            if (h.casterTeam === 'blue' && m.team === 'red') {
              this.blueShaman.cs += 1;
              this.grantXp(this.blueShaman, 22);
            } else if (h.casterTeam === 'red' && m.team === 'blue') {
              this.redShaman.cs += 1;
              this.grantXp(this.redShaman, 22);
            }
            m.hp = 0;
          }
        }

        // Water Shaman Erode also briefly slows enemy units wading inside the flooded basin
        if (h.isWater) {
          const enemyTeam: RiftTeam = h.casterTeam === 'blue' ? 'red' : 'blue';
          const es = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
          if (es.alive && Math.hypot(es.x - h.x, es.z - h.z) <= h.radius) {
            es.soakedSec = Math.max(es.soakedSec, 1.2);
          }
          for (const m of this.minions) {
            if (m.team === enemyTeam && m.hp > 0 && Math.hypot(m.x - h.x, m.z - h.z) <= h.radius) {
              m.soakedSec = Math.max(m.soakedSec, 1.2);
            }
          }
        }
      }

      keep.push(h);
    }

    this.activeErodeHazards = keep;
  }

  private spawnShockRing(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxLife: number,
  ): void {
    const geo = new THREE.RingGeometry(0.76, 1.0, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(startScale, startScale, 1);
    mesh.renderOrder = 16;
    this.scene.add(mesh);
    this.transientRings.push({ mesh, life: 0, maxLife, startScale, endScale });
  }

  private spawnLightningBoltVfx(
    x: number,
    groundY: number,
    z: number,
    coreColor: number,
    glowColor: number,
  ): void {
    const group = new THREE.Group();
    const skyY = groundY + 34;
    const segments = 7;
    let prev = new THREE.Vector3(x + (Math.random() - 0.5) * 3.2, skyY, z + (Math.random() - 0.5) * 3.2);

    const coreMat = new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 1 });
    const glowMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    for (let i = 1; i <= segments; i++) {
      const frac = i / segments;
      const jitter = i === segments ? 0 : (1 - frac * 0.55) * 2.2;
      const next = new THREE.Vector3(
        x + (Math.random() - 0.5) * jitter * 2,
        skyY - (skyY - groundY) * frac,
        z + (Math.random() - 0.5) * jitter * 2,
      );
      const segVec = new THREE.Vector3().subVectors(next, prev);
      const segLen = segVec.length();
      const mid = new THREE.Vector3().addVectors(prev, next).multiplyScalar(0.5);
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        segVec.clone().normalize(),
      );

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, segLen, 6), coreMat);
      core.position.copy(mid);
      core.quaternion.copy(q);
      group.add(core);

      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, segLen, 6), glowMat);
      glow.position.copy(mid);
      glow.quaternion.copy(q);
      group.add(glow);

      prev = next;
    }

    const impactFlash = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }),
    );
    impactFlash.position.set(x, groundY + 0.6, z);
    group.add(impactFlash);

    this.scene.add(group);
    this.transientBolts.push({ group, life: 0, maxLife: 0.42 });
  }

  private dealCataclysmDamage(
    caster: ShamanEntity,
    cx: number,
    cz: number,
    radius: number,
    dmg: number,
  ): void {
    const enemyTeam: RiftTeam = caster.team === 'blue' ? 'red' : 'blue';
    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    if (enemyShaman.alive && Math.hypot(enemyShaman.x - cx, enemyShaman.z - cz) <= radius) {
      this.damageShaman(enemyShaman, dmg, caster.team);
    }
    for (const m of this.minions) {
      if (m.team === enemyTeam && Math.hypot(m.x - cx, m.z - cz) <= radius) {
        this.damageMinion(m, dmg, caster.team);
      }
    }
    for (const t of this.towers) {
      if (t.alive && t.team === enemyTeam && Math.hypot(t.x - cx, t.z - cz) <= radius + 2) {
        this.damageTower(t, dmg * 0.9, caster.team);
      }
    }
  }

  private spawnProjectile(
    team: RiftTeam | 'neutral',
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    speed: number,
    colorHex: number,
    radius: number,
  ): void {
    const dist = Math.hypot(tx - sx, ty - sy, tz - sz) || 1;
    const travelTime = dist / speed;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 8, 8),
      new THREE.MeshBasicMaterial({ color: colorHex }),
    );
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);

    this.projectiles.push({
      team,
      x: sx,
      y: sy,
      z: sz,
      vx: (tx - sx) / travelTime,
      vy: (ty - sy) / travelTime,
      vz: (tz - sz) / travelTime,
      life: 0,
      maxLife: Math.min(1.4, travelTime),
      mesh,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 }),
      );
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: speed * (0.45 + Math.random() * 0.65),
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        gravity: 19,
      });
    }
  }

  private pushBanner(text: string, tone: 'info' | 'blue' | 'red' | 'gold'): void {
    this.bannerCounter += 1;
    this.activeBanner = { text, tone, id: this.bannerCounter };
    this.bannerRemainingSec = 4.8;
  }

  // --- Damage & Drowning ---

  private damageShaman(target: ShamanEntity, dmg: number, killerTeam?: RiftTeam): void {
    if (!target.alive) return;
    target.hp -= dmg;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.deaths += 1;
      target.respawnSec = 10 + target.level * 1.5;
      target.targetPos = null;
      target.group.visible = false;
      this.sfx.playGeneralDeath();
      this.spawnBurst(
        target.x,
        target.y + 2,
        target.z,
        target.team === 'blue' ? 0x38bdf8 : 0xf43f5e,
        22,
        10,
      );

      if (killerTeam && killerTeam !== target.team) {
        const killer = killerTeam === 'blue' ? this.blueShaman : this.redShaman;
        killer.kills += 1;
        this.grantXp(killer, 95);
      }
      this.pushBanner(
        target.team === 'blue'
          ? 'Your Shaman fell — Reincarnating at Shaman Spawn...'
          : 'Enemy Red Shaman slain!',
        target.team === 'blue' ? 'red' : 'blue',
      );
    }
  }

  private drownShaman(
    target: ShamanEntity,
    explicitKillerTeam?: RiftTeam,
    customBanner?: string,
  ): void {
    if (!target.alive) return;
    this.sfx.playWaterSplash();
    this.spawnBurst(target.x, this.terrain.waterY + 0.5, target.z, 0x38bdf8, 26, 12);
    const killerTeam: RiftTeam | undefined =
      explicitKillerTeam && explicitKillerTeam !== target.team
        ? explicitKillerTeam
        : target.team === 'red' && this.simTime - this.lastSinkCastByBlueTime < 6
          ? 'blue'
          : target.team === 'blue' && this.simTime - this.lastSinkCastByRedTime < 6
            ? 'red'
            : undefined;
    this.damageShaman(target, 99999, killerTeam);
    this.pushBanner(
      customBanner ?? `${target.team === 'blue' ? 'Blue' : 'Red'} Shaman drowned in the water!`,
      target.team === 'blue' ? 'red' : 'blue',
    );
  }

  private damageMinion(m: MinionEntity, dmg: number, killerTeam?: RiftTeam): void {
    if (m.hp <= 0) return;
    let remaining = dmg;
    if (m.shield > 0) {
      const absorbed = Math.min(m.shield, remaining);
      m.shield -= absorbed;
      remaining -= absorbed;
    }
    m.hp -= remaining;
    if (m.hp <= 0) {
      m.hp = 0;
      if (killerTeam === 'blue' && m.team === 'red') {
        this.blueShaman.cs += 1;
        this.grantXp(this.blueShaman, 18);
      } else if (killerTeam === 'red' && m.team === 'blue') {
        this.redShaman.cs += 1;
        this.grantXp(this.redShaman, 18);
      }
    }
  }

  private damageTower(t: TowerEntity, dmg: number, killerTeam: RiftTeam): void {
    if (!t.alive) return;
    t.hp -= dmg;
    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      t.group.visible = false;
      this.sfx.playThreeBellAlarm();
      this.spawnBurst(t.x, t.y + 3, t.z, 0xf59e0b, 28, 12);
      const killer = killerTeam === 'blue' ? this.blueShaman : this.redShaman;
      this.grantXp(killer, 110);
      this.pushBanner(
        `${t.team === 'blue' ? 'Blue' : 'Red'} ${t.lane.toUpperCase()} Drum Tower destroyed!`,
        killerTeam,
      );
    }
  }

  private damageNexus(nx: NexusEntity, dmg: number): void {
    if (this.matchResult !== 'playing') return;
    nx.hp = Math.max(0, nx.hp - dmg);
    nx.hpBar.setRatio(nx.hp / nx.maxHp);
    if (nx.hp <= 0) {
      this.spawnBurst(nx.x, nx.y + 4, nx.z, nx.team === 'blue' ? 0x38bdf8 : 0xf43f5e, 45, 16);
      this.matchResult = nx.team === 'red' ? 'victory' : 'defeat';
      this.pushBanner(
        this.matchResult === 'victory'
          ? 'VICTORY — Enemy Shaman Spawn Reincarnation Site shattered!'
          : 'DEFEAT — Your Shaman Spawn Reincarnation Site fell!',
        this.matchResult === 'victory' ? 'blue' : 'red',
      );
      this.emitHud();
    }
  }

  // --- Main Loop ---

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (this.contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.matchResult === 'playing') {
      this.simTime += dt;
      this.stepSimulation(dt);
    }

    this.camCtrl.update(dt);
    this.updateVisualPreviews(dt);
    this.updateSpriteBillboardsAndAnimations();
    this.orientHpBars();

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private stepSimulation(dt: number): void {
    this.terrain.update(dt, this.simTime);
    this.trees.update(dt, this.simTime);

    if (this.bannerRemainingSec > 0) {
      this.bannerRemainingSec -= dt;
      if (this.bannerRemainingSec <= 0) this.activeBanner = null;
    }

    this.nextWaveTimer -= dt;
    if (this.nextWaveTimer <= 0) {
      this.spawnMinionWave();
      this.nextWaveTimer = WAVE_INTERVAL_SEC;
    }

    this.updateShaman(this.blueShaman, dt, false);
    this.updateShaman(this.redShaman, dt, true);
    this.updateMinions(dt);
    this.updateTowers(dt);

    for (const team of ['blue', 'red'] as const) {
      const nx = this.nexuses[team];
      nx.y = this.terrain.getHeight(nx.x, nx.z);
      nx.group.position.y = nx.y;
    }

    this.updateObjectives(dt);
    this.updateSpellOrbs(dt);
    this.updateLightningStrikes(dt);
    this.updateErodeHazards(dt);
    this.updateShockwaves(dt);
    this.updateProjectiles(dt);
    this.updateManaCrystals(dt);
    this.updateParticles(dt);
    this.updateTransientVfx(dt);
  }

  private updateShaman(s: ShamanEntity, dt: number, isAi: boolean): void {
    (Object.keys(s.cooldowns) as RiftSpellId[]).forEach((k) => {
      if (s.cooldowns[k] > 0) s.cooldowns[k] = Math.max(0, s.cooldowns[k] - dt);
    });
    if (s.castAnimTimer > 0) s.castAnimTimer = Math.max(0, s.castAnimTimer - dt);

    if (!s.alive) {
      s.respawnSec -= dt;
      if (s.respawnSec <= 0) {
        const home = s.team === 'blue' ? BLUE_BASE_POS : RED_BASE_POS;
        s.x = home.x + (s.team === 'blue' ? 8 : -8);
        s.z = home.z + (s.team === 'blue' ? -8 : 8);
        s.y = this.terrain.getHeight(s.x, s.z);
        s.hp = s.maxHp;
        s.mana = s.maxMana;
        s.alive = true;
        s.respawnSec = 0;
        s.airborne = false;
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
        s.fallDamage = 0;
        s.airborneByTeam = null;
        s.airborneHostile = false;
        s.group.visible = true;
        s.group.position.set(s.x, s.y, s.z);
        s.shadowMesh.position.y = 0.08;
        this.sfx.playReincarnate();
        this.spawnBurst(s.x, s.y + 2, s.z, s.team === 'blue' ? 0x38bdf8 : 0xf43f5e, 18, 8);
      }
      return;
    }

    const home = s.team === 'blue' ? BLUE_BASE_POS : RED_BASE_POS;
    const atBase = Math.hypot(s.x - home.x, s.z - home.z) < 16;
    s.mana = Math.min(s.maxMana, s.mana + (atBase ? 26 : 5.8 + s.level * 0.5) * dt);
    s.hp = Math.min(s.maxHp, s.hp + (atBase ? 48 : 3.2) * dt);

    if (s.windBuffSec > 0) s.windBuffSec = Math.max(0, s.windBuffSec - dt);
    if (s.soakedSec > 0) s.soakedSec = Math.max(0, s.soakedSec - dt);
    if (s.earthBuffSec > 0) {
      s.earthBuffSec = Math.max(0, s.earthBuffSec - dt);
      s.earthStepCooldown -= dt;
      if (s.earthStepCooldown <= 0 && !s.airborne) {
        this.terrain.raiseEarthwalkerStep(s.x, s.z, this.simTime);
        s.earthStepCooldown = 0.2;
      }
    }
    s.windAura.visible = s.windBuffSec > 0;
    s.earthAura.visible = s.earthBuffSec > 0;
    if (s.windAura.visible) s.windAura.rotation.z += dt * 3.0;
    if (s.earthAura.visible) s.earthAura.rotation.z -= dt * 2.2;

    // Airborne 3D ballistic arc physics (matches src/game/general.ts)
    if (s.airborne) {
      s.isMoving = false;
      s.x = Math.max(RIFT_MAP_BOUNDS.minX + 4, Math.min(RIFT_MAP_BOUNDS.maxX - 4, s.x + s.vx * dt));
      s.z = Math.max(RIFT_MAP_BOUNDS.minZ + 4, Math.min(RIFT_MAP_BOUNDS.maxZ - 4, s.z + s.vz * dt));
      s.vy -= BLAST_GRAVITY * dt;
      s.y += s.vy * dt;

      const groundY = this.terrain.getHeight(s.x, s.z);
      const overWater = groundY <= this.terrain.waterY - WATER_SUBMERGE_THRESHOLD;
      const landingFloor = overWater ? this.terrain.waterY : groundY;
      if (s.y <= landingFloor && s.vy <= 0) {
        s.airborne = false;
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
        s.y = overWater ? this.terrain.waterY : groundY;
        s.shadowMesh.position.y = 0.08;
        const fDmg = s.fallDamage;
        const byTeam = s.airborneByTeam;
        s.fallDamage = 0;
        s.airborneByTeam = null;
        s.airborneHostile = false;

        if (overWater) {
          s.group.position.set(s.x, this.terrain.waterY, s.z);
          if (byTeam === 'blue') this.lastSinkCastByBlueTime = this.simTime;
          else if (byTeam === 'red') this.lastSinkCastByRedTime = this.simTime;
          this.drownShaman(
            s,
            byTeam ?? undefined,
            `${s.team === 'blue' ? 'Blue' : 'Red'} Shaman was blasted into the water and drowned!`,
          );
          return;
        }
        if (fDmg > 0) {
          this.spawnBurst(s.x, groundY + 0.3, s.z, 0xd6b47c, 6, 4.5);
          this.damageShaman(s, fDmg, byTeam ?? undefined);
        }
      } else {
        const shadowBaseY = Math.max(groundY, this.terrain.waterY + 0.05);
        s.shadowMesh.position.y = shadowBaseY - s.y + 0.08;
      }

      s.group.position.set(s.x, s.y, s.z);
      s.hpBar.setRatio(s.hp / s.maxHp);
      return;
    }

    if (isAi) this.stepRedShamanAi(s, dt);

    // Player walk-into-range pending spell execution (matches src/game/general.ts)
    if (!isAi && this.pendingSpellOrder) {
      const order = this.pendingSpellOrder;
      const effRange = this.getEffectiveSpellCastRange(s, order.spellId, order.x, order.z);
      const distToOrder = Math.hypot(order.x - s.x, order.z - s.z);
      if (distToOrder <= effRange - 0.4) {
        this.pendingSpellOrder = null;
        s.targetPos = null;
        const cast = this.tryCastSpell(s, order.spellId, order.x, order.z);
        if (cast && !order.keepArmed) this.activeSpell = null;
        this.emitHud();
      }
    }

    s.isMoving = false;
    if (s.targetPos) {
      const dx = s.targetPos.x - s.x;
      const dz = s.targetPos.z - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.7) {
        s.targetPos = null;
      } else {
        const shallow = this.terrain.isShallowWater(s.x, s.z);
        const windMult = s.windBuffSec > 0 ? 1.45 : 1.0;
        const riverPenalty = shallow && s.windBuffSec <= 0 ? 0.78 : 1.0;
        const soakMult = s.soakedSec > 0 ? WATER_BLAST_SOAK_SPEED_MULT : 1.0;
        const speed = s.baseMoveSpeed * windMult * riverPenalty * soakMult;
        const step = Math.min(dist, speed * dt);
        const nx = s.x + (dx / dist) * step;
        const nz = s.z + (dz / dist) * step;
        const nextH = this.terrain.getHeight(nx, nz);

        const blockedByWater = nextH < this.terrain.waterY - (DROWN_DEPTH_THRESHOLD - 0.05) && s.earthBuffSec <= 0;
        const steepWall = nextH - s.y > 1.85;
        if (!blockedByWater && !steepWall) {
          s.x = Math.max(RIFT_MAP_BOUNDS.minX + 4, Math.min(RIFT_MAP_BOUNDS.maxX - 4, nx));
          s.z = Math.max(RIFT_MAP_BOUNDS.minZ + 4, Math.min(RIFT_MAP_BOUNDS.maxZ - 4, nz));
          s.faceDirX = dx / dist;
          s.faceDirZ = dz / dist;
          s.isMoving = true;
        } else {
          const alt1X = s.x + (-dz / dist) * step;
          const alt1Z = s.z + (dx / dist) * step;
          if (this.terrain.getHeight(alt1X, alt1Z) >= this.terrain.waterY - (DROWN_DEPTH_THRESHOLD - 0.05)) {
            s.x = alt1X;
            s.z = alt1Z;
            s.isMoving = true;
          } else {
            s.targetPos = null;
          }
        }
      }
    }

    s.y = this.terrain.getHeight(s.x, s.z);
    s.shadowMesh.position.y = 0.08;
    s.group.position.set(s.x, s.y, s.z);
    s.hpBar.setRatio(s.hp / s.maxHp);

    if (s.y < this.terrain.waterY - DROWN_DEPTH_THRESHOLD && s.earthBuffSec <= 0) {
      this.drownShaman(s);
      return;
    }

    // Matches the regular game: a General/Shaman never shoots on its own —
    // combat from a Shaman only happens through an explicit spell cast
    // (player click, walk-into-range pending order, or AI spell order).
    s.attackCooldown -= dt;
  }

  private stepRedShamanAi(ai: ShamanEntity, dt: number): void {
    ai.aiThinkTimer -= dt;
    if (ai.aiThinkTimer > 0) return;
    ai.aiThinkTimer = 0.65;

    if (ai.hp < ai.maxHp * 0.34) {
      ai.targetPos = { x: RED_BASE_POS.x - 6, z: RED_BASE_POS.z + 6 };
      return;
    }

    if (ai.relic && this.blueShaman.alive) {
      this.tryCastSpell(ai, 'cataclysm', this.blueShaman.x, this.blueShaman.z);
      return;
    }

    if (
      this.stoneHead.cooldownSec <= 0 &&
      Math.hypot(ai.x - this.stoneHead.x, ai.z - this.stoneHead.z) < 38
    ) {
      ai.targetPos = { x: this.stoneHead.x, z: this.stoneHead.z };
    } else if (
      this.blueShaman.alive &&
      Math.hypot(ai.x - this.blueShaman.x, ai.z - this.blueShaman.z) < 30
    ) {
      if (ai.cooldowns.lightning <= 0 && ai.mana >= 38 && Math.random() < 0.4) {
        this.tryCastSpell(ai, 'lightning', this.blueShaman.x, this.blueShaman.z);
      } else if (ai.cooldowns.blast <= 0 && ai.mana >= 20 && Math.random() < 0.65) {
        this.tryCastSpell(ai, 'blast', this.blueShaman.x, this.blueShaman.z);
      } else if (ai.cooldowns.erode <= 0 && ai.mana >= 30 && Math.random() < 0.25) {
        this.tryCastSpell(ai, 'erode', this.blueShaman.x, this.blueShaman.z);
      }
      const dx = ai.x - this.blueShaman.x;
      const dz = ai.z - this.blueShaman.z;
      const dist = Math.hypot(dx, dz) || 1;
      ai.targetPos = {
        x: this.blueShaman.x + (dx / dist) * 10,
        z: this.blueShaman.z + (dz / dist) * 10,
      };
    } else {
      const blueMidOuter = this.towers.find((t) => t.id === 'blue_mid_1' && t.alive);
      if (blueMidOuter) {
        const dTower = Math.hypot(blueMidOuter.x - ai.x, blueMidOuter.z - ai.z);
        if (
          dTower < 32 &&
          ai.cooldowns.erode <= 0 &&
          this.terrain.getHeight(blueMidOuter.x, blueMidOuter.z) > this.terrain.waterY + 2.2
        ) {
          this.tryCastSpell(ai, 'erode', blueMidOuter.x, blueMidOuter.z);
        }
        ai.targetPos = { x: blueMidOuter.x + 14, z: blueMidOuter.z - 14 };
      } else {
        ai.targetPos = { x: -12, z: -WORLD_NORTH_SHIFT + 12 };
      }
    }
  }

  private updateMinions(dt: number): void {
    const aliveList: MinionEntity[] = [];

    for (const m of this.minions) {
      if (m.hp <= 0) {
        this.scene.remove(m.group);
        m.spriteGeo.dispose();
        continue;
      }

      if (m.airborne) {
        m.x = Math.max(RIFT_MAP_BOUNDS.minX + 4, Math.min(RIFT_MAP_BOUNDS.maxX - 4, m.x + m.vx * dt));
        m.z = Math.max(RIFT_MAP_BOUNDS.minZ + 4, Math.min(RIFT_MAP_BOUNDS.maxZ - 4, m.z + m.vz * dt));
        m.vy -= BLAST_GRAVITY * dt;
        m.y += m.vy * dt;
        const groundY = this.terrain.getHeight(m.x, m.z);
        const overWater = groundY <= this.terrain.waterY - WATER_SUBMERGE_THRESHOLD;
        const landingFloor = overWater ? this.terrain.waterY : groundY;

        if (m.y <= landingFloor && m.vy <= 0) {
          m.airborne = false;
          m.vx = 0;
          m.vy = 0;
          m.vz = 0;
          m.y = overWater ? this.terrain.waterY : groundY;
          m.shadowMesh.position.y = 0.08;
          const fDmg = m.fallDamage;
          const byTeam = m.airborneByTeam;
          m.fallDamage = 0;
          m.airborneByTeam = null;

          if (overWater) {
            this.sfx.playWaterSplash();
            this.spawnBurst(m.x, this.terrain.waterY + 0.35, m.z, 0x38bdf8, 10, 7.2);
            if (byTeam === 'blue' && m.team === 'red') {
              this.blueShaman.cs += 1;
              this.grantXp(this.blueShaman, 22);
            } else if (byTeam === 'red' && m.team === 'blue') {
              this.redShaman.cs += 1;
              this.grantXp(this.redShaman, 22);
            }
            this.scene.remove(m.group);
            m.spriteGeo.dispose();
            continue;
          }
          if (fDmg > 0) {
            this.damageMinion(m, fDmg, byTeam ?? undefined);
            if (m.hp <= 0) {
              this.scene.remove(m.group);
              m.spriteGeo.dispose();
              continue;
            }
          }
        } else {
          const shadowBaseY = Math.max(groundY, this.terrain.waterY + 0.05);
          m.shadowMesh.position.y = shadowBaseY - m.y + 0.08;
        }
        m.group.position.set(m.x, m.y, m.z);
        m.hpBar.setRatio(m.hp / m.maxHp, m.shield / m.maxHp);
        aliveList.push(m);
        continue;
      }

      m.y = this.terrain.getHeight(m.x, m.z);
      m.shadowMesh.position.y = 0.08;
      if (m.y < this.terrain.waterY - DROWN_DEPTH_THRESHOLD) {
        this.spawnBurst(m.x, this.terrain.waterY + 0.35, m.z, 0x38bdf8, 8, 6.5);
        if (m.team === 'red' && this.simTime - this.lastSinkCastByBlueTime < 6) {
          this.blueShaman.cs += 1;
          this.grantXp(this.blueShaman, 22);
        } else if (m.team === 'blue' && this.simTime - this.lastSinkCastByRedTime < 6) {
          this.redShaman.cs += 1;
          this.grantXp(this.redShaman, 22);
        }
        this.scene.remove(m.group);
        m.spriteGeo.dispose();
        continue;
      }

      aliveList.push(m);
      m.attackCooldown -= dt;
      if (m.attackAnimTimer > 0) m.attackAnimTimer = Math.max(0, m.attackAnimTimer - dt);
      if (m.soakedSec > 0) m.soakedSec = Math.max(0, m.soakedSec - dt);
      m.shieldRing.visible = m.shield > 0;
      m.hpBar.setRatio(m.hp / m.maxHp, m.shield / m.maxHp);

      const enemyTeam: RiftTeam = m.team === 'blue' ? 'red' : 'blue';

      let engageX = 0;
      let engageZ = 0;
      let engageY = 0;
      let engageDist = Infinity;
      let attackFn: (() => void) | null = null;
      let extraRange = 0;

      for (const other of this.minions) {
        if (other.team !== enemyTeam || other.hp <= 0) continue;
        const d = Math.hypot(other.x - m.x, other.z - m.z);
        if (d < 15 && d < engageDist) {
          engageDist = d;
          engageX = other.x;
          engageZ = other.z;
          engageY = other.y;
          extraRange = 0;
          attackFn = () => this.damageMinion(other, m.damage);
        }
      }

      if (!attackFn) {
        for (const t of this.towers) {
          if (!t.alive || t.team !== enemyTeam) continue;
          const d = Math.hypot(t.x - m.x, t.z - m.z);
          if (d < 17 && d < engageDist) {
            engageDist = d;
            engageX = t.x;
            engageZ = t.z;
            engageY = t.y;
            extraRange = 2.6;
            attackFn = () => this.damageTower(t, m.damage, m.team);
          }
        }
      }

      if (!attackFn) {
        const es = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
        if (es.alive) {
          const d = Math.hypot(es.x - m.x, es.z - m.z);
          if (d < 13 && d < engageDist) {
            engageDist = d;
            engageX = es.x;
            engageZ = es.z;
            engageY = es.y;
            extraRange = 0.5;
            attackFn = () => this.damageShaman(es, m.damage * 0.65);
          }
        }
      }

      if (!attackFn) {
        const enemyNx = this.nexuses[enemyTeam];
        const d = Math.hypot(enemyNx.x - m.x, enemyNx.z - m.z);
        if (d < 19) {
          engageDist = d;
          engageX = enemyNx.x;
          engageZ = enemyNx.z;
          engageY = enemyNx.y;
          extraRange = 5.4;
          attackFn = () => this.damageNexus(enemyNx, m.damage);
        }
      }

      const effRange = this.getEffectiveRange(m.baseRange + extraRange, m.y, engageY);
      if (attackFn && engageDist <= effRange) {
        m.isMoving = false;
        const fl = Math.hypot(engageX - m.x, engageZ - m.z) || 1;
        m.faceDirX = (engageX - m.x) / fl;
        m.faceDirZ = (engageZ - m.z) / fl;
        if (m.attackCooldown <= 0) {
          m.attackCooldown = m.kind === 'firewarrior' ? 1.25 : 1.05;
          m.attackAnimTimer = 0.52;
          if (m.kind === 'firewarrior') {
            this.spawnProjectile(
              m.team,
              m.x,
              m.y + 1.8,
              m.z,
              engageX,
              engageY + 1.6,
              engageZ,
              26,
              0xf97316,
              0.3,
            );
          } else if (Math.hypot(m.x - this.blueShaman.x, m.z - this.blueShaman.z) < 28) {
            this.sfx.playPunch(0.28);
          }
          attackFn();
        }
      } else {
        const wps = LANE_WAYPOINTS[m.lane];
        let goalX = engageX;
        let goalZ = engageZ;
        if (!attackFn) {
          const wp = wps[m.waypointIndex];
          goalX = wp.x;
          goalZ = wp.z;
          if (Math.hypot(goalX - m.x, goalZ - m.z) < 7.5) {
            if (m.team === 'blue' && m.waypointIndex < wps.length - 1) m.waypointIndex += 1;
            else if (m.team === 'red' && m.waypointIndex > 0) m.waypointIndex -= 1;
          }
        }

        const baseAng = Math.atan2(goalZ - m.z, goalX - m.x);
        const probeAngles = [0, 0.42, -0.42, 0.9, -0.9, 1.38, -1.38];
        let chosenX = m.x;
        let chosenZ = m.z;
        let moved = false;

        for (const offset of probeAngles) {
          const ang = baseAng + offset;
          const probeDist = 2.6;
          const px = m.x + Math.cos(ang) * probeDist;
          const pz = m.z + Math.sin(ang) * probeDist;
          const ph = this.terrain.getHeight(px, pz);

          const deepMoat = ph < this.terrain.waterY - 1.2;
          const steepCliff = ph - m.y > 1.32;
          if (!deepMoat && !steepCliff) {
            const soakMult = m.soakedSec > 0 ? WATER_BLAST_SOAK_SPEED_MULT : 1.0;
            const step = m.moveSpeed * soakMult * dt * (offset === 0 ? 1.0 : 0.85);
            chosenX = m.x + Math.cos(ang) * step;
            chosenZ = m.z + Math.sin(ang) * step;
            m.faceDirX = Math.cos(ang);
            m.faceDirZ = Math.sin(ang);
            moved = true;
            break;
          }
        }

        m.isMoving = moved;
        if (moved) {
          let sepX = 0;
          let sepZ = 0;
          for (const other of this.minions) {
            if (other.id === m.id || other.hp <= 0) continue;
            const dx = chosenX - other.x;
            const dz = chosenZ - other.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > 0.001 && dSq < 2.6) {
              const d = Math.sqrt(dSq);
              sepX += (dx / d) * (1.6 - d) * 0.35;
              sepZ += (dz / d) * (1.6 - d) * 0.35;
            }
          }
          const nx = chosenX + sepX * dt * 5;
          const nz = chosenZ + sepZ * dt * 5;
          if (this.terrain.getHeight(nx, nz) >= this.terrain.waterY - 1.2) {
            m.x = nx;
            m.z = nz;
          } else {
            m.x = chosenX;
            m.z = chosenZ;
          }
        }
      }

      m.y = this.terrain.getHeight(m.x, m.z);
      m.group.position.set(m.x, m.y, m.z);
    }

    this.minions = aliveList;
  }

  private updateTowers(dt: number): void {
    const laneBaselineY = this.terrain.waterY + 1.3;
    for (const t of this.towers) {
      if (!t.alive) continue;

      t.y = this.terrain.getHeight(t.x, t.z);
      t.group.position.set(t.x, t.y, t.z);
      t.hpBar.setRatio(t.hp / t.maxHp);

      const previewRange = this.getEffectiveRange(t.baseRange, t.y, laneBaselineY);
      t.rangeRing.scale.set(previewRange, previewRange, 1);
      t.rangeRing.position.y = Math.max(-3.6, laneBaselineY - t.y + 0.18);

      t.attackCooldown -= dt;
      if (t.attackCooldown > 0) continue;

      const enemyTeam: RiftTeam = t.team === 'blue' ? 'red' : 'blue';
      let targetX = 0;
      let targetY = 0;
      let targetZ = 0;
      let bestDist = Infinity;
      let fireFn: (() => void) | null = null;

      for (const m of this.minions) {
        if (m.team !== enemyTeam || m.hp <= 0) continue;
        const d = Math.hypot(m.x - t.x, m.z - t.z);
        const effRange = this.getEffectiveRange(t.baseRange, t.y, m.y);
        if (d <= effRange && d < bestDist) {
          bestDist = d;
          targetX = m.x;
          targetY = m.y + 1.5;
          targetZ = m.z;
          fireFn = () => this.damageMinion(m, t.damage);
        }
      }

      if (!fireFn) {
        const es = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
        if (es.alive) {
          const d = Math.hypot(es.x - t.x, es.z - t.z);
          const effRange = this.getEffectiveRange(t.baseRange, t.y, es.y);
          if (d <= effRange) {
            targetX = es.x;
            targetY = es.y + 2.2;
            targetZ = es.z;
            fireFn = () => this.damageShaman(es, t.damage * 1.05);
          }
        }
      }

      if (fireFn) {
        t.attackCooldown = 1.15;
        this.spawnProjectile(
          t.team,
          t.x,
          t.y + 6.0,
          t.z,
          targetX,
          targetY,
          targetZ,
          36,
          t.team === 'blue' ? 0x38bdf8 : 0xf97316,
          0.5,
        );
        fireFn();
      }
    }
  }

  private updateObjectives(dt: number): void {
    // 1. Worship Stone Head
    {
      const sh = this.stoneHead;
      sh.mesh.position.y = this.terrain.getHeight(sh.x, sh.z);
      if (sh.cooldownSec > 0) {
        sh.cooldownSec = Math.max(0, sh.cooldownSec - dt);
        sh.channelingTeam = null;
        if (sh.glowMat) sh.glowMat.opacity = 0.16;
      } else {
        const blueNear =
          this.blueShaman.alive &&
          Math.hypot(this.blueShaman.x - sh.x, this.blueShaman.z - sh.z) <= 8.2;
        const redNear =
          this.redShaman.alive &&
          Math.hypot(this.redShaman.x - sh.x, this.redShaman.z - sh.z) <= 8.2;

        if (blueNear && !redNear) {
          if (sh.channelingTeam === 'red') sh.charge = Math.max(0, sh.charge - dt * 22);
          else {
            sh.channelingTeam = 'blue';
            sh.charge = Math.min(100, sh.charge + dt * 15);
          }
        } else if (redNear && !blueNear) {
          if (sh.channelingTeam === 'blue') sh.charge = Math.max(0, sh.charge - dt * 22);
          else {
            sh.channelingTeam = 'red';
            sh.charge = Math.min(100, sh.charge + dt * 15);
          }
        } else if (!blueNear && !redNear && sh.charge > 0) {
          sh.charge = Math.max(0, sh.charge - dt * 6);
          if (sh.charge <= 0) sh.channelingTeam = null;
        }

        if (sh.glowMat) {
          sh.glowMat.opacity = 0.35 + (sh.charge / 100) * 0.55;
          sh.glowMat.color.setHex(
            sh.channelingTeam === 'blue'
              ? 0x38bdf8
              : sh.channelingTeam === 'red'
                ? 0xf43f5e
                : 0xfbbf24,
          );
        }

        if (sh.charge >= 100 && sh.channelingTeam) {
          this.launchTectonicShockwave(sh.channelingTeam);
          sh.charge = 0;
          sh.channelingTeam = null;
          sh.cooldownSec = 50;
        }
      }
    }

    // 2. Vault of Knowledge
    {
      const v = this.vault;
      v.mesh.position.y = this.terrain.getHeight(v.x, v.z);
      if (v.alive && v.crystal) {
        v.crystal.rotation.y += dt * 1.8;
        v.crystal.position.y = 4.2 + Math.sin(this.simTime * 3.0) * 0.3;
      } else if (!v.alive) {
        v.respawnSec -= dt;
        if (v.respawnSec <= 0) {
          v.alive = true;
          v.hp = v.maxHp;
          v.mesh.visible = true;
          v.hpBar?.setRatio(1);
          this.pushBanner('Vault of Knowledge has reformed in the river!', 'gold');
        }
      }
    }

    // 3. Swamp Altar & Articulated Elder Dragon Boss
    {
      const sa = this.swampAltar;
      const ay = this.terrain.getHeight(sa.x, sa.z);
      sa.altarMesh.position.y = ay;
      if (sa.alive) {
        const gy = this.terrain.getHeight(sa.gx, sa.gz);
        sa.guardianGroup.position.set(sa.gx, gy, sa.gz);
        sa.attackCooldown -= dt;
        if (sa.swingAnim > 0) sa.swingAnim = Math.max(0, sa.swingAnim - dt * 1.8);

        const candidates = [this.blueShaman, this.redShaman].filter(
          (s) => s.alive && Math.hypot(s.x - sa.gx, s.z - sa.gz) <= 13.5,
        );
        if (candidates.length > 0) {
          const target = candidates[0];
          sa.guardianGroup.rotation.y = Math.atan2(target.x - sa.gx, target.z - sa.gz);
          if (sa.attackCooldown <= 0) {
            sa.attackCooldown = 1.65;
            sa.swingAnim = 1.0;
            this.spawnProjectile(
              'neutral',
              sa.gx,
              gy + 4.0,
              sa.gz,
              target.x,
              target.y + 2.0,
              target.z,
              22,
              0x2dd4bf,
              0.62,
            );
            this.damageShaman(target, 32);
          }
        } else {
          sa.hp = Math.min(sa.maxHp, sa.hp + dt * 14);
          sa.hpBar?.setRatio(sa.hp / sa.maxHp);
        }

        if (sa.guardianModel) {
          animateElderDragon3DModel(
            sa.guardianModel,
            this.simTime,
            this.simTime * 2.4,
            false,
            sa.swingAnim,
          );
        }
      } else {
        sa.respawnSec -= dt;
        if (sa.respawnSec <= 0) {
          sa.alive = true;
          sa.hp = sa.maxHp;
          sa.guardianGroup.visible = true;
          sa.hpBar?.setRatio(1);
          this.pushBanner('The Elder Dragon has awakened at the Swamp Altar!', 'gold');
        }
      }
    }

    // 4. Wind Totem & Earth Spirit Shrine
    this.updateCaptureShrine(this.windTotem, dt, 'wind');
    this.updateCaptureShrine(this.earthShrine, dt, 'earth');

    // 5. Wildmen Camps
    for (let i = 0; i < OBJECTIVE_COORDS.wildmenCamps.length; i++) {
      const aliveInCamp = this.wildmen.some((w) => w.campIndex === i && w.alive);
      if (!aliveInCamp) {
        if (this.campRespawnTimers[i] <= 0) {
          this.campRespawnTimers[i] = 40;
        } else {
          this.campRespawnTimers[i] -= dt;
          if (this.campRespawnTimers[i] <= 0) {
            const c = OBJECTIVE_COORDS.wildmenCamps[i];
            this.spawnWildmanCamp(i, c.x, c.z);
          }
        }
      }
    }

    for (const w of this.wildmen) {
      if (!w.alive) continue;
      if (w.airborne) {
        w.x = Math.max(RIFT_MAP_BOUNDS.minX + 4, Math.min(RIFT_MAP_BOUNDS.maxX - 4, w.x + w.vx * dt));
        w.z = Math.max(RIFT_MAP_BOUNDS.minZ + 4, Math.min(RIFT_MAP_BOUNDS.maxZ - 4, w.z + w.vz * dt));
        w.vy -= BLAST_GRAVITY * dt;
        w.y += w.vy * dt;
        const groundY = this.terrain.getHeight(w.x, w.z);
        const landingFloor = Math.max(groundY, this.terrain.waterY - DROWN_DEPTH_THRESHOLD - 0.15);
        if (w.y <= landingFloor && w.vy <= 0) {
          w.airborne = false;
          w.vx = 0;
          w.vy = 0;
          w.vz = 0;
          w.y = groundY;
          w.shadowMesh.position.y = 0.08;
          const fDmg = w.fallDamage;
          const byTeam = w.airborneByTeam ?? 'blue';
          w.fallDamage = 0;
          w.airborneByTeam = null;
          if (groundY < this.terrain.waterY - DROWN_DEPTH_THRESHOLD) {
            this.sfx.playWaterSplash();
            this.spawnBurst(w.x, this.terrain.waterY + 0.35, w.z, 0x38bdf8, 9, 7);
            this.damageWildman(w, 9999, byTeam);
            continue;
          }
          if (fDmg > 0) this.damageWildman(w, fDmg, byTeam);
        } else {
          const shadowBaseY = Math.max(groundY, this.terrain.waterY + 0.05);
          w.shadowMesh.position.y = shadowBaseY - w.y + 0.08;
        }
        w.group.position.set(w.x, w.y, w.z);
        continue;
      }

      w.y = this.terrain.getHeight(w.x, w.z);
      w.shadowMesh.position.y = 0.08;
      if (w.y < this.terrain.waterY - DROWN_DEPTH_THRESHOLD) {
        this.damageWildman(w, 9999, 'blue');
        continue;
      }
      w.group.position.set(w.x, w.y, w.z);
      w.attackCooldown -= dt;
      if (w.attackAnimTimer > 0) w.attackAnimTimer = Math.max(0, w.attackAnimTimer - dt);
      const nearby = [this.blueShaman, this.redShaman].find(
        (s) => s.alive && Math.hypot(s.x - w.x, s.z - w.z) < 7.5,
      );
      if (nearby) {
        const fl = Math.hypot(nearby.x - w.x, nearby.z - w.z) || 1;
        w.faceDirX = (nearby.x - w.x) / fl;
        w.faceDirZ = (nearby.z - w.z) / fl;
        if (w.attackCooldown <= 0) {
          w.attackCooldown = 1.4;
          w.attackAnimTimer = 0.5;
          this.damageShaman(nearby, 14);
        }
      }
    }
  }

  private updateCaptureShrine(
    shrine: {
      x: number;
      z: number;
      owner: RiftTeam | null;
      captureProgress: number;
      capturingTeam: RiftTeam | null;
      respawnSec: number;
      mesh: THREE.Group;
    },
    dt: number,
    kind: 'wind' | 'earth',
  ): void {
    shrine.mesh.position.y = this.terrain.getHeight(shrine.x, shrine.z);
    if (shrine.respawnSec > 0) {
      shrine.respawnSec = Math.max(0, shrine.respawnSec - dt);
      if (shrine.respawnSec <= 0) {
        shrine.owner = null;
        shrine.captureProgress = 0;
        shrine.capturingTeam = null;
      }
      return;
    }

    const blueNear =
      this.blueShaman.alive &&
      Math.hypot(this.blueShaman.x - shrine.x, this.blueShaman.z - shrine.z) <= 6.8;
    const redNear =
      this.redShaman.alive &&
      Math.hypot(this.redShaman.x - shrine.x, this.redShaman.z - shrine.z) <= 6.8;

    if (blueNear && !redNear) {
      shrine.capturingTeam = 'blue';
      shrine.captureProgress = Math.min(100, shrine.captureProgress + dt * 28);
    } else if (redNear && !blueNear) {
      shrine.capturingTeam = 'red';
      shrine.captureProgress = Math.min(100, shrine.captureProgress + dt * 28);
    } else if (!blueNear && !redNear) {
      shrine.captureProgress = Math.max(0, shrine.captureProgress - dt * 10);
      if (shrine.captureProgress <= 0) shrine.capturingTeam = null;
    }

    if (shrine.captureProgress >= 100 && shrine.capturingTeam) {
      const winner = shrine.capturingTeam === 'blue' ? this.blueShaman : this.redShaman;
      shrine.owner = shrine.capturingTeam;
      shrine.captureProgress = 0;
      shrine.respawnSec = 42;
      this.sfx.playReincarnate();
      if (kind === 'wind') {
        winner.windBuffSec = 30;
        this.spawnBurst(shrine.x, shrine.mesh.position.y + 3, shrine.z, 0x22d3ee, 20, 9);
        this.pushBanner(
          `${winner.team === 'blue' ? 'Blue' : 'Red'} captured Totem of the Wind (+45% River Speed)!`,
          winner.team,
        );
      } else {
        winner.earthBuffSec = 25;
        this.spawnBurst(shrine.x, shrine.mesh.position.y + 3, shrine.z, 0x4ade80, 20, 9);
        this.pushBanner(
          `${winner.team === 'blue' ? 'Blue' : 'Red'} claimed Earth Spirit Shrine (Ground raises underfoot)!`,
          winner.team,
        );
      }
    }
  }

  private damageVault(dmg: number, team: RiftTeam): void {
    if (!this.vault.alive) return;
    this.vault.hp -= dmg;
    this.vault.hpBar?.setRatio(Math.max(0, this.vault.hp) / this.vault.maxHp);
    if (this.vault.hp <= 0) {
      this.vault.alive = false;
      this.vault.respawnSec = 75;
      this.vault.mesh.visible = false;
      const relic = this.nextRelicChoice;
      this.nextRelicChoice = relic === 'volcano' ? 'earthquake' : 'volcano';
      const winner = team === 'blue' ? this.blueShaman : this.redShaman;
      winner.relic = relic;
      this.grantXp(winner, 85);
      this.sfx.playSpellCast('convert');
      this.spawnBurst(this.vault.x, this.terrain.waterY + 4, this.vault.z, 0xf43f5e, 30, 12);
      this.pushBanner(
        `Vault shattered! ${team === 'blue' ? 'Press [5]' : 'Red Shaman'} holds Global ${relic.toUpperCase()} Relic!`,
        'gold',
      );
    }
  }

  private damageSwampGuardian(dmg: number, team: RiftTeam): void {
    if (!this.swampAltar.alive) return;
    this.swampAltar.hp -= dmg;
    this.swampAltar.hpBar?.setRatio(Math.max(0, this.swampAltar.hp) / this.swampAltar.maxHp);
    if (this.swampAltar.hp <= 0) {
      this.swampAltar.alive = false;
      this.swampAltar.respawnSec = 90;
      this.swampAltar.surgeCount += 1;
      this.swampAltar.guardianGroup.visible = false;

      this.terrain.raiseSeaLevel(0.5);
      const winner = team === 'blue' ? this.blueShaman : this.redShaman;
      winner.tidalWavesLeft += 3;
      this.grantXp(winner, 150);
      this.sfx.playWaterSplash();
      this.camCtrl.triggerShake(this.swampAltar.x, this.swampAltar.z, 1.2, 0.9);
      this.spawnBurst(this.swampAltar.x, this.terrain.waterY + 3.5, this.swampAltar.z, 0x2dd4bf, 36, 14);
      this.pushBanner(
        `ELDER DRAGON SLAIN! Tidal Surge — sea level +0.5m, next 3 ${team === 'blue' ? 'Blue' : 'Red'} waves upgraded to Firewarriors!`,
        'gold',
      );
    }
  }

  private damageWildman(w: WildmanUnit, dmg: number, killerTeam: RiftTeam): void {
    if (!w.alive) return;
    w.hp -= dmg;
    w.hpBar.setRatio(Math.max(0, w.hp) / w.maxHp);
    if (w.hp <= 0) {
      w.alive = false;
      this.scene.remove(w.group);
      w.spriteGeo.dispose();
      const killer = killerTeam === 'blue' ? this.blueShaman : this.redShaman;
      this.grantXp(killer, 42);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.82, 0),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.95,
          roughness: 0.15,
        }),
      );
      crystal.position.set(w.x, w.y + 1.2, w.z);
      this.scene.add(crystal);
      this.manaCrystals.push({
        id: this.nextEntityId++,
        x: w.x,
        z: w.z,
        y: w.y + 1.2,
        life: 35,
        mesh: crystal,
      });
    }
  }

  private launchTectonicShockwave(team: RiftTeam): void {
    const lane: RiftLane = 'mid';
    const wps = LANE_WAYPOINTS[lane];
    const startPos = wps[3];
    const group = new THREE.Group();
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(8.5, 0.75, 10, 28, Math.PI),
      new THREE.MeshStandardMaterial({
        color: team === 'blue' ? 0x38bdf8 : 0xf43f5e,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.9,
      }),
    );
    arc.rotation.x = Math.PI * 0.5;
    group.add(arc);
    group.position.set(startPos.x, this.terrain.waterY + 1.5, startPos.z);
    this.scene.add(group);

    this.sfx.playEarthquake();
    this.camCtrl.triggerShake(startPos.x, startPos.z, 1.1, 0.8);

    this.shockwaves.push({
      team,
      lane,
      waypointIndex: team === 'blue' ? 4 : 2,
      x: startPos.x,
      z: startPos.z,
      speed: 22,
      pulseAccum: 0,
      mesh: group,
    });

    this.pushBanner(
      `Worship Stone Head charged! ${team === 'blue' ? 'Blue' : 'Red'} Tectonic Shockwave rolling down Mid Lane!`,
      'gold',
    );
  }

  private updateShockwaves(dt: number): void {
    const remaining: ShockwaveEntity[] = [];
    for (const sw of this.shockwaves) {
      const wps = LANE_WAYPOINTS[sw.lane];
      const goal = wps[sw.waypointIndex];
      const dx = goal.x - sw.x;
      const dz = goal.z - sw.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 4.5) {
        if (sw.team === 'blue' && sw.waypointIndex < wps.length - 1) sw.waypointIndex += 1;
        else if (sw.team === 'red' && sw.waypointIndex > 0) sw.waypointIndex -= 1;
        else {
          this.scene.remove(sw.mesh);
          continue;
        }
      }

      const nx = dx / (dist || 1);
      const nz = dz / (dist || 1);
      sw.x += nx * sw.speed * dt;
      sw.z += nz * sw.speed * dt;
      const y = this.terrain.getHeight(sw.x, sw.z);
      sw.mesh.position.set(sw.x, Math.max(this.terrain.waterY + 1.1, y + 0.8), sw.z);
      sw.mesh.rotation.y = Math.atan2(nx, nz);

      sw.pulseAccum += dt;
      if (sw.pulseAccum >= 0.16) {
        sw.pulseAccum = 0;
        this.terrain.applyShockwavePulse(sw.x, sw.z, this.simTime, 12.0);
        for (const m of this.minions) {
          if (Math.hypot(m.x - sw.x, m.z - sw.z) <= 13) {
            if (m.team === sw.team) m.shield = Math.max(m.shield, 75);
            else this.damageMinion(m, 34, sw.team);
          }
        }
      }
      remaining.push(sw);
    }
    this.shockwaves = remaining;
  }

  private updateProjectiles(dt: number): void {
    const keep: ProjectileEntity[] = [];
    for (const p of this.projectiles) {
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      keep.push(p);
    }
    this.projectiles = keep;
  }

  private updateManaCrystals(dt: number): void {
    const keep: ManaCrystalDrop[] = [];
    for (const c of this.manaCrystals) {
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        continue;
      }
      c.mesh.rotation.y += dt * 2.4;
      c.mesh.position.y =
        this.terrain.getHeight(c.x, c.z) + 1.15 + Math.sin(this.simTime * 4 + c.id) * 0.22;

      let picked = false;
      for (const s of [this.blueShaman, this.redShaman]) {
        if (s.alive && Math.hypot(s.x - c.x, s.z - c.z) <= 4.5) {
          s.mana = Math.min(s.maxMana, s.mana + 42);
          this.grantXp(s, 35);
          this.spawnBurst(c.x, c.mesh.position.y, c.z, 0x38bdf8, 10, 6);
          this.scene.remove(c.mesh);
          picked = true;
          break;
        }
      }
      if (!picked) keep.push(c);
    }
    this.manaCrystals = keep;
  }

  private updateParticles(dt: number): void {
    const keep: ParticleBurst[] = [];
    for (const pt of this.particles) {
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const frac = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(Math.max(0.05, frac));
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = frac;
      keep.push(pt);
    }
    this.particles = keep;
  }

  private updateTransientVfx(dt: number): void {
    const keepRings: TransientRingVfx[] = [];
    for (const r of this.transientRings) {
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        continue;
      }
      const t = r.life / r.maxLife;
      const sc = r.startScale + (r.endScale - r.startScale) * (1 - (1 - t) * (1 - t));
      r.mesh.scale.set(sc, sc, 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      keepRings.push(r);
    }
    this.transientRings = keepRings;

    const keepBolts: TransientBoltVfx[] = [];
    for (const b of this.transientBolts) {
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.scene.remove(b.group);
        b.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            (obj.material as THREE.Material).dispose();
          }
        });
        continue;
      }
      const fade = 1 - b.life / b.maxLife;
      b.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mat = obj.material as THREE.MeshBasicMaterial;
          mat.opacity = fade;
        }
      });
      keepBolts.push(b);
    }
    this.transientBolts = keepBolts;
  }

  // --- Authentic Camera-Facing Sprite Animations ---

  private updateSpriteBillboardsAndAnimations(): void {
    // 1. Shamans (5-direction authentic GeneralSpriteAtlas on THREE.Sprite)
    for (const [shaman, atlas] of [
      [this.blueShaman, this.blueShamanAtlas],
      [this.redShaman, this.redShamanAtlas],
    ] as const) {
      if (!shaman.alive) continue;
      const { dir, flipX } = computeCameraRelativeFacing(
        shaman.faceDirX,
        shaman.faceDirZ,
        this.camera,
      );
      const state: GeneralAnimState = shaman.airborne
        ? 'airborne'
        : shaman.castAnimTimer > 0
          ? 'cast'
          : shaman.isMoving
            ? 'walk'
            : 'idle';
      const count = atlas.getFrameCount(state, dir as GeneralFacingDir);
      const frame =
        state === 'cast'
          ? Math.min(count - 1, Math.floor(((0.72 - shaman.castAnimTimer) / 0.72) * count))
          : Math.floor(this.simTime * (state === 'airborne' ? 12 : state === 'walk' ? 9.5 : 3.2)) %
            Math.max(1, count);
      atlas.applyFrameToGeometry(
        shaman.spriteGeo,
        shaman.spriteCache,
        state,
        dir as GeneralFacingDir,
        frame,
        flipX,
      );
    }

    // 2. Minions (Authentic Brave/Knight punching sprites & Firewarrior blasting sprites)
    for (const m of this.minions) {
      const { dir, flipX } = computeCameraRelativeFacing(m.faceDirX, m.faceDirZ, this.camera);

      if (m.kind === 'firewarrior' && m.specialistCache) {
        const atlas = m.team === 'blue' ? this.blueFirewarriorAtlas : this.redFirewarriorAtlas;
        const state: SpecialistAnimState = m.airborne
          ? 'airborne'
          : m.attackAnimTimer > 0
            ? 'attack'
            : m.isMoving
              ? 'walk'
              : 'stand';
        const frame =
          Math.floor((this.simTime + m.animSeed) * (state === 'stand' ? 2 : state === 'airborne' ? 12 : 9.0)) %
          6;
        atlas.applyFrameToGeometry(
          m.spriteGeo,
          m.specialistCache,
          state,
          frame,
          flipX,
          dir as SpecialistFacingDir,
        );
      } else if (m.team === 'blue' && m.knightCache) {
        const state: KnightAnimState = m.airborne
          ? 'airborne'
          : m.attackAnimTimer > 0
            ? 'attack'
            : m.isMoving
              ? 'walk'
              : 'stand';
        const count = this.blueBraveAtlas.getFrameCount(state, dir as KnightFacingDir);
        const frame =
          Math.floor(
            (this.simTime + m.animSeed) * (state === 'airborne' ? 12 : state === 'attack' ? 11 : 9.5),
          ) % Math.max(1, count);
        this.blueBraveAtlas.applyFrameToGeometry(
          m.spriteGeo,
          m.knightCache,
          state,
          dir as KnightFacingDir,
          frame,
          flipX,
        );
      } else if (m.enemyKnightCache) {
        const state: EnemyKnightAnimState = m.airborne
          ? 'airborne'
          : m.attackAnimTimer > 0
            ? 'attack'
            : m.isMoving
              ? 'walk'
              : 'stand';
        const count = this.redBraveAtlas.getFrameCount(state, dir as EnemyKnightFacingDir);
        const frame =
          Math.floor(
            (this.simTime + m.animSeed) * (state === 'airborne' ? 12 : state === 'attack' ? 11 : 9.5),
          ) % Math.max(1, count);
        this.redBraveAtlas.applyFrameToGeometry(
          m.spriteGeo,
          m.enemyKnightCache,
          state,
          dir as EnemyKnightFacingDir,
          frame,
          flipX,
        );
      }
    }

    // 3. Wildmen (Authentic WildmanSpriteAtlas)
    for (const w of this.wildmen) {
      if (!w.alive) continue;
      const { dir, flipX } = computeCameraRelativeFacing(w.faceDirX, w.faceDirZ, this.camera);
      const state: WildmanAnimState = w.airborne
        ? 'airborne'
        : w.attackAnimTimer > 0
          ? 'attack'
          : 'stand';
      const count = this.wildmanAtlas.getFrameCount(state, dir as WildmanFacingDir);
      const frame =
        Math.floor(
          (this.simTime + w.animSeed) * (state === 'airborne' ? 12 : state === 'attack' ? 9 : 3),
        ) % Math.max(1, count);
      this.wildmanAtlas.applyFrameToGeometry(
        w.spriteGeo,
        w.spriteCache,
        state,
        dir as WildmanFacingDir,
        frame,
        flipX,
      );
    }
  }

  private orientHpBars(): void {
    const q = this.camera.quaternion;
    this.blueShaman.hpBar.group.quaternion.copy(q);
    this.redShaman.hpBar.group.quaternion.copy(q);
    this.nexuses.blue.hpBar.group.quaternion.copy(q);
    this.nexuses.red.hpBar.group.quaternion.copy(q);
    for (const t of this.towers) if (t.alive) t.hpBar.group.quaternion.copy(q);
    for (const m of this.minions) m.hpBar.group.quaternion.copy(q);
    for (const w of this.wildmen) if (w.alive) w.hpBar.group.quaternion.copy(q);
    if (this.vault.hpBar) this.vault.hpBar.group.quaternion.copy(q);
    if (this.swampAltar.hpBar) this.swampAltar.hpBar.group.quaternion.copy(q);
  }

  private updateVisualPreviews(dt: number): void {
    if (this.moveMarkerLife > 0) {
      this.moveMarkerLife -= dt;
      this.moveMarkerRing.visible = this.moveMarkerLife > 0;
      const s = 1 + (0.45 - this.moveMarkerLife) * 2.2;
      this.moveMarkerRing.scale.set(s, s, 1);
      (this.moveMarkerRing.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        this.moveMarkerLife * 2,
      );
    }

    if (this.activeSpell && this.blueShaman.alive) {
      const cfg = SPELL_CONFIGS[this.activeSpell];
      const castRange = this.getEffectiveSpellCastRange(
        this.blueShaman,
        this.activeSpell,
        this.hasHoverPoint ? this.hoverWorld.x : undefined,
        this.hasHoverPoint ? this.hoverWorld.z : undefined,
      );

      // Regular-game spell-range aura around the Shaman: outer + inner rings
      // in the spell color, radius smoothly damped to the spell's range.
      if (this.activeSpell !== 'cataclysm') {
        this.castRangeRingCurrent = THREE.MathUtils.damp(
          this.castRangeRingCurrent,
          castRange,
          10,
          dt,
        );
        const cy = Math.max(this.terrain.waterY + 0.16, this.blueShaman.y + 0.22);
        for (const ring of [this.castRangeRing, this.castRangeInnerRing]) {
          ring.visible = true;
          ring.position.set(this.blueShaman.x, cy, this.blueShaman.z);
          ring.scale.set(this.castRangeRingCurrent, this.castRangeRingCurrent, 1);
          (ring.material as THREE.MeshBasicMaterial).color.setHex(cfg.ringColor);
        }
        (this.castRangeRing.material as THREE.MeshBasicMaterial).opacity =
          0.32 + Math.sin(this.simTime * 4.2) * 0.08;
        (this.castRangeInnerRing.material as THREE.MeshBasicMaterial).opacity = 0.18;
      } else {
        this.castRangeRing.visible = false;
        this.castRangeInnerRing.visible = false;
      }

      if (this.hasHoverPoint) {
        const hoverDist = Math.hypot(
          this.hoverWorld.x - this.blueShaman.x,
          this.hoverWorld.z - this.blueShaman.z,
        );
        const outOfRange =
          this.activeSpell !== 'cataclysm' && hoverDist > castRange + 0.25;
        const indicatorColor = outOfRange ? 0xef5b5b : cfg.ringColor;

        if (this.activeSpell === 'landbridge') {
          this.spellPreviewRing.visible = false;
          this.bridgePreviewMesh.visible = true;
          const dx = this.hoverWorld.x - this.blueShaman.x;
          const dz = this.hoverWorld.z - this.blueShaman.z;
          const len = Math.min(castRange, Math.max(4, Math.hypot(dx, dz) || 1));
          const ang = Math.atan2(dx, dz);
          const mx = this.blueShaman.x + Math.sin(ang) * (len * 0.5);
          const mz = this.blueShaman.z + Math.cos(ang) * (len * 0.5);
          this.bridgePreviewMesh.position.set(mx, this.terrain.waterY + 1.25, mz);
          this.bridgePreviewMesh.scale.set(7.2, 1, len);
          this.bridgePreviewMesh.rotation.y = ang;
          (this.bridgePreviewMesh.material as THREE.MeshBasicMaterial).color.setHex(indicatorColor);
        } else {
          this.bridgePreviewMesh.visible = false;
          this.spellPreviewRing.visible = true;
          const y = Math.max(
            this.terrain.waterY + 0.2,
            this.terrain.getHeight(this.hoverWorld.x, this.hoverWorld.z) + 0.3,
          );
          this.spellPreviewRing.position.set(this.hoverWorld.x, y, this.hoverWorld.z);
          // Regular-game cursor ring: effectRadius * 0.42, red when out of range.
          const cursorScale = cfg.radius * 0.42;
          this.spellPreviewRing.scale.set(cursorScale, cursorScale, 1);
          const previewMat = this.spellPreviewRing.material as THREE.MeshBasicMaterial;
          previewMat.color.setHex(indicatorColor);
          previewMat.opacity = outOfRange ? 0.55 : 0.9;
        }
      } else {
        this.spellPreviewRing.visible = false;
        this.bridgePreviewMesh.visible = false;
      }
    } else {
      this.castRangeRing.visible = false;
      this.castRangeInnerRing.visible = false;
      this.spellPreviewRing.visible = false;
      this.bridgePreviewMesh.visible = false;
    }
  }

  // --- Input Handling ---

  private raycastGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(
      [this.terrain.system.terrainMesh, this.terrain.waterPlane],
      false,
    );
    if (hits.length > 0) return hits[0].point;
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.rightDownPos = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button === 0) {
      const pt = this.raycastGround(e.clientX, e.clientY);
      if (!pt) return;
      if (this.activeSpell) {
        const spellId = this.activeSpell;
        const p = this.blueShaman;
        const effRange = this.getEffectiveSpellCastRange(p, spellId, pt.x, pt.z);
        const dist = Math.hypot(pt.x - p.x, pt.z - p.z);

        // If out of cast range (and not mid-air Blast Trick), walk into range and auto-cast (matches general.ts)
        if (
          spellId !== 'cataclysm' &&
          dist > effRange &&
          !(spellId === 'blast' && p.airborne && p.airborneHostile)
        ) {
          this.pendingSpellOrder = {
            spellId,
            x: pt.x,
            z: pt.z,
            keepArmed: e.shiftKey,
          };
          p.targetPos = { x: pt.x, z: pt.z };
          this.sfx.playMoveOrder();
          this.emitHud();
          return;
        }

        this.pendingSpellOrder = null;
        const cast = this.tryCastSpell(p, spellId, pt.x, pt.z);
        if (cast && !e.shiftKey) this.activeSpell = null;
        this.emitHud();
      } else {
        this.issueMoveCommand(pt.x, pt.z);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const pt = this.raycastGround(e.clientX, e.clientY);
    if (pt) {
      this.hoverWorld.copy(pt);
      this.hasHoverPoint = true;
    } else {
      this.hasHoverPoint = false;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      const moved = Math.hypot(e.clientX - this.rightDownPos.x, e.clientY - this.rightDownPos.y);
      if (moved < 6) {
        this.activeSpell = null;
        this.pendingSpellOrder = null;
        const pt = this.raycastGround(e.clientX, e.clientY);
        if (pt) this.issueMoveCommand(pt.x, pt.z);
        this.emitHud();
      }
    }
  };

  private issueMoveCommand(x: number, z: number): void {
    if (!this.blueShaman.alive || this.matchResult !== 'playing') return;
    this.pendingSpellOrder = null;
    this.blueShaman.targetPos = { x, z };
    this.sfx.playMoveOrder();
    const y = Math.max(this.terrain.waterY + 0.15, this.terrain.getHeight(x, z) + 0.22);
    this.moveMarkerRing.position.set(x, y, z);
    this.moveMarkerLife = 0.45;
    this.moveMarkerRing.visible = true;
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    // No spell hotkeys in the MOBA: spells are armed by clicking their HUD
    // buttons only, so Q/E stay purely camera rotation.
    if (e.key === 'Escape') {
      this.activeSpell = null;
      this.pendingSpellOrder = null;
      this.emitHud();
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.centerCameraOnPlayer();
    }
  };

  private handleResize(): void {
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  // --- HUD Snapshot ---

  private emitHud(): void {
    const p = this.blueShaman;
    const spells: RiftSpellHudItem[] = (
      ['blast', 'lightning', 'landbridge', 'erode', 'cataclysm'] as RiftSpellId[]
    ).map((id) => {
      const cfg = SPELL_CONFIGS[id];
      const cd = p.cooldowns[id];
      const isRelic = id === 'cataclysm';
      const available = isRelic
        ? Boolean(p.relic) && cd <= 0 && p.alive
        : cd <= 0 && p.mana >= cfg.manaCost && p.alive;
      const displayName =
        isRelic && p.relic
          ? p.relic === 'volcano'
            ? 'Volcano'
            : 'Earthquake'
          : id === 'blast' && this.shamanVariant === 'blue'
            ? 'Water Blast'
            : cfg.name;
      return {
        id,
        name: displayName,
        shortDesc: cfg.shortDesc,
        manaCost: cfg.manaCost,
        cooldownSec: cd,
        maxCooldownSec: cfg.cooldownSec,
        available,
        relicType: isRelic ? p.relic : null,
      };
    });

    const dots: RiftMinimapDot[] = [
      { x: this.nexuses.blue.x, z: this.nexuses.blue.z, kind: 'blue_nexus' },
      { x: this.nexuses.red.x, z: this.nexuses.red.z, kind: 'red_nexus' },
      { x: this.stoneHead.x, z: this.stoneHead.z, kind: 'objective', label: 'S' },
      { x: this.vault.x, z: this.vault.z, kind: 'objective', label: 'V' },
      { x: this.swampAltar.x, z: this.swampAltar.z, kind: 'objective', label: 'A' },
      { x: this.windTotem.x, z: this.windTotem.z, kind: 'objective', label: 'W' },
      { x: this.earthShrine.x, z: this.earthShrine.z, kind: 'objective', label: 'E' },
    ];

    for (const t of this.towers) {
      if (t.alive) {
        dots.push({ x: t.x, z: t.z, kind: t.team === 'blue' ? 'blue_tower' : 'red_tower' });
      }
    }
    for (const m of this.minions) {
      dots.push({ x: m.x, z: m.z, kind: m.team === 'blue' ? 'blue_minion' : 'red_minion' });
    }
    if (this.blueShaman.alive) {
      dots.push({ x: this.blueShaman.x, z: this.blueShaman.z, kind: 'blue_shaman' });
    }
    if (this.redShaman.alive) {
      dots.push({ x: this.redShaman.x, z: this.redShaman.z, kind: 'red_shaman' });
    }

    const wildmenAliveCamps = OBJECTIVE_COORDS.wildmenCamps.filter((_, idx) =>
      this.wildmen.some((w) => w.campIndex === idx && w.alive),
    ).length;

    const relElev = p.y - this.terrain.waterY;
    const effRange = this.getEffectiveRange(p.baseAttackRange, p.y, this.terrain.waterY + 1.3);

    this.onHudUpdate({
      elapsedSec: this.simTime,
      matchResult: this.matchResult,
      seaLevelDelta: this.terrain.seaLevelDelta,
      activeSpell: this.activeSpell,
      shamanVariant: this.shamanVariant,
      nextWaveSec: Math.max(0, this.nextWaveTimer),
      waveNumber: this.waveNumber,
      blueTowersLeft: this.towers.filter((t) => t.team === 'blue' && t.alive).length,
      redTowersLeft: this.towers.filter((t) => t.team === 'red' && t.alive).length,
      blueNexusHp: Math.ceil(this.nexuses.blue.hp),
      blueNexusMaxHp: this.nexuses.blue.maxHp,
      redNexusHp: Math.ceil(this.nexuses.red.hp),
      redNexusMaxHp: this.nexuses.red.maxHp,
      player: {
        hp: Math.ceil(p.hp),
        maxHp: p.maxHp,
        mana: Math.floor(p.mana),
        maxMana: p.maxMana,
        level: p.level,
        xp: Math.floor(p.xp),
        xpToNext: p.xpToNext,
        alive: p.alive,
        respawnSec: Math.ceil(p.respawnSec),
        kills: p.kills,
        deaths: p.deaths,
        cs: p.cs,
        elevation: Number(relElev.toFixed(1)),
        attackRange: Number(effRange.toFixed(1)),
        baseAttackRange: p.baseAttackRange,
        windBuffSec: Math.ceil(p.windBuffSec),
        earthBuffSec: Math.ceil(p.earthBuffSec),
        tidalWavesLeft: p.tidalWavesLeft,
        relic: p.relic,
      },
      enemyShaman: {
        hp: Math.ceil(this.redShaman.hp),
        maxHp: this.redShaman.maxHp,
        level: this.redShaman.level,
        alive: this.redShaman.alive,
        respawnSec: Math.ceil(this.redShaman.respawnSec),
        kills: this.redShaman.kills,
      },
      spells,
      objectives: {
        stoneHead: {
          charge: Math.round(this.stoneHead.charge),
          channelingTeam: this.stoneHead.channelingTeam,
          cooldownSec: Math.ceil(this.stoneHead.cooldownSec),
          x: this.stoneHead.x,
          z: this.stoneHead.z,
        },
        vault: {
          hp: Math.ceil(this.vault.hp),
          maxHp: this.vault.maxHp,
          alive: this.vault.alive,
          respawnSec: Math.ceil(this.vault.respawnSec),
          x: this.vault.x,
          z: this.vault.z,
        },
        swampAltar: {
          hp: Math.ceil(this.swampAltar.hp),
          maxHp: this.swampAltar.maxHp,
          alive: this.swampAltar.alive,
          respawnSec: Math.ceil(this.swampAltar.respawnSec),
          surgeCount: this.swampAltar.surgeCount,
          x: this.swampAltar.x,
          z: this.swampAltar.z,
        },
        windTotem: {
          owner: this.windTotem.owner,
          captureProgress: Math.round(this.windTotem.captureProgress),
          capturingTeam: this.windTotem.capturingTeam,
          respawnSec: Math.ceil(this.windTotem.respawnSec),
          x: this.windTotem.x,
          z: this.windTotem.z,
        },
        earthShrine: {
          owner: this.earthShrine.owner,
          captureProgress: Math.round(this.earthShrine.captureProgress),
          capturingTeam: this.earthShrine.capturingTeam,
          respawnSec: Math.ceil(this.earthShrine.respawnSec),
          x: this.earthShrine.x,
          z: this.earthShrine.z,
        },
        wildmenAliveCamps,
        wildmenTotalCamps: OBJECTIVE_COORDS.wildmenCamps.length,
      },
      banner: this.activeBanner,
      minimapDots: dots,
    });
  }
}
