import type { TimeOfDay, WeatherConfig } from './types';

export type WeatherKind = 'clear' | 'rain' | 'thunder' | 'snow';

export type ClimateArchetype =
  | 'temperate'
  | 'alpine'
  | 'volcanic'
  | 'coastal'
  | 'arid'
  | 'twilight';

export interface LevelAtmosphereProfile {
  archetype: ClimateArchetype;
  /** Continuous solar phase in [0, 4): 0 = dawn, 1 = day, 2 = dusk, 3 = night. */
  initialPhase: number;
  /** Initial weather state when the level opens. */
  initialWeather: WeatherKind;
  /** Phase units advanced per second (full 4-phase day-night cycle = 4 / cycleSpeed). */
  cycleSpeed: number;
  /** Relative weights for next weather transitions. */
  weatherWeights: Record<WeatherKind, number>;
  /** Min/max seconds between weather evaluations inside the level. */
  weatherMinDuration: number;
  weatherMaxDuration: number;
  /** Initial ground snow cover (0..0.78) so snowy levels start authentically frosted. */
  initialSnowCover: number;
  /** Initial ground wetness (0..0.92) so rainy levels start authentically wet. */
  initialRainWetness: number;
}

export interface DynamicAtmosphereSnapshot {
  /** Continuous solar phase in [0, 4): 0 = dawn, 1 = day, 2 = dusk, 3 = night. */
  phase: number;
  /** Nearest named time of day. */
  timeOfDay: TimeOfDay;
  /** Active weather kind. */
  weatherKind: WeatherKind;
  /** Concrete weather flags for SphericalWeatherSystem. */
  weatherConfig: WeatherConfig;
  /** Active climate archetype. */
  archetype: ClimateArchetype;
}

/** Ordered cycle matching continuous phase 0 -> 1 -> 2 -> 3 -> 4(0). */
export const TIME_CYCLE_ORDER: readonly TimeOfDay[] = [
  'dawn',
  'day',
  'dusk',
  'night',
];

export function weatherKindToConfig(kind: WeatherKind): WeatherConfig {
  switch (kind) {
    case 'clear':
      return { rain: false, thunder: false, snow: false };
    case 'rain':
      return { rain: true, thunder: false, snow: false };
    case 'thunder':
      return { rain: true, thunder: true, snow: false };
    case 'snow':
      return { rain: false, thunder: false, snow: true };
  }
}

export function phaseToNearestTimeOfDay(phase: number): TimeOfDay {
  const wrapped = ((phase % 4) + 4) % 4;
  const idx = Math.round(wrapped) % 4;
  return TIME_CYCLE_ORDER[idx];
}

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Curated starting moods for the 25-level Classic Campaign so every level feels distinct. */
const CLASSIC_LEVEL_PRESETS: Record<
  string,
  { archetype: ClimateArchetype; phase: number; weather: WeatherKind }
> = {
  'the journey begins': { archetype: 'temperate', phase: 0.15, weather: 'clear' },
  'night falls': { archetype: 'twilight', phase: 2.45, weather: 'clear' },
  'crisis of faith': { archetype: 'temperate', phase: 0.95, weather: 'rain' },
  'combined forces': { archetype: 'temperate', phase: 1.05, weather: 'clear' },
  'death from above': { archetype: 'volcanic', phase: 2.05, weather: 'thunder' },
  'building bridges': { archetype: 'coastal', phase: 0.2, weather: 'rain' },
  'unseen enemy': { archetype: 'twilight', phase: 3.0, weather: 'rain' },
  'continental divide': { archetype: 'coastal', phase: 1.1, weather: 'clear' },
  'fire in the mist': { archetype: 'volcanic', phase: 2.15, weather: 'rain' },
  'from the depths': { archetype: 'alpine', phase: 0.25, weather: 'snow' },
  'treacherous souls': { archetype: 'twilight', phase: 2.95, weather: 'thunder' },
  'an easy target': { archetype: 'arid', phase: 1.15, weather: 'clear' },
  'aerial bombardment': { archetype: 'coastal', phase: 1.95, weather: 'rain' },
  'attacked from all sides': { archetype: 'coastal', phase: 0.1, weather: 'thunder' },
  'incarcerated': { archetype: 'twilight', phase: 3.15, weather: 'clear' },
  'bloodlust': { archetype: 'volcanic', phase: 2.1, weather: 'thunder' },
  'middle ground': { archetype: 'alpine', phase: 1.0, weather: 'snow' },
  'head hunter': { archetype: 'twilight', phase: 2.85, weather: 'rain' },
  'unlikely allies': { archetype: 'temperate', phase: 0.3, weather: 'clear' },
  'archipelago': { archetype: 'coastal', phase: 1.2, weather: 'rain' },
  'fractured earth': { archetype: 'volcanic', phase: 2.0, weather: 'clear' },
  'solo': { archetype: 'alpine', phase: 3.05, weather: 'snow' },
  'inferno': { archetype: 'volcanic', phase: 2.2, weather: 'thunder' },
  "journey's end": { archetype: 'volcanic', phase: 2.9, weather: 'thunder' },
  'the beginning': { archetype: 'temperate', phase: 0.05, weather: 'clear' },
};

const ARCHETYPE_WEIGHTS: Record<ClimateArchetype, Record<WeatherKind, number>> = {
  temperate: { clear: 0.42, rain: 0.28, thunder: 0.16, snow: 0.14 },
  alpine: { clear: 0.34, rain: 0.08, thunder: 0.1, snow: 0.48 },
  volcanic: { clear: 0.32, rain: 0.26, thunder: 0.38, snow: 0.04 },
  coastal: { clear: 0.36, rain: 0.34, thunder: 0.24, snow: 0.06 },
  arid: { clear: 0.72, rain: 0.12, thunder: 0.16, snow: 0.0 },
  twilight: { clear: 0.38, rain: 0.3, thunder: 0.22, snow: 0.1 },
};

/** Varied realistic presets for skirmish/default Pressured Point matches so replays stay fresh. */
const SKIRMISH_VARIATIONS: readonly {
  archetype: ClimateArchetype;
  phase: number;
  weather: WeatherKind;
}[] = [
  { archetype: 'coastal', phase: 0.15, weather: 'clear' },
  { archetype: 'temperate', phase: 1.0, weather: 'rain' },
  { archetype: 'twilight', phase: 2.05, weather: 'clear' },
  { archetype: 'alpine', phase: 0.35, weather: 'snow' },
  { archetype: 'coastal', phase: 2.9, weather: 'thunder' },
  { archetype: 'temperate', phase: 1.25, weather: 'clear' },
  { archetype: 'twilight', phase: 3.1, weather: 'rain' },
  { archetype: 'alpine', phase: 2.1, weather: 'snow' },
];

let skirmishRotationCounter = Math.floor(Math.random() * SKIRMISH_VARIATIONS.length);

function inferArchetypeFromName(lowerName: string, hash: number): ClimateArchetype {
  if (/snow|ice|frost|glacier|winter|frozen|tundra|arctic|blizzard|alpine/.test(lowerName)) {
    return 'alpine';
  }
  if (/fire|inferno|volcan|lava|blood|ash|hell|doom|ember|magma/.test(lowerName)) {
    return 'volcanic';
  }
  if (/desert|dune|sand|oasis|canyon|sahara|sun/.test(lowerName)) {
    return 'arid';
  }
  if (/night|moon|dusk|shadow|eclipse|dark|twilight|midnight|ghost/.test(lowerName)) {
    return 'twilight';
  }
  if (/island|archipelago|sea|ocean|coast|storm|tempest|bay|atoll|harbor|tide/.test(lowerName)) {
    return 'coastal';
  }
  const pool: ClimateArchetype[] = [
    'temperate',
    'coastal',
    'alpine',
    'twilight',
    'volcanic',
    'arid',
  ];
  return pool[hash % pool.length];
}

function buildProfile(
  archetype: ClimateArchetype,
  initialPhase: number,
  initialWeather: WeatherKind,
): LevelAtmosphereProfile {
  return {
    archetype,
    initialPhase: ((initialPhase % 4) + 4) % 4,
    initialWeather,
    // ~2m 15s per phase -> ~9 minutes for a full dawn -> day -> dusk -> night -> dawn cycle
    cycleSpeed: 1 / 135,
    weatherWeights: { ...ARCHETYPE_WEIGHTS[archetype] },
    weatherMinDuration: 62,
    weatherMaxDuration: 118,
    initialSnowCover: initialWeather === 'snow' ? 0.56 : 0,
    initialRainWetness:
      initialWeather === 'rain' || initialWeather === 'thunder' ? 0.65 : 0,
  };
}

/**
 * Resolves a realistic, level-specific starting atmosphere and climate profile.
 * Named Classic Campaign levels get curated thematic openings; Pressured Point
 * rotates freshly across matches; custom/community levels derive distinct
 * atmospheres from their name & climate cues.
 */
export function resolveLevelAtmosphereProfile(
  levelName: string,
): LevelAtmosphereProfile {
  const cleanName = (levelName || 'Custom World').trim();
  const lower = cleanName.toLowerCase().replace(/\.(dat|json|planet)$/i, '');

  const classic = CLASSIC_LEVEL_PRESETS[lower];
  if (classic) {
    return buildProfile(classic.archetype, classic.phase, classic.weather);
  }

  if (lower.includes('pressured')) {
    const pick =
      SKIRMISH_VARIATIONS[skirmishRotationCounter % SKIRMISH_VARIATIONS.length];
    skirmishRotationCounter = (skirmishRotationCounter + 1) % SKIRMISH_VARIATIONS.length;
    return buildProfile(pick.archetype, pick.phase, pick.weather);
  }

  const h = hashString(lower);
  const rand = mulberry32(h ^ 0x9e3779b9);
  const archetype = inferArchetypeFromName(lower, h);

  // Pick a distinct starting time of day appropriate to the climate
  let initialPhase: number;
  if (archetype === 'twilight') {
    const opts = [2.05, 2.65, 3.05, 0.1];
    initialPhase = opts[Math.floor(rand() * opts.length)];
  } else if (archetype === 'volcanic') {
    const opts = [1.95, 2.25, 2.9, 0.15];
    initialPhase = opts[Math.floor(rand() * opts.length)];
  } else if (archetype === 'arid') {
    const opts = [0.25, 1.05, 1.85, 3.15];
    initialPhase = opts[Math.floor(rand() * opts.length)];
  } else {
    const opts = [0.15, 0.95, 2.0, 3.0];
    initialPhase = opts[Math.floor(rand() * opts.length)] + (rand() - 0.5) * 0.25;
  }

  // Pick starting weather from climate weights
  const weights = ARCHETYPE_WEIGHTS[archetype];
  const roll = rand();
  let acc = 0;
  let initialWeather: WeatherKind = 'clear';
  for (const kind of ['clear', 'rain', 'thunder', 'snow'] as const) {
    acc += weights[kind];
    if (roll <= acc) {
      initialWeather = kind;
      break;
    }
  }

  return buildProfile(archetype, initialPhase, initialWeather);
}

/**
 * Stateful in-level dynamic time-of-day and weather director.
 * Smoothly advances the solar phase and transitions weather organically
 * according to natural meteorological progressions (e.g. clear -> rain -> thunder -> rain -> clear).
 */
export class DynamicAtmosphereController {
  private readonly profile: LevelAtmosphereProfile;
  private phase: number;
  private weatherKind: WeatherKind;
  private nextWeatherTimer: number;
  private rng: () => number;

  constructor(profile: LevelAtmosphereProfile, seedSalt = Date.now()) {
    this.profile = profile;
    this.phase = profile.initialPhase;
    this.weatherKind = profile.initialWeather;
    this.rng = mulberry32((seedSalt ^ Math.floor(profile.initialPhase * 10007)) >>> 0);
    // First weather shift arrives slightly earlier (48–85s) so players notice living skies during a match
    this.nextWeatherTimer = 48 + this.rng() * 37;
  }

  public getProfile(): LevelAtmosphereProfile {
    return this.profile;
  }

  public getSnapshot(): DynamicAtmosphereSnapshot {
    return {
      phase: this.phase,
      timeOfDay: phaseToNearestTimeOfDay(this.phase),
      weatherKind: this.weatherKind,
      weatherConfig: weatherKindToConfig(this.weatherKind),
      archetype: this.profile.archetype,
    };
  }

  /**
   * Advances time-of-day and weather timers.
   * Returns true if the active weather kind changed on this step.
   */
  public update(dt: number): boolean {
    if (dt <= 0) return false;
    this.phase = (this.phase + dt * this.profile.cycleSpeed) % 4;
    if (this.phase < 0) this.phase += 4;

    this.nextWeatherTimer -= dt;
    if (this.nextWeatherTimer > 0) {
      return false;
    }

    const span = this.profile.weatherMaxDuration - this.profile.weatherMinDuration;
    this.nextWeatherTimer =
      this.profile.weatherMinDuration + this.rng() * Math.max(10, span);

    const prev = this.weatherKind;
    this.weatherKind = this.pickNextWeather(prev);
    return this.weatherKind !== prev;
  }

  private pickNextWeather(current: WeatherKind): WeatherKind {
    const base = this.profile.weatherWeights;
    const w: Record<WeatherKind, number> = {
      clear: base.clear,
      rain: base.rain,
      thunder: base.thunder,
      snow: base.snow,
    };

    // Slight diurnal realism: night/dawn are cooler (more snow/mist potential), midday slightly clearer
    const isCoolHours = this.phase > 2.4 || this.phase < 0.45;
    if (isCoolHours && w.snow > 0) {
      w.snow *= 1.35;
    } else if (!isCoolHours && this.profile.archetype !== 'alpine') {
      w.clear *= 1.18;
    }

    // Natural meteorological transition matrix (avoid jarring blizzard <-> lightning snaps)
    if (current === 'clear') {
      // Clear skies tend to build into rain or snow, or stay clear a bit longer
      w.clear *= 0.45;
      w.rain *= 1.35;
      w.snow *= 1.3;
      w.thunder *= this.profile.archetype === 'volcanic' ? 1.15 : 0.45;
    } else if (current === 'rain') {
      // Rain either intensifies into thunder, clears into sunshine, or lingers
      w.clear *= 1.35;
      w.thunder *= 1.45;
      w.rain *= 0.35;
      w.snow *= this.profile.archetype === 'alpine' ? 1.2 : 0.25;
    } else if (current === 'thunder') {
      // Thunderstorms naturally ease back to rain or break open to clear skies
      w.rain *= 1.45;
      w.clear *= 1.3;
      w.thunder *= 0.22;
      w.snow *= 0.05;
    } else if (current === 'snow') {
      // Snow gently clears into crisp sunshine/moonlight or lingers in alpine climates
      w.clear *= 1.55;
      w.snow *= this.profile.archetype === 'alpine' ? 0.55 : 0.25;
      w.rain *= 0.25;
      w.thunder *= 0.08;
    }

    const total = w.clear + w.rain + w.thunder + w.snow;
    if (total <= 1e-6) return 'clear';

    const roll = this.rng() * total;
    let acc = 0;
    for (const kind of ['clear', 'rain', 'thunder', 'snow'] as const) {
      acc += w[kind];
      if (roll <= acc) return kind;
    }
    return 'clear';
  }
}
