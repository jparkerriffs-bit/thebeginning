export const LEVEL_BUILDING_MODEL_TYPES = [
  { id: 'hut1', label: 'Hut — Stage 1', targetHeight: 3.65 },
  { id: 'hut2', label: 'Hut — Stage 2', targetHeight: 4.0 },
  { id: 'hut3', label: 'Hut — Stage 3', targetHeight: 4.45 },
  { id: 'warrior_train', label: 'Warrior Training Hut', targetHeight: 4.8 },
  { id: 'fw_train', label: 'Firewarrior Training Hut', targetHeight: 4.8 },
  { id: 'spy_train', label: 'Spy Training Hut', targetHeight: 4.8 },
  { id: 'temple', label: 'Temple', targetHeight: 4.8 },
  { id: 'tower', label: 'Guard Tower', targetHeight: 5.2 },
  { id: 'boat_hut', label: 'Boat Hut', targetHeight: 4.8 },
  { id: 'ballon_hut', label: 'Balloon Hut', targetHeight: 4.8 },
] as const;

export const LEVEL_BUILDING_MODEL_COLORS = [
  'blue',
  'red',
  'yellow',
  'green',
] as const;

type BuildingModelType = (typeof LEVEL_BUILDING_MODEL_TYPES)[number]['id'];
type BuildingModelColor = (typeof LEVEL_BUILDING_MODEL_COLORS)[number];

export type LevelBuildingModelId = `${BuildingModelType}_${BuildingModelColor}`;

export interface LevelBuildingModelOption {
  id: LevelBuildingModelId;
  fileName: string;
  label: string;
  targetHeight: number;
}

const capitalize = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

export const LEVEL_BUILDING_MODEL_OPTIONS: LevelBuildingModelOption[] =
  LEVEL_BUILDING_MODEL_TYPES.flatMap((modelType) =>
    LEVEL_BUILDING_MODEL_COLORS.map((color) => {
      const id = `${modelType.id}_${color}` as LevelBuildingModelId;
      return {
        id,
        fileName: `${id}.3ds`,
        label: `${modelType.label} (${capitalize(color)})`,
        targetHeight: modelType.targetHeight,
      };
    }),
  );

const modelIds = new Set<string>(
  LEVEL_BUILDING_MODEL_OPTIONS.map((option) => option.id),
);

export function isLevelBuildingModelId(
  value: unknown,
): value is LevelBuildingModelId {
  return typeof value === 'string' && modelIds.has(value);
}

export function getLevelBuildingModelOption(
  id: LevelBuildingModelId,
): LevelBuildingModelOption {
  const option = LEVEL_BUILDING_MODEL_OPTIONS.find((model) => model.id === id);
  if (!option) {
    throw new Error(`Unknown uploaded building model "${id}".`);
  }
  return option;
}
