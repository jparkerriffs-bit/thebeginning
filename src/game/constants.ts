/**
 * Gameplay tuning constants modeled after classic RTS constant.dat parameters.
 */

export const INITIAL_MANA = 300; // Each player starts the game with 300 initial mana (30,000 Populous display scale)
export const INITIAL_MANA_DISCHARGE_PER_SECOND = 2.6; // Gentle starting boost without overriding population-based mana pacing
export const MANA_DISPLAY_MULTIPLIER = 100; // 100 internal mana = 10,000 Populous Wiki mana display
export const MAX_TRIBE_POPULATION = 199; // Authentic Populous population cap for maximum mana income
export const BASE_TRIBE_POPULATION_CAP = 2; // Starting pair of Knights at the Reincarnation Site
export const AI_PEACE_DURATION_SECONDS = 180; // AI Generals do not launch offensive raids for the first 3 minutes

// Mana generated per minute by each follower type (and General when alive)
export const GENERAL_MANA_PER_MINUTE = 66.6;
export const KNIGHT_ACTIVE_MANA_PER_MINUTE = 34.6; // Knight in hut or working
export const WARRIOR_ACTIVE_MANA_PER_MINUTE = 11.3; // Warrior / Firewarrior moving
export const FIREWARRIOR_ACTIVE_MANA_PER_MINUTE = 11.3;
export const FOLLOWER_IDLE_MANA_PER_MINUTE = 9.1; // Knight, Warrior, Firewarrior idle
export const KNIGHT_IDLE_MANA_PER_MINUTE = FOLLOWER_IDLE_MANA_PER_MINUTE;

// Per-second simulation rates derived directly from per-minute generation
export const GENERAL_MANA_PER_SECOND = GENERAL_MANA_PER_MINUTE / 60;
export const KNIGHT_ACTIVE_MANA_RATE = KNIGHT_ACTIVE_MANA_PER_MINUTE / 60;
export const FOLLOWER_IDLE_MANA_RATE = FOLLOWER_IDLE_MANA_PER_MINUTE / 60;
export const KNIGHT_IDLE_MANA_RATE = FOLLOWER_IDLE_MANA_RATE;
export const WARRIOR_ACTIVE_MANA_RATE = WARRIOR_ACTIVE_MANA_PER_MINUTE / 60;
export const FIREWARRIOR_ACTIVE_MANA_RATE = FIREWARRIOR_ACTIVE_MANA_PER_MINUTE / 60;

export const HUT_WOOD_COST = 3;
export const FENCE_WOOD_COST = 3;
export const GATE_WOOD_COST = 4;
export const GUARD_TOWER_WOOD_COST = 4;
export const WARRIOR_HUT_WOOD_COST = 4;
export const FIREWARRIOR_HUT_WOOD_COST = 8;
export const WARRIOR_TRAIN_MANA_COST = 140; // 14,000 Populous display mana
export const FIREWARRIOR_TRAIN_MANA_COST = 180; // 18,000 Populous display mana
export const HUT_FOOTPRINT_TILES = 3; // 3 x 3 tactical tiles
export const FIREWARRIOR_HUT_FOOTPRINT_TILES = 4; // 4 x 4 tactical tiles
export const TACTICAL_TILE_WORLD = 2.0; // 1 tactical tile = 4 heightmap points (2.0 world units)
export const HUT_FOOTPRINT_WORLD = HUT_FOOTPRINT_TILES * TACTICAL_TILE_WORLD; // 6.0 x 6.0
export const FIREWARRIOR_HUT_FOOTPRINT_WORLD =
  FIREWARRIOR_HUT_FOOTPRINT_TILES * TACTICAL_TILE_WORLD; // 8.0 x 8.0
export const HUT_DOOR_SPACING_WORLD = (HUT_FOOTPRINT_TILES + 1) * TACTICAL_TILE_WORLD; // 8.0 along doorway axis (1-tile doorway lane)

// Guard Tower spell range bonus when the General (Shaman) garrisons inside a Guard Tower
export const GENERAL_TOWER_SPELL_RANGE_BONUS = 6.5; // +6.5 world-unit cast radius
export const GENERAL_TOWER_RANGE_DISPLAY_BONUS = 4; // +4 tactical range display rating

// Fallback AI construction timings (AI Knights chop real trees and hammer at player BUILDING_CONSTRUCTION_DURATION)
export const AI_HUT_BUILD_SECONDS = 24.0;
export const AI_TOWER_BUILD_SECONDS = 26.0;
export const AI_WARRIOR_HUT_BUILD_SECONDS = 30.0;
export const AI_FIREWARRIOR_HUT_BUILD_SECONDS = 32.0;
export const AI_BUILD_PLAN_COOLDOWN_SECONDS = 1.5;

// Build territory radius: first around General Spawn Point, then expanding around built Huts and built Guard Towers
export const SPAWN_BUILD_RADIUS = 15.5;
export const HUT_BUILD_RADIUS = 15.5;
export const GUARD_TOWER_BUILD_RADIUS = 18.5;

export const HUT_MAX_LEVEL = 3;
export const HUT_MAX_OCCUPANTS_BY_LEVEL: Record<1 | 2 | 3, number> = {
  1: 3,
  2: 4,
  3: 5,
};

/**
 * Population Cap Bonus granted by each completed Hut tier:
 * - Small Hut (Lv.1):  3 max occupants, +3 max population
 * - Medium Hut (Lv.2): 4 max occupants, +5 max population
 * - Large Hut (Lv.3):  5 max occupants, +7 max population
 */
export const HUT_POP_CAP_BONUS_BY_LEVEL: Record<1 | 2 | 3, number> = {
  1: 3,
  2: 5,
  3: 7,
};

/**
 * Resting Knight mana output multiplier by Hut tier:
 * - Small Hut (Lv.1):  1.00x (34.6 mana/min)
 * - Medium Hut (Lv.2): 1.15x (~39.8 mana/min)
 * - Large Hut (Lv.3):  1.35x (~46.7 mana/min — highest mana output for resting knights)
 */
export const HUT_RESTING_MANA_MULTIPLIER_BY_LEVEL: Record<1 | 2 | 3, number> = {
  1: 1.0,
  2: 1.15,
  3: 1.35,
};

/**
 * Defensive garrison swarm rules for Huts:
 * Firewarriors and the General can fire/cast safely from cover inside a Hut
 * until enemies destroy the building or swarm it with >= 3 close-range attackers.
 */
export const HUT_SWARM_ENEMY_COUNT = 3;
export const HUT_SWARM_RADIUS = 4.2;

/**
 * Base Sprog (breeding) time from constant.dat:
 * - Level 1: 4000
 * - Level 2: 3000
 * - Level 3: 2000 (2x faster than Level 1)
 */
export const BASE_SPROG_TIME_BY_LEVEL: Record<1 | 2 | 3, number> = {
  1: 4000,
  2: 3000,
  3: 2000,
};

/**
 * Breeding units accumulated per second per 1.0x occupant multiplier.
 * Tuned so a Level 1 hut with 1 occupant at pop 0-4 breeds in ~33s real-time.
 */
export const SPROG_UNITS_PER_SECOND = 120;

/**
 * Upgrade units required to advance a hut to the next stage (1 -> 2, 2 -> 3).
 * Red upgrade meter fills over time when occupied, and requires all upgrade wood
 * (HUT_UPGRADE_WOOD_COST logs) delivered before the hut can actually upgrade.
 */
export const HUT_UPGRADE_REQUIRED = 100;
export const HUT_UPGRADE_REQUIRED_BY_LEVEL: Record<1 | 2, number> = {
  1: 100, // Small -> Medium
  2: 150, // Medium -> Large (takes 1.5x longer)
};
export const HUT_AUTO_UPGRADE_PER_SECOND = 0.55;
export const HUT_MANUAL_WOOD_UPGRADE_NOTCH = 35;
export const HUT_UPGRADE_WOOD_COST = 2; // Must deliver 2 wood logs before upgrading

/**
 * Distance from the hut's south entrance door within which a standing tree
 * blocks the hut from upgrading.
 */
export const HUT_DOOR_TREE_BLOCK_RADIUS = 3.4;

/**
 * Occupant multiplier from constant.dat:
 * # X: 0 -> 0.5, 1 -> 1.0, 2 -> 1.5, 3 -> 2.0, 4 -> 2.5, 5 -> 3.0
 */
export function getHutOccupantMultiplier(occupantCount: number): number {
  return 0.5 * (Math.max(0, occupantCount) + 1);
}

/**
 * Population Band from constant.dat:
 * P3CONST_SPROG%_POP_BAND_00_04% = 30
 * P3CONST_SPROG%_POP_BAND_05_09% = 35
 * P3CONST_SPROG%_POP_BAND_10_14% = 40
 * etc.
 */
export function getPopulationBandValue(totalFollowers: number): number {
  const bandIndex = Math.floor(Math.max(0, totalFollowers) / 5);
  return 30 + bandIndex * 5;
}

/**
 * Computes the total breeding units required to spawn the next Knight for a hut
 * at a given level and tribe population. Scales dynamically across 5-follower bands.
 */
export function getSprogRequired(
  hutLevel: 1 | 2 | 3,
  totalFollowers: number,
): number {
  const base = BASE_SPROG_TIME_BY_LEVEL[hutLevel];
  const popBand = getPopulationBandValue(totalFollowers);
  return base * (popBand / 30);
}

// ============================================================================
// GENERAL, KNIGHT, WARRIOR, FIREWARRIOR, PREACHER, SPY, REINCARNATION, GUARD & SPELLS
// Values mapped from the supplied Populous: The Beginning constant.dat reference
// (New_Constants.dat draft). Original units scaled to this engine.
// ============================================================================
export type FollowerRole = 'knight' | 'warrior' | 'firewarrior' | 'preacher' | 'spy';

// Original P3 life/damage use 1000-scale units; engine uses 1/100 for HP+damage.
const P3_LIFE = (v: number) => v / 100;
const P3_DMG = (v: number) => v / 100;
// Original speed units are engine-specific; preserve relative ratios from P3.
const P3_SPEED = (v: number) => (v / 70) * 6.2;

export const GENERAL_LIFE_RATING = P3_LIFE(2000); // P3CONST_LIFE_SHAMEN=2000
export const GENERAL_MAX_HP = GENERAL_LIFE_RATING;
export const GENERAL_FIGHT_DAMAGE = P3_DMG(60); // P3CONST_FIGHT_DAMAGE_SHAMAN=60
export const GENERAL_STRENGTH = 3; // legacy compat
export const GENERAL_WEAK_SCALE = 5; // legacy compat
export const GENERAL_ATTACK_COOLDOWN = 1.05;
export const GENERAL_MOVE_SPEED = P3_SPEED(58); // MEDICINE_MAN_SPEED=58
export const GENERAL_REINCARNATION_SECONDS = 4.5;
export const GENERAL_DEATH_MANA_LOSS_RATIO = 0.25; // P3CONST_SHAMEN_DEAD_MANA_%_LOST/GAIN=25

export const KNIGHT_LIFE_RATING = P3_LIFE(1000); // P3CONST_LIFE_BRAVE=1000
export const KNIGHT_MAX_HP = KNIGHT_LIFE_RATING;
export const KNIGHT_FIGHT_DAMAGE = P3_DMG(60); // P3CONST_FIGHT_DAMAGE_BRAVE=60
export const KNIGHT_STRENGTH = 3; // legacy compat
export const KNIGHT_WEAK_SCALE = 2; // legacy compat
export const KNIGHT_ATTACK_COOLDOWN = 0.9;
export const KNIGHT_MOVE_SPEED = P3_SPEED(70); // BRAVE_SPEED=70
export const KNIGHT_ROLE_DESCRIPTION =
  'Builder and mana generator (original Brave: life 1000, fight 60, speed 70).';

// Warrior (original)
export const WARRIOR_LIFE_RATING = P3_LIFE(1800); // P3CONST_LIFE_WARR=1800
export const WARRIOR_MAX_HP = WARRIOR_LIFE_RATING;
export const WARRIOR_FIGHT_DAMAGE = P3_DMG(360); // P3CONST_FIGHT_DAMAGE_WARR=360
export const WARRIOR_STRENGTH = 14; // legacy compat
export const WARRIOR_WEAK_SCALE = 6; // legacy compat
export const WARRIOR_ATTACK_COOLDOWN = 0.85;
export const WARRIOR_MOVE_SPEED = P3_SPEED(59); // WARRIOR_SPEED=59
export const WARRIOR_BUILDING_DAMAGE_PER_HIT = 0.65;
export const WARRIOR_CALL_TO_ARMS_RADIUS = 24.0;
export const WARRIOR_ALARM_DURATION = 14.0;
export const WARRIOR_ROLE_DESCRIPTION =
  'Heavy melee attacker (original Warrior: life 1800, fight 360, speed 59).';

// Firewarrior / Super Warrior (original)
export const FIREWARRIOR_LIFE_RATING = P3_LIFE(700); // P3CONST_LIFE_SWARR=700
export const FIREWARRIOR_MAX_HP = FIREWARRIOR_LIFE_RATING;
export const FIREWARRIOR_FIGHT_DAMAGE = P3_DMG(60); // P3CONST_FIGHT_DAMAGE_SWARR=60
export const FIREWARRIOR_STRENGTH = 3; // legacy compat
export const FIREWARRIOR_WEAK_SCALE = 4; // legacy compat
export const FIREWARRIOR_ATTACK_COOLDOWN = 1.05;
export const FIREWARRIOR_MOVE_SPEED = P3_SPEED(55); // SUPER_WARRIOR_SPEED=55
export const FIREWARRIOR_BLAST_BASE_RANGE = 13.5;
export const FIREWARRIOR_BLAST_TOWER_BONUS = 6.5;
export const FIREWARRIOR_BLAST_HILL_BONUS_PER_Y = 0.75;
export const FIREWARRIOR_BLAST_MAX_HILL_BONUS = 5.5;
export const FIREWARRIOR_BLAST_COOLDOWN = 25 / 12; // P3CONST_SW_FIRE_RATE=25 (ticks)
export const FIREWARRIOR_BLAST_TOWER_COOLDOWN = 100 / 12; // P3CONST_SW_BLAST_RATE_TOWER=100
export const FIREWARRIOR_BLAST_AOE_RADIUS = 3.1;
export const FIREWARRIOR_BLAST_UNIT_DAMAGE = P3_DMG(100); // P3CONST_SW_BLAST_DAMAGE=100
export const FIREWARRIOR_BLAST_TOWER_UNIT_DAMAGE = P3_DMG(400); // P3CONST_SW_BLAST_DAMAGE_TOWER=400
export const FIREWARRIOR_BLAST_BUILDING_WOOD_DAMAGE = 0.48;
export const FIREWARRIOR_BLAST_DAMAGE_VS_WARRIOR = P3_DMG(5); // P3CONST_SW_BLAST_DAMAGE_WARR=5
export const FIREWARRIOR_BLAST_KNOCKBACK_SPEED = 8.4;
export const FIREWARRIOR_BLAST_LAUNCH_VY = 9.2;
export const FIREWARRIOR_BLAST_FALL_DAMAGE = 1.65;
export const FIREWARRIOR_ALT_BAND_SUPER_INCR = [80, 90, 100, 110, 120, 130, 140, 150] as const; // P3 ALT_BAND_*_SUPER_INCR
export const FIREWARRIOR_ROLE_DESCRIPTION =
  'Ranged firewarrior (original: life 700, fight 60, SW blast dmg 100, fire rate 25, tower rate 100/dmg 400).';

// Preacher (original): converts enemy units by preaching
export const PREACHER_LIFE_RATING = P3_LIFE(1100); // P3CONST_LIFE_PREACH=1100
export const PREACHER_MAX_HP = PREACHER_LIFE_RATING;
export const PREACHER_FIGHT_DAMAGE = P3_DMG(60); // P3CONST_FIGHT_DAMAGE_PREACH=60
export const PREACHER_MOVE_SPEED = P3_SPEED(58); // RELIGIOUS_SPEED=58
export const PREACHER_ATTACK_COOLDOWN = 1.0;
export const PREACHER_CONV_FREQ = 200; // P3CONST_PREACHEE_CONV_FREQ
export const PREACHER_CONV_CHANCE = 3; // P3CONST_PREACHEE_CONV_CHANCE (1 in N)
export const PREACHER_ROLE_DESCRIPTION =
  'Preacher (original: life 1100, fight 60, speed 58, conv freq 200, 1-in-3 chance).';

// Spy (original): disguises and infiltrates
export const SPY_LIFE_RATING = P3_LIFE(600); // P3CONST_LIFE_SPY=600
export const SPY_MAX_HP = SPY_LIFE_RATING;
export const SPY_FIGHT_DAMAGE = P3_DMG(60); // P3CONST_FIGHT_DAMAGE_SPY=60
export const SPY_MOVE_SPEED = P3_SPEED(66); // SPY_SPEED=66
export const SPY_ATTACK_COOLDOWN = 1.0;
export const SPY_DISGUISE_DELAY = 63; // P3CONST_SPY_DISGUISE_DELAY
export const SPY_ROLE_DESCRIPTION =
  'Spy (original: life 600, fight 60, speed 66, disguise delay 63).';

// Guard tower / drum tower radii (original DT radius values)
export const GUARD_TOWER_BRAVE_DT_RADIUS = 5;
export const GUARD_TOWER_WARRIOR_DT_RADIUS = 8;
export const GUARD_TOWER_RELIGIOUS_DT_RADIUS = 5;
export const GUARD_TOWER_SPY_DT_RADIUS = 10;
export const GUARD_TOWER_SUPER_WARRIOR_DT_RADIUS = 8;
export const GUARD_TOWER_MEDICINE_MAN_DT_RADIUS = 5;
export const GUARD_RING_RADIUS = 2.35;
export const GUARD_AGGRO_RADIUS = 8.0;

// Wood chopping, building construction & Tree Regrowth / Farming mechanics
export const KNIGHT_CHOPS_PER_LOG = 4; // 4 chops per 1 log
export const KNIGHT_CHOP_DURATION = 0.85; // Seconds per chop (~3.4s per log)
export const BUILDING_CONSTRUCTION_DURATION = 4.8; // Seconds of active Knight construction after logs delivered

export const TREE_MAX_WOOD = 4;
export const TREE_REGROW_INTERVAL_SECONDS = 68; // Standing tree (1..3 logs) grows +1 log every 68s
export const TREE_STUMP_SPROUT_SECONDS = 330; // Chopped to 0 logs takes 330s (~5x longer) to sprout back
export const WOOD_PILE_DECAY_SECONDS = 95; // Unused log piles sitting on the ground decay and vanish

export const HOST_TEAM_ID = 1; // Team 1 (Host): Blue Sash on General & Knights

export const WILDMAN_TEAM_NAME = 'Nature';
export const WILDMAN_MAX_HP = 6; // Standard follower durability (killed in 1 hit by 700 fall damage)
export const WILDMAN_STRENGTH = 2; // Wildmen ("Nature" team) attack all followers & generals with Strength 2
export const WILDMAN_ATTACK_COOLDOWN = 1.15;
export const WILDMAN_AGGRO_RADIUS = 8.5;
export const WILDMAN_LEASH_RADIUS = 15.0;

export const ENEMY_LIFE_RATING = 6;
export const ENEMY_MAX_HP = ENEMY_LIFE_RATING;
export const ENEMY_STRENGTH = 3;
export const ENEMY_WEAK_SCALE = 2;
export const ENEMY_ATTACK_COOLDOWN = 0.95;

export const ENEMY_GENERAL_MAX_HP = GENERAL_LIFE_RATING; // 14 (survives 1 Blast on land)
export const ENEMY_GENERAL_BLAST_COOLDOWN = 5.5;

// General Blast Spell Physics (100x Populous HP scale: 6 -> 600, 12 -> 1200, 14 -> 1400)
export const BLAST_DIRECT_DAMAGE = 1.5; // Direct hit impact damage (~150)
export const BLAST_FALL_DAMAGE = 7.0; // 700 direct-blast falling damage (1-shots 6-HP followers; Warriors 12 & Generals 14 survive)
export const BLAST_INDIRECT_IMPACT_DAMAGE = 0.65; // Indirect splash impact damage (~65, scaled by distance)
export const BLAST_INDIRECT_FALL_DAMAGE = 3.2; // Indirect splash falling damage (~320 max, scaled by distance — distinct from direct 700)
export const BLAST_FALL_DAMAGE_DISPLAY = 700;
export const BLAST_GRAVITY = 22.0; // World units/sec^2 (~1.0s airtime)
export const BLAST_HOMING_KNOCKBACK_SPEED = 9.5; // Forward knockback away from caster
export const BLAST_HOMING_LAUNCH_VY = 10.6;
export const BLAST_SPLASH_KNOCKBACK_SPEED = 10.8; // Radial splash launch away from ground impact
export const BLAST_SPLASH_LAUNCH_VY = 10.8;
export const BLAST_SPEED_BOOST_HORIZONTAL = 12.8; // Rapid forward speed boost for allies
export const BLAST_SPEED_BOOST_VY = 8.4;
export const BLAST_GENERAL_HOSTILE_VY = 11.8; // Hang-time window for mid-air Blast Trick cancel

/**
 * Original Populous melee model (constant.dat): each unit type has
 * FIGHT_DAMAGE_* and LIFE_*. Damage is attacker-driven; no rank/defense
 * table exists in the supplied constants. We apply FIGHT_DAMAGE as the
 * per-hit base (already scaled by P3_DMG) and keep defender/group args for
 * call-site compatibility (no artificial group bonus).
 */
export function computeCombatDamage(
  attackerFightDamage: number,
  _defenderWeakScale: number,
  _attackingGroupSize = 1,
): number {
  return Math.max(0.05, attackerFightDamage);
}

export const LIGHTNING_STRIKE_DAMAGE = 999; // One-shot lethal strike on any unshielded enemy follower or Enemy General
export const LIGHTNING_KILL_RADIUS = 1.45; // Precise lethal direct-hit radius
export const LIGHTNING_SPLASH_RADIUS = 4.2; // Blast-like splash deflection radius
export const LIGHTNING_DELAY_BASE = 0.14; // Base strike delay in seconds
export const LIGHTNING_DELAY_PER_UNIT = 0.036; // Additional strike delay per world unit of cast distance
export const LIGHTNING_SPLASH_IMPACT_DAMAGE = 1.4; // Splash impact damage on hostile targets
export const LIGHTNING_SPLASH_FALL_DAMAGE = 4.5; // Splash fall damage on hostile targets (drowns instantly in water)
export const LIGHTNING_SPLASH_KNOCKBACK_SPEED = 11.2; // Strong outward splash deflection away from strike fire
export const LIGHTNING_SPLASH_LAUNCH_VY = 10.6;
export const LIGHTNING_FRIENDLY_SPLASH_SCALE = 0.35; // Reduced splash damage on friendly followers
export const LIGHTNING_FRIENDLY_DIRECT_DELAY = 0.28; // Delayed bounce timer on direct friendly hit
export const LIGHTNING_BUILDING_WOOD_DAMAGE = 1; // Ignites any building for 1 wood of damage
export const LIGHTNING_BUILDING_FIRE_DURATION = 6.5; // Seconds a struck building burns with roof flames
export const MAGICAL_SHIELD_PROTECT_RADIUS = 2.2; // Direct hit on or near a Magical Shield bounces Lightning
export const LIGHTNING_BOUNCE_MIN_DIST = 4.6;
export const LIGHTNING_BOUNCE_MAX_DIST = 7.4;
export const LIGHTNING_MAX_BOUNCES = 2;

// Earthquake ("Lakaii!") directional seismic & lava fault spell constants
export const EARTHQUAKE_RANGE = 12.0; // Range 8 tactical rating
export const EARTHQUAKE_RADIUS = 7.4;
export const EARTHQUAKE_LINE_HALF_LENGTH = 9.8; // Tighter fault line: hits ~2-3 huts in a horizontal or vertical row
export const EARTHQUAKE_LINE_HALF_WIDTH = 2.8; // Compact fault band across the seismic rift
export const EARTHQUAKE_MAX_ROW_HUTS = 3; // Destroys up to 3 huts aligned along the horizontal or vertical quake row
export const EARTHQUAKE_DURATION = 5.0; // 5 seconds of fault tremors & molten lava
export const EARTHQUAKE_UNIT_DAMAGE = 3.6;
export const EARTHQUAKE_FALL_DAMAGE = 4.6;
export const EARTHQUAKE_BUILDING_WOOD_DAMAGE = 8; // Collapses Level 1-3 huts directly along the fault row
export const EARTHQUAKE_KNOCKBACK_SPEED = 8.4;
export const EARTHQUAKE_LAUNCH_VY = 9.2;
export const EARTHQUAKE_MANA_COST = 1750; // 175,000 Populous mana display scale

export type SpellId =
  | 'convert'
  | 'blast'
  | 'ghost_army'
  | 'swarm'
  | 'landbridge'
  | 'lightning'
  | 'tornado'
  | 'flatten'
  | 'earthquake'
  | 'erode'
  | 'firestorm'
  | 'volcano';

export interface SpellDefinition {
  id: SpellId;
  name: string;
  incantation: string;
  hotkey: string;
  manaCost: number; // Internal 1/100th scale (300 initial mana = 30,000 Populous mana)
  displayManaCost: number; // Canonical Populous Wiki mana figure
  durationDisplay: string;
  maxCharges: number;
  startingCharges: number;
  rangeDisplay: number; // Tactical range rating shown in HUD (e.g. Blast = 6, Earthquake = 8)
  range: number; // World-unit cast radius shown by the mystical aura around the General
  effectRadius: number;
  cooldown: number;
  colorHex: number;
  accentColor: string;
  summary: string;
}

export const SPELL_DEFINITIONS: SpellDefinition[] = [
  {
    id: 'convert',
    name: 'Convert',
    incantation: 'Tsunama',
    hotkey: '1',
    manaCost: 100,
    displayManaCost: 10000,
    durationDisplay: '3s',
    maxCharges: 4,
    startingCharges: 2,
    rangeDisplay: 16,
    range: 20.0,
    effectRadius: 4.8,
    cooldown: 1.0,
    colorHex: 0x52d6ff,
    accentColor: '#52d6ff',
    summary:
      'Launches a long-range spirit orb ("Tsunama") lasting 3s to convert Wildmen into faithful Knights.',
  },
  {
    id: 'blast',
    name: 'Blast',
    incantation: 'Ta-ka',
    hotkey: '2',
    manaCost: 100,
    displayManaCost: 10000,
    durationDisplay: 'Instant',
    maxCharges: 4,
    startingCharges: 2,
    rangeDisplay: 6,
    range: 9.0,
    effectRadius: 3.8,
    cooldown: 1.0,
    colorHex: 0xff8c42,
    accentColor: '#ff8c42',
    summary:
      'Fast fireball ("Ta-ka") — knocks foes airborne (700 fall dmg, drowns in water) or blasts allies out of lava and forward.',
  },
  {
    id: 'ghost_army',
    name: 'Ghost Army',
    incantation: 'Tusa',
    hotkey: '3',
    manaCost: 250,
    displayManaCost: 25000,
    durationDisplay: 'Until Killed',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 10,
    range: 14.5,
    effectRadius: 4.4,
    cooldown: 1.0,
    colorHex: 0x6ff7ff,
    accentColor: '#7ef9ff',
    summary:
      'Summons 6 transparent Ghost Knights (or click a General, Warrior, or Firewarrior to summon weak ghost copies) to push foes into water and soak enemy fire.',
  },
  {
    id: 'swarm',
    name: 'Swarm',
    incantation: 'Vunaga',
    hotkey: '-',
    manaCost: 500,
    displayManaCost: 50000,
    durationDisplay: '5s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 10,
    range: 14.5,
    effectRadius: 6.4,
    cooldown: 1.0,
    colorHex: 0xd4a838,
    accentColor: '#e8c456',
    summary:
      'Unleashes a stinging insect swarm ("Vunaga") lasting 5s that flushes occupants out of Huts & Towers and panics nearby followers without lethal damage.',
  },
  {
    id: 'landbridge',
    name: 'Landbridge',
    incantation: 'Tuscatsi',
    hotkey: '4',
    manaCost: 700,
    displayManaCost: 70000,
    durationDisplay: '5s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 10,
    range: 14.5,
    effectRadius: 6.4,
    cooldown: 1.0,
    colorHex: 0x52e08a,
    accentColor: '#66f09e',
    summary:
      'Raises an earthen causeway ("Tuscatsi") from the General to the target point to bridge water or scale cliffs.',
  },
  {
    id: 'lightning',
    name: 'Lightning',
    incantation: 'Shoka',
    hotkey: '5',
    manaCost: 800,
    displayManaCost: 80000,
    durationDisplay: 'Instant',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 12,
    range: 16.5,
    effectRadius: LIGHTNING_SPLASH_RADIUS,
    cooldown: 1.0,
    colorHex: 0x74d8ff,
    accentColor: '#9cecff',
    summary:
      'Long-range sky bolt ("Shoka") — 1-shots enemies & Generals on direct hit, splashes foes away, burns trees, and ignites buildings.',
  },
  {
    id: 'tornado',
    name: 'Tornado',
    incantation: 'Joo-wai',
    hotkey: '6',
    manaCost: 1200,
    displayManaCost: 120000,
    durationDisplay: '7s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 11,
    range: 15.5,
    effectRadius: 5.8,
    cooldown: 1.0,
    colorHex: 0x8cd8ff,
    accentColor: '#a6e4ff',
    summary:
      'Conjures a roaming cyclone ("Joo-wai") lasting 7s that hurls any units skyward, uproots trees, and tears through huts in its path.',
  },
  {
    id: 'flatten',
    name: 'Flatten',
    incantation: 'Panheathu',
    hotkey: '0',
    manaCost: 1250,
    displayManaCost: 125000,
    durationDisplay: 'Instant',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 8,
    range: 12.0,
    effectRadius: 7.4,
    cooldown: 0.25,
    colorHex: 0xd8c37a,
    accentColor: '#e8d48c',
    summary:
      'Levels rugged hills & coastal shorelines ("Panheathu") into flat buildable land, or collapses narrow landbridges into the sea.',
  },
  {
    id: 'earthquake',
    name: 'Earthquake',
    incantation: 'Lakaii',
    hotkey: '7',
    manaCost: EARTHQUAKE_MANA_COST,
    displayManaCost: 175000,
    durationDisplay: '5s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 8,
    range: EARTHQUAKE_RANGE,
    effectRadius: EARTHQUAKE_RADIUS,
    cooldown: 1.0,
    colorHex: 0xff5a26,
    accentColor: '#ff7d3b',
    summary:
      'Land-only cataclysm ("Lakaii") — tears faults, collapses buildings, and leaves molten lava that kills buildability until cooled.',
  },
  {
    id: 'erode',
    name: 'Erode',
    incantation: 'Kwa-sa',
    hotkey: '=',
    manaCost: 2100,
    displayManaCost: 210000,
    durationDisplay: '5s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 8,
    range: 12.0,
    effectRadius: 7.8,
    cooldown: 1.0,
    colorHex: 0x5c9be0,
    accentColor: '#7cb8ff',
    summary:
      'Gradually weathers & sinks land unevenly over 5s ("Kwa-sa") — undermines foundations so huts split & collapse, submerges shorelines to drown units, cuts narrow landbridges, or softens steep cliffs into paths. Compounds after Earthquake!',
  },
  {
    id: 'firestorm',
    name: 'Firestorm',
    incantation: 'Firo',
    hotkey: '8',
    manaCost: 2400,
    displayManaCost: 240000,
    durationDisplay: '6s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 12,
    range: 16.5,
    effectRadius: 9.5,
    cooldown: 1.0,
    colorHex: 0xff6a2b,
    accentColor: '#ff8a4c',
    summary:
      'Unleashes a 6s barrage of blazing meteors ("Firo") over a wide zone — scorching units, burning trees, and knocking buildings down.',
  },
  {
    id: 'volcano',
    name: 'Volcano',
    incantation: 'Paarataankaa',
    hotkey: '9',
    manaCost: 3500,
    displayManaCost: 350000,
    durationDisplay: '8s',
    maxCharges: 4,
    startingCharges: 0,
    rangeDisplay: 10,
    range: 14.5,
    effectRadius: 10.5,
    cooldown: 1.0,
    colorHex: 0xff3b26,
    accentColor: '#ff6647',
    summary:
      'Land-only eruption ("Paarataankaa") — raises a volcanic peak shooting fireballs, then pours molten lava all around, destroying huts and leaving land unusable until cooled.',
  },
];

export const SPELL_BY_ID: Record<SpellId, SpellDefinition> = {
  convert: SPELL_DEFINITIONS[0],
  blast: SPELL_DEFINITIONS[1],
  ghost_army: SPELL_DEFINITIONS[2],
  swarm: SPELL_DEFINITIONS[3],
  landbridge: SPELL_DEFINITIONS[4],
  lightning: SPELL_DEFINITIONS[5],
  tornado: SPELL_DEFINITIONS[6],
  flatten: SPELL_DEFINITIONS[7],
  earthquake: SPELL_DEFINITIONS[8],
  erode: SPELL_DEFINITIONS[9],
  firestorm: SPELL_DEFINITIONS[10],
  volcano: SPELL_DEFINITIONS[11],
};


