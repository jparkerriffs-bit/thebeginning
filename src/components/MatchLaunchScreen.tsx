import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  Send,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  GENERAL_ROSTER,
  GeneralSpriteVariant,
  getGeneralMeta,
  saveSelectedGeneralVariant,
} from '../game/generalSprites';
import { containsBadWords } from '../services/chatModeration';
import {
  cancelHutStaging,
  getHutById,
  getHutSlots,
  getPlayerSeatIndexInHut,
  HutRoom,
  leaveHut,
  LobbyChatMessage,
  LobbyPlayer,
  launchHut,
  selectStagingGeneral,
  sendHutChatMessage,
  setStagingReady,
  subscribeHutChatMessages,
  syncPlayerInStaging,
} from '../services/lobbyService';
import {
  RANK_TEXT_COLOR,
  RankIcon,
  resolveDisplayIconId,
  resolveDisplayRankLabel,
} from './RankIcon';
import { enterGameFullScreen } from '../utils/fullscreen';

interface MatchLaunchScreenProps {
  hut: HutRoom;
  profile: LobbyPlayer;
  onlinePlayersByUid: Map<string, LobbyPlayer>;
  onLeftStaging: () => void;
}

export function MatchLaunchScreen({
  hut,
  profile,
  onlinePlayersByUid,
  onLeftStaging,
}: MatchLaunchScreenProps) {
  const [busyAction, setBusyAction] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [syncingSelf, setSyncingSelf] = useState(true);
  const [chatMessages, setChatMessages] = useState<LobbyChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const syncStartedRef = useRef(false);

  // Switch the game into FullScreen as soon as the Launch Screen opens (and stay FullScreen from then on)
  useEffect(() => {
    void enterGameFullScreen();
  }, []);

  // Play Launch Screen music at -20 dB (10^(-20/20) = 0.1), stopping cleanly when leaving or launching
  useEffect(() => {
    let disposed = false;
    const launchMusic = new Audio('/assets/audio/launch_screen_theme.mp3');
    launchMusic.loop = true;
    launchMusic.volume = Math.pow(10, -20 / 20);

    let resumeOnGesture: (() => void) | null = null;
    const playPromise = launchMusic.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (disposed) return;
        resumeOnGesture = () => {
          if (!disposed) {
            void launchMusic.play().catch(() => {});
          }
          if (resumeOnGesture) {
            window.removeEventListener('pointerdown', resumeOnGesture);
            window.removeEventListener('keydown', resumeOnGesture);
            resumeOnGesture = null;
          }
        };
        window.addEventListener('pointerdown', resumeOnGesture);
        window.addEventListener('keydown', resumeOnGesture);
      });
    }

    return () => {
      disposed = true;
      if (resumeOnGesture) {
        window.removeEventListener('pointerdown', resumeOnGesture);
        window.removeEventListener('keydown', resumeOnGesture);
        resumeOnGesture = null;
      }
      launchMusic.pause();
      launchMusic.currentTime = 0;
    };
  }, []);

  const isHost = hut.hostUid === profile.uid;
  const mySeatIdx = getPlayerSeatIndexInHut(hut, profile.uid);
  const slots = useMemo(() => getHutSlots(hut), [hut]);

  const seatedPlayers = useMemo(() => {
    const out: Array<{
      seatIdx: number;
      uid: string;
      displayName: string;
      rank: LobbyPlayer['rank'];
      iconId: LobbyPlayer['iconId'];
      clanTag?: string;
      staffRole?: LobbyPlayer['staffRole'];
      isHost: boolean;
      isMe: boolean;
      synced: boolean;
      pingMs: number;
      generalVariant: GeneralSpriteVariant | '';
      ready: boolean;
    }> = [];
    for (let i = 0; i < 8; i++) {
      const slot = slots[i];
      if (!slot) continue;
      const livePlayer = onlinePlayersByUid.get(slot.uid);
      out.push({
        seatIdx: i,
        uid: slot.uid,
        displayName: livePlayer?.displayName ?? slot.displayName,
        rank: livePlayer?.rank ?? slot.rank,
        iconId: livePlayer?.iconId ?? slot.iconId,
        clanTag: livePlayer?.clanTag ?? slot.clanTag,
        staffRole: livePlayer?.staffRole,
        isHost: slot.uid === hut.hostUid,
        isMe: slot.uid === profile.uid,
        synced: Boolean(hut.stagingSynced[i]),
        pingMs: hut.stagingPings[i] ?? 0,
        generalVariant: (hut.stagingGenerals[i] ?? '') as GeneralSpriteVariant | '',
        ready: Boolean(hut.stagingReady[i]),
      });
    }
    return out;
  }, [slots, hut, profile.uid, onlinePlayersByUid]);

  const myGeneral: GeneralSpriteVariant | '' =
    mySeatIdx >= 0 ? ((hut.stagingGenerals[mySeatIdx] ?? '') as GeneralSpriteVariant | '') : '';
  const myReady = mySeatIdx >= 0 ? Boolean(hut.stagingReady[mySeatIdx]) : false;
  const mySynced = mySeatIdx >= 0 ? Boolean(hut.stagingSynced[mySeatIdx]) : false;

  // Map each General variant to the seated player who currently owns it
  const ownerByVariant = useMemo(() => {
    const map = new Map<
      GeneralSpriteVariant,
      { seatIdx: number; uid: string; displayName: string }
    >();
    for (const p of seatedPlayers) {
      if (p.generalVariant) {
        map.set(p.generalVariant, {
          seatIdx: p.seatIdx,
          uid: p.uid,
          displayName: p.displayName,
        });
      }
    }
    return map;
  }, [seatedPlayers]);

  const syncedCount = seatedPlayers.filter((p) => p.synced).length;
  const readyCount = seatedPlayers.filter((p) => p.ready).length;
  const allSynced =
    seatedPlayers.length > 0 && syncedCount === seatedPlayers.length;
  const allPickedGenerals =
    seatedPlayers.length > 0 &&
    seatedPlayers.every((p) => Boolean(p.generalVariant));
  const allReady =
    seatedPlayers.length > 0 && readyCount === seatedPlayers.length;
  const canHostLaunch = Boolean(
    isHost && allSynced && allPickedGenerals && allReady && !busyAction,
  );

  // Automatic connection & peer-sync heartbeat upon entering the Launch Screen
  useEffect(() => {
    if (mySeatIdx < 0) return;
    let cancelled = false;

    const runSyncProbe = async () => {
      try {
        const start = performance.now();
        await getHutById(hut.id);
        const rttMs = Math.max(12, Math.round(performance.now() - start));
        if (cancelled) return;
        await syncPlayerInStaging(hut.id, profile.uid, rttMs);
        if (!cancelled) {
          setSyncingSelf(false);
        }
      } catch {
        // Ignore transient sync probe errors and retry on next heartbeat
      }
    };

    if (!syncStartedRef.current) {
      syncStartedRef.current = true;
      setSyncingSelf(true);
      void runSyncProbe();
    }

    const intervalId = window.setInterval(() => {
      void runSyncProbe();
    }, 7000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [hut.id, profile.uid, mySeatIdx]);

  // Live Launch Room chat shared by everyone connected in this Hut
  useEffect(() => {
    const unsub = subscribeHutChatMessages(
      hut.id,
      (msgs) => setChatMessages(msgs),
      () => {},
    );
    return () => unsub();
  }, [hut.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatMessages.length]);

  const handleSendChat = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (sendingChat || profile.muted || profile.banned) return;
      const trimmed = chatDraft.trim();
      if (!trimmed) return;
      if (containsBadWords(trimmed)) {
        setChatDraft('');
        setErrorBanner(
          'Inappropriate language is not allowed in Launch Screen chat.',
        );
        return;
      }
      setSendingChat(true);
      setChatDraft('');
      try {
        await sendHutChatMessage(hut.id, profile, trimmed);
      } catch (err) {
        setChatDraft(trimmed);
        setErrorBanner(
          err instanceof Error ? err.message : 'Unable to send chat message.',
        );
      } finally {
        setSendingChat(false);
      }
    },
    [sendingChat, profile, chatDraft, hut.id],
  );

  const handleSelectGeneral = useCallback(
    async (variant: GeneralSpriteVariant) => {
      if (busyAction || mySeatIdx < 0) return;
      const takenBy = ownerByVariant.get(variant);
      if (takenBy && takenBy.uid !== profile.uid) {
        setErrorBanner(
          `${takenBy.displayName} has already selected ${getGeneralMeta(variant).name}.`,
        );
        return;
      }
      if (myGeneral === variant) return;

      setErrorBanner(null);
      setBusyAction(true);
      try {
        await selectStagingGeneral(hut.id, profile.uid, variant);
        saveSelectedGeneralVariant(variant);
      } catch (err) {
        setErrorBanner(
          err instanceof Error ? err.message : 'Unable to select General.',
        );
      } finally {
        setBusyAction(false);
      }
    },
    [busyAction, mySeatIdx, ownerByVariant, profile.uid, myGeneral, hut.id],
  );

  const handleToggleReady = useCallback(async () => {
    if (busyAction || mySeatIdx < 0) return;
    if (!myReady && !myGeneral) {
      setErrorBanner('Please select your General below before clicking Ready.');
      return;
    }
    setErrorBanner(null);
    setBusyAction(true);
    try {
      await setStagingReady(hut.id, profile.uid, !myReady);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to update Ready state.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [busyAction, mySeatIdx, myReady, myGeneral, hut.id, profile.uid]);

  const handleHostLaunch = useCallback(async () => {
    if (!canHostLaunch) return;
    setErrorBanner(null);
    setBusyAction(true);
    try {
      await launchHut(hut.id, profile.uid);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to launch match.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [canHostLaunch, hut.id, profile.uid]);

  const handleBack = useCallback(async () => {
    if (busyAction) return;
    setErrorBanner(null);
    setBusyAction(true);
    try {
      if (isHost) {
        await cancelHutStaging(hut.id, profile.uid);
      } else {
        await leaveHut(hut.id, profile.uid);
        onLeftStaging();
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to return to MatchMaker.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [busyAction, isHost, hut.id, profile.uid, onLeftStaging]);

  const selectedGeneralMeta = myGeneral ? getGeneralMeta(myGeneral) : null;

  return (
    <main
      onContextMenu={(e) => e.preventDefault()}
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#060b14] bg-cover bg-center text-[#eef4fa] select-none"
      style={{
        backgroundImage:
          "linear-gradient(rgba(5, 9, 17, 0.80), rgba(5, 9, 17, 0.90)), url('/assets/reincarnated-bg.jpg')",
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-4 overflow-y-auto px-5 py-5">
        {/* TOP SECTION: Connection & Sync Stability Roster */}
        <section
          aria-label="Player Connection and Sync Status"
          className="rounded-lg border border-[#3288d6]/45 bg-[#09121f]/90 p-4 shadow-2xl backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded border border-[#f6c959]/55 bg-[#261d0d] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ffe294]">
                  Launch Screen
                </span>
                <h1 className="font-display text-lg font-bold tracking-wide text-[#f6efe0]">
                  {hut.mapName}
                </h1>
                <span className="font-mono-data text-xs text-[#88a8c6]">
                  ({seatedPlayers.length}/{hut.maxPlayers} Tribes)
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#8ea8c3]">
                Connecting and syncing all players before match start to ensure
                a stable session.
              </p>
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                allSynced
                  ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                  : 'border-amber-400/50 bg-amber-950/55 text-amber-200'
              }`}
            >
              {allSynced ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>
                    All Players Synced ({syncedCount}/{seatedPlayers.length}) ·
                    Stable
                  </span>
                </>
              ) : (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                  <span>
                    Syncing Players ({syncedCount}/{seatedPlayers.length})...
                  </span>
                </>
              )}
            </div>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="mt-3 flex items-center justify-between gap-3 rounded-md border border-rose-500/55 bg-rose-950/65 px-3 py-2 text-xs text-rose-100"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="cursor-pointer font-semibold text-rose-200 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Connected Players Sync Grid */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {seatedPlayers.map((p) => {
              const displayIconId = resolveDisplayIconId(p.iconId, p.staffRole);
              const displayRankLabel = resolveDisplayRankLabel(
                p.rank,
                displayIconId,
              );
              const genMeta = p.generalVariant
                ? getGeneralMeta(p.generalVariant)
                : null;

              return (
                <div
                  key={p.uid}
                  className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 transition-colors ${
                    p.ready
                      ? 'border-emerald-500/45 bg-[#0c211d]/85'
                      : p.isMe
                        ? 'border-[#3fa1f8]/55 bg-[#0e1f35]/90'
                        : 'border-white/10 bg-[#0c1626]/80'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <RankIcon
                      iconId={displayIconId}
                      rankLabel={displayRankLabel}
                      size={24}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {p.clanTag && (
                          <span className="font-mono text-[11px] font-bold text-[#f6c959] shrink-0">
                            [{p.clanTag}]
                          </span>
                        )}
                        <span
                          className={`truncate text-sm font-bold ${RANK_TEXT_COLOR[displayIconId]}`}
                        >
                          {p.displayName}
                        </span>
                        {p.isHost && (
                          <span
                            title="Hut Host"
                            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#2d210b] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#f6c959]"
                          >
                            <Crown className="h-2.5 w-2.5" />
                            Host
                          </span>
                        )}
                        {p.isMe && (
                          <span className="shrink-0 text-[10px] font-medium text-[#8fb4d4]">
                            (You)
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                        {p.synced ? (
                          <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                            <Wifi className="h-3 w-3 text-emerald-400" />
                            <span>
                              Synced · {p.pingMs > 0 ? `${p.pingMs}ms` : 'OK'}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>Connecting &amp; Syncing...</span>
                          </span>
                        )}

                        <span className="text-white/20">·</span>

                        {genMeta ? (
                          <span
                            className="inline-flex items-center gap-1 font-semibold truncate"
                            style={{ color: genMeta.accentHex }}
                          >
                            <img
                              src={genMeta.portraitUrl}
                              alt={genMeta.name}
                              draggable={false}
                              className="h-4 w-4 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                            <span className="truncate">{genMeta.name}</span>
                          </span>
                        ) : (
                          <span className="italic text-[#7e98b3]">
                            Choosing General...
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {p.ready ? (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#8fa7c0]">
                        Waiting
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* CENTER SECTION: Exclusive 12-General Selector (4x3 grid) */}
        <section
          aria-label="Select Your General"
          className="flex shrink-0 flex-col justify-center rounded-lg border border-white/12 bg-[#070d17]/90 p-4 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f4f7fb]">
                SELECT YOUR GENERAL
              </h2>
              <p className="mt-0.5 text-[11px] text-[#8da7c2]">
                Each General is exclusive — once selected, other players cannot
                pick it. Your Knights and followers will match your General&apos;s
                colors.
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#eef4fa]">
              {selectedGeneralMeta ? (
                <>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: selectedGeneralMeta.accentHex }}
                  />
                  <span>{selectedGeneralMeta.name}</span>
                </>
              ) : (
                <span className="text-xs font-medium text-[#8ba5c0]">
                  Pick a General to Ready
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {GENERAL_ROSTER.map((gen) => {
              const owner = ownerByVariant.get(gen.variant);
              const isMine = owner?.uid === profile.uid;
              const isTakenByOther = Boolean(owner && owner.uid !== profile.uid);

              return (
                <button
                  key={gen.variant}
                  type="button"
                  disabled={isTakenByOther || busyAction}
                  onClick={() => void handleSelectGeneral(gen.variant)}
                  aria-pressed={isMine}
                  aria-disabled={isTakenByOther}
                  className={`relative flex flex-col items-center justify-center rounded-lg border-2 px-2.5 py-3 text-center transition-all ${
                    isMine
                      ? 'border-[#33a8ff] bg-[#0c2440]/95 shadow-[0_0_18px_rgba(51,168,255,0.42)] cursor-pointer'
                      : isTakenByOther
                        ? 'border-white/10 bg-[#090f19]/75 opacity-45 cursor-not-allowed'
                        : 'border-[#1f74c7]/75 bg-[#081322]/90 hover:border-[#55c2ff] hover:bg-[#0d2038] cursor-pointer'
                  }`}
                >
                  {isMine && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded bg-[#143d66] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#8ce0ff]">
                      <Check className="h-2.5 w-2.5" />
                      Yours
                    </span>
                  )}

                  {isTakenByOther && owner && (
                    <span className="absolute right-2 top-2 inline-flex max-w-[85%] items-center gap-1 rounded bg-[#2a151c] px-1.5 py-0.5 font-mono text-[9px] font-bold text-rose-200 truncate">
                      <Lock className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">{owner.displayName}</span>
                    </span>
                  )}

                  <img
                    src={gen.portraitUrl}
                    alt={gen.name}
                    draggable={false}
                    className={`h-14 w-14 object-contain ${
                      isTakenByOther ? 'grayscale' : ''
                    }`}
                    style={{ imageRendering: 'pixelated' }}
                  />

                  <span
                    className={`mt-2.5 text-sm font-bold leading-tight ${
                      isMine
                        ? 'text-[#7fd6ff]'
                        : isTakenByOther
                          ? 'text-[#6d8096]'
                          : 'text-[#4fb8ff]'
                    }`}
                  >
                    {gen.name}
                  </span>

                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#8da6c0]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: gen.accentHex }}
                    />
                    <span>
                      {isTakenByOther ? 'Locked' : `${gen.title}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* LAUNCH ROOM CHAT (shared by all players connected to this Launch Screen) */}
        <section
          aria-label="Launch Screen Chat"
          className="flex min-h-[165px] flex-1 flex-col overflow-hidden rounded-lg border border-[#3288d6]/35 bg-[#08101c]/90 shadow-xl backdrop-blur-md"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b1626]/90 px-4 py-1.5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-[#5ce1ff]" />
              <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#f6c959]">
                Launch Room Chat
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#7f9bb8]">
              {seatedPlayers.length} connected · {chatMessages.length} msgs
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2 space-y-1">
            {chatMessages.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-xs text-[#6f89a4]">
                Coordinate alliances, spawns, and Generals with connected
                players before launching.
              </div>
            ) : (
              chatMessages.map((msg) => {
                const liveAuthor = onlinePlayersByUid.get(msg.uid);
                const msgIconId = resolveDisplayIconId(
                  msg.iconId,
                  liveAuthor?.staffRole,
                );
                const msgRankLabel = resolveDisplayRankLabel(
                  msg.rank,
                  msgIconId,
                );
                const timeStr = msg.createdAt
                  ? `${String(msg.createdAt.toDate().getHours()).padStart(2, '0')}:${String(msg.createdAt.toDate().getMinutes()).padStart(2, '0')}`
                  : '--:--';
                return (
                  <div
                    key={msg.id}
                    className="flex items-start gap-2 rounded px-1.5 py-0.5 text-xs leading-snug hover:bg-white/[0.03]"
                  >
                    <span className="mt-0.5 shrink-0 font-mono text-[10px] text-[#6a829c]">
                      {timeStr}
                    </span>
                    <RankIcon
                      iconId={msgIconId}
                      rankLabel={msgRankLabel}
                      size={18}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1 break-words">
                      <span
                        className={`mr-1.5 font-bold ${RANK_TEXT_COLOR[msgIconId]}`}
                      >
                        {msg.clanTag ? (
                          <span className="mr-1 font-mono text-[11px] text-[#f6c959]">
                            [{msg.clanTag}]
                          </span>
                        ) : null}
                        {msg.displayName}:
                      </span>
                      <span className="text-[#e6eef7]">{msg.text}</span>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSendChat}
            className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#0b1524]/92 px-3 py-2"
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value.slice(0, 300))}
              disabled={profile.muted || profile.banned}
              placeholder={
                profile.muted
                  ? 'You are muted in chat.'
                  : 'Chat with connected players...'
              }
              aria-label="Launch room chat message"
              className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#060c15] px-3 py-1.5 text-xs text-[#f4f7fa] placeholder:text-[#637991] focus:border-[#5ce1ff]/75 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={
                sendingChat ||
                !chatDraft.trim() ||
                profile.muted ||
                profile.banned
              }
              className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#ffe294]/70 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-3.5 py-1 text-xs font-bold text-[#10141c] transition-[filter] hover:brightness-110 disabled:opacity-45"
            >
              <Send className="h-3 w-3" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </section>

        {/* BOTTOM ACTION BAR: Back / Ready / Host Launch */}
        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/12 bg-[#09121f]/92 px-4 py-3 shadow-xl backdrop-blur-md">
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleBack()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/20 bg-[#121f32] px-4 py-2 text-xs font-semibold text-[#d2e0ee] transition-colors hover:border-[#f6c959]/55 hover:bg-[#1a2c47] disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{isHost ? 'Return Hut to MatchMaker' : 'Leave Launch Screen'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-[#9cb5cf]">
              {!myGeneral
                ? 'Select a General to unlock Ready'
                : !allSynced || syncingSelf
                  ? 'Waiting for all players to finish syncing...'
                  : !allReady
                    ? `Ready: ${readyCount}/${seatedPlayers.length} players`
                    : isHost
                      ? 'All players Ready — click Launch to start!'
                      : 'All players Ready — waiting for Host to Launch...'}
            </span>

            <button
              type="button"
              disabled={busyAction || !myGeneral || !mySynced}
              onClick={() => void handleToggleReady()}
              className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border px-5 py-2 text-xs font-extrabold uppercase tracking-wider transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                myReady
                  ? 'border-emerald-400/80 bg-emerald-600/30 text-emerald-100 hover:bg-emerald-600/45'
                  : 'border-[#5ce1ff]/75 bg-[#10304b] text-[#9cecff] hover:bg-[#164266]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{myReady ? 'Ready (Click to Cancel)' : 'Ready'}</span>
            </button>

            {isHost && (
              <button
                type="button"
                disabled={!canHostLaunch}
                onClick={() => void handleHostLaunch()}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-[#ffe294]/85 bg-gradient-to-b from-[#f3cb60] via-[#dca93c] to-[#be8a24] px-6 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#10141c] shadow-lg transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Launch</span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </main>
  );
}
