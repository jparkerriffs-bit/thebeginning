import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Eye,
  Play,
  Search,
  Trophy,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  GRID_SIZE,
  LevelHeightmap,
} from '../game/levelData';
import {
  CLASSIC_WORLDS,
  generateClassicWorldHeightmap,
  getClassicWorldDisplayName,
} from '../game/classicCampaign';
import {
  KATARA_WORLDS,
  generateKataraWorldHeightmap,
  getKataraWorldDisplayName,
} from '../game/kataraCampaign';
import {
  POTG_WORLDS,
  generatePotgWorldHeightmap,
  getPotgWorldDisplayName,
} from '../game/potgCampaign';
import { CampaignWorldDef } from '../game/campaignRuntime';
import {
  CampaignProgressRecord,
  loadCampaignData,
  saveCampaignProgress,
} from '../services/campaignStorage';
import { DEFAULT_SLOT_COLORS } from '../services/lobbyService';
import {
  GENERAL_ROSTER,
  GeneralSpriteVariant,
  getGeneralMeta,
  loadSelectedGeneralVariant,
  saveSelectedGeneralVariant,
} from '../game/generalSprites';
import { Level3DPreviewModal } from './Level3DPreviewModal';

interface CampaignHubProps {
  returnLabel?: 'Main Menu' | 'MatchMaker' | 'Portal';
  onBack: () => void;
  onPlayLevel: (level: LevelHeightmap, noticeText: string, levelIndex?: number) => void;
}

interface CampaignConfig {
  id: string;
  title: string;
  subtitle: string;
  worlds: readonly CampaignWorldDef[];
  generate: (worldIndex: number) => LevelHeightmap;
  getName: (world: CampaignWorldDef) => string;
  /** Offset added to world.n for progress keys (avoids cross-campaign clashes). */
  progressOffset: number;
}

const CAMPAIGNS: readonly CampaignConfig[] = [
  {
    id: 'classic',
    title: 'Classic Campaign',
    subtitle: 'The official campaign — 25 worlds remade from the original game',
    worlds: CLASSIC_WORLDS,
    generate: generateClassicWorldHeightmap,
    getName: getClassicWorldDisplayName,
    progressOffset: 0,
  },
  {
    id: 'katara',
    title: "Katara's Voyage",
    subtitle: 'Avatar expedition — 10 worlds from the custom level pack',
    worlds: KATARA_WORLDS,
    generate: generateKataraWorldHeightmap,
    getName: getKataraWorldDisplayName,
    progressOffset: 100,
  },
  {
    id: 'potg',
    title: 'Path of the God Chosen',
    subtitle: '25-world scenario campaign from the custom level pack',
    worlds: POTG_WORLDS,
    generate: generatePotgWorldHeightmap,
    getName: getPotgWorldDisplayName,
    progressOffset: 200,
  },
];

function drawClassicRelief(
  canvas: HTMLCanvasElement,
  level: LevelHeightmap,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const sea = level.seaLevelWord;
  const span = Math.max(1, level.maxWord - sea);

  for (let py = 0; py < h; py++) {
    const gz = Math.min(GRID_SIZE - 1, Math.floor((py / h) * GRID_SIZE));
    const gzPrev = Math.max(0, gz - 1);
    const gzNext = Math.min(GRID_SIZE - 1, gz + 1);
    for (let px = 0; px < w; px++) {
      const gx = Math.min(GRID_SIZE - 1, Math.floor((px / w) * GRID_SIZE));
      const gxPrev = Math.max(0, gx - 1);
      const gxNext = Math.min(GRID_SIZE - 1, gx + 1);
      const word = level.words[gz * GRID_SIZE + gx];
      const idx = (py * w + px) * 4;

      if (word <= sea) {
        const depth = Math.min(1, (sea - word) / Math.max(1, sea));
        data[idx] = Math.round(24 - depth * 12);
        data[idx + 1] = Math.round(74 - depth * 40);
        data[idx + 2] = Math.round(126 - depth * 56);
        data[idx + 3] = 255;
        continue;
      }

      const norm = Math.min(1, (word - sea) / span);
      const hL = Math.max(0, level.words[gz * GRID_SIZE + gxPrev] - sea) / span;
      const hR = Math.max(0, level.words[gz * GRID_SIZE + gxNext] - sea) / span;
      const hU = Math.max(0, level.words[gzPrev * GRID_SIZE + gx] - sea) / span;
      const hD = Math.max(0, level.words[gzNext * GRID_SIZE + gx] - sea) / span;
      const dX = (hR - hL) * 18;
      const dY = (hD - hU) * 18;
      const inv = 1 / Math.sqrt(dX * dX + dY * dY + 1);
      const ndotl = Math.max(0, -dX * inv * -0.62 - dY * inv * -0.56 + inv * 0.55);
      const shade = 0.55 + ndotl * 0.72;

      const r = norm < 0.4 ? 68 + norm * 120 : 116 + (norm - 0.4) * 125;
      const g = norm < 0.4 ? 124 + norm * 85 : 158 + (norm - 0.4) * 42;
      const b = norm < 0.4 ? 58 + norm * 30 : 70 + (norm - 0.4) * 65;

      data[idx] = Math.max(0, Math.min(255, Math.round(r * shade)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * shade)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * shade)));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function WorldMapPreview({
  generate,
  worldIndex,
  className,
}: {
  generate: (worldIndex: number) => LevelHeightmap;
  worldIndex: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const level = generate(worldIndex);
    drawClassicRelief(canvas, level);
  }, [generate, worldIndex]);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={360}
      aria-hidden="true"
      className={className}
    />
  );
}

export function CampaignHub({
  returnLabel,
  onBack,
  onPlayLevel,
}: CampaignHubProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [progress, setProgress] = useState<CampaignProgressRecord>({
    uid: 'local',
    completedWorldNumbers: [],
    aiTrainingRuns: 0,
    lastPlayedTitle: '',
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [filterText, setFilterText] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [campaignId, setCampaignId] = useState<string>(CAMPAIGNS[0].id);
  const [selectedGeneral, setSelectedGeneral] = useState<GeneralSpriteVariant>(
    () => loadSelectedGeneralVariant(),
  );
  const selectedGeneralMeta = useMemo(
    () => getGeneralMeta(selectedGeneral),
    [selectedGeneral],
  );
  const handlePickGeneral = useCallback((variant: GeneralSpriteVariant) => {
    setSelectedGeneral(variant);
    saveSelectedGeneralVariant(variant);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const verifiedUid = user && user.emailVerified ? user.uid : null;

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    setLoading(true);
    setErrorMessage(null);

    loadCampaignData(verifiedUid)
      .then((res) => {
        if (cancelled) return;
        setProgress(res.progress);
        setCloudSynced(res.cloudSynced);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load campaign progress.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, verifiedUid]);

  const campaign =
    CAMPAIGNS.find((c) => c.id === campaignId) ?? CAMPAIGNS[0];
  const { worlds: campaignWorlds } = campaign;
  // Progress keys are namespaced per campaign so conquered levels in one
  // campaign don't mark the same-numbered levels in another.
  const progressKey = useCallback(
    (world: CampaignWorldDef) => campaign.progressOffset + world.n,
    [campaign],
  );

  const completedSet = useMemo(
    () => new Set(progress.completedWorldNumbers),
    [progress.completedWorldNumbers],
  );

  const conqueredCount = useMemo(
    () => campaignWorlds.filter((w) => completedSet.has(progressKey(w))).length,
    [campaignWorlds, completedSet, progressKey],
  );

  const nextUnconquered = useMemo(() => {
    const idx = campaignWorlds.findIndex((w) => !completedSet.has(progressKey(w)));
    return idx === -1 ? null : idx;
  }, [campaignWorlds, completedSet, progressKey]);

  const filteredWorlds = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const all = campaignWorlds.map((w, i) => ({ world: w, index: i }));
    if (!q) return all;
    const numeric = /^\d+$/.test(q) ? parseInt(q, 10) : null;
    return all.filter(
      ({ world, index }) =>
        (numeric !== null && (world.n === numeric || index === numeric)) ||
        world.code.toLowerCase().includes(q) ||
        campaign.getName(world).toLowerCase().includes(q),
    );
  }, [filterText, campaignWorlds, campaign]);

  const selectedWorld = campaignWorlds[selectedIndex] ?? campaignWorlds[0];
  const selectedCompleted = completedSet.has(progressKey(selectedWorld));

  const persistProgress = useCallback(
    async (patch: Partial<CampaignProgressRecord>) => {
      const next = await saveCampaignProgress(verifiedUid, {
        ...progress,
        ...patch,
      });
      setProgress(next);
      return next;
    },
    [verifiedUid, progress],
  );

  const handlePlaySelected = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const clampedIndex = Math.min(selectedIndex, campaignWorlds.length - 1);
      const level = campaign.generate(clampedIndex);
      const name = campaign.getName(campaignWorlds[clampedIndex]);
      const world = campaignWorlds[clampedIndex];
      await persistProgress({ lastPlayedTitle: `Level ${world.n + 1} — ${name}` });
      onPlayLevel(level, `${campaign.title} · Level ${world.n + 1}: ${name}`, clampedIndex);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to launch world.',
      );
    } finally {
      setBusy(false);
    }
  }, [busy, selectedIndex, campaignWorlds, campaign, persistProgress, onPlayLevel]);

  const handleToggleCompleted = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const key = progressKey(selectedWorld);
      const next = new Set(completedSet);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      await persistProgress({
        completedWorldNumbers: [...next].sort((a, b) => a - b),
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update progress.',
      );
    } finally {
      setBusy(false);
    }
  }, [busy, completedSet, selectedWorld, progressKey, persistProgress]);

  const handlePreview = useCallback(() => {
    setPreviewOpen(true);
  }, []);

  const ratingLabel = useMemo(() => {
    const r = selectedWorld.rating;
    if (r >= 8) return 'Brutal';
    if (r >= 6) return 'Hard';
    if (r >= 4) return 'Medium';
    if (r >= 2) return 'Easy';
    return 'Novice';
  }, [selectedWorld.rating]);

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-[#080f1a] text-[#eef4fa]">
      {/* Top Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-6 border-b border-[#d6ae55]/30 bg-[#0d1624]/90 px-5 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-white/[0.1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{returnLabel}</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display truncate text-xl font-bold tracking-[0.06em] text-[#f6c959]">
              {campaign.title}
            </h1>
            <p className="hidden text-[10px] text-[#a1a1aa] sm:block">
              {campaign.subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <div className="hidden items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1 md:flex">
            {CAMPAIGNS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCampaignId(c.id);
                  setSelectedIndex(0);
                  setFilterText('');
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  c.id === campaign.id
                    ? 'bg-[#f6c959]/20 text-[#ffe8ad]'
                    : 'text-[#8ba0b8] hover:text-[#dce7f3]'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
          <span className="hidden whitespace-nowrap text-xs text-[#a1a1aa] sm:inline">
            {cloudSynced ? 'Progress Cloud Sync' : 'Local Progress'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f6c959]/30 bg-[#f6c959]/10 px-3 py-1 text-xs font-semibold text-[#ffe8ad]">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {conqueredCount} / {campaignWorlds.length} Conquered
          </span>
        </div>
      </header>

      {/* Floating status toast */}
      {(statusMessage || errorMessage) && (
        <div
          role={errorMessage ? 'alert' : 'status'}
          className={`pointer-events-auto fixed right-5 top-16 z-40 flex max-w-md items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-md ${
            errorMessage
              ? 'border-rose-400/30 bg-[#2a1218]/90 text-rose-200'
              : 'border-[#f6c959]/30 bg-[#1c1a12]/90 text-[#ffe7a3]'
          }`}
        >
          <span>{errorMessage ?? statusMessage}</span>
          <button
            type="button"
            onClick={() => {
              setStatusMessage(null);
              setErrorMessage(null);
            }}
            className="cursor-pointer font-semibold text-[#f6c959] hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main 2-Column Content */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-white/10 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_400px] lg:divide-x lg:divide-y-0 lg:overflow-hidden">
        {/* LEFT: World List */}
        <section
          aria-label={`${campaign.title} levels`}
          className="flex min-h-0 flex-col bg-[#0a1220]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0d1726]/70 px-6 py-4 backdrop-blur-md">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f4efe2]">
                Campaign Worlds
              </h2>
              <p className="mt-0.5 text-xs text-[#a1a1aa]">
                {loading
                  ? 'Loading progress…'
                  : `${conqueredCount} conquered · ${campaignWorlds.length} total · play any level, conquer them all`}
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7f95ad]" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search or jump to level #"
                className="w-56 rounded-xl border border-white/10 bg-white/[0.05] py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#f6c959]/50 focus:outline-none focus:ring-2 focus:ring-[#f6c959]/25"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
            {loading ? (
              <div className="py-12 text-center text-sm text-[#a1a1aa]">
                Loading campaign progress...
              </div>
            ) : filteredWorlds.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#a1a1aa]">
                No levels match “{filterText}”.
              </div>
            ) : (
              filteredWorlds.map(({ world, index }) => {
                const completed = completedSet.has(progressKey(world));
                const isSelected = index === selectedIndex;
                const isNext = index === nextUnconquered;
                const name = campaign.getName(world);
                return (
                  <button
                    key={world.n}
                    type="button"
                    onClick={() => setSelectedIndex(index)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors [content-visibility:auto] ${
                      isSelected
                        ? 'border border-[#f6c959]/40 bg-[#f6c959]/[0.08]'
                        : 'border border-transparent hover:bg-white/[0.04]'
                    }`}
                  >
                    {completed ? (
                      <CheckCircle2
                        className="h-5 w-5 shrink-0 text-[#7ae8a8]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-5 w-5 shrink-0 text-[#5b7191]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="w-14 shrink-0 font-mono text-xs font-bold text-[#f6c959] tabular-nums">
                      {String(world.n + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span
                          className={`truncate text-sm font-bold ${
                            completed ? 'text-[#a1a1aa]' : 'text-[#f4efe2]'
                          }`}
                        >
                          {name}
                        </span>
                        {isNext && (
                          <span className="shrink-0 rounded-full bg-[#f6c959]/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#ffe8ad]">
                            Next
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#8ba0b8]">
                        Seed {world.seed}
                        {world.terrain ? ` · ${world.terrain}` : ''} · Rating{' '}
                        {world.rating}
                      </span>
                    </span>
                    <Play
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? 'text-[#f6c959]' : 'text-[#5b7191]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT: Selected World Panel with Minimap */}
        <aside
          aria-label="Selected level details"
          className="flex min-h-0 flex-col gap-4 overflow-y-auto bg-[#0b1320] p-5 lg:overflow-y-auto"
        >
          <div>
            <h2 className="font-display text-base font-bold tracking-wide text-[#f4efe2]">
              Level {String(selectedWorld.n + 1).padStart(2, '0')} —{' '}
              {campaign.getName(selectedWorld)}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
              {campaign.title} level · seed {selectedWorld.seed}
              {selectedWorld.terrain
                ? ` · ${selectedWorld.terrain} terrain`
                : ''}
            </p>
          </div>

          {/* Updated minimap */}
          <div className="overflow-hidden rounded-2xl border border-[#f6c959]/25 bg-[#060c14] shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
            <WorldMapPreview
              generate={campaign.generate}
              worldIndex={Math.min(selectedIndex, campaignWorlds.length - 1)}
              className="block h-auto w-full"
            />
            <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#0d1726]/80 px-4 py-2.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8ba0b8]">
                Tactical Survey
              </span>
              <span className="text-[10px] font-semibold text-[#a1a1aa]">
                {ratingLabel} · Rating {selectedWorld.rating}/10
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] px-2 py-2.5">
              <div className="font-mono text-sm font-bold text-[#f6c959] tabular-nums">
                {selectedWorld.rating}
              </div>
              <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#8ba0b8]">
                Rating
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] px-2 py-2.5">
              <div className="font-mono text-sm font-bold text-[#f6c959] tabular-nums">
                {selectedWorld.seed}
              </div>
              <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#8ba0b8]">
                Seed
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] px-2 py-2.5">
              <div className="truncate px-1 font-mono text-sm font-bold text-[#f6c959]">
                {selectedWorld.terrain ?? '—'}
              </div>
              <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#8ba0b8]">
                Terrain
              </div>
            </div>
          </div>

          {/* 12-General Selector for Singleplayer / Campaign */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/75 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[#8ba0b8]">
                Your Shaman
              </span>
              <span
                className="truncate text-[11px] font-bold"
                style={{ color: selectedGeneralMeta.accentHex }}
              >
                {selectedGeneralMeta.name}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {GENERAL_ROSTER.map((gen) => {
                const isSelectedGen = gen.variant === selectedGeneral;
                return (
                  <button
                    key={gen.variant}
                    type="button"
                    onClick={() => handlePickGeneral(gen.variant)}
                    title={`${gen.name} — ${gen.title}`}
                    aria-pressed={isSelectedGen}
                    className={`flex cursor-pointer flex-col items-center rounded-lg border px-1 py-1.5 transition-all ${
                      isSelectedGen
                        ? 'border-[#33a8ff] bg-[#102948] shadow-[0_0_12px_rgba(51,168,255,0.35)]'
                        : 'border-white/10 bg-[#08111e]/85 hover:border-[#55c2ff]/60 hover:bg-[#0d1e34]'
                    }`}
                  >
                    <img
                      src={gen.portraitUrl}
                      alt={gen.name}
                      draggable={false}
                      className="h-9 w-9 object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <span className="mt-0.5 w-full truncate text-center text-[9px] font-semibold text-[#dbe7f5]">
                      {gen.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePlaySelected}
              disabled={busy}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f6c959]/60 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-4 py-2 font-display text-sm font-bold tracking-wide text-[#10141c] shadow-[0_8px_24px_rgba(246,201,89,0.25)] transition-[filter] hover:brightness-110 disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Launching…' : 'Conquer This Level'}</span>
            </button>
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-white/[0.1]"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>3D View</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleCompleted}
            disabled={busy}
            className={`inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
              selectedCompleted
                ? 'border-[#7ae8a8]/40 bg-[#7ae8a8]/10 text-[#a9f5c8] hover:bg-[#7ae8a8]/20'
                : 'border-white/15 bg-white/[0.06] text-[#dce7f3] hover:border-[#f6c959]/50 hover:bg-white/[0.1]'
            }`}
          >
            {selectedCompleted ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Level Conquered — Undo</span>
              </>
            ) : (
              <>
                <Circle className="h-4 w-4" aria-hidden="true" />
                <span>Mark Level Conquered</span>
              </>
            )}
          </button>

          {/* Progress summary */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0d1726]/70 p-4 backdrop-blur-md">
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.12em] text-[#8ba0b8]">
              Campaign Progress
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#a1a1aa]">Levels Conquered</span>
                <span className="font-mono font-semibold text-[#f6c959] tabular-nums">
                  {conqueredCount} / {campaignWorlds.length}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#dca93c] to-[#f6c959] transition-all"
                  style={{
                    width: `${Math.min(100, (conqueredCount / campaignWorlds.length) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[#a1a1aa]">Next Level</span>
                <span className="font-mono font-semibold text-[#ffe8ad] tabular-nums">
                  {nextUnconquered === null
                    ? 'All Conquered!'
                    : `${String(campaignWorlds[nextUnconquered].n + 1).padStart(2, '0')} — ${campaign.getName(campaignWorlds[nextUnconquered])}`}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {previewOpen && (
        <Level3DPreviewModal
          mapName={`${campaign.getName(selectedWorld)} — Level ${selectedWorld.n + 1}`}
          customLevel={campaign.generate(Math.min(selectedIndex, campaignWorlds.length - 1))}
          slotColors={[...DEFAULT_SLOT_COLORS]}
          slotEnabled={[true, true, true, true, false, false, false, false]}
          slotOccupied={[true, false, false, false, false, false, false, false]}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </main>
  );
}
