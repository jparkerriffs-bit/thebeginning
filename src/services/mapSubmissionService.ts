import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  cloneLevelHeightmap,
  LevelHeightmap,
  parseLevelPackageString,
  serializeLevelPackageString,
} from '../game/levelData';
import {
  HutMapPack,
  LobbyPlayer,
  sanitizeOptionalClanTag,
} from './lobbyService';

export type MapSubmissionMode = 'multiplayer' | 'campaign';
export type MapSubmissionStatus = 'pending' | 'approved' | 'rejected';
export type MapSubmissionDifficulty = 'Standard' | 'Hard' | 'Master';

export const MAX_MAP_PACKAGE_CHARS = 600_000;

export interface MapSubmissionRecord {
  id: string;
  mode: MapSubmissionMode;
  title: string;
  mapPack: HutMapPack;
  difficulty: MapSubmissionDifficulty;
  tribeCount: number;
  treeCount: number;
  wildmenCount: number;
  fileName: string;
  notes: string;
  packageData: string;
  submitterUid: string;
  submitterName: string;
  submitterClanTag: string;
  status: MapSubmissionStatus;
  publishedToMatchmaker: boolean;
  reviewedByUid: string | null;
  reviewedByName: string | null;
  reviewNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function normalizeMapSubmission(
  id: string,
  raw: Partial<Omit<MapSubmissionRecord, 'id'>>,
): MapSubmissionRecord {
  const mode: MapSubmissionMode =
    raw.mode === 'campaign' ? 'campaign' : 'multiplayer';
  const status: MapSubmissionStatus =
    raw.status === 'approved' || raw.status === 'rejected'
      ? raw.status
      : 'pending';
  const difficulty: MapSubmissionDifficulty =
    raw.difficulty === 'Hard' || raw.difficulty === 'Master'
      ? raw.difficulty
      : 'Standard';
  const mapPack: HutMapPack =
    raw.mapPack === 'Community Maps'
      ? 'Community Maps'
      : 'Bastion Ridge Official';
  return {
    id,
    mode,
    title:
      typeof raw.title === 'string' && raw.title.trim().length > 0
        ? raw.title.trim().slice(0, 48)
        : 'Untitled Map',
    mapPack,
    difficulty,
    tribeCount:
      typeof raw.tribeCount === 'number' && Number.isFinite(raw.tribeCount)
        ? Math.max(1, Math.min(8, Math.round(raw.tribeCount)))
        : 4,
    treeCount:
      typeof raw.treeCount === 'number' && Number.isFinite(raw.treeCount)
        ? Math.max(0, Math.round(raw.treeCount))
        : 0,
    wildmenCount:
      typeof raw.wildmenCount === 'number' && Number.isFinite(raw.wildmenCount)
        ? Math.max(0, Math.round(raw.wildmenCount))
        : 0,
    fileName:
      typeof raw.fileName === 'string' && raw.fileName.trim().length > 0
        ? raw.fileName.trim().slice(0, 96)
        : 'map.json',
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 600) : '',
    packageData: typeof raw.packageData === 'string' ? raw.packageData : '',
    submitterUid: typeof raw.submitterUid === 'string' ? raw.submitterUid : '',
    submitterName:
      typeof raw.submitterName === 'string' && raw.submitterName.trim()
        ? raw.submitterName.trim().slice(0, 32)
        : 'Shaman',
    submitterClanTag: sanitizeOptionalClanTag(raw.submitterClanTag),
    status,
    publishedToMatchmaker: Boolean(raw.publishedToMatchmaker),
    reviewedByUid:
      typeof raw.reviewedByUid === 'string' ? raw.reviewedByUid : null,
    reviewedByName:
      typeof raw.reviewedByName === 'string' ? raw.reviewedByName : null,
    reviewNote:
      typeof raw.reviewNote === 'string' ? raw.reviewNote.slice(0, 240) : '',
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

// Live in-memory registry of approved MatchMaker multiplayer maps + parsed heightmap cache
let publishedMultiplayerMapsCache: MapSubmissionRecord[] = [];
const parsedHeightmapCache = new Map<string, LevelHeightmap>();

export function getPublishedMultiplayerMapsSnapshot(): MapSubmissionRecord[] {
  return publishedMultiplayerMapsCache;
}

export function parseSubmissionLevelHeightmap(
  sub: Pick<MapSubmissionRecord, 'id' | 'title' | 'packageData'>,
): LevelHeightmap | null {
  if (!sub.packageData) return null;
  const cached = parsedHeightmapCache.get(sub.id);
  if (cached) {
    return cloneLevelHeightmap(cached, sub.title);
  }
  try {
    const parsed = parseLevelPackageString(sub.packageData, sub.title);
    parsed.filename = sub.title;
    parsedHeightmapCache.set(sub.id, parsed);
    return cloneLevelHeightmap(parsed, sub.title);
  } catch {
    return null;
  }
}

export function getPublishedMultiplayerMapByName(
  mapName: string,
): MapSubmissionRecord | null {
  return (
    publishedMultiplayerMapsCache.find((m) => m.title === mapName) ?? null
  );
}

export function getPublishedLevelHeightmapByName(
  mapName: string,
): LevelHeightmap | null {
  const match = getPublishedMultiplayerMapByName(mapName);
  if (!match) return null;
  return parseSubmissionLevelHeightmap(match);
}

export function downloadMapSubmissionFile(sub: MapSubmissionRecord): void {
  if (!sub.packageData) return;
  const baseName = (sub.fileName || `${sub.title}.json`).replace(
    /\.dat$/i,
    '.json',
  );
  const finalName = baseName.toLowerCase().endsWith('.json')
    ? baseName
    : `${baseName}.json`;
  const blob = new Blob([sub.packageData], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = finalName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function submitMapForReview(params: {
  profile: LobbyPlayer;
  mode: MapSubmissionMode;
  title: string;
  difficulty: MapSubmissionDifficulty;
  tribeCount: number;
  treeCount: number;
  wildmenCount: number;
  fileName: string;
  notes: string;
  level: LevelHeightmap;
}): Promise<string> {
  const cleanTitle = params.title.trim().slice(0, 48);
  if (!cleanTitle) {
    throw new Error('Please enter a map name.');
  }
  const packageData = serializeLevelPackageString(
    params.level,
    params.level.entities,
  );
  if (packageData.length > MAX_MAP_PACKAGE_CHARS) {
    throw new Error(
      'Map file is too large for online submission (max ~600 KB). Reduce extra entities and try again.',
    );
  }

  const submissionId = makeDocId('mapsub');
  const path = `mapSubmissions/${submissionId}`;
  const cleanFileName = (params.fileName.trim() || `${cleanTitle}.json`).slice(
    0,
    96,
  );
  const cleanNotes = params.notes.trim().slice(0, 600);
  const defaultPack: HutMapPack =
    params.mode === 'multiplayer'
      ? 'Community Maps'
      : 'Bastion Ridge Official';

  try {
    await setDoc(doc(db, 'mapSubmissions', submissionId), {
      mode: params.mode,
      title: cleanTitle,
      mapPack: defaultPack,
      difficulty: params.difficulty,
      tribeCount: Math.max(1, Math.min(8, Math.round(params.tribeCount))),
      treeCount: Math.max(0, Math.min(2000, Math.round(params.treeCount))),
      wildmenCount: Math.max(
        0,
        Math.min(2000, Math.round(params.wildmenCount)),
      ),
      fileName: cleanFileName,
      notes: cleanNotes,
      packageData,
      submitterUid: params.profile.uid,
      submitterName: (params.profile.displayName || 'Shaman').slice(0, 32),
      submitterClanTag: sanitizeOptionalClanTag(params.profile.clanTag),
      status: 'pending' as MapSubmissionStatus,
      publishedToMatchmaker: false,
      reviewedByUid: null,
      reviewedByName: null,
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return submissionId;
}

export async function approveMapSubmission(params: {
  submissionId: string;
  reviewer: LobbyPlayer;
  publishToMatchmaker: boolean;
  mapPack?: HutMapPack;
  reviewNote?: string;
}): Promise<void> {
  const path = `mapSubmissions/${params.submissionId}`;
  try {
    await updateDoc(doc(db, 'mapSubmissions', params.submissionId), {
      status: 'approved' as MapSubmissionStatus,
      publishedToMatchmaker: Boolean(params.publishToMatchmaker),
      ...(params.mapPack ? { mapPack: params.mapPack } : {}),
      reviewedByUid: params.reviewer.uid,
      reviewedByName: (params.reviewer.displayName || 'Staff').slice(0, 32),
      reviewNote: (params.reviewNote ?? '').trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unpublishMapFromMatchmaker(
  submissionId: string,
  reviewer: LobbyPlayer,
): Promise<void> {
  const path = `mapSubmissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'mapSubmissions', submissionId), {
      publishedToMatchmaker: false,
      reviewedByUid: reviewer.uid,
      reviewedByName: (reviewer.displayName || 'Staff').slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectMapSubmission(
  submissionId: string,
  reviewer: LobbyPlayer,
  reviewNote = '',
): Promise<void> {
  const path = `mapSubmissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'mapSubmissions', submissionId), {
      status: 'rejected' as MapSubmissionStatus,
      publishedToMatchmaker: false,
      reviewedByUid: reviewer.uid,
      reviewedByName: (reviewer.displayName || 'Staff').slice(0, 32),
      reviewNote: reviewNote.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMapSubmission(submissionId: string): Promise<void> {
  const path = `mapSubmissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'mapSubmissions', submissionId));
    parsedHeightmapCache.delete(submissionId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMapSubmissionsForStaff(
  onData: (submissions: MapSubmissionRecord[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const path = 'mapSubmissions';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        normalizeMapSubmission(
          d.id,
          d.data() as Partial<Omit<MapSubmissionRecord, 'id'>>,
        ),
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

export function subscribePendingMapSubmissionCount(
  onCount: (count: number) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'mapSubmissions'),
    where('status', '==', 'pending'),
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

export function subscribeMyMapSubmissions(
  uid: string,
  onData: (submissions: MapSubmissionRecord[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'mapSubmissions'),
    where('submitterUid', '==', uid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        normalizeMapSubmission(
          d.id,
          d.data() as Partial<Omit<MapSubmissionRecord, 'id'>>,
        ),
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

export function subscribePublishedMultiplayerMaps(
  onData: (maps: MapSubmissionRecord[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'mapSubmissions'),
    where('publishedToMatchmaker', '==', true),
    limit(60),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) =>
          normalizeMapSubmission(
            d.id,
            d.data() as Partial<Omit<MapSubmissionRecord, 'id'>>,
          ),
        )
        .filter((m) => m.mode === 'multiplayer' && m.status === 'approved');
      list.sort((a, b) => a.title.localeCompare(b.title));
      publishedMultiplayerMapsCache = list;
      onData(list);
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    },
  );
}
