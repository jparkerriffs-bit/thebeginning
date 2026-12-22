export type RiftTeam = 'blue' | 'red';
export type RiftLane = 'top' | 'mid' | 'bot';
export type RiftSpellId = 'raise' | 'sink' | 'landbridge' | 'flatten' | 'cataclysm';
export type CataclysmRelicType = 'volcano' | 'earthquake';
export type ShamanStyleId = 'tidecaller' | 'pyromancer' | 'geomancer' | 'stormweaver';

export interface ShamanStyleSpec {
  id: ShamanStyleId;
  name: string;
  title: string;
  cloakHex: number;
  accentHex: number;
  staffGlowHex: number;
  swatchCss: string;
}

export const SHAMAN_STYLES: readonly ShamanStyleSpec[] = [
  {
    id: 'tidecaller',
    name: 'Tidecaller',
    title: 'Oceanic Mystic',
    cloakHex: 0x1d4ed8,
    accentHex: 0x38bdf8,
    staffGlowHex: 0x22d3ee,
    swatchCss: '#38bdf8',
  },
  {
    id: 'pyromancer',
    name: 'Sunfire',
    title: 'Volcanic Shaman',
    cloakHex: 0x9a3412,
    accentHex: 0xf59e0b,
    staffGlowHex: 0xfb923c,
    swatchCss: '#f59e0b',
  },
  {
    id: 'geomancer',
    name: 'Earthbinder',
    title: 'Tectonic Sage',
    cloakHex: 0x166534,
    accentHex: 0x4ade80,
    staffGlowHex: 0x86efac,
    swatchCss: '#4ade80',
  },
  {
    id: 'stormweaver',
    name: 'Galeweaver',
    title: 'Tempest Oracle',
    cloakHex: 0x5b21b6,
    accentHex: 0xc084fc,
    staffGlowHex: 0xe879f9,
    swatchCss: '#c084fc',
  },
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
  kind: 'blue_shaman' | 'red_shaman' | 'blue_tower' | 'red_tower' | 'blue_nexus' | 'red_nexus' | 'blue_minion' | 'red_minion' | 'objective';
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
  seaLevel: number;
  activeSpell: RiftSpellId | null;
  shamanStyle: ShamanStyleId;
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
