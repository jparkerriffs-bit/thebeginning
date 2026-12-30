import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  getResolutionPreset,
  resolveEffectivePixelRatio,
  shouldEnableShadows,
  subscribeResolutionPreset,
} from '../../game/graphicsQuality';
import {
  clamp,
  cubePointToUnitSphere,
  fbm3D,
  lerp,
  mulberry32,
  octUVToDir,
  ridgedFbm3D,
  simplexFbm3D,
  simplexRidged3D,
  smoothstep,
  unitDirToFaceUV,
} from './noise';
import {
  createGrassMeadowTexture,
  createRockStrataTexture,
  createSoftMistWispTexture,
  createTileableNoiseTexture,
} from './textures';
import { LivingWorldSystem } from './livingWorld';
import {
  createGeneralSpriteAtlas,
  GeneralSpriteAtlas,
  GeneralSpriteFrameCache,
  GeneralSpriteVariant,
} from '../game/matchmaker/generalSprites';
import {
  createKnightSpriteAtlas,
  KnightSpriteAtlas,
  KnightSpriteFrameCache,
} from '../game/matchmaker/knightSprites';
import {
  createWildmanSpriteAtlas,
  WildmanSpriteAtlas,
  WildmanSpriteFrameCache,
} from '../game/matchmaker/wildmanSprites';
import { createGeneralSpawnPointMesh } from '../game/matchmaker/spawnPointMesh';
import { attachSceneryModel } from '../game/modelAssets';
import {
  BuildingTeam,
  createLobbyHutVisualFactory,
  LobbyHutVisualFactory,
} from '../../game/huts';
import {
  AtmosphereShaderUniforms,
  createAtmosphereMaterial,
  createOceanMaterial,
  createSpaceSkyMaterial,
  createTerrainMaterial,
  OceanShaderUniforms,
  SkyShaderUniforms,
  TerrainShaderUniforms,
} from './shaders';
import { SphericalWeatherSystem } from './weather';
import {
  DynamicAtmosphereController,
  resolveLevelAtmosphereProfile,
  TIME_CYCLE_ORDER,
  WeatherKind,
} from './dynamicAtmosphere';
import {
  createAngularRockGeometry,
  createGrassTuftGeometry,
  createMeadowBushGeometry,
  createMysticShamanSpawnGroup,
  createDormantTreeGroup,
  createSculptedPineGeometry,
  createSingleBladeGrassGeometry,
  createSoftAoDiscTexture,
  createSphereCrowBodyGeometry,
  createSphereCrowWingGeometry,
  createStoneHeadGroup,
  createStonePillarGroup,
  createTreeMistGeometry,
  createWildflowerClusterGeometries,
  createWildmanGeometry,
  createWindBushMaterial,
  createWindFlowerMaterial,
  createWindGrassMaterial,
  createWindPineMaterial,
  MAX_GRASS_TRAMPLE_POINTS,
} from './props';
import { getMysticShamanFramesSync, loadMysticShamanFrames } from './shamanSprite';
import {
  exportGlbFile,
  exportPlanetDataFile,
  exportThreeJsonFile,
} from './exporter';
import {
  BastionLevelData,
  BrushConfig,
  CameraMode,
  EngineCallbacks,
  ImportedHeightmapSource,
  ImportTuning,
  PlaceableObjectType,
  PlacedWorldObject,
  PLANET_SIZES,
  PlanetGenConfig,
  TimeOfDay,
  WeatherConfig,
} from './types';

const FACE_N = 145; // 144 segments per face -> 2x2 chunks of 73x73 per face (24 chunks)
const CHUNKS_PER_AXIS = 2;
const CHUNK_N = (FACE_N - 1) / CHUNKS_PER_AXIS + 1; // 49
const OCT_SIZE = 256;
const BASE_HEIGHT_SCALE = 0.038;
const ATMO_SCALE_FACTOR = 1.35; // Tall outer Rayleigh atmosphere shell enclosing all clouds
const MAX_TREES = 5000;
const MAX_ROCKS = 4800;
const MAX_TUFTS = 22000;
const MAX_GRASS2_BLADES = 42000;
const MAX_BUSHES = 2200;
const MAX_FLOWERS = 4200;
const MAX_CROWS = 28;
const MAX_TREE_MIST = 180;
const MAX_WILDMEN = 512;

interface SphereCrowState {
  mode: 'flying' | 'perched';
  centerDir: THREE.Vector3;
  tangentU: THREE.Vector3;
  tangentV: THREE.Vector3;
  orbitRadiusRad: number;
  angle: number;
  angSpeed: number;
  altitude: number;
  flapPhase: number;
  flapSpeed: number;
  glidePhase: number;
  scale: number;
  perchDir: THREE.Vector3;
  perchSurfR: number;
  perchYaw: number;
}

interface TreeMistWisp {
  dir: THREE.Vector3;
  tangentU: THREE.Vector3;
  tangentV: THREE.Vector3;
  baseRadius: number;
  scaleX: number;
  scaleZ: number;
  yaw: number;
  driftSpeed: number;
  phase: number;
}
const BASTION_CAP_ANGLE = Math.PI * 0.36; // Flatter cap keeps tactical rows straighter on the globe
const TEAM_IDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const GENERAL_VARIANT_BY_TEAM: Record<(typeof TEAM_IDS)[number], GeneralSpriteVariant> = {
  1: 'black_wizard',
  2: 'red',
  3: 'sunlight_wizard',
  4: 'green_wizard',
  5: 'solar_warlord',
  6: 'jade_oracle',
  7: 'iron_dreadlord',
  8: 'glacier_sovereign',
};

function isTeamId(team: number): team is (typeof TEAM_IDS)[number] {
  return TEAM_IDS.includes(team as (typeof TEAM_IDS)[number]);
}

function teamObjectType(team: number, kind: 'spawn' | 'general'): PlaceableObjectType {
  return `team${team}_${kind}` as PlaceableObjectType;
}

function getTeamFromObjectType(type: PlaceableObjectType, fallback: number): number {
  const match = /^team([1-8])_(?:spawn|general)$/.exec(type);
  return match ? Number(match[1]) : fallback;
}

function isSpawnPointType(type: PlaceableObjectType): boolean {
  return type.endsWith('_spawn') || type === 'mystic-shaman-spawn';
}

function isUnitType(type: PlaceableObjectType): boolean {
  return type === 'wildman' || type === 'knight' || type.endsWith('_general');
}

interface TimeOfDaySpec {
  sunDir: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  fillColor: string;
  fillIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  skyZenith: string;
  skyHorizon: string;
  skySunColor: string;
  skySunGlow: number;
  starBoost: number;
  atmoDay: string;
  atmoHorizon: string;
  atmoNight: string;
  atmoIntensity: number;
  oceanReflect: string;
  oceanDeep: string;
  oceanAmbient: number;
  cloudColor: string;
}

const TIME_PRESETS: Record<TimeOfDay, TimeOfDaySpec> = {
  day: {
    sunDir: [0.76, 0.37, 0.53],
    sunColor: '#fff1c9',
    sunIntensity: 2.85,
    fillColor: '#4173c4',
    fillIntensity: 0.30,
    hemiSky: '#5c9bf5',
    hemiGround: '#1e3814',
    hemiIntensity: 0.52,
    envIntensity: 0.30,
    exposure: 1.08,
    skyZenith: '#040814',
    skyHorizon: '#0c1733',
    skySunColor: '#ffda99',
    skySunGlow: 1.0,
    starBoost: 1.0,
    atmoDay: '#35b4ff',
    atmoHorizon: '#f48b47',
    atmoNight: '#122b5e',
    atmoIntensity: 0.96,
    oceanReflect: '#6bc4fa',
    oceanDeep: '#08224a',
    oceanAmbient: 1.0,
    cloudColor: '#c2d0e0',
  },
  dawn: {
    sunDir: [0.86, 0.25, 0.44],
    sunColor: '#ffbc86',
    sunIntensity: 2.22,
    fillColor: '#6983c7',
    fillIntensity: 0.38,
    hemiSky: '#f0af94',
    hemiGround: '#1c2138',
    hemiIntensity: 0.44,
    envIntensity: 0.28,
    exposure: 1.02,
    skyZenith: '#0b1024',
    skyHorizon: '#2f213b',
    skySunColor: '#ffae78',
    skySunGlow: 1.25,
    starBoost: 1.15,
    atmoDay: '#6eb5f2',
    atmoHorizon: '#ff9668',
    atmoNight: '#1d224a',
    atmoIntensity: 1.0,
    oceanReflect: '#f2a68a',
    oceanDeep: '#102042',
    oceanAmbient: 0.86,
    cloudColor: '#d4bab0',
  },
  dusk: {
    sunDir: [-0.82, 0.22, 0.53],
    sunColor: '#ff8949',
    sunIntensity: 2.12,
    fillColor: '#4e55a6',
    fillIntensity: 0.36,
    hemiSky: '#f59262',
    hemiGround: '#1a132e',
    hemiIntensity: 0.42,
    envIntensity: 0.26,
    exposure: 1.0,
    skyZenith: '#09091d',
    skyHorizon: '#311834',
    skySunColor: '#ff7b3b',
    skySunGlow: 1.32,
    starBoost: 1.35,
    atmoDay: '#628ad8',
    atmoHorizon: '#ff6f3c',
    atmoNight: '#16163c',
    atmoIntensity: 1.02,
    oceanReflect: '#ee8958',
    oceanDeep: '#0d1536',
    oceanAmbient: 0.80,
    cloudColor: '#ca9885',
  },
  night: {
    sunDir: [-0.36, 0.72, 0.59],
    sunColor: '#a8ccff',
    sunIntensity: 1.08,
    fillColor: '#2c4a82',
    fillIntensity: 0.48,
    hemiSky: '#567dc4',
    hemiGround: '#111d36',
    hemiIntensity: 0.58,
    envIntensity: 0.28,
    exposure: 1.0,
    skyZenith: '#02040b',
    skyHorizon: '#060d20',
    skySunColor: '#b9d6ff',
    skySunGlow: 0.65,
    starBoost: 2.15,
    atmoDay: '#2656a8',
    atmoHorizon: '#2a4c8a',
    atmoNight: '#091530',
    atmoIntensity: 0.82,
    oceanReflect: '#3a62a8',
    oceanDeep: '#040b1d',
    oceanAmbient: 0.58,
    cloudColor: '#4e6385',
  },
};

interface EdgeVertRef {
  face: number;
  idx: number;
}

interface TerrainChunk {
  id: number;
  face: number;
  cx: number;
  cy: number;
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
}

interface OctLookup {
  face: number;
  u01: number;
  v01: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

export class RoundWorldEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  // Quaternion-based spherical globe camera (zero gimbal lock at poles + smooth Populous horizon tilt)
  private globeQuat = new THREE.Quaternion();
  private targetGlobeQuat = new THREE.Quaternion();
  private camDist = 180;
  private targetCamDist = 180;
  private camTilt = 0.52;
  private targetCamTilt = 0.52;
  private camSurfaceR = 180;
  private externalFocusRadius: number | null = null;
  private lastLandSurfaceR: number | null = null;
  private hutVisualFactory: LobbyHutVisualFactory | null = null;
  private camDragMode: 'none' | 'pan' | 'tilt-yaw' = 'none';
  private camDragLastX = 0;
  private camDragLastY = 0;
  private _camRight = new THREE.Vector3(1, 0, 0);
  private _camUp = new THREE.Vector3(0, 1, 0);
  private _camBack = new THREE.Vector3(0, 0, 1);
  private _camQuatLocal = new THREE.Quaternion();
  private _camQuatWorld = new THREE.Quaternion();
  private _camDeltaQ = new THREE.Quaternion();
  private _camFocusPos = new THREE.Vector3();
  private _camPos = new THREE.Vector3();
  private _xAxis = new THREE.Vector3(1, 0, 0);
  private _zAxis = new THREE.Vector3(0, 0, 1);

  private sunDir = new THREE.Vector3(0.76, 0.40, 0.51).normalize();
  private sunLight: THREE.DirectionalLight;
  private nightFillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private hdModeEnabled = true;

  private rockTex: THREE.CanvasTexture;
  private grassTex: THREE.CanvasTexture;
  private noiseTex: THREE.DataTexture;
  private octData: Uint8Array;
  private octHeightTex: THREE.DataTexture;
  private octLookups: OctLookup[] = [];

  private terrainMat: THREE.MeshStandardMaterial;
  private terrainUniforms: TerrainShaderUniforms;
  private oceanMat: THREE.ShaderMaterial;
  private oceanUniforms: OceanShaderUniforms;
  private oceanMesh: THREE.Mesh;
  private atmoUniforms: AtmosphereShaderUniforms;
  private atmoMesh: THREE.Mesh;
  private skyUniforms: SkyShaderUniforms;
  private skyMesh: THREE.Mesh;
  private weatherSystem: SphericalWeatherSystem;

  private timeOfDay: TimeOfDay = 'day';
  private weatherConfig: WeatherConfig = { rain: false, thunder: false, snow: false };
  private dynamicAtmosphere: DynamicAtmosphereController | null = null;
  private currentWeatherKind: WeatherKind = 'clear';
  private targetSunDir = new THREE.Vector3(0.76, 0.40, 0.51).normalize();
  private mainCloudMat: THREE.MeshStandardMaterial | null = null;
  private wispCloudMat: THREE.MeshStandardMaterial | null = null;
  private currentCloudTint = new THREE.Color('#c6d3e2');
  private _targetColor = new THREE.Color();
  private _blendColorA = new THREE.Color();
  private _blendColorB = new THREE.Color();
  private _blendSunA = new THREE.Vector3();
  private _blendSunB = new THREE.Vector3();
  private _rtsWeatherUp = new THREE.Vector3(0, 1, 0);
  private _rtsWeatherRight = new THREE.Vector3(1, 0, 0);
  private _rtsWeatherFwd = new THREE.Vector3(0, 0, 1);

  private planetRoot = new THREE.Group();
  private chunks: TerrainChunk[] = [];
  private faceDirs: Float32Array[] = [];
  private faceHeights: Float32Array[] = [];
  private faceRenderHeights: Float32Array[] = [];
  private facePaths: Float32Array[] = [];
  private faceNormals: Float32Array[] = [];
  private faceConcavity: Float32Array[] = [];
  private edgeGroups: EdgeVertRef[][] = [];
  // Spell-driven deforms (Erode pulses, Landbridge, Earthquake, etc.) write
  // faceHeights instantly, but the rendered mesh eases toward them over
  // ~0.5s so land appears to slump/surge gooily instead of snapping.
  private terrainSettleUntil = -1;

  // Instanced props & landmarks
  private pineMesh: THREE.InstancedMesh;
  private rockMesh: THREE.InstancedMesh;
  private rockAoMesh: THREE.InstancedMesh;
  private rockAoTex: THREE.CanvasTexture;
  private grassMesh: THREE.InstancedMesh;
  private grass2Mesh: THREE.InstancedMesh;
  private bushMesh: THREE.InstancedMesh;
  private flowerStemMesh: THREE.InstancedMesh;
  private flowerBloomMesh: THREE.InstancedMesh;
  private crowBodyMesh: THREE.InstancedMesh;
  private crowLeftWingMesh: THREE.InstancedMesh;
  private crowRightWingMesh: THREE.InstancedMesh;
  private treeMistMesh: THREE.InstancedMesh;
  private treeMistTex: THREE.CanvasTexture;
  private treeMistMat: THREE.MeshBasicMaterial;
  private wildmanMesh: THREE.InstancedMesh;
  private pineTimeUniform: { value: number };
  private pineWindUniform: { value: number };
  private grassTimeUniform: { value: number };
  private grassWindUniform: { value: number };
  private grassSnowUniform: { value: number };
  private bushTimeUniform: { value: number };
  private bushWindUniform: { value: number };
  private bushSnowUniform: { value: number };
  private flowerTimeUniform: { value: number };
  private flowerWindUniform: { value: number };
  private flowerSnowUniform: { value: number };
  private grassTramplePointsUniform: { value: THREE.Vector4[] };
  private grassTrampleCountUniform: { value: number };
  private crows: SphereCrowState[] = [];
  private treeMistWisps: TreeMistWisp[] = [];
  private livingWorld = new LivingWorldSystem();
  private dirtyPathChunks = new Set<number>();
  private pathFlushTimer = 0;
  private lastLightningFlash = 0;
  private _trampleLocalPos = new THREE.Vector3();
  private _aoPos = new THREE.Vector3();
  private _aoScale = new THREE.Vector3();
  private _aoMat = new THREE.Matrix4();
  private _crowDir = new THREE.Vector3();
  private _crowFwd = new THREE.Vector3();
  private _crowRight = new THREE.Vector3();
  private _crowPos = new THREE.Vector3();
  private _crowScale = new THREE.Vector3();
  private _crowBasis = new THREE.Matrix4();
  private _crowMat = new THREE.Matrix4();
  private _crowWingMat = new THREE.Matrix4();
  private _crowBankQuat = new THREE.Quaternion();
  private _crowQuat = new THREE.Quaternion();
  private landmarkGroup = new THREE.Group();
  private placedObjectsGroup = new THREE.Group();
  private placedObjects: PlacedWorldObject[] = [];
  private activePlacementObject: PlaceableObjectType | null = null;
  private deleteMode = false;
  private activePlacementTeam = 1;
  private nextPlacedObjectId = 1;
  private placedObjectUndoStack: PlacedWorldObject[][] = [];
  private placedObjectRedoStack: PlacedWorldObject[][] = [];
  private wildmanPlacementAtlas: WildmanSpriteAtlas | null = null;
  private knightPlacementAtlases = new Map<number, KnightSpriteAtlas>();
  private generalPlacementAtlases = new Map<number, GeneralSpriteAtlas>();
  private lastStatsCounts = { trees: 0, rocks: 0, tufts: 0 };
  private bannerCloths: THREE.Mesh[] = [];
  private runeCrystals: THREE.Mesh[] = [];
  private shamanSprites: THREE.Mesh[] = [];
  private shamanSpriteTextures: THREE.CanvasTexture[] = [];
  private cloudPivot = new THREE.Group();
  private cloudMeshes: THREE.Group[] = [];

  // Active imported Bastion level state (kept so sculpting re-snaps level entities)
  private activeBastionLevel: BastionLevelData | null = null;
  private bastionAutoProps = true;
  private bastionBaselineWords: Uint16Array | null = null;
  private bastionBaselineHeights: Float32Array[] | null = null;

  // Brush ring & interaction state
  private brushRing: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private isSculpting = false;
  private hasSculptDirty = false;
  private flattenTargetElevation = 240;
  private keysPressed = new Set<string>();
  private lastHoverEmit = 0;
  private lastHoverDir: THREE.Vector3 | null = null;

  // Spherical First-Person Explorer state (parallel-transported tangent frame -> zero polar gimbal lock)
  private cameraMode: CameraMode = 'orbit';
  private fpPosDir = new THREE.Vector3(0, 1, 0);
  private fpForward = new THREE.Vector3(0, 0, -1);
  private fpRight = new THREE.Vector3(1, 0, 0);
  private fpPitch = -0.06;
  private fpEyeHeight = 2.8;
  private fpSmoothGroundR = 180;
  private fpVerticalOffset = 0;
  private fpVerticalVel = 0;
  private fpWalkPhase = 0;
  private fpDragging = false;
  private fpLastX = 0;
  private fpLastY = 0;

  // Config & sizing
  private genConfig: PlanetGenConfig;
  private brushConfig: BrushConfig;
  private currentRadius: number;
  private currentHeightScale: number;
  private bastionProjectionAspectZ = 1;

  // Animation & lifecycle
  private disposed = false;
  private contextLost = false;
  private rafId = 0;
  private timeoutId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private resizeObserver: ResizeObserver;
  private lastViewportW = 0;
  private lastViewportH = 0;
  private lastPixelRatio = 1;

  // Spherical RTS bridge state
  private rtsMode = false;
  private tickCallbacks = new Set<(dt: number, elapsed: number) => void>();
  private worldReloadCallbacks = new Set<() => void>();
  private gridOverlayMesh: THREE.LineSegments | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;

  // Reusable scratch objects (zero per-frame allocations)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _v4 = new THREE.Vector3();
  private _v5 = new THREE.Vector3();
  private _v6 = new THREE.Vector3();
  private _camBasisMtx: THREE.Matrix4 | null = null;
  private _up = new THREE.Vector3(0, 1, 0);
  private _quat = new THREE.Quaternion();
  private _rotY = new THREE.Quaternion();
  private _scale = new THREE.Vector3();
  private _mat4 = new THREE.Matrix4();
  private _color = new THREE.Color();
  private _sph = new THREE.Spherical();

  constructor(
    container: HTMLElement,
    initialGen: PlanetGenConfig,
    initialBrush: BrushConfig,
    callbacks: EngineCallbacks = {}
  ) {
    this.container = container;
    this.genConfig = { ...initialGen };
    this.brushConfig = { ...initialBrush };
    this.callbacks = callbacks;
    this.notifyPlacedObjectHistory();

    const sizeSpec = PLANET_SIZES[this.genConfig.size];
    this.currentRadius = sizeSpec.radius;
    this.currentHeightScale = BASE_HEIGHT_SCALE * sizeSpec.reliefScale;

    this.isSoftwareGl = detectSoftwareWebGL();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const initPreset = getResolutionPreset();
    const initDpr = resolveEffectivePixelRatio(initPreset, this.isSoftwareGl);
    this.renderer.setPixelRatio(initDpr);
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.lastViewportW = width;
    this.lastViewportH = height;
    this.lastPixelRatio = initDpr;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = shouldEnableShadows(
      initPreset,
      this.isSoftwareGl,
    );
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene + Studio Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050914');
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera & Singularity-Free Quaternion Spherical Globe Rig
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.8, 7000);
    this.camSurfaceR = this.currentRadius;
    this.camDist = Math.max(48, sizeSpec.defaultCamDist - this.currentRadius);
    this.targetCamDist = this.camDist;
    this.camTilt = 0.48;
    this.targetCamTilt = 0.48;

    // Lighting — deeper directional shadow contrast with warm golden-white low-angle sun vs. cool sky fill
    this.sunLight = new THREE.DirectionalLight('#fff1c9', 2.85);
    this.sunLight.position.copy(this.sunDir).multiplyScalar(750);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(4096, 4096);
    this.sunLight.shadow.radius = 2.2;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.04;
    this.sunLight.shadow.camera.near = 120;
    this.sunLight.shadow.camera.far = 1600;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.nightFillLight = new THREE.DirectionalLight('#4173c4', 0.30);
    this.nightFillLight.position.copy(this.sunDir).multiplyScalar(-520);
    this.scene.add(this.nightFillLight);

    this.hemiLight = new THREE.HemisphereLight('#5c9bf5', '#1e3814', 0.52);
    this.scene.add(this.hemiLight);

    // Post-processing (GPU only; software WebGL renders directly)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.22,
        0.28,
        0.92
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Textures & Octahedral Depth Map
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.rockTex = createRockStrataTexture(maxAniso);
    this.grassTex = createGrassMeadowTexture(maxAniso);
    this.noiseTex = createTileableNoiseTexture();

    this.octData = new Uint8Array(OCT_SIZE * OCT_SIZE * 4);
    this.octHeightTex = new THREE.DataTexture(
      this.octData,
      OCT_SIZE,
      OCT_SIZE,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.octHeightTex.magFilter = THREE.NearestFilter;
    this.octHeightTex.minFilter = THREE.NearestFilter;
    this.octHeightTex.wrapS = THREE.ClampToEdgeWrapping;
    this.octHeightTex.wrapT = THREE.ClampToEdgeWrapping;
    this.precomputeOctahedralLookups();

    // Skybox
    const skyGeo = new THREE.SphereGeometry(3200, 32, 20);
    const skyPair = createSpaceSkyMaterial(this.sunDir);
    this.skyUniforms = skyPair.uniforms;
    this.skyMesh = new THREE.Mesh(skyGeo, skyPair.material);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    // Planet root
    this.scene.add(this.planetRoot);

    // Materials
    const terrainPair = createTerrainMaterial(
      this.rockTex,
      this.grassTex,
      this.noiseTex,
      this.currentRadius,
      this.currentHeightScale,
      this.sunDir,
      this.octHeightTex,
      OCT_SIZE
    );
    this.terrainMat = terrainPair.material;
    this.terrainUniforms = terrainPair.uniforms;

    const oceanPair = createOceanMaterial(
      this.octHeightTex,
      this.noiseTex,
      this.sunDir,
      OCT_SIZE
    );
    this.oceanMat = oceanPair.material;
    this.oceanUniforms = oceanPair.uniforms;

    // Ocean & Higher Outer Atmosphere shells (higher tessellation on GPU for silky curved swells)
    const oceanSegW = this.isSoftwareGl ? 112 : 208;
    const oceanSegH = this.isSoftwareGl ? 72 : 136;
    this.oceanMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, oceanSegW, oceanSegH),
      this.oceanMat
    );
    this.oceanMesh.scale.setScalar(this.currentRadius);
    this.oceanMesh.renderOrder = 2;
    this.planetRoot.add(this.oceanMesh);

    const atmoPair = createAtmosphereMaterial(this.sunDir);
    this.atmoUniforms = atmoPair.uniforms;
    this.atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 54), atmoPair.material);
    this.atmoMesh.scale.setScalar(this.currentRadius * ATMO_SCALE_FACTOR);
    this.atmoMesh.renderOrder = 4;
    this.planetRoot.add(this.atmoMesh);

    // Spherical Weather System (Rain, Snow, Thunder & Lightning)
    this.weatherSystem = new SphericalWeatherSystem(this.currentRadius, this.isSoftwareGl);
    this.planetRoot.add(this.weatherSystem.group);

    // Build 24 cubed-sphere chunks & edge groups
    this.initCubedSphereData();
    this.setGlobeOrientationImmediate(new THREE.Vector3(0.42, 0.78, 0.46).normalize());
    this.updateCameraBounds();
    this.initTerrainChunks();

    // Instanced props
    const pineGeo = createSculptedPineGeometry();
    const pinePair = createWindPineMaterial();
    this.pineTimeUniform = pinePair.uTime;
    this.pineWindUniform = pinePair.uWindStrength;
    this.pineMesh = new THREE.InstancedMesh(pineGeo, pinePair.material, MAX_TREES);
    this.pineMesh.castShadow = !this.isSoftwareGl;
    this.pineMesh.receiveShadow = true;
    this.pineMesh.frustumCulled = false;
    this.pineMesh.count = 0;
    this.planetRoot.add(this.pineMesh);

    const rockGeo = createAngularRockGeometry();
    const rockMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    });
    this.rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, MAX_ROCKS);
    this.rockMesh.castShadow = !this.isSoftwareGl;
    this.rockMesh.receiveShadow = true;
    this.rockMesh.frustumCulled = false;
    this.rockMesh.count = 0;
    this.planetRoot.add(this.rockMesh);

    // Soft ambient occlusion discs grounding boulders and coastal rocks onto terrain
    const rockAoGeo = new THREE.CircleGeometry(1.18, 14);
    rockAoGeo.rotateX(-Math.PI / 2);
    this.rockAoTex = createSoftAoDiscTexture();
    const rockAoMat = new THREE.MeshBasicMaterial({
      map: this.rockAoTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.rockAoMesh = new THREE.InstancedMesh(rockAoGeo, rockAoMat, MAX_ROCKS);
    this.rockAoMesh.castShadow = false;
    this.rockAoMesh.receiveShadow = false;
    this.rockAoMesh.frustumCulled = false;
    this.rockAoMesh.renderOrder = 1;
    this.rockAoMesh.count = 0;
    this.planetRoot.add(this.rockAoMesh);

    const grassGeo = createGrassTuftGeometry();
    const grass2Geo = createSingleBladeGrassGeometry();
    const grassPair = createWindGrassMaterial();
    this.grassTimeUniform = grassPair.uTime;
    this.grassWindUniform = grassPair.uWindStrength;
    this.grassSnowUniform = grassPair.uSnowCover;
    this.grassTramplePointsUniform = grassPair.uTramplePoints;
    this.grassTrampleCountUniform = grassPair.uTrampleCount;
    this.grassMesh = new THREE.InstancedMesh(grassGeo, grassPair.material, MAX_TUFTS);
    this.grassMesh.castShadow = false;
    this.grassMesh.receiveShadow = true;
    this.grassMesh.frustumCulled = false;
    this.grassMesh.count = 0;
    this.planetRoot.add(this.grassMesh);

    // Grass 2: dedicated slender multi-blade meadow wisps for interior green plateaus & lanes
    this.grass2Mesh = new THREE.InstancedMesh(grass2Geo, grassPair.material, MAX_GRASS2_BLADES);
    this.grass2Mesh.castShadow = false;
    this.grass2Mesh.receiveShadow = true;
    this.grass2Mesh.frustumCulled = false;
    this.grass2Mesh.count = 0;
    this.planetRoot.add(this.grass2Mesh);

    // Leafy meadow & forest-edge bushes
    const bushGeo = createMeadowBushGeometry();
    const bushPair = createWindBushMaterial();
    this.bushTimeUniform = bushPair.uTime;
    this.bushWindUniform = bushPair.uWindStrength;
    this.bushSnowUniform = bushPair.uSnowCover;
    this.bushMesh = new THREE.InstancedMesh(bushGeo, bushPair.material, MAX_BUSHES);
    this.bushMesh.castShadow = !this.isSoftwareGl;
    this.bushMesh.receiveShadow = true;
    this.bushMesh.frustumCulled = false;
    this.bushMesh.count = 0;
    this.planetRoot.add(this.bushMesh);

    // Meadow wildflower clusters (paired green stems + vividly tinted blossoms swaying in unison)
    const { stemGeometry: flowerStemGeo, bloomGeometry: flowerBloomGeo } =
      createWildflowerClusterGeometries();
    const flowerPair = createWindFlowerMaterial();
    this.flowerTimeUniform = flowerPair.uTime;
    this.flowerWindUniform = flowerPair.uWindStrength;
    this.flowerSnowUniform = flowerPair.uSnowCover;
    this.flowerStemMesh = new THREE.InstancedMesh(flowerStemGeo, flowerPair.material, MAX_FLOWERS);
    this.flowerStemMesh.castShadow = false;
    this.flowerStemMesh.receiveShadow = true;
    this.flowerStemMesh.frustumCulled = false;
    this.flowerStemMesh.count = 0;
    this.planetRoot.add(this.flowerStemMesh);

    this.flowerBloomMesh = new THREE.InstancedMesh(flowerBloomGeo, flowerPair.material, MAX_FLOWERS);
    this.flowerBloomMesh.castShadow = false;
    this.flowerBloomMesh.receiveShadow = true;
    this.flowerBloomMesh.frustumCulled = false;
    this.flowerBloomMesh.count = 0;
    this.planetRoot.add(this.flowerBloomMesh);

    // Animated dark crows soaring over groves & perched on pines/boulders
    const crowBodyGeo = createSphereCrowBodyGeometry();
    const crowLeftGeo = createSphereCrowWingGeometry(-1);
    const crowRightGeo = createSphereCrowWingGeometry(1);
    const crowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.14,
      side: THREE.FrontSide,
    });
    this.crowBodyMesh = new THREE.InstancedMesh(crowBodyGeo, crowMat, MAX_CROWS);
    this.crowBodyMesh.castShadow = !this.isSoftwareGl;
    this.crowBodyMesh.receiveShadow = false;
    this.crowBodyMesh.frustumCulled = false;
    this.crowBodyMesh.count = 0;
    this.planetRoot.add(this.crowBodyMesh);

    this.crowLeftWingMesh = new THREE.InstancedMesh(crowLeftGeo, crowMat, MAX_CROWS);
    this.crowLeftWingMesh.castShadow = !this.isSoftwareGl;
    this.crowLeftWingMesh.receiveShadow = false;
    this.crowLeftWingMesh.frustumCulled = false;
    this.crowLeftWingMesh.count = 0;
    this.planetRoot.add(this.crowLeftWingMesh);

    this.crowRightWingMesh = new THREE.InstancedMesh(crowRightGeo, crowMat, MAX_CROWS);
    this.crowRightWingMesh.castShadow = !this.isSoftwareGl;
    this.crowRightWingMesh.receiveShadow = false;
    this.crowRightWingMesh.frustumCulled = false;
    this.crowRightWingMesh.count = 0;
    this.planetRoot.add(this.crowRightWingMesh);

    // Occasional ~10% low-lying translucent mist drifting softly among pine trees
    const treeMistGeo = createTreeMistGeometry();
    this.treeMistTex = createSoftMistWispTexture();
    this.treeMistMat = new THREE.MeshBasicMaterial({
      map: this.treeMistTex,
      color: new THREE.Color('#e2eff6'),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.treeMistMesh = new THREE.InstancedMesh(treeMistGeo, this.treeMistMat, MAX_TREE_MIST);
    this.treeMistMesh.castShadow = false;
    this.treeMistMesh.receiveShadow = false;
    this.treeMistMesh.frustumCulled = false;
    this.treeMistMesh.renderOrder = 2;
    this.treeMistMesh.visible = false;
    this.treeMistMesh.count = 0;
    this.planetRoot.add(this.treeMistMesh);
    this.planetRoot.add(this.livingWorld.root);

    const wildmanGeo = createWildmanGeometry();
    const wildmanMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.04,
    });
    this.wildmanMesh = new THREE.InstancedMesh(wildmanGeo, wildmanMat, MAX_WILDMEN);
    this.wildmanMesh.castShadow = !this.isSoftwareGl;
    this.wildmanMesh.receiveShadow = true;
    this.wildmanMesh.frustumCulled = false;
    this.wildmanMesh.count = 0;
    this.planetRoot.add(this.wildmanMesh);

    // Landmarks, user-placed objects & Orbiting clouds
    this.planetRoot.add(this.landmarkGroup);
    this.planetRoot.add(this.placedObjectsGroup);
    this.planetRoot.add(this.cloudPivot);

    // Surface-aligned tangent brush ring
    const ringGeo = new THREE.RingGeometry(0.88, 1.0, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    this.brushRing = new THREE.Mesh(ringGeo, ringMat);
    this.brushRing.visible = false;
    this.brushRing.renderOrder = 20;
    this.scene.add(this.brushRing);

    // Preload Mystic Arcanist Shaman sprite sheet frames
    void loadMysticShamanFrames()
      .then((assets) => {
        if (this.disposed) return;
        this.shamanSpriteTextures = assets.textures;
        if (this.shamanSprites.length > 0 && assets.textures.length > 0) {
          for (const spr of this.shamanSprites) {
            const mat = spr.material as THREE.MeshBasicMaterial;
            mat.map = assets.textures[0];
            mat.needsUpdate = true;
          }
        }
      })
      .catch(() => {
        // Ignore if sprite image unavailable
      });

    // Generate initial hero planet
    this.generatePlanet(this.genConfig, true);

    // Bind DOM & WebGL listeners
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start loop
    this.scheduleNextFrame();
  }

  private precomputeOctahedralLookups(): void {
    this.octLookups = new Array(OCT_SIZE * OCT_SIZE);
    const dir = new THREE.Vector3();
    for (let y = 0; y < OCT_SIZE; y++) {
      const v = (y + 0.5) / OCT_SIZE;
      for (let x = 0; x < OCT_SIZE; x++) {
        const u = (x + 0.5) / OCT_SIZE;
        octUVToDir(u, v, dir);
        this.octLookups[y * OCT_SIZE + x] = unitDirToFaceUV(dir.x, dir.y, dir.z);
      }
    }
  }

  private initCubedSphereData(): void {
    const vertsPerFace = FACE_N * FACE_N;
    const edgeMap = new Map<string, EdgeVertRef[]>();
    const dir = new THREE.Vector3();

    for (let f = 0; f < 6; f++) {
      const dirs = new Float32Array(vertsPerFace * 3);
      this.faceDirs.push(dirs);
      this.faceHeights.push(new Float32Array(vertsPerFace));
      this.faceRenderHeights.push(new Float32Array(vertsPerFace));
      this.facePaths.push(new Float32Array(vertsPerFace));
      this.faceNormals.push(new Float32Array(vertsPerFace * 3));
      this.faceConcavity.push(new Float32Array(vertsPerFace));

      for (let iy = 0; iy < FACE_N; iy++) {
        const v = (iy / (FACE_N - 1)) * 2 - 1;
        for (let ix = 0; ix < FACE_N; ix++) {
          const u = (ix / (FACE_N - 1)) * 2 - 1;
          const idx = iy * FACE_N + ix;
          cubePointToUnitSphere(f, u, v, dir);
          dirs[idx * 3] = dir.x;
          dirs[idx * 3 + 1] = dir.y;
          dirs[idx * 3 + 2] = dir.z;

          if (ix === 0 || ix === FACE_N - 1 || iy === 0 || iy === FACE_N - 1) {
            const key = `${Math.round(dir.x * 10000)},${Math.round(dir.y * 10000)},${Math.round(dir.z * 10000)}`;
            let list = edgeMap.get(key);
            if (!list) {
              list = [];
              edgeMap.set(key, list);
            }
            list.push({ face: f, idx });
          }
        }
      }
    }

    for (const group of edgeMap.values()) {
      if (group.length > 1) this.edgeGroups.push(group);
    }
  }

  private initTerrainChunks(): void {
    const quadCount = (CHUNK_N - 1) * (CHUNK_N - 1);
    let id = 0;
    for (let f = 0; f < 6; f++) {
      for (let cy = 0; cy < CHUNKS_PER_AXIS; cy++) {
        for (let cx = 0; cx < CHUNKS_PER_AXIS; cx++) {
          const geo = new THREE.BufferGeometry();
          const vCount = CHUNK_N * CHUNK_N;
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
          geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
          geo.setAttribute('aPath', new THREE.BufferAttribute(new Float32Array(vCount), 1));
          geo.setAttribute('aConcavity', new THREE.BufferAttribute(new Float32Array(vCount), 1));

          // Per-chunk index buffer updated adaptively in syncPlanetChunks to follow diagonal cliff contours
          const idxArr = new Uint16Array(quadCount * 6);
          let p = 0;
          for (let y = 0; y < CHUNK_N - 1; y++) {
            for (let x = 0; x < CHUNK_N - 1; x++) {
              const a = y * CHUNK_N + x;
              const b = y * CHUNK_N + (x + 1);
              const c = (y + 1) * CHUNK_N + x;
              const d = (y + 1) * CHUNK_N + (x + 1);
              if ((x + y) % 2 === 0) {
                idxArr[p++] = a; idxArr[p++] = b; idxArr[p++] = c;
                idxArr[p++] = b; idxArr[p++] = d; idxArr[p++] = c;
              } else {
                idxArr[p++] = a; idxArr[p++] = b; idxArr[p++] = d;
                idxArr[p++] = a; idxArr[p++] = d; idxArr[p++] = c;
              }
            }
          }
          geo.setIndex(new THREE.BufferAttribute(idxArr, 1));

          const mesh = new THREE.Mesh(geo, this.terrainMat);
          mesh.castShadow = !this.isSoftwareGl;
          mesh.receiveShadow = true;
          mesh.name = `TerrainChunk_F${f}_${cx}_${cy}`;
          this.planetRoot.add(mesh);

          this.chunks.push({ id: id++, face: f, cx, cy, mesh, geometry: geo });
        }
      }
    }
  }

  private syncEdgeHeightsAndPaths(): void {
    for (let g = 0; g < this.edgeGroups.length; g++) {
      const grp = this.edgeGroups[g];
      let sumH = 0;
      let sumP = 0;
      for (let i = 0; i < grp.length; i++) {
        const ref = grp[i];
        sumH += this.faceHeights[ref.face][ref.idx];
        sumP += this.facePaths[ref.face][ref.idx];
      }
      const avgH = sumH / grp.length;
      const avgP = sumP / grp.length;
      for (let i = 0; i < grp.length; i++) {
        const ref = grp[i];
        this.faceHeights[ref.face][ref.idx] = avgH;
        this.facePaths[ref.face][ref.idx] = avgP;
      }
    }
  }

  private recomputeNormalsAndConcavity(): void {
    const R = this.currentRadius;
    const hs = this.currentHeightScale;

    for (let f = 0; f < 6; f++) {
      const dirs = this.faceDirs[f];
      const hArr = this.faceHeights[f];
      const nArr = this.faceNormals[f];
      const cArr = this.faceConcavity[f];

      for (let iy = 0; iy < FACE_N; iy++) {
        const y0 = Math.max(0, iy - 1);
        const y1 = Math.min(FACE_N - 1, iy + 1);
        for (let ix = 0; ix < FACE_N; ix++) {
          const x0 = Math.max(0, ix - 1);
          const x1 = Math.min(FACE_N - 1, ix + 1);

          const iC = iy * FACE_N + ix;
          const iL = iy * FACE_N + x0;
          const iR = iy * FACE_N + x1;
          const iD = y0 * FACE_N + ix;
          const iU = y1 * FACE_N + ix;

          const rL = R + hArr[iL] * hs;
          const rR = R + hArr[iR] * hs;
          const rD = R + hArr[iD] * hs;
          const rU = R + hArr[iU] * hs;

          // Tangent vectors in world space
          const tx = dirs[iR * 3] * rR - dirs[iL * 3] * rL;
          const ty = dirs[iR * 3 + 1] * rR - dirs[iL * 3 + 1] * rL;
          const tz = dirs[iR * 3 + 2] * rR - dirs[iL * 3 + 2] * rL;

          const bx = dirs[iU * 3] * rU - dirs[iD * 3] * rD;
          const by = dirs[iU * 3 + 1] * rU - dirs[iD * 3 + 1] * rD;
          const bz = dirs[iU * 3 + 2] * rU - dirs[iD * 3 + 2] * rD;

          // Outward cross product (right x up = normal)
          let nx = ty * bz - tz * by;
          let ny = tz * bx - tx * bz;
          let nz = tx * by - ty * bx;
          const invLen = 1 / Math.max(1e-6, Math.hypot(nx, ny, nz));
          nx *= invLen;
          ny *= invLen;
          nz *= invLen;

          nArr[iC * 3] = nx;
          nArr[iC * 3 + 1] = ny;
          nArr[iC * 3 + 2] = nz;

          // Local concavity for cliff-foot AO
          const avgNeighborH = (hArr[iL] + hArr[iR] + hArr[iD] + hArr[iU]) * 0.25;
          cArr[iC] = clamp((avgNeighborH - hArr[iC]) / 45, 0, 1);
        }
      }
    }

    // Average normals & concavity across cube seams so edges vanish completely
    for (let g = 0; g < this.edgeGroups.length; g++) {
      const grp = this.edgeGroups[g];
      let sx = 0;
      let sy = 0;
      let sz = 0;
      let sc = 0;
      for (let i = 0; i < grp.length; i++) {
        const ref = grp[i];
        const nArr = this.faceNormals[ref.face];
        sx += nArr[ref.idx * 3];
        sy += nArr[ref.idx * 3 + 1];
        sz += nArr[ref.idx * 3 + 2];
        sc += this.faceConcavity[ref.face][ref.idx];
      }
      const invLen = 1 / Math.max(1e-6, Math.hypot(sx, sy, sz));
      sx *= invLen;
      sy *= invLen;
      sz *= invLen;
      const avgC = sc / grp.length;
      for (let i = 0; i < grp.length; i++) {
        const ref = grp[i];
        const nArr = this.faceNormals[ref.face];
        nArr[ref.idx * 3] = sx;
        nArr[ref.idx * 3 + 1] = sy;
        nArr[ref.idx * 3 + 2] = sz;
        this.faceConcavity[ref.face][ref.idx] = avgC;
      }
    }
  }

  private syncPlanetChunks(dirtySet?: Set<number>, skipNormals = false): void {
    this.syncEdgeHeightsAndPaths();
    if (!skipNormals) this.recomputeNormalsAndConcavity();
    if (!dirtySet) {
      // Full rebuilds (level load, smoothing passes) snap render heights
      // straight to target — only spell deforms ease gradually.
      for (let f = 0; f < 6; f++) {
        this.faceRenderHeights[f]?.set(this.faceHeights[f]);
      }
    }

    const R = this.currentRadius;
    const hs = this.currentHeightScale;
    const stride = CHUNK_N - 1; // 32

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (dirtySet && !dirtySet.has(chunk.id)) continue;

      const dirs = this.faceDirs[chunk.face];
      const hArr = this.faceHeights[chunk.face];
      const rArr = this.faceRenderHeights[chunk.face] ?? hArr;
      const pArr = this.facePaths[chunk.face];
      const nArr = this.faceNormals[chunk.face];
      const cArr = this.faceConcavity[chunk.face];

      const posAttr = chunk.geometry.attributes.position as THREE.BufferAttribute;
      const nrmAttr = chunk.geometry.attributes.normal as THREE.BufferAttribute;
      const pathAttr = chunk.geometry.attributes.aPath as THREE.BufferAttribute;
      const concAttr = chunk.geometry.attributes.aConcavity as THREE.BufferAttribute;

      const posArr = posAttr.array as Float32Array;
      const outNrm = nrmAttr.array as Float32Array;
      const outPath = pathAttr.array as Float32Array;
      const outConc = concAttr.array as Float32Array;

      const startX = chunk.cx * stride;
      const startY = chunk.cy * stride;

      let v = 0;
      for (let ly = 0; ly < CHUNK_N; ly++) {
        const gy = startY + ly;
        for (let lx = 0; lx < CHUNK_N; lx++) {
          const gx = startX + lx;
          const gIdx = gy * FACE_N + gx;
          const r = R + rArr[gIdx] * hs;

          posArr[v * 3] = dirs[gIdx * 3] * r;
          posArr[v * 3 + 1] = dirs[gIdx * 3 + 1] * r;
          posArr[v * 3 + 2] = dirs[gIdx * 3 + 2] * r;

          outNrm[v * 3] = nArr[gIdx * 3];
          outNrm[v * 3 + 1] = nArr[gIdx * 3 + 1];
          outNrm[v * 3 + 2] = nArr[gIdx * 3 + 2];

          outPath[v] = pArr[gIdx];
          outConc[v] = cArr[gIdx];
          v++;
        }
      }

      // Height-adaptive quad triangulation: split each quad along the diagonal with smaller
      // elevation change so diagonal cliffs and corners stay smooth with zero sawtooth spikes
      const indexAttr = chunk.geometry.getIndex();
      if (indexAttr) {
        const idxArr = indexAttr.array as Uint16Array;
        let p = 0;
        for (let ly = 0; ly < CHUNK_N - 1; ly++) {
          const gy = startY + ly;
          const row0 = gy * FACE_N;
          const row1 = (gy + 1) * FACE_N;
          for (let lx = 0; lx < CHUNK_N - 1; lx++) {
            const gx = startX + lx;
            const hA = rArr[row0 + gx];
            const hB = rArr[row0 + gx + 1];
            const hC = rArr[row1 + gx];
            const hD = rArr[row1 + gx + 1];
            const diffBC = Math.abs(hB - hC);
            const diffAD = Math.abs(hA - hD);

            const a = ly * CHUNK_N + lx;
            const b = a + 1;
            const c = a + CHUNK_N;
            const d = c + 1;

            const useBC =
              Math.abs(diffBC - diffAD) > 0.5 ? diffBC < diffAD : (lx + ly) % 2 === 0;
            if (useBC) {
              idxArr[p++] = a; idxArr[p++] = b; idxArr[p++] = c;
              idxArr[p++] = b; idxArr[p++] = d; idxArr[p++] = c;
            } else {
              idxArr[p++] = a; idxArr[p++] = b; idxArr[p++] = d;
              idxArr[p++] = a; idxArr[p++] = d; idxArr[p++] = c;
            }
          }
        }
        indexAttr.needsUpdate = true;
      }

      posAttr.needsUpdate = true;
      nrmAttr.needsUpdate = true;
      pathAttr.needsUpdate = true;
      concAttr.needsUpdate = true;
      chunk.geometry.computeBoundingSphere();
    }
  }

  /**
   * Spell terrain deforms (Erode pulses, Landbridge, Earthquake, etc.) write
   * target heights instantly; this eases the rendered mesh toward them so the
   * land visibly slumps/surges instead of snapping. Window refreshes on every
   * deform pulse, so multi-pulse spells stay gooey for their whole duration.
   */
  private updateTerrainSettle(dt: number): void {
    if (this.elapsed >= this.terrainSettleUntil) {
      if (this.terrainSettleUntil > 0) {
        // Window just closed — snap any residual tail and rebuild once.
        this.terrainSettleUntil = -1;
        for (let f = 0; f < 6; f++) {
          this.faceRenderHeights[f]?.set(this.faceHeights[f]);
        }
        this.syncPlanetChunks();
        this.updateOctahedralDepthTexture();
      }
      return;
    }

    const k = 1 - Math.exp(-dt * 4.5);
    const stride = CHUNK_N - 1;
    const dirty = new Set<number>();

    for (let f = 0; f < 6; f++) {
      const tgt = this.faceHeights[f];
      const ren = this.faceRenderHeights[f];
      if (!ren) continue;
      const faceBase = f * CHUNKS_PER_AXIS * CHUNKS_PER_AXIS;
      for (let iy = 0; iy < FACE_N; iy++) {
        const row = iy * FACE_N;
        const cy = iy < stride ? 0 : iy === stride ? -1 : 1;
        for (let ix = 0; ix < FACE_N; ix++) {
          const i = row + ix;
          const d = tgt[i] - ren[i];
          if (d > 0.004 || d < -0.004) {
            ren[i] += d * k;
            const cx = ix < stride ? 0 : ix === stride ? -1 : 1;
            if (cx >= 0 && cy >= 0) {
              dirty.add(faceBase + cy * CHUNKS_PER_AXIS + cx);
            } else {
              // Border vertex shared by two chunks — mark the row/column pair.
              const cx0 = ix <= stride ? 0 : 1;
              const cy0 = iy <= stride ? 0 : 1;
              dirty.add(faceBase + cy0 * CHUNKS_PER_AXIS + cx0);
              if (ix === stride) dirty.add(faceBase + cy0 * CHUNKS_PER_AXIS + (1 - cx0));
              if (iy === stride) dirty.add(faceBase + (1 - cy0) * CHUNKS_PER_AXIS + cx0);
              if (ix === stride && iy === stride) {
                dirty.add(faceBase + (1 - cy0) * CHUNKS_PER_AXIS + (1 - cx0));
              }
            }
          }
        }
      }
    }

    if (dirty.size > 0) {
      // Normals stay keyed to the final (target) heights during the gooey
      // settle — recomputing them per-frame would cost a full-planet pass.
      this.syncPlanetChunks(dirty, true);
      this.updateOctahedralDepthTexture();
    }
  }

  private sampleFaceBilinear(face: number, u01: number, v01: number): number {
    const hArr = this.faceHeights[face];
    const fx = clamp(u01, 0, 1) * (FACE_N - 1);
    const fy = clamp(v01, 0, 1) * (FACE_N - 1);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(FACE_N - 1, x0 + 1);
    const y1 = Math.min(FACE_N - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;
    const a = hArr[y0 * FACE_N + x0];
    const b = hArr[y0 * FACE_N + x1];
    const c = hArr[y1 * FACE_N + x0];
    const d = hArr[y1 * FACE_N + x1];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  }

  /**
   * Samples the exact rendered mesh surface elevation for a quad using the same
   * faceRenderHeights buffer and adaptive diagonal triangulation as syncPlanetChunks,
   * eliminating bilinear-vs-triangle sag on steep cliff edges dropping into the ocean.
   */
  private sampleFaceRenderedTriangle(face: number, u01: number, v01: number): number {
    const hArr = this.faceRenderHeights[face] ?? this.faceHeights[face];
    const fx = clamp(u01, 0, 1) * (FACE_N - 1);
    const fy = clamp(v01, 0, 1) * (FACE_N - 1);
    const x0 = Math.min(FACE_N - 2, Math.floor(fx));
    const y0 = Math.min(FACE_N - 2, Math.floor(fy));
    const x1 = x0 + 1;
    const y1 = y0 + 1;
    const tx = fx - x0;
    const ty = fy - y0;
    const hA = hArr[y0 * FACE_N + x0];
    const hB = hArr[y0 * FACE_N + x1];
    const hC = hArr[y1 * FACE_N + x0];
    const hD = hArr[y1 * FACE_N + x1];
    const diffBC = Math.abs(hB - hC);
    const diffAD = Math.abs(hA - hD);
    const stride = CHUNK_N - 1;
    const lx = x0 % stride;
    const ly = y0 % stride;
    const useBC =
      Math.abs(diffBC - diffAD) > 0.5 ? diffBC < diffAD : (lx + ly) % 2 === 0;
    if (useBC) {
      if (tx + ty <= 1) {
        return hA + (hB - hA) * tx + (hC - hA) * ty;
      }
      return hD + (hC - hD) * (1 - tx) + (hB - hD) * (1 - ty);
    }
    if (tx >= ty) {
      return hA + (hB - hA) * tx + (hD - hB) * ty;
    }
    return hA + (hD - hC) * tx + (hC - hA) * ty;
  }

  private updateOctahedralDepthTexture(): void {
    const data = this.octData;
    const lookups = this.octLookups;
    for (let i = 0; i < lookups.length; i++) {
      const lk = lookups[i];
      const h = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      const norm = clamp((h + 350) / 1200, 0, 1);
      const packed = Math.round(norm * 65535);
      const idx = i * 4;
      data[idx] = (packed >> 8) & 255;
      data[idx + 1] = packed & 255;
      data[idx + 2] = 0;
      data[idx + 3] = 255;
    }
    this.octHeightTex.needsUpdate = true;
  }

  private getMinCamDist(): number {
    return this.externalCameraDrive ? 12 : 24;
  }

  private getMaxCamDist(): number {
    return this.currentRadius * 2.45;
  }

  private setGlobeOrientationImmediate(surfaceDir: THREE.Vector3): void {
    const dir = surfaceDir.clone().normalize();
    // Build an initial right-handed surface frame with localUp = dir
    const refForward =
      Math.abs(dir.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, -1);
    const right = new THREE.Vector3().crossVectors(refForward, dir).normalize();
    const back = new THREE.Vector3().crossVectors(right, dir).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, dir, back);
    this.globeQuat.setFromRotationMatrix(basis).normalize();
    this.targetGlobeQuat.copy(this.globeQuat);
    this.syncGlobeCameraPose(0.016, true);
  }

  private syncGlobeCameraPose(dt: number, immediate = false): void {
    if (immediate) {
      this.globeQuat.copy(this.targetGlobeQuat);
      this.camDist = this.targetCamDist;
      this.camTilt = this.targetCamTilt;
    } else {
      const rotAlpha = 1 - Math.exp(-11.0 * dt);
      this.globeQuat.slerp(this.targetGlobeQuat, rotAlpha).normalize();
      this.camDist = THREE.MathUtils.damp(this.camDist, this.targetCamDist, 9.5, dt);
      this.camTilt = THREE.MathUtils.damp(this.camTilt, this.targetCamTilt, 9.5, dt);
    }

    // Extract orthonormal tangent/normal frame from quaternion (zero polar gimbal lock)
    this._camRight.set(1, 0, 0).applyQuaternion(this.globeQuat).normalize();
    this._camUp.set(0, 1, 0).applyQuaternion(this.globeQuat).normalize();
    this._camBack.set(0, 0, 1).applyQuaternion(this.globeQuat).normalize();

    // Keep camera focus elevation steady across land and water:
    // - When driven externally (main RTS game), honor the exact focus radius from the bridge
    //   so floating across land, hills, and water stays on one constant level.
    // - In free globe orbit, remember the land elevation and hold it over water so the camera
    //   does not dip down to sea level when panning off a coast.
    let targetSurfR: number;
    if (this.externalCameraDrive && this.externalFocusRadius !== null) {
      targetSurfR = this.externalFocusRadius;
    } else {
      const focusElev = this.sampleElevationAtDir(this._camUp);
      if (focusElev > 20) {
        targetSurfR = this.currentRadius + focusElev * this.currentHeightScale;
        this.lastLandSurfaceR = targetSurfR;
      } else {
        const fallbackLandR =
          this.lastLandSurfaceR ??
          this.currentRadius + 236 * this.currentHeightScale;
        targetSurfR = Math.max(this.currentRadius, fallbackLandR);
      }
    }
    this.camSurfaceR =
      immediate || (this.externalCameraDrive && this.externalFocusRadius !== null)
        ? targetSurfR
        : THREE.MathUtils.damp(this.camSurfaceR, targetSurfR, 8.0, dt);

    this._camFocusPos.copy(this._camUp).multiplyScalar(this.camSurfaceR);

    // Gently ease extreme horizon tilt when zoomed way out to full-planet space view
    const spaceFade = this.externalCameraDrive
      ? 0
      : smoothstep(this.currentRadius * 1.15, this.currentRadius * 2.5, this.camDist);
    const effectiveTilt = this.camTilt * (1 - spaceFade * 0.72);

    // Exact singularity-free camera orientation:
    // tilt = 0 -> straight down (-localUp) with camera.up = localForward (-localBack)
    // tilt = PI/2 -> horizon view (localForward) with camera.up = localUp (radial normal)
    this._camQuatLocal.setFromAxisAngle(this._xAxis, -Math.PI * 0.5 + effectiveTilt);
    this._camQuatWorld.copy(this.globeQuat).multiply(this._camQuatLocal).normalize();

    // Position camera along tilted localUp/localBack arc around the surface focus point
    const upOff = Math.cos(effectiveTilt) * this.camDist;
    const backOff = Math.sin(effectiveTilt) * this.camDist;
    this._camPos
      .copy(this._camFocusPos)
      .addScaledVector(this._camUp, upOff)
      .addScaledVector(this._camBack, backOff);

    // Terrain clearance guard so tilting down toward cliffs/mountains never clips underground
    this._v4.copy(this._camPos).normalize();
    const underElev = this.sampleElevationAtDir(this._v4);
    const clearancePad = this.externalCameraDrive ? 3.0 : 6.5;
    const minClearR =
      Math.max(this.currentRadius, this.currentRadius + underElev * this.currentHeightScale) + clearancePad;

    this.camera.up.set(0, 1, 0).applyQuaternion(this._camQuatWorld).normalize();
    if (this._camPos.length() < minClearR) {
      this._camPos.copy(this._v4).multiplyScalar(minClearR);
      this.camera.position.copy(this._camPos);
      this.camera.lookAt(this._camFocusPos);
    } else {
      this.camera.position.copy(this._camPos);
      this.camera.quaternion.copy(this._camQuatWorld);
    }
  }

  private updateCameraBounds(): void {
    const minD = this.getMinCamDist();
    const maxD = this.getMaxCamDist();
    this.targetCamDist = clamp(this.targetCamDist, minD, maxD);
    this.camDist = clamp(this.camDist, minD, maxD);
    this.syncGlobeCameraPose(0.016, true);
  }

  private applyTerracing(h: number, strength: number): number {
    if (strength <= 0.01 || h <= 18) return h;
    const step = 128;
    const scaled = h / step;
    const base = Math.floor(scaled);
    const frac = scaled - base;
    // Flat plateau top with crisp cliff ramp
    const shaped = base + smoothstep(0.16, 0.44, frac);
    const terraced = shaped * step;
    return lerp(h, terraced, strength * 0.88);
  }

  public generatePlanet(config: PlanetGenConfig, recenterCamera = false): void {
    this.activeBastionLevel = null;
    this.wildmanMesh.count = 0;
    this.clearPlacedObjects(true);
    const sizeChanged = config.size !== this.genConfig.size;
    this.genConfig = { ...config };

    const spec = PLANET_SIZES[config.size];
    this.currentRadius = spec.radius;
    this.currentHeightScale = BASE_HEIGHT_SCALE * spec.reliefScale;
    this.lastLandSurfaceR = null;

    this.terrainUniforms.uPlanetRadius.value = this.currentRadius;
    this.terrainUniforms.uHeightScale.value = this.currentHeightScale;
    this.oceanMesh.scale.setScalar(this.currentRadius);
    this.atmoMesh.scale.setScalar(this.currentRadius * ATMO_SCALE_FACTOR);
    this.weatherSystem.setPlanetRadius(this.currentRadius);

    const seed = config.seed;
    const coverageBias = (config.landCoverage - 0.5) * 280;

    for (let f = 0; f < 6; f++) {
      const dirs = this.faceDirs[f];
      const hArr = this.faceHeights[f];
      const pArr = this.facePaths[f];

      for (let i = 0; i < FACE_N * FACE_N; i++) {
        const dx = dirs[i * 3];
        const dy = dirs[i * 3 + 1];
        const dz = dirs[i * 3 + 2];

        // Multi-layered 3D Simplex domain warp for rugged, organic bays, coves & headlands
        const wx =
          simplexFbm3D(dx * 2.2 + 3.1, dy * 2.2, dz * 2.2, seed + 19, 3) * 0.24 +
          simplexFbm3D(dx * 6.8 + 1.4, dy * 6.8, dz * 6.8, seed + 83, 2) * 0.045;
        const wy =
          simplexFbm3D(dx * 2.2, dy * 2.2 + 5.7, dz * 2.2, seed + 37, 3) * 0.24 +
          simplexFbm3D(dx * 6.8, dy * 6.8 + 2.9, dz * 6.8, seed + 97, 2) * 0.045;
        const wz =
          simplexFbm3D(dx * 2.2, dy * 2.2, dz * 2.2 + 8.3, seed + 61, 3) * 0.24 +
          simplexFbm3D(dx * 6.8, dy * 6.8, dz * 6.8 + 4.3, seed + 113, 2) * 0.045;

        const sx = dx + wx;
        const sy = dy + wy;
        const sz = dz + wz;

        let h = 0;

        if (config.preset === 'archipelago') {
          const islands = simplexFbm3D(sx * 2.35, sy * 2.35, sz * 2.35, seed, 5);
          const ridge = simplexRidged3D(sx * 3.0, sy * 3.0, sz * 3.0, seed + 101, 4);
          const coveDetail = simplexFbm3D(dx * 7.4, dy * 7.4, dz * 7.4, seed + 211, 3);
          h = islands * 440 + (ridge - 0.42) * 235 + coveDetail * 56 + coverageBias + 48;
        } else if (config.preset === 'continents') {
          // Twin super-continents with rich coastal fjords & bays
          const macro = simplexFbm3D(sx * 1.35, sy * 1.35, sz * 1.35, seed, 5);
          const twinBias = Math.cos(dx * 2.6 + dz * 1.4) * 105;
          const mountains = simplexRidged3D(sx * 2.9, sy * 2.9, sz * 2.9, seed + 149, 4);
          const coastalCrags = simplexFbm3D(dx * 7.2, dy * 7.2, dz * 7.2, seed + 229, 3);
          const mountainMask = smoothstep(45, 250, macro * 420 + twinBias + coverageBias);
          h =
            macro * 465 +
            twinBias +
            mountains * 310 * mountainMask +
            coastalCrags * 44 +
            coverageBias +
            22;
        } else {
          // Ring continent encircling a turquoise inland sea + central sanctuary isle
          const polarDist = Math.acos(clamp(dy, -1, 1)); // 0 at north pole, PI at south
          const ringProfile = Math.exp(-Math.pow((polarDist - Math.PI * 0.48) / 0.48, 2));
          const centerSpire = Math.exp(-Math.pow(polarDist / 0.23, 2)) * 410;
          const southIsle = Math.exp(-Math.pow((Math.PI - polarDist) / 0.25, 2)) * 340;
          const nMacro = simplexFbm3D(sx * 2.2, sy * 2.2, sz * 2.2, seed, 5);
          const nRidge = simplexRidged3D(sx * 3.4, sy * 3.4, sz * 3.4, seed + 251, 4);
          const nShore = simplexFbm3D(dx * 7.8, dy * 7.8, dz * 7.8, seed + 307, 3);
          h =
            -210 +
            ringProfile * 540 +
            centerSpire +
            southIsle +
            nMacro * 185 +
            nRidge * 145 * ringProfile +
            nShore * 38 +
            coverageBias;
        }

        // Apply Populous-style plateau terracing above sea level, plus subtle organic plateau undulation
        h = this.applyTerracing(h, config.terracing);
        if (h > 18) {
          h += simplexFbm3D(dx * 9.5, dy * 9.5, dz * 9.5, seed + 409, 3) * 10;
        }
        hArr[i] = clamp(h, -255, 720);
        pArr[i] = 0;
      }
    }

    this.syncPlanetChunks();
    this.updateOctahedralDepthTexture();
    this.populatePlanetProps(true);
    this.rebuildOrbitingClouds();

    if (sizeChanged || recenterCamera) {
      if (sizeChanged) {
        this.targetCamDist = Math.max(48, spec.defaultCamDist - this.currentRadius);
        this.camDist = this.targetCamDist;
      }
      this.updateCameraBounds();
    }
    this.notifyWorldReloaded();
  }

  private unitDirToBastionUV(dx: number, dy: number, dz: number): { u01: number; v01: number } {
    const horiz = Math.hypot(dx, dz);
    if (horiz < 1e-6) {
      // Zenith samples the map center; the nadir pole is open ocean.
      return dy > 0 ? { u01: 0.5, v01: 0.5 } : { u01: -1, v01: -1 };
    }
    if (dy <= 1e-6) {
      // At or below the horizon the gnomonic projection leaves the map
      // entirely — return an out-of-range UV so samplers yield open ocean
      // instead of collapsing every far-side vertex onto the map's center.
      return { u01: -1, v01: -1 };
    }
    const tangentScale = Math.tan(BASTION_CAP_ANGLE) * dy;
    return {
      u01: 0.5 + (dx / tangentScale) * 0.5,
      v01: 0.5 + (dz / (tangentScale * this.bastionProjectionAspectZ)) * 0.5,
    };
  }

  private bastionUVToUnitDir(u01: number, v01: number, out: THREE.Vector3): THREE.Vector3 {
    const mx = (u01 - 0.5) * 2;
    const mz = (v01 - 0.5) * 2 * this.bastionProjectionAspectZ;
    const tangentScale = Math.tan(BASTION_CAP_ANGLE);
    return out.set(mx * tangentScale, 1, mz * tangentScale).normalize();
  }

  public applyImportedHeightmap(
    source: ImportedHeightmapSource,
    tuning: ImportTuning,
    focusCamera = false
  ): void {
    if (source.kind === 'bastion-level' && source.bastionLevel) {
      const level = source.bastionLevel;
      const isNewMap =
        focusCamera ||
        !this.activeBastionLevel ||
        this.activeBastionLevel.filename !== level.filename;
      if (isNewMap) {
        this.clearPlacedObjects(true);
        const entities = level.entities;
        const pointToDir = (x: number, z: number): [number, number, number] =>
          this.bastionUVToUnitDir(
            x / level.entityWorldScale + 0.5,
            (z + level.entityZOffset) / level.entityWorldScale + 0.5,
            new THREE.Vector3()
          ).toArray() as [number, number, number];

        for (const spawn of entities.spawns) {
          if (!isTeamId(spawn.team)) continue;
          this.placedObjects.push({
            id: `level-team${spawn.team}-spawn`,
            type: teamObjectType(spawn.team, 'spawn'),
            team: spawn.team,
            label: `Team ${spawn.team} Shaman Spawn Point`,
            dir: pointToDir(spawn.x, spawn.z),
            yaw: 0,
          });
        }
        for (const general of entities.generals) {
          if (!isTeamId(general.team)) continue;
          this.placedObjects.push({
            id: `level-team${general.team}-general`,
            type: teamObjectType(general.team, 'general'),
            team: general.team,
            label: `Team ${general.team} Shaman`,
            dir: pointToDir(general.x, general.z),
            yaw: 0,
          });
        }
        entities.wildmen.forEach((unit, index) => {
          this.placedObjects.push({
            id: `level-wildman-${index}`,
            type: 'wildman',
            team: 1,
            label: 'Wildman',
            dir: pointToDir(unit.x, unit.z),
            yaw: 0,
          });
        });
        entities.knights.forEach((unit, index) => {
          this.placedObjects.push({
            id: `level-knight-${index}`,
            type: 'knight',
            team: 1,
            label: 'Brave',
            dir: pointToDir(unit.x, unit.z),
            yaw: 0,
          });
        });
        entities.huts.forEach((hut, index) => {
          this.placedObjects.push({
            id: `level-hut-${index}`,
            type: 'hut-blue',
            team: 1,
            label: 'Blue Hut',
            dir: pointToDir(hut.x, hut.z),
            yaw: 0,
          });
        });
        // Neutral scenery props from classic level files. Only models with a
        // dedicated mesh are placed; foliage/rocks are covered by autoProps.
        const sceneryTypeForModel = (model: number): PlaceableObjectType | null => {
          if (model === 9) return 'scenery-stone-head';
          if (model === 17) return 'scenery-dormant-tree';
          if (model === 18 || model === 19) return 'scenery-pillar';
          return null;
        };
        (entities.scenery ?? []).forEach((prop, index) => {
          const type = sceneryTypeForModel(prop.model);
          if (!type) return;
          this.placedObjects.push({
            id: `level-scenery-${index}`,
            type,
            team: 1,
            label: type === 'scenery-stone-head' ? 'Stone Head / Totem' : type === 'scenery-dormant-tree' ? 'Dormant Tree' : 'Stone Pillar',
            dir: pointToDir(prop.x, prop.z),
            yaw: (index * 2.399963) % (Math.PI * 2),
            variant: prop.variant ?? 0,
          });
        });
        this.resetPlacedObjectHistory();
        this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
      }
      this.activeBastionLevel = level;
      this.bastionAutoProps = tuning.autoProps;

      const { rawWords, width, height, seaLevelWord } = level;
      this.bastionBaselineWords = new Uint16Array(rawWords);
      const sampleWordBilinear = (u01: number, v01: number): number => {
        if (u01 < 0 || u01 > 1 || v01 < 0 || v01 > 1) return 20;
        const fx = u01 * (width - 1);
        const fy = v01 * (height - 1);
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const x1 = Math.min(width - 1, x0 + 1);
        const y1 = Math.min(height - 1, y0 + 1);
        const tx = fx - x0;
        const ty = fy - y0;
        const a = rawWords[y0 * width + x0];
        const b = rawWords[y0 * width + x1];
        const c = rawWords[y1 * width + x0];
        const d = rawWords[y1 * width + x1];
        return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
      };

      // Samples an 8-point perimeter ring to isolate flat inland base plateaus from coastal cliffs
      const sampleMinRingOffset = (u01: number, v01: number, rRim: number): number => {
        let minOff = sampleWordBilinear(u01, v01) - seaLevelWord;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const off =
            sampleWordBilinear(u01 + Math.cos(ang) * rRim, v01 + Math.sin(ang) * rRim) -
            seaLevelWord;
          if (off < minOff) minOff = off;
        }
        return minOff;
      };

      const isPressuredPoint = (level.mapStyle ?? 'pressured-point') === 'pressured-point';
      const isTwinSpines = level.mapStyle === 'twin-spines';
      const isCrossroads = level.mapStyle === 'crossroads';
      const isAtollRings = level.mapStyle === 'atoll-rings';
      const isTacticalMinimap = level.mapStyle === 'tactical-minimap';

      // Outer 4 causeway bridges (matching Lane 1's flat-topped roadbed + grassy inner lake bank)
      const outerLanes: Array<{
        axis: 'h' | 'v';
        center: number;
        outerSign: -1 | 1;
      }> = [
        { axis: 'h', center: 0.308, outerSign: -1 }, // Lane 1 (top)
        { axis: 'v', center: 0.663, outerSign: 1 },  // Lane 2 (right)
        { axis: 'v', center: 0.335, outerSign: -1 }, // Lane 3 (left)
        { axis: 'h', center: 0.694, outerSign: 1 },  // Lane 4 (bottom)
      ];

      // Clean, seamless causeway network flowing directly into the flat base plateaus
      const bastionHubs: Array<[number, number]> = isPressuredPoint
        ? [
            [0.26, 0.26],
            [0.74, 0.26],
            [0.26, 0.74],
            [0.74, 0.74],
          ]
        : [];
      const roadSegments: Array<[number, number, number, number]> = isPressuredPoint
        ? [
            // 4 diagonal center lanes flowing straight into the 4 base plateaus
            [0.5, 0.5, 0.23, 0.23],
            [0.5, 0.5, 0.77, 0.23],
            [0.5, 0.5, 0.23, 0.77],
            [0.5, 0.5, 0.77, 0.77],
            // 4 outer connecting causeway bridges reaching seamlessly into each base
            [0.315, 0.3025, 0.685, 0.3025], // Lane 1 (top)
            [0.6685, 0.315, 0.6685, 0.685], // Lane 2 (right)
            [0.3295, 0.315, 0.3295, 0.685], // Lane 3 (left)
            [0.315, 0.6995, 0.685, 0.6995], // Lane 4 (bottom)
          ]
        : isTwinSpines
          ? [
              // Twin Spines horizontal central bridge linking both spine bulkheads through the center hill
              [0.398, 0.5, 0.602, 0.5],
            ]
          : isCrossroads
            ? [
                // 4 cardinal causeway bridges connecting the central hub into each peninsula interior
                [0.495, 0.505, 0.482, 0.265], // North bridge -> North peninsula
                [0.495, 0.505, 0.492, 0.745], // South bridge -> South peninsula
                [0.495, 0.505, 0.272, 0.502], // West bridge -> West peninsula
                [0.495, 0.505, 0.732, 0.505], // East bridge -> East peninsula
              ]
            : [];

      const distToSeg = (
        px: number,
        py: number,
        ax: number,
        ay: number,
        bx: number,
        by: number
      ): number => {
        const vx = bx - ax;
        const vy = by - ay;
        const wx = px - ax;
        const wy = py - ay;
        const lenSq = vx * vx + vy * vy;
        const t = lenSq > 1e-8 ? clamp((wx * vx + wy * vy) / lenSq, 0, 1) : 0;
        return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
      };

      for (let f = 0; f < 6; f++) {
        const dirs = this.faceDirs[f];
        const hArr = this.faceHeights[f];
        const pArr = this.facePaths[f];
        for (let i = 0; i < FACE_N * FACE_N; i++) {
          const dx = dirs[i * 3];
          const dy = dirs[i * 3 + 1];
          const dz = dirs[i * 3 + 2];
          const { u01, v01 } = this.unitDirToBastionUV(dx, dy, dz);
          const word = sampleWordBilinear(u01, v01);
          let wordOffset = word - seaLevelWord;
          const dCenter = Math.hypot(u01 - 0.5, v01 - 0.5);
          let baseInterior = 0;

          if (isPressuredPoint) {
            // Check whether vertex lies on any outer bridge lane so center lake-trim NEVER nicks outer lanes
            let nearOuterLane = false;
            for (let l = 0; l < outerLanes.length; l++) {
              const lane = outerLanes[l];
              const alongO = lane.axis === 'h' ? u01 : v01;
              const acrossO = lane.axis === 'h' ? v01 : u01;
              if (alongO > 0.25 && alongO < 0.75 && Math.abs(acrossO - lane.center) < 0.034) {
                nearOuterLane = true;
                break;
              }
            }

            // 0) Level all 4 bastion base plateaus to exact lane elevation (189) while keeping crisp grassy/rocky rims
            if (wordOffset > 25 && dCenter > 0.115 && u01 > 0.04 && u01 < 0.96 && v01 > 0.04 && v01 < 0.96) {
              const minRing = sampleMinRingOffset(u01, v01, 0.019);
              baseInterior = smoothstep(32, 112, minRing);
              if (baseInterior > 0.001) {
                wordOffset = wordOffset * (1 - baseInterior) + 189 * baseInterior;
              }
            }

            // 1) Harmonize all 4 center diagonal lanes (straight, flat-topped 189 deck, clean inner lake drop-offs)
            const cDu = u01 - 0.5;
            const cDv = v01 - 0.5;
            const invSqrt2 = Math.SQRT1_2;
            for (let spIdx = 0; spIdx < 4; spIdx++) {
              const sx = spIdx % 2 === 0 ? -1 : 1;
              const sy = spIdx < 2 ? -1 : 1;
              const ux = sx * invSqrt2;
              const uy = sy * invSqrt2;
              const along = cDu * ux + cDv * uy;
              if (along > 0.062 && along < 0.285) {
                const across = Math.abs(-cDu * uy + cDv * ux);
                // Strictly trim stray side shelves ONLY inside the inner lakes (never touching outer lanes)
                if (!nearOuterLane && along > 0.094 && along < 0.192 && across > 0.023 && across < 0.056) {
                  const trimSpan =
                    smoothstep(0.094, 0.122, along) * smoothstep(0.192, 0.158, along);
                  const trimBand =
                    smoothstep(0.023, 0.034, across) * smoothstep(0.056, 0.044, across) * trimSpan;
                  if (trimBand > 0.001 && wordOffset > -85) {
                    wordOffset = wordOffset * (1 - trimBand) + -85 * trimBand;
                  }
                }
                // Level straight center causeway deck to match outside lanes & base plateaus
                if (across < 0.026) {
                  const spanBlend =
                    smoothstep(0.062, 0.092, along) * smoothstep(0.285, 0.235, along);
                  const deckBlend = smoothstep(0.026, 0.015, across) * spanBlend;
                  wordOffset = wordOffset * (1 - deckBlend) + 189 * deckBlend;
                }
              }
            }

            // 2) Harmonize all 4 outer lanes AFTER center trim so all 4 outer bridges stay seamless end-to-end
            for (let l = 0; l < outerLanes.length; l++) {
              const lane = outerLanes[l];
              const along = lane.axis === 'h' ? u01 : v01;
              const across = lane.axis === 'h' ? v01 : u01;
              if (along > 0.275 && along < 0.725) {
                const dAcross = Math.abs(across - lane.center);
                if (dAcross < 0.026) {
                  const spanBlend =
                    smoothstep(0.275, 0.335, along) * smoothstep(0.725, 0.665, along);
                  const deckBlend = smoothstep(0.026, 0.014, dAcross) * spanBlend;
                  wordOffset = wordOffset * (1 - deckBlend) + 189 * deckBlend;
                }
              }
            }
          } else if (isTwinSpines) {
            // Level & cleanly identify all 8 Twin Spines fortress island plateaus + curved bridge tops
            if (wordOffset > 25 && u01 > 0.04 && u01 < 0.96 && v01 > 0.04 && v01 < 0.96) {
              const minRing = sampleMinRingOffset(u01, v01, 0.015);
              const islandInterior = smoothstep(32, 115, minRing);
              const bridgeTop = smoothstep(138, 168, wordOffset);
              baseInterior = Math.max(islandInterior, bridgeTop);
            }
          } else if (isCrossroads || isAtollRings || isTacticalMinimap) {
            // Follow the exact same clean open-interior + grassy-coastal-rim pattern on all tactical maps
            if (wordOffset > 25 && u01 > 0.03 && u01 < 0.97 && v01 > 0.03 && v01 < 0.97) {
              const ringR = isTacticalMinimap ? 0.0125 : isAtollRings ? 0.0135 : 0.0165;
              const minRing = sampleMinRingOffset(u01, v01, ringR);
              const interior = smoothstep(26, 96, minRing);
              const bridgeDeck = isTacticalMinimap ? smoothstep(142, 176, wordOffset) * 0.78 : 0;
              baseInterior = Math.max(interior, bridgeDeck);
            }
          }

          const h = wordOffset * 1.25 * tuning.reliefHeight + tuning.seaLevelOffset;
          hArr[i] = clamp(h, -255, 720);

          let pathVal = 0;
          if (h > 22 && u01 > 0.03 && u01 < 0.97 && v01 > 0.03 && v01 < 0.97) {
            // Central sanctuary plaza (Pressured Point, Twin Spines, Crossroads)
            if (!isAtollRings && !isTacticalMinimap) {
              pathVal = Math.max(
                pathVal,
                smoothstep(
                  isTwinSpines ? 0.046 : isCrossroads ? 0.095 : 0.068,
                  isTwinSpines ? 0.018 : isCrossroads ? 0.042 : 0.028,
                  dCenter
                ) * 0.86
              );
            }

            // Open buildable lush meadow plateau interiors across ALL tactical maps
            if (baseInterior > 0.001) {
              pathVal = Math.max(pathVal, baseInterior * 0.86);
            }

            // Causeway lane decks (Pressured Point, Twin Spines, Crossroads)
            for (let s = 0; s < roadSegments.length; s++) {
              const seg = roadSegments[s];
              const dSeg = distToSeg(u01, v01, seg[0], seg[1], seg[2], seg[3]);
              const widthMax = isTwinSpines ? 0.014 : isCrossroads ? 0.024 : 0.025;
              if (dSeg < widthMax) {
                pathVal = Math.max(pathVal, smoothstep(widthMax, 0.006, dSeg) * 0.86);
              }
            }

            // Smooth lane-to-base junction flares on Pressured Point
            for (let b = 0; b < bastionHubs.length; b++) {
              const dHub = Math.hypot(u01 - bastionHubs[b][0], v01 - bastionHubs[b][1]);
              if (dHub < 0.045) {
                pathVal = Math.max(pathVal, smoothstep(0.045, 0.016, dHub) * 0.86);
              }
            }
          }
          pArr[i] = pathVal;
        }
      }

      for (let pass = 0; pass < tuning.smoothPasses; pass++) {
        this.smoothAllFacesOnce();
      }

      this.syncPlanetChunks();
      this.bastionBaselineHeights = this.faceHeights.map((a) => new Float32Array(a));
      this.updateOctahedralDepthTexture();
      this.populateBastionLevelProps(level, tuning.autoProps);
      this.rebuildOrbitingClouds();
      this.updateCameraBounds();

      if (focusCamera) {
        const defaultDist = PLANET_SIZES[this.genConfig.size].defaultCamDist;
        this.targetCamDist = Math.max(58, defaultDist * 0.84 - this.currentRadius);
        this.targetCamTilt = 0.54;
        this.focusCameraOnDir(new THREE.Vector3(0.28, 0.88, 0.38).normalize());
      }
      this.notifyWorldReloaded();
      return;
    }

    this.activeBastionLevel = null;
    this.bastionBaselineWords = null;
    this.bastionBaselineHeights = null;
    this.wildmanMesh.count = 0;
    if (source.kind === 'planet-v1' && source.planetData?.objects) {
      this.placedObjects = source.planetData.objects.map((o) => ({
        ...o,
        dir: [o.dir[0], o.dir[1], o.dir[2]],
      }));
      this.resetPlacedObjectHistory();
      this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
    } else if (focusCamera) {
      this.clearPlacedObjects(true);
    }

    if (source.kind === 'planet-v1' && source.planetData) {
      const pd = source.planetData;
      const spec = PLANET_SIZES[pd.size] || PLANET_SIZES.medium;
      this.genConfig = {
        ...this.genConfig,
        size: spec.key,
        preset: pd.preset ?? this.genConfig.preset,
        seed: pd.seed ?? this.genConfig.seed,
        landCoverage: pd.landCoverage ?? this.genConfig.landCoverage,
        terracing: pd.terracing ?? this.genConfig.terracing,
        rockDensity: pd.rockDensity ?? this.genConfig.rockDensity,
        treeDensity: pd.treeDensity ?? this.genConfig.treeDensity,
      };
      this.currentRadius = spec.radius;
      this.currentHeightScale = BASE_HEIGHT_SCALE * spec.reliefScale;
      this.lastLandSurfaceR = null;
      this.terrainUniforms.uPlanetRadius.value = this.currentRadius;
      this.terrainUniforms.uHeightScale.value = this.currentHeightScale;
      this.oceanMesh.scale.setScalar(this.currentRadius);
      this.atmoMesh.scale.setScalar(this.currentRadius * ATMO_SCALE_FACTOR);
      this.weatherSystem.setPlanetRadius(this.currentRadius);

      const srcN = pd.faceN || FACE_N;
      for (let f = 0; f < 6; f++) {
        const srcH = pd.faces[f];
        const srcP = pd.paths?.[f];
        const dstH = this.faceHeights[f];
        const dstP = this.facePaths[f];
        for (let iy = 0; iy < FACE_N; iy++) {
          const sy = Math.min(srcN - 1, Math.round((iy / (FACE_N - 1)) * (srcN - 1)));
          for (let ix = 0; ix < FACE_N; ix++) {
            const sx = Math.min(srcN - 1, Math.round((ix / (FACE_N - 1)) * (srcN - 1)));
            const sIdx = sy * srcN + sx;
            const dIdx = iy * FACE_N + ix;
            const rawH = Number(srcH[sIdx] ?? 0);
            dstH[dIdx] = clamp(rawH * tuning.reliefHeight + tuning.seaLevelOffset, -255, 720);
            dstP[dIdx] = srcP ? clamp(Number(srcP[sIdx] ?? 0), 0, 1) : 0;
          }
        }
      }
    } else if (source.kind === 'grid' && source.grid && source.width && source.height) {
      const { grid, width, height } = source;
      const sampleEquirect = (u01: number, v01: number): number => {
        const fx = ((u01 % 1) + 1) % 1 * (width - 1);
        const fy = clamp(v01, 0, 1) * (height - 1);
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const x1 = (x0 + 1) % width;
        const y1 = Math.min(height - 1, y0 + 1);
        const tx = fx - x0;
        const ty = fy - y0;
        const a = grid[y0 * width + x0];
        const b = grid[y0 * width + x1];
        const c = grid[y1 * width + x0];
        const d = grid[y1 * width + x1];
        return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
      };

      for (let f = 0; f < 6; f++) {
        const dirs = this.faceDirs[f];
        const hArr = this.faceHeights[f];
        const pArr = this.facePaths[f];
        for (let i = 0; i < FACE_N * FACE_N; i++) {
          const dx = dirs[i * 3];
          const dy = dirs[i * 3 + 1];
          const dz = dirs[i * 3 + 2];
          const lon = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5;
          const lat = Math.acos(clamp(dy, -1, 1)) / Math.PI;
          const val01 = sampleEquirect(lon, lat);
          // Map 0..1 -> -220..+560 scaled by reliefHeight + seaLevelOffset
          const h = (val01 * 780 - 220) * tuning.reliefHeight + tuning.seaLevelOffset;
          hArr[i] = clamp(h, -255, 720);
          pArr[i] = 0;
        }
      }
    }

    // Optional smoothing passes across all faces
    for (let pass = 0; pass < tuning.smoothPasses; pass++) {
      this.smoothAllFacesOnce();
    }

    this.syncPlanetChunks();
    this.updateOctahedralDepthTexture();
    this.populatePlanetProps(tuning.autoProps);
    this.rebuildOrbitingClouds();
    this.updateCameraBounds();
    this.notifyWorldReloaded();
  }

  private populateBastionLevelProps(level: BastionLevelData, autoProps: boolean): void {
    this.disposeLandmarkGroup();

    const rand = mulberry32(9013);
    const R = this.currentRadius;
    const hs = this.currentHeightScale;
    const propScale = PLANET_SIZES[this.genConfig.size].propScale;
    const dir = new THREE.Vector3();
    const nrm = new THREE.Vector3();

    const entityToDir = (x: number, z: number, out: THREE.Vector3): THREE.Vector3 => {
      const u01 = x / level.entityWorldScale + 0.5;
      const v01 = (z + level.entityZOffset) / level.entityWorldScale + 0.5;
      return this.bastionUVToUnitDir(u01, v01, out);
    };

    const isNearClearing = (d: THREE.Vector3): boolean => {
      const clearDist = (7.2 * propScale) / R;
      for (let i = 0; i < this.placedObjects.length; i++) {
        const o = this.placedObjects[i];
        const dx = d.x - o.dir[0];
        const dy = d.y - o.dir[1];
        const dz = d.z - o.dir[2];
        if (dx * dx + dy * dy + dz * dz < clearDist * clearDist) return true;
      }
      return false;
    };

    // Clean map: zero pre-placed bases, huts, towers, banners, campfires, waystones, rune circles, or wildmen
    const siteCount = 0;
    const wildmanCount = 0;

    // 1. Light coastal pine accents (strictly off the flat lane & base plateaus)
    const sizeTierScale: Record<string, number> = {
      small: 0.92,
      medium: 1.22,
      large: 1.52,
      giant: 1.82,
    };

    let treeCount = 0;
    const pineSpots: { dir: THREE.Vector3; surfR: number; topHeight: number }[] = [];
    const rockSpots: { dir: THREE.Vector3; surfR: number }[] = [];
    const placePine = (pDir: THREE.Vector3, scaleVal: number, yaw: number, minElev = 10): boolean => {
      if (treeCount >= MAX_TREES) return false;
      const lk = unitDirToFaceUV(pDir.x, pDir.y, pDir.z);
      const localH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      if (localH < minElev || localH > 530) return false;

      const surfR = R + localH * hs - 0.18;
      this._v1.copy(pDir).multiplyScalar(surfR);
      this._quat.setFromUnitVectors(this._up, pDir);
      this._rotY.setFromAxisAngle(this._up, yaw);
      this._quat.multiply(this._rotY);

      const yScale = scaleVal * (0.92 + rand() * 0.22);
      this._scale.set(
        scaleVal * (0.92 + rand() * 0.16),
        yScale,
        scaleVal * (0.92 + rand() * 0.16)
      );
      this._mat4.compose(this._v1, this._quat, this._scale);
      this.pineMesh.setMatrixAt(treeCount, this._mat4);

      this._color.setHSL(0.28 + (rand() - 0.5) * 0.06, 0.46 + rand() * 0.18, 0.82 + rand() * 0.24);
      this.pineMesh.setColorAt(treeCount, this._color);
      if (pineSpots.length < 360) {
        pineSpots.push({ dir: pDir.clone(), surfR, topHeight: yScale * 4.35 });
      }
      treeCount++;
      return true;
    };

    for (let i = 0; i < level.entities.trees.length && treeCount < MAX_TREES; i++) {
      const t = level.entities.trees[i];
      entityToDir(t.x, t.z, dir);
      if (isNearClearing(dir)) continue;
      const tLk = unitDirToFaceUV(dir.x, dir.y, dir.z);
      const tFx = Math.min(FACE_N - 1, Math.round(tLk.u01 * (FACE_N - 1)));
      const tFy = Math.min(FACE_N - 1, Math.round(tLk.v01 * (FACE_N - 1)));
      if (this.facePaths[tLk.face][tFy * FACE_N + tFx] > 0.12) continue;
      const tierMult = (t.sizeTier && sizeTierScale[t.sizeTier]) || 1.15;
      const s = tierMult * propScale;
      const yaw = typeof t.rotY === 'number' ? t.rotY : rand() * Math.PI * 2;
      placePine(dir, s, yaw, 14);
    }

    if (autoProps) {
      const forestTarget = Math.min(
        MAX_TREES,
        treeCount + Math.round(140 * clamp(this.genConfig.treeDensity, 0.1, 1))
      );
      for (let a = 0; a < 7000 && treeCount < forestTarget; a++) {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const h = this.faceHeights[f][idx];
        if (h < 34 || h > 480) continue;
        if (this.facePaths[f][idx] > 0.08) continue;

        const dArr = this.faceDirs[f];
        const nArr = this.faceNormals[f];
        dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
        nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
        if (dir.dot(nrm) < 0.80) continue;

        const clump = fbm3D(dir.x * 6.4, dir.y * 6.4, dir.z * 6.4, 4129, 3);
        if (clump < 0.10) continue;

        const jitter = 0.011;
        dir.x += (rand() - 0.5) * jitter;
        dir.y += (rand() - 0.5) * jitter;
        dir.z += (rand() - 0.5) * jitter;
        dir.normalize();
        if (isNearClearing(dir)) continue;

        const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
        const fx = Math.min(FACE_N - 1, Math.round(lk.u01 * (FACE_N - 1)));
        const fy = Math.min(FACE_N - 1, Math.round(lk.v01 * (FACE_N - 1)));
        if (this.facePaths[lk.face][fy * FACE_N + fx] > 0.08) continue;

        const ps = (0.94 + rand() * 0.58) * propScale;
        placePine(dir, ps, rand() * Math.PI * 2, 28);
      }
    }

    // 6. Bold cliff boulders, coastal sea stacks, far-side ocean stacks & swaying meadow grass tufts
    let rockCount = 0;
    let tuftCount = 0;
    let grass2Count = 0;

    if (autoProps) {
      const rockDensity = clamp(this.genConfig.rockDensity, 0, 1);
      const rockTarget = Math.min(MAX_ROCKS, Math.round(920 * rockDensity));

      for (let a = 0; a < 24000 && rockCount < rockTarget; a++) {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const h = this.faceHeights[f][idx];
        if (h < -32) continue;

        const dArr = this.faceDirs[f];
        const nArr = this.faceNormals[f];
        dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
        nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
        const upDot = dir.dot(nrm);

        const isCoastalStack = h > -28 && h < 20 && rand() < 0.22;
        const isCliffShoulder = h > 6 && upDot < 0.74 && this.facePaths[f][idx] < 0.30;
        const isHighlandOutcrop = h > 280 && upDot > 0.72 && rand() < 0.10 && this.facePaths[f][idx] < 0.2;
        if (!isCoastalStack && !isCliffShoulder && !isHighlandOutcrop) continue;
        if (isNearClearing(dir)) continue;

        const jitter = 0.009;
        dir.x += (rand() - 0.5) * jitter;
        dir.y += (rand() - 0.5) * jitter;
        dir.z += (rand() - 0.5) * jitter;
        dir.normalize();

        const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
        const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
        const surfR = R + jH * hs - (isCoastalStack ? 0.22 : 0.48);

        this._v1.copy(dir).multiplyScalar(surfR);
        this._quat.setFromUnitVectors(this._up, dir);
        this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
        this._quat.multiply(this._rotY);

        const baseS = (isCoastalStack ? 1.0 + rand() * 1.25 : 0.76 + rand() * 1.05) * propScale;
        this._scale.set(
          baseS * (0.9 + rand() * 0.50),
          baseS * (isCoastalStack ? 1.15 + rand() * 0.75 : 0.72 + rand() * 0.68),
          baseS * (0.9 + rand() * 0.50)
        );
        this._mat4.compose(this._v1, this._quat, this._scale);
        this.rockMesh.setMatrixAt(rockCount, this._mat4);

        this._aoPos.copy(dir).multiplyScalar(R + jH * hs + 0.08);
        this._aoScale.set(this._scale.x * 1.45, 1, this._scale.z * 1.45);
        this._aoMat.compose(this._aoPos, this._quat, this._aoScale);
        this.rockAoMesh.setMatrixAt(rockCount, this._aoMat);

        const granite = 0.84 + rand() * 0.26;
        this._color.setRGB(granite * 0.96, granite * 0.98, granite * 1.02);
        this.rockMesh.setColorAt(rockCount, this._color);
        if (rockSpots.length < 220 && jH > 8) {
          rockSpots.push({ dir: dir.clone(), surfR: surfR + this._scale.y * 1.1 });
        }
        rockCount++;
      }

      // Scenic ocean reef sea-stack clusters in the far southern hemisphere
      const reefClusters = rockDensity > 0.05 ? Math.max(2, Math.round(8 * rockDensity)) : 0;
      for (let c = 0; c < reefClusters && rockCount < MAX_ROCKS - 8; c++) {
        const lat = -0.35 - rand() * 1.05;
        const lon = rand() * Math.PI * 2;
        const cDir = new THREE.Vector3(
          Math.cos(lat) * Math.cos(lon),
          Math.sin(lat),
          Math.cos(lat) * Math.sin(lon)
        ).normalize();
        const rocksInCluster = 4 + Math.floor(rand() * 5);
        for (let rIdx = 0; rIdx < rocksInCluster && rockCount < MAX_ROCKS; rIdx++) {
          dir
            .set(
              cDir.x + (rand() - 0.5) * 0.045,
              cDir.y + (rand() - 0.5) * 0.045,
              cDir.z + (rand() - 0.5) * 0.045
            )
            .normalize();
          const surfR = R - 0.65;
          this._v1.copy(dir).multiplyScalar(surfR);
          this._quat.setFromUnitVectors(this._up, dir);
          this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
          this._quat.multiply(this._rotY);

          const rs = (1.6 + rand() * 2.4) * propScale;
          this._scale.set(rs * (0.8 + rand() * 0.6), rs * (1.2 + rand() * 1.3), rs * (0.8 + rand() * 0.6));
          this._mat4.compose(this._v1, this._quat, this._scale);
          this.rockMesh.setMatrixAt(rockCount, this._mat4);
          // Sea stacks sit in open water so keep their ground AO collapsed
          this._aoScale.set(0.001, 0.001, 0.001);
          this._aoMat.compose(this._v1, this._quat, this._aoScale);
          this.rockAoMesh.setMatrixAt(rockCount, this._aoMat);

          const slate = 0.72 + rand() * 0.24;
          this._color.setRGB(slate * 0.92, slate * 0.95, slate);
          this.rockMesh.setColorAt(rockCount, this._color);
          rockCount++;
        }
      }

      const tuftCap = this.isSoftwareGl ? 5500 : MAX_TUFTS;
      const densityScale = clamp(0.65 + this.genConfig.treeDensity * 0.35, 0.5, 1);

      // Pass 1 (Grass 1 — outer rim along shoreline/boulders): significantly thinned out for a cleaner border
      const rimTuftTarget = Math.min(
        Math.round(tuftCap * 0.24),
        Math.round(4800 * densityScale)
      );

      for (let a = 0; a < 36000 && tuftCount < rimTuftTarget; a++) {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const h = this.faceHeights[f][idx];
        if (h < 22 || h > 475) continue;
        if (this.facePaths[f][idx] > 0.24) continue;

        const dArr = this.faceDirs[f];
        const nArr = this.faceNormals[f];
        dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
        nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
        if (dir.dot(nrm) < 0.78) continue;

        const jitter = 0.014;
        dir
          .set(
            dir.x + (rand() - 0.5) * jitter,
            dir.y + (rand() - 0.5) * jitter,
            dir.z + (rand() - 0.5) * jitter
          )
          .normalize();

        const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
        const fx = Math.min(FACE_N - 1, Math.round(lk.u01 * (FACE_N - 1)));
        const fy = Math.min(FACE_N - 1, Math.round(lk.v01 * (FACE_N - 1)));
        if (this.facePaths[lk.face][fy * FACE_N + fx] > 0.25) continue;
        const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
        if (jH < 20 || jH > 480) continue;

        const surfR = R + jH * hs - 0.06;
        this._v1.copy(dir).multiplyScalar(surfR);
        this._quat.setFromUnitVectors(this._up, dir);
        this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
        this._quat.multiply(this._rotY);

        const gs = (0.76 + rand() * 0.44) * propScale;
        this._scale.set(
          gs * (0.92 + rand() * 0.26),
          gs * (0.62 + rand() * 0.30),
          gs * (0.92 + rand() * 0.26)
        );
        this._mat4.compose(this._v1, this._quat, this._scale);
        this.grassMesh.setMatrixAt(tuftCount, this._mat4);

        const isSunlit = rand() > 0.84;
        this._color.setHSL(
          isSunlit ? 0.225 + rand() * 0.028 : 0.268 + (rand() - 0.5) * 0.045,
          0.42 + rand() * 0.16,
          0.56 + rand() * 0.20
        );
        this.grassMesh.setColorAt(tuftCount, this._color);
        tuftCount++;
      }

      // Pass 2 (Grass 2 — green top plateaus & lanes): dense single-blade style swaying meadow grass
      const grass2Cap = this.isSoftwareGl ? 11000 : MAX_GRASS2_BLADES;
      const grass2Target = Math.min(grass2Cap, Math.round(36000 * densityScale));

      for (let a = 0; a < 68000 && grass2Count < grass2Target; a++) {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const h = this.faceHeights[f][idx];
        if (h < 24 || h > 475) continue;
        if (this.facePaths[f][idx] <= 0.24) continue;

        const dArr = this.faceDirs[f];
        const nArr = this.faceNormals[f];
        dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
        nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
        if (dir.dot(nrm) < 0.84) continue;

        const patchBase = dir.clone();
        const bladesInDrift = 2 + (rand() > 0.35 ? 1 : 0);
        for (let b = 0; b < bladesInDrift && grass2Count < grass2Target; b++) {
          const jitter = 0.022;
          dir
            .set(
              patchBase.x + (rand() - 0.5) * jitter,
              patchBase.y + (rand() - 0.5) * jitter,
              patchBase.z + (rand() - 0.5) * jitter
            )
            .normalize();
          if (isNearClearing(dir)) continue;

          const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
          const fx = Math.min(FACE_N - 1, Math.round(lk.u01 * (FACE_N - 1)));
          const fy = Math.min(FACE_N - 1, Math.round(lk.v01 * (FACE_N - 1)));
          if (this.facePaths[lk.face][fy * FACE_N + fx] <= 0.22) continue;
          const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
          if (jH < 22 || jH > 480) continue;

          const surfR = R + jH * hs - 0.04;
          this._v1.copy(dir).multiplyScalar(surfR);
          this._quat.setFromUnitVectors(this._up, dir);
          this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
          this._quat.multiply(this._rotY);

          // Fine, natural arched meadow grass wisps across Grass 2 plateau
          const gs = (0.68 + rand() * 0.40) * propScale;
          this._scale.set(
            gs * (0.86 + rand() * 0.28),
            gs * (0.58 + rand() * 0.34),
            gs * (0.86 + rand() * 0.28)
          );
          this._mat4.compose(this._v1, this._quat, this._scale);
          this.grass2Mesh.setMatrixAt(grass2Count, this._mat4);

          const isSunlit = rand() > 0.84;
          this._color.setHSL(
            isSunlit ? 0.225 + rand() * 0.028 : 0.27 + (rand() - 0.5) * 0.045,
            0.40 + rand() * 0.18,
            0.54 + rand() * 0.22
          );
          this.grass2Mesh.setColorAt(grass2Count, this._color);
          grass2Count++;
        }
      }
    }

    this.populateAmbientFoliageAndWildlife(rand, propScale, pineSpots, rockSpots, isNearClearing, autoProps);

    this.pineMesh.count = treeCount;
    this.pineMesh.instanceMatrix.needsUpdate = true;
    if (this.pineMesh.instanceColor) this.pineMesh.instanceColor.needsUpdate = true;

    this.wildmanMesh.count = wildmanCount;
    this.wildmanMesh.instanceMatrix.needsUpdate = true;
    if (this.wildmanMesh.instanceColor) this.wildmanMesh.instanceColor.needsUpdate = true;

    this.rockMesh.count = rockCount;
    this.rockMesh.instanceMatrix.needsUpdate = true;
    if (this.rockMesh.instanceColor) this.rockMesh.instanceColor.needsUpdate = true;
    this.rockAoMesh.count = rockCount;
    this.rockAoMesh.instanceMatrix.needsUpdate = true;

    this.grassMesh.count = tuftCount;
    this.grassMesh.instanceMatrix.needsUpdate = true;
    if (this.grassMesh.instanceColor) this.grassMesh.instanceColor.needsUpdate = true;

    this.grass2Mesh.count = grass2Count;
    this.grass2Mesh.instanceMatrix.needsUpdate = true;
    if (this.grass2Mesh.instanceColor) this.grass2Mesh.instanceColor.needsUpdate = true;

    const totalGrass = tuftCount + grass2Count;
    this.lastStatsCounts = { trees: treeCount, rocks: rockCount, tufts: totalGrass };
    this.rebuildPlacedObjectMeshes();

    this.callbacks.onStatsChange?.({
      radius: Math.round(this.currentRadius),
      trees: treeCount,
      rocks: rockCount,
      tufts: totalGrass,
      villages: siteCount,
      objects: this.placedObjects.length,
      chunks: this.chunks.length,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  private smoothAllFacesOnce(): void {
    this.syncEdgeHeightsAndPaths();
    for (let f = 0; f < 6; f++) {
      const src = this.faceHeights[f];
      const copy = new Float32Array(src);
      for (let iy = 1; iy < FACE_N - 1; iy++) {
        for (let ix = 1; ix < FACE_N - 1; ix++) {
          const idx = iy * FACE_N + ix;
          copy[idx] =
            src[idx] * 0.4 +
            (src[idx - 1] + src[idx + 1] + src[idx - FACE_N] + src[idx + FACE_N]) * 0.15;
        }
      }
      this.faceHeights[f].set(copy);
    }
    this.syncEdgeHeightsAndPaths();
  }

  private disposeLandmarkGroup(): void {
    this.bannerCloths = [];
    this.runeCrystals = [];
    while (this.landmarkGroup.children.length > 0) {
      const child = this.landmarkGroup.children[0];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m.dispose();
        }
      });
      this.landmarkGroup.remove(child);
    }
  }

  public populatePlanetProps(_includeLandmarks = true): void {
    this.disposeLandmarkGroup();

    const rand = mulberry32(this.genConfig.seed * 31 + 17);
    const R = this.currentRadius;
    const hs = this.currentHeightScale;
    const propScale = PLANET_SIZES[this.genConfig.size].propScale;

    const treeTarget = Math.round(MAX_TREES * this.genConfig.treeDensity);
    const rockTarget = Math.round(MAX_ROCKS * 0.42 * clamp(this.genConfig.rockDensity, 0, 1));
    const tuftCap = this.isSoftwareGl ? 5500 : MAX_TUFTS;
    const tuftTarget = Math.min(tuftCap, Math.round(MAX_TUFTS * (0.62 + this.genConfig.treeDensity * 0.38)));

    const dir = new THREE.Vector3();
    const nrm = new THREE.Vector3();

    // Keep trees/rocks clear of user-placed objects
    const isNearVillage = (d: THREE.Vector3): boolean => {
      const clearDist = (7.2 * propScale) / R;
      for (let i = 0; i < this.placedObjects.length; i++) {
        const o = this.placedObjects[i];
        const dx = d.x - o.dir[0];
        const dy = d.y - o.dir[1];
        const dz = d.z - o.dir[2];
        if (dx * dx + dy * dy + dz * dz < clearDist * clearDist) return true;
      }
      return false;
    };

    let treeCount = 0;
    let rockCount = 0;
    let tuftCount = 0;
    let grass2Count = 0;
    const pineSpots: { dir: THREE.Vector3; surfR: number; topHeight: number }[] = [];
    const rockSpots: { dir: THREE.Vector3; surfR: number }[] = [];

    // Scatter sculpted pine trees on lush meadows
    const treeAttempts = Math.min(28000, treeTarget * 6 + 600);
    for (let a = 0; a < treeAttempts && treeCount < treeTarget; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * FACE_N);
      const iy = Math.floor(rand() * FACE_N);
      const idx = iy * FACE_N + ix;
      const h = this.faceHeights[f][idx];
      if (h < 34 || h > 525) continue;
      if (this.facePaths[f][idx] > 0.28) continue;

      const dArr = this.faceDirs[f];
      const nArr = this.faceNormals[f];
      dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
      nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
      const upDot = dir.dot(nrm);
      if (upDot < 0.78) continue;

      // Natural forest clumping via 3D noise
      const forestDensity = fbm3D(dir.x * 5.2, dir.y * 5.2, dir.z * 5.2, this.genConfig.seed + 701, 3);
      if (forestDensity < -0.14 + (1 - this.genConfig.treeDensity) * 0.22) continue;

      // Sub-cell jitter along tangent
      const jitter = 0.011;
      dir.x += (rand() - 0.5) * jitter;
      dir.y += (rand() - 0.5) * jitter;
      dir.z += (rand() - 0.5) * jitter;
      dir.normalize();
      if (isNearVillage(dir)) continue;

      const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
      const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      if (jH < 32 || jH > 530) continue;

      const surfR = R + jH * hs - 0.16;
      this._v1.copy(dir).multiplyScalar(surfR);
      this._quat.setFromUnitVectors(this._up, dir);
      this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
      this._quat.multiply(this._rotY);

      const s = (0.76 + rand() * 0.62) * propScale;
      const sy = s * (0.88 + rand() * 0.34);
      this._scale.set(s * (0.9 + rand() * 0.2), sy, s * (0.9 + rand() * 0.2));
      this._mat4.compose(this._v1, this._quat, this._scale);
      this.pineMesh.setMatrixAt(treeCount, this._mat4);

      // Subtle forest hue & sunlit variation
      this._color.setHSL(0.28 + (rand() - 0.5) * 0.06, 0.42 + rand() * 0.18, 0.85 + rand() * 0.24);
      this.pineMesh.setColorAt(treeCount, this._color);
      if (pineSpots.length < 360) {
        pineSpots.push({ dir: dir.clone(), surfR, topHeight: sy * 4.35 });
      }
      treeCount++;
    }

    // Scatter angular cliff wedges & coastal sea stacks
    const rockAttempts = Math.min(22000, rockTarget * 7 + 500);
    for (let a = 0; a < rockAttempts && rockCount < rockTarget; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * FACE_N);
      const iy = Math.floor(rand() * FACE_N);
      const idx = iy * FACE_N + ix;
      const h = this.faceHeights[f][idx];

      const dArr = this.faceDirs[f];
      const nArr = this.faceNormals[f];
      dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
      nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
      const upDot = dir.dot(nrm);

      const isCoastalStack = h > -34 && h < 22 && rand() < 0.28;
      const isCliffShoulder = h > 20 && upDot < 0.74;
      const isHighlandBoulder = h > 290 && upDot > 0.72 && rand() < 0.24;

      if (!isCoastalStack && !isCliffShoulder && !isHighlandBoulder) continue;

      const jitter = 0.012;
      dir.x += (rand() - 0.5) * jitter;
      dir.y += (rand() - 0.5) * jitter;
      dir.z += (rand() - 0.5) * jitter;
      dir.normalize();
      if (isNearVillage(dir)) continue;

      const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
      const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      const surfR = R + jH * hs - (isCoastalStack ? 0.2 : 0.35);

      this._v1.copy(dir).multiplyScalar(surfR);
      this._quat.setFromUnitVectors(this._up, dir);
      this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
      this._quat.multiply(this._rotY);

      const baseS = (isCoastalStack ? 1.15 + rand() * 1.45 : 0.72 + rand() * 1.15) * propScale;
      this._scale.set(
        baseS * (0.85 + rand() * 0.55),
        baseS * (isCoastalStack ? 1.2 + rand() * 0.9 : 0.65 + rand() * 0.75),
        baseS * (0.85 + rand() * 0.55)
      );
      this._mat4.compose(this._v1, this._quat, this._scale);
      this.rockMesh.setMatrixAt(rockCount, this._mat4);

      this._aoPos.copy(dir).multiplyScalar(R + jH * hs + 0.08);
      this._aoScale.set(
        isCoastalStack ? 0.001 : this._scale.x * 1.45,
        1,
        isCoastalStack ? 0.001 : this._scale.z * 1.45
      );
      this._aoMat.compose(this._aoPos, this._quat, this._aoScale);
      this.rockAoMesh.setMatrixAt(rockCount, this._aoMat);

      const granite = 0.84 + rand() * 0.28;
      this._color.setRGB(granite * 0.96, granite * 0.98, granite * 1.02);
      this.rockMesh.setColorAt(rockCount, this._color);
      if (rockSpots.length < 220 && !isCoastalStack && jH > 12) {
        rockSpots.push({ dir: dir.clone(), surfR: surfR + this._scale.y * 1.1 });
      }
      rockCount++;
    }

    // Pass 1 (Grass 1): thinned coastal/border meadow rosettes
    const balancedTuftTarget = Math.min(tuftTarget, Math.round(tuftCap * 0.26));
    const tuftAttempts = Math.min(36000, balancedTuftTarget * 5 + 600);
    for (let a = 0; a < tuftAttempts && tuftCount < balancedTuftTarget; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * FACE_N);
      const iy = Math.floor(rand() * FACE_N);
      const idx = iy * FACE_N + ix;
      const h = this.faceHeights[f][idx];
      if (h < 24 || h > 475) continue;
      if (this.facePaths[f][idx] > 0.24) continue;

      const dArr = this.faceDirs[f];
      const nArr = this.faceNormals[f];
      dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
      nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
      if (dir.dot(nrm) < 0.78) continue;

      const jitter = 0.014;
      dir
        .set(
          dir.x + (rand() - 0.5) * jitter,
          dir.y + (rand() - 0.5) * jitter,
          dir.z + (rand() - 0.5) * jitter
        )
        .normalize();
      if (isNearVillage(dir)) continue;

      const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
      const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      if (jH < 22 || jH > 480) continue;

      const surfR = R + jH * hs - 0.05;
      this._v1.copy(dir).multiplyScalar(surfR);
      this._quat.setFromUnitVectors(this._up, dir);
      this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
      this._quat.multiply(this._rotY);

      const gs = (0.76 + rand() * 0.44) * propScale;
      this._scale.set(
        gs * (0.92 + rand() * 0.26),
        gs * (0.62 + rand() * 0.30),
        gs * (0.92 + rand() * 0.26)
      );
      this._mat4.compose(this._v1, this._quat, this._scale);
      this.grassMesh.setMatrixAt(tuftCount, this._mat4);

      const isSunlit = rand() > 0.84;
      this._color.setHSL(
        isSunlit ? 0.225 + rand() * 0.028 : 0.268 + (rand() - 0.5) * 0.045,
        0.42 + rand() * 0.16,
        0.56 + rand() * 0.20
      );
      this.grassMesh.setColorAt(tuftCount, this._color);
      tuftCount++;
    }

    // Pass 2 (Grass 2): lush single-blade meadow grass across flat tops and open hills
    const grass2Cap = this.isSoftwareGl ? 11000 : MAX_GRASS2_BLADES;
    const grass2Target = Math.min(
      grass2Cap,
      Math.round(32000 * clamp(0.62 + this.genConfig.treeDensity * 0.38, 0.5, 1))
    );
    for (let a = 0; a < 64000 && grass2Count < grass2Target; a++) {
      const f = Math.floor(rand() * 6);
      const ix = Math.floor(rand() * FACE_N);
      const iy = Math.floor(rand() * FACE_N);
      const idx = iy * FACE_N + ix;
      const h = this.faceHeights[f][idx];
      if (h < 24 || h > 475) continue;

      const dArr = this.faceDirs[f];
      const nArr = this.faceNormals[f];
      dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
      nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
      if (dir.dot(nrm) < 0.82) continue;

      const patchBase = dir.clone();
      const bladesInDrift = 2 + (rand() > 0.4 ? 1 : 0);
      for (let b = 0; b < bladesInDrift && grass2Count < grass2Target; b++) {
        const jitter = 0.022;
        dir
          .set(
            patchBase.x + (rand() - 0.5) * jitter,
            patchBase.y + (rand() - 0.5) * jitter,
            patchBase.z + (rand() - 0.5) * jitter
          )
          .normalize();
        if (isNearVillage(dir)) continue;

        const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
        const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
        if (jH < 22 || jH > 480) continue;

        const surfR = R + jH * hs - 0.04;
        this._v1.copy(dir).multiplyScalar(surfR);
        this._quat.setFromUnitVectors(this._up, dir);
        this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
        this._quat.multiply(this._rotY);

        const gs = (0.68 + rand() * 0.40) * propScale;
        this._scale.set(
          gs * (0.86 + rand() * 0.28),
          gs * (0.58 + rand() * 0.34),
          gs * (0.86 + rand() * 0.28)
        );
        this._mat4.compose(this._v1, this._quat, this._scale);
        this.grass2Mesh.setMatrixAt(grass2Count, this._mat4);

        const isSunlit = rand() > 0.84;
        this._color.setHSL(
          isSunlit ? 0.225 + rand() * 0.028 : 0.27 + (rand() - 0.5) * 0.045,
          0.40 + rand() * 0.18,
          0.54 + rand() * 0.22
        );
        this.grass2Mesh.setColorAt(grass2Count, this._color);
        grass2Count++;
      }
    }

    this.populateAmbientFoliageAndWildlife(rand, propScale, pineSpots, rockSpots, isNearVillage, true);

    this.pineMesh.count = treeCount;
    this.pineMesh.instanceMatrix.needsUpdate = true;
    if (this.pineMesh.instanceColor) this.pineMesh.instanceColor.needsUpdate = true;

    this.rockMesh.count = rockCount;
    this.rockMesh.instanceMatrix.needsUpdate = true;
    if (this.rockMesh.instanceColor) this.rockMesh.instanceColor.needsUpdate = true;
    this.rockAoMesh.count = rockCount;
    this.rockAoMesh.instanceMatrix.needsUpdate = true;

    this.grassMesh.count = tuftCount;
    this.grassMesh.instanceMatrix.needsUpdate = true;
    if (this.grassMesh.instanceColor) this.grassMesh.instanceColor.needsUpdate = true;

    this.grass2Mesh.count = grass2Count;
    this.grass2Mesh.instanceMatrix.needsUpdate = true;
    if (this.grass2Mesh.instanceColor) this.grass2Mesh.instanceColor.needsUpdate = true;

    const totalGrass = tuftCount + grass2Count;
    this.lastStatsCounts = { trees: treeCount, rocks: rockCount, tufts: totalGrass };
    this.rebuildPlacedObjectMeshes();

    this.callbacks.onStatsChange?.({
      radius: Math.round(this.currentRadius),
      trees: treeCount,
      rocks: rockCount,
      tufts: totalGrass,
      villages: 0,
      objects: this.placedObjects.length,
      chunks: this.chunks.length,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  /**
   * Populates lush leafy bushes, meadow wildflower clusters, soaring & perched dark crows,
   * and intermittent low-lying ~10% mist nestled among the pine groves.
   */
  private populateAmbientFoliageAndWildlife(
    rand: () => number,
    propScale: number,
    pineSpots: { dir: THREE.Vector3; surfR: number; topHeight: number }[],
    rockSpots: { dir: THREE.Vector3; surfR: number }[],
    isBlocked: (d: THREE.Vector3) => boolean,
    allowProps: boolean
  ): void {
    const R = this.currentRadius;
    const hs = this.currentHeightScale;
    const dir = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const whiteTint = new THREE.Color('#ffffff');

    let bushCount = 0;
    let flowerCount = 0;
    this.crows = [];
    this.treeMistWisps = [];

    if (allowProps) {
      const densityScale = clamp(0.62 + this.genConfig.treeDensity * 0.38, 0.45, 1);

      // 1. Leafy hedgerow & woodland-edge bushes (clustered near pines, outcrops, and grassy slopes)
      const bushCap = this.isSoftwareGl ? 620 : MAX_BUSHES;
      const bushTarget = Math.min(bushCap, Math.round(1350 * densityScale));

      const placeBush = (bDir: THREE.Vector3, scaleBoost = 1.0): boolean => {
        if (bushCount >= bushTarget) return false;
        if (isBlocked(bDir)) return false;
        const lk = unitDirToFaceUV(bDir.x, bDir.y, bDir.z);
        const fx = Math.min(FACE_N - 1, Math.round(lk.u01 * (FACE_N - 1)));
        const fy = Math.min(FACE_N - 1, Math.round(lk.v01 * (FACE_N - 1)));
        const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
        if (jH < 24 || jH > 460) return false;
        if (this.facePaths[lk.face][fy * FACE_N + fx] > 0.48) return false;

        const surfR = R + jH * hs - 0.1;
        this._v1.copy(bDir).multiplyScalar(surfR);
        this._quat.setFromUnitVectors(this._up, bDir);
        this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
        this._quat.multiply(this._rotY);

        const bs = (0.72 + rand() * 0.62) * propScale * scaleBoost;
        this._scale.set(
          bs * (0.90 + rand() * 0.34),
          bs * (0.78 + rand() * 0.34),
          bs * (0.90 + rand() * 0.34)
        );
        this._mat4.compose(this._v1, this._quat, this._scale);
        this.bushMesh.setMatrixAt(bushCount, this._mat4);

        this._color.setHSL(
          0.265 + (rand() - 0.5) * 0.055,
          0.36 + rand() * 0.18,
          0.72 + rand() * 0.24
        );
        this.bushMesh.setColorAt(bushCount, this._color);
        bushCount++;
        return true;
      };

      // Tuck natural shrub clusters right around pine tree bases & rocky outcrops
      for (let i = 0; i < pineSpots.length && bushCount < Math.round(bushTarget * 0.42); i++) {
        if (rand() > 0.68) continue;
        const p = pineSpots[i];
        const clusterN = 1 + (rand() > 0.55 ? 1 : 0);
        for (let k = 0; k < clusterN; k++) {
          dir
            .set(
              p.dir.x + (rand() - 0.5) * 0.022,
              p.dir.y + (rand() - 0.5) * 0.022,
              p.dir.z + (rand() - 0.5) * 0.022
            )
            .normalize();
          placeBush(dir, 0.92 + rand() * 0.3);
        }
      }

      for (let i = 0; i < rockSpots.length && bushCount < Math.round(bushTarget * 0.58); i++) {
        if (rand() > 0.58) continue;
        const rSpot = rockSpots[i];
        dir
          .set(
            rSpot.dir.x + (rand() - 0.5) * 0.02,
            rSpot.dir.y + (rand() - 0.5) * 0.02,
            rSpot.dir.z + (rand() - 0.5) * 0.02
          )
          .normalize();
        placeBush(dir, 0.85 + rand() * 0.28);
      }

      // Scatter remaining lush meadow bushes along hills & woodland fringes
      for (let a = 0; a < 18000 && bushCount < bushTarget; a++) {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const h = this.faceHeights[f][idx];
        if (h < 28 || h > 455) continue;
        if (this.facePaths[f][idx] > 0.42) continue;

        const dArr = this.faceDirs[f];
        const nArr = this.faceNormals[f];
        dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
        nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
        if (dir.dot(nrm) < 0.78) continue;

        const clump = fbm3D(dir.x * 7.2, dir.y * 7.2, dir.z * 7.2, this.genConfig.seed + 331, 2);
        if (clump < -0.04) continue;

        dir
          .set(
            dir.x + (rand() - 0.5) * 0.015,
            dir.y + (rand() - 0.5) * 0.015,
            dir.z + (rand() - 0.5) * 0.015
          )
          .normalize();
        placeBush(dir, 1.0);
      }

      // 2. Meadow wildflower patches (daisies, golden buttercups, sky-blue & soft lilac blossoms)
      const flowerCap = this.isSoftwareGl ? 1100 : MAX_FLOWERS;
      const flowerTarget = Math.min(flowerCap, Math.round(3000 * densityScale));
      const flowerPalette = [
        new THREE.Color('#fafcf5'), // crisp white daisy
        new THREE.Color('#f7f9ef'), // warm cream daisy
        new THREE.Color('#f8d548'), // golden buttercup
        new THREE.Color('#8ec8f8'), // meadow sky-blue blossom
        new THREE.Color('#d6a8f4'), // soft wild lavender
      ];

      for (let a = 0; a < 22000 && flowerCount < flowerTarget; a++) {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const h = this.faceHeights[f][idx];
        if (h < 26 || h > 440) continue;

        const dArr = this.faceDirs[f];
        const nArr = this.faceNormals[f];
        dir.set(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]);
        nrm.set(nArr[idx * 3], nArr[idx * 3 + 1], nArr[idx * 3 + 2]);
        if (dir.dot(nrm) < 0.84) continue;

        // Pick one harmonious meadow bloom hue per patch
        const pick = rand();
        const patchColor =
          pick < 0.44
            ? flowerPalette[0]
            : pick < 0.62
              ? flowerPalette[1]
              : pick < 0.84
                ? flowerPalette[2]
                : pick < 0.94
                  ? flowerPalette[3]
                  : flowerPalette[4];

        const patchCenter = dir.clone();
        const clusterCount = 2 + Math.floor(rand() * 4);
        for (let k = 0; k < clusterCount && flowerCount < flowerTarget; k++) {
          const jitter = 0.014;
          dir
            .set(
              patchCenter.x + (rand() - 0.5) * jitter,
              patchCenter.y + (rand() - 0.5) * jitter,
              patchCenter.z + (rand() - 0.5) * jitter
            )
            .normalize();
          if (isBlocked(dir)) continue;

          const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
          const jH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
          if (jH < 24 || jH > 445) continue;

          const surfR = R + jH * hs - 0.04;
          this._v1.copy(dir).multiplyScalar(surfR);
          this._quat.setFromUnitVectors(this._up, dir);
          this._rotY.setFromAxisAngle(this._up, rand() * Math.PI * 2);
          this._quat.multiply(this._rotY);

          const fs = (0.72 + rand() * 0.46) * propScale;
          this._scale.set(fs, fs * (0.76 + rand() * 0.34), fs);
          this._mat4.compose(this._v1, this._quat, this._scale);

          this.flowerStemMesh.setMatrixAt(flowerCount, this._mat4);
          this.flowerStemMesh.setColorAt(flowerCount, whiteTint);

          this.flowerBloomMesh.setMatrixAt(flowerCount, this._mat4);
          this._color.copy(patchColor);
          this._color.offsetHSL((rand() - 0.5) * 0.015, 0, (rand() - 0.5) * 0.06);
          this.flowerBloomMesh.setColorAt(flowerCount, this._color);
          flowerCount++;
        }
      }
    }

    // 3. Low-lying translucent mist wisps nestled right around pine tree groves (~10% intermittent fog)
    const mistCap = this.isSoftwareGl ? 65 : MAX_TREE_MIST;
    const makeTangentBasis = (unitDir: THREE.Vector3): [THREE.Vector3, THREE.Vector3] => {
      const ref = Math.abs(unitDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(ref, unitDir).normalize();
      const v = new THREE.Vector3().crossVectors(unitDir, u).normalize();
      return [u, v];
    };

    // Prioritize groves on the playable northern hemisphere when a Bastion level is loaded
    const activePines =
      this.activeBastionLevel && pineSpots.some((p) => p.dir.y > 0.35)
        ? pineSpots.filter((p) => p.dir.y > 0.35)
        : pineSpots;
    const activeRocks =
      this.activeBastionLevel && rockSpots.some((r) => r.dir.y > 0.35)
        ? rockSpots.filter((r) => r.dir.y > 0.35)
        : rockSpots;

    if (activePines.length > 0) {
      const step = Math.max(1, Math.floor(activePines.length / mistCap));
      for (let i = 0; i < activePines.length && this.treeMistWisps.length < mistCap; i += step) {
        const p = activePines[i];
        const mDir = p.dir
          .clone()
          .add(
            new THREE.Vector3(
              (rand() - 0.5) * 0.012,
              (rand() - 0.5) * 0.012,
              (rand() - 0.5) * 0.012
            )
          )
          .normalize();
        const [tu, tv] = makeTangentBasis(mDir);
        const lowHover = (0.95 + rand() * 1.45) * propScale;
        const wispSize = (6.5 + rand() * 6.5) * propScale;
        this.treeMistWisps.push({
          dir: mDir,
          tangentU: tu,
          tangentV: tv,
          baseRadius: p.surfR + lowHover,
          scaleX: wispSize,
          scaleZ: wispSize * (0.78 + rand() * 0.44),
          yaw: rand() * Math.PI * 2,
          driftSpeed: (rand() > 0.5 ? 1 : -1) * (0.04 + rand() * 0.06),
          phase: rand() * Math.PI * 2,
        });
      }
    }

    // 4. Soaring & perched dark crows (flocks circling above pine groves & hills + perched scouts)
    const flyingCount = this.isSoftwareGl ? 12 : 20;
    const perchedCount = this.isSoftwareGl ? 4 : 6;

    for (let i = 0; i < flyingCount && this.crows.length < MAX_CROWS; i++) {
      let anchorDir: THREE.Vector3;
      if (activePines.length > 0 && rand() < 0.78) {
        anchorDir = activePines[Math.floor(rand() * activePines.length)].dir.clone();
      } else if (this.activeBastionLevel) {
        // Stay over the playable island cap when a level is active
        const capAng = rand() * Math.PI * 2;
        const capRad = Math.tan(0.18 + rand() * 0.52);
        anchorDir = new THREE.Vector3(Math.cos(capAng) * capRad, 1, Math.sin(capAng) * capRad).normalize();
      } else {
        const f = Math.floor(rand() * 6);
        const ix = Math.floor(rand() * FACE_N);
        const iy = Math.floor(rand() * FACE_N);
        const idx = iy * FACE_N + ix;
        const dArr = this.faceDirs[f];
        anchorDir = new THREE.Vector3(dArr[idx * 3], dArr[idx * 3 + 1], dArr[idx * 3 + 2]).normalize();
      }
      const [tu, tv] = makeTangentBasis(anchorDir);
      const cw = rand() > 0.5 ? 1 : -1;
      this.crows.push({
        mode: 'flying',
        centerDir: anchorDir,
        tangentU: tu,
        tangentV: tv,
        orbitRadiusRad: 0.055 + rand() * 0.095,
        angle: rand() * Math.PI * 2,
        angSpeed: cw * (0.18 + rand() * 0.16),
        altitude: (8.5 + rand() * 11.5) * propScale,
        flapPhase: rand() * Math.PI * 2,
        flapSpeed: 8.5 + rand() * 3.0,
        glidePhase: rand() * Math.PI * 2,
        scale: (0.85 + rand() * 0.42) * propScale,
        perchDir: anchorDir.clone(),
        perchSurfR: R,
        perchYaw: 0,
      });
    }

    for (let i = 0; i < perchedCount && this.crows.length < MAX_CROWS; i++) {
      let pDir: THREE.Vector3 | null = null;
      let pSurfR = R;
      if (activePines.length > 0 && (i % 2 === 0 || activeRocks.length === 0)) {
        const p = activePines[Math.floor(rand() * activePines.length)];
        pDir = p.dir.clone();
        pSurfR = p.surfR + p.topHeight * 0.96;
      } else if (activeRocks.length > 0) {
        const rSpot = activeRocks[Math.floor(rand() * activeRocks.length)];
        pDir = rSpot.dir.clone();
        pSurfR = rSpot.surfR;
      }
      if (!pDir) continue;
      const [tu, tv] = makeTangentBasis(pDir);
      const perchScale = (0.86 + rand() * 0.28) * propScale;
      this.crows.push({
        mode: 'perched',
        centerDir: pDir.clone(),
        tangentU: tu,
        tangentV: tv,
        orbitRadiusRad: 0,
        angle: 0,
        angSpeed: 0,
        altitude: 0,
        flapPhase: rand() * Math.PI * 2,
        flapSpeed: 6.0,
        glidePhase: rand() * Math.PI * 2,
        scale: perchScale,
        perchDir: pDir,
        perchSurfR: pSurfR + 0.24 * perchScale,
        perchYaw: rand() * Math.PI * 2,
      });
    }

    this.bushMesh.count = bushCount;
    this.bushMesh.instanceMatrix.needsUpdate = true;
    if (this.bushMesh.instanceColor) this.bushMesh.instanceColor.needsUpdate = true;

    this.flowerStemMesh.count = flowerCount;
    this.flowerStemMesh.instanceMatrix.needsUpdate = true;
    if (this.flowerStemMesh.instanceColor) this.flowerStemMesh.instanceColor.needsUpdate = true;

    this.flowerBloomMesh.count = flowerCount;
    this.flowerBloomMesh.instanceMatrix.needsUpdate = true;
    if (this.flowerBloomMesh.instanceColor) this.flowerBloomMesh.instanceColor.needsUpdate = true;

    this.crowBodyMesh.count = this.crows.length;
    this.crowLeftWingMesh.count = this.crows.length;
    this.crowRightWingMesh.count = this.crows.length;
    this.treeMistMesh.count = this.treeMistWisps.length;

    // Seed initial crow & tree-mist transforms immediately so frame 0 is accurate
    this.updateSphereCrows(0);
    this.updateTreeMist(0);

    // Populate reactive critters (deer/rabbits/foxes), water surface life (fish ripples,
    // reeds + dragonflies/fireflies, shoreline waves & anchored canoes), and ancient landmarks
    this.livingWorld.populate({
      planetRadius: R,
      heightScale: hs,
      faceCount: 6,
      faceN: FACE_N,
      faceHeights: this.faceHeights,
      faceDirs: this.faceDirs,
      faceNormals: this.faceNormals,
      facePaths: this.facePaths,
      sampleHeightAtDir: (d) => {
        const lk = unitDirToFaceUV(d.x, d.y, d.z);
        return this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      },
      isBlocked,
      isSoftwareGl: this.isSoftwareGl,
      propScale,
      rand,
    });
  }

  /**
   * Organically wears terrain from grass to packed dirt wherever villagers walk
   * repeatedly between huts, trees, and shrines. Marks only affected chunks' aPath
   * attributes dirty for throttled GPU upload.
   */
  public wearPathAtDir(dir: THREE.Vector3, amount = 0.045, radiusCells = 1.6): void {
    const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
    const f = lk.face;
    const pArr = this.facePaths[f];
    const hArr = this.faceHeights[f];
    if (!pArr || !hArr) return;

    const cx = lk.u01 * (FACE_N - 1);
    const cy = lk.v01 * (FACE_N - 1);
    const rCeil = Math.ceil(radiusCells);
    const minX = Math.max(0, Math.floor(cx) - rCeil);
    const maxX = Math.min(FACE_N - 1, Math.ceil(cx) + rCeil);
    const minY = Math.max(0, Math.floor(cy) - rCeil);
    const maxY = Math.min(FACE_N - 1, Math.ceil(cy) + rCeil);

    const stride = CHUNK_N - 1;
    const chunksPerSide = (FACE_N - 1) / stride;
    let touched = false;

    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const dist = Math.hypot(gx - cx, gy - cy);
        if (dist > radiusCells) continue;
        const idx = gy * FACE_N + gx;
        // Only wear walkable land above shoreline
        if (hArr[idx] < 10) continue;
        const falloff = 1 - dist / (radiusCells + 0.001);
        const cur = pArr[idx];
        const next = Math.min(0.95, cur + amount * falloff * (1 - cur * 0.45));
        if (next > cur + 0.001) {
          pArr[idx] = next;
          touched = true;
        }
      }
    }

    if (!touched) return;

    const cMinX = Math.max(0, Math.floor(minX / stride));
    const cMaxX = Math.min(chunksPerSide - 1, Math.floor(maxX / stride));
    const cMinY = Math.max(0, Math.floor(minY / stride));
    const cMaxY = Math.min(chunksPerSide - 1, Math.floor(maxY / stride));
    for (let cY = cMinY; cY <= cMaxY; cY++) {
      for (let cX = cMinX; cX <= cMaxX; cX++) {
        const chunkId = (f * chunksPerSide + cY) * chunksPerSide + cX;
        this.dirtyPathChunks.add(chunkId);
      }
    }
  }

  private flushDirtyPaths(dt: number): void {
    if (this.dirtyPathChunks.size === 0) return;
    this.pathFlushTimer += dt;
    if (this.pathFlushTimer < 0.22) return;
    this.pathFlushTimer = 0;

    const stride = CHUNK_N - 1;
    for (const chunkId of this.dirtyPathChunks) {
      const chunk = this.chunks[chunkId];
      if (!chunk) continue;
      const pArr = this.facePaths[chunk.face];
      const pathAttr = chunk.geometry.attributes.aPath as THREE.BufferAttribute;
      const outPath = pathAttr.array as Float32Array;
      const startX = chunk.cx * stride;
      const startY = chunk.cy * stride;
      let v = 0;
      for (let ly = 0; ly < CHUNK_N; ly++) {
        const gy = startY + ly;
        for (let lx = 0; lx < CHUNK_N; lx++) {
          outPath[v++] = pArr[gy * FACE_N + (startX + lx)];
        }
      }
      pathAttr.needsUpdate = true;
    }
    this.dirtyPathChunks.clear();
  }

  public triggerCritterPanic(
    dir: THREE.Vector3,
    angularRadius = 0.22,
    duration = 5.5,
  ): void {
    this.livingWorld.triggerCritterPanic(dir, angularRadius, duration);
  }

  /**
   * Updates soaring & perched spherical-planet crows with zero per-frame heap allocations.
   */
  private updateSphereCrows(dt: number): void {
    const count = this.crows.length;
    if (count === 0) return;

    const R = this.currentRadius;
    const hs = this.currentHeightScale;
    const t = this.elapsed;

    for (let i = 0; i < count; i++) {
      const crow = this.crows[i];
      let flapAngle = -0.35;

      if (crow.mode === 'flying') {
        crow.angle += crow.angSpeed * dt;
        const a = crow.angle;
        const r = crow.orbitRadiusRad * (1 + Math.sin(a * 2 + crow.glidePhase) * 0.14);
        const cosR = Math.cos(r);
        const sinR = Math.sin(r);
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);

        this._crowDir
          .copy(crow.centerDir)
          .multiplyScalar(cosR)
          .addScaledVector(crow.tangentU, cosA * sinR)
          .addScaledVector(crow.tangentV, sinA * sinR)
          .normalize();

        const dirSign = crow.angSpeed >= 0 ? 1 : -1;
        this._crowFwd
          .copy(crow.tangentU)
          .multiplyScalar(-sinA * dirSign)
          .addScaledVector(crow.tangentV, cosA * dirSign);
        this._crowFwd.addScaledVector(this._crowDir, -this._crowFwd.dot(this._crowDir)).normalize();

        const lk = unitDirToFaceUV(this._crowDir.x, this._crowDir.y, this._crowDir.z);
        const terrainH = Math.max(0, this.sampleFaceBilinear(lk.face, lk.u01, lk.v01));
        const bob = Math.sin(t * 1.35 + crow.glidePhase) * 0.75;
        const flyRadius = R + terrainH * hs + crow.altitude + bob;
        this._crowPos.copy(this._crowDir).multiplyScalar(flyRadius);

        // Right-handed basis: X = right (up x fwd), Y = radial up, Z = forward
        this._crowRight.crossVectors(this._crowDir, this._crowFwd).normalize();
        this._crowBasis.makeBasis(this._crowRight, this._crowDir, this._crowFwd);
        this._crowQuat.setFromRotationMatrix(this._crowBasis);

        // Subtle aerodynamic banking into the turn
        this._crowBankQuat.setFromAxisAngle(this._crowFwd, -dirSign * 0.24);
        this._crowQuat.premultiply(this._crowBankQuat);

        // Alternate lively wingbeats with outstretched soaring glides
        const glideCycle = Math.sin(t * 0.52 + crow.glidePhase);
        const flapWeight = smoothstep(-0.25, 0.35, glideCycle);
        crow.flapPhase += crow.flapSpeed * dt * (0.45 + 0.55 * flapWeight);
        flapAngle = lerp(0.10, Math.sin(crow.flapPhase) * 0.68, flapWeight);
      } else {
        this._crowDir.copy(crow.perchDir);
        this._crowPos.copy(crow.perchDir).multiplyScalar(crow.perchSurfR);

        const glance = crow.perchYaw + Math.sin(t * 0.85 + crow.glidePhase) * 0.42;
        this._crowFwd
          .copy(crow.tangentU)
          .multiplyScalar(Math.cos(glance))
          .addScaledVector(crow.tangentV, Math.sin(glance))
          .normalize();
        this._crowRight.crossVectors(this._crowDir, this._crowFwd).normalize();
        this._crowBasis.makeBasis(this._crowRight, this._crowDir, this._crowFwd);
        this._crowQuat.setFromRotationMatrix(this._crowBasis);

        const ruffle = Math.max(0, Math.sin(t * 0.45 + crow.glidePhase) - 0.88) * 8.0;
        flapAngle = -0.92 + Math.sin(t * 14.0 + crow.flapPhase) * 0.28 * ruffle;
      }

      this._crowScale.setScalar(crow.scale);
      this._crowMat.compose(this._crowPos, this._crowQuat, this._crowScale);
      this.crowBodyMesh.setMatrixAt(i, this._crowMat);

      if (crow.mode === 'perched') {
        this._crowWingMat.makeRotationZ(-flapAngle);
        this._crowWingMat.scale(this._scale.set(0.62, 0.72, 0.76));
        this._crowWingMat.premultiply(this._crowMat);
        this.crowLeftWingMesh.setMatrixAt(i, this._crowWingMat);

        this._crowWingMat.makeRotationZ(flapAngle);
        this._crowWingMat.scale(this._scale.set(0.62, 0.72, 0.76));
        this._crowWingMat.premultiply(this._crowMat);
        this.crowRightWingMesh.setMatrixAt(i, this._crowWingMat);
      } else {
        this._crowWingMat.makeRotationZ(-flapAngle);
        this._crowWingMat.premultiply(this._crowMat);
        this.crowLeftWingMesh.setMatrixAt(i, this._crowWingMat);

        this._crowWingMat.makeRotationZ(flapAngle);
        this._crowWingMat.premultiply(this._crowMat);
        this.crowRightWingMesh.setMatrixAt(i, this._crowWingMat);
      }
    }

    this.crowBodyMesh.instanceMatrix.needsUpdate = true;
    this.crowLeftWingMesh.instanceMatrix.needsUpdate = true;
    this.crowRightWingMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Gently cycles occasional ~10% low-lying translucent mist drifting softly among pine trees.
   */
  private updateTreeMist(dt: number): void {
    const count = this.treeMistWisps.length;
    if (count === 0) {
      this.treeMistMesh.visible = false;
      return;
    }

    // Slow intermittent cycle (~78s period): clear roughly half the time, peaking at ~10% mist
    const mistWave = Math.sin(this.elapsed * 0.08 + 0.55);
    const rainBias = this.weatherConfig.rain ? 0.22 : 0.0;
    const intermittent = smoothstep(0.06 - rainBias, 0.84, mistWave);
    const targetOpacity = intermittent * (0.105 + (this.weatherConfig.rain ? 0.035 : 0));

    this.treeMistMat.opacity = targetOpacity;
    const shouldShow = targetOpacity > 0.003;
    this.treeMistMesh.visible = shouldShow;
    if (!shouldShow && dt > 0) return;

    const t = this.elapsed;
    for (let i = 0; i < count; i++) {
      const w = this.treeMistWisps[i];
      const driftAngle = w.yaw + t * w.driftSpeed;
      const swayU = Math.sin(t * 0.16 + w.phase) * 0.0045;
      const swayV = Math.cos(t * 0.13 + w.phase * 1.3) * 0.0045;

      this._crowDir
        .copy(w.dir)
        .addScaledVector(w.tangentU, swayU)
        .addScaledVector(w.tangentV, swayV)
        .normalize();
      this._crowPos
        .copy(this._crowDir)
        .multiplyScalar(w.baseRadius + Math.sin(t * 0.24 + w.phase) * 0.28);

      this._quat.setFromUnitVectors(this._up, this._crowDir);
      this._rotY.setFromAxisAngle(this._up, driftAngle);
      this._quat.multiply(this._rotY);

      const breathe = 0.94 + Math.sin(t * 0.22 + w.phase) * 0.08;
      this._scale.set(w.scaleX * breathe, 1.0, w.scaleZ * breathe);
      this._mat4.compose(this._crowPos, this._quat, this._scale);
      this.treeMistMesh.setMatrixAt(i, this._mat4);
    }
    this.treeMistMesh.instanceMatrix.needsUpdate = true;
  }

  private rebuildOrbitingClouds(): void {
    while (this.cloudPivot.children.length > 0) {
      const c = this.cloudPivot.children[0];
      c.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m.dispose();
        }
      });
      this.cloudPivot.remove(c);
    }
    this.cloudMeshes = [];

    const rand = mulberry32(this.genConfig.seed + 5501);
    const R = this.currentRadius;
    const reliefScale = PLANET_SIZES[this.genConfig.size].reliefScale;

    const mainCloudMat = new THREE.MeshStandardMaterial({
      color: this.currentCloudTint.clone(),
      emissive: new THREE.Color('#a8d4ff'),
      emissiveIntensity: 0,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.22,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      flatShading: false,
    });
    const wispCloudMat = new THREE.MeshStandardMaterial({
      color: this.currentCloudTint.clone(),
      emissive: new THREE.Color('#b8dcff'),
      emissiveIntensity: 0,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.2,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      flatShading: false,
    });
    this.mainCloudMat = mainCloudMat;
    this.wispCloudMat = wispCloudMat;

    const cloudCount = 38;
    const puffGeo = new THREE.IcosahedronGeometry(1, 2);

    for (let i = 0; i < cloudCount; i++) {
      const isHighWisp = i >= 24;
      const cluster = new THREE.Group();

      // Distribute richly across both the sunlit northern dome and surrounding global bands
      const lat =
        i < 8
          ? 0.22 + rand() * 1.25 // Sparse wisps over the sunlit dome, not a ceiling
          : (rand() - 0.5) * 2.45;
      const lon = (i / cloudCount) * Math.PI * 2 + (rand() - 0.5) * 0.6;
      const dir = new THREE.Vector3(
        Math.cos(lat) * Math.cos(lon),
        Math.sin(lat),
        Math.cos(lat) * Math.sin(lon)
      ).normalize();

      // Park decks well above the play space (~50-90 units up on medium) so
      // they read as sky, not an overhead ceiling in first-person/RTS views
      const alt = isHighWisp
        ? R + 52 * reliefScale + rand() * (R * 0.11) + 12
        : R + 38 * reliefScale + rand() * (R * 0.095) + 10;
      cluster.position.copy(dir).multiplyScalar(alt);
      cluster.quaternion.setFromUnitVectors(this._up, dir);

      const scaleBase = (R / 175) * (isHighWisp ? 5.2 + rand() * 5.0 : 6.2 + rand() * 6.4);
      const puffs = isHighWisp ? 3 + Math.floor(rand() * 2) : 4 + Math.floor(rand() * 3);
      const mat = isHighWisp ? wispCloudMat : mainCloudMat;

      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(puffGeo, mat);
        const s = scaleBase * (0.52 + rand() * 0.58);
        mesh.scale.set(
          s * (isHighWisp ? 1.85 : 1.48),
          s * (isHighWisp ? 0.36 : 0.50),
          s * (isHighWisp ? 0.95 : 1.16)
        );
        mesh.position.set(
          (p - (puffs - 1) * 0.5) * scaleBase * 0.78,
          (rand() - 0.5) * scaleBase * 0.24,
          (rand() - 0.5) * scaleBase * 0.62
        );
        cluster.add(mesh);
      }

      cluster.userData.orbitSpeed =
        (isHighWisp ? 0.018 + rand() * 0.016 : 0.010 + rand() * 0.014) * (rand() > 0.35 ? 1 : -1);
      this.cloudPivot.add(cluster);
      this.cloudMeshes.push(cluster);
    }
  }

  private disposePlacedObjectsGroup(): void {
    this.runeCrystals = [];
    this.shamanSprites = [];
    while (this.placedObjectsGroup.children.length > 0) {
      const child = this.placedObjectsGroup.children[0];
      const usesSharedFactoryMaterials = Boolean(child.userData.usesSharedFactoryMaterials);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (!usesSharedFactoryMaterials) {
            const m = obj.material;
            if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
            else m.dispose();
          }
        }
      });
      this.placedObjectsGroup.remove(child);
    }
  }

  private createPlacedUnitSprite(item: PlacedWorldObject, propScale: number): THREE.Mesh {
    let texture: THREE.Texture;
    let geometry: THREE.BufferGeometry;
    let spriteScale: number;
    let spriteCenterY: number;

    if (item.type === 'wildman') {
      const atlas = (this.wildmanPlacementAtlas ??= createWildmanSpriteAtlas());
      geometry = atlas.createSpriteGeometry();
      atlas.applyFrameToGeometry(
        geometry,
        { lastSlot: -1, lastFlip: false } satisfies WildmanSpriteFrameCache,
        'stand',
        0,
        0,
        false
      );
      texture = atlas.texture;
      spriteScale = atlas.spriteScale;
      spriteCenterY = atlas.spriteCenterY;
    } else if (item.type === 'knight') {
      const team = isTeamId(item.team) ? item.team : 1;
      let atlas = this.knightPlacementAtlases.get(team);
      if (!atlas) {
        atlas = createKnightSpriteAtlas(team);
        this.knightPlacementAtlases.set(team, atlas);
      }
      geometry = atlas.createSpriteGeometry();
      atlas.applyFrameToGeometry(
        geometry,
        { lastSlot: -1, lastFlip: false } satisfies KnightSpriteFrameCache,
        'idle',
        0,
        0,
        false
      );
      texture = atlas.texture;
      spriteScale = atlas.spriteScale;
      spriteCenterY = atlas.spriteCenterY;
    } else {
      const team = getTeamFromObjectType(item.type, item.team);
      const atlasTeam = isTeamId(team) ? team : 1;
      let atlas = this.generalPlacementAtlases.get(atlasTeam);
      if (!atlas) {
        atlas = createGeneralSpriteAtlas(GENERAL_VARIANT_BY_TEAM[atlasTeam], 'geometry');
        this.generalPlacementAtlases.set(atlasTeam, atlas);
      }
      geometry = atlas.createSpriteGeometry();
      atlas.applyFrameToGeometry(
        geometry,
        { lastSlot: -1, lastFlip: false } satisfies GeneralSpriteFrameCache,
        'idle',
        0,
        0,
        false
      );
      texture = atlas.texture;
      spriteScale = atlas.spriteScale;
      spriteCenterY = atlas.spriteCenterY;
    }

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sprite = new THREE.Mesh(geometry, material);
    sprite.name = 'PlacedUnitSprite';
    sprite.scale.setScalar(spriteScale);
    sprite.position.y = spriteCenterY * spriteScale;
    sprite.renderOrder = 8;
    return sprite;
  }

  private rebuildPlacedObjectMeshes(): void {
    this.disposePlacedObjectsGroup();
    const R = this.currentRadius;
    const hs = this.currentHeightScale;
    const propScale = PLANET_SIZES[this.genConfig.size].propScale;
    const initialTex =
      this.shamanSpriteTextures[0] ?? getMysticShamanFramesSync()?.textures[0] ?? null;

    for (let i = 0; i < this.placedObjects.length; i++) {
      const item = this.placedObjects[i];
      const pDir = new THREE.Vector3(item.dir[0], item.dir[1], item.dir[2]).normalize();
      const lk = unitDirToFaceUV(pDir.x, pDir.y, pDir.z);
      const localH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      const surfR = Math.max(R + 0.15, R + localH * hs - 0.12);

      let obj: THREE.Group;
      if (item.type === 'mystic-shaman-spawn') {
        obj = createMysticShamanSpawnGroup(initialTex);
      } else if (isSpawnPointType(item.type)) {
        const team = getTeamFromObjectType(item.type, item.team);
        const teamKey = `team${isTeamId(team) ? team : 1}` as
          | 'team1'
          | 'team2'
          | 'team3'
          | 'team4'
          | 'team5'
          | 'team6'
          | 'team7'
          | 'team8';
        obj = createGeneralSpawnPointMesh(teamKey).group;
      } else if (isUnitType(item.type)) {
        obj = new THREE.Group();
        obj.add(this.createPlacedUnitSprite(item, propScale));
      } else if (item.type === 'scenery-stone-head') {
        obj = createStoneHeadGroup();
        attachSceneryModel(obj, 'stone_head.3ds', 3.4);
      } else if (item.type === 'scenery-dormant-tree') {
        obj = createDormantTreeGroup();
      } else if (item.type === 'scenery-pillar') {
        obj = createStonePillarGroup(item.variant ?? 0);
        attachSceneryModel(obj, 'rs_pillar.3ds', 3.0);
      } else {
        const teamByHutType: Partial<Record<PlaceableObjectType, BuildingTeam>> = {
          'hut-blue': 1,
          'hut-red': 2,
          'hut-yellow': 3,
          'hut-green': 4,
        };
        const hutTeam = teamByHutType[item.type];
        if (!hutTeam) continue;
        const factory = (this.hutVisualFactory ??= createLobbyHutVisualFactory(
          Math.min(4, this.renderer.capabilities.getMaxAnisotropy()),
        ));
        obj = factory.createHutVisual(1, hutTeam).group;
        obj.name = 'PlacedHut';
        obj.userData.usesSharedFactoryMaterials = true;
      }
      obj.userData.objectId = item.id;
      obj.userData.objectType = item.type;
      obj.position.copy(pDir).multiplyScalar(surfR);
      this._quat.setFromUnitVectors(this._up, pDir);
      this._rotY.setFromAxisAngle(this._up, item.yaw);
      obj.quaternion.copy(this._quat).multiply(this._rotY);
      obj.scale.setScalar(propScale * 1.18);

      const beacon = obj.getObjectByName('SpawnBeacon');
      if (beacon) beacon.visible = this.cameraMode !== 'first-person';

      const crystal = obj.getObjectByName('RuneCrystal');
      if (crystal instanceof THREE.Mesh) {
        crystal.userData.baseY = crystal.position.y;
        this.runeCrystals.push(crystal);
      }

      const sprite = obj.getObjectByName('MysticShamanSprite');
      if (sprite instanceof THREE.Mesh) {
        this.shamanSprites.push(sprite);
      }

      this.placedObjectsGroup.add(obj);
      obj.visible = !this.rtsMode || !isUnitType(item.type);
    }
  }

  private clonePlacedObjects(objects: readonly PlacedWorldObject[]): PlacedWorldObject[] {
    return objects.map((item) => ({ ...item, dir: [item.dir[0], item.dir[1], item.dir[2]] }));
  }

  private notifyPlacedObjectHistory(): void {
    this.callbacks.onPlacedObjectHistoryChange?.(
      this.placedObjectUndoStack.length > 0,
      this.placedObjectRedoStack.length > 0
    );
  }

  private resetPlacedObjectHistory(): void {
    this.placedObjectUndoStack = [];
    this.placedObjectRedoStack = [];
    this.notifyPlacedObjectHistory();
  }

  private recordPlacedObjectChange(): void {
    this.placedObjectUndoStack.push(this.clonePlacedObjects(this.placedObjects));
    if (this.placedObjectUndoStack.length > 100) this.placedObjectUndoStack.shift();
    this.placedObjectRedoStack = [];
    this.notifyPlacedObjectHistory();
  }

  public undoPlacedObjectChange(): void {
    const previous = this.placedObjectUndoStack.pop();
    if (!previous) return;
    this.placedObjectRedoStack.push(this.clonePlacedObjects(this.placedObjects));
    this.placedObjects = previous;
    this.rebuildPlacedObjectMeshes();
    this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
    this.emitStatsUpdate();
    this.notifyPlacedObjectHistory();
  }

  public redoPlacedObjectChange(): void {
    const next = this.placedObjectRedoStack.pop();
    if (!next) return;
    this.placedObjectUndoStack.push(this.clonePlacedObjects(this.placedObjects));
    this.placedObjects = next;
    this.rebuildPlacedObjectMeshes();
    this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
    this.emitStatsUpdate();
    this.notifyPlacedObjectHistory();
  }

  private emitStatsUpdate(): void {
    this.callbacks.onStatsChange?.({
      radius: Math.round(this.currentRadius),
      trees: this.lastStatsCounts.trees,
      rocks: this.lastStatsCounts.rocks,
      tufts: this.lastStatsCounts.tufts,
      villages: 0,
      objects: this.placedObjects.length,
      chunks: this.chunks.length,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  private clearPlacedObjects(notify = true): void {
    const hadAny = this.placedObjects.length > 0;
    this.placedObjects = [];
    this.resetPlacedObjectHistory();
    this.disposePlacedObjectsGroup();
    if (notify && hadAny) {
      this.callbacks.onPlacedObjectsChange?.([]);
    }
  }

  private syncLeftMouseControl(): void {
    if (this.rtsMode) {
      this.brushRing.visible = false;
      return;
    }

    const isOrbit =
      this.brushConfig.tool === 'orbit' &&
      this.activePlacementObject === null &&
      !this.deleteMode;
    const ringMat = this.brushRing.material as THREE.MeshBasicMaterial;
    if (this.deleteMode) {
      ringMat.color.set('#fb7185');
    } else if (this.activePlacementObject === 'mystic-shaman-spawn' || this.activePlacementObject?.endsWith('_spawn')) {
      ringMat.color.set('#a855f7');
    } else if (this.activePlacementObject?.endsWith('_general')) {
      ringMat.color.set('#f6c959');
    } else if (this.activePlacementObject === 'wildman') {
      ringMat.color.set('#e69f5c');
    } else if (this.activePlacementObject === 'knight') {
      ringMat.color.set('#6ee7ab');
    } else if (this.brushConfig.tool === 'raise' || this.brushConfig.tool === 'plane') {
      ringMat.color.set('#38bdf8');
    } else if (this.brushConfig.tool === 'lower') {
      ringMat.color.set('#f97316');
    } else if (this.brushConfig.tool === 'path') {
      ringMat.color.set('#eab308');
    } else {
      ringMat.color.set('#34d399');
    }

    if (isOrbit) this.brushRing.visible = false;
  }

  public setRtsMode(active: boolean): void {
    this.rtsMode = active;
    if (active) {
      this.isSculpting = false;
      this.brushRing.visible = false;
    }
    this.placedObjectsGroup.children.forEach((child) => {
      child.visible = !active || !isUnitType(child.userData.objectType as PlaceableObjectType);
    });
    this.syncLeftMouseControl();
  }

  public setBastionProjectionAspectZ(aspectZ: number): void {
    this.bastionProjectionAspectZ = Number.isFinite(aspectZ) && aspectZ > 0 ? aspectZ : 1;
  }

  public isRtsMode(): boolean {
    return this.rtsMode;
  }

  public registerTickCallback(cb: (dt: number, elapsed: number) => void): () => void {
    this.tickCallbacks.add(cb);
    return () => {
      this.tickCallbacks.delete(cb);
    };
  }

  public registerWorldReloadCallback(cb: () => void): () => void {
    this.worldReloadCallbacks.add(cb);
    return () => {
      this.worldReloadCallbacks.delete(cb);
    };
  }

  private notifyWorldReloaded(): void {
    this.worldReloadCallbacks.forEach((cb) => cb());
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getPlanetRoot(): THREE.Group {
    return this.planetRoot;
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public getRadius(): number {
    return this.currentRadius;
  }

  public getHeightScale(): number {
    return this.currentHeightScale;
  }

  public getPropScale(): number {
    return PLANET_SIZES[this.genConfig.size].propScale;
  }

  public getActiveBastionLevel(): BastionLevelData | null {
    return this.activeBastionLevel;
  }

  public getIsSoftwareGl(): boolean {
    return this.isSoftwareGl;
  }

  public raycastPlanetPublic(clientX: number, clientY: number): THREE.Vector3 | null {
    return this.raycastPlanet(clientX, clientY);
  }

  /** Raycast an arbitrary world-space ray against planet chunks + ocean. */
  public raycastPlanetRay(ray: THREE.Ray): THREE.Vector3 | null {
    this.raycaster.ray.copy(ray);
    const hits = this.raycaster.intersectObjects(
      [...this.chunks.map((c) => c.mesh), this.oceanMesh],
      false,
    );
    return hits.length > 0 ? hits[0].point : null;
  }

  public sampleElevationAtDir(dir: THREE.Vector3): number {
    const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
    return this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
  }

  public sampleRenderedElevationAtDir(dir: THREE.Vector3): number {
    const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
    const triElev = this.sampleFaceRenderedTriangle(lk.face, lk.u01, lk.v01);
    const targetElev = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
    return Math.max(triElev, targetElev);
  }

  public getSurfacePointAtDir(
    dir: THREE.Vector3,
    out = new THREE.Vector3(),
    lift = 0
  ): THREE.Vector3 {
    const elev = this.sampleRenderedElevationAtDir(dir);
    const r = Math.max(this.currentRadius, this.currentRadius + elev * this.currentHeightScale) + lift;
    return out.copy(dir).normalize().multiplyScalar(r);
  }

  /**
   * Computes a surface point for standing units with a small cliff-shoulder footprint
   * envelope so sprites approaching steep high edges above the ocean stay cleanly on
   * top of the cliff rim instead of sinking through the steep slope geometry.
   */
  public getUnitSurfacePointAtDir(
    dir: THREE.Vector3,
    out = new THREE.Vector3(),
    lift = 0,
    footprintAngularRadius = 0.0055,
  ): THREE.Vector3 {
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / len;
    const ny = dy / len;
    const nz = dz / len;

    const lkC = unitDirToFaceUV(nx, ny, nz);
    let elev = Math.max(
      this.sampleFaceRenderedTriangle(lkC.face, lkC.u01, lkC.v01),
      this.sampleFaceBilinear(lkC.face, lkC.u01, lkC.v01),
    );

    if (footprintAngularRadius > 0) {
      // Build an orthonormal tangent basis (t1, t2) on the unit sphere at (nx, ny, nz)
      let ax = 0;
      let ay = 1;
      let az = 0;
      if (Math.abs(ny) > 0.92) {
        ax = 1;
        ay = 0;
      }
      let t1x = ay * nz - az * ny;
      let t1y = az * nx - ax * nz;
      let t1z = ax * ny - ay * nx;
      const t1Len = Math.hypot(t1x, t1y, t1z) || 1;
      t1x /= t1Len;
      t1y /= t1Len;
      t1z /= t1Len;

      const t2x = ny * t1z - nz * t1y;
      const t2y = nz * t1x - nx * t1z;
      const t2z = nx * t1y - ny * t1x;

      const s = footprintAngularRadius;
      let maxNb = elev;
      let minNb = elev;
      const sampleOffset = (ox: number, oy: number, oz: number) => {
        const px = nx + ox * s;
        const py = ny + oy * s;
        const pz = nz + oz * s;
        const pLen = Math.hypot(px, py, pz) || 1;
        const lk = unitDirToFaceUV(px / pLen, py / pLen, pz / pLen);
        const e = this.sampleFaceRenderedTriangle(lk.face, lk.u01, lk.v01);
        if (e > maxNb) maxNb = e;
        if (e < minNb) minNb = e;
      };
      sampleOffset(t1x, t1y, t1z);
      sampleOffset(-t1x, -t1y, -t1z);
      sampleOffset(t2x, t2y, t2z);
      sampleOffset(-t2x, -t2y, -t2z);

      const relief = maxNb - minNb;
      if (relief > 4.5 && maxNb > elev + 0.8) {
        elev += Math.min((maxNb - elev) * 0.78, 22);
      }
    }

    const r =
      Math.max(this.currentRadius, this.currentRadius + elev * this.currentHeightScale) +
      lift;
    return out.set(nx * r, ny * r, nz * r);
  }

  public unitDirToMapXZ(dir: THREE.Vector3): { x: number; z: number } {
    const { u01, v01 } = this.unitDirToBastionUV(dir.x, dir.y, dir.z);
    return {
      x: (u01 - 0.5) * 128,
      z: (v01 - 0.5) * 128,
    };
  }

  public mapXZToUnitDir(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const u01 = clamp(x / 128 + 0.5, 0.02, 0.98);
    const v01 = clamp(z / 128 + 0.5, 0.02, 0.98);
    return this.bastionUVToUnitDir(u01, v01, out);
  }

  public focusCameraOnDir(
    dir: THREE.Vector3,
    distScale?: number,
    tilt?: number
  ): void {
    if (this.cameraMode === 'first-person') {
      this.setCameraMode('orbit');
    }
    const targetDir = dir.clone().normalize();
    const curUp = this._v1.set(0, 1, 0).applyQuaternion(this.targetGlobeQuat).normalize();
    const dot = curUp.dot(targetDir);
    if (dot < -0.9995) {
      // Smooth 180-degree great-circle arc across localRight when antipodal
      const rightAxis = this._v2.set(1, 0, 0).applyQuaternion(this.targetGlobeQuat).normalize();
      this._camDeltaQ.setFromAxisAngle(rightAxis, Math.PI);
    } else {
      this._camDeltaQ.setFromUnitVectors(curUp, targetDir);
    }
    this.targetGlobeQuat.premultiply(this._camDeltaQ).normalize();

    if (typeof distScale === 'number') {
      const baseDist = PLANET_SIZES[this.genConfig.size].defaultCamDist;
      const surfDist = baseDist * distScale - this.currentRadius;
      this.targetCamDist = clamp(surfDist, 42, this.getMaxCamDist());
    }
    if (typeof tilt === 'number') {
      this.targetCamTilt = clamp(tilt, 0, 1.34);
    }
  }

  public cancelCameraFocus(): void {
    this.targetGlobeQuat.copy(this.globeQuat);
    this.targetCamDist = this.camDist;
    this.targetCamTilt = this.camTilt;
  }

  /**
   * When true, an external controller (the planet bridge) owns the camera:
   * keyboard orbit input is ignored and driveOrbitCameraTo() should be used.
   */
  private externalCameraDrive = false;

  public setExternalCameraDrive(enabled: boolean): void {
    this.externalCameraDrive = enabled;
    if (enabled) {
      this.keysPressed.clear();
    } else {
      this.externalFocusRadius = null;
    }
  }

  /**
   * Drive the orbit camera to an exact pose: `focusPos` is the surface point
   * the camera should look at and `camPos` the desired camera world position.
   * The regular per-frame pose sync then reproduces this view.
   */
  public driveOrbitCameraTo(focusPos: THREE.Vector3, camPos: THREE.Vector3): void {
    if (this.cameraMode === 'first-person') {
      this.setCameraMode('orbit');
    }
    const focusR = focusPos.length();
    if (focusR > 1) {
      this.externalFocusRadius = focusR;
      this.camSurfaceR = focusR;
    }
    const up = this._v1.copy(focusPos).normalize();
    const offset = this._v2.copy(camPos).sub(focusPos);
    const dist = offset.length();
    const upComp = offset.dot(up);
    this._v3.copy(offset).addScaledVector(up, -upComp); // tangent component
    const tanLen = this._v3.length();

    // Reuse the current back direction when looking straight down.
    let back: THREE.Vector3;
    if (tanLen > 1e-5) {
      back = this._v3.multiplyScalar(1 / tanLen);
    } else {
      back = this._v4.set(0, 0, 1).applyQuaternion(this.targetGlobeQuat);
      back.addScaledVector(up, -back.dot(up));
      if (back.lengthSq() < 1e-8) back.set(1, 0, 0);
      back.normalize();
    }

    // right = up x back keeps the basis right-handed (right x up = back)
    const right = this._v5.crossVectors(up, back).normalize();
    const orthoBack = this._v6.crossVectors(right, up).normalize();
    const basis = this._camBasisMtx || (this._camBasisMtx = new THREE.Matrix4());
    basis.makeBasis(right, up, orthoBack);
    this.targetGlobeQuat.setFromRotationMatrix(basis).normalize();
    this.globeQuat.copy(this.targetGlobeQuat);

    this.targetCamDist = clamp(dist, this.getMinCamDist(), this.getMaxCamDist());
    this.camDist = this.targetCamDist;
    const tilt = Math.atan2(tanLen, Math.max(1e-4, upComp));
    this.targetCamTilt = clamp(tilt, 0, 1.34);
    this.camTilt = this.targetCamTilt;
    this.syncGlobeCameraPose(0, true);
  }

  /**
   * Singularity-free great-circle quaternion pan around (0, 0, 0).
   * panRight > 0 pans across the planet toward screen-right; panBack > 0 pans toward screen-down.
   */
  public nudgeCameraOrbit(panRight: number, panBack: number): void {
    if (this.cameraMode === 'first-person') return;
    if (panRight === 0 && panBack === 0) return;
    // Scale angular speed gracefully with altitude so close-up panning stays precise
    const altScale = clamp(this.camDist / Math.max(85, this.currentRadius * 0.72), 0.28, 1.85);
    const rx = panBack * altScale;
    const rz = -panRight * altScale;
    if (rx !== 0) {
      this._camDeltaQ.setFromAxisAngle(this._xAxis, rx);
      this.targetGlobeQuat.multiply(this._camDeltaQ);
    }
    if (rz !== 0) {
      this._camDeltaQ.setFromAxisAngle(this._zAxis, rz);
      this.targetGlobeQuat.multiply(this._camDeltaQ);
    }
    this.targetGlobeQuat.normalize();
  }

  /**
   * Rotates compass heading (yaw around local surface normal) and tilts smoothly
   * between straight top-down orbital view (0 rad) and low Populous horizon vista (1.34 rad).
   */
  public nudgeCameraTiltYaw(dYaw: number, dTilt: number): void {
    if (this.cameraMode === 'first-person') return;
    if (dYaw !== 0) {
      this._camDeltaQ.setFromAxisAngle(this._up, dYaw);
      this.targetGlobeQuat.multiply(this._camDeltaQ).normalize();
    }
    if (dTilt !== 0) {
      this.targetCamTilt = clamp(this.targetCamTilt + dTilt, 0.0, 1.34);
    }
  }

  public zoomCameraBy(deltaFactor: number): void {
    if (this.cameraMode === 'first-person') return;
    this.targetCamDist = clamp(
      this.targetCamDist * deltaFactor,
      this.getMinCamDist(),
      this.getMaxCamDist()
    );
  }

  public setGridOverlayVisible(visible: boolean): void {
    if (!visible) {
      if (this.gridOverlayMesh) this.gridOverlayMesh.visible = false;
      return;
    }
    if (!this.gridOverlayMesh) {
      const positions: number[] = [];
      const steps = 16;
      const samples = 48;
      const pA = new THREE.Vector3();
      const pB = new THREE.Vector3();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        for (let s = 0; s < samples; s++) {
          const u0 = s / samples;
          const u1 = (s + 1) / samples;
          this.bastionUVToUnitDir(u0, t, pA);
          this.bastionUVToUnitDir(u1, t, pB);
          this.getSurfacePointAtDir(pA, pA, 0.55);
          this.getSurfacePointAtDir(pB, pB, 0.55);
          positions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);

          this.bastionUVToUnitDir(t, u0, pA);
          this.bastionUVToUnitDir(t, u1, pB);
          this.getSurfacePointAtDir(pA, pA, 0.55);
          this.getSurfacePointAtDir(pB, pB, 0.55);
          positions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: '#7cd6ff',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      this.gridOverlayMesh = new THREE.LineSegments(geo, mat);
      this.gridOverlayMesh.renderOrder = 3;
      this.planetRoot.add(this.gridOverlayMesh);
    }
    this.gridOverlayMesh.visible = true;
  }

  public deformTerrainForSpell(
    centerDir: THREE.Vector3,
    chordRadius: number,
    mode: 'raise' | 'lower' | 'flatten' | 'volcano' | 'earthquake' | 'landbridge',
    opts: {
      strength?: number;
      targetElev?: number;
      endDir?: THREE.Vector3;
      axisDir?: THREE.Vector3;
    } = {}
  ): boolean {
    const hitDir = centerDir.clone().normalize();
    const strength = opts.strength ?? 1.0;
    const dirtyChunks = new Set<number>();
    const stride = CHUNK_N - 1;
    const targetElev = opts.targetElev ?? Math.max(145, this.sampleElevationAtDir(hitDir));
    const endDir = opts.endDir ? opts.endDir.clone().normalize() : null;
    const axisDir = opts.axisDir ? opts.axisDir.clone().normalize() : new THREE.Vector3(1, 0, 0);
    const radiusSq = chordRadius * chordRadius;

    for (let f = 0; f < 6; f++) {
      const dirs = this.faceDirs[f];
      const hArr = this.faceHeights[f];
      const pArr = this.facePaths[f];

      for (let iy = 0; iy < FACE_N; iy++) {
        for (let ix = 0; ix < FACE_N; ix++) {
          const idx = iy * FACE_N + ix;
          const vx = dirs[idx * 3];
          const vy = dirs[idx * 3 + 1];
          const vz = dirs[idx * 3 + 2];

          let dist = 999;
          if (mode === 'landbridge' && endDir) {
            // Distance to great-circle / chord segment from hitDir -> endDir
            const abx = endDir.x - hitDir.x;
            const aby = endDir.y - hitDir.y;
            const abz = endDir.z - hitDir.z;
            const apx = vx - hitDir.x;
            const apy = vy - hitDir.y;
            const apz = vz - hitDir.z;
            const lenSq = abx * abx + aby * aby + abz * abz;
            const t = lenSq > 1e-6 ? clamp((apx * abx + apy * aby + apz * abz) / lenSq, 0, 1) : 0;
            const cx = hitDir.x + abx * t;
            const cy = hitDir.y + aby * t;
            const cz = hitDir.z + abz * t;
            dist = Math.hypot(vx - cx, vy - cy, vz - cz);
          } else {
            const dx = vx - hitDir.x;
            const dy = vy - hitDir.y;
            const dz = vz - hitDir.z;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= radiusSq) continue;
            dist = Math.sqrt(d2);
          }

          if (dist >= chordRadius) continue;
          const falloff = smoothstep(chordRadius, 0, dist);

          if (mode === 'raise') {
            hArr[idx] = clamp(hArr[idx] + falloff * 140 * strength, -255, 720);
          } else if (mode === 'lower') {
            hArr[idx] = clamp(hArr[idx] - falloff * 165 * strength, -255, 720);
          } else if (mode === 'flatten') {
            hArr[idx] = clamp(lerp(hArr[idx], targetElev, falloff * clamp(0.88 * strength, 0.2, 0.98)), -255, 720);
            if (hArr[idx] > 28) {
              pArr[idx] = Math.max(pArr[idx], falloff * 0.72);
            }
          } else if (mode === 'landbridge') {
            const bridgeTarget = Math.max(targetElev, 175);
            if (hArr[idx] < bridgeTarget) {
              hArr[idx] = clamp(lerp(hArr[idx], bridgeTarget, falloff * 0.92), -255, 720);
            }
            if (hArr[idx] > 25) {
              pArr[idx] = Math.max(pArr[idx], falloff * 0.8);
            }
          } else if (mode === 'volcano') {
            const normR = dist / chordRadius;
            const cone = Math.max(0, 1 - normR) * 520 * strength;
            const crater = normR < 0.24 ? (1 - normR / 0.24) * 160 * strength : 0;
            hArr[idx] = clamp(Math.max(hArr[idx], 80) + cone - crater, -255, 700);
          } else if (mode === 'earthquake') {
            const relX = vx - hitDir.x;
            const relY = vy - hitDir.y;
            const relZ = vz - hitDir.z;
            const along = relX * axisDir.x + relY * axisDir.y + relZ * axisDir.z;
            const perp = Math.sqrt(Math.max(0, dist * dist - along * along));
            const fissure = smoothstep(chordRadius * 0.42, 0, perp) * falloff;
            const ridge = Math.sin(along * 48) * 55 * falloff;
            hArr[idx] = clamp(hArr[idx] - fissure * 240 * strength + ridge, -255, 720);
          }

          const cx0 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.max(0, ix - 1) / stride));
          const cx1 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.min(FACE_N - 1, ix + 1) / stride));
          const cy0 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.max(0, iy - 1) / stride));
          const cy1 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.min(FACE_N - 1, iy + 1) / stride));
          for (let cy = cy0; cy <= cy1; cy++) {
            for (let cx = cx0; cx <= cx1; cx++) {
              dirtyChunks.add(f * 4 + cy * 2 + cx);
            }
          }
          if (ix === 0 || ix === FACE_N - 1 || iy === 0 || iy === FACE_N - 1) {
            for (let k = 0; k < this.chunks.length; k++) dirtyChunks.add(k);
          }
        }
      }
    }

    if (dirtyChunks.size > 0) {
      this.terrainSettleUntil = this.elapsed + 1.6;
      this.syncPlanetChunks(dirtyChunks);
      this.updateOctahedralDepthTexture();
      return true;
    }
    return false;
  }

  public generateMinimapDataUrl(size = 160): string {
    if (!this.minimapCanvas) {
      this.minimapCanvas = document.createElement('canvas');
    }
    const canvas = this.minimapCanvas;
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const dir = new THREE.Vector3();

    for (let y = 0; y < size; y++) {
      const v01 = y / (size - 1);
      for (let x = 0; x < size; x++) {
        const u01 = x / (size - 1);
        this.bastionUVToUnitDir(u01, v01, dir);
        const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
        const elev = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);

        const idx = (y * size + x) * 4;
        let r = 10;
        let g = 34;
        let b = 68;
        if (elev < -95) {
          r = 9;
          g = 28;
          b = 62;
        } else if (elev < 0) {
          const t = clamp((elev + 95) / 95, 0, 1);
          r = Math.round(12 + t * 24);
          g = Math.round(44 + t * 88);
          b = Math.round(88 + t * 76);
        } else if (elev < 24) {
          r = 168;
          g = 152;
          b = 112;
        } else if (elev < 310) {
          const t = clamp((elev - 24) / 286, 0, 1);
          r = Math.round(42 + t * 44);
          g = Math.round(122 + t * 52);
          b = Math.round(38 + t * 22);
        } else if (elev < 520) {
          const t = clamp((elev - 310) / 210, 0, 1);
          r = Math.round(92 + t * 48);
          g = Math.round(118 + t * 18);
          b = Math.round(62 + t * 32);
        } else {
          r = 196;
          g = 206;
          b = 216;
        }
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  public getCameraMinimapQuad(): Array<{ x: number; z: number }> {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return [];
    const corners: Array<[number, number]> = [
      [rect.left + rect.width * 0.24, rect.top + rect.height * 0.14],
      [rect.left + rect.width * 0.92, rect.top + rect.height * 0.14],
      [rect.left + rect.width * 0.92, rect.top + rect.height * 0.88],
      [rect.left + rect.width * 0.24, rect.top + rect.height * 0.88],
    ];
    const quad: Array<{ x: number; z: number }> = [];
    for (const [cx, cy] of corners) {
      const hit = this.raycastPlanet(cx, cy);
      if (hit) {
        const dir = hit.normalize();
        quad.push(this.unitDirToMapXZ(dir));
      }
    }
    if (quad.length === 4) return quad;

    // Fallback centered box around current camera zenith direction
    const camDir = this._v1.copy(this.camera.position).normalize();
    const center = this.unitDirToMapXZ(camDir);
    const half = clamp((this.camera.position.length() - this.currentRadius) * 0.12, 10, 32);
    return [
      { x: center.x - half, z: center.z - half },
      { x: center.x + half, z: center.z - half },
      { x: center.x + half, z: center.z + half },
      { x: center.x - half, z: center.z + half },
    ];
  }

  public setBrushConfig(next: BrushConfig): void {
    this.brushConfig = { ...next };
    this.syncLeftMouseControl();
  }

  public setPlacementObject(type: PlaceableObjectType | null, team = 1): void {
    this.activePlacementObject = type;
    if (type !== null) this.deleteMode = false;
    this.activePlacementTeam = isTeamId(team) ? team : 1;
    this.syncLeftMouseControl();
  }

  public setDeleteMode(active: boolean): void {
    this.deleteMode = active;
    if (active) this.activePlacementObject = null;
    this.syncLeftMouseControl();
  }

  public isDeleteMode(): boolean {
    return this.deleteMode;
  }

  public getPlacedObjects(): PlacedWorldObject[] {
    return this.clonePlacedObjects(this.placedObjects);
  }

  public rotatePlacedObject(id: string, deltaYaw = Math.PI * 0.25): void {
    const item = this.placedObjects.find((o) => o.id === id);
    if (!item) return;
    this.recordPlacedObjectChange();
    item.yaw = (item.yaw + deltaYaw) % (Math.PI * 2);
    this.rebuildPlacedObjectMeshes();
    this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
  }

  public removePlacedObject(id: string): void {
    if (!this.placedObjects.some((o) => o.id === id)) return;
    this.recordPlacedObjectChange();
    this.placedObjects = this.placedObjects.filter((o) => o.id !== id);
    this.rebuildPlacedObjectMeshes();
    this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
    this.emitStatsUpdate();
    this.callbacks.onStatusToast?.('Removed placed object.', 'info');
    this.notifyPlacedObjectHistory();
  }

  public focusPlacedObject(id: string): void {
    const item = this.placedObjects.find((o) => o.id === id);
    if (!item) return;
    if (this.cameraMode === 'first-person') {
      this.setCameraMode('orbit');
    }
    const dir = new THREE.Vector3(item.dir[0], item.dir[1], item.dir[2]).normalize();
    this.targetCamDist = 78;
    this.targetCamTilt = 0.62;
    this.focusCameraOnDir(dir);
  }

  public startAtMysticShamanSpawn(): boolean {
    const spawn = this.placedObjects.find((o) => o.type === 'mystic-shaman-spawn');
    if (!spawn) return false;
    if (this.cameraMode === 'first-person') {
      this.setCameraMode('orbit');
    }
    this.setCameraMode('first-person');
    return true;
  }

  private placeObjectAtPoint(hitPoint: THREE.Vector3, type: PlaceableObjectType): void {
    const pDir = hitPoint.clone().normalize();
    const lk = unitDirToFaceUV(pDir.x, pDir.y, pDir.z);
    const localH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
    if (localH < 12) {
      this.callbacks.onStatusToast?.('Place objects on dry land.', 'error');
      return;
    }

    // Auto-orient facing inward toward map center (or sunward tangent on procedural planets)
    const targetDir = this.activeBastionLevel
      ? new THREE.Vector3(0, 1, 0)
      : this.sunDir.clone();
    const fwdTan = targetDir
      .clone()
      .sub(pDir)
      .addScaledVector(pDir, -targetDir.clone().sub(pDir).dot(pDir));
    if (fwdTan.lengthSq() < 1e-5) {
      fwdTan.set(0, 0, 1);
    } else {
      fwdTan.normalize();
    }
    const refQuat = new THREE.Quaternion().setFromUnitVectors(this._up, pDir);
    const localX = new THREE.Vector3(1, 0, 0).applyQuaternion(refQuat);
    const localZ = new THREE.Vector3(0, 0, 1).applyQuaternion(refQuat);
    const yaw = Math.atan2(fwdTan.dot(localX), fwdTan.dot(localZ));

    const team = getTeamFromObjectType(type, this.activePlacementTeam);
    const singleton = type === 'mystic-shaman-spawn' || type.endsWith('_spawn') || type.endsWith('_general');
    const nextObj: PlacedWorldObject = {
      id:
        type === 'mystic-shaman-spawn'
          ? 'team1-mystic-shaman-spawn'
          : singleton
            ? `team${team}-${type.endsWith('_spawn') ? 'spawn' : 'general'}`
            : `placed-object-${Date.now()}-${this.nextPlacedObjectId++}`,
      type,
      team: isTeamId(team) ? team : 1,
      label:
        type === 'mystic-shaman-spawn'
          ? 'Shaman Spawn Point · Mystic Shaman'
          : type.endsWith('_spawn')
            ? `Team ${team} Shaman Spawn Point`
            : type.endsWith('_general')
              ? `Team ${team} Shaman`
              : type === 'wildman'
                ? 'Wildman'
                : type === 'knight'
                  ? 'Brave'
                  : type.replace('hut-', '').toUpperCase() + ' Hut',
      dir: [pDir.x, pDir.y, pDir.z],
      yaw,
    };

    const existingIdx = singleton ? this.placedObjects.findIndex((o) => o.type === type) : -1;
    this.recordPlacedObjectChange();
    if (existingIdx >= 0) {
      this.placedObjects[existingIdx] = nextObj;
    } else {
      this.placedObjects.push(nextObj);
    }

    this.rebuildPlacedObjectMeshes();
    this.callbacks.onPlacedObjectsChange?.([...this.placedObjects]);
    this.emitStatsUpdate();
    this.callbacks.onStatusToast?.(`${nextObj.label} placed.`, 'success');
  }

  public getGenConfig(): PlanetGenConfig {
    return { ...this.genConfig };
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    const spec = TIME_PRESETS[tod];
    this.targetSunDir.set(spec.sunDir[0], spec.sunDir[1], spec.sunDir[2]).normalize();
  }

  public getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  public setWeatherConfig(next: WeatherConfig): void {
    this.weatherConfig = { ...next };
    this.currentWeatherKind = next.thunder
      ? 'thunder'
      : next.rain
        ? 'rain'
        : next.snow
          ? 'snow'
          : 'clear';
    this.weatherSystem.setConfig(this.weatherConfig);
  }

  public getWeatherConfig(): WeatherConfig {
    return { ...this.weatherConfig };
  }

  public setSoundEnabled(enabled: boolean): void {
    this.weatherSystem.setSoundEnabled(enabled);
  }

  /**
   * Enables level-specific starting atmosphere and continuous in-level
   * day/night + weather progression (dawn/day/dusk/night + shine/rain/snow/thunder).
   */
  public enableDynamicAtmosphere(levelName: string): void {
    const profile = resolveLevelAtmosphereProfile(levelName);
    this.dynamicAtmosphere = new DynamicAtmosphereController(profile);
    const snap = this.dynamicAtmosphere.getSnapshot();
    this.timeOfDay = snap.timeOfDay;
    this.currentWeatherKind = snap.weatherKind;
    this.weatherConfig = { ...snap.weatherConfig };
    this.weatherSystem.setConfig(this.weatherConfig);

    // Pre-seed ground snow & rain wetness so snowy/rainy levels look authentic immediately on load
    this.terrainUniforms.uSnowCover.value = profile.initialSnowCover;
    this.grassSnowUniform.value = profile.initialSnowCover;
    this.bushSnowUniform.value = profile.initialSnowCover;
    this.flowerSnowUniform.value = profile.initialSnowCover;
    this.terrainUniforms.uRainWetness.value = profile.initialRainWetness;
    this.applyAtmospherePhaseImmediate(snap.phase);
  }

  public disableDynamicAtmosphere(): void {
    this.dynamicAtmosphere = null;
  }

  private getPhaseBlendSpecs(phase: number): {
    specA: TimeOfDaySpec;
    specB: TimeOfDaySpec;
    t: number;
  } {
    const wrapped = ((phase % 4) + 4) % 4;
    const idxA = Math.floor(wrapped) % 4;
    const idxB = (idxA + 1) % 4;
    const frac = wrapped - Math.floor(wrapped);
    const t = frac * frac * (3 - 2 * frac);
    return {
      specA: TIME_PRESETS[TIME_CYCLE_ORDER[idxA]],
      specB: TIME_PRESETS[TIME_CYCLE_ORDER[idxB]],
      t,
    };
  }

  private applyAtmospherePhaseImmediate(phase: number): void {
    const { specA, specB, t } = this.getPhaseBlendSpecs(phase);
    const stormBoost = (this.weatherConfig.rain ? 0.55 : 0) + (this.weatherConfig.thunder ? 0.45 : 0);
    const stormDim = 1 - stormBoost * 0.24;
    const snowCoverNow = this.terrainUniforms.uSnowCover.value;
    const snowSunDim = 1 - snowCoverNow * 0.24;

    this._blendSunA.set(specA.sunDir[0], specA.sunDir[1], specA.sunDir[2]).normalize();
    this._blendSunB.set(specB.sunDir[0], specB.sunDir[1], specB.sunDir[2]).normalize();
    this.targetSunDir.copy(this._blendSunA).lerp(this._blendSunB, t).normalize();
    this.sunDir.copy(this.targetSunDir);
    this.sunLight.position.copy(this.sunDir).multiplyScalar(750);
    this.nightFillLight.position.copy(this.sunDir).multiplyScalar(-520);

    this._blendColorA.set(specA.sunColor);
    this._blendColorB.set(specB.sunColor);
    this.sunLight.color.copy(this._blendColorA).lerp(this._blendColorB, t);
    this.sunLight.intensity = lerp(specA.sunIntensity, specB.sunIntensity, t) * stormDim * snowSunDim;

    this._blendColorA.set(specA.fillColor);
    this._blendColorB.set(specB.fillColor);
    this.nightFillLight.color.copy(this._blendColorA).lerp(this._blendColorB, t);
    this.nightFillLight.intensity = lerp(specA.fillIntensity, specB.fillIntensity, t);

    this._blendColorA.set(specA.hemiSky);
    this._blendColorB.set(specB.hemiSky);
    this.hemiLight.color.copy(this._blendColorA).lerp(this._blendColorB, t);
    this._blendColorA.set(specA.hemiGround);
    this._blendColorB.set(specB.hemiGround);
    this.hemiLight.groundColor.copy(this._blendColorA).lerp(this._blendColorB, t);
    this.hemiLight.intensity =
      lerp(specA.hemiIntensity, specB.hemiIntensity, t) *
      (1 - stormBoost * 0.14 - snowCoverNow * 0.12);

    this.scene.environmentIntensity = lerp(specA.envIntensity, specB.envIntensity, t) * stormDim;
    this.renderer.toneMappingExposure =
      lerp(specA.exposure, specB.exposure, t) * (1 - snowCoverNow * 0.10);

    this.terrainUniforms.uSunDir.value.copy(this.sunDir);
    this.oceanUniforms.uSunDir.value.copy(this.sunDir);
    this.oceanUniforms.uSunColor.value.copy(this.sunLight.color);

    this._blendColorA.set(specA.oceanReflect);
    this._blendColorB.set(specB.oceanReflect);
    this.oceanUniforms.uSkyReflectColor.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this._blendColorA.set(specA.oceanDeep);
    this._blendColorB.set(specB.oceanDeep);
    this.oceanUniforms.uDeepTint.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this.oceanUniforms.uAmbientLight.value =
      lerp(specA.oceanAmbient, specB.oceanAmbient, t) * stormDim;

    // Sync poptb-hd atmospheric distance haze tint & strength with sky and weather
    const initHazeStrength = 0.22 + (this.weatherConfig.rain ? 0.10 : 0) + (this.weatherConfig.thunder ? 0.07 : 0) + (this.weatherConfig.snow ? 0.11 : 0);
    this.terrainUniforms.uHazeColor.value.copy(this.oceanUniforms.uSkyReflectColor.value);
    this.oceanUniforms.uHazeColor.value.copy(this.oceanUniforms.uSkyReflectColor.value);
    this.terrainUniforms.uHazeStrength.value = initHazeStrength;
    this.oceanUniforms.uHazeStrength.value = initHazeStrength + 0.03;

    this.atmoUniforms.uSunDir.value.copy(this.sunDir);
    this._blendColorA.set(specA.atmoDay);
    this._blendColorB.set(specB.atmoDay);
    this.atmoUniforms.uDayGlow.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this._blendColorA.set(specA.atmoHorizon);
    this._blendColorB.set(specB.atmoHorizon);
    this.atmoUniforms.uHorizonGlow.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this._blendColorA.set(specA.atmoNight);
    this._blendColorB.set(specB.atmoNight);
    this.atmoUniforms.uNightGlow.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this.atmoUniforms.uIntensity.value =
      lerp(specA.atmoIntensity, specB.atmoIntensity, t) * (1 - stormBoost * 0.14);

    this.skyUniforms.uSunDir.value.copy(this.sunDir);
    this._blendColorA.set(specA.skyZenith);
    this._blendColorB.set(specB.skyZenith);
    this.skyUniforms.uZenithColor.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this._blendColorA.set(specA.skyHorizon);
    this._blendColorB.set(specB.skyHorizon);
    this.skyUniforms.uHorizonColor.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this._blendColorA.set(specA.skySunColor);
    this._blendColorB.set(specB.skySunColor);
    this.skyUniforms.uSunColor.value.copy(this._blendColorA).lerp(this._blendColorB, t);
    this.skyUniforms.uSunGlow.value = lerp(specA.skySunGlow, specB.skySunGlow, t) * stormDim;
    this.skyUniforms.uStarBoost.value = lerp(specA.starBoost, specB.starBoost, t);

    this._blendColorA.set(specA.cloudColor);
    this._blendColorB.set(specB.cloudColor);
    this.currentCloudTint.copy(this._blendColorA).lerp(this._blendColorB, t);
    if (this.mainCloudMat) this.mainCloudMat.color.copy(this.currentCloudTint);
    if (this.wispCloudMat) this.wispCloudMat.color.copy(this.currentCloudTint);
    this.weatherSystem.setTint(this.currentCloudTint);
  }

  public getWeatherState(): {
    rainIntensity: number;
    snowIntensity: number;
    windStrength: number;
    lightningFlash: number;
    isRaining: boolean;
    timeOfDay: TimeOfDay;
    weatherKind: WeatherKind;
  } {
    const rainIntensity = this.terrainUniforms.uRainWetness.value;
    return {
      rainIntensity,
      snowIntensity: this.terrainUniforms.uSnowCover.value,
      windStrength: this.grassWindUniform.value,
      lightningFlash: this.lastLightningFlash,
      isRaining: this.weatherConfig.rain || rainIntensity > 0.15,
      timeOfDay: this.timeOfDay,
      weatherKind: this.currentWeatherKind,
    };
  }

  /**
   * Feeds active follower & Shaman world positions into the instanced grass bending shader.
   * Positions are transformed into planetRoot local space so bending matches across globe orientations.
   */
  public setGrassTramplePoints(
    points: ReadonlyArray<{ x: number; y: number; z: number; radius: number }>
  ): void {
    const arr = this.grassTramplePointsUniform.value;
    const count = Math.min(points.length, MAX_GRASS_TRAMPLE_POINTS);
    this.planetRoot.updateMatrixWorld();
    for (let i = 0; i < count; i++) {
      const p = points[i];
      this._trampleLocalPos.set(p.x, p.y, p.z);
      this.planetRoot.worldToLocal(this._trampleLocalPos);
      arr[i].set(
        this._trampleLocalPos.x,
        this._trampleLocalPos.y,
        this._trampleLocalPos.z,
        p.radius
      );
    }
    this.grassTrampleCountUniform.value = count;
  }

  /**
   * Incrementally recalculates spherical terrain chunks around a terraformed flat-world region
   * (Land Bridge, Flatten, Volcano) so the 3D sphere updates live on the fly.
   */
  public syncBastionHeightmapRegion(
    words: Uint16Array,
    uMin: number,
    uMax: number,
    vMin: number,
    vMax: number,
    seaLevelWord: number,
    reliefHeight = 1.0,
    seaLevelOffset = 0
  ): void {
    const w = 256;
    const h = 256;
    const capTan = Math.tan(BASTION_CAP_ANGLE);
    const aspectZ = this.bastionProjectionAspectZ;
    const stride = CHUNK_N - 1;
    const dirtyChunks = new Set<number>();
    const baseWords = this.bastionBaselineWords;
    const baseHeights = this.bastionBaselineHeights;
    const hasBaseline =
      baseWords !== null && baseHeights !== null && baseWords.length === words.length;
    let touchedFaceEdge = false;

    const sampleWordBilinear = (src: Uint16Array, u01: number, v01: number): number => {
      const fx = clamp(u01, 0, 1) * (w - 1);
      const fy = clamp(v01, 0, 1) * (h - 1);
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const x1 = Math.min(w - 1, x0 + 1);
      const y1 = Math.min(h - 1, y0 + 1);
      const tx = fx - x0;
      const ty = fy - y0;
      const w00 = src[y0 * w + x0];
      const w10 = src[y0 * w + x1];
      const w01 = src[y1 * w + x0];
      const w11 = src[y1 * w + x1];
      return lerp(lerp(w00, w10, tx), lerp(w01, w11, tx), ty);
    };

    const pad = 0.025;
    const uLo = Math.max(0, uMin - pad);
    const uHi = Math.min(1, uMax + pad);
    const vLo = Math.max(0, vMin - pad);
    const vHi = Math.min(1, vMax + pad);

    for (let f = 0; f < 6; f++) {
      const dirs = this.faceDirs[f];
      const hArr = this.faceHeights[f];
      const baseFArr = hasBaseline ? baseHeights[f] : null;
      for (let iy = 0; iy < FACE_N; iy++) {
        for (let ix = 0; ix < FACE_N; ix++) {
          const i = iy * FACE_N + ix;
          const dy = dirs[i * 3 + 1];
          if (dy <= 0.06) continue;
          const dx = dirs[i * 3];
          const dz = dirs[i * 3 + 2];
          const denom = capTan * dy;
          const u01 = 0.5 + (dx / denom) * 0.5;
          const v01 = 0.5 + (dz / (denom * aspectZ)) * 0.5;
          if (u01 < uLo || u01 > uHi || v01 < vLo || v01 > vHi) continue;

          const curWord = sampleWordBilinear(words, u01, v01);
          let nextH = clamp(
            (curWord - seaLevelWord) * 1.25 * reliefHeight + seaLevelOffset,
            -255,
            720
          );

          if (hasBaseline && baseFArr) {
            const baseWord = sampleWordBilinear(baseWords, u01, v01);
            const deltaWord = curWord - baseWord;
            const baseH = baseFArr[i];
            if (Math.abs(deltaWord) < 1e-4) {
              nextH = baseH;
            } else {
              const rawBaseH = clamp(
                (baseWord - seaLevelWord) * 1.25 * reliefHeight + seaLevelOffset,
                -255,
                720
              );
              const shapeOffset = baseH - rawBaseH;
              const deformBlend = smoothstep(4, 48, Math.abs(deltaWord));
              nextH = clamp(nextH + shapeOffset * (1 - deformBlend), -255, 720);
            }
          }

          if (Math.abs(nextH - hArr[i]) > 0.15) {
            hArr[i] = nextH;
            // Mark every chunk containing this vertex OR any 1-ring normal neighbor (including corners)
            const cxMin = Math.max(0, Math.ceil((ix - 1) / stride) - 1);
            const cxMax = Math.min(CHUNKS_PER_AXIS - 1, Math.floor((ix + 1) / stride));
            const cyMin = Math.max(0, Math.ceil((iy - 1) / stride) - 1);
            const cyMax = Math.min(CHUNKS_PER_AXIS - 1, Math.floor((iy + 1) / stride));
            const faceBase = f * CHUNKS_PER_AXIS * CHUNKS_PER_AXIS;
            for (let cy = cyMin; cy <= cyMax; cy++) {
              for (let cx = cxMin; cx <= cxMax; cx++) {
                dirtyChunks.add(faceBase + cy * CHUNKS_PER_AXIS + cx);
              }
            }
            if (ix === 0 || ix === FACE_N - 1 || iy === 0 || iy === FACE_N - 1) {
              touchedFaceEdge = true;
            }
          }
        }
      }
    }

    if (touchedFaceEdge) {
      for (let g = 0; g < this.edgeGroups.length; g++) {
        const grp = this.edgeGroups[g];
        let anyDirty = false;
        for (let k = 0; k < grp.length; k++) {
          const ref = grp[k];
          const gx = ref.idx % FACE_N;
          const gy = Math.floor(ref.idx / FACE_N);
          const cx = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(gx / stride));
          const cy = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(gy / stride));
          if (dirtyChunks.has(ref.face * CHUNKS_PER_AXIS * CHUNKS_PER_AXIS + cy * CHUNKS_PER_AXIS + cx)) {
            anyDirty = true;
            break;
          }
        }
        if (anyDirty) {
          for (let k = 0; k < grp.length; k++) {
            const ref = grp[k];
            const gx = ref.idx % FACE_N;
            const gy = Math.floor(ref.idx / FACE_N);
            const cx = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(gx / stride));
            const cy = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(gy / stride));
            dirtyChunks.add(ref.face * CHUNKS_PER_AXIS * CHUNKS_PER_AXIS + cy * CHUNKS_PER_AXIS + cx);
          }
        }
      }
    }

    if (dirtyChunks.size > 0) {
      this.terrainSettleUntil = this.elapsed + 1.6;
      this.syncPlanetChunks(dirtyChunks);
      this.updateOctahedralDepthTexture();
    }
  }

  private updateAtmosphereAndWeather(dt: number): void {
    let specA = TIME_PRESETS[this.timeOfDay];
    let specB = specA;
    let phaseT = 0;

    if (this.dynamicAtmosphere) {
      const weatherChanged = this.dynamicAtmosphere.update(dt);
      const snap = this.dynamicAtmosphere.getSnapshot();
      this.timeOfDay = snap.timeOfDay;
      this.currentWeatherKind = snap.weatherKind;
      if (weatherChanged) {
        this.weatherConfig = { ...snap.weatherConfig };
        this.weatherSystem.setConfig(this.weatherConfig);
      }
      const blend = this.getPhaseBlendSpecs(snap.phase);
      specA = blend.specA;
      specB = blend.specB;
      phaseT = blend.t;
      this._blendSunA.set(specA.sunDir[0], specA.sunDir[1], specA.sunDir[2]).normalize();
      this._blendSunB.set(specB.sunDir[0], specB.sunDir[1], specB.sunDir[2]).normalize();
      this.targetSunDir.copy(this._blendSunA).lerp(this._blendSunB, phaseT).normalize();
    }

    const stormBoost = (this.weatherConfig.rain ? 0.55 : 0) + (this.weatherConfig.thunder ? 0.45 : 0);
    const overcastBoost = Math.max(stormBoost, this.weatherConfig.snow ? 0.42 : 0);
    const stormDim = 1 - stormBoost * 0.24;

    // 1. Update rain, snow, and thunder lightning (use dense local curtain over RTS viewport)
    let rtsLocalFocusDir: THREE.Vector3 | undefined;
    let rtsLocalRight: THREE.Vector3 | undefined;
    let rtsLocalForward: THREE.Vector3 | undefined;
    let rtsLocalGroundR: number | undefined;
    let rtsLocalSpan: number | undefined;
    let rtsLocalHeight: number | undefined;
    if (this.rtsMode && this.cameraMode === 'orbit') {
      this._rtsWeatherUp.set(0, 1, 0).applyQuaternion(this.globeQuat).normalize();
      this._rtsWeatherRight.set(1, 0, 0).applyQuaternion(this.globeQuat).normalize();
      this._rtsWeatherFwd.set(0, 0, 1).applyQuaternion(this.globeQuat).normalize();
      rtsLocalFocusDir = this._rtsWeatherUp;
      rtsLocalRight = this._rtsWeatherRight;
      rtsLocalForward = this._rtsWeatherFwd;
      rtsLocalGroundR = this.camSurfaceR;
      rtsLocalSpan = clamp(this.camDist * 1.12, 52, 122);
      rtsLocalHeight = clamp(this.camDist * 0.72, 34, 78);
    }

    const lightningFlash = this.weatherSystem.update({
      dt,
      elapsed: this.elapsed,
      planetRadius: this.currentRadius,
      cameraMode: this.cameraMode,
      cameraPos: this.camera.position,
      fpPosDir: this.fpPosDir,
      fpForward: this.fpForward,
      fpRight: this.fpRight,
      fpGroundR: this.fpSmoothGroundR,
      isSoftwareGl: this.isSoftwareGl,
      rtsLocalFocusDir,
      rtsLocalRight,
      rtsLocalForward,
      rtsLocalGroundR,
      rtsLocalSpan,
      rtsLocalHeight,
    });

    // Helper: blend two hex colors into this._targetColor with zero allocations
    const setBlendedColor = (hexA: string, hexB: string): THREE.Color => {
      this._targetColor.set(hexA);
      if (phaseT > 0.0001) {
        this._blendColorB.set(hexB);
        this._targetColor.lerp(this._blendColorB, phaseT);
      }
      return this._targetColor;
    };

    // 2. Smoothly damp sun/moon direction & directional/hemisphere lights
    const dampT = 1 - Math.exp(-3.4 * dt);
    this.sunDir.lerp(this.targetSunDir, dampT).normalize();
    if (this.cameraMode !== 'first-person') {
      this.sunLight.position.copy(this.sunDir).multiplyScalar(750);
    }
    this.nightFillLight.position.copy(this.sunDir).multiplyScalar(-520);

    const snowCoverNow = this.terrainUniforms.uSnowCover.value;
    const snowSunDim = 1 - snowCoverNow * 0.24;

    setBlendedColor(specA.sunColor, specB.sunColor);
    this.sunLight.color.lerp(this._targetColor, dampT);
    const baseSunInt = lerp(specA.sunIntensity, specB.sunIntensity, phaseT);
    const targetSunInt = baseSunInt * stormDim * snowSunDim + lightningFlash * 1.45;
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, targetSunInt, 5.5, dt);

    setBlendedColor(specA.fillColor, specB.fillColor);
    this.nightFillLight.color.lerp(this._targetColor, dampT);
    const baseFillInt = lerp(specA.fillIntensity, specB.fillIntensity, phaseT);
    this.nightFillLight.intensity = THREE.MathUtils.damp(
      this.nightFillLight.intensity,
      baseFillInt + lightningFlash * 0.55,
      5.0,
      dt
    );

    setBlendedColor(specA.hemiSky, specB.hemiSky);
    this.hemiLight.color.lerp(this._targetColor, dampT);
    setBlendedColor(specA.hemiGround, specB.hemiGround);
    this.hemiLight.groundColor.lerp(this._targetColor, dampT);
    const baseHemiInt = lerp(specA.hemiIntensity, specB.hemiIntensity, phaseT);
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      baseHemiInt * (1 - stormBoost * 0.14 - snowCoverNow * 0.12) + lightningFlash * 0.72,
      5.5,
      dt
    );

    const baseEnvInt = lerp(specA.envIntensity, specB.envIntensity, phaseT);
    this.scene.environmentIntensity = THREE.MathUtils.damp(
      this.scene.environmentIntensity,
      baseEnvInt * stormDim,
      4.0,
      dt
    );
    const baseExposure = lerp(specA.exposure, specB.exposure, phaseT);
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      baseExposure * (1 - snowCoverNow * 0.10) + lightningFlash * 0.12,
      5.0,
      dt
    );
    if (this.bloomPass) {
      this.bloomPass.strength = THREE.MathUtils.damp(
        this.bloomPass.strength,
        0.22 * (1 - snowCoverNow * 0.55),
        4.5,
        dt
      );
    }

    // 3. Terrain & grass shader uniforms (sun, snow accumulation, rain wetness, wind gust)
    this.terrainUniforms.uSunDir.value.copy(this.sunDir);
    const snowDampLambda = this.dynamicAtmosphere
      ? this.weatherConfig.snow
        ? 0.14
        : 0.1
      : 1.6;
    this.terrainUniforms.uSnowCover.value = THREE.MathUtils.damp(
      this.terrainUniforms.uSnowCover.value,
      this.weatherConfig.snow ? 0.78 : 0.0,
      snowDampLambda,
      dt
    );
    this.lastLightningFlash = lightningFlash;
    this.grassSnowUniform.value = this.terrainUniforms.uSnowCover.value;
    this.bushSnowUniform.value = this.terrainUniforms.uSnowCover.value;
    this.flowerSnowUniform.value = this.terrainUniforms.uSnowCover.value;
    this.grassWindUniform.value = THREE.MathUtils.damp(
      this.grassWindUniform.value,
      1.0 + stormBoost * 0.85 + (this.weatherConfig.snow ? 0.25 : 0),
      2.2,
      dt
    );
    this.pineWindUniform.value = this.grassWindUniform.value;
    this.bushWindUniform.value = this.grassWindUniform.value;
    this.flowerWindUniform.value = this.grassWindUniform.value;
    const rainWetLambda = this.dynamicAtmosphere
      ? this.weatherConfig.rain
        ? 0.45
        : 0.28
      : 2.4;
    this.terrainUniforms.uRainWetness.value = THREE.MathUtils.damp(
      this.terrainUniforms.uRainWetness.value,
      this.weatherConfig.rain ? 0.92 : 0.0,
      rainWetLambda,
      dt
    );

    // 4. Ocean wave strength, reflection & lighting uniforms
    this.oceanUniforms.uSunDir.value.copy(this.sunDir);
    const targetWaves = 1.0 + (this.weatherConfig.rain ? 0.28 : 0) + (this.weatherConfig.thunder ? 0.24 : 0);
    this.oceanUniforms.uWaveStrength.value = THREE.MathUtils.damp(
      this.oceanUniforms.uWaveStrength.value,
      targetWaves,
      1.8,
      dt
    );
    setBlendedColor(specA.sunColor, specB.sunColor);
    this.oceanUniforms.uSunColor.value.lerp(this._targetColor, dampT);
    this.terrainUniforms.uSunColor.value.copy(this.oceanUniforms.uSunColor.value);
    setBlendedColor(specA.oceanReflect, specB.oceanReflect);
    if (overcastBoost > 0) this._targetColor.lerp(this._color.set('#5a728c'), overcastBoost * 0.42);
    this.oceanUniforms.uSkyReflectColor.value.lerp(this._targetColor, dampT);
    setBlendedColor(specA.oceanDeep, specB.oceanDeep);
    this.oceanUniforms.uDeepTint.value.lerp(this._targetColor, dampT);
    const baseOceanAmbient = lerp(specA.oceanAmbient, specB.oceanAmbient, phaseT);
    this.oceanUniforms.uAmbientLight.value = THREE.MathUtils.damp(
      this.oceanUniforms.uAmbientLight.value,
      baseOceanAmbient * stormDim,
      3.8,
      dt
    );
    this.oceanUniforms.uLightningFlash.value = lightningFlash;

    // Sync poptb-hd atmospheric distance haze tint & density across terrain & ocean
    const targetHazeStrength = 0.22 + overcastBoost * 0.16 + snowCoverNow * 0.08;
    this.terrainUniforms.uHazeColor.value.copy(this.oceanUniforms.uSkyReflectColor.value);
    if (lightningFlash > 0.01) {
      this.terrainUniforms.uHazeColor.value.lerp(this._color.set('#cfe4ff'), Math.min(0.45, lightningFlash * 0.45));
    }
    this.oceanUniforms.uHazeColor.value.copy(this.terrainUniforms.uHazeColor.value);
    this.terrainUniforms.uHazeStrength.value = THREE.MathUtils.damp(
      this.terrainUniforms.uHazeStrength.value,
      targetHazeStrength,
      2.6,
      dt
    );
    this.oceanUniforms.uHazeStrength.value = this.terrainUniforms.uHazeStrength.value + 0.03;

    // 5. Higher outer atmosphere scattering uniforms
    this.atmoUniforms.uSunDir.value.copy(this.sunDir);
    setBlendedColor(specA.atmoDay, specB.atmoDay);
    if (overcastBoost > 0) this._targetColor.lerp(this._color.set('#4c678a'), overcastBoost * 0.45);
    this.atmoUniforms.uDayGlow.value.lerp(this._targetColor, dampT);
    setBlendedColor(specA.atmoHorizon, specB.atmoHorizon);
    this.atmoUniforms.uHorizonGlow.value.lerp(this._targetColor, dampT);
    setBlendedColor(specA.atmoNight, specB.atmoNight);
    this.atmoUniforms.uNightGlow.value.lerp(this._targetColor, dampT);
    const baseAtmoInt = lerp(specA.atmoIntensity, specB.atmoIntensity, phaseT);
    this.atmoUniforms.uIntensity.value = THREE.MathUtils.damp(
      this.atmoUniforms.uIntensity.value,
      baseAtmoInt * (1 - stormBoost * 0.14),
      3.8,
      dt
    );
    this.atmoUniforms.uLightningFlash.value = lightningFlash;

    // 6. Space sky dome uniforms
    this.skyUniforms.uSunDir.value.copy(this.sunDir);
    setBlendedColor(specA.skyZenith, specB.skyZenith);
    this.skyUniforms.uZenithColor.value.lerp(this._targetColor, dampT);
    setBlendedColor(specA.skyHorizon, specB.skyHorizon);
    this.skyUniforms.uHorizonColor.value.lerp(this._targetColor, dampT);
    setBlendedColor(specA.skySunColor, specB.skySunColor);
    this.skyUniforms.uSunColor.value.lerp(this._targetColor, dampT);
    const baseSkySunGlow = lerp(specA.skySunGlow, specB.skySunGlow, phaseT);
    this.skyUniforms.uSunGlow.value = THREE.MathUtils.damp(
      this.skyUniforms.uSunGlow.value,
      baseSkySunGlow * stormDim,
      3.8,
      dt
    );
    const baseStarBoost = lerp(specA.starBoost, specB.starBoost, phaseT);
    this.skyUniforms.uStarBoost.value = THREE.MathUtils.damp(
      this.skyUniforms.uStarBoost.value,
      baseStarBoost * (1 - overcastBoost * 0.35),
      3.8,
      dt
    );
    this.skyUniforms.uLightningFlash.value = lightningFlash;

    // 7. Tint & thicken orbiting clouds for time of day, storminess, and internal lightning
    setBlendedColor(specA.cloudColor, specB.cloudColor);
    if (stormBoost > 0) {
      this._targetColor.lerp(this._color.set('#5e6d82'), stormBoost * 0.52);
    } else if (this.weatherConfig.snow) {
      this._targetColor.lerp(this._color.set('#c4d3e3'), 0.35);
    }
    if (lightningFlash > 0.01) {
      this._targetColor.lerp(this._color.set('#eef6ff'), Math.min(1, lightningFlash * 0.85));
    }
    this.currentCloudTint.lerp(this._targetColor, clamp(dt * 8.0, 0, 1));
    const isRtsOverhead = this.rtsMode && this.cameraMode === 'orbit';
    const targetMainCloudOpacity = isRtsOverhead
      ? 0.44 + overcastBoost * 0.16
      : 0.64 + overcastBoost * 0.31;
    const targetWispCloudOpacity = isRtsOverhead
      ? 0.28 + overcastBoost * 0.14
      : 0.42 + overcastBoost * 0.32;
    if (this.mainCloudMat) {
      this.mainCloudMat.color.copy(this.currentCloudTint);
      this.mainCloudMat.opacity = THREE.MathUtils.damp(
        this.mainCloudMat.opacity,
        targetMainCloudOpacity,
        1.8,
        dt
      );
      this.mainCloudMat.emissiveIntensity = lightningFlash * 1.35;
    }
    if (this.wispCloudMat) {
      this.wispCloudMat.color.copy(this.currentCloudTint);
      this.wispCloudMat.opacity = THREE.MathUtils.damp(
        this.wispCloudMat.opacity,
        targetWispCloudOpacity,
        1.8,
        dt
      );
      this.wispCloudMat.emissiveIntensity = lightningFlash * 1.1;
    }
    this.weatherSystem.setTint(this.currentCloudTint);
  }

  private findFirstPersonLandingSpot(): {
    dir: THREE.Vector3;
    lookTargetDir?: THREE.Vector3;
    forwardTan?: THREE.Vector3;
  } {
    // 1. Prioritize Team 1 General Spawn Point (Mystic Shaman) if placed on the map!
    const shamanSpawn = this.placedObjects.find((o) => o.type === 'mystic-shaman-spawn');
    if (shamanSpawn) {
      const spawnDir = new THREE.Vector3(
        shamanSpawn.dir[0],
        shamanSpawn.dir[1],
        shamanSpawn.dir[2]
      ).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(this._up, spawnDir);
      const ry = new THREE.Quaternion().setFromAxisAngle(this._up, shamanSpawn.yaw);
      q.multiply(ry);
      const forwardTan = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      forwardTan.addScaledVector(spawnDir, -forwardTan.dot(spawnDir)).normalize();

      // Step just in front of the summoning circle so the forward view is completely unobstructed
      const propScale = PLANET_SIZES[this.genConfig.size].propScale;
      const startDir = spawnDir
        .clone()
        .addScaledVector(forwardTan, (2.65 * propScale) / this.currentRadius)
        .normalize();
      return { dir: startDir, forwardTan };
    }

    // 2. If user was just hovering dry land, drop right there
    if (this.lastHoverDir) {
      const lk = unitDirToFaceUV(this.lastHoverDir.x, this.lastHoverDir.y, this.lastHoverDir.z);
      const elev = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      if (elev > 14) {
        const target = this.activeBastionLevel
          ? new THREE.Vector3(0, 1, 0)
          : this.sunDir.clone();
        return { dir: this.lastHoverDir.clone(), lookTargetDir: target };
      }
    }

    // 3. Active Bastion level fallback -> pick a guaranteed dry-land base or center spot
    if (this.activeBastionLevel) {
      const candidates: Array<[number, number]> = [
        [0.34, 0.34],
        [0.76, 0.24],
        [0.5, 0.5],
      ];
      for (const [cu, cv] of candidates) {
        const candDir = this.bastionUVToUnitDir(cu, cv, new THREE.Vector3());
        const lk = unitDirToFaceUV(candDir.x, candDir.y, candDir.z);
        if (this.sampleFaceBilinear(lk.face, lk.u01, lk.v01) > 14) {
          return { dir: candDir, lookTargetDir: new THREE.Vector3(0, 1, 0) };
        }
      }
    }

    // 4. Procedural planet: pick a sunlit meadow plateau facing the current camera
    const camDir = this.camera.position.clone().normalize();
    let bestDir = camDir.clone();
    let bestScore = -Infinity;
    for (let f = 0; f < 6; f++) {
      const dirs = this.faceDirs[f];
      const hArr = this.faceHeights[f];
      const nArr = this.faceNormals[f];
      for (let i = 0; i < FACE_N * FACE_N; i += 5) {
        const h = hArr[i];
        if (h < 45 || h > 390) continue;
        const dx = dirs[i * 3];
        const dy = dirs[i * 3 + 1];
        const dz = dirs[i * 3 + 2];
        const facing = dx * camDir.x + dy * camDir.y + dz * camDir.z;
        if (facing < 0.35) continue;
        const upDot = dx * nArr[i * 3] + dy * nArr[i * 3 + 1] + dz * nArr[i * 3 + 2];
        if (upDot < 0.86) continue;
        const sunlit = dx * this.sunDir.x + dy * this.sunDir.y + dz * this.sunDir.z;
        const score = facing * 1.4 + sunlit * 0.8 + upDot * 0.5;
        if (score > bestScore) {
          bestScore = score;
          bestDir.set(dx, dy, dz).normalize();
        }
      }
    }
    return { dir: bestDir, lookTargetDir: this.sunDir.clone() };
  }

  public setCameraMode(mode: CameraMode): void {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    this.isSculpting = false;
    this.fpDragging = false;
    this.brushRing.visible = false;

    // Hide tall orbit beacon cone while walking in first person so view stays pristine
    this.placedObjectsGroup.traverse((obj) => {
      if (obj.name === 'SpawnBeacon') {
        obj.visible = mode !== 'first-person';
      }
    });

    if (mode === 'first-person') {
      this.camDragMode = 'none';
      const landing = this.findFirstPersonLandingSpot();
      this.fpPosDir.copy(landing.dir).normalize();

      if (landing.forwardTan) {
        this.fpForward
          .copy(landing.forwardTan)
          .addScaledVector(this.fpPosDir, -landing.forwardTan.dot(this.fpPosDir));
      } else {
        const targetDir = landing.lookTargetDir ?? this.sunDir;
        this.fpForward
          .copy(targetDir)
          .addScaledVector(this.fpPosDir, -targetDir.dot(this.fpPosDir));
      }
      if (this.fpForward.lengthSq() < 1e-5) {
        const fallbackAxis = Math.abs(this.fpPosDir.y) < 0.9 ? this._up : new THREE.Vector3(1, 0, 0);
        this.fpForward.crossVectors(fallbackAxis, this.fpPosDir);
      }
      this.fpForward.normalize();

      const propScale = PLANET_SIZES[this.genConfig.size].propScale;
      this.fpEyeHeight = 2.85 * propScale;
      this.fpPitch = -0.04;
      this.fpVerticalOffset = 0;
      this.fpVerticalVel = 0;
      this.fpWalkPhase = 0;

      const lk = unitDirToFaceUV(this.fpPosDir.x, this.fpPosDir.y, this.fpPosDir.z);
      const localH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
      this.fpSmoothGroundR = Math.max(
        this.currentRadius + 0.45,
        this.currentRadius + localH * this.currentHeightScale
      );

      this.camera.fov = 62;
      this.camera.near = 0.25;
      this.camera.updateProjectionMatrix();
      this.syncFirstPersonCameraPose();
    } else {
      // Return gracefully to Quaternion Spherical Globe view above current walker spot, preserving forward heading
      this.camera.fov = 44;
      this.camera.near = 0.8;
      this.camera.updateProjectionMatrix();

      const right = new THREE.Vector3().crossVectors(this.fpForward, this.fpPosDir).normalize();
      const back = this.fpForward.clone().negate().normalize();
      const basis = new THREE.Matrix4().makeBasis(right, this.fpPosDir, back);
      this.globeQuat.setFromRotationMatrix(basis).normalize();
      this.targetGlobeQuat.copy(this.globeQuat);
      this.targetCamDist = Math.max(68, PLANET_SIZES[this.genConfig.size].defaultCamDist * 0.78 - this.currentRadius);
      this.camDist = this.targetCamDist;
      this.targetCamTilt = 0.65;
      this.camTilt = 0.65;
      this.syncGlobeCameraPose(0.016, true);

      // Restore planet-wide shadow target
      this.sunLight.target.position.set(0, 0, 0);
      this.sunLight.position.copy(this.sunDir).multiplyScalar(750);
    }

    this.callbacks.onCameraModeChange?.(mode);
  }

  private syncFirstPersonCameraPose(): void {
    const bob =
      this.fpVerticalOffset <= 0.05 && this.fpEyeHeight < 5.5
        ? Math.sin(this.fpWalkPhase) * 0.12
        : 0;
    const eyeR = this.fpSmoothGroundR + this.fpEyeHeight + this.fpVerticalOffset + bob;

    this.camera.position.copy(this.fpPosDir).multiplyScalar(eyeR);
    this.camera.up.copy(this.fpPosDir);

    this.fpRight.crossVectors(this.fpForward, this.fpPosDir).normalize();
    // Apply pitch cleanly around local right axis
    this._quat.setFromAxisAngle(this.fpRight, this.fpPitch);
    this._v1.copy(this.fpForward).applyQuaternion(this._quat).normalize();
    this._v2.copy(this.camera.position).addScaledVector(this._v1, 20);
    this.camera.lookAt(this._v2);
  }

  private updateFirstPerson(dt: number): void {
    const propScale = PLANET_SIZES[this.genConfig.size].propScale;
    const sprint =
      this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight') ? 2.3 : 1.0;

    // Optional keyboard turning (Q/E)
    const turnRate = 1.65 * dt;
    let dYaw = 0;
    if (this.keysPressed.has('KeyQ')) dYaw += turnRate;
    if (this.keysPressed.has('KeyE')) dYaw -= turnRate;
    if (dYaw !== 0) {
      this._quat.setFromAxisAngle(this.fpPosDir, dYaw);
      this.fpForward.applyQuaternion(this._quat).normalize();
    }

    // Forward / Strafe movement along local tangent plane
    let fwdInput = 0;
    let strafeInput = 0;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) fwdInput += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) fwdInput -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) strafeInput += 1;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) strafeInput -= 1;

    this.fpRight.crossVectors(this.fpForward, this.fpPosDir).normalize();

    let moving = false;
    if (fwdInput !== 0 || strafeInput !== 0) {
      moving = true;
      const invLen = 1 / Math.hypot(fwdInput, strafeInput);
      const speed = (13.5 + this.fpEyeHeight * 0.45) * propScale * sprint;
      this._v3
        .set(0, 0, 0)
        .addScaledVector(this.fpForward, fwdInput * invLen)
        .addScaledVector(this.fpRight, strafeInput * invLen);

      // Parallel-transport position & forward vector across curved sphere
      this._v4.copy(this.fpPosDir);
      this.fpPosDir
        .addScaledVector(this._v3, (speed * dt) / this.currentRadius)
        .normalize();

      this._quat.setFromUnitVectors(this._v4, this.fpPosDir);
      this.fpForward.applyQuaternion(this._quat);
      // Re-orthogonalize against new radial up so drift never accumulates
      this.fpForward
        .addScaledVector(this.fpPosDir, -this.fpForward.dot(this.fpPosDir))
        .normalize();

      this.fpWalkPhase += dt * (sprint > 1.2 ? 12.5 : 8.5);
    }

    // Local radial gravity & Spacebar hop
    if (this.keysPressed.has('Space') && this.fpVerticalOffset <= 0.05) {
      this.fpVerticalVel = 14.2 * propScale;
    }
    if (this.fpVerticalOffset > 0 || this.fpVerticalVel > 0) {
      this.fpVerticalVel -= 34.0 * propScale * dt;
      this.fpVerticalOffset += this.fpVerticalVel * dt;
      if (this.fpVerticalOffset < 0) {
        this.fpVerticalOffset = 0;
        this.fpVerticalVel = 0;
      }
    }

    // Follow live sculpted terrain elevation smoothly
    const lk = unitDirToFaceUV(this.fpPosDir.x, this.fpPosDir.y, this.fpPosDir.z);
    const localH = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
    const targetGroundR = Math.max(
      this.currentRadius + 0.45,
      this.currentRadius + localH * this.currentHeightScale
    );
    const followT = 1 - Math.exp(-16 * dt);
    this.fpSmoothGroundR = lerp(this.fpSmoothGroundR, targetGroundR, followT);

    if (!moving && this.fpVerticalOffset <= 0.01) {
      this.fpWalkPhase *= Math.max(0, 1 - dt * 8);
    }

    this.syncFirstPersonCameraPose();

    // Stream live biome & elevation telemetry while walking
    const now = performance.now();
    if (now - this.lastHoverEmit > 90) {
      this.lastHoverEmit = now;
      const fx = Math.min(FACE_N - 1, Math.round(lk.u01 * (FACE_N - 1)));
      const fy = Math.min(FACE_N - 1, Math.round(lk.v01 * (FACE_N - 1)));
      const pathVal = this.facePaths[lk.face][fy * FACE_N + fx];
      const latDeg = Math.round((Math.asin(clamp(this.fpPosDir.y, -1, 1)) * 180) / Math.PI);
      const lonDeg = Math.round((Math.atan2(this.fpPosDir.z, this.fpPosDir.x) * 180) / Math.PI);
      this.callbacks.onHoverChange?.({
        active: true,
        elevation: Math.round(localH),
        latDeg,
        lonDeg,
        biome: this.classifyBiome(localH, pathVal),
      });
    }
  }

  public resetCameraView(): void {
    if (this.cameraMode === 'first-person') {
      this.setCameraMode('orbit');
    }
    const d = PLANET_SIZES[this.genConfig.size].defaultCamDist;
    this.targetCamDist = Math.max(58, d * (this.activeBastionLevel ? 0.84 : 1.0) - this.currentRadius);
    this.targetCamTilt = 0.5;
    const dir = this.activeBastionLevel
      ? new THREE.Vector3(0.28, 0.88, 0.38).normalize()
      : new THREE.Vector3(0.54, 0.56, 0.62).normalize();
    this.focusCameraOnDir(dir);
  }

  public exportThreeJson(): void {
    exportThreeJsonFile(
      this.faceHeights,
      this.facePaths,
      FACE_N,
      this.currentRadius,
      this.currentHeightScale
    );
    this.callbacks.onStatusToast?.('Exported Three.js JSON planet with baked albedo atlas.', 'success');
  }

  public async exportGlb(): Promise<void> {
    try {
      await exportGlbFile(
        this.faceHeights,
        this.facePaths,
        FACE_N,
        this.currentRadius,
        this.currentHeightScale
      );
      this.callbacks.onStatusToast?.('Exported binary .GLB planet model.', 'success');
    } catch (err) {
      this.callbacks.onStatusToast?.(
        `GLB export failed: ${err instanceof Error ? err.message : 'unknown error'}`,
        'error'
      );
    }
  }

  public exportPlanetJson(): void {
    exportPlanetDataFile(
      this.faceHeights,
      this.facePaths,
      FACE_N,
      this.genConfig,
      this.placedObjects
    );
    this.callbacks.onStatusToast?.('Saved editable populous-planet-v1 JSON.', 'success');
  }

  private raycastPlanet(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const chunkMeshes = this.chunks.map((c) => c.mesh);
    const hits = this.raycaster.intersectObjects(chunkMeshes, false);
    if (hits.length > 0) return hits[0].point;

    const oceanHits = this.raycaster.intersectObject(this.oceanMesh, false);
    if (oceanHits.length > 0) return oceanHits[0].point;
    return null;
  }

  private raycastPlacedObjectId(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const objectHit = this.raycaster.intersectObjects(
      this.placedObjectsGroup.children,
      true,
    )[0];
    if (!objectHit) return null;

    const surfaceHits = this.raycaster.intersectObjects(
      [...this.chunks.map((chunk) => chunk.mesh), this.oceanMesh],
      false,
    );
    if (surfaceHits.length > 0 && objectHit.distance > surfaceHits[0].distance + 0.3) {
      return null;
    }

    let current: THREE.Object3D | null = objectHit.object;
    while (current && current !== this.placedObjectsGroup) {
      const objectId = current.userData.objectId;
      if (typeof objectId === 'string') return objectId;
      current = current.parent;
    }
    return null;
  }

  private classifyBiome(elev: number, pathVal: number): string {
    if (elev < -110) return 'Deep Ocean';
    if (elev < 0) return 'Shallow Cove';
    if (elev < 24) return 'Sandy Beach';
    if (pathVal > 0.35) return 'Village Road';
    if (elev > 545) return 'Alpine Peak';
    if (elev > 340) return 'Highland Plateau';
    return 'Sunlit Meadow';
  }

  private updateHoverAndRing(hitPoint: THREE.Vector3 | null): void {
    const now = performance.now();
    if (!hitPoint) {
      this.brushRing.visible = false;
      if (now - this.lastHoverEmit > 80) {
        this.lastHoverEmit = now;
        this.callbacks.onHoverChange?.({
          active: false,
          elevation: 0,
          latDeg: 0,
          lonDeg: 0,
          biome: 'Deep Space',
        });
      }
      return;
    }

    const dir = this._v1.copy(hitPoint).normalize();
    if (!this.lastHoverDir) this.lastHoverDir = dir.clone();
    else this.lastHoverDir.copy(dir);
    const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
    const elev = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
    const fx = Math.min(FACE_N - 1, Math.round(lk.u01 * (FACE_N - 1)));
    const fy = Math.min(FACE_N - 1, Math.round(lk.v01 * (FACE_N - 1)));
    const pathVal = this.facePaths[lk.face][fy * FACE_N + fx];

    if (this.activePlacementObject !== null) {
      const worldRadius = Math.max(this.currentRadius + 0.5, hitPoint.length() + 0.72);
      this.brushRing.position.copy(dir).multiplyScalar(worldRadius);
      this.brushRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      const propScale = PLANET_SIZES[this.genConfig.size].propScale;
      this.brushRing.scale.setScalar(3.15 * propScale);
      this.brushRing.visible = true;
    } else if (this.brushConfig.tool !== 'orbit') {
      const worldRadius = Math.max(this.currentRadius + 0.5, hitPoint.length() + 0.65);
      this.brushRing.position.copy(dir).multiplyScalar(worldRadius);
      this.brushRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      const ringWorldSize = (this.brushConfig.size / 175) * this.currentRadius;
      this.brushRing.scale.setScalar(ringWorldSize);
      this.brushRing.visible = true;
    } else {
      this.brushRing.visible = false;
    }

    if (now - this.lastHoverEmit > 55) {
      this.lastHoverEmit = now;
      const latDeg = Math.round((Math.asin(clamp(dir.y, -1, 1)) * 180) / Math.PI);
      const lonDeg = Math.round((Math.atan2(dir.z, dir.x) * 180) / Math.PI);
      this.callbacks.onHoverChange?.({
        active: true,
        elevation: Math.round(elev),
        latDeg,
        lonDeg,
        biome: this.classifyBiome(elev, pathVal),
      });
    }
  }

  private applySphericalBrush(hitPoint: THREE.Vector3, dt: number): void {
    const tool = this.brushConfig.tool;
    if (tool === 'orbit') return;

    const hitDir = this._v2.copy(hitPoint).normalize();
    const chordRadius = (this.brushConfig.size / 175) * 1.08;
    const chordRadiusSq = chordRadius * chordRadius;
    const power = this.brushConfig.power;
    const stepAmt = power * clamp(dt * 12, 0.35, 1.35);

    const dirtyChunks = new Set<number>();
    const stride = CHUNK_N - 1;

    // Pre-pass average for Smooth tool
    let smoothSum = 0;
    let smoothWeight = 0;
    if (tool === 'smooth') {
      for (let f = 0; f < 6; f++) {
        const dirs = this.faceDirs[f];
        const hArr = this.faceHeights[f];
        for (let i = 0; i < FACE_N * FACE_N; i++) {
          const dx = dirs[i * 3] - hitDir.x;
          const dy = dirs[i * 3 + 1] - hitDir.y;
          const dz = dirs[i * 3 + 2] - hitDir.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < chordRadiusSq) {
            const w = 1 - Math.sqrt(d2) / chordRadius;
            smoothSum += hArr[i] * w;
            smoothWeight += w;
          }
        }
      }
    }
    const smoothAvg = smoothWeight > 0 ? smoothSum / smoothWeight : 0;

    for (let f = 0; f < 6; f++) {
      const dirs = this.faceDirs[f];
      const hArr = this.faceHeights[f];
      const pArr = this.facePaths[f];

      for (let iy = 0; iy < FACE_N; iy++) {
        for (let ix = 0; ix < FACE_N; ix++) {
          const idx = iy * FACE_N + ix;
          const dx = dirs[idx * 3] - hitDir.x;
          const dy = dirs[idx * 3 + 1] - hitDir.y;
          const dz = dirs[idx * 3 + 2] - hitDir.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= chordRadiusSq) continue;

          const dist = Math.sqrt(d2);
          const falloff = smoothstep(chordRadius, 0, dist);

          if (tool === 'raise') {
            hArr[idx] = clamp(hArr[idx] + falloff * stepAmt * 38, -255, 720);
          } else if (tool === 'lower') {
            hArr[idx] = clamp(hArr[idx] - falloff * stepAmt * 38, -255, 720);
          } else if (tool === 'plane') {
            const target = this.brushConfig.planeElevation;
            hArr[idx] = clamp(lerp(hArr[idx], target, falloff * clamp(stepAmt * 0.45, 0.08, 0.85)), -255, 720);
          } else if (tool === 'flatten') {
            hArr[idx] = clamp(
              lerp(hArr[idx], this.flattenTargetElevation, falloff * clamp(stepAmt * 0.5, 0.08, 0.85)),
              -255,
              720
            );
          } else if (tool === 'smooth') {
            hArr[idx] = clamp(
              lerp(hArr[idx], smoothAvg, falloff * clamp(stepAmt * 0.42, 0.06, 0.72)),
              -255,
              720
            );
          } else if (tool === 'path') {
            pArr[idx] = clamp(pArr[idx] + falloff * stepAmt * 0.65, 0, 1);
          }

          // Mark touching chunks dirty (including seam neighbors)
          const cx0 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.max(0, ix - 1) / stride));
          const cx1 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.min(FACE_N - 1, ix + 1) / stride));
          const cy0 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.max(0, iy - 1) / stride));
          const cy1 = Math.min(CHUNKS_PER_AXIS - 1, Math.floor(Math.min(FACE_N - 1, iy + 1) / stride));

          for (let cy = cy0; cy <= cy1; cy++) {
            for (let cx = cx0; cx <= cx1; cx++) {
              dirtyChunks.add(f * 4 + cy * 2 + cx);
            }
          }
          if (ix === 0 || ix === FACE_N - 1 || iy === 0 || iy === FACE_N - 1) {
            // Seam vertex touched -> mark all chunks so adjacent face edges sync cleanly
            for (let k = 0; k < this.chunks.length; k++) dirtyChunks.add(k);
          }
        }
      }
    }

    if (dirtyChunks.size > 0) {
      this.syncPlanetChunks(dirtyChunks);
      this.hasSculptDirty = true;
    }
  }

  // Event handlers stored as arrow properties for clean removal on dispose
  private onPointerDown = (e: PointerEvent): void => {
    if (this.cameraMode === 'first-person') {
      if (e.button === 0 || e.button === 2) {
        this.fpDragging = true;
        this.fpLastX = e.clientX;
        this.fpLastY = e.clientY;
      }
      return;
    }

    // The RTS camera controller owns camera input while the planet bridge is
    // active. Ignore middle-drag here to avoid applying a second tilt/zoom.
    if (this.externalCameraDrive) return;

    // Middle-mouse drag OR Alt+Left-drag smoothly spins compass yaw & tilts down toward the horizon in BOTH modes
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      this.camDragMode = 'tilt-yaw';
      this.camDragLastX = e.clientX;
      this.camDragLastY = e.clientY;
      return;
    }

    if (this.rtsMode) {
      return;
    }

    // Studio Mode: Right-drag spins compass yaw & tilts down toward the horizon
    if (e.button === 2) {
      this.camDragMode = 'tilt-yaw';
      this.camDragLastX = e.clientX;
      this.camDragLastY = e.clientY;
      return;
    }

    if (e.button !== 0) return;
    if (this.deleteMode) {
      const objectId = this.raycastPlacedObjectId(e.clientX, e.clientY);
      if (objectId) this.removePlacedObject(objectId);
      return;
    }
    if (this.activePlacementObject !== null) {
      const hit = this.raycastPlanet(e.clientX, e.clientY);
      if (hit) {
        this.placeObjectAtPoint(hit, this.activePlacementObject);
        this.updateHoverAndRing(hit);
      }
      return;
    }
    if (this.brushConfig.tool === 'orbit') {
      this.camDragMode = 'pan';
      this.camDragLastX = e.clientX;
      this.camDragLastY = e.clientY;
      return;
    }
    const hit = this.raycastPlanet(e.clientX, e.clientY);
    if (!hit) return;

    this.isSculpting = true;
    if (this.brushConfig.tool === 'flatten') {
      const dir = hit.clone().normalize();
      const lk = unitDirToFaceUV(dir.x, dir.y, dir.z);
      this.flattenTargetElevation = this.sampleFaceBilinear(lk.face, lk.u01, lk.v01);
    }
    this.applySphericalBrush(hit, 0.032);
    this.updateHoverAndRing(hit);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.cameraMode === 'first-person') {
      if (this.fpDragging) {
        const dx = e.clientX - this.fpLastX;
        const dy = e.clientY - this.fpLastY;
        this.fpLastX = e.clientX;
        this.fpLastY = e.clientY;
        this._quat.setFromAxisAngle(this.fpPosDir, -dx * 0.0044);
        this.fpForward.applyQuaternion(this._quat).normalize();
        this.fpPitch = clamp(this.fpPitch - dy * 0.0038, -1.18, 1.25);
      }
      return;
    }

    if (this.camDragMode !== 'none') {
      const dx = e.clientX - this.camDragLastX;
      const dy = e.clientY - this.camDragLastY;
      this.camDragLastX = e.clientX;
      this.camDragLastY = e.clientY;
      if (this.camDragMode === 'pan') {
        this.nudgeCameraOrbit(-dx * 0.0046, -dy * 0.0046);
      } else {
        // Horizontal drag spins compass heading; vertical drag tilts down toward the horizon
        this.nudgeCameraTiltYaw(-dx * 0.0055, dy * 0.0048);
      }
      return;
    }

    if (this.rtsMode) return;
    const hit = this.raycastPlanet(e.clientX, e.clientY);
    this.updateHoverAndRing(hit);
    if (this.isSculpting && hit) {
      this.applySphericalBrush(hit, 0.025);
    }
  };

  private onPointerUp = (): void => {
    this.fpDragging = false;
    this.camDragMode = 'none';
    if (!this.isSculpting) return;
    this.isSculpting = false;
    if (this.hasSculptDirty) {
      this.hasSculptDirty = false;
      this.updateOctahedralDepthTexture();
      if (this.activeBastionLevel) {
        this.populateBastionLevelProps(this.activeBastionLevel, this.bastionAutoProps);
      } else {
        this.populatePlanetProps(true);
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.externalCameraDrive) return;
    e.preventDefault();
    if (this.cameraMode === 'first-person') {
      const propScale = PLANET_SIZES[this.genConfig.size].propScale;
      this.fpEyeHeight = clamp(
        this.fpEyeHeight + Math.sign(e.deltaY) * 1.15 * propScale,
        1.9 * propScale,
        26.0 * propScale
      );
      return;
    }
    const factor = e.deltaY > 0 ? 1.11 : 0.9;
    this.zoomCameraBy(factor);
  };

  private onPointerLeave = (): void => {
    this.brushRing.visible = false;
    this.onPointerUp();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      this.hdModeEnabled = !this.hdModeEnabled;
      const hd = this.hdModeEnabled;
      this.renderer.toneMappingExposure = hd ? 1.1 : 0.96;
      this.renderer.shadowMap.enabled = hd && !this.isSoftwareGl;
      this.sunLight.castShadow = hd && !this.isSoftwareGl;
      this.sunLight.intensity = hd ? 2.85 : 1.95;
      this.scene.environmentIntensity = hd ? 0.42 : 0.24;
      if (this.bloomPass) {
        this.bloomPass.enabled = hd;
      }
      if (this.oceanUniforms?.uWaveStrength) {
        this.oceanUniforms.uWaveStrength.value = hd ? 1.0 : 0.15;
      }
      if (this.terrainUniforms) {
        this.terrainUniforms.uHdReliefScale.value = hd ? 1.0 : 0.15;
        this.terrainUniforms.uRayShadowStrength.value = hd ? 1.0 : 0.0;
        this.terrainUniforms.uContactAoStrength.value = hd ? 1.0 : 0.25;
        this.terrainUniforms.uBounceLightStrength.value = hd ? 1.0 : 0.0;
      }
      return;
    }
    if (this.cameraMode === 'first-person' && e.code === 'Space') {
      e.preventDefault();
    }
    if (this.externalCameraDrive) return;
    this.keysPressed.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
  };

  private onWebGLContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private onWebGLContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLost?.(false);
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', this.onPointerLeave);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    el.addEventListener('webglcontextlost', this.onWebGLContextLost);
    el.addEventListener('webglcontextrestored', this.onWebGLContextRestored);
    this.unsubscribeResolution = subscribeResolutionPreset(() => {
      this.handleResize();
    });
    this.setBrushConfig(this.brushConfig);
  }

  private unsubscribeResolution: (() => void) | null = null;

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const preset = getResolutionPreset();
    const dpr = resolveEffectivePixelRatio(preset, this.isSoftwareGl);
    const shadowsEnabled = shouldEnableShadows(preset, this.isSoftwareGl);
    const shadowChanged = this.renderer.shadowMap.enabled !== shadowsEnabled;
    if (
      width === this.lastViewportW &&
      height === this.lastViewportH &&
      dpr === this.lastPixelRatio &&
      !shadowChanged
    ) {
      return;
    }
    this.lastViewportW = width;
    this.lastViewportH = height;
    this.lastPixelRatio = dpr;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (shadowChanged) {
      this.renderer.shadowMap.enabled = shadowsEnabled;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
    this.bloomPass?.resolution.set(width, height);
  }

  private updateKeyboardOrbit(dt: number): void {
    if (this.externalCameraDrive) {
      this.keysPressed.clear();
      return;
    }
    if (this.keysPressed.size === 0) return;
    const shiftHeld =
      this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight');
    const panSpeed = 0.85 * dt;
    const yawSpeed = 1.45 * dt;
    const tiltSpeed = 1.05 * dt;

    let panRight = 0;
    let panBack = 0;
    let dYaw = 0;
    let dTilt = 0;

    if (this.keysPressed.has('KeyQ')) dYaw += yawSpeed;
    if (this.keysPressed.has('KeyE')) dYaw -= yawSpeed;
    if (this.keysPressed.has('BracketLeft') || this.keysPressed.has('PageDown')) dTilt += tiltSpeed;
    if (this.keysPressed.has('BracketRight') || this.keysPressed.has('PageUp')) dTilt -= tiltSpeed;

    if (shiftHeld) {
      // Shift + Up/Down smoothly tilts camera down toward the horizon or up to orbital view
      if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) dTilt += tiltSpeed;
      if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) dTilt -= tiltSpeed;
      if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) dYaw += yawSpeed;
      if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) dYaw -= yawSpeed;
    } else {
      if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) panRight -= panSpeed;
      if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) panRight += panSpeed;
      if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) panBack -= panSpeed;
      if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) panBack += panSpeed;
    }

    if (panRight !== 0 || panBack !== 0) {
      this.nudgeCameraOrbit(panRight, panBack);
    }
    if (dYaw !== 0 || dTilt !== 0) {
      this.nudgeCameraTiltYaw(dYaw, dTilt);
    }
  }

  private updateShadowFrustum(): void {
    if (this.isSoftwareGl || !this.sunLight.castShadow) return;
    const cam = this.sunLight.shadow.camera;
    if (this.cameraMode === 'first-person') {
      // Lock high-resolution shadow box right around the walker's local terrain patch
      this._v4.copy(this.fpPosDir).multiplyScalar(this.fpSmoothGroundR);
      this.sunLight.target.position.copy(this._v4);
      this.sunLight.position.copy(this._v4).addScaledVector(this.sunDir, 240);
      const extent = 64;
      if (Math.abs(cam.right - extent) > 1) {
        cam.left = -extent;
        cam.right = extent;
        cam.top = extent;
        cam.bottom = -extent;
        cam.near = 40;
        cam.far = 420;
        cam.updateProjectionMatrix();
      }
      return;
    }

    const camDist = this.camera.position.length();
    const extent = clamp(Math.min(this.currentRadius * 1.28, camDist * 0.56), 65, this.currentRadius * 1.32);
    if (Math.abs(cam.right - extent) > 2) {
      cam.left = -extent;
      cam.right = extent;
      cam.top = extent;
      cam.bottom = -extent;
      cam.near = Math.max(40, 750 - this.currentRadius * 1.6);
      cam.far = 750 + this.currentRadius * 1.6;
      cam.updateProjectionMatrix();
    }
  }

  private renderFrame = (): void => {
    if (this.disposed || this.contextLost) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.cameraMode === 'first-person') {
      this.updateFirstPerson(dt);
    } else {
      this.updateKeyboardOrbit(dt);
      this.syncGlobeCameraPose(dt);
    }
    if (this.tickCallbacks.size > 0) {
      this.tickCallbacks.forEach((cb) => cb(dt, this.elapsed));
    }
    this.updateShadowFrustum();

    // Update time-of-day lighting, outer atmosphere, ocean wave chop, and weather (rain/snow/thunder)
    this.updateAtmosphereAndWeather(dt);
    this.updateTerrainSettle(dt);

    // Animate ocean, grass, bushes, wildflowers, pine wind, crows, intermittent tree mist & clouds
    this.oceanUniforms.uTime.value = this.elapsed;
    this.grassTimeUniform.value = this.elapsed;
    this.pineTimeUniform.value = this.elapsed;
    this.bushTimeUniform.value = this.elapsed;
    this.flowerTimeUniform.value = this.elapsed;
    this.updateSphereCrows(dt);
    this.updateTreeMist(dt);
    const tod = this.getWeatherState().timeOfDay;
    const duskFactor =
      tod === 'night' ? 1.0 : tod === 'dusk' ? 0.78 : tod === 'dawn' ? 0.45 : 0.08;
    this.livingWorld.update(dt, this.elapsed, duskFactor);
    this.flushDirtyPaths(dt);
    const cloudDrift =
      0.014 * (1 + (this.weatherConfig.rain ? 0.55 : 0) + (this.weatherConfig.thunder ? 0.45 : 0));
    this.cloudPivot.rotation.y += dt * cloudDrift;

    // Keep orbiting clouds cleanly clear of the active camera view so they frame the
    // horizon without ever drifting across the island or clipping the camera lens.
    if (this.cloudMeshes.length > 0) {
      this.cloudPivot.updateMatrixWorld(false);
      if (this.cameraMode === 'first-person') {
        for (let i = 0; i < this.cloudMeshes.length; i++) {
          this.cloudMeshes[i].visible = true;
        }
      } else {
        const isRtsOverhead = this.rtsMode;
        const camDir = this._v1.copy(this.camera.position).normalize();
        const focusDir = this._v2.set(0, 1, 0).applyQuaternion(this.globeQuat).normalize();
        const camForward = this._v3.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        const corridorDepth = Math.max(this.camDist * 1.2, 70);
        const corridorRadiusSq = 50 * 50;

        for (let i = 0; i < this.cloudMeshes.length; i++) {
          const cl = this.cloudMeshes[i];
          cl.getWorldPosition(this._v4);
          const distToCam = this._v4.distanceTo(this.camera.position);
          if (isRtsOverhead) {
            if (distToCam < 64) {
              cl.visible = false;
              continue;
            }
            const cloudDir = this._v5.copy(this._v4).normalize();
            if (cloudDir.dot(focusDir) > 0.72 || cloudDir.dot(camDir) > 0.78) {
              cl.visible = false;
              continue;
            }
            const toCloud = this._v6.copy(this._v4).sub(this.camera.position);
            const proj = toCloud.dot(camForward);
            if (
              proj > 0 &&
              proj < corridorDepth &&
              toCloud.lengthSq() - proj * proj < corridorRadiusSq
            ) {
              cl.visible = false;
              continue;
            }
            cl.visible = true;
          } else {
            cl.visible = distToCam > 34;
          }
        }
      }
    }

    for (let i = 0; i < this.bannerCloths.length; i++) {
      this.bannerCloths[i].rotation.x = 0.05 + Math.sin(this.elapsed * 3.2 + i * 1.7) * 0.08;
    }
    for (let i = 0; i < this.runeCrystals.length; i++) {
      const baseY = typeof this.runeCrystals[i].userData.baseY === 'number'
        ? (this.runeCrystals[i].userData.baseY as number)
        : 1.85;
      this.runeCrystals[i].rotation.y = this.elapsed * 0.9 + i;
      this.runeCrystals[i].position.y = baseY + Math.sin(this.elapsed * 2.2 + i) * 0.16;
    }

    // Cylindrically billboard & animate pixel-art Mystic Arcanist Shaman sprites upright on the globe
    if (this.shamanSprites.length > 0) {
      const frames =
        this.shamanSpriteTextures.length > 0
          ? this.shamanSpriteTextures
          : getMysticShamanFramesSync()?.textures ?? [];
      const frameTex =
        frames.length > 0 ? frames[Math.floor(this.elapsed * 6.0) % frames.length] : null;
      for (let i = 0; i < this.shamanSprites.length; i++) {
        const spr = this.shamanSprites[i];
        if (spr.parent) {
          this._v4.copy(this.camera.position);
          spr.parent.worldToLocal(this._v4);
          spr.rotation.y = Math.atan2(this._v4.x, this._v4.z);
        }
        if (frameTex) {
          const mat = spr.material as THREE.MeshBasicMaterial;
          if (mat.map !== frameTex) {
            mat.map = frameTex;
            mat.needsUpdate = true;
          }
        }
      }
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed || this.contextLost) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
            gl.deleteSync(sync);
            this.timeoutId = window.setTimeout(() => {
              this.rafId = requestAnimationFrame(this.renderFrame);
            }, 80);
          } else {
            this.timeoutId = window.setTimeout(poll, 16);
          }
        };
        this.timeoutId = window.setTimeout(poll, 16);
      } else {
        this.timeoutId = window.setTimeout(() => {
          this.rafId = requestAnimationFrame(this.renderFrame);
        }, 80);
      }
    } else {
      this.rafId = requestAnimationFrame(this.renderFrame);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    this.resizeObserver.disconnect();

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    el.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    el.removeEventListener('webglcontextrestored', this.onWebGLContextRestored);

    this.disposeLandmarkGroup();
    this.disposePlacedObjectsGroup();
    this.hutVisualFactory?.dispose();
    this.hutVisualFactory = null;
    this.wildmanPlacementAtlas?.dispose();
    this.knightPlacementAtlases.forEach((atlas) => atlas.dispose());
    this.generalPlacementAtlases.forEach((atlas) => atlas.dispose());
    this.knightPlacementAtlases.clear();
    this.generalPlacementAtlases.clear();
    this.wildmanPlacementAtlas = null;

    this.chunks.forEach((c) => c.geometry.dispose());
    this.terrainMat.dispose();
    this.oceanMesh.geometry.dispose();
    this.oceanMat.dispose();
    this.atmoMesh.geometry.dispose();
    (this.atmoMesh.material as THREE.Material).dispose();
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.weatherSystem.dispose();
    this.pineMesh.dispose();
    this.pineMesh.geometry.dispose();
    (this.pineMesh.material as THREE.Material).dispose();
    this.rockMesh.dispose();
    this.rockMesh.geometry.dispose();
    (this.rockMesh.material as THREE.Material).dispose();
    this.rockAoMesh.dispose();
    this.rockAoMesh.geometry.dispose();
    (this.rockAoMesh.material as THREE.Material).dispose();
    this.rockAoTex.dispose();
    this.grassMesh.dispose();
    this.grass2Mesh.dispose();
    this.grassMesh.geometry.dispose();
    this.grass2Mesh.geometry.dispose();
    (this.grassMesh.material as THREE.Material).dispose();
    this.bushMesh.dispose();
    this.bushMesh.geometry.dispose();
    (this.bushMesh.material as THREE.Material).dispose();
    this.flowerStemMesh.dispose();
    this.flowerBloomMesh.dispose();
    this.flowerStemMesh.geometry.dispose();
    this.flowerBloomMesh.geometry.dispose();
    (this.flowerStemMesh.material as THREE.Material).dispose();
    this.crowBodyMesh.dispose();
    this.crowLeftWingMesh.dispose();
    this.crowRightWingMesh.dispose();
    this.crowBodyMesh.geometry.dispose();
    this.crowLeftWingMesh.geometry.dispose();
    this.crowRightWingMesh.geometry.dispose();
    (this.crowBodyMesh.material as THREE.Material).dispose();
    this.treeMistMesh.dispose();
    this.treeMistMesh.geometry.dispose();
    this.treeMistMat.dispose();
    this.treeMistTex.dispose();
    this.livingWorld.dispose();
    this.wildmanMesh.dispose();
    this.wildmanMesh.geometry.dispose();
    (this.wildmanMesh.material as THREE.Material).dispose();
    this.brushRing.geometry.dispose();
    (this.brushRing.material as THREE.Material).dispose();
    this.rockTex.dispose();
    this.grassTex.dispose();
    this.noiseTex.dispose();
    this.octHeightTex.dispose();
    if (this.gridOverlayMesh) {
      this.gridOverlayMesh.geometry.dispose();
      (this.gridOverlayMesh.material as THREE.Material).dispose();
      this.planetRoot.remove(this.gridOverlayMesh);
      this.gridOverlayMesh = null;
    }
    this.unsubscribeResolution?.();
    this.unsubscribeResolution = null;
    this.tickCallbacks.clear();
    this.worldReloadCallbacks.clear();
    this.composer?.dispose();
    this.renderer.dispose();

    if (el.parentElement === this.container) {
      this.container.removeChild(el);
    }
  }
}
