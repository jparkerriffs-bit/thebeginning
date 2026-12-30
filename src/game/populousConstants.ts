/**
 * Authoritative Populous: The Beginning constants reference (from the
 * constant.dat spec supplied by user / PopRe New_Constants.dat draft).
 *
 * Values are kept in original units. Game code should convert via explicit
 * scale helpers where needed.
 */
export const P3 = {
  // Mana
  START_MANA: 30000,
  MAX_MANA: 1000000,

  // Spell mana costs
  SPELL_BLAST: 10000,
  SPELL_CONVERT_WILD: 10000,
  SPELL_GARMY: 18000,
  SPELL_PLAGUE: 40000,
  SPELL_INVIS: 50000,
  SPELL_SHIELD: 60000,
  SPELL_LBRIDGE: 70000,
  SPELL_BOLT: 80000,
  SPELL_HYPNO: 85000,
  SPELL_WWIND: 90000,
  SPELL_SWAMP: 100000,
  SPELL_FLATTEN: 125000,
  SPELL_QUAKE: 175000,
  SPELL_EROSION: 210000,
  SPELL_FIREST: 400000,
  SPELL_AOD: 510000,
  SPELL_VOLCANO: 800000,

  // Life (original units)
  LIFE_BRAVE: 1000,
  LIFE_WARR: 1800,
  LIFE_SPY: 600,
  LIFE_PREACH: 1100,
  LIFE_SWARR: 700,
  LIFE_SHAMEN: 2000,

  // Mana generation factors
  MANA_F_BRAVE: 15,
  MANA_F_WARR: 4,
  MANA_F_SPY: 4,
  MANA_F_PREACH: 4,
  MANA_F_SWARR: 4,
  MANA_F_SHAMEN: 30,
  MANA_F_TRAINING: 50, // %
  MANA_F_HOUSED: 100, // %
  MANA_F_WORKING: 100, // %
  MANA_UPDATE_FREQ: 15,

  // Training mana
  HUMAN_TRAIN_MANA_WARR: 3500,
  HUMAN_TRAIN_MANA_SPY: 4000,
  HUMAN_TRAIN_MANA_PREACH: 3500,
  HUMAN_TRAIN_MANA_SWARR: 4000,
  CP_TRAIN_MANA_WARR: 1000,
  CP_TRAIN_MANA_SPY: 1000,
  CP_TRAIN_MANA_PREACH: 1000,
  CP_TRAIN_MANA_SWARR: 1000,

  // Fight damage (original units)
  FIGHT_DAMAGE_BRAVE: 60,
  FIGHT_DAMAGE_WARR: 360,
  FIGHT_DAMAGE_SPY: 60,
  FIGHT_DAMAGE_PREACH: 60,
  FIGHT_DAMAGE_SWARR: 60,
  FIGHT_DAMAGE_SHAMAN: 60,

  // Firewarrior shot
  SW_BLAST_DAMAGE: 100,
  SW_FIRE_RATE: 25,
  SW_BLAST_RATE_TOWER: 100,
  SW_BLAST_DAMAGE_TOWER: 400,
  SW_BLAST_DAMAGE_WARR: 5,
  SW_BLDG_DAMAGE_DELAY: 1200,

  // Preacher conversion
  PREACHEE_CONV_FREQ: 200, // freq used is (THIS_NUMBER + (random(this_number/16)))
  PREACHEE_CONV_CHANCE: 3, // 1 in THIS_NUMBER chance of conversion every PREACHEE_CONV_FREQ

  // Spy
  SPY_DISGUISE_DELAY: 63,

  // Speeds
  BRAVE_SPEED: 70,
  WARRIOR_SPEED: 59,
  RELIGIOUS_SPEED: 58,
  SPY_SPEED: 66,
  SUPER_WARRIOR_SPEED: 55,
  MEDICINE_MAN_SPEED: 58,

  // Drum tower / guard ranges
  BRAVE_DT_RADIUS: 5,
  WARRIOR_DT_RADIUS: 8,
  RELIGIOUS_DT_RADIUS: 5,
  SPY_DT_RADIUS: 10,
  SUPER_WARRIOR_DT_RADIUS: 8,
  MEDICINE_MAN_DT_RADIUS: 5,

  // Altitude bands (% of default)
  ALT_BAND_SUPER_INCR: [80, 90, 100, 110, 120, 130, 140, 150] as const,
  ALT_BAND_SPELL_INCR: [80, 90, 100, 110, 120, 130, 140, 150] as const,

  // Buildings/pop
  MAX_POP_VALUE__HUT_1: 3,
  MAX_POP_VALUE__HUT_2: 5,
  MAX_POP_VALUE__HUT_3: 7,
  WOOD_HUT_1: 300,
  WOOD_HUT_2: 300,
  WOOD_HUT_3: 300,
  WOOD_DRUM_TOWER: 500,
  WOOD_TEMPLE: 800,
  WOOD_SPY_HUT: 800,
  WOOD_WARRIOR: 800,
  WOOD_SUPER: 800,

  // Misc
  SHAMEN_DEAD_MANA_PCT_LOST: 25,
  SHAMEN_DEAD_MANA_PCT_GAIN: 25,
} as const;

// Engine scale notes:
// - Mana in this codebase uses "1 internal = 100 Populous display mana" in places.
// - Life/fight damage are mapped with an explicit ratio to preserve originals.
export const P3_MANA_TO_INTERNAL = 1 / 100; // 10000 -> 100
export const P3_LIFE_TO_GAME = 1 / 100; // 1000 -> 10
export const P3_DAMAGE_TO_GAME = 1 / 100; // 60 -> 0.6
