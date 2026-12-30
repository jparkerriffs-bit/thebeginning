import {
  ChangeEvent,
  CSSProperties,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { ResolutionSelector } from './ResolutionSelector';
import { SpellHotkeyEditor } from './SpellHotkeyEditor';
import { ArmageddonLeaderboardModal } from './ArmageddonLeaderboardModal';
import {
  Ban,
  Bell,
  Check,
  Compass,
  Eye,
  Hammer,
  History,
  LogOut,
  Mail,
  MousePointer2,
  Pencil,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  ShieldBan,
  Swords,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  computeClassicRating,
  computeRankedTopPercentiles,
  computeWinLossRatio,
  computeWinPct,
  ensurePlayerRankingProfile,
  loadPlayerMatchHistory,
  loadSinglePlayerRanking,
  MatchHistoryEntry,
  PlayerRankingEntry,
  PrivateMessageRecord,
  savePlayerPreferences,
  sendPrivateMessage,
  subscribeAllPlayerRankings,
  subscribePendingClanSubmissionCount,
  subscribePlayerPreferences,
  subscribePrivateMessages,
} from '../services/communityService';
import {
  AUTO_MUTE_DURATION_MS,
  containsBadWords,
  formatMuteRemaining,
  loadLocalChatModState,
  MAX_CHAT_WARNINGS,
  saveLocalChatModState,
} from '../services/chatModeration';
import {
  canAssignStaffRoles,
  canModerateMatchMaker,
  canReviewClanSubmissions,
  canReviewMapSubmissions,
  createArmageddonHut,
  createHut,
  deleteLobbyMessage,
  fetchOnlinePlayersFromServer,
  getHutById,
  getHutSlots,
  hasStaffInboxAccess,
  heartbeatLobbyPresence,
  HutRoom,
  HutSettingsPatch,
  isArmageddonHut,
  joinHut,
  leaveHut,
  LobbyChatMessage,
  LobbyPlayer,
  recordSelfChatModeration,
  sendGlobalMessage,
  setPlayerBanned,
  setPlayerCurrentHut,
  setPlayerInGameStatus,
  setPlayerMuted,
  setPlayerOffline,
  setPlayerStaffRole,
  STAFF_ROLE_LABEL,
  StaffRoleId,
  startHutStaging,
  subscribeBannedPlayers,
  subscribeGlobalMessages,
  subscribeHutById,
  subscribeOnlinePlayers,
  subscribeOpenHuts,
  subscribePlayerById,
  ToggleableSlotKey,
  toggleHutTribeSlot,
  updateHutSettings,
  updatePlayerDisplayName,
  upsertLobbyPlayer,
  upsertLobbyPlayerWithMeta,
} from '../services/lobbyService';
import {
  MapSubmissionRecord,
  subscribePendingMapSubmissionCount,
  subscribePublishedMultiplayerMaps,
} from '../services/mapSubmissionService';
import {
  goLiveStream,
  LiveStreamRecord,
  stopLiveStream,
  STREAM_PLATFORM_META,
  StreamPlatform,
  subscribeLiveStreams,
} from '../services/streamService';
import {
  checkSignupAvailable,
  lookupEmailByUsername,
  registerSignupIdentity,
  USERNAME_PATTERN,
} from '../services/signupGuard';
import { PortalTabId } from './CommunityPortal';
import { HutStagingBar } from './HutStagingBar';
import { MatchLaunchScreen } from './MatchLaunchScreen';
import {
  enterGameFullScreen,
  exitGameApplication,
} from '../utils/fullscreen';
import {
  MatchMakerLauncherDock,
  TribalHutIcon,
} from './MatchMakerLauncherDock';
import { MatchMakerVillageCanvas } from './MatchMakerVillageCanvas';
import {
  computeLadderProgress,
  isStaffOrOwnerIcon,
  RANK_BAR_COLOR,
  RANK_PRIORITY,
  RANK_TEXT_COLOR,
  RankIcon,
  resolveDisplayIconId,
  resolveDisplayRankLabel,
} from './RankIcon';
import { DevShamanMaskIcon } from './TribalTechIcons';

interface MultiplayerLobbyProps {
  onLaunchGame: (hut: HutRoom) => void;
  onSpectatePlayer?: (player: LobbyPlayer, hut: HutRoom | null) => void;
  onLaunchSinglePlayer: () => void;
  onLaunchShamansRift: () => void;
  onOpenLevelEditor: () => void;
  onOpenCommunitySite: (initialTab?: PortalTabId) => void;
  onProfileSync?: (profile: LobbyPlayer | null, isCreator: boolean) => void;
  onLoadCustomDat: (file: File) => void;
  soundEnabled: boolean;
  edgeScrollEnabled: boolean;
  gridVisible: boolean;
  onToggleSound: () => void;
  onToggleEdgeScroll: () => void;
  onToggleGrid: () => void;
  customFirstLevelName: string | null;
  onRestoreDefaultFirstLevel: () => void;
  loadError: string | null;
  onDismissError: () => void;
  embedded?: boolean;
}

const SIGNIN_EMBERS = [
  { left: 6, size: 4, delay: 0, duration: 15, driftX: 30, opacity: 0.55 },
  { left: 14, size: 3, delay: 3.2, duration: 18, driftX: -22, opacity: 0.45 },
  { left: 23, size: 5, delay: 6.1, duration: 16, driftX: 18, opacity: 0.6 },
  { left: 34, size: 3, delay: 1.4, duration: 20, driftX: -30, opacity: 0.4 },
  { left: 47, size: 4, delay: 8.7, duration: 14, driftX: 26, opacity: 0.5 },
  { left: 58, size: 3, delay: 4.9, duration: 17, driftX: -18, opacity: 0.55 },
  { left: 66, size: 5, delay: 10.3, duration: 15, driftX: 34, opacity: 0.45 },
  { left: 74, size: 3, delay: 2.1, duration: 19, driftX: -26, opacity: 0.5 },
  { left: 83, size: 4, delay: 7.5, duration: 16, driftX: 22, opacity: 0.6 },
  { left: 91, size: 3, delay: 5.6, duration: 18, driftX: -20, opacity: 0.45 },
  { left: 52, size: 3, delay: 11.8, duration: 21, driftX: 12, opacity: 0.4 },
  { left: 30, size: 4, delay: 9.4, duration: 14, driftX: -14, opacity: 0.5 },
];

function formatClock(ts: { toDate: () => Date } | null): string {
  if (!ts) return '--:--';
  const date = ts.toDate();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

const HEARTBEAT_INTERVAL_MS = 25_000;
const STALE_LOBBY_PLAYER_MS = 75_000;
const STALE_IN_GAME_PLAYER_MS = 150_000;
const PRESENCE_SWEEP_INTERVAL_MS = 15_000;

function getPlayerUpdatedAtMs(player: LobbyPlayer): number | null {
  const ts = player.updatedAt;
  if (!ts || typeof ts.toMillis !== 'function') return null;
  const ms = ts.toMillis();
  return Number.isFinite(ms) ? ms : null;
}

function isLobbyPlayerFresh(
  player: LobbyPlayer,
  nowMs: number,
  selfUid: string | null,
): boolean {
  if (selfUid && player.uid === selfUid) return true;
  if (!player.online) return false;
  const updatedMs = getPlayerUpdatedAtMs(player);
  if (updatedMs === null) return true;
  const maxAge = player.inGame
    ? STALE_IN_GAME_PLAYER_MS
    : STALE_LOBBY_PLAYER_MS;
  return nowMs - updatedMs <= maxAge;
}

export function MultiplayerLobby({
  onLaunchGame,
  onSpectatePlayer,
  onLaunchSinglePlayer,
  onLaunchShamansRift,
  onOpenLevelEditor,
  onOpenCommunitySite,
  onProfileSync,
  onLoadCustomDat,
  soundEnabled,
  edgeScrollEnabled,
  onToggleSound,
  onToggleEdgeScroll,
  customFirstLevelName,
  onRestoreDefaultFirstLevel,
  loadError,
  onDismissError,
  embedded = false,
}: MultiplayerLobbyProps) {
  const rootSizeClass = embedded ? 'h-full w-full' : 'h-screen w-screen';
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<LobbyPlayer | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Live Firestore collections
  const [onlinePlayers, setOnlinePlayers] = useState<LobbyPlayer[]>([]);
  const [allRankings, setAllRankings] = useState<PlayerRankingEntry[]>([]);
  const [bannedPlayers, setBannedPlayers] = useState<LobbyPlayer[]>([]);
  const [openHuts, setOpenHuts] = useState<HutRoom[]>([]);
  const [activeHutId, setActiveHutId] = useState<string | null>(null);
  const [activeHut, setActiveHut] = useState<HutRoom | null>(null);
  const [globalMessages, setGlobalMessages] = useState<LobbyChatMessage[]>([]);

  // Per-player Mute/Block preferences, PMs, Game History & Players Context Menu
  const [mutedUids, setMutedUids] = useState<string[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [privateMessages, setPrivateMessages] = useState<PrivateMessageRecord[]>(
    [],
  );
  const [contextMenu, setContextMenu] = useState<{
    player: LobbyPlayer;
    x: number;
    y: number;
  } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<LobbyPlayer | null>(null);
  const [historyRanking, setHistoryRanking] =
    useState<PlayerRankingEntry | null>(null);
  const [historyMatches, setHistoryMatches] = useState<MatchHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pmTarget, setPmTarget] = useState<{
    uid: string;
    displayName: string;
  } | null>(null);
  const [pmDraft, setPmDraft] = useState('');
  const [sendingPm, setSendingPm] = useState(false);

  // UI controls
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatWarnings, setChatWarnings] = useState(0);
  const [autoMutedUntilMs, setAutoMutedUntilMs] = useState(0);
  const [chatWarningBanner, setChatWarningBanner] = useState<string | null>(
    null,
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const [busyAction, setBusyAction] = useState(false);
  const [seatBusy, setSeatBusy] = useState(false);
  const [moderatingKey, setModeratingKey] = useState<string | null>(null);
  const [lobbySyncedLive, setLobbySyncedLive] = useState(false);
  const [refreshingLobby, setRefreshingLobby] = useState(false);

  // Inline display name editor
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  // Inline password entry for joining locked Huts
  const [passwordPromptHutId, setPasswordPromptHutId] = useState<string | null>(
    null,
  );
  const [joinPasswordDraft, setJoinPasswordDraft] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);

  // Published MatchMaker community maps + Staff Inbox pending counts (maps + clans)
  const [publishedMaps, setPublishedMaps] = useState<MapSubmissionRecord[]>([]);
  const [pendingMapInboxCount, setPendingMapInboxCount] = useState(0);
  const [pendingClanInboxCount, setPendingClanInboxCount] = useState(0);

  // Live Streams (Go Live from MatchMaker + LIVE badges in Players list)
  const [liveStreams, setLiveStreams] = useState<LiveStreamRecord[]>([]);
  const [streamModalOpen, setStreamModalOpen] = useState(false);
  const [streamPlatform, setStreamPlatform] =
    useState<StreamPlatform>('twitch');
  const [streamUrlDraft, setStreamUrlDraft] = useState('');
  const [streamTitleDraft, setStreamTitleDraft] = useState('');
  const [savingStream, setSavingStream] = useState(false);
  const [armageddonLeaderboardOpen, setArmageddonLeaderboardOpen] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const pmEndRef = useRef<HTMLDivElement | null>(null);
  const optionsFileInputRef = useRef<HTMLInputElement | null>(null);
  const launchedHutRef = useRef<string | null>(null);
  const launchingOutRef = useRef(false);
  const activeUidRef = useRef<string | null>(null);
  const signingOutRef = useRef(false);
  const lastPresenceRecoverAtRef = useRef(0);
  const onlinePlayersLoadedRef = useRef(false);
  const activeHutIdRef = useRef<string | null>(null);
  const joiningHutIdRef = useRef<string | null>(null);
  const switchingFromHutIdRef = useRef<string | null>(null);
  const syncedRankingUidRef = useRef<string | null>(null);
  const userRef = useRef<User | null>(user);
  const profileRef = useRef<LobbyPlayer | null>(profile);
  const onLaunchGameRef = useRef(onLaunchGame);

  userRef.current = user;
  profileRef.current = profile;
  onLaunchGameRef.current = onLaunchGame;

  useEffect(() => {
    activeHutIdRef.current = activeHutId;
  }, [activeHutId]);

  const userUid = user?.uid ?? null;

  if (fatalError) {
    throw fatalError;
  }

  // Track auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (nextUser) {
        signingOutRef.current = false;
      }
      setUser((prev) =>
        prev &&
        nextUser &&
        prev.uid === nextUser.uid &&
        prev.emailVerified === nextUser.emailVerified
          ? prev
          : nextUser,
      );
      setAuthReady(true);
      if (!nextUser) {
        activeHutIdRef.current = null;
        joiningHutIdRef.current = null;
        setProfile(null);
        setActiveHutId(null);
        setActiveHut(null);
        setOnlinePlayers([]);
        setBannedPlayers([]);
        setOpenHuts([]);
        setGlobalMessages([]);
      }
    });
    return unsubscribe;
  }, []);

  // Sync MatchMaker presence profile when signed in (keyed strictly by userUid so token refreshes never tear down an active Hut)
  useEffect(() => {
    const currentUser = userRef.current;
    if (!authReady || !userUid || !currentUser) return;
    let cancelled = false;
    const mountedAtMs = Date.now();
    launchingOutRef.current = false;
    activeUidRef.current = userUid;

    upsertLobbyPlayerWithMeta(currentUser, activeHutIdRef.current)
      .then(async ({ profile: savedProfile, wasOnline, prevUpdatedAtMs }) => {
        if (cancelled) return;
        const existingHutId = !savedProfile.banned
          ? savedProfile.currentHutId
          : null;

        // Only treat a prior currentHutId as abandoned if the hut no longer exists,
        // is already closed, or the previous session went offline / stopped heartbeating.
        // Never close a freshly active Hut (e.g. hosted in another tab or window).
        let clearStaleHut = false;
        let closeAbandonedHut = false;
        if (existingHutId && existingHutId !== activeHutIdRef.current) {
          const existingHut = await getHutById(existingHutId);
          if (cancelled) return;
          if (!existingHut || existingHut.status !== 'open') {
            clearStaleHut = true;
          } else {
            const staleAgeMs = Date.now() - prevUpdatedAtMs;
            const sessionLooksOffline = !wasOnline || staleAgeMs > 90_000;
            if (sessionLooksOffline) {
              clearStaleHut = true;
              closeAbandonedHut = true;
            }
          }
        }

        setProfile(
          clearStaleHut || savedProfile.inGame
            ? {
                ...savedProfile,
                ...(clearStaleHut ? { currentHutId: null } : {}),
                inGame: false,
                inGameHutId: null,
                inGameMapName: '',
              }
            : savedProfile,
        );
        setNameDraft(savedProfile.displayName);

        if (clearStaleHut && existingHutId) {
          if (closeAbandonedHut) {
            void leaveHut(existingHutId, savedProfile.uid).catch(() =>
              setPlayerCurrentHut(savedProfile.uid, null).catch(() => {}),
            );
          } else {
            void setPlayerCurrentHut(savedProfile.uid, null).catch(() => {});
          }
        }
        if (savedProfile.inGame) {
          void setPlayerInGameStatus(savedProfile.uid, false, null, '');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      });

    let pageExitHandled = false;
    const handlePageExit = () => {
      if (pageExitHandled || !activeUidRef.current) return;
      pageExitHandled = true;
      if (
        activeHutIdRef.current &&
        launchedHutRef.current !== activeHutIdRef.current
      ) {
        void leaveHut(activeHutIdRef.current, activeUidRef.current, true);
      }
      // If this tab is idle while another tab of the same account is actively in a Hut,
      // do not mark the shared player document offline or wipe its currentHutId.
      const otherTabInHut = Boolean(
        !activeHutIdRef.current && profileRef.current?.currentHutId,
      );
      if (!otherTabInHut) {
        void setPlayerOffline(activeUidRef.current);
      }
    };
    window.addEventListener('beforeunload', handlePageExit);
    window.addEventListener('pagehide', handlePageExit);

    return () => {
      cancelled = true;
      window.removeEventListener('beforeunload', handlePageExit);
      window.removeEventListener('pagehide', handlePageExit);
      const uid = activeUidRef.current;
      const hutId = activeHutIdRef.current;
      const isStrictModeBounce = Date.now() - mountedAtMs < 500;
      if (uid && hutId && launchedHutRef.current !== hutId && !isStrictModeBounce) {
        void leaveHut(hutId, uid).catch(() => {});
      }
      const otherTabInHut = Boolean(
        !hutId && profileRef.current?.currentHutId,
      );
      if (
        uid &&
        !isStrictModeBounce &&
        !signingOutRef.current &&
        !launchingOutRef.current &&
        !launchedHutRef.current &&
        !otherTabInHut
      ) {
        void setPlayerOffline(uid);
      }
    };
  }, [authReady, userUid]);

  // Live subscription to own profile so mute/ban/clan status updates immediately
  const profileUid = profile?.uid ?? null;
  const isBanned = Boolean(profile?.banned);
  const isCreator = profile?.iconId === 'creator';
  const canModerate = canModerateMatchMaker(profile, isCreator);
  const canManageRoles = canAssignStaffRoles(profile, isCreator);

  // Sync profanity warnings & 1-hour auto-mute from localStorage and Firestore profile
  useEffect(() => {
    if (!profileUid) {
      setChatWarnings(0);
      setAutoMutedUntilMs(0);
      setChatWarningBanner(null);
      return;
    }
    const local = loadLocalChatModState(profileUid);
    const remoteMutedUntil = profile?.mutedUntilMs ?? 0;
    const remoteWarnings = profile?.chatWarnings ?? 0;
    const effectiveMutedUntil = Math.max(local.mutedUntilMs, remoteMutedUntil);
    const now = Date.now();
    if (effectiveMutedUntil > now) {
      setAutoMutedUntilMs(effectiveMutedUntil);
      setChatWarnings(Math.max(local.warnings, remoteWarnings, MAX_CHAT_WARNINGS));
    } else {
      setAutoMutedUntilMs(0);
      setChatWarnings(Math.max(local.warnings, remoteWarnings));
    }
  }, [profileUid, profile?.mutedUntilMs, profile?.chatWarnings]);

  // Live 1-second countdown while auto-muted for 1 hour; automatically unmutes when expired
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
        setChatWarningBanner(null);
        if (profileUid) {
          saveLocalChatModState(profileUid, { warnings: 0, mutedUntilMs: 0 });
          void recordSelfChatModeration(profileUid, 0, 0);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoMutedUntilMs, profileUid]);

  useEffect(() => {
    onProfileSync?.(profile, isCreator);
  }, [profile, isCreator, onProfileSync]);

  // Ensure signed-in player has a ranking document in /rankings/{uid}
  useEffect(() => {
    if (!authReady || !profile || profile.banned) return;
    if (syncedRankingUidRef.current === profile.uid) return;
    syncedRankingUidRef.current = profile.uid;
    void ensurePlayerRankingProfile(profile).catch(() => {});
  }, [authReady, profile]);

  useEffect(() => {
    if (!authReady || !profileUid) return;

    const unsubSelf = subscribePlayerById(
      profileUid,
      (latest) => {
        if (!latest) return;
        setProfile(latest);
        if (latest.banned) {
          activeHutIdRef.current = null;
          setActiveHutId(null);
          setActiveHut(null);
        } else if (
          !latest.online &&
          !signingOutRef.current &&
          userRef.current &&
          Date.now() - lastPresenceRecoverAtRef.current > 5000
        ) {
          lastPresenceRecoverAtRef.current = Date.now();
          void upsertLobbyPlayer(
            userRef.current,
            activeHutIdRef.current,
          ).catch(() => {});
        }
      },
      (err) => setFatalError(err),
    );

    const unsubPrefs = subscribePlayerPreferences(
      profileUid,
      (prefs) => {
        setMutedUids(prefs.mutedUids);
        setBlockedUids(prefs.blockedUids);
      },
      () => {},
    );

    const unsubPms = subscribePrivateMessages(
      profileUid,
      (msgs) => setPrivateMessages(msgs),
      () => {},
    );

    const handleReconnect = () => {
      if (
        !signingOutRef.current &&
        userRef.current &&
        document.visibilityState === 'visible' &&
        Date.now() - lastPresenceRecoverAtRef.current > 15000
      ) {
        lastPresenceRecoverAtRef.current = Date.now();
        void upsertLobbyPlayer(
          userRef.current,
          activeHutIdRef.current,
        ).catch(() => {});
        void fetchOnlinePlayersFromServer()
          .then((serverPlayers) => {
            onlinePlayersLoadedRef.current = true;
            setOnlinePlayers(serverPlayers);
            setPresenceNowMs(Date.now());
            setLobbySyncedLive(true);
          })
          .catch(() => {});
      }
    };
    window.addEventListener('online', handleReconnect);
    document.addEventListener('visibilitychange', handleReconnect);

    return () => {
      window.removeEventListener('online', handleReconnect);
      document.removeEventListener('visibilitychange', handleReconnect);
      unsubSelf();
      unsubPrefs();
      unsubPms();
    };
  }, [authReady, profileUid]);

  // Close player right-click context menu on outside click or Escape
  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  // Subscribe to online players, open Huts, and the single unified MatchMaker chat
  useEffect(() => {
    if (!authReady || !profileUid || isBanned) return;

    const unsubPlayers = subscribeOnlinePlayers(
      (players) => {
        onlinePlayersLoadedRef.current = true;
        setOnlinePlayers(players);
        setPresenceNowMs(Date.now());
      },
      (err) => setFatalError(err),
      (meta) => setLobbySyncedLive(!meta.fromCache),
    );
    const unsubHuts = subscribeOpenHuts(
      (huts) => setOpenHuts(huts),
      (err) => setFatalError(err),
    );
    const unsubGlobalChat = subscribeGlobalMessages(
      (messages) => setGlobalMessages(messages),
      (err) => setFatalError(err),
    );

    const unsubRankings = subscribeAllPlayerRankings((rows) => {
      setAllRankings(rows);
    });

    // Periodic presence heartbeat so remote clients always stay online in Firestore
    const heartbeatTimer = window.setInterval(() => {
      if (!signingOutRef.current) {
        void heartbeatLobbyPresence(profileUid, activeHutIdRef.current);
      }
    }, HEARTBEAT_INTERVAL_MS);

    // Local staleness sweep (zero Firestore reads) so players who crash or close their
    // browser without signing out disappear promptly from the list, village, and open Huts.
    const presenceSweepTimer = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, PRESENCE_SWEEP_INTERVAL_MS);

    return () => {
      window.clearInterval(heartbeatTimer);
      window.clearInterval(presenceSweepTimer);
      unsubPlayers();
      unsubHuts();
      unsubGlobalChat();
      unsubRankings();
    };
  }, [authReady, profileUid, isBanned]);

  const handleRefreshLobby = useCallback(async () => {
    const currentUser = userRef.current;
    if (!currentUser || refreshingLobby) return;
    setRefreshingLobby(true);
    try {
      await upsertLobbyPlayer(currentUser, activeHutIdRef.current);
      const serverPlayers = await fetchOnlinePlayersFromServer();
      onlinePlayersLoadedRef.current = true;
      setOnlinePlayers(serverPlayers);
      setPresenceNowMs(Date.now());
      setLobbySyncedLive(true);
    } catch (err) {
      setStatusBanner(
        err instanceof Error
          ? `MatchMaker sync error: ${err.message}`
          : 'Unable to reach MatchMaker server. Check your internet connection.',
      );
    } finally {
      setRefreshingLobby(false);
    }
  }, [refreshingLobby]);

  // Moderator / Admin / Creator live subscription to banned players list for easy unbanning
  useEffect(() => {
    if (!authReady || !profileUid || !canModerate) {
      setBannedPlayers([]);
      return;
    }

    const unsubBanned = subscribeBannedPlayers(
      (players) => setBannedPlayers(players),
      (err) => setFatalError(err),
    );

    return () => {
      unsubBanned();
    };
  }, [authReady, profileUid, canModerate]);

  // Subscribe to the active Hut document (no separate Hut chat)
  useEffect(() => {
    if (!authReady || !profileUid || !activeHutId) {
      setActiveHut(null);
      return;
    }

    const unsubHut = subscribeHutById(
      activeHutId,
      (hut, fromCache) => {
        const isPendingJoin = joiningHutIdRef.current === activeHutId;
        // A cached or pre-propagation snapshot can predate a newly created/joined Hut
        // and must not eject the player before server sync settles.
        if ((fromCache || isPendingJoin) && !hut) return;
        if (fromCache && hut?.status === 'closed') return;
        if (!hut || hut.status === 'closed') {
          if (switchingFromHutIdRef.current === activeHutId) return;
          activeHutIdRef.current = null;
          joiningHutIdRef.current = null;
          setActiveHut(null);
          setActiveHutId(null);
          void setPlayerCurrentHut(profileUid, null);
          if (hut?.status === 'closed') {
            setStatusBanner('The host closed the Hut.');
          }
          return;
        }

        const stillInside = getHutSlots(hut).some(
          (s) => s?.uid === profileUid,
        );

        if (!stillInside) {
          if (isPendingJoin || fromCache) return;
          if (switchingFromHutIdRef.current === activeHutId) return;
          activeHutIdRef.current = null;
          setActiveHut(null);
          setActiveHutId(null);
          void setPlayerCurrentHut(profileUid, null);
          return;
        }

        if (isPendingJoin && !fromCache) {
          joiningHutIdRef.current = null;
        }

        if (switchingFromHutIdRef.current && switchingFromHutIdRef.current !== hut.id) {
          switchingFromHutIdRef.current = null;
        }
        setActiveHut(hut);

        if (hut.status === 'launched' && launchedHutRef.current !== hut.id) {
          launchedHutRef.current = hut.id;
          void setPlayerCurrentHut(profileUid, null);
          onLaunchGameRef.current(hut);
        }
      },
      (err) => setFatalError(err),
    );

    return () => {
      unsubHut();
    };
  }, [authReady, profileUid, activeHutId]);

  // Auto-scroll MatchMaker chat feed when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [globalMessages.length]);

  const rankingsByUid = useMemo(() => {
    const map = new Map<string, PlayerRankingEntry>();
    for (const r of allRankings) {
      map.set(r.uid, r);
    }
    return map;
  }, [allRankings]);

  const rankedTopPercentileByUid = useMemo(
    () => computeRankedTopPercentiles(allRankings),
    [allRankings],
  );

  // Enrich each logged-in player with live placement / MMR rank from /rankings
  const resolvePlayerEffectiveRank = useCallback(
    (player: LobbyPlayer) => {
      const rec = rankingsByUid.get(player.uid);
      const topPct = rankedTopPercentileByUid.get(player.uid) ?? null;
      const ladder = computeLadderProgress(
        rec?.wins ?? 0,
        rec?.losses ?? 0,
        rec?.gamesPlayed,
        topPct,
      );
      const staffOrOwner = isStaffOrOwnerIcon(player.iconId, player.staffRole);
      const effectiveIconId = staffOrOwner
        ? resolveDisplayIconId(player.iconId, player.staffRole)
        : ladder.iconId;
      const effectiveRankLabel = staffOrOwner
        ? resolveDisplayRankLabel(player.rank, effectiveIconId)
        : ladder.rank;
      return {
        ladder,
        staffOrOwner,
        effectiveIconId,
        effectiveRankLabel,
      };
    },
    [rankingsByUid, rankedTopPercentileByUid],
  );

  // Drop stale / departed players who stopped heartbeating so ghost entries vanish automatically
  const freshOnlinePlayers = useMemo(
    () =>
      onlinePlayers.filter((p) =>
        isLobbyPlayerFresh(p, presenceNowMs, profileUid),
      ),
    [onlinePlayers, presenceNowMs, profileUid],
  );

  // Sort logged-in players: Creator/Staff -> Shaman -> Fire Warrior -> Preacher -> Warrior -> Spy -> Brave -> Wildman
  const sortedPlayers = useMemo(() => {
    const copy = [...freshOnlinePlayers];
    copy.sort((a, b) => {
      const effA = resolvePlayerEffectiveRank(a);
      const effB = resolvePlayerEffectiveRank(b);
      const rankDiff =
        (RANK_PRIORITY[effB.effectiveIconId] ?? 0) -
        (RANK_PRIORITY[effA.effectiveIconId] ?? 0);
      if (rankDiff !== 0) return rankDiff;
      if (effA.ladder.isPlacement && effB.ladder.isPlacement) {
        const gamesDiff = effB.ladder.gamesPlayed - effA.ladder.gamesPlayed;
        if (gamesDiff !== 0) return gamesDiff;
      } else if (effB.ladder.mmr !== effA.ladder.mmr) {
        return effB.ladder.mmr - effA.ladder.mmr;
      }
      return a.displayName.localeCompare(b.displayName);
    });
    return copy;
  }, [freshOnlinePlayers, resolvePlayerEffectiveRank]);

  const activeLobbyPlayers = useMemo(
    () => sortedPlayers.filter((p) => !p.inGame),
    [sortedPlayers],
  );

  const inGamePlayers = useMemo(
    () => sortedPlayers.filter((p) => Boolean(p.inGame)),
    [sortedPlayers],
  );

  const onlinePlayersByUid = useMemo(() => {
    const map = new Map<string, LobbyPlayer>();
    for (const p of freshOnlinePlayers) {
      map.set(p.uid, p);
    }
    return map;
  }, [freshOnlinePlayers]);

  // (Orphaned huts from prior sessions are closed on mount when genuinely offline/stale,
  // or cleanly closed right before explicitly hosting a new Hut—never reactively from openHuts
  // so multi-tab / new-host sessions never close each other's freshly hosted Huts.)

  // Only display huts whose host is actively online and seated inside that hut (all other huts start empty)
  const visibleOpenHuts = useMemo(() => {
    return openHuts.filter((hut) => {
      if (hut.status !== 'open') return false;
      if (hut.id === activeHutId) return true;
      if (profileUid && hut.hostUid === profileUid) return false;
      const hostOnline = onlinePlayersByUid.get(hut.hostUid);
      return Boolean(hostOnline && hostOnline.currentHutId === hut.id);
    });
  }, [openHuts, activeHutId, profileUid, onlinePlayersByUid]);

  // If a guest is seated in an open Hut whose host leaves MatchMaker or goes stale,
  // release the guest back to the lobby after a brief grace period.
  useEffect(() => {
    if (
      !activeHut ||
      !profileUid ||
      activeHut.status !== 'open' ||
      activeHut.hostUid === profileUid ||
      !lobbySyncedLive ||
      !onlinePlayersLoadedRef.current
    ) {
      return;
    }
    const hostOnline = onlinePlayersByUid.get(activeHut.hostUid);
    if (hostOnline) return;

    const timer = window.setTimeout(() => {
      if (
        activeHutIdRef.current === activeHut.id &&
        launchedHutRef.current !== activeHut.id
      ) {
        activeHutIdRef.current = null;
        setActiveHut(null);
        setActiveHutId(null);
        setStatusBanner('The host left MatchMaker, so you left the Hut.');
        void leaveHut(activeHut.id, profileUid).catch(() => {});
      }
    }, 5_000);

    return () => window.clearTimeout(timer);
  }, [activeHut, profileUid, lobbySyncedLive, onlinePlayersByUid]);

  const mutedSet = useMemo(() => new Set(mutedUids), [mutedUids]);
  const blockedSet = useMemo(() => new Set(blockedUids), [blockedUids]);

  const visibleGlobalMessages = useMemo(
    () =>
      globalMessages.filter(
        (m) => !mutedSet.has(m.uid) && !blockedSet.has(m.uid),
      ),
    [globalMessages, mutedSet, blockedSet],
  );

  const activePmMessages = useMemo(() => {
    if (!pmTarget || !profileUid) return [];
    return privateMessages.filter(
      (m) =>
        !blockedSet.has(m.fromUid) &&
        ((m.fromUid === profileUid && m.toUid === pmTarget.uid) ||
          (m.fromUid === pmTarget.uid && m.toUid === profileUid)),
    );
  }, [privateMessages, pmTarget, profileUid, blockedSet]);

  useEffect(() => {
    pmEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activePmMessages.length, pmTarget?.uid]);

  const handleToggleLocalMute = useCallback(
    async (target: LobbyPlayer) => {
      if (!profile || target.uid === profile.uid) return;
      const isCurrentlyMuted = mutedSet.has(target.uid);
      const nextMuted = isCurrentlyMuted
        ? mutedUids.filter((id) => id !== target.uid)
        : [...mutedUids, target.uid];
      setMutedUids(nextMuted);
      setContextMenu(null);
      try {
        await savePlayerPreferences(profile.uid, nextMuted, blockedUids);
        setStatusBanner(
          isCurrentlyMuted
            ? `Unmuted ${target.displayName}.`
            : `Muted ${target.displayName}. Their chat messages are now hidden.`,
        );
      } catch (err) {
        setStatusBanner(
          err instanceof Error ? err.message : 'Unable to update mute list.',
        );
      }
    },
    [profile, mutedSet, mutedUids, blockedUids],
  );

  const handleToggleLocalBlock = useCallback(
    async (target: LobbyPlayer) => {
      if (!profile || target.uid === profile.uid) return;
      const isCurrentlyBlocked = blockedSet.has(target.uid);
      const nextBlocked = isCurrentlyBlocked
        ? blockedUids.filter((id) => id !== target.uid)
        : [...blockedUids, target.uid];
      setBlockedUids(nextBlocked);
      setContextMenu(null);
      try {
        await savePlayerPreferences(profile.uid, mutedUids, nextBlocked);
        setStatusBanner(
          isCurrentlyBlocked
            ? `Unblocked ${target.displayName}.`
            : `Blocked ${target.displayName}. Their messages and PMs are now hidden.`,
        );
      } catch (err) {
        setStatusBanner(
          err instanceof Error ? err.message : 'Unable to update block list.',
        );
      }
    },
    [profile, blockedSet, mutedUids, blockedUids],
  );

  const handleOpenGameHistory = useCallback(async (target: LobbyPlayer) => {
    setContextMenu(null);
    setHistoryTarget(target);
    setHistoryLoading(true);
    setHistoryRanking(null);
    setHistoryMatches([]);
    try {
      const [ranking, matches] = await Promise.all([
        loadSinglePlayerRanking(target.uid),
        loadPlayerMatchHistory(target.uid),
      ]);
      setHistoryRanking(ranking);
      setHistoryMatches(matches);
    } catch (err) {
      setStatusBanner(
        err instanceof Error ? err.message : 'Unable to load game history.',
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const handleJoinAsSpectator = useCallback(
    async (target: LobbyPlayer) => {
      if (!onSpectatePlayer) return;
      setContextMenu(null);
      setBusyAction(true);
      try {
        if (profile && activeHutId && activeHut?.status === 'open') {
          await leaveHut(activeHutId, profile.uid).catch(() => {});
          setActiveHutId(null);
          setActiveHut(null);
        }
        const hut = target.inGameHutId
          ? await getHutById(target.inGameHutId)
          : null;
        launchingOutRef.current = true;
        onSpectatePlayer(target, hut);
      } catch (err) {
        launchingOutRef.current = false;
        setStatusBanner(
          err instanceof Error
            ? err.message
            : 'Unable to join game as spectator.',
        );
      } finally {
        setBusyAction(false);
      }
    },
    [onSpectatePlayer, profile, activeHutId, activeHut],
  );

  const handleOpenPrivateMessage = useCallback((target: LobbyPlayer) => {
    setContextMenu(null);
    setPmTarget({ uid: target.uid, displayName: target.displayName });
    setPmDraft('');
  }, []);

  const handleSendPm = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!profile || !pmTarget || sendingPm) return;
      const trimmed = pmDraft.trim();
      if (!trimmed) return;
      setSendingPm(true);
      setPmDraft('');
      try {
        await sendPrivateMessage({
          fromProfile: profile,
          toUid: pmTarget.uid,
          toName: pmTarget.displayName,
          text: trimmed,
        });
      } catch (err) {
        setPmDraft(trimmed);
        setStatusBanner(
          err instanceof Error ? err.message : 'Unable to send private message.',
        );
      } finally {
        setSendingPm(false);
      }
    },
    [profile, pmTarget, sendingPm, pmDraft],
  );

  const authErrorMessage = (error: unknown): string => {
    const code =
      typeof error === 'object' && error && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    switch (code) {
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Incorrect email or password.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Try signing in.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'auth/network-request-failed':
        return 'Network error. Check your connection and try again.';
      default:
        return error instanceof Error ? error.message : 'Authentication failed.';
    }
  };

  const handleEmailAuth = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (signingIn) return;
      const username = authUsername.trim();
      const password = authPassword;
      const email = authEmail.trim();
      if (!password || (authMode === 'login' ? !username : !username || !email)) {
        setStatusBanner(
          authMode === 'signup'
            ? 'Please enter your username, email, and password.'
            : 'Please enter your username and password.',
        );
        return;
      }
      if (!USERNAME_PATTERN.test(username)) {
        setStatusBanner(
          'Username must be 3-16 characters: letters, numbers, and underscores only.',
        );
        return;
      }
      if (authMode === 'signup' && password.length < 6) {
        setStatusBanner('Password must be at least 6 characters.');
        return;
      }
      setStatusBanner(null);
      setSigningIn(true);
      try {
        if (authMode === 'signup') {
          const availability = await checkSignupAvailable(username);
          if (!availability.ok || !availability.ipHash) {
            setStatusBanner(availability.error ?? 'Unable to create account.');
            return;
          }
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          try {
            await updateProfile(cred.user, { displayName: username });
            await registerSignupIdentity(
              cred.user.uid,
              username,
              email,
              availability.ipHash,
            );
            void updatePlayerDisplayName(cred.user.uid, username).catch(() => {});
          } catch {
            // A racing signup claimed the name/IP — remove the fresh account
            // so the slot stays open for a retry.
            try {
              await deleteUser(cred.user);
            } catch {
              // Best effort; the account simply won't have lobby access issues.
            }
            setStatusBanner(
              'That username or network was just claimed by another signup. Please try again.',
            );
            return;
          }
          try {
            await sendEmailVerification(cred.user);
          } catch {
            // Verification email is best-effort; user can resend later.
          }
          setStatusBanner(
            'Account created! We sent a verification link to your email.',
          );
        } else {
          const resolvedEmail = await lookupEmailByUsername(username);
          if (!resolvedEmail) {
            setStatusBanner('Invalid username or password.');
            return;
          }
          await signInWithEmailAndPassword(auth, resolvedEmail, password);
        }
      } catch (error) {
        setStatusBanner(authErrorMessage(error));
      } finally {
        setSigningIn(false);
      }
    },
    [authMode, authUsername, authEmail, authPassword, signingIn],
  );

  const handleForgotPassword = useCallback(async () => {
    const username = authUsername.trim();
    if (!username) {
      setStatusBanner('Enter your username above, then tap Forgot password.');
      return;
    }
    const resolvedEmail = await lookupEmailByUsername(username);
    if (!resolvedEmail) {
      setStatusBanner('Invalid username or password.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, resolvedEmail);
      setStatusBanner('Password reset link sent — check your inbox.');
    } catch (error) {
      setStatusBanner(authErrorMessage(error));
    }
  }, [authUsername]);

  useEffect(() => {
    if (!optionsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOptionsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [optionsOpen]);

  const handleOptionsFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setOptionsOpen(false);
        onLoadCustomDat(file);
      }
      e.target.value = '';
    },
    [onLoadCustomDat],
  );

  const handleSignOut = useCallback(async () => {
    signingOutRef.current = true;
    if (profile) {
      if (activeHutId && activeHut?.status === 'open') {
        await leaveHut(activeHutId, profile.uid).catch(() => {});
      }
      await setPlayerOffline(profile.uid);
    }
    await signOut(auth);
  }, [profile, activeHutId, activeHut]);

  const handleSaveName = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!profile) return;
      const trimmed = nameDraft.trim();
      if (!trimmed) return;
      try {
        const updated = await updatePlayerDisplayName(profile.uid, trimmed);
        setProfile((prev) => (prev ? { ...prev, displayName: updated } : prev));
        setEditingName(false);
      } catch (error) {
        setStatusBanner(
          error instanceof Error ? error.message : 'Unable to update name.',
        );
      }
    },
    [profile, nameDraft],
  );

  // Subscribe to approved MatchMaker multiplayer maps and active live streams
  useEffect(() => {
    if (!userUid || !profileUid) {
      setPublishedMaps([]);
      setLiveStreams([]);
      return;
    }
    const unsubMaps = subscribePublishedMultiplayerMaps((list) =>
      setPublishedMaps(list),
    );
    const unsubStreams = subscribeLiveStreams((list) => setLiveStreams(list));
    return () => {
      unsubMaps();
      unsubStreams();
    };
  }, [userUid, profileUid]);

  const liveStreamByUid = useMemo(() => {
    const map = new Map<string, LiveStreamRecord>();
    for (const s of liveStreams) map.set(s.uid, s);
    return map;
  }, [liveStreams]);

  const myLiveStream = profileUid ? (liveStreamByUid.get(profileUid) ?? null) : null;

  const handleSaveMatchMakerStream = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!profile || savingStream) return;
      setSavingStream(true);
      setStatusBanner(null);
      try {
        const saved = await goLiveStream({
          profile,
          rawUrl: streamUrlDraft,
          title: streamTitleDraft,
          fallbackPlatform: streamPlatform,
        });
        setStreamModalOpen(false);
        setStatusBanner(
          `Your ${STREAM_PLATFORM_META[saved.platform].label} stream is now LIVE on the Populous: The Gods Are Watching Main Page!`,
        );
      } catch (err) {
        setStatusBanner(
          err instanceof Error ? err.message : 'Unable to start live stream.',
        );
      } finally {
        setSavingStream(false);
      }
    },
    [profile, savingStream, streamUrlDraft, streamTitleDraft, streamPlatform],
  );

  const handleEndMatchMakerStream = useCallback(async () => {
    if (!profile || savingStream) return;
    setSavingStream(true);
    setStatusBanner(null);
    try {
      await stopLiveStream(profile.uid);
      setStreamModalOpen(false);
      setStatusBanner('Ended your live stream listing.');
    } catch (err) {
      setStatusBanner(
        err instanceof Error ? err.message : 'Unable to end live stream.',
      );
    } finally {
      setSavingStream(false);
    }
  }, [profile, savingStream]);

  const isMapStaff = canReviewMapSubmissions(profile, isCreator);
  const isClanStaff = canReviewClanSubmissions(profile, isCreator);
  const hasInboxAccess = hasStaffInboxAccess(profile, isCreator);
  const pendingInboxCount =
    (isMapStaff ? pendingMapInboxCount : 0) +
    (isClanStaff ? pendingClanInboxCount : 0);

  // Subscribe to pending map submissions count for Creator / Admin / Map Pack Admin notification badge
  useEffect(() => {
    if (!userUid || !isMapStaff) {
      setPendingMapInboxCount(0);
      return;
    }
    return subscribePendingMapSubmissionCount((count) =>
      setPendingMapInboxCount(count),
    );
  }, [userUid, isMapStaff]);

  // Subscribe to pending clan submissions count for Creator / Admin / Tribal Admin notification badge
  useEffect(() => {
    if (!userUid || !isClanStaff) {
      setPendingClanInboxCount(0);
      return;
    }
    return subscribePendingClanSubmissionCount((count) =>
      setPendingClanInboxCount(count),
    );
  }, [userUid, isClanStaff]);

  const handleAssignStaffRole = useCallback(
    async (targetUid: string, displayName: string, role: StaffRoleId) => {
      if (!canManageRoles || moderatingKey) return;
      setContextMenu(null);
      setModeratingKey(`role_${targetUid}`);
      setStatusBanner(null);
      try {
        await setPlayerStaffRole(targetUid, role);
        setStatusBanner(
          role === 'none'
            ? `Removed staff role from ${displayName}.`
            : `Assigned ${STAFF_ROLE_LABEL[role]} role to ${displayName}.`,
        );
      } catch (error) {
        setStatusBanner(
          error instanceof Error
            ? error.message
            : 'Could not update staff role.',
        );
      } finally {
        setModeratingKey(null);
      }
    },
    [canManageRoles, moderatingKey],
  );

  // Immediately creates and opens a Bastion Ridge Hut with no naming prompt
  const handleCreateHutClick = useCallback(async () => {
    if (!profile || busyAction) return;
    setStatusBanner(null);
    setBusyAction(true);
    const wasInHut = Boolean(activeHutId && activeHut?.status === 'open');
    let leftPrevious = false;
    if (wasInHut && activeHutId) {
      switchingFromHutIdRef.current = activeHutId;
    }
    try {
      if (wasInHut && activeHutId) {
        await leaveHut(activeHutId, profile.uid, true);
        leftPrevious = true;
      }
      // Clean up any prior open huts owned by this user before opening the new Hut
      const priorOwnedHuts = openHuts.filter(
        (h) => h.hostUid === profile.uid && h.id !== activeHutId,
      );
      for (const oldHut of priorOwnedHuts) {
        await leaveHut(oldHut.id, profile.uid, true).catch(() => {});
      }

      const createdHut = await createHut(profile);
      activeHutIdRef.current = createdHut.id;
      joiningHutIdRef.current = createdHut.id;
      setActiveHut(createdHut);
      setActiveHutId(createdHut.id);
    } catch (error) {
      switchingFromHutIdRef.current = null;
      if (leftPrevious) {
        activeHutIdRef.current = null;
        setActiveHut(null);
        setActiveHutId(null);
        void setPlayerCurrentHut(profile.uid, null).catch(() => {});
      }
      setStatusBanner(
        error instanceof Error ? error.message : 'Could not open Hut.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [profile, busyAction, activeHutId, activeHut, openHuts]);

  // Opens or joins Hut 6: Armageddon Test Hut (1-8P co-op, 10m daily speedrun vs Fire Giant Boss)
  const handleOpenArmageddonHutClick = useCallback(async () => {
    if (!profile || busyAction) return;
    setStatusBanner(null);
    setBusyAction(true);
    const wasInHut = Boolean(activeHutId && activeHut?.status === 'open');
    let leftPrevious = false;
    if (wasInHut && activeHutId) {
      switchingFromHutIdRef.current = activeHutId;
    }
    try {
      if (wasInHut && activeHutId) {
        await leaveHut(activeHutId, profile.uid, true);
        leftPrevious = true;
      }
      const priorOwnedHuts = openHuts.filter(
        (h) => h.hostUid === profile.uid && h.id !== activeHutId,
      );
      for (const oldHut of priorOwnedHuts) {
        await leaveHut(oldHut.id, profile.uid, true).catch(() => {});
      }

      const createdHut = await createArmageddonHut(profile);
      activeHutIdRef.current = createdHut.id;
      joiningHutIdRef.current = createdHut.id;
      setActiveHut(createdHut);
      setActiveHutId(createdHut.id);
      setStatusBanner(
        'Hut 6 Armageddon Test opened! Up to 8 players can join — launch anytime to challenge the Elder Shaman Boss.',
      );
    } catch (error) {
      switchingFromHutIdRef.current = null;
      if (leftPrevious) {
        activeHutIdRef.current = null;
        setActiveHut(null);
        setActiveHutId(null);
        void setPlayerCurrentHut(profile.uid, null).catch(() => {});
      }
      setStatusBanner(
        error instanceof Error ? error.message : 'Could not open Hut 6 Armageddon Test.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [profile, busyAction, activeHutId, activeHut, openHuts]);

  const handleUpdateHutSettings = useCallback(
    async (patch: HutSettingsPatch) => {
      if (!profile || !activeHut || busyAction) return;
      setStatusBanner(null);
      setBusyAction(true);
      try {
        await updateHutSettings(activeHut.id, profile.uid, patch);
      } catch (error) {
        setStatusBanner(
          error instanceof Error
            ? error.message
            : 'Could not update Hut settings.',
        );
      } finally {
        setBusyAction(false);
      }
    },
    [profile, activeHut, busyAction],
  );

  const handleToggleTribeSeat = useCallback(
    async (slotKey: ToggleableSlotKey, nextEnabled: boolean) => {
      if (!profile || !activeHut || busyAction || seatBusy) return;
      setStatusBanner(null);
      setSeatBusy(true);
      try {
        await toggleHutTribeSlot(activeHut.id, profile.uid, slotKey, nextEnabled);
      } catch (error) {
        setStatusBanner(
          error instanceof Error ? error.message : 'Could not update tribe seat.',
        );
      } finally {
        setSeatBusy(false);
      }
    },
    [profile, activeHut, busyAction, seatBusy],
  );

  const handleJoinHutClick = useCallback(
    async (hut: HutRoom, enteredPassword?: string) => {
      if (!profile || busyAction) return;
      if (
        hut.passwordRequired &&
        hut.roomCode.length > 0 &&
        enteredPassword === undefined
      ) {
        setPasswordPromptHutId(hut.id);
        setJoinPasswordDraft('');
        setStatusBanner(null);
        return;
      }

      setStatusBanner(null);
      setBusyAction(true);
      const switchingFromAnotherHut = Boolean(
        activeHutId && activeHutId !== hut.id && activeHut?.status === 'open',
      );
      let leftPrevious = false;
      if (switchingFromAnotherHut && activeHutId) {
        switchingFromHutIdRef.current = activeHutId;
      }
      try {
        if (switchingFromAnotherHut && activeHutId) {
          await leaveHut(activeHutId, profile.uid);
          leftPrevious = true;
        }
        joiningHutIdRef.current = hut.id;
        await joinHut(hut.id, profile, enteredPassword);
        activeHutIdRef.current = hut.id;
        setActiveHut(hut);
        setActiveHutId(hut.id);
        setPasswordPromptHutId(null);
        setJoinPasswordDraft('');
      } catch (error) {
        if (joiningHutIdRef.current === hut.id) {
          joiningHutIdRef.current = null;
        }
        switchingFromHutIdRef.current = null;
        if (leftPrevious) {
          activeHutIdRef.current = null;
          setActiveHut(null);
          setActiveHutId(null);
        }
        setStatusBanner(
          error instanceof Error ? error.message : 'Could not join Hut.',
        );
      } finally {
        setBusyAction(false);
      }
    },
    [profile, busyAction, activeHutId, activeHut],
  );

  const handleLeaveActiveHut = useCallback(async () => {
    if (!profile || !activeHutId || busyAction) return;
    setStatusBanner(null);
    setBusyAction(true);
    try {
      await leaveHut(activeHutId, profile.uid);
      setActiveHutId(null);
      setActiveHut(null);
    } catch (error) {
      setStatusBanner(
        error instanceof Error ? error.message : 'Could not leave Hut.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [profile, activeHutId, busyAction]);

  const handleRequestHost = useCallback(() => {
    if (!activeHut || !profile) return;
    setStatusBanner(
      `Host request noted — ${activeHut.slot1.displayName} is currently hosting ${activeHut.mapName}.`,
    );
  }, [activeHut, profile]);

  const handleLaunchActiveHut = useCallback(async () => {
    if (!profile || !activeHut || busyAction) return;
    setStatusBanner(null);
    setBusyAction(true);
    try {
      void enterGameFullScreen();
      await startHutStaging(activeHut.id, profile.uid);
    } catch (error) {
      setStatusBanner(
        error instanceof Error
          ? error.message
          : 'Unable to enter Launch Screen.',
      );
    } finally {
      setBusyAction(false);
    }
  }, [profile, activeHut, busyAction]);

  const handleLaunchSinglePlayer = useCallback(async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (profile && activeHutId && activeHut?.status === 'open') {
        await leaveHut(activeHutId, profile.uid).catch(() => {});
        setActiveHutId(null);
        setActiveHut(null);
      }
      launchingOutRef.current = true;
      onLaunchSinglePlayer();
    } finally {
      setBusyAction(false);
    }
  }, [busyAction, profile, activeHutId, activeHut, onLaunchSinglePlayer]);

  const handleLaunchShamansRift = useCallback(async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (profile && activeHutId && activeHut?.status === 'open') {
        await leaveHut(activeHutId, profile.uid).catch(() => {});
        setActiveHutId(null);
        setActiveHut(null);
      }
      launchingOutRef.current = true;
      onLaunchShamansRift();
    } finally {
      setBusyAction(false);
    }
  }, [busyAction, profile, activeHutId, activeHut, onLaunchShamansRift]);

  const handleSendChat = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!profile || sendingChat || isMuted || profile.banned) return;
      const trimmed = chatDraft.trim();
      if (!trimmed) return;

      // Bad-word filter: warn on attempt, auto-mute for 1 hour after 2 warnings
      if (containsBadWords(trimmed)) {
        const nextWarnings = chatWarnings + 1;
        setChatDraft('');
        if (nextWarnings >= MAX_CHAT_WARNINGS) {
          const untilMs = Date.now() + AUTO_MUTE_DURATION_MS;
          setChatWarnings(MAX_CHAT_WARNINGS);
          setAutoMutedUntilMs(untilMs);
          setNowMs(Date.now());
          const msg =
            'Warning 2/2: Inappropriate language detected again. You have been automatically muted for 1 hour.';
          setChatWarningBanner(msg);
          setStatusBanner(msg);
          saveLocalChatModState(profile.uid, {
            warnings: MAX_CHAT_WARNINGS,
            mutedUntilMs: untilMs,
          });
          void recordSelfChatModeration(profile.uid, MAX_CHAT_WARNINGS, untilMs);
        } else {
          setChatWarnings(nextWarnings);
          const msg = `Mute Warning (${nextWarnings}/${MAX_CHAT_WARNINGS}): Bad language is not allowed in MatchMaker chat. One more warning will automatically mute you for 1 hour.`;
          setChatWarningBanner(msg);
          setStatusBanner(msg);
          saveLocalChatModState(profile.uid, {
            warnings: nextWarnings,
            mutedUntilMs: 0,
          });
          void recordSelfChatModeration(profile.uid, nextWarnings, 0);
        }
        return;
      }

      setChatWarningBanner(null);
      setSendingChat(true);
      setChatDraft('');
      try {
        await sendGlobalMessage(profile, trimmed);
      } catch (error) {
        setChatDraft(trimmed);
        setStatusBanner(
          error instanceof Error ? error.message : 'Could not send message.',
        );
      } finally {
        setSendingChat(false);
      }
    },
    [profile, sendingChat, isMuted, chatDraft, chatWarnings],
  );

  const handleToggleMutePlayer = useCallback(
    async (targetUid: string, targetName: string, nextMuted: boolean) => {
      if (!canModerate || !profile || targetUid === profile.uid || moderatingKey) {
        return;
      }
      setStatusBanner(null);
      setModeratingKey(`mute:${targetUid}`);
      try {
        await setPlayerMuted(targetUid, nextMuted);
        setStatusBanner(
          nextMuted
            ? `Muted ${targetName} in MatchMaker chat.`
            : `Unmuted ${targetName} in MatchMaker chat.`,
        );
      } catch (error) {
        setStatusBanner(
          error instanceof Error ? error.message : 'Unable to update mute status.',
        );
      } finally {
        setModeratingKey(null);
      }
    },
    [canModerate, profile, moderatingKey],
  );

  const handleBanPlayer = useCallback(
    async (
      targetUid: string,
      targetName: string,
      currentHutId?: string | null,
    ) => {
      if (!canModerate || !profile || targetUid === profile.uid || moderatingKey) {
        return;
      }
      setStatusBanner(null);
      setModeratingKey(`ban:${targetUid}`);
      try {
        await setPlayerBanned(targetUid, true, currentHutId);
        setStatusBanner(`Banned ${targetName} from MatchMaker.`);
      } catch (error) {
        setStatusBanner(
          error instanceof Error ? error.message : 'Unable to ban player.',
        );
      } finally {
        setModeratingKey(null);
      }
    },
    [canModerate, profile, moderatingKey],
  );

  const handleUnbanPlayer = useCallback(
    async (targetUid: string, targetName: string) => {
      if (!canModerate || !profile || moderatingKey) return;
      setStatusBanner(null);
      setModeratingKey(`unban:${targetUid}`);
      try {
        await setPlayerBanned(targetUid, false);
        setStatusBanner(`Unbanned ${targetName}.`);
      } catch (error) {
        setStatusBanner(
          error instanceof Error ? error.message : 'Unable to unban player.',
        );
      } finally {
        setModeratingKey(null);
      }
    },
    [canModerate, profile, moderatingKey],
  );

  const handleDeleteMessage = useCallback(
    async (messageId: string) => {
      if (!canModerate || moderatingKey) return;
      setStatusBanner(null);
      setModeratingKey(`del:${messageId}`);
      try {
        await deleteLobbyMessage(messageId);
      } catch (error) {
        setStatusBanner(
          error instanceof Error ? error.message : 'Unable to delete message.',
        );
      } finally {
        setModeratingKey(null);
      }
    },
    [canModerate, moderatingKey],
  );

  const optionsModal = optionsOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Options"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      onClick={() => setOptionsOpen(false)}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-[#d6ae55]/45 bg-[#0c1420]/96 p-6 text-[#f4efe2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <TribalHutIcon className="h-5 w-5" />
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f6c959]">
              Options
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOptionsOpen(false)}
            aria-label="Close options"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#b6c6d8] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={onToggleSound}
            className="flex min-h-[48px] w-full items-center justify-between gap-4 rounded-md border border-white/12 bg-[#111c2c] px-4 py-2.5 text-sm font-medium text-[#eef4fa] transition-colors hover:border-[#f6c959]/45 hover:bg-[#17263b] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#8ea2b8]" aria-hidden="true" />
              )}
              <span>Sound Effects</span>
            </span>
            <span className="font-mono-data text-xs font-semibold text-[#f6c959]">
              {soundEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleEdgeScroll}
            className="flex min-h-[48px] w-full items-center justify-between gap-4 rounded-md border border-white/12 bg-[#111c2c] px-4 py-2.5 text-sm font-medium text-[#eef4fa] transition-colors hover:border-[#f6c959]/45 hover:bg-[#17263b] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <MousePointer2 className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
              <span>Edge Scrolling</span>
            </span>
            <span className="font-mono-data text-xs font-semibold text-[#f6c959]">
              {edgeScrollEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <ResolutionSelector />

          <div className="border-t border-white/10 pt-3">
            <SpellHotkeyEditor />
          </div>

          {profile && (
            <div className="border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  if (myLiveStream) {
                    setStreamPlatform(myLiveStream.platform);
                    setStreamUrlDraft(myLiveStream.streamUrl);
                    setStreamTitleDraft(myLiveStream.title);
                  }
                  setOptionsOpen(false);
                  setStreamModalOpen(true);
                }}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  myLiveStream
                    ? 'border-rose-500/75 bg-rose-950/55 text-rose-100 hover:bg-rose-900/55'
                    : 'border-white/20 bg-[#152438] text-[#eef4fa] hover:border-rose-400/65 hover:bg-[#1e2538]'
                }`}
              >
                <Radio className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <span>
                  {myLiveStream
                    ? 'LIVE · Manage Your Stream'
                    : 'Share Live Stream (Twitch / YouTube / Kick)'}
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setOptionsOpen(false)}
            className="inline-flex min-h-[42px] items-center justify-center rounded-md border border-[#ffe294]/70 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-6 py-2 font-display text-base font-bold tracking-wide text-[#10141c] transition-[filter] duration-150 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // Loading auth state
  if (!authReady) {
    return (
      <main
        className={`flex ${rootSizeClass} items-center justify-center bg-[#09111d] bg-cover bg-center text-[#f4efe2]`}
        style={{
          backgroundImage:
            "linear-gradient(rgba(6, 11, 20, 0.72), rgba(6, 11, 20, 0.8)), url('/assets/reincarnated-bg.jpg')",
        }}
      >
        <p className="font-display text-lg tracking-wider text-[#d6ae55]">
          Connecting to MatchMaker...
        </p>
      </main>
    );
  }

  // Sign-In Gate when not authenticated (MatchMaker is the first screen)
  if (!user) {
    return (
      <main
        onContextMenu={(e) => e.preventDefault()}
        className={`relative flex ${rootSizeClass} flex-col items-center justify-center overflow-hidden bg-[#060a11] px-6 text-[#f4efe2]`}
      >
        <div
          aria-hidden="true"
          className="signin-bg-layer absolute -inset-[6%] bg-cover bg-center"
          style={{ backgroundImage: "url('/assets/reincarnated-bg.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="signin-glow-layer absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 60% 45% at 50% 38%, rgba(246, 201, 89, 0.14), rgba(246, 201, 89, 0) 70%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(rgba(5, 10, 18, 0.56), rgba(5, 10, 18, 0.74))',
          }}
        />
        {SIGNIN_EMBERS.map((ember, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="signin-ember pointer-events-none absolute bottom-[-12px] rounded-full"
            style={
              {
                left: `${ember.left}%`,
                width: ember.size,
                height: ember.size,
                background: 'radial-gradient(circle, #ffe9a8 0%, #f6c959 55%, rgba(246, 201, 89, 0) 100%)',
                boxShadow: '0 0 10px 2px rgba(246, 201, 89, 0.45)',
                '--ember-delay': `${ember.delay}s`,
                '--ember-duration': `${ember.duration}s`,
                '--ember-drift-x': `${ember.driftX}px`,
                '--ember-opacity': ember.opacity,
              } as CSSProperties
            }
          />
        ))}
        <input
          ref={optionsFileInputRef}
          type="file"
          accept=".json,.dat,application/json,application/octet-stream"
          onChange={handleOptionsFileChange}
          className="hidden"
          aria-hidden="true"
        />
        <div className="w-full max-w-md rounded-lg border border-[#d6ae55]/50 bg-[#0a1220]/82 p-7 shadow-2xl backdrop-blur-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <RankIcon iconId="brave" rankLabel="Brave" size={40} />
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold tracking-wide text-[#f6c959]">
                  MatchMaker
                </h1>
                <p className="text-xs text-[#a9bdd3]">
                  Sign in to chat, open Huts, and play online—or launch Single Player &amp; Editor below.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOptionsOpen(true)}
              title="Options"
              aria-label="Options"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#d6ae55]/55 bg-[#142032] transition-colors hover:border-[#f6c959] hover:bg-[#1e314c] cursor-pointer"
            >
              <TribalHutIcon className="h-5 w-5" />
            </button>
          </div>

          {(statusBanner || loadError) && (
            <div
              role="alert"
              className="mt-4 flex items-start justify-between gap-3 rounded-md border border-[#e86b6b]/55 bg-[#2a1218] px-3.5 py-2.5 text-xs text-[#ffd7d7]"
            >
              <span>{loadError ?? statusBanner}</span>
              {loadError && (
                <button
                  type="button"
                  onClick={onDismissError}
                  className="font-semibold text-[#ffb0b0] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
          <form
            onSubmit={handleEmailAuth}
            className="flex flex-col gap-3"
          >
            <div className="flex rounded-md border border-[#3a4c63] bg-[#0d1522] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`flex-1 rounded px-3 py-1.5 transition-colors cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-[#f3cb60] text-[#10141c]'
                    : 'text-[#a9bdd3] hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`flex-1 rounded px-3 py-1.5 transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-[#f3cb60] text-[#10141c]'
                    : 'text-[#a9bdd3] hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <input
              type="text"
              value={authUsername}
              onChange={(e) => setAuthUsername(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              required
              maxLength={16}
              className="min-h-[44px] w-full rounded-md border border-[#3a4c63] bg-[#0d1522] px-3.5 py-2 text-sm text-[#f4efe2] placeholder-[#6d8198] outline-none focus:border-[#f6c959]"
            />
            {authMode === 'signup' && (
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email"
                autoComplete="email"
                required
                className="min-h-[44px] w-full rounded-md border border-[#3a4c63] bg-[#0d1522] px-3.5 py-2 text-sm text-[#f4efe2] placeholder-[#6d8198] outline-none focus:border-[#f6c959]"
              />
            )}
            <input
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder={authMode === 'signup' ? 'Password (6+ characters)' : 'Password'}
              autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={authMode === 'signup' ? 6 : undefined}
              className="min-h-[44px] w-full rounded-md border border-[#3a4c63] bg-[#0d1522] px-3.5 py-2 text-sm text-[#f4efe2] placeholder-[#6d8198] outline-none focus:border-[#f6c959]"
            />

            <button
              type="submit"
              disabled={signingIn}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-md border border-[#ffe294]/80 bg-gradient-to-b from-[#f3cb60] via-[#dca93c] to-[#be8a24] px-5 py-2.5 font-display text-lg font-bold tracking-[0.06em] text-[#10141c] shadow-lg transition-[filter] duration-150 hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              {signingIn
                ? 'Please wait...'
                : authMode === 'signup'
                  ? 'Create Account'
                  : 'Sign In'}
            </button>

            {authMode === 'login' && (
              <button
                type="button"
                onClick={handleForgotPassword}
                className="self-center text-xs text-[#8fb4d9] underline-offset-2 hover:text-[#f6c959] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            )}
          </form>

            <button
              type="button"
              onClick={() => {
                void exitGameApplication();
              }}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-[#e66c6c]/45 bg-[#24131a] px-3 py-2 text-xs font-semibold text-[#ffd0d0] transition-colors hover:border-[#ff8e8e]/70 hover:bg-[#331a24] cursor-pointer"
            >
              <LogOut className="h-4 w-4 text-[#ff8e8e] shrink-0" aria-hidden="true" />
              <span>Exit</span>
            </button>
          </div>
        </div>
        {optionsModal}
      </main>
    );
  }

  // Banned Lockout Screen
  if (isBanned) {
    return (
      <main
        className={`relative flex ${rootSizeClass} flex-col items-center justify-center overflow-hidden bg-[#060a11] bg-cover bg-center px-6 text-[#f4efe2]`}
        style={{
          backgroundImage:
            "linear-gradient(rgba(18, 7, 12, 0.72), rgba(6, 10, 17, 0.85)), url('/assets/reincarnated-bg.jpg')",
        }}
      >
        <input
          ref={optionsFileInputRef}
          type="file"
          accept=".json,.dat,application/json,application/octet-stream"
          onChange={handleOptionsFileChange}
          className="hidden"
          aria-hidden="true"
        />
        <div className="w-full max-w-md rounded-lg border border-[#e86b6b]/50 bg-[#0d1522]/95 p-7 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e86b6b]/50 bg-[#2a1218] text-[#ff8b8b]">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold tracking-wide text-[#ff9f9f]">
                  Banned from MatchMaker
                </h1>
                <p className="text-xs text-[#b8cadc]">
                  Your account has been banned by the game Creator and cannot join Huts or chat.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOptionsOpen(true)}
              title="Options"
              aria-label="Options"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#d6ae55]/55 bg-[#142032] transition-colors hover:border-[#f6c959] hover:bg-[#1e314c] cursor-pointer"
            >
              <TribalHutIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onLaunchSinglePlayer}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#d6ae55]/50 bg-[#142235] px-3 py-2 text-xs font-semibold text-[#f6d98a] transition-colors hover:border-[#f6c959] hover:bg-[#1c304a] cursor-pointer whitespace-nowrap"
              >
                <Compass className="h-4 w-4 text-[#f6c959] shrink-0" aria-hidden="true" />
                <span>Launch Single Player</span>
              </button>
              <button
                type="button"
                onClick={onOpenLevelEditor}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-white/20 bg-[#121e30] px-3 py-2 text-xs font-semibold text-[#e2ecf6] transition-colors hover:border-[#f6c959]/50 hover:bg-[#1a2b44] cursor-pointer whitespace-nowrap"
              >
                <Hammer className="h-4 w-4 text-[#f6c959] shrink-0" aria-hidden="true" />
                <span>Level Editor</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-[#e66c6c]/45 bg-[#24131a] px-4 py-2 text-sm font-medium text-[#ffd0d0] transition-colors hover:bg-[#331a24] cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
        {optionsModal}
      </main>
    );
  }

  // Pre-Game Launch Screen (Peer Sync + Exclusive General Selector + Ready + Host Launch)
  if (activeHut && activeHut.status === 'staging' && profile) {
    return (
      <MatchLaunchScreen
        hut={activeHut}
        profile={profile}
        onlinePlayersByUid={onlinePlayersByUid}
        onLeftStaging={() => {
          setActiveHutId(null);
          setActiveHut(null);
        }}
      />
    );
  }

  const isHost = Boolean(activeHut && profile && activeHut.hostUid === profile.uid);
  const activeHutIsArmageddon = isArmageddonHut(activeHut);
  const allEnabledFilled = Boolean(
    activeHut &&
      (activeHutIsArmageddon
        ? activeHut.playerCount >= 1
        : activeHut.playerCount === activeHut.maxPlayers &&
          (!activeHut.slot2Enabled || activeHut.slot2 !== null) &&
          (!activeHut.slot3Enabled || activeHut.slot3 !== null) &&
          (!activeHut.slot4Enabled || activeHut.slot4 !== null) &&
          (!activeHut.slot5Enabled || activeHut.slot5 !== null) &&
          (!activeHut.slot6Enabled || activeHut.slot6 !== null) &&
          (!activeHut.slot7Enabled || activeHut.slot7 !== null) &&
          (!activeHut.slot8Enabled || activeHut.slot8 !== null)),
  );
  const canLaunch = Boolean(
    isHost && activeHut && activeHut.status === 'open' && allEnabledFilled,
  );
  const neededPlayers = activeHut
    ? activeHutIsArmageddon
      ? 0
      : Math.max(0, activeHut.maxPlayers - activeHut.playerCount)
    : 3;

  return (
    <main
      onContextMenu={(e) => e.preventDefault()}
      className={`flex ${rootSizeClass} flex-col overflow-hidden bg-[#080f1a] bg-cover bg-center text-[#eef4fa] select-none`}
      style={{
        backgroundImage:
          "linear-gradient(rgba(6, 11, 20, 0.68), rgba(6, 11, 20, 0.76)), url('/assets/reincarnated-bg.jpg')",
      }}
    >
      <input
        ref={optionsFileInputRef}
        type="file"
        accept=".json,.dat,application/json,application/octet-stream"
        onChange={handleOptionsFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {(statusBanner || loadError) && (
        <div
          role={loadError ? 'alert' : 'status'}
          className={`flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-4 py-1.5 text-xs ${
            loadError
              ? 'bg-[#2a1218] text-[#ffd7d7]'
              : 'bg-[#1c1a12] text-[#ffe7a3]'
          }`}
        >
          <span>{loadError ?? statusBanner}</span>
          <button
            type="button"
            onClick={() => {
              setStatusBanner(null);
              onDismissError();
            }}
            className="font-semibold text-[#f6c959] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TOP AREA: Left = Active Hut Bar + Animated Village | Right = Scrollable Players List */}
      <div className="grid min-h-0 flex-[70] grid-cols-1 gap-2.5 overflow-hidden px-2.5 pt-2.5 pb-1.5 lg:grid-cols-[minmax(0,1fr)_282px]">
        {/* TOP-LEFT COLUMN: Active Hut Staging Bar + 3D Village */}
        <div className="flex min-h-0 flex-col gap-2.5 overflow-hidden bg-transparent">
          {activeHut ? (
            <HutStagingBar
              hut={activeHut}
              isHost={isHost}
              canLaunch={canLaunch}
              neededPlayers={neededPlayers}
              busyAction={busyAction}
              seatBusyAction={seatBusy}
              publishedMaps={publishedMaps}
              pendingInboxCount={hasInboxAccess ? pendingInboxCount : 0}
              onUpdateSettings={handleUpdateHutSettings}
              onToggleSeat={handleToggleTribeSeat}
              onLaunchGame={handleLaunchActiveHut}
              onOpenCommunitySite={() =>
                onOpenCommunitySite(embedded ? 'news' : 'main')
              }
              onOpenInbox={
                hasInboxAccess ? () => onOpenCommunitySite('inbox') : undefined
              }
              onOpenOptions={() => setOptionsOpen(true)}
              onLeaveOrClose={handleLeaveActiveHut}
              onRequestHost={handleRequestHost}
            />
          ) : (
            <MatchMakerLauncherDock
              variant="compact-bar"
              busyAction={busyAction}
              pendingInboxCount={hasInboxAccess ? pendingInboxCount : 0}
              onOpenCommunitySite={() =>
                onOpenCommunitySite(embedded ? 'news' : 'main')
              }
              onOpenInbox={
                hasInboxAccess ? () => onOpenCommunitySite('inbox') : undefined
              }
              onOpenOptions={() => setOptionsOpen(true)}
            />
          )}

          <MatchMakerVillageCanvas
            onlinePlayers={activeLobbyPlayers}
            openHuts={visibleOpenHuts}
            activeHutId={activeHutId}
            profile={profile}
            busyAction={busyAction}
            compact={Boolean(activeHut)}
            passwordPromptHutId={passwordPromptHutId}
            joinPasswordDraft={joinPasswordDraft}
            onJoinPasswordDraftChange={setJoinPasswordDraft}
            onCancelPasswordPrompt={() => {
              setPasswordPromptHutId(null);
              setJoinPasswordDraft('');
            }}
            onCreateHut={handleCreateHutClick}
            onJoinHut={handleJoinHutClick}
            onLaunchSinglePlayer={handleLaunchSinglePlayer}
            onLaunchShamansRift={handleLaunchShamansRift}
            onOpenArmageddonHut={handleOpenArmageddonHutClick}
            onOpenArmageddonLeaderboard={() => setArmageddonLeaderboardOpen(true)}
          />
        </div>

        {/* TOP-RIGHT COLUMN: Scrollable Players List + Quick General/Sign-Out Controls */}
        <aside
          aria-label="Players in MatchMaker"
          className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900/70 shadow-xl backdrop-blur-md"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/35 px-3 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Users className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold tracking-wider text-slate-100 uppercase">
                Players
              </h2>
              <span className="font-mono-data tabular-nums text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                ({activeLobbyPlayers.length})
              </span>
              <span
                title={
                  lobbySyncedLive
                    ? 'Connected live to MatchMaker cloud server'
                    : 'Syncing with MatchMaker cloud server...'
                }
                className={`inline-flex items-center gap-1 rounded-full px-1.5 py-[1px] font-mono text-[9px] font-bold uppercase tracking-wider ${
                  lobbySyncedLive
                    ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                    : 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full animate-pulse ${
                    lobbySyncedLive
                      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]'
                      : 'bg-amber-300'
                  }`}
                />
                {lobbySyncedLive ? 'Live' : 'Sync'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRefreshLobby}
                disabled={refreshingLobby}
                title="Refresh MatchMaker server connection & online players"
                aria-label="Refresh online players"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800/70 text-slate-300 transition-colors hover:border-amber-400/45 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingLobby ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {hasInboxAccess && (
                <button
                  type="button"
                  onClick={() => onOpenCommunitySite('inbox')}
                  title={
                    pendingInboxCount > 0
                      ? `Staff Inbox — ${pendingInboxCount} submission${pendingInboxCount === 1 ? '' : 's'} waiting for approval`
                      : 'Staff Approval Inbox'
                  }
                  aria-label={`Staff Inbox (${pendingInboxCount} pending)`}
                  className={`relative inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                    pendingInboxCount > 0
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : 'border-white/10 bg-slate-800/70 text-slate-300 hover:border-amber-400/45 hover:bg-slate-800 hover:text-amber-300'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  {pendingInboxCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono tabular-nums text-[9px] font-extrabold text-slate-950 shadow">
                      {pendingInboxCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-slate-800/70 text-slate-300 transition-colors hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 py-2">
            {activeLobbyPlayers.map((player) => {
              const isMe = profile?.uid === player.uid;
              const locallyMuted = mutedSet.has(player.uid);
              const locallyBlocked = blockedSet.has(player.uid);
              const {
                ladder,
                effectiveIconId: displayIconId,
                effectiveRankLabel: displayRankLabel,
              } = resolvePlayerEffectiveRank(player);
              const isDevPlayer =
                player.iconId === 'creator' ||
                player.clanTag?.toUpperCase() === 'DEV';
              const showSeparateClanTag = Boolean(
                player.clanTag && player.clanTag.toUpperCase() !== 'DEV',
              );
              return (
                <li
                  key={player.uid}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const menuW = 200;
                    const menuH = 190;
                    const x = Math.min(
                      e.clientX,
                      Math.max(8, window.innerWidth - menuW - 8),
                    );
                    const y = Math.min(
                      e.clientY,
                      Math.max(8, window.innerHeight - menuH - 8),
                    );
                    setContextMenu({ player, x, y });
                  }}
                  title="Right-click for Mute, Block, Game History & Private Message"
                  className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors cursor-context-menu ${
                    isMe
                      ? 'border-white/15 bg-slate-800/75 shadow-sm'
                      : 'border-transparent bg-slate-800/25 hover:border-white/10 hover:bg-slate-800/55'
                  }`}
                >
                  <RankIcon
                    iconId="brave"
                    rankLabel="Brave"
                    size={32}
                  />
                  <div className="min-w-0 flex-1 leading-tight">
                    {isMe && editingName ? (
                      <form onSubmit={handleSaveName} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value.slice(0, 32))}
                          aria-label="Edit display name"
                          autoFocus
                          className="min-w-0 flex-1 rounded-lg border border-amber-400/60 bg-slate-950/90 px-2 py-0.5 text-xs font-semibold text-slate-100 focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save name"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingName(false);
                            setNameDraft(player.displayName);
                          }}
                          aria-label="Cancel name edit"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          {showSeparateClanTag ? (
                            <span className="font-mono text-[10.5px] font-bold text-amber-300 shrink-0">
                              [{player.clanTag}]
                            </span>
                          ) : null}
                          <span
                            className={`text-sm font-semibold truncate ${
                              isDevPlayer
                                ? 'text-amber-100'
                                : RANK_TEXT_COLOR[displayIconId]
                            }`}
                          >
                            {player.displayName}
                          </span>
                          {isDevPlayer && (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-amber-400/30 bg-amber-500/20 px-1.5 py-[1px] font-display text-[9.5px] font-extrabold tracking-wider text-amber-300 shadow-[inset_0_1px_0_rgba(255,244,200,0.22)]">
                              DEV
                            </span>
                          )}
                          {isMe && (
                            <span className="text-[11px] font-medium text-slate-400 shrink-0">
                              (You)
                            </span>
                          )}
                          {liveStreamByUid.has(player.uid) ? (
                            <button
                              type="button"
                              onClick={() => onOpenCommunitySite('main')}
                              title="Watching live on Populous: The Gods Are Watching Main Page"
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-rose-400/40 bg-rose-600/85 px-1.5 py-[1px] font-mono text-[8.5px] font-extrabold uppercase text-white hover:bg-rose-500"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                              LIVE
                            </button>
                          ) : isDevPlayer ? (
                            <span
                              title="Online and active in MatchMaker"
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-[1px] font-mono text-[8.5px] font-bold uppercase tracking-wider text-emerald-300"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
                              LIVE
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[10.5px] text-slate-400">
                          <span className="truncate">
                            Brave
                            {player.currentHutId ? ' · In Hut' : ''}
                            {player.muted ||
                            locallyMuted ||
                            (player.mutedUntilMs ?? 0) > nowMs
                              ? ' · Muted'
                              : ''}
                            {locallyBlocked ? ' · Blocked' : ''}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {isMe && !editingName && (
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(player.displayName);
                        setEditingName(true);
                      }}
                      aria-label="Change display name"
                      title="Change display name"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-amber-300 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}

                  {canModerate && !isMe && player.iconId !== 'creator' && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleMutePlayer(
                            player.uid,
                            player.displayName,
                            !player.muted,
                          )
                        }
                        disabled={moderatingKey !== null}
                        title={
                          player.muted
                            ? `Unmute ${player.displayName}`
                            : `Mute ${player.displayName}`
                        }
                        aria-label={
                          player.muted
                            ? `Unmute ${player.displayName}`
                            : `Mute ${player.displayName}`
                        }
                        className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors disabled:opacity-40 cursor-pointer ${
                          player.muted
                            ? 'border-[#7ae8a8]/45 bg-[#12261e] text-[#7ae8a8] hover:bg-[#1a392d]'
                            : 'border-[#f6c959]/40 bg-[#1c1910] text-[#f6c959] hover:bg-[#2c2716]'
                        }`}
                      >
                        {player.muted ? (
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleBanPlayer(
                            player.uid,
                            player.displayName,
                            player.currentHutId,
                          )
                        }
                        disabled={moderatingKey !== null}
                        title={`Ban ${player.displayName}`}
                        aria-label={`Ban ${player.displayName}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#e66c6c]/45 bg-[#24131a] text-[#ff9f9f] transition-colors hover:bg-[#381b25] hover:text-white disabled:opacity-40 cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* In - Game Players List (right-click to Join as Spectator) */}
          {inGamePlayers.length > 0 && (
            <div
              aria-label="Players In Game"
              className="shrink-0 border-t border-cyan-400/25 bg-slate-950/60"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Swords
                    className="h-3.5 w-3.5 shrink-0 text-cyan-400"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-xs font-bold tracking-wider text-cyan-200 uppercase">
                    In - Game
                  </h3>
                </div>
                <span className="font-mono-data tabular-nums text-[11px] text-cyan-300/80 whitespace-nowrap">
                  ({inGamePlayers.length})
                </span>
              </div>
              <ul className="max-h-40 space-y-1 overflow-y-auto px-2 py-1.5">
                {inGamePlayers.map((player) => {
                  const {
                    effectiveIconId: displayIconId,
                    effectiveRankLabel: displayRankLabel,
                  } = resolvePlayerEffectiveRank(player);
                  return (
                    <li
                      key={player.uid}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const menuW = 212;
                        const menuH = 240;
                        const x = Math.min(
                          e.clientX,
                          Math.max(8, window.innerWidth - menuW - 8),
                        );
                        const y = Math.min(
                          e.clientY,
                          Math.max(8, window.innerHeight - menuH - 8),
                        );
                        setContextMenu({ player, x, y });
                      }}
                      title={`Right-click ${player.displayName} to Join as Spectator`}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-context-menu transition-colors hover:bg-slate-800/70"
                    >
                      <RankIcon
                        iconId={displayIconId}
                        rankLabel={displayRankLabel}
                        size={32}
                      />
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400"
                            aria-hidden="true"
                          />
                          {player.clanTag ? (
                            <span className="font-mono text-[10.5px] font-bold text-amber-300 shrink-0">
                              [{player.clanTag}]
                            </span>
                          ) : null}
                          <span
                            className={`text-xs font-semibold truncate ${RANK_TEXT_COLOR[displayIconId]}`}
                          >
                            {player.displayName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-cyan-200/70 truncate">
                          {player.inGameMapName || 'Pressured Point'} · Right-click to Spectate
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Moderator / Admin / Creator Banned Players Management Drawer */}
          {canModerate && bannedPlayers.length > 0 && (
            <div className="shrink-0 border-t border-rose-400/25 bg-rose-950/25 px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-rose-300">
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Banned</span>
                </span>
                <span className="font-mono-data tabular-nums text-[11px] text-rose-300/80">
                  {bannedPlayers.length}
                </span>
              </div>
              <ul className="max-h-24 space-y-1 overflow-y-auto">
                {bannedPlayers.map((bp) => (
                  <li
                    key={bp.uid}
                    className="flex items-center justify-between gap-2 rounded-lg border border-rose-400/20 bg-slate-900/70 px-2 py-1"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <RankIcon
                        iconId="brave"
                        rankLabel="Brave"
                        size={32}
                      />
                      <span className="text-xs font-medium text-rose-100 truncate">
                        {bp.displayName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnbanPlayer(bp.uid, bp.displayName)}
                      disabled={moderatingKey !== null}
                      title={`Unban ${bp.displayName}`}
                      aria-label={`Unban ${bp.displayName}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <UserCheck className="h-3 w-3" aria-hidden="true" />
                      <span>Unban</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM FULL-WIDTH AREA: Compact Dark-Glass MatchMaker Chat */}
      <div className="flex min-h-[146px] max-h-[245px] flex-[30] px-2.5 pb-2.5 pt-1">
      <section
        aria-label="MatchMaker Chat"
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900/70 shadow-xl backdrop-blur-md"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/40 px-4 py-1.5">
          <h2 className="font-display text-sm font-bold tracking-wider text-amber-300 uppercase">
            MatchMaker Chat
          </h2>

          <span className="font-mono-data tabular-nums text-xs font-medium text-slate-400 whitespace-nowrap">
            {visibleGlobalMessages.length} msgs
          </span>
        </div>

        {/* Messages Feed */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-1.5 space-y-1">
          {visibleGlobalMessages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center">
              <p className="text-sm text-slate-400">
                Welcome to MatchMaker. Say hello to gather players for a Hut.
              </p>
            </div>
          ) : (
            visibleGlobalMessages.map((msg) => {
              const canDeleteMsg = Boolean(
                canModerate && (isCreator || msg.iconId !== 'creator'),
              );
              const canPunishAuthor = Boolean(
                canModerate &&
                  profile &&
                  msg.uid !== profile.uid &&
                  msg.iconId !== 'creator',
              );
              const authorRecord = onlinePlayersByUid.get(msg.uid);
              const authorMuted = Boolean(
                authorRecord?.muted ||
                  (authorRecord?.mutedUntilMs ?? 0) > nowMs,
              );
              const msgIconId = resolveDisplayIconId(
                msg.iconId,
                authorRecord?.staffRole,
              );
              const msgRankLabel = resolveDisplayRankLabel(msg.rank, msgIconId);
              return (
                <div
                  key={msg.id}
                  className="group flex items-start gap-2.5 rounded px-1.5 py-0.5 text-sm leading-snug hover:bg-white/[0.025]"
                >
                  <span className="mt-0.5 font-mono-data text-[11px] text-[#6d839c] shrink-0">
                    {formatClock(msg.createdAt)}
                  </span>
                  <RankIcon
                    iconId={msgIconId}
                    rankLabel={msgRankLabel}
                    size={16}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 break-words">
                    <span
                      className={`mr-2 font-bold ${RANK_TEXT_COLOR[msgIconId]}`}
                    >
                      {msg.clanTag ? (
                        <span className="mr-1 font-mono text-xs text-[#f6c959]">
                          [{msg.clanTag}]
                        </span>
                      ) : null}
                      {msg.displayName}:
                    </span>
                    <span className="text-[#e6eef7]">{msg.text}</span>
                  </div>

                  {(canDeleteMsg || canPunishAuthor) && (
                    <div className="flex items-center gap-1 opacity-65 transition-opacity group-hover:opacity-100 focus-within:opacity-100 shrink-0">
                      {canPunishAuthor && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMutePlayer(
                                msg.uid,
                                msg.displayName,
                                !authorMuted,
                              )
                            }
                            disabled={moderatingKey !== null}
                            title={
                              authorMuted
                                ? `Unmute ${msg.displayName}`
                                : `Mute ${msg.displayName}`
                            }
                            aria-label={
                              authorMuted
                                ? `Unmute ${msg.displayName}`
                                : `Mute ${msg.displayName}`
                            }
                            className={`inline-flex h-6 w-6 items-center justify-center rounded border transition-colors disabled:opacity-40 cursor-pointer ${
                              authorMuted
                                ? 'border-[#7ae8a8]/45 bg-[#12261e] text-[#7ae8a8] hover:bg-[#1a392d]'
                                : 'border-[#f6c959]/35 bg-[#1b1a12] text-[#f6c959] hover:bg-[#2a2716]'
                            }`}
                          >
                            {authorMuted ? (
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleBanPlayer(
                                msg.uid,
                                msg.displayName,
                                authorRecord?.currentHutId ?? null,
                              )
                            }
                            disabled={moderatingKey !== null}
                            title={`Ban ${msg.displayName}`}
                            aria-label={`Ban ${msg.displayName}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#e66c6c]/45 bg-[#24131a] text-[#ff9f9f] transition-colors hover:bg-[#381b25] hover:text-white disabled:opacity-40 cursor-pointer"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {canDeleteMsg && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          disabled={moderatingKey !== null}
                          title="Delete comment"
                          aria-label="Delete comment"
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-[#121c2c] text-[#9eb3ca] transition-colors hover:border-[#e66c6c]/55 hover:text-[#ffb4b4] disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        {chatWarningBanner && !isMuted && (
          <div
            role="alert"
            className="flex shrink-0 items-center justify-between gap-2 border-t border-rose-500/45 bg-[#2b141a]/90 px-4 py-1.5 text-xs text-[#ffd0d0]"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span className="truncate">{chatWarningBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setChatWarningBanner(null)}
              className="shrink-0 cursor-pointer font-semibold text-rose-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {isMuted && (
          <div
            role="status"
            className="flex shrink-0 items-center gap-2 border-t border-[#f6c959]/30 bg-[#20190f] px-4 py-1.5 text-xs text-[#ffdca0]"
          >
            <VolumeX className="h-3.5 w-3.5 shrink-0 text-[#f6c959]" aria-hidden="true" />
            <span>
              {isAutoMuted
                ? `Auto-muted for 1 hour after 2 bad-word warnings (${formatMuteRemaining(autoMuteRemainingMs)} remaining).`
                : 'You have been muted in MatchMaker chat.'}
            </span>
          </div>
        )}

        {/* Chat Composer */}
        <form
          onSubmit={handleSendChat}
          className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-slate-950/45 px-3 py-1.5"
        >
          <input
            type="text"
            value={chatDraft}
            onChange={(e) => setChatDraft(e.target.value.slice(0, 300))}
            disabled={isMuted || !profile}
            placeholder={
              isAutoMuted
                ? `Auto-muted (${formatMuteRemaining(autoMuteRemainingMs)} remaining)...`
                : isMuted
                  ? 'You are muted in MatchMaker chat.'
                  : 'Message MatchMaker chat...'
            }
            aria-label="Chat message"
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sendingChat || !chatDraft.trim() || !profile || isMuted}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 px-4 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/20 transition-all duration-150 hover:brightness-110 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </section>
      </div>
      {optionsModal}

      {/* MatchMaker Quick Go-Live Stream Modal */}
      {streamModalOpen && profile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share Your Live Stream"
          onClick={() => setStreamModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-[#d6ae55]/50 bg-[#0c1420]/96 p-5 text-[#eef4fa] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-rose-400" />
                <h3 className="font-display text-base font-bold text-[#f6c959]">
                  {myLiveStream ? 'Manage Your Live Stream' : 'Share Live Stream'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStreamModalOpen(false)}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#9eb4ca] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-xs text-[#9cb0c6]">
              Your stream will be featured in the big Live Streams showcase at
              the top of Populous: The Gods Are Watching.
            </p>
            <form
              onSubmit={handleSaveMatchMakerStream}
              className="mt-4 space-y-3"
            >
              <div className="flex items-center gap-1.5">
                {(['twitch', 'youtube', 'kick'] as const).map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setStreamPlatform(plat)}
                    className={`cursor-pointer rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      streamPlatform === plat
                        ? STREAM_PLATFORM_META[plat].badgeClass
                        : 'border-white/15 bg-[#0e1828] text-[#9eb4ca] hover:text-white'
                    }`}
                  >
                    {STREAM_PLATFORM_META[plat].label}
                  </button>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#9cb0c6]">
                  Stream URL or Channel Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={streamUrlDraft}
                  onChange={(e) => setStreamUrlDraft(e.target.value)}
                  placeholder={STREAM_PLATFORM_META[streamPlatform].placeholder}
                  className="w-full rounded border border-[#2a3c52] bg-[#070d16] px-3 py-1.5 text-xs text-white focus:border-[#f6c959] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#9cb0c6]">
                  Stream Title
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={streamTitleDraft}
                  onChange={(e) => setStreamTitleDraft(e.target.value)}
                  placeholder="Pressured Point 8p Ranked — Join my Hut!"
                  className="w-full rounded border border-[#2a3c52] bg-[#070d16] px-3 py-1.5 text-xs text-white focus:border-[#f6c959] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                {myLiveStream ? (
                  <button
                    type="button"
                    disabled={savingStream}
                    onClick={() => void handleEndMatchMakerStream()}
                    className="cursor-pointer rounded border border-rose-500/60 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
                  >
                    End Stream
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStreamModalOpen(false)}
                    className="cursor-pointer rounded border border-white/15 px-3 py-1.5 text-xs text-[#a5b9cf]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingStream}
                    className="cursor-pointer rounded border border-[#c8a048] bg-[#2a200e] px-4 py-1.5 text-xs font-bold text-[#ffe399] hover:bg-[#3a2c13] disabled:opacity-50"
                  >
                    {savingStream
                      ? 'Saving...'
                      : myLiveStream
                        ? 'Update Stream'
                        : 'Go Live'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Players List Right-Click Context Menu */}
      {contextMenu && (
        <div
          role="menu"
          aria-label={`Actions for ${contextMenu.player.displayName}`}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-50 w-52 overflow-hidden rounded-md border border-[#d6ae55]/55 bg-[#0c1523]/98 py-1 text-xs text-[#edf3fa] shadow-2xl"
        >
          <div className="border-b border-white/10 px-3 py-1.5 font-bold text-[#f6c959] truncate">
            {contextMenu.player.clanTag
              ? `[${contextMenu.player.clanTag}] `
              : ''}
            {contextMenu.player.displayName}
          </div>

          {contextMenu.player.inGame && onSpectatePlayer && (
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleJoinAsSpectator(contextMenu.player)}
              className="flex w-full cursor-pointer items-center gap-2 border-b border-white/10 bg-[#0d2236] px-3 py-2 text-left font-semibold text-[#8be9ff] hover:bg-[#163654]"
            >
              <Eye className="h-3.5 w-3.5 text-[#5ce1ff]" />
              <span>Join as Spectator</span>
            </button>
          )}

          {profile && contextMenu.player.uid !== profile.uid && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleToggleLocalMute(contextMenu.player)}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                {mutedSet.has(contextMenu.player.uid) ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Unmute</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-[#f6c959]" />
                    <span>Mute Player</span>
                  </>
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => void handleToggleLocalBlock(contextMenu.player)}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                <ShieldBan className="h-3.5 w-3.5 text-rose-400" />
                <span>
                  {blockedSet.has(contextMenu.player.uid) ? 'Unblock' : 'Block'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleOpenPrivateMessage(contextMenu.player)}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                <Mail className="h-3.5 w-3.5 text-[#7ec8ff]" />
                <span>Private Message</span>
              </button>
            </>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleOpenGameHistory(contextMenu.player)}
            className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
          >
            <History className="h-3.5 w-3.5 text-[#d6ae55]" />
            <span>Game History</span>
          </button>

          {canManageRoles &&
            profile &&
            contextMenu.player.uid !== profile.uid &&
            contextMenu.player.iconId !== 'creator' && (
            <div className="border-t border-white/10">
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  void handleAssignStaffRole(
                    contextMenu.player.uid,
                    contextMenu.player.displayName,
                    contextMenu.player.staffRole === 'admin' ? 'none' : 'admin',
                  )
                }
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                <Shield className="h-3.5 w-3.5 text-[#f6c959]" />
                <span>
                  {contextMenu.player.staffRole === 'admin'
                    ? 'Remove Admin Role'
                    : 'Assign Admin Role'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  void handleAssignStaffRole(
                    contextMenu.player.uid,
                    contextMenu.player.displayName,
                    contextMenu.player.staffRole === 'map_pack_admin'
                      ? 'none'
                      : 'map_pack_admin',
                  )
                }
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                <Shield className="h-3.5 w-3.5 text-[#7ec8ff]" />
                <span>
                  {contextMenu.player.staffRole === 'map_pack_admin'
                    ? 'Remove Map Pack Admin'
                    : 'Assign Map Pack Admin'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  void handleAssignStaffRole(
                    contextMenu.player.uid,
                    contextMenu.player.displayName,
                    contextMenu.player.staffRole === 'tribal_admin'
                      ? 'none'
                      : 'tribal_admin',
                  )
                }
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                <Shield className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {contextMenu.player.staffRole === 'tribal_admin'
                    ? 'Remove Tribal Admin'
                    : 'Assign Tribal Admin'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  void handleAssignStaffRole(
                    contextMenu.player.uid,
                    contextMenu.player.displayName,
                    contextMenu.player.staffRole === 'moderator'
                      ? 'none'
                      : 'moderator',
                  )
                }
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-[#172840]"
              >
                <Shield className="h-3.5 w-3.5 text-[#ff7b7b]" />
                <span>
                  {contextMenu.player.staffRole === 'moderator'
                    ? 'Remove Moderator Role'
                    : 'Assign Moderator Role'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Player Game History Modal */}
      {historyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Game History for ${historyTarget.displayName}`}
          onClick={() => setHistoryTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-lg border border-[#d6ae55]/50 bg-[#0c1420] p-5 text-[#eef4fa] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                {(() => {
                  const historyIconId = resolveDisplayIconId(
                    historyTarget.iconId,
                    historyTarget.staffRole,
                  );
                  return (
                    <RankIcon
                      iconId={historyIconId}
                      rankLabel={resolveDisplayRankLabel(
                        historyTarget.rank,
                        historyIconId,
                      )}
                      size={40}
                    />
                  );
                })()}
                <div>
                  <h3 className="font-display text-base font-bold text-[#f6c959]">
                    {historyTarget.clanTag ? `[${historyTarget.clanTag}] ` : ''}
                    {historyTarget.displayName} — Game History
                  </h3>
                  <p className="text-[11px] text-[#8fa5bc]">
                    Match History
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                aria-label="Close game history"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#9eb4ca] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {historyLoading ? (
              <div className="py-10 text-center text-xs text-[#8fa5bc]">
                Loading match record...
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-3 gap-2 rounded border border-white/10 bg-[#080f18] p-3 text-center">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#7e95ad]">
                      W / L
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                      <span className="text-emerald-400">
                        {historyRanking?.wins ?? 0}
                      </span>
                      <span className="text-[#6f859c]"> - </span>
                      <span className="text-rose-400">
                        {historyRanking?.losses ?? 0}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#7e95ad]">
                      W/L Ratio
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#ffe399] tabular-nums">
                      {computeWinLossRatio(
                        historyRanking?.wins ?? 0,
                        historyRanking?.losses ?? 0,
                      ).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#7e95ad]">
                      Win %
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#c7d7e8] tabular-nums">
                      {computeWinPct(
                        historyRanking?.wins ?? 0,
                        historyRanking?.losses ?? 0,
                      ).toFixed(0)}
                      %
                    </div>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto rounded border border-white/10 bg-[#080f18]">
                  {historyMatches.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-[#8398b0]">
                      No completed matches logged yet for {historyTarget.displayName}.
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#7e95ad]">
                          <th className="px-3 py-2">Result</th>
                          <th className="px-3 py-2">Map</th>
                          <th className="px-3 py-2">Mode</th>
                          <th className="px-3 py-2">Opponents</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {historyMatches.map((m) => (
                          <tr key={m.id}>
                            <td className="px-3 py-2 font-mono font-bold uppercase">
                              <span
                                className={
                                  m.outcome === 'win'
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }
                              >
                                {m.outcome}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-[#e6eef7]">
                              {m.mapName}
                            </td>
                            <td className="px-3 py-2 text-[#a7bcd2]">
                              {m.mode === 'ranked_clan'
                                ? `Ranked Clan${m.clanTagMatched ? ` [${m.clanTagMatched}]` : ''}`
                                : m.mode === 'non_ranked'
                                  ? 'Non-Ranked'
                                  : m.mode === 'ai_training'
                                    ? 'AI Training'
                                    : 'Ranked'}
                            </td>
                            <td className="px-3 py-2 text-[#90a6bd] truncate max-w-[160px]">
                              {m.opponentSummary}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Private Message Conversation Modal */}
      {pmTarget && profile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Private Message with ${pmTarget.displayName}`}
          onClick={() => setPmTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[440px] w-full max-w-md flex-col rounded-lg border border-[#6cb8f6]/50 bg-[#0c1420] text-[#eef4fa] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="h-4 w-4 text-[#7ec8ff] shrink-0" />
                <h3 className="truncate font-display text-sm font-bold text-[#dceeff]">
                  Private Message · {pmTarget.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPmTarget(null)}
                aria-label="Close private message"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#9eb4ca] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto space-y-2 p-4">
              {activePmMessages.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#7e95ad]">
                  Start a private conversation with {pmTarget.displayName}.
                </div>
              ) : (
                activePmMessages.map((pm) => {
                  const mine = pm.fromUid === profile.uid;
                  return (
                    <div
                      key={pm.id}
                      className={`flex flex-col ${
                        mine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[82%] rounded px-3 py-2 text-xs ${
                          mine
                            ? 'bg-[#1f3450] text-[#eef5fc]'
                            : 'bg-[#121c2a] text-[#d6e2ef]'
                        }`}
                      >
                        <div className="mb-0.5 text-[10px] font-semibold text-[#8fb3d9]">
                          {pm.fromName} · {formatClock(pm.createdAt)}
                        </div>
                        <div className="break-words">{pm.text}</div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={pmEndRef} />
            </div>

            <form
              onSubmit={handleSendPm}
              className="flex items-center gap-2 border-t border-white/10 p-3"
            >
              <input
                type="text"
                value={pmDraft}
                onChange={(e) => setPmDraft(e.target.value.slice(0, 300))}
                placeholder={`Whisper to ${pmTarget.displayName}...`}
                autoFocus
                className="min-w-0 flex-1 rounded border border-white/15 bg-[#070d16] px-3 py-2 text-xs text-white focus:border-[#7ec8ff] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingPm || !pmDraft.trim()}
                className="inline-flex items-center gap-1 rounded border border-[#7ec8ff]/60 bg-[#17304d] px-3 py-2 text-xs font-semibold text-[#dceeff] hover:bg-[#1e3f66] disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <ArmageddonLeaderboardModal
        open={armageddonLeaderboardOpen}
        onClose={() => setArmageddonLeaderboardOpen(false)}
        currentUid={profile?.uid ?? null}
        onJoinHut6={
          profile
            ? () => {
                const existingArm = openHuts.find((h) => isArmageddonHut(h));
                if (existingArm && existingArm.id !== activeHutId && existingArm.playerCount < existingArm.maxPlayers) {
                  void handleJoinHutClick(existingArm);
                } else if (!existingArm) {
                  void handleOpenArmageddonHutClick();
                }
              }
            : undefined
        }
      />
    </main>
  );
}
