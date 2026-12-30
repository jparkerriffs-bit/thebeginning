export type BuildingKind =
  | 'hut'
  | 'guard_tower'
  | 'warrior_hut'
  | 'firewarrior_hut'
  | 'fence'
  | 'gate';

export type BuildingTeam = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type GuardTowerGarrisonRole =
  | 'general'
  | 'knight'
  | 'warrior'
  | 'firewarrior';

export interface HutOccupantSnapshot {
  id: string;
  role: GuardTowerGarrisonRole;
  label: string;
  portraitUrl: string;
  selected: boolean;
  hp: number;
  maxHp: number;
}

export interface HutHoverSnapshot {
  id: string;
  kind: BuildingKind;
  team: BuildingTeam;
  stage: 0 | 1 | 2 | 3;
  screenX: number;
  screenY: number;
  occupants: number;
  maxOccupants: number;
  occupantList: HutOccupantSnapshot[];
  knightPortraitUrl: string;
  queuedTrainees: number;
  breedingPct: number;
  upgradePct: number;
  trainingPct: number;
  constructionPct: number;
  occupantMultiplier: number;
  popCapBonus: number;
  frontWoodCount: number;
  frontWoodRequired: number;
  restingManaMultiplier: number;
  woodDelivered: number;
  woodRequired: number;
  blockedByPeople: boolean;
  woodHp: number;
  maxWoodHp: number;
  onFire: boolean;
  alarmActive: boolean;
  garrisonRole: GuardTowerGarrisonRole | null;
  gateOpen: boolean;
  orientation: 'horizontal' | 'vertical';
}

export interface SelectedHutSnapshot {
  id: string;
  kind: BuildingKind;
  team: BuildingTeam;
  stage: 0 | 1 | 2 | 3;
  occupants: number;
  maxOccupants: number;
  queuedTrainees: number;
  breedingPct: number;
  upgradePct: number;
  trainingPct: number;
  constructionPct: number;
  frontWoodCount: number;
  frontWoodRequired: number;
  blockedByPeople: boolean;
  alarmActive: boolean;
  garrisonRole: GuardTowerGarrisonRole | null;
  gateOpen: boolean;
  orientation: 'horizontal' | 'vertical';
  woodDelivered: number;
  woodRequired: number;
  woodHp: number;
  maxWoodHp: number;
  onFire: boolean;
}
