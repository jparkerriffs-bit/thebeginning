import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { containsBadWords } from '../services/chatModeration';
import {
  AllianceGroupId,
  InGameChatChannel,
  LobbyChatMessage,
  LobbyPlayer,
  sendHutChatMessage,
  subscribeHutChatMessages,
} from '../services/lobbyService';

interface InGameChatProps {
  hutId: string | null;
  profile: LobbyPlayer | null;
  teamGroup: AllianceGroupId;
  isSpectator?: boolean;
  onNotice?: (message: string) => void;
}

interface LocalFeedMessage {
  id: string;
  uid: string;
  displayName: string;
  clanTag?: string;
  channel: InGameChatChannel;
  teamGroup: AllianceGroupId;
  text: string;
  receivedAtMs: number;
}

const FADE_AFTER_MS = 14000;

export function InGameChat({
  hutId,
  profile,
  teamGroup,
  isSpectator = false,
  onNotice,
}: InGameChatProps) {
  const [openChannel, setOpenChannel] = useState<InGameChatChannel | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [remoteMessages, setRemoteMessages] = useState<LobbyChatMessage[]>([]);
  const [localMessages, setLocalMessages] = useState<LocalFeedMessage[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const joinedAtRef = useRef<number>(Date.now());
  const seenAtMapRef = useRef<Map<string, number>>(new Map());

  // Subscribe to Hut match chat whenever connected to a Hut game
  useEffect(() => {
    joinedAtRef.current = Date.now();
    seenAtMapRef.current.clear();
    setLocalMessages([]);
    if (!hutId) {
      setRemoteMessages([]);
      return;
    }
    const unsub = subscribeHutChatMessages(
      hutId,
      (msgs) => {
        const now = Date.now();
        for (const m of msgs) {
          if (!seenAtMapRef.current.has(m.id)) {
            const msgMs = m.createdAt ? m.createdAt.toMillis() : now;
            seenAtMapRef.current.set(m.id, msgMs);
          }
        }
        setRemoteMessages(msgs);
        setNowMs(now);
      },
      () => {},
    );
    return () => unsub();
  }, [hutId]);

  // Periodic tick to auto-fade older messages when chat input is closed
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Global in-game hotkeys: M -> EVERYONE : | K -> TEAM :
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const typing = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable),
      );

      if (typing) {
        if (e.key === 'Escape' && openChannel !== null) {
          e.preventDefault();
          e.stopPropagation();
          setOpenChannel(null);
          setDraft('');
          inputRef.current?.blur();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        e.stopPropagation();
        setOpenChannel('everyone');
      } else if (e.key === 'k' || e.key === 'K') {
        if (isSpectator) {
          e.preventDefault();
          e.stopPropagation();
          setOpenChannel('everyone');
          onNotice?.('Spectators chat in EVERYONE channel.');
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        setOpenChannel('team');
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [openChannel, isSpectator, onNotice]);

  // Auto-focus input when opened via M or K
  useEffect(() => {
    if (openChannel !== null) {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [openChannel]);

  const combinedMessages = useMemo<LocalFeedMessage[]>(() => {
    const myUid = profile?.uid ?? 'local';
    const remoteMapped: LocalFeedMessage[] = remoteMessages
      .filter((m) => {
        const ch: InGameChatChannel = m.channel === 'team' ? 'team' : 'everyone';
        if (ch === 'everyone') return true;
        if (isSpectator) return false;
        if (m.uid === myUid) return true;
        const msgTeam = typeof m.teamGroup === 'number' ? m.teamGroup : 0;
        return teamGroup > 0 && msgTeam === teamGroup;
      })
      .map((m) => {
        const receivedAtMs =
          seenAtMapRef.current.get(m.id) ??
          (m.createdAt ? m.createdAt.toMillis() : joinedAtRef.current);
        return {
          id: m.id,
          uid: m.uid,
          displayName: m.displayName,
          clanTag: m.clanTag,
          channel: m.channel === 'team' ? 'team' : 'everyone',
          teamGroup: (typeof m.teamGroup === 'number'
            ? m.teamGroup
            : 0) as AllianceGroupId,
          text: m.text,
          receivedAtMs,
        };
      });

    return [...remoteMapped, ...localMessages].slice(-40);
  }, [remoteMessages, localMessages, profile?.uid, teamGroup, isSpectator]);

  const visibleMessages = useMemo(() => {
    if (openChannel !== null) {
      return combinedMessages.slice(-14);
    }
    // When chat input is closed, show only recent messages from this match session
    return combinedMessages
      .filter(
        (m) =>
          m.receivedAtMs >= joinedAtRef.current - 2000 &&
          nowMs - m.receivedAtMs < FADE_AFTER_MS,
      )
      .slice(-7);
  }, [combinedMessages, openChannel, nowMs]);

  useEffect(() => {
    if (openChannel !== null) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [visibleMessages.length, openChannel]);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const ch = openChannel;
      if (!ch || sending) return;
      const trimmed = draft.trim().slice(0, 300);
      if (!trimmed) {
        setOpenChannel(null);
        setDraft('');
        inputRef.current?.blur();
        return;
      }

      if (containsBadWords(trimmed)) {
        setDraft('');
        setOpenChannel(null);
        inputRef.current?.blur();
        onNotice?.('Inappropriate language is not allowed in chat.');
        return;
      }

      if (profile?.muted || profile?.banned) {
        setDraft('');
        setOpenChannel(null);
        inputRef.current?.blur();
        onNotice?.('You are muted in chat.');
        return;
      }

      setDraft('');
      setOpenChannel(null);
      inputRef.current?.blur();

      if (hutId && profile) {
        setSending(true);
        try {
          await sendHutChatMessage(hutId, profile, trimmed, {
            channel: ch,
            teamGroup: ch === 'team' ? teamGroup : 0,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('Missing or insufficient permissions') || msg.includes('"operationType"')) {
            const now = Date.now();
            setNowMs(now);
            setLocalMessages((prev) => [
              ...prev.slice(-24),
              {
                id: `local_${now}_${Math.random().toString(36).slice(2, 6)}`,
                uid: profile.uid,
                displayName: profile.displayName,
                clanTag: profile.clanTag,
                channel: ch,
                teamGroup: ch === 'team' ? teamGroup : 0,
                text: trimmed,
                receivedAtMs: now,
              },
            ]);
            onNotice?.(
              'Publish updated firestore.rules in Firebase Console to sync in-game chat to all players.',
            );
          } else {
            onNotice?.(msg || 'Unable to send chat message.');
          }
        } finally {
          setSending(false);
        }
      } else {
        const now = Date.now();
        setNowMs(now);
        setLocalMessages((prev) => [
          ...prev.slice(-24),
          {
            id: `local_${now}_${Math.random().toString(36).slice(2, 6)}`,
            uid: profile?.uid ?? 'local',
            displayName: profile?.displayName ?? 'Commander',
            clanTag: profile?.clanTag,
            channel: ch,
            teamGroup: ch === 'team' ? teamGroup : 0,
            text: trimmed,
            receivedAtMs: now,
          },
        ]);
      }
    },
    [openChannel, sending, draft, profile, hutId, teamGroup, onNotice],
  );

  if (visibleMessages.length === 0 && openChannel === null) {
    return null;
  }

  return (
    <div
      aria-label="In-Game Chat"
      className="pointer-events-none fixed left-[292px] top-14 z-30 flex w-[420px] max-w-[calc(100vw-312px)] flex-col gap-1.5 select-none"
    >
      {/* Floating Message Feed */}
      {visibleMessages.length > 0 && (
        <div
          className={`flex max-h-56 flex-col gap-1 overflow-y-auto rounded-md px-2.5 py-1.5 transition-colors ${
            openChannel !== null
              ? 'pointer-events-auto border border-white/15 bg-[#070e18]/86 shadow-xl backdrop-blur-sm'
              : 'bg-transparent'
          }`}
        >
          {visibleMessages.map((msg) => {
            const isTeam = msg.channel === 'team';
            return (
              <div
                key={msg.id}
                className="rounded bg-[#060c14]/78 px-2 py-1 text-xs leading-snug shadow-md backdrop-blur-[2px]"
              >
                <span
                  className={`mr-1.5 font-mono text-[10.5px] font-extrabold uppercase tracking-wider ${
                    isTeam ? 'text-[#5ce1ff]' : 'text-[#f6c959]'
                  }`}
                >
                  {isTeam ? 'TEAM :' : 'EVERYONE :'}
                </span>
                <span className="mr-1.5 font-bold text-[#f4f7fb]">
                  {msg.clanTag ? (
                    <span className="mr-1 font-mono text-[10.5px] text-[#f6c959]">
                      [{msg.clanTag}]
                    </span>
                  ) : null}
                  {msg.displayName}:
                </span>
                <span className="break-words text-[#e5eff9]">{msg.text}</span>
              </div>
            );
          })}
          <div ref={feedEndRef} />
        </div>
      )}

      {/* Active Chat Input Bar (opened by M or K) */}
      {openChannel !== null && (
        <form
          onSubmit={handleSubmit}
          className={`pointer-events-auto flex items-center gap-2 rounded-md border-2 bg-[#07101c]/95 px-2.5 py-1.5 shadow-2xl backdrop-blur-md ${
            openChannel === 'team'
              ? 'border-[#5ce1ff]/80'
              : 'border-[#f6c959]/80'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (!isSpectator) {
                setOpenChannel((prev) =>
                  prev === 'everyone' ? 'team' : 'everyone',
                );
              }
              inputRef.current?.focus();
            }}
            title={
              isSpectator
                ? 'Spectators chat in EVERYONE'
                : 'Click to toggle EVERYONE [M] / TEAM [K]'
            }
            className={`shrink-0 cursor-pointer rounded px-2 py-1 font-mono text-xs font-extrabold uppercase tracking-wider transition-colors ${
              openChannel === 'team'
                ? 'bg-[#0e2d45] text-[#7ee8ff] hover:bg-[#153e5e]'
                : 'bg-[#2a200d] text-[#ffe187] hover:bg-[#3a2c12]'
            }`}
          >
            {openChannel === 'team' ? 'TEAM :' : 'EVERYONE :'}
          </button>

          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 300))}
            placeholder={
              openChannel === 'team'
                ? 'Message your team... (Enter to send, Esc to cancel)'
                : 'Message everyone... (Enter to send, Esc to cancel)'
            }
            aria-label={
              openChannel === 'team'
                ? 'Team chat message'
                : 'Everyone chat message'
            }
            className="min-w-0 flex-1 bg-transparent text-xs text-[#f4f7fa] placeholder:text-[#6f88a3] focus:outline-none"
          />

          <button
            type="submit"
            disabled={sending}
            aria-label="Send in-game chat"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded bg-white/10 text-[#f6c959] transition-colors hover:bg-white/20 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  );
}
