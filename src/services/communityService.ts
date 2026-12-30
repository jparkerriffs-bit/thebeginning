import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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
import { httpsCallable } from 'firebase/functions';
import { db, functions, handleFirestoreError, OperationType } from '../firebase';
import {
  computeLadderProgress,
  RANK_PRIORITY,
  RankIconId,
  RankTitle,
  WILDMAN_PLACEMENT_GAMES,
} from '../components/RankIcon';
import { LobbyPlayer, sanitizeOptionalClanTag } from './lobbyService';

export type MatchModeId =
  | 'ranked'
  | 'non_ranked'
  | 'ranked_clan'
  | 'ai_training';
export type MatchOutcomeId = 'win' | 'loss';
export type ForumCategoryId =
  | 'General'
  | 'Strategy'
  | 'Clans'
  | 'Maps & Mods'
  | 'Support';
export type NewsTagId = 'Patch' | 'Tournament' | 'Community' | 'Announcement';

export const FORUM_CATEGORIES: readonly ForumCategoryId[] = [
  'General',
  'Strategy',
  'Clans',
  'Maps & Mods',
  'Support',
];

export interface PlayerPreferencesDoc {
  uid: string;
  mutedUids: string[];
  blockedUids: string[];
  updatedAt: Timestamp | null;
}

export interface PlayerRankingEntry {
  uid: string;
  displayName: string;
  rank: RankTitle;
  iconId: RankIconId;
  clanTag: string;
  wins: number;
  losses: number;
  gamesPlayed?: number;
  clanWins: number;
  clanLosses: number;
  updatedAt: Timestamp | null;
}

export interface MatchHistoryEntry {
  id: string;
  playerUid: string;
  playerName: string;
  playerClanTag: string;
  mapName: string;
  mode: MatchModeId;
  outcome: MatchOutcomeId;
  opponentSummary: string;
  clanTagMatched: string;
  durationSeconds: number;
  createdAt: Timestamp | null;
}

export type ClanApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ClanRecord {
  id: string;
  name: string;
  tag: string;
  description: string;
  leaderUid: string;
  leaderName: string;
  memberCount: number;
  wins: number;
  losses: number;
  approvalStatus: ClanApprovalStatus;
  reviewedByUid?: string | null;
  reviewedByName?: string | null;
  reviewNote?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ClanMemberRecord {
  uid: string;
  displayName: string;
  role: 'leader' | 'member';
  joinedAt: Timestamp | null;
}

export interface PrivateMessageRecord {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  participants: [string, string];
  text: string;
  createdAt: Timestamp | null;
}

export interface ForumPostRecord {
  id: string;
  authorUid: string;
  authorName: string;
  authorRank: RankTitle;
  authorIconId: RankIconId;
  authorClanTag: string;
  category: ForumCategoryId;
  title: string;
  body: string;
  replyCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ForumReplyRecord {
  id: string;
  authorUid: string;
  authorName: string;
  authorRank: RankTitle;
  authorIconId: RankIconId;
  authorClanTag: string;
  body: string;
  createdAt: Timestamp | null;
}

export interface SiteNewsRecord {
  id: string;
  authorUid: string;
  authorName: string;
  tag: NewsTagId;
  title: string;
  summary: string;
  body: string;
  createdAt: Timestamp | null;
  builtIn?: boolean;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Old-school win/loss ratio ladder math (classic RTS rankings).
 * - W/L Ratio: wins / max(1, losses) (e.g., 6W-2L = 3.00, 4W-0L = 4.00)
 * - Win %: wins / totalGames * 100
 * - Classic Rating: 1000 + wins*25 - losses*18 (floored at 100)
 */
export function computeWinLossRatio(wins: number, losses: number): number {
  if (wins <= 0) return 0;
  return wins / Math.max(1, losses);
}

export function computeWinPct(wins: number, losses: number): number {
  const total = wins + losses;
  if (total <= 0) return 0;
  return (wins / total) * 100;
}

export function computeClassicRating(wins: number, losses: number): number {
  return Math.max(100, Math.round(1000 + wins * 25 - losses * 18));
}

export function sortRankingsOldSchool<
  T extends { wins: number; losses: number; displayName?: string; name?: string },
>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const gamesA = a.wins + a.losses;
    const gamesB = b.wins + b.losses;
    if ((gamesA > 0) !== (gamesB > 0)) return gamesB > 0 ? 1 : -1;
    const ratioDiff =
      computeWinLossRatio(b.wins, b.losses) -
      computeWinLossRatio(a.wins, a.losses);
    if (Math.abs(ratioDiff) > 0.0001) return ratioDiff;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (a.losses !== b.losses) return a.losses - b.losses;
    const nameA = a.displayName ?? a.name ?? '';
    const nameB = b.displayName ?? b.name ?? '';
    return nameA.localeCompare(nameB);
  });
}

/**
 * Sorts PlayerRankingEntry rows according to the official ranked ladder:
 * Placed players (>= 10 games: Shaman -> Fire Warrior -> Preacher -> Warrior -> Spy -> Brave by MMR)
 * appear above unranked Wildman placement players (< 10 games, ordered by placement games completed).
 */
export function sortPlayerRankingsLadder(
  rows: PlayerRankingEntry[],
): PlayerRankingEntry[] {
  return [...rows].sort((a, b) => {
    const progA = computeLadderProgress(a.wins, a.losses, a.gamesPlayed);
    const progB = computeLadderProgress(b.wins, b.losses, b.gamesPlayed);
    if (progA.isPlacement !== progB.isPlacement) {
      return progA.isPlacement ? 1 : -1;
    }
    if (!progA.isPlacement) {
      const tierDiff =
        (RANK_PRIORITY[progB.iconId] ?? 0) - (RANK_PRIORITY[progA.iconId] ?? 0);
      if (tierDiff !== 0) return tierDiff;
      if (progB.mmr !== progA.mmr) return progB.mmr - progA.mmr;
      const ratioDiff =
        computeWinLossRatio(b.wins, b.losses) -
        computeWinLossRatio(a.wins, a.losses);
      if (Math.abs(ratioDiff) > 0.0001) return ratioDiff;
    } else {
      if (progB.gamesPlayed !== progA.gamesPlayed) {
        return progB.gamesPlayed - progA.gamesPlayed;
      }
      if (b.wins !== a.wins) return b.wins - a.wins;
    }
    return a.displayName.localeCompare(b.displayName);
  });
}

/**
 * Computes top percentile (1..100) among all placed (>= 10 games) commanders,
 * used to show "Top X% · MMR" for Shaman-tier commanders.
 */
export function computeRankedTopPercentiles(
  rows: PlayerRankingEntry[],
): Map<string, number> {
  const placed = sortPlayerRankingsLadder(
    rows.filter(
      (r) => Math.max(r.wins + r.losses, r.gamesPlayed ?? 0) >= WILDMAN_PLACEMENT_GAMES,
    ),
  );
  const total = placed.length;
  const map = new Map<string, number>();
  if (total === 0) return map;
  placed.forEach((row, idx) => {
    const pct = Math.max(1, Math.ceil(((idx + 1) / total) * 100));
    map.set(row.uid, pct);
  });
  return map;
}

// =========================================================================
// 1. Per-Player Mute & Block Preferences (/playerPreferences/{uid})
// =========================================================================
export function subscribePlayerPreferences(
  uid: string,
  onData: (prefs: PlayerPreferencesDoc) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = `playerPreferences/${uid}`;
  return onSnapshot(
    doc(db, 'playerPreferences', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({ uid, mutedUids: [], blockedUids: [], updatedAt: null });
        return;
      }
      const raw = snapshot.data() as Partial<PlayerPreferencesDoc>;
      onData({
        uid,
        mutedUids: Array.isArray(raw.mutedUids)
          ? raw.mutedUids.filter((x): x is string => typeof x === 'string')
          : [],
        blockedUids: Array.isArray(raw.blockedUids)
          ? raw.blockedUids.filter((x): x is string => typeof x === 'string')
          : [],
        updatedAt: raw.updatedAt ?? null,
      });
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

export async function savePlayerPreferences(
  uid: string,
  mutedUids: string[],
  blockedUids: string[],
): Promise<void> {
  const path = `playerPreferences/${uid}`;
  const cleanMuted = Array.from(new Set(mutedUids)).slice(0, 50);
  const cleanBlocked = Array.from(new Set(blockedUids)).slice(0, 50);
  const ref = doc(db, 'playerPreferences', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        mutedUids: cleanMuted,
        blockedUids: cleanBlocked,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        mutedUids: cleanMuted,
        blockedUids: cleanBlocked,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// 2. Old-School Win/Loss Rankings & Match History (/rankings & /matchHistory)
// =========================================================================
export async function ensurePlayerRankingProfile(
  profile: LobbyPlayer,
): Promise<void> {
  const path = `rankings/${profile.uid}`;
  const ref = doc(db, 'rankings', profile.uid);
  const safeTag = sanitizeOptionalClanTag(profile.clanTag);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: profile.uid,
        displayName: profile.displayName.slice(0, 32),
        rank: profile.rank,
        iconId: profile.iconId,
        clanTag: safeTag,
        wins: 0,
        losses: 0,
        gamesPlayed: 0,
        clanWins: 0,
        clanLosses: 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data() as Partial<PlayerRankingEntry>;
      if (
        existing.displayName !== profile.displayName ||
        existing.rank !== profile.rank ||
        existing.iconId !== profile.iconId ||
        (existing.clanTag ?? '') !== safeTag
      ) {
        await updateDoc(ref, {
          displayName: profile.displayName.slice(0, 32),
          rank: profile.rank,
          iconId: profile.iconId,
          clanTag: safeTag,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function normalizeRankingRow(
  uidFallback: string,
  raw: Partial<PlayerRankingEntry>,
): PlayerRankingEntry {
  const wins = typeof raw.wins === 'number' ? raw.wins : 0;
  const losses = typeof raw.losses === 'number' ? raw.losses : 0;
  const gamesPlayed = Math.max(
    wins + losses,
    typeof raw.gamesPlayed === 'number' ? raw.gamesPlayed : 0,
  );
  const ladder = computeLadderProgress(wins, losses, gamesPlayed);
  const isOwner = raw.iconId === 'creator' || raw.iconId === 'yellow_shaman';
  return {
    uid: raw.uid ?? uidFallback,
    displayName: raw.displayName ?? 'Shaman',
    rank: isOwner ? (raw.rank ?? 'Creator') : ladder.rank,
    iconId: isOwner ? (raw.iconId ?? 'creator') : ladder.iconId,
    clanTag: sanitizeOptionalClanTag(raw.clanTag),
    wins,
    losses,
    gamesPlayed,
    clanWins: typeof raw.clanWins === 'number' ? raw.clanWins : 0,
    clanLosses: typeof raw.clanLosses === 'number' ? raw.clanLosses : 0,
    updatedAt: raw.updatedAt ?? null,
  };
}

export function subscribeAllPlayerRankings(
  onData: (rows: PlayerRankingEntry[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const path = 'rankings';
  const q = query(
    collection(db, path),
    where('updatedAt', '>', Timestamp.fromMillis(0)),
    limit(160),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) =>
        normalizeRankingRow(d.id, d.data() as Partial<PlayerRankingEntry>),
      );
      onData(sortPlayerRankingsLadder(rows));
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    },
  );
}

export async function loadAllPlayerRankings(): Promise<PlayerRankingEntry[]> {
  const path = 'rankings';
  try {
    const q = query(
      collection(db, path),
      where('updatedAt', '>', Timestamp.fromMillis(0)),
      limit(120),
    );
    const snap = await getDocs(q);
    const rows: PlayerRankingEntry[] = snap.docs.map((d) =>
      normalizeRankingRow(d.id, d.data() as Partial<PlayerRankingEntry>),
    );
    return sortPlayerRankingsLadder(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSinglePlayerRanking(
  uid: string,
): Promise<PlayerRankingEntry | null> {
  const path = `rankings/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'rankings', uid));
    if (!snap.exists()) return null;
    return normalizeRankingRow(uid, snap.data() as Partial<PlayerRankingEntry>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadPlayerMatchHistory(
  targetUid: string,
): Promise<MatchHistoryEntry[]> {
  const path = 'matchHistory';
  try {
    const q = query(
      collection(db, path),
      where('createdAt', '>', Timestamp.fromMillis(0)),
      orderBy('createdAt', 'desc'),
      limit(120),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Partial<MatchHistoryEntry>;
        return {
          id: d.id,
          playerUid: raw.playerUid ?? '',
          playerName: raw.playerName ?? 'Shaman',
          playerClanTag: sanitizeOptionalClanTag(raw.playerClanTag),
          mapName: raw.mapName ?? 'Pressured Point',
          mode: raw.mode ?? 'ranked',
          outcome: raw.outcome ?? 'win',
          opponentSummary: raw.opponentSummary ?? 'Rival Tribes',
          clanTagMatched: sanitizeOptionalClanTag(raw.clanTagMatched),
          durationSeconds:
            typeof raw.durationSeconds === 'number' ? raw.durationSeconds : 0,
          createdAt: raw.createdAt ?? null,
        } satisfies MatchHistoryEntry;
      })
      .filter((entry) => entry.playerUid === targetUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SignedMatchToken {
  sessionId: string;
  nonce: string;
  issuedAtMs: number;
  signature: string;
  mode: MatchModeId;
  mapName: string;
}

export async function issueSignedMatchSession(params: {
  hutId?: string | null;
  mapName: string;
  mode: MatchModeId;
  opponentSummary: string;
}): Promise<SignedMatchToken | null> {
  try {
    const callable = httpsCallable<
      {
        hutId?: string | null;
        mapName: string;
        mode: MatchModeId;
        opponentSummary: string;
      },
      SignedMatchToken
    >(functions, 'issueMatchToken');
    const response = await callable({
      hutId: params.hutId ?? null,
      mapName: params.mapName.slice(0, 48),
      mode: params.mode,
      opponentSummary: (params.opponentSummary.trim() || 'AI Rival Tribes').slice(0, 80),
    });
    return response.data ?? null;
  } catch (error) {
    console.warn('Unable to issue server-signed match session token:', error);
    return null;
  }
}

export async function recordMatchOutcome(params: {
  profile: LobbyPlayer;
  mapName: string;
  mode: MatchModeId;
  outcome: MatchOutcomeId;
  opponentSummary: string;
  clanTagMatched?: string;
  durationSeconds: number;
  signedToken?: SignedMatchToken | null;
}): Promise<{ recorded: boolean; disputed?: boolean }> {
  const {
    outcome,
    opponentSummary,
    signedToken,
  } = params;

  if (!signedToken) {
    console.warn(
      'Skipping unverified match submission: no server-signed match token was issued (deploy Firebase Cloud Functions to enable signed ladder scoring).',
    );
    return { recorded: false };
  }

  try {
    const callable = httpsCallable<
      {
        sessionId: string;
        nonce: string;
        issuedAtMs: number;
        signature: string;
        outcome: MatchOutcomeId;
        opponentSummary: string;
      },
      { recorded: boolean; disputed?: boolean; matchId?: string }
    >(functions, 'submitSignedMatchResult');
    const response = await callable({
      sessionId: signedToken.sessionId,
      nonce: signedToken.nonce,
      issuedAtMs: signedToken.issuedAtMs,
      signature: signedToken.signature,
      outcome,
      opponentSummary: (opponentSummary.trim() || 'Rival Tribes').slice(0, 80),
    });
    return {
      recorded: Boolean(response.data?.recorded),
      disputed: Boolean(response.data?.disputed),
    };
  } catch (error) {
    console.warn('Server rejected or could not verify signed match result:', error);
    return { recorded: false };
  }
}

// =========================================================================
// 3. Clans Directory, Membership & MatchMaker Tag Sync (/clans)
// =========================================================================
function normalizeClanRecord(
  id: string,
  raw: Partial<ClanRecord>,
): ClanRecord {
  const approvalStatus: ClanApprovalStatus =
    raw.approvalStatus === 'pending' || raw.approvalStatus === 'rejected'
      ? raw.approvalStatus
      : 'approved';
  return {
    id,
    name: raw.name ?? 'Clan',
    tag: sanitizeOptionalClanTag(raw.tag) || 'CLN',
    description: raw.description ?? '',
    leaderUid: raw.leaderUid ?? '',
    leaderName: raw.leaderName ?? 'Leader',
    memberCount: typeof raw.memberCount === 'number' ? raw.memberCount : 1,
    wins: typeof raw.wins === 'number' ? raw.wins : 0,
    losses: typeof raw.losses === 'number' ? raw.losses : 0,
    approvalStatus,
    reviewedByUid:
      typeof raw.reviewedByUid === 'string' ? raw.reviewedByUid : null,
    reviewedByName:
      typeof raw.reviewedByName === 'string' ? raw.reviewedByName : null,
    reviewNote: typeof raw.reviewNote === 'string' ? raw.reviewNote : '',
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

export async function loadClans(includeUnapproved = false): Promise<ClanRecord[]> {
  const path = 'clans';
  try {
    const q = query(
      collection(db, path),
      where('memberCount', '>=', 1),
      limit(100),
    );
    const snap = await getDocs(q);
    const clans: ClanRecord[] = snap.docs
      .map((d) => normalizeClanRecord(d.id, d.data() as Partial<ClanRecord>))
      .filter((c) => includeUnapproved || c.approvalStatus === 'approved');
    return sortRankingsOldSchool(clans);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeClansForStaff(
  onData: (clans: ClanRecord[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'clans'),
    where('memberCount', '>=', 1),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        normalizeClanRecord(d.id, d.data() as Partial<ClanRecord>),
      );
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    },
  );
}

export function subscribePendingClanSubmissionCount(
  onCount: (count: number) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'clans'),
    where('approvalStatus', '==', 'pending'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onCount(snapshot.size);
    },
    () => {
      onCount(0);
    },
  );
}

export function subscribeMyClanSubmissions(
  uid: string,
  onData: (clans: ClanRecord[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'clans'),
    where('leaderUid', '==', uid),
    limit(20),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        normalizeClanRecord(d.id, d.data() as Partial<ClanRecord>),
      );
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export async function approveClanSubmission(params: {
  clan: ClanRecord;
  reviewer: LobbyPlayer;
  reviewNote?: string;
}): Promise<void> {
  const { clan, reviewer, reviewNote = '' } = params;
  const clanPath = `clans/${clan.id}`;
  try {
    await updateDoc(doc(db, 'clans', clan.id), {
      approvalStatus: 'approved' as ClanApprovalStatus,
      reviewedByUid: reviewer.uid,
      reviewedByName: (reviewer.displayName || 'Staff').slice(0, 32),
      reviewNote: reviewNote.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, clanPath);
  }

  // Equip the newly approved clan tag onto the founder's MatchMaker profile automatically
  if (clan.leaderUid) {
    try {
      await updateDoc(doc(db, 'lobbyPlayers', clan.leaderUid), {
        clanId: clan.id,
        clanTag: sanitizeOptionalClanTag(clan.tag),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if founder profile hasn't been created or can't be updated; they can also click Wear Tag once approved
    }
  }
}

export async function rejectClanSubmission(params: {
  clan: ClanRecord;
  reviewer: LobbyPlayer;
  reviewNote?: string;
}): Promise<void> {
  const { clan, reviewer, reviewNote = '' } = params;
  const clanPath = `clans/${clan.id}`;
  try {
    await updateDoc(doc(db, 'clans', clan.id), {
      approvalStatus: 'rejected' as ClanApprovalStatus,
      reviewedByUid: reviewer.uid,
      reviewedByName: (reviewer.displayName || 'Staff').slice(0, 32),
      reviewNote: reviewNote.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, clanPath);
  }

  // Clear tag if founder somehow held it
  if (clan.leaderUid) {
    try {
      const playerSnap = await getDoc(doc(db, 'lobbyPlayers', clan.leaderUid));
      if (playerSnap.exists() && playerSnap.data()?.clanId === clan.id) {
        await updateDoc(doc(db, 'lobbyPlayers', clan.leaderUid), {
          clanId: null,
          clanTag: '',
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // non-fatal
    }
  }
}

export async function deleteClanSubmission(clanId: string): Promise<void> {
  const clanPath = `clans/${clanId}`;
  try {
    await deleteDoc(doc(db, 'clans', clanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, clanPath);
  }
}

export async function loadClanMembers(
  clanId: string,
): Promise<ClanMemberRecord[]> {
  const path = `clans/${clanId}/members`;
  try {
    const q = query(
      collection(db, 'clans', clanId, 'members'),
      where('joinedAt', '>', Timestamp.fromMillis(0)),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Partial<ClanMemberRecord>;
        return {
          uid: raw.uid ?? d.id,
          displayName: raw.displayName ?? 'Shaman',
          role: raw.role === 'leader' ? 'leader' : 'member',
          joinedAt: raw.joinedAt ?? null,
        } satisfies ClanMemberRecord;
      })
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'leader' ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setPlayerClanTagInLobby(
  profile: LobbyPlayer,
  clanId: string | null,
  clanTag: string,
): Promise<void> {
  const safeTag = sanitizeOptionalClanTag(clanTag);
  const playerPath = `lobbyPlayers/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'lobbyPlayers', profile.uid), {
      clanId: clanId ?? null,
      clanTag: safeTag,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, playerPath);
  }

  // Keep ranking doc tag in sync too (non-fatal if doc not created yet)
  try {
    const rankRef = doc(db, 'rankings', profile.uid);
    const rankSnap = await getDoc(rankRef);
    if (rankSnap.exists()) {
      await updateDoc(rankRef, {
        clanTag: safeTag,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // ignore
  }
}

export async function createClan(params: {
  profile: LobbyPlayer;
  name: string;
  tag: string;
  description: string;
}): Promise<ClanRecord> {
  const { profile, name, tag, description } = params;
  const cleanName = name.trim().slice(0, 32);
  const cleanTag = sanitizeOptionalClanTag(tag);
  const cleanDesc = description.trim().slice(0, 240);

  if (cleanName.length < 2) {
    throw new Error('Clan name must be at least 2 characters.');
  }
  if (cleanTag.length < 2 || cleanTag.length > 5) {
    throw new Error('Clan tag must be 2–5 uppercase letters or numbers.');
  }

  // Leave previous clan first if currently in one
  if (profile.clanId) {
    await leaveClan(profile, profile.clanId).catch(() => {});
  }

  const clanId = makeDocId('clan');
  const clanPath = `clans/${clanId}`;
  try {
    // Step 1: Submit clan as 'pending' — must be accepted by Admin, Tribal Admin, or Creator before tag unlocks in MatchMaker
    await setDoc(doc(db, 'clans', clanId), {
      name: cleanName,
      tag: cleanTag,
      description: cleanDesc,
      leaderUid: profile.uid,
      leaderName: profile.displayName.slice(0, 32),
      memberCount: 1,
      wins: 0,
      losses: 0,
      approvalStatus: 'pending' as ClanApprovalStatus,
      reviewedByUid: null,
      reviewedByName: null,
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, clanPath);
  }

  // Step 2: Register leader member doc
  const memberPath = `clans/${clanId}/members/${profile.uid}`;
  try {
    await setDoc(doc(db, 'clans', clanId, 'members', profile.uid), {
      uid: profile.uid,
      displayName: profile.displayName.slice(0, 32),
      role: 'leader',
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, memberPath);
  }

  // Note: Do NOT equip clan tag in MatchMaker yet — awaits Admin / Tribal Admin / Creator approval in Inbox!

  return {
    id: clanId,
    name: cleanName,
    tag: cleanTag,
    description: cleanDesc,
    leaderUid: profile.uid,
    leaderName: profile.displayName.slice(0, 32),
    memberCount: 1,
    wins: 0,
    losses: 0,
    approvalStatus: 'pending',
    reviewedByUid: null,
    reviewedByName: null,
    reviewNote: '',
    createdAt: null,
    updatedAt: null,
  };
}

export async function joinClan(
  profile: LobbyPlayer,
  clan: ClanRecord,
): Promise<void> {
  if (clan.approvalStatus !== 'approved') {
    throw new Error('This clan is pending staff approval and cannot be joined yet.');
  }
  if (profile.clanId && profile.clanId !== clan.id) {
    await leaveClan(profile, profile.clanId).catch(() => {});
  }

  const memberRef = doc(db, 'clans', clan.id, 'members', profile.uid);
  const memberPath = `clans/${clan.id}/members/${profile.uid}`;
  let alreadyMember = false;
  try {
    const existing = await getDoc(memberRef);
    alreadyMember = existing.exists();
    if (!alreadyMember) {
      await setDoc(memberRef, {
        uid: profile.uid,
        displayName: profile.displayName.slice(0, 32),
        role: 'member',
        joinedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, memberPath);
  }

  if (!alreadyMember) {
    const clanPath = `clans/${clan.id}`;
    const clanRef = doc(db, 'clans', clan.id);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(clanRef);
        if (!snap.exists()) return;
        const prev = snap.data() as Partial<ClanRecord>;
        tx.update(clanRef, {
          memberCount: Math.min(50, (prev.memberCount ?? 1) + 1),
          updatedAt: serverTimestamp(),
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, clanPath);
    }
  }

  await setPlayerClanTagInLobby(profile, clan.id, clan.tag);
}

export async function leaveClan(
  profile: LobbyPlayer,
  clanId: string,
): Promise<void> {
  const memberRef = doc(db, 'clans', clanId, 'members', profile.uid);
  try {
    await deleteDoc(memberRef);
  } catch {
    // ignore if member doc already removed
  }

  const clanRef = doc(db, 'clans', clanId);
  try {
    const snap = await getDoc(clanRef);
    if (snap.exists()) {
      const data = snap.data() as Partial<ClanRecord>;
      const currentCount = data.memberCount ?? 1;
      if (currentCount <= 1 && data.leaderUid === profile.uid) {
        await deleteDoc(clanRef);
      } else if (currentCount > 1) {
        await updateDoc(clanRef, {
          memberCount: currentCount - 1,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // non-fatal cleanup
  }

  await setPlayerClanTagInLobby(profile, null, '');
}

// =========================================================================
// 4. Direct Private Messages (/privateMessages)
// =========================================================================
export function subscribePrivateMessages(
  uid: string,
  onData: (messages: PrivateMessageRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'privateMessages';
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', uid),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: PrivateMessageRecord[] = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<PrivateMessageRecord>;
        return {
          id: d.id,
          fromUid: raw.fromUid ?? '',
          fromName: raw.fromName ?? 'Shaman',
          toUid: raw.toUid ?? '',
          toName: raw.toName ?? 'Shaman',
          participants: Array.isArray(raw.participants) && raw.participants.length === 2
            ? [String(raw.participants[0]), String(raw.participants[1])]
            : [raw.fromUid ?? '', raw.toUid ?? ''],
          text: raw.text ?? '',
          createdAt: raw.createdAt ?? null,
        };
      });
      rows.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return ta - tb;
      });
      onData(rows);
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

export async function sendPrivateMessage(params: {
  fromProfile: LobbyPlayer;
  toUid: string;
  toName: string;
  text: string;
}): Promise<void> {
  const { fromProfile, toUid, toName, text } = params;
  if (fromProfile.uid === toUid) {
    throw new Error('Cannot send a private message to yourself.');
  }
  const trimmed = text.trim().slice(0, 300);
  if (!trimmed) return;
  const msgId = makeDocId('pm');
  const path = `privateMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'privateMessages', msgId), {
      fromUid: fromProfile.uid,
      fromName: fromProfile.displayName.slice(0, 32),
      toUid,
      toName: (toName.trim() || 'Shaman').slice(0, 32),
      participants: [fromProfile.uid, toUid],
      text: trimmed,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================================
// 5. Community Forum (/forumPosts & /forumPosts/{postId}/replies)
// =========================================================================
export async function loadForumPosts(): Promise<ForumPostRecord[]> {
  const path = 'forumPosts';
  try {
    const q = query(
      collection(db, path),
      where('createdAt', '>', Timestamp.fromMillis(0)),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Partial<ForumPostRecord>;
      return {
        id: d.id,
        authorUid: raw.authorUid ?? '',
        authorName: raw.authorName ?? 'Shaman',
        authorRank: raw.authorRank ?? 'Brave',
        authorIconId: raw.authorIconId ?? 'brave',
        authorClanTag: sanitizeOptionalClanTag(raw.authorClanTag),
        category: raw.category ?? 'General',
        title: raw.title ?? 'Untitled Topic',
        body: raw.body ?? '',
        replyCount: typeof raw.replyCount === 'number' ? raw.replyCount : 0,
        createdAt: raw.createdAt ?? null,
        updatedAt: raw.updatedAt ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createForumPost(params: {
  profile: LobbyPlayer;
  category: ForumCategoryId;
  title: string;
  body: string;
}): Promise<ForumPostRecord> {
  const { profile, category, title, body } = params;
  const cleanTitle = title.trim().slice(0, 80);
  const cleanBody = body.trim().slice(0, 1500);
  if (!cleanTitle || !cleanBody) {
    throw new Error('Both a topic title and message body are required.');
  }
  const postId = makeDocId('post');
  const path = `forumPosts/${postId}`;
  const safeTag = sanitizeOptionalClanTag(profile.clanTag);
  try {
    await setDoc(doc(db, 'forumPosts', postId), {
      authorUid: profile.uid,
      authorName: profile.displayName.slice(0, 32),
      authorRank: profile.rank,
      authorIconId: profile.iconId,
      authorClanTag: safeTag,
      category,
      title: cleanTitle,
      body: cleanBody,
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    id: postId,
    authorUid: profile.uid,
    authorName: profile.displayName.slice(0, 32),
    authorRank: profile.rank,
    authorIconId: profile.iconId,
    authorClanTag: safeTag,
    category,
    title: cleanTitle,
    body: cleanBody,
    replyCount: 0,
    createdAt: null,
    updatedAt: null,
  };
}

export async function loadForumReplies(
  postId: string,
): Promise<ForumReplyRecord[]> {
  const path = `forumPosts/${postId}/replies`;
  try {
    const q = query(
      collection(db, 'forumPosts', postId, 'replies'),
      where('createdAt', '>', Timestamp.fromMillis(0)),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Partial<ForumReplyRecord>;
      return {
        id: d.id,
        authorUid: raw.authorUid ?? '',
        authorName: raw.authorName ?? 'Shaman',
        authorRank: raw.authorRank ?? 'Brave',
        authorIconId: raw.authorIconId ?? 'brave',
        authorClanTag: sanitizeOptionalClanTag(raw.authorClanTag),
        body: raw.body ?? '',
        createdAt: raw.createdAt ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createForumReply(params: {
  postId: string;
  profile: LobbyPlayer;
  body: string;
}): Promise<ForumReplyRecord> {
  const { postId, profile, body } = params;
  const cleanBody = body.trim().slice(0, 800);
  if (!cleanBody) {
    throw new Error('Reply text cannot be empty.');
  }
  const replyId = makeDocId('reply');
  const replyPath = `forumPosts/${postId}/replies/${replyId}`;
  const safeTag = sanitizeOptionalClanTag(profile.clanTag);
  try {
    await setDoc(doc(db, 'forumPosts', postId, 'replies', replyId), {
      authorUid: profile.uid,
      authorName: profile.displayName.slice(0, 32),
      authorRank: profile.rank,
      authorIconId: profile.iconId,
      authorClanTag: safeTag,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, replyPath);
  }

  // Increment replyCount on parent post
  const postRef = doc(db, 'forumPosts', postId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(postRef);
      if (!snap.exists()) return;
      const prev = snap.data() as Partial<ForumPostRecord>;
      tx.update(postRef, {
        replyCount: (prev.replyCount ?? 0) + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-fatal counter update
  }

  return {
    id: replyId,
    authorUid: profile.uid,
    authorName: profile.displayName.slice(0, 32),
    authorRank: profile.rank,
    authorIconId: profile.iconId,
    authorClanTag: safeTag,
    body: cleanBody,
    createdAt: null,
  };
}

export async function deleteForumPost(postId: string): Promise<void> {
  const path = `forumPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'forumPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteForumReply(
  postId: string,
  replyId: string,
): Promise<void> {
  const path = `forumPosts/${postId}/replies/${replyId}`;
  try {
    await deleteDoc(doc(db, 'forumPosts', postId, 'replies', replyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// 6. Official Site News (/siteNews + curated official announcements)
// =========================================================================
export const OFFICIAL_FALLBACK_NEWS: readonly SiteNewsRecord[] = [
  {
    id: 'official_launch_rankings',
    authorUid: 'system',
    authorName: 'Populous Dev Team',
    tag: 'Announcement',
    title: 'Old-School Win/Loss Ratio Ladder & Clans Are Live',
    summary:
      'Every Ranked and Ranked Clan Game on Pressured Point now records directly to the persistent Populous: The Gods Are Watching ladder.',
    body:
      'Welcome to Populous: The Gods Are Watching! Classic old-school W/L ratio rankings are now active across MatchMaker. Create or join a Clan on the Clans tab, equip your [TAG] in MatchMaker, and when two or more players wearing the same tag gather in a Hut, enable Ranked Clan Game right beside Non-Ranked to battle for clan glory.',
    createdAt: null,
    builtIn: true,
  },
  {
    id: 'official_four_generals',
    authorUid: 'system',
    authorName: 'Populous Dev Team',
    tag: 'Patch',
    title: 'Four New Shamans Enter the Realm',
    summary:
      'Solar Warlord, Jade Oracle, Iron Dreadlord, and Jotunn God of Ice & Snow join the roster alongside unified spell cast timings.',
    body:
      'Choose your commander from eight distinct Shamans inside MatchMaker Options or the lobby header: Black Wizard, Crimson Shaman, Sunlight Wizard, Green Wizard, Solar Warlord, Jade Oracle, Iron Dreadlord, and Jotunn God of Ice & Snow. All spells now share Blast spell’s crisp cast timing, and Earthquake features a clean icon + white transparent Spacebar-flippable cast bar.',
    createdAt: null,
    builtIn: true,
  },
  {
    id: 'official_pressured_point',
    authorUid: 'system',
    authorName: 'Populous Dev Team',
    tag: 'Tournament',
    title: 'Pressured Point — Official 4-Tribe Skirmish Arena',
    summary:
      'Four symmetrical highland plateaus connected by central crossroads, built for competitive multiplayer and AI training.',
    body:
      'Pressured Point is the flagship 4-Tribe map for both Multiplayer Huts and AI Training. Guard Towers garrison your Shaman for extended spell range, enemy AI tribes expand up to the 199 population cap at fair player build speeds, and Braves support up to 6 Ctrl-queued gather and drop orders.',
    createdAt: null,
    builtIn: true,
  },
];

export async function loadSiteNews(): Promise<SiteNewsRecord[]> {
  const path = 'siteNews';
  try {
    const q = query(
      collection(db, path),
      where('createdAt', '>', Timestamp.fromMillis(0)),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    const docs: SiteNewsRecord[] = snap.docs.map((d) => {
      const raw = d.data() as Partial<SiteNewsRecord>;
      return {
        id: d.id,
        authorUid: raw.authorUid ?? '',
        authorName: raw.authorName ?? 'Creator',
        tag: raw.tag ?? 'Announcement',
        title: raw.title ?? 'Announcement',
        summary: raw.summary ?? '',
        body: raw.body ?? '',
        createdAt: raw.createdAt ?? null,
      };
    });
    return [...docs, ...OFFICIAL_FALLBACK_NEWS];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSiteNews(params: {
  profile: LobbyPlayer;
  tag: NewsTagId;
  title: string;
  summary: string;
  body: string;
}): Promise<SiteNewsRecord> {
  const { profile, tag, title, summary, body } = params;
  const cleanTitle = title.trim().slice(0, 80);
  const cleanSummary = summary.trim().slice(0, 180);
  const cleanBody = body.trim().slice(0, 2000);
  if (!cleanTitle || !cleanSummary || !cleanBody) {
    throw new Error('Title, summary, and article body are required.');
  }
  const newsId = makeDocId('news');
  const path = `siteNews/${newsId}`;
  try {
    await setDoc(doc(db, 'siteNews', newsId), {
      authorUid: profile.uid,
      authorName: profile.displayName.slice(0, 32),
      tag,
      title: cleanTitle,
      summary: cleanSummary,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    id: newsId,
    authorUid: profile.uid,
    authorName: profile.displayName.slice(0, 32),
    tag,
    title: cleanTitle,
    summary: cleanSummary,
    body: cleanBody,
    createdAt: null,
  };
}
