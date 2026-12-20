import * as THREE from 'three';
import {
  getKnightPaletteForTeam,
  RivalKnightTeamId,
  TEAM2_KNIGHT_SHEET_URL,
} from './enemyKnightSprites';

/**
 * Team 1 Braves use the complete Crimson Templar sprite sheet, sliced by its
 * transparent row gaps into a shared nearest-filtered atlas. Rival teams keep
 * the existing hand-sliced sheet and team palette mapping.
 */

export type KnightAnimState =
  | 'stand'
  | 'idle'
  | 'walk'
  | 'carry_idle'
  | 'carry_walk'
  | 'work'
  | 'attack'
  | 'airborne';

/** 0 = Front (South), 1 = Front-Side, 2 = Side, 3 = Back-Side, 4 = Back (North) */
export type KnightFacingDir = 0 | 1 | 2 | 3 | 4;

type SpriteRect = readonly [number, number, number, number];

const CELL_SIZE = 64;
const ATLAS_COLS = 32;
const ATLAS_ROWS = 16;
const BOTTOM_PAD = 2;

const TEAM1_KNIGHT_SHEET_URL =
  '/assets/aistudio/classic_knight_hd2x_spritesheet_376ece3b.png';
const TEAM1_KNIGHT_PORTRAIT_URL = '/assets/aistudio/classic_knight_portrait.png';

const TEAM1_SHEET_ROW_BANDS: readonly (readonly [number, number])[] = [
  [4, 31],
  [38, 64],
  [69, 96],
  [102, 127],
  [134, 166],
  [171, 198],
  [203, 230],
  [236, 263],
  [268, 293],
  [298, 321],
  [326, 352],
  [359, 379],
  [385, 413],
  [418, 441],
  [446, 473],
  [480, 525],
  [532, 562],
  [567, 591],
  [596, 617],
  [624, 652],
  [657, 685],
  [690, 718],
  [725, 755],
];

// Row layout of the Crimson Templar sheet (0-indexed band order):
//  0  run (20 = 5x4) + stand (5 = 5x1)  |  1  worship general
//  2  carry_walk (20 = 5x4) + carry_idle (5 = 5x1)
//  3  chopping wood / hammering (20 = 5x4)  |  4  victory
//  5  punch (20 = 5x4)  |  6  getting punched  |  7  pushing
//  8-9  lighting wood  |  10  preached  |  11  swimming/drowning
//  12  spin kick (20 = 5x4)  |  13  airborne blast tumble (20 = 5x4)
//  14  ghost  |  15  grab trees  |  16  praying/waving (25)
//  17-18  boat/unlisted  |  19  running scared
//  20-21  relaxed idle (25 + 25 = 50 frames = 5 dirs x 10 sequential frames)
//  22  got lighted

function extractTeam1SheetRows(
  image: HTMLImageElement,
): SpriteRect[][] {
  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = image.naturalWidth;
  scanCanvas.height = image.naturalHeight;
  const scanContext = scanCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  if (!scanContext) {
    throw new Error('Unable to inspect the Team 1 Brave sprite sheet.');
  }

  scanContext.drawImage(image, 0, 0);
  const pixels = scanContext.getImageData(
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
  ).data;

  const scaleX = image.naturalWidth / 693;
  const scaleY = image.naturalHeight / 762;
  const minFrameWidth = Math.max(4, Math.round(4 * scaleX));

  return TEAM1_SHEET_ROW_BANDS.map(([baseRowTop, baseRowBottom]) => {
    const rowTop = Math.max(0, Math.floor(baseRowTop * scaleY));
    const rowBottom = Math.min(
      image.naturalHeight - 1,
      Math.ceil((baseRowBottom + 1) * scaleY) - 1,
    );
    const frames: SpriteRect[] = [];
    let frameLeft = -1;
    let frameTop = rowBottom + 1;
    let frameBottom = rowTop - 1;

    const finishFrame = (right: number) => {
      if (
        frameLeft >= 0 &&
        right - frameLeft >= minFrameWidth &&
        frameBottom >= frameTop
      ) {
        frames.push([
          frameLeft,
          frameTop,
          right - frameLeft,
          frameBottom - frameTop + 1,
        ]);
      }
      frameLeft = -1;
      frameTop = rowBottom + 1;
      frameBottom = rowTop - 1;
    };

    for (let x = 0; x < image.naturalWidth; x++) {
      let columnTop = rowBottom + 1;
      let columnBottom = rowTop - 1;
      for (let y = rowTop; y <= rowBottom; y++) {
        if (pixels[(y * image.naturalWidth + x) * 4 + 3] <= 16) continue;
        columnTop = Math.min(columnTop, y);
        columnBottom = Math.max(columnBottom, y);
      }

      if (columnBottom >= columnTop) {
        if (frameLeft < 0) frameLeft = x;
        frameTop = Math.min(frameTop, columnTop);
        frameBottom = Math.max(frameBottom, columnBottom);
      } else if (frameLeft >= 0) {
        finishFrame(x);
      }
    }

    if (frameLeft >= 0) finishFrame(image.naturalWidth);
    return frames;
  });
}

// Legacy rival-sheet bounds. Source sprites for directions 1..3 naturally face
// RIGHT (SE, E, NE).
const KNIGHT_RECTS: Record<
  KnightAnimState,
  readonly (readonly SpriteRect[])[]
> = {
  // Row 0 sprites 20..24: neutral standing stances across 5 directions
  stand: [
    [[369, 6, 17, 24]],
    [[389, 5, 13, 25]],
    [[405, 5, 9, 25]],
    [[417, 5, 13, 25]],
    [[433, 6, 17, 24]],
  ],

  // Rows 19..20 (50 sprites = 5 dirs x 10 frames): relaxed standing idle animations
  idle: [
    [
      [4, 630, 17, 24],
      [24, 630, 18, 24],
      [45, 630, 19, 24],
      [67, 629, 20, 25],
      [90, 629, 20, 25],
      [113, 629, 20, 25],
      [136, 629, 20, 25],
      [159, 629, 20, 25],
      [182, 629, 20, 25],
      [205, 630, 18, 24],
    ],
    [
      [226, 629, 13, 25],
      [242, 629, 14, 25],
      [259, 629, 17, 25],
      [279, 628, 18, 26],
      [300, 628, 19, 26],
      [322, 628, 19, 26],
      [344, 628, 19, 26],
      [366, 628, 19, 26],
      [388, 628, 18, 26],
      [409, 629, 14, 25],
    ],
    [
      [426, 629, 9, 25],
      [438, 629, 9, 25],
      [450, 628, 11, 26],
      [464, 627, 10, 27],
      [477, 627, 10, 27],
      [490, 627, 10, 27],
      [503, 627, 10, 27],
      [516, 627, 10, 27],
      [529, 627, 10, 27],
      [542, 629, 9, 25],
    ],
    [
      [554, 629, 13, 25],
      [570, 629, 12, 25],
      [585, 628, 11, 26],
      [599, 627, 11, 27],
      [613, 627, 12, 27],
      [628, 627, 12, 27],
      [643, 627, 12, 27],
      [4, 658, 12, 27],
      [19, 658, 11, 27],
      [33, 660, 12, 25],
    ],
    [
      [48, 661, 17, 24],
      [68, 661, 18, 24],
      [89, 661, 19, 24],
      [111, 660, 20, 25],
      [134, 660, 20, 25],
      [157, 660, 20, 25],
      [180, 660, 20, 25],
      [203, 660, 20, 25],
      [226, 660, 20, 25],
      [249, 661, 18, 24],
    ],
  ],

  // Row 0 sprites 0..19 (5 dirs x 4 frames): walk cycle
  walk: [
    [
      [4, 7, 16, 23],
      [23, 4, 18, 26],
      [44, 7, 16, 23],
      [63, 4, 18, 26],
    ],
    [
      [84, 6, 16, 24],
      [103, 4, 16, 26],
      [122, 7, 15, 23],
      [140, 4, 14, 26],
    ],
    [
      [157, 5, 18, 25],
      [178, 6, 9, 24],
      [190, 5, 21, 25],
      [214, 6, 11, 24],
    ],
    [
      [228, 4, 17, 26],
      [248, 8, 10, 22],
      [261, 5, 18, 25],
      [282, 7, 14, 23],
    ],
    [
      [299, 4, 15, 26],
      [317, 7, 14, 23],
      [334, 4, 15, 26],
      [352, 7, 14, 23],
    ],
  ],

  // Row 2 sprites 20..24: standing while carrying timber
  carry_idle: [
    [[340, 71, 16, 24]],
    [[359, 70, 13, 25]],
    [[375, 69, 13, 26]],
    [[391, 70, 14, 25]],
    [[408, 71, 17, 24]],
  ],

  // Row 2 sprites 0..19 (5 dirs x 4 frames): walking while carrying timber
  carry_walk: [
    [
      [4, 71, 13, 24],
      [20, 72, 12, 23],
      [35, 71, 12, 24],
      [50, 72, 12, 23],
    ],
    [
      [65, 71, 13, 24],
      [81, 72, 11, 23],
      [95, 71, 18, 24],
      [116, 72, 11, 23],
    ],
    [
      [130, 70, 17, 25],
      [150, 72, 14, 23],
      [167, 71, 17, 24],
      [187, 72, 13, 23],
    ],
    [
      [203, 71, 16, 24],
      [222, 72, 13, 23],
      [238, 71, 15, 24],
      [256, 72, 13, 23],
    ],
    [
      [272, 71, 14, 24],
      [289, 73, 14, 22],
      [306, 71, 14, 24],
      [323, 73, 14, 22],
    ],
  ],

  // Row 3 sprites 0..19 (5 dirs x 4 frames): chopping trees & hammering buildings
  work: [
    [
      [4, 103, 14, 23],
      [21, 103, 13, 23],
      [37, 101, 13, 25],
      [53, 102, 13, 24],
    ],
    [
      [69, 103, 9, 23],
      [81, 103, 12, 23],
      [96, 102, 10, 24],
      [109, 103, 10, 23],
    ],
    [
      [122, 103, 22, 23],
      [147, 103, 18, 23],
      [168, 102, 14, 24],
      [185, 102, 20, 24],
    ],
    [
      [208, 103, 22, 23],
      [233, 103, 16, 23],
      [252, 102, 15, 24],
      [270, 102, 19, 24],
    ],
    [
      [292, 103, 18, 23],
      [313, 103, 14, 23],
      [330, 102, 14, 24],
      [347, 102, 18, 24],
    ],
  ],

  // Row 5 (Punch) + Row 11 (Spin Kick) = 8 melee combat frames per direction
  attack: [
    [
      [4, 176, 15, 21],
      [22, 172, 17, 25],
      [42, 173, 19, 24],
      [64, 173, 15, 24],
      [4, 363, 21, 21],
      [28, 358, 24, 26],
      [55, 357, 27, 27],
      [85, 358, 21, 26],
    ],
    [
      [82, 174, 20, 23],
      [105, 172, 20, 25],
      [128, 172, 18, 25],
      [149, 172, 12, 25],
      [109, 363, 21, 21],
      [133, 360, 23, 24],
      [159, 357, 25, 27],
      [187, 360, 22, 24],
    ],
    [
      [164, 175, 22, 22],
      [189, 172, 24, 25],
      [216, 172, 18, 25],
      [237, 172, 12, 25],
      [212, 363, 24, 21],
      [239, 358, 29, 26],
      [271, 356, 29, 28],
      [303, 359, 24, 25],
    ],
    [
      [252, 176, 17, 21],
      [272, 171, 19, 26],
      [294, 171, 18, 26],
      [315, 171, 15, 26],
      [330, 363, 20, 21],
      [353, 359, 30, 25],
      [386, 357, 27, 27],
      [416, 359, 25, 25],
    ],
    [
      [333, 176, 17, 21],
      [353, 172, 17, 25],
      [373, 173, 19, 24],
      [395, 173, 17, 24],
      [444, 364, 20, 20],
      [467, 358, 21, 26],
      [491, 356, 25, 28],
      [519, 358, 21, 26],
    ],
  ],

  // Row 12 sprites 0..19 (5 dirs x 4 frames): airborne / blast tumble
  airborne: [
    [
      [4, 395, 19, 17],
      [26, 398, 15, 14],
      [44, 395, 13, 17],
      [60, 392, 17, 20],
    ],
    [
      [80, 397, 28, 15],
      [111, 396, 15, 16],
      [129, 397, 22, 15],
      [154, 390, 21, 22],
    ],
    [
      [178, 397, 29, 15],
      [210, 397, 21, 15],
      [234, 399, 23, 13],
      [260, 392, 16, 20],
    ],
    [
      [279, 393, 25, 19],
      [307, 400, 17, 12],
      [327, 400, 21, 12],
      [351, 395, 17, 17],
    ],
    [
      [371, 392, 20, 20],
      [394, 396, 14, 16],
      [411, 399, 19, 13],
      [433, 391, 19, 21],
    ],
  ],
};

export interface KnightSpriteFrameCache {
  lastSlot: number;
  lastFlip: boolean;
  lastVersion?: number;
}

export interface KnightSpriteAtlas {
  texture: THREE.CanvasTexture;
  portraitUrl: string;
  spriteScale: number;
  spriteCenterY: number;
  createSpriteGeometry: () => THREE.BufferGeometry;
  applyFrameToGeometry: (
    geo: THREE.BufferGeometry,
    cache: KnightSpriteFrameCache,
    state: KnightAnimState,
    dir: KnightFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => void;
  getFrameCount: (state: KnightAnimState, dir: KnightFacingDir) => number;
  dispose: () => void;
}

const SHARED_SPRITE_POSITIONS = new Float32Array([
  -0.5, -0.5, 0,
  0.5, -0.5, 0,
  0.5, 0.5, 0,
  -0.5, 0.5, 0,
]);

const SHARED_SPRITE_INDICES = [0, 1, 2, 0, 2, 3];

export type KnightVisualTeamId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export function createKnightSpriteAtlas(
  team: KnightVisualTeamId = 1,
): KnightSpriteAtlas {
  const isTeam1Hd = team === 1;
  const cellSize = isTeam1Hd ? 128 : CELL_SIZE;
  const atlasCols = isTeam1Hd ? 16 : ATLAS_COLS;
  const atlasRows = ATLAS_ROWS;
  const bottomPad = isTeam1Hd ? 4 : BOTTOM_PAD;

  const canvas = document.createElement('canvas');
  canvas.width = atlasCols * cellSize;
  canvas.height = atlasRows * cellSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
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

  const rectToSlot = new Map<string, number>();
  const uniqueRects: Array<{ slot: number; rect: SpriteRect }> = [];
  const registerRect = (rect: SpriteRect): number => {
    const key = `${rect[0]}_${rect[1]}_${rect[2]}_${rect[3]}`;
    const existing = rectToSlot.get(key);
    if (existing !== undefined) return existing;
    const slot = uniqueRects.length;
    if (slot >= atlasCols * atlasRows) {
      throw new Error('Brave sprite sheet exceeds the shared atlas capacity.');
    }
    rectToSlot.set(key, slot);
    uniqueRects.push({ slot, rect });
    return slot;
  };

  const buildStateSlots = (
    rects: Record<KnightAnimState, readonly (readonly SpriteRect[])[]>,
  ): Record<KnightAnimState, number[][]> => ({
    stand: rects.stand.map((d) => d.map(registerRect)),
    idle: rects.idle.map((d) => d.map(registerRect)),
    walk: rects.walk.map((d) => d.map(registerRect)),
    carry_idle: rects.carry_idle.map((d) => d.map(registerRect)),
    carry_walk: rects.carry_walk.map((d) => d.map(registerRect)),
    work: rects.work.map((d) => d.map(registerRect)),
    attack: rects.attack.map((d) => d.map(registerRect)),
    airborne: rects.airborne.map((d) => d.map(registerRect)),
  });

  let stateSlots = buildStateSlots(KNIGHT_RECTS);
  let atlasVersion = 0;

  const buildTeam1SheetRects = (
    rows: readonly SpriteRect[][],
  ): Record<KnightAnimState, readonly (readonly SpriteRect[])[]> => {
    // Split a contiguous frame list evenly into 5 directional groups
    // (0: Front, 1: Front-Right, 2: Side-Right, 3: Back-Right, 4: Back).
    const splitContiguous5 = (
      frames: readonly SpriteRect[],
      perDirCount: number,
    ): SpriteRect[][] => {
      const perDir: SpriteRect[][] = [];
      for (let d = 0; d < 5; d++) {
        const slice = frames.slice(d * perDirCount, (d + 1) * perDirCount);
        perDir.push(slice.length > 0 ? slice : frames.slice(0, 1));
      }
      return perDir;
    };

    const row0 = rows[0] ?? [];
    const row2 = rows[2] ?? [];
    const row3 = rows[3] ?? [];
    const row5 = rows[5] ?? [];
    const row12 = rows[12] ?? [];
    const row13 = rows[13] ?? [];
    const idleAll = [...(rows[20] ?? []), ...(rows[21] ?? [])];

    // Row 0 has 20 walk frames (5 dirs x 4) followed by 5 stand frames (5 dirs x 1)
    const walk = splitContiguous5(row0.slice(0, 20), 4);
    const stand =
      row0.length >= 25
        ? splitContiguous5(row0.slice(20, 25), 1)
        : walk.map((dirFrames) => [dirFrames[0]]);

    // Row 2 has 20 carry_walk frames (5 dirs x 4) followed by 5 carry_idle frames (5 dirs x 1)
    const carryWalk = splitContiguous5(row2.slice(0, 20), 4);
    const carryIdle =
      row2.length >= 25
        ? splitContiguous5(row2.slice(20, 25), 1)
        : carryWalk.map((dirFrames) => [dirFrames[0]]);

    // Rows 20 + 21 hold 50 sequential idle frames (5 dirs x 10)
    const idlePerDir = Math.max(1, Math.floor(idleAll.length / 5));
    const idle = splitContiguous5(idleAll, idlePerDir);

    // Row 3: 20 chopping/building frames (5 dirs x 4)
    const work = splitContiguous5(row3, Math.max(1, Math.floor(row3.length / 5)));

    // Row 5 (punch, 5x4) + Row 12 (spin kick, 5x4) = 8 melee attack frames per dir
    const punch = splitContiguous5(row5, Math.max(1, Math.floor(row5.length / 5)));
    const kick = splitContiguous5(row12, Math.max(1, Math.floor(row12.length / 5)));
    const attack = Array.from({ length: 5 }, (_, d) => [...punch[d], ...kick[d]]);

    // Row 13: 20 airborne blast tumble frames (5 dirs x 4)
    const airborne = splitContiguous5(
      row13,
      Math.max(1, Math.floor(row13.length / 5)),
    );

    return {
      stand,
      idle,
      walk,
      carry_idle: carryIdle,
      carry_walk: carryWalk,
      work,
      attack,
      airborne,
    };
  };

  const paletteMap =
    team >= 2 ? getKnightPaletteForTeam(team as RivalKnightTeamId) : null;

  let disposed = false;

  const atlasHandle: KnightSpriteAtlas = {
    texture,
    portraitUrl: TEAM1_KNIGHT_PORTRAIT_URL,
    // Matches Team 2 enemy Knight scale (24px standing height in 64px cell / 48px in 128px HD cell -> ~1.63 world units)
    spriteScale: 4.35,
    spriteCenterY: bottomPad / cellSize,
    createSpriteGeometry: () => {
      const geo = new THREE.BufferGeometry();
      geo.setIndex(SHARED_SPRITE_INDICES);
      geo.setAttribute('position', positionAttr);
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2));
      geo.computeBoundingSphere();
      return geo;
    },
    applyFrameToGeometry: (
      geo: THREE.BufferGeometry,
      cache: KnightSpriteFrameCache,
      state: KnightAnimState,
      dir: KnightFacingDir,
      frameIndex: number,
      flipX: boolean,
    ) => {
      const list = stateSlots[state][dir];
      const safeIdx = ((frameIndex % list.length) + list.length) % list.length;
      const slot = list[safeIdx];
      const shouldFlip = dir > 0 && dir < 4 && flipX;
      if (
        slot === cache.lastSlot &&
        shouldFlip === cache.lastFlip &&
        cache.lastVersion === atlasVersion
      ) {
        return;
      }
      cache.lastSlot = slot;
      cache.lastFlip = shouldFlip;
      cache.lastVersion = atlasVersion;

      const col = slot % atlasCols;
      const row = Math.floor(slot / atlasCols);
      const uMin = col / atlasCols;
      const uMax = (col + 1) / atlasCols;
      const vMin = 1 - (row + 1) / atlasRows;
      const vMax = 1 - row / atlasRows;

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
    },
    getFrameCount: (state, dir) => stateSlots[state][dir].length,
    dispose: () => {
      disposed = true;
      texture.dispose();
    },
  };

  const positionAttr = new THREE.BufferAttribute(SHARED_SPRITE_POSITIONS, 3);

  const sheetImg = new Image();
  sheetImg.decoding = 'async';
  sheetImg.onerror = () => {
    console.error(`Failed to load Brave sprite sheet: ${sheetImg.src}`);
  };
  sheetImg.onload = () => {
    if (disposed || !ctx) return;
    if (team === 1) {
      rectToSlot.clear();
      uniqueRects.length = 0;
      stateSlots = buildStateSlots(
        buildTeam1SheetRects(extractTeam1SheetRows(sheetImg)),
      );
      atlasVersion++;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    for (const { slot, rect } of uniqueRects) {
      const [sx, sy, sw, sh] = rect;
      const drawW = Math.min(cellSize, sw);
      const drawH = Math.min(cellSize - bottomPad, sh);
      const col = slot % atlasCols;
      const row = Math.floor(slot / atlasCols);
      const cellX = col * cellSize;
      const cellY = row * cellSize;
      const dx = cellX + Math.floor((cellSize - drawW) / 2);
      const dy = cellY + cellSize - bottomPad - drawH;

      ctx.drawImage(sheetImg, sx, sy, sw, sh, dx, dy, drawW, drawH);
    }

    if (paletteMap) {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        const mapped = paletteMap.get(key);
        if (mapped) {
          d[i] = mapped[0];
          d[i + 1] = mapped[1];
          d[i + 2] = mapped[2];
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    {
      const standSlot = stateSlots.stand[0][0];
      const sCol = standSlot % atlasCols;
      const sRow = Math.floor(standSlot / atlasCols);
      const cellX = sCol * cellSize;
      const cellY = sRow * cellSize;
      const cellData = ctx.getImageData(cellX, cellY, cellSize, cellSize).data;
      let minX = cellSize;
      let minY = cellSize;
      let maxX = -1;
      let maxY = -1;
      for (let py = 0; py < cellSize; py++) {
        for (let px = 0; px < cellSize; px++) {
          if (cellData[(py * cellSize + px) * 4 + 3] > 20) {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        }
      }
      const pSize = isTeam1Hd ? 64 : 48;
      const pCanvas = document.createElement('canvas');
      pCanvas.width = pSize;
      pCanvas.height = pSize;
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) {
        pCtx.imageSmoothingEnabled = false;
        if (maxX >= minX && maxY >= minY) {
          const cropW = maxX - minX + 1;
          const cropH = maxY - minY + 1;
          const pad = isTeam1Hd ? 4 : 3;
          const avail = pSize - pad * 2;
          const scale = Math.min(avail / cropW, avail / cropH);
          const dstW = Math.max(1, Math.round(cropW * scale));
          const dstH = Math.max(1, Math.round(cropH * scale));
          const dstX = Math.floor((pSize - dstW) / 2);
          const dstY = Math.floor((pSize - dstH) / 2);
          pCtx.drawImage(
            canvas,
            cellX + minX,
            cellY + minY,
            cropW,
            cropH,
            dstX,
            dstY,
            dstW,
            dstH,
          );
        } else {
          pCtx.drawImage(
            canvas,
            cellX,
            cellY,
            cellSize,
            cellSize,
            0,
            0,
            pSize,
            pSize,
          );
        }
        atlasHandle.portraitUrl = pCanvas.toDataURL('image/png');
      }
    }

    texture.needsUpdate = true;
  };
  sheetImg.src = team === 1 ? TEAM1_KNIGHT_SHEET_URL : TEAM2_KNIGHT_SHEET_URL;

  return atlasHandle;
}
