import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Download,
  Eye,
  Hammer,
  Pencil,
  Play,
  Plus,
  Swords,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  createDefaultLevelHeightmap,
  FIRST_LEVEL_NAME,
  GRID_SIZE,
  LEVEL1_TEAM_SPAWNS,
  LevelHeightmap,
  parseLevelFile,
  serializeLevelPackageBlob,
  WORLD_HALF,
  WORLD_MAX_Z,
  WORLD_MIN_Z,
  WORLD_SPAN_X,
} from '../game/levelData';
import {
  CampaignDifficulty,
  CampaignProgressRecord,
  CampaignWorldRecord,
  createCampaignWorld,
  deleteCampaignWorld,
  extractLevelStats,
  loadCampaignData,
  loadLevelFromVault,
  MAX_CAMPAIGN_WORLDS,
  saveCampaignProgress,
  saveLevelToVault,
  updateCampaignWorld,
} from '../services/campaignStorage';
import { DEFAULT_SLOT_COLORS } from '../services/lobbyService';
import { Level3DPreviewModal } from './Level3DPreviewModal';

interface CampaignHubProps {
  returnLabel?: 'MatchMaker';
  onBack: () => void;
  onPlayLevel: (level: LevelHeightmap, noticeText: string) => void;
  onEditCampaignWorld: (
    world: CampaignWorldRecord,
    level: LevelHeightmap | null,
  ) => void;
  onOpenLevelEditor: () => void;
}

const DIFFICULTIES: readonly CampaignDifficulty[] = [
  'Standard',
  'Hard',
  'Master',
];

function drawMiniReliefPreview(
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

  // Draw tribe bases (T1-T4 + optional T5-T8)
  const e = level.entities;
  const baseMarkers: Array<{ pt: { x: number; z: number }; color: string }> = [
    { pt: e?.team1Spawn ?? LEVEL1_TEAM_SPAWNS.team1, color: '#3b82f6' },
    { pt: e?.team2Spawn ?? LEVEL1_TEAM_SPAWNS.team2, color: '#ef4444' },
    { pt: e?.team3Spawn ?? LEVEL1_TEAM_SPAWNS.team3, color: '#facc15' },
    { pt: e?.team4Spawn ?? LEVEL1_TEAM_SPAWNS.team4, color: '#22c55e' },
  ];
  if (e?.team5Spawn) baseMarkers.push({ pt: e.team5Spawn, color: '#ff9d2e' });
  if (e?.team6Spawn) baseMarkers.push({ pt: e.team6Spawn, color: '#2ee6b8' });
  if (e?.team7Spawn) baseMarkers.push({ pt: e.team7Spawn, color: '#f0569c' });
  if (e?.team8Spawn) baseMarkers.push({ pt: e.team8Spawn, color: '#6ee7ff' });

  baseMarkers.forEach(({ pt, color }) => {
    const cx = Math.max(10, Math.min(w - 10, ((pt.x + WORLD_HALF) / WORLD_SPAN_X) * w));
    const cy = Math.max(
      10,
      Math.min(h - 10, ((pt.z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * h),
    );
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#fff9db';
    ctx.stroke();
  });
}

function PressuredPointCardPreview({
  onOpen3D,
}: {
  onOpen3D: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const map = createDefaultLevelHeightmap(FIRST_LEVEL_NAME);
    drawMiniReliefPreview(canvas, map);
  }, []);

  return (
    <div
      role="button"
      tabIndex={0}
      onDoubleClick={onOpen3D}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen3D();
        }
      }}
      title="Double-click to open 3D Level Previewer"
      className="group relative cursor-pointer overflow-hidden rounded-md border border-[#d6ae55]/45 bg-[#08131f] transition-colors hover:border-[#f6c959] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c959]"
    >
      <canvas
        ref={canvasRef}
        width={320}
        height={196}
        aria-hidden="true"
        className="block h-[168px] w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060c14]/95 via-[#060c14]/65 to-transparent px-3 pb-2.5 pt-6">
        <div className="font-display text-sm font-bold tracking-wide text-[#f6c959]">
          {FIRST_LEVEL_NAME}
        </div>
        <div className="text-[11px] text-[#bfd1e3]">
          Multiplayer &amp; AI Training · 4 Corner Bases · 116 Trees · 100 Wildmen
        </div>
      </div>
    </div>
  );
}

export function CampaignHub({
  returnLabel,
  onBack,
  onPlayLevel,
  onEditCampaignWorld,
  onOpenLevelEditor,
}: CampaignHubProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [worlds, setWorlds] = useState<CampaignWorldRecord[]>([]);
  const [progress, setProgress] = useState<CampaignProgressRecord>({
    uid: 'local',
    completedWorldNumbers: [],
    aiTrainingRuns: 0,
    lastPlayedTitle: '',
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Inline title editing
  const [editingWorldId, setEditingWorldId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');

  // Upload target: either a specific world slot or 'new' to create a fresh world slot
  const uploadTargetRef = useRef<string | 'new'>('new');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 3D Preview state
  const [previewTarget, setPreviewTarget] = useState<{
    title: string;
    level: LevelHeightmap;
    tribeCount: number;
  } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const verifiedUid =
    user && user.emailVerified ? user.uid : null;

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    setLoading(true);
    setErrorMessage(null);

    loadCampaignData(verifiedUid)
      .then((res) => {
        if (cancelled) return;
        setWorlds(res.worlds);
        setProgress(res.progress);
        setCloudSynced(res.cloudSynced);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load Campaign storage.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, verifiedUid]);

  const nextWorldNumber = useMemo(() => {
    const used = new Set(worlds.map((w) => w.worldNumber));
    for (let n = 1; n <= MAX_CAMPAIGN_WORLDS; n++) {
      if (!used.has(n)) return n;
    }
    return null;
  }, [worlds]);

  const completedCount = useMemo(
    () => worlds.filter((w) => w.completed).length,
    [worlds],
  );

  const storedMapCount = useMemo(
    () => worlds.filter((w) => w.hasCustomTerrain).length,
    [worlds],
  );

  const triggerUploadFor = useCallback((target: string | 'new') => {
    uploadTargetRef.current = target;
    fileInputRef.current?.click();
  }, []);

  const handleAddEmptyWorld = useCallback(async () => {
    if (nextWorldNumber === null || busyId) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyId('add-world');
    try {
      const created = await createCampaignWorld(verifiedUid, {
        worldNumber: nextWorldNumber,
        title: `World ${nextWorldNumber}`,
        notes: 'Ready for a custom .json or .dat Campaign map.',
        difficulty: 'Standard',
        tribeCount: 2,
        treeCount: 0,
        wildmenCount: 0,
        hasCustomTerrain: false,
        completed: false,
      });
      setWorlds((prev) =>
        [...prev, created].sort((a, b) => a.worldNumber - b.worldNumber),
      );
      setStatusMessage(`Added Campaign World ${created.worldNumber} to storage.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to add Campaign world.',
      );
    } finally {
      setBusyId(null);
    }
  }, [nextWorldNumber, busyId, verifiedUid]);

  const handleFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setErrorMessage(null);
      setStatusMessage(null);
      const target = uploadTargetRef.current;
      setBusyId(target === 'new' ? 'upload-new' : target);

      try {
        const parsed = await parseLevelFile(file);
        const stats = extractLevelStats(parsed);
        const cleanTitle = file.name
          .replace(/\.(json|dat)$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 48);

        if (target === 'new') {
          if (nextWorldNumber === null) {
            throw new Error(
              `Campaign storage reached the ${MAX_CAMPAIGN_WORLDS}-world limit. Replace an existing world instead.`,
            );
          }
          const created = await createCampaignWorld(verifiedUid, {
            worldNumber: nextWorldNumber,
            title: cleanTitle || `World ${nextWorldNumber}`,
            notes: `Uploaded from ${file.name}`,
            difficulty: 'Standard',
            tribeCount: stats.tribeCount,
            treeCount: stats.treeCount,
            wildmenCount: stats.wildmenCount,
            hasCustomTerrain: true,
            completed: false,
          });
          parsed.filename = created.title;
          await saveLevelToVault(created.storageKey, parsed);
          setWorlds((prev) =>
            [...prev, created].sort((a, b) => a.worldNumber - b.worldNumber),
          );
          setStatusMessage(
            `Stored "${created.title}" in Campaign World ${created.worldNumber}.`,
          );
        } else {
          const existing = worlds.find((w) => w.id === target);
          if (!existing) throw new Error('Target Campaign world not found.');
          const nextTitle = existing.hasCustomTerrain
            ? existing.title
            : cleanTitle || existing.title;
          parsed.filename = nextTitle;
          await saveLevelToVault(existing.storageKey, parsed);
          const updated = await updateCampaignWorld(verifiedUid, existing, {
            title: nextTitle,
            notes: `Stored from ${file.name}`,
            tribeCount: stats.tribeCount,
            treeCount: stats.treeCount,
            wildmenCount: stats.wildmenCount,
            hasCustomTerrain: true,
          });
          setWorlds((prev) =>
            prev.map((w) => (w.id === updated.id ? updated : w)),
          );
          setStatusMessage(
            `Saved "${file.name}" into World ${updated.worldNumber} (${updated.title}).`,
          );
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to parse and store level file.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [nextWorldNumber, verifiedUid, worlds],
  );

  const handlePlayWorld = useCallback(
    async (world: CampaignWorldRecord) => {
      if (busyId) return;
      setErrorMessage(null);
      setBusyId(world.id);
      try {
        const storedLevel = world.hasCustomTerrain
          ? await loadLevelFromVault(world.storageKey, world.title)
          : null;
        if (!storedLevel) {
          setStatusMessage(
            `World ${world.worldNumber} does not have a map stored yet — upload a .json/.dat file or sculpt it in the Level Editor.`,
          );
          return;
        }
        const nextProgress = await saveCampaignProgress(verifiedUid, {
          ...progress,
          lastPlayedTitle: world.title,
        });
        setProgress(nextProgress);
        onPlayLevel(
          storedLevel,
          `Campaign World ${world.worldNumber}: ${world.title}`,
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to launch Campaign world.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, verifiedUid, progress, onPlayLevel],
  );

  const handlePreviewWorld = useCallback(
    async (world: CampaignWorldRecord) => {
      if (busyId) return;
      setErrorMessage(null);
      setBusyId(world.id);
      try {
        const storedLevel = world.hasCustomTerrain
          ? await loadLevelFromVault(world.storageKey, world.title)
          : null;
        if (!storedLevel) {
          setStatusMessage(
            `Upload or sculpt a map for World ${world.worldNumber} to preview it in 3D.`,
          );
          return;
        }
        setPreviewTarget({
          title: `World ${world.worldNumber} · ${world.title}`,
          level: storedLevel,
          tribeCount: world.tribeCount,
        });
      } finally {
        setBusyId(null);
      }
    },
    [busyId],
  );

  const handleEditWorld = useCallback(
    async (world: CampaignWorldRecord) => {
      if (busyId) return;
      setBusyId(world.id);
      try {
        const storedLevel = world.hasCustomTerrain
          ? await loadLevelFromVault(world.storageKey, world.title)
          : null;
        onEditCampaignWorld(world, storedLevel);
      } finally {
        setBusyId(null);
      }
    },
    [busyId, onEditCampaignWorld],
  );

  const handleExportWorld = useCallback(
    async (world: CampaignWorldRecord) => {
      if (!world.hasCustomTerrain || busyId) return;
      setBusyId(world.id);
      try {
        const storedLevel = await loadLevelFromVault(
          world.storageKey,
          world.title,
        );
        if (!storedLevel) {
          setErrorMessage('Stored level binary was not found in local vault.');
          return;
        }
        const blob = serializeLevelPackageBlob(storedLevel, storedLevel.entities);
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        const safeName = world.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '');
        anchor.download = `world_${world.worldNumber}_${safeName || 'campaign'}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
      } finally {
        setBusyId(null);
      }
    },
    [busyId],
  );

  const handleToggleCompleted = useCallback(
    async (world: CampaignWorldRecord) => {
      if (busyId) return;
      setBusyId(world.id);
      setErrorMessage(null);
      try {
        const nextCompleted = !world.completed;
        const updated = await updateCampaignWorld(verifiedUid, world, {
          completed: nextCompleted,
        });
        const nextWorlds = worlds.map((w) =>
          w.id === updated.id ? updated : w,
        );
        setWorlds(nextWorlds);
        const completedWorldNumbers = nextWorlds
          .filter((w) => w.completed)
          .map((w) => w.worldNumber);
        const nextProg = await saveCampaignProgress(verifiedUid, {
          ...progress,
          completedWorldNumbers,
        });
        setProgress(nextProg);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to update completion state.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, verifiedUid, worlds, progress],
  );

  const handleChangeDifficulty = useCallback(
    async (world: CampaignWorldRecord, difficulty: CampaignDifficulty) => {
      if (busyId || world.difficulty === difficulty) return;
      setBusyId(world.id);
      setErrorMessage(null);
      try {
        const updated = await updateCampaignWorld(verifiedUid, world, {
          difficulty,
        });
        setWorlds((prev) =>
          prev.map((w) => (w.id === updated.id ? updated : w)),
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to update difficulty.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, verifiedUid],
  );

  const handleSaveRename = useCallback(
    async (e: FormEvent, world: CampaignWorldRecord) => {
      e.preventDefault();
      const trimmed = titleDraft.trim().slice(0, 48);
      if (!trimmed || busyId) return;
      setBusyId(world.id);
      setErrorMessage(null);
      try {
        const updated = await updateCampaignWorld(verifiedUid, world, {
          title: trimmed,
        });
        setWorlds((prev) =>
          prev.map((w) => (w.id === updated.id ? updated : w)),
        );
        setEditingWorldId(null);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to rename world.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [titleDraft, busyId, verifiedUid],
  );

  const handleDeleteWorld = useCallback(
    async (world: CampaignWorldRecord) => {
      if (busyId || worlds.length <= 1) return;
      setBusyId(world.id);
      setErrorMessage(null);
      try {
        await deleteCampaignWorld(verifiedUid, world);
        const nextWorlds = worlds.filter((w) => w.id !== world.id);
        setWorlds(nextWorlds);
        setStatusMessage(`Removed World ${world.worldNumber} (${world.title}).`);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to delete world.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, worlds, verifiedUid],
  );

  const handleLaunchPressuredPointAI = useCallback(async () => {
    const level = createDefaultLevelHeightmap(FIRST_LEVEL_NAME);
    try {
      const nextProg = await saveCampaignProgress(verifiedUid, {
        ...progress,
        aiTrainingRuns: progress.aiTrainingRuns + 1,
        lastPlayedTitle: `${FIRST_LEVEL_NAME} (AI Training)`,
      });
      setProgress(nextProg);
    } catch {
      // Allow launching AI training even if progress save hits a transient error
    }
    onPlayLevel(level, `AI Training · ${FIRST_LEVEL_NAME}`);
  }, [verifiedUid, progress, onPlayLevel]);

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-[#080f1a] text-[#eef4fa]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.dat,application/json,application/octet-stream"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Top Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-6 border-b border-[#d6ae55]/30 bg-[#0d1624] px-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-white/15 bg-[#132033] px-3 py-1.5 text-xs font-semibold text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-[#1a2c46] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{returnLabel}</span>
          </button>
          <h1 className="font-display text-xl font-bold tracking-[0.06em] text-[#f6c959] whitespace-nowrap truncate">
            Single Player
          </h1>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <span className="hidden text-xs text-[#9cb2ca] sm:inline whitespace-nowrap">
            {cloudSynced ? 'Cloud Sync Active' : 'Local Campaign Vault'}
          </span>
          <button
            type="button"
            onClick={() => triggerUploadFor('new')}
            disabled={nextWorldNumber === null || busyId !== null}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#ffe294]/75 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-4 py-1.5 text-xs font-bold text-[#10141c] transition-[filter] duration-150 hover:brightness-110 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Campaign Level</span>
          </button>
        </div>
      </header>

      {(statusMessage || errorMessage) && (
        <div
          role={errorMessage ? 'alert' : 'status'}
          className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-2 text-xs ${
            errorMessage
              ? 'border-[#e86b6b]/45 bg-[#261116] text-[#ffd7d7]'
              : 'border-[#d6ae55]/35 bg-[#1c1a12] text-[#ffe7a3]'
          }`}
        >
          <span>{errorMessage ?? statusMessage}</span>
          <button
            type="button"
            onClick={() => {
              setStatusMessage(null);
              setErrorMessage(null);
            }}
            className="font-semibold text-[#f6c959] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-Column Content */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-white/10 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_370px] lg:divide-x lg:divide-y-0 lg:overflow-hidden">
        {/* LEFT COLUMN: Campaign Worlds & Level Storage */}
        <section
          aria-label="Campaign Worlds and Storage"
          className="flex min-h-0 flex-col bg-[#080f1a]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0c1523] px-6 py-4">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f4efe2]">
                Campaign Worlds &amp; Storage
              </h2>
              <p className="mt-0.5 text-xs text-[#9cb2ca]">
                {worlds.length} of {MAX_CAMPAIGN_WORLDS} world slots ·{' '}
                {storedMapCount} stored · {completedCount} completed
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddEmptyWorld}
              disabled={nextWorldNumber === null || busyId !== null}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#d6ae55]/50 bg-[#132033] px-3.5 py-2 text-xs font-semibold text-[#f6d98a] transition-colors hover:border-[#f6c959] hover:bg-[#1a2d47] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add World Slot</span>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-white/10 px-6 py-2">
            {loading ? (
              <div className="py-12 text-center text-sm text-[#8ca3bc]">
                Loading Campaign storage...
              </div>
            ) : (
              worlds.map((world) => {
                const isEditing = editingWorldId === world.id;
                const isBusy = busyId === world.id;

                return (
                  <article
                    key={world.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleCompleted(world)}
                        disabled={isBusy}
                        title={
                          world.completed
                            ? 'Mark world incomplete'
                            : 'Mark world completed'
                        }
                        aria-label={
                          world.completed
                            ? `Mark World ${world.worldNumber} incomplete`
                            : `Mark World ${world.worldNumber} completed`
                        }
                        className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8ca3bc] transition-colors hover:bg-white/5 hover:text-[#f6c959] cursor-pointer"
                      >
                        {world.completed ? (
                          <CheckCircle2
                            className="h-5 w-5 text-[#7ae8a8]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono-data text-sm font-bold text-[#f6c959] tabular-nums shrink-0">
                            {String(world.worldNumber).padStart(2, '0')}
                          </span>

                          {isEditing ? (
                            <form
                              onSubmit={(e) => handleSaveRename(e, world)}
                              className="flex items-center gap-1.5 min-w-0 flex-1"
                            >
                              <input
                                type="text"
                                value={titleDraft}
                                onChange={(e) =>
                                  setTitleDraft(e.target.value.slice(0, 48))
                                }
                                autoFocus
                                aria-label="World title"
                                className="min-w-0 flex-1 max-w-xs rounded border border-[#f6c959]/70 bg-[#070d16] px-2.5 py-1 text-sm font-semibold text-[#f4f7fa] focus:outline-none"
                              />
                              <button
                                type="submit"
                                aria-label="Save title"
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#f6c959]/60 bg-[#1a2c44] text-[#f6c959] hover:bg-[#233b5c] cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWorldId(null)}
                                aria-label="Cancel rename"
                                className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#121e2f] text-[#b4c5d8] hover:text-white cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </form>
                          ) : (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h3 className="font-display text-base font-bold text-[#f4efe2] truncate">
                                {world.title}
                              </h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWorldId(world.id);
                                  setTitleDraft(world.title);
                                }}
                                aria-label={`Rename ${world.title}`}
                                title="Rename world"
                                className="inline-flex h-6 w-6 items-center justify-center rounded text-[#7f96af] transition-colors hover:bg-white/10 hover:text-[#f6c959] cursor-pointer shrink-0"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#91a7bf]">
                          {world.hasCustomTerrain ? (
                            <>
                              <span className="text-[#a8e6c1]">Stored in Vault</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-data tabular-nums">
                                {world.tribeCount}{' '}
                                {world.tribeCount === 1 ? 'Tribe' : 'Tribes'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-data tabular-nums">
                                {world.treeCount} Trees
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-data tabular-nums">
                                {world.wildmenCount} Wildmen
                              </span>
                            </>
                          ) : (
                            <span>
                              Empty slot — upload a .json or .dat level, or sculpt in the Level Editor
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <select
                            value={world.difficulty}
                            disabled={isBusy}
                            aria-label={`Difficulty for World ${world.worldNumber}`}
                            onChange={(e) =>
                              handleChangeDifficulty(
                                world,
                                e.target.value as CampaignDifficulty,
                              )
                            }
                            className="rounded border border-white/12 bg-[#0d1726] px-1.5 py-0.5 text-[11px] font-medium text-[#dce7f3] focus:border-[#f6c959]/70 focus:outline-none cursor-pointer"
                          >
                            {DIFFICULTIES.map((diff) => (
                              <option key={diff} value={diff}>
                                {diff}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pl-3">
                      {world.hasCustomTerrain ? (
                        <button
                          type="button"
                          onClick={() => handlePlayWorld(world)}
                          disabled={isBusy}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#ffe294]/75 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-3.5 text-xs font-bold text-[#10141c] transition-[filter] duration-150 hover:brightness-110 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => triggerUploadFor(world.id)}
                          disabled={isBusy}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#d6ae55]/60 bg-[#15253a] px-3.5 text-xs font-semibold text-[#f6d98a] transition-colors hover:border-[#f6c959] hover:bg-[#1d324e] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Upload Map</span>
                        </button>
                      )}

                      {world.hasCustomTerrain && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePreviewWorld(world)}
                            disabled={isBusy}
                            title="Open 3D Level Previewer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-[#121e30] px-3 text-xs font-medium text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-[#192a42] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>3D View</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => triggerUploadFor(world.id)}
                            disabled={isBusy}
                            title="Replace stored map file"
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-[#121e30] px-3 text-xs font-medium text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-[#192a42] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Replace</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExportWorld(world)}
                            disabled={isBusy}
                            title="Download .json level file"
                            aria-label={`Export World ${world.worldNumber}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#121e30] text-[#bfd1e3] transition-colors hover:border-[#f6c959]/60 hover:text-[#f6c959] disabled:opacity-45 cursor-pointer shrink-0"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleEditWorld(world)}
                        disabled={isBusy}
                        title="Edit this campaign world in the 3D Level Editor"
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-[#121e30] px-3 text-xs font-medium text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-[#192a42] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Hammer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      {worlds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteWorld(world)}
                          disabled={isBusy}
                          title={`Delete World ${world.worldNumber}`}
                          aria-label={`Delete World ${world.worldNumber}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#e66c6c]/35 bg-[#211218] text-[#ff9f9f] transition-colors hover:border-[#e66c6c]/75 hover:bg-[#331924] disabled:opacity-45 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: AI Training (Pressured Point) & Storage Overview */}
        <aside
          aria-label="AI Training and Storage Overview"
          className="flex min-h-0 flex-col divide-y divide-white/10 bg-[#0b1320] lg:overflow-y-auto"
        >
          {/* AI Training — Pressured Point */}
          <div className="p-5 space-y-3.5">
            <div>
              <h2 className="font-display text-base font-bold tracking-wide text-[#f4efe2]">
                AI Training Arena
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#9cb2ca]">
                Pressured Point is built for Multiplayer matches and solo skirmish practice against AI tribes.
              </p>
            </div>

            <PressuredPointCardPreview
              onOpen3D={() =>
                setPreviewTarget({
                  title: FIRST_LEVEL_NAME,
                  level: createDefaultLevelHeightmap(FIRST_LEVEL_NAME),
                  tribeCount: 4,
                })
              }
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLaunchPressuredPointAI}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-md border border-[#ffe294]/80 bg-gradient-to-b from-[#f3cb60] via-[#dca93c] to-[#be8a24] px-4 py-2 font-display text-sm font-bold tracking-wide text-[#10141c] shadow-md transition-[filter] duration-150 hover:brightness-110 cursor-pointer whitespace-nowrap"
              >
                <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Train vs AI</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setPreviewTarget({
                    title: FIRST_LEVEL_NAME,
                    level: createDefaultLevelHeightmap(FIRST_LEVEL_NAME),
                    tribeCount: 4,
                  })
                }
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#121e30] px-3.5 py-2 text-xs font-semibold text-[#dce7f3] transition-colors hover:border-[#f6c959]/60 hover:bg-[#192a42] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D View</span>
              </button>
            </div>
          </div>

          {/* Campaign Storage Summary */}
          <div className="p-5 space-y-3">
            <h2 className="font-display text-base font-bold tracking-wide text-[#f4efe2]">
              Storage Summary
            </h2>

            <dl className="divide-y divide-white/8 text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#9cb2ca]">Campaign Slots</dt>
                <dd className="font-mono-data font-semibold text-[#eef4fa] tabular-nums">
                  {worlds.length} / {MAX_CAMPAIGN_WORLDS}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#9cb2ca]">Maps Stored in Vault</dt>
                <dd className="font-mono-data font-semibold text-[#f6c959] tabular-nums">
                  {storedMapCount}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#9cb2ca]">Completed Worlds</dt>
                <dd className="font-mono-data font-semibold text-[#7ae8a8] tabular-nums">
                  {completedCount} / {worlds.length}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#9cb2ca]">AI Training Runs</dt>
                <dd className="font-mono-data font-semibold text-[#eef4fa] tabular-nums">
                  {progress.aiTrainingRuns}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#9cb2ca]">Sync Mode</dt>
                <dd className="font-medium text-[#dce7f3]">
                  {cloudSynced ? 'Firestore + Local Vault' : 'Local Vault'}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onOpenLevelEditor}
              className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-[#d6ae55]/45 bg-[#121e30] px-4 py-2 text-xs font-semibold text-[#f4efe2] transition-colors hover:border-[#f6c959] hover:bg-[#1a2c46] cursor-pointer whitespace-nowrap"
            >
              <Hammer className="h-3.5 w-3.5 text-[#f6c959]" aria-hidden="true" />
              <span>Open 3D Level Editor</span>
            </button>
          </div>
        </aside>
      </div>

      {previewTarget && (
        <Level3DPreviewModal
          mapName={previewTarget.title}
          customLevel={previewTarget.level}
          slotColors={[...DEFAULT_SLOT_COLORS]}
          slotEnabled={[
            true,
            previewTarget.tribeCount >= 2,
            previewTarget.tribeCount >= 3,
            previewTarget.tribeCount >= 4,
            previewTarget.tribeCount >= 5,
            previewTarget.tribeCount >= 6,
            previewTarget.tribeCount >= 7,
            previewTarget.tribeCount >= 8,
          ]}
          slotOccupied={[true, false, false, false, false, false, false, false]}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </main>
  );
}
