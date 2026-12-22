import type { GeneralSpriteVariant } from '../generalSprites';

export type RiftTeam = 'blue' | 'red';
export type RiftLane = 'top' | 'mid' | 'bot';
export type RiftSpellId = 'blast' | 'lightning' | 'landbridge' | 'erode' | 'cataclysm';
export type CataclysmRelicType = 'volcano' | 'earthquake';

export interface RiftShamanOption {
  variant: GeneralSpriteVariant;
  name: string;
  swatchCss: string;
}

export const RIFT_SHAMAN_OPTIONS: readonly RiftShamanOption[] = [
  { variant: 'blue', name: 'Water Shaman', swatchCss: '#38bdf8' },
  { variant: 'red', name: 'Crimson Shaman', swatchCss: '#ef4444' },
  { variant: 'green_wizard', name: 'Forest Shaman', swatchCss: '#22c55e' },
  { variant: 'sunlight_wizard', name: 'Sunlight Shaman', swatchCss: '#eab308' },
  { variant: 'black_wizard', name: 'Dark Shaman', swatchCss: '#a855f7' },
  { variant: 'solar_warlord', name: 'Solar Warlord', swatchCss: '#f97316' },
];

export interface RiftSpellHudItem {
  id: RiftSpellId;
  hotkey: string;
  name: string;
  shortDesc: string;
  manaCost: number;
  cooldownSec: number;
  maxCooldownSec: number;
  available: boolean;
  relicType?: CataclysmRelicType | null;
}

export interface RiftMinimapDot {
  x: number;
  z: number;
  kind:
    | 'blue_shaman'
    | 'red_shaman'
    | 'blue_tower'
    | 'red_tower'
    | 'blue_nexus'
    | 'red_nexus'
    | 'blue_minion'
    | 'red_minion'
    | 'objective';
  label?: string;
}

export interface RiftObjectivesHud {
  stoneHead: {
    charge: number;
    channelingTeam: RiftTeam | null;
    cooldownSec: number;
    x: number;
    z: number;
  };
  vault: {
    hp: number;
    maxHp: number;
    alive: boolean;
    respawnSec: number;
    x: number;
    z: number;
  };
  swampAltar: {
    hp: number;
    maxHp: number;
    alive: boolean;
    respawnSec: number;
    surgeCount: number;
    x: number;
    z: number;
  };
  windTotem: {
    owner: RiftTeam | null;
    captureProgress: number;
    capturingTeam: RiftTeam | null;
    respawnSec: number;
    x: number;
    z: number;
  };
  earthShrine: {
    owner: RiftTeam | null;
    captureProgress: number;
    capturingTeam: RiftTeam | null;
    respawnSec: number;
    x: number;
    z: number;
  };
  wildmenAliveCamps: number;
  wildmenTotalCamps: number;
}

export interface ShamansRiftHudSnapshot {
  elapsedSec: number;
  matchResult: 'playing' | 'victory' | 'defeat';
  seaLevelDelta: number;
  activeSpell: RiftSpellId | null;
  shamanVariant: GeneralSpriteVariant;
  nextWaveSec: number;
  waveNumber: number;
  blueTowersLeft: number;
  redTowersLeft: number;
  blueNexusHp: number;
  blueNexusMaxHp: number;
  redNexusHp: number;
  redNexusMaxHp: number;
  player: {
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    level: number;
    xp: number;
    xpToNext: number;
    alive: boolean;
    respawnSec: number;
    kills: number;
    deaths: number;
    cs: number;
    elevation: number;
    attackRange: number;
    baseAttackRange: number;
    windBuffSec: number;
    earthBuffSec: number;
    tidalWavesLeft: number;
    relic: CataclysmRelicType | null;
  };
  enemyShaman: {
    hp: number;
    maxHp: number;
    level: number;
    alive: boolean;
    respawnSec: number;
    kills: number;
  };
  spells: RiftSpellHudItem[];
  objectives: RiftObjectivesHud;
  banner: {
    text: string;
    tone: 'info' | 'blue' | 'red' | 'gold';
    id: number;
  } | null;
  minimapDots: RiftMinimapDot[];
}
