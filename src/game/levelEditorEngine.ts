import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createRtsCameraController,
  EdgeScrollState,
  RtsCameraController,
} from './cameraController';
import {
  HUT_DOOR_SPACING_WORLD,
  HUT_FOOTPRINT_WORLD,
  TACTICAL_TILE_WORLD,
} from './constants';
import { createFireGiant3DModel } from './fireGiantModel';
import {
  createGeneralSpawnPointMesh,
  createLobbyHutVisualFactory,
} from './huts';
import {
  CELL_WORLD_SIZE_X,
  CELL_WORLD_SIZE_Z,
  cloneLevelEntities,
  cloneLevelHeightmap,
  createBlankOceanLevelHeightmap,
  createDefaultLevelHeightmap,
  createEmptyLevelEntities,
  GRID_SIZE,
  gridToWorld,
  LevelBuildingPlacement,
  LevelEntitiesData,
  LevelHeightmap,
  LevelHutPlacement,
  LevelPoint,
  LevelTreePlacement,
  parseLevelFile,
  saveFirstLevelOverride,
  serializeLevelDatBlob,
  serializeLevelPackageBlob,
  WORLD_HALF,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
  WORLD_NORTH_SHIFT,
} from './levelData';
import {
  createTerrainSystem,
  TerraformTool,
  TerrainSystem,
} from './terrain';
import {
  createHutThatchTexture,
  createHutWallTexture,
} from './textures';
import {
  disposeLevelBuildingModel,
  loadLevelBuildingModel,
} from './levelBuildingModelLoader';
import { LevelBuildingModelId } from './levelBuildingModels';

export type FlattenPreset = 'sample' | 'water' | 'lowland' | 'midland' | 'highland';
export type EditorMode = 'sculpt' | 'place' | 'select';
export type EditorPlaceItem =
  | 'team1_spawn'
  | 'team2_spawn'
  | 'team3_spawn'
  | 'team4_spawn'
  | 'team5_spawn'
  | 'team6_spawn'
  | 'team7_spawn'
  | 'team8_spawn'
  | 'team1_general'
  | 'team2_general'
  | 'team3_general'
  | 'team4_general'
  | 'team5_general'
  | 'team6_general'
  | 'team7_general'
  | 'team8_general'
  | 'knight'
  | 'wildman'
  | 'fire_giant_spawn'
  | 'tree'
  | 'hut'
  | 'building_model'
  | 'erase';

export interface EditorEntityCounts {
  hasTeam1Spawn: boolean;
  hasTeam2Spawn: boolean;
  hasTeam3Spawn: boolean;
  hasTeam4Spawn: boolean;
  hasTeam5Spawn: boolean;
  hasTeam6Spawn: boolean;
  hasTeam7Spawn: boolean;
  hasTeam8Spawn: boolean;
  hasTeam1General: boolean;
  hasTeam2General: boolean;
  hasTeam3General: boolean;
  hasTeam4General: boolean;
  hasTeam5General: boolean;
  hasTeam6General: boolean;
  hasTeam7General: boolean;
  hasTeam8General: boolean;
  knights: number;
  wildmen: number;
  fireGiantSpawns: number;
  trees: number;
  huts: number;
  levelBuildings: number;
}

export interface EditorStateSnapshot {
  mode: EditorMode;
  tool: TerraformTool;
  placeItem: EditorPlaceItem;
  buildingModel: LevelBuildingModelId;
  brushRadius: number;
  brushStrength: number;
  flattenPreset: FlattenPreset;
  flattenTargetWord: number;
  hoveredWord: number | null;
  hoveredZone: string | null;
  canUndo: boolean;
  canRedo: boolean;
  filename: string;
  entityCounts: EditorEntityCounts;
  hasLandSelection: boolean;
  selectionSizeText: string | null;
  hasLandClipboard: boolean;
  clipboardSizeText: string | null;
  pasteMode: boolean;
  copyIncludeObjects: boolean;
}

export interface LevelEditorCallbacks {
  onStateChange: (snapshot: EditorStateSnapshot) => void;
  onEdgeScrollChange: (state: EdgeScrollState) => void;
  onNotice: (message: string) => void;
  onContextLostChange: (lost: boolean) => void;
}

export interface LevelEditorHandle {
  setMode: (mode: EditorMode) => void;
  setTool: (tool: TerraformTool) => void;
  setPlaceItem: (item: EditorPlaceItem) => void;
  setBuildingModel: (model: LevelBuildingModelId) => void;
  setBrushRadius: (radius: number) => void;
  setBrushStrength: (strength: number) => void;
  setFlattenPreset: (preset: FlattenPreset) => void;
  clearPlacedEntities: () => void;
  copyLandSelection: () => void;
  deleteLandSelection: () => void;
  setPasteMode: (enabled: boolean) => void;
  rotateLandClipboard: () => void;
  flipLandClipboard: () => void;
  setCopyIncludeObjects: (include: boolean) => void;
  clearLandSelection: () => void;
  undo: () => void;
  redo: () => void;
  setGridVisible: (visible: boolean) => void;
  setEdgeScrollEnabled: (enabled: boolean) => void;
  resetToSixPlane: () => void;
  resetToBlankOcean: () => void;
  loadLevelDatFile: (file: File) => Promise<void>;
  saveAsFirstLevel: () => boolean;
  exportLevelFile: () => void;
  exportLevelDat: () => void;
  getPlayableLevelCopy: () => { level: LevelHeightmap; hasLand: boolean };
  focusCenter: () => void;
  dispose: () => void;
}

const FLATTEN_PRESET_WORDS: Record<Exclude<FlattenPreset, 'sample'>, number> = {
  water: 40,
  lowland: 240,
  midland: 380,
  highland: 540,
};

const TOOL_COLORS: Record<TerraformTool, number> = {
  raise: 0x6ef0ab,
  lower: 0xf27474,
  plane: 0xb58cff,
  flatten: 0xf6c959,
  smooth: 0x52d6ff,
};

const PLACE_COLORS: Record<EditorPlaceItem, number> = {
  team1_spawn: 0x52d6ff,
  team2_spawn: 0xff5e6c,
  team3_spawn: 0xffd23f,
  team4_spawn: 0x4ef289,
  team5_spawn: 0xff9d2e,
  team6_spawn: 0x2ee6b8,
  team7_spawn: 0xf0569c,
  team8_spawn: 0x6ee7ff,
  team1_general: 0xf6c959,
  team2_general: 0xff5a5a,
  team3_general: 0xffd23f,
  team4_general: 0x4ef289,
  team5_general: 0xffb443,
  team6_general: 0x3ef2c6,
  team7_general: 0xf46aa8,
  team8_general: 0x7ceaff,
  knight: 0x6ef0ab,
  wildman: 0xe69f5c,
  fire_giant_spawn: 0xff5a1a,
  tree: 0x58c468,
  hut: 0xf6c959,
  building_model: 0xe9b86c,
  erase: 0xf27474,
};

const TREE_SIZE_CYCLE: Array<'small' | 'medium' | 'large' | 'giant'> = [
  'small',
  'medium',
  'large',
  'giant',
];

const TREE_TIER_VISUAL: Record<
  'small' | 'medium' | 'large' | 'giant',
  { scale: number; color: number }
> = {
  small: { scale: 0.68, color: 0x448848 },
  medium: { scale: 0.92, color: 0x35703e },
  large: { scale: 1.18, color: 0x2b6138 },
  giant: { scale: 1.48, color: 0x225132 },
};

const MAX_UNDO_STEPS = 25;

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

/**
 * Loads a single crisp pixel-art sprite onto a bottom-aligned 64x64 CanvasTexture
 * so Level Editor previews match live gameplay sprites without loading full atlases.
 */
function createSingleSpriteTexture(url: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, 64, 64);
    const maxDim = Math.max(img.width, img.height, 1);
    const scale = Math.min(1, 60 / maxDim);
    const dw = Math.max(1, Math.round(img.width * scale));
    const dh = Math.max(1, Math.round(img.height * scale));
    const dx = Math.floor((64 - dw) / 2);
    const dy = 64 - dh - 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

function snapToTacticalGrid(value: number): number {
  return Math.round(value / TACTICAL_TILE_WORLD) * TACTICAL_TILE_WORLD;
}

const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _hitPoint = new THREE.Vector3();
const _waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface HistoryEntry {
  words: Uint16Array;
  isDefaultSixPlane: boolean;
  entities: LevelEntitiesData;
}

export function createLevelEditorEngine(
  container: HTMLElement,
  callbacks: LevelEditorCallbacks,
  initialLevel?: LevelHeightmap,
): LevelEditorHandle {
  const isSoftwareGl = detectSoftwareWebGL();

  // 1. Exact same Renderer, Lighting, Sky & Fog setup as the live RTS game
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const initDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(initDpr);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  renderer.setSize(width, height, false);

  const skyColor = new THREE.Color(0xa6cde0);
  renderer.setClearColor(skyColor, 1);

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.backgroundColor = '#a6cde0';

  const scene = new THREE.Scene();
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(0xa6cde0, 0.0016);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.55;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 1550);

  const hemiLight = new THREE.HemisphereLight(0xbbe0f7, 0x5c5240, 0.92);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
  sunLight.position.set(70, 96, 36);
  sunLight.target.position.set(0, 0, -WORLD_NORTH_SHIFT);
  scene.add(sunLight.target);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 380;
  sunLight.shadow.camera.left = -178;
  sunLight.shadow.camera.right = 178;
  sunLight.shadow.camera.top = 152;
  sunLight.shadow.camera.bottom = -152;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x8ec1e6, 0.48);
  rimLight.position.set(-28, 18, -26);
  scene.add(rimLight);

  // 2. Same TerrainSystem & RTS Camera Controller as live gameplay
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const startMap = initialLevel
    ? cloneLevelHeightmap(initialLevel)
    : createDefaultLevelHeightmap('Pressured Point');
  const terrain: TerrainSystem = createTerrainSystem(maxAniso, startMap);
  scene.add(terrain.group);

  const camController: RtsCameraController = createRtsCameraController({
    camera,
    domElement: canvas,
    initialX: 0,
    initialZ: 2,
    onEdgeScrollChange: callbacks.onEdgeScrollChange,
  });
  camController.focusOn(0, 2);

  // 3. Terrain-conforming 3D Brush Ring / Square Plane / Placement Footprint Cursor
  const RING_SEGMENTS = 64;
  const brushRingPositions = new Float32Array((RING_SEGMENTS + 1) * 3);
  const brushRingGeo = new THREE.BufferGeometry();
  brushRingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(brushRingPositions, 3),
  );
  const brushRingMat = new THREE.LineBasicMaterial({
    color: TOOL_COLORS.raise,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const brushRing = new THREE.Line(brushRingGeo, brushRingMat);
  brushRing.frustumCulled = false;
  brushRing.visible = false;
  scene.add(brushRing);

  const centerDotGeo = new THREE.CircleGeometry(0.35, 16);
  centerDotGeo.rotateX(-Math.PI / 2);
  const centerDotMat = new THREE.MeshBasicMaterial({
    color: TOOL_COLORS.raise,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const centerDot = new THREE.Mesh(centerDotGeo, centerDotMat);
  centerDot.visible = false;
  scene.add(centerDot);

  // 3b. Ground-conforming 3D Selection Box & Paste Footprint Overlays (Select/Copy/Paste Land)
  const RECT_SEGMENTS = 64;
  const selOutlineGeo = new THREE.BufferGeometry();
  selOutlineGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array((RECT_SEGMENTS + 1) * 3), 3),
  );
  const selOutlineMat = new THREE.LineBasicMaterial({
    color: 0xf6c959,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const selOutline = new THREE.Line(selOutlineGeo, selOutlineMat);
  selOutline.frustumCulled = false;
  selOutline.visible = false;
  scene.add(selOutline);

  const selFillGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  selFillGeo.rotateX(-Math.PI / 2);
  const selFillMat = new THREE.MeshBasicMaterial({
    color: 0xf6c959,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const selFillMesh = new THREE.Mesh(selFillGeo, selFillMat);
  selFillMesh.visible = false;
  scene.add(selFillMesh);

  const pasteOutlineGeo = new THREE.BufferGeometry();
  pasteOutlineGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array((RECT_SEGMENTS + 1) * 3), 3),
  );
  const pasteOutlineMat = new THREE.LineBasicMaterial({
    color: 0x52d6ff,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const pasteOutline = new THREE.Line(pasteOutlineGeo, pasteOutlineMat);
  pasteOutline.frustumCulled = false;
  pasteOutline.visible = false;
  scene.add(pasteOutline);

  const pasteFillGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  pasteFillGeo.rotateX(-Math.PI / 2);
  const pasteFillMat = new THREE.MeshBasicMaterial({
    color: 0x52d6ff,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pasteFillMesh = new THREE.Mesh(pasteFillGeo, pasteFillMat);
  pasteFillMesh.visible = false;
  scene.add(pasteFillMesh);

  // Subtle North-edge orientation bar on paste preview so Rotate/Flip direction is unmistakable
  const pasteNorthGeo = new THREE.BufferGeometry();
  pasteNorthGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(2 * 3), 3),
  );
  const pasteNorthMat = new THREE.LineBasicMaterial({
    color: 0x6ef0ab,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const pasteNorthLine = new THREE.Line(pasteNorthGeo, pasteNorthMat);
  pasteNorthLine.frustumCulled = false;
  pasteNorthLine.visible = false;
  scene.add(pasteNorthLine);

  // 4. Shared Assets for Placed Entity 3D Previews in the Editor
  const entitiesGroup = new THREE.Group();
  scene.add(entitiesGroup);

  const blueGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/blue_shaman_team1_portrait.png',
  );
  const redGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/red_wizard_portrait.png',
  );
  const sunlightGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/sunlight_wizard_portrait.png',
  );
  const greenGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/green_wizard_portrait.png',
  );
  const solarGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/solar_warlord_portrait.png?v=2',
  );
  const jadeGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/jade_oracle_portrait.png?v=2',
  );
  const dreadGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/iron_dreadlord_portrait.png?v=2',
  );
  const glacierGeneralTex = createSingleSpriteTexture(
    '/assets/aistudio/jotunn_portrait.png',
  );
  const knightTex = createSingleSpriteTexture(
    '/assets/aistudio/classic_knight_portrait.png',
  );
  const wildmanTex = createSingleSpriteTexture(
    '/assets/aistudio/92_eadaf206.png',
  );
  const fireGiantTex = new THREE.TextureLoader().load(
    '/assets/fire-giant-sprite.png',
  );
  fireGiantTex.colorSpace = THREE.SRGBColorSpace;
  const blueGeneralMat = new THREE.SpriteMaterial({
    map: blueGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const redGeneralMat = new THREE.SpriteMaterial({
    map: redGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const sunlightGeneralMat = new THREE.SpriteMaterial({
    map: sunlightGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const greenGeneralMat = new THREE.SpriteMaterial({
    map: greenGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const solarGeneralMat = new THREE.SpriteMaterial({
    map: solarGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const jadeGeneralMat = new THREE.SpriteMaterial({
    map: jadeGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const dreadGeneralMat = new THREE.SpriteMaterial({
    map: dreadGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const glacierGeneralMat = new THREE.SpriteMaterial({
    map: glacierGeneralTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const knightMat = new THREE.SpriteMaterial({
    map: knightTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const wildmanMat = new THREE.SpriteMaterial({
    map: wildmanTex,
    transparent: true,
    alphaTest: 0.12,
    depthWrite: true,
  });
  const fireGiantMat = new THREE.SpriteMaterial({
    map: fireGiantTex,
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
  });

  const treeTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x5f402b,
    roughness: 0.9,
  });
  const hutThatchTex = createHutThatchTexture(maxAniso);
  const hutWallTex = createHutWallTexture(maxAniso);

  const hutRoofMat = new THREE.MeshStandardMaterial({
    map: hutThatchTex,
    roughness: 0.92,
  });
  const hutWallMat = new THREE.MeshStandardMaterial({
    map: hutWallTex,
    roughness: 0.88,
  });
  const hutBlueMat = new THREE.MeshStandardMaterial({
    color: 0x26659e,
    roughness: 0.68,
  });
  const hutStoneMat = new THREE.MeshStandardMaterial({
    color: 0x7d7466,
    roughness: 0.92,
  });
  const hutTimberMat = new THREE.MeshStandardMaterial({
    color: 0x6b4b2e,
    roughness: 0.86,
  });
  const hutGoldMat = new THREE.MeshStandardMaterial({
    color: 0xdca744,
    roughness: 0.45,
    metalness: 0.45,
  });
  const t1HaloMat = new THREE.MeshBasicMaterial({
    color: 0xf6c959,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t2HaloMat = new THREE.MeshBasicMaterial({
    color: 0xff5a66,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t3HaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd23f,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t4HaloMat = new THREE.MeshBasicMaterial({
    color: 0x4ef289,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t5HaloMat = new THREE.MeshBasicMaterial({
    color: 0xff9d2e,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t6HaloMat = new THREE.MeshBasicMaterial({
    color: 0x2ee6b8,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t7HaloMat = new THREE.MeshBasicMaterial({
    color: 0xf0569c,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const t8HaloMat = new THREE.MeshBasicMaterial({
    color: 0x6ee7ff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const knightHaloMat = new THREE.MeshBasicMaterial({
    color: 0x6ef0ab,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wildmanHaloMat = new THREE.MeshBasicMaterial({
    color: 0xe69f5c,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fireGiantHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff5a1a,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const sharedEditorMaterials = new Set<THREE.Material>([
    blueGeneralMat,
    redGeneralMat,
    sunlightGeneralMat,
    greenGeneralMat,
    solarGeneralMat,
    jadeGeneralMat,
    dreadGeneralMat,
    glacierGeneralMat,
    knightMat,
    wildmanMat,
    fireGiantMat,
    treeTrunkMat,
    hutRoofMat,
    hutWallMat,
    hutBlueMat,
    hutStoneMat,
    hutTimberMat,
    hutGoldMat,
    t1HaloMat,
    t2HaloMat,
    t3HaloMat,
    t4HaloMat,
    t5HaloMat,
    t6HaloMat,
    t7HaloMat,
    t8HaloMat,
    knightHaloMat,
    wildmanHaloMat,
    fireGiantHaloMat,
  ]);

  const hasSharedFactoryMaterials = (obj: THREE.Object3D): boolean => {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (curr.userData?.usesSharedFactoryMaterials) return true;
      curr = curr.parent;
    }
    return false;
  };

  const disposeObjectTree = (root: THREE.Object3D) => {
    const geos = new Set<THREE.BufferGeometry>();
    const matsToDispose = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geos.add(obj.geometry);
        if (!hasSharedFactoryMaterials(obj)) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!sharedEditorMaterials.has(m)) {
              matsToDispose.add(m);
            }
          }
        }
      }
    });
    geos.forEach((g) => g.dispose());
    matsToDispose.forEach((m) => {
      if (m instanceof THREE.MeshStandardMaterial && m.map) {
        m.map.dispose();
      }
      if (m instanceof THREE.MeshPhongMaterial && m.map) {
        m.map.dispose();
      }
      m.dispose();
    });
  };

  const buildUnitPreview = (
    mat: THREE.SpriteMaterial,
    haloMat: THREE.MeshBasicMaterial,
    spriteSize: number,
    ringInner: number,
    ringOuter: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    const sprite = new THREE.Sprite(mat);
    sprite.center.set(0.5, 0.05);
    sprite.scale.set(spriteSize, spriteSize, 1);
    sprite.position.y = 0.04;
    sprite.renderOrder = 4;
    g.add(sprite);

    const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, haloMat);
    ring.position.y = 0.08;
    g.add(ring);
    return g;
  };

  const buildTreePreview = (
    sizeTier: 'small' | 'medium' | 'large' | 'giant',
    rotY: number,
  ): THREE.Group => {
    const spec = TREE_TIER_VISUAL[sizeTier];
    const g = new THREE.Group();
    g.rotation.y = rotY;
    g.scale.setScalar(spec.scale);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.24, 1.38, 7),
      treeTrunkMat,
    );
    trunk.position.y = 0.69;
    trunk.castShadow = true;
    g.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: 0.85,
      flatShading: true,
    });
    const tiers = [
      { r: 1.04, h: 1.24, y: 1.48 },
      { r: 0.82, h: 1.12, y: 2.18 },
      { r: 0.56, h: 0.96, y: 2.82 },
    ];
    for (const t of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), foliageMat);
      cone.position.y = t.y;
      cone.castShadow = true;
      g.add(cone);
    }
    return g;
  };

  const editorHutFactory = createLobbyHutVisualFactory(4);

  const buildHutPreview = (): THREE.Group => {
    const g = editorHutFactory.createHutVisual(1, 1).group;
    g.userData.usesSharedFactoryMaterials = true;
    return g;
  };

  const buildBuildingModelPreview = (
    placement: LevelBuildingPlacement,
  ): THREE.Group => {
    const group = new THREE.Group();
    group.rotation.y = placement.rotY;
    void loadLevelBuildingModel(placement.modelId)
      .then((model) => {
        if (!group.parent) {
          disposeLevelBuildingModel(model);
          return;
        }
        group.add(model);
      })
      .catch((error: unknown) => {
        console.error(
          `Unable to load uploaded building model "${placement.modelId}".`,
          error,
        );
        if (group.parent) {
          callbacks.onNotice(
            `Could not load building model ${placement.modelId}. Check the 3DS asset file.`,
          );
        }
      });
    return group;
  };

  // 5. Editor Tool & Entity State + Undo/Redo History
  let mode: EditorMode = 'sculpt';
  let tool: TerraformTool = 'raise';
  let placeItem: EditorPlaceItem = 'team1_spawn';
  let buildingModel: LevelBuildingModelId = 'hut1_blue';
  let brushRadius = 6.5;
  let brushStrength = 0.65;
  let flattenPreset: FlattenPreset = 'sample';
  let flattenTargetWord = 240;
  let hoveredWord: number | null = null;
  let hoveredZone: string | null = null;
  let pointerWorld: THREE.Vector3 | null = null;
  let sculpting = false;
  let sculptButton: 0 | 2 | null = null;
  let activeStrokeTool: TerraformTool | null = null;
  let strokeModified = false;

  let entities: LevelEntitiesData = startMap.entities
    ? cloneLevelEntities(startMap.entities)
    : createEmptyLevelEntities();

  const entityVisualNodes: Array<{ x: number; z: number; obj: THREE.Object3D }> = [];

  const getGroundY = (x: number, z: number): number => {
    const s = terrain.sampleHeight(x, z);
    return s ? s.y : terrain.getLevelMap().waterY;
  };

  const rebuildEntityVisuals = () => {
    while (entitiesGroup.children.length > 0) {
      const child = entitiesGroup.children[0];
      entitiesGroup.remove(child);
      disposeObjectTree(child);
    }
    entityVisualNodes.length = 0;

    const addNode = (x: number, z: number, obj: THREE.Object3D) => {
      obj.position.set(x, getGroundY(x, z), z);
      entitiesGroup.add(obj);
      entityVisualNodes.push({ x, z, obj });
    };

    if (entities.team1Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team1');
      addNode(entities.team1Spawn.x, entities.team1Spawn.z, g);
    }
    if (entities.team2Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team2');
      addNode(entities.team2Spawn.x, entities.team2Spawn.z, g);
    }
    if (entities.team3Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team3');
      addNode(entities.team3Spawn.x, entities.team3Spawn.z, g);
    }
    if (entities.team4Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team4');
      addNode(entities.team4Spawn.x, entities.team4Spawn.z, g);
    }
    if (entities.team5Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team5');
      addNode(entities.team5Spawn.x, entities.team5Spawn.z, g);
    }
    if (entities.team6Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team6');
      addNode(entities.team6Spawn.x, entities.team6Spawn.z, g);
    }
    if (entities.team7Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team7');
      addNode(entities.team7Spawn.x, entities.team7Spawn.z, g);
    }
    if (entities.team8Spawn) {
      const { group: g } = createGeneralSpawnPointMesh('team8');
      addNode(entities.team8Spawn.x, entities.team8Spawn.z, g);
    }
    if (entities.team1General) {
      const g = buildUnitPreview(blueGeneralMat, t1HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team1General.x, entities.team1General.z, g);
    }
    if (entities.team2General) {
      const g = buildUnitPreview(redGeneralMat, t2HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team2General.x, entities.team2General.z, g);
    }
    if (entities.team3General) {
      const g = buildUnitPreview(sunlightGeneralMat, t3HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team3General.x, entities.team3General.z, g);
    }
    if (entities.team4General) {
      const g = buildUnitPreview(greenGeneralMat, t4HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team4General.x, entities.team4General.z, g);
    }
    if (entities.team5General) {
      const g = buildUnitPreview(solarGeneralMat, t5HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team5General.x, entities.team5General.z, g);
    }
    if (entities.team6General) {
      const g = buildUnitPreview(jadeGeneralMat, t6HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team6General.x, entities.team6General.z, g);
    }
    if (entities.team7General) {
      const g = buildUnitPreview(dreadGeneralMat, t7HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team7General.x, entities.team7General.z, g);
    }
    if (entities.team8General) {
      const g = buildUnitPreview(glacierGeneralMat, t8HaloMat, 2.65, 0.72, 0.94);
      addNode(entities.team8General.x, entities.team8General.z, g);
    }
    for (const k of entities.knights) {
      const g = buildUnitPreview(knightMat, knightHaloMat, 2.1, 0.45, 0.62);
      addNode(k.x, k.z, g);
    }
    for (const w of entities.wildmen ?? []) {
      const g = buildUnitPreview(wildmanMat, wildmanHaloMat, 2.05, 0.45, 0.62);
      addNode(w.x, w.z, g);
    }
    for (const fg of entities.fireGiantSpawns ?? []) {
      const g = new THREE.Group();
      const ringGeo = new THREE.RingGeometry(2.25, 3.15, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, fireGiantHaloMat);
      ring.position.y = 0.08;
      g.add(ring);
      const fgModel = createFireGiant3DModel(0.95);
      g.add(fgModel.root);
      addNode(fg.x, fg.z, g);
    }
    for (const t of entities.trees) {
      const g = buildTreePreview(t.sizeTier, t.rotY);
      addNode(t.x, t.z, g);
    }
    for (const h of entities.huts) {
      const g = buildHutPreview();
      addNode(h.x, h.z, g);
    }
    for (const building of entities.levelBuildings ?? []) {
      const g = buildBuildingModelPreview(building);
      addNode(building.x, building.z, g);
    }
  };

  const syncEntityHeights = () => {
    for (const node of entityVisualNodes) {
      node.obj.position.y = getGroundY(node.x, node.z);
    }
  };

  rebuildEntityVisuals();

  const undoStack: HistoryEntry[] = [];
  const redoStack: HistoryEntry[] = [];

  const captureHistoryEntry = (): HistoryEntry => {
    const map = terrain.getLevelMap();
    return {
      words: new Uint16Array(map.words),
      isDefaultSixPlane: map.isDefaultSixPlane,
      entities: cloneLevelEntities(entities),
    };
  };

  const pushUndoSnapshot = (entry: HistoryEntry) => {
    undoStack.push(entry);
    if (undoStack.length > MAX_UNDO_STEPS) {
      undoStack.shift();
    }
    redoStack.length = 0;
  };

  let pendingStrokeEntry: HistoryEntry | null = null;

  // Land Select / Copy / Paste Clipboard State
  interface GridRect {
    minGx: number;
    maxGx: number;
    minGz: number;
    maxGz: number;
  }
  interface LandClipboard {
    cols: number;
    rows: number;
    words: Uint16Array;
    trees: Array<Omit<LevelTreePlacement, 'x' | 'z'> & { dx: number; dz: number }>;
    huts: Array<Omit<LevelHutPlacement, 'x' | 'z'> & { dx: number; dz: number }>;
    levelBuildings: Array<
      Omit<LevelBuildingPlacement, 'x' | 'z'> & { dx: number; dz: number }
    >;
    knights: Array<{ dx: number; dz: number }>;
    wildmen: Array<{ dx: number; dz: number }>;
    fireGiantSpawns: Array<{ dx: number; dz: number }>;
    /** Tracks which edge is the original "North" edge after rotations/flips for visual indicator */
    northSide: 0 | 1 | 2 | 3; // 0=N, 1=E, 2=S, 3=W
  }

  let landSelection: GridRect | null = null;
  let landClipboard: LandClipboard | null = null;
  let selectingLand = false;
  let selAnchorGrid: { gx: number; gz: number } | null = null;
  let pasteMode = false;
  let copyIncludeObjects = true;

  const worldToGridClamped = (wx: number, wz: number) => ({
    gx: Math.max(
      0,
      Math.min(GRID_SIZE - 1, Math.round((wx + WORLD_HALF) / CELL_WORLD_SIZE_X)),
    ),
    gz: Math.max(
      0,
      Math.min(GRID_SIZE - 1, Math.round((wz - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z)),
    ),
  });

  const formatRectWorldSize = (cols: number, rows: number): string => {
    const wUnits = Math.round((cols - 1) * CELL_WORLD_SIZE_X);
    const dUnits = Math.round((rows - 1) * CELL_WORLD_SIZE_Z);
    return `${wUnits}×${dUnits}`;
  };

  const updateGroundRectOverlay = (
    rect: GridRect | null,
    outlineGeo: THREE.BufferGeometry,
    outlineObj: THREE.Line,
    fillMesh: THREE.Mesh,
    show: boolean,
  ) => {
    if (!show || !rect) {
      outlineObj.visible = false;
      fillMesh.visible = false;
      return;
    }
    const pMin = gridToWorld(rect.minGx, rect.minGz);
    const pMax = gridToWorld(rect.maxGx, rect.maxGz);
    const waterY = terrain.getLevelMap().waterY;
    const posAttr = outlineGeo.attributes.position as THREE.BufferAttribute;
    const segsPerSide = RECT_SEGMENTS / 4;
    let maxY = waterY;

    for (let i = 0; i <= RECT_SEGMENTS; i++) {
      const edge = Math.min(3, Math.floor(i / segsPerSide));
      const t = (i - edge * segsPerSide) / segsPerSide;
      let rx = pMin.x;
      let rz = pMin.z;
      if (edge === 0) {
        rx = pMin.x + (pMax.x - pMin.x) * t;
        rz = pMin.z;
      } else if (edge === 1) {
        rx = pMax.x;
        rz = pMin.z + (pMax.z - pMin.z) * t;
      } else if (edge === 2) {
        rx = pMax.x - (pMax.x - pMin.x) * t;
        rz = pMax.z;
      } else {
        rx = pMin.x;
        rz = pMax.z - (pMax.z - pMin.z) * t;
      }
      const s = terrain.sampleHeight(rx, rz);
      const ry = Math.max(waterY + 0.08, (s ? s.y : waterY) + 0.18);
      if (ry > maxY) maxY = ry;
      posAttr.setXYZ(i, rx, ry, rz);
    }
    posAttr.needsUpdate = true;
    outlineObj.visible = true;

    const spanX = Math.max(0.5, pMax.x - pMin.x);
    const spanZ = Math.max(0.5, pMax.z - pMin.z);
    fillMesh.scale.set(spanX, 1, spanZ);
    fillMesh.position.set(
      (pMin.x + pMax.x) * 0.5,
      maxY + 0.04,
      (pMin.z + pMax.z) * 0.5,
    );
    fillMesh.visible = true;
  };

  const getPasteTargetRectAt = (wx: number, wz: number): GridRect | null => {
    if (!landClipboard) return null;
    const center = worldToGridClamped(wx, wz);
    const minGx = Math.max(
      0,
      Math.min(
        GRID_SIZE - landClipboard.cols,
        center.gx - Math.floor(landClipboard.cols / 2),
      ),
    );
    const minGz = Math.max(
      0,
      Math.min(
        GRID_SIZE - landClipboard.rows,
        center.gz - Math.floor(landClipboard.rows / 2),
      ),
    );
    return {
      minGx,
      maxGx: minGx + landClipboard.cols - 1,
      minGz,
      maxGz: minGz + landClipboard.rows - 1,
    };
  };

  const updateSelectionVisuals = () => {
    const showSel = mode === 'select' && landSelection !== null;
    updateGroundRectOverlay(
      landSelection,
      selOutlineGeo,
      selOutline,
      selFillMesh,
      showSel,
    );

    const showPaste =
      mode === 'select' && pasteMode && landClipboard !== null && pointerWorld !== null;
    const pasteRect =
      showPaste && pointerWorld
        ? getPasteTargetRectAt(pointerWorld.x, pointerWorld.z)
        : null;
    updateGroundRectOverlay(
      pasteRect,
      pasteOutlineGeo,
      pasteOutline,
      pasteFillMesh,
      showPaste,
    );

    if (showPaste && pasteRect && landClipboard) {
      const pMin = gridToWorld(pasteRect.minGx, pasteRect.minGz);
      const pMax = gridToWorld(pasteRect.maxGx, pasteRect.maxGz);
      const waterY = terrain.getLevelMap().waterY;
      const nPos = pasteNorthGeo.attributes.position as THREE.BufferAttribute;
      let ax = pMin.x,
        az = pMin.z,
        bx = pMax.x,
        bz = pMin.z;
      if (landClipboard.northSide === 1) {
        ax = pMax.x;
        az = pMin.z;
        bx = pMax.x;
        bz = pMax.z;
      } else if (landClipboard.northSide === 2) {
        ax = pMin.x;
        az = pMax.z;
        bx = pMax.x;
        bz = pMax.z;
      } else if (landClipboard.northSide === 3) {
        ax = pMin.x;
        az = pMin.z;
        bx = pMin.x;
        bz = pMax.z;
      }
      const sa = terrain.sampleHeight(ax, az);
      const sb = terrain.sampleHeight(bx, bz);
      const ya = Math.max(waterY + 0.14, (sa ? sa.y : waterY) + 0.28);
      const yb = Math.max(waterY + 0.14, (sb ? sb.y : waterY) + 0.28);
      nPos.setXYZ(0, ax, ya, az);
      nPos.setXYZ(1, bx, yb, bz);
      nPos.needsUpdate = true;
      pasteNorthLine.visible = true;
    } else {
      pasteNorthLine.visible = false;
    }
  };

  const getEntityCounts = (): EditorEntityCounts => ({
    hasTeam1Spawn: entities.team1Spawn !== null,
    hasTeam2Spawn: entities.team2Spawn !== null,
    hasTeam3Spawn: Boolean(entities.team3Spawn),
    hasTeam4Spawn: Boolean(entities.team4Spawn),
    hasTeam5Spawn: Boolean(entities.team5Spawn),
    hasTeam6Spawn: Boolean(entities.team6Spawn),
    hasTeam7Spawn: Boolean(entities.team7Spawn),
    hasTeam8Spawn: Boolean(entities.team8Spawn),
    hasTeam1General: entities.team1General !== null,
    hasTeam2General: entities.team2General !== null,
    hasTeam3General: Boolean(entities.team3General),
    hasTeam4General: Boolean(entities.team4General),
    hasTeam5General: Boolean(entities.team5General),
    hasTeam6General: Boolean(entities.team6General),
    hasTeam7General: Boolean(entities.team7General),
    hasTeam8General: Boolean(entities.team8General),
    knights: entities.knights.length,
    wildmen: (entities.wildmen ?? []).length,
    fireGiantSpawns: (entities.fireGiantSpawns ?? []).length,
    trees: entities.trees.length,
    huts: entities.huts.length,
    levelBuildings: (entities.levelBuildings ?? []).length,
  });

  const emitState = () => {
    callbacks.onStateChange({
      mode,
      tool,
      placeItem,
      buildingModel,
      brushRadius,
      brushStrength,
      flattenPreset,
      flattenTargetWord,
      hoveredWord,
      hoveredZone,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      filename: terrain.getLevelMap().filename,
      entityCounts: getEntityCounts(),
      hasLandSelection: landSelection !== null,
      selectionSizeText: landSelection
        ? formatRectWorldSize(
            landSelection.maxGx - landSelection.minGx + 1,
            landSelection.maxGz - landSelection.minGz + 1,
          )
        : null,
      hasLandClipboard: landClipboard !== null,
      clipboardSizeText: landClipboard
        ? formatRectWorldSize(landClipboard.cols, landClipboard.rows)
        : null,
      pasteMode,
      copyIncludeObjects,
    });
  };

  const syncBrushColor = () => {
    const hex =
      mode === 'select'
        ? pasteMode
          ? 0x52d6ff
          : 0xf6c959
        : mode === 'place'
          ? PLACE_COLORS[placeItem]
          : TOOL_COLORS[activeStrokeTool ?? tool];
    brushRingMat.color.setHex(hex);
    centerDotMat.color.setHex(hex);
  };

  const updateBrushVisual = () => {
    updateSelectionVisuals();
    if (!pointerWorld || mode === 'select') {
      brushRing.visible = false;
      centerDot.visible = Boolean(pointerWorld && mode === 'select' && !pasteMode);
      if (pointerWorld && mode === 'select' && !pasteMode) {
        const waterY = terrain.getLevelMap().waterY;
        const cs = terrain.sampleHeight(pointerWorld.x, pointerWorld.z);
        const cy = Math.max(waterY + 0.08, (cs ? cs.y : waterY) + 0.16);
        centerDot.position.set(pointerWorld.x, cy, pointerWorld.z);
      }
      return;
    }

    const posAttr = brushRingGeo.attributes.position as THREE.BufferAttribute;
    const waterY = terrain.getLevelMap().waterY;

    const isSquare =
      (mode === 'sculpt' && (activeStrokeTool ?? tool) === 'plane') ||
      (mode === 'place' && placeItem === 'hut');

    let cx = pointerWorld.x;
    let cz = pointerWorld.z;
    let halfSpan = brushRadius;

    if (mode === 'place') {
      if (placeItem === 'hut') {
        cx = snapToTacticalGrid(cx);
        cz = snapToTacticalGrid(cz);
        halfSpan = HUT_FOOTPRINT_WORLD * 0.5;
      } else if (
        placeItem === 'team1_spawn' ||
        placeItem === 'team2_spawn' ||
        placeItem === 'team3_spawn' ||
        placeItem === 'team4_spawn' ||
        placeItem === 'team5_spawn' ||
        placeItem === 'team6_spawn' ||
        placeItem === 'team7_spawn' ||
        placeItem === 'team8_spawn'
      ) {
        halfSpan = 2.6;
      } else if (placeItem === 'erase') {
        halfSpan = 3.0;
      } else if (placeItem === 'building_model') {
        halfSpan = 3.0;
      } else {
        halfSpan = 1.15;
      }
    }

    if (isSquare) {
      const segsPerSide = RING_SEGMENTS / 4;
      for (let i = 0; i <= RING_SEGMENTS; i++) {
        const edge = Math.min(3, Math.floor(i / segsPerSide));
        const t = (i - edge * segsPerSide) / segsPerSide;
        let ox = 0;
        let oz = 0;
        if (edge === 0) {
          ox = -halfSpan + 2 * halfSpan * t;
          oz = -halfSpan;
        } else if (edge === 1) {
          ox = halfSpan;
          oz = -halfSpan + 2 * halfSpan * t;
        } else if (edge === 2) {
          ox = halfSpan - 2 * halfSpan * t;
          oz = halfSpan;
        } else {
          ox = -halfSpan;
          oz = halfSpan - 2 * halfSpan * t;
        }
        const rx = THREE.MathUtils.clamp(
          cx + ox,
          -WORLD_HALF + 0.5,
          WORLD_HALF - 0.5,
        );
        const rz = THREE.MathUtils.clamp(
          cz + oz,
          WORLD_MIN_Z + 0.5,
          WORLD_MAX_Z - 0.5,
        );
        const s = terrain.sampleHeight(rx, rz);
        const ry = Math.max(waterY + 0.06, (s ? s.y : waterY) + 0.14);
        posAttr.setXYZ(i, rx, ry, rz);
      }
    } else {
      for (let i = 0; i <= RING_SEGMENTS; i++) {
        const angle = (i / RING_SEGMENTS) * Math.PI * 2;
        const rx = THREE.MathUtils.clamp(
          cx + Math.cos(angle) * halfSpan,
          -WORLD_HALF + 0.5,
          WORLD_HALF - 0.5,
        );
        const rz = THREE.MathUtils.clamp(
          cz + Math.sin(angle) * halfSpan,
          WORLD_MIN_Z + 0.5,
          WORLD_MAX_Z - 0.5,
        );
        const s = terrain.sampleHeight(rx, rz);
        const ry = Math.max(waterY + 0.06, (s ? s.y : waterY) + 0.14);
        posAttr.setXYZ(i, rx, ry, rz);
      }
    }
    posAttr.needsUpdate = true;
    brushRing.visible = true;

    const centerSample = terrain.sampleHeight(cx, cz);
    const cy = Math.max(
      waterY + 0.08,
      (centerSample ? centerSample.y : waterY) + 0.16,
    );
    centerDot.position.set(cx, cy, cz);
    centerDot.visible = true;
  };

  const raycastTerraformPoint = (clientX: number, clientY: number): boolean => {
    const rect = canvas.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, camera);

    const groundHit = terrain.raycastGround(_raycaster.ray, _hitPoint);
    if (groundHit) {
      if (!pointerWorld) pointerWorld = new THREE.Vector3();
      pointerWorld.copy(_hitPoint);
      hoveredWord = groundHit.word;
      hoveredZone = groundHit.zoneLabel;
      updateBrushVisual();
      return true;
    }

    // Fallback: intersect water plane so users can raise new islands directly out of open ocean
    _waterPlane.constant = -terrain.getLevelMap().waterY;
    if (_raycaster.ray.intersectPlane(_waterPlane, _hitPoint)) {
      if (
        Math.abs(_hitPoint.x) <= WORLD_HALF - 1 &&
        _hitPoint.z >= WORLD_MIN_Z + 1 &&
        _hitPoint.z <= WORLD_MAX_Z - 1
      ) {
        if (!pointerWorld) pointerWorld = new THREE.Vector3();
        pointerWorld.copy(_hitPoint);
        const s = terrain.sampleHeight(_hitPoint.x, _hitPoint.z);
        hoveredWord = s ? s.word : 20;
        hoveredZone = s ? s.zoneLabel : 'Coastal Sea';
        updateBrushVisual();
        return true;
      }
    }

    pointerWorld = null;
    hoveredWord = null;
    hoveredZone = null;
    updateBrushVisual();
    return false;
  };

  const eraseNearestEntityAt = (wx: number, wz: number, maxDist: number): boolean => {
    type Candidate = {
      dist: number;
      label: string;
      remove: () => void;
    };
    let best: Candidate | null = null;
    const consider = (x: number, z: number, label: string, remove: () => void) => {
      const d = Math.hypot(x - wx, z - wz);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { dist: d, label, remove };
      }
    };

    if (entities.team1Spawn) {
      consider(
        entities.team1Spawn.x,
        entities.team1Spawn.z,
        'Black Wizard Spawn Point',
        () => {
          entities.team1Spawn = null;
        },
      );
    }
    if (entities.team2Spawn) {
      consider(
        entities.team2Spawn.x,
        entities.team2Spawn.z,
        'Team 2 General Spawn Point',
        () => {
          entities.team2Spawn = null;
        },
      );
    }
    if (entities.team3Spawn) {
      consider(
        entities.team3Spawn.x,
        entities.team3Spawn.z,
        'Team 3 General Spawn Area',
        () => {
          entities.team3Spawn = null;
        },
      );
    }
    if (entities.team4Spawn) {
      consider(
        entities.team4Spawn.x,
        entities.team4Spawn.z,
        'Team 4 General Spawn Area',
        () => {
          entities.team4Spawn = null;
        },
      );
    }
    if (entities.team5Spawn) {
      consider(
        entities.team5Spawn.x,
        entities.team5Spawn.z,
        'Team 5 Solar Warlord Spawn Area',
        () => {
          entities.team5Spawn = null;
        },
      );
    }
    if (entities.team6Spawn) {
      consider(
        entities.team6Spawn.x,
        entities.team6Spawn.z,
        'Team 6 Jade Oracle Spawn Area',
        () => {
          entities.team6Spawn = null;
        },
      );
    }
    if (entities.team7Spawn) {
      consider(
        entities.team7Spawn.x,
        entities.team7Spawn.z,
        'Team 7 Iron Dreadlord Spawn Area',
        () => {
          entities.team7Spawn = null;
        },
      );
    }
    if (entities.team8Spawn) {
      consider(
        entities.team8Spawn.x,
        entities.team8Spawn.z,
        'Team 8 Jotunn God of Ice & Snow Spawn Area',
        () => {
          entities.team8Spawn = null;
        },
      );
    }
    if (entities.team1General) {
      consider(
        entities.team1General.x,
        entities.team1General.z,
        'Black Wizard',
        () => {
          entities.team1General = null;
        },
      );
    }
    if (entities.team2General) {
      consider(
        entities.team2General.x,
        entities.team2General.z,
        'Team 2 Red Wizard',
        () => {
          entities.team2General = null;
        },
      );
    }
    if (entities.team3General) {
      consider(
        entities.team3General.x,
        entities.team3General.z,
        'Sunlight Wizard',
        () => {
          entities.team3General = null;
        },
      );
    }
    if (entities.team4General) {
      consider(
        entities.team4General.x,
        entities.team4General.z,
        'Green Wizard',
        () => {
          entities.team4General = null;
        },
      );
    }
    if (entities.team5General) {
      consider(
        entities.team5General.x,
        entities.team5General.z,
        'Solar Warlord',
        () => {
          entities.team5General = null;
        },
      );
    }
    if (entities.team6General) {
      consider(
        entities.team6General.x,
        entities.team6General.z,
        'Jade Oracle',
        () => {
          entities.team6General = null;
        },
      );
    }
    if (entities.team7General) {
      consider(
        entities.team7General.x,
        entities.team7General.z,
        'Iron Dreadlord',
        () => {
          entities.team7General = null;
        },
      );
    }
    if (entities.team8General) {
      consider(
        entities.team8General.x,
        entities.team8General.z,
        'Jotunn God of Ice & Snow',
        () => {
          entities.team8General = null;
        },
      );
    }
    entities.knights.forEach((k, idx) => {
      consider(k.x, k.z, 'Knight', () => {
        entities.knights.splice(idx, 1);
      });
    });
    (entities.wildmen ?? []).forEach((w, idx) => {
      consider(w.x, w.z, 'Wildman', () => {
        entities.wildmen?.splice(idx, 1);
      });
    });
    (entities.fireGiantSpawns ?? []).forEach((fg, idx) => {
      consider(fg.x, fg.z, 'Fire Giant Spawn', () => {
        entities.fireGiantSpawns?.splice(idx, 1);
      });
    });
    entities.trees.forEach((t, idx) => {
      consider(t.x, t.z, 'Tree', () => {
        entities.trees.splice(idx, 1);
      });
    });
    entities.huts.forEach((h, idx) => {
      consider(h.x, h.z, 'Hut', () => {
        entities.huts.splice(idx, 1);
      });
    });
    (entities.levelBuildings ?? []).forEach((building, idx) => {
      consider(building.x, building.z, '3D Building', () => {
        entities.levelBuildings?.splice(idx, 1);
      });
    });

    if (!best) return false;
    pushUndoSnapshot(captureHistoryEntry());
    (best as Candidate).remove();
    rebuildEntityVisuals();
    callbacks.onNotice(`Removed ${(best as Candidate).label}.`);
    emitState();
    return true;
  };

  const placeSelectedEntityAt = (wx: number, wz: number) => {
    if (placeItem === 'erase') {
      if (!eraseNearestEntityAt(wx, wz, 3.2)) {
        callbacks.onNotice('No placed object close to cursor to erase.');
      }
      return;
    }

    let px = placeItem === 'hut' ? snapToTacticalGrid(wx) : wx;
    let pz = placeItem === 'hut' ? snapToTacticalGrid(wz) : wz;
    const isSpawnPlacement = /^team[1-8]_(spawn|general)$/.test(placeItem);

    const sample = isSpawnPlacement ? null : terrain.sampleHeight(px, pz);
    if (!isSpawnPlacement && (!sample || !sample.walkable)) {
      callbacks.onNotice('Place objects on dry walkable land above the water.');
      return;
    }

    if (placeItem === 'hut' && sample) {
      const map = terrain.getLevelMap();
      const minCenterWord = map.seaLevelWord + 36;
      const minEdgeWord = map.seaLevelWord + 26;
      let validFootprint =
        sample.word >= minCenterWord && sample.normal.y >= 0.86;
      if (validFootprint) {
        const rx = 3.25;
        const rz = 3.1;
        const checks: Array<[number, number]> = [
          [-rx, -rz],
          [0, -rz],
          [rx, -rz],
          [-rx, 0],
          [rx, 0],
          [-rx, rz],
          [0, rz],
          [rx, rz],
          [0, rz + 0.55],
        ];
        for (const [ox, oz] of checks) {
          const edge = terrain.sampleHeight(px + ox, pz + oz);
          if (
            !edge ||
            !edge.walkable ||
            edge.word < minEdgeWord ||
            edge.normal.y < 0.85 ||
            Math.abs(edge.y - sample.y) > 0.36
          ) {
            validFootprint = false;
            break;
          }
        }
      }
      if (!validFootprint) {
        callbacks.onNotice(
          'Huts require flat dry land well back from water edges and cliffs.',
        );
        return;
      }

      for (const h of entities.huts) {
        if (
          Math.abs(h.x - px) < HUT_DOOR_SPACING_WORLD - 0.1 &&
          Math.abs(h.z - pz) < HUT_DOOR_SPACING_WORLD - 0.1
        ) {
          callbacks.onNotice('Another Hut is already placed on that footprint.');
          return;
        }
      }
    }

    pushUndoSnapshot(captureHistoryEntry());

    if (isSpawnPlacement) {
      // General Spawn Points / Reincarnation Sites carry their own land.
      const safe = terrain.ensureWalkableLandAt(px, pz);
      px = safe.x;
      pz = safe.z;
      terrain.commitTerraformChanges();
      rebuildEntityVisuals();
    }

    if (placeItem === 'team1_spawn') {
      entities.team1Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Black General Spawn Point.');
    } else if (placeItem === 'team2_spawn') {
      entities.team2Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Crimson General Spawn Point.');
    } else if (placeItem === 'team3_spawn') {
      entities.team3Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Sunlight General Spawn Point.');
    } else if (placeItem === 'team4_spawn') {
      entities.team4Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Green General Spawn Point.');
    } else if (placeItem === 'team5_spawn') {
      entities.team5Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Solar General Spawn Point (Solar Warlord).');
    } else if (placeItem === 'team6_spawn') {
      entities.team6Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Jade General Spawn Point (Jade Oracle).');
    } else if (placeItem === 'team7_spawn') {
      entities.team7Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Dreadlord General Spawn Point (Iron Dreadlord).');
    } else if (placeItem === 'team8_spawn') {
      entities.team8Spawn = { x: px, z: pz };
      callbacks.onNotice('Placed Jotunn General Spawn Point (Jotunn God of Ice & Snow).');
    } else if (placeItem === 'team1_general') {
      entities.team1General = { x: px, z: pz };
      callbacks.onNotice('Placed Black Wizard.');
    } else if (placeItem === 'team2_general') {
      entities.team2General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 2 Red Wizard.');
    } else if (placeItem === 'team3_general') {
      entities.team3General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 3 Sunlight Wizard.');
    } else if (placeItem === 'team4_general') {
      entities.team4General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 4 Green Wizard.');
    } else if (placeItem === 'team5_general') {
      entities.team5General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 5 Solar Warlord.');
    } else if (placeItem === 'team6_general') {
      entities.team6General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 6 Jade Oracle.');
    } else if (placeItem === 'team7_general') {
      entities.team7General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 7 Iron Dreadlord.');
    } else if (placeItem === 'team8_general') {
      entities.team8General = { x: px, z: pz };
      callbacks.onNotice('Placed Team 8 Jotunn God of Ice & Snow.');
    } else if (placeItem === 'knight') {
      entities.knights.push({ x: px, z: pz });
      callbacks.onNotice(`Placed Brave / Knight (${entities.knights.length} total).`);
    } else if (placeItem === 'wildman') {
      if (!entities.wildmen) entities.wildmen = [];
      entities.wildmen.push({ x: px, z: pz });
      callbacks.onNotice(`Placed Wildman (${entities.wildmen.length} total).`);
    } else if (placeItem === 'fire_giant_spawn') {
      if (!entities.fireGiantSpawns) entities.fireGiantSpawns = [];
      entities.fireGiantSpawns.push({ x: px, z: pz });
      callbacks.onNotice(
        `Placed Fire Giant Spawn (${entities.fireGiantSpawns.length} total).`,
      );
    } else if (placeItem === 'tree') {
      const sizeTier =
        TREE_SIZE_CYCLE[entities.trees.length % TREE_SIZE_CYCLE.length];
      const rotY = (entities.trees.length * 1.37) % (Math.PI * 2);
      entities.trees.push({ x: px, z: pz, sizeTier, rotY });
      callbacks.onNotice(`Placed ${sizeTier} Tree (${entities.trees.length} total).`);
    } else if (placeItem === 'hut') {
      entities.huts.push({ x: px, z: pz, stage: 1 });
      callbacks.onNotice(`Placed Team 1 Hut (${entities.huts.length} total).`);
    } else if (placeItem === 'building_model') {
      if (!entities.levelBuildings) entities.levelBuildings = [];
      entities.levelBuildings.push({
        x: px,
        z: pz,
        modelId: buildingModel,
        rotY: 0,
      });
      callbacks.onNotice(`Placed ${buildingModel.replace(/_/g, ' ')}.`);
    }

    rebuildEntityVisuals();
    emitState();
  };

  const applyActiveBrush = (dt: number) => {
    if (!pointerWorld) return;
    const effectiveTargetWord =
      flattenPreset === 'sample'
        ? flattenTargetWord
        : FLATTEN_PRESET_WORDS[flattenPreset];

    const changed = terrain.applyTerraformBrush({
      worldX: pointerWorld.x,
      worldZ: pointerWorld.z,
      radius: brushRadius,
      strength: brushStrength,
      tool: activeStrokeTool ?? tool,
      targetWord: effectiveTargetWord,
      dt,
    });
    if (changed) {
      strokeModified = true;
      const s = terrain.sampleHeight(pointerWorld.x, pointerWorld.z);
      hoveredWord = s ? s.word : hoveredWord;
      hoveredZone = s ? s.zoneLabel : hoveredZone;
      syncEntityHeights();
      updateBrushVisual();
    }
  };

  // Pre-warm shaders and render first daylight frame before mounting canvas (zero loading blackness)
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  camController.update(0);
  renderer.render(scene, camera);
  container.appendChild(canvas);
  emitState();

  const copyLandSelection = () => {
    if (!landSelection) {
      callbacks.onNotice('Drag across land first to select an area to copy.');
      return;
    }
    const { minGx, maxGx, minGz, maxGz } = landSelection;
    const cols = maxGx - minGx + 1;
    const rows = maxGz - minGz + 1;
    const srcWords = terrain.getLevelMap().words;
    const copiedWords = new Uint16Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      const srcRowOff = (minGz + r) * GRID_SIZE + minGx;
      for (let c = 0; c < cols; c++) {
        copiedWords[r * cols + c] = srcWords[srcRowOff + c];
      }
    }

    const pMin = gridToWorld(minGx, minGz);
    const pMax = gridToWorld(maxGx, maxGz);
    const cx = (pMin.x + pMax.x) * 0.5;
    const cz = (pMin.z + pMax.z) * 0.5;
    const inRect = (pt: LevelPoint) =>
      pt.x >= pMin.x && pt.x <= pMax.x && pt.z >= pMin.z && pt.z <= pMax.z;

    const copiedTrees = entities.trees
      .filter(inRect)
      .map((t) => ({
        dx: t.x - cx,
        dz: t.z - cz,
        sizeTier: t.sizeTier,
        rotY: t.rotY,
      }));
    const copiedHuts = entities.huts
      .filter(inRect)
      .map((h) => ({
        dx: h.x - cx,
        dz: h.z - cz,
        stage: h.stage,
      }));
    const copiedKnights = entities.knights
      .filter(inRect)
      .map((k) => ({ dx: k.x - cx, dz: k.z - cz }));
    const copiedWildmen = (entities.wildmen ?? [])
      .filter(inRect)
      .map((w) => ({ dx: w.x - cx, dz: w.z - cz }));
    const copiedFireGiantSpawns = (entities.fireGiantSpawns ?? [])
      .filter(inRect)
      .map((fg) => ({ dx: fg.x - cx, dz: fg.z - cz }));

    landClipboard = {
      cols,
      rows,
      words: copiedWords,
      trees: copiedTrees,
      huts: copiedHuts,
      levelBuildings: (entities.levelBuildings ?? [])
        .filter(inRect)
        .map((building) => ({
          dx: building.x - cx,
          dz: building.z - cz,
          modelId: building.modelId,
          rotY: building.rotY,
        })),
      knights: copiedKnights,
      wildmen: copiedWildmen,
      fireGiantSpawns: copiedFireGiantSpawns,
      northSide: 0,
    };
    pasteMode = true;
    syncBrushColor();
    updateBrushVisual();
    const objCount =
      copiedTrees.length +
      copiedHuts.length +
      (entities.levelBuildings ?? []).filter(inRect).length +
      copiedKnights.length +
      copiedWildmen.length +
      copiedFireGiantSpawns.length;
    callbacks.onNotice(
      `Copied ${formatRectWorldSize(cols, rows)} land${
        copyIncludeObjects && objCount > 0 ? ` + ${objCount} objects` : ''
      }. Left-click anywhere to paste!`,
    );
    emitState();
  };

  const deleteLandSelection = () => {
    if (!landSelection) {
      callbacks.onNotice('Drag across land first to select an area to delete.');
      return;
    }
    const { minGx, maxGx, minGz, maxGz } = landSelection;
    const cols = maxGx - minGx + 1;
    const rows = maxGz - minGz + 1;

    pushUndoSnapshot(captureHistoryEntry());
    const map = terrain.getLevelMap();
    const nextWords = new Uint16Array(map.words);
    const oceanWord = FLATTEN_PRESET_WORDS.water;

    for (let gz = minGz; gz <= maxGz; gz++) {
      const rowOff = gz * GRID_SIZE;
      for (let gx = minGx; gx <= maxGx; gx++) {
        nextWords[rowOff + gx] = oceanWord;
      }
    }

    const pMin = gridToWorld(minGx, minGz);
    const pMax = gridToWorld(maxGx, maxGz);
    const inRect = (pt: LevelPoint) =>
      pt.x >= pMin.x && pt.x <= pMax.x && pt.z >= pMin.z && pt.z <= pMax.z;

    let removedObjects = 0;
    if (entities.team1Spawn && inRect(entities.team1Spawn)) {
      entities.team1Spawn = null;
      removedObjects++;
    }
    if (entities.team2Spawn && inRect(entities.team2Spawn)) {
      entities.team2Spawn = null;
      removedObjects++;
    }
    if (entities.team3Spawn && inRect(entities.team3Spawn)) {
      entities.team3Spawn = null;
      removedObjects++;
    }
    if (entities.team4Spawn && inRect(entities.team4Spawn)) {
      entities.team4Spawn = null;
      removedObjects++;
    }
    if (entities.team5Spawn && inRect(entities.team5Spawn)) {
      entities.team5Spawn = null;
      removedObjects++;
    }
    if (entities.team6Spawn && inRect(entities.team6Spawn)) {
      entities.team6Spawn = null;
      removedObjects++;
    }
    if (entities.team7Spawn && inRect(entities.team7Spawn)) {
      entities.team7Spawn = null;
      removedObjects++;
    }
    if (entities.team8Spawn && inRect(entities.team8Spawn)) {
      entities.team8Spawn = null;
      removedObjects++;
    }
    if (entities.team1General && inRect(entities.team1General)) {
      entities.team1General = null;
      removedObjects++;
    }
    if (entities.team2General && inRect(entities.team2General)) {
      entities.team2General = null;
      removedObjects++;
    }
    if (entities.team3General && inRect(entities.team3General)) {
      entities.team3General = null;
      removedObjects++;
    }
    if (entities.team4General && inRect(entities.team4General)) {
      entities.team4General = null;
      removedObjects++;
    }
    if (entities.team5General && inRect(entities.team5General)) {
      entities.team5General = null;
      removedObjects++;
    }
    if (entities.team6General && inRect(entities.team6General)) {
      entities.team6General = null;
      removedObjects++;
    }
    if (entities.team7General && inRect(entities.team7General)) {
      entities.team7General = null;
      removedObjects++;
    }
    if (entities.team8General && inRect(entities.team8General)) {
      entities.team8General = null;
      removedObjects++;
    }
    const prevKnights = entities.knights.length;
    entities.knights = entities.knights.filter((k) => !inRect(k));
    removedObjects += prevKnights - entities.knights.length;

    const prevWildmen = (entities.wildmen ?? []).length;
    entities.wildmen = (entities.wildmen ?? []).filter((w) => !inRect(w));
    removedObjects += prevWildmen - entities.wildmen.length;

    const prevFireGiants = (entities.fireGiantSpawns ?? []).length;
    entities.fireGiantSpawns = (entities.fireGiantSpawns ?? []).filter(
      (fg) => !inRect(fg),
    );
    removedObjects += prevFireGiants - entities.fireGiantSpawns.length;

    const prevTrees = entities.trees.length;
    entities.trees = entities.trees.filter((t) => !inRect(t));
    removedObjects += prevTrees - entities.trees.length;

    const prevHuts = entities.huts.length;
    entities.huts = entities.huts.filter((h) => !inRect(h));
    removedObjects += prevHuts - entities.huts.length;

    const prevBuildings = (entities.levelBuildings ?? []).length;
    entities.levelBuildings = (entities.levelBuildings ?? []).filter(
      (building) => !inRect(building),
    );
    removedObjects += prevBuildings - entities.levelBuildings.length;

    terrain.setHeightmapWords(nextWords, false);
    terrain.commitTerraformChanges();
    landSelection = null;
    rebuildEntityVisuals();
    updateBrushVisual();

    callbacks.onNotice(
      `Deleted ${formatRectWorldSize(cols, rows)} land${
        removedObjects > 0 ? ` & ${removedObjects} objects` : ''
      } (Ctrl+Z to undo).`,
    );
    emitState();
  };

  const rotateLandClipboard = () => {
    if (!landClipboard) return;
    const { cols, rows, words } = landClipboard;
    const nextCols = rows;
    const nextRows = cols;
    const nextWords = new Uint16Array(nextCols * nextRows);
    for (let r = 0; r < nextRows; r++) {
      for (let c = 0; c < nextCols; c++) {
        // 90° clockwise rotation: (oldR = rows - 1 - c, oldC = r)
        nextWords[r * nextCols + c] = words[(rows - 1 - c) * cols + r];
      }
    }
    landClipboard = {
      cols: nextCols,
      rows: nextRows,
      words: nextWords,
      trees: landClipboard.trees.map((t) => ({
        ...t,
        dx: -t.dz,
        dz: t.dx,
        rotY: (t.rotY + Math.PI * 0.5) % (Math.PI * 2),
      })),
      huts: landClipboard.huts.map((h) => ({
        ...h,
        dx: -h.dz,
        dz: h.dx,
      })),
      levelBuildings: landClipboard.levelBuildings.map((building) => ({
        ...building,
        dx: -building.dz,
        dz: building.dx,
        rotY: (building.rotY + Math.PI * 0.5) % (Math.PI * 2),
      })),
      knights: landClipboard.knights.map((k) => ({
        dx: -k.dz,
        dz: k.dx,
      })),
      wildmen: landClipboard.wildmen.map((w) => ({
        dx: -w.dz,
        dz: w.dx,
      })),
      fireGiantSpawns: landClipboard.fireGiantSpawns.map((fg) => ({
        dx: -fg.dz,
        dz: fg.dx,
      })),
      northSide: ((landClipboard.northSide + 1) % 4) as 0 | 1 | 2 | 3,
    };
    updateBrushVisual();
    callbacks.onNotice('Rotated copied land 90° clockwise.');
    emitState();
  };

  const flipLandClipboard = () => {
    if (!landClipboard) return;
    const { cols, rows, words } = landClipboard;
    const nextWords = new Uint16Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      const srcRow = rows - 1 - r;
      for (let c = 0; c < cols; c++) {
        nextWords[r * cols + c] = words[srcRow * cols + c];
      }
    }
    const flippedNorth: Record<0 | 1 | 2 | 3, 0 | 1 | 2 | 3> = {
      0: 2,
      2: 0,
      1: 1,
      3: 3,
    };
    landClipboard = {
      cols,
      rows,
      words: nextWords,
      trees: landClipboard.trees.map((t) => ({ ...t, dz: -t.dz })),
      huts: landClipboard.huts.map((h) => ({ ...h, dz: -h.dz })),
      levelBuildings: landClipboard.levelBuildings.map((building) => ({
        ...building,
        dz: -building.dz,
        rotY: -building.rotY,
      })),
      knights: landClipboard.knights.map((k) => ({ ...k, dz: -k.dz })),
      wildmen: landClipboard.wildmen.map((w) => ({ ...w, dz: -w.dz })),
      fireGiantSpawns: landClipboard.fireGiantSpawns.map((fg) => ({
        ...fg,
        dz: -fg.dz,
      })),
      northSide: flippedNorth[landClipboard.northSide],
    };
    updateBrushVisual();
    callbacks.onNotice('Mirrored copied land North ↔ South.');
    emitState();
  };

  const pasteClipboardAt = (wx: number, wz: number) => {
    if (!landClipboard) return;
    const dstRect = getPasteTargetRectAt(wx, wz);
    if (!dstRect) return;

    pushUndoSnapshot(captureHistoryEntry());
    const map = terrain.getLevelMap();
    const nextWords = new Uint16Array(map.words);
    const { cols, rows, words } = landClipboard;
    for (let r = 0; r < rows; r++) {
      const dstRowOff = (dstRect.minGz + r) * GRID_SIZE + dstRect.minGx;
      for (let c = 0; c < cols; c++) {
        nextWords[dstRowOff + c] = words[r * cols + c];
      }
    }
    terrain.setHeightmapWords(nextWords, false);
    terrain.commitTerraformChanges();

    if (copyIncludeObjects) {
      const pMin = gridToWorld(dstRect.minGx, dstRect.minGz);
      const pMax = gridToWorld(dstRect.maxGx, dstRect.maxGz);
      const cx = (pMin.x + pMax.x) * 0.5;
      const cz = (pMin.z + pMax.z) * 0.5;

      for (const t of landClipboard.trees) {
        const tx = THREE.MathUtils.clamp(cx + t.dx, -WORLD_HALF + 1, WORLD_HALF - 1);
        const tz = THREE.MathUtils.clamp(cz + t.dz, WORLD_MIN_Z + 1, WORLD_MAX_Z - 1);
        const s = terrain.sampleHeight(tx, tz);
        if (s && s.walkable) {
          entities.trees.push({ x: tx, z: tz, sizeTier: t.sizeTier, rotY: t.rotY });
        }
      }
      for (const h of landClipboard.huts) {
        const hx = snapToTacticalGrid(
          THREE.MathUtils.clamp(cx + h.dx, -WORLD_HALF + 2, WORLD_HALF - 2),
        );
        const hz = snapToTacticalGrid(
          THREE.MathUtils.clamp(cz + h.dz, WORLD_MIN_Z + 2, WORLD_MAX_Z - 2),
        );
        const s = terrain.sampleHeight(hx, hz);
        const overlaps = entities.huts.some(
          (eh) =>
            Math.abs(eh.x - hx) < HUT_FOOTPRINT_WORLD * 0.75 &&
            Math.abs(eh.z - hz) < HUT_FOOTPRINT_WORLD * 0.75,
        );
        if (s && s.walkable && !overlaps) {
          entities.huts.push({ x: hx, z: hz, stage: h.stage });
        }
      }
      for (const building of landClipboard.levelBuildings) {
        const bx = THREE.MathUtils.clamp(
          cx + building.dx,
          -WORLD_HALF + 2,
          WORLD_HALF - 2,
        );
        const bz = THREE.MathUtils.clamp(
          cz + building.dz,
          WORLD_MIN_Z + 2,
          WORLD_MAX_Z - 2,
        );
        const s = terrain.sampleHeight(bx, bz);
        if (s && s.walkable) {
          if (!entities.levelBuildings) entities.levelBuildings = [];
          entities.levelBuildings.push({
            x: bx,
            z: bz,
            modelId: building.modelId,
            rotY: building.rotY,
          });
        }
      }
      for (const k of landClipboard.knights) {
        const kx = THREE.MathUtils.clamp(cx + k.dx, -WORLD_HALF + 1, WORLD_HALF - 1);
        const kz = THREE.MathUtils.clamp(cz + k.dz, WORLD_MIN_Z + 1, WORLD_MAX_Z - 1);
        const s = terrain.sampleHeight(kx, kz);
        if (s && s.walkable) {
          entities.knights.push({ x: kx, z: kz });
        }
      }
      for (const w of landClipboard.wildmen) {
        const wpx = THREE.MathUtils.clamp(cx + w.dx, -WORLD_HALF + 1, WORLD_HALF - 1);
        const wpz = THREE.MathUtils.clamp(cz + w.dz, WORLD_MIN_Z + 1, WORLD_MAX_Z - 1);
        const s = terrain.sampleHeight(wpx, wpz);
        if (s && s.walkable) {
          if (!entities.wildmen) entities.wildmen = [];
          entities.wildmen.push({ x: wpx, z: wpz });
        }
      }
      for (const fg of landClipboard.fireGiantSpawns) {
        const fx = THREE.MathUtils.clamp(cx + fg.dx, -WORLD_HALF + 1, WORLD_HALF - 1);
        const fz = THREE.MathUtils.clamp(cz + fg.dz, WORLD_MIN_Z + 1, WORLD_MAX_Z - 1);
        const s = terrain.sampleHeight(fx, fz);
        if (s && s.walkable) {
          if (!entities.fireGiantSpawns) entities.fireGiantSpawns = [];
          entities.fireGiantSpawns.push({ x: fx, z: fz });
        }
      }
      rebuildEntityVisuals();
    } else {
      syncEntityHeights();
    }

    updateBrushVisual();
    callbacks.onNotice(`Pasted ${formatRectWorldSize(cols, rows)} land.`);
    emitState();
  };

  // 6. Input Handlers
  const onPointerMove = (e: PointerEvent) => {
    raycastTerraformPoint(e.clientX, e.clientY);
    if (mode === 'select' && selectingLand && selAnchorGrid && pointerWorld) {
      const cur = worldToGridClamped(pointerWorld.x, pointerWorld.z);
      landSelection = {
        minGx: Math.min(selAnchorGrid.gx, cur.gx),
        maxGx: Math.max(selAnchorGrid.gx, cur.gx),
        minGz: Math.min(selAnchorGrid.gz, cur.gz),
        maxGz: Math.max(selAnchorGrid.gz, cur.gz),
      };
      updateBrushVisual();
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button === 2) {
      if (mode === 'select') {
        if (pasteMode) {
          pasteMode = false;
          syncBrushColor();
          updateBrushVisual();
          callbacks.onNotice('Exited Paste mode — drag to select land.');
          emitState();
        } else if (landSelection) {
          landSelection = null;
          updateBrushVisual();
          emitState();
        }
        return;
      }
      if (!raycastTerraformPoint(e.clientX, e.clientY) || !pointerWorld) return;
      if (mode === 'place') {
        eraseNearestEntityAt(pointerWorld.x, pointerWorld.z, 3.2);
        return;
      }
      if (e.altKey && hoveredWord !== null) {
        // Alt + Right-click samples height for Plane / Flatten tools
        flattenTargetWord = hoveredWord;
        flattenPreset = 'sample';
        callbacks.onNotice(
          `Sampled elevation ${hoveredWord} for Plane / Flatten tools.`,
        );
        emitState();
        return;
      }
      if (sculpting) {
        finishStroke();
      }
      pendingStrokeEntry = captureHistoryEntry();
      strokeModified = false;
      sculpting = true;
      sculptButton = 2;
      activeStrokeTool = 'lower';
      syncBrushColor();
      updateBrushVisual();
      applyActiveBrush(0.032);
      emitState();
      return;
    }
    if (e.button !== 0) return;

    if (!raycastTerraformPoint(e.clientX, e.clientY) || !pointerWorld) return;

    if (mode === 'select') {
      if (pasteMode && landClipboard) {
        pasteClipboardAt(pointerWorld.x, pointerWorld.z);
        return;
      }
      const g = worldToGridClamped(pointerWorld.x, pointerWorld.z);
      selAnchorGrid = g;
      selectingLand = true;
      landSelection = {
        minGx: g.gx,
        maxGx: g.gx,
        minGz: g.gz,
        maxGz: g.gz,
      };
      updateBrushVisual();
      emitState();
      return;
    }

    if (mode === 'place') {
      placeSelectedEntityAt(pointerWorld.x, pointerWorld.z);
      return;
    }

    if (sculpting) {
      finishStroke();
    }

    if (
      (tool === 'flatten' || tool === 'plane') &&
      flattenPreset === 'sample' &&
      hoveredWord !== null
    ) {
      flattenTargetWord = hoveredWord;
    }

    pendingStrokeEntry = captureHistoryEntry();
    strokeModified = false;
    sculpting = true;
    sculptButton = 0;
    activeStrokeTool = tool;
    syncBrushColor();
    applyActiveBrush(0.032);
    emitState();
  };

  const finishStroke = () => {
    if (selectingLand) {
      selectingLand = false;
      selAnchorGrid = null;
      if (landSelection) {
        const cols = landSelection.maxGx - landSelection.minGx + 1;
        const rows = landSelection.maxGz - landSelection.minGz + 1;
        if (cols < 2 || rows < 2) {
          landSelection = null;
        } else {
          callbacks.onNotice(
            `Selected ${formatRectWorldSize(cols, rows)} land — Ctrl+C to copy or Del to delete.`,
          );
        }
      }
      updateBrushVisual();
      emitState();
    }
    if (!sculpting) return;
    sculpting = false;
    sculptButton = null;
    activeStrokeTool = null;
    if (strokeModified && pendingStrokeEntry) {
      pushUndoSnapshot(pendingStrokeEntry);
      terrain.commitTerraformChanges();
    }
    pendingStrokeEntry = null;
    strokeModified = false;
    syncBrushColor();
    updateBrushVisual();
    emitState();
  };

  const onWindowPointerUp = (e: PointerEvent) => {
    if (
      (sculpting && (sculptButton === null || sculptButton === e.button)) ||
      (selectingLand && e.button === 0)
    ) {
      finishStroke();
    }
  };

  const onPointerLeave = () => {
    if (!sculpting && !selectingLand) {
      pointerWorld = null;
      hoveredWord = null;
      hoveredZone = null;
      updateBrushVisual();
    }
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  const doUndo = () => {
    const prev = undoStack.pop();
    if (!prev) return;
    redoStack.push(captureHistoryEntry());
    terrain.setHeightmapWords(prev.words, prev.isDefaultSixPlane);
    entities = cloneLevelEntities(prev.entities);
    rebuildEntityVisuals();
    updateBrushVisual();
    emitState();
  };

  const doRedo = () => {
    const next = redoStack.pop();
    if (!next) return;
    undoStack.push(captureHistoryEntry());
    terrain.setHeightmapWords(next.words, next.isDefaultSixPlane);
    entities = cloneLevelEntities(next.entities);
    rebuildEntityVisuals();
    updateBrushVisual();
    emitState();
  };

  const selectSculptTool = (nextTool: TerraformTool) => {
    mode = 'sculpt';
    pasteMode = false;
    tool = nextTool;
    if (nextTool === 'plane' && flattenPreset === 'sample' && flattenTargetWord <= 120) {
      flattenPreset = 'lowland';
      flattenTargetWord = FLATTEN_PRESET_WORDS.lowland;
    }
    syncBrushColor();
    updateBrushVisual();
    emitState();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const keyLower = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && keyLower === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && keyLower === 'y') {
      e.preventDefault();
      doRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && keyLower === 'c') {
      if (mode === 'select' && landSelection) {
        e.preventDefault();
        copyLandSelection();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && keyLower === 'v') {
      if (landClipboard) {
        e.preventDefault();
        mode = 'select';
        pasteMode = true;
        syncBrushColor();
        updateBrushVisual();
        callbacks.onNotice('Paste mode active — left-click anywhere to stamp land.');
        emitState();
      }
      return;
    }
    if (mode === 'select' && landSelection && (e.key === 'Delete' || e.key === 'Backspace')) {
      const target = e.target as HTMLElement | null;
      if (
        !target ||
        (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA')
      ) {
        e.preventDefault();
        deleteLandSelection();
        return;
      }
    }
    if (mode === 'select' && pasteMode && landClipboard) {
      if (keyLower === 'r') {
        e.preventDefault();
        rotateLandClipboard();
        return;
      }
      if (keyLower === 'f') {
        e.preventDefault();
        flipLandClipboard();
        return;
      }
    }
    if (e.key === '1') {
      selectSculptTool('raise');
    } else if (e.key === '2') {
      selectSculptTool('lower');
    } else if (e.key === '3') {
      selectSculptTool('plane');
    } else if (e.key === '4') {
      selectSculptTool('flatten');
    } else if (e.key === '5') {
      selectSculptTool('smooth');
    } else if (e.key === '[') {
      brushRadius = Math.max(2, +(brushRadius - 1).toFixed(1));
      updateBrushVisual();
      emitState();
    } else if (e.key === ']') {
      brushRadius = Math.min(18, +(brushRadius + 1).toFixed(1));
      updateBrushVisual();
      emitState();
    } else if (e.code === 'Space') {
      e.preventDefault();
      camController.focusOn(0, 2);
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
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('blur', finishStroke);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);

  // 7. Animation Loop (same software WebGL fenceSync pacing as live game)
  const clock = new THREE.Clock();
  let disposed = false;
  let frameId = 0;
  let hudTimer = 0;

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

    const delta = clock.getDelta();
    const elapsed = clock.getElapsedTime();

    camController.update(delta);
    if (sculpting && mode === 'sculpt') {
      applyActiveBrush(delta);
    }
    terrain.update(elapsed);
    renderer.render(scene, camera);

    hudTimer += delta;
    if (hudTimer >= 0.1) {
      hudTimer = 0;
      emitState();
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setMode: (nextMode) => {
      mode = nextMode;
      if (nextMode !== 'select') {
        pasteMode = false;
      }
      finishStroke();
      syncBrushColor();
      updateBrushVisual();
      emitState();
    },
    setTool: (nextTool) => {
      selectSculptTool(nextTool);
    },
    setPlaceItem: (nextItem) => {
      mode = 'place';
      pasteMode = false;
      placeItem = nextItem;
      finishStroke();
      syncBrushColor();
      updateBrushVisual();
      emitState();
    },
    setBuildingModel: (nextModel) => {
      buildingModel = nextModel;
      emitState();
    },
    setBrushRadius: (radius) => {
      brushRadius = THREE.MathUtils.clamp(radius, 2, 18);
      updateBrushVisual();
      emitState();
    },
    setBrushStrength: (strength) => {
      brushStrength = THREE.MathUtils.clamp(strength, 0.15, 1.0);
      emitState();
    },
    setFlattenPreset: (preset) => {
      flattenPreset = preset;
      if (preset !== 'sample') {
        flattenTargetWord = FLATTEN_PRESET_WORDS[preset];
      }
      emitState();
    },
    clearPlacedEntities: () => {
      pushUndoSnapshot(captureHistoryEntry());
      entities = createEmptyLevelEntities();
      rebuildEntityVisuals();
      callbacks.onNotice(
        'Cleared all placed spawns, units, trees, huts, and 3D buildings.',
      );
      emitState();
    },
    copyLandSelection: () => {
      copyLandSelection();
    },
    deleteLandSelection: () => {
      deleteLandSelection();
    },
    setPasteMode: (enabled) => {
      if (enabled && !landClipboard) {
        callbacks.onNotice('Copy a land selection first before pasting.');
        return;
      }
      mode = 'select';
      pasteMode = enabled;
      syncBrushColor();
      updateBrushVisual();
      emitState();
    },
    rotateLandClipboard: () => {
      rotateLandClipboard();
    },
    flipLandClipboard: () => {
      flipLandClipboard();
    },
    setCopyIncludeObjects: (include) => {
      copyIncludeObjects = include;
      emitState();
    },
    clearLandSelection: () => {
      landSelection = null;
      pasteMode = false;
      syncBrushColor();
      updateBrushVisual();
      emitState();
    },
    undo: doUndo,
    redo: doRedo,
    setGridVisible: (visible) => {
      terrain.setGridVisible(visible);
    },
    setEdgeScrollEnabled: (enabled) => {
      camController.setEdgeScrollEnabled(enabled);
    },
    resetToSixPlane: () => {
      pushUndoSnapshot(captureHistoryEntry());
      const fresh = createDefaultLevelHeightmap('Pressured Point');
      terrain.loadLevelMap(fresh);
      entities = fresh.entities
        ? cloneLevelEntities(fresh.entities)
        : createEmptyLevelEntities();
      rebuildEntityVisuals();
      updateBrushVisual();
      callbacks.onNotice('Reset canvas to Pressured Point (Level 1).');
      emitState();
    },
    resetToBlankOcean: () => {
      pushUndoSnapshot(captureHistoryEntry());
      const blank = createBlankOceanLevelHeightmap('custom_level.dat');
      terrain.loadLevelMap(blank);
      entities = createEmptyLevelEntities();
      rebuildEntityVisuals();
      updateBrushVisual();
      callbacks.onNotice(
        'Cleared to blank ocean — use Plane or Raise to sculpt a new island.',
      );
      emitState();
    },
    loadLevelDatFile: async (file: File) => {
      const parsed = await parseLevelFile(file);
      pushUndoSnapshot(captureHistoryEntry());
      terrain.loadLevelMap(parsed);
      entities = parsed.entities
        ? cloneLevelEntities(parsed.entities)
        : createEmptyLevelEntities();
      rebuildEntityVisuals();
      camController.focusOn(0, 2);
      updateBrushVisual();
      saveFirstLevelOverride(parsed, parsed.entities);
      callbacks.onNotice(`Loaded ${file.name} and set as Level 1.`);
      emitState();
    },
    saveAsFirstLevel: () => {
      terrain.commitTerraformChanges();
      if (!terrain.hasWalkableLand()) {
        callbacks.onNotice('Raise some land above water before setting Level 1.');
        return false;
      }
      const map = cloneLevelHeightmap(terrain.getLevelMap());
      const counts = getEntityCounts();
      const hasAnyCustom =
        counts.hasTeam1Spawn ||
        counts.hasTeam2Spawn ||
        counts.hasTeam3Spawn ||
        counts.hasTeam4Spawn ||
        counts.hasTeam5Spawn ||
        counts.hasTeam6Spawn ||
        counts.hasTeam7Spawn ||
        counts.hasTeam8Spawn ||
        counts.hasTeam1General ||
        counts.hasTeam2General ||
        counts.hasTeam3General ||
        counts.hasTeam4General ||
        counts.hasTeam5General ||
        counts.hasTeam6General ||
        counts.hasTeam7General ||
        counts.hasTeam8General ||
        counts.knights > 0 ||
        counts.wildmen > 0 ||
        counts.fireGiantSpawns > 0 ||
        counts.trees > 0 ||
        counts.huts > 0 ||
        counts.levelBuildings > 0;
      const saved = saveFirstLevelOverride(
        map,
        hasAnyCustom ? entities : undefined,
      );
      callbacks.onNotice(
        saved
          ? `Saved "${map.filename}" as Level 1.`
          : `Set "${map.filename}" as active Level 1 for this session.`,
      );
      return true;
    },
    exportLevelFile: () => {
      terrain.commitTerraformChanges();
      const map = terrain.getLevelMap();
      const counts = getEntityCounts();
      const hasAnyCustom =
        counts.hasTeam1Spawn ||
        counts.hasTeam2Spawn ||
        counts.hasTeam3Spawn ||
        counts.hasTeam4Spawn ||
        counts.hasTeam5Spawn ||
        counts.hasTeam6Spawn ||
        counts.hasTeam7Spawn ||
        counts.hasTeam8Spawn ||
        counts.hasTeam1General ||
        counts.hasTeam2General ||
        counts.hasTeam3General ||
        counts.hasTeam4General ||
        counts.hasTeam5General ||
        counts.hasTeam6General ||
        counts.hasTeam7General ||
        counts.hasTeam8General ||
        counts.knights > 0 ||
        counts.wildmen > 0 ||
        counts.fireGiantSpawns > 0 ||
        counts.trees > 0 ||
        counts.huts > 0 ||
        counts.levelBuildings > 0;
      const blob = serializeLevelPackageBlob(
        map,
        hasAnyCustom ? entities : undefined,
      );
      const baseName = (map.filename || 'custom_level')
        .replace(/\.(dat|json)$/i, '')
        .trim();
      const downloadName = `${baseName || 'custom_level'}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      callbacks.onNotice(`Exported ${downloadName} (terrain + placed objects).`);
    },
    exportLevelDat: () => {
      terrain.commitTerraformChanges();
      const map = terrain.getLevelMap();
      const blob = serializeLevelDatBlob(map);
      const baseName = (map.filename || 'pressured_point')
        .replace(/\.(dat|json)$/i, '')
        .trim();
      const downloadName = `${baseName || 'pressured_point'}.dat`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      callbacks.onNotice(`Exported raw heightmap ${downloadName}.`);
    },
    getPlayableLevelCopy: () => {
      terrain.commitTerraformChanges();
      const level = cloneLevelHeightmap(terrain.getLevelMap());
      const counts = getEntityCounts();
      const hasAnyCustom =
        counts.hasTeam1Spawn ||
        counts.hasTeam2Spawn ||
        counts.hasTeam3Spawn ||
        counts.hasTeam4Spawn ||
        counts.hasTeam5Spawn ||
        counts.hasTeam6Spawn ||
        counts.hasTeam7Spawn ||
        counts.hasTeam8Spawn ||
        counts.hasTeam1General ||
        counts.hasTeam2General ||
        counts.hasTeam3General ||
        counts.hasTeam4General ||
        counts.hasTeam5General ||
        counts.hasTeam6General ||
        counts.hasTeam7General ||
        counts.hasTeam8General ||
        counts.knights > 0 ||
        counts.wildmen > 0 ||
        counts.fireGiantSpawns > 0 ||
        counts.trees > 0 ||
        counts.huts > 0 ||
        counts.levelBuildings > 0;
      level.entities = hasAnyCustom ? cloneLevelEntities(entities) : undefined;
      return {
        level,
        hasLand: terrain.hasWalkableLand(),
      };
    },
    focusCenter: () => {
      camController.focusOn(0, 2);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      finishStroke();
      resizeObserver?.disconnect();

      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('blur', finishStroke);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);

      while (entitiesGroup.children.length > 0) {
        const child = entitiesGroup.children[0];
        entitiesGroup.remove(child);
        disposeObjectTree(child);
      }
      editorHutFactory.dispose();
      for (const m of sharedEditorMaterials) {
        m.dispose();
      }
      blueGeneralTex.dispose();
      redGeneralTex.dispose();
      sunlightGeneralTex.dispose();
      greenGeneralTex.dispose();
      solarGeneralTex.dispose();
      jadeGeneralTex.dispose();
      dreadGeneralTex.dispose();
      glacierGeneralTex.dispose();
      knightTex.dispose();
      wildmanTex.dispose();
      fireGiantTex.dispose();
      hutThatchTex.dispose();
      hutWallTex.dispose();

      brushRingGeo.dispose();
      brushRingMat.dispose();
      centerDotGeo.dispose();
      centerDotMat.dispose();
      selOutlineGeo.dispose();
      selOutlineMat.dispose();
      selFillGeo.dispose();
      selFillMat.dispose();
      pasteOutlineGeo.dispose();
      pasteOutlineMat.dispose();
      pasteFillGeo.dispose();
      pasteFillMat.dispose();
      pasteNorthGeo.dispose();
      pasteNorthMat.dispose();
      camController.dispose();
      terrain.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    },
  };
}
