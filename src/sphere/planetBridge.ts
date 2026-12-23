import * as THREE from 'three';
import { RoundWorldEngine } from './engine/RoundWorldEngine';
import type {
  BastionLevelData,
  BastionLevelEntities,
  BrushConfig,
  ImportTuning,
  ImportedHeightmapSource,
  PlanetGenConfig,
} from './engine/types';
import {
  addFlatFrameListener,
  FlatSceneContext,
  setFlatRayListener,
  setFlatSceneListener,
  warpRayToSphere,
} from '../game/sceneHook';
import type { LevelHeightmap } from '../game/levelData';
import {
  WORLD_HALF,
  WORLD_MIN_Z,
  WORLD_SPAN_X,
  WORLD_SPAN_Z,
} from '../game/levelData';

/**
 * Sphere-rendering bridge for the flat RTS game.
 *
 * The entire simulation (units, AI, spells, camera logic, raycasts) keeps
 * running in the original flat x/z world. This bridge only changes what is
 * drawn: the level's heightmap is wrapped onto the same spherical planet the
 * LevelEditor (TerraSphere Studio) renders, every entity mesh is projected
 * onto the sphere surface each frame, and the engine camera is driven from
 * the flat RTS camera so pan/zoom/edge-scroll behave identically.
 */

// Mirrors RoundWorldEngine's private polar-cap projection (BASTION_CAP_ANGLE).
const CAP_ANGLE = Math.PI * 0.36;
const UP = new THREE.Vector3(0, 1, 0);
const CAMERA_BASE_CLEARANCE = 14;

const GEN_CONFIG: PlanetGenConfig = {
  size: 'medium',
  preset: 'archipelago',
  seed: 4217,
  landCoverage: 0.52,
  terracing: 0.65,
  rockDensity: 0.35,
  treeDensity: 0.3,
};

const BRUSH_CONFIG: BrushConfig = {
  tool: 'orbit',
  size: 14,
  power: 0.65,
  planeElevation: 240,
};

const IMPORT_TUNING: ImportTuning = {
  reliefHeight: 1.0,
  seaLevelOffset: 0,
  smoothPasses: 0,
  autoProps: true,
};

const EMPTY_BASTION_ENTITIES: BastionLevelEntities = {
  spawns: [],
  generals: [],
  trees: [],
  wildmen: [],
  huts: [],
  knights: [],
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function bastionUVToUnitDir(
  u01: number,
  v01: number,
  aspectZ: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const mx = (u01 - 0.5) * 2;
  const mz = (v01 - 0.5) * 2 * aspectZ;
  const tangentScale = Math.tan(CAP_ANGLE);
  return out.set(mx * tangentScale, 1, mz * tangentScale).normalize();
}

/**
 * Rebuilds the same entityWorldScale/entityZOffset calibration the editor's
 * parseBastionLevelObject performs, so flat coordinates land on the sphere at
 * the same spots the editor would place them.
 */
function calibrateEntityMapping(level: LevelHeightmap): {
  scale: number;
  zOffset: number;
} {
  const words = level.words;
  const side = 256;
  const sea = level.seaLevelWord;
  const entities = level.entities;

  const pts: Array<{ x: number; z: number }> = [];
  if (entities) {
    const spawnKeys = [
      'team1Spawn', 'team2Spawn', 'team3Spawn', 'team4Spawn',
      'team5Spawn', 'team6Spawn', 'team7Spawn', 'team8Spawn',
    ] as const;
    const generalKeys = [
      'team1General', 'team2General', 'team3General', 'team4General',
      'team5General', 'team6General', 'team7General', 'team8General',
    ] as const;
    for (const k of spawnKeys) {
      const sp = entities[k];
      if (sp) pts.push({ x: sp.x, z: sp.z });
    }
    for (const k of generalKeys) {
      const g = entities[k];
      if (g) pts.push({ x: g.x, z: g.z });
    }
    for (const w of entities.wildmen ?? []) pts.push(w);
    for (const t of (entities.trees ?? []).slice(0, 48)) {
      pts.push({ x: t.x, z: t.z });
    }
  }

  let scale = 332;
  let zOffset = 38;
  if (pts.length > 0) {
    let bestHits = -1;
    for (let s = 256; s <= 384; s += 8) {
      for (let zOff = -48; zOff <= 48; zOff += 6) {
        let hits = 0;
        for (const p of pts) {
          const c = Math.round(((p.x / s) + 0.5) * (side - 1));
          const r = Math.round((((p.z + zOff) / s) + 0.5) * (side - 1));
          if (c >= 0 && c < side && r >= 0 && r < side) {
            if (words[r * side + c] > sea) hits++;
          }
        }
        if (hits > bestHits) {
          bestHits = hits;
          scale = s;
          zOffset = zOff;
        }
      }
    }
  }
  return { scale, zOffset };
}

function buildSphereSource(level: LevelHeightmap): ImportedHeightmapSource {
  const filename = level.filename || 'Custom Level';
  const lower = filename.toLowerCase();
  const mapStyle = lower.includes('twin')
    ? ('twin-spines' as const)
    : lower.includes('crossroad')
      ? ('crossroads' as const)
      : lower.includes('atoll')
        ? ('atoll-rings' as const)
        : lower.includes('tactical') || lower.includes('minimap')
          ? ('tactical-minimap' as const)
          : ('generic' as const);

  const { scale, zOffset } = calibrateEntityMapping(level);
  const bastionLevel: BastionLevelData = {
    filename,
    mapStyle,
    width: 256,
    height: 256,
    seaLevelWord: level.seaLevelWord,
    heightScale: level.heightScale,
    rawWords: level.words,
    // Units/buildings stay empty: the flat game renders its own, so the
    // engine must not duplicate them as placed objects. Scenery props
    // (stone heads, totems, dormant trees) have no flat-engine equivalent,
    // so they are passed through as sphere decorations.
    entities: {
      ...EMPTY_BASTION_ENTITIES,
      scenery: (level.entities?.scenery ?? []).map((s) => ({
        x: s.x,
        z: s.z,
        model: s.model,
        variant: s.variant,
      })),
    },
    entityWorldScale: scale,
    entityZOffset: zOffset,
  };
  return {
    kind: 'bastion-level',
    fileName: filename,
    width: 256,
    height: 256,
    bastionLevel,
  };
}

export interface PlanetBridge {
  readonly engine: RoundWorldEngine;
  syncTerrainRegion: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ) => void;
  projectFlatToScreen: (
    x: number,
    y: number,
    z: number,
    yLift: number,
    out: THREE.Vector3,
  ) => boolean;
  getWeatherState: () => {
    rainIntensity: number;
    snowIntensity: number;
    windStrength: number;
    lightningFlash: number;
    isRaining: boolean;
    timeOfDay: 'day' | 'dawn' | 'dusk' | 'night';
    weatherKind: 'clear' | 'rain' | 'thunder' | 'snow';
  };
  setSoundEnabled: (enabled: boolean) => void;
  /** World-spy mode: whole-planet orbit view with free click-drag rotation. */
  setWorldView: (active: boolean) => void;
  /** Stamp organic villager foot-traffic wear from grass into packed dirt. */
  wearPathAtWorldXZ: (x: number, z: number, amount?: number) => void;
  /** Scatter nearby ground critters (deer/rabbits/foxes) from chopping or disasters. */
  triggerCritterPanicAtWorldXZ: (
    x: number,
    z: number,
    radiusWorld?: number,
    duration?: number,
  ) => void;
  /** Debug/testing hooks — not used by the game itself. */
  readonly debug?: {
    getFlatCamera: () => THREE.PerspectiveCamera | null;
    getTerrain: () => FlatSceneContext['terrain'] | null;
    getCamController: () => FlatSceneContext['camController'] | null;
    warpRay: (ray: THREE.Ray) => void;
  };
  dispose: () => void;
}

export function createPlanetBridge(
  mountEl: HTMLElement,
  level: LevelHeightmap,
): PlanetBridge {
  const engine = new RoundWorldEngine(mountEl, GEN_CONFIG, BRUSH_CONFIG, {});
  const projectionAspectZ = WORLD_SPAN_Z / WORLD_SPAN_X;
  engine.setBastionProjectionAspectZ(projectionAspectZ);
  engine.setRtsMode(true);
  // The flat RTS camera owns the view; the engine must not fight it with its
  // own keyboard orbit or camera writes.
  engine.setExternalCameraDrive(true);
  const source = buildSphereSource(level);
  engine.applyImportedHeightmap(source, IMPORT_TUNING, true);
  // Give each level its own distinct starting atmosphere & evolving weather/time-of-day
  engine.enableDynamicAtmosphere(level.filename || 'Custom Level');

  // Sphere world-units per flat world-unit. The cap projection spans ~347
  // sphere units for the ~342-unit flat world, so positions, camera distance,
  // and entity lifts are all ~1:1. (Terrain *relief* differs, but that is
  // already baked into the engine's surface height sampling.)
  const vertRatio = 1.0;

  const _dir = new THREE.Vector3();
  const _dir2 = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _forward = new THREE.Vector3();
  const _cameraTangent = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _qTilt = new THREE.Quaternion();
  const _qNew = new THREE.Quaternion();
  const _flatO = new THREE.Vector3();
  const _flatD = new THREE.Vector3();
  const _flatP = new THREE.Vector3();
  const _camPos = new THREE.Vector3();
  const _camDir = new THREE.Vector3();
  const _camQInv = new THREE.Quaternion();
  const _auraCenterDir = new THREE.Vector3();
  const _auraOffsetDir = new THREE.Vector3();

  interface SphereConformSpec {
    cx: number;
    cz: number;
    lift: number;
    radius: number;
    scale: number;
    lastScale?: number;
    flatCoords: Float32Array;
    dirty: boolean;
  }

  let terrainRef: FlatSceneContext['terrain'] | null = null;
  let flatCameraRef: THREE.PerspectiveCamera | null = null;
  let camControllerRef: FlatSceneContext['camController'] | null = null;
  let flatSceneRef: THREE.Scene | null = null;
  const excludeSet = new Set<THREE.Object3D>();
  const containers: THREE.Object3D[] = [];
  const containerSet = new Set<THREE.Object3D>();
  const sphereConformMeshes = new Set<THREE.Mesh>();
  let disposed = false;
  let worldViewActive = false;

  // Exact flat world -> bastion UV mapping, matching gridToWorld()/sampleHeightmapAt:
  //   gx = (x + WORLD_HALF) / CELL_WORLD_SIZE_X  over GRID_SIZE-1 cells
  //   gz = (z - WORLD_MIN_Z) / CELL_WORLD_SIZE_Z
  // The world is anisotropic (X span 342.6, Z span 288.6 + north shift), so a
  // single-scale approximation drifts entities onto ocean near the edges.
  const flatToDir = (x: number, z: number, out: THREE.Vector3) => {
    const u01 = clamp01((x + WORLD_HALF) / WORLD_SPAN_X);
    const v01 = clamp01((z - WORLD_MIN_Z) / WORLD_SPAN_Z);
    return bastionUVToUnitDir(u01, v01, projectionAspectZ, out);
  };
  const flatToDirUnclamped = (x: number, z: number, out: THREE.Vector3) =>
    bastionUVToUnitDir(
      (x + WORLD_HALF) / WORLD_SPAN_X,
      (z - WORLD_MIN_Z) / WORLD_SPAN_Z,
      projectionAspectZ,
      out,
    );

  // The spell aura is a flat ring attached to the General. On the spherical
  // render its local world-units shrink toward the edge of the map projection.
  // Match its local scale to the projection Jacobian so its visible boundary
  // continues to represent the same flat-world cast radius on every map.
  const syncSpellAuraProjectionScale = (
    root: THREE.Object3D,
    x: number,
    z: number,
  ) => {
    const aura =
      root.name === 'SpellRangeAura'
        ? root
        : root.children.find((child) => child.name === 'SpellRangeAura');
    if (!aura) return;

    const minX = -WORLD_HALF;
    const maxX = minX + WORLD_SPAN_X;
    const minZ = WORLD_MIN_Z;
    const maxZ = minZ + WORLD_SPAN_Z;
    const sampleX = x + (x + 1 <= maxX ? 1 : -1);
    const sampleZ = z + (z + 1 <= maxZ ? 1 : -1);
    const stepX = Math.abs(sampleX - x);
    const stepZ = Math.abs(sampleZ - z);

    flatToDir(x, z, _auraCenterDir);
    flatToDir(sampleX, z, _auraOffsetDir);
    const scaleX =
      (_auraCenterDir.distanceTo(_auraOffsetDir) * engine.getRadius()) /
      stepX;
    flatToDir(x, sampleZ, _auraOffsetDir);
    const scaleZ =
      (_auraCenterDir.distanceTo(_auraOffsetDir) * engine.getRadius()) /
      stepZ;
    const localScale = Math.sqrt(Math.max(0.01, scaleX * scaleZ));
    aura.scale.set(localScale, 1, localScale);
  };

  // Camera anchors follow only the base sphere. Land elevation must not move
  // the camera or its look target; terrain remains unchanged for rendering.
  const getCameraSurfacePoint = (
    dir: THREE.Vector3,
    out: THREE.Vector3,
    lift: number,
  ): THREE.Vector3 => {
    return out.copy(dir).normalize().multiplyScalar(engine.getRadius() + lift);
  };

  const groundYAt = (x: number, z: number): number => {
    const s = terrainRef?.sampleHeight(x, z);
    return s ? s.y : level.waterY;
  };

  /**
   * Ground height an entity stands on. Mirrors the sim's word-based water
   * test: near shores the bilinear terrain height can read as land even
   * though the unit floats at waterY, which would produce a negative lift
   * and bury the sprite under the sphere's ocean shell.
   */
  const groundInfoAt = (
    x: number,
    z: number,
  ): { groundY: number; overWater: boolean } => {
    const s = terrainRef?.sampleHeight(x, z);
    if (!s || s.word <= level.seaLevelWord + 8) {
      return { groundY: level.waterY, overWater: true };
    }
    return { groundY: s.y, overWater: false };
  };

  const isWorldRoot = (node: THREE.Object3D): boolean =>
    node.position.lengthSq() > 1e-4;

  const isCleanTransform = (obj: THREE.Object3D): boolean => {
    const p = obj.position;
    if (p.lengthSq() > 1e-8) return false;
    const q = obj.quaternion;
    if (
      Math.abs(q.x) > 1e-6 ||
      Math.abs(q.y) > 1e-6 ||
      Math.abs(q.z) > 1e-6 ||
      Math.abs(q.w - 1) > 1e-6
    ) {
      return false;
    }
    const s = obj.scale;
    return (
      Math.abs(s.x - 1) < 1e-6 &&
      Math.abs(s.y - 1) < 1e-6 &&
      Math.abs(s.z - 1) < 1e-6
    );
  };

  // The sim reads node.position/quaternion as flat coordinates all frame
  // (pathfinding, movement integration, distance checks, pointer handlers
  // between ticks). The renderer and raycaster read matrixWorld instead.
  // So the warp NEVER touches position/quaternion — it writes the sphere
  // transform straight into node.matrix (matrixAutoUpdate = false), leaving
  // the flat transform authoritative for the sim at all times.
  const _flatPos = new THREE.Vector3();
  const _flatQuat = new THREE.Quaternion();
  const _flatScale = new THREE.Vector3();
  const _instanceMatrix = new THREE.Matrix4();
  const _spherePos = new THREE.Vector3();

  const MAX_TRAMPLE_ACTORS = 24;
  const tramplePool: Array<{ x: number; y: number; z: number; radius: number }> =
    Array.from({ length: MAX_TRAMPLE_ACTORS }, () => ({
      x: 0,
      y: 0,
      z: 0,
      radius: 0,
    }));
  let trampleCount = 0;

  const isGrassTramplerNode = (node: THREE.Object3D): number => {
    const ud = node.userData;
    if (!ud) return 0;
    if (ud.generalUnit || ud.shamanUnit || ud.entityType === 'general') {
      return 3.4;
    }
    if (
      ud.knightId ||
      ud.wildmanId ||
      ud.entityType === 'knight' ||
      node.name.startsWith('Knight_') ||
      node.name.startsWith('General_')
    ) {
      return 2.35;
    }
    // Check children for known unit/sprite markers (e.g. SpellRangeAura on General)
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i];
      if (ch.name === 'SpellRangeAura') return 3.4;
      if (ch.userData && (ch.userData.knightId || ch.userData.generalUnit)) {
        return ch.userData.generalUnit ? 3.4 : 2.35;
      }
    }
    return 0;
  };

  const applyWarp = (node: THREE.Object3D): void => {
    _flatPos.copy(node.position);
    _flatQuat.copy(node.quaternion);
    const px = _flatPos.x;
    const py = _flatPos.y;
    const pz = _flatPos.z;
    flatToDir(px, pz, _dir);
    // Never let lift go below a small clearance for normal units — a unit "below"
    // its local ground must still sit on the sphere surface instead of being buried
    // under the ocean shell. Jormungandr is explicitly allowed to dive & swim beneath
    // the ocean waves!
    const isSerpentNode =
      node.parent?.name === 'JormungandSkySerpent' ||
      node.name === 'JormungandSkySerpent';
    const minLift = isSerpentNode
      ? -3.2
      : node.userData?.groundHug
        ? 0.05
        : 0.35;
    const lift = Math.max(
      minLift,
      (py - groundInfoAt(px, pz).groundY) * vertRatio,
    );
    if (!isSerpentNode && !node.userData?.groundHug) {
      engine.getUnitSurfacePointAtDir(_dir, _spherePos, lift, 0.0055);
    } else {
      engine.getSurfacePointAtDir(_dir, _spherePos, lift);
    }
    _qTilt.setFromUnitVectors(UP, _dir);
    _qNew.copy(_qTilt).multiply(_flatQuat);
    // Compose the sphere transform into the local matrix directly. The
    // parent chain above warp roots is always clean (identity), so
    // matrixWorld = parentWorld * matrix lands on the sphere surface.
    node.matrixAutoUpdate = false;
    node.matrix.compose(_spherePos, _qNew, node.scale);
    node.matrixWorldNeedsUpdate = true;
    syncSpellAuraProjectionScale(node, px, pz);

    // Record walking Shaman/followers so nearby instanced grass blades bend away
    if (node.visible && trampleCount < MAX_TRAMPLE_ACTORS) {
      const trampleRadius = isGrassTramplerNode(node);
      if (trampleRadius > 0) {
        const focus = camControllerRef?.getFocusPosition();
        const distSqToCam = focus
          ? (px - focus.x) * (px - focus.x) + (pz - focus.z) * (pz - focus.z)
          : 0;
        if (!focus || distSqToCam < 110 * 110) {
          const slot = tramplePool[trampleCount++];
          slot.x = _spherePos.x;
          slot.y = _spherePos.y;
          slot.z = _spherePos.z;
          slot.radius = trampleRadius;
        }
      }
    }
  };

  // Instanced meshes keep each entity transform in instanceMatrix instead of
  // Object3D.position. Warp those per-instance transforms too, or multipart
  // creatures such as Jormungandr's body stay in flat space while its head is
  // projected onto the sphere.
  const applyWarpToInstances = (mesh: THREE.InstancedMesh): void => {
    const isSerpentMesh = mesh.parent?.name === 'JormungandSkySerpent';
    const minLift = isSerpentMesh ? -3.2 : 0.35;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, _instanceMatrix);
      _instanceMatrix.decompose(_flatPos, _flatQuat, _flatScale);

      const px = _flatPos.x;
      const py = _flatPos.y;
      const pz = _flatPos.z;
      flatToDir(px, pz, _dir);
      const lift = Math.max(
        minLift,
        (py - groundInfoAt(px, pz).groundY) * vertRatio,
      );
      engine.getSurfacePointAtDir(_dir, _spherePos, lift);
      _qTilt.setFromUnitVectors(UP, _dir);
      _qNew.copy(_qTilt).multiply(_flatQuat);
      _instanceMatrix.compose(_spherePos, _qNew, _flatScale);
      mesh.setMatrixAt(i, _instanceMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const applySphereConform = (mesh: THREE.Mesh, spec: SphereConformSpec): void => {
    sphereConformMeshes.add(mesh);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.identity();
    mesh.matrixWorldNeedsUpdate = true;

    const curScale = Math.max(0.01, spec.scale);
    const needsRebuild =
      spec.dirty ||
      spec.lastScale === undefined ||
      Math.abs(curScale - spec.lastScale) > 1e-3;
    if (!needsRebuild) return;

    const posAttr = mesh.geometry.attributes.position as
      | THREE.BufferAttribute
      | undefined;
    if (!posAttr) return;
    const coords = spec.flatCoords;
    const count = Math.min(posAttr.count, Math.floor(coords.length / 2));
    for (let i = 0; i < count; i++) {
      const wx = spec.cx + coords[i * 2] * curScale;
      const wz = spec.cz + coords[i * 2 + 1] * curScale;
      flatToDir(wx, wz, _dir);
      engine.getSurfacePointAtDir(_dir, _spherePos, spec.lift);
      posAttr.setXYZ(i, _spherePos.x, _spherePos.y, _spherePos.z);
    }
    posAttr.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
    spec.dirty = false;
    spec.lastScale = curScale;
  };

  /**
   * Walks a reparented container. Any descendant whose ancestors are all
   * identity transforms has world-space coordinates, so it is a warp root;
   * its children keep their local (now sphere-space) transforms.
   */
  const warpNode = (node: THREE.Object3D, ancestorsClean: boolean): void => {
    if (!ancestorsClean || disposed) return;
    if (node instanceof THREE.Mesh && node.userData?.sphereConform) {
      applySphereConform(node, node.userData.sphereConform as SphereConformSpec);
      return;
    }
    if (
      node instanceof THREE.InstancedMesh &&
      node.parent?.name === 'JormungandSkySerpent'
    ) {
      applyWarpToInstances(node);
      return;
    }
    if (isWorldRoot(node)) {
      applyWarp(node);
      return;
    }
    const childClean = isCleanTransform(node);
    for (const child of node.children) {
      warpNode(child, childClean);
    }
  };

  const warpEntities = (): void => {
    trampleCount = 0;
    for (const c of containers) {
      warpNode(c, true);
    }
    engine.setGrassTramplePoints(
      trampleCount < MAX_TRAMPLE_ACTORS
        ? tramplePool.slice(0, trampleCount)
        : tramplePool,
    );
  };

  const syncCamera = (): void => {
    const cam = flatCameraRef;
    const cc = camControllerRef;
    if (!cam || !cc) return;
    const focus = cc.getFocusPosition();
    flatToDir(focus.x, focus.z, _dir);
    getCameraSurfacePoint(_dir, _target, CAMERA_BASE_CLEARANCE);

    // Camera altitude = flat camera height above the terrain under the
    // camera itself. Sphere elevation at the camera's dir and the flat
    // ground height under it come from the same heightmap, so they cancel
    // and the orbital radius stays ~constant while panning over hills —
    // no bobbing. (Using the *target's* ground instead makes altitude pump
    // whenever the focus crosses terrain of different height.)
    const altSphere =
      CAMERA_BASE_CLEARANCE + cc.getVerticalOffset() * vertRatio + 1;
    // Keep the camera's flat-world offset in the focus point's tangent frame.
    // Projecting its X/Z independently bends the view down near the map rim.
    const dx = cam.position.x - focus.x;
    const dz = cam.position.z - focus.z;
    const eps = 0.25;
    flatToDirUnclamped(focus.x + eps, focus.z, _dir2);
    _right.copy(_dir2).sub(_dir).multiplyScalar(engine.getRadius() / eps);
    _right.addScaledVector(_dir, -_right.dot(_dir));
    flatToDirUnclamped(focus.x, focus.z + eps, _dir2);
    _forward.copy(_dir2).sub(_dir).multiplyScalar(engine.getRadius() / eps);
    _forward.addScaledVector(_dir, -_forward.dot(_dir));
    _cameraTangent.copy(_right).multiplyScalar(dx)
      .addScaledVector(_forward, dz);
    if (_cameraTangent.lengthSq() > 1e-8) {
      _cameraTangent.normalize().multiplyScalar(Math.hypot(dx, dz));
    }
    _camPos.copy(_target)
      .add(_cameraTangent)
      .addScaledVector(_dir, altSphere - CAMERA_BASE_CLEARANCE);

    // Drive the engine's own orbit-camera state — writing camera.position
    // directly would be overwritten by the engine's per-frame pose sync.
    engine.driveOrbitCameraTo(_target, _camPos);

    const ec = engine.getCamera();
    if (Math.abs(ec.fov - cam.fov) > 0.01) {
      ec.fov = cam.fov;
      ec.updateProjectionMatrix();
    }
  };

  const setWorldView = (active: boolean): void => {
    if (disposed || worldViewActive === active) return;
    worldViewActive = active;
    if (active) {
      // Free the engine camera from the flat RTS camera so left-drag rotates
      // the whole planet and the player can scout enemy activity.
      const focus = camControllerRef?.getFocusPosition();
      if (focus) {
        flatToDir(focus.x, focus.z, _dir);
      } else {
        _dir.set(0.2, 1, 0.2).normalize();
      }
      engine.setCameraMode('orbit');
      engine.setExternalCameraDrive(false);
      engine.setRtsMode(false);
      engine.focusCameraOnDir(_dir, 1.12, 0.16);
    } else {
      engine.setRtsMode(true);
      engine.setExternalCameraDrive(true);
      syncCamera();
    }
  };

  setFlatRayListener((ray) => {
    if (disposed || worldViewActive) return;
    const cam = flatCameraRef;
    const sphCam = engine.getCamera();
    if (!cam || !sphCam) return;

    // Recover this pick ray's screen NDC from the flat camera, then emit an
    // identical NDC ray through the sphere camera. Picking is then pixel-exact
    // for both unit meshes and the wrapped ground raycast.
    _camDir
      .copy(ray.direction)
      .applyQuaternion(_camQInv.copy(cam.quaternion).invert());
    const denom = -_camDir.z;
    const tanF = Math.tan((cam.fov * Math.PI) / 360);
    const aspectF = cam.aspect > 0 ? cam.aspect : 1;
    if (denom > 1e-4 && tanF > 1e-4) {
      const ndcX = (_camDir.x / denom) / (tanF * aspectF);
      const ndcY = (_camDir.y / denom) / tanF;
      ray.origin.copy(sphCam.position);
      const tanS = Math.tan((sphCam.fov * Math.PI) / 360);
      const aspectS = sphCam.aspect > 0 ? sphCam.aspect : 1;
      _camDir
        .set(ndcX * tanS * aspectS, ndcY * tanS, -1)
        .applyQuaternion(sphCam.quaternion)
        .normalize();
      ray.direction.copy(_camDir);
      return;
    }

    // Degenerate ray (parallel to the image plane): aim at the sphere
    // projection of a point along the flat ray as a fallback.
    const cc = camControllerRef;
    const dist = THREE.MathUtils.clamp((cc?.getZoom() ?? 60) * 1.6, 30, 200);
    _flatO.copy(ray.origin);
    _flatD.copy(ray.direction);
    _flatP.copy(_flatO).addScaledVector(_flatD, dist);
    flatToDir(_flatP.x, _flatP.z, _dir);
    const altFlatP = Math.max(0, _flatP.y - groundYAt(_flatP.x, _flatP.z));
    engine.getSurfacePointAtDir(_dir, _pos, altFlatP * vertRatio + 2);
    ray.origin.copy(sphCam.position);
    ray.direction.copy(_pos).sub(ray.origin).normalize();
  });

  // Entities spawned mid-game (knights, spell effects, ...) are added to the
  // flat scene *after* the initial reparent, so they must be adopted into the
  // engine scene continuously — otherwise the transparent flat canvas keeps
  // drawing them at flat positions, appearing as big duplicates.
  const adoptNewSceneChildren = (): void => {
    const scene = flatSceneRef;
    if (!scene) return;
    for (const child of [...scene.children]) {
      if (excludeSet.has(child) || containerSet.has(child)) continue;
      engine.getScene().add(child);
      containers.push(child);
      containerSet.add(child);
    }
  };

  const removeFrameHook = addFlatFrameListener(() => {
    if (disposed) return;
    adoptNewSceneChildren();
    warpEntities();
    if (!worldViewActive) syncCamera();
  });

  setFlatSceneListener((ctx: FlatSceneContext) => {
    if (disposed) return;
    terrainRef = ctx.terrain;
    flatCameraRef = ctx.camera;
    camControllerRef = ctx.camController;
    flatSceneRef = ctx.scene;
    excludeSet.clear();
    for (const e of ctx.exclude) excludeSet.add(e);

    // The flat renderer must be fully transparent — the planet canvas below
    // shows through and entities are drawn by the engine renderer on top.
    ctx.scene.background = null;
    ctx.renderer.setClearColor(0x000000, 0);
    ctx.terrain.group.visible = false;
    ctx.canvas.style.backgroundColor = 'transparent';

    // Reparent every entity-bearing group into the engine scene so the planet
    // renderer draws them with correct depth/occlusion.
    for (const child of [...ctx.scene.children]) {
      if (excludeSet.has(child) || containerSet.has(child)) continue;
      engine.getScene().add(child);
      containers.push(child);
      containerSet.add(child);
    }

    // The game removes entities via scene.remove(root), but reparented roots
    // now live under the engine scene — forward removals so dead units,
    // dismantled huts, etc. actually disappear instead of leaving ghosts.
    const engineScene = engine.getScene();
    const origRemove = ctx.scene.remove.bind(ctx.scene);
    ctx.scene.remove = (...objs: THREE.Object3D[]) => {
      origRemove(...objs);
      for (const o of objs) {
        engineScene.remove(o);
        const i = containers.indexOf(o);
        if (i >= 0) {
          containers.splice(i, 1);
          containerSet.delete(o);
        }
      }
      return ctx.scene;
    };
    const origClear = ctx.scene.clear.bind(ctx.scene);
    ctx.scene.clear = () => {
      origClear();
      for (const c of [...containers]) engineScene.remove(c);
      containers.length = 0;
      containerSet.clear();
      return ctx.scene;
    };

    // Wrap ground raycasts: callers pass sphere-space rays (entity meshes
    // live in sphere space). Hit the actual sphere surface, then inverse-
    // project that surface point back to flat x/z. This keeps orders glued
    // to the visible terrain on slopes — sphere relief differs from flat
    // relief, so a screen-space round-trip lands offset on hillsides.
    const terrain = ctx.terrain;
    terrain.raycastGround = (ray: THREE.Ray, out: THREE.Vector3) => {
      const hit = engine.raycastPlanetRay(ray);
      if (!hit) return null;
      _dir.copy(hit).normalize();
      // Invert the same gnomonic projection used by flatToDir above. Using
      // the previous radial inverse shifts pointer hits away from their flat
      // coordinates, most visibly on hut placement previews.
      const tangentScale = Math.tan(CAP_ANGLE) * _dir.y;
      if (tangentScale <= 1e-6) return null;
      const u01 = 0.5 + (_dir.x / tangentScale) * 0.5;
      const v01 =
        0.5 + (_dir.z / (tangentScale * projectionAspectZ)) * 0.5;
      const x = u01 * WORLD_SPAN_X - WORLD_HALF;
      const z = v01 * WORLD_SPAN_Z + WORLD_MIN_Z;
      const sample = terrain.sampleHeight(x, z);
      if (!sample) return null;
      out.set(x, sample.y, z);
      return sample;
    };
  });

  const syncTerrainRegion = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ): void => {
    if (disposed) return;
    const uMin = clamp01((minX + WORLD_HALF) / WORLD_SPAN_X);
    const uMax = clamp01((maxX + WORLD_HALF) / WORLD_SPAN_X);
    const vMin = clamp01((minZ - WORLD_MIN_Z) / WORLD_SPAN_Z);
    const vMax = clamp01((maxZ - WORLD_MIN_Z) / WORLD_SPAN_Z);
    engine.syncBastionHeightmapRegion(
      level.words,
      Math.min(uMin, uMax),
      Math.max(uMin, uMax),
      Math.min(vMin, vMax),
      Math.max(vMin, vMax),
      level.seaLevelWord,
      IMPORT_TUNING.reliefHeight,
      IMPORT_TUNING.seaLevelOffset,
    );
    // Re-conform any ground decal meshes overlapping the newly terraformed terrain
    const rMinX = Math.min(minX, maxX);
    const rMaxX = Math.max(minX, maxX);
    const rMinZ = Math.min(minZ, maxZ);
    const rMaxZ = Math.max(minZ, maxZ);
    for (const mesh of sphereConformMeshes) {
      if (!mesh.parent) {
        sphereConformMeshes.delete(mesh);
        continue;
      }
      const spec = mesh.userData?.sphereConform as SphereConformSpec | undefined;
      if (!spec) {
        sphereConformMeshes.delete(mesh);
        continue;
      }
      if (
        spec.cx + spec.radius >= rMinX &&
        spec.cx - spec.radius <= rMaxX &&
        spec.cz + spec.radius >= rMinZ &&
        spec.cz - spec.radius <= rMaxZ
      ) {
        spec.dirty = true;
      }
    }
  };

  const projectFlatToScreen = (
    x: number,
    y: number,
    z: number,
    yLift: number,
    out: THREE.Vector3,
  ): boolean => {
    if (disposed) return false;
    const sphCam = engine.getCamera();
    if (!sphCam) return false;
    flatToDir(x, z, _dir);
    const { groundY, overWater } = groundInfoAt(x, z);
    const lift = Math.max(0, y - groundY) * vertRatio + yLift;
    if (overWater) {
      _pos.copy(_dir).multiplyScalar(engine.getRadius() + lift);
    } else {
      engine.getSurfacePointAtDir(_dir, _pos, lift);
    }
    _pos.project(sphCam);
    out.copy(_pos);
    return _pos.z >= -1 && _pos.z <= 1;
  };

  const wearPathAtWorldXZ = (x: number, z: number, amount = 0.045) => {
    if (disposed) return;
    flatToDir(x, z, _dir);
    engine.wearPathAtDir(_dir, amount, 1.55);
  };

  const triggerCritterPanicAtWorldXZ = (
    x: number,
    z: number,
    radiusWorld = 28,
    duration = 5.5,
  ) => {
    if (disposed) return;
    flatToDir(x, z, _dir);
    const angRadius = Math.max(0.08, Math.min(0.65, radiusWorld / Math.max(60, engine.getRadius())));
    engine.triggerCritterPanic(_dir, angRadius, duration);
  };

  const bridge: PlanetBridge = {
    engine,
    syncTerrainRegion,
    projectFlatToScreen,
    getWeatherState: () => engine.getWeatherState(),
    setSoundEnabled: (enabled: boolean) => engine.setSoundEnabled(enabled),
    setWorldView,
    wearPathAtWorldXZ,
    triggerCritterPanicAtWorldXZ,
    debug: {
      getFlatCamera: () => flatCameraRef,
      getTerrain: () => terrainRef,
      getCamController: () => camControllerRef,
      warpRay: (ray) => warpRayToSphere(ray),
    },
    dispose: () => {
      disposed = true;
      removeFrameHook();
      setFlatRayListener(null);
      setFlatSceneListener(null);
      containers.length = 0;
      containerSet.clear();
      sphereConformMeshes.clear();
      flatCameraRef = null;
      terrainRef = null;
      camControllerRef = null;
      const win = window as unknown as Record<string, unknown>;
      if (win.__planetBridge === bridge) {
        delete win.__planetBridge;
      }
      engine.dispose();
    },
  };
  (window as unknown as Record<string, unknown>).__planetBridge = bridge;
  return bridge;
}
