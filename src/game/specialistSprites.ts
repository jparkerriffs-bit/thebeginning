import * as THREE from 'three';

/**
 * Authentic Populous pixel-art sprite atlases for trained Warriors & Firewarriors
 * across all 4 tribes:
 *   - Team 1: Black Tribe (Player)
 *   - Team 2: Red Tribe
 *   - Team 3: Sunlight Yellow Tribe
 *   - Team 4: Green Tribe
 *
 * Both Warriors and Firewarriors use 5-direction (mirrored to 8 directions)
 * 64x64 cell atlases (16x8 = 1024x512 power-of-two texture) built directly
 * from the uploaded /assets/aistudio/Export_*.bmp sprites, composited with
 * each tribe's authentic color palette.
 */

export type SpecialistKind = 'warrior' | 'firewarrior';
export type SpecialistAnimState = 'stand' | 'walk' | 'attack' | 'airborne';
export type SpecialistTeam = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** 0 = Front (South), 1 = Front-Right, 2 = Side-Right, 3 = Back-Right, 4 = Back (North) */
export type SpecialistFacingDir = 0 | 1 | 2 | 3 | 4;

export interface SpecialistSpriteFrameCache {
  lastSlot: number;
  lastFlip: boolean;
}

export interface SpecialistSpriteAtlas {
  texture: THREE.CanvasTexture;
  portraitUrl: string;
  spriteScale: number;
  spriteCenterY: number;
  createSpriteGeometry: () => THREE.BufferGeometry;
  applyFrameToGeometry: (
    geo: THREE.BufferGeometry,
    cache: SpecialistSpriteFrameCache,
    state: SpecialistAnimState,
    frameIdx: number,
    flipX: boolean,
    dir?: SpecialistFacingDir,
  ) => void;
  dispose: () => void;
}

const SHARED_POSITIONS = new Float32Array([
  -0.5, -0.5, 0,
  0.5, -0.5, 0,
  0.5, 0.5, 0,
  -0.5, 0.5, 0,
]);
const SHARED_INDICES = [0, 1, 2, 0, 2, 3];

// ============================================================================
// Shared 5-Direction Specialist Atlas Grid (64x64 cells, 16x8 POT)
// ============================================================================

const SPEC_CELL = 64;
const SPEC_COLS = 16;
const SPEC_ROWS = 8; // 1024x512 power-of-2 texture, holds 128 cells (we pack 65 slots)
const SPEC_BOTTOM_PAD = 2;

const TEAM1_BODY_SHEET_URL = '/assets/aistudio/Knights_Sheet_ce6d8d14.png';
const TEAM2_BODY_SHEET_URL = '/assets/aistudio/Knights_Sheet__1__8700c11c.png';
const LOKI_ARCHER_SHEET_URL =
  '/assets/aistudio/loki_forest_stalker_hd2x_spritesheet_6eb7b592.png';

type SpriteRect = readonly [number, number, number, number];
type RgbTriplet = readonly [number, number, number];

// Matching Brave/Knight base body slices from Knights_Sheet for stand, walk, and airborne
const BASE_STAND_RECTS: readonly SpriteRect[] = [
  [369, 6, 17, 24],
  [389, 5, 13, 25],
  [405, 5, 9, 25],
  [417, 5, 13, 25],
  [433, 6, 17, 24],
];

const BASE_WALK_RECTS: readonly (readonly SpriteRect[])[] = [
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
];

const BASE_AIRBORNE_RECTS: readonly (readonly SpriteRect[])[] = [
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
];

// ============================================================================
// Uploaded authentic Warrior sprites (Export_5369..5629)
// ============================================================================

const WARRIOR_STAND_URLS: readonly string[] = [
  '/assets/aistudio/Export_5434_ee824bc2.bmp',
  '/assets/aistudio/Export_5435_ee4a7b8e.bmp',
  '/assets/aistudio/Export_5436_0ea323ff.bmp',
  '/assets/aistudio/Export_5437_08062ebd.bmp',
  '/assets/aistudio/Export_5438_e26aca89.bmp',
];

const WARRIOR_WALK_URLS: readonly (readonly string[])[] = [
  [
    '/assets/aistudio/Export_5590_2e29c1c5.bmp',
    '/assets/aistudio/Export_5591_86439332.bmp',
    '/assets/aistudio/Export_5592_fe1b728e.bmp',
    '/assets/aistudio/Export_5593_badb0ba7.bmp',
  ],
  [
    '/assets/aistudio/Export_5594_42e919ed.bmp',
    '/assets/aistudio/Export_5595_f4d93728.bmp',
    '/assets/aistudio/Export_5596_4ae945f3.bmp',
    '/assets/aistudio/Export_5597_a79eea7c.bmp',
  ],
  [
    '/assets/aistudio/Export_5598_231b39e0.bmp',
    '/assets/aistudio/Export_5599_55a19b61.bmp',
    '/assets/aistudio/Export_5600_12dc5bdd.bmp',
    '/assets/aistudio/Export_5601_1868825f.bmp',
  ],
  [
    '/assets/aistudio/Export_5602_7f648e0c.bmp',
    '/assets/aistudio/Export_5603_f1bdef6f.bmp',
    '/assets/aistudio/Export_5604_a48cfcde.bmp',
    '/assets/aistudio/Export_5605_66ba51d5.bmp',
  ],
  [
    '/assets/aistudio/Export_5606_2014b302.bmp',
    '/assets/aistudio/Export_5607_15127215.bmp',
    '/assets/aistudio/Export_5608_9096ba93.bmp',
    '/assets/aistudio/Export_5609_944a2fa3.bmp',
  ],
];

const WARRIOR_ATTACK_URLS: readonly (readonly string[])[] = [
  [
    '/assets/aistudio/Export_5389_aa5fae48.bmp',
    '/assets/aistudio/Export_5390_092a1ed4.bmp',
    '/assets/aistudio/Export_5391_8a64fd39.bmp',
    '/assets/aistudio/Export_5392_ad8a65ae.bmp',
  ],
  [
    '/assets/aistudio/Export_5393_b1795e4a.bmp',
    '/assets/aistudio/Export_5394_4c6e417a.bmp',
    '/assets/aistudio/Export_5395_c798b873.bmp',
    '/assets/aistudio/Export_5396_77819367.bmp',
  ],
  [
    '/assets/aistudio/Export_5397_299320f4.bmp',
    '/assets/aistudio/Export_5398_b3837a36.bmp',
    '/assets/aistudio/Export_5399_42634058.bmp',
    '/assets/aistudio/Export_5400_bce0250c.bmp',
  ],
  [
    '/assets/aistudio/Export_5401_3e85da2b.bmp',
    '/assets/aistudio/Export_5402_bd47fde4.bmp',
    '/assets/aistudio/Export_5403_9af50695.bmp',
    '/assets/aistudio/Export_5404_08261f13.bmp',
  ],
  [
    '/assets/aistudio/Export_5405_a8e41234.bmp',
    '/assets/aistudio/Export_5406_6ad8a7b6.bmp',
    '/assets/aistudio/Export_5407_40a6bdee.bmp',
    '/assets/aistudio/Export_5408_cdfadeec.bmp',
  ],
];

const WARRIOR_AIRBORNE_URLS: readonly (readonly string[])[] = [
  [
    '/assets/aistudio/Export_5610_bab1b698.bmp',
    '/assets/aistudio/Export_5611_b5911616.bmp',
    '/assets/aistudio/Export_5612_e408dc6d.bmp',
    '/assets/aistudio/Export_5613_e4aa87b1.bmp',
  ],
  [
    '/assets/aistudio/Export_5614_c21865d3.bmp',
    '/assets/aistudio/Export_5615_e680de3e.bmp',
    '/assets/aistudio/Export_5616_785fcc89.bmp',
    '/assets/aistudio/Export_5617_81efaf4d.bmp',
  ],
  [
    '/assets/aistudio/Export_5618_b1bd8ba8.bmp',
    '/assets/aistudio/Export_5619_acb8b8ee.bmp',
    '/assets/aistudio/Export_5620_7d58afd7.bmp',
    '/assets/aistudio/Export_5621_572e0f72.bmp',
  ],
  [
    '/assets/aistudio/Export_5622_4e0718c8.bmp',
    '/assets/aistudio/Export_5623_3f8d2dd2.bmp',
    '/assets/aistudio/Export_5624_0472900b.bmp',
    '/assets/aistudio/Export_5625_050ec414.bmp',
  ],
  [
    '/assets/aistudio/Export_5626_ba4c1643.bmp',
    '/assets/aistudio/Export_5627_1ac6357b.bmp',
    '/assets/aistudio/Export_5628_33ef3b83.bmp',
    '/assets/aistudio/Export_5629_7278df7c.bmp',
  ],
];

// ============================================================================
// Uploaded authentic Firewarrior overlays & full-body Blast-casting sprites
// ============================================================================

const FW_STAND_URLS: readonly string[] = [
  '/assets/aistudio/Export_4550_8290a54b.bmp',
  '/assets/aistudio/Export_4551_738b7447.bmp',
  '/assets/aistudio/Export_4552_749f2c4e.bmp',
  '/assets/aistudio/Export_4553_51747fd1.bmp',
  '/assets/aistudio/Export_4554_3605a2fc.bmp',
];

const FW_WALK_URLS: readonly (readonly string[])[] = [
  [
    '/assets/aistudio/Export_4530_301b3533.bmp',
    '/assets/aistudio/Export_4531_c2e7eceb.bmp',
    '/assets/aistudio/Export_4532_97b6f9d3.bmp',
    '/assets/aistudio/Export_4533_5d33d369.bmp',
  ],
  [
    '/assets/aistudio/Export_4534_b1d3e5bf.bmp',
    '/assets/aistudio/Export_4535_80405a10.bmp',
    '/assets/aistudio/Export_4536_d82fa8b1.bmp',
    '/assets/aistudio/Export_4537_bb63e9e5.bmp',
  ],
  [
    '/assets/aistudio/Export_4538_daaeb655.bmp',
    '/assets/aistudio/Export_4539_758ab015.bmp',
    '/assets/aistudio/Export_4540_de03c0fc.bmp',
    '/assets/aistudio/Export_4541_649c9c09.bmp',
  ],
  [
    '/assets/aistudio/Export_4542_2f4bea48.bmp',
    '/assets/aistudio/Export_4543_9a1351fe.bmp',
    '/assets/aistudio/Export_4544_3a794bf4.bmp',
    '/assets/aistudio/Export_4545_471f463b.bmp',
  ],
  [
    '/assets/aistudio/Export_4546_7d3a9d6b.bmp',
    '/assets/aistudio/Export_4547_8df65c45.bmp',
    '/assets/aistudio/Export_4548_f7d0248d.bmp',
    '/assets/aistudio/Export_4549_e6751cab.bmp',
  ],
];

const FW_ATTACK_URLS: readonly (readonly string[])[] = [
  [
    '/assets/aistudio/Export_4510_85b1eae5.bmp',
    '/assets/aistudio/Export_4511_c46188c1.bmp',
    '/assets/aistudio/Export_4512_a9133a01.bmp',
    '/assets/aistudio/Export_4513_4c20722c.bmp',
  ],
  [
    '/assets/aistudio/Export_4514_a19cc9af.bmp',
    '/assets/aistudio/Export_4515_94adc356.bmp',
    '/assets/aistudio/Export_4516_0c690142.bmp',
    '/assets/aistudio/Export_4517_e1855919.bmp',
  ],
  [
    '/assets/aistudio/Export_4518_9733b79d.bmp',
    '/assets/aistudio/Export_4519_c3bae3a1.bmp',
    '/assets/aistudio/Export_4520_5e2fa482.bmp',
    '/assets/aistudio/Export_4521_ed0714c0.bmp',
  ],
  [
    '/assets/aistudio/Export_4522_33b0c37b.bmp',
    '/assets/aistudio/Export_4523_2fd66f2f.bmp',
    '/assets/aistudio/Export_4524_98e3d456.bmp',
    '/assets/aistudio/Export_4525_14ddd1b9.bmp',
  ],
  [
    '/assets/aistudio/Export_4526_ad0b675a.bmp',
    '/assets/aistudio/Export_4527_20fdb3a5.bmp',
    '/assets/aistudio/Export_4528_da768e5d.bmp',
    '/assets/aistudio/Export_4529_e0569250.bmp',
  ],
];

const FW_AIRBORNE_URLS: readonly (readonly string[])[] = [
  [
    '/assets/aistudio/Export_4825_7eab6e93.bmp',
    '/assets/aistudio/Export_4826_1ed1e4dc.bmp',
    '/assets/aistudio/Export_4827_296f6931.bmp',
    '/assets/aistudio/Export_4828_d477abf4.bmp',
  ],
  [
    '/assets/aistudio/Export_4829_14333e48.bmp',
    '/assets/aistudio/Export_4830_2b9bee5d.bmp',
    '/assets/aistudio/Export_4831_4727688f.bmp',
    '/assets/aistudio/Export_4830_2b9bee5d.bmp',
  ],
  [
    '/assets/aistudio/Export_4832_2f5f5f68.bmp',
    '/assets/aistudio/Export_4833_2ade62c2.bmp',
    '/assets/aistudio/Export_4834_806c8313.bmp',
    '/assets/aistudio/Export_4835_0b3b86d0.bmp',
  ],
  [
    '/assets/aistudio/Export_4836_6448f735.bmp',
    '/assets/aistudio/Export_4837_62b5c716.bmp',
    '/assets/aistudio/Export_4838_a5db73a7.bmp',
    '/assets/aistudio/Export_4839_763977e5.bmp',
  ],
  [
    '/assets/aistudio/Export_4840_826993be.bmp',
    '/assets/aistudio/Export_4841_c6a68244.bmp',
    '/assets/aistudio/Export_4842_7addec16.bmp',
    '/assets/aistudio/Export_4843_0f4d3d8b.bmp',
  ],
];

// ============================================================================
// Per-Tribe Authentic Color Palettes
// ============================================================================

// Exact palette recoloring for Team 3 (Sunlight Yellow) & Team 4 (Green) on Red Knight body sheet
const BODY_TEAM3_PALETTE = new Map<number, RgbTriplet>([
  [(170 << 16) | (25 << 8) | 30, [202, 168, 48]],
  [(129 << 16) | (16 << 8) | 22, [154, 126, 34]],
  [(206 << 16) | (47 << 8) | 41, [238, 206, 72]],
  [(92 << 16) | (11 << 8) | 17, [110, 88, 22]],
  [(56 << 16) | (7 << 8) | 12, [68, 54, 14]],
  [(36 << 16) | (5 << 8) | 8, [44, 35, 10]],
  [(157 << 16) | (29 << 8) | 32, [188, 154, 44]],
  [(203 << 16) | (44 << 8) | 38, [234, 202, 68]],
  [(109 << 16) | (20 << 8) | 23, [130, 106, 28]],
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
]);

const BODY_TEAM4_PALETTE = new Map<number, RgbTriplet>([
  [(170 << 16) | (25 << 8) | 30, [30, 156, 70]],
  [(129 << 16) | (16 << 8) | 22, [20, 118, 52]],
  [(206 << 16) | (47 << 8) | 41, [50, 198, 94]],
  [(92 << 16) | (11 << 8) | 17, [14, 84, 36]],
  [(56 << 16) | (7 << 8) | 12, [8, 52, 22]],
  [(36 << 16) | (5 << 8) | 8, [5, 34, 14]],
  [(157 << 16) | (29 << 8) | 32, [26, 144, 64]],
  [(203 << 16) | (44 << 8) | 38, [46, 188, 88]],
  [(109 << 16) | (20 << 8) | 23, [16, 100, 44]],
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
]);

const clampSpecRgb = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
function remapSpecPalette(
  src: Map<number, RgbTriplet>,
  fn: (r: number, g: number, b: number) => RgbTriplet,
): Map<number, RgbTriplet> {
  const out = new Map<number, RgbTriplet>();
  for (const [k, [r, g, b]] of src.entries()) out.set(k, fn(r, g, b));
  return out;
}

const BODY_TEAM5_PALETTE = remapSpecPalette(BODY_TEAM3_PALETTE, (r, g, b) => [
  clampSpecRgb(r * 1.04),
  clampSpecRgb(g * 0.64),
  clampSpecRgb(b * 0.42),
]);
const BODY_TEAM6_PALETTE = remapSpecPalette(BODY_TEAM4_PALETTE, (r, g, b) => [
  clampSpecRgb(r * 0.72),
  clampSpecRgb(g * 1.02),
  clampSpecRgb(Math.min(255, g * 0.84 + b * 0.25)),
]);
const BODY_TEAM7_PALETTE = remapSpecPalette(BODY_TEAM3_PALETTE, (r, g, b) => [
  clampSpecRgb(r * 0.96),
  clampSpecRgb(g * 0.36 + b * 0.12),
  clampSpecRgb(r * 0.62 + b * 0.18),
]);
const BODY_TEAM8_PALETTE = remapSpecPalette(BODY_TEAM4_PALETTE, (r, g, b) => [
  clampSpecRgb(r * 0.82 + g * 0.22),
  clampSpecRgb(g * 1.02),
  clampSpecRgb(Math.min(255, g * 1.18 + 26)),
]);

function getBodyPaletteForTeam(team: SpecialistTeam): Map<number, RgbTriplet> | null {
  if (team === 3) return BODY_TEAM3_PALETTE;
  if (team === 4) return BODY_TEAM4_PALETTE;
  if (team === 5) return BODY_TEAM5_PALETTE;
  if (team === 6) return BODY_TEAM6_PALETTE;
  if (team === 7) return BODY_TEAM7_PALETTE;
  if (team === 8) return BODY_TEAM8_PALETTE;
  return null;
}

// Pure-blue tribe cloth pixels remapped per tribe on Warrior overlays
// (preserves the metallic steel sword, shield, and helmet completely intact)
const WARRIOR_OVERLAY_TRIBE_PALETTES: Record<
  SpecialistTeam,
  Map<number, RgbTriplet>
> = {
  1: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [68, 68, 78]],
    [(51 << 16) | (63 << 8) | 203, [54, 54, 64]],
    [(43 << 16) | (59 << 8) | 155, [32, 32, 39]],
    [(35 << 16) | (51 << 8) | 111, [22, 22, 27]],
    [(23 << 16) | (35 << 8) | 67, [14, 14, 18]],
    [(15 << 16) | (15 << 8) | 59, [8, 8, 10]],
  ]),
  2: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [238, 74, 64]],
    [(51 << 16) | (63 << 8) | 203, [216, 52, 44]],
    [(43 << 16) | (59 << 8) | 155, [176, 28, 32]],
    [(35 << 16) | (51 << 8) | 111, [132, 18, 24]],
    [(23 << 16) | (35 << 8) | 67, [84, 11, 16]],
    [(15 << 16) | (15 << 8) | 59, [48, 6, 10]],
  ]),
  3: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [252, 232, 112]],
    [(51 << 16) | (63 << 8) | 203, [248, 218, 82]],
    [(43 << 16) | (59 << 8) | 155, [212, 176, 50]],
    [(35 << 16) | (51 << 8) | 111, [162, 132, 34]],
    [(23 << 16) | (35 << 8) | 67, [108, 86, 22]],
    [(15 << 16) | (15 << 8) | 59, [62, 48, 12]],
  ]),
  4: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [82, 228, 124]],
    [(51 << 16) | (63 << 8) | 203, [56, 212, 102]],
    [(43 << 16) | (59 << 8) | 155, [32, 166, 74]],
    [(35 << 16) | (51 << 8) | 111, [22, 122, 54]],
    [(23 << 16) | (35 << 8) | 67, [14, 82, 36]],
    [(15 << 16) | (15 << 8) | 59, [8, 48, 20]],
  ]),
  5: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [255, 174, 68]],
    [(51 << 16) | (63 << 8) | 203, [246, 144, 34]],
    [(43 << 16) | (59 << 8) | 155, [212, 104, 18]],
    [(35 << 16) | (51 << 8) | 111, [158, 72, 12]],
    [(23 << 16) | (35 << 8) | 67, [104, 46, 8]],
    [(15 << 16) | (15 << 8) | 59, [60, 26, 5]],
  ]),
  6: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [94, 242, 206]],
    [(51 << 16) | (63 << 8) | 203, [46, 224, 182]],
    [(43 << 16) | (59 << 8) | 155, [24, 172, 138]],
    [(35 << 16) | (51 << 8) | 111, [16, 124, 100]],
    [(23 << 16) | (35 << 8) | 67, [10, 82, 66]],
    [(15 << 16) | (15 << 8) | 59, [6, 48, 38]],
  ]),
  7: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [252, 114, 174]],
    [(51 << 16) | (63 << 8) | 203, [234, 78, 144]],
    [(43 << 16) | (59 << 8) | 155, [186, 46, 108]],
    [(35 << 16) | (51 << 8) | 111, [136, 28, 78]],
    [(23 << 16) | (35 << 8) | 67, [88, 18, 50]],
    [(15 << 16) | (15 << 8) | 59, [50, 10, 28]],
  ]),
  8: new Map<number, RgbTriplet>([
    [(75 << 16) | (83 << 8) | 211, [146, 236, 255]],
    [(51 << 16) | (63 << 8) | 203, [94, 214, 248]],
    [(43 << 16) | (59 << 8) | 155, [48, 166, 212]],
    [(35 << 16) | (51 << 8) | 111, [30, 118, 162]],
    [(23 << 16) | (35 << 8) | 67, [18, 76, 110]],
    [(15 << 16) | (15 << 8) | 59, [10, 44, 68]],
  ]),
};

// Exact pixel-palette remaps for the full-body Firewarrior Blast-casting frames (Export_4510..4529).
// Remaps ONLY the blue loincloth & sage-grey trousers to each tribe's authentic palette,
// leaving skin, bone horned helmet, and fiery orange/gold Blast flames 100% untouched.
const ATTACK_TRIBE_PALETTES: Record<SpecialistTeam, Map<number, RgbTriplet>> = {
  // Team 1: Black Tribe (charcoal-black loincloth + dark slate trousers)
  1: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [54, 54, 64]],
    [(43 << 16) | (59 << 8) | 155, [32, 32, 39]],
    [(35 << 16) | (51 << 8) | 111, [22, 22, 27]],
    [(23 << 16) | (35 << 8) | 67, [14, 14, 18]],
    [(15 << 16) | (15 << 8) | 59, [8, 8, 10]],
    [(119 << 16) | (143 << 8) | 119, [68, 66, 76]],
    [(103 << 16) | (119 << 8) | 103, [54, 52, 60]],
    [(91 << 16) | (107 << 8) | 91, [42, 41, 48]],
    [(83 << 16) | (99 << 8) | 83, [36, 35, 42]],
    [(75 << 16) | (87 << 8) | 75, [30, 29, 35]],
    [(63 << 16) | (75 << 8) | 63, [22, 21, 26]],
    [(55 << 16) | (63 << 8) | 55, [18, 18, 22]],
    [(47 << 16) | (55 << 8) | 47, [15, 15, 18]],
  ]),
  // Team 2: Red Tribe (crimson loincloth + burgundy-mauve trousers)
  2: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [216, 52, 44]],
    [(43 << 16) | (59 << 8) | 155, [176, 28, 32]],
    [(35 << 16) | (51 << 8) | 111, [132, 18, 24]],
    [(23 << 16) | (35 << 8) | 67, [84, 11, 16]],
    [(15 << 16) | (15 << 8) | 59, [48, 6, 10]],
    [(119 << 16) | (143 << 8) | 119, [168, 98, 100]],
    [(103 << 16) | (119 << 8) | 103, [144, 82, 86]],
    [(91 << 16) | (107 << 8) | 91, [122, 68, 72]],
    [(83 << 16) | (99 << 8) | 83, [106, 58, 63]],
    [(75 << 16) | (87 << 8) | 75, [86, 48, 53]],
    [(63 << 16) | (75 << 8) | 63, [64, 34, 38]],
    [(55 << 16) | (63 << 8) | 55, [54, 28, 32]],
    [(47 << 16) | (55 << 8) | 47, [44, 23, 26]],
  ]),
  // Team 3: Sunlight Yellow Tribe (golden-yellow loincloth + sandstone-olive trousers)
  3: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [248, 218, 82]],
    [(43 << 16) | (59 << 8) | 155, [212, 176, 50]],
    [(35 << 16) | (51 << 8) | 111, [162, 132, 34]],
    [(23 << 16) | (35 << 8) | 67, [108, 86, 22]],
    [(15 << 16) | (15 << 8) | 59, [62, 48, 12]],
    [(119 << 16) | (143 << 8) | 119, [182, 166, 102]],
    [(103 << 16) | (119 << 8) | 103, [158, 144, 86]],
    [(91 << 16) | (107 << 8) | 91, [138, 124, 72]],
    [(83 << 16) | (99 << 8) | 83, [118, 106, 62]],
    [(75 << 16) | (87 << 8) | 75, [98, 88, 52]],
    [(63 << 16) | (75 << 8) | 63, [76, 68, 40]],
    [(55 << 16) | (63 << 8) | 55, [64, 57, 34]],
    [(47 << 16) | (55 << 8) | 47, [54, 48, 28]],
  ]),
  // Team 4: Green Tribe (emerald-green loincloth + sage-forest trousers)
  4: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [56, 212, 102]],
    [(43 << 16) | (59 << 8) | 155, [32, 166, 74]],
    [(35 << 16) | (51 << 8) | 111, [22, 122, 54]],
    [(23 << 16) | (35 << 8) | 67, [14, 82, 36]],
    [(15 << 16) | (15 << 8) | 59, [8, 48, 20]],
    [(119 << 16) | (143 << 8) | 119, [104, 148, 118]],
    [(103 << 16) | (119 << 8) | 103, [86, 126, 98]],
    [(91 << 16) | (107 << 8) | 91, [68, 106, 80]],
    [(83 << 16) | (99 << 8) | 83, [56, 88, 66]],
    [(75 << 16) | (87 << 8) | 75, [46, 72, 54]],
    [(63 << 16) | (75 << 8) | 63, [34, 54, 42]],
    [(55 << 16) | (63 << 8) | 55, [29, 46, 36]],
    [(47 << 16) | (55 << 8) | 47, [24, 38, 30]],
  ]),
  // Team 5: Solar Warlord (amber-orange)
  5: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [246, 144, 34]],
    [(43 << 16) | (59 << 8) | 155, [212, 104, 18]],
    [(35 << 16) | (51 << 8) | 111, [158, 72, 12]],
    [(23 << 16) | (35 << 8) | 67, [104, 46, 8]],
    [(15 << 16) | (15 << 8) | 59, [60, 26, 5]],
    [(119 << 16) | (143 << 8) | 119, [186, 124, 72]],
    [(103 << 16) | (119 << 8) | 103, [158, 102, 58]],
    [(91 << 16) | (107 << 8) | 91, [136, 86, 48]],
    [(83 << 16) | (99 << 8) | 83, [118, 74, 42]],
    [(75 << 16) | (87 << 8) | 75, [96, 60, 34]],
    [(63 << 16) | (75 << 8) | 63, [74, 46, 26]],
    [(55 << 16) | (63 << 8) | 55, [62, 38, 22]],
    [(47 << 16) | (55 << 8) | 47, [50, 31, 18]],
  ]),
  // Team 6: Jade Oracle (jade-teal)
  6: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [46, 224, 182]],
    [(43 << 16) | (59 << 8) | 155, [24, 172, 138]],
    [(35 << 16) | (51 << 8) | 111, [16, 124, 100]],
    [(23 << 16) | (35 << 8) | 67, [10, 82, 66]],
    [(15 << 16) | (15 << 8) | 59, [6, 48, 38]],
    [(119 << 16) | (143 << 8) | 119, [92, 152, 140]],
    [(103 << 16) | (119 << 8) | 103, [76, 128, 118]],
    [(91 << 16) | (107 << 8) | 91, [62, 108, 98]],
    [(83 << 16) | (99 << 8) | 83, [50, 90, 82]],
    [(75 << 16) | (87 << 8) | 75, [42, 74, 68]],
    [(63 << 16) | (75 << 8) | 63, [32, 56, 52]],
    [(55 << 16) | (63 << 8) | 55, [26, 48, 44]],
    [(47 << 16) | (55 << 8) | 47, [22, 39, 36]],
  ]),
  // Team 7: Iron Dreadlord (iron rose)
  7: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [234, 78, 144]],
    [(43 << 16) | (59 << 8) | 155, [186, 46, 108]],
    [(35 << 16) | (51 << 8) | 111, [136, 28, 78]],
    [(23 << 16) | (35 << 8) | 67, [88, 18, 50]],
    [(15 << 16) | (15 << 8) | 59, [50, 10, 28]],
    [(119 << 16) | (143 << 8) | 119, [162, 92, 122]],
    [(103 << 16) | (119 << 8) | 103, [138, 76, 102]],
    [(91 << 16) | (107 << 8) | 91, [118, 62, 86]],
    [(83 << 16) | (99 << 8) | 83, [102, 54, 74]],
    [(75 << 16) | (87 << 8) | 75, [84, 44, 60]],
    [(63 << 16) | (75 << 8) | 63, [64, 34, 46]],
    [(55 << 16) | (63 << 8) | 55, [54, 28, 38]],
    [(47 << 16) | (55 << 8) | 47, [44, 23, 31]],
  ]),
  // Team 8: Glacier Sovereign (frost cyan)
  8: new Map<number, RgbTriplet>([
    [(51 << 16) | (63 << 8) | 203, [94, 214, 248]],
    [(43 << 16) | (59 << 8) | 155, [48, 166, 212]],
    [(35 << 16) | (51 << 8) | 111, [30, 118, 162]],
    [(23 << 16) | (35 << 8) | 67, [18, 76, 110]],
    [(15 << 16) | (15 << 8) | 59, [10, 44, 68]],
    [(119 << 16) | (143 << 8) | 119, [114, 158, 180]],
    [(103 << 16) | (119 << 8) | 103, [94, 134, 154]],
    [(91 << 16) | (107 << 8) | 91, [78, 112, 130]],
    [(83 << 16) | (99 << 8) | 83, [66, 94, 110]],
    [(75 << 16) | (87 << 8) | 75, [54, 78, 92]],
    [(63 << 16) | (75 << 8) | 63, [42, 60, 72]],
    [(55 << 16) | (63 << 8) | 55, [35, 50, 60]],
    [(47 << 16) | (55 << 8) | 47, [28, 41, 50]],
  ]),
};

// ============================================================================
// Shared Image Loading & Blitting Helpers
// ============================================================================

const sharedImageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImageCached(url: string): Promise<HTMLImageElement | null> {
  const existing = sharedImageCache.get(url);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  sharedImageCache.set(url, promise);
  return promise;
}

// Key out the olive-black background color (13, 15, 6) from Populous BMP exports
// and optionally remap tribe-colored pixels via an exact RGB lookup table.
function blitKeyedSprite(
  dstCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  paletteMap: Map<number, RgbTriplet> | null,
) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return;

  if (scratchCanvas.width < w || scratchCanvas.height < h) {
    scratchCanvas.width = Math.max(scratchCanvas.width, w);
    scratchCanvas.height = Math.max(scratchCanvas.height, h);
  }
  scratchCtx.imageSmoothingEnabled = false;
  scratchCtx.clearRect(0, 0, w, h);
  scratchCtx.drawImage(img, 0, 0);

  const imgData = scratchCtx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    if (Math.abs(r - 13) <= 2 && Math.abs(g - 15) <= 2 && Math.abs(b - 6) <= 2) {
      d[i + 3] = 0;
      continue;
    }
    if (paletteMap) {
      const mapped = paletteMap.get((r << 16) | (g << 8) | b);
      if (mapped) {
        d[i] = mapped[0];
        d[i + 1] = mapped[1];
        d[i + 2] = mapped[2];
      }
    }
  }
  scratchCtx.putImageData(imgData, 0, 0);
  dstCtx.drawImage(scratchCanvas, 0, 0, w, h, dx, dy, w, h);
}

// Key out background + align Warrior upper-body overlay directly onto the base body waist
// using its bare torso/skin centroid so protruding sword blades never shift the body off-center.
function blitAlignedWarriorOverlay(
  dstCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cellCenterX: number,
  waistY: number,
  waistOverlap: number,
  paletteMap: Map<number, RgbTriplet> | null,
) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return;

  if (scratchCanvas.width < w || scratchCanvas.height < h) {
    scratchCanvas.width = Math.max(scratchCanvas.width, w);
    scratchCanvas.height = Math.max(scratchCanvas.height, h);
  }
  scratchCtx.imageSmoothingEnabled = false;
  scratchCtx.clearRect(0, 0, w, h);
  scratchCtx.drawImage(img, 0, 0);

  const imgData = scratchCtx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let skinSumX = 0;
  let skinCount = 0;
  let skinMaxY = 0;
  let bodySumX = 0;
  let bodyCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      if (Math.abs(r - 13) <= 2 && Math.abs(g - 15) <= 2 && Math.abs(b - 6) <= 2) {
        d[i + 3] = 0;
        continue;
      }

      const isSkin = r > 60 && r > g + 10 && g >= b;
      const isHair = r < 35 && g < 35 && b < 35;
      if (isSkin) {
        skinSumX += x;
        skinCount++;
        if (y > skinMaxY) skinMaxY = y;
      }
      if (isSkin || isHair) {
        bodySumX += x;
        bodyCount++;
      }

      if (paletteMap) {
        const mapped = paletteMap.get((r << 16) | (g << 8) | b);
        if (mapped) {
          d[i] = mapped[0];
          d[i + 1] = mapped[1];
          d[i + 2] = mapped[2];
        }
      }
    }
  }

  scratchCtx.putImageData(imgData, 0, 0);

  const torsoCx =
    bodyCount > 0 ? bodySumX / bodyCount : skinCount > 0 ? skinSumX / skinCount : w / 2;
  const torsoBottom =
    skinCount > 0 ? Math.min(h, Math.max(10, skinMaxY + 1)) : h;

  const dx = Math.round(cellCenterX - torsoCx);
  const dy = waistY + waistOverlap - torsoBottom;
  dstCtx.drawImage(scratchCanvas, 0, 0, w, h, dx, dy, w, h);
}

// Draw a Knight base-body slice with optional top-row clipping and Team 3/4 palette recoloring
function blitBaseBodySlice(
  dstCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D,
  sheetImg: HTMLImageElement,
  rect: SpriteRect,
  dx: number,
  dy: number,
  bodyPalette: Map<number, RgbTriplet> | null,
  clipTopRows = 0,
) {
  const [rawSx, rawSy, sw, rawSh] = rect;
  const clip = Math.max(0, Math.min(rawSh - 1, clipTopRows));
  const sx = rawSx;
  const sy = rawSy + clip;
  const sh = rawSh - clip;
  const drawY = dy + clip;

  if (!bodyPalette) {
    dstCtx.drawImage(sheetImg, sx, sy, sw, sh, dx, drawY, sw, sh);
    return;
  }
  if (scratchCanvas.width < sw || scratchCanvas.height < sh) {
    scratchCanvas.width = Math.max(scratchCanvas.width, sw);
    scratchCanvas.height = Math.max(scratchCanvas.height, sh);
  }
  scratchCtx.imageSmoothingEnabled = false;
  scratchCtx.clearRect(0, 0, sw, sh);
  scratchCtx.drawImage(sheetImg, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = scratchCtx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const mapped = bodyPalette.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (mapped) {
      d[i] = mapped[0];
      d[i + 1] = mapped[1];
      d[i + 2] = mapped[2];
    }
  }
  scratchCtx.putImageData(imgData, 0, 0);
  dstCtx.drawImage(scratchCanvas, 0, 0, sw, sh, dx, drawY, sw, sh);
}

function buildSpecialistPortrait(
  atlasCanvas: HTMLCanvasElement,
  standSlot: number,
  kind: SpecialistKind,
  cellSize = SPEC_CELL,
  emeraldTint = false,
): string {
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pCtx = pCanvas.getContext('2d');
  if (pCtx) {
    pCtx.imageSmoothingEnabled = false;
    pCtx.fillStyle = emeraldTint
      ? '#0c1c12'
      : kind === 'firewarrior'
        ? '#1c110c'
        : '#101724';
    pCtx.fillRect(0, 0, 64, 64);
    const grad = pCtx.createRadialGradient(32, 32, 6, 32, 32, 34);
    grad.addColorStop(
      0,
      emeraldTint
        ? 'rgba(56, 212, 114, 0.36)'
        : kind === 'firewarrior'
          ? 'rgba(255, 138, 36, 0.36)'
          : 'rgba(116, 178, 224, 0.34)',
    );
    grad.addColorStop(1, 'rgba(6, 9, 14, 0.94)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 64, 64);

    // Crop tightly around the standing unit inside its cell
    const col = standSlot % SPEC_COLS;
    const row = Math.floor(standSlot / SPEC_COLS);
    const scale = cellSize / SPEC_CELL;
    const cropX = col * cellSize + Math.round(17 * scale);
    const cropY = row * cellSize + Math.round(31 * scale);
    const cropW = Math.round(30 * scale);
    const cropH = Math.round(31 * scale);
    pCtx.drawImage(atlasCanvas, cropX, cropY, cropW, cropH, 4, 4, 56, 58);
  }
  return pCanvas.toDataURL('image/png');
}

// ============================================================================
// Shared 5-Direction Specialist Atlas Shell (65 packed slots in 16x8 grid)
// ============================================================================

interface SpecialistAtlasShell {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
  atlasObj: SpecialistSpriteAtlas;
  standSlots: number[][];
  walkSlots: number[][];
  attackSlots: number[][];
  airborneSlots: number[][];
  getCellOrigin: (slot: number) => [number, number];
  isDisposed: () => boolean;
}

function createSpecialistAtlasShell(
  cellSize = SPEC_CELL,
  bottomPad = SPEC_BOTTOM_PAD,
): SpecialistAtlasShell {
  const canvas = document.createElement('canvas');
  canvas.width = SPEC_COLS * cellSize; // 1024 (or 2048 for HD2x)
  canvas.height = SPEC_ROWS * cellSize; // 512 (or 1024 for HD2x)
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

  // Assign contiguous atlas slots:
  // stand: 5 dirs x 1 = 5 slots (0..4)
  // walk: 5 dirs x 4 = 20 slots (5..24)
  // attack: 5 dirs x 4 = 20 slots (25..44)
  // airborne: 5 dirs x 4 = 20 slots (45..64)
  let nextSlot = 0;
  const standSlots: number[][] = [];
  for (let d = 0; d < 5; d++) standSlots.push([nextSlot++]);

  const walkSlots: number[][] = [];
  for (let d = 0; d < 5; d++) {
    const dirSlots: number[] = [];
    for (let f = 0; f < 4; f++) dirSlots.push(nextSlot++);
    walkSlots.push(dirSlots);
  }

  const attackSlots: number[][] = [];
  for (let d = 0; d < 5; d++) {
    const dirSlots: number[] = [];
    for (let f = 0; f < 4; f++) dirSlots.push(nextSlot++);
    attackSlots.push(dirSlots);
  }

  const airborneSlots: number[][] = [];
  for (let d = 0; d < 5; d++) {
    const dirSlots: number[] = [];
    for (let f = 0; f < 4; f++) dirSlots.push(nextSlot++);
    airborneSlots.push(dirSlots);
  }

  const stateSlots: Record<SpecialistAnimState, number[][]> = {
    stand: standSlots,
    walk: walkSlots,
    attack: attackSlots,
    airborne: airborneSlots,
  };

  let disposed = false;

  const positionAttr = new THREE.BufferAttribute(SHARED_POSITIONS, 3);
  const createSpriteGeometry = (): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(SHARED_INDICES);
    geo.setAttribute('position', positionAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2));
    geo.computeBoundingSphere();
    return geo;
  };

  const applyFrameToGeometry = (
    geo: THREE.BufferGeometry,
    cache: SpecialistSpriteFrameCache,
    state: SpecialistAnimState,
    frameIdx: number,
    flipX: boolean,
    dir: SpecialistFacingDir = 0,
  ) => {
    const list = stateSlots[state][dir];
    const safeIdx = ((frameIdx % list.length) + list.length) % list.length;
    const slot = list[safeIdx];
    const shouldFlip = dir > 0 && dir < 4 && flipX;
    if (slot === cache.lastSlot && shouldFlip === cache.lastFlip) return;
    cache.lastSlot = slot;
    cache.lastFlip = shouldFlip;

    const col = slot % SPEC_COLS;
    const row = Math.floor(slot / SPEC_COLS);
    const uMin = col / SPEC_COLS;
    const uMax = (col + 1) / SPEC_COLS;
    const vMin = 1 - (row + 1) / SPEC_ROWS;
    const vMax = 1 - row / SPEC_ROWS;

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

  const atlasObj: SpecialistSpriteAtlas = {
    texture,
    portraitUrl: '',
    // Matches Knight & General pixel density (25px standing height in 64px cell -> ~1.78 world units)
    spriteScale: 4.55,
    spriteCenterY: bottomPad / cellSize,
    createSpriteGeometry,
    applyFrameToGeometry,
    dispose: () => {
      disposed = true;
      texture.dispose();
    },
  };

  const getCellOrigin = (slot: number): [number, number] => [
    (slot % SPEC_COLS) * cellSize,
    Math.floor(slot / SPEC_COLS) * cellSize,
  ];

  return {
    canvas,
    ctx,
    texture,
    atlasObj,
    standSlots,
    walkSlots,
    attackSlots,
    airborneSlots,
    getCellOrigin,
    isDisposed: () => disposed,
  };
}

// ============================================================================
// Authentic Populous 5-Direction Warrior Sprite Atlas
// ============================================================================

function createWarriorSpriteAtlas(
  team: SpecialistTeam,
): SpecialistSpriteAtlas {
  const shell = createSpecialistAtlasShell();
  const {
    canvas,
    ctx,
    texture,
    atlasObj,
    standSlots,
    walkSlots,
    attackSlots,
    airborneSlots,
    getCellOrigin,
    isDisposed,
  } = shell;

  const bodySheetUrl =
    team === 1 ? TEAM1_BODY_SHEET_URL : TEAM2_BODY_SHEET_URL;
  const bodyPalette = getBodyPaletteForTeam(team);
  const overlayTribePalette = WARRIOR_OVERLAY_TRIBE_PALETTES[team];

  const uniqueUrls = new Set<string>([bodySheetUrl]);
  for (const u of WARRIOR_STAND_URLS) uniqueUrls.add(u);
  for (const dirArr of WARRIOR_WALK_URLS) for (const u of dirArr) uniqueUrls.add(u);
  for (const dirArr of WARRIOR_ATTACK_URLS) for (const u of dirArr) uniqueUrls.add(u);
  for (const dirArr of WARRIOR_AIRBORNE_URLS) for (const u of dirArr) uniqueUrls.add(u);

  const urlList = Array.from(uniqueUrls);
  Promise.all(urlList.map((u) => loadImageCached(u))).then((loadedImgs) => {
    if (isDisposed() || !ctx) return;
    const imgByUrl = new Map<string, HTMLImageElement>();
    for (let i = 0; i < urlList.length; i++) {
      const img = loadedImgs[i];
      if (img) imgByUrl.set(urlList[i], img);
    }

    const bodySheet = imgByUrl.get(bodySheetUrl);
    const scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = 48;
    scratchCanvas.height = 48;
    const scratchCtx = scratchCanvas.getContext('2d', {
      willReadFrequently: true,
    });
    if (!scratchCtx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const drawWarriorComposite = (
      slot: number,
      baseRect: SpriteRect,
      overlayUrl: string,
      lowerBodyHeight: number,
      waistOverlap: number,
      liftY = 0,
    ) => {
      const [cellX, cellY] = getCellOrigin(slot);
      const [, , bw, bh] = baseRect;
      const bx = cellX + Math.floor((SPEC_CELL - bw) / 2);
      const by = cellY + SPEC_CELL - SPEC_BOTTOM_PAD - bh - liftY;
      const clipTop = Math.max(0, bh - lowerBodyHeight);
      if (bodySheet) {
        blitBaseBodySlice(
          ctx,
          scratchCanvas,
          scratchCtx,
          bodySheet,
          baseRect,
          bx,
          by,
          bodyPalette,
          clipTop,
        );
      }
      const overlay = imgByUrl.get(overlayUrl);
      if (overlay) {
        blitAlignedWarriorOverlay(
          ctx,
          scratchCanvas,
          scratchCtx,
          overlay,
          cellX + SPEC_CELL / 2,
          by + clipTop,
          waistOverlap,
          overlayTribePalette,
        );
      }
    };

    // 1. STAND (5 dirs x 1): Tribe lower body + Warrior helmet, torso, sword & buckler shield
    for (let d = 0; d < 5; d++) {
      drawWarriorComposite(
        standSlots[d][0],
        BASE_STAND_RECTS[d],
        WARRIOR_STAND_URLS[d],
        13,
        2,
      );
    }

    // 2. WALK (5 dirs x 4): Striding tribe legs + forward-running Warrior with shield on back
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        drawWarriorComposite(
          walkSlots[d][f],
          BASE_WALK_RECTS[d][f],
          WARRIOR_WALK_URLS[d][f],
          13,
          1,
        );
      }
    }

    // 3. ATTACK (5 dirs x 4): Planted tribe stance + lunging scimitar thrust/slash
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        drawWarriorComposite(
          attackSlots[d][f],
          BASE_STAND_RECTS[d],
          WARRIOR_ATTACK_URLS[d][f],
          13,
          2,
        );
      }
    }

    // 4. AIRBORNE (5 dirs x 4): Kicking tribe lower legs + flailing midair Warrior arms & shield
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        drawWarriorComposite(
          airborneSlots[d][f],
          BASE_WALK_RECTS[d][f],
          WARRIOR_AIRBORNE_URLS[d][f],
          11,
          3,
          5,
        );
      }
    }

    // Generate crisp HUD portrait from the front-facing (South) Warrior stance
    atlasObj.portraitUrl = buildSpecialistPortrait(
      canvas,
      standSlots[0][0],
      'warrior',
    );
    texture.needsUpdate = true;
  });

  return atlasObj;
}

// ============================================================================
// Loki Forest Stalker Archer Atlas (from loki_forest_stalker_hd2x_spritesheet)
// Exact verified bounding-box slices across all 5 directions & 4 animation states.
// Packed at native HD2x resolution in 128x128 cells so standing height (~52px)
// matches standard 25px-in-64px Populous units with razor-sharp pixel art.
// ============================================================================

const LOKI_ARCHER_CELL = 128;
const LOKI_ARCHER_BOTTOM_PAD = 4;

// Row 2: Standing alert with bow (5 dirs: 0=S, 1=SE, 2=E, 3=NE, 4=N)
const LOKI_ARCHER_STAND_RECTS: readonly SpriteRect[] = [
  [10, 142, 26, 52],
  [180, 144, 28, 50],
  [372, 142, 38, 52],
  [570, 144, 32, 50],
  [762, 142, 32, 52],
];

// Row 0: Striding forest-stalker walk cycle (5 dirs x 4 frames)
const LOKI_ARCHER_WALK_RECTS: readonly (readonly SpriteRect[])[] = [
  [
    [10, 14, 34, 50],
    [52, 8, 38, 56],
    [98, 14, 34, 50],
    [140, 8, 38, 56],
  ],
  [
    [228, 8, 32, 56],
    [270, 14, 32, 50],
    [310, 8, 30, 56],
    [348, 10, 38, 54],
  ],
  [
    [422, 10, 44, 54],
    [474, 12, 22, 52],
    [506, 8, 36, 56],
    [548, 16, 24, 48],
  ],
  [
    [624, 14, 30, 50],
    [664, 8, 32, 56],
    [704, 14, 30, 50],
    [742, 8, 30, 56],
  ],
  [
    [818, 12, 36, 52],
    [862, 10, 32, 54],
    [898, 10, 24, 54],
    [926, 10, 30, 54],
  ],
];

// Row 7: Recurve bow draw, aim, and arrow release (5 dirs x 4 frames)
const LOKI_ARCHER_ATTACK_RECTS: readonly (readonly SpriteRect[])[] = [
  [
    [10, 474, 36, 54],
    [54, 480, 34, 48],
    [94, 484, 32, 44],
    [132, 480, 38, 48],
  ],
  [
    [220, 480, 38, 48],
    [268, 476, 42, 52],
    [316, 480, 58, 48],
    [380, 482, 48, 46],
  ],
  [
    [480, 476, 36, 52],
    [524, 476, 40, 52],
    [570, 480, 56, 48],
    [632, 486, 50, 42],
  ],
  [
    [726, 474, 32, 54],
    [764, 472, 40, 56],
    [810, 474, 52, 54],
    [866, 476, 48, 52],
  ],
  [
    [958, 478, 36, 50],
    [1000, 474, 38, 54],
    [1044, 474, 32, 54],
    [1082, 478, 34, 50],
  ],
];

// Row 13: Mid-air tumbling / flung airborne (5 dirs x 4 frames)
const LOKI_ARCHER_AIRBORNE_RECTS: readonly (readonly SpriteRect[])[] = [
  [
    [10, 846, 40, 38],
    [58, 852, 30, 32],
    [98, 850, 26, 34],
    [134, 840, 36, 44],
  ],
  [
    [178, 850, 56, 34],
    [244, 850, 30, 34],
    [284, 854, 44, 30],
    [338, 836, 44, 48],
  ],
  [
    [390, 850, 58, 34],
    [458, 854, 42, 30],
    [510, 858, 46, 26],
    [564, 840, 36, 44],
  ],
  [
    [608, 842, 52, 42],
    [668, 856, 34, 28],
    [712, 860, 42, 24],
    [760, 846, 38, 38],
  ],
  [
    [808, 840, 40, 44],
    [858, 848, 28, 36],
    [896, 858, 38, 26],
    [944, 838, 38, 46],
  ],
];

function createLokiArcherSpriteAtlas(): SpecialistSpriteAtlas {
  const shell = createSpecialistAtlasShell(
    LOKI_ARCHER_CELL,
    LOKI_ARCHER_BOTTOM_PAD,
  );
  const {
    canvas,
    ctx,
    texture,
    atlasObj,
    standSlots,
    walkSlots,
    attackSlots,
    airborneSlots,
    getCellOrigin,
    isDisposed,
  } = shell;

  loadImageCached(LOKI_ARCHER_SHEET_URL).then((sheetImg) => {
    if (isDisposed() || !ctx || !sheetImg) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const blitFrame = (slot: number, rect: SpriteRect, liftY = 0) => {
      const [cellX, cellY] = getCellOrigin(slot);
      const [sx, sy, sw, sh] = rect;
      const dx = cellX + Math.floor((LOKI_ARCHER_CELL - sw) / 2);
      const dy =
        cellY + LOKI_ARCHER_CELL - LOKI_ARCHER_BOTTOM_PAD - sh - liftY;
      ctx.drawImage(sheetImg, sx, sy, sw, sh, dx, dy, sw, sh);
    };

    for (let d = 0; d < 5; d++) {
      blitFrame(standSlots[d][0], LOKI_ARCHER_STAND_RECTS[d]);
    }
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        blitFrame(walkSlots[d][f], LOKI_ARCHER_WALK_RECTS[d][f]);
      }
    }
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        blitFrame(attackSlots[d][f], LOKI_ARCHER_ATTACK_RECTS[d][f]);
      }
    }
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        blitFrame(airborneSlots[d][f], LOKI_ARCHER_AIRBORNE_RECTS[d][f], 10);
      }
    }

    atlasObj.portraitUrl = buildSpecialistPortrait(
      canvas,
      standSlots[0][0],
      'firewarrior',
      LOKI_ARCHER_CELL,
      true,
    );
    texture.needsUpdate = true;
  });

  return atlasObj;
}

// ============================================================================
// Authentic Populous 5-Direction Firewarrior Sprite Atlas
// ============================================================================

function createFirewarriorSpriteAtlas(
  team: SpecialistTeam,
): SpecialistSpriteAtlas {
  // Team 4 (Loki) uses the dedicated Forest Stalker Archer spritesheet
  if (team === 4) {
    return createLokiArcherSpriteAtlas();
  }

  const shell = createSpecialistAtlasShell();
  const {
    canvas,
    ctx,
    texture,
    atlasObj,
    standSlots,
    walkSlots,
    attackSlots,
    airborneSlots,
    getCellOrigin,
    isDisposed,
  } = shell;

  // Load shared base body sheet + all Firewarrior BMP exports in parallel
  const bodySheetUrl =
    team === 1 ? TEAM1_BODY_SHEET_URL : TEAM2_BODY_SHEET_URL;
  const bodyPalette = getBodyPaletteForTeam(team);
  const attackPalette = ATTACK_TRIBE_PALETTES[team];

  const uniqueUrls = new Set<string>([bodySheetUrl]);
  for (const u of FW_STAND_URLS) uniqueUrls.add(u);
  for (const dirArr of FW_WALK_URLS) for (const u of dirArr) uniqueUrls.add(u);
  for (const dirArr of FW_ATTACK_URLS) for (const u of dirArr) uniqueUrls.add(u);
  for (const dirArr of FW_AIRBORNE_URLS) for (const u of dirArr) uniqueUrls.add(u);

  const urlList = Array.from(uniqueUrls);
  Promise.all(urlList.map((u) => loadImageCached(u))).then((loadedImgs) => {
    if (isDisposed() || !ctx) return;
    const imgByUrl = new Map<string, HTMLImageElement>();
    for (let i = 0; i < urlList.length; i++) {
      const img = loadedImgs[i];
      if (img) imgByUrl.set(urlList[i], img);
    }

    const bodySheet = imgByUrl.get(bodySheetUrl);
    const scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = 48;
    scratchCanvas.height = 48;
    const scratchCtx = scratchCanvas.getContext('2d', {
      willReadFrequently: true,
    });
    if (!scratchCtx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    // 1. STAND (5 dirs x 1): Tribe Knight base body + Firewarrior horned helmet & flaming hands overlay
    for (let d = 0; d < 5; d++) {
      const [cellX, cellY] = getCellOrigin(standSlots[d][0]);
      const rect = BASE_STAND_RECTS[d];
      const [, , bw, bh] = rect;
      const bx = cellX + Math.floor((SPEC_CELL - bw) / 2);
      const by = cellY + SPEC_CELL - SPEC_BOTTOM_PAD - bh;
      if (bodySheet) {
        blitBaseBodySlice(
          ctx,
          scratchCanvas,
          scratchCtx,
          bodySheet,
          rect,
          bx,
          by,
          bodyPalette,
        );
      }
      const overlay = imgByUrl.get(FW_STAND_URLS[d]);
      if (overlay) {
        const ow = overlay.naturalWidth || overlay.width;
        const ox = cellX + Math.floor((SPEC_CELL - ow) / 2);
        const oy = by - 1;
        blitKeyedSprite(ctx, scratchCanvas, scratchCtx, overlay, ox, oy, null);
      }
    }

    // 2. WALK (5 dirs x 4): Tribe Knight walk cycle + swinging flaming fists & horned helmet overlay
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        const [cellX, cellY] = getCellOrigin(walkSlots[d][f]);
        const rect = BASE_WALK_RECTS[d][f];
        const [, , bw, bh] = rect;
        const bx = cellX + Math.floor((SPEC_CELL - bw) / 2);
        const by = cellY + SPEC_CELL - SPEC_BOTTOM_PAD - bh;
        if (bodySheet) {
          blitBaseBodySlice(
            ctx,
            scratchCanvas,
            scratchCtx,
            bodySheet,
            rect,
            bx,
            by,
            bodyPalette,
          );
        }
        const overlay = imgByUrl.get(FW_WALK_URLS[d][f]);
        if (overlay) {
          const ow = overlay.naturalWidth || overlay.width;
          const ox = cellX + Math.floor((SPEC_CELL - ow) / 2);
          const oy = by - 1;
          blitKeyedSprite(ctx, scratchCanvas, scratchCtx, overlay, ox, oy, null);
        }
      }
    }

    // 3. ATTACK / BLAST CAST (5 dirs x 4): Full-body Firewarrior Blast eruption recolored per tribe
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        const [cellX, cellY] = getCellOrigin(attackSlots[d][f]);
        const img = imgByUrl.get(FW_ATTACK_URLS[d][f]);
        if (!img) continue;
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const dx = cellX + Math.floor((SPEC_CELL - iw) / 2);
        const dy = cellY + SPEC_CELL - SPEC_BOTTOM_PAD - ih;
        blitKeyedSprite(
          ctx,
          scratchCanvas,
          scratchCtx,
          img,
          dx,
          dy,
          attackPalette,
        );
      }
    }

    // 4. AIRBORNE (5 dirs x 4): Tumbling base body + flailing Firewarrior flames & horned helmet overlay
    for (let d = 0; d < 5; d++) {
      for (let f = 0; f < 4; f++) {
        const [cellX, cellY] = getCellOrigin(airborneSlots[d][f]);
        const rect = BASE_AIRBORNE_RECTS[d][f];
        const [, , bw, bh] = rect;
        const bx = cellX + Math.floor((SPEC_CELL - bw) / 2);
        const by = cellY + SPEC_CELL - SPEC_BOTTOM_PAD - bh - 4;
        if (bodySheet) {
          blitBaseBodySlice(
            ctx,
            scratchCanvas,
            scratchCtx,
            bodySheet,
            rect,
            bx,
            by,
            bodyPalette,
          );
        }
        const overlay = imgByUrl.get(FW_AIRBORNE_URLS[d][f]);
        if (overlay) {
          const ow = overlay.naturalWidth || overlay.width;
          const ox = cellX + Math.floor((SPEC_CELL - ow) / 2);
          const oy = by - 1;
          blitKeyedSprite(ctx, scratchCanvas, scratchCtx, overlay, ox, oy, null);
        }
      }
    }

    // Generate crisp HUD portrait from the front-facing (South) Firewarrior stance
    atlasObj.portraitUrl = buildSpecialistPortrait(
      canvas,
      standSlots[0][0],
      'firewarrior',
    );
    texture.needsUpdate = true;
  });

  return atlasObj;
}

export function createSpecialistSpriteAtlas(
  kind: SpecialistKind,
  team: SpecialistTeam,
): SpecialistSpriteAtlas {
  if (kind === 'firewarrior') {
    return createFirewarriorSpriteAtlas(team);
  }
  return createWarriorSpriteAtlas(team);
}
