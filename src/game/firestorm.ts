import * as THREE from 'three';
import {
  animateFireball3DModel,
  createFireball3DModel,
  Fireball3DVisual,
} from './firestormModel';
import { WORLD_HALF, WORLD_MAX_Z, WORLD_MIN_Z } from './levelData';
import { TerrainSystem } from './terrain';

const FIRESTORM_START_SECONDS = 180; // Starts after 3 minutes of gameplay
const FIRESTORM_BLAST_RADIUS = 5.4;
const FIRESTORM_CRATER_RADIUS = 2.8;
const FIRESTORM_FLEE_RADIUS = 12.5;
const FIRESTORM_FALL_DURATION = 1.85;

export interface FirestormCallbacks {
  onWarnGenerals: (x: number, z: number, warnRadius: number) => boolean;
  onImpact: (
    x: number,
    z: number,
    blastRadius: number,
    craterRadius: number,
    fleeRadius: number,
  ) => void;
  onFirstStormNotice: () => void;
}

export interface FirestormSystem {
  update: (delta: number, elapsed: number, callbacks: FirestormCallbacks) => void;
  reset: () => void;
  dispose: () => void;
}

interface FallingFireball {
  root: THREE.Group;
  visual: Fireball3DVisual;
  warningGroup: THREE.Group;
  warningOuter: THREE.Mesh;
  warningDisc: THREE.Mesh;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  age: number;
  duration: number;
  warnedGenerals: boolean;
}

interface ImpactExplosion {
  group: THREE.Group;
  flashSphere: THREE.Mesh;
  shockRing: THREE.Mesh;
  embers: Array<{
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
  }>;
  age: number;
  duration: number;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Environmental volcanic Firestorm hazard:
 * Begins after 3 minutes (180s), throwing sporadic 1-3 fireball volleys at random
 * dry-land locations throughout the map with randomized off-time pauses (26-58s)
 * so the hazard feels tense and dramatic without overwhelming the match.
 */
export function createFirestormSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
): FirestormSystem {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'FirestormHazardSystem';
  scene.add(rootGroup);

  // Shared geometries & materials for crisp performance & clean disposal
  const sparkGeo = new THREE.OctahedronGeometry(0.28, 0);

  const warnOuterGeo = new THREE.RingGeometry(
    FIRESTORM_BLAST_RADIUS - 0.32,
    FIRESTORM_BLAST_RADIUS,
    36,
  );
  warnOuterGeo.rotateX(-Math.PI / 2);

  const warnDiscGeo = new THREE.CircleGeometry(FIRESTORM_BLAST_RADIUS, 32);
  warnDiscGeo.rotateX(-Math.PI / 2);

  const flashGeo = new THREE.SphereGeometry(1.1, 14, 12);
  const shockRingGeo = new THREE.RingGeometry(0.65, 1.0, 32);
  shockRingGeo.rotateX(-Math.PI / 2);

  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xff9e38,
    transparent: true,
    opacity: 0.92,
  });
  const smokeEmberMat = new THREE.MeshBasicMaterial({
    color: 0x2d241f,
    transparent: true,
    opacity: 0.72,
  });

  const activeFireballs: FallingFireball[] = [];
  const activeExplosions: ImpactExplosion[] = [];

  let matchTimer = 0;
  let announcedFirstStorm = false;
  let nextVolleyAt = FIRESTORM_START_SECONDS + randomRange(2, 14);
  let pendingInVolley = 0;
  let nextDropInVolleyTimer = 0;

  const pickRandomDryLandPoint = (): THREE.Vector3 | null => {
    const margin = 9.0;
    const minX = -(WORLD_HALF - margin);
    const maxX = WORLD_HALF - margin;
    const minZ = WORLD_MIN_Z + margin;
    const maxZ = WORLD_MAX_Z - margin;
    const map = terrain.getLevelMap();
    const minDryWord = map.seaLevelWord + 22;

    for (let attempt = 0; attempt < 36; attempt++) {
      const rx = randomRange(minX, maxX);
      const rz = randomRange(minZ, maxZ);
      const sample = terrain.sampleHeight(rx, rz);
      if (sample && sample.walkable && sample.word >= minDryWord) {
        return new THREE.Vector3(rx, sample.y, rz);
      }
    }
    return null;
  };

  const spawnFallingFireball = (targetPos: THREE.Vector3) => {
    const visual = createFireball3DModel(1.48);
    const fbGroup = visual.group;

    // Angled meteor trajectory from high sky so the full 3D low-poly flame tail streaks visibly
    const driftX = randomRange(-15, 15);
    const driftZ = randomRange(-15, 15);
    const startPos = new THREE.Vector3(
      targetPos.x + driftX,
      targetPos.y + 44,
      targetPos.z + driftZ,
    );
    fbGroup.position.copy(startPos);

    // Orient blazing white-gold core (+Z) directly toward landing point
    fbGroup.lookAt(targetPos);

    // Pulsing ground danger ring where the fireball will strike
    const warningGroup = new THREE.Group();
    warningGroup.position.set(targetPos.x, targetPos.y + 0.14, targetPos.z);

    const warnOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff621f,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const warnDiscMat = new THREE.MeshBasicMaterial({
      color: 0xff3b12,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    const warningOuter = new THREE.Mesh(warnOuterGeo, warnOuterMat);
    const warningDisc = new THREE.Mesh(warnDiscGeo, warnDiscMat);
    warningGroup.add(warningDisc, warningOuter);

    rootGroup.add(fbGroup, warningGroup);

    activeFireballs.push({
      root: fbGroup,
      visual,
      warningGroup,
      warningOuter,
      warningDisc,
      startPos,
      targetPos: targetPos.clone(),
      age: 0,
      duration: FIRESTORM_FALL_DURATION + randomRange(-0.2, 0.25),
      warnedGenerals: false,
    });
  };

  const spawnExplosionAndScorch = (pos: THREE.Vector3) => {
    const expGroup = new THREE.Group();
    const s = terrain.sampleHeight(pos.x, pos.z);
    const groundY = s ? s.y : pos.y;
    expGroup.position.set(pos.x, groundY + 0.18, pos.z);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const flashSphere = new THREE.Mesh(flashGeo, flashMat);

    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1a,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockRing = new THREE.Mesh(shockRingGeo, shockMat);
    shockRing.position.y = 0.08;

    expGroup.add(flashSphere, shockRing);

    const embers: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(
        sparkGeo,
        i % 3 === 0 ? smokeEmberMat : emberMat,
      );
      const angle = (i / 12) * Math.PI * 2 + randomRange(-0.22, 0.22);
      const spd = randomRange(4.2, 9.8);
      const vy = randomRange(6.5, 13.2);
      mesh.position.set(
        Math.cos(angle) * 0.4,
        randomRange(0.2, 0.7),
        Math.sin(angle) * 0.4,
      );
      mesh.scale.setScalar(randomRange(0.75, 1.55));
      expGroup.add(mesh);
      embers.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * spd, vy, Math.sin(angle) * spd),
      });
    }

    rootGroup.add(expGroup);
    activeExplosions.push({
      group: expGroup,
      flashSphere,
      shockRing,
      embers,
      age: 0,
      duration: 1.05,
    });
  };

  const cleanupFireball = (fb: FallingFireball) => {
    rootGroup.remove(fb.root);
    rootGroup.remove(fb.warningGroup);
    (fb.warningOuter.material as THREE.Material).dispose();
    (fb.warningDisc.material as THREE.Material).dispose();
  };

  const cleanupExplosion = (exp: ImpactExplosion) => {
    rootGroup.remove(exp.group);
    (exp.flashSphere.material as THREE.Material).dispose();
    (exp.shockRing.material as THREE.Material).dispose();
  };

  const clearAllActive = () => {
    while (activeFireballs.length > 0) {
      cleanupFireball(activeFireballs.pop()!);
    }
    while (activeExplosions.length > 0) {
      cleanupExplosion(activeExplosions.pop()!);
    }
  };

  const reset = () => {
    clearAllActive();
    matchTimer = 0;
    announcedFirstStorm = false;
    nextVolleyAt = FIRESTORM_START_SECONDS + randomRange(2, 14);
    pendingInVolley = 0;
    nextDropInVolleyTimer = 0;
  };

  const update = (
    delta: number,
    elapsed: number,
    callbacks: FirestormCallbacks,
  ) => {
    const dt = Math.min(delta, 0.08);
    matchTimer += dt;

    // Schedule sporadic random Firestorm volleys starting at 3 minutes (180s)
    if (matchTimer >= FIRESTORM_START_SECONDS) {
      if (pendingInVolley <= 0 && matchTimer >= nextVolleyAt) {
        // Weighted gentle volley size: mostly 1-2 meteors, occasionally 3
        const roll = Math.random();
        pendingInVolley = roll < 0.52 ? 1 : roll < 0.86 ? 2 : 3;
        nextDropInVolleyTimer = 0;
        // Randomized off-time pause between strikes (26-58 seconds) so it never overdoes it
        nextVolleyAt = matchTimer + randomRange(26, 58);

        if (!announcedFirstStorm) {
          announcedFirstStorm = true;
          callbacks.onFirstStormNotice();
        }
      }

      if (pendingInVolley > 0) {
        nextDropInVolleyTimer -= dt;
        if (nextDropInVolleyTimer <= 0) {
          const target = pickRandomDryLandPoint();
          if (target) {
            spawnFallingFireball(target);
          }
          pendingInVolley--;
          nextDropInVolleyTimer = randomRange(0.65, 1.55);
        }
      }
    }

    // Update descending fireballs
    for (let i = activeFireballs.length - 1; i >= 0; i--) {
      const fb = activeFireballs[i];
      fb.age += dt;
      const t = Math.min(1, fb.age / fb.duration);
      // Smooth gravity acceleration curve
      const easeT = t * t * 0.55 + t * 0.45;

      fb.root.position.lerpVectors(fb.startPos, fb.targetPos, easeT);
      fb.root.lookAt(fb.targetPos);
      animateFireball3DModel(fb.visual, elapsed);

      // Pulse ground danger ring sharply as meteor closes in
      const pulse = 0.85 + Math.sin(elapsed * 16) * 0.15;
      fb.warningOuter.scale.setScalar(0.45 + easeT * 0.55);
      (fb.warningOuter.material as THREE.MeshBasicMaterial).opacity =
        (0.35 + easeT * 0.55) * pulse;
      (fb.warningDisc.material as THREE.MeshBasicMaterial).opacity =
        0.08 + easeT * 0.2;

      // Early warning so Generals near the landing spot start fleeing right away
      if (!fb.warnedGenerals && t >= 0.22) {
        fb.warnedGenerals = true;
        callbacks.onWarnGenerals(
          fb.targetPos.x,
          fb.targetPos.z,
          FIRESTORM_FLEE_RADIUS,
        );
      }

      if (t >= 1) {
        const impactPos = fb.targetPos.clone();
        cleanupFireball(fb);
        activeFireballs.splice(i, 1);

        callbacks.onImpact(
          impactPos.x,
          impactPos.z,
          FIRESTORM_BLAST_RADIUS,
          FIRESTORM_CRATER_RADIUS,
          FIRESTORM_FLEE_RADIUS,
        );
        spawnExplosionAndScorch(impactPos);
      }
    }

    // Update impact explosions
    for (let i = activeExplosions.length - 1; i >= 0; i--) {
      const exp = activeExplosions[i];
      exp.age += dt;
      const t = Math.min(1, exp.age / exp.duration);

      const flashScale = 1 + t * 4.4;
      exp.flashSphere.scale.setScalar(flashScale);
      (exp.flashSphere.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, (1 - t * 1.45) * 0.9);

      const ringScale = 0.8 + t * (FIRESTORM_BLAST_RADIUS * 1.15);
      exp.shockRing.scale.setScalar(ringScale);
      (exp.shockRing.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, (1 - t) * 0.85);

      for (const e of exp.embers) {
        e.vel.y -= 21 * dt;
        e.mesh.position.addScaledVector(e.vel, dt);
        if (e.mesh.position.y < 0.08) {
          e.mesh.position.y = 0.08;
          e.vel.x *= 0.6;
          e.vel.z *= 0.6;
          e.vel.y = 0;
        }
        e.mesh.rotation.x += dt * 7;
        e.mesh.rotation.y += dt * 5;
        e.mesh.scale.setScalar(Math.max(0.05, (1 - t) * 1.15));
      }

      if (t >= 1) {
        cleanupExplosion(exp);
        activeExplosions.splice(i, 1);
      }
    }
  };

  const dispose = () => {
    clearAllActive();
    scene.remove(rootGroup);
    sparkGeo.dispose();
    warnOuterGeo.dispose();
    warnDiscGeo.dispose();
    flashGeo.dispose();
    shockRingGeo.dispose();
    emberMat.dispose();
    smokeEmberMat.dispose();
  };

  return {
    update,
    reset,
    dispose,
  };
}
