import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { LobbyPlayer } from './lobbyService';
import {
  ARMAGEDDON_DURATION_SECONDS,
  getDailyArmageddonDateKey,
  getDailyArmageddonSeed,
  formatArmageddonSeedCode,
} from '../game/armageddonChallenge';

export interface ArmageddonLeaderboardEntry {
  id: string;
  dateKey: string;
  seedCode: string;
  uid: string;
  displayName: string;
  clanTag: string;
  rank: string;
  clearTimeMs: number;
  squadSize: number;
  squadNames: string[];
  wavesCleared: number;
  parriesCount: number;
  counterSculptCount: number;
  updatedAt: Timestamp | null;
}

export interface SubmitArmageddonRunInput {
  dateKey?: string;
  seedCode?: string;
  clearTimeMs: number;
  squadSize: number;
  squadNames?: string[];
  wavesCleared: number;
  parriesCount: number;
  counterSculptCount: number;
}

export interface SubmitArmageddonRunResult {
  saved: boolean;
  isNewBest: boolean;
  previousBestMs: number | null;
  clearTimeMs: number;
  error?: string;
}

const COLLECTION_NAME = 'armageddonRuns';

function mapEntry(id: string, data: Record<string, unknown>): ArmageddonLeaderboardEntry {
  return {
    id,
    dateKey: typeof data.dateKey === 'string' ? data.dateKey : getDailyArmageddonDateKey(),
    seedCode: typeof data.seedCode === 'string' ? data.seedCode : 'ARM-DAILY',
    uid: typeof data.uid === 'string' ? data.uid : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Challenger',
    clanTag: typeof data.clanTag === 'string' ? data.clanTag : '',
    rank: typeof data.rank === 'string' ? data.rank : 'Initiate',
    clearTimeMs: typeof data.clearTimeMs === 'number' ? data.clearTimeMs : 600000,
    squadSize: typeof data.squadSize === 'number' ? data.squadSize : 1,
    squadNames: Array.isArray(data.squadNames)
      ? data.squadNames.filter((n): n is string => typeof n === 'string').slice(0, 8)
      : [],
    wavesCleared: typeof data.wavesCleared === 'number' ? data.wavesCleared : 0,
    parriesCount: typeof data.parriesCount === 'number' ? data.parriesCount : 0,
    counterSculptCount:
      typeof data.counterSculptCount === 'number' ? data.counterSculptCount : 0,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

/**
 * Live-subscribes to today's daily Armageddon speedrun leaderboard.
 * Sorts client-side by fastest clearTimeMs ascending to avoid requiring a
 * composite Firestore index.
 */
export function subscribeDailyArmageddonLeaderboard(
  dateKey: string,
  onChange: (entries: ArmageddonLeaderboardEntry[]) => void,
  onError?: (err: Error) => void,
): () => void {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('dateKey', '==', dateKey),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapEntry(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.clearTimeMs - b.clearTimeMs);
      onChange(list);
    },
    (err) => {
      onError?.(err);
    },
  );
}

/**
 * Records or improves the authenticated player's personal best clear time
 * for the given UTC dateKey (doc ID: `${dateKey}_${uid}`).
 */
export async function submitArmageddonClearTime(
  profile: LobbyPlayer | null,
  input: SubmitArmageddonRunInput,
): Promise<SubmitArmageddonRunResult> {
  const dateKey = input.dateKey ?? getDailyArmageddonDateKey();
  const seedCode =
    input.seedCode ?? formatArmageddonSeedCode(getDailyArmageddonSeed(dateKey));
  const clampedMs = Math.max(
    10_000,
    Math.min(ARMAGEDDON_DURATION_SECONDS * 1000, Math.round(input.clearTimeMs)),
  );

  if (!profile?.uid) {
    return {
      saved: false,
      isNewBest: false,
      previousBestMs: null,
      clearTimeMs: clampedMs,
      error: 'Sign in to post your clear time to the Daily Leaderboard.',
    };
  }

  const runId = `${dateKey}_${profile.uid}`;
  const ref = doc(db, COLLECTION_NAME, runId);
  const squadSize = Math.max(1, Math.min(8, Math.round(input.squadSize || 1)));
  const wavesCleared = Math.max(0, Math.min(20, Math.round(input.wavesCleared || 0)));
  const parriesCount = Math.max(0, Math.min(500, Math.round(input.parriesCount || 0)));
  const counterSculptCount = Math.max(
    0,
    Math.min(500, Math.round(input.counterSculptCount || 0)),
  );
  const safeClanTag = (profile.clanTag ?? '').trim().slice(0, 5);
  const safeRank = profile.rank || 'Initiate';
  const safeIconId = profile.iconId || 'initiate';

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const prevData = existing.data() as Record<string, unknown>;
      const prevMs =
        typeof prevData.clearTimeMs === 'number' ? prevData.clearTimeMs : null;
      if (prevMs !== null && clampedMs >= prevMs) {
        return {
          saved: false,
          isNewBest: false,
          previousBestMs: prevMs,
          clearTimeMs: clampedMs,
        };
      }
      await updateDoc(ref, {
        displayName: profile.displayName.slice(0, 32),
        clanTag: safeClanTag,
        rank: safeRank,
        iconId: safeIconId,
        clearTimeMs: clampedMs,
        squadSize,
        wavesCleared,
        parriesCount,
        counterSculptCount,
        updatedAt: serverTimestamp(),
      });
      return {
        saved: true,
        isNewBest: true,
        previousBestMs: prevMs,
        clearTimeMs: clampedMs,
      };
    }

    await setDoc(ref, {
      dateKey,
      seedCode: seedCode.slice(0, 24),
      uid: profile.uid,
      displayName: profile.displayName.slice(0, 32),
      clanTag: safeClanTag,
      rank: safeRank,
      iconId: safeIconId,
      clearTimeMs: clampedMs,
      squadSize,
      wavesCleared,
      parriesCount,
      counterSculptCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      saved: true,
      isNewBest: true,
      previousBestMs: null,
      clearTimeMs: clampedMs,
    };
  } catch (err) {
    return {
      saved: false,
      isNewBest: false,
      previousBestMs: null,
      clearTimeMs: clampedMs,
      error: err instanceof Error ? err.message : 'Unable to save leaderboard run.',
    };
  }
}
