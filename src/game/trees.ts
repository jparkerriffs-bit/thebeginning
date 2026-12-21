import * as THREE from 'three';
import {
  TREE_MAX_WOOD,
  TREE_REGROW_INTERVAL_SECONDS,
  TREE_STUMP_SPROUT_SECONDS,
  WOOD_PILE_DECAY_SECONDS,
} from './constants';
import {
  LEVEL1_CENTER_Z,
  LevelTreePlacement,
  WORLD_LAND_SCALE,
} from './levelData';
import { TerrainSystem } from './terrain';
import { createTreeAxeIconTexture } from './textures';

export type TreeSizeTier = 'small' | 'medium' | 'large' | 'giant';

export interface TreeNode {
  id: string;
  sizeTier: TreeSizeTier;
  group: THREE.Group;
  foliageGroup: THREE.Group;
  stumpGroup: THREE.Group;
  axeSprite: THREE.Sprite;
  axeMat: THREE.SpriteMaterial;
  hitMesh: THREE.Mesh;
  position: THREE.Vector3;
  baseScale: number;
  crownHeight: number;
  woodRemaining: number;
  maxWood: number;
  regrowTimer: number;
  chopSway: number;
  axeOrderTimer: number;
  axeTargeted: boolean;
}

export interface WoodPileNode {
  id: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: THREE.Vector3;
  woodCount: number;
  decayRemaining: number;
  decayDuration: number;
}

export interface WoodHoverSnapshot {
  id: string;
  kind: 'tree' | 'pile';
  screenX: number;
  screenY: number;
  woodRemaining: number;
  maxWood: number;
  isStump: boolean;
  regrowRemaining: number; // Seconds until +1 log (68s standing, 330s stump) or 0 if full
  regrowTotal: number;
  decayRemaining: number; // Seconds until unused wood pile disappears (for piles)
  decayTotal: number;
}

export interface WoodResourceSystem {
  group: THREE.Group;
  getClickableTargets: () => THREE.Object3D[];
  getHoverableTargets: () => THREE.Object3D[];
  getTreeByObject: (obj: THREE.Object3D) => TreeNode | null;
  getWoodPileByObject: (obj: THREE.Object3D) => WoodPileNode | null;
  getTreeById: (treeId: string) => TreeNode | null;
  getPileById: (pileId: string) => WoodPileNode | null;
  findNearestWoodSource: (
    from: THREE.Vector3,
    opts?: { sustainable?: boolean; homePos?: THREE.Vector3 },
  ) => { kind: 'tree'; node: TreeNode } | { kind: 'pile'; node: WoodPileNode } | null;
  findNearestStandingTree: (
    from: THREE.Vector3,
    maxRadius: number,
  ) => TreeNode | null;
  nudgeTree: (treeId: string) => void;
  markTreeAxeOrder: (treeId: string) => void;
  syncTargetedTrees: (targetedIds: ReadonlySet<string>) => void;
  harvestFromTree: (treeId: string) => boolean;
  takeFromPile: (pileId: string) => boolean;
  spawnWoodPile: (x: number, z: number, count: number) => WoodPileNode;
  hasTreeNearPoint: (x: number, z: number, radius: number) => boolean;
  blastTreesInRadius: (x: number, z: number, radius: number) => number;
  getHoveredWoodSnapshot: (
    kind: 'tree' | 'pile' | null,
    id: string | null,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
  ) => WoodHoverSnapshot | null;
  setHoveredTreeId: (treeId: string | null) => void;
  getTotalStandingTrees: () => number;
  update: (delta: number, elapsed?: number) => void;
  resetForMap: (
    terrain: TerrainSystem,
    customTrees?: ReadonlyArray<LevelTreePlacement>,
  ) => void;
  dispose: () => void;
}

const _projVec = new THREE.Vector3();

interface TreeTierSpec {
  scale: number;
  trunkTopR: number;
  trunkBottomR: number;
  trunkHeight: number;
  rootTopR: number;
  rootBottomR: number;
  tiers: Array<{ r: number; h: number; y: number }>;
  crownHeight: number;
  hitRadius: number;
  hitHeight: number;
  palette: number[];
}

const TREE_SIZE_SPECS: Record<TreeSizeTier, TreeTierSpec> = {
  // 1. Small young harvestable timber sapling — compact, bright sunlit spring-emerald
  small: {
    scale: 0.62,
    trunkTopR: 0.12,
    trunkBottomR: 0.22,
    trunkHeight: 1.18,
    rootTopR: 0.2,
    rootBottomR: 0.34,
    tiers: [
      { r: 0.96, h: 1.14, y: 1.3 },
      { r: 0.7, h: 0.98, y: 1.94 },
      { r: 0.4, h: 0.76, y: 2.48 },
    ],
    crownHeight: 2.95,
    hitRadius: 0.85,
    hitHeight: 2.95,
    palette: [0x4c9a42, 0x56a849, 0x438e3d],
  },
  // 2. Medium harvestable timber pine — classic 4-tier lush sunlit green silhouette
  medium: {
    scale: 0.92,
    trunkTopR: 0.14,
    trunkBottomR: 0.26,
    trunkHeight: 1.42,
    rootTopR: 0.24,
    rootBottomR: 0.4,
    tiers: [
      { r: 1.08, h: 1.26, y: 1.52 },
      { r: 0.86, h: 1.16, y: 2.22 },
      { r: 0.62, h: 1.0, y: 2.86 },
      { r: 0.36, h: 0.8, y: 3.4 },
    ],
    crownHeight: 3.85,
    hitRadius: 0.96,
    hitHeight: 3.85,
    palette: [0x3d883f, 0x469445, 0x367d39],
  },
  // 3. Large mature harvestable timber pine — broad rich emerald boughs & thick trunk
  large: {
    scale: 1.24,
    trunkTopR: 0.16,
    trunkBottomR: 0.3,
    trunkHeight: 1.62,
    rootTopR: 0.28,
    rootBottomR: 0.46,
    tiers: [
      { r: 1.18, h: 1.4, y: 1.72 },
      { r: 0.96, h: 1.28, y: 2.48 },
      { r: 0.72, h: 1.12, y: 3.16 },
      { r: 0.42, h: 0.9, y: 3.74 },
    ],
    crownHeight: 4.25,
    hitRadius: 1.08,
    hitHeight: 4.25,
    palette: [0x31783c, 0x398443, 0x2c6d36],
  },
  // 4. Giant ancient harvestable timber pine — towering 5-tier landmark trunk & broad canopy
  giant: {
    scale: 1.62,
    trunkTopR: 0.19,
    trunkBottomR: 0.36,
    trunkHeight: 1.88,
    rootTopR: 0.33,
    rootBottomR: 0.54,
    tiers: [
      { r: 1.26, h: 1.48, y: 1.9 },
      { r: 1.06, h: 1.38, y: 2.68 },
      { r: 0.84, h: 1.24, y: 3.4 },
      { r: 0.58, h: 1.06, y: 4.04 },
      { r: 0.34, h: 0.86, y: 4.6 },
    ],
    crownHeight: 5.1,
    hitRadius: 1.18,
    hitHeight: 5.1,
    palette: [0x286737, 0x30743f, 0x245e32],
  },
};

const TREE_SIZE_ORDER: TreeSizeTier[] = ['small', 'medium', 'large', 'giant'];

const treeWindTimeUniform = { value: 0 };

function applyTreeWindSway(
  mat: THREE.MeshStandardMaterial,
  swayScale: number,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTreeWindTime = treeWindTimeUniform;
    shader.uniforms.uSwayScale = { value: swayScale };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTreeWindTime;
        uniform float uSwayScale;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float tipH = smoothstep(-0.45, 0.75, position.y);
        float phase = uTreeWindTime * 1.35 + wOrigin.x * 0.27 + wOrigin.z * 0.23;
        float swayX = (sin(phase) * 0.075 + sin(phase * 2.15 + 0.9) * 0.025) * uSwayScale * tipH;
        float swayZ = (cos(phase * 0.85 + 0.6) * 0.055) * uSwayScale * tipH;
        transformed.x += swayX;
        transformed.z += swayZ;`,
      );
  };
  mat.customProgramCacheKey = () => `rts-tree-wind-sway-${swayScale.toFixed(2)}`;
}

function createCompositePineTree(
  sizeTier: TreeSizeTier,
  tintHex: number,
  trunkMat: THREE.MeshStandardMaterial,
  rootMat: THREE.MeshStandardMaterial,
  cutWoodMat: THREE.MeshStandardMaterial,
): {
  group: THREE.Group;
  foliageGroup: THREE.Group;
  stumpGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  crownHeight: number;
} {
  const spec = TREE_SIZE_SPECS[sizeTier];
  const tree = new THREE.Group();

  // Standing tree visuals (scaled by sizeTier + woodRemaining 1..4)
  const foliageGroup = new THREE.Group();
  tree.add(foliageGroup);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(
      spec.trunkTopR,
      spec.trunkBottomR,
      spec.trunkHeight,
      7,
    ),
    trunkMat,
  );
  trunk.position.y = spec.trunkHeight * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  foliageGroup.add(trunk);

  const root = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.rootTopR, spec.rootBottomR, 0.32, 6),
    rootMat,
  );
  root.position.y = 0.16;
  root.castShadow = true;
  root.receiveShadow = true;
  foliageGroup.add(root);

  // Subtle warm timber-mulch ring around harvestable trees so players spot choppable groves instantly
  const mulchRing = new THREE.Mesh(
    new THREE.RingGeometry(spec.rootBottomR * 0.88, spec.rootBottomR * 1.65, 10),
    new THREE.MeshBasicMaterial({
      color: 0x5e4326,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  mulchRing.rotation.x = -Math.PI / 2;
  mulchRing.position.y = 0.03;
  foliageGroup.add(mulchRing);

  // Subtle natural sunlit gradient from shaded lower boughs to bright sunlit crown spire
  const baseColor = new THREE.Color(tintHex);
  const lowerColor = baseColor.clone().multiplyScalar(0.84);
  const midColor = baseColor.clone();
  const crownColor = baseColor.clone().offsetHSL(0.018, 0.06, 0.085);

  const lowerMat = new THREE.MeshStandardMaterial({
    color: lowerColor,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
  });
  applyTreeWindSway(lowerMat, 0.65);
  const midMat = new THREE.MeshStandardMaterial({
    color: midColor,
    roughness: 0.84,
    metalness: 0.0,
    flatShading: true,
  });
  applyTreeWindSway(midMat, 1.0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: crownColor,
    roughness: 0.8,
    metalness: 0.0,
    flatShading: true,
  });
  applyTreeWindSway(crownMat, 1.38);

  const lastIdx = spec.tiers.length - 1;
  spec.tiers.forEach((tier, idx) => {
    const tierMat =
      idx === 0 ? lowerMat : idx === lastIdx ? crownMat : midMat;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(tier.r, tier.h, 7),
      tierMat,
    );
    cone.position.y = tier.y;
    cone.rotation.y = idx * 0.62;
    cone.castShadow = true;
    cone.receiveShadow = true;
    foliageGroup.add(cone);
  });

  // Cut stump visual shown when chopped completely to 0 logs (330s sprout penalty)
  const stumpGroup = new THREE.Group();
  stumpGroup.visible = false;
  tree.add(stumpGroup);

  const stumpBase = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.rootTopR + 0.02, spec.rootBottomR + 0.01, 0.38, 7),
    rootMat,
  );
  stumpBase.position.y = 0.19;
  stumpBase.castShadow = true;
  stumpBase.receiveShadow = true;
  stumpGroup.add(stumpBase);

  const stumpTop = new THREE.Mesh(
    new THREE.CircleGeometry(spec.rootTopR + 0.015, 7),
    cutWoodMat,
  );
  stumpTop.rotation.x = -Math.PI / 2;
  stumpTop.position.y = 0.385;
  stumpGroup.add(stumpTop);

  // Clean invisible cylinder hitbox sized to this tree tier for reliable clicking & hovering
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.hitRadius, spec.hitRadius, spec.hitHeight, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = spec.hitHeight * 0.5;
  tree.add(hitMesh);

  return {
    group: tree,
    foliageGroup,
    stumpGroup,
    hitMesh,
    crownHeight: spec.crownHeight,
  };
}

function createCompositeWoodPile(
  logMat: THREE.MeshStandardMaterial,
  barkMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; hitMesh: THREE.Mesh } {
  const pile = new THREE.Group();
  const logGeo = new THREE.CylinderGeometry(0.14, 0.15, 1.15, 7);
  logGeo.rotateZ(Math.PI / 2);

  const offsets = [
    [0, 0.14, -0.18, 0.08],
    [0, 0.14, 0.18, -0.06],
    [0, 0.36, 0, 0.04],
  ];
  for (const [x, y, z, ry] of offsets) {
    const log = new THREE.Mesh(logGeo, barkMat);
    log.position.set(x, y, z);
    log.rotation.y = ry;
    log.castShadow = true;
    log.receiveShadow = true;
    pile.add(log);

    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.135, 7), logMat);
      cap.position.set(x + side * 0.58, y, z);
      cap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      pile.add(cap);
    }
  }

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.9, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 0.45;
  pile.add(hitMesh);

  return { group: pile, hitMesh };
}

/**
/**
 * Starter tree groves placed symmetrically across Level 1's four corner
 * peninsulas (NW Blue, NE Red, SE Yellow, SW Green), bridge flanks, and
 * Central Citadel, leaving generous flat space open around each tribe's
 * Reincarnation Circle at (±48, LEVEL1_CENTER_Z ± 48).
 */
const DEFAULT_TREE_LAYOUT: Array<{
  x: number;
  z: number;
  sizeTier: TreeSizeTier;
  tint?: number;
  rotY: number;
}> = (() => {
  const cz = LEVEL1_CENTER_Z;
  const s = WORLD_LAND_SCALE;
  const out: Array<{
    x: number;
    z: number;
    sizeTier: TreeSizeTier;
    tint?: number;
    rotY: number;
  }> = [];

  // Mirror a rich 12-tree timber grove along the outer perimeter of all 4 enlarged bases
  // (keeping the huge flat interior around each tribe spawn wide open for building lots of Huts!)
  const quadrantGrove: Array<{
    dx: number;
    dz: number;
    sizeTier: TreeSizeTier;
    tint: number;
    rotY: number;
  }> = [
    { dx: 74.0, dz: 56.0, sizeTier: 'giant', tint: 0x245634, rotY: 0.35 },
    { dx: 72.5, dz: 66.5, sizeTier: 'large', tint: 0x2e663b, rotY: 1.9 },
    { dx: 57.0, dz: 75.0, sizeTier: 'medium', tint: 0x397643, rotY: 3.1 },
    { dx: 77.5, dz: 63.0, sizeTier: 'small', tint: 0x488c4a, rotY: 4.5 },
    { dx: 66.0, dz: 76.5, sizeTier: 'small', tint: 0x448546, rotY: 5.2 },
    { dx: 74.0, dz: 73.5, sizeTier: 'large', tint: 0x2a5f37, rotY: 2.6 },
    { dx: 38.0, dz: 65.0, sizeTier: 'large', tint: 0x2c6139, rotY: 0.9 },
    { dx: 65.0, dz: 38.0, sizeTier: 'medium', tint: 0x387442, rotY: 2.2 },
    { dx: 36.5, dz: 38.5, sizeTier: 'giant', tint: 0x225132, rotY: 1.4 },
    { dx: 44.5, dz: 36.0, sizeTier: 'small', tint: 0x4b914c, rotY: 3.8 },
    { dx: 71.0, dz: 48.0, sizeTier: 'medium', tint: 0x347040, rotY: 0.7 },
    { dx: 48.0, dz: 71.0, sizeTier: 'large', tint: 0x295e36, rotY: 4.9 },
  ];

  const signs: Array<[number, number, number]> = [
    [-1, -1, 0.0], // NW (Team 1 Blue)
    [1, -1, 1.3], // NE (Team 2 Red)
    [1, 1, 2.7], // SE (Team 3 Yellow)
    [-1, 1, 4.1], // SW (Team 4 Green)
  ];

  for (const [sx, sz, rotOff] of signs) {
    for (const g of quadrantGrove) {
      out.push({
        x: sx * g.dx * s,
        z: cz + sz * g.dz * s,
        sizeTier: g.sizeTier,
        tint: g.tint,
        rotY: (g.rotY + rotOff) % (Math.PI * 2),
      });
    }
  }

  // Scenic trees flanking the Central Citadel lowland corners
  out.push(
    { x: -11.5 * s, z: cz - 11.5 * s, sizeTier: 'large', tint: 0x2b5f38, rotY: 0.5 },
    { x: 11.5 * s, z: cz - 11.5 * s, sizeTier: 'medium', tint: 0x387442, rotY: 2.1 },
    { x: 11.5 * s, z: cz + 11.5 * s, sizeTier: 'large', tint: 0x2f683c, rotY: 3.6 },
    { x: -11.5 * s, z: cz + 11.5 * s, sizeTier: 'medium', tint: 0x377240, rotY: 5.0 },
    // Mid-bridge accents along outer cardinal causeways
    { x: 0, z: cz - 41.0 * s, sizeTier: 'small', tint: 0x468948, rotY: 1.1 },
    { x: 0, z: cz + 41.0 * s, sizeTier: 'small', tint: 0x468948, rotY: 2.8 },
    { x: -41.0 * s, z: cz, sizeTier: 'small', tint: 0x468948, rotY: 4.2 },
    { x: 41.0 * s, z: cz, sizeTier: 'small', tint: 0x468948, rotY: 5.5 },
  );

  return out;
})();

export function createWoodResourceSystem(
  scene: THREE.Scene,
  terrain: TerrainSystem,
  initialCustomTrees?: ReadonlyArray<LevelTreePlacement>,
): WoodResourceSystem {
  const group = new THREE.Group();
  scene.add(group);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x82512c,
    roughness: 0.86,
    metalness: 0.0,
  });
  const rootMat = new THREE.MeshStandardMaterial({
    color: 0x623d22,
    roughness: 0.92,
    metalness: 0.0,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x7b5030,
    roughness: 0.88,
    metalness: 0.0,
  });
  const cutWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd2af7c,
    roughness: 0.8,
    metalness: 0.0,
  });
  const axeIconTex = createTreeAxeIconTexture();

  let activeTerrain = terrain;
  const trees = new Map<string, TreeNode>();
  const piles = new Map<string, WoodPileNode>();
  let nextId = 1;
  let internalElapsed = 0;

  const syncTreeVisual = (tree: TreeNode) => {
    if (tree.woodRemaining <= 0) {
      tree.foliageGroup.visible = false;
      tree.stumpGroup.visible = true;
      tree.stumpGroup.scale.setScalar(tree.baseScale);
      tree.hitMesh.scale.set(0.65 * tree.baseScale, 0.25, 0.65 * tree.baseScale);
      tree.hitMesh.position.y = 0.45;
    } else {
      tree.foliageGroup.visible = true;
      tree.stumpGroup.visible = false;
      // Clear visual step per log (1..4) layered on top of each tree's distinct 4-size tier
      const maturityScale =
        0.52 + 0.48 * (tree.woodRemaining / tree.maxWood);
      tree.foliageGroup.scale.setScalar(tree.baseScale * maturityScale);
      const hitScale =
        tree.baseScale * (0.72 + 0.28 * (tree.woodRemaining / tree.maxWood));
      tree.hitMesh.scale.setScalar(hitScale);
      tree.hitMesh.position.y = tree.crownHeight * 0.48 * tree.baseScale * maturityScale;
    }
  };

  const disposeNodeGroup = (g: THREE.Group) => {
    group.remove(g);
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geos.add(obj.geometry);
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) {
          if (
            m &&
            m !== trunkMat &&
            m !== rootMat &&
            m !== barkMat &&
            m !== cutWoodMat
          ) {
            mats.add(m);
          }
        }
      } else if (obj instanceof THREE.Sprite) {
        if (obj.material) mats.add(obj.material as THREE.Material);
      }
    });
    for (const geo of geos) geo.dispose();
    for (const mat of mats) mat.dispose();
  };

  const spawnTree = (
    x: number,
    z: number,
    sizeTier: TreeSizeTier,
    tint?: number,
    rotY = 0,
  ) => {
    const sample = activeTerrain.sampleHeight(x, z);
    if (!sample || !sample.walkable) return;

    const spec = TREE_SIZE_SPECS[sizeTier];
    const resolvedTint =
      tint ?? spec.palette[nextId % spec.palette.length];
    const id = `tree_${nextId++}`;
    const {
      group: treeGroup,
      foliageGroup,
      stumpGroup,
      hitMesh,
      crownHeight,
    } = createCompositePineTree(
      sizeTier,
      resolvedTint,
      trunkMat,
      rootMat,
      cutWoodMat,
    );
    treeGroup.position.set(x, sample.y - 0.03, z);
    treeGroup.rotation.y = rotY;
    hitMesh.userData = { kind: 'tree', id };

    const axeMat = new THREE.SpriteMaterial({
      map: axeIconTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const axeSprite = new THREE.Sprite(axeMat);
    axeSprite.scale.set(1.25, 1.25, 1);
    axeSprite.position.set(0, crownHeight * spec.scale + 0.85, 0);
    axeSprite.renderOrder = 14;
    axeSprite.visible = false;
    treeGroup.add(axeSprite);

    group.add(treeGroup);

    const node: TreeNode = {
      id,
      sizeTier,
      group: treeGroup,
      foliageGroup,
      stumpGroup,
      axeSprite,
      axeMat,
      hitMesh,
      position: new THREE.Vector3(x, sample.y, z),
      baseScale: spec.scale,
      crownHeight,
      woodRemaining: TREE_MAX_WOOD,
      maxWood: TREE_MAX_WOOD,
      regrowTimer: 0,
      chopSway: 0,
      axeOrderTimer: 0,
      axeTargeted: false,
    };
    syncTreeVisual(node);
    trees.set(id, node);
  };

  const spawnWoodPile = (x: number, z: number, count: number): WoodPileNode => {
    const sample = activeTerrain.sampleHeight(x, z);
    const y = sample ? sample.y : 0;
    const id = `pile_${nextId++}`;
    const { group: pileGroup, hitMesh } = createCompositeWoodPile(
      cutWoodMat,
      barkMat,
    );
    pileGroup.position.set(x, y, z);
    hitMesh.userData = { kind: 'pile', id };
    group.add(pileGroup);

    const node: WoodPileNode = {
      id,
      group: pileGroup,
      hitMesh,
      position: new THREE.Vector3(x, y, z),
      woodCount: Math.max(1, count),
      decayRemaining: WOOD_PILE_DECAY_SECONDS,
      decayDuration: WOOD_PILE_DECAY_SECONDS,
    };
    piles.set(id, node);
    return node;
  };

  const resetForMap = (
    nextTerrain: TerrainSystem,
    customTrees?: ReadonlyArray<LevelTreePlacement>,
  ) => {
    activeTerrain = nextTerrain;
    for (const t of trees.values()) disposeNodeGroup(t.group);
    trees.clear();
    for (const p of piles.values()) disposeNodeGroup(p.group);
    piles.clear();

    if (customTrees && customTrees.length > 0) {
      for (const spec of customTrees) {
        spawnTree(spec.x, spec.z, spec.sizeTier, undefined, spec.rotY);
      }
      return;
    }

    const map = nextTerrain.getLevelMap();
    if (map.isDefaultSixPlane) {
      for (const spec of DEFAULT_TREE_LAYOUT) {
        spawnTree(spec.x, spec.z, spec.sizeTier, spec.tint, spec.rotY);
      }
    } else {
      for (let i = 0; i < 28; i++) {
        const angle = i * 2.39996;
        const r = 6 + i * 1.25;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        const sizeTier = TREE_SIZE_ORDER[i % TREE_SIZE_ORDER.length];
        spawnTree(x, z, sizeTier, undefined, (i * 1.37) % (Math.PI * 2));
      }
    }
  };

  resetForMap(terrain, initialCustomTrees);

  const getClickableTargets = (): THREE.Object3D[] => {
    const out: THREE.Object3D[] = [];
    for (const t of trees.values()) {
      if (t.woodRemaining > 0) out.push(t.hitMesh);
    }
    for (const p of piles.values()) out.push(p.hitMesh);
    return out;
  };

  const getHoverableTargets = (): THREE.Object3D[] => {
    const out: THREE.Object3D[] = [];
    for (const t of trees.values()) out.push(t.hitMesh);
    for (const p of piles.values()) out.push(p.hitMesh);
    return out;
  };

  const getTreeByObject = (obj: THREE.Object3D): TreeNode | null => {
    if (obj.userData?.kind === 'tree') {
      return trees.get(obj.userData.id as string) ?? null;
    }
    return null;
  };

  const getWoodPileByObject = (obj: THREE.Object3D): WoodPileNode | null => {
    if (obj.userData?.kind === 'pile') {
      return piles.get(obj.userData.id as string) ?? null;
    }
    return null;
  };

  const getTreeById = (treeId: string): TreeNode | null =>
    trees.get(treeId) ?? null;

  const getPileById = (pileId: string): WoodPileNode | null =>
    piles.get(pileId) ?? null;

  const findNearestWoodSource = (
    from: THREE.Vector3,
    opts?: { sustainable?: boolean; homePos?: THREE.Vector3 },
  ) => {
    let bestDist = Infinity;
    let best:
      | { kind: 'tree'; node: TreeNode }
      | { kind: 'pile'; node: WoodPileNode }
      | null = null;

    // Prioritize loose wood piles before they decay
    for (const p of piles.values()) {
      if (p.woodCount <= 0) continue;
      const d = from.distanceTo(p.position) * 0.68;
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'pile', node: p };
      }
    }

    if (opts?.sustainable) {
      // Human-like Populous tree farming: harvest standing trees with >= 2 logs so
      // trees stay standing at 1 log and regrow +1 log every 68s instead of turning
      // into 330s stumps!
      for (const t of trees.values()) {
        if (t.woodRemaining < 2) continue;
        // Favor fuller 3-4 log trees slightly so the whole forest regrows in parallel
        const weight = t.woodRemaining >= 3 ? 0.92 : 1.08;
        const d = from.distanceTo(t.position) * weight;
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'tree', node: t };
        }
      }
      if (best && bestDist <= 82) {
        return best;
      }

      // Emergency fallback: only chop a 1-log tree if zero 2+ log trees exist nearby,
      // and always preserve at least 8 living standing trees near home as a permanent timber farm!
      const anchor = opts.homePos ?? from;
      let localLivingCount = 0;
      for (const t of trees.values()) {
        if (t.woodRemaining > 0 && anchor.distanceTo(t.position) <= 68) {
          localLivingCount++;
        }
      }
      if (localLivingCount > 8) {
        for (const t of trees.values()) {
          if (t.woodRemaining <= 0) continue;
          // Prefer farther 1-log trees before touching the innermost grove
          const homeDist = anchor.distanceTo(t.position);
          const penalty = t.woodRemaining === 1 ? (homeDist < 22 ? 2.4 : 1.55) : 1.0;
          const d = from.distanceTo(t.position) * penalty;
          if (d < bestDist) {
            bestDist = d;
            best = { kind: 'tree', node: t };
          }
        }
      }
      return best;
    }

    for (const t of trees.values()) {
      if (t.woodRemaining <= 0) continue;
      // Slightly prefer trees with > 1 log so auto-harvesters naturally avoid clear-cutting when fuller trees are nearby
      const penalty = t.woodRemaining === 1 ? 1.45 : 1.0;
      const d = from.distanceTo(t.position) * penalty;
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'tree', node: t };
      }
    }
    return best;
  };

  const findNearestStandingTree = (
    from: THREE.Vector3,
    maxRadius: number,
  ): TreeNode | null => {
    let best: TreeNode | null = null;
    let bestDistSq = maxRadius * maxRadius;
    for (const t of trees.values()) {
      if (t.woodRemaining <= 0) continue;
      const dx = t.position.x - from.x;
      const dz = t.position.z - from.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = t;
      }
    }
    return best;
  };

  const nudgeTree = (treeId: string) => {
    const tree = trees.get(treeId);
    if (!tree || tree.woodRemaining <= 0) return;
    tree.chopSway = 1.0;
  };

  const markTreeAxeOrder = (treeId: string) => {
    const tree = trees.get(treeId);
    if (!tree || tree.woodRemaining <= 0) return;
    tree.axeOrderTimer = 1.35;
  };

  const syncTargetedTrees = (targetedIds: ReadonlySet<string>) => {
    for (const tree of trees.values()) {
      tree.axeTargeted = tree.woodRemaining > 0 && targetedIds.has(tree.id);
    }
  };

  const harvestFromTree = (treeId: string): boolean => {
    const tree = trees.get(treeId);
    if (!tree || tree.woodRemaining <= 0) return false;
    const wasFull = tree.woodRemaining >= tree.maxWood;
    tree.woodRemaining -= 1;
    tree.chopSway = 1.0;

    if (tree.woodRemaining <= 0) {
      // Chopped completely down to 0 -> 330s sprout penalty!
      tree.woodRemaining = 0;
      tree.regrowTimer = 0;
    } else if (wasFull) {
      // Dropped from cap (4 -> 3) -> begin 68s standing regrowth cycle
      tree.regrowTimer = 0;
    }

    syncTreeVisual(tree);
    return true;
  };

  const takeFromPile = (pileId: string): boolean => {
    const pile = piles.get(pileId);
    if (!pile || pile.woodCount <= 0) return false;
    pile.woodCount -= 1;
    if (pile.woodCount <= 0) {
      disposeNodeGroup(pile.group);
      piles.delete(pileId);
    }
    return true;
  };

  const hasTreeNearPoint = (x: number, z: number, radius: number): boolean => {
    const rSq = radius * radius;
    for (const t of trees.values()) {
      if (t.woodRemaining <= 0) continue;
      const dx = t.position.x - x;
      const dz = t.position.z - z;
      if (dx * dx + dz * dz <= rSq) return true;
    }
    return false;
  };

  const blastTreesInRadius = (x: number, z: number, radius: number): number => {
    const rSq = radius * radius;
    let cleared = 0;
    for (const t of trees.values()) {
      if (t.woodRemaining <= 0) continue;
      const dx = t.position.x - x;
      const dz = t.position.z - z;
      if (dx * dx + dz * dz <= rSq) {
        const logs = Math.min(2, t.woodRemaining);
        t.woodRemaining = 0;
        t.regrowTimer = 0;
        t.axeTargeted = false;
        t.axeOrderTimer = 0;
        syncTreeVisual(t);
        if (logs > 0) {
          spawnWoodPile(t.position.x, t.position.z, logs);
        }
        cleared++;
      }
    }
    return cleared;
  };

  const update = (delta: number, elapsed?: number) => {
    const dt = Math.min(delta, 0.1);
    internalElapsed = elapsed ?? internalElapsed + dt;
    treeWindTimeUniform.value = internalElapsed;

    // 1. Tree Regrowth & Farming timers (68s standing vs 330s stump sprout) + chop sway + floating Axe icon
    for (const tree of trees.values()) {
      if (tree.axeOrderTimer > 0) {
        tree.axeOrderTimer = Math.max(0, tree.axeOrderTimer - dt);
      }

      const showAxe =
        tree.woodRemaining > 0 && (tree.axeTargeted || tree.axeOrderTimer > 0);
      if (showAxe) {
        tree.axeSprite.visible = true;
        const maturityScale =
          0.52 + 0.48 * (tree.woodRemaining / tree.maxWood);
        const topY =
          Math.max(1.8, tree.crownHeight * tree.baseScale * maturityScale) +
          0.88;
        const bob = Math.sin(internalElapsed * 5.2) * 0.14;
        const popBoost =
          tree.axeOrderTimer > 0
            ? 1 + Math.sin(Math.min(1, tree.axeOrderTimer / 0.35) * Math.PI) * 0.24
            : 1;
        tree.axeSprite.position.y = topY + bob;
        const s = 1.18 * popBoost;
        tree.axeSprite.scale.set(s, s, 1);
        tree.axeMat.rotation = Math.sin(internalElapsed * 7.5) * 0.16;
        tree.axeMat.opacity = tree.axeTargeted
          ? 0.96
          : Math.min(1, tree.axeOrderTimer / 0.35) * 0.96;
      } else if (tree.axeSprite.visible) {
        tree.axeSprite.visible = false;
        tree.axeMat.opacity = 0;
      }

      if (tree.chopSway > 0.001) {
        tree.chopSway = Math.max(0, tree.chopSway - dt * 3.8);
        tree.foliageGroup.rotation.z =
          Math.sin(tree.chopSway * Math.PI * 3) * 0.09 * tree.chopSway;
      } else if (tree.foliageGroup.rotation.z !== 0) {
        tree.foliageGroup.rotation.z = 0;
      }

      if (tree.woodRemaining < tree.maxWood) {
        tree.regrowTimer += dt;
        const targetInterval =
          tree.woodRemaining === 0
            ? TREE_STUMP_SPROUT_SECONDS
            : TREE_REGROW_INTERVAL_SECONDS;
        if (tree.regrowTimer >= targetInterval) {
          tree.regrowTimer -= targetInterval;
          tree.woodRemaining = Math.min(tree.maxWood, tree.woodRemaining + 1);
          if (tree.woodRemaining >= tree.maxWood) {
            tree.regrowTimer = 0;
          }
          syncTreeVisual(tree);
        }
      }
    }

    // 2. Unused ground log piles decay and eventually vanish
    for (const [id, pile] of Array.from(piles.entries())) {
      pile.decayRemaining -= dt;
      if (pile.decayRemaining <= 0) {
        disposeNodeGroup(pile.group);
        piles.delete(id);
      } else if (pile.decayRemaining < 20) {
        // Subtle shrink warning during final 20 seconds before vanishing
        const fadeScale = 0.55 + 0.45 * (pile.decayRemaining / 20);
        pile.group.scale.setScalar(fadeScale);
      }
    }
  };

  const getHoveredWoodSnapshot = (
    kind: 'tree' | 'pile' | null,
    id: string | null,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
  ): WoodHoverSnapshot | null => {
    if (!kind || !id) return null;

    if (kind === 'tree') {
      const t = trees.get(id);
      if (!t) return null;
      const isStump = t.woodRemaining === 0;
      const maturityScale =
        0.52 + 0.48 * (t.woodRemaining / t.maxWood);
      const hoverHeight = isStump
        ? 1.0
        : Math.max(1.8, t.crownHeight * t.baseScale * maturityScale * 0.88);
      _projVec.set(
        t.position.x,
        t.position.y + hoverHeight,
        t.position.z,
      );
      _projVec.project(camera);
      if (_projVec.z > 1) return null;
      const regrowTotal = isStump
        ? TREE_STUMP_SPROUT_SECONDS
        : TREE_REGROW_INTERVAL_SECONDS;
      const regrowRemaining =
        t.woodRemaining >= t.maxWood
          ? 0
          : Math.max(0, regrowTotal - t.regrowTimer);

      return {
        id: t.id,
        kind: 'tree',
        screenX: ((_projVec.x + 1) / 2) * viewportW,
        screenY: ((-_projVec.y + 1) / 2) * viewportH,
        woodRemaining: t.woodRemaining,
        maxWood: t.maxWood,
        isStump,
        regrowRemaining,
        regrowTotal,
        decayRemaining: 0,
        decayTotal: 0,
      };
    }

    const p = piles.get(id);
    if (!p) return null;
    _projVec.set(p.position.x, p.position.y + 1.0, p.position.z);
    _projVec.project(camera);
    if (_projVec.z > 1) return null;
    return {
      id: p.id,
      kind: 'pile',
      screenX: ((_projVec.x + 1) / 2) * viewportW,
      screenY: ((-_projVec.y + 1) / 2) * viewportH,
      woodRemaining: p.woodCount,
      maxWood: p.woodCount,
      isStump: false,
      regrowRemaining: 0,
      regrowTotal: 0,
      decayRemaining: Math.max(0, p.decayRemaining),
      decayTotal: p.decayDuration,
    };
  };

  // Crisp Populous-style white ground outline ring when hovering a tree
  const treeHoverRingGeo = new THREE.RingGeometry(0.95, 1.18, 24);
  treeHoverRingGeo.rotateX(-Math.PI / 2);
  const treeHoverRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const treeHoverRing = new THREE.Mesh(treeHoverRingGeo, treeHoverRingMat);
  treeHoverRing.visible = false;
  treeHoverRing.renderOrder = 4;
  group.add(treeHoverRing);

  const setHoveredTreeId = (treeId: string | null) => {
    if (!treeId) {
      treeHoverRing.visible = false;
      return;
    }
    const t = trees.get(treeId);
    if (!t) {
      treeHoverRing.visible = false;
      return;
    }
    const rScale =
      t.woodRemaining === 0
        ? 0.68
        : Math.max(0.85, t.baseScale * 1.18);
    treeHoverRing.position.set(t.position.x, t.position.y + 0.08, t.position.z);
    treeHoverRing.scale.set(rScale, 1, rScale);
    treeHoverRing.visible = true;
  };

  const dispose = () => {
    for (const t of trees.values()) disposeNodeGroup(t.group);
    trees.clear();
    for (const p of piles.values()) disposeNodeGroup(p.group);
    piles.clear();
    treeHoverRingGeo.dispose();
    treeHoverRingMat.dispose();
    trunkMat.dispose();
    rootMat.dispose();
    barkMat.dispose();
    cutWoodMat.dispose();
    axeIconTex.dispose();
    scene.remove(group);
  };

  return {
    group,
    getClickableTargets,
    getHoverableTargets,
    getTreeByObject,
    getWoodPileByObject,
    getTreeById,
    getPileById,
    findNearestWoodSource,
    findNearestStandingTree,
    nudgeTree,
    markTreeAxeOrder,
    syncTargetedTrees,
    harvestFromTree,
    takeFromPile,
    spawnWoodPile,
    hasTreeNearPoint,
    blastTreesInRadius,
    getHoveredWoodSnapshot,
    setHoveredTreeId,
    getTotalStandingTrees: () => {
      let n = 0;
      for (const t of trees.values()) if (t.woodRemaining > 0) n++;
      return n;
    },
    update,
    resetForMap,
    dispose,
  };
}
