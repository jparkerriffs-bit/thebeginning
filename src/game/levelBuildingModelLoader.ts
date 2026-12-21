import * as THREE from 'three';
import { TDSLoader } from 'three/addons/loaders/TDSLoader.js';
import {
  BuildingTeam,
  createLobbyHutVisualFactory,
  LobbyHutVisualFactory,
} from './huts';
import {
  getLevelBuildingModelOption,
  LevelBuildingModelId,
} from './levelBuildingModels';
import {
  applyUntexturedModelFinish,
  isSharedModelTexture,
} from '../sphere/game/modelAssets';

const modelCache = new Map<string, Promise<THREE.Group>>();
let originalBuildingFactory: LobbyHutVisualFactory | null = null;

function getOriginalBuildingFactory(): LobbyHutVisualFactory {
  if (!originalBuildingFactory) {
    originalBuildingFactory = createLobbyHutVisualFactory(4);
  }
  return originalBuildingFactory;
}

function parseTeamFromModelId(id: LevelBuildingModelId): BuildingTeam {
  if (id.endsWith('_red')) return 2;
  if (id.endsWith('_yellow')) return 3;
  if (id.endsWith('_green')) return 4;
  return 1;
}

function tryCreateOriginalInGameModel(
  id: LevelBuildingModelId,
): THREE.Group | null {
  const team = parseTeamFromModelId(id);
  const factory = getOriginalBuildingFactory();
  let model: THREE.Group | null = null;

  if (id.startsWith('hut1_')) {
    model = factory.createHutVisual(1, team).group;
  } else if (id.startsWith('hut2_')) {
    model = factory.createHutVisual(2, team).group;
  } else if (id.startsWith('hut3_')) {
    model = factory.createHutVisual(3, team).group;
  } else if (id.startsWith('tower_')) {
    model = factory.createGuardTowerVisual(team).group;
  } else if (id.startsWith('warrior_train_')) {
    model = factory.createWarriorHutVisual(team).group;
  } else if (id.startsWith('fw_train_')) {
    model = factory.createFirewarriorHutVisual(team).group;
  }

  if (!model) return null;
  model.userData.usesSharedFactoryMaterials = true;
  model.name = `LevelBuildingModel:${id}`;
  return model;
}

function hasSharedFactoryMaterials(obj: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (curr.userData?.usesSharedFactoryMaterials) return true;
    curr = curr.parent;
  }
  return false;
}

function loadSourceModel(fileName: string): Promise<THREE.Group> {
  const cached = modelCache.get(fileName);
  if (cached) return cached;

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    const lower = url.toLowerCase();
    if (lower.endsWith('.bmp')) {
      const base = url.slice(url.lastIndexOf('/') + 1);
      return `/assets/models/3ds/tex/${base.slice(0, -4)}.png`;
    }
    return url;
  });
  const loader = new TDSLoader(manager);
  const promise = loader.loadAsync(`/assets/models/3ds/${fileName}`).catch(
    (error: unknown) => {
      modelCache.delete(fileName);
      throw error;
    },
  );
  modelCache.set(fileName, promise);
  return promise;
}

function cloneModel(source: THREE.Group): THREE.Group {
  const model = source.clone(true);
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry = child.geometry.clone();
    const cloneMaterial = (material: THREE.Material) => {
      const cloned = material.clone();
      if (
        cloned instanceof THREE.MeshStandardMaterial &&
        material instanceof THREE.MeshStandardMaterial &&
        material.map
      ) {
        cloned.map = material.map.clone();
      }
      if (
        cloned instanceof THREE.MeshPhongMaterial &&
        material instanceof THREE.MeshPhongMaterial &&
        material.map
      ) {
        cloned.map = material.map.clone();
      }
      return cloned;
    };
    child.material = Array.isArray(child.material)
      ? child.material.map(cloneMaterial)
      : cloneMaterial(child.material);
  });
  return model;
}

function normalizeModel(model: THREE.Group, targetHeight: number): void {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 1e-4) {
    throw new Error('Uploaded 3DS model has no measurable height.');
  }

  const center = bounds.getCenter(new THREE.Vector3());
  const scale = targetHeight / size.y;
  model.scale.multiplyScalar(scale);
  model.position.x -= center.x * scale;
  model.position.y -= bounds.min.y * scale;
  model.position.z -= center.z * scale;
  model.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export async function loadLevelBuildingModel(
  id: LevelBuildingModelId,
): Promise<THREE.Group> {
  const original = tryCreateOriginalInGameModel(id);
  if (original) {
    return original;
  }
  const option = getLevelBuildingModelOption(id);
  const source = await loadSourceModel(option.fileName);
  const model = cloneModel(source);
  normalizeModel(model, option.targetHeight);
  applyUntexturedModelFinish(model, parseTeamFromModelId(id));
  model.name = `LevelBuildingModel:${id}`;
  return model;
}

export function disposeLevelBuildingModel(model: THREE.Object3D): void {
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    if (hasSharedFactoryMaterials(child)) return;
    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];
    for (const material of materials) {
      if (
        (material instanceof THREE.MeshStandardMaterial ||
          material instanceof THREE.MeshPhongMaterial) &&
        material.map &&
        !isSharedModelTexture(material.map)
      ) {
        material.map.dispose();
      }
      material.dispose();
    }
  });
}
