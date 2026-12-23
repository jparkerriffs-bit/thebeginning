import * as THREE from 'three';

/**
 * Authentic 5-direction (mirrored to 8 directions) pixel-art sprite atlas for Wildmen.
 * Packs the user's uploaded Wildman frames (72..166) from /assets/aistudio/ into a single
 * crisp 1024x1024 (16x16 grid of 64x64 cells) NearestFilter CanvasTexture shared
 * across every Wildman via per-unit 4-vertex UV geometries (zero texture duplication).
 */

export type WildmanAnimState =
  | 'stand'
  | 'walk'
  | 'attack'
  | 'forage'
  | 'flail'
  | 'airborne';

/** 0 = Front (South), 1 = Front-Right, 2 = Side-Right, 3 = Back-Right, 4 = Back (North) */
export type WildmanFacingDir = 0 | 1 | 2 | 3 | 4;

const CELL_SIZE = 64;
const ATLAS_COLS = 16;
const ATLAS_ROWS = 16;
const BOTTOM_PAD = 2;

const WILDMAN_FRAME_URLS: Record<WildmanAnimState, string[][]> = {
  stand: [
    ['/assets/aistudio/92_eadaf206.png'],
    ['/assets/aistudio/93_d74e0fc8.png'],
    ['/assets/aistudio/94_66fcd13a.png'],
    ['/assets/aistudio/95_42545ad1.png'],
    ['/assets/aistudio/96_3c2575dd.png'],
  ],
  walk: [
    [
      '/assets/aistudio/72_8fc12d1e.png',
      '/assets/aistudio/73_9e850e8f.png',
      '/assets/aistudio/74_4bbe14d0.png',
      '/assets/aistudio/75_db40358d.png',
    ],
    [
      '/assets/aistudio/76_c7cc9386.png',
      '/assets/aistudio/77_a3b667cb.png',
      '/assets/aistudio/78_c75a9532.png',
      '/assets/aistudio/79_9d414a47.png',
    ],
    [
      '/assets/aistudio/80_c6cf3825.png',
      '/assets/aistudio/81_c416aa9f.png',
      '/assets/aistudio/82_f41d8285.png',
      '/assets/aistudio/83_6ab9d5fc.png',
    ],
    [
      '/assets/aistudio/84_54f4306f.png',
      '/assets/aistudio/85_33c72194.png',
      '/assets/aistudio/86_b6898ae3.png',
      '/assets/aistudio/87_350f2aa0.png',
    ],
    [
      '/assets/aistudio/88_3057a274.png',
      '/assets/aistudio/89_67d40bd6.png',
      '/assets/aistudio/90_f8d22c6c.png',
      '/assets/aistudio/91_c97caac0.png',
    ],
  ],
  attack: [
    [
      '/assets/aistudio/97_2fab4a4a.png',
      '/assets/aistudio/98_cc05d1ba.png',
      '/assets/aistudio/99_ec217ffc.png',
    ],
    [
      '/assets/aistudio/100_a626e931.png',
      '/assets/aistudio/101_7c40faaf.png',
      '/assets/aistudio/102_f0ec9d46.png',
    ],
    [
      '/assets/aistudio/103_40dbb344.png',
      '/assets/aistudio/104_f99a6dfb.png',
      '/assets/aistudio/105_96658ff9.png',
    ],
    [
      '/assets/aistudio/106_02099aac.png',
      '/assets/aistudio/107_4989b1a3.png',
      '/assets/aistudio/108_ecfac3cf.png',
    ],
    [
      '/assets/aistudio/109_a1502585.png',
      '/assets/aistudio/110_fdcbdd38.png',
      '/assets/aistudio/111_b18189e5.png',
    ],
  ],
  forage: [
    [
      '/assets/aistudio/112_c5cadbc9.png',
      '/assets/aistudio/113_ac35f759.png',
      '/assets/aistudio/114_1168af91.png',
    ],
    [
      '/assets/aistudio/115_a85f693d.png',
      '/assets/aistudio/116_02fa3173.png',
      '/assets/aistudio/117_75d4be01.png',
    ],
    [
      '/assets/aistudio/118_c16e38db.png',
      '/assets/aistudio/119_1c988ddb.png',
      '/assets/aistudio/120_e574af57.png',
    ],
    [
      '/assets/aistudio/121_da5c1a90.png',
      '/assets/aistudio/122_4c4d946a.png',
      '/assets/aistudio/123_ad3d3ca8.png',
    ],
    [
      '/assets/aistudio/124_3e8ed840.png',
      '/assets/aistudio/125_6f134884.png',
      '/assets/aistudio/126_ab20b13a.png',
    ],
  ],
  flail: [
    [
      '/assets/aistudio/127_0c6cd177.png',
      '/assets/aistudio/128_4a130196.png',
      '/assets/aistudio/129_66c09902.png',
      '/assets/aistudio/130_4d50072f.png',
    ],
    [
      '/assets/aistudio/131_15afa371.png',
      '/assets/aistudio/132_5412416d.png',
      '/assets/aistudio/133_67cf7655.png',
      '/assets/aistudio/134_6a3cb399.png',
    ],
    [
      '/assets/aistudio/135_7313588c.png',
      '/assets/aistudio/136_5802ee40.png',
      '/assets/aistudio/137_0e8bd50f.png',
      '/assets/aistudio/138_abc618b0.png',
    ],
    [
      '/assets/aistudio/139_78e4bee9.png',
      '/assets/aistudio/140_bf65955a.png',
      '/assets/aistudio/141_0f925846.png',
      '/assets/aistudio/142_f5df641c.png',
    ],
    [
      '/assets/aistudio/143_85d9cdec.png',
      '/assets/aistudio/144_b02f42c5.png',
      '/assets/aistudio/145_977c5485.png',
      '/assets/aistudio/146_c1912364.png',
    ],
  ],
  airborne: [
    [
      '/assets/aistudio/147_122077d5.png',
      '/assets/aistudio/148_880bd776.png',
      '/assets/aistudio/149_baaa1ed3.png',
      '/assets/aistudio/150_fb2dcf57.png',
    ],
    [
      '/assets/aistudio/151_46d61c5c.png',
      '/assets/aistudio/152_f9856e81.png',
      '/assets/aistudio/153_24d19663.png',
      '/assets/aistudio/154_220a1819.png',
    ],
    [
      '/assets/aistudio/155_85a0588f.png',
      '/assets/aistudio/156_0153ad1a.png',
      '/assets/aistudio/157_cfde7ade.png',
      '/assets/aistudio/158_bcac24aa.png',
    ],
    [
      '/assets/aistudio/159_0cefd28a.png',
      '/assets/aistudio/160_34035ebf.png',
      '/assets/aistudio/161_895abc64.png',
      '/assets/aistudio/162_0ede3f1c.png',
    ],
    [
      '/assets/aistudio/163_2c870057.png',
      '/assets/aistudio/164_23f9ef23.png',
      '/assets/aistudio/165_774fe845.png',
      '/assets/aistudio/166_ffa00663.png',
    ],
  ],
};

export interface WildmanSpriteFrameCache {
  lastSlot: number;
  lastFlip: boolean;
}

export interface WildmanSpriteAtlas {
  texture: THREE.CanvasTexture;
  portraitUrl: string;
  spriteScale: number;
  spriteCenterY: number;
  createSpriteGeometry: () => THREE.BufferGeometry;
  applyFrameToGeometry: (
    geo: THREE.BufferGeometry,
    cache: WildmanSpriteFrameCache,
    state: WildmanAnimState,
    dir: WildmanFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => void;
  getFrameCount: (state: WildmanAnimState, dir: WildmanFacingDir) => number;
  dispose: () => void;
}

const SHARED_SPRITE_POSITIONS = new Float32Array([
  -0.5, -0.5, 0,
  0.5, -0.5, 0,
  0.5, 0.5, 0,
  -0.5, 0.5, 0,
]);

const SHARED_SPRITE_INDICES = [0, 1, 2, 0, 2, 3];

export function createWildmanSpriteAtlas(): WildmanSpriteAtlas {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * CELL_SIZE;
  canvas.height = ATLAS_ROWS * CELL_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  const urlToSlot = new Map<string, number>();
  const registerUrl = (url: string): number => {
    const existing = urlToSlot.get(url);
    if (existing !== undefined) return existing;
    const slot = urlToSlot.size;
    urlToSlot.set(url, slot);
    return slot;
  };

  const stateSlots: Record<WildmanAnimState, number[][]> = {
    stand: WILDMAN_FRAME_URLS.stand.map((d) => d.map(registerUrl)),
    walk: WILDMAN_FRAME_URLS.walk.map((d) => d.map(registerUrl)),
    attack: WILDMAN_FRAME_URLS.attack.map((d) => d.map(registerUrl)),
    forage: WILDMAN_FRAME_URLS.forage.map((d) => d.map(registerUrl)),
    flail: WILDMAN_FRAME_URLS.flail.map((d) => d.map(registerUrl)),
    airborne: WILDMAN_FRAME_URLS.airborne.map((d) => d.map(registerUrl)),
  };

  let disposed = false;
  let dirtyScheduled = false;
  const scheduleTextureUpdate = () => {
    if (disposed || dirtyScheduled) return;
    dirtyScheduled = true;
    queueMicrotask(() => {
      dirtyScheduled = false;
      if (!disposed) {
        texture.needsUpdate = true;
      }
    });
  };

  // Single packed lossless atlas PNG (exact same 16x16 grid of 64x64 cells)
  // eliminates 94 concurrent HTTP requests on MatchMaker and level load.
  const packedImg = new Image();
  packedImg.decoding = 'async';
  packedImg.onload = () => {
    if (disposed || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(packedImg, 0, 0, canvas.width, canvas.height);
    scheduleTextureUpdate();
  };
  packedImg.onerror = () => {
    if (disposed || !ctx) return;
    // Graceful fallback to individual frames only if packed atlas is missing
    for (const [url, slot] of urlToSlot.entries()) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (disposed || !ctx) return;
        const col = slot % ATLAS_COLS;
        const row = Math.floor(slot / ATLAS_COLS);
        const cellX = col * CELL_SIZE;
        const cellY = row * CELL_SIZE;
        ctx.clearRect(cellX, cellY, CELL_SIZE, CELL_SIZE);
        const drawW = Math.min(CELL_SIZE, img.naturalWidth || img.width);
        const drawH = Math.min(
          CELL_SIZE - BOTTOM_PAD,
          img.naturalHeight || img.height,
        );
        const dx = cellX + Math.floor((CELL_SIZE - drawW) / 2);
        const dy = cellY + CELL_SIZE - BOTTOM_PAD - drawH;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        scheduleTextureUpdate();
      };
      img.src = url;
    }
  };
  packedImg.src = '/assets/aistudio/wildman_packed_atlas.png';

  const positionAttr = new THREE.BufferAttribute(SHARED_SPRITE_POSITIONS, 3);

  const createSpriteGeometry = (): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(SHARED_SPRITE_INDICES);
    geo.setAttribute('position', positionAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2));
    geo.computeBoundingSphere();
    return geo;
  };

  const applyFrameToGeometry = (
    geo: THREE.BufferGeometry,
    cache: WildmanSpriteFrameCache,
    state: WildmanAnimState,
    dir: WildmanFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => {
    const list = stateSlots[state][dir];
    const safeIdx = ((frameIndex % list.length) + list.length) % list.length;
    const slot = list[safeIdx];
    const shouldFlip = dir > 0 && dir < 4 && flipX;
    if (slot === cache.lastSlot && shouldFlip === cache.lastFlip) return;
    cache.lastSlot = slot;
    cache.lastFlip = shouldFlip;

    const col = slot % ATLAS_COLS;
    const row = Math.floor(slot / ATLAS_COLS);
    const uMin = col / ATLAS_COLS;
    const uMax = (col + 1) / ATLAS_COLS;
    const vMin = 1 - (row + 1) / ATLAS_ROWS;
    const vMax = 1 - row / ATLAS_ROWS;

    const uL = shouldFlip ? uMax : uMin;
    const uR = shouldFlip ? uMin : uMax;

    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    const arr = uvAttr.array as Float32Array;
    arr[0] = uL;
    arr[1] = vMin;
    arr[2] = uR;
    arr[3] = vMin;
    arr[4] = uR;
    arr[5] = vMax;
    arr[6] = uL;
    arr[7] = vMax;
    uvAttr.needsUpdate = true;
  };

  return {
    texture,
    portraitUrl: WILDMAN_FRAME_URLS.stand[0][0],
    // Matches General & Knight 4.8 scale on 64x64 cells for identical pixel density (~1.88 world units tall)
    spriteScale: 4.8,
    spriteCenterY: BOTTOM_PAD / CELL_SIZE,
    createSpriteGeometry,
    applyFrameToGeometry,
    getFrameCount: (state, dir) => stateSlots[state][dir].length,
    dispose: () => {
      disposed = true;
      texture.dispose();
    },
  };
}
