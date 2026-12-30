export type PlanetSizeKey = 'small' | 'medium' | 'large' | 'giant';

export type PlanetPreset = 'archipelago' | 'continents' | 'ringworld';

export type SculptTool =
  | 'orbit'
  | 'raise'
  | 'lower'
  | 'plane'
  | 'flatten'
  | 'smooth'
  | 'path';

export interface PlanetSizeSpec {
  key: PlanetSizeKey;
  label: string;
  radius: number;
  reliefScale: number;
  defaultCamDist: number;
  propScale: number;
}

export const PLANET_SIZES: Record<PlanetSizeKey, PlanetSizeSpec> = {
  small: {
    key: 'small',
    label: 'Small (R 110)',
    radius: 110,
    reliefScale: 0.84,
    defaultCamDist: 300,
    propScale: 0.9,
  },
  medium: {
    key: 'medium',
    label: 'Medium (R 175)',
    radius: 175,
    reliefScale: 1.0,
    defaultCamDist: 445,
    propScale: 1.0,
  },
  large: {
    key: 'large',
    label: 'Large (R 260)',
    radius: 260,
    reliefScale: 1.2,
    defaultCamDist: 650,
    propScale: 1.15,
  },
  giant: {
    key: 'giant',
    label: 'Giant (R 380)',
    radius: 380,
    reliefScale: 1.45,
    defaultCamDist: 920,
    propScale: 1.35,
  },
};

export interface PlanePresetOption {
  label: string;
  elevation: number;
}

export const PLANE_PRESETS: PlanePresetOption[] = [
  { label: 'Ocean', elevation: -140 },
  { label: 'Lowland (240)', elevation: 240 },
  { label: 'Midland (380)', elevation: 380 },
  { label: 'Highland (540)', elevation: 540 },
];

export interface PlanetGenConfig {
  size: PlanetSizeKey;
  preset: PlanetPreset;
  seed: number;
  landCoverage: number; // 0.25 .. 0.80
  terracing: number; // 0 .. 1
  rockDensity: number; // 0 .. 1
  treeDensity: number; // 0 .. 1
}

export interface BrushConfig {
  tool: SculptTool;
  size: number; // angular/world brush radius factor 4 .. 34
  power: number; // 0.15 .. 1.0
  planeElevation: number; // -200 .. 700
}

export interface ImportTuning {
  reliefHeight: number; // 0.35 .. 2.2
  seaLevelOffset: number; // -220 .. 220
  smoothPasses: number; // 0 .. 6
  autoProps: boolean;
}

export interface BastionEntityPoint {
  x: number;
  z: number;
}

export interface BastionTreeEntity {
  x: number;
  z: number;
  sizeTier?: 'small' | 'medium' | 'large' | 'giant';
  rotY?: number;
}

export interface BastionSceneryEntity {
  x: number;
  z: number;
  /** Original Populous scenery model id (5=scenery type): 9=stone head/totem,
   *  17=dormant tree, 18=top-level pillar/rock, etc. */
  model: number;
  /** Variant byte for models 18/19 (pillar/rock style 39-44). */
  variant?: number;
}

export interface BastionLevelEntities {
  spawns: Array<{ team: number; x: number; z: number }>;
  generals: Array<{ team: number; x: number; z: number }>;
  trees: BastionTreeEntity[];
  wildmen: BastionEntityPoint[];
  huts: BastionEntityPoint[];
  knights: BastionEntityPoint[];
  scenery?: BastionSceneryEntity[];
}

export interface BastionLevelData {
  filename: string;
  mapStyle?: 'pressured-point' | 'twin-spines' | 'crossroads' | 'atoll-rings' | 'tactical-minimap' | 'generic';
  width: number;
  height: number;
  seaLevelWord: number;
  heightScale: number;
  rawWords: Uint16Array;
  entities: BastionLevelEntities;
  entityWorldScale: number;
  entityZOffset: number;
}

export type TimeOfDay = 'day' | 'dawn' | 'dusk' | 'night';

export interface WeatherConfig {
  rain: boolean;
  thunder: boolean;
  snow: boolean;
}

export interface ImportedHeightmapSource {
  kind: 'grid' | 'planet-v1' | 'bastion-level';
  fileName: string;
  width?: number;
  height?: number;
  grid?: Float32Array; // normalized 0..1
  planetData?: SerializedPlanetV1;
  bastionLevel?: BastionLevelData;
}

export type PlaceableObjectType =
  | 'mystic-shaman-spawn'
  | 'wildman'
  | 'knight'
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
  | 'hut-blue'
  | 'hut-green'
  | 'hut-red'
  | 'hut-yellow'
  | 'scenery-stone-head'
  | 'scenery-dormant-tree'
  | 'scenery-pillar';

export interface PlacedWorldObject {
  id: string;
  type: PlaceableObjectType;
  team: number;
  label: string;
  dir: [number, number, number];
  yaw: number;
  /** Optional scenery variant (e.g. pillar style from classic level files). */
  variant?: number;
}

export interface SerializedPlanetV1 {
  format: 'populous-planet-v1';
  version: 1;
  faceN: number;
  size: PlanetSizeKey;
  preset: PlanetPreset;
  seed: number;
  landCoverage: number;
  terracing: number;
  rockDensity: number;
  treeDensity: number;
  faces: number[][]; // 6 faces of length faceN * faceN (elevation units -260..760)
  paths: number[][]; // 6 faces of length faceN * faceN (0..1)
  objects?: PlacedWorldObject[];
}

export interface HoverTelemetry {
  active: boolean;
  elevation: number;
  latDeg: number;
  lonDeg: number;
  biome: string;
}

export interface PlanetStats {
  radius: number;
  trees: number;
  rocks: number;
  tufts: number;
  villages: number;
  objects: number;
  chunks: number;
  isSoftwareGl: boolean;
}

export type CameraMode = 'orbit' | 'first-person';

export interface EngineCallbacks {
  onHoverChange?: (hover: HoverTelemetry) => void;
  onStatsChange?: (stats: PlanetStats) => void;
  onPlacedObjectsChange?: (objects: PlacedWorldObject[]) => void;
  onPlacedObjectHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  onStatusToast?: (message: string, tone?: 'info' | 'success' | 'error') => void;
  onContextLost?: (lost: boolean) => void;
  onCameraModeChange?: (mode: CameraMode) => void;
}
