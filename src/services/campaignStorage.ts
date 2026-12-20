import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  LevelHeightmap,
  parseLevelPackageString,
  serializeLevelPackageString,
} from '../game/levelData';

export type CampaignDifficulty = 'Standard' | 'Hard' | 'Master';

export interface CampaignWorldRecord {
  id: string;
  ownerUid: string;
  worldNumber: number;
  title: string;
  notes: string;
  difficulty: CampaignDifficulty;
  tribeCount: number;
  treeCount: number;
  wildmenCount: number;
  hasCustomTerrain: boolean;
  storageKey: string;
  completed: boolean;
}

export interface CampaignProgressRecord {
  uid: string;
  completedWorldNumbers: number[];
  aiTrainingRuns: number;
  lastPlayedTitle: string;
}

export const MAX_CAMPAIGN_WORLDS = 25;

const LOCAL_WORLDS_KEY = 'bastion_ridge_campaign_worlds_v1';
const LOCAL_PROGRESS_KEY = 'bastion_ridge_campaign_progress_v1';
const IDB_NAME = 'bastion_ridge_campaign_vault';
const IDB_VERSION = 1;
const IDB_STORE = 'levelPackages';

const VALID_DIFFICULTIES = new Set<CampaignDifficulty>([
  'Standard',
  'Hard',
  'Master',
]);

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Browser IndexedDB storage is unavailable.'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(IDB_STORE)) {
        database.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('Unable to open Campaign level vault.'));
  });
}

export async function saveLevelToVault(
  storageKey: string,
  level: LevelHeightmap,
): Promise<void> {
  const serialized = serializeLevelPackageString(level, level.entities);
  const database = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(serialized, storageKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Failed to store level in Campaign vault.'));
  });
  database.close();
}

export async function loadLevelFromVault(
  storageKey: string,
  fallbackTitle: string,
): Promise<LevelHeightmap | null> {
  try {
    const database = await openVaultDb();
    const raw = await new Promise<string | null>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(storageKey);
      req.onsuccess = () =>
        resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    database.close();
    if (!raw) return null;
    const parsed = parseLevelPackageString(raw, fallbackTitle);
    parsed.filename = fallbackTitle;
    return parsed;
  } catch {
    return null;
  }
}

export async function deleteLevelFromVault(storageKey: string): Promise<void> {
  try {
    const database = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(storageKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    database.close();
  } catch {
    // ignore cleanup failures
  }
}

function readLocalWorlds(ownerUid: string): CampaignWorldRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_WORLDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CampaignWorldRecord => Boolean(item && typeof item === 'object'))
      .map((item) => normalizeWorldRecord(item.id, item, ownerUid))
      .sort((a, b) => a.worldNumber - b.worldNumber);
  } catch {
    return [];
  }
}

function writeLocalWorlds(worlds: CampaignWorldRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_WORLDS_KEY, JSON.stringify(worlds));
  } catch {
    // ignore quota issues for lightweight metadata cache
  }
}

function readLocalProgress(uid: string): CampaignProgressRecord {
  try {
    const raw = window.localStorage.getItem(LOCAL_PROGRESS_KEY);
    if (!raw) {
      return {
        uid,
        completedWorldNumbers: [],
        aiTrainingRuns: 0,
        lastPlayedTitle: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<CampaignProgressRecord>;
    return normalizeProgressRecord(uid, parsed);
  } catch {
    return {
      uid,
      completedWorldNumbers: [],
      aiTrainingRuns: 0,
      lastPlayedTitle: '',
    };
  }
}

function writeLocalProgress(progress: CampaignProgressRecord): void {
  try {
    window.localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

// Completed-level keys are campaign-namespaced: Classic Campaign uses
// world.n (0-24), Katara's Voyage uses 100+n. Keep the accepted range wide
// enough for all campaigns while still rejecting garbage.
const MAX_COMPLETED_KEY = 1000;
const MAX_COMPLETED_ENTRIES = 128;

function normalizeCompletedList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= MAX_COMPLETED_KEY) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort((a, b) => a - b).slice(0, MAX_COMPLETED_ENTRIES);
}

function normalizeProgressRecord(
  uid: string,
  raw: Partial<CampaignProgressRecord> | undefined,
): CampaignProgressRecord {
  return {
    uid,
    completedWorldNumbers: normalizeCompletedList(raw?.completedWorldNumbers),
    aiTrainingRuns: clampInt(raw?.aiTrainingRuns, 0, 100000, 0),
    lastPlayedTitle:
      typeof raw?.lastPlayedTitle === 'string'
        ? raw.lastPlayedTitle.slice(0, 64)
        : '',
  };
}

function normalizeWorldRecord(
  id: string,
  raw: Partial<CampaignWorldRecord>,
  fallbackOwnerUid: string,
): CampaignWorldRecord {
  const worldNumber = clampInt(raw.worldNumber, 1, MAX_CAMPAIGN_WORLDS, 1);
  const title =
    typeof raw.title === 'string' && raw.title.trim().length > 0
      ? raw.title.trim().slice(0, 48)
      : `World ${worldNumber}`;
  const difficulty: CampaignDifficulty =
    typeof raw.difficulty === 'string' &&
    VALID_DIFFICULTIES.has(raw.difficulty as CampaignDifficulty)
      ? (raw.difficulty as CampaignDifficulty)
      : 'Standard';
  const safeId =
    typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)
      ? id
      : makeSafeId('cw');
  const storageKey =
    typeof raw.storageKey === 'string' &&
    /^[a-zA-Z0-9_-]{1,96}$/.test(raw.storageKey)
      ? raw.storageKey
      : `vault_${safeId}`.slice(0, 96);

  return {
    id: safeId,
    ownerUid:
      typeof raw.ownerUid === 'string' && raw.ownerUid.length > 0
        ? raw.ownerUid
        : fallbackOwnerUid,
    worldNumber,
    title,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 240) : '',
    difficulty,
    tribeCount: clampInt(raw.tribeCount, 1, 8, 2),
    treeCount: clampInt(raw.treeCount, 0, 2000, 0),
    wildmenCount: clampInt(raw.wildmenCount, 0, 2000, 0),
    hasCustomTerrain: Boolean(raw.hasCustomTerrain),
    storageKey,
    completed: Boolean(raw.completed),
  };
}

export function extractLevelStats(level: LevelHeightmap): {
  tribeCount: number;
  treeCount: number;
  wildmenCount: number;
} {
  const entities = level.entities;
  if (!entities) {
    return { tribeCount: 2, treeCount: 0, wildmenCount: 0 };
  }
  const spawns = [
    entities.team1Spawn,
    entities.team2Spawn,
    entities.team3Spawn,
    entities.team4Spawn,
    entities.team5Spawn,
    entities.team6Spawn,
    entities.team7Spawn,
    entities.team8Spawn,
  ].filter(Boolean).length;
  return {
    tribeCount: Math.max(1, Math.min(8, spawns || 2)),
    treeCount: Math.max(0, Math.min(2000, entities.trees?.length ?? 0)),
    wildmenCount: Math.max(0, Math.min(2000, entities.wildmen?.length ?? 0)),
  };
}

function buildStarterWorld(ownerUid: string): CampaignWorldRecord {
  const id = `world_1_${ownerUid.slice(0, 12).replace(/[^a-zA-Z0-9_-]/g, '') || 'local'}`;
  return {
    id,
    ownerUid,
    worldNumber: 1,
    title: 'World 1 — Campaign Beginning',
    notes: 'Upload a custom .json or .dat level, or sculpt World 1 in the Level Editor.',
    difficulty: 'Standard',
    tribeCount: 2,
    treeCount: 0,
    wildmenCount: 0,
    hasCustomTerrain: false,
    storageKey: `vault_${id}`.slice(0, 96),
    completed: false,
  };
}

/**
 * Loads all Single Player Campaign worlds and progress. Uses Firestore when
 * signed in with a verified account, with seamless local storage fallback.
 */
export async function loadCampaignData(
  uid: string | null,
): Promise<{
  worlds: CampaignWorldRecord[];
  progress: CampaignProgressRecord;
  cloudSynced: boolean;
}> {
  if (!uid) {
    const localWorlds = readLocalWorlds('local');
    const worlds =
      localWorlds.length > 0 ? localWorlds : [buildStarterWorld('local')];
    if (localWorlds.length === 0) {
      writeLocalWorlds(worlds);
    }
    return {
      worlds,
      progress: readLocalProgress('local'),
      cloudSynced: false,
    };
  }

  let worlds: CampaignWorldRecord[] = [];
  let progress = readLocalProgress(uid);

  try {
    const q = query(
      collection(db, 'campaignLevels'),
      where('ownerUid', '==', uid),
      limit(MAX_CAMPAIGN_WORLDS),
    );
    const snap = await getDocs(q);
    worlds = snap.docs
      .map((d) =>
        normalizeWorldRecord(
          d.id,
          d.data() as Partial<CampaignWorldRecord>,
          uid,
        ),
      )
      .sort((a, b) => a.worldNumber - b.worldNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'campaignLevels');
  }

  try {
    const progSnap = await getDoc(doc(db, 'campaignProgress', uid));
    if (progSnap.exists()) {
      progress = normalizeProgressRecord(
        uid,
        progSnap.data() as Partial<CampaignProgressRecord>,
      );
    } else {
      await setDoc(doc(db, 'campaignProgress', uid), {
        uid,
        completedWorldNumbers: progress.completedWorldNumbers,
        aiTrainingRuns: progress.aiTrainingRuns,
        lastPlayedTitle: progress.lastPlayedTitle,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `campaignProgress/${uid}`);
  }

  if (worlds.length === 0) {
    const starter = buildStarterWorld(uid);
    await createCampaignWorld(uid, starter);
    worlds = [starter];
  }

  writeLocalWorlds(worlds);
  writeLocalProgress(progress);

  return { worlds, progress, cloudSynced: true };
}

export async function createCampaignWorld(
  uid: string | null,
  input: {
    id?: string;
    worldNumber: number;
    title: string;
    notes?: string;
    difficulty?: CampaignDifficulty;
    tribeCount?: number;
    treeCount?: number;
    wildmenCount?: number;
    hasCustomTerrain?: boolean;
    storageKey?: string;
    completed?: boolean;
  },
): Promise<CampaignWorldRecord> {
  const ownerUid = uid ?? 'local';
  const id = input.id ?? makeSafeId('cw');
  const record = normalizeWorldRecord(
    id,
    {
      ...input,
      id,
      ownerUid,
      storageKey: input.storageKey ?? `vault_${id}`.slice(0, 96),
    },
    ownerUid,
  );

  if (uid) {
    const path = `campaignLevels/${record.id}`;
    try {
      await setDoc(doc(db, 'campaignLevels', record.id), {
        ownerUid: record.ownerUid,
        worldNumber: record.worldNumber,
        title: record.title,
        notes: record.notes,
        difficulty: record.difficulty,
        tribeCount: record.tribeCount,
        treeCount: record.treeCount,
        wildmenCount: record.wildmenCount,
        hasCustomTerrain: record.hasCustomTerrain,
        storageKey: record.storageKey,
        completed: record.completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const existing = readLocalWorlds(ownerUid).filter((w) => w.id !== record.id);
  const next = [...existing, record].sort(
    (a, b) => a.worldNumber - b.worldNumber,
  );
  writeLocalWorlds(next);
  return record;
}

export async function updateCampaignWorld(
  uid: string | null,
  world: CampaignWorldRecord,
  patch: Partial<
    Pick<
      CampaignWorldRecord,
      | 'worldNumber'
      | 'title'
      | 'notes'
      | 'difficulty'
      | 'tribeCount'
      | 'treeCount'
      | 'wildmenCount'
      | 'hasCustomTerrain'
      | 'storageKey'
      | 'completed'
    >
  >,
): Promise<CampaignWorldRecord> {
  const ownerUid = uid ?? 'local';
  const next = normalizeWorldRecord(
    world.id,
    { ...world, ...patch, ownerUid },
    ownerUid,
  );

  if (uid) {
    const path = `campaignLevels/${next.id}`;
    try {
      await updateDoc(doc(db, 'campaignLevels', next.id), {
        worldNumber: next.worldNumber,
        title: next.title,
        notes: next.notes,
        difficulty: next.difficulty,
        tribeCount: next.tribeCount,
        treeCount: next.treeCount,
        wildmenCount: next.wildmenCount,
        hasCustomTerrain: next.hasCustomTerrain,
        storageKey: next.storageKey,
        completed: next.completed,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const cached = readLocalWorlds(ownerUid).map((w) =>
    w.id === next.id ? next : w,
  );
  writeLocalWorlds(cached.sort((a, b) => a.worldNumber - b.worldNumber));
  return next;
}

export async function deleteCampaignWorld(
  uid: string | null,
  world: CampaignWorldRecord,
): Promise<void> {
  await deleteLevelFromVault(world.storageKey);
  if (uid) {
    const path = `campaignLevels/${world.id}`;
    try {
      await deleteDoc(doc(db, 'campaignLevels', world.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
  const ownerUid = uid ?? 'local';
  const remaining = readLocalWorlds(ownerUid).filter((w) => w.id !== world.id);
  writeLocalWorlds(remaining);
}

export async function saveCampaignProgress(
  uid: string | null,
  nextProgress: CampaignProgressRecord,
): Promise<CampaignProgressRecord> {
  const ownerUid = uid ?? 'local';
  const normalized = normalizeProgressRecord(ownerUid, nextProgress);

  if (uid) {
    const path = `campaignProgress/${uid}`;
    try {
      await setDoc(doc(db, 'campaignProgress', uid), {
        uid,
        completedWorldNumbers: normalized.completedWorldNumbers,
        aiTrainingRuns: normalized.aiTrainingRuns,
        lastPlayedTitle: normalized.lastPlayedTitle,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  writeLocalProgress(normalized);
  return normalized;
}
