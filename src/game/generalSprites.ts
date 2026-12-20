import * as THREE from 'three';

/**
 * Authentic 5-direction (mirrored to 8 directions) pixel-art sprite atlas for Generals.
 * Packs the user's uploaded Blue (Player) and Red (Rival) Shaman frames from
 * /assets/aistudio/ into crisp 1024x1024 (16x16 grid of 64x64 cells) NearestFilter
 * CanvasTextures so every pose stays bottom-aligned with zero stretching or foot sliding.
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
  | 'glacier_sovereign';

export interface GeneralRosterEntry {
  variant: GeneralSpriteVariant;
  name: string;
  title: string;
  accentHex: string;
  portraitUrl: string;
}

export const GENERAL_ROSTER: readonly GeneralRosterEntry[] = [
  {
    variant: 'black_wizard',
    name: 'Black Wizard',
    title: 'Shadow Arcanist',
    accentHex: '#3b82f6',
    portraitUrl: '/assets/aistudio/blue_shaman_team1_portrait.png',
  },
  {
    variant: 'red',
    name: 'Crimson Shaman',
    title: 'Pyre War-Caller',
    accentHex: '#f05a5a',
    portraitUrl: '/assets/aistudio/red_wizard_portrait.png',
  },
  {
    variant: 'sunlight_wizard',
    name: 'Sunlight Wizard',
    title: 'Dawn Invoker',
    accentHex: '#f6c959',
    portraitUrl: '/assets/aistudio/sunlight_wizard_portrait.png',
  },
  {
    variant: 'green_wizard',
    name: 'Green Wizard',
    title: 'Verdant Mystic',
    accentHex: '#52d681',
    portraitUrl: '/assets/aistudio/green_wizard_portrait.png?v=2',
  },
  {
    variant: 'solar_warlord',
    name: 'Solar Warlord',
    title: 'Sunfire Sovereign',
    accentHex: '#ffad33',
    portraitUrl: '/assets/aistudio/solar_warlord_portrait.png?v=2',
  },
  {
    variant: 'jade_oracle',
    name: 'Jade Oracle',
    title: 'Emerald Seer',
    accentHex: '#3ce0a0',
    portraitUrl: '/assets/aistudio/jade_oracle_portrait.png?v=2',
  },
  {
    variant: 'iron_dreadlord',
    name: 'Iron Dreadlord',
    title: 'Crimson Citadel Lord',
    accentHex: '#e04f7a',
    portraitUrl: '/assets/aistudio/iron_dreadlord_portrait.png?v=2',
  },
  {
    variant: 'glacier_sovereign',
    name: 'Jotunn God of Ice & Snow',
    title: 'Frostbound Titan',
    accentHex: '#64d2ff',
    portraitUrl: '/assets/aistudio/jotunn_portrait.png',
  },
] as const;

const SELECTED_GENERAL_STORAGE_KEY = 'reincarnated_selected_general_v1';

export function getGeneralMeta(variant: GeneralSpriteVariant): GeneralRosterEntry {
  return (
    GENERAL_ROSTER.find((entry) => entry.variant === variant) ??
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
      return 3;
    case 'green_wizard':
      return 4;
    case 'solar_warlord':
      return 5;
    case 'jade_oracle':
      return 6;
    case 'iron_dreadlord':
      return 7;
    case 'glacier_sovereign':
      return 8;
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

const CELL_SIZE = 64;
const ATLAS_COLS = 16;
const ATLAS_ROWS = 16;
const BOTTOM_PAD = 2;

const SHARED_SPRITE_POSITIONS = new Float32Array([
  -0.5, -0.5, 0,
  0.5, -0.5, 0,
  0.5, 0.5, 0,
  -0.5, 0.5, 0,
]);

const SHARED_SPRITE_INDICES = [0, 1, 2, 0, 2, 3];

const BLUE_GENERAL_FRAME_URLS: GeneralFrameUrlSet = {
  idle: [
    [
      '/assets/aistudio/6879_fc2094dc.png',
      '/assets/aistudio/6880_62942d3b.png',
      '/assets/aistudio/6881_fa8f58b3.png',
      '/assets/aistudio/6882_aea94a2a.png',
    ],
    [
      '/assets/aistudio/6883_af744739.png',
      '/assets/aistudio/6884_19b8a5f5.png',
      '/assets/aistudio/6885_26e99e1c.png',
      '/assets/aistudio/6886_497e665f.png',
    ],
    [
      '/assets/aistudio/6887_6f54430a.png',
      '/assets/aistudio/6888_5d174186.png',
      '/assets/aistudio/6889_d3323e99.png',
      '/assets/aistudio/6890_deaf6d86.png',
    ],
    [
      '/assets/aistudio/6891_99af7ca4.png',
      '/assets/aistudio/6892_236decde.png',
      '/assets/aistudio/6893_36ad8936.png',
      '/assets/aistudio/6894_3d8dfd42.png',
    ],
    [
      '/assets/aistudio/6895_110e328e.png',
      '/assets/aistudio/6896_5aa6c4b8.png',
      '/assets/aistudio/6897_2f96a324.png',
      '/assets/aistudio/6898_9256ecac.png',
    ],
  ],
  walk: [
    [
      '/assets/aistudio/7578_82548fda.png',
      '/assets/aistudio/7579_6a7b5899.png',
      '/assets/aistudio/7580_cd2c8fb6.png',
      '/assets/aistudio/7581_f1cb03ac.png',
      '/assets/aistudio/7582_c6517dc1.png',
      '/assets/aistudio/7583_1a97c0b5.png',
      '/assets/aistudio/7584_6c0d5f17.png',
      '/assets/aistudio/7585_cbda906f.png',
    ],
    [
      '/assets/aistudio/7586_3d413649.png',
      '/assets/aistudio/7587_4f5caf4d.png',
      '/assets/aistudio/7588_03419523.png',
      '/assets/aistudio/7589_8db55814.png',
      '/assets/aistudio/7590_b4626fde.png',
      '/assets/aistudio/7591_13ec55c6.png',
      '/assets/aistudio/7592_43bfb00c.png',
      '/assets/aistudio/7593_2aa34924.png',
    ],
    [
      '/assets/aistudio/7594_ffbd9c67.png',
      '/assets/aistudio/7595_235df855.png',
      '/assets/aistudio/7596_2ce3a8b5.png',
      '/assets/aistudio/7597_61ce741c.png',
      '/assets/aistudio/7598_7101c814.png',
      '/assets/aistudio/7599_839ea5ab.png',
      '/assets/aistudio/7600_81ed9280.png',
      '/assets/aistudio/7601_3cf77782.png',
    ],
    [
      '/assets/aistudio/7602_d7b31446.png',
      '/assets/aistudio/7603_a04c1a49.png',
      '/assets/aistudio/7604_ae6d266a.png',
      '/assets/aistudio/7605_c4d0af81.png',
      '/assets/aistudio/7606_52233b3b.png',
      '/assets/aistudio/7607_e8699357.png',
      '/assets/aistudio/7608_bd5335cb.png',
      '/assets/aistudio/7609_b030a878.png',
    ],
    [
      '/assets/aistudio/7610_67df40cd.png',
      '/assets/aistudio/7611_416ef205.png',
      '/assets/aistudio/7612_997990b0.png',
      '/assets/aistudio/7613_bf478b7b.png',
      '/assets/aistudio/7614_f96f09ba.png',
      '/assets/aistudio/7615_63ece36d.png',
      '/assets/aistudio/7616_dedea1e4.png',
      '/assets/aistudio/7617_2b02158d.png',
    ],
  ],
  cast: [
    [
      '/assets/aistudio/7120_d70333ef.png',
      '/assets/aistudio/7121_70cab724.png',
      '/assets/aistudio/7122_981ac3aa.png',
      '/assets/aistudio/7123_e06ccd04.png',
      '/assets/aistudio/7124_896e20fa.png',
      '/assets/aistudio/7125_b8092f20.png',
      '/assets/aistudio/7126_02a8366c.png',
    ],
    [
      '/assets/aistudio/7134_abf44652.png',
      '/assets/aistudio/7135_6daa689c.png',
      '/assets/aistudio/7136_7b3fec13.png',
      '/assets/aistudio/7137_dbae9215.png',
      '/assets/aistudio/7138_da8625bb.png',
      '/assets/aistudio/7139_fff0c6ed.png',
      '/assets/aistudio/7140_cfee1188.png',
    ],
    [
      '/assets/aistudio/7148_ed3cdd3a.png',
      '/assets/aistudio/7149_7d7d0240.png',
      '/assets/aistudio/7150_a97e31d3.png',
      '/assets/aistudio/7151_7c47183c.png',
      '/assets/aistudio/7152_a6cad53e.png',
      '/assets/aistudio/7153_e9f796e5.png',
      '/assets/aistudio/7154_6f881f83.png',
    ],
    [
      '/assets/aistudio/7162_4ccd8fb1.png',
      '/assets/aistudio/7163_4ef81e49.png',
      '/assets/aistudio/7164_76063cb7.png',
      '/assets/aistudio/7165_2956f8bd.png',
      '/assets/aistudio/7166_5e4d055d.png',
      '/assets/aistudio/7167_563c4ba2.png',
      '/assets/aistudio/7168_56bbcabe.png',
    ],
    [
      '/assets/aistudio/7176_76c5b9fb.png',
      '/assets/aistudio/7177_de126fb6.png',
      '/assets/aistudio/7178_09a9c2f1.png',
      '/assets/aistudio/7179_281f756c.png',
      '/assets/aistudio/7180_c6707a1c.png',
      '/assets/aistudio/7181_7c3806fd.png',
      '/assets/aistudio/7182_57d43499.png',
    ],
  ],
  attack: [
    [
      '/assets/aistudio/6959_703875ff.png',
      '/assets/aistudio/6960_8da02507.png',
      '/assets/aistudio/6961_36f791bf.png',
      '/assets/aistudio/6962_5e59ba09.png',
    ],
    [
      '/assets/aistudio/6963_ca58f42e.png',
      '/assets/aistudio/6964_950f9b21.png',
      '/assets/aistudio/6965_f1b579b7.png',
      '/assets/aistudio/6966_07132133.png',
    ],
    [
      '/assets/aistudio/6967_6f54430a.png',
      '/assets/aistudio/6968_99252b62.png',
      '/assets/aistudio/6969_86a265e1.png',
      '/assets/aistudio/6970_9443c2ba.png',
    ],
    [
      '/assets/aistudio/6971_7ac33f0d.png',
      '/assets/aistudio/6972_19128880.png',
      '/assets/aistudio/6973_e908b3f8.png',
      '/assets/aistudio/6974_870b0920.png',
    ],
    [
      '/assets/aistudio/6975_561eabea.png',
      '/assets/aistudio/6976_f1b11c43.png',
      '/assets/aistudio/6977_14ecd535.png',
      '/assets/aistudio/6978_d68940fd.png',
    ],
  ],
  airborne: [
    [
      '/assets/aistudio/7798_00913139.png',
      '/assets/aistudio/7799_c914548c.png',
      '/assets/aistudio/7800_f55a5e94.png',
      '/assets/aistudio/7801_5e2e479f.png',
      '/assets/aistudio/7802_e2079f5f.png',
      '/assets/aistudio/7803_df533b75.png',
    ],
    [
      '/assets/aistudio/7804_3840b417.png',
      '/assets/aistudio/7805_892bd052.png',
      '/assets/aistudio/7806_6419b8a2.png',
      '/assets/aistudio/7807_ffef82fa.png',
      '/assets/aistudio/7808_2c2ba051.png',
      '/assets/aistudio/7809_5fa99b4d.png',
    ],
    [
      '/assets/aistudio/7810_746b0d21.png',
      '/assets/aistudio/7811_f35c2a35.png',
      '/assets/aistudio/7812_68587fb4.png',
      '/assets/aistudio/7813_ee101fe7.png',
      '/assets/aistudio/7814_cf71736c.png',
      '/assets/aistudio/7815_b9bce7d2.png',
    ],
    [
      '/assets/aistudio/7816_09efef9a.png',
      '/assets/aistudio/7817_89489619.png',
      '/assets/aistudio/7818_3b1747ff.png',
      '/assets/aistudio/7819_12fd4a05.png',
      '/assets/aistudio/7820_c4713193.png',
      '/assets/aistudio/7821_b4168dc5.png',
    ],
    [
      '/assets/aistudio/7822_561eabea.png',
      '/assets/aistudio/7823_f3eb079f.png',
      '/assets/aistudio/7824_caa95232.png',
      '/assets/aistudio/7825_0e6d06a0.png',
      '/assets/aistudio/7826_95c67d7d.png',
      '/assets/aistudio/7827_e8b78b5a.png',
    ],
  ],
  reincarnate: [
    '/assets/aistudio/7128_62003c25.png',
    '/assets/aistudio/7127_9c7b8006.png',
    '/assets/aistudio/7129_b37f00b6.png',
  ],
};

const RED_GENERAL_FRAME_URLS: GeneralFrameUrlSet = {
  idle: [
    [
      '/assets/aistudio/6899_efef90b7.png',
      '/assets/aistudio/6900_e22c8ad9.png',
      '/assets/aistudio/6901_e7ff0705.png',
      '/assets/aistudio/6902_b8089526.png',
    ],
    [
      '/assets/aistudio/6903_ef8b1f3c.png',
      '/assets/aistudio/6904_a8130a3b.png',
      '/assets/aistudio/6905_3b10714c.png',
      '/assets/aistudio/6906_773af6a9.png',
    ],
    [
      '/assets/aistudio/6907_f568584d.png',
      '/assets/aistudio/6908_744d2e77.png',
      '/assets/aistudio/6909_41df9420.png',
      '/assets/aistudio/6910_91e85019.png',
    ],
    [
      '/assets/aistudio/6911_5d718880.png',
      '/assets/aistudio/6912_c9b83beb.png',
      '/assets/aistudio/6913_04a521ca.png',
      '/assets/aistudio/6914_e8e6e6cf.png',
    ],
    [
      '/assets/aistudio/6915_0dcfd2f7.png',
      '/assets/aistudio/6916_0b324b10.png',
      '/assets/aistudio/6917_8c02913a.png',
      '/assets/aistudio/6918_c38519db.png',
    ],
  ],
  walk: [
    [
      '/assets/aistudio/7618_73265643.png',
      '/assets/aistudio/7619_520f2769.png',
      '/assets/aistudio/7620_d30e472c.png',
      '/assets/aistudio/7621_fd32e23a.png',
      '/assets/aistudio/7622_e532703e.png',
      '/assets/aistudio/7623_4d0f1781.png',
      '/assets/aistudio/7624_7ce89dfe.png',
      '/assets/aistudio/7625_1575f26a.png',
    ],
    [
      '/assets/aistudio/7626_2586c34d.png',
      '/assets/aistudio/7627_c698b001.png',
      '/assets/aistudio/7628_f0e3179f.png',
      '/assets/aistudio/7629_b1e442e2.png',
      '/assets/aistudio/7630_9389b9d5.png',
      '/assets/aistudio/7631_ceb3c599.png',
      '/assets/aistudio/7632_86a5e8a0.png',
      '/assets/aistudio/7633_716d50a3.png',
    ],
    [
      '/assets/aistudio/7634_e9f18598.png',
      '/assets/aistudio/7635_cce0bff1.png',
      '/assets/aistudio/7636_caf6fa3b.png',
      '/assets/aistudio/7637_e750016e.png',
      '/assets/aistudio/7638_0d626a87.png',
      '/assets/aistudio/7639_276b2648.png',
      '/assets/aistudio/7640_440873e4.png',
      '/assets/aistudio/7641_8ac4ff6e.png',
    ],
    [
      '/assets/aistudio/7642_8b0944ef.png',
      '/assets/aistudio/7643_30859e3e.png',
      '/assets/aistudio/7644_ba57239f.png',
      '/assets/aistudio/7645_194e4c2e.png',
      '/assets/aistudio/7646_354a8d6c.png',
      '/assets/aistudio/7647_56e4c444.png',
      '/assets/aistudio/7648_1c7ee444.png',
      '/assets/aistudio/7649_5ae78e04.png',
    ],
    [
      '/assets/aistudio/7650_c5df34e4.png',
      '/assets/aistudio/7651_f8f6256a.png',
      '/assets/aistudio/7652_0884f3f4.png',
      '/assets/aistudio/7653_384033b0.png',
      '/assets/aistudio/7654_985402cd.png',
      '/assets/aistudio/7655_4a601285.png',
      '/assets/aistudio/7656_c2dae813.png',
      '/assets/aistudio/7657_e04b1a5b.png',
    ],
  ],
  cast: [
    [
      '/assets/aistudio/7190_5bee54f6.png',
      '/assets/aistudio/7191_cc3439de.png',
      '/assets/aistudio/7192_d6ed7814.png',
      '/assets/aistudio/7193_f26a7cb0.png',
      '/assets/aistudio/7194_c7f2a708.png',
      '/assets/aistudio/7195_b0eb50cf.png',
      '/assets/aistudio/7196_d1008a82.png',
    ],
    [
      '/assets/aistudio/7204_8fccdc7e.png',
      '/assets/aistudio/7205_a14be16a.png',
      '/assets/aistudio/7206_6f508d6c.png',
      '/assets/aistudio/7207_aca2babc.png',
      '/assets/aistudio/7208_46d1222c.png',
      '/assets/aistudio/7209_9d93e691.png',
      '/assets/aistudio/7210_5cc0a4da.png',
    ],
    [
      '/assets/aistudio/7218_2d302a5f.png',
      '/assets/aistudio/7219_11686623.png',
      '/assets/aistudio/7220_dd3ba582.png',
      '/assets/aistudio/7221_1a3241f8.png',
      '/assets/aistudio/7222_01558197.png',
      '/assets/aistudio/7223_2b2bb6ca.png',
      '/assets/aistudio/7224_1b8060b8.png',
    ],
    [
      '/assets/aistudio/7232_62879514.png',
      '/assets/aistudio/7233_a26c6a32.png',
      '/assets/aistudio/7234_6a044b5b.png',
      '/assets/aistudio/7235_618e5457.png',
      '/assets/aistudio/7236_070b905e.png',
      '/assets/aistudio/7237_4532d716.png',
      '/assets/aistudio/7238_60aac675.png',
    ],
    [
      '/assets/aistudio/7246_6dd5c6bb.png',
      '/assets/aistudio/7247_0dcc07cb.png',
      '/assets/aistudio/7248_38790ab0.png',
      '/assets/aistudio/7249_d1d1094b.png',
      '/assets/aistudio/7250_fe353c7e.png',
      '/assets/aistudio/7251_e8984484.png',
      '/assets/aistudio/7252_a59cf9f4.png',
    ],
  ],
  attack: [
    [
      '/assets/aistudio/6979_efef90b7.png',
      '/assets/aistudio/6980_07de0534.png',
      '/assets/aistudio/6981_3e3781ba.png',
      '/assets/aistudio/6982_f01ab2da.png',
    ],
    [
      '/assets/aistudio/6983_03f6ae65.png',
      '/assets/aistudio/6984_eb1897dc.png',
      '/assets/aistudio/6985_d4dd99c1.png',
      '/assets/aistudio/6986_ca941468.png',
    ],
    [
      '/assets/aistudio/6987_f568584d.png',
      '/assets/aistudio/6988_aeb99348.png',
      '/assets/aistudio/6989_c4917b61.png',
      '/assets/aistudio/6990_90fa5990.png',
    ],
    [
      '/assets/aistudio/6991_16765a70.png',
      '/assets/aistudio/6992_0079f9d1.png',
      '/assets/aistudio/6993_1875faea.png',
      '/assets/aistudio/6994_16e4a634.png',
    ],
    [
      '/assets/aistudio/6995_0dcfd2f7.png',
      '/assets/aistudio/6996_623c1352.png',
      '/assets/aistudio/6997_85e9ea49.png',
      '/assets/aistudio/6998_6ed3cd66.png',
    ],
  ],
  airborne: [
    [
      '/assets/aistudio/7828_efef90b7.png',
      '/assets/aistudio/7829_ba2db918.png',
      '/assets/aistudio/7830_d0f3b053.png',
      '/assets/aistudio/7831_15fd122b.png',
      '/assets/aistudio/7832_b5b31734.png',
      '/assets/aistudio/7833_cd1df88c.png',
    ],
    [
      '/assets/aistudio/7834_3b8e50a3.png',
      '/assets/aistudio/7835_2dc8fce5.png',
      '/assets/aistudio/7836_f765b624.png',
      '/assets/aistudio/7837_916a9b22.png',
      '/assets/aistudio/7838_75713f3e.png',
      '/assets/aistudio/7839_81b98618.png',
    ],
    [
      '/assets/aistudio/7840_f568584d.png',
      '/assets/aistudio/7841_09a94105.png',
      '/assets/aistudio/7842_af40167e.png',
      '/assets/aistudio/7843_e6ba2fc7.png',
      '/assets/aistudio/7844_e3bf67ed.png',
      '/assets/aistudio/7845_7f1d0372.png',
    ],
    [
      '/assets/aistudio/7846_3e387771.png',
      '/assets/aistudio/7847_e09573ee.png',
      '/assets/aistudio/7848_d5f34955.png',
      '/assets/aistudio/7849_8e24b8d5.png',
      '/assets/aistudio/7850_c78656b9.png',
      '/assets/aistudio/7851_3960cf51.png',
    ],
    [
      '/assets/aistudio/7852_0dcfd2f7.png',
      '/assets/aistudio/7853_b6b38211.png',
      '/assets/aistudio/7854_6795c6af.png',
      '/assets/aistudio/7855_dcc2a4b0.png',
      '/assets/aistudio/7856_e9b47710.png',
      '/assets/aistudio/7857_251b7a2f.png',
    ],
  ],
  reincarnate: [
    '/assets/aistudio/7198_b4704e20.png',
    '/assets/aistudio/7197_7b8e2a52.png',
    '/assets/aistudio/7199_a7fe57ec.png',
  ],
};

type SpriteRect = readonly [number, number, number, number];

export interface GeneralFrameRectSet {
  idle: readonly (readonly SpriteRect[])[];
  walk: readonly (readonly SpriteRect[])[];
  cast: readonly (readonly SpriteRect[])[];
  attack: readonly (readonly SpriteRect[])[];
  airborne: readonly (readonly SpriteRect[])[];
  reincarnate: readonly SpriteRect[];
}

const BLACK_WIZARD_SHEET_URL = '/assets/aistudio/blue_shaman_team1_hd2x_spritesheet_d416ce3b.png';
const BLACK_WIZARD_PORTRAIT_URL = '/assets/aistudio/blue_shaman_team1_portrait.png';
const SOLAR_WARLORD_SHEET_URL = '/assets/aistudio/Solar_Warlord_Sheet.png?v=2';
const SOLAR_WARLORD_PORTRAIT_URL = '/assets/aistudio/solar_warlord_portrait.png?v=2';
const JADE_ORACLE_SHEET_URL = '/assets/aistudio/jaded_oracle_spritesheet_71b23f9f.png';
const JADE_ORACLE_PORTRAIT_URL = '/assets/aistudio/jade_oracle_portrait.png?v=2';
const IRON_DREADLORD_SHEET_URL = '/assets/aistudio/iron_dreadlord_spritesheet_521d8f21.png';
const IRON_DREADLORD_PORTRAIT_URL = '/assets/aistudio/iron_dreadlord_portrait.png?v=2';
const GLACIER_SOVEREIGN_SHEET_URL = '/assets/aistudio/j_tunn_spritesheet_5a2f4e61.png';
const GLACIER_SOVEREIGN_PORTRAIT_URL = '/assets/aistudio/jotunn_portrait.png';

const BLACK_WIZARD_RECTS: GeneralFrameRectSet = {
  idle: [
    [[1, 323, 19, 32], [21, 323, 20, 32], [168, 323, 20, 32], [189, 323, 20, 32]],
    [[280, 34, 18, 33], [280, 68, 18, 33], [280, 136, 18, 33], [253, 238, 18, 33]],
    [[0, 289, 14, 33], [15, 289, 14, 33], [45, 289, 14, 33], [299, 102, 14, 33]],
    [[340, 0, 18, 32], [340, 33, 18, 32], [340, 66, 18, 32], [340, 99, 18, 32]],
    [[0, 356, 21, 31], [22, 356, 21, 31], [107, 356, 19, 31], [127, 356, 19, 31]],
  ],
  walk: [
    // d0 Front (South): 6 alternating straight-front strides
    [[105, 322, 20, 33], [126, 322, 20, 33], [44, 356, 20, 31], [207, 356, 19, 31], [210, 322, 19, 33], [147, 323, 20, 32]],
    // d1 Front-Right (SE): 6 consistent front-right strides
    [[343, 355, 16, 32], [360, 355, 16, 32], [325, 355, 17, 32], [95, 388, 18, 30], [340, 230, 16, 33], [132, 388, 16, 30]],
    // d2 Side-Right (East): 8 pure side-right strides
    [[65, 356, 20, 31], [387, 0, 16, 31], [340, 297, 14, 32], [387, 96, 14, 31], [227, 356, 19, 31], [340, 264, 15, 32], [340, 297, 14, 32], [387, 96, 14, 31]],
    // d3 Back-Right (NE): 8 consistent back-right strides
    [[114, 388, 17, 30], [149, 388, 16, 30], [166, 388, 16, 30], [183, 388, 16, 30], [306, 355, 18, 32], [387, 160, 16, 29], [387, 190, 16, 29], [183, 388, 16, 30]],
    // d4 Back (North): 6 even-height back strides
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

function scaleGeneralRects(
  rects: GeneralFrameRectSet,
  scale: number,
  pad: number,
  sheetW: number,
  sheetH: number,
): GeneralFrameRectSet {
  const scaleRect = ([sx, sy, sw, sh]: SpriteRect): SpriteRect => {
    const nx = Math.max(0, sx * scale - pad);
    const ny = Math.max(0, sy * scale - pad);
    const nw = Math.min(sheetW - nx, sw * scale + pad * 2);
    const nh = Math.min(sheetH - ny, sh * scale + pad * 2);
    return [nx, ny, nw, nh];
  };
  return {
    idle: rects.idle.map((d) => d.map(scaleRect)),
    walk: rects.walk.map((d) => d.map(scaleRect)),
    cast: rects.cast.map((d) => d.map(scaleRect)),
    attack: rects.attack.map((d) => d.map(scaleRect)),
    airborne: rects.airborne.map((d) => d.map(scaleRect)),
    reincarnate: rects.reincarnate.map(scaleRect),
  };
}

const AZURE_GENERAL_HD2X_RECTS: GeneralFrameRectSet = scaleGeneralRects(
  BLACK_WIZARD_RECTS,
  2,
  0,
  950,
  1012,
);

const SUNLIGHT_WIZARD_SHEET_URL =
  '/assets/aistudio/Yellow_Wizard_Sheet_e848aa5e.png';
const SUNLIGHT_WIZARD_PORTRAIT_URL =
  '/assets/aistudio/sunlight_wizard_portrait.png';

const SUNLIGHT_WIZARD_RECTS: GeneralFrameRectSet = {
  idle: [
    [
      [4, 5, 23, 35],
      [29, 5, 23, 35],
      [54, 5, 23, 35],
      [79, 5, 23, 35],
    ],
    [
      [104, 4, 17, 36],
      [123, 4, 17, 36],
      [142, 4, 17, 36],
      [161, 4, 17, 36],
    ],
    [
      [180, 4, 13, 36],
      [195, 4, 13, 36],
      [211, 4, 12, 36],
      [226, 4, 12, 36],
    ],
    [
      [240, 4, 19, 36],
      [261, 4, 19, 36],
      [282, 4, 19, 36],
      [303, 4, 19, 36],
    ],
    [
      [324, 5, 23, 35],
      [349, 5, 23, 35],
      [374, 5, 23, 35],
      [399, 5, 23, 35],
    ],
  ],
  walk: [
    [
      [57, 365, 23, 36],
      [82, 366, 23, 35],
      [107, 366, 23, 35],
      [132, 367, 23, 34],
      [157, 365, 23, 36],
      [182, 366, 23, 35],
      [207, 366, 23, 35],
      [232, 367, 23, 34],
    ],
    [
      [257, 366, 17, 35],
      [276, 366, 17, 35],
      [295, 367, 18, 34],
      [315, 368, 17, 33],
      [334, 367, 17, 34],
      [353, 367, 17, 34],
      [372, 368, 18, 33],
      [392, 367, 17, 34],
    ],
    [
      [411, 367, 19, 34],
      [432, 366, 15, 35],
      [449, 366, 13, 35],
      [464, 367, 14, 34],
      [480, 367, 20, 34],
      [502, 367, 16, 34],
      [520, 367, 13, 34],
      [4, 406, 14, 33],
    ],
    [
      [20, 405, 18, 34],
      [40, 406, 17, 33],
      [59, 405, 17, 34],
      [78, 405, 17, 34],
      [97, 404, 19, 35],
      [118, 405, 17, 34],
      [137, 406, 17, 33],
      [156, 407, 17, 32],
    ],
    [
      [175, 403, 23, 36],
      [200, 406, 23, 33],
      [225, 404, 23, 35],
      [250, 403, 23, 36],
      [275, 403, 23, 36],
      [300, 406, 23, 33],
      [325, 404, 23, 35],
      [350, 403, 23, 36],
    ],
  ],
  cast: [
    [
      [123, 116, 35, 37],
      [160, 114, 34, 39],
      [196, 110, 36, 43],
      [234, 117, 35, 36],
      [271, 117, 37, 36],
      [310, 115, 39, 36],
      [351, 117, 35, 36],
    ],
    [
      [73, 160, 30, 37],
      [105, 159, 28, 38],
      [135, 155, 31, 42],
      [168, 160, 30, 37],
      [200, 160, 32, 37],
      [235, 158, 35, 37],
      [273, 160, 29, 37],
    ],
    [
      [469, 160, 12, 37],
      [483, 160, 14, 37],
      [499, 157, 17, 40],
      [518, 160, 16, 37],
      [4, 204, 16, 37],
      [22, 204, 17, 37],
      [41, 204, 16, 37],
    ],
    [
      [186, 204, 30, 37],
      [218, 203, 28, 38],
      [248, 199, 31, 42],
      [281, 204, 30, 37],
      [313, 204, 32, 37],
      [347, 202, 35, 37],
      [384, 204, 28, 37],
    ],
    [
      [81, 249, 35, 37],
      [118, 247, 34, 39],
      [154, 243, 36, 43],
      [192, 250, 35, 36],
      [229, 250, 37, 36],
      [269, 247, 38, 36],
      [312, 250, 35, 36],
    ],
  ],
  attack: [
    [
      [424, 5, 23, 35],
      [449, 7, 27, 33],
      [478, 4, 39, 36],
      [4, 44, 27, 35],
    ],
    [
      [33, 43, 18, 36],
      [53, 45, 25, 34],
      [80, 42, 35, 37],
      [117, 43, 22, 36],
    ],
    [
      [141, 43, 13, 36],
      [156, 45, 15, 34],
      [173, 42, 27, 37],
      [202, 43, 17, 36],
    ],
    [
      [221, 43, 19, 36],
      [242, 45, 25, 34],
      [269, 42, 35, 37],
      [306, 43, 20, 36],
    ],
    [
      [328, 44, 23, 35],
      [353, 46, 28, 33],
      [383, 43, 39, 36],
      [424, 44, 27, 35],
    ],
  ],
  airborne: [
    [
      [183, 442, 23, 35],
      [208, 443, 23, 34],
      [233, 449, 25, 28],
      [260, 459, 23, 18],
      [285, 460, 25, 17],
      [312, 459, 28, 18],
    ],
    [
      [342, 441, 18, 36],
      [362, 441, 23, 36],
      [387, 446, 25, 31],
      [414, 452, 28, 25],
      [444, 453, 30, 24],
      [476, 459, 31, 18],
    ],
    [
      [509, 441, 13, 36],
      [4, 482, 16, 33],
      [22, 488, 25, 27],
      [49, 503, 38, 12],
      [89, 504, 36, 11],
      [127, 505, 38, 10],
    ],
    [
      [167, 479, 19, 36],
      [188, 483, 21, 32],
      [211, 490, 27, 25],
      [240, 500, 32, 15],
      [274, 497, 28, 18],
      [304, 501, 28, 14],
    ],
    [
      [334, 480, 23, 35],
      [359, 484, 24, 31],
      [385, 489, 23, 26],
      [410, 499, 21, 16],
      [433, 495, 24, 20],
      [459, 499, 28, 16],
    ],
  ],
  reincarnate: [
    [388, 117, 31, 36],
    [421, 117, 31, 36],
    [454, 117, 31, 36],
  ],
};

const GREEN_WIZARD_SHEET_URL =
  '/assets/aistudio/Green_Wizard_Sheet_bdf57fc6.png';
const GREEN_WIZARD_PORTRAIT_URL =
  '/assets/aistudio/green_wizard_portrait.png?v=2';

const GREEN_WIZARD_RECTS: GeneralFrameRectSet = {
  idle: [
    [
      [3, 4, 20, 34],
      [28, 4, 18, 34],
      [49, 4, 20, 34],
      [75, 4, 17, 34],
    ],
    [
      [95, 4, 18, 34],
      [118, 4, 16, 34],
      [140, 4, 15, 34],
      [161, 4, 15, 34],
    ],
    [
      [179, 5, 15, 33],
      [197, 5, 15, 33],
      [216, 5, 14, 33],
      [233, 5, 14, 33],
    ],
    [
      [250, 5, 15, 33],
      [268, 5, 15, 33],
      [286, 5, 15, 33],
      [304, 5, 15, 33],
    ],
    [
      [322, 6, 21, 32],
      [346, 6, 18, 32],
      [370, 6, 20, 32],
      [394, 6, 17, 32],
    ],
  ],
  walk: [
    [
      [98, 355, 15, 35],
      [116, 356, 14, 34],
      [133, 357, 18, 33],
      [154, 358, 17, 32],
      [174, 355, 16, 35],
      [193, 356, 18, 34],
      [214, 357, 17, 33],
      [234, 357, 15, 33],
    ],
    [
      [252, 357, 15, 33],
      [270, 357, 16, 33],
      [289, 358, 17, 32],
      [309, 359, 15, 31],
      [327, 357, 14, 33],
      [344, 358, 15, 32],
      [362, 359, 17, 31],
      [382, 358, 16, 32],
    ],
    [
      [401, 359, 19, 31],
      [423, 358, 16, 32],
      [442, 358, 15, 32],
      [460, 359, 14, 31],
      [477, 359, 20, 31],
      [500, 359, 16, 31],
      [519, 359, 15, 31],
      [3, 397, 16, 30],
    ],
    [
      [22, 396, 15, 31],
      [40, 397, 13, 30],
      [56, 396, 13, 31],
      [72, 396, 14, 31],
      [89, 395, 17, 32],
      [109, 396, 15, 31],
      [127, 397, 13, 30],
      [143, 398, 12, 29],
    ],
    [
      [158, 394, 14, 33],
      [175, 397, 11, 30],
      [189, 395, 17, 32],
      [209, 394, 17, 33],
      [229, 394, 15, 33],
      [247, 397, 17, 30],
      [267, 395, 16, 32],
      [286, 394, 12, 33],
    ],
  ],
  cast: [
    [
      [154, 113, 35, 36],
      [193, 108, 34, 38],
      [232, 107, 36, 42],
      [271, 114, 35, 35],
      [309, 114, 37, 35],
      [349, 109, 40, 35],
      [394, 114, 35, 35],
    ],
    [
      [108, 157, 30, 35],
      [141, 156, 28, 36],
      [172, 152, 31, 40],
      [206, 157, 30, 35],
      [239, 157, 32, 35],
      [275, 156, 35, 35],
      [314, 157, 29, 35],
    ],
    [
      [522, 158, 14, 34],
      [3, 200, 14, 34],
      [20, 197, 19, 37],
      [42, 200, 18, 34],
      [63, 200, 18, 34],
      [84, 200, 19, 34],
      [106, 200, 18, 34],
    ],
    [
      [266, 200, 30, 34],
      [301, 197, 28, 35],
      [334, 195, 31, 39],
      [368, 200, 30, 34],
      [401, 200, 32, 34],
      [438, 197, 35, 34],
      [477, 200, 28, 34],
    ],
    [
      [162, 243, 35, 34],
      [200, 238, 34, 36],
      [239, 237, 36, 40],
      [278, 243, 35, 34],
      [316, 243, 37, 34],
      [356, 241, 40, 33],
      [400, 244, 35, 33],
    ],
  ],
  attack: [
    [
      [418, 4, 20, 34],
      [441, 7, 26, 31],
      [470, 3, 39, 35],
      [3, 42, 26, 34],
    ],
    [
      [32, 42, 18, 34],
      [53, 45, 25, 31],
      [81, 41, 35, 35],
      [119, 42, 22, 34],
    ],
    [
      [144, 43, 15, 33],
      [162, 45, 15, 31],
      [180, 42, 27, 34],
      [210, 43, 17, 33],
    ],
    [
      [230, 43, 15, 33],
      [248, 45, 23, 31],
      [274, 42, 35, 34],
      [312, 43, 20, 33],
    ],
    [
      [335, 44, 21, 32],
      [359, 46, 26, 30],
      [388, 43, 40, 33],
      [431, 44, 26, 32],
    ],
  ],
  airborne: [
    [
      [105, 430, 20, 34],
      [128, 432, 20, 32],
      [151, 439, 25, 25],
      [179, 447, 21, 17],
      [203, 448, 25, 16],
      [231, 449, 28, 15],
    ],
    [
      [262, 430, 18, 34],
      [283, 432, 19, 32],
      [305, 435, 25, 29],
      [333, 439, 28, 25],
      [364, 442, 28, 22],
      [395, 450, 29, 14],
    ],
    [
      [427, 431, 15, 33],
      [445, 433, 17, 31],
      [465, 437, 24, 27],
      [492, 452, 34, 12],
      [3, 489, 32, 11],
      [38, 487, 34, 13],
    ],
    [
      [75, 467, 15, 33],
      [93, 470, 20, 30],
      [116, 476, 26, 24],
      [145, 485, 28, 15],
      [176, 484, 28, 16],
      [207, 487, 28, 13],
    ],
    [
      [238, 468, 21, 32],
      [262, 473, 22, 27],
      [287, 478, 21, 22],
      [311, 485, 19, 15],
      [333, 483, 24, 17],
      [360, 485, 28, 15],
    ],
  ],
  reincarnate: [
    [432, 114, 31, 35],
    [466, 114, 31, 35],
    [500, 114, 31, 35],
  ],
};

const FRAME_URLS_BY_VARIANT: Record<'blue' | 'red', GeneralFrameUrlSet> = {
  blue: BLUE_GENERAL_FRAME_URLS,
  red: RED_GENERAL_FRAME_URLS,
};

export type GeneralAnimSource =
  | { kind: 'sheet'; sheetUrl: string; rects: GeneralFrameRectSet }
  | { kind: 'urls'; urls: GeneralFrameUrlSet };

/** Frame data needed to draw a general's sprite animation outside WebGL (HUD portrait). */
export function getGeneralAnimSource(
  variant: GeneralSpriteVariant,
): GeneralAnimSource {
  if (variant === 'blue' || variant === 'red') {
    return { kind: 'urls', urls: FRAME_URLS_BY_VARIANT[variant] };
  }
  const rects =
    variant === 'green_wizard'
      ? GREEN_WIZARD_RECTS
      : variant === 'sunlight_wizard'
        ? SUNLIGHT_WIZARD_RECTS
        : variant === 'black_wizard'
          ? AZURE_GENERAL_HD2X_RECTS
          : BLACK_WIZARD_RECTS;
  const sheetUrl =
    variant === 'green_wizard'
      ? GREEN_WIZARD_SHEET_URL
      : variant === 'sunlight_wizard'
        ? SUNLIGHT_WIZARD_SHEET_URL
        : variant === 'solar_warlord'
          ? SOLAR_WARLORD_SHEET_URL
          : variant === 'jade_oracle'
            ? JADE_ORACLE_SHEET_URL
            : variant === 'iron_dreadlord'
              ? IRON_DREADLORD_SHEET_URL
              : variant === 'glacier_sovereign'
                ? GLACIER_SOVEREIGN_SHEET_URL
                : BLACK_WIZARD_SHEET_URL;
  return { kind: 'sheet', sheetUrl, rects };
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
  const isHd2x = variant === 'black_wizard';
  const cellSize = isHd2x ? 128 : CELL_SIZE;
  const bottomPad = isHd2x ? 4 : BOTTOM_PAD;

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

  let idleSlots: number[][];
  let walkSlots: number[][];
  let castSlots: number[][];
  let attackSlots: number[][];
  let airborneSlots: number[][];
  let reincarnateSlots: number[];
  let portraitUrl: string;

  if (
    variant === 'black_wizard' ||
    variant === 'sunlight_wizard' ||
    variant === 'green_wizard' ||
    variant === 'solar_warlord' ||
    variant === 'jade_oracle' ||
    variant === 'iron_dreadlord' ||
    variant === 'glacier_sovereign'
  ) {
    const rects =
      variant === 'green_wizard'
        ? GREEN_WIZARD_RECTS
        : variant === 'sunlight_wizard'
          ? SUNLIGHT_WIZARD_RECTS
          : variant === 'black_wizard'
            ? AZURE_GENERAL_HD2X_RECTS
            : BLACK_WIZARD_RECTS;
    const sheetUrl =
      variant === 'green_wizard'
        ? GREEN_WIZARD_SHEET_URL
        : variant === 'sunlight_wizard'
          ? SUNLIGHT_WIZARD_SHEET_URL
          : variant === 'solar_warlord'
            ? SOLAR_WARLORD_SHEET_URL
            : variant === 'jade_oracle'
              ? JADE_ORACLE_SHEET_URL
              : variant === 'iron_dreadlord'
                ? IRON_DREADLORD_SHEET_URL
                : variant === 'glacier_sovereign'
                  ? GLACIER_SOVEREIGN_SHEET_URL
                  : BLACK_WIZARD_SHEET_URL;
    const rectToSlot = new Map<string, { slot: number; rect: SpriteRect }>();
    const registerRect = (rect: SpriteRect): number => {
      const key = `${rect[0]},${rect[1]},${rect[2]},${rect[3]}`;
      const existing = rectToSlot.get(key);
      if (existing !== undefined) return existing.slot;
      const slot = rectToSlot.size;
      rectToSlot.set(key, { slot, rect });
      return slot;
    };

    idleSlots = rects.idle.map((d) => d.map(registerRect));
    walkSlots = rects.walk.map((d) => d.map(registerRect));
    castSlots = rects.cast.map((d) => d.map(registerRect));
    attackSlots = rects.attack.map((d) => d.map(registerRect));
    airborneSlots = rects.airborne.map((d) => d.map(registerRect));
    reincarnateSlots = rects.reincarnate.map(registerRect);
    portraitUrl =
      variant === 'green_wizard'
        ? GREEN_WIZARD_PORTRAIT_URL
        : variant === 'sunlight_wizard'
          ? SUNLIGHT_WIZARD_PORTRAIT_URL
          : variant === 'solar_warlord'
            ? SOLAR_WARLORD_PORTRAIT_URL
            : variant === 'jade_oracle'
              ? JADE_ORACLE_PORTRAIT_URL
              : variant === 'iron_dreadlord'
                ? IRON_DREADLORD_PORTRAIT_URL
                : variant === 'glacier_sovereign'
                  ? GLACIER_SOVEREIGN_PORTRAIT_URL
                  : BLACK_WIZARD_PORTRAIT_URL;

    const sheetImg = new Image();
    sheetImg.decoding = 'async';
    sheetImg.onload = () => {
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
    };
    sheetImg.src = sheetUrl;
  } else {
    const frameUrls = FRAME_URLS_BY_VARIANT[variant];
    const urlToSlot = new Map<string, number>();
    const registerUrl = (url: string): number => {
      const existing = urlToSlot.get(url);
      if (existing !== undefined) return existing;
      const slot = urlToSlot.size;
      urlToSlot.set(url, slot);
      return slot;
    };

    idleSlots = frameUrls.idle.map((d) => d.map(registerUrl));
    walkSlots = frameUrls.walk.map((d) => d.map(registerUrl));
    castSlots = frameUrls.cast.map((d) => d.map(registerUrl));
    attackSlots = frameUrls.attack.map((d) => d.map(registerUrl));
    airborneSlots = frameUrls.airborne.map((d) => d.map(registerUrl));
    reincarnateSlots = frameUrls.reincarnate.map(registerUrl);
    portraitUrl =
      variant === 'red'
        ? '/assets/aistudio/red_wizard_portrait.png'
        : frameUrls.idle[0][0];

    const remapRedWizardCell = (
      x: number,
      y: number,
      w: number,
      h: number,
    ) => {
      if (!ctx || w <= 0 || h <= 0) return;
      const imgData = ctx.getImageData(x, y, w, h);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Purple/magenta/blue lightning & reincarnation -> fiery crimson-orange & incandescent gold
        if (
          (b >= r - 12 && b > g + 22 && r > 90) ||
          (b > r + 24 && b > g + 16 && b > 140)
        ) {
          const lum = (r + g + b) / (3 * 255);
          const t = Math.max(0, Math.min(1, (lum - 0.30) / 0.52));
          data[i] = Math.min(255, Math.round(205 + t * 50));
          data[i + 1] = Math.min(255, Math.round(28 + Math.pow(t, 1.35) * 214));
          data[i + 2] = Math.min(255, Math.round(8 + Math.pow(t, 2.3) * 168));
        }
        // Olive-tan feathered headdress -> crimson-rose / pale coral-red spikes matching the new Red Wizard sheet
        else if (r >= g && r - g <= 18 && g - b >= 12 && r <= 205) {
          const t = Math.max(0, Math.min(1, (r - 55) / 135));
          data[i] = Math.min(255, Math.round(92 + t * 148));
          data[i + 1] = Math.min(255, Math.round(28 + Math.pow(t, 1.35) * 142));
          data[i + 2] = Math.min(255, Math.round(34 + Math.pow(t, 1.35) * 138));
        }
        // Bright yellow-gold wrist/ankle cuffs -> dark crimson-bronze
        else if (
          r >= 155 &&
          g >= 110 &&
          b <= 105 &&
          r - g >= 28 &&
          r - g <= 50 &&
          g - b >= 70
        ) {
          data[i] = Math.round(r * 0.65);
          data[i + 1] = Math.round(g * 0.28);
          data[i + 2] = Math.round(b * 0.35);
        }
      }
      ctx.putImageData(imgData, x, y);
    };

    // Preload all unique frames into their deterministic 64x64 atlas slots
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
        if (variant === 'red') {
          remapRedWizardCell(dx, dy, drawW, drawH);
        }
        scheduleTextureUpdate();
      };
      img.src = url;
    }
  }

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
    // Initialize UV window to front idle frame 0
    applyFrame('idle', 0, 0, false);
  }

  return {
    texture,
    portraitUrl,
    // A ~31px-tall standing shaman occupies half of the 64px cell (~62px in 128px HD cell), so 4.8 scale = ~2.4 world units tall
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
