import { SPELL_BY_ID, SpellId } from './constants';

export type SpellHotkeyMap = Record<SpellId, string>;

const STORAGE_KEY = 'populous_shaman_spell_hotkeys_v1';

export const ORDERED_SPELL_HOTKEY_IDS: SpellId[] = [
  'convert',
  'blast',
  'ghost_army',
  'swarm',
  'landbridge',
  'lightning',
  'tornado',
  'flatten',
  'earthquake',
  'erode',
  'firestorm',
  'volcano',
];

/**
 * Default Shaman spell hotkeys chosen to avoid colliding with:
 * - 1–9 Control Groups (Ctrl+1–9 assign, 1–9 recall)
 * - M/K In-game Chat (Everyone / Team)
 * - A Attack-Move, V/C/X/Z/F/T Building placement, G Guard, B Call to Arms, O Gate
 */
export const DEFAULT_SPELL_HOTKEYS: SpellHotkeyMap = {
  convert: 'q',
  blast: 'e',
  ghost_army: 'r',
  swarm: 'y',
  landbridge: 'u',
  lightning: 'i',
  tornado: 'p',
  flatten: 'h',
  earthquake: 'j',
  erode: 'n',
  firestorm: 'l',
  volcano: ';',
};

const listeners = new Set<(map: SpellHotkeyMap) => void>();

export function normalizeHotkeyInput(key: string): string {
  if (!key) return '';
  const trimmed = key.trim();
  if (trimmed.length === 1) return trimmed.toLowerCase();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('f') && /^f([1-9]|1[0-2])$/.test(lower)) {
    return lower;
  }
  return '';
}

export function formatSpellHotkeyLabel(key: string | undefined): string {
  if (!key) return '';
  return key.length === 1 ? key.toUpperCase() : key.toUpperCase();
}

export function loadSpellHotkeys(): SpellHotkeyMap {
  const base: SpellHotkeyMap = { ...DEFAULT_SPELL_HOTKEYS };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    for (const id of ORDERED_SPELL_HOTKEY_IDS) {
      const val = parsed[id];
      if (typeof val === 'string') {
        const norm = normalizeHotkeyInput(val);
        if (norm) base[id] = norm;
      }
    }
  } catch {
    // Fall back cleanly to defaults if storage is unavailable or corrupt
  }
  return base;
}

export function saveSpellHotkeys(next: SpellHotkeyMap): SpellHotkeyMap {
  const clean: SpellHotkeyMap = { ...DEFAULT_SPELL_HOTKEYS };
  for (const id of ORDERED_SPELL_HOTKEY_IDS) {
    const norm = normalizeHotkeyInput(next[id] ?? '');
    clean[id] = norm || DEFAULT_SPELL_HOTKEYS[id];
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota issues
    }
  }
  for (const fn of listeners) fn(clean);
  return clean;
}

export function setSingleSpellHotkey(
  spellId: SpellId,
  rawKey: string,
): SpellHotkeyMap {
  const norm = normalizeHotkeyInput(rawKey);
  const current = loadSpellHotkeys();
  if (!norm) return current;
  // Swap cleanly if another spell already holds this key
  const prevKey = current[spellId];
  for (const id of ORDERED_SPELL_HOTKEY_IDS) {
    if (id !== spellId && current[id] === norm) {
      current[id] = prevKey;
    }
  }
  current[spellId] = norm;
  return saveSpellHotkeys(current);
}

export function resetSpellHotkeys(): SpellHotkeyMap {
  return saveSpellHotkeys({ ...DEFAULT_SPELL_HOTKEYS });
}

export function subscribeSpellHotkeys(
  cb: (map: SpellHotkeyMap) => void,
): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function findSpellByHotkey(
  map: SpellHotkeyMap,
  key: string,
): SpellId | null {
  const norm = normalizeHotkeyInput(key);
  if (!norm) return null;
  for (const id of ORDERED_SPELL_HOTKEY_IDS) {
    if (map[id] === norm) return id;
  }
  return null;
}

export function getSpellDisplayName(id: SpellId): string {
  return SPELL_BY_ID[id]?.name ?? id;
}
