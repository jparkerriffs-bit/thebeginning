import * as THREE from 'three';
import { TDSLoader } from 'three/addons/loaders/TDSLoader.js';
import { BuildingKind, BuildingTeam } from './huts';

type LegacyModelColor = 'blue' | 'red' | 'yellow' | 'green';

const MODEL_COLOR_BY_TEAM: Partial<Record<BuildingTeam, LegacyModelColor>> = {
  1: 'blue',
  2: 'red',
  3: 'yellow',
  4: 'green',
};

const WHITE_TEXTURE =
  'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
const modelCache = new Map<string, Promise<THREE.Group>>();

function getModelPath(kind: BuildingKind, stage: 0 | 1 | 2 | 3, team: BuildingTeam): string | null {
  const color = MODEL_COLOR_BY_TEAM[team];
  if (!color || stage === 0) return null;

  if (kind === 'hut') return `hut${stage}_${color}.3ds`;
  if (kind === 'warrior_hut') return `warrior_train_${color}.3ds`;
  if (kind === 'firewarrior_hut') return `fw_train_${color}.3ds`;
  if (kind === 'guard_tower') return `tower_${color}.3ds`;
  return null;
}

function loadModel(fileName: string): Promise<THREE.Group> {
  const cached = modelCache.get(fileName);
  if (cached) return cached;

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) =>
    url.toLowerCase().endsWith('.bmp') ? WHITE_TEXTURE : url
  );
  const loader = new TDSLoader(manager);
  const promise = loader.loadAsync(`/assets/models/3ds/${fileName}`);
  modelCache.set(fileName, promise);
  return promise;
}

function normalizeModel(model: THREE.Group, targetHeight: number): void {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 1e-4) {
    throw new Error('3DS model has no measurable height.');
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

export function attachBuildingModel(
  target: THREE.Group,
  kind: BuildingKind,
  stage: 0 | 1 | 2 | 3,
  team: BuildingTeam,
  preservedEffects: readonly THREE.Object3D[] = []
): void {
  const fileName = getModelPath(kind, stage, team);
  if (!fileName) return;

  void loadModel(fileName)
    .then((source) => {
      if (!target.parent) return;
      const model = source.clone(true);
      // clone(true) shares geometry with the cached source; the building
      // visual rebuild path disposes descendant geometries, so give each
      // instance its own geometry buffers.
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry = child.geometry.clone();
        }
      });
      normalizeModel(model, kind === 'guard_tower' ? 5.2 : kind === 'hut' ? 3 + stage * 0.65 : 4.8);
      model.name = 'Legacy3dsBuildingModel';
      const preservedMeshes = new Set<THREE.Object3D>();
      const selectionRing = target.getObjectByName('SelectionRing');
      const fireFlame = target.getObjectByName('FireFlame');
      if (selectionRing) preservedMeshes.add(selectionRing);
      if (fireFlame) preservedMeshes.add(fireFlame);
      for (const effect of preservedEffects) preservedMeshes.add(effect);
      if (Array.isArray(target.userData.brazierFlames)) {
        for (const child of target.userData.brazierFlames) {
          if (child instanceof THREE.Object3D) preservedMeshes.add(child);
        }
      }
      target.traverse((child) => {
        if (child instanceof THREE.Mesh && !preservedMeshes.has(child)) {
          child.visible = false;
        }
      });
      target.add(model);
    })
    .catch((error: unknown) => {
      console.error(`Unable to load supplied 3DS model "${fileName}".`, error);
    });
}

/**
 * Attaches any supplied 3DS model from /assets/models/3ds/ onto a target
 * group, hiding the procedural meshes underneath. Used for level-editor
 * scenery props (stone head, pillar, etc.).
 */
export function attachSceneryModel(
  target: THREE.Group,
  fileName: string,
  targetHeight: number,
): void {
  void loadModel(fileName)
    .then((source) => {
      if (!target.parent) return;
      const model = source.clone(true);
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry = child.geometry.clone();
        }
      });
      normalizeModel(model, targetHeight);
      model.name = 'Legacy3dsSceneryModel';
      target.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.visible = false;
        }
      });
      target.add(model);
    })
    .catch((error: unknown) => {
      console.error(`Unable to load supplied 3DS model "${fileName}".`, error);
    });
}
