import * as THREE from 'three';
import {
  buildKnightSheetRects,
  extractKnightSheetRows,
} from './knightSheetSlicer';

/**
 * Authentic 5-direction (mirrored to 8 directions) Team 2 Red-Tribe Knight
 * pixel-art sprite atlas, sliced directly from /assets/aistudio/Knights_Sheet__1__8700c11c.png
 * into a crisp 1024x1024 (16x16 grid of 64x64 cells) NearestFilter CanvasTexture
 * shared across every Team 2 enemy Knight via per-unit 4-vertex UV geometries
 * (zero texture duplication).
 */

export type EnemyKnightAnimState =
  | 'stand'
  | 'idle'
  | 'walk'
  | 'carry_idle'
  | 'carry_walk'
  | 'work'
  | 'attack'
  | 'airborne';

/** 0 = Front (South), 1 = Front-Side, 2 = Side, 3 = Back-Side, 4 = Back (North) */
export type EnemyKnightFacingDir = 0 | 1 | 2 | 3 | 4;

type SpriteRect = readonly [number, number, number, number];

const CELL_SIZE = 64;
const HD_CELL_SIZE = 128;
const HD_BOTTOM_PAD = 4;
const ATLAS_COLS = 16;
const ATLAS_ROWS = 16;
const BOTTOM_PAD = 2;

export const TEAM2_KNIGHT_SHEET_URL = '/assets/aistudio/Knights_Sheet__1__8700c11c.png';
/** Team 1 (Blue Water Shaman) HD tribe sheet for rival teams swapped to Blue. */
const TEAM1_KNIGHT_SHEET_URL =
  '/assets/aistudio/blue_shaman_knights_hd2x_spritesheet.png';
/** Team 3 (Sunlight Wizard) ships its own HD tribe sheet, so it needs no palette remap. */
const TEAM3_KNIGHT_SHEET_URL =
  '/assets/aistudio/yellow_shaman_knights_hd2x_spritesheet.png';
/** Team 4 (Loki) ships its own HD tribe sheet too. */
const TEAM4_KNIGHT_SHEET_URL =
  '/assets/aistudio/loki_knights_hd2x_spritesheet.png';

const SHARED_SPRITE_POSITIONS = new Float32Array([
  -0.5, -0.5, 0,
  0.5, -0.5, 0,
  0.5, 0.5, 0,
  -0.5, 0.5, 0,
]);

const SHARED_SPRITE_INDICES = [0, 1, 2, 0, 2, 3];

// Exact tight bounding boxes [x, y, w, h] sliced from public/assets/aistudio/Knights_Sheet__1__8700c11c.png
// Source sprites for directions 1..3 naturally face RIGHT (SE, E, NE).
const ENEMY_KNIGHT_RECTS: Record<
  EnemyKnightAnimState,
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

export interface EnemyKnightSpriteFrameCache {
  lastSlot: number;
  lastFlip: boolean;
  lastVersion?: number;
}

export interface EnemyKnightSpriteAtlas {
  texture: THREE.CanvasTexture;
  spriteScale: number;
  spriteCenterY: number;
  createSpriteGeometry: () => THREE.BufferGeometry;
  applyFrameToGeometry: (
    geo: THREE.BufferGeometry,
    cache: EnemyKnightSpriteFrameCache,
    state: EnemyKnightAnimState,
    dir: EnemyKnightFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => void;
  getFrameCount: (
    state: EnemyKnightAnimState,
    dir: EnemyKnightFacingDir,
  ) => number;
  dispose: () => void;
}

// Exact 33 tribe-palette RGB pixels that differ between tribe Knight sprite sheets.
// Skin, hair, outlines, and shadow pixels remain 100% untouched.
const TEAM3_SUNLIGHT_PALETTE = new Map<number, readonly [number, number, number]>([
  // Primary sash / cloth / loincloth (saturated red -> sunlit yellow-gold)
  [(170 << 16) | (25 << 8) | 30, [202, 168, 48]],
  [(129 << 16) | (16 << 8) | 22, [154, 126, 34]],
  [(206 << 16) | (47 << 8) | 41, [238, 206, 72]],
  [(92 << 16) | (11 << 8) | 17, [110, 88, 22]],
  [(56 << 16) | (7 << 8) | 12, [68, 54, 14]],
  [(36 << 16) | (5 << 8) | 8, [44, 35, 10]],
  [(157 << 16) | (29 << 8) | 32, [188, 154, 44]],
  [(203 << 16) | (44 << 8) | 38, [234, 202, 68]],
  [(109 << 16) | (20 << 8) | 23, [130, 106, 28]],
  // Trousers / leg wraps (burgundy-mauve -> warm olive-khaki / sandstone gold)
  [(121 << 16) | (67 << 8) | 72, [138, 124, 72]],
  [(162 << 16) | (94 << 8) | 96, [174, 158, 96]],
  [(104 << 16) | (57 << 8) | 62, [118, 106, 62]],
  [(240 << 16) | (188 << 8) | 180, [224, 212, 158]],
  [(71 << 16) | (38 << 8) | 43, [82, 74, 44]],
  [(46 << 16) | (24 << 8) | 27, [56, 50, 30]],
  [(56 << 16) | (30 << 8) | 34, [66, 60, 36]],
  [(183 << 16) | (112 << 8) | 111, [192, 176, 114]],
  [(86 << 16) | (48 << 8) | 53, [98, 88, 52]],
  [(142 << 16) | (79 << 8) | 83, [156, 142, 84]],
  [(203 << 16) | (135 << 8) | 131, [206, 192, 130]],
  [(26 << 16) | (15 << 8) | 16, [34, 30, 18]],
  [(33 << 16) | (18 << 8) | 20, [42, 38, 22]],
  [(221 << 16) | (159 << 8) | 154, [216, 202, 144]],
  // Combat swoosh / bright golden accents
  [(190 << 16) | (95 << 8) | 74, [214, 184, 88]],
  [(109 << 16) | (43 << 8) | 33, [132, 108, 46]],
  [(149 << 16) | (66 << 8) | 51, [176, 148, 66]],
  [(223 << 16) | (132 << 8) | 109, [238, 214, 126]],
  [(234 << 16) | (86 << 8) | 53, [246, 212, 82]],
  [(249 << 16) | (152 << 8) | 78, [252, 232, 128]],
  [(254 << 16) | (224 << 8) | 149, [255, 248, 192]],
  [(252 << 16) | (181 << 8) | 159, [255, 240, 168]],
  [(254 << 16) | (234 << 8) | 154, [255, 250, 198]],
  [(226 << 16) | (169 << 8) | 60, [242, 214, 78]],
]);

const TEAM4_GREEN_PALETTE = new Map<number, readonly [number, number, number]>([
  // Primary sash / cloth / loincloth (saturated red -> rich emerald / forest green)
  [(170 << 16) | (25 << 8) | 30, [30, 156, 70]],
  [(129 << 16) | (16 << 8) | 22, [20, 118, 52]],
  [(206 << 16) | (47 << 8) | 41, [50, 198, 94]],
  [(92 << 16) | (11 << 8) | 17, [14, 84, 36]],
  [(56 << 16) | (7 << 8) | 12, [8, 52, 22]],
  [(36 << 16) | (5 << 8) | 8, [5, 34, 14]],
  [(157 << 16) | (29 << 8) | 32, [26, 144, 64]],
  [(203 << 16) | (44 << 8) | 38, [46, 188, 88]],
  [(109 << 16) | (20 << 8) | 23, [16, 100, 44]],
  // Trousers / leg wraps (burgundy-mauve -> cool sage-forest / dark slate-green)
  [(121 << 16) | (67 << 8) | 72, [66, 102, 78]],
  [(162 << 16) | (94 << 8) | 96, [92, 134, 106]],
  [(104 << 16) | (57 << 8) | 62, [56, 86, 66]],
  [(240 << 16) | (188 << 8) | 180, [178, 212, 188]],
  [(71 << 16) | (38 << 8) | 43, [38, 60, 46]],
  [(46 << 16) | (24 << 8) | 27, [26, 42, 31]],
  [(56 << 16) | (30 << 8) | 34, [32, 50, 38]],
  [(183 << 16) | (112 << 8) | 111, [108, 152, 122]],
  [(86 << 16) | (48 << 8) | 53, [48, 74, 57]],
  [(142 << 16) | (79 << 8) | 83, [79, 118, 92]],
  [(203 << 16) | (135 << 8) | 131, [128, 170, 142]],
  [(26 << 16) | (15 << 8) | 16, [17, 26, 20]],
  [(33 << 16) | (18 << 8) | 20, [21, 33, 25]],
  [(221 << 16) | (159 << 8) | 154, [150, 190, 162]],
  // Combat swoosh / bright emerald accents
  [(190 << 16) | (95 << 8) | 74, [66, 184, 104]],
  [(109 << 16) | (43 << 8) | 33, [34, 108, 60]],
  [(149 << 16) | (66 << 8) | 51, [48, 144, 80]],
  [(223 << 16) | (132 << 8) | 109, [104, 214, 140]],
  [(234 << 16) | (86 << 8) | 53, [68, 220, 114]],
  [(249 << 16) | (152 << 8) | 78, [126, 242, 158]],
  [(254 << 16) | (224 << 8) | 149, [198, 255, 214]],
  [(252 << 16) | (181 << 8) | 159, [160, 255, 188]],
  [(254 << 16) | (234 << 8) | 154, [186, 255, 208]],
  [(226 << 16) | (169 << 8) | 60, [82, 218, 120]],
]);

function buildRemappedPalette(
  baseMap: Map<number, readonly [number, number, number]>,
  rgbTransform: (r: number, g: number, b: number) => readonly [number, number, number],
): Map<number, readonly [number, number, number]> {
  const out = new Map<number, readonly [number, number, number]>();
  for (const [k, [r, g, b]] of baseMap.entries()) {
    out.set(k, rgbTransform(r, g, b));
  }
  return out;
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

// Team 5 (Solar Warlord): blazing fiery amber-orange cloth & gilded sash
const TEAM5_SOLAR_PALETTE = buildRemappedPalette(TEAM3_SUNLIGHT_PALETTE, (r, g, b) => [
  clamp255(r * 1.04),
  clamp255(g * 0.64),
  clamp255(b * 0.42),
]);

// Team 6 (Jade Oracle): luminous jade-teal cloth & seafoam accents
const TEAM6_JADE_PALETTE = buildRemappedPalette(TEAM4_GREEN_PALETTE, (r, g, b) => [
  clamp255(r * 0.72),
  clamp255(g * 1.02),
  clamp255(Math.min(255, g * 0.84 + b * 0.25)),
]);

// Team 7 (Iron Dreadlord): iron-crimson rose / magenta cloth
const TEAM7_DREAD_PALETTE = buildRemappedPalette(TEAM3_SUNLIGHT_PALETTE, (r, g, b) => [
  clamp255(r * 0.96),
  clamp255(g * 0.36 + b * 0.12),
  clamp255(r * 0.62 + b * 0.18),
]);

// Team 8 (Glacier Sovereign): crystalline ice-cyan cloth
const TEAM8_GLACIER_PALETTE = buildRemappedPalette(TEAM4_GREEN_PALETTE, (r, g, b) => [
  clamp255(r * 0.82 + g * 0.22),
  clamp255(g * 1.02),
  clamp255(Math.min(255, g * 1.18 + 26)),
]);

export type RivalKnightTeamId = 2 | 3 | 4 | 5 | 6 | 7 | 8;

export function getKnightPaletteForTeam(
  team: RivalKnightTeamId,
): Map<number, readonly [number, number, number]> | null {
  if (team === 3) return TEAM3_SUNLIGHT_PALETTE;
  if (team === 4) return TEAM4_GREEN_PALETTE;
  if (team === 5) return TEAM5_SOLAR_PALETTE;
  if (team === 6) return TEAM6_JADE_PALETTE;
  if (team === 7) return TEAM7_DREAD_PALETTE;
  if (team === 8) return TEAM8_GLACIER_PALETTE;
  return null;
}

const DEDICATED_SHEET_BY_TEAM: Partial<Record<1 | RivalKnightTeamId, string>> = {
  1: TEAM1_KNIGHT_SHEET_URL,
  3: TEAM3_KNIGHT_SHEET_URL,
  4: TEAM4_KNIGHT_SHEET_URL,
};

/** Palette remaps for teams still sharing the legacy rival sheet. */
const PALETTE_BY_TEAM: Partial<
  Record<1 | RivalKnightTeamId, Map<number, readonly [number, number, number]>>
> = {
  5: TEAM5_SOLAR_PALETTE,
  6: TEAM6_JADE_PALETTE,
  7: TEAM7_DREAD_PALETTE,
  8: TEAM8_GLACIER_PALETTE,
};

export function createEnemyKnightSpriteAtlas(
  team: 1 | RivalKnightTeamId = 2,
): EnemyKnightSpriteAtlas {
  const dedicatedSheetUrl = DEDICATED_SHEET_BY_TEAM[team];
  // Tribe sheets are exported at ~2x, so they need 2x cells to keep the same
  // on-screen footprint as the legacy 659x726 rival sheet.
  const cellSize = dedicatedSheetUrl ? HD_CELL_SIZE : CELL_SIZE;
  const bottomPad = dedicatedSheetUrl ? HD_BOTTOM_PAD : BOTTOM_PAD;

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * cellSize;
  canvas.height = ATLAS_ROWS * cellSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: team !== 2 });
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
    rectToSlot.set(key, slot);
    uniqueRects.push({ slot, rect });
    return slot;
  };

  const buildStateSlots = (
    rects: Record<EnemyKnightAnimState, readonly (readonly SpriteRect[])[]>,
  ): Record<EnemyKnightAnimState, number[][]> => ({
    stand: rects.stand.map((d) => d.map(registerRect)),
    idle: rects.idle.map((d) => d.map(registerRect)),
    walk: rects.walk.map((d) => d.map(registerRect)),
    carry_idle: rects.carry_idle.map((d) => d.map(registerRect)),
    carry_walk: rects.carry_walk.map((d) => d.map(registerRect)),
    work: rects.work.map((d) => d.map(registerRect)),
    attack: rects.attack.map((d) => d.map(registerRect)),
    airborne: rects.airborne.map((d) => d.map(registerRect)),
  });

  let stateSlots = buildStateSlots(ENEMY_KNIGHT_RECTS);
  let atlasVersion = 0;

  const paletteMap = dedicatedSheetUrl ? null : (PALETTE_BY_TEAM[team] ?? null);

  let disposed = false;

  const sheetImg = new Image();
  sheetImg.decoding = 'async';
  sheetImg.onerror = () => {
    console.error(`Failed to load rival Knight sprite sheet: ${sheetImg.src}`);
  };
  sheetImg.onload = () => {
    if (disposed || !ctx) return;
    if (dedicatedSheetUrl) {
      rectToSlot.clear();
      uniqueRects.length = 0;
      stateSlots = buildStateSlots(
        buildKnightSheetRects(extractKnightSheetRows(sheetImg)),
      );
      atlasVersion++;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    for (const { slot, rect } of uniqueRects) {
      const [sx, sy, sw, sh] = rect;
      // Uniform fit: clamping width and height independently would squash
      // oversized frames instead of scaling them down.
      const fit = Math.min(1, cellSize / sw, (cellSize - bottomPad) / sh);
      const drawW = Math.max(1, Math.round(sw * fit));
      const drawH = Math.max(1, Math.round(sh * fit));
      const col = slot % ATLAS_COLS;
      const row = Math.floor(slot / ATLAS_COLS);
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

    texture.needsUpdate = true;
  };
  sheetImg.src = dedicatedSheetUrl ?? TEAM2_KNIGHT_SHEET_URL;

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
    cache: EnemyKnightSpriteFrameCache,
    state: EnemyKnightAnimState,
    dir: EnemyKnightFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => {
    const list = stateSlots[state][dir];
    const safeIdx = ((frameIndex % list.length) + list.length) % list.length;
    const slot = list[safeIdx];
    // Source sprites for dirs 1..3 naturally face RIGHT (SE, E, NE),
    // matching computeEnemyCameraFacing which passes flipX=false when facing RIGHT and flipX=true when facing LEFT.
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
    spriteScale: 4.35,
    spriteCenterY: bottomPad / cellSize,
    createSpriteGeometry,
    applyFrameToGeometry,
    getFrameCount: (state, dir) => stateSlots[state][dir].length,
    dispose: () => {
      disposed = true;
      texture.dispose();
    },
  };
}
