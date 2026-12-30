import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { CommunityPortal, type PortalTabId } from './components/CommunityPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameMainMenu } from './components/GameMainMenu';
import { IntroVideoScreen } from './components/IntroVideoScreen';
import { enterGameFullScreen } from './utils/fullscreen';
import { setMenuMusicEnabled } from './utils/menuMusic';
import { auth } from './firebase';
import type { EdgeScrollState } from './game/cameraController';
import type { SpellId } from './game/constants';
import type { GeneralSnapshot, RivalTeamId } from './game/general';
import {
  ARMAGEDDON_DURATION_SECONDS,
  ARMAGEDDON_MAP_NAME,
  createArmageddonChallengeLevel,
  formatArmageddonSeedCode,
  formatSpeedrunTime,
  getDailyArmageddonDateKey,
  getDailyArmageddonSeed,
} from './game/armageddonChallenge';
import {
  submitArmageddonClearTime,
  type SubmitArmageddonRunResult,
} from './services/armageddonLeaderboardService';
import {
  type CampaignWorldRecord,
  createCampaignWorld,
  extractLevelStats,
  loadCampaignData,
  MAX_CAMPAIGN_WORLDS,
  saveLevelToVault,
  updateCampaignWorld,
} from './services/campaignStorage';
import {
  issueSignedMatchSession,
  type MatchModeId,
  recordMatchOutcome,
  type SignedMatchToken,
} from './services/communityService';
import {
  type AllianceGroupId,
  buildInGameTeamAlliancesForHut,
  buildInGameTeamSpawnOrderForHut,
  getHutSlots,
  getMatchingClanTagInHut,
  getPlayerGeneralForHut,
  getPlayerSeatIndexInHut,
  type HutRoom,
  type LobbyPlayer,
  heartbeatLobbyPresence,
  setPlayerInGameStatus,
  setPlayerOffline,
} from './services/lobbyService';
import { getPublishedLevelHeightmapByName } from './services/mapSubmissionService';
import type {
  BuildingKind,
  HutHoverSnapshot,
  SelectedHutSnapshot,
} from './game/huts';
import type { FollowerCategory, TribeSnapshot } from './game/knight';
import {
  clearFirstLevelOverride,
  cloneLevelHeightmap,
  createBlankOceanLevelHeightmap,
  createDefaultLevelHeightmap,
  FIRST_LEVEL_CHANGED_EVENT,
  FIRST_LEVEL_NAME,
  getFirstLevelFilename,
  getFirstLevelHeightmap,
  type LevelHeightmap,
  parseLevelFile,
  saveFirstLevelOverride,
} from './game/levelData';
import type {
  EditorMode,
  EditorPlaceItem,
  EditorStateSnapshot,
  FlattenPreset,
  LevelEditorHandle,
} from './game/levelEditorEngine';
import type { LevelBuildingModelId } from './game/levelBuildingModels';
import type {
  MinimapSnapshot,
  PlacementSnapshot,
  RtsEngineHandle,
  RtsEngineLaunchOptions,
  SelectionBoxState,
} from './game/rtsEngine';
import type { MonumentSnapshot } from './game/worship';
import type { TerraformTool } from './game/terrain';
import type { WoodHoverSnapshot } from './game/trees';
import type { PlanetBridge } from './sphere/planetBridge';

const CampaignHub = lazy(() =>
  import('./components/CampaignHub').then((m) => ({ default: m.CampaignHub })),
);
const ArmageddonLeaderboardModal = lazy(() =>
  import('./components/ArmageddonLeaderboardModal').then((m) => ({
    default: m.ArmageddonLeaderboardModal,
  })),
);
const GameHud = lazy(() =>
  import('./components/GameHud').then((m) => ({ default: m.GameHud })),
);
const InGameChat = lazy(() =>
  import('./components/InGameChat').then((m) => ({ default: m.InGameChat })),
);
const LevelEditorHud = lazy(() =>
  import('./components/LevelEditorHud').then((m) => ({
    default: m.LevelEditorHud,
  })),
);
const MultiplayerLobby = lazy(() =>
  import('./components/MultiplayerLobby').then((m) => ({
    default: m.MultiplayerLobby,
  })),
);
const ShamansRiftView = lazy(() =>
  import('./components/ShamansRiftView').then((m) => ({
    default: m.ShamansRiftView,
  })),
);

function ScreenLoadingFallback({ label }: { label: string }) {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 bg-[#080f1a] px-6 text-[#f4efe2]">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#f6c959]/30 border-t-[#f6c959]" />
      <p className="font-display text-sm tracking-wide text-[#c6d4e4]">
        {label}
      </p>
    </div>
  );
}

const INITIAL_EDGE_SCROLL: EdgeScrollState = {
  left: false,
  right: false,
  top: false,
  bottom: false,
};

const INITIAL_PLACEMENT: PlacementSnapshot = {
  kind: null,
  orientation: 'horizontal',
  facing: 'south',
};

// Main in-game soundtrack — shuffled playlist that plays on every level
const SOUNDTRACK_TRACKS = [
  '/assets/audio/pressured_point_theme.mp3',
  '/assets/audio/pressured_point_theme_2.mp3',
  '/assets/audio/Awaken_the_Stone.mp3',
  '/assets/audio/Timber_and_Stone.mp3',
  '/assets/audio/Rise_to_Divinity.mp3',
  '/assets/audio/Beyond_the_Ancient_Scars.mp3',
  '/assets/audio/The_Sleeping_Giants_Weep.mp3',
  '/assets/audio/Beneath_the_Shadow_of_the_Sun.mp3',
  '/assets/audio/Upon_the_Mountain_Crest.mp3',
] as const;

function shuffleStringArray<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export default function App() {
  const gameCanvasMountRef = useRef<HTMLDivElement | null>(null);
  const flatGameMountRef = useRef<HTMLDivElement | null>(null);
  const editorCanvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RtsEngineHandle | null>(null);
  const editorRef = useRef<LevelEditorHandle | null>(null);
  const editorDraftRef = useRef<LevelHeightmap | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<
    | 'intro'
    | 'main_menu'
    | 'lobby'
    | 'portal'
    | 'campaign'
    | 'playing'
    | 'editor'
    | 'shamans_rift'
  >('intro');
  const [portalInitialTab, setPortalInitialTab] = useState<PortalTabId>('main');
  const [lobbyProfile, setLobbyProfile] = useState<LobbyPlayer | null>(null);
  const lobbyProfileRef = useRef<LobbyPlayer | null>(null);
  lobbyProfileRef.current = lobbyProfile;
  const [lobbyIsCreator, setLobbyIsCreator] = useState(false);
  const activeMatchSessionRef = useRef<{
    hutId: string | null;
    mapName: string;
    mode: MatchModeId;
    opponentSummary: string;
    clanTagMatched: string;
    startedAtMs: number;
    recorded: boolean;
    signedTokenPromise: Promise<SignedMatchToken | null> | null;
  } | null>(null);
  const [editingCampaignWorld, setEditingCampaignWorld] =
    useState<CampaignWorldRecord | null>(null);
  const [activeLevel, setActiveLevel] = useState<LevelHeightmap | null>(null);
  const [spectatorInfo, setSpectatorInfo] = useState<{
    playerName: string;
    mapName: string;
  } | null>(null);
  const [activeChatHutId, setActiveChatHutId] = useState<string | null>(null);
  const [activeChatTeamGroup, setActiveChatTeamGroup] =
    useState<AllianceGroupId>(0);
  const activeLaunchOptionsRef = useRef<RtsEngineLaunchOptions | undefined>(
    undefined,
  );
  const [armageddonSubmitResult, setArmageddonSubmitResult] =
    useState<SubmitArmageddonRunResult | null>(null);
  const [armageddonLeaderboardOpen, setArmageddonLeaderboardOpen] =
    useState(false);
  const armageddonRunSubmittedRef = useRef(false);

  const [tribe, setTribe] = useState<TribeSnapshot | null>(null);
  const [general, setGeneral] = useState<GeneralSnapshot | null>(null);
  const [minimap, setMinimap] = useState<MinimapSnapshot | null>(null);
  const [hoveredHut, setHoveredHut] = useState<HutHoverSnapshot | null>(null);
  const [hoveredWood, setHoveredWood] = useState<WoodHoverSnapshot | null>(
    null,
  );
  const [selectedHut, setSelectedHut] = useState<SelectedHutSnapshot | null>(
    null,
  );
  const [monuments, setMonuments] = useState<MonumentSnapshot[]>([]);
  const [placement, setPlacement] =
    useState<PlacementSnapshot>(INITIAL_PLACEMENT);
  const [selectionBox, setSelectionBox] = useState<SelectionBoxState | null>(
    null,
  );
  const [editorState, setEditorState] = useState<EditorStateSnapshot | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [edgeScroll, setEdgeScroll] =
    useState<EdgeScrollState>(INITIAL_EDGE_SCROLL);
  const [gridVisible, setGridVisible] = useState(false);
  const [edgeScrollEnabled, setEdgeScrollEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const gridVisibleRef = useRef(false);
  const edgeScrollEnabledRef = useRef(true);
  const soundEnabledRef = useRef(true);
  const planetBridgeRef = useRef<PlanetBridge | null>(null);
  const mapMusicRef = useRef<HTMLAudioElement | null>(null);
  const musicEnabledRef = useRef(true);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [contextLost, setContextLost] = useState(false);
  const [worldView, setWorldView] = useState(false);
  const worldViewRef = useRef(false);
  const [customFirstLevelName, setCustomFirstLevelName] = useState<string | null>(
    () => getFirstLevelFilename(),
  );

  useEffect(() => {
    const syncFirstLevel = () => {
      setCustomFirstLevelName(getFirstLevelFilename());
    };
    window.addEventListener(FIRST_LEVEL_CHANGED_EVENT, syncFirstLevel);
    return () => {
      window.removeEventListener(FIRST_LEVEL_CHANGED_EVENT, syncFirstLevel);
    };
  }, []);

  // Keep presence alive while actively playing a match (when MatchMaker is unmounted)
  // and clear online/in-game status immediately if the player closes the tab mid-match.
  const activeMatchUid = lobbyProfile?.uid ?? null;
  useEffect(() => {
    if (!activeMatchUid) return;
    if (screen !== 'playing' && screen !== 'shamans_rift') return;

    const timer = window.setInterval(() => {
      void heartbeatLobbyPresence(activeMatchUid);
    }, 45_000);

    let exitSent = false;
    const handleExit = () => {
      if (exitSent) return;
      exitSent = true;
      void setPlayerOffline(activeMatchUid);
    };
    window.addEventListener('beforeunload', handleExit);
    window.addEventListener('pagehide', handleExit);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', handleExit);
      window.removeEventListener('pagehide', handleExit);
    };
  }, [activeMatchUid, screen]);

  // Keep the main-menu theme playing on menu-side screens (including the
  // Campaign Hub); silence it once gameplay/editor screens take over.
  useEffect(() => {
    const menuSide = screen === 'main_menu' || screen === 'campaign';
    setMenuMusicEnabled(menuSide && musicEnabled);
  }, [screen, musicEnabled]);

  useEffect(() => {
    if (screen !== 'playing' && screen !== 'editor') return;
    const preventNativeContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    window.addEventListener('contextmenu', preventNativeContextMenu, {
      capture: true,
    });
    return () => {
      window.removeEventListener('contextmenu', preventNativeContextMenu, {
        capture: true,
      });
    };
  }, [screen]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 3600);
  }, []);

  const toggleWorldView = useCallback(() => {
    const next = !worldViewRef.current;
    worldViewRef.current = next;
    setWorldView(next);
    planetBridgeRef.current?.setWorldView(next);
    if (flatGameMountRef.current) {
      flatGameMountRef.current.style.pointerEvents = next ? 'none' : 'auto';
    }
    showNotice(
      next
        ? 'WORLD VIEW — click-drag the planet to scout enemy activity. Press Enter to return.'
        : 'World view closed.',
    );
  }, [showNotice]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, []);

  const handleProfileSync = useCallback(
    (nextProfile: LobbyPlayer | null, nextIsCreator: boolean) => {
      setLobbyProfile(nextProfile);
      setLobbyIsCreator(nextIsCreator);
    },
    [],
  );

  const handleOpenCommunitySite = useCallback((tab: PortalTabId = 'news') => {
    setLoadError(null);
    setNotice(null);
    setPortalInitialTab(tab);
    setScreen('portal');
  }, []);

  const handleGoToMatchMaker = useCallback(() => {
    setLoadError(null);
    setNotice(null);
    setPortalInitialTab('main');
    setScreen('portal');
  }, []);

  const handleLaunchSinglePlayerFromLobby = useCallback(() => {
    setLoadError(null);
    setNotice(null);
    setScreen('campaign');
  }, []);

  const handleOpenMainMenu = useCallback(() => {
    setLoadError(null);
    setNotice(null);
    setScreen('main_menu');
  }, []);

  const handleReplayIntro = useCallback(() => {
    setLoadError(null);
    setNotice(null);
    setScreen('intro');
  }, []);

  const handleLaunchShamansRiftFromLobby = useCallback(() => {
    setLoadError(null);
    setNotice(null);
    setScreen('shamans_rift');
  }, []);

  const handlePlayCampaignLevel = useCallback(
    (level: LevelHeightmap, noticeText: string, levelIndex?: number) => {
      setLoadError(null);
      setSpectatorInfo(null);
      setActiveChatHutId(null);
      setActiveChatTeamGroup(0);
      const mapTitle = level.filename || 'Campaign World';
      if (lobbyProfile) {
        void setPlayerInGameStatus(lobbyProfile.uid, true, null, mapTitle);
      }
      activeMatchSessionRef.current = {
        hutId: null,
        mapName: mapTitle,
        mode: 'ai_training',
        opponentSummary: 'AI Rival Tribes',
        clanTagMatched: '',
        startedAtMs: Date.now(),
        recorded: false,
        signedTokenPromise: lobbyProfile
          ? issueSignedMatchSession({
              hutId: null,
              mapName: mapTitle,
              mode: 'ai_training',
              opponentSummary: 'AI Rival Tribes',
            })
          : null,
      };
      activeLaunchOptionsRef.current = undefined;
      // Tag the level with its campaign index so the engine can load entities
      (level as LevelHeightmap & { campaignLevelIndex?: number }).campaignLevelIndex = levelIndex;
      setActiveLevel(level);
      setScreen('playing');
      showNotice(noticeText);
    },
    [showNotice, lobbyProfile],
  );

  const handleEditCampaignWorld = useCallback(
    (world: CampaignWorldRecord, level: LevelHeightmap | null) => {
      setLoadError(null);
      setNotice(null);
      setEdgeScroll(INITIAL_EDGE_SCROLL);
      setContextLost(false);
      setEditingCampaignWorld(world);
      editorDraftRef.current = level
        ? cloneLevelHeightmap(level, world.title)
        : createBlankOceanLevelHeightmap(world.title);
      setScreen('editor');
    },
    [],
  );

  const handleLaunchMultiplayerGame = useCallback(
    (hut: HutRoom) => {
      const currentProfile = lobbyProfileRef.current;
      setLoadError(null);
      setSpectatorInfo(null);
      setActiveChatHutId(hut.id);
      const mySeatIdx = getPlayerSeatIndexInHut(hut, currentProfile?.uid);
      setActiveChatTeamGroup(
        mySeatIdx >= 0 ? (hut.slotAlliances[mySeatIdx] ?? 0) : 0,
      );
      if (currentProfile) {
        void setPlayerInGameStatus(currentProfile.uid, true, hut.id, hut.mapName);
      }
      const isArmageddon = hut.mapName === ARMAGEDDON_MAP_NAME;
      const dailyDateKey = getDailyArmageddonDateKey();
      const armageddonLevel = isArmageddon
        ? createArmageddonChallengeLevel(dailyDateKey)
        : null;
      const levelMap = armageddonLevel
        ? armageddonLevel.level
        : hut.mapPack === 'Bastion Ridge Official' &&
            hut.mapName === FIRST_LEVEL_NAME
          ? createDefaultLevelHeightmap(FIRST_LEVEL_NAME)
          : (getPublishedLevelHeightmapByName(hut.mapName) ??
            getFirstLevelHeightmap());
      const matchedClanTag = getMatchingClanTagInHut(hut) ?? '';
      const mode: MatchModeId = isArmageddon
        ? 'non_ranked'
        : hut.rankedClanGame
          ? 'ranked_clan'
          : hut.nonRanked
            ? 'non_ranked'
            : hut.maxPlayers === 1
              ? 'ai_training'
              : 'ranked';
      const seats = getHutSlots(hut).filter(
        (s): s is NonNullable<typeof s> => Boolean(s),
      );
      const squadNames = seats.map((s) =>
        s.clanTag ? `[${s.clanTag}] ${s.displayName}` : s.displayName,
      );
      const opponentNames = seats
        .filter((s) => s.uid !== currentProfile?.uid)
        .map((s) => (s.clanTag ? `[${s.clanTag}] ${s.displayName}` : s.displayName));
      const oppSummary = isArmageddon
        ? `Elder Shaman Boss (${dailyDateKey})`
        : opponentNames.length > 0
          ? opponentNames.join(', ')
          : 'AI Rival Tribes';
      activeMatchSessionRef.current = {
        hutId: hut.id,
        mapName: hut.mapName,
        mode,
        opponentSummary: oppSummary,
        clanTagMatched: matchedClanTag,
        startedAtMs: Date.now(),
        recorded: false,
        signedTokenPromise: currentProfile
          ? issueSignedMatchSession({
              hutId: hut.id,
              mapName: hut.mapName,
              mode,
              opponentSummary: oppSummary,
            })
          : null,
      };
      armageddonRunSubmittedRef.current = false;
      setArmageddonSubmitResult(null);
      const initialTeamAlliances = isArmageddon
        ? { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }
        : buildInGameTeamAlliancesForHut(hut, currentProfile?.uid);
      const teamSpawnOrder = isArmageddon
        ? undefined
        : buildInGameTeamSpawnOrderForHut(hut, currentProfile?.uid);
      activeLaunchOptionsRef.current = {
        generalVariant: getPlayerGeneralForHut(hut, currentProfile?.uid),
        minActiveTribes: isArmageddon ? 8 : hut.maxPlayers,
        initialTeamAlliances,
        teamSpawnOrder,
        armageddonChallenge: armageddonLevel
          ? {
              dateKey: dailyDateKey,
              seed: getDailyArmageddonSeed(dailyDateKey),
              seedCode: formatArmageddonSeedCode(
                getDailyArmageddonSeed(dailyDateKey),
              ),
              squadSize: Math.max(1, Math.min(8, seats.length)),
              squadNames:
                squadNames.length > 0
                  ? squadNames
                  : [currentProfile?.displayName ?? 'Shaman'],
              templePos: armageddonLevel.templePos,
              durationSeconds: ARMAGEDDON_DURATION_SECONDS,
            }
          : null,
      };
      setActiveLevel(levelMap);
      setScreen('playing');
      showNotice(
        isArmageddon
          ? `ARMAGEDDON TEST (${formatArmageddonSeedCode(getDailyArmageddonSeed(dailyDateKey))}) — Topple the Elder Temple within 10:00!`
          : `Launching ${hut.mapName} (${hut.playerCount}/${hut.maxPlayers} ${hut.maxPlayers === 1 ? 'player' : 'players'})`,
      );
    },
    [showNotice],
  );

  const handleSpectatePlayer = useCallback(
    (player: LobbyPlayer, hut: HutRoom | null) => {
      setLoadError(null);
      const mapName = hut?.mapName || player.inGameMapName || 'Pressured Point';
      const isArmageddon = mapName === ARMAGEDDON_MAP_NAME;
      const dailyDateKey = getDailyArmageddonDateKey();
      const armageddonLevel = isArmageddon
        ? createArmageddonChallengeLevel(dailyDateKey)
        : null;
      const levelMap = armageddonLevel
        ? armageddonLevel.level
        : mapName === FIRST_LEVEL_NAME &&
            (!hut || hut.mapPack === 'Bastion Ridge Official')
          ? createDefaultLevelHeightmap(FIRST_LEVEL_NAME)
          : (getPublishedLevelHeightmapByName(mapName) ??
            getFirstLevelHeightmap());
      activeMatchSessionRef.current = null;
      activeLaunchOptionsRef.current = {
        generalVariant: hut
          ? getPlayerGeneralForHut(hut, player.uid)
          : undefined,
        minActiveTribes: isArmageddon ? 8 : (hut?.maxPlayers ?? 8),
        initialTeamAlliances: isArmageddon
          ? { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }
          : hut
            ? buildInGameTeamAlliancesForHut(hut, player.uid)
            : undefined,
        teamSpawnOrder: isArmageddon
          ? undefined
          : hut
            ? buildInGameTeamSpawnOrderForHut(hut, player.uid)
            : undefined,
        armageddonChallenge: armageddonLevel
          ? {
              dateKey: dailyDateKey,
              seed: getDailyArmageddonSeed(dailyDateKey),
              seedCode: formatArmageddonSeedCode(
                getDailyArmageddonSeed(dailyDateKey),
              ),
              squadSize: Math.max(1, Math.min(8, hut?.playerCount ?? 1)),
              squadNames: [player.displayName],
              templePos: armageddonLevel.templePos,
              durationSeconds: ARMAGEDDON_DURATION_SECONDS,
            }
          : null,
        spectatorMode: true,
      };
      setSpectatorInfo({ playerName: player.displayName, mapName });
      setActiveChatHutId(hut?.id ?? player.inGameHutId ?? null);
      setActiveChatTeamGroup(0);
      setActiveLevel(levelMap);
      setScreen('playing');
      showNotice(
        `Joined as Spectator — watching ${player.displayName} on ${mapName}`,
      );
    },
    [showNotice],
  );

  const handleOpenLevelEditor = useCallback(() => {
    setLoadError(null);
    setNotice(null);
    setSpectatorInfo(null);
    setActiveChatHutId(null);
    setActiveChatTeamGroup(0);
    if (lobbyProfile) {
      void setPlayerInGameStatus(lobbyProfile.uid, false, null, '');
    }
    setEdgeScroll(INITIAL_EDGE_SCROLL);
    setContextLost(false);
    setEditingCampaignWorld(null);
    setScreen('editor');
  }, [lobbyProfile]);

  const handleMenuLoadCustomDat = useCallback(
    (file: File) => {
      setLoadError(null);
      setSpectatorInfo(null);
      setActiveChatHutId(null);
      setActiveChatTeamGroup(0);
      parseLevelFile(file)
        .then((parsed) => {
          saveFirstLevelOverride(parsed, parsed.entities);
          editorDraftRef.current = cloneLevelHeightmap(parsed);
          const mapTitle = parsed.filename || 'Custom Level';
          activeLaunchOptionsRef.current = undefined;
          activeMatchSessionRef.current = {
            hutId: null,
            mapName: mapTitle,
            mode: 'non_ranked',
            opponentSummary: 'Custom Level Skirmish',
            clanTagMatched: '',
            startedAtMs: Date.now(),
            recorded: false,
            signedTokenPromise: lobbyProfile
              ? issueSignedMatchSession({
                  hutId: null,
                  mapName: mapTitle,
                  mode: 'non_ranked',
                  opponentSummary: 'Custom Level Skirmish',
                })
              : null,
          };
          if (lobbyProfile) {
            void setPlayerInGameStatus(lobbyProfile.uid, true, null, mapTitle);
          }
          setActiveLevel(parsed);
          setScreen('playing');
        })
        .catch((err: unknown) => {
          const msg =
            err instanceof Error
              ? err.message
              : 'Unable to parse level file.';
          setLoadError(msg);
        });
    },
    [lobbyProfile],
  );

  const handleRestoreDefaultFirstLevel = useCallback(() => {
    clearFirstLevelOverride();
    editorDraftRef.current = null;
  }, []);

  const handleReturnToMainMenu = useCallback(() => {
    if (screen === 'editor' && editorRef.current) {
      const { level } = editorRef.current.getPlayableLevelCopy();
      editorDraftRef.current = level;
    }
    if (lobbyProfile) {
      void setPlayerInGameStatus(lobbyProfile.uid, false, null, '');
    }
    activeLaunchOptionsRef.current = undefined;
    activeMatchSessionRef.current = null;
    setSpectatorInfo(null);
    setActiveChatHutId(null);
    setActiveChatTeamGroup(0);
    setScreen('main_menu');
    setEditingCampaignWorld(null);
    setActiveLevel(null);
    setTribe(null);
    setGeneral(null);
    setMinimap(null);
    setHoveredHut(null);
    setHoveredWood(null);
    setSelectedHut(null);
    setMonuments([]);
    setPlacement(INITIAL_PLACEMENT);
    setSelectionBox(null);
    setEditorState(null);
    setEdgeScroll(INITIAL_EDGE_SCROLL);
    setNotice(null);
    setLoadError(null);
    setContextLost(false);
  }, [screen, lobbyProfile]);

  const handlePlayFromEditor = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const { level, hasLand } = editor.getPlayableLevelCopy();
    if (!hasLand) {
      showNotice('Raise some land above the water before playing this level.');
      return;
    }
    editorDraftRef.current = cloneLevelHeightmap(level);
    setLoadError(null);
    setSpectatorInfo(null);
    setActiveChatHutId(null);
    setActiveChatTeamGroup(0);
    setEdgeScroll(INITIAL_EDGE_SCROLL);
    const editorMapName = level.filename || 'Custom Level';
    if (lobbyProfile) {
      void setPlayerInGameStatus(lobbyProfile.uid, true, null, editorMapName);
    }
    activeMatchSessionRef.current = {
      hutId: null,
      mapName: editorMapName,
      mode: 'non_ranked',
      opponentSummary: 'Editor Skirmish',
      clanTagMatched: '',
      startedAtMs: Date.now(),
      recorded: false,
      signedTokenPromise: lobbyProfile
        ? issueSignedMatchSession({
            hutId: null,
            mapName: editorMapName,
            mode: 'non_ranked',
            opponentSummary: 'Editor Skirmish',
          })
        : null,
    };
    activeLaunchOptionsRef.current = undefined;
    setActiveLevel(level);
    setScreen('playing');
  }, [showNotice, lobbyProfile]);

  // Automatically persist victory/defeat to Reincarnated The Ending Rankings & Match History
  useEffect(() => {
    if (screen !== 'playing' || !general || !lobbyProfile) return;
    if (general.gameOutcome !== 'victory' && general.gameOutcome !== 'defeat') {
      return;
    }
    const session = activeMatchSessionRef.current;
    if (!session || session.recorded) return;
    session.recorded = true;
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - session.startedAtMs) / 1000),
    );
    const outcome = general.gameOutcome === 'victory' ? 'win' : 'loss';
    void (async () => {
      const signedToken = session.signedTokenPromise
        ? await session.signedTokenPromise
        : null;
      await recordMatchOutcome({
        profile: lobbyProfile,
        mapName: session.mapName,
        mode: session.mode,
        outcome,
        opponentSummary: session.opponentSummary,
        clanTagMatched: session.clanTagMatched,
        durationSeconds,
        signedToken,
      });
    })().catch(() => {});
  }, [screen, general?.gameOutcome, lobbyProfile]);

  // Automatically submit daily Armageddon Hut 6 victory time to Firestore leaderboard
  useEffect(() => {
    if (screen !== 'playing' || !general || !lobbyProfile) return;
    if (!general.armageddon?.active || general.gameOutcome !== 'victory') return;
    if (armageddonRunSubmittedRef.current) return;
    const clearMs =
      general.armageddon.clearTimeMs ??
      Math.max(10000, Math.round(general.armageddon.elapsedSeconds * 1000));
    armageddonRunSubmittedRef.current = true;
    const arm = general.armageddon;
    void submitArmageddonClearTime(lobbyProfile, {
      dateKey: arm.dateKey,
      seedCode: arm.seedCode,
      clearTimeMs: clearMs,
      squadSize: arm.squadSize,
      wavesCleared: arm.waveNumber,
      parriesCount: general.parriesCount,
      counterSculptCount: general.counterSculptCount,
    })
      .then((res) => {
        setArmageddonSubmitResult(res);
        if (res.isNewBest) {
          showNotice(
            `NEW DAILY BEST! ${formatSpeedrunTime(clearMs)} recorded on the Armageddon Leaderboard!`,
          );
        }
      })
      .catch(() => {});
  }, [screen, general, lobbyProfile, showNotice]);

  // Mount Three.js gameplay engine when entering gameplay
  useEffect(() => {
    if (screen !== 'playing') return;
    void enterGameFullScreen();
    const mountEl = gameCanvasMountRef.current;
    if (!mountEl) return;
    worldViewRef.current = false;
    setWorldView(false);

    const levelToLoad = activeLevel ?? getFirstLevelHeightmap();

    // Sphere world + full game: the planet engine renders terrain/props/sky on
    // a bottom canvas; the untouched flat RTS engine runs on a transparent top
    // canvas and its entity meshes are projected onto the sphere each frame.
    mountEl.style.position = 'relative';
    const sphereMount = document.createElement('div');
    sphereMount.style.cssText = 'position:absolute;inset:0;';
    const flatMount = document.createElement('div');
    flatMount.style.cssText = 'position:absolute;inset:0;z-index:1;';
    flatGameMountRef.current = flatMount;
    mountEl.appendChild(sphereMount);
    mountEl.appendChild(flatMount);
    const bridgeState: { current: PlanetBridge | null } = { current: null };
    const engineState: { current: RtsEngineHandle | null } = { current: null };

    // Main soundtrack playlist at -26 dB (10^(-26/20) ≈ 0.0501) so SFX stay crisp & dominant.
    // Shuffled once per match and reshuffled every time the queue wraps.
    const playQueue = shuffleStringArray([...SOUNDTRACK_TRACKS]);
    let queuePos = 0;
    let disposed = false;
    let mapMusic: HTMLAudioElement | null = null;
    let resumeOnGesture: (() => void) | null = null;
    let handleTrackEnded: (() => void) | null = null;

    showNotice(`Loading ${levelToLoad.filename}...`);

    void Promise.all([
      import('./sphere/planetBridge'),
      import('./game/rtsEngine'),
    ])
      .then(([{ createPlanetBridge }, { createRtsEngine }]) => {
        if (disposed) return;

        const bridge = createPlanetBridge(sphereMount, levelToLoad);
        bridgeState.current = bridge;
        planetBridgeRef.current = bridge;
        bridge.setSoundEnabled(soundEnabledRef.current);

        const engine = createRtsEngine(
          flatMount,
          {
            onTribeUpdate: (snapshot) => setTribe(snapshot),
            onGeneralUpdate: (snapshot) => setGeneral(snapshot),
            onMinimapUpdate: (snapshot) => setMinimap(snapshot),
            onHoveredHutChange: (hut) => setHoveredHut(hut),
            onHoveredWoodChange: (wood) => setHoveredWood(wood),
            onSelectedHutChange: (hut) => setSelectedHut(hut),
            onPlacementChange: (nextPlacement) => setPlacement(nextPlacement),
            onSelectionBoxChange: (box) => setSelectionBox(box),
            onNotice: showNotice,
            onWorshipUpdate: (nextMonuments) => setMonuments(nextMonuments),
            onLevelMetaChange: () => {
              // Level metadata header is intentionally hidden per user preference
            },
            onEdgeScrollChange: (state) => setEdgeScroll(state),
            onContextLostChange: (lost) => setContextLost(lost),
          },
          levelToLoad,
          activeLaunchOptionsRef.current,
        );
        engineState.current = engine;
        engineRef.current = engine;
        (window as unknown as Record<string, unknown>).__rtsEngine = engine;
        engine.setGridVisible(gridVisibleRef.current);
        engine.setEdgeScrollEnabled(edgeScrollEnabledRef.current);
        engine.setSoundEnabled(soundEnabledRef.current);
        showNotice(`Loaded ${levelToLoad.filename}`);

        const MUSIC_VOLUME = Math.pow(10, -26 / 20);
        mapMusic = new Audio(playQueue[0]);
        mapMusic.loop = false;
        mapMusic.volume = MUSIC_VOLUME;
        mapMusicRef.current = mapMusic;

        handleTrackEnded = () => {
          if (disposed || !mapMusic) return;
          queuePos = (queuePos + 1) % playQueue.length;
          if (queuePos === 0) {
            shuffleStringArray(playQueue);
          }
          mapMusic.src = playQueue[queuePos];
          mapMusic.volume = MUSIC_VOLUME;
          if (musicEnabledRef.current) {
            void mapMusic.play().catch(() => {});
          }
        };
        mapMusic.addEventListener('ended', handleTrackEnded);

        if (musicEnabledRef.current) {
          const playPromise = mapMusic.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              if (disposed) return;
              resumeOnGesture = () => {
                if (!disposed && mapMusic && musicEnabledRef.current) {
                  void mapMusic.play().catch(() => {});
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
        }
      })
      .catch((err: unknown) => {
        if (disposed) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load the battlefield engine.',
        );
      });

    return () => {
      disposed = true;
      if (resumeOnGesture) {
        window.removeEventListener('pointerdown', resumeOnGesture);
        window.removeEventListener('keydown', resumeOnGesture);
        resumeOnGesture = null;
      }
      if (mapMusic) {
        if (handleTrackEnded) {
          mapMusic.removeEventListener('ended', handleTrackEnded);
        }
        mapMusic.pause();
        mapMusic.currentTime = 0;
        mapMusic.removeAttribute('src');
        if (mapMusicRef.current === mapMusic) {
          mapMusicRef.current = null;
        }
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      const engine = engineState.current;
      if (engine) {
        engine.dispose();
        if (engineRef.current === engine) {
          engineRef.current = null;
        }
        const winRec = window as unknown as Record<string, unknown>;
        if (winRec.__rtsEngine === engine) {
          delete winRec.__rtsEngine;
        }
      }
      const bridge = bridgeState.current;
      if (bridge) {
        if (planetBridgeRef.current === bridge) {
          planetBridgeRef.current = null;
        }
        bridge.dispose();
      }
      if (flatGameMountRef.current === flatMount) flatGameMountRef.current = null;
      sphereMount.remove();
      flatMount.remove();
    };
  }, [screen, activeLevel, showNotice]);

  // Enter toggles the whole-planet spy view during live gameplay.
  useEffect(() => {
    if (screen !== 'playing') return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Enter' || event.repeat || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT'
      ) {
        return;
      }
      event.preventDefault();
      toggleWorldView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, toggleWorldView]);

  // Mount 3D Level Editor engine when entering editor mode
  useEffect(() => {
    if (screen !== 'editor') return;
    const mountEl = editorCanvasMountRef.current;
    if (!mountEl) return;

    const initialLevel = editorDraftRef.current
      ? cloneLevelHeightmap(editorDraftRef.current)
      : getFirstLevelHeightmap();

    let disposed = false;
    let activeEditor: LevelEditorHandle | null = null;

    void import('./game/levelEditorEngine')
      .then(({ createLevelEditorEngine }) => {
        if (disposed) return;
        const editor = createLevelEditorEngine(
          mountEl,
          {
            onStateChange: (snapshot) => setEditorState(snapshot),
            onEdgeScrollChange: (state) => setEdgeScroll(state),
            onNotice: showNotice,
            onContextLostChange: (lost) => setContextLost(lost),
          },
          initialLevel,
        );
        activeEditor = editor;
        editorRef.current = editor;
        editor.setGridVisible(gridVisibleRef.current);
        editor.setEdgeScrollEnabled(edgeScrollEnabledRef.current);
      })
      .catch((err: unknown) => {
        if (disposed) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load the level editor.',
        );
      });

    return () => {
      disposed = true;
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      if (activeEditor) {
        activeEditor.dispose();
        if (editorRef.current === activeEditor) {
          editorRef.current = null;
        }
      }
    };
  }, [screen, showNotice]);

  const handleToggleGrid = useCallback(() => {
    const next = !gridVisibleRef.current;
    gridVisibleRef.current = next;
    setGridVisible(next);
    engineRef.current?.setGridVisible(next);
    editorRef.current?.setGridVisible(next);
  }, []);

  const handleToggleEdgeScroll = useCallback(() => {
    const next = !edgeScrollEnabledRef.current;
    edgeScrollEnabledRef.current = next;
    setEdgeScrollEnabled(next);
    engineRef.current?.setEdgeScrollEnabled(next);
    editorRef.current?.setEdgeScrollEnabled(next);
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    engineRef.current?.setSoundEnabled(next);
    planetBridgeRef.current?.setSoundEnabled(next);
  }, []);

  const handleToggleMusic = useCallback(() => {
    const next = !musicEnabledRef.current;
    musicEnabledRef.current = next;
    setMusicEnabled(next);
    const music = mapMusicRef.current;
    if (music) {
      if (next) {
        void music.play().catch(() => {});
      } else {
        music.pause();
      }
    }
  }, []);

  const handleFocusPrimary = useCallback(() => {
    engineRef.current?.focusPrimary();
  }, []);

  const handleFocusWorld = useCallback((x: number, z: number) => {
    engineRef.current?.focusAtWorld(x, z);
  }, []);

  const handleSelectGeneral = useCallback(() => {
    engineRef.current?.selectGeneral();
  }, []);

  const handleZoomToGeneral = useCallback(() => {
    engineRef.current?.zoomToGeneral();
  }, []);

  const handleSelectSpell = useCallback((spellId: SpellId | null) => {
    engineRef.current?.selectSpell(spellId);
  }, []);

  const handleToggleSpellCharging = useCallback((spellId: SpellId) => {
    engineRef.current?.toggleSpellCharging(spellId);
  }, []);

  const handleToggleGuard = useCallback(() => {
    engineRef.current?.toggleGuardGeneral();
  }, []);

  const handleTriggerCallToArms = useCallback(() => {
    engineRef.current?.triggerCallToArms();
  }, []);

  const handleToggleCirclePatrol = useCallback(() => {
    engineRef.current?.toggleCirclePatrol();
  }, []);

  const handleSetPlacementKind = useCallback((kind: BuildingKind | null) => {
    engineRef.current?.setPlacementKind(kind);
  }, []);

  const handleRotatePlacement = useCallback(() => {
    engineRef.current?.rotatePlacement();
  }, []);

  const handleEjectFromHut = useCallback(
    (hutId?: string, occupantId?: string, ejectAll?: boolean) => {
      engineRef.current?.ejectFromHut(hutId, occupantId, ejectAll);
    },
    [],
  );

  const handleSelectFollowersByCategory = useCallback(
    (
      category: FollowerCategory,
      mode: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect' = 'toggle',
      additive = false,
    ) => {
      engineRef.current?.selectFollowersByCategory(category, mode, additive);
    },
    [],
  );

  const handleFocusFollowersByCategory = useCallback(
    (
      category: FollowerCategory,
      mode: 'all' | 'selected' | 'idle' | 'inHut' | 'working' = 'all',
    ) => {
      engineRef.current?.focusFollowersByCategory(category, mode);
    },
    [],
  );

  const handleEjectFollowerByCategory = useCallback(
    (category: FollowerCategory) => {
      engineRef.current?.ejectFollowerByCategory(category);
    },
    [],
  );

  const handleToggleTeamAlliance = useCallback((team: RivalTeamId) => {
    engineRef.current?.toggleTeamAlliance(team);
  }, []);

  const handleFocusTeam = useCallback((team: 1 | RivalTeamId) => {
    engineRef.current?.focusTeam(team);
  }, []);

  const handleToggleGateOpen = useCallback((buildingId?: string) => {
    engineRef.current?.toggleGateOpen(buildingId);
  }, []);

  const handleDismantleHut = useCallback((hutId?: string) => {
    engineRef.current?.dismantleSelectedHut(hutId);
  }, []);

  const handleHoverCardPinChange = useCallback((pinned: boolean) => {
    engineRef.current?.setHoverCardPinned(pinned);
  }, []);

  const handleExportDat = useCallback(() => {
    engineRef.current?.exportLevelDat();
  }, []);

  const handleImportDatFile = useCallback((file: File) => {
    setLoadError(null);
    parseLevelFile(file)
      .then((parsed) => {
        saveFirstLevelOverride(parsed, parsed.entities);
        editorDraftRef.current = cloneLevelHeightmap(parsed);
        setSpectatorInfo(null);
        activeLaunchOptionsRef.current = undefined;
        setActiveLevel(parsed);
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Unable to parse level file.';
        setLoadError(msg);
      });
  }, []);

  const handleRestartWorld = useCallback(() => {
    const prevSession = activeMatchSessionRef.current;
    if (prevSession) {
      activeMatchSessionRef.current = {
        ...prevSession,
        startedAtMs: Date.now(),
        recorded: false,
        signedTokenPromise: lobbyProfile
          ? issueSignedMatchSession({
              hutId: prevSession.hutId,
              mapName: prevSession.mapName,
              mode: prevSession.mode,
              opponentSummary: prevSession.opponentSummary,
            })
          : null,
      };
    }
    engineRef.current?.restartWorld();
  }, [lobbyProfile]);

  // Level Editor handlers
  const handleEditorSetMode = useCallback((mode: EditorMode) => {
    editorRef.current?.setMode(mode);
  }, []);

  const handleEditorSetTool = useCallback((tool: TerraformTool) => {
    editorRef.current?.setTool(tool);
  }, []);

  const handleEditorSetPlaceItem = useCallback((item: EditorPlaceItem) => {
    editorRef.current?.setPlaceItem(item);
  }, []);

  const handleEditorSetBuildingModel = useCallback(
    (model: LevelBuildingModelId) => {
      editorRef.current?.setBuildingModel(model);
    },
    [],
  );

  const handleEditorSetBrushRadius = useCallback((radius: number) => {
    editorRef.current?.setBrushRadius(radius);
  }, []);

  const handleEditorSetBrushStrength = useCallback((strength: number) => {
    editorRef.current?.setBrushStrength(strength);
  }, []);

  const handleEditorSetFlattenPreset = useCallback((preset: FlattenPreset) => {
    editorRef.current?.setFlattenPreset(preset);
  }, []);

  const handleEditorClearEntities = useCallback(() => {
    editorRef.current?.clearPlacedEntities();
  }, []);

  const handleEditorCopyLand = useCallback(() => {
    editorRef.current?.copyLandSelection();
  }, []);

  const handleEditorDeleteLand = useCallback(() => {
    editorRef.current?.deleteLandSelection();
  }, []);

  const handleEditorSetPasteMode = useCallback((enabled: boolean) => {
    editorRef.current?.setPasteMode(enabled);
  }, []);

  const handleEditorRotateLand = useCallback(() => {
    editorRef.current?.rotateLandClipboard();
  }, []);

  const handleEditorFlipLand = useCallback(() => {
    editorRef.current?.flipLandClipboard();
  }, []);

  const handleEditorSetCopyIncludeObjects = useCallback((include: boolean) => {
    editorRef.current?.setCopyIncludeObjects(include);
  }, []);

  const handleEditorClearLandSelection = useCallback(() => {
    editorRef.current?.clearLandSelection();
  }, []);

  const handleEditorUndo = useCallback(() => {
    editorRef.current?.undo();
  }, []);

  const handleEditorRedo = useCallback(() => {
    editorRef.current?.redo();
  }, []);

  const handleEditorResetSixPlane = useCallback(() => {
    editorRef.current?.resetToSixPlane();
  }, []);

  const handleEditorResetBlankOcean = useCallback(() => {
    editorRef.current?.resetToBlankOcean();
  }, []);

  const handleEditorLoadDatFile = useCallback((file: File) => {
    setLoadError(null);
    editorRef.current?.loadLevelDatFile(file).catch((err: unknown) => {
      const msg =
        err instanceof Error ? err.message : 'Unable to parse level .dat file.';
      setLoadError(msg);
    });
  }, []);

  const handleEditorSaveAsFirstLevel = useCallback(() => {
    editorRef.current?.saveAsFirstLevel();
  }, []);

  const handleEditorSaveToCampaign = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const { level, hasLand } = editor.getPlayableLevelCopy();
    if (!hasLand) {
      showNotice('Raise some land above water before saving to Campaign Storage.');
      return;
    }

    const currentUser = auth.currentUser;
    const verifiedUid =
      currentUser && currentUser.emailVerified ? currentUser.uid : null;
    const stats = extractLevelStats(level);

    void (async () => {
      try {
        if (editingCampaignWorld) {
          level.filename = editingCampaignWorld.title;
          await saveLevelToVault(editingCampaignWorld.storageKey, level);
          const updated = await updateCampaignWorld(
            verifiedUid,
            editingCampaignWorld,
            {
              tribeCount: stats.tribeCount,
              treeCount: stats.treeCount,
              wildmenCount: stats.wildmenCount,
              hasCustomTerrain: true,
              notes: 'Saved from 3D Level Editor',
            },
          );
          if (screenRef.current === 'editor') {
            setEditingCampaignWorld(updated);
          }
          showNotice(
            `Saved map into Campaign World ${updated.worldNumber} (${updated.title}).`,
          );
          return;
        }

        const existing = await loadCampaignData(verifiedUid);
        const usedNums = new Set(existing.worlds.map((w) => w.worldNumber));
        let nextNum: number | null = null;
        for (let n = 1; n <= MAX_CAMPAIGN_WORLDS; n++) {
          if (!usedNums.has(n)) {
            nextNum = n;
            break;
          }
        }
        const emptySlot = existing.worlds.find((w) => !w.hasCustomTerrain);
        if (emptySlot) {
          level.filename = emptySlot.title;
          await saveLevelToVault(emptySlot.storageKey, level);
          const updated = await updateCampaignWorld(verifiedUid, emptySlot, {
            tribeCount: stats.tribeCount,
            treeCount: stats.treeCount,
            wildmenCount: stats.wildmenCount,
            hasCustomTerrain: true,
            notes: 'Saved from 3D Level Editor',
          });
          if (screenRef.current === 'editor') {
            setEditingCampaignWorld(updated);
          }
          showNotice(
            `Saved map into Campaign World ${updated.worldNumber} (${updated.title}).`,
          );
        } else if (nextNum !== null) {
          const title = `World ${nextNum}`;
          const created = await createCampaignWorld(verifiedUid, {
            worldNumber: nextNum,
            title,
            notes: 'Saved from 3D Level Editor',
            difficulty: 'Standard',
            tribeCount: stats.tribeCount,
            treeCount: stats.treeCount,
            wildmenCount: stats.wildmenCount,
            hasCustomTerrain: true,
            completed: false,
          });
          level.filename = created.title;
          await saveLevelToVault(created.storageKey, level);
          if (screenRef.current === 'editor') {
            setEditingCampaignWorld(created);
          }
          showNotice(`Saved new Campaign World ${created.worldNumber} to storage.`);
        } else {
          showNotice(
            `Campaign storage is full (${MAX_CAMPAIGN_WORLDS} worlds). Edit an existing world to replace it.`,
          );
        }
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to save level to Campaign storage.',
        );
      }
    })();
  }, [editingCampaignWorld, showNotice]);

  const handleEditorExportLevel = useCallback(() => {
    editorRef.current?.exportLevelFile();
  }, []);

  const handleEditorExportDat = useCallback(() => {
    editorRef.current?.exportLevelDat();
  }, []);

  const handleDismissError = useCallback(() => {
    setLoadError(null);
  }, []);

  const renderMatchMakerView = (embedded: boolean) => (
    <Suspense fallback={<ScreenLoadingFallback label="Loading MatchMaker..." />}>
      <MultiplayerLobby
        embedded={embedded}
        onLaunchGame={handleLaunchMultiplayerGame}
        onSpectatePlayer={handleSpectatePlayer}
        onLaunchSinglePlayer={handleLaunchSinglePlayerFromLobby}
        onLaunchShamansRift={handleLaunchShamansRiftFromLobby}
        onOpenLevelEditor={handleOpenLevelEditor}
        onOpenCommunitySite={handleOpenCommunitySite}
        onProfileSync={handleProfileSync}
        onLoadCustomDat={handleMenuLoadCustomDat}
        soundEnabled={soundEnabled}
        edgeScrollEnabled={edgeScrollEnabled}
        gridVisible={gridVisible}
        onToggleSound={handleToggleSound}
        onToggleEdgeScroll={handleToggleEdgeScroll}
        onToggleGrid={handleToggleGrid}
        customFirstLevelName={customFirstLevelName}
        onRestoreDefaultFirstLevel={handleRestoreDefaultFirstLevel}
        loadError={loadError}
        onDismissError={handleDismissError}
      />
    </Suspense>
  );

  if (screen === 'intro') {
    return (
      <ErrorBoundary onReset={handleOpenMainMenu}>
        <IntroVideoScreen onComplete={handleOpenMainMenu} />
      </ErrorBoundary>
    );
  }

  if (screen === 'main_menu') {
    return (
      <ErrorBoundary onReset={handleOpenMainMenu}>
        <GameMainMenu
          soundEnabled={soundEnabled}
          musicEnabled={musicEnabled}
          edgeScrollEnabled={edgeScrollEnabled}
          gridVisible={gridVisible}
          customFirstLevelName={customFirstLevelName}
          loadError={loadError}
          onOpenCampaign={handleLaunchSinglePlayerFromLobby}
          onOpenMatchMaker={handleGoToMatchMaker}
          onOpenCommunitySite={() => handleOpenCommunitySite('forum')}
          onOpenTutorial={() => handleOpenCommunitySite('tutorial')}
          onReplayIntro={handleReplayIntro}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onToggleEdgeScroll={handleToggleEdgeScroll}
          onToggleGrid={handleToggleGrid}
          onLoadCustomDat={handleMenuLoadCustomDat}
          onRestoreDefaultFirstLevel={handleRestoreDefaultFirstLevel}
          onDismissError={handleDismissError}
        />
      </ErrorBoundary>
    );
  }

  if (screen === 'shamans_rift') {
    return (
      <ErrorBoundary onReset={handleOpenMainMenu}>
        <Suspense
          fallback={<ScreenLoadingFallback label="Loading Shaman's Rift..." />}
        >
          <ShamansRiftView onExit={handleOpenMainMenu} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (screen === 'portal' || screen === 'lobby') {
    const resolvedTab: PortalTabId =
      screen === 'lobby' ? 'main' : portalInitialTab;
    return (
      <ErrorBoundary onReset={handleReturnToMainMenu}>
        <CommunityPortal
          profile={lobbyProfile}
          isCreator={lobbyIsCreator}
          initialTab={resolvedTab}
          activeTab={resolvedTab}
          onTabChange={(tab) => {
            setPortalInitialTab(tab);
            if (screen !== 'portal') {
              setScreen('portal');
            }
          }}
          renderMatchMaker={() => renderMatchMakerView(true)}
          onReturnToMatchMaker={handleGoToMatchMaker}
          onReturnToMainMenu={handleOpenMainMenu}
          onOpenCampaign={handleLaunchSinglePlayerFromLobby}
          onOpenLevelEditor={handleOpenLevelEditor}
          onProfileClanUpdated={(clanId, clanTag) => {
            setLobbyProfile((prev) =>
              prev ? { ...prev, clanId, clanTag } : prev,
            );
          }}
        />
      </ErrorBoundary>
    );
  }

  if (screen === 'campaign') {
    return (
      <ErrorBoundary onReset={handleReturnToMainMenu}>
        <Suspense fallback={<ScreenLoadingFallback label="Loading Campaigns..." />}>
          <CampaignHub
            returnLabel="Main Menu"
            onBack={handleOpenMainMenu}
            onPlayLevel={handlePlayCampaignLevel}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (screen === 'editor') {
    return (
      <ErrorBoundary onReset={handleReturnToMainMenu}>
        <main
          className="relative h-screen w-screen overflow-hidden bg-[#a6cde0]"
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            key="editor-canvas"
            ref={editorCanvasMountRef}
            className="h-full w-full bg-[#a6cde0]"
            aria-label="Bastion Ridge 3D level editor canvas"
          />

          <Suspense fallback={null}>
            <LevelEditorHud
            editorState={editorState}
            edgeScroll={edgeScroll}
            gridVisible={gridVisible}
            edgeScrollEnabled={edgeScrollEnabled}
            notice={notice}
            loadError={loadError}
            contextLost={contextLost}
            onSetMode={handleEditorSetMode}
            onSetTool={handleEditorSetTool}
            onSetPlaceItem={handleEditorSetPlaceItem}
            onSetBuildingModel={handleEditorSetBuildingModel}
            onSetBrushRadius={handleEditorSetBrushRadius}
            onSetBrushStrength={handleEditorSetBrushStrength}
            onSetFlattenPreset={handleEditorSetFlattenPreset}
            onClearEntities={handleEditorClearEntities}
            onCopyLand={handleEditorCopyLand}
            onDeleteLand={handleEditorDeleteLand}
            onSetPasteMode={handleEditorSetPasteMode}
            onRotateLand={handleEditorRotateLand}
            onFlipLand={handleEditorFlipLand}
            onSetCopyIncludeObjects={handleEditorSetCopyIncludeObjects}
            onClearLandSelection={handleEditorClearLandSelection}
            onUndo={handleEditorUndo}
            onRedo={handleEditorRedo}
            onToggleGrid={handleToggleGrid}
            onToggleEdgeScroll={handleToggleEdgeScroll}
            onResetSixPlane={handleEditorResetSixPlane}
            onResetBlankOcean={handleEditorResetBlankOcean}
            onLoadDatFile={handleEditorLoadDatFile}
            onSaveAsFirstLevel={handleEditorSaveAsFirstLevel}
            editingCampaignWorldLabel={
              editingCampaignWorld
                ? `World ${editingCampaignWorld.worldNumber}`
                : null
            }
            onSaveToCampaign={handleEditorSaveToCampaign}
            onExportLevel={handleEditorExportLevel}
            onExportDat={handleEditorExportDat}
            onPlayLevel={handlePlayFromEditor}
            onReturnToMainMenu={handleReturnToMainMenu}
            onDismissError={handleDismissError}
          />
          </Suspense>
        </main>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary onReset={handleReturnToMainMenu}>
      <main
        className="relative h-screen w-screen overflow-hidden bg-[#182233]"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Dedicated WebGL Mount Container */}
        <div
          key="game-canvas"
          ref={gameCanvasMountRef}
          className="h-full w-full bg-[#182233]"
          aria-label="Bastion Ridge 3D battlefield canvas"
        />

        {/* Semantic React HUD Overlay */}
        <Suspense fallback={null}>
          <GameHud
          tribe={tribe}
          general={general}
          minimap={minimap}
          hoveredHut={hoveredHut}
          hoveredWood={hoveredWood}
          selectedHut={selectedHut}
          monuments={monuments}
          onPrayAtMonument={(monumentId) =>
            engineRef.current?.prayAtMonument(monumentId)
          }
          onFocusMonument={(monumentId) =>
            engineRef.current?.focusMonument(monumentId)
          }
          placement={placement}
          selectionBox={selectionBox}
          notice={notice}
          loadError={loadError}
          edgeScroll={edgeScroll}
          gridVisible={gridVisible}
          edgeScrollEnabled={edgeScrollEnabled}
          soundEnabled={soundEnabled}
          musicEnabled={musicEnabled}
          contextLost={contextLost}
          onToggleGrid={handleToggleGrid}
          onToggleEdgeScroll={handleToggleEdgeScroll}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onFocusPrimary={handleFocusPrimary}
          onFocusWorld={handleFocusWorld}
          onSelectGeneral={handleSelectGeneral}
          onZoomToGeneral={handleZoomToGeneral}
          onSelectSpell={handleSelectSpell}
          onToggleSpellCharging={handleToggleSpellCharging}
          onTriggerSpellParry={() => engineRef.current?.triggerSpellParry()}
          armageddonSubmitResult={armageddonSubmitResult}
          onOpenArmageddonLeaderboard={() => setArmageddonLeaderboardOpen(true)}
          onToggleGuard={handleToggleGuard}
          onTriggerCallToArms={handleTriggerCallToArms}
          onToggleCirclePatrol={handleToggleCirclePatrol}
          onSetPlacementKind={handleSetPlacementKind}
          onRotatePlacement={handleRotatePlacement}
          onEjectFromHut={handleEjectFromHut}
          onSelectFollowersByCategory={handleSelectFollowersByCategory}
          onFocusFollowersByCategory={handleFocusFollowersByCategory}
          onEjectFollowerByCategory={handleEjectFollowerByCategory}
          onToggleTeamAlliance={handleToggleTeamAlliance}
          onFocusTeam={handleFocusTeam}
          onToggleGateOpen={handleToggleGateOpen}
          onDismantleHut={handleDismantleHut}
          onHoverCardPinChange={handleHoverCardPinChange}
          onExportDat={handleExportDat}
          onImportDatFile={handleImportDatFile}
          onRestartWorld={handleRestartWorld}
          onOpenLevelEditor={handleOpenLevelEditor}
          onReturnToMainMenu={handleReturnToMainMenu}
          onDismissError={handleDismissError}
          onNotify={showNotice}
          spectatorInfo={spectatorInfo}
          />

          {/* In-Game Chat Overlay: Hotkey M = EVERYONE : | Hotkey K = TEAM : */}
          <InGameChat
            hutId={activeChatHutId}
            profile={lobbyProfile}
            teamGroup={activeChatTeamGroup}
            isSpectator={Boolean(spectatorInfo)}
            onNotice={showNotice}
          />

          {/* Daily Armageddon Leaderboard Modal (accessible from Victory/HUD) */}
          {armageddonLeaderboardOpen && (
            <ArmageddonLeaderboardModal
              open={armageddonLeaderboardOpen}
              currentUid={lobbyProfile?.uid ?? null}
              onClose={() => setArmageddonLeaderboardOpen(false)}
            />
          )}
        </Suspense>
      </main>
    </ErrorBoundary>
  );
}
