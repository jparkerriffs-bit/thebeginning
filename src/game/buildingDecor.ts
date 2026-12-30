import * as THREE from 'three';

/**
 * Procedural multi-part non-blocking building props, themed Guard Post stone
 * trail cairns & council campfires, communal village fire pits, and rising
 * chimney smoke columns.
 *
 * Every builder produces a composite THREE.Group with bottom-center ground
 * pivot (y = 0) and zero external texture/asset dependencies.
 */

export interface DecorFireAnimTarget {
  fireFlameOuter?: THREE.Mesh;
  fireFlameInner?: THREE.Mesh;
  brazierFlames: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
}

export type RetroPixelPattern =
  | 'stone'
  | 'timber'
  | 'bark'
  | 'carved_totem'
  | 'fur'
  | 'clay'
  | 'moss'
  | 'cloth';

/**
 * Generates a crisp low-res pixelated CanvasTexture (NearestFilter, no mipmaps)
 * matching the authentic 1998 Populous 3D building & sprite art style.
 */
export function createRetroPixelTexture(
  seed: number,
  palette: readonly string[],
  pattern: RetroPixelPattern,
  size = 32,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let s = (seed >>> 0) || 1;
  const rnd = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const pick = (idx: number) =>
    palette[Math.max(0, Math.min(palette.length - 1, idx))]!;

  // Base fill
  ctx.fillStyle = pick(1);
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = rnd();
      let colorIdx = 1;

      if (pattern === 'stone') {
        const blockCrack =
          (y % 8 === 0 && (x + Math.floor(y / 8) * 5) % 9 < 7) ||
          ((x + Math.floor(y / 8) * 6) % 11 === 0 && r < 0.72);
        if (blockCrack) {
          colorIdx = 0;
        } else if (r < 0.22) {
          colorIdx = 0;
        } else if (r < 0.68) {
          colorIdx = 1;
        } else if (r < 0.9) {
          colorIdx = 2;
        } else {
          colorIdx = 3;
        }
      } else if (pattern === 'timber' || pattern === 'bark') {
        const verticalStreak =
          pattern === 'bark'
            ? (x % 4 === 0 && r < 0.65) || (x % 7 === 2 && r < 0.45)
            : (x % 6 === 0 && r < 0.55) || (y % 12 === 0 && r < 0.35);
        const grain = Math.sin(x * 0.9 + Math.sin(y * 0.35) * 1.4);
        if (verticalStreak) {
          colorIdx = 0;
        } else if (grain < -0.35 || r < 0.18) {
          colorIdx = 0;
        } else if (grain > 0.55 && r > 0.55) {
          colorIdx = 3;
        } else if (r > 0.52) {
          colorIdx = 2;
        } else {
          colorIdx = 1;
        }
      } else if (pattern === 'carved_totem') {
        const groove = y % 8 === 0 || y % 8 === 7 || (x % 8 === 0 && y % 4 < 2);
        if (groove && r < 0.8) {
          colorIdx = 0;
        } else if (r < 0.22) {
          colorIdx = 0;
        } else if (r < 0.62) {
          colorIdx = 1;
        } else if (r < 0.88) {
          colorIdx = 2;
        } else {
          colorIdx = 3;
        }
      } else if (pattern === 'fur') {
        const tuft = ((x + (y % 2) * 2) % 3 === 0 && r < 0.48);
        if (r < 0.2) {
          colorIdx = 0;
        } else if (tuft) {
          colorIdx = 2;
        } else if (r > 0.88) {
          colorIdx = 3;
        } else {
          colorIdx = 1;
        }
      } else if (pattern === 'clay') {
        const wheelRing = y % 4 === 0 && r < 0.55;
        if (wheelRing || r < 0.16) {
          colorIdx = 0;
        } else if (r < 0.68) {
          colorIdx = 1;
        } else if (r < 0.92) {
          colorIdx = 2;
        } else {
          colorIdx = 3;
        }
      } else if (pattern === 'moss') {
        const clump = Math.sin(x * 0.7) * Math.cos(y * 0.7);
        if (clump < -0.25 || r < 0.25) {
          colorIdx = 0;
        } else if (r < 0.65) {
          colorIdx = 1;
        } else if (r < 0.9) {
          colorIdx = 2;
        } else {
          colorIdx = 3;
        }
      } else {
        // Woven cloth / burlap
        const weave = (x + y) % 2 === 0;
        if (weave && r < 0.45) {
          colorIdx = 2;
        } else if (!weave && r < 0.35) {
          colorIdx = 0;
        } else if (r > 0.9) {
          colorIdx = 3;
        } else {
          colorIdx = 1;
        }
      }

      ctx.fillStyle = pick(colorIdx);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface SharedRetroTextures {
  stone: THREE.CanvasTexture | null;
  darkStone: THREE.CanvasTexture | null;
  moss: THREE.CanvasTexture | null;
  cedar: THREE.CanvasTexture | null;
  darkBark: THREE.CanvasTexture | null;
  carvedCedar: THREE.CanvasTexture | null;
  charred: THREE.CanvasTexture | null;
  clay: THREE.CanvasTexture | null;
  cloth: THREE.CanvasTexture | null;
  deerFur: THREE.CanvasTexture | null;
  foxFur: THREE.CanvasTexture | null;
  rabbitFur: THREE.CanvasTexture | null;
}

let cachedRetroTextures: SharedRetroTextures | null = null;

export function getSharedRetroTextures(): SharedRetroTextures {
  if (cachedRetroTextures) return cachedRetroTextures;
  cachedRetroTextures = {
    stone: createRetroPixelTexture(
      101,
      ['#4b4e4c', '#6e716d', '#868984', '#9a9d96'],
      'stone',
    ),
    darkStone: createRetroPixelTexture(
      102,
      ['#323638', '#4b5053', '#5f6568', '#73797b'],
      'stone',
    ),
    moss: createRetroPixelTexture(
      103,
      ['#2d4222', '#425e2e', '#56753b', '#6c8a4a'],
      'moss',
    ),
    cedar: createRetroPixelTexture(
      104,
      ['#4a321d', '#6b492b', '#7f5836', '#946b45'],
      'timber',
    ),
    darkBark: createRetroPixelTexture(
      105,
      ['#2a1c11', '#422d1b', '#563c26', '#694b31'],
      'bark',
    ),
    carvedCedar: createRetroPixelTexture(
      106,
      ['#3d2817', '#67462a', '#805a39', '#97704b'],
      'carved_totem',
    ),
    charred: createRetroPixelTexture(
      107,
      ['#151312', '#24211f', '#36322f', '#4a4541'],
      'bark',
    ),
    clay: createRetroPixelTexture(
      108,
      ['#693923', '#8f5235', '#a66544', '#bc7d58'],
      'clay',
    ),
    cloth: createRetroPixelTexture(
      109,
      ['#a8a49c', '#cbc7be', '#dedad2', '#ece9e1'],
      'cloth',
    ),
    deerFur: createRetroPixelTexture(
      110,
      ['#563e28', '#76573a', '#8c6b4a', '#a78663'],
      'fur',
    ),
    foxFur: createRetroPixelTexture(
      111,
      ['#643419', '#8a4a24', '#a35d31', '#ba7445'],
      'fur',
    ),
    rabbitFur: createRetroPixelTexture(
      112,
      ['#63594e', '#827668', '#998d7e', '#b1a696'],
      'fur',
    ),
  };
  return cachedRetroTextures;
}

const retroTex = getSharedRetroTextures();

function sharedDecorMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial(params);
  mat.userData.sharedDecorMaterial = true;
  return mat;
}

// Shared lightweight retro-textured materials matching Populous's earthy pixel-art 3D style
const matGreyStone = sharedDecorMat({
  color: 0xd8dad6,
  map: retroTex.stone,
  roughness: 0.94,
  metalness: 0.03,
  flatShading: true,
});
const matDarkStone = sharedDecorMat({
  color: 0xc9cdcf,
  map: retroTex.darkStone,
  roughness: 0.96,
  metalness: 0.04,
  flatShading: true,
});
const matMossCap = sharedDecorMat({
  color: 0xcbd4c0,
  map: retroTex.moss,
  roughness: 0.94,
  metalness: 0.02,
  flatShading: true,
});
const matCedarWood = sharedDecorMat({
  color: 0xdcccb8,
  map: retroTex.cedar,
  roughness: 0.92,
  metalness: 0.02,
  flatShading: true,
});
const matDarkBark = sharedDecorMat({
  color: 0xd4c8bc,
  map: retroTex.darkBark,
  roughness: 0.95,
  metalness: 0.02,
  flatShading: true,
});
const matCutWood = sharedDecorMat({
  color: 0xbca078,
  map: retroTex.cloth,
  roughness: 0.9,
  metalness: 0.02,
});
const matCharredLog = sharedDecorMat({
  color: 0xc8c4c0,
  map: retroTex.charred,
  roughness: 0.97,
  metalness: 0.03,
  flatShading: true,
});
const matClayPot = sharedDecorMat({
  color: 0xd8c8bc,
  map: retroTex.clay,
  roughness: 0.88,
  metalness: 0.03,
});
const matClayOchre = sharedDecorMat({
  color: 0xc9a87e,
  map: retroTex.clay,
  roughness: 0.9,
  metalness: 0.03,
});
const matEmberBed = sharedDecorMat({
  color: 0x6a220b,
  emissive: 0xd94e14,
  emissiveIntensity: 1.25,
  roughness: 0.8,
});
const matFlameOuter = new THREE.MeshBasicMaterial({
  color: 0xf2691e,
  transparent: true,
  opacity: 0.84,
  depthWrite: false,
});
matFlameOuter.userData.sharedDecorMaterial = true;
const matFlameInner = new THREE.MeshBasicMaterial({
  color: 0xf5d664,
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
});
matFlameInner.userData.sharedDecorMaterial = true;
const matSmoke = sharedDecorMat({
  color: 0xc4cacf,
  roughness: 0.98,
  metalness: 0,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
});
const matIron = sharedDecorMat({
  color: 0x8d959c,
  map: retroTex.darkStone,
  roughness: 0.56,
  metalness: 0.55,
});
const matFishSilver = sharedDecorMat({
  color: 0xaebbc2,
  map: retroTex.cloth,
  roughness: 0.54,
  metalness: 0.24,
  flatShading: true,
});
const matFishPink = sharedDecorMat({
  color: 0xb97a68,
  map: retroTex.clay,
  roughness: 0.68,
  metalness: 0.1,
  flatShading: true,
});
const matCanoeCedar = sharedDecorMat({
  color: 0xdccbb6,
  map: retroTex.cedar,
  roughness: 0.9,
  metalness: 0.03,
  side: THREE.DoubleSide,
  flatShading: true,
});
const matCanoeTrim = sharedDecorMat({
  color: 0xc8bdb0,
  map: retroTex.darkBark,
  roughness: 0.93,
  metalness: 0.03,
});

function getTeamClothColor(team: number): number {
  switch (team) {
    case 1:
      return 0x2f72bf;
    case 2:
      return 0xb53942;
    case 3:
      return 0xc99c22;
    case 4:
      return 0x2f8f52;
    case 5:
      return 0xcf6823;
    case 6:
      return 0x229186;
    case 7:
      return 0x7352bd;
    case 8:
      return 0x3b96c4;
    default:
      return 0xa85f36;
  }
}

/**
 * Stacked firewood rack + 2 hand-thrown LatheGeometry clay pots outside a Hut.
 */
export function createHutSideProps(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HutSideProps';

  // 1. Stacked firewood pile (right-front side of hut)
  const woodGroup = new THREE.Group();
  woodGroup.position.set(1.62, 0, 0.82);
  woodGroup.rotation.y = -0.35;

  // Two vertical end stakes holding the firewood neat
  for (const sx of [-0.46, 0.46]) {
    const stake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.62, 5),
      matDarkBark,
    );
    stake.position.set(sx, 0.31, 0);
    stake.castShadow = true;
    woodGroup.add(stake);
  }
  const logGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.86, 6);
  logGeo.rotateZ(Math.PI / 2);
  const logCoords: Array<[number, number]> = [
    [0.09, -0.16],
    [0.09, 0.0],
    [0.09, 0.16],
    [0.24, -0.08],
    [0.24, 0.08],
    [0.39, 0.0],
  ];
  for (const [ly, lz] of logCoords) {
    const log = new THREE.Mesh(logGeo, matCedarWood);
    log.position.set(0, ly, lz);
    log.castShadow = true;
    log.receiveShadow = true;
    woodGroup.add(log);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.075, 6), matCutWood);
    cap.position.set(0.435, ly, lz);
    cap.rotation.y = Math.PI / 2;
    woodGroup.add(cap);
  }
  g.add(woodGroup);

  // 2. Pair of hand-thrown clay storage pots (left-front side of hut)
  const potProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.01),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.22, 0.32),
    new THREE.Vector2(0.13, 0.41),
    new THREE.Vector2(0.17, 0.48),
    new THREE.Vector2(0.13, 0.49),
  ];
  const potGeo = new THREE.LatheGeometry(potProfile, 10);
  const potA = new THREE.Mesh(potGeo, matClayPot);
  potA.position.set(-1.58, 0, 0.96);
  potA.castShadow = true;
  potA.receiveShadow = true;
  g.add(potA);

  const potB = new THREE.Mesh(potGeo, matClayOchre);
  potB.position.set(-1.26, 0, 1.24);
  potB.scale.set(0.76, 0.72, 0.76);
  potB.castShadow = true;
  potB.receiveShadow = true;
  g.add(potB);

  return g;
}

/**
 * A-frame wooden weapon rack holding spears, shields, and (for Archer/Firewarrior lodges) yew bows.
 */
export function createWeaponRackProp(
  team: number,
  isRangedLodge = false,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'WeaponRackProp';

  const shieldMat = new THREE.MeshStandardMaterial({
    color: getTeamClothColor(team),
    map: retroTex.cloth,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });

  // Left & right A-frame wooden posts + crossbar
  for (const sx of [-0.62, 0.62]) {
    const legF = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 1.15, 5),
      matDarkBark,
    );
    legF.position.set(sx, 0.52, 0.18);
    legF.rotation.x = -0.26;
    legF.castShadow = true;
    g.add(legF);

    const legB = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 1.15, 5),
      matDarkBark,
    );
    legB.position.set(sx, 0.52, -0.18);
    legB.rotation.x = 0.26;
    legB.castShadow = true;
    g.add(legB);
  }
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 1.46, 6),
    matCedarWood,
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.88, 0);
  bar.castShadow = true;
  g.add(bar);

  // Standing spears leaning against the rack
  for (let i = 0; i < 4; i++) {
    const sx = -0.44 + i * 0.28;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.026, 1.42, 5),
      matCedarWood,
    );
    shaft.position.set(sx, 0.7, 0.06);
    shaft.rotation.x = -0.14;
    shaft.rotation.z = (i - 1.5) * 0.05;
    shaft.castShadow = true;
    g.add(shaft);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.22, 4),
      matIron,
    );
    tip.position.set(sx, 1.46, -0.04);
    tip.rotation.x = -0.14;
    g.add(tip);
  }

  // Painted round wooden shields leaning at the front base
  for (const [sx, ry] of [
    [-0.36, 0.22],
    [0.36, -0.2],
  ] as const) {
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.06, 10),
      shieldMat,
    );
    shield.rotation.x = Math.PI / 2 - 0.22;
    shield.rotation.z = ry;
    shield.position.set(sx, 0.28, 0.28);
    shield.castShadow = true;
    g.add(shield);

    const boss = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 6, 5),
      matIron,
    );
    boss.position.set(sx, 0.3, 0.32);
    g.add(boss);
  }

  // Extra archery target or strung bow hanging on ranged lodges
  if (isRangedLodge) {
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.025, 5, 10, Math.PI * 1.1),
      matCedarWood,
    );
    bowArc.position.set(0.76, 0.65, 0.14);
    bowArc.rotation.y = 0.4;
    bowArc.rotation.z = -Math.PI * 0.55;
    g.add(bowArc);
  }

  return g;
}

/**
 * Wooden fish-drying rack with hanging salmon + curved cedar beached dugout canoe.
 */
export function createCoastalBoatProps(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CoastalBoatProps';

  // 1. Wooden Fish-Drying Rack
  const rack = new THREE.Group();
  rack.position.set(-1.95, 0, 1.35);
  rack.rotation.y = 0.42;
  for (const sx of [-0.68, 0.68]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 1.32, 5),
      matDarkBark,
    );
    pole.position.set(sx, 0.66, 0);
    pole.castShadow = true;
    rack.add(pole);
  }
  const topBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.54, 6),
    matCedarWood,
  );
  topBeam.rotation.z = Math.PI / 2;
  topBeam.position.set(0, 1.24, 0);
  topBeam.castShadow = true;
  rack.add(topBeam);

  // 4 hanging salmon fillets drying from the crossbar
  for (let i = 0; i < 4; i++) {
    const fx = -0.45 + i * 0.3;
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.44, 5),
      i % 2 === 0 ? matFishSilver : matFishPink,
    );
    body.rotation.x = Math.PI;
    body.scale.set(0.55, 1, 1.1);
    body.position.set(fx, 0.94, 0);
    body.castShadow = true;
    rack.add(body);
  }
  g.add(rack);

  // 2. Beached Curved Cedar Dugout Canoe
  const canoe = createDugoutCanoeMesh();
  canoe.position.set(2.1, 0.04, 1.25);
  canoe.rotation.y = -0.58;
  canoe.rotation.z = 0.08;
  g.add(canoe);

  return g;
}

/**
 * Reusable procedural cedar dugout canoe (for Boat Huts and shoreline coves).
 */
export function createDugoutCanoeMesh(): THREE.Group {
  const canoe = new THREE.Group();
  // Tapered hull built from scaled open half-cylinder
  const hullGeo = new THREE.CylinderGeometry(
    0.34,
    0.34,
    2.1,
    10,
    4,
    true,
    0,
    Math.PI,
  );
  const pos = hullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // along length (-1.05..+1.05)
    const z = pos.getZ(i);
    const t = Math.abs(y) / 1.05;
    const pinch = Math.max(0.12, 1 - t * t * 0.88);
    const prowLift = t * t * 0.22;
    pos.setXYZ(i, x * pinch, y, z * pinch + prowLift);
  }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, matCanoeCedar);
  hull.rotation.x = Math.PI / 2;
  hull.rotation.y = Math.PI;
  hull.position.y = 0.26;
  hull.castShadow = true;
  hull.receiveShadow = true;
  canoe.add(hull);

  // Two cedar thwart seats across the canoe
  for (const sy of [-0.36, 0.36]) {
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.04, 0.14),
      matCanoeTrim,
    );
    seat.position.set(0, 0.22, sy);
    canoe.add(seat);
  }

  // Wooden paddle resting inside the hull
  const paddleShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 1.15, 5),
    matCutWood,
  );
  paddleShaft.rotation.x = Math.PI / 2;
  paddleShaft.rotation.z = 0.14;
  paddleShaft.position.set(0.08, 0.24, 0.05);
  canoe.add(paddleShaft);

  const paddleBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.02, 0.34),
    matCutWood,
  );
  paddleBlade.position.set(0.16, 0.24, 0.66);
  canoe.add(paddleBlade);

  return canoe;
}

/**
 * Glowing communal fire pit / council hearth (stone ring, charred logs, ember bed, animated flames).
 */
export function createCommunalFirePit(
  scale = 1,
  phaseSeed = 0,
): {
  group: THREE.Group;
  fireFlameOuter: THREE.Mesh;
  fireFlameInner: THREE.Mesh;
  brazierFlames: THREE.Mesh[];
} {
  const g = new THREE.Group();
  g.name = 'CommunalFirePit';
  g.scale.setScalar(scale);

  // Ring of 9 river stones
  const stoneGeo = new THREE.DodecahedronGeometry(0.16, 0);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    const stone = new THREE.Mesh(stoneGeo, i % 2 === 0 ? matGreyStone : matDarkStone);
    stone.position.set(Math.cos(ang) * 0.52, 0.09, Math.sin(ang) * 0.52);
    stone.scale.set(1.15, 0.68, 0.92);
    stone.rotation.y = ang + i * 0.4;
    stone.castShadow = true;
    stone.receiveShadow = true;
    g.add(stone);
  }

  // Glowing coal/ember bed
  const embers = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.44, 0.08, 9),
    matEmberBed,
  );
  embers.position.y = 0.04;
  g.add(embers);

  // Crossed charred firewood logs
  const logGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.72, 5);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(logGeo, matCharredLog);
    log.position.y = 0.14;
    log.rotation.z = Math.PI / 2 - 0.28;
    log.rotation.y = (i * Math.PI) / 3 + 0.2;
    g.add(log);
  }

  // Outer & inner animated flames
  const fireFlameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.82, 6),
    matFlameOuter,
  );
  fireFlameOuter.position.y = 0.46;
  fireFlameOuter.userData = { phase: phaseSeed, isInner: false };
  g.add(fireFlameOuter);

  const fireFlameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.52, 6),
    matFlameInner,
  );
  fireFlameInner.position.y = 0.34;
  fireFlameInner.userData = { phase: phaseSeed + 1.1, isInner: true };
  g.add(fireFlameInner);

  // Subtle side lick flames
  const brazierFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const lick = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.44, 5),
      i === 0 ? matFlameOuter : matFlameInner,
    );
    const a = i * 2.4 + 0.6;
    lick.position.set(Math.cos(a) * 0.14, 0.3, Math.sin(a) * 0.14);
    lick.userData = { phase: phaseSeed + i * 1.7, isInner: i === 1 };
    g.add(lick);
    brazierFlames.push(lick);
  }

  return { group: g, fireFlameOuter, fireFlameInner, brazierFlames };
}

/**
 * Themed Guard Post visual: stacked stone trail cairn + crackling council campfire
 * with team banner pennant.
 */
export function createGuardPostCairnCampfire(
  team: number,
): {
  group: THREE.Group;
  fireFlameOuter: THREE.Mesh;
  fireFlameInner: THREE.Mesh;
  brazierFlames: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
} {
  const root = new THREE.Group();
  root.name = 'GuardPostCairnCampfire';

  // 1. Stone Trail Cairn (stacked weathered flat river boulders on a mossy plinth)
  const cairn = new THREE.Group();
  cairn.position.set(-0.62, 0, -0.35);

  const tiers: Array<{ r: number; h: number; y: number; moss?: boolean }> = [
    { r: 0.68, h: 0.34, y: 0.17, moss: true },
    { r: 0.54, h: 0.3, y: 0.48 },
    { r: 0.42, h: 0.28, y: 0.76, moss: true },
    { r: 0.31, h: 0.25, y: 1.02 },
    { r: 0.21, h: 0.22, y: 1.24 },
  ];
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(t.r, 0),
      i % 2 === 0 ? matGreyStone : matDarkStone,
    );
    rock.scale.set(1.12, t.h / (t.r * 1.6), 0.96);
    rock.position.set(
      Math.sin(i * 1.9) * 0.04,
      t.y,
      Math.cos(i * 2.1) * 0.04,
    );
    rock.rotation.y = i * 0.9;
    rock.castShadow = true;
    rock.receiveShadow = true;
    cairn.add(rock);

    if (t.moss) {
      const moss = new THREE.Mesh(
        new THREE.CylinderGeometry(t.r * 0.72, t.r * 0.82, 0.05, 7),
        matMossCap,
      );
      moss.position.set(0, t.y + t.h * 0.36, 0);
      cairn.add(moss);
    }
  }

  // Carved trail marker pole & tribe banner beside the cairn
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.06, 2.25, 6),
    matCedarWood,
  );
  pole.position.set(0.28, 1.12, 0.12);
  pole.castShadow = true;
  cairn.add(pole);

  const pennantMat = new THREE.MeshStandardMaterial({
    color: getTeamClothColor(team),
    map: retroTex.cloth,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const pennant = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.34, 3, 1),
    pennantMat,
  );
  pennant.position.set(0.62, 1.96, 0.12);
  cairn.add(pennant);

  root.add(cairn);

  // 2. Council Campfire right beside the cairn
  const fire = createCommunalFirePit(1.18, team * 1.3);
  fire.group.position.set(0.68, 0, 0.42);
  root.add(fire.group);

  // 3. Log seating benches framing the council hearth
  for (let i = 0; i < 2; i++) {
    const bench = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.98, 6),
      matDarkBark,
    );
    bench.rotation.z = Math.PI / 2;
    const ang = i === 0 ? 0.45 : -1.25;
    bench.rotation.y = ang;
    bench.position.set(
      0.68 + Math.cos(ang + Math.PI / 2) * 0.95,
      0.11,
      0.42 + Math.sin(ang + Math.PI / 2) * 0.95,
    );
    bench.castShadow = true;
    bench.receiveShadow = true;
    root.add(bench);
  }

  // 4. Rising council fire smoke puffs
  const smokePuffs = attachChimneySmokePuffs(root, 0.68, 1.15, 0.42, 8);

  return {
    group: root,
    fireFlameOuter: fire.fireFlameOuter,
    fireFlameInner: fire.fireFlameInner,
    brazierFlames: fire.brazierFlames,
    smokePuffs,
  };
}

/**
 * Adds a column of subtle rising smoke puffs above a hut chimney or hearth.
 * Animated by `huts.ts` scaling directly with upgrade stage & occupancy.
 */
export function attachChimneySmokePuffs(
  parent: THREE.Group,
  baseX: number,
  baseY: number,
  baseZ: number,
  count = 10,
): THREE.Mesh[] {
  const puffs: THREE.Mesh[] = [];
  const geo = new THREE.DodecahedronGeometry(0.24, 0);
  for (let i = 0; i < count; i++) {
    const puff = new THREE.Mesh(geo, matSmoke);
    puff.position.set(baseX, baseY + i * 0.16, baseZ);
    puff.visible = false;
    puff.userData = {
      baseX,
      baseY,
      baseZ,
      seed: i * 1.73 + baseX * 0.7,
    };
    parent.add(puff);
    puffs.push(puff);
  }
  return puffs;
}
