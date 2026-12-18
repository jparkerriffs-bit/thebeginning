import * as THREE from 'three';
import { WORLD_HALF, WORLD_MAX_Z, WORLD_MIN_Z } from './levelData';
import { TerrainSystem } from './terrain';

export interface AmbientSpawnClearPoint {
  x: number;
  z: number;
}

export interface AmbientPropsSystem {
  update: (delta: number, elapsed: number) => void;
  rebuildForMap: (clearPoints: AmbientSpawnClearPoint[]) => void;
  dispose: () => void;
}

interface TombstoneSpot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  scale: number;
  topWorldY: number;
}

interface CrowAgent {
  mode: 'soar' | 'perch';
  // Soaring state
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseAlt: number;
  angularSpeed: number;
  angle: number;
  bobPhase: number;
  flapPhase: number;
  flapSpeed: number;
  // Perched state
  tombIndex: number;
  headTurn: number;
  headTurnTarget: number;
  nextLookTimer: number;
  hopTimer: number;
}

const MAX_TOMBSTONES = 36;
const SOARING_CROW_COUNT = 16;
const PERCHED_CROW_COUNT = 6;
const TOTAL_CROW_COUNT = SOARING_CROW_COUNT + PERCHED_CROW_COUNT;

// Pre-allocated scratch helpers (zero per-frame GC allocations)
const _dummy = new THREE.Object3D();
const _wingDummy = new THREE.Object3D();
const _color = new THREE.Color();
const _quat = new THREE.Quaternion();
const _wingQuat = new THREE.Quaternion();
const _wingOffset = new THREE.Vector3();
const _euler = new THREE.Euler();

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds an arched Gothic/Norse headstone slab geometry pivoted at bottom-center (y = 0).
 */
function createHeadstoneSlabGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = 0.42;
  const straightH = 0.96;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, straightH);
  shape.absarc(0, straightH, hw, 0, Math.PI, false);
  shape.lineTo(-hw, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.11);
  return geo;
}

/**
 * Builds a sleek triangular raven wing geometry extending along +X from the shoulder at x = 0.
 */
function createCrowWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.14);
  shape.lineTo(side * 0.52, 0.08);
  shape.lineTo(side * 0.92, -0.12);
  shape.lineTo(side * 0.58, -0.2);
  shape.lineTo(side * 0.24, -0.14);
  shape.lineTo(0, -0.16);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  // Lay flat in XZ plane so Z-rotation flaps wings naturally up & down
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Builds a compact raven body (torso + tail wedge + head/beak) merged into a single BufferGeometry
 * using simple indexed vertices for 1-draw-call instancing.
 */
function createCrowBodyGeometry(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(0.16, 0.88, 6);
  geo.rotateX(Math.PI / 2); // beak/front points toward +Z
  return geo;
}

/**
 * Lightweight dark-fantasy ambient world props:
 * - Weathered mossy Norse/Gothic tombstones scattered naturally in small clusters & hills
 *   (4 InstancedMeshes total, grounded bottom-center, clear of all spawn areas).
 * - Flocks of dark ravens/crows circling smoothly overhead with alternating wingbeats & glides,
 *   plus perched crows atop tombstones scanning the battlefield (3 InstancedMeshes total).
 */
export function createAmbientPropsSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
  initialClearPoints: AmbientSpawnClearPoint[],
): AmbientPropsSystem {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'AmbientTombstonesAndCrows';
  scene.add(rootGroup);

  // --- 1. TOMBSTONE INSTANCED MESHES (4 draw calls total for all tombstones) ---
  const plinthGeo = new THREE.BoxGeometry(1.16, 0.24, 0.62);
  plinthGeo.translate(0, 0.12, 0);

  const slabGeo = createHeadstoneSlabGeometry();
  slabGeo.translate(0, 0.22, 0);

  const crestGeo = new THREE.BoxGeometry(0.42, 0.11, 0.08);
  crestGeo.translate(0, 0.96, 0.13);

  const moundGeo = new THREE.SphereGeometry(0.66, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
  moundGeo.scale(0.95, 0.34, 1.35);
  moundGeo.translate(0, 0, 0.78);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x4b514c,
    roughness: 0.94,
    metalness: 0.04,
  });

  const slabMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // tinted per-instance for natural granite weathering
    roughness: 0.86,
    metalness: 0.06,
  });

  const crestMat = new THREE.MeshStandardMaterial({
    color: 0x9aa29d,
    roughness: 0.68,
    metalness: 0.1,
  });

  const moundMat = new THREE.MeshStandardMaterial({
    color: 0x3b4a33,
    roughness: 0.96,
    metalness: 0.02,
  });

  const plinthMesh = new THREE.InstancedMesh(plinthGeo, plinthMat, MAX_TOMBSTONES);
  const slabMesh = new THREE.InstancedMesh(slabGeo, slabMat, MAX_TOMBSTONES);
  const crestMesh = new THREE.InstancedMesh(crestGeo, crestMat, MAX_TOMBSTONES);
  const moundMesh = new THREE.InstancedMesh(moundGeo, moundMat, MAX_TOMBSTONES);

  for (const m of [plinthMesh, slabMesh, crestMesh, moundMesh]) {
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    rootGroup.add(m);
  }

  // --- 2. CROW INSTANCED MESHES (3 draw calls total for all 22 crows) ---
  const crowBodyGeo = createCrowBodyGeometry();
  const leftWingGeo = createCrowWingGeometry(-1);
  const rightWingGeo = createCrowWingGeometry(1);

  const crowBodyMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.48,
    metalness: 0.16,
  });

  const crowWingMat = new THREE.MeshStandardMaterial({
    color: 0x10131a,
    roughness: 0.58,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  const crowBodyMesh = new THREE.InstancedMesh(
    crowBodyGeo,
    crowBodyMat,
    TOTAL_CROW_COUNT,
  );
  const crowLeftWingMesh = new THREE.InstancedMesh(
    leftWingGeo,
    crowWingMat,
    TOTAL_CROW_COUNT,
  );
  const crowRightWingMesh = new THREE.InstancedMesh(
    rightWingGeo,
    crowWingMat,
    TOTAL_CROW_COUNT,
  );

  for (const m of [crowBodyMesh, crowLeftWingMesh, crowRightWingMesh]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    m.count = 0;
    rootGroup.add(m);
  }

  const tombstones: TombstoneSpot[] = [];
  const crows: CrowAgent[] = [];

  const rebuildForMap = (clearPoints: AmbientSpawnClearPoint[]) => {
    tombstones.length = 0;
    crows.length = 0;

    const map = terrain.getLevelMap();
    const minLandWord = map.seaLevelWord + 125;
    const rng = seededRandom(0x5e7d21b9 ^ ((map.words[4096] ?? 0) * 31));

    const isClearOfSpawns = (x: number, z: number): boolean => {
      for (const cp of clearPoints) {
        if (Math.hypot(x - cp.x, z - cp.z) < 14.5) return false;
      }
      return true;
    };

    const isTooCloseToTomb = (x: number, z: number, minDist: number): boolean => {
      for (const t of tombstones) {
        if (Math.hypot(x - t.x, z - t.z) < minDist) return false;
      }
      return true;
    };

    const marginX = 16;
    const marginZ = 16;

    // Scatter atmospheric small clusters (2-3 tombstones) & lone hillside headstones
    for (let attempt = 0; attempt < 260 && tombstones.length < MAX_TOMBSTONES; attempt++) {
      const cx = -WORLD_HALF + marginX + rng() * (WORLD_HALF * 2 - marginX * 2);
      const cz = WORLD_MIN_Z + marginZ + rng() * (WORLD_MAX_Z - WORLD_MIN_Z - marginZ * 2);

      const sample = terrain.sampleHeight(cx, cz);
      if (!sample || !sample.walkable || sample.word < minLandWord) continue;
      if (sample.normal.y < 0.84) continue;
      if (!isClearOfSpawns(cx, cz)) continue;
      if (!isTooCloseToTomb(cx, cz, 12.0)) continue;

      // Place 1 to 3 tombstones in a weathered cluster
      const clusterSize = rng() < 0.55 ? 2 : rng() < 0.8 ? 3 : 1;
      const baseRot = rng() * Math.PI * 2;

      for (let c = 0; c < clusterSize && tombstones.length < MAX_TOMBSTONES; c++) {
        const tx = c === 0 ? cx : cx + (rng() - 0.5) * 4.4;
        const tz = c === 0 ? cz : cz + (rng() - 0.5) * 4.4;
        const ts = c === 0 ? sample : terrain.sampleHeight(tx, tz);
        if (!ts || !ts.walkable || ts.word < minLandWord || ts.normal.y < 0.82) {
          continue;
        }
        if (c > 0 && !isTooCloseToTomb(tx, tz, 1.95)) continue;

        const scale = 0.82 + rng() * 0.34;
        const rotY = baseRot + (rng() - 0.5) * 0.55;
        const tiltX = (rng() - 0.5) * 0.16;
        const tiltZ = (rng() - 0.5) * 0.2;

        tombstones.push({
          x: tx,
          y: ts.y - 0.04,
          z: tz,
          rotY,
          tiltX,
          tiltZ,
          scale,
          topWorldY: ts.y - 0.04 + 1.62 * scale,
        });
      }
    }

    // Upload tombstone matrices once (0 per-frame cost!)
    for (let i = 0; i < tombstones.length; i++) {
      const t = tombstones[i];
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(t.tiltX, t.rotY, t.tiltZ);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();

      plinthMesh.setMatrixAt(i, _dummy.matrix);
      slabMesh.setMatrixAt(i, _dummy.matrix);
      crestMesh.setMatrixAt(i, _dummy.matrix);

      // Keep earth mound flat on terrain slope
      _dummy.rotation.set(0, t.rotY, 0);
      _dummy.updateMatrix();
      moundMesh.setMatrixAt(i, _dummy.matrix);

      // Subtle granite shade variation per tombstone
      const shade = 0.42 + rng() * 0.16;
      _color.setRGB(shade * 0.96, shade * 1.0, shade * 0.95);
      slabMesh.setColorAt(i, _color);
    }

    plinthMesh.count = tombstones.length;
    slabMesh.count = tombstones.length;
    crestMesh.count = tombstones.length;
    moundMesh.count = tombstones.length;
    plinthMesh.instanceMatrix.needsUpdate = true;
    slabMesh.instanceMatrix.needsUpdate = true;
    crestMesh.instanceMatrix.needsUpdate = true;
    moundMesh.instanceMatrix.needsUpdate = true;
    if (slabMesh.instanceColor) {
      slabMesh.instanceColor.needsUpdate = true;
    }

    // Spawn circling crow flocks centered over tombstones / high islands
    const flockCenters: Array<{ x: number; z: number; baseY: number }> = [];
    for (let i = 0; i < tombstones.length && flockCenters.length < 5; i += Math.max(1, Math.floor(tombstones.length / 5))) {
      const t = tombstones[i];
      flockCenters.push({ x: t.x, z: t.z, baseY: t.y });
    }
    if (flockCenters.length === 0) {
      flockCenters.push({ x: 0, z: (WORLD_MIN_Z + WORLD_MAX_Z) * 0.5, baseY: map.waterY + 3 });
    }

    for (let i = 0; i < SOARING_CROW_COUNT; i++) {
      const fc = flockCenters[i % flockCenters.length];
      const cw = i % 2 === 0 ? 1 : -1;
      crows.push({
        mode: 'soar',
        centerX: fc.x + (rng() - 0.5) * 14,
        centerZ: fc.z + (rng() - 0.5) * 14,
        radiusX: 11 + rng() * 14,
        radiusZ: 9 + rng() * 13,
        baseAlt: Math.max(map.waterY + 9.5, fc.baseY + 8.5) + rng() * 6.5,
        angularSpeed: cw * (0.28 + rng() * 0.18),
        angle: rng() * Math.PI * 2,
        bobPhase: rng() * Math.PI * 2,
        flapPhase: rng() * Math.PI * 2,
        flapSpeed: 9.5 + rng() * 2.5,
        tombIndex: -1,
        headTurn: 0,
        headTurnTarget: 0,
        nextLookTimer: 0,
        hopTimer: 0,
      });
    }

    // Spawn up to PERCHED_CROW_COUNT crows perched atop tombstones
    const usedTombs = new Set<number>();
    const perchCount = Math.min(PERCHED_CROW_COUNT, tombstones.length);
    for (let i = 0; i < perchCount; i++) {
      let idx = Math.floor((i * tombstones.length) / perchCount);
      while (usedTombs.has(idx) && usedTombs.size < tombstones.length) {
        idx = (idx + 1) % tombstones.length;
      }
      usedTombs.add(idx);
      crows.push({
        mode: 'perch',
        centerX: 0,
        centerZ: 0,
        radiusX: 0,
        radiusZ: 0,
        baseAlt: 0,
        angularSpeed: 0,
        angle: rng() * Math.PI * 2,
        bobPhase: rng() * Math.PI * 2,
        flapPhase: 0,
        flapSpeed: 0,
        tombIndex: idx,
        headTurn: rng() * Math.PI * 2,
        headTurnTarget: rng() * Math.PI * 2,
        nextLookTimer: 1.2 + rng() * 3.0,
        hopTimer: 0,
      });
    }

    crowBodyMesh.count = crows.length;
    crowLeftWingMesh.count = crows.length;
    crowRightWingMesh.count = crows.length;
  };

  rebuildForMap(initialClearPoints);

  const update = (delta: number, elapsed: number) => {
    const dt = Math.min(delta, 0.08);
    if (crows.length === 0) return;

    for (let i = 0; i < crows.length; i++) {
      const c = crows[i];

      if (c.mode === 'soar') {
        c.angle += c.angularSpeed * dt;

        const cosA = Math.cos(c.angle);
        const sinA = Math.sin(c.angle);
        const x = c.centerX + cosA * c.radiusX;
        const z = c.centerZ + sinA * c.radiusZ;
        const y = c.baseAlt + Math.sin(elapsed * 0.95 + c.bobPhase) * 1.15;

        // Tangent direction along ellipse
        const vx = -sinA * c.radiusX * c.angularSpeed;
        const vz = cosA * c.radiusZ * c.angularSpeed;
        const yaw = Math.atan2(vx, vz);
        const bank = c.angularSpeed > 0 ? -0.26 : 0.26;
        const pitch = -Math.cos(elapsed * 0.95 + c.bobPhase) * 0.1;

        // Alternate rhythmic wingbeat bursts with serene gliding stretches
        const cycle = (elapsed * 0.42 + c.flapPhase) % 3.2;
        const isFlapping = cycle < 1.35;
        const flapAngle = isFlapping
          ? Math.sin(elapsed * c.flapSpeed + c.flapPhase) * 0.68
          : 0.12 + Math.sin(elapsed * 1.4 + c.bobPhase) * 0.05;

        _euler.set(pitch, yaw, bank, 'YXZ');
        _quat.setFromEuler(_euler);

        // Body matrix
        _dummy.position.set(x, y, z);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(0.92, 0.85, 1.05);
        _dummy.updateMatrix();
        crowBodyMesh.setMatrixAt(i, _dummy.matrix);

        // Left wing matrix (shoulder offset + flap around local Z)
        _wingOffset.set(-0.08, 0.02, 0.04).applyQuaternion(_quat);
        _euler.set(0, 0, -flapAngle, 'YXZ');
        _wingQuat.copy(_quat).multiply(_wingDummy.quaternion.setFromEuler(_euler));
        _dummy.position.set(x + _wingOffset.x, y + _wingOffset.y, z + _wingOffset.z);
        _dummy.quaternion.copy(_wingQuat);
        _dummy.scale.setScalar(1.0);
        _dummy.updateMatrix();
        crowLeftWingMesh.setMatrixAt(i, _dummy.matrix);

        // Right wing matrix
        _wingOffset.set(0.08, 0.02, 0.04).applyQuaternion(_quat);
        _euler.set(0, 0, flapAngle, 'YXZ');
        _wingQuat.copy(_quat).multiply(_wingDummy.quaternion.setFromEuler(_euler));
        _dummy.position.set(x + _wingOffset.x, y + _wingOffset.y, z + _wingOffset.z);
        _dummy.quaternion.copy(_wingQuat);
        _dummy.scale.setScalar(1.0);
        _dummy.updateMatrix();
        crowRightWingMesh.setMatrixAt(i, _dummy.matrix);
      } else {
        // Perched crow sitting on top of a tombstone, occasionally glancing around
        const tomb = tombstones[c.tombIndex];
        if (!tomb) continue;

        c.nextLookTimer -= dt;
        if (c.nextLookTimer <= 0) {
          c.headTurnTarget = tomb.rotY + (Math.random() - 0.5) * 2.2;
          c.nextLookTimer = 1.8 + Math.random() * 3.4;
          if (Math.random() < 0.28) {
            c.hopTimer = 0.24;
          }
        }
        c.headTurn += (c.headTurnTarget - c.headTurn) * Math.min(1, dt * 6);
        let hopY = 0;
        if (c.hopTimer > 0) {
          c.hopTimer = Math.max(0, c.hopTimer - dt);
          hopY = Math.sin((c.hopTimer / 0.24) * Math.PI) * 0.22;
        }

        const px = tomb.x;
        const py = tomb.topWorldY + 0.16 + hopY;
        const pz = tomb.z;

        _euler.set(-0.22, c.headTurn, 0, 'YXZ');
        _quat.setFromEuler(_euler);

        _dummy.position.set(px, py, pz);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(0.82, 0.82, 0.86);
        _dummy.updateMatrix();
        crowBodyMesh.setMatrixAt(i, _dummy.matrix);

        // Folded wings tucked neatly at sides (or brief flutter during hop)
        const foldFlap = hopY > 0.01 ? 0.35 : -1.05;
        _wingOffset.set(-0.08, 0.0, -0.02).applyQuaternion(_quat);
        _euler.set(0.25, 0.3, -foldFlap, 'YXZ');
        _wingQuat.copy(_quat).multiply(_wingDummy.quaternion.setFromEuler(_euler));
        _dummy.position.set(px + _wingOffset.x, py + _wingOffset.y, pz + _wingOffset.z);
        _dummy.quaternion.copy(_wingQuat);
        _dummy.scale.set(0.56, 0.65, 0.68);
        _dummy.updateMatrix();
        crowLeftWingMesh.setMatrixAt(i, _dummy.matrix);

        _wingOffset.set(0.08, 0.0, -0.02).applyQuaternion(_quat);
        _euler.set(0.25, -0.3, foldFlap, 'YXZ');
        _wingQuat.copy(_quat).multiply(_wingDummy.quaternion.setFromEuler(_euler));
        _dummy.position.set(px + _wingOffset.x, py + _wingOffset.y, pz + _wingOffset.z);
        _dummy.quaternion.copy(_wingQuat);
        _dummy.scale.set(0.56, 0.65, 0.68);
        _dummy.updateMatrix();
        crowRightWingMesh.setMatrixAt(i, _dummy.matrix);
      }
    }

    crowBodyMesh.instanceMatrix.needsUpdate = true;
    crowLeftWingMesh.instanceMatrix.needsUpdate = true;
    crowRightWingMesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(rootGroup);
    plinthMesh.dispose();
    slabMesh.dispose();
    crestMesh.dispose();
    moundMesh.dispose();
    crowBodyMesh.dispose();
    crowLeftWingMesh.dispose();
    crowRightWingMesh.dispose();
    plinthGeo.dispose();
    slabGeo.dispose();
    crestGeo.dispose();
    moundGeo.dispose();
    plinthMat.dispose();
    slabMat.dispose();
    crestMat.dispose();
    moundMat.dispose();
    crowBodyGeo.dispose();
    leftWingGeo.dispose();
    rightWingGeo.dispose();
    crowBodyMat.dispose();
    crowWingMat.dispose();
  };

  return {
    update,
    rebuildForMap,
    dispose,
  };
}
