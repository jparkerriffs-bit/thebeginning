import * as THREE from 'three';

/**
 * Authentic 5-direction (mirrored to 8 directions) HD2X pixel-art sprite atlas for all 12 Generals.
 * Sources all 12 crisp HD2X General sprite sheets directly from the master 4x3 sheet
 * /assets/aistudio/all_12_generals_hd2x_master_fda8e92a.png (shared single image load)
 * and packs them into 128x128 NearestFilter CanvasTexture cells so every pose stays
 * bottom-aligned with zero stretching or foot sliding.
 */

export type GeneralSpriteVariant =
  | 'blue'
  | 'red'
  | 'black_wizard'
  | 'sunlight_wizard'
  | 'green_wizard'
  | 'solar_warlord'
  | 'jade_oracle'
  | 'iron_dreadlord'
  | 'glacier_sovereign'
  | 'arcane_sage'
  | 'thor'
  | 'azure_general'
  | 'void_sovereign';

export interface GeneralRosterEntry {
  variant: GeneralSpriteVariant;
  name: string;
  title: string;
  accentHex: string;
  portraitUrl: string;
}

export interface CommanderIdentityPalette {
  primary: number;
  bright: number;
  dark: number;
  ring: number;
  pulse: number;
  hover: number;
  modelTint: number;
  css: string;
}

/**
 * Team identity is now keyed by the chosen commander rather than the shared
 * legacy 1–8 building slots. Existing 3DS models/sprites are reused; only the
 * material tint, selection ring, glow, and minimap icon colors change.
 */
export const COMMANDER_PALETTES: Record<
  GeneralSpriteVariant,
  CommanderIdentityPalette
> = {
  blue: {
    primary: 0x3b82f6,
    bright: 0x9ed1ff,
    dark: 0x1d4ed8,
    ring: 0x2563eb,
    pulse: 0x60a5fa,
    hover: 0xbfdbfe,
    modelTint: 0x3b82f6,
    css: '#3b82f6',
  },
  black_wizard: {
    primary: 0x3b82f6,
    bright: 0x9ed1ff,
    dark: 0x1d4ed8,
    ring: 0x2563eb,
    pulse: 0x60a5fa,
    hover: 0xbfdbfe,
    modelTint: 0x3b82f6,
    css: '#3b82f6',
  },
  red: {
    primary: 0xef4444,
    bright: 0xff9a9a,
    dark: 0x991b1b,
    ring: 0xdc2626,
    pulse: 0xff6b6b,
    hover: 0xffb4b4,
    modelTint: 0xef4444,
    css: '#ef4444',
  },
  sunlight_wizard: {
    primary: 0xfacc15,
    bright: 0xfff59d,
    dark: 0xb45309,
    ring: 0xeab308,
    pulse: 0xffe85c,
    hover: 0xfff3a3,
    modelTint: 0xfacc15,
    css: '#facc15',
  },
  green_wizard: {
    primary: 0x22c55e,
    bright: 0x86efac,
    dark: 0x166534,
    ring: 0x16a34a,
    pulse: 0x4ade80,
    hover: 0xa7f3d0,
    modelTint: 0x22c55e,
    css: '#22c55e',
  },
  solar_warlord: {
    primary: 0xff9d2e,
    bright: 0xffd18a,
    dark: 0xb45309,
    ring: 0xf97316,
    pulse: 0xffb347,
    hover: 0xffd8a8,
    modelTint: 0xff9d2e,
    css: '#ff9d2e',
  },
  jade_oracle: {
    primary: 0x2dd4bf,
    bright: 0x99f6e4,
    dark: 0x0f766e,
    ring: 0x14b8a6,
    pulse: 0x5eead4,
    hover: 0xb3f5e8,
    modelTint: 0x2dd4bf,
    css: '#2dd4bf',
  },
  iron_dreadlord: {
    primary: 0x0a0a0a,
    bright: 0x9ca3af,
    dark: 0x000000,
    ring: 0x0a0a0a,
    pulse: 0x3f3f46,
    hover: 0x9ca3af,
    modelTint: 0x0a0a0a,
    css: '#0a0a0a',
  },
  glacier_sovereign: {
    primary: 0x93c5fd,
    bright: 0xdbeafe,
    dark: 0x2563eb,
    ring: 0x60a5fa,
    pulse: 0xbfdbfe,
    hover: 0xe0f2fe,
    modelTint: 0x93c5fd,
    css: '#93c5fd',
  },
  arcane_sage: {
    primary: 0x6b21a8,
    bright: 0xc084fc,
    dark: 0x3b0764,
    ring: 0x7e22ce,
    pulse: 0xa855f7,
    hover: 0xd8b4fe,
    modelTint: 0x6b21a8,
    css: '#6b21a8',
  },
  thor: {
    primary: 0x991b1b,
    bright: 0xfca5a5,
    dark: 0x450a0a,
    ring: 0xb91c1c,
    pulse: 0xef4444,
    hover: 0xfecaca,
    modelTint: 0x991b1b,
    css: '#991b1b',
  },
  azure_general: {
    primary: 0x0284c7,
    bright: 0x7dd3fc,
    dark: 0x075985,
    ring: 0x0369a1,
    pulse: 0x38bdf8,
    hover: 0xbae6fd,
    modelTint: 0x0284c7,
    css: '#0284c7',
  },
  void_sovereign: {
    primary: 0xc084fc,
    bright: 0xe9d5ff,
    dark: 0x7e22ce,
    ring: 0xa855f7,
    pulse: 0xd8b4fe,
    hover: 0xf3e8ff,
    modelTint: 0xc084fc,
    css: '#c084fc',
  },
};

export function getCommanderPalette(
  variant: GeneralSpriteVariant,
): CommanderIdentityPalette {
  return COMMANDER_PALETTES[variant] ?? COMMANDER_PALETTES.black_wizard;
}

export const GENERAL_ROSTER: readonly GeneralRosterEntry[] = [
  {
    variant: 'black_wizard',
    name: 'Water Shaman',
    title: 'Blue Shaman',
    accentHex: '#3b82f6',
    portraitUrl: '/assets/aistudio/gen_blue_shaman_hd2x_portrait.png',
  },
  {
    variant: 'red',
    name: 'Crimson Shaman',
    title: 'Pyre War-Caller',
    accentHex: '#ef4444',
    portraitUrl: '/assets/aistudio/gen_crimson_hd2x_portrait.png',
  },
  {
    variant: 'sunlight_wizard',
    name: 'Sunlight Wizard',
    title: 'Dawn Invoker',
    accentHex: '#facc15',
    portraitUrl: '/assets/aistudio/gen_yellow_shaman_hd2x_portrait.png',
  },
  {
    variant: 'green_wizard',
    name: 'Loki',
    title: 'God of Mischief',
    accentHex: '#22c55e',
    portraitUrl: '/assets/aistudio/gen_loki_hd2x_portrait.png',
  },
  {
    variant: 'solar_warlord',
    name: 'Solar Warlord',
    title: 'Sunfire Sovereign',
    accentHex: '#ff9d2e',
    portraitUrl: '/assets/aistudio/gen_solar_warlord_hd2x_portrait.png',
  },
  {
    variant: 'jade_oracle',
    name: 'Jade Oracle',
    title: 'Emerald Seer',
    accentHex: '#2dd4bf',
    portraitUrl: '/assets/aistudio/gen_jade_oracle_hd2x_portrait.png',
  },
  {
    variant: 'iron_dreadlord',
    name: 'Iron Dreadlord',
    title: 'Obsidian Citadel Lord',
    accentHex: '#0a0a0a',
    portraitUrl: '/assets/aistudio/gen_iron_dreadlord_hd2x_portrait.png',
  },
  {
    variant: 'glacier_sovereign',
    name: 'Jotunn God of Ice & Snow',
    title: 'Frostbound Titan',
    accentHex: '#93c5fd',
    portraitUrl: '/assets/aistudio/gen_jotunn_hd2x_portrait.png',
  },
  {
    variant: 'arcane_sage',
    name: 'Arcane Sage',
    title: 'Astral High Mage',
    accentHex: '#6b21a8',
    portraitUrl: '/assets/aistudio/gen_arcane_sage_hd2x_portrait.png',
  },
  {
    variant: 'thor',
    name: 'Thor',
    title: 'God of Thunder',
    accentHex: '#991b1b',
    portraitUrl: '/assets/aistudio/gen_thor_hd2x_portrait.png',
  },
  {
    variant: 'azure_general',
    name: 'Azure General',
    title: 'Stormbound Warden',
    accentHex: '#0284c7',
    portraitUrl: '/assets/aistudio/gen_azure_general_hd2x_portrait.png',
  },
  {
    variant: 'void_sovereign',
    name: 'Void Sovereign',
    title: 'Amethyst Archon',
    accentHex: '#a855f7',
    portraitUrl: '/assets/aistudio/gen_void_sovereign_hd2x_portrait.png',
  },
] as const;

const SELECTED_GENERAL_STORAGE_KEY = 'reincarnated_selected_general_v1';

export function getGeneralMeta(variant: GeneralSpriteVariant): GeneralRosterEntry {
  const canonical = variant === 'blue' ? 'black_wizard' : variant;
  return (
    GENERAL_ROSTER.find((entry) => entry.variant === canonical) ??
    GENERAL_ROSTER[0]
  );
}

export function getVisualTeamForGeneralVariant(
  variant: GeneralSpriteVariant,
): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 {
  switch (variant) {
    case 'red':
      return 2;
    case 'sunlight_wizard':
    case 'arcane_sage':
      return 3;
    case 'green_wizard':
      return 4;
    case 'solar_warlord':
      return 5;
    case 'jade_oracle':
      return 6;
    case 'iron_dreadlord':
    case 'void_sovereign':
      return 7;
    case 'glacier_sovereign':
    case 'azure_general':
      return 8;
    case 'thor':
    case 'black_wizard':
    case 'blue':
    default:
      return 1;
  }
}

export function loadSelectedGeneralVariant(): GeneralSpriteVariant {
  if (typeof window === 'undefined') return 'black_wizard';
  try {
    const raw = window.localStorage.getItem(SELECTED_GENERAL_STORAGE_KEY);
    if (raw && GENERAL_ROSTER.some((g) => g.variant === raw)) {
      return raw as GeneralSpriteVariant;
    }
  } catch {
    // ignore storage errors
  }
  return 'black_wizard';
}

export function saveSelectedGeneralVariant(variant: GeneralSpriteVariant): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SELECTED_GENERAL_STORAGE_KEY, variant);
  } catch {
    // ignore storage errors
  }
}

export type GeneralAnimState =
  | 'idle'
  | 'walk'
  | 'cast'
  | 'attack'
  | 'airborne'
  | 'reincarnate';

/** 0 = Front (South), 1 = Front-Right, 2 = Side-Right, 3 = Back-Right, 4 = Back (North) */
export type GeneralFacingDir = 0 | 1 | 2 | 3 | 4;

export interface GeneralFrameUrlSet {
  idle: string[][];
  walk: string[][];
  cast: string[][];
  attack: string[][];
  airborne: string[][];
  reincarnate: string[];
}

type SpriteRect = readonly [number, number, number, number];

export interface GeneralFrameRectSet {
  idle: readonly (readonly SpriteRect[])[];
  walk: readonly (readonly SpriteRect[])[];
  cast: readonly (readonly SpriteRect[])[];
  attack: readonly (readonly SpriteRect[])[];
  airborne: readonly (readonly SpriteRect[])[];
  reincarnate: readonly SpriteRect[];
}

const ATLAS_COLS = 16;
const ATLAS_ROWS = 16;
const HD2X_CELL_SIZE = 128;
const HD2X_BOTTOM_PAD = 4;

const SHARED_SPRITE_POSITIONS = new Float32Array([
  -0.5, -0.5, 0,
  0.5, -0.5, 0,
  0.5, 0.5, 0,
  -0.5, 0.5, 0,
]);

const SHARED_SPRITE_INDICES = [0, 1, 2, 0, 2, 3];

export const ALL_12_GENERALS_MASTER_SHEET_URL =
  '/assets/aistudio/all_12_generals_hd2x_master_fda8e92a.png';
const YELLOW_SHAMAN_SHEET_URL =
  '/assets/aistudio/yellow_shaman_hd2x_spritesheet.png';
const LOKI_SHEET_URL = '/assets/aistudio/loki_hd2x_spritesheet.png';

/** Base 1x layout (475x506) shared by 10 of the 12 HD2X sub-sheets (scaled 2x -> 950x1012). */
const BASE_SHAMAN_1X_RECTS: GeneralFrameRectSet = {
  idle: [
    [[1, 323, 19, 32], [21, 323, 20, 32], [168, 323, 20, 32], [189, 323, 20, 32]],
    [[280, 34, 18, 33], [280, 68, 18, 33], [280, 136, 18, 33], [253, 238, 18, 33]],
    [[0, 289, 14, 33], [15, 289, 14, 33], [45, 289, 14, 33], [299, 102, 14, 33]],
    [[340, 0, 18, 32], [340, 33, 18, 32], [340, 66, 18, 32], [340, 99, 18, 32]],
    [[0, 356, 21, 31], [22, 356, 21, 31], [107, 356, 19, 31], [127, 356, 19, 31]],
  ],
  walk: [
    [[105, 322, 20, 33], [126, 322, 20, 33], [44, 356, 20, 31], [207, 356, 19, 31], [210, 322, 19, 33], [147, 323, 20, 32]],
    [[343, 355, 16, 32], [360, 355, 16, 32], [325, 355, 17, 32], [95, 388, 18, 30], [340, 230, 16, 33], [132, 388, 16, 30]],
    [[65, 356, 20, 31], [387, 0, 16, 31], [340, 297, 14, 32], [387, 96, 14, 31], [227, 356, 19, 31], [340, 264, 15, 32], [340, 297, 14, 32], [387, 96, 14, 31]],
    [[114, 388, 17, 30], [149, 388, 16, 30], [166, 388, 16, 30], [183, 388, 16, 30], [306, 355, 18, 32], [387, 160, 16, 29], [387, 190, 16, 29], [183, 388, 16, 30]],
    [[230, 323, 19, 32], [250, 322, 19, 33], [247, 355, 19, 32], [270, 323, 19, 32], [290, 323, 19, 32], [267, 356, 19, 31]],
  ],
  cast: [
    [[1, 1, 37, 34], [42, 0, 35, 34], [1, 96, 39, 33], [2, 141, 35, 34], [72, 220, 30, 34], [76, 255, 35, 33]],
    [[82, 46, 35, 33], [121, 44, 35, 33], [77, 182, 30, 34], [127, 183, 35, 34], [112, 255, 32, 33], [145, 255, 30, 33]],
    [[159, 0, 18, 38], [160, 41, 14, 35], [159, 79, 18, 35], [159, 116, 17, 35], [196, 117, 13, 35], [109, 182, 17, 35]],
    [[179, 2, 28, 34], [178, 39, 28, 35], [120, 83, 34, 35], [80, 142, 31, 38], [165, 182, 29, 34], [176, 255, 28, 33]],
    [[82, 0, 36, 40], [121, 1, 36, 39], [40, 142, 37, 34], [103, 220, 30, 34], [101, 289, 35, 32], [201, 289, 31, 32]],
  ],
  attack: [
    [[0, 220, 35, 34], [162, 220, 26, 34], [227, 207, 24, 33], [0, 255, 39, 33], [60, 289, 40, 32], [233, 289, 27, 32]],
    [[359, 0, 27, 31], [134, 220, 27, 34], [40, 255, 35, 33], [261, 289, 26, 32], [288, 289, 24, 32], [0, 388, 26, 30]],
    [[359, 64, 25, 31], [359, 96, 25, 31], [227, 139, 25, 33], [359, 320, 21, 31], [216, 388, 26, 29], [243, 388, 22, 29]],
    [[253, 102, 21, 33], [340, 99, 18, 32], [86, 356, 20, 31], [27, 388, 24, 30], [52, 388, 23, 30], [76, 388, 18, 30]],
    [[316, 66, 23, 32], [205, 255, 26, 33], [233, 289, 27, 32], [288, 289, 24, 32], [27, 388, 24, 30], [52, 388, 23, 30]],
  ],
  airborne: [
    [[231, 448, 31, 22], [263, 448, 31, 22], [90, 472, 31, 20], [122, 472, 31, 20]],
    [[0, 419, 25, 28], [88, 419, 23, 27], [386, 419, 28, 24], [136, 448, 29, 23]],
    [[444, 161, 28, 22], [0, 448, 33, 23], [34, 448, 33, 23], [68, 448, 33, 23]],
    [[359, 448, 31, 22], [391, 448, 31, 22], [34, 472, 28, 21], [241, 472, 28, 19]],
    [[154, 472, 31, 20], [186, 472, 31, 20], [270, 472, 19, 19], [290, 472, 19, 19]],
  ],
  reincarnate: [
    [1, 48, 31, 33],
    [35, 48, 31, 33],
    [137, 289, 31, 32],
    [169, 289, 31, 32],
    [35, 48, 31, 33],
  ],
};

function buildMasterSubSheetRects(offsetX: number, offsetY: number): GeneralFrameRectSet {
  const mapRect = ([sx, sy, sw, sh]: SpriteRect): SpriteRect => [
    offsetX + sx * 2,
    offsetY + sy * 2,
    sw * 2,
    sh * 2,
  ];
  return {
    idle: BASE_SHAMAN_1X_RECTS.idle.map((d) => d.map(mapRect)),
    walk: BASE_SHAMAN_1X_RECTS.walk.map((d) => d.map(mapRect)),
    cast: BASE_SHAMAN_1X_RECTS.cast.map((d) => d.map(mapRect)),
    attack: BASE_SHAMAN_1X_RECTS.attack.map((d) => d.map(mapRect)),
    airborne: BASE_SHAMAN_1X_RECTS.airborne.map((d) => d.map(mapRect)),
    reincarnate: BASE_SHAMAN_1X_RECTS.reincarnate.map(mapRect),
  };
}

/** Master Cell (0,1): Sunlight Wizard HD2X (1162x1456 sequential sprite strip). */
const SUNLIGHT_HD2X_RECTS: GeneralFrameRectSet = {
  idle: [
    [[1221, 11, 48, 72], [1277, 11, 48, 72], [1333, 11, 48, 72], [1389, 11, 48, 72]],
    [[1445, 9, 36, 74], [1489, 9, 36, 74], [1533, 9, 36, 74], [1577, 9, 36, 74]],
    [[1621, 9, 28, 74], [1657, 9, 28, 74], [1695, 9, 26, 74], [1731, 9, 26, 74]],
    [[1765, 9, 40, 74], [1813, 9, 40, 74], [1861, 9, 40, 74], [1909, 9, 40, 74]],
    [[1957, 11, 48, 72], [2013, 11, 48, 72], [2069, 11, 48, 72], [2125, 11, 48, 72]],
  ],
  walk: [
    [[1221, 993, 48, 74], [1277, 995, 48, 72], [1333, 995, 48, 72], [1389, 997, 48, 70], [1445, 993, 48, 74], [1501, 995, 48, 72], [1557, 995, 48, 72], [1613, 997, 48, 70]],
    [[1669, 995, 36, 72], [1713, 995, 36, 72], [1757, 997, 38, 70], [1803, 999, 36, 68], [1847, 997, 36, 70], [1891, 997, 36, 70], [1935, 999, 38, 68], [1981, 997, 36, 70]],
    [[2025, 997, 40, 70], [2073, 995, 32, 72], [2113, 995, 28, 72], [2149, 997, 30, 70], [2187, 997, 42, 70], [2237, 997, 34, 70], [2279, 997, 28, 70], [2315, 999, 30, 68]],
    [[1221, 1079, 38, 70], [1267, 1081, 36, 68], [1311, 1079, 36, 70], [1355, 1079, 36, 70], [1399, 1077, 40, 72], [1447, 1079, 36, 70], [1491, 1081, 36, 68], [1535, 1083, 36, 66]],
    [[1579, 1075, 48, 74], [1635, 1081, 48, 68], [1691, 1077, 48, 72], [1747, 1075, 48, 74], [1803, 1075, 48, 74], [1859, 1081, 48, 68], [1915, 1077, 48, 72], [1971, 1075, 48, 74]],
  ],
  cast: [
    [[1277, 391, 54, 74], [1339, 389, 72, 76], [1419, 385, 70, 80], [1497, 377, 74, 88], [1579, 391, 72, 74], [1659, 391, 76, 74]],
    [[2305, 389, 46, 76], [1221, 483, 62, 76], [1291, 481, 58, 78], [1357, 473, 64, 86], [1429, 483, 62, 76], [1499, 483, 66, 76]],
    [[2057, 483, 32, 76], [2097, 483, 26, 76], [2131, 483, 30, 76], [2169, 477, 36, 82], [2213, 483, 34, 76], [2255, 483, 34, 76]],
    [[1461, 577, 48, 76], [1517, 577, 62, 76], [1587, 575, 58, 78], [1653, 567, 64, 86], [1725, 577, 62, 76], [1795, 577, 66, 76]],
    [[1221, 675, 54, 74], [1283, 673, 72, 76], [1363, 669, 70, 80], [1441, 661, 74, 88], [1523, 675, 72, 74], [1603, 675, 76, 74]],
  ],
  attack: [
    [[1221, 95, 48, 72], [1277, 99, 56, 68], [1341, 93, 80, 74], [1429, 95, 56, 72]],
    [[1493, 93, 38, 74], [1539, 97, 52, 70], [1599, 91, 72, 76], [1679, 93, 46, 74]],
    [[1733, 93, 28, 74], [1769, 97, 32, 70], [1809, 91, 56, 76], [1873, 93, 36, 74]],
    [[1917, 93, 40, 74], [1965, 97, 52, 70], [2025, 91, 72, 76], [2105, 93, 42, 74]],
    [[2155, 95, 48, 72], [2211, 99, 58, 68], [2277, 93, 80, 74], [1221, 175, 56, 72]],
  ],
  airborne: [
    [[1221, 261, 64, 50], [1293, 261, 64, 50], [1365, 261, 64, 50], [1437, 261, 64, 50]],
    [[1509, 263, 60, 48], [1577, 263, 60, 48], [1645, 263, 60, 48], [1713, 263, 60, 48]],
    [[1781, 259, 64, 52], [1853, 259, 64, 52], [1925, 259, 64, 52], [1997, 259, 64, 52]],
    [[2069, 255, 68, 56], [2145, 255, 68, 56], [2221, 255, 68, 56], [2297, 255, 68, 56]],
    [[1221, 319, 64, 50], [1293, 319, 64, 50], [1365, 319, 64, 50], [1437, 319, 64, 50]],
  ],
  reincarnate: [
    [1911, 391, 64, 74],
    [1983, 391, 64, 74],
    [2055, 391, 64, 74],
    [1983, 391, 64, 74],
    [1911, 391, 64, 74],
  ],
};

/**
 * Sunlight Wizard HD2X sheet (1180x1474), same frame order as the master sheet's
 * cell (0,1) but re-rendered on its own, so the boxes are measured per frame.
 */
/**
 * Yellow Shaman HD2X sheet (1180x1474) used by Team 3. Same frame order as the
 * master sheet's cell (0,1), measured per frame on this sheet.
 */
const YELLOW_SHAMAN_RECTS: GeneralFrameRectSet = {
  idle: [
    [[10, 12, 46, 70], [66, 12, 46, 70], [122, 12, 46, 70], [178, 12, 46, 70]],
    [[234, 10, 34, 72], [278, 10, 34, 72], [322, 10, 34, 72], [366, 10, 34, 72]],
    [[410, 10, 26, 72], [446, 10, 26, 72], [484, 10, 24, 72], [520, 10, 24, 72]],
    [[554, 10, 38, 72], [602, 10, 38, 72], [650, 10, 38, 72], [698, 10, 38, 72]],
    [[746, 12, 46, 70], [802, 12, 46, 70], [858, 12, 46, 70], [914, 12, 46, 70]],
  ],
  walk: [
    [[10, 994, 46, 72], [66, 996, 46, 70], [122, 996, 46, 70], [178, 998, 46, 68], [234, 994, 46, 72], [290, 996, 46, 70], [346, 996, 46, 70], [402, 998, 46, 68]],
    [[458, 996, 34, 70], [502, 996, 34, 70], [546, 998, 36, 68], [592, 1000, 34, 66], [636, 998, 34, 68], [680, 998, 34, 68], [724, 1000, 36, 66], [770, 998, 34, 68]],
    [[814, 998, 38, 68], [862, 996, 30, 70], [902, 996, 26, 70], [938, 998, 28, 68], [976, 998, 40, 68], [1026, 998, 32, 68], [1068, 998, 26, 68], [1104, 1000, 28, 66]],
    [[10, 1080, 36, 68], [56, 1082, 34, 66], [100, 1080, 34, 68], [144, 1080, 34, 68], [188, 1078, 38, 70], [236, 1080, 34, 68], [280, 1082, 34, 66], [324, 1084, 34, 64]],
    [[368, 1076, 46, 72], [424, 1082, 46, 66], [480, 1078, 46, 70], [536, 1076, 46, 72], [592, 1076, 46, 72], [648, 1082, 46, 66], [704, 1078, 46, 70], [760, 1076, 46, 72]],
  ],
  cast: [
    [[66, 392, 52, 72], [128, 390, 70, 74], [208, 386, 68, 78], [286, 378, 72, 86], [368, 392, 70, 72], [448, 392, 74, 72]],
    [[1094, 390, 44, 74], [10, 484, 60, 74], [80, 482, 56, 76], [146, 474, 62, 84], [218, 484, 60, 74], [288, 484, 64, 74]],
    [[846, 484, 30, 74], [886, 484, 24, 74], [920, 484, 28, 74], [958, 478, 34, 80], [1002, 484, 32, 74], [1044, 484, 32, 74]],
    [[250, 578, 46, 74], [306, 578, 60, 74], [376, 576, 56, 76], [442, 568, 62, 84], [514, 578, 60, 74], [584, 578, 64, 74]],
    [[10, 676, 52, 72], [72, 674, 70, 74], [152, 670, 68, 78], [230, 662, 72, 86], [312, 676, 70, 72], [392, 676, 74, 72]],
  ],
  attack: [
    [[10, 96, 46, 70], [66, 100, 54, 66], [130, 94, 78, 72], [218, 96, 54, 70]],
    [[282, 94, 36, 72], [328, 98, 50, 68], [388, 92, 70, 74], [468, 94, 44, 72]],
    [[522, 94, 26, 72], [558, 98, 30, 68], [598, 92, 54, 74], [662, 94, 34, 72]],
    [[706, 94, 38, 72], [754, 98, 50, 68], [814, 92, 70, 74], [894, 94, 40, 72]],
    [[944, 96, 46, 70], [1000, 100, 56, 66], [1066, 94, 78, 72], [10, 176, 54, 70]],
  ],
  airborne: [
    [[10, 262, 62, 48], [82, 262, 62, 48], [154, 262, 62, 48], [226, 262, 62, 48]],
    [[298, 264, 58, 46], [366, 264, 58, 46], [434, 264, 58, 46], [502, 264, 58, 46]],
    [[570, 260, 62, 50], [642, 260, 62, 50], [714, 260, 62, 50], [786, 260, 62, 50]],
    [[858, 256, 66, 54], [934, 256, 66, 54], [1010, 256, 66, 54], [1086, 256, 66, 54]],
    [[10, 320, 62, 48], [82, 320, 62, 48], [154, 320, 62, 48], [226, 320, 62, 48]],
  ],
  reincarnate: [
    [700, 392, 62, 72],
    [772, 392, 62, 72],
    [844, 392, 62, 72],
    [772, 392, 62, 72],
    [700, 392, 62, 72],
  ],
};

/** Master Cell (0,2): Crimson Shaman HD2X (1152x1350 sequential sprite strip). */
const CRIMSON_HD2X_RECTS: GeneralFrameRectSet = {
  idle: [
    [[2438, 64, 56, 62], [2502, 64, 56, 62], [2566, 64, 56, 62], [2630, 64, 56, 62]],
    [[2694, 62, 36, 64], [2738, 62, 36, 64], [2782, 62, 36, 64], [2826, 62, 36, 64]],
    [[2870, 62, 24, 64], [2902, 62, 24, 64], [2938, 62, 22, 64], [2970, 62, 22, 64]],
    [[3000, 62, 38, 64], [3046, 62, 38, 64], [3092, 62, 38, 64], [3138, 62, 38, 64]],
    [[3184, 64, 56, 62], [3248, 64, 56, 62], [3312, 64, 56, 62], [3376, 64, 56, 62]],
  ],
  walk: [
    [[2438, 996, 56, 64], [2502, 998, 56, 62], [2566, 998, 56, 62], [2630, 1000, 56, 60], [2694, 996, 56, 64], [2758, 998, 56, 62], [2822, 998, 56, 62], [2886, 1000, 56, 60]],
    [[2950, 998, 34, 62], [2992, 998, 34, 62], [3034, 1000, 36, 60], [3078, 1002, 34, 58], [3120, 1000, 36, 60], [3164, 1000, 34, 60], [3206, 1002, 36, 58], [3250, 1000, 34, 60]],
    [[3292, 1000, 40, 60], [3340, 998, 32, 62], [3380, 998, 26, 62], [3414, 1000, 30, 60], [3452, 1000, 42, 60], [3502, 1000, 34, 60], [3544, 1000, 26, 60], [2438, 1074, 28, 58]],
    [[2474, 1072, 36, 60], [2518, 1074, 34, 58], [2560, 1072, 34, 60], [2602, 1072, 34, 60], [2644, 1070, 38, 62], [2690, 1072, 34, 60], [2732, 1074, 34, 58], [2774, 1076, 34, 56]],
    [[2816, 1068, 56, 64], [2880, 1074, 56, 58], [2944, 1070, 56, 62], [3008, 1068, 56, 64], [3072, 1068, 56, 64], [3136, 1074, 56, 58], [3200, 1070, 56, 62], [3264, 1068, 56, 64]],
  ],
  cast: [
    [[2502, 394, 58, 64], [2568, 392, 70, 66], [2646, 384, 70, 70], [2726, 380, 74, 78], [2808, 388, 72, 70], [2888, 388, 76, 70]],
    [[2438, 478, 46, 66], [2492, 478, 62, 66], [2564, 470, 58, 68], [2632, 468, 64, 76], [2704, 478, 62, 66], [2774, 478, 66, 66]],
    [[3326, 478, 28, 66], [3362, 478, 26, 66], [3396, 478, 30, 66], [3434, 472, 32, 72], [3474, 478, 30, 66], [3512, 478, 30, 66]],
    [[2702, 566, 46, 66], [2756, 566, 62, 66], [2826, 564, 58, 68], [2892, 556, 64, 76], [2964, 566, 62, 66], [3034, 566, 66, 66]],
    [[2502, 658, 58, 64], [2568, 656, 72, 66], [2648, 652, 70, 70], [2726, 644, 74, 78], [2808, 652, 72, 70], [2890, 648, 82, 70]],
  ],
  attack: [
    [[2438, 138, 56, 62], [2502, 142, 62, 58], [2572, 136, 80, 64], [2660, 138, 60, 62]],
    [[2728, 136, 38, 64], [2774, 140, 52, 60], [2834, 134, 72, 66], [2914, 136, 46, 64]],
    [[2968, 136, 24, 64], [3000, 140, 32, 60], [3040, 134, 56, 66], [3104, 136, 36, 64]],
    [[3148, 136, 38, 64], [3194, 140, 50, 60], [3252, 134, 72, 66], [3332, 136, 42, 64]],
    [[3382, 138, 56, 62], [3446, 142, 54, 58], [3508, 136, 82, 64], [2438, 208, 60, 62]],
  ],
  airborne: [
    [[2438, 284, 64, 40], [2510, 284, 64, 40], [2582, 284, 64, 40], [2654, 284, 64, 40]],
    [[2726, 282, 60, 42], [2794, 282, 60, 42], [2862, 282, 60, 42], [2930, 282, 60, 42]],
    [[2998, 280, 64, 44], [3070, 280, 64, 44], [3142, 280, 64, 44], [3214, 280, 64, 44]],
    [[3286, 278, 68, 46], [3362, 278, 68, 46], [3438, 278, 68, 46], [3514, 278, 68, 46]],
    [[2438, 332, 64, 40], [2510, 332, 64, 40], [2582, 332, 64, 40], [2654, 332, 64, 40]],
  ],
  reincarnate: [
    [3144, 394, 64, 64],
    [3216, 394, 64, 64],
    [3288, 394, 64, 64],
    [3216, 394, 64, 64],
    [3144, 394, 64, 64],
  ],
};

/** Exact HD2X frame rectangles for all 12 Generals inside the single 4x3 master sheet. */
const MASTER_RECTS_BY_VARIANT: Record<GeneralSpriteVariant, GeneralFrameRectSet> = {
  // Row 0
  black_wizard: buildMasterSubSheetRects(115, 231),
  blue: buildMasterSubSheetRects(115, 231),
  sunlight_wizard: SUNLIGHT_HD2X_RECTS,
  red: CRIMSON_HD2X_RECTS,
  arcane_sage: buildMasterSubSheetRects(3751, 231),
  // Row 1
  glacier_sovereign: buildMasterSubSheetRects(115, 1737),
  green_wizard: buildMasterSubSheetRects(1327, 1737),
  thor: buildMasterSubSheetRects(2539, 1737),
  azure_general: buildMasterSubSheetRects(3751, 1737),
  // Row 2
  solar_warlord: buildMasterSubSheetRects(115, 3243),
  jade_oracle: buildMasterSubSheetRects(1327, 3243),
  iron_dreadlord: buildMasterSubSheetRects(2539, 3243),
  void_sovereign: buildMasterSubSheetRects(3751, 3243),
};

/** Variants that ship a dedicated sheet instead of living in the 4x3 master sheet. */
const SHEET_URL_BY_VARIANT: Partial<Record<GeneralSpriteVariant, string>> = {
  sunlight_wizard: YELLOW_SHAMAN_SHEET_URL,
  green_wizard: LOKI_SHEET_URL,
};

const RECTS_BY_VARIANT: Record<GeneralSpriteVariant, GeneralFrameRectSet> = {
  ...MASTER_RECTS_BY_VARIANT,
  sunlight_wizard: YELLOW_SHAMAN_RECTS,
  // Standalone 950x1012 sheet: same base layout as the master cells, no offset.
  green_wizard: buildMasterSubSheetRects(0, 0),
};

interface GeneralSheetEntry {
  img: HTMLImageElement;
  loaded: boolean;
  waiters: Array<(img: HTMLImageElement) => void>;
}

const generalSheetCache = new Map<string, GeneralSheetEntry>();

function loadGeneralSheet(
  url: string,
  onReady: (img: HTMLImageElement) => void,
): void {
  let entry = generalSheetCache.get(url);
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    entry = { img, loaded: false, waiters: [] };
    generalSheetCache.set(url, entry);
    img.onload = () => {
      const loadedEntry = generalSheetCache.get(url);
      if (!loadedEntry) return;
      loadedEntry.loaded = true;
      const waiters = loadedEntry.waiters.splice(0, loadedEntry.waiters.length);
      for (const cb of waiters) cb(img);
    };
    img.src = url;
  }
  if (entry.loaded) {
    onReady(entry.img);
    return;
  }
  entry.waiters.push(onReady);
}

function getSheetUrlForVariant(variant: GeneralSpriteVariant): string {
  return SHEET_URL_BY_VARIANT[variant] ?? ALL_12_GENERALS_MASTER_SHEET_URL;
}

export type GeneralAnimSource =
  | { kind: 'sheet'; sheetUrl: string; rects: GeneralFrameRectSet }
  | { kind: 'urls'; urls: GeneralFrameUrlSet };

/** Frame data needed to draw a general's sprite animation outside WebGL (HUD portrait). */
export function getGeneralAnimSource(
  variant: GeneralSpriteVariant,
): GeneralAnimSource {
  return {
    kind: 'sheet',
    sheetUrl: getSheetUrlForVariant(variant),
    rects: RECTS_BY_VARIANT[variant] ?? RECTS_BY_VARIANT.black_wizard,
  };
}

export interface GeneralSpriteFrameCache {
  lastSlot: number;
  lastFlip: boolean;
}

export interface GeneralSpriteAtlas {
  texture: THREE.CanvasTexture;
  portraitUrl: string;
  spriteScale: number;
  spriteCenterY: number;
  applyFrame: (
    state: GeneralAnimState,
    dir: GeneralFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => void;
  createSpriteGeometry: () => THREE.BufferGeometry;
  applyFrameToGeometry: (
    geo: THREE.BufferGeometry,
    cache: GeneralSpriteFrameCache,
    state: GeneralAnimState,
    dir: GeneralFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => void;
  getFrameCount: (state: GeneralAnimState, dir: GeneralFacingDir) => number;
  dispose: () => void;
}

export function createGeneralSpriteAtlas(
  variant: GeneralSpriteVariant = 'blue',
  uvMode: 'texture' | 'geometry' = 'texture',
): GeneralSpriteAtlas {
  const cellSize = HD2X_CELL_SIZE;
  const bottomPad = HD2X_BOTTOM_PAD;

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * cellSize;
  canvas.height = ATLAS_ROWS * cellSize;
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

  const rects = RECTS_BY_VARIANT[variant] ?? RECTS_BY_VARIANT.black_wizard;
  const rectToSlot = new Map<string, { slot: number; rect: SpriteRect }>();
  const registerRect = (rect: SpriteRect): number => {
    const key = `${rect[0]},${rect[1]},${rect[2]},${rect[3]}`;
    const existing = rectToSlot.get(key);
    if (existing !== undefined) return existing.slot;
    const slot = rectToSlot.size;
    rectToSlot.set(key, { slot, rect });
    return slot;
  };

  const idleSlots = rects.idle.map((d) => d.map(registerRect));
  const walkSlots = rects.walk.map((d) => d.map(registerRect));
  const castSlots = rects.cast.map((d) => d.map(registerRect));
  const attackSlots = rects.attack.map((d) => d.map(registerRect));
  const airborneSlots = rects.airborne.map((d) => d.map(registerRect));
  const reincarnateSlots = rects.reincarnate.map(registerRect);
  const portraitUrl = getGeneralMeta(variant).portraitUrl;

  loadGeneralSheet(getSheetUrlForVariant(variant), (sheetImg) => {
    if (disposed || !ctx) return;
    for (const { slot, rect } of rectToSlot.values()) {
      const [sx, sy, sw, sh] = rect;
      const col = slot % ATLAS_COLS;
      const row = Math.floor(slot / ATLAS_COLS);
      const cellX = col * cellSize;
      const cellY = row * cellSize;
      ctx.clearRect(cellX, cellY, cellSize, cellSize);
      const drawW = Math.min(cellSize, sw);
      const drawH = Math.min(cellSize - bottomPad, sh);
      const dx = cellX + Math.floor((cellSize - drawW) / 2);
      const dy = cellY + cellSize - bottomPad - drawH;
      ctx.drawImage(sheetImg, sx, sy, sw, sh, dx, dy, drawW, drawH);
    }
    scheduleTextureUpdate();
  });

  const getSlotList = (
    state: GeneralAnimState,
    dir: GeneralFacingDir,
  ): number[] => {
    switch (state) {
      case 'idle':
        return idleSlots[dir];
      case 'walk':
        return walkSlots[dir];
      case 'cast':
        return castSlots[dir];
      case 'attack':
        return attackSlots[dir];
      case 'airborne':
        return airborneSlots[dir];
      case 'reincarnate':
        return reincarnateSlots;
    }
  };

  const sourceFacesLeft = false;
  let lastSlot = -1;
  let lastFlip = false;

  const applyFrame = (
    state: GeneralAnimState,
    dir: GeneralFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => {
    const list = getSlotList(state, dir);
    const safeIdx = ((frameIndex % list.length) + list.length) % list.length;
    const slot = list[safeIdx];
    const shouldFlip =
      state !== 'reincarnate' &&
      dir > 0 &&
      dir < 4 &&
      (sourceFacesLeft ? !flipX : flipX);
    if (slot === lastSlot && shouldFlip === lastFlip) return;
    lastSlot = slot;
    lastFlip = shouldFlip;

    const col = slot % ATLAS_COLS;
    const row = Math.floor(slot / ATLAS_COLS);
    const vOffset = 1 - (row + 1) / ATLAS_ROWS;

    if (shouldFlip) {
      texture.repeat.set(-1 / ATLAS_COLS, 1 / ATLAS_ROWS);
      texture.offset.set((col + 1) / ATLAS_COLS, vOffset);
    } else {
      texture.repeat.set(1 / ATLAS_COLS, 1 / ATLAS_ROWS);
      texture.offset.set(col / ATLAS_COLS, vOffset);
    }
  };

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
    cache: GeneralSpriteFrameCache,
    state: GeneralAnimState,
    dir: GeneralFacingDir,
    frameIndex: number,
    flipX: boolean,
  ) => {
    const list = getSlotList(state, dir);
    const safeIdx = ((frameIndex % list.length) + list.length) % list.length;
    const slot = list[safeIdx];
    const shouldFlip =
      state !== 'reincarnate' &&
      dir > 0 &&
      dir < 4 &&
      (sourceFacesLeft ? !flipX : flipX);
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

  if (uvMode === 'texture') {
    applyFrame('idle', 0, 0, false);
  }

  return {
    texture,
    portraitUrl,
    // A ~62px-tall HD2X shaman occupies half of the 128px cell, so 4.8 scale = ~2.4 world units tall
    spriteScale: 4.8,
    spriteCenterY: bottomPad / cellSize,
    applyFrame,
    createSpriteGeometry,
    applyFrameToGeometry,
    getFrameCount: (state, dir) => getSlotList(state, dir).length,
    dispose: () => {
      disposed = true;
      texture.dispose();
    },
  };
}
