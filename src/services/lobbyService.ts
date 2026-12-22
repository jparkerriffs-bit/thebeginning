import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CREATOR_EMAIL,
  getDefaultRankForEmail,
  RankIconId,
  RankTitle,
} from '../components/RankIcon';

import { GeneralSpriteVariant } from '../game/generalSprites';
import { ARMAGEDDON_MAP_NAME } from '../game/armageddonChallenge';

export type HutMapName = string;
export type HutMapPack = 'Bastion Ridge Official' | 'Community Maps';
export type HutGameVersion = '1.0';
export type StaffRoleId =
  | 'none'
  | 'admin'
  | 'map_pack_admin'
  | 'tribal_admin'
  | 'moderator';

export const STAFF_ROLE_LABEL: Record<StaffRoleId, string> = {
  none: '',
  admin: 'Admin',
  map_pack_admin: 'Map Pack Admin',
  tribal_admin: 'Tribal Admin',
  moderator: 'Moderator',
};
export type HutModId =
  | 'fast_mana'
  | 'all_spells'
  | 'no_towers'
  | 'sudden_death';
export type TribeColorId =
  | 'blue'
  | 'red'
  | 'yellow'
  | 'green'
  | 'solar'
  | 'jade'
  | 'dread'
  | 'glacier';
export type HutStatus = 'open' | 'staging' | 'launched' | 'closed';

export type StagingGeneralPick = GeneralSpriteVariant | '';
export type StagingGenerals8 = [
  StagingGeneralPick,
  StagingGeneralPick,
  StagingGeneralPick,
  StagingGeneralPick,
  StagingGeneralPick,
  StagingGeneralPick,
  StagingGeneralPick,
  StagingGeneralPick,
];
export type StagingBool8 = [
  boolean,
  boolean,
  boolean,
  boolean,
  boolean,
  boolean,
  boolean,
  boolean,
];
export type StagingPings8 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export const DEFAULT_STAGING_GENERALS: Readonly<StagingGenerals8> = [
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
];
export const DEFAULT_STAGING_BOOLS: Readonly<StagingBool8> = [
  false,
  false,
  false,
  false,
  false,
  false,
  false,
  false,
];
export const DEFAULT_STAGING_PINGS: Readonly<StagingPings8> = [
  0, 0, 0, 0, 0, 0, 0, 0,
];

const VALID_STAGING_GENERALS = new Set<string>([
  'black_wizard',
  'red',
  'sunlight_wizard',
  'green_wizard',
  'solar_warlord',
  'jade_oracle',
  'iron_dreadlord',
  'glacier_sovereign',
  'arcane_sage',
  'thor',
  'azure_general',
  'void_sovereign',
]);

export function generalVariantToTribeColor(
  variant: GeneralSpriteVariant,
): TribeColorId {
  switch (variant) {
    case 'red':
      return 'red';
    case 'sunlight_wizard':
    case 'arcane_sage':
      return 'yellow';
    case 'green_wizard':
      return 'green';
    case 'solar_warlord':
      return 'solar';
    case 'jade_oracle':
      return 'jade';
    case 'iron_dreadlord':
    case 'void_sovereign':
      return 'dread';
    case 'glacier_sovereign':
    case 'azure_general':
      return 'glacier';
    case 'thor':
    case 'black_wizard':
    case 'blue':
    default:
      return 'blue';
  }
}

export const HUT_MAP_PACKS: readonly HutMapPack[] = [
  'Bastion Ridge Official',
  'Community Maps',
];

export const HUT_MAPS: readonly string[] = [
  'Pressured Point',
];

export const HUT_GAME_VERSIONS: readonly HutGameVersion[] = [
  '1.0',
];

export const HUT_MOD_OPTIONS: ReadonlyArray<{
  id: HutModId;
  label: string;
  description: string;
}> = [
  {
    id: 'fast_mana',
    label: 'Fast Mana',
    description: 'Accelerated shaman spell recharge rate',
  },
  {
    id: 'all_spells',
    label: 'All Spells',
    description: 'Unlock the full spellbook at match start',
  },
  {
    id: 'no_towers',
    label: 'No Guard Towers',
    description: 'Disable defensive watchtower construction',
  },
  {
    id: 'sudden_death',
    label: 'Sudden Death',
    description: 'Shamans cannot reincarnate once slain',
  },
];

export type SlotColors8 = [
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
];

/** 0 = FFA (hostile to all), 1..4 = Alliance Groups A, B, C, D */
export type AllianceGroupId = 0 | 1 | 2 | 3 | 4;

export type SlotAlliances8 = [
  AllianceGroupId,
  AllianceGroupId,
  AllianceGroupId,
  AllianceGroupId,
  AllianceGroupId,
  AllianceGroupId,
  AllianceGroupId,
  AllianceGroupId,
];

export const DEFAULT_SLOT_ALLIANCES: Readonly<SlotAlliances8> = [
  0, 0, 0, 0, 0, 0, 0, 0,
];

/** Map spawn index 0..7 (displayed as Spawn 1..8) assigned to each tribe seat 0..7 */
export type SpawnSlotIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type SlotSpawns8 = [
  SpawnSlotIndex,
  SpawnSlotIndex,
  SpawnSlotIndex,
  SpawnSlotIndex,
  SpawnSlotIndex,
  SpawnSlotIndex,
  SpawnSlotIndex,
  SpawnSlotIndex,
];

export const DEFAULT_SLOT_SPAWNS: Readonly<SlotSpawns8> = [
  0, 1, 2, 3, 4, 5, 6, 7,
];

export const ALLIANCE_GROUP_META: Record<
  AllianceGroupId,
  { label: string; short: string; badgeClass: string; hex: string }
> = {
  0: {
    label: 'Free-For-All',
    short: 'FFA',
    badgeClass: 'border-white/15 bg-white/5 text-[#8ca3bc]',
    hex: '#8ca3bc',
  },
  1: {
    label: 'Alliance A',
    short: 'A',
    badgeClass: 'border-[#5ce1ff]/70 bg-[#0f2e42] text-[#8be9ff]',
    hex: '#5ce1ff',
  },
  2: {
    label: 'Alliance B',
    short: 'B',
    badgeClass: 'border-[#f6c959]/75 bg-[#33270d] text-[#ffe187]',
    hex: '#f6c959',
  },
  3: {
    label: 'Alliance C',
    short: 'C',
    badgeClass: 'border-[#4ade80]/70 bg-[#0e2e1d] text-[#86efac]',
    hex: '#4ade80',
  },
  4: {
    label: 'Alliance D',
    short: 'D',
    badgeClass: 'border-[#f472b6]/70 bg-[#361327] text-[#fbcfe8]',
    hex: '#f472b6',
  },
};

export const DEFAULT_SLOT_COLORS: readonly [
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
  TribeColorId,
] = ['blue', 'red', 'yellow', 'green', 'solar', 'jade', 'dread', 'glacier'];

export const TRIBE_COLOR_META: Record<
  TribeColorId,
  {
    label: string;
    generalName: string;
    generalVariant: GeneralSpriteVariant;
    hex: string;
    teamNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  }
> = {
  blue: {
    label: 'Blue',
    generalName: 'Water Shaman',
    generalVariant: 'black_wizard',
    hex: '#3b82f6',
    teamNumber: 1,
  },
  red: {
    label: 'Red',
    generalName: 'Red General',
    generalVariant: 'red',
    hex: '#ef4444',
    teamNumber: 2,
  },
  yellow: {
    label: 'Yellow',
    generalName: 'Sunlight Wizard',
    generalVariant: 'sunlight_wizard',
    hex: '#facc15',
    teamNumber: 3,
  },
  green: {
    label: 'Green',
    generalName: 'Loki',
    generalVariant: 'green_wizard',
    hex: '#22c55e',
    teamNumber: 4,
  },
  solar: {
    label: 'Solar',
    generalName: 'Solar Warlord',
    generalVariant: 'solar_warlord',
    hex: '#ff9d2e',
    teamNumber: 5,
  },
  jade: {
    label: 'Jade',
    generalName: 'Jade Oracle',
    generalVariant: 'jade_oracle',
    hex: '#1de6b8',
    teamNumber: 6,
  },
  dread: {
    label: 'Iron',
    generalName: 'Iron Dreadlord',
    generalVariant: 'iron_dreadlord',
    hex: '#e84a90',
    teamNumber: 7,
  },
  glacier: {
    label: 'Jotunn',
    generalName: 'Jotunn God of Ice & Snow',
    generalVariant: 'glacier_sovereign',
    hex: '#5ce1ff',
    teamNumber: 8,
  },
};

export const GRADE_RANK_ORDER: readonly RankIconId[] = [
  'initiate',
  'brave',
  'spy',
  'warrior',
  'preacher',
  'firewarrior',
  'high_shaman',
];

export function getGradeIndexForIcon(iconId: RankIconId): number {
  if (iconId === 'creator' || iconId === 'yellow_shaman') return 6;
  const idx = GRADE_RANK_ORDER.indexOf(iconId);
  return idx >= 0 ? idx : 1;
}

const VALID_MAP_PACKS = new Set<string>(HUT_MAP_PACKS);
const VALID_VERSIONS = new Set<string>(HUT_GAME_VERSIONS);
const VALID_MODS = new Set<string>(HUT_MOD_OPTIONS.map((m) => m.id));
const VALID_COLORS = new Set<string>(DEFAULT_SLOT_COLORS);

export interface LobbyPlayer {
  uid: string;
  displayName: string;
  rank: RankTitle;
  iconId: RankIconId;
  staffRole?: StaffRoleId;
  online: boolean;
  inGame?: boolean;
  inGameHutId?: string | null;
  inGameMapName?: string;
  muted: boolean;
  banned: boolean;
  chatWarnings?: number;
  mutedUntilMs?: number;
  currentHutId: string | null;
  clanId?: string | null;
  clanTag?: string;
  updatedAt: Timestamp | null;
}

export function sanitizeStaffRole(raw: unknown): StaffRoleId {
  if (
    raw === 'admin' ||
    raw === 'map_pack_admin' ||
    raw === 'tribal_admin' ||
    raw === 'moderator'
  ) {
    return raw;
  }
  return 'none';
}

export function canModerateMatchMaker(
  profile: LobbyPlayer | null | undefined,
  isCreator: boolean,
): boolean {
  if (isCreator) return true;
  if (!profile) return false;
  return (
    profile.iconId === 'creator' ||
    profile.staffRole === 'admin' ||
    profile.staffRole === 'moderator'
  );
}

export function canAssignStaffRoles(
  profile: LobbyPlayer | null | undefined,
  isCreator: boolean,
): boolean {
  if (isCreator) return true;
  if (!profile) return false;
  return profile.iconId === 'creator' || profile.staffRole === 'admin';
}

export function canReviewMapSubmissions(
  profile: LobbyPlayer | null | undefined,
  isCreator: boolean,
): boolean {
  if (isCreator) return true;
  if (!profile) return false;
  return (
    profile.iconId === 'creator' ||
    profile.staffRole === 'admin' ||
    profile.staffRole === 'map_pack_admin'
  );
}

export function canReviewClanSubmissions(
  profile: LobbyPlayer | null | undefined,
  isCreator: boolean,
): boolean {
  if (isCreator) return true;
  if (!profile) return false;
  return (
    profile.iconId === 'creator' ||
    profile.staffRole === 'admin' ||
    profile.staffRole === 'tribal_admin'
  );
}

export function hasStaffInboxAccess(
  profile: LobbyPlayer | null | undefined,
  isCreator: boolean,
): boolean {
  return (
    canReviewMapSubmissions(profile, isCreator) ||
    canReviewClanSubmissions(profile, isCreator)
  );
}

export function sanitizeOptionalClanTag(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  return cleaned.length >= 2 ? cleaned : '';
}

function normalizeLobbyPlayer(
  raw: Partial<LobbyPlayer> & { uid: string },
): LobbyPlayer {
  return {
    uid: raw.uid,
    displayName: raw.displayName ?? 'Shaman',
    rank: raw.rank ?? 'Wildman',
    iconId: raw.iconId ?? 'initiate',
    staffRole: sanitizeStaffRole(raw.staffRole),
    online: Boolean(raw.online),
    inGame: Boolean(raw.inGame),
    inGameHutId:
      typeof raw.inGameHutId === 'string' && raw.inGameHutId.trim().length > 0
        ? raw.inGameHutId.trim()
        : null,
    inGameMapName:
      typeof raw.inGameMapName === 'string'
        ? raw.inGameMapName.trim().slice(0, 48)
        : '',
    muted: Boolean(raw.muted),
    banned: Boolean(raw.banned),
    chatWarnings:
      typeof raw.chatWarnings === 'number' && Number.isFinite(raw.chatWarnings)
        ? Math.max(0, Math.min(10, Math.floor(raw.chatWarnings)))
        : 0,
    mutedUntilMs:
      typeof raw.mutedUntilMs === 'number' && Number.isFinite(raw.mutedUntilMs)
        ? Math.max(0, Math.floor(raw.mutedUntilMs))
        : 0,
    currentHutId: raw.currentHutId ?? null,
    clanId: raw.clanId ?? null,
    clanTag: sanitizeOptionalClanTag(raw.clanTag),
    updatedAt: raw.updatedAt ?? null,
  };
}

export interface HutSlot {
  uid: string;
  displayName: string;
  rank: RankTitle;
  iconId: RankIconId;
  clanTag?: string;
}

export function getHutSlots(hut: HutRoom): Array<HutSlot | null> {
  return [
    hut.slot1,
    hut.slot2,
    hut.slot3,
    hut.slot4,
    hut.slot5,
    hut.slot6,
    hut.slot7,
    hut.slot8,
  ];
}

export function getHutEnabledFlags(hut: HutRoom): boolean[] {
  return [
    true,
    hut.slot2Enabled,
    hut.slot3Enabled,
    hut.slot4Enabled,
    hut.slot5Enabled,
    hut.slot6Enabled,
    hut.slot7Enabled,
    hut.slot8Enabled,
  ];
}

export function getPlayerSeatIndexInHut(hut: HutRoom | null, uid: string | null | undefined): number {
  if (!hut || !uid) return -1;
  const slots = getHutSlots(hut);
  return slots.findIndex((s) => s?.uid === uid);
}

export function getPlayerGeneralForHut(
  hut: HutRoom | null,
  uid: string | null | undefined,
): GeneralSpriteVariant | undefined {
  const seatIdx = getPlayerSeatIndexInHut(hut, uid);
  if (seatIdx < 0 || !hut) return undefined;
  const stagedPick = hut.stagingGenerals?.[seatIdx];
  if (stagedPick && VALID_STAGING_GENERALS.has(stagedPick)) {
    return stagedPick as GeneralSpriteVariant;
  }
  const color = hut.slotColors[seatIdx] ?? DEFAULT_SLOT_COLORS[seatIdx] ?? 'blue';
  return TRIBE_COLOR_META[color].generalVariant;
}

/**
 * Maps MatchMaker Hut seat alliances (indices 0..7) into in-game team IDs (1..8),
 * placing the local player's seat onto Team 1 so lobby alliances carry directly into gameplay.
 */
export function buildInGameTeamAlliancesForHut(
  hut: HutRoom,
  localUid?: string | null,
): Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, AllianceGroupId> {
  if (isArmageddonHut(hut)) {
    return { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 };
  }
  const seatAlliances = hut.slotAlliances ?? DEFAULT_SLOT_ALLIANCES;
  const mySeatIdx = Math.max(0, getPlayerSeatIndexInHut(hut, localUid));
  const out: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, AllianceGroupId> = {
    1: seatAlliances[mySeatIdx] ?? 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
  };
  let nextRivalTeam = 2;
  for (let i = 0; i < 8; i++) {
    if (i === mySeatIdx) continue;
    if (nextRivalTeam > 8) break;
    const teamId = nextRivalTeam as 2 | 3 | 4 | 5 | 6 | 7 | 8;
    out[teamId] = seatAlliances[i] ?? 0;
    nextRivalTeam++;
  }
  return out;
}

/**
 * Maps MatchMaker Hut seat spawn assignments (seat 0..7 -> map spawn index 0..7)
 * into in-game team order (Team 1..8), keeping the exact same seat-to-team ordering
 * as buildInGameTeamAlliancesForHut so allies spawn at their chosen bases.
 */
export function buildInGameTeamSpawnOrderForHut(
  hut: HutRoom,
  localUid?: string | null,
): SlotSpawns8 {
  const seatSpawns = hut.slotSpawns ?? DEFAULT_SLOT_SPAWNS;
  const mySeatIdx = Math.max(0, getPlayerSeatIndexInHut(hut, localUid));
  const ordered: SpawnSlotIndex[] = [seatSpawns[mySeatIdx] ?? 0];
  for (let i = 0; i < 8; i++) {
    if (i === mySeatIdx) continue;
    ordered.push(seatSpawns[i] ?? (i as SpawnSlotIndex));
  }
  return ordered.slice(0, 8) as SlotSpawns8;
}

export function getMatchingClanTagInHut(hut: HutRoom | null): string | null {
  if (!hut) return null;
  const counts = new Map<string, number>();
  const slots = getHutSlots(hut);
  for (const s of slots) {
    if (!s) continue;
    const tag = sanitizeOptionalClanTag(s.clanTag);
    if (!tag) continue;
    const next = (counts.get(tag) ?? 0) + 1;
    if (next >= 2) return tag;
    counts.set(tag, next);
  }
  return null;
}

export type ToggleableSlotKey =
  | 'slot2'
  | 'slot3'
  | 'slot4'
  | 'slot5'
  | 'slot6'
  | 'slot7'
  | 'slot8';

export const TOGGLEABLE_SLOT_KEYS: readonly ToggleableSlotKey[] = [
  'slot2',
  'slot3',
  'slot4',
  'slot5',
  'slot6',
  'slot7',
  'slot8',
];

export interface HutRoom {
  id: string;
  name: string;
  mapName: HutMapName;
  mapPack: HutMapPack;
  passwordRequired: boolean;
  roomCode: string;
  minGrade: number;
  maxGrade: number;
  hidePlayerNames: boolean;
  nonRanked: boolean;
  rankedClanGame: boolean;
  gameVersion: HutGameVersion;
  mods: HutModId[];
  slotColors: SlotColors8;
  slotAlliances: SlotAlliances8;
  slotSpawns: SlotSpawns8;
  stagingGenerals: StagingGenerals8;
  stagingReady: StagingBool8;
  stagingSynced: StagingBool8;
  stagingPings: StagingPings8;
  hostUid: string;
  status: HutStatus;
  maxPlayers: number;
  playerCount: number;
  slot1: HutSlot;
  slot2: HutSlot | null;
  slot3: HutSlot | null;
  slot4: HutSlot | null;
  slot5: HutSlot | null;
  slot6: HutSlot | null;
  slot7: HutSlot | null;
  slot8: HutSlot | null;
  slot2Enabled: boolean;
  slot3Enabled: boolean;
  slot4Enabled: boolean;
  slot5Enabled: boolean;
  slot6Enabled: boolean;
  slot7Enabled: boolean;
  slot8Enabled: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  launchedAt: Timestamp | null;
}

export interface HutSettingsPatch {
  mapName?: HutMapName;
  mapPack?: HutMapPack;
  passwordRequired?: boolean;
  roomCode?: string;
  minGrade?: number;
  maxGrade?: number;
  hidePlayerNames?: boolean;
  nonRanked?: boolean;
  rankedClanGame?: boolean;
  gameVersion?: HutGameVersion;
  mods?: HutModId[];
  slotColors?: SlotColors8;
  slotAlliances?: SlotAlliances8;
  slotSpawns?: SlotSpawns8;
}

function sanitizeSlotSpawns(raw: unknown): SlotSpawns8 {
  if (Array.isArray(raw) && raw.length === 8) {
    const seen = new Set<number>();
    const valid = raw.every(
      (v) =>
        typeof v === 'number' &&
        Number.isInteger(v) &&
        v >= 0 &&
        v <= 7 &&
        !seen.has(v) &&
        (seen.add(v), true),
    );
    if (valid) {
      return [...(raw as SpawnSlotIndex[])] as SlotSpawns8;
    }
  }
  return [...DEFAULT_SLOT_SPAWNS] as SlotSpawns8;
}

function sanitizeSlotAlliances(raw: unknown): SlotAlliances8 {
  if (Array.isArray(raw) && raw.length === 8) {
    const out = raw.map((v) => {
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 4) {
        return v as AllianceGroupId;
      }
      return 0 as AllianceGroupId;
    });
    return out as SlotAlliances8;
  }
  return [...DEFAULT_SLOT_ALLIANCES] as SlotAlliances8;
}

function sanitizeStagingGenerals(raw: unknown): StagingGenerals8 {
  if (Array.isArray(raw) && raw.length === 8) {
    return raw.map((v) =>
      typeof v === 'string' && VALID_STAGING_GENERALS.has(v)
        ? (v as GeneralSpriteVariant)
        : '',
    ) as StagingGenerals8;
  }
  return [...DEFAULT_STAGING_GENERALS] as StagingGenerals8;
}

function sanitizeStagingBools(raw: unknown): StagingBool8 {
  if (Array.isArray(raw) && raw.length === 8) {
    return raw.map((v) => Boolean(v)) as StagingBool8;
  }
  return [...DEFAULT_STAGING_BOOLS] as StagingBool8;
}

function sanitizeStagingPings(raw: unknown): StagingPings8 {
  if (Array.isArray(raw) && raw.length === 8) {
    return raw.map((v) =>
      typeof v === 'number' && Number.isFinite(v)
        ? Math.max(0, Math.min(9999, Math.round(v)))
        : 0,
    ) as StagingPings8;
  }
  return [...DEFAULT_STAGING_PINGS] as StagingPings8;
}

function sanitizeSlotColors(raw: unknown): SlotColors8 {
  if (
    Array.isArray(raw) &&
    raw.length === 8 &&
    raw.every((c) => typeof c === 'string' && VALID_COLORS.has(c))
  ) {
    return [
      raw[0] as TribeColorId,
      raw[1] as TribeColorId,
      raw[2] as TribeColorId,
      raw[3] as TribeColorId,
      raw[4] as TribeColorId,
      raw[5] as TribeColorId,
      raw[6] as TribeColorId,
      raw[7] as TribeColorId,
    ];
  }
  if (
    Array.isArray(raw) &&
    raw.length === 4 &&
    raw.every((c) => typeof c === 'string' && VALID_COLORS.has(c))
  ) {
    const chosen = new Set<TribeColorId>(raw as TribeColorId[]);
    const remaining = DEFAULT_SLOT_COLORS.filter((c) => !chosen.has(c));
    const filled = [...(raw as TribeColorId[]), ...remaining].slice(0, 8);
    if (filled.length === 8) {
      return filled as SlotColors8;
    }
  }
  return [...DEFAULT_SLOT_COLORS] as SlotColors8;
}

function sanitizeMods(raw: unknown): HutModId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<HutModId>();
  const out: HutModId[] = [];
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      VALID_MODS.has(item) &&
      !seen.has(item as HutModId) &&
      out.length < 4
    ) {
      seen.add(item as HutModId);
      out.push(item as HutModId);
    }
  }
  return out;
}

function clampGrade(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(6, Math.round(value)));
}

function normalizeHutRoom(id: string, raw: Partial<Omit<HutRoom, 'id'>>): HutRoom {
  const slot2Enabled = raw.slot2Enabled ?? true;
  const slot3Enabled = raw.slot3Enabled ?? true;
  const slot4Enabled = raw.slot4Enabled ?? true;
  const slot5Enabled = raw.slot5Enabled ?? false;
  const slot6Enabled = raw.slot6Enabled ?? false;
  const slot7Enabled = raw.slot7Enabled ?? false;
  const slot8Enabled = raw.slot8Enabled ?? false;
  const slot1 = raw.slot1 as HutSlot;
  const slot2 = slot2Enabled ? (raw.slot2 ?? null) : null;
  const slot3 = slot3Enabled ? (raw.slot3 ?? null) : null;
  const slot4 = slot4Enabled ? (raw.slot4 ?? null) : null;
  const slot5 = slot5Enabled ? (raw.slot5 ?? null) : null;
  const slot6 = slot6Enabled ? (raw.slot6 ?? null) : null;
  const slot7 = slot7Enabled ? (raw.slot7 ?? null) : null;
  const slot8 = slot8Enabled ? (raw.slot8 ?? null) : null;
  const maxPlayers =
    raw.maxPlayers ??
    1 +
      (slot2Enabled ? 1 : 0) +
      (slot3Enabled ? 1 : 0) +
      (slot4Enabled ? 1 : 0) +
      (slot5Enabled ? 1 : 0) +
      (slot6Enabled ? 1 : 0) +
      (slot7Enabled ? 1 : 0) +
      (slot8Enabled ? 1 : 0);
  const playerCount =
    raw.playerCount ??
    1 +
      (slot2 ? 1 : 0) +
      (slot3 ? 1 : 0) +
      (slot4 ? 1 : 0) +
      (slot5 ? 1 : 0) +
      (slot6 ? 1 : 0) +
      (slot7 ? 1 : 0) +
      (slot8 ? 1 : 0);

  const rawMapName =
    typeof raw.mapName === 'string' ? raw.mapName.trim().slice(0, 48) : '';
  const mapName: HutMapName =
    rawMapName.length >= 1 ? rawMapName : 'Pressured Point';
  const mapPack: HutMapPack =
    typeof raw.mapPack === 'string' && VALID_MAP_PACKS.has(raw.mapPack)
      ? (raw.mapPack as HutMapPack)
      : 'Bastion Ridge Official';
  const gameVersion: HutGameVersion =
    typeof raw.gameVersion === 'string' && VALID_VERSIONS.has(raw.gameVersion)
      ? (raw.gameVersion as HutGameVersion)
      : '1.0';
  const rawMin = clampGrade(raw.minGrade, 0);
  const rawMax = clampGrade(raw.maxGrade, 6);
  const minGrade = Math.min(rawMin, rawMax);
  const maxGrade = Math.max(rawMin, rawMax);

  return {
    id,
    name: raw.name ?? 'Bastion Ridge Hut',
    mapName,
    mapPack,
    passwordRequired: Boolean(raw.passwordRequired),
    roomCode:
      typeof raw.roomCode === 'string' ? raw.roomCode.slice(0, 24) : '',
    minGrade,
    maxGrade,
    hidePlayerNames: Boolean(raw.hidePlayerNames),
    nonRanked: Boolean(raw.nonRanked),
    rankedClanGame: Boolean(raw.rankedClanGame) && !Boolean(raw.nonRanked),
    gameVersion,
    mods: sanitizeMods(raw.mods),
    slotColors: sanitizeSlotColors(raw.slotColors),
    slotAlliances: sanitizeSlotAlliances(raw.slotAlliances),
    slotSpawns: sanitizeSlotSpawns(raw.slotSpawns),
    stagingGenerals: sanitizeStagingGenerals(raw.stagingGenerals),
    stagingReady: sanitizeStagingBools(raw.stagingReady),
    stagingSynced: sanitizeStagingBools(raw.stagingSynced),
    stagingPings: sanitizeStagingPings(raw.stagingPings),
    hostUid: raw.hostUid ?? slot1.uid,
    status: raw.status ?? 'open',
    maxPlayers,
    playerCount,
    slot1,
    slot2,
    slot3,
    slot4,
    slot5,
    slot6,
    slot7,
    slot8,
    slot2Enabled,
    slot3Enabled,
    slot4Enabled,
    slot5Enabled,
    slot6Enabled,
    slot7Enabled,
    slot8Enabled,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
    launchedAt: raw.launchedAt ?? null,
  };
}

export type InGameChatChannel = 'everyone' | 'team';

export interface LobbyChatMessage {
  id: string;
  uid: string;
  displayName: string;
  rank: RankTitle;
  iconId: RankIconId;
  clanTag?: string;
  channel?: InGameChatChannel;
  teamGroup?: AllianceGroupId;
  text: string;
  createdAt: Timestamp | null;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function deriveDefaultDisplayName(user: User): string {
  const fromProfile = user.displayName?.trim();
  if (fromProfile && fromProfile.length > 0) {
    return fromProfile.slice(0, 32);
  }
  const emailPrefix = user.email?.split('@')[0]?.trim();
  if (emailPrefix && emailPrefix.length > 0) {
    return emailPrefix.slice(0, 32);
  }
  return 'Shaman';
}

export function isOwnerUser(user: User): boolean {
  return Boolean(
    user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === CREATOR_EMAIL,
  );
}

export interface UpsertLobbyPlayerResult {
  profile: LobbyPlayer;
  wasOnline: boolean;
  prevUpdatedAtMs: number;
}

export async function upsertLobbyPlayer(
  user: User,
  preserveHutId?: string | null,
): Promise<LobbyPlayer> {
  const { profile } = await upsertLobbyPlayerWithMeta(user, preserveHutId);
  return profile;
}

export async function upsertLobbyPlayerWithMeta(
  user: User,
  preserveHutId?: string | null,
): Promise<UpsertLobbyPlayerResult> {
  const path = `lobbyPlayers/${user.uid}`;
  const playerRef = doc(db, 'lobbyPlayers', user.uid);
  const owner = isOwnerUser(user);

  let existingSnap;
  try {
    existingSnap = await getDoc(playerRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const fallbackName = deriveDefaultDisplayName(user);

  if (!existingSnap.exists()) {
    const { rank, iconId } = getDefaultRankForEmail(
      user.email,
      user.emailVerified,
    );
    const payload = {
      uid: user.uid,
      displayName: fallbackName,
      rank,
      iconId,
      online: true,
      muted: false,
      banned: false,
      currentHutId: preserveHutId ?? null,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(playerRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return {
      wasOnline: false,
      prevUpdatedAtMs: 0,
      profile: {
        uid: user.uid,
        displayName: fallbackName,
        rank,
        iconId,
        online: true,
        muted: false,
        banned: false,
        currentHutId: preserveHutId ?? null,
        updatedAt: null,
      },
    };
  }

  const data = normalizeLobbyPlayer({
    uid: user.uid,
    ...(existingSnap.data() as Partial<LobbyPlayer>),
  });
  const wasOnline = Boolean(data.online);
  const prevUpdatedAtMs = data.updatedAt?.toMillis() ?? 0;
  const displayName = (data.displayName || fallbackName).slice(0, 32);
  const nextHutId = preserveHutId ?? data.currentHutId ?? null;

  if (owner) {
    try {
      await updateDoc(playerRef, {
        displayName,
        rank: 'Creator',
        iconId: 'creator',
        online: true,
        muted: false,
        banned: false,
        currentHutId: nextHutId,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return {
      wasOnline,
      prevUpdatedAtMs,
      profile: {
        ...data,
        uid: user.uid,
        displayName,
        rank: 'Creator',
        iconId: 'creator',
        online: true,
        muted: false,
        banned: false,
        currentHutId: nextHutId,
        clanId: data.clanId ?? null,
        clanTag: sanitizeOptionalClanTag(data.clanTag),
        updatedAt: data.updatedAt,
      },
    };
  }

  // Banned players cannot mark themselves online or enter Huts
  if (data.banned) {
    return {
      wasOnline,
      prevUpdatedAtMs,
      profile: {
        ...data,
        displayName,
        online: false,
        currentHutId: null,
      },
    };
  }

  try {
    await updateDoc(playerRef, {
      displayName,
      online: true,
      muted: data.muted,
      banned: false,
      currentHutId: nextHutId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    wasOnline,
    prevUpdatedAtMs,
    profile: {
      ...data,
      uid: user.uid,
      displayName,
      rank: data.rank,
      iconId: data.iconId,
      online: true,
      muted: data.muted,
      banned: false,
      currentHutId: nextHutId,
      clanId: data.clanId ?? null,
      clanTag: sanitizeOptionalClanTag(data.clanTag),
      updatedAt: data.updatedAt,
    },
  };
}

export async function heartbeatLobbyPresence(
  uid: string,
  activeHutId?: string | null,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbyPlayers', uid), {
      online: true,
      ...(activeHutId ? { currentHutId: activeHutId } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Unable to refresh lobby presence heartbeat:', error);
  }
}

export async function fetchOnlinePlayersFromServer(): Promise<LobbyPlayer[]> {
  const path = 'lobbyPlayers';
  const q = query(
    collection(db, path),
    where('online', '==', true),
    limit(100),
  );
  const snapshot = await getDocsFromServer(q);
  return snapshot.docs
    .map((d) =>
      normalizeLobbyPlayer({
        uid: d.id,
        ...(d.data() as Partial<LobbyPlayer>),
      }),
    )
    .filter((p) => !p.banned);
}

export async function updatePlayerDisplayName(
  uid: string,
  nextName: string,
): Promise<string> {
  const trimmed = nextName.trim().slice(0, 32);
  if (!trimmed) {
    throw new Error('Display name cannot be empty.');
  }
  const path = `lobbyPlayers/${uid}`;
  try {
    await updateDoc(doc(db, 'lobbyPlayers', uid), {
      displayName: trimmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return trimmed;
}

export async function setPlayerCurrentHut(
  uid: string,
  hutId: string | null,
): Promise<void> {
  const path = `lobbyPlayers/${uid}`;
  try {
    await updateDoc(doc(db, 'lobbyPlayers', uid), {
      currentHutId: hutId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setPlayerInGameStatus(
  uid: string,
  inGame: boolean,
  hutId?: string | null,
  mapName?: string,
): Promise<void> {
  const safeMapName = inGame
    ? (mapName?.trim() || 'Pressured Point').slice(0, 48)
    : '';
  const safeHutId = inGame && hutId ? hutId.trim() : null;
  try {
    await updateDoc(doc(db, 'lobbyPlayers', uid), {
      inGame,
      inGameHutId: safeHutId,
      inGameMapName: safeMapName,
      ...(inGame ? { currentHutId: null } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Unable to update player In-Game status:', error);
  }
}

export async function getHutById(hutId: string): Promise<HutRoom | null> {
  const trimmed = hutId.trim();
  if (!trimmed) return null;
  try {
    const snap = await getDoc(doc(db, 'huts', trimmed));
    if (!snap.exists()) return null;
    return normalizeHutRoom(
      snap.id,
      snap.data() as Partial<Omit<HutRoom, 'id'>>,
    );
  } catch (error) {
    console.warn('Unable to load Hut for spectating:', error);
    return null;
  }
}

export async function setPlayerOffline(uid: string): Promise<void> {
  const path = `lobbyPlayers/${uid}`;
  try {
    await updateDoc(doc(db, 'lobbyPlayers', uid), {
      online: false,
      inGame: false,
      inGameHutId: null,
      inGameMapName: '',
      currentHutId: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Fallback if rules haven't been republished with inGame fields yet
    try {
      await updateDoc(doc(db, 'lobbyPlayers', uid), {
        online: false,
        currentHutId: null,
        updatedAt: serverTimestamp(),
      });
    } catch (fallbackErr) {
      if (
        fallbackErr instanceof Error &&
        fallbackErr.message.includes('Missing or insufficient permissions')
      ) {
        return;
      }
      console.warn('Unable to mark player offline:', fallbackErr);
    }
  }
}

export async function createHut(profile: LobbyPlayer): Promise<HutRoom> {
  const safeDisplayName = (profile.displayName?.trim() || 'Shaman').slice(0, 32);
  const autoName = `${safeDisplayName}'s Hut`.slice(0, 48);
  const hutId = makeDocId('hut');
  const path = `huts/${hutId}`;

  const hostTag = sanitizeOptionalClanTag(profile.clanTag);
  const hostSlot: HutSlot = {
    uid: profile.uid,
    displayName: safeDisplayName,
    rank: profile.rank,
    iconId: profile.iconId,
    ...(hostTag ? { clanTag: hostTag } : {}),
  };

  const rawPayload = {
    name: autoName,
    mapName: 'Pressured Point' as HutMapName,
    mapPack: 'Bastion Ridge Official' as HutMapPack,
    passwordRequired: false,
    roomCode: '',
    minGrade: 0,
    maxGrade: 6,
    hidePlayerNames: false,
    nonRanked: false,
    rankedClanGame: false,
    gameVersion: '1.0' as HutGameVersion,
    mods: [] as HutModId[],
    slotColors: [...DEFAULT_SLOT_COLORS] as SlotColors8,
    hostUid: profile.uid,
    status: 'open' as HutStatus,
    maxPlayers: 8,
    playerCount: 1,
    slot1: hostSlot,
    slot2: null,
    slot3: null,
    slot4: null,
    slot5: null,
    slot6: null,
    slot7: null,
    slot8: null,
    slot2Enabled: true,
    slot3Enabled: true,
    slot4Enabled: true,
    slot5Enabled: true,
    slot6Enabled: true,
    slot7Enabled: true,
    slot8Enabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    launchedAt: null,
  };

  try {
    await setDoc(doc(db, 'huts', hutId), rawPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await setPlayerCurrentHut(profile.uid, hutId);
  return normalizeHutRoom(hutId, {
    ...rawPayload,
    createdAt: null,
    updatedAt: null,
    launchedAt: null,
  });
}

export function isArmageddonHut(
  hut: Pick<HutRoom, 'mapName'> | null | undefined,
): boolean {
  return Boolean(hut && hut.mapName === ARMAGEDDON_MAP_NAME);
}

export async function createArmageddonHut(profile: LobbyPlayer): Promise<HutRoom> {
  const safeDisplayName = (profile.displayName?.trim() || 'Shaman').slice(0, 32);
  const hutId = makeDocId('hut');
  const path = `huts/${hutId}`;

  const hostTag = sanitizeOptionalClanTag(profile.clanTag);
  const hostSlot: HutSlot = {
    uid: profile.uid,
    displayName: safeDisplayName,
    rank: profile.rank,
    iconId: profile.iconId,
    ...(hostTag ? { clanTag: hostTag } : {}),
  };

  const rawPayload = {
    name: 'Hut 6 · Armageddon Test',
    mapName: ARMAGEDDON_MAP_NAME as HutMapName,
    mapPack: 'Bastion Ridge Official' as HutMapPack,
    passwordRequired: false,
    roomCode: '',
    minGrade: 0,
    maxGrade: 6,
    hidePlayerNames: false,
    nonRanked: true,
    rankedClanGame: false,
    gameVersion: '1.0' as HutGameVersion,
    mods: [] as HutModId[],
    slotColors: [...DEFAULT_SLOT_COLORS] as SlotColors8,
    slotAlliances: [1, 1, 1, 1, 1, 1, 1, 1] as SlotAlliances8,
    hostUid: profile.uid,
    status: 'open' as HutStatus,
    maxPlayers: 8,
    playerCount: 1,
    slot1: hostSlot,
    slot2: null,
    slot3: null,
    slot4: null,
    slot5: null,
    slot6: null,
    slot7: null,
    slot8: null,
    slot2Enabled: true,
    slot3Enabled: true,
    slot4Enabled: true,
    slot5Enabled: true,
    slot6Enabled: true,
    slot7Enabled: true,
    slot8Enabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    launchedAt: null,
  };

  try {
    await setDoc(doc(db, 'huts', hutId), rawPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await setPlayerCurrentHut(profile.uid, hutId);
  return normalizeHutRoom(hutId, {
    ...rawPayload,
    createdAt: null,
    updatedAt: null,
    launchedAt: null,
  });
}

export async function updateHutSettings(
  hutId: string,
  hostUid: string,
  patch: HutSettingsPatch,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Hut no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.hostUid !== hostUid) {
        throw new Error('Only the Host can change Hut settings.');
      }
      if (data.status !== 'open') {
        throw new Error('This Hut is no longer open.');
      }

      const updatePayload: Record<string, unknown> = {};

      if (patch.mapName !== undefined) {
        const cleanMapName = patch.mapName.trim().slice(0, 48);
        if (cleanMapName.length >= 1) {
          updatePayload.mapName = cleanMapName;
        }
      }
      if (patch.mapPack !== undefined && VALID_MAP_PACKS.has(patch.mapPack)) {
        updatePayload.mapPack = patch.mapPack;
      }
      if (patch.passwordRequired !== undefined) {
        updatePayload.passwordRequired = Boolean(patch.passwordRequired);
      }
      if (patch.roomCode !== undefined) {
        updatePayload.roomCode = patch.roomCode.trim().slice(0, 24);
      }
      if (patch.minGrade !== undefined || patch.maxGrade !== undefined) {
        const nextMin = clampGrade(
          patch.minGrade !== undefined ? patch.minGrade : data.minGrade,
          data.minGrade,
        );
        const nextMax = clampGrade(
          patch.maxGrade !== undefined ? patch.maxGrade : data.maxGrade,
          data.maxGrade,
        );
        updatePayload.minGrade = Math.min(nextMin, nextMax);
        updatePayload.maxGrade = Math.max(nextMin, nextMax);
      }
      if (patch.hidePlayerNames !== undefined) {
        updatePayload.hidePlayerNames = Boolean(patch.hidePlayerNames);
      }
      if (patch.nonRanked !== undefined) {
        updatePayload.nonRanked = Boolean(patch.nonRanked);
        if (patch.nonRanked) {
          updatePayload.rankedClanGame = false;
        }
      }
      if (patch.rankedClanGame !== undefined) {
        updatePayload.rankedClanGame = Boolean(patch.rankedClanGame);
        if (patch.rankedClanGame) {
          updatePayload.nonRanked = false;
        }
      }
      if (
        patch.gameVersion !== undefined &&
        VALID_VERSIONS.has(patch.gameVersion)
      ) {
        updatePayload.gameVersion = patch.gameVersion;
      }
      if (patch.mods !== undefined) {
        updatePayload.mods = sanitizeMods(patch.mods);
      }
      if (patch.slotColors !== undefined) {
        updatePayload.slotColors = sanitizeSlotColors(patch.slotColors);
      }
      if (patch.slotAlliances !== undefined) {
        updatePayload.slotAlliances = sanitizeSlotAlliances(patch.slotAlliances);
      }
      if (patch.slotSpawns !== undefined) {
        updatePayload.slotSpawns = sanitizeSlotSpawns(patch.slotSpawns);
      }

      if (Object.keys(updatePayload).length === 0) {
        return;
      }

      updatePayload.updatedAt = serverTimestamp();
      tx.update(hutRef, updatePayload);
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Only the Host') ||
        error.message.includes('no longer'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleHutTribeSlot(
  hutId: string,
  hostUid: string,
  slotKey: ToggleableSlotKey,
  enabled: boolean,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);
  const enabledKey = `${slotKey}Enabled` as
    | 'slot2Enabled'
    | 'slot3Enabled'
    | 'slot4Enabled'
    | 'slot5Enabled'
    | 'slot6Enabled'
    | 'slot7Enabled'
    | 'slot8Enabled';

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Hut no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.hostUid !== hostUid) {
        throw new Error('Only the Host can change tribe seats.');
      }
      if (data.status !== 'open') {
        throw new Error('This Hut is no longer open.');
      }
      if (data[enabledKey] === enabled) {
        return;
      }

      const nextEnabledMap: Record<ToggleableSlotKey, boolean> = {
        slot2: slotKey === 'slot2' ? enabled : data.slot2Enabled,
        slot3: slotKey === 'slot3' ? enabled : data.slot3Enabled,
        slot4: slotKey === 'slot4' ? enabled : data.slot4Enabled,
        slot5: slotKey === 'slot5' ? enabled : data.slot5Enabled,
        slot6: slotKey === 'slot6' ? enabled : data.slot6Enabled,
        slot7: slotKey === 'slot7' ? enabled : data.slot7Enabled,
        slot8: slotKey === 'slot8' ? enabled : data.slot8Enabled,
      };

      const nextSlotsMap: Record<ToggleableSlotKey, HutSlot | null> = {
        slot2: slotKey === 'slot2' ? null : data.slot2,
        slot3: slotKey === 'slot3' ? null : data.slot3,
        slot4: slotKey === 'slot4' ? null : data.slot4,
        slot5: slotKey === 'slot5' ? null : data.slot5,
        slot6: slotKey === 'slot6' ? null : data.slot6,
        slot7: slotKey === 'slot7' ? null : data.slot7,
        slot8: slotKey === 'slot8' ? null : data.slot8,
      };

      let nextMaxPlayers = 1;
      let nextPlayerCount = 1;
      for (const k of TOGGLEABLE_SLOT_KEYS) {
        if (nextEnabledMap[k]) nextMaxPlayers += 1;
        if (nextSlotsMap[k]) nextPlayerCount += 1;
      }

      const rawSnap = snap.data();
      const updatePayload: Record<string, unknown> = {
        [slotKey]: null,
        [enabledKey]: enabled,
        maxPlayers: nextMaxPlayers,
        playerCount: nextPlayerCount,
        updatedAt: serverTimestamp(),
      };
      if (rawSnap.slot5Enabled === undefined) {
        updatePayload.slot5 = nextSlotsMap.slot5;
        updatePayload.slot6 = nextSlotsMap.slot6;
        updatePayload.slot7 = nextSlotsMap.slot7;
        updatePayload.slot8 = nextSlotsMap.slot8;
        updatePayload.slot5Enabled = nextEnabledMap.slot5;
        updatePayload.slot6Enabled = nextEnabledMap.slot6;
        updatePayload.slot7Enabled = nextEnabledMap.slot7;
        updatePayload.slot8Enabled = nextEnabledMap.slot8;
      }
      tx.update(hutRef, updatePayload);
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Only the Host') ||
        error.message.includes('no longer'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function joinHut(
  hutId: string,
  profile: LobbyPlayer,
  enteredRoomCode?: string,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  const safeDisplayName = (profile.displayName?.trim() || 'Shaman').slice(0, 32);
  const playerTag = sanitizeOptionalClanTag(profile.clanTag);
  const playerSlot: HutSlot = {
    uid: profile.uid,
    displayName: safeDisplayName,
    rank: profile.rank,
    iconId: profile.iconId,
    ...(playerTag ? { clanTag: playerTag } : {}),
  };

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Hut no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.status !== 'open') {
        throw new Error('This Hut is no longer open.');
      }
      const alreadyInside = getHutSlots(data).some((s) => s?.uid === profile.uid);
      if (alreadyInside) {
        return;
      }

      if (data.passwordRequired && data.roomCode.length > 0) {
        const provided = (enteredRoomCode ?? '').trim();
        if (provided !== data.roomCode) {
          throw new Error('Incorrect Hut password.');
        }
      }

      if (profile.iconId !== 'creator') {
        const playerGrade = getGradeIndexForIcon(profile.iconId);
        if (playerGrade < data.minGrade || playerGrade > data.maxGrade) {
          throw new Error(
            'Your rank grade is outside this Hut’s allowed grade range.',
          );
        }
      }

      let targetSlot: ToggleableSlotKey | null = null;
      for (const key of TOGGLEABLE_SLOT_KEYS) {
        const enKey = `${key}Enabled` as keyof HutRoom;
        if (data[enKey] && data[key] === null) {
          targetSlot = key;
          break;
        }
      }

      if (!targetSlot) {
        throw new Error(
          `This Hut is already full (${data.playerCount}/${data.maxPlayers}).`,
        );
      }

      tx.update(hutRef, {
        [targetSlot]: playerSlot,
        playerCount: data.playerCount + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('full') ||
        error.message.includes('no longer') ||
        error.message.includes('password') ||
        error.message.includes('grade'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await setPlayerCurrentHut(profile.uid, hutId);
}

export async function leaveHut(
  hutId: string,
  uid: string,
  skipPlayerDocUpdate = false,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) return;
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.status !== 'open' && data.status !== 'staging') return;

      if (data.hostUid === uid) {
        tx.update(hutRef, {
          status: 'closed',
          updatedAt: serverTimestamp(),
        });
        return;
      }

      let slotKey: ToggleableSlotKey | null = null;
      let seatIdx = -1;
      for (let i = 0; i < TOGGLEABLE_SLOT_KEYS.length; i++) {
        const key = TOGGLEABLE_SLOT_KEYS[i];
        if (data[key]?.uid === uid) {
          slotKey = key;
          seatIdx = i + 1;
          break;
        }
      }

      if (!slotKey) return;

      if (data.status === 'staging') {
        const nextGenerals = [...data.stagingGenerals] as StagingGenerals8;
        const nextReady = [...data.stagingReady] as StagingBool8;
        const nextSynced = [...data.stagingSynced] as StagingBool8;
        const nextPings = [...data.stagingPings] as StagingPings8;
        if (seatIdx >= 0 && seatIdx < 8) {
          nextGenerals[seatIdx] = '';
          nextReady[seatIdx] = false;
          nextSynced[seatIdx] = false;
          nextPings[seatIdx] = 0;
        }
        tx.update(hutRef, {
          status: 'open',
          [slotKey]: null,
          playerCount: Math.max(1, data.playerCount - 1),
          stagingGenerals: nextGenerals,
          stagingReady: nextReady,
          stagingSynced: nextSynced,
          stagingPings: nextPings,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      tx.update(hutRef, {
        [slotKey]: null,
        playerCount: Math.max(1, data.playerCount - 1),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (!skipPlayerDocUpdate) {
    await setPlayerCurrentHut(uid, null);
  }
}

export async function startHutStaging(
  hutId: string,
  hostUid: string,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Hut no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.hostUid !== hostUid) {
        throw new Error('Only the Host can start the Launch Screen.');
      }
      if (data.status !== 'open') {
        throw new Error('This Hut is no longer open.');
      }
      const allFilled =
        isArmageddonHut(data)
          ? data.playerCount >= 1
          : data.playerCount === data.maxPlayers &&
            (!data.slot2Enabled || data.slot2 !== null) &&
            (!data.slot3Enabled || data.slot3 !== null) &&
            (!data.slot4Enabled || data.slot4 !== null) &&
            (!data.slot5Enabled || data.slot5 !== null) &&
            (!data.slot6Enabled || data.slot6 !== null) &&
            (!data.slot7Enabled || data.slot7 !== null) &&
            (!data.slot8Enabled || data.slot8 !== null);

      if (!allFilled) {
        throw new Error(
          `Waiting for open tribe seats (${data.playerCount}/${data.maxPlayers}) — minus empty tribes to enter Launch Screen.`,
        );
      }

      tx.update(hutRef, {
        status: 'staging',
        stagingGenerals: [...DEFAULT_STAGING_GENERALS],
        stagingReady: [...DEFAULT_STAGING_BOOLS],
        stagingSynced: [...DEFAULT_STAGING_BOOLS],
        stagingPings: [...DEFAULT_STAGING_PINGS],
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Waiting for') ||
        error.message.includes('Only the Host') ||
        error.message.includes('no longer'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelHutStaging(
  hutId: string,
  hostUid: string,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) return;
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.hostUid !== hostUid || data.status !== 'staging') return;

      tx.update(hutRef, {
        status: 'open',
        stagingGenerals: [...DEFAULT_STAGING_GENERALS],
        stagingReady: [...DEFAULT_STAGING_BOOLS],
        stagingSynced: [...DEFAULT_STAGING_BOOLS],
        stagingPings: [...DEFAULT_STAGING_PINGS],
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncPlayerInStaging(
  hutId: string,
  uid: string,
  pingMs: number,
): Promise<void> {
  const hutRef = doc(db, 'huts', hutId);
  const clampedPing = Math.max(1, Math.min(9999, Math.round(pingMs)));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) return;
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.status !== 'staging') return;
      const seatIdx = getPlayerSeatIndexInHut(data, uid);
      if (seatIdx < 0 || seatIdx > 7) return;

      const nextSynced = [...data.stagingSynced] as StagingBool8;
      const nextPings = [...data.stagingPings] as StagingPings8;
      nextSynced[seatIdx] = true;
      nextPings[seatIdx] = clampedPing;

      tx.update(hutRef, {
        stagingSynced: nextSynced,
        stagingPings: nextPings,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    console.warn('Staging sync heartbeat failed:', error);
  }
}

export async function selectStagingGeneral(
  hutId: string,
  uid: string,
  variant: GeneralSpriteVariant,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Launch Room no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.status !== 'staging') {
        throw new Error('General selection is only active on the Launch Screen.');
      }
      const seatIdx = getPlayerSeatIndexInHut(data, uid);
      if (seatIdx < 0 || seatIdx > 7) {
        throw new Error('You are not seated in this Launch Room.');
      }

      const slots = getHutSlots(data);
      const takenByIdx = data.stagingGenerals.findIndex(
        (pick, idx) => idx !== seatIdx && slots[idx] !== null && pick === variant,
      );
      if (takenByIdx >= 0) {
        const taker = slots[takenByIdx]?.displayName ?? 'Another player';
        throw new Error(`${taker} already selected that General.`);
      }

      const nextGenerals = [...data.stagingGenerals] as StagingGenerals8;
      nextGenerals[seatIdx] = variant;

      const nextColors = [...data.slotColors] as SlotColors8;
      nextColors[seatIdx] = generalVariantToTribeColor(variant);

      tx.update(hutRef, {
        stagingGenerals: nextGenerals,
        slotColors: nextColors,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already selected') ||
        error.message.includes('Launch Room') ||
        error.message.includes('Launch Screen'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setStagingReady(
  hutId: string,
  uid: string,
  ready: boolean,
): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Launch Room no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.status !== 'staging') {
        throw new Error('This Launch Room is no longer active.');
      }
      const seatIdx = getPlayerSeatIndexInHut(data, uid);
      if (seatIdx < 0 || seatIdx > 7) {
        throw new Error('You are not seated in this Launch Room.');
      }

      if (ready && !data.stagingGenerals[seatIdx]) {
        throw new Error('Select a General before marking Ready.');
      }

      const nextReady = [...data.stagingReady] as StagingBool8;
      const nextSynced = [...data.stagingSynced] as StagingBool8;
      nextReady[seatIdx] = ready;
      if (ready) {
        nextSynced[seatIdx] = true;
      }

      tx.update(hutRef, {
        stagingReady: nextReady,
        stagingSynced: nextSynced,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Select a General') ||
        error.message.includes('Launch Room'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function launchHut(hutId: string, hostUid: string): Promise<void> {
  const path = `huts/${hutId}`;
  const hutRef = doc(db, 'huts', hutId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(hutRef);
      if (!snap.exists()) {
        throw new Error('This Hut no longer exists.');
      }
      const data = normalizeHutRoom(
        snap.id,
        snap.data() as Partial<Omit<HutRoom, 'id'>>,
      );
      if (data.hostUid !== hostUid) {
        throw new Error('Only the Host can launch this Hut.');
      }
      if (data.status !== 'open' && data.status !== 'staging') {
        throw new Error('This Hut is no longer open.');
      }
      const allFilled =
        isArmageddonHut(data)
          ? data.playerCount >= 1
          : data.playerCount === data.maxPlayers &&
            (!data.slot2Enabled || data.slot2 !== null) &&
            (!data.slot3Enabled || data.slot3 !== null) &&
            (!data.slot4Enabled || data.slot4 !== null) &&
            (!data.slot5Enabled || data.slot5 !== null) &&
            (!data.slot6Enabled || data.slot6 !== null) &&
            (!data.slot7Enabled || data.slot7 !== null) &&
            (!data.slot8Enabled || data.slot8 !== null);

      if (!allFilled) {
        throw new Error(
          `Waiting for open tribe seats (${data.playerCount}/${data.maxPlayers}) — minus empty tribes to launch now.`,
        );
      }

      if (data.status === 'staging') {
        const slots = getHutSlots(data);
        for (let i = 0; i < 8; i++) {
          const slot = slots[i];
          if (!slot) continue;
          if (!data.stagingSynced[i]) {
            throw new Error(`Waiting for ${slot.displayName} to finish syncing.`);
          }
          if (!data.stagingGenerals[i]) {
            throw new Error(`Waiting for ${slot.displayName} to choose a General.`);
          }
          if (!data.stagingReady[i]) {
            throw new Error(`Waiting for ${slot.displayName} to click Ready.`);
          }
        }
      }

      tx.update(hutRef, {
        status: 'launched',
        launchedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Waiting for') ||
        error.message.includes('Only the Host') ||
        error.message.includes('no longer'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendGlobalMessage(
  profile: LobbyPlayer,
  text: string,
): Promise<void> {
  if (profile.banned) {
    throw new Error('You have been banned from MatchMaker.');
  }
  if (profile.muted) {
    throw new Error('You are muted in MatchMaker chat.');
  }
  const trimmed = text.trim().slice(0, 300);
  if (!trimmed) return;
  const msgId = makeDocId('msg');
  const path = `lobbyMessages/${msgId}`;
  const senderTag = sanitizeOptionalClanTag(profile.clanTag);
  try {
    await setDoc(doc(db, 'lobbyMessages', msgId), {
      uid: profile.uid,
      displayName: profile.displayName,
      rank: profile.rank,
      iconId: profile.iconId,
      ...(senderTag ? { clanTag: senderTag } : {}),
      text: trimmed,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const INGAME_CHAT_PREFIX_RE = /^__IGC:(everyone|team):([0-4])__/;

function decodeHutChatMessage(
  id: string,
  raw: Omit<LobbyChatMessage, 'id'>,
): LobbyChatMessage {
  const match =
    typeof raw.text === 'string'
      ? INGAME_CHAT_PREFIX_RE.exec(raw.text)
      : null;
  if (match) {
    return {
      id,
      ...raw,
      channel: (raw.channel ?? match[1]) as InGameChatChannel,
      teamGroup:
        typeof raw.teamGroup === 'number'
          ? raw.teamGroup
          : (Number(match[2]) as AllianceGroupId),
      text: raw.text.slice(match[0].length),
    };
  }
  return {
    id,
    ...raw,
  };
}

export async function sendHutChatMessage(
  hutId: string,
  profile: LobbyPlayer,
  text: string,
  options?: {
    channel?: InGameChatChannel;
    teamGroup?: AllianceGroupId;
  },
): Promise<void> {
  if (profile.banned) {
    throw new Error('You have been banned from MatchMaker.');
  }
  if (profile.muted) {
    throw new Error('You are muted in chat.');
  }
  const trimmed = text.trim().slice(0, 270);
  if (!trimmed) return;
  const msgId = makeDocId('hmsg');
  const path = `huts/${hutId}/messages/${msgId}`;
  const senderTag = sanitizeOptionalClanTag(profile.clanTag);
  const channel = options?.channel;
  const teamGroup = options?.teamGroup;
  const basePayload = {
    uid: profile.uid,
    displayName: profile.displayName,
    rank: profile.rank,
    iconId: profile.iconId,
    ...(senderTag ? { clanTag: senderTag } : {}),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'huts', hutId, 'messages', msgId), {
      ...basePayload,
      ...(channel ? { channel } : {}),
      ...(typeof teamGroup === 'number' ? { teamGroup } : {}),
      text: trimmed,
    });
  } catch (error) {
    // Fallback if published firestore.rules doesn't yet include channel/teamGroup keys
    if (channel) {
      const encodedText = `__IGC:${channel}:${teamGroup ?? 0}__${trimmed}`.slice(
        0,
        300,
      );
      try {
        await setDoc(doc(db, 'huts', hutId, 'messages', makeDocId('hmsg')), {
          ...basePayload,
          text: encodedText,
        });
        return;
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeHutChatMessages(
  hutId: string,
  onUpdate: (messages: LobbyChatMessage[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `huts/${hutId}/messages`;
  const q = query(
    collection(db, 'huts', hutId, 'messages'),
    where('createdAt', '>', Timestamp.fromMillis(0)),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) =>
          decodeHutChatMessage(d.id, d.data() as Omit<LobbyChatMessage, 'id'>),
        )
        .reverse();
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function setPlayerMuted(
  targetUid: string,
  muted: boolean,
): Promise<void> {
  const path = `lobbyPlayers/${targetUid}`;
  const playerRef = doc(db, 'lobbyPlayers', targetUid);
  let existingData: Partial<LobbyPlayer> = {};
  try {
    const snap = await getDoc(playerRef);
    if (!snap.exists()) {
      throw new Error('Player profile not found.');
    }
    existingData = snap.data() as Partial<LobbyPlayer>;
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    await updateDoc(playerRef, {
      muted,
      banned: Boolean(existingData.banned),
      ...(!muted ? { chatWarnings: 0, mutedUntilMs: 0 } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordSelfChatModeration(
  uid: string,
  chatWarnings: number,
  mutedUntilMs: number,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbyPlayers', uid), {
      chatWarnings: Math.max(0, Math.min(10, Math.floor(chatWarnings))),
      mutedUntilMs: Math.max(0, Math.floor(mutedUntilMs)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if rules haven't been republished yet; localStorage still enforces the warning & 1-hour mute
  }
}

export async function setPlayerBanned(
  targetUid: string,
  banned: boolean,
  currentHutId?: string | null,
): Promise<void> {
  const path = `lobbyPlayers/${targetUid}`;
  const playerRef = doc(db, 'lobbyPlayers', targetUid);

  let existingData: Partial<LobbyPlayer> = {};
  try {
    const snap = await getDoc(playerRef);
    if (!snap.exists()) {
      throw new Error('Player profile not found.');
    }
    existingData = snap.data() as Partial<LobbyPlayer>;
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  const hutToLeave = currentHutId ?? existingData.currentHutId ?? null;
  if (banned && hutToLeave) {
    await leaveHut(hutToLeave, targetUid, true).catch(() => {});
  }

  try {
    await updateDoc(playerRef, {
      banned,
      muted: Boolean(existingData.muted),
      ...(banned ? { online: false, currentHutId: null } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setPlayerStaffRole(
  targetUid: string,
  staffRole: StaffRoleId,
): Promise<void> {
  const path = `lobbyPlayers/${targetUid}`;
  const playerRef = doc(db, 'lobbyPlayers', targetUid);
  try {
    await updateDoc(playerRef, {
      staffRole: sanitizeStaffRole(staffRole),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLobbyMessage(messageId: string): Promise<void> {
  const path = `lobbyMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'lobbyMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePlayerById(
  uid: string,
  onData: (player: LobbyPlayer | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = `lobbyPlayers/${uid}`;
  return onSnapshot(
    doc(db, 'lobbyPlayers', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(
        normalizeLobbyPlayer({
          uid: snapshot.id,
          ...(snapshot.data() as Partial<LobbyPlayer>),
        }),
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeOnlinePlayers(
  onData: (players: LobbyPlayer[]) => void,
  onError: (error: Error) => void,
  onSyncMeta?: (meta: { fromCache: boolean; hasPendingWrites: boolean }) => void,
): Unsubscribe {
  const path = 'lobbyPlayers';
  const q = query(
    collection(db, path),
    where('online', '==', true),
    limit(100),
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      onSyncMeta?.({
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
      const list: LobbyPlayer[] = snapshot.docs
        .map((d) =>
          normalizeLobbyPlayer({
            uid: d.id,
            ...(d.data() as Partial<LobbyPlayer>),
          }),
        )
        .filter((p) => !p.banned);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeBannedPlayers(
  onData: (players: LobbyPlayer[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'lobbyPlayers';
  const q = query(
    collection(db, path),
    where('banned', '==', true),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: LobbyPlayer[] = snapshot.docs.map((d) =>
        normalizeLobbyPlayer({
          uid: d.id,
          ...(d.data() as Partial<LobbyPlayer>),
        }),
      );
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeOpenHuts(
  onData: (huts: HutRoom[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'huts';
  const q = query(
    collection(db, path),
    where('status', '==', 'open'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const huts: HutRoom[] = snapshot.docs.map((d) =>
        normalizeHutRoom(d.id, d.data() as Partial<Omit<HutRoom, 'id'>>),
      );
      huts.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(huts);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeHutById(
  hutId: string,
  onData: (hut: HutRoom | null, fromCache: boolean) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = `huts/${hutId}`;
  return onSnapshot(
    doc(db, 'huts', hutId),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null, snapshot.metadata.fromCache);
        return;
      }
      onData(
        normalizeHutRoom(
          snapshot.id,
          snapshot.data() as Partial<Omit<HutRoom, 'id'>>,
        ),
        snapshot.metadata.fromCache,
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeGlobalMessages(
  onData: (messages: LobbyChatMessage[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'lobbyMessages';
  const q = query(
    collection(db, path),
    where('createdAt', '>', Timestamp.fromMillis(0)),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const messages: LobbyChatMessage[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LobbyChatMessage, 'id'>),
        }))
        .reverse();
      onData(messages);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}
