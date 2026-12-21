import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronRight,
  CloudRain,
  Coins,
  Crown,
  Download,
  ExternalLink,
  Eye,
  Flag,
  Globe,
  Inbox,
  Map,
  MessageSquare,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Tv,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { LevelHeightmap, parseLevelFile } from '../game/levelData';
import { extractLevelStats } from '../services/campaignStorage';
import {
  canModerateMatchMaker,
  canReviewClanSubmissions,
  canReviewMapSubmissions,
  DEFAULT_SLOT_COLORS,
  hasStaffInboxAccess,
  HUT_MAP_PACKS,
  HutMapPack,
  LobbyPlayer,
  STAFF_ROLE_LABEL,
} from '../services/lobbyService';
import {
  buildStreamEmbedUrl,
  goLiveStream,
  LiveStreamRecord,
  stopLiveStream,
  STREAM_PLATFORM_META,
  StreamPlatform,
  subscribeLiveStreams,
} from '../services/streamService';
import {
  approveMapSubmission,
  deleteMapSubmission,
  downloadMapSubmissionFile,
  MapSubmissionRecord,
  parseSubmissionLevelHeightmap,
  rejectMapSubmission,
  submitMapForReview,
  subscribeMapSubmissionsForStaff,
  subscribeMyMapSubmissions,
  unpublishMapFromMatchmaker,
} from '../services/mapSubmissionService';
import { Level3DPreviewModal } from './Level3DPreviewModal';
import {
  approveClanSubmission,
  ClanMemberRecord,
  ClanRecord,
  computeClassicRating,
  computeRankedTopPercentiles,
  computeWinLossRatio,
  computeWinPct,
  createClan,
  createForumPost,
  createForumReply,
  createSiteNews,
  deleteClanSubmission,
  FORUM_CATEGORIES,
  ForumCategoryId,
  ForumPostRecord,
  ForumReplyRecord,
  joinClan,
  leaveClan,
  loadAllPlayerRankings,
  loadClanMembers,
  loadClans,
  loadForumPosts,
  loadForumReplies,
  loadSiteNews,
  NewsTagId,
  PlayerRankingEntry,
  rejectClanSubmission,
  setPlayerClanTagInLobby,
  SiteNewsRecord,
  subscribeClansForStaff,
  subscribeMyClanSubmissions,
} from '../services/communityService';
import { MiniMatchMakerChat } from './MiniMatchMakerChat';
import {
  computeLadderProgress,
  RANK_BAR_COLOR,
  RankIcon,
} from './RankIcon';

export type PortalTabId =
  | 'main'
  | 'news'
  | 'forum'
  | 'downloads'
  | 'links'
  | 'clans'
  | 'inbox';

interface CommunityPortalProps {
  profile: LobbyPlayer | null;
  isCreator: boolean;
  initialTab?: PortalTabId;
  onReturnToMatchMaker: () => void;
  onOpenCampaign: () => void;
  onOpenLevelEditor: () => void;
  onProfileClanUpdated?: (clanId: string | null, clanTag: string) => void;
}

const PORTAL_NAV: ReadonlyArray<{ id: PortalTabId; label: string }> = [
  { id: 'main', label: 'Main Page' },
  { id: 'news', label: 'Welcome' },
  { id: 'forum', label: 'Forum' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'links', label: 'Links' },
  { id: 'clans', label: 'Clans' },
];

const LANDING_FEATURES: ReadonlyArray<{
  icon: typeof Globe;
  title: string;
  body: string;
}> = [
  {
    icon: Globe,
    title: 'A World Reforged',
    body: 'Battles play out across a living spherical planet — rolling terrain, GPU-driven weather, and a shaman’s-eye view of the realm below.',
  },
  {
    icon: Users,
    title: 'The MatchMaker Village',
    body: 'A persistent 3D village hub where every hut is a lobby. Create or join games for up to 8 players, set alliances or free-for-all, rotate spawns, and pick your mods.',
  },
  {
    icon: Crown,
    title: 'Twelve Legendary Generals',
    body: 'Black Wizard, Crimson Shaman, Sunlight Wizard, Green Wizard, Solar Warlord, Jade Oracle, Iron Dreadlord, Jotunn God of Ice & Snow, Arcane Sage, Thor God of Thunder, Azure General, and Void Sovereign — each in crisp HD2X on the field.',
  },
  {
    icon: Wand2,
    title: 'The Full Spellbook',
    body: 'All 12 classic spells — Convert, Blast, Ghost Army, Swarm, Landbridge, Lightning, Tornado, Flatten, Earthquake, Erode, Firestorm, and Volcano — with a rebindable hotkey editor and Guard Tower range bonuses.',
  },
  {
    icon: Coins,
    title: 'Authentic Populous Economy',
    body: 'Grow tribes to the 199 population cap for maximum mana, train Knights, Warriors, and Firewarriors, and queue up to 6 gather-and-drop orders per Knight.',
  },
  {
    icon: Shield,
    title: 'Tribes, Alliances & Ranked Ladder',
    body: 'Eight tribe colors, FFA or four alliance groups, and an old-school win/loss ratio ladder that records every ranked match.',
  },
  {
    icon: Trophy,
    title: 'Clans & Clan Wars',
    body: 'Forge a clan, wear your [TAG] in the MatchMaker, and unlock Ranked Clan Games when two or more tagged players share a hut.',
  },
  {
    icon: Bot,
    title: 'Singleplayer Campaign',
    body: 'Face AI tribes across custom campaign worlds in Standard, Hard, or Master difficulty — with a peaceful 3-minute opening and fair expansion up to the pop cap.',
  },
  {
    icon: Map,
    title: 'Level Editor & Custom Maps',
    body: 'Build worlds in the Level Editor, export .json/.dat files, and submit them for staff review — approved maps go live in the MatchMaker Level dropdown.',
  },
  {
    icon: CloudRain,
    title: 'Living Atmosphere',
    body: 'Dynamic spherical weather, tribal totem iconography, and a fully orchestrated soundtrack that shuffles across every map you play.',
  },
];

const LANDING_MODES: ReadonlyArray<{
  icon: typeof Swords;
  title: string;
  body: string;
}> = [
  {
    icon: Swords,
    title: 'Multiplayer Huts',
    body: 'Gather your warband in a village hut and launch ranked or casual matches on Pressured Point or any community map.',
  },
  {
    icon: Bot,
    title: 'AI Skirmish & Training',
    body: 'Practice spell timings and build orders against AI generals that expand, raid, and defend like real opponents.',
  },
  {
    icon: Sparkles,
    title: 'Community Creations',
    body: 'Download approved custom maps, watch live streams embedded in the portal, and discuss tactics in the Forum.',
  },
];

function formatDate(ts: { toDate: () => Date } | null): string {
  if (!ts) return 'Official';
  try {
    return ts.toDate().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export function CommunityPortal({
  profile,
  isCreator,
  initialTab = 'main',
  onReturnToMatchMaker,
  onOpenCampaign,
  onOpenLevelEditor,
  onProfileClanUpdated,
}: CommunityPortalProps) {
  const [activeTab, setActiveTab] = useState<PortalTabId>(initialTab);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live Firestore datasets
  const [rankings, setRankings] = useState<PlayerRankingEntry[]>([]);
  const [clans, setClans] = useState<ClanRecord[]>([]);
  const [news, setNews] = useState<SiteNewsRecord[]>([]);
  const [forumPosts, setForumPosts] = useState<ForumPostRecord[]>([]);

  // News composer (Creator only)
  const [newsComposerOpen, setNewsComposerOpen] = useState(false);
  const [newsTag, setNewsTag] = useState<NewsTagId>('Announcement');
  const [newsTitle, setNewsTitle] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsBody, setNewsBody] = useState('');

  // Forum state
  const [forumCategoryFilter, setForumCategoryFilter] = useState<
    ForumCategoryId | 'All'
  >('All');
  const [topicComposerOpen, setTopicComposerOpen] = useState(false);
  const [topicCategory, setTopicCategory] = useState<ForumCategoryId>('General');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicBody, setTopicBody] = useState('');
  const [selectedPost, setSelectedPost] = useState<ForumPostRecord | null>(null);
  const [postReplies, setPostReplies] = useState<ForumReplyRecord[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');

  // Clans state
  const clanNameInputRef = useRef<HTMLInputElement | null>(null);
  const [clanNameDraft, setClanNameDraft] = useState('');
  const [clanTagDraft, setClanTagDraft] = useState('');
  const [clanDescDraft, setClanDescDraft] = useState('');
  const [selectedClanId, setSelectedClanId] = useState<string | null>(null);
  const [selectedClanMembers, setSelectedClanMembers] = useState<
    ClanMemberRecord[]
  >([]);
  const [loadingClanMembers, setLoadingClanMembers] = useState(false);

  // Links tab map submission state
  const [mapSubmitKind, setMapSubmitKind] = useState<
    'multiplayer' | 'campaign' | null
  >(null);
  const [submitMapTitle, setSubmitMapTitle] = useState('');
  const [submitMapTribes, setSubmitMapTribes] = useState<number>(8);
  const [submitMapDifficulty, setSubmitMapDifficulty] = useState<
    'Standard' | 'Hard' | 'Master'
  >('Standard');
  const [submitMapNotes, setSubmitMapNotes] = useState('');
  const [submitMapFileSummary, setSubmitMapFileSummary] = useState<
    string | null
  >(null);
  const [submitMapFileName, setSubmitMapFileName] = useState<string | null>(
    null,
  );
  const [submitMapParsedLevel, setSubmitMapParsedLevel] =
    useState<LevelHeightmap | null>(null);
  const [submitMapStats, setSubmitMapStats] = useState<{
    tribeCount: number;
    treeCount: number;
    wildmenCount: number;
  } | null>(null);

  // Staff Inbox + My Submissions state
  const isMapStaff = canReviewMapSubmissions(profile, isCreator);
  const isClanStaff = canReviewClanSubmissions(profile, isCreator);
  const hasInboxAccess = hasStaffInboxAccess(profile, isCreator);
  const canModerateStreams = canModerateMatchMaker(profile, isCreator);

  // Live Streams showcase state
  const [liveStreams, setLiveStreams] = useState<LiveStreamRecord[]>([]);
  const [selectedStreamerUid, setSelectedStreamerUid] = useState<string | null>(
    null,
  );
  const [streamComposerOpen, setStreamComposerOpen] = useState(false);
  const [streamPlatform, setStreamPlatform] =
    useState<StreamPlatform>('twitch');
  const [streamUrlDraft, setStreamUrlDraft] = useState('');
  const [streamTitleDraft, setStreamTitleDraft] = useState('');

  useEffect(() => {
    return subscribeLiveStreams((list) => setLiveStreams(list));
  }, []);

  const myLiveStream = useMemo(
    () =>
      profile
        ? (liveStreams.find((s) => s.uid === profile.uid) ?? null)
        : null,
    [liveStreams, profile],
  );

  const featuredStream = useMemo(() => {
    if (liveStreams.length === 0) return null;
    if (selectedStreamerUid) {
      const match = liveStreams.find((s) => s.uid === selectedStreamerUid);
      if (match) return match;
    }
    return liveStreams[0];
  }, [liveStreams, selectedStreamerUid]);
  const [inboxSection, setInboxSection] = useState<'maps' | 'clans'>(
    isMapStaff ? 'maps' : 'clans',
  );
  const [staffSubmissions, setStaffSubmissions] = useState<
    MapSubmissionRecord[]
  >([]);
  const [staffClans, setStaffClans] = useState<ClanRecord[]>([]);
  const [mySubmissions, setMySubmissions] = useState<MapSubmissionRecord[]>([]);
  const [myClanSubmissions, setMyClanSubmissions] = useState<ClanRecord[]>([]);
  const [inboxFilter, setInboxFilter] = useState<
    'pending' | 'live' | 'approved' | 'rejected' | 'all'
  >('pending');
  const [clanInboxFilter, setClanInboxFilter] = useState<
    'pending' | 'approved' | 'rejected' | 'all'
  >('pending');
  const [publishPackById, setPublishPackById] = useState<
    Record<string, HutMapPack>
  >({});
  const [reviewNoteById, setReviewNoteById] = useState<Record<string, string>>(
    {},
  );
  const [clanReviewNoteById, setClanReviewNoteById] = useState<
    Record<string, string>
  >({});
  const [previewSubmission, setPreviewSubmission] =
    useState<MapSubmissionRecord | null>(null);

  useEffect(() => {
    if (!isMapStaff && isClanStaff && inboxSection === 'maps') {
      setInboxSection('clans');
    } else if (isMapStaff && !isClanStaff && inboxSection === 'clans') {
      setInboxSection('maps');
    }
  }, [isMapStaff, isClanStaff, inboxSection]);

  useEffect(() => {
    if (!isMapStaff) {
      setStaffSubmissions([]);
      return;
    }
    return subscribeMapSubmissionsForStaff(
      (list) => setStaffSubmissions(list),
      (err) => setErrorMessage(err.message),
    );
  }, [isMapStaff]);

  useEffect(() => {
    if (!isClanStaff) {
      setStaffClans([]);
      return;
    }
    return subscribeClansForStaff(
      (list) => setStaffClans(list),
      (err) => setErrorMessage(err.message),
    );
  }, [isClanStaff]);

  useEffect(() => {
    if (!profile?.uid) {
      setMySubmissions([]);
      setMyClanSubmissions([]);
      return;
    }
    const unsubMaps = subscribeMyMapSubmissions(profile.uid, (list) =>
      setMySubmissions(list),
    );
    const unsubClans = subscribeMyClanSubmissions(profile.uid, (list) =>
      setMyClanSubmissions(list),
    );
    return () => {
      unsubMaps();
      unsubClans();
    };
  }, [profile?.uid]);

  const pendingMapInboxCount = useMemo(
    () =>
      isMapStaff
        ? staffSubmissions.filter((s) => s.status === 'pending').length
        : 0,
    [isMapStaff, staffSubmissions],
  );

  const pendingClanInboxCount = useMemo(
    () =>
      isClanStaff
        ? staffClans.filter((c) => c.approvalStatus === 'pending').length
        : 0,
    [isClanStaff, staffClans],
  );

  const pendingInboxCount = pendingMapInboxCount + pendingClanInboxCount;

  const filteredClanInbox = useMemo(() => {
    switch (clanInboxFilter) {
      case 'pending':
        return staffClans.filter((c) => c.approvalStatus === 'pending');
      case 'approved':
        return staffClans.filter((c) => c.approvalStatus === 'approved');
      case 'rejected':
        return staffClans.filter((c) => c.approvalStatus === 'rejected');
      default:
        return staffClans;
    }
  }, [staffClans, clanInboxFilter]);

  const filteredInboxSubmissions = useMemo(() => {
    switch (inboxFilter) {
      case 'pending':
        return staffSubmissions.filter((s) => s.status === 'pending');
      case 'live':
        return staffSubmissions.filter((s) => s.publishedToMatchmaker);
      case 'approved':
        return staffSubmissions.filter((s) => s.status === 'approved');
      case 'rejected':
        return staffSubmissions.filter((s) => s.status === 'rejected');
      default:
        return staffSubmissions;
    }
  }, [staffSubmissions, inboxFilter]);

  const loadAllPortalData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [rankList, clanList, newsList, postList] = await Promise.all([
        loadAllPlayerRankings(),
        loadClans(),
        loadSiteNews(),
        loadForumPosts(),
      ]);
      setRankings(rankList);
      setClans(clanList);
      setNews(newsList);
      setForumPosts(postList);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to load Reincarnated The Ending portal data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllPortalData();
  }, [loadAllPortalData]);

  const myClan = useMemo(
    () =>
      profile?.clanId
        ? clans.find((c) => c.id === profile.clanId) ?? null
        : null,
    [clans, profile?.clanId],
  );

  const filteredForumPosts = useMemo(
    () =>
      forumCategoryFilter === 'All'
        ? forumPosts
        : forumPosts.filter((p) => p.category === forumCategoryFilter),
    [forumCategoryFilter, forumPosts],
  );

  const handleOpenPost = async (post: ForumPostRecord) => {
    setSelectedPost(post);
    setLoadingReplies(true);
    setReplyDraft('');
    try {
      const replies = await loadForumReplies(post.id);
      setPostReplies(replies);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load replies.',
      );
    } finally {
      setLoadingReplies(false);
    }
  };

  const handleCreateTopic = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) {
      setErrorMessage('Sign in via MatchMaker to post on the Forum.');
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      const created = await createForumPost({
        profile,
        category: topicCategory,
        title: topicTitle,
        body: topicBody,
      });
      setForumPosts((prev) => [created, ...prev]);
      setTopicTitle('');
      setTopicBody('');
      setTopicComposerOpen(false);
      setStatusMessage('Forum topic published.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to publish topic.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePostReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !selectedPost) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const reply = await createForumReply({
        postId: selectedPost.id,
        profile,
        body: replyDraft,
      });
      setPostReplies((prev) => [...prev, reply]);
      setForumPosts((prev) =>
        prev.map((p) =>
          p.id === selectedPost.id ? { ...p, replyCount: p.replyCount + 1 } : p,
        ),
      );
      setSelectedPost((prev) =>
        prev ? { ...prev, replyCount: prev.replyCount + 1 } : null,
      );
      setReplyDraft('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send reply.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePublishNews = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !isCreator) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const created = await createSiteNews({
        profile,
        tag: newsTag,
        title: newsTitle,
        summary: newsSummary,
        body: newsBody,
      });
      setNews((prev) => [created, ...prev]);
      setNewsTitle('');
      setNewsSummary('');
      setNewsBody('');
      setNewsComposerOpen(false);
      setStatusMessage('Official news article posted.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to publish news.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateClan = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) {
      setErrorMessage('Sign in via MatchMaker to submit a Clan.');
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const created = await createClan({
        profile,
        name: clanNameDraft,
        tag: clanTagDraft,
        description: clanDescDraft,
      });
      setClanNameDraft('');
      setClanTagDraft('');
      setClanDescDraft('');
      setStatusMessage(
        `Clan "${created.name}" [${created.tag}] submitted to the Admin, Tribal Admin, and Creator Inbox for approval! Your [${created.tag}] tag will unlock for MatchMaker once accepted.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to submit clan.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApproveClan = async (clan: ClanRecord) => {
    if (!profile || !isClanStaff) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await approveClanSubmission({
        clan,
        reviewer: profile,
        reviewNote: clanReviewNoteById[clan.id] ?? '',
      });
      if (clan.leaderUid === profile.uid) {
        onProfileClanUpdated?.(clan.id, clan.tag);
      }
      setStatusMessage(
        `Accepted Clan [${clan.tag}] ${clan.name}! Members can now log into MatchMaker wearing [${clan.tag}].`,
      );
      await loadAllPortalData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to accept clan.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRejectClan = async (clan: ClanRecord) => {
    if (!profile || !isClanStaff) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await rejectClanSubmission({
        clan,
        reviewer: profile,
        reviewNote: clanReviewNoteById[clan.id] ?? '',
      });
      setStatusMessage(`Denied Clan [${clan.tag}] ${clan.name}.`);
      await loadAllPortalData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to deny clan.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClanSubmission = async (clan: ClanRecord) => {
    if (!profile) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deleteClanSubmission(clan.id);
      setStatusMessage(`Removed Clan request [${clan.tag}] ${clan.name}.`);
      await loadAllPortalData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to delete clan request.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinClan = async (clan: ClanRecord) => {
    if (!profile) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await joinClan(profile, clan);
      onProfileClanUpdated?.(clan.id, clan.tag);
      setStatusMessage(
        `Joined ${clan.name} — wearing [${clan.tag}] tag in MatchMaker.`,
      );
      await loadAllPortalData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to join clan.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveClan = async (clan: ClanRecord) => {
    if (!profile) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await leaveClan(profile, clan.id);
      onProfileClanUpdated?.(null, '');
      setStatusMessage(`Left ${clan.name} and removed clan tag.`);
      await loadAllPortalData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to leave clan.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleWearTag = async () => {
    if (!profile || !myClan) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const nextTag = profile.clanTag ? '' : myClan.tag;
      await setPlayerClanTagInLobby(profile, myClan.id, nextTag);
      onProfileClanUpdated?.(myClan.id, nextTag);
      setStatusMessage(
        nextTag
          ? `Now wearing [${nextTag}] in MatchMaker.`
          : 'Clan tag hidden in MatchMaker (still a clan member).',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to toggle clan tag.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInspectClan = async (clanId: string) => {
    if (selectedClanId === clanId) {
      setSelectedClanId(null);
      setSelectedClanMembers([]);
      return;
    }
    setSelectedClanId(clanId);
    setLoadingClanMembers(true);
    try {
      const members = await loadClanMembers(clanId);
      setSelectedClanMembers(members);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load clan roster.',
      );
    } finally {
      setLoadingClanMembers(false);
    }
  };

  const handleOpenMapSubmission = (kind: 'multiplayer' | 'campaign') => {
    setErrorMessage(null);
    setStatusMessage(null);
    setMapSubmitKind((prev) => (prev === kind ? null : kind));
    setSubmitMapTitle('');
    setSubmitMapNotes('');
    setSubmitMapFileSummary(null);
    setSubmitMapFileName(null);
    setSubmitMapParsedLevel(null);
    setSubmitMapStats(null);
  };

  const handleSelectSubmissionFile = async (file: File | null) => {
    if (!file) {
      setSubmitMapFileName(null);
      setSubmitMapFileSummary(null);
      setSubmitMapParsedLevel(null);
      setSubmitMapStats(null);
      return;
    }
    setErrorMessage(null);
    try {
      const parsed = await parseLevelFile(file);
      const stats = extractLevelStats(parsed);
      setSubmitMapParsedLevel(parsed);
      setSubmitMapStats(stats);
      setSubmitMapFileName(file.name);
      setSubmitMapFileSummary(
        `${file.name} · ${stats.tribeCount} spawns · ${stats.treeCount} trees · ${stats.wildmenCount} wildmen`,
      );
      if (!submitMapTitle.trim()) {
        setSubmitMapTitle(file.name.replace(/\.(json|dat)$/i, '').slice(0, 48));
      }
      if (stats.tribeCount >= 2 && stats.tribeCount <= 8) {
        setSubmitMapTribes(stats.tribeCount);
      }
    } catch (err) {
      setSubmitMapFileName(null);
      setSubmitMapFileSummary(null);
      setSubmitMapParsedLevel(null);
      setSubmitMapStats(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to parse map file. Please choose a valid .json or .dat level.',
      );
    }
  };

  const handleSubmitMapForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !mapSubmitKind) return;
    if (!submitMapParsedLevel || !submitMapFileName) {
      setErrorMessage(
        'Please attach a valid .json or .dat map file before submitting.',
      );
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const kindLabel =
        mapSubmitKind === 'multiplayer'
          ? 'Multiplayer'
          : 'Singleplayer Campaign';
      await submitMapForReview({
        profile,
        mode: mapSubmitKind,
        title: submitMapTitle.trim(),
        difficulty: submitMapDifficulty,
        tribeCount:
          mapSubmitKind === 'multiplayer'
            ? submitMapTribes
            : (submitMapStats?.tribeCount ?? 4),
        treeCount: submitMapStats?.treeCount ?? 0,
        wildmenCount: submitMapStats?.wildmenCount ?? 0,
        fileName: submitMapFileName,
        notes: submitMapNotes.trim(),
        level: submitMapParsedLevel,
      });
      setMapSubmitKind(null);
      setSubmitMapTitle('');
      setSubmitMapNotes('');
      setSubmitMapFileName(null);
      setSubmitMapFileSummary(null);
      setSubmitMapParsedLevel(null);
      setSubmitMapStats(null);
      setStatusMessage(
        `${kindLabel} map sent to the Admin, Map Pack Admin, and Creator Inbox for review!`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to submit map.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApproveSubmission = async (
    sub: MapSubmissionRecord,
    publishToMatchmaker: boolean,
  ) => {
    if (!profile || !isMapStaff) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const chosenPack = publishPackById[sub.id] ?? sub.mapPack;
      await approveMapSubmission({
        submissionId: sub.id,
        reviewer: profile,
        publishToMatchmaker,
        mapPack: chosenPack,
        reviewNote: reviewNoteById[sub.id] ?? '',
      });
      setStatusMessage(
        publishToMatchmaker
          ? `"${sub.title}" accepted and published to MatchMaker (${chosenPack})!`
          : `"${sub.title}" accepted.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to approve submission.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnpublishSubmission = async (sub: MapSubmissionRecord) => {
    if (!profile || !isMapStaff) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await unpublishMapFromMatchmaker(sub.id, profile);
      setStatusMessage(`Removed "${sub.title}" from MatchMaker.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to unpublish map.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRejectSubmission = async (sub: MapSubmissionRecord) => {
    if (!profile || !isMapStaff) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await rejectMapSubmission(
        sub.id,
        profile,
        reviewNoteById[sub.id] ?? '',
      );
      setStatusMessage(`Rejected "${sub.title}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to reject submission.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStartOrUpdateStream = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) {
      setErrorMessage('Sign in via MatchMaker to share a live stream.');
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const saved = await goLiveStream({
        profile,
        rawUrl: streamUrlDraft,
        title: streamTitleDraft,
        fallbackPlatform: streamPlatform,
      });
      setSelectedStreamerUid(saved.uid);
      setStreamComposerOpen(false);
      setStatusMessage(
        `Your ${STREAM_PLATFORM_META[saved.platform].label} stream is now featured live!`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to start live stream.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStopStream = async (targetUid: string, targetName: string) => {
    if (!profile) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await stopLiveStream(targetUid);
      if (selectedStreamerUid === targetUid) {
        setSelectedStreamerUid(null);
      }
      setStatusMessage(
        targetUid === profile.uid
          ? 'Ended your live stream listing.'
          : `Removed ${targetName}'s live stream.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to end live stream.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSubmission = async (sub: MapSubmissionRecord) => {
    if (!profile) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deleteMapSubmission(sub.id);
      setStatusMessage(`Deleted submission "${sub.title}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to delete submission.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#080d14] bg-cover bg-center text-[#e6edf5] select-text"
      style={{
        backgroundImage:
          "linear-gradient(rgba(5, 10, 18, 0.72), rgba(5, 10, 18, 0.8)), url('/assets/reincarnated-bg.jpg')",
      }}
    >
      {/* Crisp 3-Zone Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#d6ae55]/25 bg-[#0b1320]/82 px-5 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#f6c959]/60 bg-[#1a150a] text-[#f6c959]">
            <Swords className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-bold tracking-[0.06em] uppercase text-[#f6d98a]">
              Populous: Reincarnated The Ending
            </h1>
            <p className="truncate text-[11px] text-[#8ba0b8]">
              Official Rankings · Clans · Community Portal
            </p>
          </div>
        </div>

        <nav aria-label="Portal Navigation" className="flex items-center gap-1 overflow-x-auto">
          {PORTAL_NAV.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSelectedPost(null);
                  setErrorMessage(null);
                }}
                className={`cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all ${
                  active
                    ? 'bg-[#f6c959]/15 text-[#ffe8ad] shadow-[inset_0_0_0_1px_rgba(246,201,89,0.35),0_0_14px_rgba(246,201,89,0.18)]'
                    : 'text-[#a1a1aa] hover:bg-white/[0.06] hover:text-[#e6edf5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {hasInboxAccess && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('inbox');
                if (pendingClanInboxCount > 0 && pendingMapInboxCount === 0 && isClanStaff) {
                  setInboxSection('clans');
                } else if (pendingMapInboxCount > 0 && isMapStaff) {
                  setInboxSection('maps');
                }
                setSelectedPost(null);
                setErrorMessage(null);
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'inbox'
                  ? 'bg-[#f6c959]/15 text-[#ffe8ad] shadow-[inset_0_0_0_1px_rgba(246,201,89,0.35),0_0_14px_rgba(246,201,89,0.18)]'
                  : 'text-[#a1a1aa] hover:bg-white/[0.06] hover:text-[#e6edf5]'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Inbox</span>
              {pendingInboxCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#f6c959] px-1 font-mono text-[10px] font-extrabold text-[#11161f]">
                  {pendingInboxCount}
                </span>
              )}
            </button>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAllPortalData()}
            disabled={loading}
            title="Refresh portal data"
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-[#a1a1aa] hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={onReturnToMatchMaker}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f6c959]/70 bg-[#f6c959]/15 px-3 py-1.5 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to MatchMaker</span>
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Floating Status / Error Toasts */}
          {errorMessage && (
            <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-red-400/25 border-l-4 border-l-red-400/70 bg-[#1a0f14]/90 py-2.5 pl-4 pr-3 text-xs text-red-100 shadow-2xl backdrop-blur-md">
              <span className="flex-1">{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="cursor-pointer rounded-full p-1 text-red-300/80 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {statusMessage && (
            <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-400/25 border-l-4 border-l-emerald-400/70 bg-[#0d1a14]/90 py-2.5 pl-4 pr-3 text-xs text-emerald-100 shadow-2xl backdrop-blur-md">
              <span className="flex-1">{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="cursor-pointer rounded-full p-1 text-emerald-300/80 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Dismiss message"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* ======================= MAIN PAGE ======================= */}
          {activeTab === 'main' && (
            <div className="space-y-6">
              {/* BIG FEATURED LIVE STREAMS STAGE (Twitch / YouTube Live / Kick) */}
              <section
                aria-label="Live Streams"
                className="overflow-hidden rounded-md border border-[#d6ae55]/40 bg-[#0b1320]/84 shadow-xl backdrop-blur-[3px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d1726]/85 px-5 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      {liveStreams.length > 0 && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                          liveStreams.length > 0
                            ? 'bg-rose-500'
                            : 'bg-[#5c728a]'
                        }`}
                      />
                    </span>
                    <Tv className="h-4 w-4 shrink-0 text-[#f6c959]" />
                    <h2 className="font-display text-base font-bold tracking-wide text-[#f7f9fc]">
                      Live Streams
                    </h2>
                    <span className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#c3d2e4]">
                      {liveStreams.length}{' '}
                      {liveStreams.length === 1 ? 'live' : 'live'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {profile && myLiveStream && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleStopStream(
                            myLiveStream.uid,
                            myLiveStream.displayName,
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>End My Stream</span>
                      </button>
                    )}
                    {profile && (
                      <button
                        type="button"
                        onClick={() => {
                          if (myLiveStream && !streamComposerOpen) {
                            setStreamPlatform(myLiveStream.platform);
                            setStreamUrlDraft(myLiveStream.streamUrl);
                            setStreamTitleDraft(myLiveStream.title);
                          }
                          setStreamComposerOpen((v) => !v);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-3 py-1.5 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
                      >
                        <Radio className="h-3.5 w-3.5 text-rose-400" />
                        <span>
                          {myLiveStream ? 'Edit My Stream' : 'Go Live / Share Stream'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {streamComposerOpen && profile && (
                  <form
                    onSubmit={handleStartOrUpdateStream}
                    className="space-y-3 border-b border-white/10 bg-[#08101c]/95 px-5 py-4"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-semibold text-[#a1a1aa]">
                        Platform:
                      </span>
                      {(['twitch', 'youtube', 'kick'] as const).map((plat) => (
                        <button
                          key={plat}
                          type="button"
                          onClick={() => setStreamPlatform(plat)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            streamPlatform === plat
                              ? STREAM_PLATFORM_META[plat].badgeClass
                              : 'border-white/15 bg-white/[0.06] text-[#a1a1aa] hover:text-white'
                          }`}
                        >
                          {STREAM_PLATFORM_META[plat].label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                          Stream Link or Channel Name
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={200}
                          value={streamUrlDraft}
                          onChange={(e) => setStreamUrlDraft(e.target.value)}
                          placeholder={
                            STREAM_PLATFORM_META[streamPlatform].placeholder
                          }
                          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                          Stream Title
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={streamTitleDraft}
                          onChange={(e) => setStreamTitleDraft(e.target.value)}
                          placeholder="8p Pressured Point Ranked — Come Join MatchMaker!"
                          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setStreamComposerOpen(false)}
                        className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#a1a1aa]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="cursor-pointer rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/20 px-4 py-1.5 text-xs font-semibold text-[#ffe8ad] disabled:opacity-50"
                      >
                        {busy
                          ? 'Going Live...'
                          : myLiveStream
                            ? 'Update Live Stream'
                            : 'Show My Stream'}
                      </button>
                    </div>
                  </form>
                )}

                {featuredStream ? (
                  <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-3">
                    {/* Big 16:9 Featured Live Stream Player */}
                    <div className="lg:col-span-2 flex flex-col gap-3">
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#d6ae55]/35 bg-[#050a12] shadow-2xl">
                        {(() => {
                          const embedUrl = buildStreamEmbedUrl(featuredStream);
                          if (!embedUrl) {
                            return (
                              <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                                <Tv className="h-10 w-10 text-[#f6c959]" />
                                <div className="text-sm font-bold text-[#eef4fa]">
                                  {featuredStream.displayName} is live on{' '}
                                  {
                                    STREAM_PLATFORM_META[
                                      featuredStream.platform
                                    ].label
                                  }
                                </div>
                                {featuredStream.streamUrl && (
                                  <a
                                    href={featuredStream.streamUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-4 py-2 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>Watch Live Stream</span>
                                  </a>
                                )}
                              </div>
                            );
                          }
                          return (
                            <iframe
                              key={`${featuredStream.uid}-${embedUrl}`}
                              src={embedUrl}
                              title={`${featuredStream.displayName} — ${featuredStream.title}`}
                              allow="autoplay; fullscreen; picture-in-picture"
                              referrerPolicy="strict-origin-when-cross-origin"
                              allowFullScreen
                              className="h-full w-full border-0"
                            />
                          );
                        })()}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#08101c]/80 px-4 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <RankIcon iconId={featuredStream.iconId} size={24} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-bold text-[#f7f9fc]">
                                {featuredStream.title}
                              </span>
                              <span
                                className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  STREAM_PLATFORM_META[featuredStream.platform]
                                    .badgeClass
                                }`}
                              >
                                {
                                  STREAM_PLATFORM_META[featuredStream.platform]
                                    .label
                                }
                              </span>
                            </div>
                            <div className="text-[11px] text-[#a1a1aa]">
                              Streaming by{' '}
                              <span className="font-semibold text-[#ffe8ad]">
                                {featuredStream.clanTag
                                  ? `[${featuredStream.clanTag}] `
                                  : ''}
                                {featuredStream.displayName}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {featuredStream.streamUrl && (
                            <a
                              href={featuredStream.streamUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#dce8f5] hover:border-[#f6c959]/70"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>
                                Open on{' '}
                                {
                                  STREAM_PLATFORM_META[featuredStream.platform]
                                    .label
                                }
                              </span>
                            </a>
                          )}
                          {(profile?.uid === featuredStream.uid ||
                            canModerateStreams) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleStopStream(
                                  featuredStream.uid,
                                  featuredStream.displayName,
                                )
                              }
                              title="Remove live stream"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-950/40 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Live Streamers Switcher List */}
                    <div className="flex flex-col rounded-lg border border-white/10 bg-[#08101c]/75">
                      <div className="border-b border-white/10 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#d9b25a]">
                        Live Now ({liveStreams.length})
                      </div>
                      <div className="max-h-[340px] flex-1 divide-y divide-white/5 overflow-y-auto">
                        {liveStreams.map((stream) => {
                          const isSelected = featuredStream.uid === stream.uid;
                          return (
                            <button
                              key={stream.uid}
                              type="button"
                              onClick={() => setSelectedStreamerUid(stream.uid)}
                              className={`flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-3 text-left transition-colors ${
                                isSelected
                                  ? 'bg-[#1a273b]/90'
                                  : 'hover:bg-white/[0.04]'
                              }`}
                            >
                              <RankIcon
                                iconId={stream.iconId}
                                size={20}
                                className="mt-0.5"
                              />
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-xs font-bold text-[#eef4fa]">
                                    {stream.clanTag
                                      ? `[${stream.clanTag}] `
                                      : ''}
                                    {stream.displayName}
                                  </span>
                                  <span className="shrink-0 rounded bg-rose-600/90 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-white">
                                    LIVE
                                  </span>
                                </div>
                                <div className="truncate text-[11px] text-[#a1a1aa]">
                                  {stream.title}
                                </div>
                                <div className="text-[10px] text-[#8ba0b8]">
                                  {STREAM_PLATFORM_META[stream.platform].label} ·{' '}
                                  {stream.channelHandle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d6ae55]/45 bg-[#1a150a]/80 text-[#f6c959]">
                      <Tv className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-[#f7f9fc]">
                        MatchMaker Live Stream Showcase
                      </h3>
                      <p className="max-w-md text-xs text-[#a1a1aa]">
                        No commanders are streaming right now. Streaming a
                        MatchMaker game on Twitch, YouTube Live, or Kick? Share
                        your channel here so everyone can watch live!
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {(['twitch', 'youtube', 'kick'] as const).map((plat) => (
                        <span
                          key={plat}
                          className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${STREAM_PLATFORM_META[plat].badgeClass}`}
                        >
                          {STREAM_PLATFORM_META[plat].label}
                        </span>
                      ))}
                    </div>
                    {profile && (
                      <button
                        type="button"
                        onClick={() => setStreamComposerOpen(true)}
                        className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-4 py-2 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
                      >
                        <Radio className="h-3.5 w-3.5 text-rose-400" />
                        <span>Share Your Live Stream</span>
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Live MatchMaker Chat directly below the Stream Showcase */}
              <MiniMatchMakerChat
                profile={profile}
                isCreator={isCreator}
                variant="embedded"
              />

              {/* Main 2-Column Layout (Moved Below Streams): Rankings Table + Top Clans / Latest News */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Left 2 Columns: Stored Old-School W/L Rankings Table */}
                <section className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                  <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-[#f6c959]" />
                      <h3 className="text-sm font-bold text-[#f2f6fb]">
                        Global Player Rankings
                      </h3>
                    </div>
                    <span className="text-[11px] text-[#a1a1aa] tabular-nums">
                      {rankings.length} ranked{' '}
                      {rankings.length === 1 ? 'commander' : 'commanders'}
                    </span>
                  </div>

                  {loading ? (
                    <div className="px-4 py-10 text-center text-xs text-[#a1a1aa]">
                      Loading ladder standings...
                    </div>
                  ) : rankings.length === 0 ? (
                    <div className="px-4 py-10 text-center text-xs text-[#a1a1aa]">
                      No ranked games recorded yet. Complete a Ranked match in
                      MatchMaker to claim the #1 spot on the ladder.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/[0.07] bg-[#0a1019] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#a1a1aa]">
                            <th className="px-4 py-2.5">#</th>
                            <th className="px-3 py-2.5">Commander</th>
                            <th className="px-3 py-2.5">Rank Progress</th>
                            <th className="px-3 py-2.5">Clan</th>
                            <th className="px-3 py-2.5 text-right">W</th>
                            <th className="px-3 py-2.5 text-right">L</th>
                            <th className="px-3 py-2.5 text-right">W/L</th>
                            <th className="px-4 py-2.5 text-right">MMR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {(() => {
                            const topPctMap = computeRankedTopPercentiles(rankings);
                            return rankings.map((row, idx) => {
                              const ratio = computeWinLossRatio(
                                row.wins,
                                row.losses,
                              );
                              const rating = computeClassicRating(
                                row.wins,
                                row.losses,
                              );
                              const ladder = computeLadderProgress(
                                row.wins,
                                row.losses,
                                row.gamesPlayed,
                                topPctMap.get(row.uid) ?? null,
                              );
                              const isSelf = profile?.uid === row.uid;
                              return (
                                <tr
                                  key={row.uid}
                                  className={`transition-colors ${
                                    isSelf
                                      ? 'bg-[#1a2433]/80'
                                      : 'hover:bg-white/[0.04]'
                                  }`}
                                >
                                  <td className="px-4 py-2.5 font-mono font-bold text-[#c7a959] tabular-nums">
                                    {ladder.isPlacement ? '—' : idx + 1}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="flex items-center gap-2">
                                      <RankIcon
                                        iconId={ladder.iconId}
                                        rankLabel={ladder.rank}
                                        size={18}
                                      />
                                      <span className="font-semibold text-[#edf3fa]">
                                        {row.displayName}
                                      </span>
                                      <span className="text-[11px] text-[#a1a1aa]">
                                        · {ladder.rank}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 min-w-[140px]">
                                    <div
                                      className="flex flex-col gap-1"
                                      title={ladder.detailLabel}
                                    >
                                      <div className="flex items-center justify-between gap-2 text-[10px]">
                                        <span className="text-[#a1a1aa]">
                                          {ladder.isPlacement
                                            ? 'Placement'
                                            : ladder.nextRank
                                              ? `→ ${ladder.nextRank}`
                                              : 'Top Tier'}
                                        </span>
                                        <span className="font-mono font-semibold text-[#e6eef7] tabular-nums">
                                          {ladder.progressLabel}
                                        </span>
                                      </div>
                                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#09101a]">
                                        <div
                                          className={`h-full rounded-full bg-gradient-to-r ${RANK_BAR_COLOR[ladder.iconId]}`}
                                          style={{
                                            width: `${Math.max(ladder.isPlacement && ladder.gamesPlayed === 0 ? 4 : 8, ladder.barFillPct)}%`,
                                          }}
                                        />
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-[#f6c959]">
                                    {row.clanTag ? `[${row.clanTag}]` : '—'}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                                    {row.wins}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-400 tabular-nums">
                                    {row.losses}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono font-bold text-[#f7e3a8] tabular-nums">
                                    {ratio.toFixed(2)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#f6c959] tabular-nums">
                                    {rating}
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Right Column: Top Clans + Latest News */}
                <aside className="space-y-6">
                  <section className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                    <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Flag className="h-4 w-4 text-[#f6c959]" />
                        <h3 className="text-sm font-bold text-[#f2f6fb]">
                          Top Clans
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('clans')}
                        className="cursor-pointer text-[11px] font-semibold text-[#f6c959] hover:underline"
                      >
                        View All
                      </button>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                      {clans.length === 0 ? (
                        <div className="px-4 py-6 text-xs text-[#a1a1aa]">
                          No clans registered yet. Be the first to found a Clan.
                        </div>
                      ) : (
                        clans.slice(0, 5).map((clan, idx) => (
                          <div
                            key={clan.id}
                            className="flex items-center justify-between px-4 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[#edf3fa]">
                                <span className="mr-1.5 font-mono text-[#c7a959] tabular-nums">
                                  #{idx + 1}
                                </span>
                                <span className="mr-1 font-mono text-[#f6c959]">
                                  [{clan.tag}]
                                </span>
                                {clan.name}
                              </div>
                              <div className="text-[11px] text-[#a1a1aa] tabular-nums">
                                {clan.memberCount}{' '}
                                {clan.memberCount === 1 ? 'member' : 'members'} ·{' '}
                                {clan.wins}W-{clan.losses}L
                              </div>
                            </div>
                            <div className="shrink-0 font-mono text-xs font-bold text-[#f7e3a8] tabular-nums">
                              {computeWinLossRatio(clan.wins, clan.losses).toFixed(2)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                    <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Newspaper className="h-4 w-4 text-[#f6c959]" />
                        <h3 className="text-sm font-bold text-[#f2f6fb]">
                          Latest News
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('news')}
                        className="cursor-pointer text-[11px] font-semibold text-[#f6c959] hover:underline"
                      >
                        Archive
                      </button>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                      {news.slice(0, 3).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab('news')}
                          className="block w-full cursor-pointer px-4 py-3 text-left hover:bg-white/[0.04]"
                        >
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#d9b25a]">
                            {item.tag} · {formatDate(item.createdAt)}
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-[#eef4fa]">
                            {item.title}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] text-[#a1a1aa]">
                            {item.summary}
                          </p>
                        </button>
                      ))}
                    </div>
                  </section>
                </aside>
              </div>
            </div>
          )}

          {/* ======================= NEWS ======================= */}
          {activeTab === 'news' && (
            <div className="space-y-10">
              {/* ============ LANDING HERO ============ */}
              <section className="relative overflow-hidden rounded-3xl border border-[#f6c959]/20 bg-[#0d1726]/70 px-6 py-12 text-center shadow-[0_20px_60px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md sm:px-12 sm:py-16">
                <div className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-[#f6c959]/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-32 -left-20 h-60 w-60 rounded-full bg-[#62a9e8]/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-32 -right-20 h-60 w-60 rounded-full bg-[#f6c959]/10 blur-3xl" />
                <div className="relative">
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#f6c959]/40 bg-[#f6c959]/10 text-[#f6c959] shadow-[0_0_30px_rgba(246,201,89,0.25)]">
                    <Globe className="h-8 w-8" />
                  </div>
                  <h2 className="font-display text-4xl font-bold tracking-[-0.02em] text-[#f7f9fc] sm:text-5xl">
                    Reincarnated{' '}
                    <span className="bg-gradient-to-r from-[#f6c959] to-[#ffe8ad] bg-clip-text text-transparent">
                      The Ending
                    </span>
                  </h2>
                  <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#a1a1aa] sm:text-base">
                    A faithful, ground-up reimagining of Populous — real-time
                    tribe warfare across a spherical world, forged in the
                    MatchMaker village and tempered by ranked ladders, clans,
                    campaigns, and a community of mapmakers.
                  </p>
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onReturnToMatchMaker}
                      className="cursor-pointer rounded-xl border border-[#f6c959]/60 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-6 py-2.5 text-sm font-bold tracking-wide text-[#10141c] shadow-[0_8px_24px_rgba(246,201,89,0.3)] transition-[filter,box-shadow] hover:brightness-110 hover:shadow-[0_8px_30px_rgba(246,201,89,0.45)]"
                    >
                      Enter the MatchMaker
                    </button>
                    <button
                      type="button"
                      onClick={onOpenCampaign}
                      className="cursor-pointer rounded-xl border border-white/15 bg-white/[0.06] px-6 py-2.5 text-sm font-semibold text-[#e6edf5] backdrop-blur-sm transition-colors hover:border-white/25 hover:bg-white/[0.1]"
                    >
                      Singleplayer Campaign
                    </button>
                    <button
                      type="button"
                      onClick={onOpenLevelEditor}
                      className="cursor-pointer rounded-xl border border-white/15 bg-white/[0.06] px-6 py-2.5 text-sm font-semibold text-[#e6edf5] backdrop-blur-sm transition-colors hover:border-white/25 hover:bg-white/[0.1]"
                    >
                      Level Editor
                    </button>
                  </div>
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                    {[
                      '8 Generals',
                      '12 Spells',
                      '199 Pop Cap',
                      '8 Tribe Colors',
                      '8-Player Huts',
                      'Ranked Ladder',
                    ].map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-[#a1a1aa]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              </section>

              {/* ============ FEATURE GRID ============ */}
              <section>
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f6c959]/10 text-[#f6c959]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold tracking-[-0.01em] text-[#f2f6fb]">
                      Everything In The Box
                    </h3>
                    <p className="text-[11px] text-[#a1a1aa]">
                      The systems that make this its own game.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {LANDING_FEATURES.map((feature) => {
                    const FeatureIcon = feature.icon;
                    return (
                      <article
                        key={feature.title}
                        className="group rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md transition-colors hover:border-[#f6c959]/30"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f6c959]/25 bg-[#f6c959]/10 text-[#f6c959] transition-transform group-hover:scale-105">
                          <FeatureIcon className="h-5 w-5" />
                        </span>
                        <h4 className="mt-3 font-display text-sm font-bold text-[#f2f6fb]">
                          {feature.title}
                        </h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
                          {feature.body}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* ============ MODES ============ */}
              <section>
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#62a9e8]/10 text-[#62a9e8]">
                    <Swords className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold tracking-[-0.01em] text-[#f2f6fb]">
                      Three Ways To Play
                    </h3>
                    <p className="text-[11px] text-[#a1a1aa]">
                      Whether you came for war, practice, or creation.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {LANDING_MODES.map((mode) => {
                    const ModeIcon = mode.icon;
                    return (
                      <article
                        key={mode.title}
                        className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md"
                      >
                        <ModeIcon className="h-5 w-5 text-[#62a9e8]" />
                        <h4 className="mt-3 font-display text-sm font-bold text-[#f2f6fb]">
                          {mode.title}
                        </h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
                          {mode.body}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* ============ DISPATCHES ============ */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[#f7f9fc]">
                    Dispatches
                  </h2>
                  <p className="text-xs text-[#a1a1aa]">
                    Official updates, ladder seasons, and community tournaments.
                  </p>
                </div>
                {isCreator && (
                  <button
                    type="button"
                    onClick={() => setNewsComposerOpen((v) => !v)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-3 py-1.5 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Publish Article</span>
                  </button>
                )}
              </div>

              {isCreator && newsComposerOpen && (
                <form
                  onSubmit={handlePublishNews}
                  className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0d1726]/60 backdrop-blur-md p-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                        Headline
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={newsTitle}
                        onChange={(e) => setNewsTitle(e.target.value)}
                        placeholder="Season 1 Ladder Update"
                        className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                        Category
                      </label>
                      <select
                        value={newsTag}
                        onChange={(e) =>
                          setNewsTag(e.target.value as NewsTagId)
                        }
                        className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                      >
                        <option value="Announcement">Announcement</option>
                        <option value="Patch">Patch</option>
                        <option value="Tournament">Tournament</option>
                        <option value="Community">Community</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                      Short Summary
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={180}
                      value={newsSummary}
                      onChange={(e) => setNewsSummary(e.target.value)}
                      placeholder="Brief highlight shown on the Main Page..."
                      className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                      Full Article
                    </label>
                    <textarea
                      required
                      rows={4}
                      maxLength={2000}
                      value={newsBody}
                      onChange={(e) => setNewsBody(e.target.value)}
                      placeholder="Write the full announcement..."
                      className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNewsComposerOpen(false)}
                      className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#a1a1aa]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="cursor-pointer rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/20 px-4 py-1.5 text-xs font-semibold text-[#ffe8ad] disabled:opacity-50"
                    >
                      {busy ? 'Publishing...' : 'Publish'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                {news.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md p-5"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#d9b25a]">
                      {item.tag} · {item.authorName} · {formatDate(item.createdAt)}
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-[#f7f9fc]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs font-medium text-[#c3d2e4]">
                      {item.summary}
                    </p>
                    <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-[#a1a1aa]">
                      {item.body}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* ======================= FORUM ======================= */}
          {activeTab === 'forum' && (
            <div className="space-y-5">
              {selectedPost ? (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setSelectedPost(null)}
                    className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#f6c959] hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to All Topics</span>
                  </button>

                  <article className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md p-5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d9b25a]">
                      {selectedPost.category} · {formatDate(selectedPost.createdAt)}
                    </div>
                    <h2 className="mt-1 font-display text-lg font-bold text-[#f7f9fc]">
                      {selectedPost.title}
                    </h2>
                    <div className="mt-2 flex items-center gap-2 text-xs text-[#a1a1aa]">
                      <RankIcon iconId={selectedPost.authorIconId} size={16} />
                      <span className="font-semibold text-[#eaf2fa]">
                        {selectedPost.authorClanTag
                          ? `[${selectedPost.authorClanTag}] `
                          : ''}
                        {selectedPost.authorName}
                      </span>
                      <span>· {selectedPost.authorRank}</span>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap border-t border-[#1c2939] pt-4 text-xs leading-relaxed text-[#c3d2e4]">
                      {selectedPost.body}
                    </p>
                  </article>

                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#8ba0b8]">
                      Replies ({postReplies.length})
                    </div>
                    {loadingReplies ? (
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] px-4 py-6 text-xs text-[#a1a1aa]">
                        Loading replies...
                      </div>
                    ) : postReplies.length === 0 ? (
                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] px-4 py-6 text-xs text-[#a1a1aa]">
                        No replies yet. Start the discussion below.
                      </div>
                    ) : (
                      postReplies.map((reply) => (
                        <div
                          key={reply.id}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.04] p-4 backdrop-blur-sm"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <RankIcon iconId={reply.authorIconId} size={16} />
                              <span className="font-semibold text-[#edf3fa]">
                                {reply.authorClanTag
                                  ? `[${reply.authorClanTag}] `
                                  : ''}
                                {reply.authorName}
                              </span>
                              <span className="text-[11px] text-[#a1a1aa]">
                                · {reply.authorRank}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#a1a1aa]">
                              {formatDate(reply.createdAt)}
                            </span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#c3d2e4]">
                            {reply.body}
                          </p>
                        </div>
                      ))
                    )}

                    {profile && (
                      <form
                        onSubmit={handlePostReply}
                        className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md p-4 space-y-2.5"
                      >
                        <label className="block text-xs font-semibold text-[#c3d2e4]">
                          Post a Reply
                        </label>
                        <textarea
                          required
                          rows={3}
                          maxLength={800}
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          placeholder="Share strategy, clan recruitment notes, or feedback..."
                          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={busy}
                            className="cursor-pointer rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/20 px-4 py-1.5 text-xs font-semibold text-[#ffe8ad] disabled:opacity-50"
                          >
                            {busy ? 'Posting...' : 'Post Reply'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#f7f9fc]">
                        Community Forum
                      </h2>
                      <p className="text-xs text-[#8ba0b8]">
                        Tactics, clan recruitment, custom worlds, and tournament talk.
                      </p>
                    </div>
                    {profile && (
                      <button
                        type="button"
                        onClick={() => setTopicComposerOpen((v) => !v)}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-3 py-1.5 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>New Topic</span>
                      </button>
                    )}
                  </div>

                  {/* Category Filter Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.07] pb-2">
                    {(['All', ...FORUM_CATEGORIES] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setForumCategoryFilter(cat)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                          forumCategoryFilter === cat
                            ? 'bg-[#f6c959]/15 text-[#ffe8ad]'
                            : 'text-[#a1a1aa] hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {topicComposerOpen && (
                    <form
                      onSubmit={handleCreateTopic}
                      className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0d1726]/60 backdrop-blur-md p-4"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                            Topic Title
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={topicTitle}
                            onChange={(e) => setTopicTitle(e.target.value)}
                            placeholder="Best Guard Tower openings on Pressured Point?"
                            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                            Board
                          </label>
                          <select
                            value={topicCategory}
                            onChange={(e) =>
                              setTopicCategory(e.target.value as ForumCategoryId)
                            }
                            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                          >
                            {FORUM_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                          Message
                        </label>
                        <textarea
                          required
                          rows={4}
                          maxLength={1500}
                          value={topicBody}
                          onChange={(e) => setTopicBody(e.target.value)}
                          placeholder="Write your post..."
                          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setTopicComposerOpen(false)}
                          className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#a1a1aa]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="cursor-pointer rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/20 px-4 py-1.5 text-xs font-semibold text-[#ffe8ad] disabled:opacity-50"
                        >
                          {busy ? 'Creating...' : 'Create Topic'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                    {filteredForumPosts.length === 0 ? (
                      <div className="px-4 py-10 text-center text-xs text-[#a1a1aa]">
                        No topics in this board yet. Click New Topic to start one.
                      </div>
                    ) : (
                      filteredForumPosts.map((post) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => void handleOpenPost(post)}
                          className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#d9b25a]">
                              {post.category} · {formatDate(post.createdAt)}
                            </div>
                            <div className="truncate text-sm font-bold text-[#eef4fa]">
                              {post.title}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#a1a1aa]">
                              <RankIcon iconId={post.authorIconId} size={14} />
                              <span>
                                {post.authorClanTag
                                  ? `[${post.authorClanTag}] `
                                  : ''}
                                {post.authorName}
                              </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3 text-xs text-[#a1a1aa] tabular-nums">
                            <span className="flex items-center gap-1">
                              <MessageSquare className="h-3.5 w-3.5" />
                              {post.replyCount}
                            </span>
                            <ChevronRight className="h-4 w-4 text-[#617791]" />
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ======================= DOWNLOADS ======================= */}
          {activeTab === 'downloads' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#f7f9fc]">
                  Downloads
                </h2>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md px-5 py-10 text-center text-xs text-[#a1a1aa]">
                No downloads available right now.
              </div>
            </div>
          )}

          {/* ======================= LINKS ======================= */}
          {activeTab === 'links' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#f7f9fc]">
                  Links
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleOpenMapSubmission('multiplayer')}
                  className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-5 text-left shadow-[0_8px_24px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors ${
                    mapSubmitKind === 'multiplayer'
                      ? 'border-[#f6c959]/70 bg-[#f6c959]/10 backdrop-blur-md'
                      : 'border-white/10 bg-white/[0.05] hover:border-[#f6c959]/60 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#ffe8ad]">
                      Submit Map Multiplayer
                    </div>
                    <p className="text-xs text-[#a1a1aa]">
                      Submit a custom multiplayer arena map (.json or .dat) for
                      MatchMaker review.
                    </p>
                  </div>
                  <Upload className="h-4 w-4 shrink-0 text-[#c8a048]" />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenMapSubmission('campaign')}
                  className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-5 text-left shadow-[0_8px_24px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors ${
                    mapSubmitKind === 'campaign'
                      ? 'border-[#62a9e8]/60 bg-[#62a9e8]/10 backdrop-blur-md'
                      : 'border-white/10 bg-white/[0.05] hover:border-[#62a9e8]/60 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#dceaff]">
                      Submit Map Singleplayer Campaign
                    </div>
                    <p className="text-xs text-[#a1a1aa]">
                      Submit a custom Singleplayer Campaign world (.json or
                      .dat) for community campaigns.
                    </p>
                  </div>
                  <Upload className="h-4 w-4 shrink-0 text-[#62a9e8]" />
                </button>
              </div>

              {mapSubmitKind && (
                <form
                  onSubmit={handleSubmitMapForm}
                  className="space-y-3 rounded-lg border border-white/[0.08] bg-[#0d1726]/60 backdrop-blur-md p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#f7f9fc]">
                      {mapSubmitKind === 'multiplayer'
                        ? 'Submit Map Multiplayer'
                        : 'Submit Map Singleplayer Campaign'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setMapSubmitKind(null)}
                      className="cursor-pointer text-xs text-[#a1a1aa] hover:text-white"
                    >
                      Close
                    </button>
                  </div>

                  {!profile ? (
                    <p className="text-xs text-[#f0a2a2]">
                      Sign in with a verified account to submit a map.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                            Map Name
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={56}
                            value={submitMapTitle}
                            onChange={(e) => setSubmitMapTitle(e.target.value)}
                            placeholder={
                              mapSubmitKind === 'multiplayer'
                                ? 'e.g. Shattered Caldera 8p'
                                : 'e.g. World 12: Obsidian Coast'
                            }
                            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                          />
                        </div>
                        <div>
                          {mapSubmitKind === 'multiplayer' ? (
                            <>
                              <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                                Tribes
                              </label>
                              <select
                                value={submitMapTribes}
                                onChange={(e) =>
                                  setSubmitMapTribes(Number(e.target.value))
                                }
                                className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                              >
                                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                                  <option key={n} value={n}>
                                    {n} Tribes
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : (
                            <>
                              <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                                Difficulty
                              </label>
                              <select
                                value={submitMapDifficulty}
                                onChange={(e) =>
                                  setSubmitMapDifficulty(
                                    e.target.value as
                                      | 'Standard'
                                      | 'Hard'
                                      | 'Master',
                                  )
                                }
                                className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                              >
                                <option value="Standard">Standard</option>
                                <option value="Hard">Hard</option>
                                <option value="Master">Master</option>
                              </select>
                            </>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                          Map File (.json / .dat)
                        </label>
                        <input
                          type="file"
                          accept=".json,.dat"
                          onChange={(e) =>
                            void handleSelectSubmissionFile(
                              e.target.files?.[0] ?? null,
                            )
                          }
                          className="block w-full cursor-pointer rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs text-[#c3d2e4] file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-white/10 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#ffe8ad]"
                        />
                        {submitMapFileSummary && (
                          <div className="mt-1 text-[11px] text-emerald-300">
                            Validated: {submitMapFileSummary}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#a1a1aa]">
                          Map Description & Notes
                        </label>
                        <textarea
                          required
                          rows={3}
                          maxLength={1000}
                          value={submitMapNotes}
                          onChange={(e) => setSubmitMapNotes(e.target.value)}
                          placeholder={
                            submitMapFileName
                              ? `Describe ${submitMapFileName} — terrain layout, spawn balance, or objectives...`
                              : 'Describe the terrain, spawn layout, or campaign objectives...'
                          }
                          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setMapSubmitKind(null)}
                          className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#a1a1aa]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy || !submitMapParsedLevel}
                          className="cursor-pointer rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/20 px-4 py-1.5 text-xs font-semibold text-[#ffe8ad] disabled:opacity-50"
                        >
                          {busy
                            ? 'Sending to Staff Inbox...'
                            : mapSubmitKind === 'multiplayer'
                              ? 'Send Multiplayer Map for Review'
                              : 'Send Campaign Map for Review'}
                        </button>
                      </div>
                    </>
                  )}
                </form>
              )}

              {profile && mySubmissions.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#8ba0b8]">
                    Your Submitted Maps ({mySubmissions.length})
                  </div>
                  <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                    {mySubmissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#eef4fa]">
                              {sub.title}
                            </span>
                            <span className="rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-[#a1a1aa]">
                              {sub.mode === 'multiplayer'
                                ? `Multiplayer · ${sub.tribeCount}p`
                                : `Campaign · ${sub.difficulty}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#8ba0b8]">
                            {sub.fileName} · Submitted {formatDate(sub.createdAt)}
                            {sub.reviewNote ? ` · Note: ${sub.reviewNote}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              sub.publishedToMatchmaker
                                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                                : sub.status === 'approved'
                                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                                  : sub.status === 'rejected'
                                    ? 'border-rose-400/60 bg-rose-500/15 text-rose-300'
                                    : 'border-[#f6c959]/60 bg-[#f6c959]/15 text-[#ffe8ad]'
                            }`}
                          >
                            {sub.publishedToMatchmaker
                              ? 'Live in MatchMaker'
                              : sub.status === 'approved'
                                ? 'Approved'
                                : sub.status === 'rejected'
                                  ? 'Rejected'
                                  : 'Pending Review'}
                          </span>
                          {sub.status === 'pending' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteSubmission(sub)}
                              title="Withdraw pending submission"
                              className="cursor-pointer rounded-lg border border-rose-500/40 bg-rose-950/30 p-1 text-rose-300 hover:bg-rose-900/40 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================= STAFF INBOX (ADMIN / MAP PACK ADMIN / TRIBAL ADMIN / CREATOR) ======================= */}
          {activeTab === 'inbox' && hasInboxAccess && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f7f9fc]">
                    Staff Approval Inbox
                  </h2>
                  <p className="text-xs text-[#8ba0b8]">
                    Signed in as{' '}
                    <span className="font-semibold text-[#ffe8ad]">
                      {isCreator
                        ? 'Creator'
                        : STAFF_ROLE_LABEL[profile?.staffRole ?? 'none'] ||
                          'Staff'}
                    </span>
                    . Review pending submissions before they unlock in MatchMaker.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isMapStaff && (
                    <button
                      type="button"
                      onClick={() => setInboxSection('maps')}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        inboxSection === 'maps'
                          ? 'border-[#f6c959]/60 bg-[#f6c959]/15 text-[#ffe8ad]'
                          : 'border-white/10 bg-white/[0.05] text-[#a1a1aa] hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <span>Map Submissions</span>
                      {pendingMapInboxCount > 0 && (
                        <span className="rounded-full bg-[#f6c959] px-1.5 font-mono text-[10px] font-extrabold text-[#101620]">
                          {pendingMapInboxCount}
                        </span>
                      )}
                    </button>
                  )}
                  {isClanStaff && (
                    <button
                      type="button"
                      onClick={() => setInboxSection('clans')}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        inboxSection === 'clans'
                          ? 'border-[#f6c959]/60 bg-[#f6c959]/15 text-[#ffe8ad]'
                          : 'border-white/10 bg-white/[0.05] text-[#a1a1aa] hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>Clan Approvals</span>
                      {pendingClanInboxCount > 0 && (
                        <span className="rounded-full bg-[#f6c959] px-1.5 font-mono text-[10px] font-extrabold text-[#101620]">
                          {pendingClanInboxCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {inboxSection === 'maps' && isMapStaff && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#8ba0b8]">
                      Approved Multiplayer maps publish directly into the
                      MatchMaker Level dropdown.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          {
                            id: 'pending',
                            label: `Pending (${staffSubmissions.filter((s) => s.status === 'pending').length})`,
                          },
                          {
                            id: 'live',
                            label: `In MatchMaker (${staffSubmissions.filter((s) => s.publishedToMatchmaker).length})`,
                          },
                          {
                            id: 'approved',
                            label: `Approved (${staffSubmissions.filter((s) => s.status === 'approved').length})`,
                          },
                          {
                            id: 'rejected',
                            label: `Rejected (${staffSubmissions.filter((s) => s.status === 'rejected').length})`,
                          },
                          { id: 'all', label: `All (${staffSubmissions.length})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setInboxFilter(f.id)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            inboxFilter === f.id
                              ? 'border-[#f6c959]/70 bg-[#f6c959]/15 text-[#ffe8ad]'
                              : 'border-white/10 bg-white/[0.05] text-[#a1a1aa] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

              {filteredInboxSubmissions.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md px-5 py-10 text-center text-xs text-[#a1a1aa]">
                  No map submissions in this view.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredInboxSubmissions.map((sub) => {
                    const selectedPack = publishPackById[sub.id] ?? sub.mapPack;
                    return (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                  sub.mode === 'multiplayer'
                                    ? 'border-[#f6c959]/60 bg-[#f6c959]/15 text-[#ffe8ad]'
                                    : 'border-[#62a9e8]/60 bg-[#62a9e8]/15 text-[#bfe0ff]'
                                }`}
                              >
                                {sub.mode === 'multiplayer'
                                  ? 'Multiplayer'
                                  : 'Singleplayer Campaign'}
                              </span>
                              <span
                                className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                  sub.publishedToMatchmaker
                                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                                    : sub.status === 'approved'
                                      ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                                      : sub.status === 'rejected'
                                        ? 'border-rose-400/60 bg-rose-500/15 text-rose-300'
                                        : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                                }`}
                              >
                                {sub.publishedToMatchmaker
                                  ? `Live in MatchMaker · ${sub.mapPack}`
                                  : sub.status}
                              </span>
                              <h3 className="font-display text-sm font-bold text-[#f7f9fc]">
                                {sub.title}
                              </h3>
                            </div>
                            <div className="text-[11px] text-[#a1a1aa]">
                              Submitted by{' '}
                              <span className="font-semibold text-[#eef4fa]">
                                {sub.submitterClanTag
                                  ? `[${sub.submitterClanTag}] `
                                  : ''}
                                {sub.submitterName}
                              </span>{' '}
                              · {formatDate(sub.createdAt)} · File:{' '}
                              <span className="font-mono text-[#c3d2e4]">
                                {sub.fileName}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#8ba0b8]">
                              {sub.tribeCount} spawns · {sub.treeCount} trees ·{' '}
                              {sub.wildmenCount} wildmen
                              {sub.mode === 'campaign'
                                ? ` · ${sub.difficulty} difficulty`
                                : ''}
                              {sub.reviewedByName
                                ? ` · Reviewed by ${sub.reviewedByName}`
                                : ''}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewSubmission(sub)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-[#dce8f5] hover:border-[#f6c959]/70"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>3D Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadMapSubmissionFile(sub)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-[#dce8f5] hover:border-[#62a9e8]/70"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download File</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteSubmission(sub)}
                              title="Delete submission"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-900/40 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {sub.notes && (
                          <p className="whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs text-[#c3d2e4]">
                            {sub.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                          {sub.mode === 'multiplayer' && (
                            <select
                              value={selectedPack}
                              onChange={(e) =>
                                setPublishPackById((prev) => ({
                                  ...prev,
                                  [sub.id]: e.target.value as HutMapPack,
                                }))
                              }
                              aria-label="Target MatchMaker MapPack"
                              className="h-7 rounded-xl border border-white/10 bg-white/[0.05] px-2 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                            >
                              {HUT_MAP_PACKS.map((pack) => (
                                <option key={pack} value={pack}>
                                  {pack}
                                </option>
                              ))}
                            </select>
                          )}

                          <input
                            type="text"
                            maxLength={240}
                            value={reviewNoteById[sub.id] ?? sub.reviewNote}
                            onChange={(e) =>
                              setReviewNoteById((prev) => ({
                                ...prev,
                                [sub.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional staff note..."
                            className="h-7 min-w-[160px] flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                          />

                          {sub.mode === 'multiplayer' ? (
                            sub.publishedToMatchmaker ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleUnpublishSubmission(sub)
                                }
                                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-amber-400/60 bg-amber-950/40 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Remove from MatchMaker</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleApproveSubmission(sub, true)
                                }
                                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/70 bg-emerald-950/50 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Accept &amp; Submit to MatchMaker</span>
                              </button>
                            )
                          ) : (
                            sub.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleApproveSubmission(sub, false)
                                }
                                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/70 bg-emerald-950/50 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Accept Campaign Map</span>
                              </button>
                            )
                          )}

                          {sub.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRejectSubmission(sub)}
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
                </div>
              )}

              {inboxSection === 'clans' && isClanStaff && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#8ba0b8]">
                      Accept or deny Clan creation requests (Admin, Tribal
                      Admin, Creator). Accepted Clans unlock their [TAG] for
                      MatchMaker login and Ranked Clan Games.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          {
                            id: 'pending',
                            label: `Pending (${staffClans.filter((c) => c.approvalStatus === 'pending').length})`,
                          },
                          {
                            id: 'approved',
                            label: `Approved (${staffClans.filter((c) => c.approvalStatus === 'approved').length})`,
                          },
                          {
                            id: 'rejected',
                            label: `Denied (${staffClans.filter((c) => c.approvalStatus === 'rejected').length})`,
                          },
                          { id: 'all', label: `All (${staffClans.length})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setClanInboxFilter(f.id)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            clanInboxFilter === f.id
                              ? 'border-[#f6c959]/70 bg-[#f6c959]/15 text-[#ffe8ad]'
                              : 'border-white/10 bg-white/[0.05] text-[#a1a1aa] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredClanInbox.length === 0 ? (
                    <div className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md px-5 py-10 text-center text-xs text-[#a1a1aa]">
                      No clan submissions in this view.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredClanInbox.map((clan) => (
                        <div
                          key={clan.id}
                          className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#ffe8ad]">
                                  [{clan.tag}]
                                </span>
                                <h3 className="font-display text-sm font-bold text-[#f7f9fc]">
                                  {clan.name}
                                </h3>
                                <span
                                  className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                    clan.approvalStatus === 'approved'
                                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                                      : clan.approvalStatus === 'rejected'
                                        ? 'border-rose-400/60 bg-rose-500/15 text-rose-300'
                                        : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                                  }`}
                                >
                                  {clan.approvalStatus === 'rejected'
                                    ? 'Denied'
                                    : clan.approvalStatus}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#a1a1aa]">
                                Founder:{' '}
                                <span className="font-semibold text-[#eef4fa]">
                                  {clan.leaderName}
                                </span>{' '}
                                · {formatDate(clan.createdAt)} ·{' '}
                                {clan.memberCount}{' '}
                                {clan.memberCount === 1 ? 'member' : 'members'}
                                {clan.reviewedByName
                                  ? ` · Reviewed by ${clan.reviewedByName}`
                                  : ''}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteClanSubmission(clan)}
                              title="Delete clan"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-900/40 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {clan.description && (
                            <p className="whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs text-[#c3d2e4]">
                              {clan.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                            <input
                              type="text"
                              maxLength={240}
                              value={
                                clanReviewNoteById[clan.id] ??
                                clan.reviewNote ??
                                ''
                              }
                              onChange={(e) =>
                                setClanReviewNoteById((prev) => ({
                                  ...prev,
                                  [clan.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional staff note..."
                              className="h-7 min-w-[160px] flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-xs text-white focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                            />

                            {clan.approvalStatus !== 'approved' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApproveClan(clan)}
                                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/70 bg-emerald-950/50 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Accept Clan &amp; Unlock [{clan.tag}]</span>
                              </button>
                            )}

                            {clan.approvalStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRejectClan(clan)}
                                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Deny</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ======================= CLANS ======================= */}
          {activeTab === 'clans' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[#f7f9fc]">
                    Clans & MatchMaker Clan Tags
                  </h2>
                  <p className="text-xs text-[#a1a1aa]">
                    Create a clan, equip your [TAG] in MatchMaker, and unlock
                    Ranked Clan Games whenever teammates share a tag in a Hut.
                  </p>
                </div>
                {myClan && profile && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#f6c959]/25 bg-[#f6c959]/[0.07] px-4 py-2.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md">
                    <Shield className="h-4 w-4 text-[#f6c959]" />
                    <span className="font-semibold text-[#ffe8ad]">
                      [{myClan.tag}] {myClan.name}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleWearTag()}
                      className="cursor-pointer rounded-lg border border-[#f6c959]/40 bg-[#f6c959]/10 px-3 py-1 text-[11px] font-semibold text-[#ffe8ad] transition-colors hover:bg-[#f6c959]/20 disabled:opacity-50"
                    >
                      {profile.clanTag ? 'Hide Tag in MatchMaker' : 'Wear Tag in MatchMaker'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLeaveClan(myClan)}
                      className="cursor-pointer rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      Leave Clan
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Left 2 cols: Clan Leaderboard & Roster */}
                <section className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f6c959]/10 text-[#f6c959]">
                        <Users className="h-4 w-4" />
                      </span>
                      <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[#f2f6fb]">
                        Clan Standings
                      </h3>
                      <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#a1a1aa]">
                        Win/Loss Ratio
                      </span>
                    </div>
                    <span className="text-[11px] text-[#a1a1aa] tabular-nums">
                      {clans.length} {clans.length === 1 ? 'clan' : 'clans'}
                    </span>
                  </div>

                  {clans.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-[#5b7191]">
                        <Shield className="h-7 w-7" />
                      </span>
                      <div>
                        <div className="font-display text-base font-bold tracking-[-0.01em] text-[#e8eef6]">
                          No Clans Forged Yet
                        </div>
                        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#a1a1aa]">
                          Be the first to found a clan — name it, tag it, and
                          wear your [TAG] in MatchMaker.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clanNameInputRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          });
                          clanNameInputRef.current?.focus();
                        }}
                        className="cursor-pointer rounded-lg border border-[#f6c959]/40 bg-[#f6c959]/10 px-4 py-1.5 text-xs font-semibold text-[#ffe8ad] transition-colors hover:bg-[#f6c959]/20"
                      >
                        Forge Your Clan
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.05] px-2 py-1">
                      {clans.map((clan, idx) => {
                        const isMember = profile?.clanId === clan.id;
                        const isExpanded = selectedClanId === clan.id;
                        const ratio = computeWinLossRatio(clan.wins, clan.losses);
                        return (
                          <div key={clan.id} className="rounded-xl px-3 py-3.5 transition-colors hover:bg-white/[0.03]">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-[#c7a959] tabular-nums">
                                    #{idx + 1}
                                  </span>
                                  <span className="font-mono text-xs font-bold text-[#f6c959]">
                                    [{clan.tag}]
                                  </span>
                                  <span className="truncate text-sm font-bold text-[#f2f6fb]">
                                    {clan.name}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#a1a1aa] tabular-nums">
                                  Leader: {clan.leaderName} · {clan.memberCount}{' '}
                                  {clan.memberCount === 1 ? 'member' : 'members'}{' '}
                                  · {clan.wins}W-{clan.losses}L · Ratio{' '}
                                  <span className="font-mono font-semibold text-[#f7e3a8]">
                                    {ratio.toFixed(2)}
                                  </span>
                                </div>
                                {clan.description && (
                                  <p className="pt-1 text-xs text-[#a1a1aa]">
                                    {clan.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleInspectClan(clan.id)}
                                  className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-[#c3d2e4] transition-colors hover:border-white/20 hover:bg-white/[0.09]"
                                >
                                  {isExpanded ? 'Hide Roster' : 'Roster'}
                                </button>
                                {profile && !isMember && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleJoinClan(clan)}
                                    className="cursor-pointer rounded-lg border border-[#f6c959]/50 bg-[#f6c959]/15 px-3.5 py-1 text-[11px] font-semibold text-[#ffe8ad] transition-colors hover:bg-[#f6c959]/25 disabled:opacity-50"
                                  >
                                    Join & Wear [{clan.tag}]
                                  </button>
                                )}
                                {isMember && (
                                  <span className="text-[11px] font-semibold text-emerald-400">
                                    Your Clan
                                  </span>
                                )}
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/30 p-3.5 backdrop-blur-sm">
                                <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8ba0b8]">
                                  Clan Roster
                                </div>
                                {loadingClanMembers ? (
                                  <div className="text-xs text-[#a1a1aa]">
                                    Loading members...
                                  </div>
                                ) : selectedClanMembers.length === 0 ? (
                                  <div className="text-xs text-[#a1a1aa]">
                                    No member records found.
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                    {selectedClanMembers.map((m) => (
                                      <div
                                        key={m.uid}
                                        className="flex items-center justify-between rounded-lg bg-white/[0.05] px-3 py-1.5 text-xs"
                                      >
                                        <span className="font-semibold text-[#e6eff8]">
                                          {m.displayName}
                                        </span>
                                        <span className="text-[10px] uppercase tracking-wider text-[#c7a959]">
                                          {m.role}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Right Col: Submit a New Clan for Staff Approval */}
                <section className="h-fit space-y-4 rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 p-6 shadow-[0_10px_30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
                  <div>
                    <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[#f2f6fb]">
                      Submit a New Clan
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#a1a1aa]">
                      New clans are sent to the Admin, Tribal Admin, and Creator
                      Inbox for approval before your [TAG] unlocks in MatchMaker.
                    </p>
                  </div>
                  <form
                    onSubmit={handleCreateClan}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold text-[#a1a1aa]">
                        Clan Name
                      </label>
                      <input
                        ref={clanNameInputRef}
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={clanNameDraft}
                        onChange={(e) => setClanNameDraft(e.target.value)}
                        placeholder="Obsidian Covenant"
                        className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs text-white transition-shadow placeholder:text-[#64748b] focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold text-[#a1a1aa]">
                        Clan Tag (2–5 uppercase letters/numbers)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={5}
                        value={clanTagDraft}
                        onChange={(e) =>
                          setClanTagDraft(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, '')
                              .slice(0, 5),
                          )
                        }
                        placeholder="OBS"
                        className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 font-mono text-xs uppercase text-[#ffe8ad] transition-shadow placeholder:text-[#64748b] focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-semibold text-[#a1a1aa]">
                        Motto / Description
                      </label>
                      <textarea
                        rows={3}
                        maxLength={240}
                        value={clanDescDraft}
                        onChange={(e) => setClanDescDraft(e.target.value)}
                        placeholder="Competitive Pressured Point players..."
                        className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs text-white transition-shadow placeholder:text-[#64748b] focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !profile}
                      className="w-full cursor-pointer rounded-xl border border-[#f6c959]/60 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-4 py-2.5 text-xs font-bold tracking-wide text-[#10141c] shadow-[0_6px_18px_rgba(246,201,89,0.25)] transition-[filter,box-shadow] hover:brightness-110 hover:shadow-[0_6px_22px_rgba(246,201,89,0.4)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy
                        ? 'Submitting Clan...'
                        : 'Submit Clan for Approval'}
                    </button>
                  </form>

                  {profile &&
                    myClanSubmissions.some(
                      (c) => c.approvalStatus !== 'approved',
                    ) && (
                      <div className="space-y-2 border-t border-white/[0.07] pt-4">
                        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8ba0b8]">
                          Your Pending / Reviewed Clan Requests
                        </div>
                        {myClanSubmissions
                          .filter((c) => c.approvalStatus !== 'approved')
                          .map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-2.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#eef4fa]">
                                  <span className="font-mono text-[#ffe8ad]">
                                    [{c.tag}]
                                  </span>{' '}
                                  {c.name}
                                </div>
                                <div className="text-[10px] text-[#a1a1aa]">
                                  {c.approvalStatus === 'pending'
                                    ? 'Pending Admin / Tribal Admin / Creator review'
                                    : `Denied${c.reviewNote ? ` · ${c.reviewNote}` : ''}`}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleDeleteClanSubmission(c)
                                }
                                title="Withdraw clan request"
                                className="cursor-pointer rounded-lg border border-rose-400/30 bg-rose-500/10 p-1.5 text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                </section>
              </div>
            </div>
          )}
        </div>
      </main>

      {previewSubmission && (
        <Level3DPreviewModal
          mapName={previewSubmission.title}
          slotColors={[...DEFAULT_SLOT_COLORS]}
          slotEnabled={Array.from(
            { length: 8 },
            (_, i) => i < previewSubmission.tribeCount,
          )}
          slotOccupied={Array.from({ length: 8 }, () => false)}
          customLevel={parseSubmissionLevelHeightmap(previewSubmission)}
          onClose={() => setPreviewSubmission(null)}
        />
      )}
    </div>
  );
}
