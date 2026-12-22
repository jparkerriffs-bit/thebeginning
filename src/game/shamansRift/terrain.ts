import * as THREE from 'three';
import { RiftLane, RiftTeam } from './types';

export const RIFT_WORLD_SIZE = 200;
export const RIFT_HALF_WORLD = RIFT_WORLD_SIZE * 0.5;
export const RIFT_GRID_SEGMENTS = 128;
export const RIFT_GRID_VERTS = RIFT_GRID_SEGMENTS + 1;
export const RIFT_EROSION_SECONDS = 45.0;

export const BLUE_BASE_POS = { x: -74, z: 74 } as const;
export const RED_BASE_POS = { x: 74, z: -74 } as const;

export const OBJECTIVE_COORDS = {
  stoneHead: { x: -20, z: -20 },
  vault: { x: 20, z: 20 },
  swampAltar: { x: -46, z: -12 },
  windTotem: { x: 46, z: 12 },
  earthShrine: { x: -8, z: -50 },
  wildmenCamps: [
    { x: -44, z: 22 },
    { x: 44, z: -22 },
    { x: 10, z: 50 },
  ],
} as const;

export interface TowerSiteSpec {
  id: string;
  team: RiftTeam;
  lane: RiftLane;
  tier: 1 | 2;
  x: number;
  z: number;
}

export const TOWER_SITES: readonly TowerSiteSpec[] = [
  // Blue Top
  { id: 'blue_top_2', team: 'blue', lane: 'top', tier: 2, x: -75, z: 22 },
  { id: 'blue_top_1', team: 'blue', lane: 'top', tier: 1, x: -73, z: -28 },
  // Red Top
  { id: 'red_top_1', team: 'red', lane: 'top', tier: 1, x: -24, z: -72 },
  { id: 'red_top_2', team: 'red', lane: 'top', tier: 2, x: 24, z: -74 },

  // Blue Mid
  { id: 'blue_mid_2', team: 'blue', lane: 'mid', tier: 2, x: -45, z: 45 },
  { id: 'blue_mid_1', team: 'blue', lane: 'mid', tier: 1, x: -21, z: 21 },
  // Red Mid
  { id: 'red_mid_1', team: 'red', lane: 'mid', tier: 1, x: 21, z: -21 },
  { id: 'red_mid_2', team: 'red', lane: 'mid', tier: 2, x: 45, z: -45 },

  // Blue Bot
  { id: 'blue_bot_2', team: 'blue', lane: 'bot', tier: 2, x: -24, z: 74 },
  { id: 'blue_bot_1', team: 'blue', lane: 'bot', tier: 1, x: 24, z: 72 },
  // Red Bot
  { id: 'red_bot_1', team: 'red', lane: 'bot', tier: 1, x: 73, z: 28 },
  { id: 'red_bot_2', team: 'red', lane: 'bot', tier: 2, x: 75, z: -22 },
];

export const LANE_WAYPOINTS: Record<RiftLane, ReadonlyArray<{ x: number; z: number }>> = {
  top: [
    { x: -74, z: 74 },
    { x: -76, z: 38 },
    { x: -75, z: 0 },
    { x: -74, z: -46 },
    { x: -64, z: -66 },
    { x: -44, z: -74 },
    { x: 0, z: -74 },
    { x: 42, z: -75 },
    { x: 74, z: -74 },
  ],
  mid: [
    { x: -74, z: 74 },
    { x: -50, z: 50 },
    { x: -24, z: 24 },
    { x: 0, z: 0 },
    { x: 24, z: -24 },
    { x: 50, z: -50 },
    { x: 74, z: -74 },
  ],
  bot: [
    { x: -74, z: 74 },
    { x: -42, z: 75 },
    { x: 0, z: 74 },
    { x: 44, z: 74 },
    { x: 64, z: 66 },
    { x: 74, z: 46 },
    { x: 75, z: 0 },
    { x: 76, z: -38 },
    { x: 74, z: -74 },
  ],
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function distToPolyline(
  px: number,
  pz: number,
  pts: ReadonlyArray<{ x: number; z: number }>,
): number {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(px, pz, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
    if (d < minD) minD = d;
  }
  return minD;
}

// Deterministic lightweight organic noise for coastal contours
function hashNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.085 + z * 0.04) * 0.45 +
    Math.cos(x * 0.045 - z * 0.092) * 0.35 +
    Math.sin((x + z) * 0.14) * 0.2
  );
}

// Shallow river fords (y = -0.3) linking the three narrow lanes & neutral islands
const SHALLOW_FORDS: ReadonlyArray<readonly [{ x: number; z: number }, { x: number; z: number }]> = [
  // Stone Head island fords (connects Top <-> Stone Head <-> Mid)
  [{ x: -74, z: -24 }, { x: -46, z: -12 }],
  [{ x: -46, z: -12 }, { x: -20, z: -20 }],
  [{ x: -20, z: -20 }, { x: 0, z: 0 }],
  [{ x: -20, z: -20 }, { x: -8, z: -50 }],
  [{ x: -8, z: -50 }, { x: -16, z: -74 }],
  // Vault of Knowledge & Wind Totem fords (connects Mid <-> Vault <-> Bot)
  [{ x: 0, z: 0 }, { x: 20, z: 20 }],
  [{ x: 20, z: 20 }, { x: 46, z: 12 }],
  [{ x: 46, z: 12 }, { x: 74, z: 24 }],
  [{ x: 20, z: 20 }, { x: 10, z: 50 }],
  [{ x: 10, z: 50 }, { x: 18, z: 74 }],
  // Wildmen camp connectors
  [{ x: -44, z: 22 }, { x: -74, z: 16 }],
  [{ x: -44, z: 22 }, { x: -34, z: 34 }],
  [{ x: -44, z: 22 }, { x: -46, z: -12 }],
  [{ x: 44, z: -22 }, { x: 74, z: -16 }],
  [{ x: 44, z: -22 }, { x: 34, z: -34 }],
  [{ x: 44, z: -22 }, { x: 46, z: 12 }],
];

interface IslandSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
  swamp?: boolean;
}

const NEUTRAL_ISLANDS: readonly IslandSpec[] = [
  { x: OBJECTIVE_COORDS.stoneHead.x, z: OBJECTIVE_COORDS.stoneHead.z, radius: 10.5, height: 1.35 },
  { x: OBJECTIVE_COORDS.vault.x, z: OBJECTIVE_COORDS.vault.z, radius: 10.2, height: 1.25 },
  { x: OBJECTIVE_COORDS.swampAltar.x, z: OBJECTIVE_COORDS.swampAltar.z, radius: 12.2, height: 0.95, swamp: true },
  { x: OBJECTIVE_COORDS.windTotem.x, z: OBJECTIVE_COORDS.windTotem.z, radius: 9.2, height: 1.15 },
  { x: OBJECTIVE_COORDS.earthShrine.x, z: OBJECTIVE_COORDS.earthShrine.z, radius: 9.2, height: 1.2 },
  ...OBJECTIVE_COORDS.wildmenCamps.map((c) => ({ x: c.x, z: c.z, radius: 8.6, height: 0.95 })),
];

export class ShamansRiftTerrain {
  readonly mesh: THREE.Mesh;
  readonly waterMesh: THREE.Mesh;
  readonly geometry: THREE.PlaneGeometry;
  readonly waterGeometry: THREE.PlaneGeometry;

  readonly baseHeights: Float32Array;
  readonly heights: Float32Array;
  readonly modifiedAt: Float32Array;
  readonly modifiedFrom: Float32Array;
  readonly scorchMask: Float32Array;

  waterLevel = 0;
  private targetWaterLevel = 0;
  private dirty = false;
  private waterBaseY: Float32Array;
  private waterAnimAccum = 0;

  constructor() {
    this.geometry = new THREE.PlaneGeometry(
      RIFT_WORLD_SIZE,
      RIFT_WORLD_SIZE,
      RIFT_GRID_SEGMENTS,
      RIFT_GRID_SEGMENTS,
    );
    this.geometry.rotateX(-Math.PI / 2);

    const count = RIFT_GRID_VERTS * RIFT_GRID_VERTS;
    this.baseHeights = new Float32Array(count);
    this.heights = new Float32Array(count);
    this.modifiedAt = new Float32Array(count);
    this.modifiedFrom = new Float32Array(count);
    this.scorchMask = new Float32Array(count);
    this.modifiedAt.fill(-9999);

    const colors = new Float32Array(count * 3);
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.generateBaseArchipelago();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, terrainMat);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    this.mesh.name = 'shamans_rift_terrain';

    // Animated translucent ocean plane at y = 0
    this.waterGeometry = new THREE.PlaneGeometry(280, 280, 56, 56);
    this.waterGeometry.rotateX(-Math.PI / 2);
    const waterPos = this.waterGeometry.attributes.position as THREE.BufferAttribute;
    this.waterBaseY = new Float32Array(waterPos.count);
    for (let i = 0; i < waterPos.count; i++) {
      this.waterBaseY[i] = waterPos.getY(i);
    }

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0b5d85,
      emissive: 0x062336,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.18,
      transparent: true,
      opacity: 0.78,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeometry, waterMat);
    this.waterMesh.position.y = 0;
    this.waterMesh.receiveShadow = true;

    this.resetToBase();
  }

  private generateBaseArchipelago(): void {
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const n = hashNoise(x, z);

      // Start with deep ocean floor (y < -2)
      let h = -3.4 + n * 0.25;

      // 1. Shallow river fords (y = -0.3)
      let minFordD = Infinity;
      for (const [a, b] of SHALLOW_FORDS) {
        const d = distToSegment(x, z, a.x, a.z, b.x, b.z);
        if (d < minFordD) minFordD = d;
      }
      const fordFactor = 1 - smoothstep(2.9, 6.2, minFordD + n * 0.65);
      if (fordFactor > 0.001) {
        const fordH = -0.3 + n * 0.08;
        h = Math.max(h, -3.2 + (fordH + 3.2) * fordFactor);
      }

      // 2. Three distinct narrow land lanes (Top, Mid, Bot)
      const dTop = distToPolyline(x, z, LANE_WAYPOINTS.top);
      const dMid = distToPolyline(x, z, LANE_WAYPOINTS.mid);
      const dBot = distToPolyline(x, z, LANE_WAYPOINTS.bot);
      const minLaneD = Math.min(dTop, dMid, dBot);
      const laneMask = 1 - smoothstep(5.4, 10.6, minLaneD + n * 0.85);
      if (laneMask > 0.001) {
        const laneH = 1.1 + n * 0.14;
        h = Math.max(h, -3.2 + (laneH + 3.2) * laneMask);
      }

      // 3. Blue & Red Base Archipelago Plateaus
      const dBlue = Math.hypot(x - BLUE_BASE_POS.x, z - BLUE_BASE_POS.z);
      const dRed = Math.hypot(x - RED_BASE_POS.x, z - RED_BASE_POS.z);
      const blueMask = 1 - smoothstep(18.0, 26.0, dBlue + n * 1.1);
      const redMask = 1 - smoothstep(18.0, 26.0, dRed + n * 1.1);
      const baseMask = Math.max(blueMask, redMask);
      if (baseMask > 0.001) {
        const baseH = 1.65 + n * 0.1;
        h = Math.max(h, -3.2 + (baseH + 3.2) * baseMask);
      }

      // 4. Contested Neutral River Islands
      for (const isl of NEUTRAL_ISLANDS) {
        const d = Math.hypot(x - isl.x, z - isl.z);
        const mask = 1 - smoothstep(isl.radius * 0.68, isl.radius * 1.18, d + n * 0.85);
        if (mask > 0.001) {
          const islH = isl.height + n * 0.12;
          h = Math.max(h, -3.2 + (islH + 3.2) * mask);
        }
      }

      // 5. Elevated Drum Tower Mounds (y = +4.0)
      for (const tower of TOWER_SITES) {
        const d = Math.hypot(x - tower.x, z - tower.z);
        const moundMask = 1 - smoothstep(3.0, 8.8, d);
        if (moundMask > 0.001) {
          const moundH = 4.0;
          h = Math.max(h, h + (moundH - h) * moundMask);
        }
      }

      // Soft outer ocean dropoff near map borders
      const edgeDist = Math.max(Math.abs(x), Math.abs(z));
      if (edgeDist > 92) {
        const drop = smoothstep(92, 99.5, edgeDist);
        h = h * (1 - drop) + -3.8 * drop;
      }

      this.baseHeights[i] = h;
    }
  }

  resetToBase(): void {
    this.waterLevel = 0;
    this.targetWaterLevel = 0;
    if (this.waterMesh) {
      this.waterMesh.position.y = 0;
    }
    this.heights.set(this.baseHeights);
    this.modifiedFrom.set(this.baseHeights);
    this.modifiedAt.fill(-9999);
    this.scorchMask.fill(0);
    this.syncGeometry(true);
  }

  raiseSeaLevel(delta = 0.5): void {
    this.targetWaterLevel += delta;
  }

  getTargetSeaLevel(): number {
    return this.targetWaterLevel;
  }

  worldToGrid(wx: number, wz: number): { gx: number; gz: number } {
    const gx = ((wx + RIFT_HALF_WORLD) / RIFT_WORLD_SIZE) * RIFT_GRID_SEGMENTS;
    const gz = ((wz + RIFT_HALF_WORLD) / RIFT_WORLD_SIZE) * RIFT_GRID_SEGMENTS;
    return {
      gx: clamp(gx, 0, RIFT_GRID_SEGMENTS),
      gz: clamp(gz, 0, RIFT_GRID_SEGMENTS),
    };
  }

  getHeight(wx: number, wz: number): number {
    const { gx, gz } = this.worldToGrid(wx, wz);
    const x0 = Math.floor(gx);
    const z0 = Math.floor(gz);
    const x1 = Math.min(x0 + 1, RIFT_GRID_SEGMENTS);
    const z1 = Math.min(z0 + 1, RIFT_GRID_SEGMENTS);
    const fx = gx - x0;
    const fz = gz - z0;

    const h00 = this.heights[z0 * RIFT_GRID_VERTS + x0];
    const h10 = this.heights[z0 * RIFT_GRID_VERTS + x1];
    const h01 = this.heights[z1 * RIFT_GRID_VERTS + x0];
    const h11 = this.heights[z1 * RIFT_GRID_VERTS + x1];

    const hx0 = h00 + (h10 - h00) * fx;
    const hx1 = h01 + (h11 - h01) * fx;
    return hx0 + (hx1 - hx0) * fz;
  }

  getSlope(wx: number, wz: number): number {
    const step = 1.6;
    const hx = this.getHeight(wx + step, wz) - this.getHeight(wx - step, wz);
    const hz = this.getHeight(wx, wz + step) - this.getHeight(wx, wz - step);
    return Math.hypot(hx, hz) / (step * 2);
  }

  isDeepWater(wx: number, wz: number): boolean {
    return this.getHeight(wx, wz) < this.waterLevel - 1.5;
  }

  isShallowWater(wx: number, wz: number): boolean {
    const h = this.getHeight(wx, wz);
    return h < this.waterLevel + 0.08 && h >= this.waterLevel - 1.5;
  }

  private modifyVertex(idx: number, nextHeight: number, simTime: number, scorch = 0): void {
    const clamped = clamp(nextHeight, -4.4, 7.2);
    this.heights[idx] = clamped;
    this.modifiedFrom[idx] = clamped;
    this.modifiedAt[idx] = simTime;
    if (scorch > 0) {
      this.scorchMask[idx] = Math.max(this.scorchMask[idx], scorch);
    }
    this.dirty = true;
  }

  private forEachVertexInBounds(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    fn: (idx: number, wx: number, wz: number) => void,
  ): void {
    const gMin = this.worldToGrid(minX, minZ);
    const gMax = this.worldToGrid(maxX, maxZ);
    const ix0 = Math.max(0, Math.floor(gMin.gx));
    const ix1 = Math.min(RIFT_GRID_SEGMENTS, Math.ceil(gMax.gx));
    const iz0 = Math.max(0, Math.floor(gMin.gz));
    const iz1 = Math.min(RIFT_GRID_SEGMENTS, Math.ceil(gMax.gz));
    const cell = RIFT_WORLD_SIZE / RIFT_GRID_SEGMENTS;

    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = -RIFT_HALF_WORLD + iz * cell;
      const row = iz * RIFT_GRID_VERTS;
      for (let ix = ix0; ix <= ix1; ix++) {
        const wx = -RIFT_HALF_WORLD + ix * cell;
        fn(row + ix, wx, wz);
      }
    }
  }

  /** [1] Raise Land — Raises a circular dirt mound for wave stacking & blockades */
  castRaiseLand(cx: number, cz: number, simTime: number, radius = 9.5, delta = 3.6): void {
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const falloff = Math.cos((d / radius) * Math.PI * 0.5);
      const strength = falloff * falloff;
      const target = Math.max(this.heights[idx] + delta * strength, 1.0 + delta * 0.72 * strength);
      this.modifyVertex(idx, Math.min(5.2, target), simTime);
    });
  }

  /** [2] Sink Land / Moat — Carves a deep water trench (y < -2) across a lane */
  castSinkLand(cx: number, cz: number, simTime: number, radius = 8.6): void {
    const trenchFloor = this.waterLevel - 2.65;
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const t = 1 - smoothstep(radius * 0.45, radius, d);
      const nextH = this.heights[idx] + (trenchFloor - this.heights[idx]) * t;
      this.modifyVertex(idx, nextH, simTime);
    });
  }

  /** [3] Landbridge — Raises a narrow walkable dirt strip across deep water */
  castLandbridge(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    simTime: number,
    halfWidth = 4.2,
  ): void {
    const minX = Math.min(ax, bx) - halfWidth - 2;
    const maxX = Math.max(ax, bx) + halfWidth + 2;
    const minZ = Math.min(az, bz) - halfWidth - 2;
    const maxZ = Math.max(az, bz) + halfWidth + 2;
    const bridgeH = Math.max(1.05, this.waterLevel + 0.95);

    this.forEachVertexInBounds(minX, maxX, minZ, maxZ, (idx, wx, wz) => {
      const d = distToSegment(wx, wz, ax, az, bx, bz);
      if (d >= halfWidth + 1.8) return;
      const t = 1 - smoothstep(halfWidth * 0.52, halfWidth + 1.8, d);
      if (this.heights[idx] < bridgeH) {
        const nextH = this.heights[idx] + (bridgeH - this.heights[idx]) * t;
        this.modifyVertex(idx, nextH, simTime);
      }
    });
  }

  /** [4] Flatten / Erode — Levels high ground (e.g. enemy Drum Tower mounds) */
  castFlattenErode(cx: number, cz: number, simTime: number, radius = 11.5): void {
    const targetH = Math.max(0.75, this.waterLevel + 0.65);
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const t = (1 - smoothstep(radius * 0.35, radius, d)) * 0.88;
      const nextH = this.heights[idx] + (targetH - this.heights[idx]) * t;
      this.modifyVertex(idx, nextH, simTime);
    });
  }

  /** Earth Spirit Shrine passive buff — gently lifts a walkable earthen pad underfoot */
  raiseEarthwalkerStep(cx: number, cz: number, simTime: number): void {
    const radius = 5.4;
    const padH = Math.max(0.9, this.waterLevel + 0.85);
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      if (this.heights[idx] >= padH) return;
      const t = 1 - smoothstep(radius * 0.4, radius, d);
      const nextH = this.heights[idx] + (padH - this.heights[idx]) * t;
      this.modifyVertex(idx, nextH, simTime);
    });
  }

  /** Worship Stone Head Tectonic Shockwave — flattens hills & fills moats along its wave front */
  applyShockwavePulse(cx: number, cz: number, simTime: number, radius = 11.5): void {
    const levelH = Math.max(1.05, this.waterLevel + 0.95);
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const t = 1 - smoothstep(radius * 0.3, radius, d);
      const nextH = this.heights[idx] + (levelH - this.heights[idx]) * t * 0.92;
      this.modifyVertex(idx, nextH, simTime);
    });
  }

  /** Vault Relic: Volcano — raises a scorched volcanic crater */
  castVolcano(cx: number, cz: number, simTime: number): void {
    const radius = 16.5;
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const u = d / radius;
      // Volcanic rim peak around u=0.34, crater dip in center
      const cone = Math.max(0, 1 - u);
      const craterDip = u < 0.28 ? (0.28 - u) * 5.2 : 0;
      const volcanoH = 1.0 + cone * 5.8 - craterDip;
      const t = 1 - smoothstep(radius * 0.55, radius, d);
      const nextH = this.heights[idx] + (volcanoH - this.heights[idx]) * t;
      this.modifyVertex(idx, nextH, simTime, Math.min(1, cone * 1.4));
    });
  }

  /** Vault Relic: Earthquake — tears a jagged trench & flattens nearby hills */
  castEarthquake(cx: number, cz: number, simTime: number): void {
    const radius = 19.0;
    this.forEachVertexInBounds(cx - radius, cx + radius, cz - radius, cz + radius, (idx, wx, wz) => {
      const d = Math.hypot(wx - cx, wz - cz);
      if (d >= radius) return;
      const dx = wx - cx;
      const dz = wz - cz;
      // Diagonal tectonic fissure
      const fissureD = Math.abs(dx * 0.72 + dz * 0.69 + Math.sin(dx * 0.28) * 1.8);
      const t = 1 - smoothstep(radius * 0.5, radius, d);
      if (fissureD < 4.2) {
        const trench = this.waterLevel - 2.6;
        const nextH = this.heights[idx] + (trench - this.heights[idx]) * t;
        this.modifyVertex(idx, nextH, simTime, 0.55 * t);
      } else {
        const rumble = Math.sin(wx * 0.45) * Math.cos(wz * 0.45) * 0.55;
        const nextH = Math.min(this.heights[idx], 0.9) + rumble * t;
        this.modifyVertex(idx, nextH, simTime, 0.25 * t);
      }
    });
  }

  update(dt: number, simTime: number): void {
    // Smoothly rise ocean level on Tidal Surge
    if (Math.abs(this.targetWaterLevel - this.waterLevel) > 0.001) {
      const step = Math.min(dt * 0.45, Math.abs(this.targetWaterLevel - this.waterLevel));
      this.waterLevel += Math.sign(this.targetWaterLevel - this.waterLevel) * step;
      this.waterMesh.position.y = this.waterLevel;
      this.dirty = true;
    }

    // Animate ocean wave ripples at ~30Hz equivalent smoothly
    this.waterAnimAccum += dt;
    if (this.waterAnimAccum >= 0.033) {
      this.waterAnimAccum = 0;
      const wPos = this.waterGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wPos.count; i++) {
        const wx = wPos.getX(i);
        const wz = wPos.getZ(i);
        const wave =
          Math.sin(wx * 0.09 + simTime * 1.65) * 0.11 +
          Math.cos(wz * 0.11 - simTime * 1.35) * 0.09;
        wPos.setY(i, this.waterBaseY[i] + wave);
      }
      wPos.needsUpdate = true;
    }

    // Natural Terrain Erosion — interpolate modified vertices back to base over 45s
    const count = this.heights.length;
    for (let i = 0; i < count; i++) {
      const modTime = this.modifiedAt[i];
      if (modTime < -1000) continue;
      const age = simTime - modTime;
      const base = this.baseHeights[i];
      if (age >= RIFT_EROSION_SECONDS) {
        this.heights[i] = base;
        this.modifiedFrom[i] = base;
        this.modifiedAt[i] = -9999;
        this.scorchMask[i] = 0;
        this.dirty = true;
      } else if (age > 0) {
        const frac = age / RIFT_EROSION_SECONDS;
        const eased = frac * frac * (3 - 2 * frac);
        const nextH = this.modifiedFrom[i] + (base - this.modifiedFrom[i]) * eased;
        if (Math.abs(nextH - this.heights[i]) > 0.004) {
          this.heights[i] = nextH;
          this.dirty = true;
        }
        if (this.scorchMask[i] > 0) {
          this.scorchMask[i] = Math.max(0, this.scorchMask[i] * (1 - dt * 0.04));
        }
      }
    }

    if (this.dirty) {
      this.syncGeometry(false);
      this.dirty = false;
    }
  }

  private syncGeometry(forceAll: boolean): void {
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.geometry.attributes.color as THREE.BufferAttribute;
    const count = this.heights.length;
    const wLevel = this.waterLevel;
    const swampX = OBJECTIVE_COORDS.swampAltar.x;
    const swampZ = OBJECTIVE_COORDS.swampAltar.z;

    for (let i = 0; i < count; i++) {
      const h = this.heights[i];
      if (forceAll || Math.abs(pos.getY(i) - h) > 0.0005) {
        pos.setY(i, h);
      }

      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const rel = h - wLevel;
      const scorch = this.scorchMask[i];

      let r = 0;
      let g = 0;
      let b = 0;

      if (rel < -1.5) {
        // Deep ocean seabed
        const t = clamp((-rel - 1.5) / 2.2, 0, 1);
        r = 0.05 * (1 - t) + 0.02 * t;
        g = 0.16 * (1 - t) + 0.07 * t;
        b = 0.28 * (1 - t) + 0.16 * t;
      } else if (rel < 0.05) {
        // Shallow river ford sandbar
        const t = clamp((rel + 1.5) / 1.55, 0, 1);
        r = 0.14 + 0.44 * t;
        g = 0.34 + 0.34 * t;
        b = 0.38 + 0.18 * t;
      } else if (rel < 0.55) {
        // Wet coastal sand
        const t = clamp((rel - 0.05) / 0.5, 0, 1);
        r = 0.64 - 0.22 * t;
        g = 0.62 - 0.06 * t;
        b = 0.45 - 0.18 * t;
      } else if (rel < 2.25) {
        // Lush archipelago grass / lane terrain (murkier near Swamp Altar)
        const swampD = Math.hypot(wx - swampX, wz - swampZ);
        const swampT = 1 - smoothstep(6, 15, swampD);
        const t = clamp((rel - 0.55) / 1.7, 0, 1);
        r = (0.26 + 0.16 * t) * (1 - swampT) + 0.18 * swampT;
        g = (0.51 - 0.04 * t) * (1 - swampT) + 0.34 * swampT;
        b = (0.22 + 0.04 * t) * (1 - swampT) + 0.19 * swampT;
      } else {
        // Elevated Drum Tower dirt mounds & rocky high ground (y >= +2.25 up to +4+)
        const t = clamp((rel - 2.25) / 2.2, 0, 1);
        r = 0.46 + 0.14 * t;
        g = 0.38 + 0.08 * t;
        b = 0.25 + 0.07 * t;
      }

      // Subtle tint near Blue/Red bases
      const dBlue = Math.hypot(wx - BLUE_BASE_POS.x, wz - BLUE_BASE_POS.z);
      if (dBlue < 20 && rel > 0.4) {
        const bt = (1 - dBlue / 20) * 0.24;
        r = r * (1 - bt) + 0.22 * bt;
        g = g * (1 - bt) + 0.45 * bt;
        b = b * (1 - bt) + 0.68 * bt;
      }
      const dRed = Math.hypot(wx - RED_BASE_POS.x, wz - RED_BASE_POS.z);
      if (dRed < 20 && rel > 0.4) {
        const rt = (1 - dRed / 20) * 0.24;
        r = r * (1 - rt) + 0.66 * rt;
        g = g * (1 - rt) + 0.26 * rt;
        b = b * (1 - rt) + 0.22 * rt;
      }

      if (scorch > 0.01) {
        const st = clamp(scorch, 0, 1);
        r = r * (1 - st) + (rel > 3.2 ? 0.92 : 0.22) * st;
        g = g * (1 - st) + (rel > 3.2 ? 0.32 : 0.14) * st;
        b = b * (1 - st) + (rel > 3.2 ? 0.08 : 0.12) * st;
      }

      col.setXYZ(i, r, g, b);
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.waterGeometry.dispose();
    (this.waterMesh.material as THREE.Material).dispose();
  }
}
