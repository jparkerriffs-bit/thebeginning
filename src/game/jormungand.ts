import * as THREE from 'three';
import {
  buildJormungandHead,
  buildSerpentBodySegmentGeo,
  buildSerpentDorsalFinGeo,
  buildSerpentFlankRuneGeo,
} from './jormungandModel';
import { WORLD_HALF, WORLD_MAX_Z, WORLD_MIN_Z, WORLD_NORTH_SHIFT } from './levelData';
import { TerrainSystem } from './terrain';

export interface JormungandTargetPoint {
  x: number;
  z: number;
}

export interface JormungandUpdateContext {
  buildings: JormungandTargetPoint[];
  units: JormungandTargetPoint[];
  onShoreRaidStart?: (shoreX: number, shoreZ: number) => void;
  onShoreFirePulse?: (
    impactX: number,
    impactZ: number,
    fireRadius: number,
    maxBuildingsToDestroy: number,
  ) => { buildingsDestroyed: number };
}

export interface JormungandSystem {
  update: (
    delta: number,
    elapsed: number,
    context?: JormungandUpdateContext,
  ) => void;
  reset: () => void;
  dispose: () => void;
}

// High-density overlapping spine so Jörmungandr forms one seamless continuous
// serpent body through tight dives, ocean coils, and overland slithering.
const BODY_SEGMENT_COUNT = 54;
const SPINE_COUNT = 48;
const RUNE_SEGMENT_COUNT = 46;
const AURA_SHARD_COUNT = 22;
const FOAM_RING_COUNT = 12;
const FLAME_PARTICLE_COUNT = 44;

// Constant arc-length trail sampling (head at arc=0, neck at 0.58, coils every 0.54u)
const HEAD_NECK_OFFSET = 0.58;
const SEGMENT_ARC_SPACING = 0.54;
const TRAIL_CAP = 720;
const TRAIL_MIN_STEP = 0.22;

type SerpentHabitat =
  | 'sky_soar'
  | 'dive_to_ocean'
  | 'ocean_swim'
  | 'land_slither'
  | 'breach_to_sky';

interface TrailSample {
  x: number;
  y: number;
  z: number;
  arc: number;
  groundHug: number; // 0 = airborne/water-free, 1 = hugging terrain surface
}

interface SplashRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  x: number;
  y: number;
  z: number;
  startScale: number;
  endScale: number;
}

// Pre-allocated scratch helpers (zero per-frame GC allocations)
const _dummy = new THREE.Object3D();
const _segPos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _segUp = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _mouthWorld = new THREE.Vector3();
const _flameDir = new THREE.Vector3();
const _flameRight = new THREE.Vector3();
const _flameUp = new THREE.Vector3();
const _flamePos = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _headVel = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Atmospheric 3D World Serpent (Jörmungandr):
 *  - Seamless 54-segment interlocking crystalline spine tracked along a
 *    constant-arc-length 3D trail (zero gaps or detached floating pieces)
 *  - Fluidly cycles between:
 *      1) High atmospheric sky soaring — periodically opening its jaw to breathe
 *         a dramatic sweeping stream of molten fire & glowing embers into the air
 *      2) Graceful dives from the sky directly into the ocean with foaming splashes
 *      3) Floating & swimming half-submerged through the ocean waves (dipping under
 *         and cresting back out with sea-foam wake rings)
 *      4) Breaching onto land to slither sinuously across hills and valleys before
 *         rearing back into the clouds or plunging back into the sea
 */
export function createJormungandSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
): JormungandSystem {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'JormungandSkySerpent';
  rootGroup.visible = true;
  scene.add(rootGroup);

  // Stylized Low-Poly Crystalline Materials
  const scaleMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.26,
    flatShading: true,
  });

  const dorsalFinMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0x165e73,
    emissiveIntensity: 0.5,
    roughness: 0.26,
    metalness: 0.16,
    flatShading: true,
  });

  const flankRuneMat = new THREE.MeshBasicMaterial({
    color: 0x52f8ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const auraShardMat = new THREE.MeshBasicMaterial({
    color: 0x7efeff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 1. Instanced interlocking faceted crystalline serpent coils (1 draw call)
  const bodyGeo = buildSerpentBodySegmentGeo();
  const bodyMesh = new THREE.InstancedMesh(
    bodyGeo,
    scaleMat,
    BODY_SEGMENT_COUNT,
  );
  bodyMesh.castShadow = false;
  bodyMesh.receiveShadow = false;
  bodyMesh.frustumCulled = false;
  rootGroup.add(bodyMesh);

  // 2. Instanced glowing Norse rune lines & diamonds along both flanks
  const flankRuneGeo = buildSerpentFlankRuneGeo();
  const flankRuneMesh = new THREE.InstancedMesh(
    flankRuneGeo,
    flankRuneMat,
    RUNE_SEGMENT_COUNT,
  );
  flankRuneMesh.castShadow = false;
  flankRuneMesh.receiveShadow = false;
  flankRuneMesh.frustumCulled = false;
  flankRuneMesh.renderOrder = 4;
  rootGroup.add(flankRuneMesh);

  // 3. Instanced jagged swept-back dorsal fin crest along the spine
  const spineGeo = buildSerpentDorsalFinGeo();
  const spineMesh = new THREE.InstancedMesh(spineGeo, dorsalFinMat, SPINE_COUNT);
  spineMesh.castShadow = false;
  spineMesh.receiveShadow = false;
  spineMesh.frustumCulled = false;
  rootGroup.add(spineMesh);

  // 4. Instanced subtle arcane sea-mist / storm crystal shards orbiting the coils
  const auraShardGeo = new THREE.OctahedronGeometry(0.16, 0);
  auraShardGeo.scale(0.55, 0.55, 1.8);
  const auraShardMesh = new THREE.InstancedMesh(
    auraShardGeo,
    auraShardMat,
    AURA_SHARD_COUNT,
  );
  auraShardMesh.castShadow = false;
  auraShardMesh.receiveShadow = false;
  auraShardMesh.frustumCulled = false;
  auraShardMesh.renderOrder = 5;
  rootGroup.add(auraShardMesh);

  // 5. Sculpted Low-Poly Horned, Fanged Dragon Head
  const headParts = buildJormungandHead();
  const headGroup = headParts.headGroup;
  const lowerJaw = headParts.lowerJawGroup;
  rootGroup.add(headGroup);

  // 6. Pool of expanding ocean splash & wake foam rings
  const foamGeo = new THREE.RingGeometry(0.75, 1.65, 22);
  foamGeo.rotateX(-Math.PI / 2);
  const splashRings: SplashRing[] = [];
  for (let i = 0; i < FOAM_RING_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6f8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(foamGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 3;
    rootGroup.add(mesh);
    splashRings.push({
      mesh,
      mat,
      active: false,
      age: 0,
      duration: 1.6,
      x: 0,
      y: 0,
      z: 0,
      startScale: 0.7,
      endScale: 3.4,
    });
  }
  let splashCursor = 0;

  const spawnSplashRing = (
    x: number,
    waterY: number,
    z: number,
    startScale: number,
    endScale: number,
    duration: number,
  ) => {
    const ring = splashRings[splashCursor];
    splashCursor = (splashCursor + 1) % FOAM_RING_COUNT;
    ring.active = true;
    ring.age = 0;
    ring.duration = duration;
    ring.x = x;
    ring.y = waterY + 0.32;
    ring.z = z;
    ring.startScale = startScale;
    ring.endScale = endScale;
    ring.mesh.visible = true;
    ring.mesh.position.set(ring.x, ring.y, ring.z);
    ring.mesh.scale.setScalar(startScale);
    ring.mat.opacity = 0.62;
  };

  // 7. Instanced Atmospheric Aerial Fire-Breath Plume (warm molten dragonfire + ember sparks)
  const flameGeo = new THREE.OctahedronGeometry(0.62, 0);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameMesh = new THREE.InstancedMesh(
    flameGeo,
    flameMat,
    FLAME_PARTICLE_COUNT,
  );
  flameMesh.visible = false;
  flameMesh.frustumCulled = false;
  flameMesh.castShadow = false;
  flameMesh.receiveShadow = false;
  flameMesh.renderOrder = 6;

  const flameTint = new THREE.Color();
  for (let i = 0; i < FLAME_PARTICLE_COUNT; i++) {
    const t = i / (FLAME_PARTICLE_COUNT - 1);
    if (t < 0.2) {
      flameTint.setHex(0xfff6c8); // white-gold incandescent core at jaws
    } else if (t < 0.55) {
      flameTint.setHex(0xff8e24); // blazing dragonfire amber-orange
    } else if (t < 0.82) {
      flameTint.setHex(0xe83b16); // deep molten crimson flame tongues
    } else {
      flameTint.setHex(0xffc952); // drifting golden sparks/embers
    }
    flameMesh.setColorAt(i, flameTint);
  }
  if (flameMesh.instanceColor) {
    flameMesh.instanceColor.needsUpdate = true;
  }
  rootGroup.add(flameMesh);

  // Constant-arc-length circular trail buffer (index trailHead is the most recent point)
  const trail: TrailSample[] = [];
  for (let i = 0; i < TRAIL_CAP; i++) {
    trail.push({ x: 0, y: 16, z: 0, arc: 0, groundHug: 0 });
  }
  let trailHead = 0;
  let trailCount = 0;
  let totalArc = 0;

  const pushTrailPoint = (x: number, y: number, z: number, groundHug: number) => {
    if (trailCount > 0) {
      const prev = trail[trailHead];
      const step = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
      if (step < TRAIL_MIN_STEP) {
        // Keep head tip fresh without cluttering micro-samples
        return;
      }
      totalArc += step;
    }
    trailHead = (trailHead + 1) % TRAIL_CAP;
    const slot = trail[trailHead];
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.arc = totalArc;
    slot.groundHug = groundHug;
    if (trailCount < TRAIL_CAP) trailCount++;
  };

  /**
   * Samples a point along Jörmungandr's 3D trail at exact arc-length `distBehind`
   * behind the live head position, guaranteeing smooth constant spacing and zero gaps.
   */
  const sampleTrailAtDistance = (
    distBehind: number,
    outPos: THREE.Vector3,
  ): number => {
    if (trailCount === 0) {
      outPos.copy(_headPos);
      return 0;
    }
    const latest = trail[trailHead];
    const headDist = Math.hypot(
      _headPos.x - latest.x,
      _headPos.y - latest.y,
      _headPos.z - latest.z,
    );
    const liveArc = totalArc + headDist;
    const targetArc = liveArc - distBehind;

    if (targetArc >= totalArc && headDist > 1e-4) {
      const u = THREE.MathUtils.clamp((targetArc - totalArc) / headDist, 0, 1);
      outPos.set(
        THREE.MathUtils.lerp(latest.x, _headPos.x, u),
        THREE.MathUtils.lerp(latest.y, _headPos.y, u),
        THREE.MathUtils.lerp(latest.z, _headPos.z, u),
      );
      return latest.groundHug;
    }

    // Walk backward from newest sample to oldest until targetArc is bracketed
    let curIdx = trailHead;
    for (let step = 1; step < trailCount; step++) {
      const prevIdx = (trailHead - step + TRAIL_CAP) % TRAIL_CAP;
      const a = trail[curIdx];
      const b = trail[prevIdx];
      if (targetArc >= b.arc) {
        const span = Math.max(1e-4, a.arc - b.arc);
        const u = THREE.MathUtils.clamp((targetArc - b.arc) / span, 0, 1);
        outPos.set(
          THREE.MathUtils.lerp(b.x, a.x, u),
          THREE.MathUtils.lerp(b.y, a.y, u),
          THREE.MathUtils.lerp(b.z, a.z, u),
        );
        return THREE.MathUtils.lerp(b.groundHug, a.groundHug, u);
      }
      curIdx = prevIdx;
    }

    const oldest = trail[(trailHead - trailCount + 1 + TRAIL_CAP) % TRAIL_CAP];
    outPos.set(oldest.x, oldest.y, oldest.z);
    return oldest.groundHug;
  };

  // World bounds helpers
  const centerZ = -WORLD_NORTH_SHIFT;
  const maxRoamX = WORLD_HALF - 10;
  const minRoamZ = WORLD_MIN_Z + 10;
  const maxRoamZ = WORLD_MAX_Z - 10;

  const isOceanAt = (x: number, z: number): boolean => {
    const sample = terrain.sampleHeight(x, z);
    if (!sample) return true;
    return !sample.walkable || sample.word <= terrain.getLevelMap().seaLevelWord + 1;
  };

  const isLandAt = (x: number, z: number): boolean => {
    const sample = terrain.sampleHeight(x, z);
    if (!sample) return false;
    return sample.walkable && sample.word >= terrain.getLevelMap().seaLevelWord + 12;
  };

  const pickOceanPoint = (
    fromX: number,
    fromZ: number,
    minDist: number,
    out: THREE.Vector3,
  ): boolean => {
    const waterY = terrain.getLevelMap().waterY;
    for (let attempt = 0; attempt < 42; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = randomRange(26, Math.min(maxRoamX, 74));
      const tx = THREE.MathUtils.clamp(Math.cos(ang) * rad, -maxRoamX, maxRoamX);
      const tz = THREE.MathUtils.clamp(
        centerZ + Math.sin(ang) * rad,
        minRoamZ,
        maxRoamZ,
      );
      if (Math.hypot(tx - fromX, tz - fromZ) < minDist) continue;
      if (isOceanAt(tx, tz)) {
        out.set(tx, waterY, tz);
        return true;
      }
    }
    // Fallback to outer ocean ring
    const fallbackAng = Math.atan2(fromZ - centerZ, fromX) + randomRange(0.7, 1.5);
    out.set(
      THREE.MathUtils.clamp(Math.cos(fallbackAng) * (maxRoamX - 4), -maxRoamX, maxRoamX),
      waterY,
      THREE.MathUtils.clamp(
        centerZ + Math.sin(fallbackAng) * (maxRoamX - 6),
        minRoamZ,
        maxRoamZ,
      ),
    );
    return true;
  };

  const pickLandPoint = (
    fromX: number,
    fromZ: number,
    minDist: number,
    out: THREE.Vector3,
  ): boolean => {
    for (let attempt = 0; attempt < 48; attempt++) {
      const tx = randomRange(-maxRoamX + 12, maxRoamX - 12);
      const tz = randomRange(minRoamZ + 12, maxRoamZ - 12);
      if (Math.hypot(tx - fromX, tz - fromZ) < minDist) continue;
      if (isLandAt(tx, tz)) {
        const s = terrain.sampleHeight(tx, tz);
        out.set(tx, s ? s.y + 0.75 : terrain.getLevelMap().waterY + 2, tz);
        return true;
      }
    }
    return false;
  };

  // Multi-habitat atmospheric choreography state
  let habitat: SerpentHabitat = 'sky_soar';
  let habitatTimer = 16;
  let habitatElapsed = 0;
  let simTime = randomRange(0, 40);
  let wavePhaseOffset = randomRange(0, Math.PI * 2);
  let orbitAngle = randomRange(0, Math.PI * 2);
  let groundHugBlend = 0;
  let prevHeadAboveWater = true;
  let wakeCooldown = 0;

  // Atmospheric aerial fire-breath state (purely visual spectacle in the air)
  let nextSkyBreathTimer = randomRange(4.5, 8.5);
  let skyBreathDuration = 0;
  let skyBreathElapsed = 0;
  let skyBreathSweepDir = 1;

  // Waypoint steering state for dive / ocean_swim / land_slither / breach
  const waypoint = new THREE.Vector3();

  const enterHabitat = (next: SerpentHabitat) => {
    habitat = next;
    habitatElapsed = 0;
    const waterY = terrain.getLevelMap().waterY;
    if (next === 'sky_soar') {
      habitatTimer = randomRange(15, 21);
      orbitAngle = Math.atan2(_headPos.z - centerZ, _headPos.x);
      nextSkyBreathTimer = Math.min(nextSkyBreathTimer, randomRange(2.5, 6.0));
    } else if (next === 'dive_to_ocean') {
      habitatTimer = 7.5;
      pickOceanPoint(_headPos.x, _headPos.z, 26, waypoint);
      waypoint.y = waterY - 1.5;
    } else if (next === 'ocean_swim') {
      habitatTimer = randomRange(15, 21);
      pickOceanPoint(_headPos.x, _headPos.z, 28, waypoint);
    } else if (next === 'land_slither') {
      habitatTimer = randomRange(14, 19);
      if (!pickLandPoint(_headPos.x, _headPos.z, 22, waypoint)) {
        // If no walkable land found, gracefully soar back into the sky
        habitat = 'breach_to_sky';
        habitatTimer = 5.0;
      }
    } else if (next === 'breach_to_sky') {
      habitatTimer = randomRange(4.8, 6.2);
      const climbAng = Math.atan2(_headVel.z, _headVel.x) + randomRange(-0.4, 0.4);
      waypoint.set(
        THREE.MathUtils.clamp(_headPos.x + Math.cos(climbAng) * 38, -maxRoamX, maxRoamX),
        waterY + 19.5,
        THREE.MathUtils.clamp(_headPos.z + Math.sin(climbAng) * 38, minRoamZ, maxRoamZ),
      );
      // Often triggers a majestic aerial fire-breath as Jörmungandr ascends!
      if (Math.random() < 0.55 && skyBreathDuration <= 0) {
        nextSkyBreathTimer = randomRange(1.2, 2.2);
      }
    }
  };

  const seedInitialTrail = () => {
    const waterY = terrain.getLevelMap().waterY;
    trailHead = 0;
    trailCount = 0;
    totalArc = 0;
    groundHugBlend = 0;
    skyBreathDuration = 0;
    skyBreathElapsed = 0;
    nextSkyBreathTimer = randomRange(3.5, 6.5);

    const startAng = randomRange(0, Math.PI * 2);
    orbitAngle = startAng;
    const radiusX = 48;
    const radiusZ = 42;
    const totalLength = HEAD_NECK_OFFSET + BODY_SEGMENT_COUNT * SEGMENT_ARC_SPACING + 8;
    const samples = Math.ceil(totalLength / 0.45);

    for (let s = samples; s >= 0; s--) {
      const ang = startAng - (s * 0.45) / radiusX;
      const sx = Math.cos(ang) * radiusX;
      const sz = centerZ + Math.sin(ang) * radiusZ;
      const sy = waterY + 17.5 + Math.sin(ang * 2.0) * 3.8;
      if (s === samples) {
        trail[0].x = sx;
        trail[0].y = sy;
        trail[0].z = sz;
        trail[0].arc = 0;
        trail[0].groundHug = 0;
        trailHead = 0;
        trailCount = 1;
        totalArc = 0;
      } else {
        pushTrailPoint(sx, sy, sz, 0);
      }
      if (s === 0) {
        _headPos.set(sx, sy, sz);
        _headVel.set(-Math.sin(ang) * 10.5, 0, Math.cos(ang) * 10.5);
      }
    }
    prevHeadAboveWater = true;
    enterHabitat('sky_soar');
  };

  seedInitialTrail();

  const update = (
    delta: number,
    _elapsed: number,
    _context?: JormungandUpdateContext,
  ) => {
    const dt = Math.min(delta, 0.06);
    if (dt <= 0) return;

    rootGroup.visible = true;
    simTime += dt;
    habitatElapsed += dt;
    habitatTimer -= dt;
    wakeCooldown = Math.max(0, wakeCooldown - dt);

    const waterY = terrain.getLevelMap().waterY;
    const underSample = terrain.sampleHeight(_headPos.x, _headPos.z);
    const localGroundY = underSample ? underSample.y : waterY;

    // -------------------------------------------------------------------------
    // 1. MULTI-HABITAT STEERING & TRANSITIONS
    // -------------------------------------------------------------------------
    let cruiseSpeed = 10.2;
    let turnRate = 1.9;
    let targetGroundHug = 0;
    let lateralWaveAmp = 0.85;
    let lateralWaveFreq = 2.6;

    if (habitat === 'sky_soar') {
      orbitAngle += dt * 0.19;
      const radX = 46 + Math.sin(orbitAngle * 1.6 + 0.5) * 18;
      const radZ = 40 + Math.cos(orbitAngle * 1.25 - 0.4) * 16;
      const lookAheadAng = orbitAngle + 0.38;
      _targetPos.set(
        THREE.MathUtils.clamp(Math.cos(lookAheadAng) * radX, -maxRoamX, maxRoamX),
        waterY + 16.5 + Math.sin(orbitAngle * 2.1 + 0.4) * 5.2 + Math.sin(simTime * 1.6) * 1.4,
        THREE.MathUtils.clamp(centerZ + Math.sin(lookAheadAng) * radZ, minRoamZ, maxRoamZ),
      );
      cruiseSpeed = 11.4;
      turnRate = 2.1;
      lateralWaveAmp = 0.72;
      lateralWaveFreq = 2.5;

      if (habitatTimer <= 0 && skyBreathDuration <= 0) {
        // Transition either into an ocean dive or descend to slither on land
        enterHabitat(Math.random() < 0.68 ? 'dive_to_ocean' : 'land_slither');
      }
    } else if (habitat === 'dive_to_ocean') {
      _targetPos.copy(waypoint);
      cruiseSpeed = 13.8;
      turnRate = 2.7;
      lateralWaveAmp = 0.55;
      lateralWaveFreq = 3.1;

      const distToDive = Math.hypot(
        waypoint.x - _headPos.x,
        waypoint.z - _headPos.z,
      );
      if (
        (_headPos.y <= waterY + 0.35 && isOceanAt(_headPos.x, _headPos.z)) ||
        distToDive < 5.0 ||
        habitatTimer <= 0
      ) {
        enterHabitat('ocean_swim');
      }
    } else if (habitat === 'ocean_swim') {
      // Swim sinuously through open ocean, floating on the surface and periodically
      // dipping gracefully below the waves before cresting back out
      const distToWp = Math.hypot(
        waypoint.x - _headPos.x,
        waypoint.z - _headPos.z,
      );
      if (distToWp < 9.5 || !isOceanAt(waypoint.x, waypoint.z)) {
        pickOceanPoint(_headPos.x, _headPos.z, 26, waypoint);
      }

      // Smooth undulating surface-float + occasional shallow submerge cycle
      const submergeCycle = Math.sin(habitatElapsed * 0.65 + wavePhaseOffset);
      const swimY =
        submergeCycle < -0.35
          ? waterY - 1.45 + Math.sin(simTime * 2.2) * 0.25 // glides briefly beneath waves
          : waterY + 0.22 + Math.sin(simTime * 2.4) * 0.55; // floats & crests at surface

      // If crossing a narrow peninsula while turning, lift slightly over the sand
      const safeY =
        underSample && underSample.walkable
          ? Math.max(swimY, underSample.y + 0.75)
          : swimY;
      _targetPos.set(waypoint.x, safeY, waypoint.z);
      cruiseSpeed = 8.4;
      turnRate = 2.3;
      lateralWaveAmp = 1.28; // pronounced sea-serpent swimming S-wave!
      lateralWaveFreq = 3.2;

      if (habitatTimer <= 0) {
        // Either slither up onto land or breach dramatically back into the sky!
        enterHabitat(Math.random() < 0.55 ? 'land_slither' : 'breach_to_sky');
      }
    } else if (habitat === 'land_slither') {
      targetGroundHug = 1;
      const distToWp = Math.hypot(
        waypoint.x - _headPos.x,
        waypoint.z - _headPos.z,
      );
      if (distToWp < 8.0) {
        pickLandPoint(_headPos.x, _headPos.z, 22, waypoint);
      }
      const wpSample = terrain.sampleHeight(waypoint.x, waypoint.z);
      const wpY = wpSample ? wpSample.y + 0.75 : waterY + 1.2;
      _targetPos.set(waypoint.x, wpY, waypoint.z);
      cruiseSpeed = 7.6;
      turnRate = 2.6;
      lateralWaveAmp = 1.38; // classic sinuous ground snake slither
      lateralWaveFreq = 3.5;

      if (habitatTimer <= 0) {
        enterHabitat(Math.random() < 0.58 ? 'breach_to_sky' : 'dive_to_ocean');
      }
    } else {
      // 'breach_to_sky'
      _targetPos.copy(waypoint);
      cruiseSpeed = 12.6;
      turnRate = 2.2;
      lateralWaveAmp = 0.78;
      lateralWaveFreq = 2.8;

      if (_headPos.y >= waterY + 15.0 || habitatTimer <= 0) {
        enterHabitat('sky_soar');
      }
    }

    // Smoothly steer velocity toward target
    _desiredVel.subVectors(_targetPos, _headPos);
    const desiredDist = _desiredVel.length();
    if (desiredDist > 1e-4) {
      _desiredVel.multiplyScalar(cruiseSpeed / desiredDist);
    } else {
      _desiredVel.copy(_headVel);
    }

    const steerBlend = 1 - Math.exp(-turnRate * dt);
    _headVel.lerp(_desiredVel, steerBlend);
    const curSpeed = _headVel.length();
    if (curSpeed > 1e-4) {
      _headVel.multiplyScalar(cruiseSpeed / curSpeed);
    }

    _headPos.addScaledVector(_headVel, dt);

    // Keep head inside world bounds
    _headPos.x = THREE.MathUtils.clamp(_headPos.x, -maxRoamX, maxRoamX);
    _headPos.z = THREE.MathUtils.clamp(_headPos.z, minRoamZ, maxRoamZ);

    // Smooth ground-hugging blend when slithering across land
    groundHugBlend = THREE.MathUtils.lerp(
      groundHugBlend,
      targetGroundHug,
      1 - Math.exp(-2.4 * dt),
    );

    const postSample = terrain.sampleHeight(_headPos.x, _headPos.z);
    const postGroundY = postSample ? postSample.y : localGroundY;
    const headTerrainFloor =
      postSample && postSample.walkable ? postGroundY + 0.72 : waterY - 2.05;

    if (groundHugBlend > 0.02 && postSample && postSample.walkable) {
      _headPos.y = THREE.MathUtils.lerp(
        _headPos.y,
        postGroundY + 0.74,
        groundHugBlend * (1 - Math.exp(-7.5 * dt)),
      );
    }
    if (_headPos.y < headTerrainFloor) {
      _headPos.y = headTerrainFloor;
      if (_headVel.y < 0) _headVel.y *= 0.35;
    }

    // Detect head crossing the ocean surface -> dramatic splash ring!
    const headAboveWater = _headPos.y >= waterY - 0.05;
    const headOverOcean = !postSample || !postSample.walkable;
    if (headOverOcean && headAboveWater !== prevHeadAboveWater) {
      spawnSplashRing(_headPos.x, waterY, _headPos.z, 0.85, 4.4, 1.85);
    }
    prevHeadAboveWater = headAboveWater;

    // Record constant-arc-length trail sample
    pushTrailPoint(_headPos.x, _headPos.y, _headPos.z, groundHugBlend);

    // -------------------------------------------------------------------------
    // 2. ATMOSPHERIC AERIAL FIRE-BREATH SCHEDULER (only while aloft in the air)
    // -------------------------------------------------------------------------
    const isAloftForBreath =
      (habitat === 'sky_soar' || habitat === 'breach_to_sky') &&
      _headPos.y > waterY + 9.5;

    if (skyBreathDuration > 0) {
      skyBreathElapsed += dt;
      if (skyBreathElapsed >= skyBreathDuration || !isAloftForBreath) {
        skyBreathDuration = 0;
        skyBreathElapsed = 0;
        nextSkyBreathTimer = randomRange(8.5, 14.5);
      }
    } else if (isAloftForBreath) {
      nextSkyBreathTimer -= dt;
      if (nextSkyBreathTimer <= 0) {
        skyBreathDuration = randomRange(3.2, 4.6);
        skyBreathElapsed = 0;
        skyBreathSweepDir = Math.random() < 0.5 ? 1 : -1;
      }
    }

    const breathIntensity =
      skyBreathDuration > 0
        ? smoothstep(0, 0.42, skyBreathElapsed) *
          (1 - smoothstep(skyBreathDuration - 0.55, skyBreathDuration, skyBreathElapsed))
        : 0;

    // -------------------------------------------------------------------------
    // 3. ORIENT DRAGON HEAD & ANIMATE JAW
    // -------------------------------------------------------------------------
    headGroup.position.copy(_headPos);
    sampleTrailAtDistance(HEAD_NECK_OFFSET * 1.15, _prevPos);
    _forward.subVectors(_headPos, _prevPos);
    if (_forward.lengthSq() < 1e-6) {
      _forward.copy(_headVel);
    }
    _forward.normalize();

    _right.crossVectors(_up, _forward);
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
    else _right.normalize();
    _segUp.crossVectors(_forward, _right).normalize();
    _lookMat.makeBasis(_right, _segUp, _forward);
    headGroup.quaternion.setFromRotationMatrix(_lookMat);

    const idleJawWave = 0.5 + 0.5 * Math.sin(simTime * 2.1);
    lowerJaw.rotation.x = 0.12 + idleJawWave * 0.16 + breathIntensity * 0.64;
    headParts.mawGlowMat.opacity = 0.58 + idleJawWave * 0.18 + breathIntensity * 0.42;

    // -------------------------------------------------------------------------
    // 4. UPDATE 54 SEAMLESS INTERLOCKING BODY COILS, RUNES & DORSAL FINS
    // -------------------------------------------------------------------------
    const runePulse = 0.78 + Math.sin(simTime * 5.6) * 0.22;
    flankRuneMat.opacity = runePulse;
    auraShardMat.opacity = habitat === 'ocean_swim' ? 0.36 : 0.68;

    for (let i = 0; i < BODY_SEGMENT_COUNT; i++) {
      const arcDist = HEAD_NECK_OFFSET + i * SEGMENT_ARC_SPACING;
      const segGroundHug = sampleTrailAtDistance(arcDist, _segPos);
      sampleTrailAtDistance(Math.max(0, arcDist - 0.48), _nextPos);

      _forward.subVectors(_nextPos, _segPos);
      if (_forward.lengthSq() < 1e-6) _forward.set(0, 0, 1);
      else _forward.normalize();

      _right.crossVectors(_up, _forward);
      if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
      else _right.normalize();
      _segUp.crossVectors(_forward, _right).normalize();

      const t = i / (BODY_SEGMENT_COUNT - 1);
      // Smooth envelope so neck stays locked firmly to the head (0 at i=0)
      const waveEnv = smoothstep(0, 0.14, t) * (1 - t * 0.32);
      const slitherLat =
        Math.sin(simTime * lateralWaveFreq - i * 0.34 + wavePhaseOffset) *
        lateralWaveAmp *
        waveEnv;
      const slitherVert =
        Math.sin(simTime * (lateralWaveFreq * 0.75) - i * 0.29 + wavePhaseOffset) *
        (habitat === 'land_slither' ? 0.1 : habitat === 'ocean_swim' ? 0.48 : 0.42) *
        waveEnv;

      _segPos.addScaledVector(_right, slitherLat);
      _segPos.y += slitherVert;

      // Tapered anatomical serpent cross-section: thick muscular neck -> wide midbody -> whip tail
      const isTailTip = i === BODY_SEGMENT_COUNT - 1;
      const radiusProfile = isTailTip
        ? 0.28
        : 0.96 * Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI * 0.86) +
          0.26 * (1 - t);

      // Conform every coil cleanly onto terrain hills/valleys when slithering on land
      const segTerrain = terrain.sampleHeight(_segPos.x, _segPos.z);
      if (segTerrain && segTerrain.walkable) {
        const minSegY = segTerrain.y + radiusProfile * 0.58;
        if (segGroundHug > 0.02) {
          _segPos.y = THREE.MathUtils.lerp(_segPos.y, minSegY, segGroundHug);
        } else if (_segPos.y < minSegY) {
          _segPos.y = minSegY;
        }
      }

      // Recompute tangent with slithered neighbor position for crisp alignment
      if (i > 0) {
        _forward.subVectors(_prevPos, _segPos);
        if (_forward.lengthSq() > 1e-6) {
          _forward.normalize();
          _right.crossVectors(_up, _forward);
          if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
          else _right.normalize();
          _segUp.crossVectors(_forward, _right).normalize();
        }
      }
      _prevPos.copy(_segPos);
      _lookMat.makeBasis(_right, _segUp, _forward);

      const scaleX = isTailTip ? 0.24 : radiusProfile * 0.98;
      const scaleY = isTailTip ? 0.52 : radiusProfile * 0.94;
      // Generous Z overlap (half-length ~0.95..1.12 vs 0.54 spacing) = seamless continuous serpent body!
      const scaleZ = isTailTip ? 1.55 : 0.88 + (1 - t) * 0.16;

      _dummy.position.copy(_segPos);
      _dummy.quaternion.setFromRotationMatrix(_lookMat);
      _dummy.scale.set(scaleX, scaleY, scaleZ);
      _dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, _dummy.matrix);

      // Glowing Norse flank runes along torso
      if (i < RUNE_SEGMENT_COUNT) {
        _dummy.position.copy(_segPos);
        _dummy.quaternion.setFromRotationMatrix(_lookMat);
        _dummy.scale.set(scaleX * 1.03, scaleY * 0.96, scaleZ * 0.86);
        _dummy.updateMatrix();
        flankRuneMesh.setMatrixAt(i, _dummy.matrix);
      }

      // Swept jagged dorsal fin ridge along spine
      if (i < SPINE_COUNT) {
        _dummy.position.set(
          _segPos.x + _segUp.x * (scaleY * 0.72),
          _segPos.y + _segUp.y * (scaleY * 0.72),
          _segPos.z + _segUp.z * (scaleY * 0.72),
        );
        _dummy.quaternion.setFromRotationMatrix(_lookMat);
        const spineT = i / Math.max(1, SPINE_COUNT - 1);
        const spineScale =
          (0.95 - spineT * 0.52) * (0.92 + Math.sin(i * 1.4) * 0.12);
        _dummy.scale.set(spineScale, spineScale, spineScale);
        _dummy.updateMatrix();
        spineMesh.setMatrixAt(i, _dummy.matrix);
      }

      // Spawn foaming ocean wake rings where swimming/diving coils break the waterline
      if (
        wakeCooldown <= 0 &&
        (i === 2 || i === 12 || i === 24 || i === 36) &&
        (!segTerrain || !segTerrain.walkable) &&
        Math.abs(_segPos.y - waterY) < 0.72
      ) {
        wakeCooldown = 0.24;
        spawnSplashRing(_segPos.x, waterY, _segPos.z, 0.58, 2.75, 1.45);
      }
    }

    // Orbiting subtle storm/sea-mist shards around the body
    for (let s = 0; s < AURA_SHARD_COUNT; s++) {
      const arcDist =
        HEAD_NECK_OFFSET +
        ((s + 0.5) / AURA_SHARD_COUNT) * (BODY_SEGMENT_COUNT - 4) * SEGMENT_ARC_SPACING;
      sampleTrailAtDistance(arcDist, _segPos);
      const orbitAng = simTime * (2.2 + (s % 4) * 0.4) + s * 1.85;
      const orbitRad = 1.25 + ((s * 0.37 + simTime * 0.7) % 1.0) * 1.15;
      const driftY = Math.sin(orbitAng * 0.9) * 0.85 + 0.35;
      _dummy.position.set(
        _segPos.x + Math.cos(orbitAng) * orbitRad,
        Math.max(waterY + 0.2, _segPos.y + driftY),
        _segPos.z + Math.sin(orbitAng) * orbitRad,
      );
      _dummy.rotation.set(orbitAng, orbitAng * 1.3, s);
      const shardScale = 0.48 + Math.sin(simTime * 7 + s) * 0.28;
      _dummy.scale.setScalar(Math.max(0.05, shardScale));
      _dummy.updateMatrix();
      auraShardMesh.setMatrixAt(s, _dummy.matrix);
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    flankRuneMesh.instanceMatrix.needsUpdate = true;
    spineMesh.instanceMatrix.needsUpdate = true;
    auraShardMesh.instanceMatrix.needsUpdate = true;

    // -------------------------------------------------------------------------
    // 5. UPDATE OCEAN SPLASH / WAKE FOAM RINGS
    // -------------------------------------------------------------------------
    for (let r = 0; r < FOAM_RING_COUNT; r++) {
      const ring = splashRings[r];
      if (!ring.active) continue;
      ring.age += dt;
      if (ring.age >= ring.duration) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const u = ring.age / ring.duration;
      const eased = 1 - Math.pow(1 - u, 2.2);
      ring.mesh.visible = true;
      ring.mesh.position.set(ring.x, ring.y, ring.z);
      ring.mesh.scale.setScalar(
        THREE.MathUtils.lerp(ring.startScale, ring.endScale, eased),
      );
      ring.mat.opacity = Math.max(0, (1 - u) * 0.56);
    }

    // -------------------------------------------------------------------------
    // 6. UPDATE ATMOSPHERIC AERIAL FIRE-BREATH PLUME
    // -------------------------------------------------------------------------
    if (breathIntensity > 0.02) {
      flameMesh.visible = true;
      flameMat.opacity = 0.92 * breathIntensity;

      // Recompute head forward basis so fire streams cleanly from inside the open jaws
      sampleTrailAtDistance(HEAD_NECK_OFFSET * 1.15, _prevPos);
      _flameDir.subVectors(_headPos, _prevPos);
      if (_flameDir.lengthSq() < 1e-6) _flameDir.copy(_headVel);
      _flameDir.normalize();

      _flameRight.crossVectors(_up, _flameDir);
      if (_flameRight.lengthSq() < 1e-6) _flameRight.set(1, 0, 0);
      else _flameRight.normalize();
      _flameUp.crossVectors(_flameDir, _flameRight).normalize();

      // Sweep the atmospheric flame jet gently side-to-side and slightly downward in the sky
      const sweepPhase = (skyBreathElapsed / Math.max(0.1, skyBreathDuration) - 0.5) * 2.0;
      const sweepYaw = Math.sin(sweepPhase * Math.PI * 0.85) * 0.34 * skyBreathSweepDir;
      _flameDir
        .addScaledVector(_flameRight, sweepYaw)
        .addScaledVector(_flameUp, -0.22 + Math.sin(simTime * 3.5) * 0.08)
        .normalize();

      _mouthWorld.copy(_headPos).addScaledVector(_flameDir, 1.95);
      const streamLength = 15.5;

      for (let i = 0; i < FLAME_PARTICLE_COUNT; i++) {
        const flow = (i / FLAME_PARTICLE_COUNT + simTime * 2.15) % 1.0;
        const dist = flow * streamLength;
        const spread = (0.18 + Math.pow(flow, 1.25) * 2.4) * breathIntensity;
        const swirl = i * 2.17 + simTime * 9.5;
        // Billow upward gently near the tail of the flame plume as hot air rises
        const buoyancy = flow * flow * 2.4;

        _flamePos
          .copy(_mouthWorld)
          .addScaledVector(_flameDir, dist)
          .addScaledVector(_flameRight, Math.cos(swirl) * spread)
          .addScaledVector(_flameUp, Math.sin(swirl * 0.85) * spread * 0.72);
        _flamePos.y += buoyancy;

        const fadeTail = 1 - smoothstep(0.65, 1.0, flow);
        const scale =
          (0.32 + Math.sin(flow * Math.PI) * 1.28) *
          (0.84 + Math.sin(simTime * 15 + i) * 0.18) *
          breathIntensity *
          Math.max(0.18, fadeTail);

        _dummy.position.copy(_flamePos);
        _dummy.rotation.set(simTime * 3.4 + i, simTime * 4.2 + i * 0.7, i * 0.5);
        _dummy.scale.set(scale, scale * 0.88, scale * 1.35);
        _dummy.updateMatrix();
        flameMesh.setMatrixAt(i, _dummy.matrix);
      }
      flameMesh.instanceMatrix.needsUpdate = true;
    } else {
      flameMesh.visible = false;
    }
  };

  const reset = () => {
    flameMesh.visible = false;
    for (const ring of splashRings) {
      ring.active = false;
      ring.mesh.visible = false;
    }
    seedInitialTrail();
    rootGroup.visible = true;
  };

  const dispose = () => {
    scene.remove(rootGroup);
    bodyMesh.dispose();
    flankRuneMesh.dispose();
    spineMesh.dispose();
    auraShardMesh.dispose();
    flameMesh.dispose();
    bodyGeo.dispose();
    flankRuneGeo.dispose();
    spineGeo.dispose();
    auraShardGeo.dispose();
    foamGeo.dispose();
    flameGeo.dispose();
    scaleMat.dispose();
    dorsalFinMat.dispose();
    flankRuneMat.dispose();
    auraShardMat.dispose();
    flameMat.dispose();
    for (const g of headParts.disposables.geometries) {
      g.dispose();
    }
    for (const m of headParts.disposables.materials) {
      m.dispose();
    }
    for (const ring of splashRings) {
      ring.mat.dispose();
    }
  };

  return {
    update,
    reset,
    dispose,
  };
}
