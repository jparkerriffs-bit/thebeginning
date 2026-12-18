import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Send,
  ShieldAlert,
  Trash2,
  VolumeX,
} from 'lucide-react';
import {
  AUTO_MUTE_DURATION_MS,
  containsBadWords,
  formatMuteRemaining,
  loadLocalChatModState,
  MAX_CHAT_WARNINGS,
  saveLocalChatModState,
} from '../services/chatModeration';
import { subscribePlayerPreferences } from '../services/communityService';
import {
  canModerateMatchMaker,
  deleteLobbyMessage,
  LobbyChatMessage,
  LobbyPlayer,
  recordSelfChatModeration,
  sendGlobalMessage,
  subscribeGlobalMessages,
  subscribeOnlinePlayers,
} from '../services/lobbyService';
import {
  RANK_TEXT_COLOR,
  RankIcon,
  resolveDisplayIconId,
  resolveDisplayRankLabel,
} from './RankIcon';

interface MiniMatchMakerChatProps {
  profile: LobbyPlayer | null;
  isCreator: boolean;
  variant?: 'floating' | 'embedded';
}

function formatClock(ts: { toDate: () => Date } | null): string {
  if (!ts) return '--:--';
  const date = ts.toDate();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function MiniMatchMakerChat({
  profile,
  isCreator,
  variant = 'floating',
}: MiniMatchMakerChatProps) {
  const isEmbedded = variant === 'embedded';
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState<LobbyChatMessage[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<LobbyPlayer[]>([]);
  const [mutedUids, setMutedUids] = useState<string[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [warningText, setWarningText] = useState<string | null>(null);
  const [chatWarnings, setChatWarnings] = useState(0);
  const [autoMutedUntilMs, setAutoMutedUntilMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [unreadCount, setUnreadCount] = useState(0);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);

  const profileUid = profile?.uid ?? null;
  const canModerate = canModerateMatchMaker(profile, isCreator);

  // Subscribe to global MatchMaker chat, online players (for staff icons), and mute/block prefs
  useEffect(() => {
    if (!profileUid || profile?.banned) {
      setMessages([]);
      setOnlinePlayers([]);
      return;
    }
    const unsubMsgs = subscribeGlobalMessages(
      (list) => setMessages(list),
      () => {},
    );
    const unsubPlayers = subscribeOnlinePlayers(
      (list) => setOnlinePlayers(list),
      () => {},
    );
    const unsubPrefs = subscribePlayerPreferences(
      profileUid,
      (prefs) => {
        setMutedUids(prefs.mutedUids);
        setBlockedUids(prefs.blockedUids);
      },
      () => {},
    );
    return () => {
      unsubMsgs();
      unsubPlayers();
      unsubPrefs();
    };
  }, [profileUid, profile?.banned]);

  // Sync profanity warnings & 1-hour auto-mute
  useEffect(() => {
    if (!profileUid) {
      setChatWarnings(0);
      setAutoMutedUntilMs(0);
      return;
    }
    const local = loadLocalChatModState(profileUid);
    const remoteMutedUntil = profile?.mutedUntilMs ?? 0;
    const remoteWarnings = profile?.chatWarnings ?? 0;
    const effectiveMutedUntil = Math.max(local.mutedUntilMs, remoteMutedUntil);
    const now = Date.now();
    if (effectiveMutedUntil > now) {
      setAutoMutedUntilMs(effectiveMutedUntil);
      setChatWarnings(
        Math.max(local.warnings, remoteWarnings, MAX_CHAT_WARNINGS),
      );
    } else {
      setAutoMutedUntilMs(0);
      setChatWarnings(Math.max(local.warnings, remoteWarnings));
    }
  }, [profileUid, profile?.mutedUntilMs, profile?.chatWarnings]);

  const autoMuteRemainingMs = Math.max(0, autoMutedUntilMs - nowMs);
  const isAutoMuted = autoMuteRemainingMs > 0;
  const isMuted = Boolean(profile?.muted) || isAutoMuted;

  useEffect(() => {
    if (autoMutedUntilMs <= 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= autoMutedUntilMs) {
        setAutoMutedUntilMs(0);
        setChatWarnings(0);
        setWarningText(null);
        if (profileUid) {
          saveLocalChatModState(profileUid, { warnings: 0, mutedUntilMs: 0 });
          void recordSelfChatModeration(profileUid, 0, 0);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoMutedUntilMs, profileUid]);

  const onlinePlayersByUid = useMemo(() => {
    const map = new Map<string, LobbyPlayer>();
    for (const p of onlinePlayers) map.set(p.uid, p);
    return map;
  }, [onlinePlayers]);

  const hiddenUids = useMemo(
    () => new Set([...mutedUids, ...blockedUids]),
    [mutedUids, blockedUids],
  );

  const visibleMessages = useMemo(
    () => messages.filter((m) => !hiddenUids.has(m.uid)),
    [messages, hiddenUids],
  );

  useEffect(() => {
    if (minimized) {
      if (visibleMessages.length > prevMsgCountRef.current) {
        setUnreadCount(
          (c) => c + (visibleMessages.length - prevMsgCountRef.current),
        );
      }
    } else {
      setUnreadCount(0);
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    prevMsgCountRef.current = visibleMessages.length;
  }, [visibleMessages.length, minimized]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || sending || isMuted || profile.banned) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    if (containsBadWords(trimmed)) {
      const nextWarnings = chatWarnings + 1;
      setDraft('');
      if (nextWarnings >= MAX_CHAT_WARNINGS) {
        const untilMs = Date.now() + AUTO_MUTE_DURATION_MS;
        setChatWarnings(MAX_CHAT_WARNINGS);
        setAutoMutedUntilMs(untilMs);
        setNowMs(Date.now());
        setWarningText(
          'Warning 2/2: Auto-muted for 1 hour due to inappropriate language.',
        );
        saveLocalChatModState(profile.uid, {
          warnings: MAX_CHAT_WARNINGS,
          mutedUntilMs: untilMs,
        });
        void recordSelfChatModeration(profile.uid, MAX_CHAT_WARNINGS, untilMs);
      } else {
        setChatWarnings(nextWarnings);
        setWarningText(
          `Mute Warning (${nextWarnings}/${MAX_CHAT_WARNINGS}): Watch your language — next warning mutes for 1 hour.`,
        );
        saveLocalChatModState(profile.uid, {
          warnings: nextWarnings,
          mutedUntilMs: 0,
        });
        void recordSelfChatModeration(profile.uid, nextWarnings, 0);
      }
      return;
    }

    setWarningText(null);
    setSending(true);
    setDraft('');
    try {
      await sendGlobalMessage(profile, trimmed);
    } catch (err) {
      setDraft(trimmed);
      setWarningText(
        err instanceof Error ? err.message : 'Unable to send message.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msgId: string) => {
    if (!canModerate || deletingId) return;
    setDeletingId(msgId);
    try {
      await deleteLobbyMessage(msgId);
    } catch {
      // ignore
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <aside
      aria-label="MatchMaker Chat"
      onPointerDown={isEmbedded ? undefined : (e) => e.stopPropagation()}
      onMouseDown={isEmbedded ? undefined : (e) => e.stopPropagation()}
      onWheel={isEmbedded ? undefined : (e) => e.stopPropagation()}
      className={
        isEmbedded
          ? 'flex w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900/70 text-slate-100 shadow-xl backdrop-blur-md'
          : `fixed top-5 right-5 z-30 flex flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900/80 text-slate-100 shadow-2xl backdrop-blur-md transition-[width,height] duration-150 ${
              minimized ? 'w-[224px]' : 'w-[320px] max-w-[calc(100vw-2.5rem)]'
            }`
      }
    >
      {/* Compact Header */}
      <button
        type="button"
        onClick={() => {
          setMinimized((v) => !v);
          setUnreadCount(0);
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 border-b border-white/10 bg-slate-950/50 text-left transition-colors hover:bg-slate-800/60 ${
          isEmbedded ? 'px-4 py-2' : 'px-3 py-1.5'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare
            className="h-3.5 w-3.5 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <span
            className={`font-display font-bold tracking-wide text-amber-300 truncate ${
              isEmbedded ? 'text-sm' : 'text-xs'
            }`}
          >
            MatchMaker Chat
          </span>
          {unreadCount > 0 && minimized && (
            <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9.5px] font-extrabold text-slate-950 tabular-nums">
              {unreadCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-data text-[10.5px] text-slate-400 tabular-nums">
            {onlinePlayers.length} online · {visibleMessages.length} msgs
          </span>
          {minimized ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          )}
        </div>
      </button>

      {!minimized && (
        <>
          {!profile ? (
            <div className="px-4 py-4 text-center text-xs text-slate-400">
              Sign in via MatchMaker to read and send live chat messages.
            </div>
          ) : (
            <>
              {/* Messages Feed */}
              <div
                className={`overflow-y-auto space-y-1 ${
                  isEmbedded ? 'h-[172px] px-4 py-2' : 'h-[168px] px-2.5 py-1.5'
                }`}
              >
                {visibleMessages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-[11px] text-slate-500">
                    No MatchMaker messages yet.
                  </div>
                ) : (
                  visibleMessages.map((msg) => {
                    const authorRecord = onlinePlayersByUid.get(msg.uid);
                    const msgIconId = resolveDisplayIconId(
                      msg.iconId,
                      authorRecord?.staffRole,
                    );
                    const msgRankLabel = resolveDisplayRankLabel(
                      msg.rank,
                      msgIconId,
                    );
                    const canDelete = Boolean(
                      canModerate && (isCreator || msg.iconId !== 'creator'),
                    );
                    return (
                      <div
                        key={msg.id}
                        className="group flex items-start gap-1.5 rounded-lg px-1.5 py-0.5 text-[11.5px] leading-snug hover:bg-white/[0.04]"
                      >
                        <span className="mt-0.5 font-mono-data text-[9.5px] text-slate-500 tabular-nums shrink-0">
                          {formatClock(msg.createdAt)}
                        </span>
                        <RankIcon
                          iconId={msgIconId}
                          rankLabel={msgRankLabel}
                          size={14}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 break-words">
                          <span
                            className={`mr-1 font-bold ${RANK_TEXT_COLOR[msgIconId]}`}
                          >
                            {msg.clanTag ? (
                              <span className="mr-0.5 font-mono text-[10px] text-amber-300">
                                [{msg.clanTag}]
                              </span>
                            ) : null}
                            {msg.displayName}:
                          </span>
                          <span className="text-slate-200">{msg.text}</span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId !== null}
                            onClick={() => void handleDelete(msg.id)}
                            title="Delete comment"
                            aria-label="Delete comment"
                            className="shrink-0 cursor-pointer rounded p-0.5 text-slate-400 opacity-0 transition-opacity hover:text-rose-300 group-hover:opacity-100 disabled:opacity-40"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={feedEndRef} />
              </div>

              {warningText && !isMuted && (
                <div className="flex items-center gap-1.5 border-t border-rose-500/35 bg-rose-950/70 px-2.5 py-1 text-[10.5px] text-rose-200">
                  <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                  <span className="truncate">{warningText}</span>
                </div>
              )}

              {isMuted && (
                <div className="flex items-center gap-1.5 border-t border-amber-400/25 bg-amber-950/50 px-2.5 py-1 text-[10.5px] text-amber-200">
                  <VolumeX className="h-3 w-3 shrink-0 text-amber-400" />
                  <span className="truncate">
                    {isAutoMuted
                      ? `Auto-muted (${formatMuteRemaining(autoMuteRemainingMs)} left)`
                      : 'Muted in MatchMaker chat.'}
                  </span>
                </div>
              )}

              {/* Mini Composer */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-1.5 border-t border-white/10 bg-slate-950/55 px-2.5 py-1.5"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 300))}
                  onKeyDown={(e) => e.stopPropagation()}
                  onKeyUp={(e) => e.stopPropagation()}
                  disabled={isMuted}
                  placeholder={
                    isAutoMuted
                      ? `Muted (${formatMuteRemaining(autoMuteRemainingMs)})...`
                      : isMuted
                        ? 'Muted...'
                        : 'Chat with MatchMaker...'
                  }
                  aria-label="MatchMaker chat message"
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none disabled:opacity-55"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim() || isMuted}
                  aria-label="Send chat message"
                  className="inline-flex h-6 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 shadow-md shadow-amber-500/20 hover:from-amber-400 hover:to-yellow-400 disabled:opacity-45"
                >
                  <Send className="h-3 w-3" aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        </>
      )}
    </aside>
  );
}
