import * as THREE from 'three';
import { TDSLoader } from 'three/addons/loaders/TDSLoader.js';
import type { BuildingKind, BuildingTeam } from './huts';

type LegacyModelColor = 'blue' | 'red' | 'yellow' | 'green';

const MODEL_COLOR_BY_TEAM: Record<BuildingTeam, LegacyModelColor> = {
  1: 'blue',
  2: 'red',
  3: 'yellow',
  4: 'green',
  5: 'yellow', // Solar (tinted orange)
  6: 'green',  // Jade Oracle (tinted turquoise)
  7: 'blue',   // Iron Dreadlord (tinted charcoal)
  8: 'blue',   // Jotunn / Glacier (tinted ice-blue)
};

const EXTRA_TEAM_TINT_BLEND: Partial<
  Record<BuildingTeam, { hex: number; strength: number }>
> = {
  5: { hex: 0xff8c1a, strength: 0.34 },
  6: { hex: 0x2dd4bf, strength: 0.34 },
  7: { hex: 0x4b5563, strength: 0.52 },
  8: { hex: 0x93c5fd, strength: 0.36 },
};

function getExtraTeamModelTint(team: BuildingTeam): number | undefined {
  const spec = EXTRA_TEAM_TINT_BLEND[team];
  if (!spec) return undefined;
  return new THREE.Color(0xffffff)
    .lerp(new THREE.Color(spec.hex), spec.strength)
    .getHex();
}

const modelCache = new Map<string, Promise<THREE.Group>>();

// The supplied .3ds files reference tx*.bmp textures; the converted
// PNGs live in /assets/models/3ds/tex/ and are swapped in by the
// loading manager's URL modifier.
const WHITE_TEXELS = new Uint8Array([255, 255, 255, 255]);
let sharedWhiteTexture: THREE.DataTexture | null = null;

export function getSharedWhiteTexture(): THREE.DataTexture {
  if (!sharedWhiteTexture) {
    sharedWhiteTexture = new THREE.DataTexture(WHITE_TEXELS, 1, 1);
    sharedWhiteTexture.colorSpace = THREE.SRGBColorSpace;
    sharedWhiteTexture.userData.isSharedWhiteTexture = true;
    sharedWhiteTexture.needsUpdate = true;
  }
  return sharedWhiteTexture;
}

export function isSharedWhiteTexture(tex: unknown): boolean {
  return (
    tex instanceof THREE.Texture &&
    tex.userData?.isSharedWhiteTexture === true
  );
}

export function isSharedModelTexture(tex: unknown): boolean {
  return isSharedWhiteTexture(tex);
}

/**
 * The supplied .3ds files reference tx*.bmp textures. The originals ship
 * in tex.zip alongside the models; they are converted to PNG once and
 * served from /assets/models/3ds/tex/. TDSLoader asks for the .bmp name,
 * so the loading manager rewrites it to the PNG.
 */
const TEX_PNG_DIR = '/assets/models/3ds/tex/';

function modelTextureUrlModifier(url: string): string {
  const lower = url.toLowerCase();
  if (lower.endsWith('.bmp')) {
    const base = url.slice(url.lastIndexOf('/') + 1);
    return TEX_PNG_DIR + base.slice(0, -4) + '.png';
  }
  return url;
}

const TEAM_MODEL_TINTS: Partial<Record<BuildingTeam, number>> = {
  1: 0x3b82f6, // blue
  2: 0xef4444, // red
  3: 0xfacc15, // yellow
  4: 0x22c55e, // green
  5: 0xff9d2e, // solar
  6: 0x2dd4bf, // jade oracle (turquoise)
  7: 0x0a0a0a, // iron dreadlord (black)
  8: 0x93c5fd, // jotunn (light blue)
};

export function getTeamModelTint(team: BuildingTeam): number {
  return TEAM_MODEL_TINTS[team] ?? 0x9ca3af;
}

const NEUTRAL_TONES = [
  0x7a5230, // timber brown
  0x5c3f24, // dark wood
  0xb08d57, // light wood
  0xc2a25e, // straw tan
  0x8d8578, // stone
  0x6f6a63, // dark stone
  0xa68f63, // fiber/rope
  0x3f3226, // dark trim
];

function neutralToneForMaterial(materialName: string): number {
  let hash = 0;
  for (let i = 0; i < materialName.length; i++) {
    hash = (hash * 31 + materialName.charCodeAt(i)) >>> 0;
  }
  return NEUTRAL_TONES[hash % NEUTRAL_TONES.length];
}

/** True when a supplied .3ds model exists for this kind/stage/team. */
export function hasSuppliedBuildingModel(
  kind: BuildingKind,
  stage: 0 | 1 | 2 | 3,
  team: BuildingTeam,
): boolean {
  return getModelPath(kind, stage, team) !== null;
}

/**
 * Finishes materials on a loaded 3DS model now that the real tx*.png
 * textures ship alongside the models: palette index 0 is the engine's
 * black-key cutout, baked into each PNG's alpha, so enable alphaTest.
 * Materials left without a map fall back to a neutral tone.
 */
export function applyUntexturedModelFinish(
  model: THREE.Object3D,
  _team?: BuildingTeam,
  tintOverride?: number,
): void {
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];
    for (const material of materials) {
      const m = material as THREE.MeshPhongMaterial;
      if (m.map) {
        // Real tx*.png textures ship alongside the models; palette
        // index 0 is the black-key cutout baked into the PNG alpha.
        if (m.map instanceof THREE.Texture) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.magFilter = THREE.NearestFilter;
          m.map.needsUpdate = true;
        }
        m.alphaTest = 0.5;
        if (tintOverride !== undefined) {
          m.color.setHex(tintOverride);
        }
      } else {
        m.map = getSharedWhiteTexture();
        m.color.setHex(neutralToneForMaterial(m.name));
      }
      if ('shininess' in m) {
        m.shininess = 6;
      }
      if (m.specular instanceof THREE.Color) {
        m.specular.setHex(0x141210);
      }
      m.needsUpdate = true;
    }
  });
}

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
  manager.setURLModifier(modelTextureUrlModifier);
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

function isPreservedNode(
  node: THREE.Object3D,
  targetRoot: THREE.Object3D,
  preservedRoots: Set<THREE.Object3D>,
): boolean {
  let curr: THREE.Object3D | null = node;
  while (curr && curr !== targetRoot) {
    if (preservedRoots.has(curr) || curr.userData?.preserveWithBuildingModel === true) {
      return true;
    }
    curr = curr.parent;
  }
  return false;
}

export function attachBuildingModel(
  target: THREE.Group,
  kind: BuildingKind,
  stage: 0 | 1 | 2 | 3,
  team: BuildingTeam,
  preservedEffects: readonly THREE.Object3D[] = [],
  tintOverride?: number
): void {
  const fileName = getModelPath(kind, stage, team);
  if (!fileName) return;

  const effectiveTint = tintOverride ?? getExtraTeamModelTint(team);
  const requestKey = `${fileName}:${effectiveTint ?? 'native'}`;
  if (target.userData.legacy3dsModelKey === requestKey) {
    return;
  }
  target.userData.legacy3dsModelKey = requestKey;

  void loadModel(fileName)
    .then((source) => {
      if (!target.parent || target.userData.disposed === true) return;
      if (target.userData.legacy3dsModelKey !== requestKey) return;
      // Building visuals now attach their model at creation time; callers
      // that also invoke this helper must not produce a second model.
      if (target.getObjectByName('Legacy3dsBuildingModel')) return;
      const model = source.clone(true);
      // clone(true) shares geometry with the cached source; the building
      // visual rebuild path disposes descendant geometries, so give each
      // instance its own geometry buffers. When applying a custom team tint
      // (e.g. teams 5-8), clone materials too so we never mutate the cached
      // source material shared by teams 1-4.
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry = child.geometry.clone();
          if (effectiveTint !== undefined) {
            child.material = Array.isArray(child.material)
              ? child.material.map((mat) => mat.clone())
              : child.material.clone();
          }
        }
      });
      normalizeModel(model, kind === 'guard_tower' ? 5.2 : kind === 'hut' ? 3 + stage * 0.65 : 4.8);
      applyUntexturedModelFinish(model, team, effectiveTint);
      model.name = 'Legacy3dsBuildingModel';
      const preservedRoots = new Set<THREE.Object3D>();
      const selectionRing = target.getObjectByName('SelectionRing');
      const fireFlame = target.getObjectByName('FireFlame');
      if (selectionRing) preservedRoots.add(selectionRing);
      if (fireFlame) preservedRoots.add(fireFlame);
      for (const effect of preservedEffects) preservedRoots.add(effect);
      if (Array.isArray(target.userData.brazierFlames)) {
        for (const child of target.userData.brazierFlames) {
          if (child instanceof THREE.Object3D) preservedRoots.add(child);
        }
      }
      target.traverse((child) => {
        if (
          child instanceof THREE.Mesh &&
          !isPreservedNode(child, target, preservedRoots)
        ) {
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
      applyUntexturedModelFinish(model);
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
