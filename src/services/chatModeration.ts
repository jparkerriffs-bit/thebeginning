/**
 * MatchMaker Chat Profanity Filter & Automatic 2-Warning -> 1-Hour Mute Tracker
 */

export const AUTO_MUTE_DURATION_MS = 60 * 60 * 1000; // 1 hour
export const MAX_CHAT_WARNINGS = 2;

const STORAGE_PREFIX = 'reincarnated_chat_mod_v1_';

export interface LocalChatModState {
  warnings: number;
  mutedUntilMs: number;
}

// Word-boundary profanity / slur / severe abuse patterns (matched after normalization)
const BAD_WORD_PATTERNS: readonly RegExp[] = [
  /\bf+u+c+k+(?:e+r+|i+n+g+|e+d+|s+|t+a+r+d+|h+e+a+d+)?\b/i,
  /\bf+u+k+(?:i+n+g+|e+r+|e+d+)?\b/i,
  /\bs+h+i+t+(?:t+y+|h+e+a+d+|s+|t+i+n+g+)?\b/i,
  /\bb+i+t+c+h+(?:e+s+|y+|i+n+g+)?\b/i,
  /\ba+s+s+h+o+l+e+s?\b/i,
  /\bb+a+s+t+a+r+d+s?\b/i,
  /\bd+i+c+k+(?:h+e+a+d+|s+)?\b/i,
  /\bc+o+c+k+(?:s+u+c+k+e+r+|s+)?\b/i,
  /\bp+u+s+s+y+(?:i+e+s+)?\b/i,
  /\bc+u+n+t+s?\b/i,
  /\bw+h+o+r+e+s?\b/i,
  /\bs+l+u+t+s?\b/i,
  /\bt+w+a+t+s?\b/i,
  /\bp+r+i+c+k+s?\b/i,
  /\bw+a+n+k+e+r+s?\b/i,
  /\bd+o+u+c+h+e+(?:b+a+g+)?\b/i,
  /\br+e+t+a+r+d+(?:e+d+|s+)?\b/i,
  /\bf+a+g+(?:g+o+t+|s+)?\b/i,
  /\bn+i+g+g+(?:e+r+|a+)s?\b/i,
  /\bk+i+k+e+s?\b/i,
  /\bs+p+i+c+s?\b/i,
  /\bc+h+i+n+k+s?\b/i,
  /\bk+y+s+\b/i,
  /\bm+o+t+h+e+r+f+u+c+k+(?:e+r+|i+n+g+)?\b/i,
  /\bs+t+f+u+\b/i,
  /\bg+t+f+o+\b/i,
];

function normalizeForProfanityCheck(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/[_\-.*]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function containsBadWords(message: string): boolean {
  const normalized = normalizeForProfanityCheck(message);
  if (!normalized) return false;
  if (BAD_WORD_PATTERNS.some((rx) => rx.test(normalized))) {
    return true;
  }
  // Also catch single-letter-spaced evasion like "f u c k" or "s h i t"
  const collapsedSpaced = normalized.replace(
    /\b([a-z])(?:\s+([a-z])){2,}\b/g,
    (m) => m.replace(/\s+/g, ''),
  );
  if (collapsedSpaced !== normalized) {
    return BAD_WORD_PATTERNS.some((rx) => rx.test(collapsedSpaced));
  }
  return false;
}

export function loadLocalChatModState(uid: string): LocalChatModState {
  if (!uid || typeof window === 'undefined') {
    return { warnings: 0, mutedUntilMs: 0 };
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return { warnings: 0, mutedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<LocalChatModState>;
    const now = Date.now();
    const mutedUntilMs =
      typeof parsed.mutedUntilMs === 'number' && parsed.mutedUntilMs > now
        ? parsed.mutedUntilMs
        : 0;
    const warnings =
      mutedUntilMs === 0 && parsed.mutedUntilMs && parsed.mutedUntilMs <= now
        ? 0
        : typeof parsed.warnings === 'number' && parsed.warnings >= 0
          ? Math.min(MAX_CHAT_WARNINGS, Math.floor(parsed.warnings))
          : 0;
    return { warnings, mutedUntilMs };
  } catch {
    return { warnings: 0, mutedUntilMs: 0 };
  }
}

export function saveLocalChatModState(
  uid: string,
  state: LocalChatModState,
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${uid}`,
      JSON.stringify(state),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function formatMuteRemaining(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}
