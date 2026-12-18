import * as THREE from 'three';
import {
  animateFireGiant3DModel,
  createFireGiant3DModel,
  FireGiant3DModel,
} from './fireGiantModel';
import { RivalTeamId } from './general';
import { BuildingTeam } from './huts';
import { TerrainSystem } from './terrain';

export interface FireGiantBuildingTarget {
  id: string;
  team: BuildingTeam;
  x: number;
  z: number;
}

export interface FireGiantUnitTarget {
  team: RivalTeamId;
  x: number;
  z: number;
  isGeneral: boolean;
}

export interface FireGiantUpdateContext {
  enemyBuildings: FireGiantBuildingTarget[];
  enemyUnits: FireGiantUnitTarget[];
  getTribeLabel: (team: RivalTeamId) => string;
  onFireGiantSummoned?: (
    x: number,
    z: number,
    targetTeam: RivalTeamId,
    tribeLabel: string,
  ) => void;
  onFireGiantSmash?: (
    x: number,
    z: number,
    radius: number,
    targetTeam: RivalTeamId,
  ) => void;
  onFireGiantSlain?: (x: number, z: number, targetTeam: RivalTeamId) => void;
}

export interface FireGiantSystem {
  setSpawnPoints: (points?: Array<{ x: number; z: number }> | null) => void;
  update: (
    delta: number,
    elapsed: number,
    context: FireGiantUpdateContext,
  ) => void;
  reset: () => void;
  dispose: () => void;
}

interface ActiveFireGiant {
  id: number;
  root: THREE.Group;
  model: FireGiant3DModel;
  auraRing: THREE.Mesh;
  hpSprite: THREE.Sprite;
  hpCanvas: HTMLCanvasElement;
  hpCtx: CanvasRenderingContext2D;
  hpTex: THREE.CanvasTexture;
  hpMat: THREE.SpriteMaterial;
  lastRenderedHpPct: number;
  embers: Array<{ mesh: THREE.Mesh; phase: number; radius: number; speed: number }>;
  targetTeam: RivalTeamId;
  hp: number;
  maxHp: number;
  age: number;
  maxLifetime: number;
  summonIntro: number;
  attackCooldown: number;
  swingAnim: number;
  repathTimer: number;
  waypoints: THREE.Vector3[];
  facingYaw: number;
  walkPhase: number;
}

interface ActiveSmashBurst {
  group: THREE.Group;
  ring: THREE.Mesh;
  pillar: THREE.Mesh;
  age: number;
  duration: number;
}

// Colossal scale: huts/towers are ~3.5-4.5 units tall, so 9.2 units is ~2x building height!
const FIRE_GIANT_HEIGHT = 9.2;
const FIRE_GIANT_SPEED = 4.35;
const FIRE_GIANT_MAX_HP = 34;
const FIRE_GIANT_MAX_ACTIVE = 2;
const FIRE_GIANT_SMASH_COOLDOWN = 1.65;
const FIRE_GIANT_SMASH_RADIUS = 5.0;

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Periodically summons colossal Fire Giants from the center of the map to march
 * against a random enemy tribe, towering 2x as tall as buildings and rendered
 * with the original Fire Giant artwork sprite + live magma aura & cleave VFX.
 */
export function createFireGiantSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
  initialSpawnPoints?: Array<{ x: number; z: number }> | null,
): FireGiantSystem {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'FireGiantBossSystem';
  scene.add(rootGroup);

  // Shared geometries & materials
  const shadowGeo = new THREE.CircleGeometry(2.65, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b0706,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const auraRingGeo = new THREE.RingGeometry(2.15, 3.05, 28);
  auraRingGeo.rotateX(-Math.PI / 2);
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const emberGeo = new THREE.OctahedronGeometry(0.2, 0);
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffb838,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const drawGiantHpBar = (
    ctx: CanvasRenderingContext2D,
    ratio: number,
  ) => {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(18, 10, 8, 0.88)';
    ctx.fillRect(0, 0, w, h);
    const fillW = Math.max(2, Math.round((w - 6) * THREE.MathUtils.clamp(ratio, 0, 1)));
    const grad = ctx.createLinearGradient(3, 0, w - 3, 0);
    grad.addColorStop(0, '#ff3d0a');
    grad.addColorStop(0.55, '#ff851b');
    grad.addColorStop(1, '#ffd44d');
    ctx.fillStyle = grad;
    ctx.fillRect(3, 3, fillW, h - 6);
    ctx.strokeStyle = '#ffbe55';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  };

  const burstRingGeo = new THREE.RingGeometry(0.9, 1.35, 28);
  burstRingGeo.rotateX(-Math.PI / 2);
  const burstPillarGeo = new THREE.CylinderGeometry(1.1, 2.4, 12.5, 14, 1, true);

  const activeGiants: ActiveFireGiant[] = [];
  const activeBursts: ActiveSmashBurst[] = [];
  const spawnMarkerGroup = new THREE.Group();
  spawnMarkerGroup.name = 'FireGiantSpawnMarkers';
  rootGroup.add(spawnMarkerGroup);
  let customSpawnPoints: Array<{ x: number; z: number }> = [];
  let nextGiantId = 1;
  let nextSummonTimer = randomRange(26, 40);

  const rebuildSpawnMarkers = () => {
    while (spawnMarkerGroup.children.length > 0) {
      spawnMarkerGroup.remove(spawnMarkerGroup.children[0]);
    }
    for (const pt of customSpawnPoints) {
      const s = terrain.sampleHeight(pt.x, pt.z);
      const y = s ? s.y : terrain.getLevelMap().waterY + 1.2;
      const ring = new THREE.Mesh(auraRingGeo, auraRingMat);
      ring.position.set(pt.x, y + 0.12, pt.z);
      ring.scale.setScalar(1.05);
      spawnMarkerGroup.add(ring);
    }
  };

  const setSpawnPoints = (points?: Array<{ x: number; z: number }> | null) => {
    customSpawnPoints = Array.isArray(points)
      ? points
          .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z))
          .map((p) => ({ x: p.x, z: p.z }))
      : [];
    rebuildSpawnMarkers();
  };

  setSpawnPoints(initialSpawnPoints);

  const findPlacedSpawnPoint = (): THREE.Vector3 | null => {
    if (customSpawnPoints.length === 0) return null;
    const chosen =
      customSpawnPoints[Math.floor(Math.random() * customSpawnPoints.length)];
    const sample = terrain.sampleHeight(chosen.x, chosen.z);
    return new THREE.Vector3(
      chosen.x,
      sample ? sample.y : terrain.getLevelMap().waterY + 1.5,
      chosen.z,
    );
  };

  const spawnBurstEffect = (
    x: number,
    y: number,
    z: number,
    isSummonPillar: boolean,
  ) => {
    const grp = new THREE.Group();
    grp.position.set(x, y + 0.14, z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: isSummonPillar ? 0xffa62b : 0xff4c12,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(burstRingGeo, ringMat);
    grp.add(ring);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: isSummonPillar ? 0xff7b1a : 0xff3b0d,
      transparent: true,
      opacity: isSummonPillar ? 0.65 : 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(burstPillarGeo, pillarMat);
    pillar.position.y = isSummonPillar ? 6.2 : 2.6;
    if (!isSummonPillar) {
      pillar.scale.set(1.1, 0.42, 1.1);
    }
    grp.add(pillar);

    rootGroup.add(grp);
    activeBursts.push({
      group: grp,
      ring,
      pillar,
      age: 0,
      duration: isSummonPillar ? 1.8 : 0.72,
    });
  };

  const pickRandomActiveEnemyTribe = (
    context: FireGiantUpdateContext,
  ): RivalTeamId | null => {
    const aliveTeams = new Set<RivalTeamId>();
    for (const b of context.enemyBuildings) {
      if (b.team >= 2) aliveTeams.add(b.team as RivalTeamId);
    }
    for (const u of context.enemyUnits) {
      if (u.team >= 2) aliveTeams.add(u.team);
    }
    const list = Array.from(aliveTeams);
    if (list.length === 0) return null;
    return list[Math.floor(Math.random() * list.length)];
  };

  const summonFireGiant = (context: FireGiantUpdateContext): boolean => {
    const spawnPos = findPlacedSpawnPoint();
    if (!spawnPos) return false;
    const targetTeam = pickRandomActiveEnemyTribe(context);
    if (!targetTeam) return false;

    const grp = new THREE.Group();
    grp.position.copy(spawnPos);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.06;
    grp.add(shadow);

    const auraRing = new THREE.Mesh(auraRingGeo, auraRingMat);
    auraRing.position.y = 0.12;
    grp.add(auraRing);

    const model = createFireGiant3DModel(1.0);
    grp.add(model.root);

    // Camera-facing billboard boss HP bar hovering cleanly above the flaming crown
    const hpCanvas = document.createElement('canvas');
    hpCanvas.width = 128;
    hpCanvas.height = 18;
    const hpCtx = hpCanvas.getContext('2d')!;
    drawGiantHpBar(hpCtx, 1);
    const hpTex = new THREE.CanvasTexture(hpCanvas);
    hpTex.colorSpace = THREE.SRGBColorSpace;
    const hpMat = new THREE.SpriteMaterial({
      map: hpTex,
      transparent: true,
      depthTest: false,
    });
    const hpSprite = new THREE.Sprite(hpMat);
    hpSprite.position.set(0, FIRE_GIANT_HEIGHT + 1.05, 0);
    hpSprite.scale.set(4.5, 0.62, 1);
    hpSprite.renderOrder = 14;
    grp.add(hpSprite);

    // Orbiting live 3D flame embers swirling up around the Fire Giant
    const embers: ActiveFireGiant['embers'] = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(emberGeo, emberMat);
      grp.add(m);
      embers.push({
        mesh: m,
        phase: (i / 10) * Math.PI * 2,
        radius: 1.9 + (i % 3) * 0.65,
        speed: 1.4 + (i % 4) * 0.35,
      });
    }

    rootGroup.add(grp);
    spawnBurstEffect(spawnPos.x, spawnPos.y, spawnPos.z, true);

    activeGiants.push({
      id: nextGiantId++,
      root: grp,
      model,
      auraRing,
      hpSprite,
      hpCanvas,
      hpCtx,
      hpTex,
      hpMat,
      lastRenderedHpPct: 100,
      embers,
      targetTeam,
      hp: FIRE_GIANT_MAX_HP,
      maxHp: FIRE_GIANT_MAX_HP,
      age: 0,
      maxLifetime: 95,
      summonIntro: 1.35,
      attackCooldown: 0.6,
      swingAnim: 0,
      repathTimer: 0,
      waypoints: [],
      facingYaw: 0,
      walkPhase: 0,
    });

    context.onFireGiantSummoned?.(
      spawnPos.x,
      spawnPos.z,
      targetTeam,
      context.getTribeLabel(targetTeam),
    );
    return true;
  };

  const removeGiant = (index: number) => {
    const g = activeGiants[index];
    rootGroup.remove(g.root);
    g.model.dispose();
    g.hpTex.dispose();
    g.hpMat.dispose();
    activeGiants.splice(index, 1);
  };

  const clearAll = () => {
    while (activeGiants.length > 0) {
      removeGiant(activeGiants.length - 1);
    }
    while (activeBursts.length > 0) {
      const b = activeBursts.pop()!;
      rootGroup.remove(b.group);
      (b.ring.material as THREE.Material).dispose();
      (b.pillar.material as THREE.Material).dispose();
    }
  };

  const update = (
    delta: number,
    elapsed: number,
    context: FireGiantUpdateContext,
  ) => {
    const dt = Math.min(delta, 0.08);

    // Only summon Fire Giants on maps that have placed Fire Giant Spawn points from the Level Editor
    if (
      customSpawnPoints.length > 0 &&
      activeGiants.length < FIRE_GIANT_MAX_ACTIVE
    ) {
      nextSummonTimer -= dt;
      if (nextSummonTimer <= 0) {
        const spawned = summonFireGiant(context);
        nextSummonTimer = spawned ? randomRange(52, 80) : randomRange(15, 24);
      }
    }

    // Update shockwave / summon pillar bursts
    for (let i = activeBursts.length - 1; i >= 0; i--) {
      const b = activeBursts[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);
      const ringScale = 1.0 + t * 4.4;
      b.ring.scale.setScalar(ringScale);
      (b.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
      b.pillar.scale.x = 1.0 + t * 0.9;
      b.pillar.scale.z = 1.0 + t * 0.9;
      b.pillar.rotation.y = elapsed * 4.2;
      (b.pillar.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.58;

      if (t >= 1) {
        rootGroup.remove(b.group);
        (b.ring.material as THREE.Material).dispose();
        (b.pillar.material as THREE.Material).dispose();
        activeBursts.splice(i, 1);
      }
    }

    // Update active colossal Fire Giants
    for (let i = activeGiants.length - 1; i >= 0; i--) {
      const g = activeGiants[i];
      g.age += dt;
      if (g.summonIntro > 0) g.summonIntro = Math.max(0, g.summonIntro - dt);
      if (g.attackCooldown > 0) g.attackCooldown = Math.max(0, g.attackCooldown - dt);
      if (g.swingAnim > 0) g.swingAnim = Math.max(0, g.swingAnim - dt * 2.8);

      // Find nearest target belonging to this giant's assigned enemy tribe
      let bestTarget: { x: number; z: number; isBuilding: boolean } | null = null;
      let bestDist = Infinity;

      for (const b of context.enemyBuildings) {
        if (b.team !== g.targetTeam) continue;
        const d = Math.hypot(b.x - g.root.position.x, b.z - g.root.position.z);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = { x: b.x, z: b.z, isBuilding: true };
        }
      }

      if (!bestTarget) {
        for (const u of context.enemyUnits) {
          if (u.team !== g.targetTeam) continue;
          const d = Math.hypot(u.x - g.root.position.x, u.z - g.root.position.z);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = { x: u.x, z: u.z, isBuilding: false };
          }
        }
      }

      // If assigned enemy tribe was wiped out, re-assign to another surviving enemy tribe
      if (!bestTarget) {
        const nextTribe = pickRandomActiveEnemyTribe(context);
        if (nextTribe) {
          g.targetTeam = nextTribe;
          g.waypoints = [];
          g.repathTimer = 0;
        }
      }

      // Nearby enemy defenders deal gradual retaliation damage to the giant
      let nearbyDefenders = 0;
      for (const u of context.enemyUnits) {
        if (u.team !== g.targetTeam) continue;
        const d = Math.hypot(u.x - g.root.position.x, u.z - g.root.position.z);
        if (d <= 6.2) nearbyDefenders++;
      }
      if (nearbyDefenders > 0) {
        g.hp -= Math.min(2.6, nearbyDefenders * 0.42) * dt;
      }

      // Check defeat or rampage expiry
      if (g.hp <= 0 || g.age >= g.maxLifetime) {
        spawnBurstEffect(
          g.root.position.x,
          g.root.position.y,
          g.root.position.z,
          true,
        );
        context.onFireGiantSlain?.(
          g.root.position.x,
          g.root.position.z,
          g.targetTeam,
        );
        removeGiant(i);
        continue;
      }

      let isMoving = false;
      if (bestTarget && g.summonIntro <= 0.15) {
        const reach = bestTarget.isBuilding ? 4.85 : 3.9;
        if (bestDist <= reach) {
          // Turn 3D Fire Giant directly toward target and cleave with obsidian-magma greatsword!
          const dx = bestTarget.x - g.root.position.x;
          const dz = bestTarget.z - g.root.position.z;
          if (dx * dx + dz * dz > 0.01) {
            g.facingYaw = Math.atan2(dx, dz);
          }

          if (g.attackCooldown <= 0) {
            g.attackCooldown = FIRE_GIANT_SMASH_COOLDOWN;
            g.swingAnim = 1.0;
            const hitSample = terrain.sampleHeight(bestTarget.x, bestTarget.z);
            const hitY = hitSample ? hitSample.y : g.root.position.y;
            spawnBurstEffect(bestTarget.x, hitY, bestTarget.z, false);
            context.onFireGiantSmash?.(
              bestTarget.x,
              bestTarget.z,
              FIRE_GIANT_SMASH_RADIUS,
              g.targetTeam,
            );
          }
        } else {
          // March across the floating island toward target enemy tribe
          isMoving = true;
          g.repathTimer -= dt;
          if (g.repathTimer <= 0 || g.waypoints.length === 0) {
            g.repathTimer = 1.8;
            const targetSample = terrain.sampleHeight(bestTarget.x, bestTarget.z);
            const endVec = new THREE.Vector3(
              bestTarget.x,
              targetSample ? targetSample.y : g.root.position.y,
              bestTarget.z,
            );
            const path = terrain.buildPath(g.root.position, endVec);
            g.waypoints = path.length > 0 ? path : [endVec];
          }

          const wp = g.waypoints[0];
          const dx = wp.x - g.root.position.x;
          const dz = wp.z - g.root.position.z;
          const distWp = Math.hypot(dx, dz);
          if (distWp <= 1.2 && g.waypoints.length > 1) {
            g.waypoints.shift();
          } else if (distWp > 0.05) {
            const step = Math.min(distWp, FIRE_GIANT_SPEED * dt);
            const nx = g.root.position.x + (dx / distWp) * step;
            const nz = g.root.position.z + (dz / distWp) * step;
            const ns = terrain.sampleHeight(nx, nz);
            if (ns && ns.word > terrain.getLevelMap().seaLevelWord - 4) {
              g.root.position.set(nx, ns.y, nz);
            } else {
              // Keep marching over narrow gaps with fiery titan stride
              g.root.position.x = nx;
              g.root.position.z = nz;
            }
            g.facingYaw = Math.atan2(dx, dz);
          } else if (g.waypoints.length === 1) {
            g.waypoints.shift();
          }
        }
      }

      if (!isMoving) {
        const groundSample = terrain.sampleHeight(
          g.root.position.x,
          g.root.position.z,
        );
        if (groundSample && groundSample.word > terrain.getLevelMap().seaLevelWord - 4) {
          g.root.position.y = groundSample.y;
        }
      }

      // Colossal summoning rise, smooth 3D facing rotation, marching stride & sword cleave!
      const introProgress = 1.0 - g.summonIntro / 1.35;
      const introScale = THREE.MathUtils.clamp(introProgress, 0.15, 1.0);
      if (isMoving) {
        g.walkPhase += dt * 5.2;
      }

      // Shortest-angle smooth yaw turn toward march/attack direction
      let yawDelta = g.facingYaw - g.model.root.rotation.y;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      g.model.root.rotation.y += yawDelta * Math.min(1, dt * 8.0);
      g.model.root.scale.setScalar(introScale);
      g.model.root.position.y = -(1.0 - introScale) * 3.5;

      animateFireGiant3DModel(
        g.model,
        elapsed,
        g.walkPhase,
        isMoving,
        g.swingAnim,
        g.id * 3.1,
      );

      // Pulse molten ground aura & orbit rising fiery embers around shoulders
      const swingLunge = Math.sin(g.swingAnim * Math.PI);
      g.auraRing.rotation.y = elapsed * 1.4;
      const auraPulse = 0.92 + Math.sin(elapsed * 6.0 + g.id) * 0.12 + swingLunge * 0.35;
      g.auraRing.scale.setScalar(auraPulse * introScale);

      for (const em of g.embers) {
        const cycle = (elapsed * em.speed * 0.45 + em.phase) % 1;
        const ang = elapsed * em.speed + em.phase;
        em.mesh.position.set(
          Math.cos(ang) * em.radius,
          0.6 + cycle * (FIRE_GIANT_HEIGHT * 0.92),
          Math.sin(ang) * em.radius,
        );
        em.mesh.rotation.set(ang, ang * 1.4, 0);
        em.mesh.scale.setScalar((1 - cycle) * 1.15 * introScale);
      }

      // Update billboard boss HP bar when HP changes
      const hpRatio = THREE.MathUtils.clamp(g.hp / g.maxHp, 0, 1);
      const hpPct = Math.round(hpRatio * 100);
      if (hpPct !== g.lastRenderedHpPct) {
        g.lastRenderedHpPct = hpPct;
        drawGiantHpBar(g.hpCtx, hpRatio);
        g.hpTex.needsUpdate = true;
      }
    }
  };

  const reset = () => {
    clearAll();
    nextSummonTimer = randomRange(26, 40);
  };

  const dispose = () => {
    clearAll();
    scene.remove(rootGroup);
    shadowGeo.dispose();
    shadowMat.dispose();
    auraRingGeo.dispose();
    auraRingMat.dispose();
    emberGeo.dispose();
    emberMat.dispose();
    burstRingGeo.dispose();
    burstPillarGeo.dispose();
  };

  return { setSpawnPoints, update, reset, dispose };
}
