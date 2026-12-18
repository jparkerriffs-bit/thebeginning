import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BoxSelect,
  ClipboardPaste,
  Compass,
  Copy,
  Crown,
  Download,
  Eraser,
  Flame,
  FlipVertical2,
  Home,
  House,
  Layers,
  Minus,
  MousePointer2,
  Play,
  Redo2,
  RefreshCw,
  RotateCw,
  Shield,
  Square,
  Target,
  Trash2,
  Trees,
  Undo2,
  Upload,
  UserRound,
  Waves,
  X,
} from 'lucide-react';
import { EdgeScrollState } from '../game/cameraController';
import {
  isLevelBuildingModelId,
  LEVEL_BUILDING_MODEL_OPTIONS,
  LevelBuildingModelId,
} from '../game/levelBuildingModels';
import {
  EditorMode,
  EditorPlaceItem,
  EditorStateSnapshot,
  FlattenPreset,
} from '../game/levelEditorEngine';
import { TerraformTool } from '../game/terrain';

interface LevelEditorHudProps {
  editorState: EditorStateSnapshot | null;
  edgeScroll: EdgeScrollState;
  gridVisible: boolean;
  edgeScrollEnabled: boolean;
  notice: string | null;
  loadError: string | null;
  contextLost: boolean;
  onSetMode: (mode: EditorMode) => void;
  onSetTool: (tool: TerraformTool) => void;
  onSetPlaceItem: (item: EditorPlaceItem) => void;
  onSetBuildingModel: (model: LevelBuildingModelId) => void;
  onSetBrushRadius: (radius: number) => void;
  onSetBrushStrength: (strength: number) => void;
  onSetFlattenPreset: (preset: FlattenPreset) => void;
  onClearEntities: () => void;
  onCopyLand: () => void;
  onDeleteLand: () => void;
  onSetPasteMode: (enabled: boolean) => void;
  onRotateLand: () => void;
  onFlipLand: () => void;
  onSetCopyIncludeObjects: (include: boolean) => void;
  onClearLandSelection: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleGrid: () => void;
  onToggleEdgeScroll: () => void;
  onResetSixPlane: () => void;
  onResetBlankOcean: () => void;
  onLoadDatFile: (file: File) => void;
  onSaveAsFirstLevel: () => void;
  editingCampaignWorldLabel?: string | null;
  onSaveToCampaign?: () => void;
  onExportLevel: () => void;
  onExportDat: () => void;
  onPlayLevel: () => void;
  onReturnToMainMenu: () => void;
  onDismissError: () => void;
}

const TOOL_ITEMS: Array<{
  id: TerraformTool;
  label: string;
  hotkey: string;
  accent: string;
  activeBg: string;
}> = [
  {
    id: 'raise',
    label: 'Raise',
    hotkey: '1',
    accent: '#6ef0ab',
    activeBg: 'border-[#6ef0ab] bg-[#163327] text-[#e6fff1]',
  },
  {
    id: 'lower',
    label: 'Lower',
    hotkey: '2',
    accent: '#f27474',
    activeBg: 'border-[#f27474] bg-[#361b1e] text-[#ffe5e5]',
  },
  {
    id: 'plane',
    label: 'Plane',
    hotkey: '3',
    accent: '#b58cff',
    activeBg: 'border-[#b58cff] bg-[#281d3d] text-[#f2e8ff]',
  },
  {
    id: 'flatten',
    label: 'Flatten',
    hotkey: '4',
    accent: '#f6c959',
    activeBg: 'border-[#f6c959] bg-[#332a15] text-[#fff2c2]',
  },
  {
    id: 'smooth',
    label: 'Smooth',
    hotkey: '5',
    accent: '#52d6ff',
    activeBg: 'border-[#52d6ff] bg-[#142d3b] text-[#e0f6ff]',
  },
];

const PLACE_ITEMS: Array<{
  id: EditorPlaceItem;
  label: string;
  accent: string;
  activeBg: string;
}> = [
  {
    id: 'team1_spawn',
    label: 'Black General Spawn',
    accent: '#52d6ff',
    activeBg: 'border-[#52d6ff] bg-[#132c3a] text-[#e0f6ff]',
  },
  {
    id: 'team2_spawn',
    label: 'Crimson General Spawn',
    accent: '#ff5e6c',
    activeBg: 'border-[#ff5e6c] bg-[#381820] text-[#ffe4e8]',
  },
  {
    id: 'team3_spawn',
    label: 'Sunlight General Spawn',
    accent: '#ffd23f',
    activeBg: 'border-[#ffd23f] bg-[#382d12] text-[#fff6cc]',
  },
  {
    id: 'team4_spawn',
    label: 'Green General Spawn',
    accent: '#4ef289',
    activeBg: 'border-[#4ef289] bg-[#123622] text-[#d8ffe6]',
  },
  {
    id: 'team5_spawn',
    label: 'Solar General Spawn',
    accent: '#ff9d2e',
    activeBg: 'border-[#ff9d2e] bg-[#3a2410] text-[#ffecd6]',
  },
  {
    id: 'team6_spawn',
    label: 'Jade General Spawn',
    accent: '#2ee6b8',
    activeBg: 'border-[#2ee6b8] bg-[#10342d] text-[#d8fff5]',
  },
  {
    id: 'team7_spawn',
    label: 'Dreadlord General Spawn',
    accent: '#f0569c',
    activeBg: 'border-[#f0569c] bg-[#381529] text-[#ffe0ee]',
  },
  {
    id: 'team8_spawn',
    label: 'Jotunn General Spawn',
    accent: '#6ee7ff',
    activeBg: 'border-[#6ee7ff] bg-[#112f3d] text-[#e2faff]',
  },
  {
    id: 'team1_general',
    label: 'Black Wizard (General/Shaman)',
    accent: '#f6c959',
    activeBg: 'border-[#f6c959] bg-[#2f2614] text-[#fff2c2]',
  },
  {
    id: 'team2_general',
    label: 'Crimson Shaman',
    accent: '#ff6666',
    activeBg: 'border-[#ff6666] bg-[#3a1919] text-[#ffe4e4]',
  },
  {
    id: 'team3_general',
    label: 'Sunlight Wizard (General/Shaman)',
    accent: '#ffd23f',
    activeBg: 'border-[#ffd23f] bg-[#382d12] text-[#fff6cc]',
  },
  {
    id: 'team4_general',
    label: 'Green Wizard (General/Shaman)',
    accent: '#4ef289',
    activeBg: 'border-[#4ef289] bg-[#123622] text-[#d8ffe6]',
  },
  {
    id: 'team5_general',
    label: 'Solar Warlord (General/Shaman)',
    accent: '#ffb443',
    activeBg: 'border-[#ffb443] bg-[#3a2510] text-[#ffefd6]',
  },
  {
    id: 'team6_general',
    label: 'Jade Oracle (General/Shaman)',
    accent: '#3ef2c6',
    activeBg: 'border-[#3ef2c6] bg-[#10362e] text-[#dbfff6]',
  },
  {
    id: 'team7_general',
    label: 'Iron Dreadlord (General/Shaman)',
    accent: '#f46aa8',
    activeBg: 'border-[#f46aa8] bg-[#38162b] text-[#ffe2f0]',
  },
  {
    id: 'team8_general',
    label: 'Jotunn God of Ice & Snow (General/Shaman)',
    accent: '#7ceaff',
    activeBg: 'border-[#7ceaff] bg-[#123140] text-[#e5fbff]',
  },
  {
    id: 'knight',
    label: 'Brave / Knight',
    accent: '#6ef0ab',
    activeBg: 'border-[#6ef0ab] bg-[#163327] text-[#e6fff1]',
  },
  {
    id: 'wildman',
    label: 'Wildman / Wildmen',
    accent: '#e69f5c',
    activeBg: 'border-[#e69f5c] bg-[#362414] text-[#ffebd6]',
  },
  {
    id: 'fire_giant_spawn',
    label: 'Fire Giant Spawn',
    accent: '#ff6b1a',
    activeBg: 'border-[#ff6b1a] bg-[#3a1a0e] text-[#ffe5d4]',
  },
  {
    id: 'tree',
    label: 'Tree',
    accent: '#58c468',
    activeBg: 'border-[#58c468] bg-[#18331e] text-[#e6ffe9]',
  },
  {
    id: 'hut',
    label: 'Hut',
    accent: '#f6c959',
    activeBg: 'border-[#f6c959] bg-[#332a15] text-[#fff2c2]',
  },
  {
    id: 'building_model',
    label: '3D Building',
    accent: '#e9b86c',
    activeBg: 'border-[#e9b86c] bg-[#332719] text-[#fff0d6]',
  },
  {
    id: 'erase',
    label: 'Erase',
    accent: '#f27474',
    activeBg: 'border-[#f27474] bg-[#361b1e] text-[#ffe5e5]',
  },
];

const FLATTEN_PRESETS: Array<{ id: FlattenPreset; label: string }> = [
  { id: 'lowland', label: 'Lowland (240)' },
  { id: 'midland', label: 'Midland (380)' },
  { id: 'highland', label: 'Highland (540)' },
  { id: 'water', label: 'Water' },
  { id: 'sample', label: 'Match Click' },
];

function ToolIcon({ tool, color }: { tool: TerraformTool; color: string }) {
  if (tool === 'raise') {
    return (
      <ArrowUpFromLine
        className="h-3.5 w-3.5"
        style={{ color }}
        aria-hidden="true"
      />
    );
  }
  if (tool === 'lower') {
    return (
      <ArrowDownToLine
        className="h-3.5 w-3.5"
        style={{ color }}
        aria-hidden="true"
      />
    );
  }
  if (tool === 'plane') {
    return <Square className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (tool === 'flatten') {
    return (
      <Minus className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />
    );
  }
  return <Waves className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
}

function PlaceItemIcon({
  item,
  color,
}: {
  item: EditorPlaceItem;
  color: string;
}) {
  if (
    item === 'team1_spawn' ||
    item === 'team2_spawn' ||
    item === 'team3_spawn' ||
    item === 'team4_spawn' ||
    item === 'team5_spawn' ||
    item === 'team6_spawn' ||
    item === 'team7_spawn' ||
    item === 'team8_spawn'
  ) {
    return <Target className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (
    item === 'team1_general' ||
    item === 'team2_general' ||
    item === 'team3_general' ||
    item === 'team4_general' ||
    item === 'team5_general' ||
    item === 'team6_general' ||
    item === 'team7_general' ||
    item === 'team8_general'
  ) {
    return <Crown className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (item === 'knight') {
    return <Shield className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (item === 'wildman') {
    return <UserRound className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (item === 'fire_giant_spawn') {
    return <Flame className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (item === 'tree') {
    return <Trees className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (item === 'hut') {
    return <House className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  if (item === 'building_model') {
    return <Home className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
  }
  return <Eraser className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />;
}

export function LevelEditorHud({
  editorState,
  edgeScroll,
  edgeScrollEnabled,
  notice,
  loadError,
  contextLost,
  onSetMode,
  onSetTool,
  onSetPlaceItem,
  onSetBuildingModel,
  onSetBrushRadius,
  onSetBrushStrength,
  onSetFlattenPreset,
  onClearEntities,
  onCopyLand,
  onDeleteLand,
  onSetPasteMode,
  onRotateLand,
  onFlipLand,
  onSetCopyIncludeObjects,
  onClearLandSelection,
  onUndo,
  onRedo,
  onToggleEdgeScroll,
  onResetSixPlane,
  onResetBlankOcean,
  onLoadDatFile,
  onSaveAsFirstLevel,
  editingCampaignWorldLabel,
  onSaveToCampaign,
  onExportLevel,
  onExportDat,
  onPlayLevel,
  onReturnToMainMenu,
  onDismissError,
}: LevelEditorHudProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      setMenuOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLoadDatFile(file);
    }
    e.target.value = '';
    setMenuOpen(false);
  };

  const activeMode: EditorMode = editorState?.mode ?? 'sculpt';
  const activeTool: TerraformTool = editorState?.tool ?? 'raise';
  const activePlaceItem: EditorPlaceItem =
    editorState?.placeItem ?? 'team1_spawn';
  const brushRadius = editorState?.brushRadius ?? 6;
  const brushStrength = editorState?.brushStrength ?? 0.65;
  const flattenPreset = editorState?.flattenPreset ?? 'sample';
  const flattenTargetWord = editorState?.flattenTargetWord ?? 240;
  const counts = editorState?.entityCounts;

  const totalPlacedCount = counts
    ? (counts.hasTeam1Spawn ? 1 : 0) +
      (counts.hasTeam2Spawn ? 1 : 0) +
      (counts.hasTeam3Spawn ? 1 : 0) +
      (counts.hasTeam4Spawn ? 1 : 0) +
      (counts.hasTeam5Spawn ? 1 : 0) +
      (counts.hasTeam6Spawn ? 1 : 0) +
      (counts.hasTeam7Spawn ? 1 : 0) +
      (counts.hasTeam8Spawn ? 1 : 0) +
      (counts.hasTeam1General ? 1 : 0) +
      (counts.hasTeam2General ? 1 : 0) +
      (counts.hasTeam3General ? 1 : 0) +
      (counts.hasTeam4General ? 1 : 0) +
      (counts.hasTeam5General ? 1 : 0) +
      (counts.hasTeam6General ? 1 : 0) +
      (counts.hasTeam7General ? 1 : 0) +
      (counts.hasTeam8General ? 1 : 0) +
      counts.knights +
      counts.wildmen +
      counts.fireGiantSpawns +
      counts.trees +
      counts.huts +
      counts.levelBuildings
    : 0;

  const getPlaceBadge = (item: EditorPlaceItem): string | null => {
    if (!counts) return null;
    if (item === 'team1_spawn') return counts.hasTeam1Spawn ? '✓' : null;
    if (item === 'team2_spawn') return counts.hasTeam2Spawn ? '✓' : null;
    if (item === 'team3_spawn') return counts.hasTeam3Spawn ? '✓' : null;
    if (item === 'team4_spawn') return counts.hasTeam4Spawn ? '✓' : null;
    if (item === 'team5_spawn') return counts.hasTeam5Spawn ? '✓' : null;
    if (item === 'team6_spawn') return counts.hasTeam6Spawn ? '✓' : null;
    if (item === 'team7_spawn') return counts.hasTeam7Spawn ? '✓' : null;
    if (item === 'team8_spawn') return counts.hasTeam8Spawn ? '✓' : null;
    if (item === 'team1_general') return counts.hasTeam1General ? '✓' : null;
    if (item === 'team2_general') return counts.hasTeam2General ? '✓' : null;
    if (item === 'team3_general') return counts.hasTeam3General ? '✓' : null;
    if (item === 'team4_general') return counts.hasTeam4General ? '✓' : null;
    if (item === 'team5_general') return counts.hasTeam5General ? '✓' : null;
    if (item === 'team6_general') return counts.hasTeam6General ? '✓' : null;
    if (item === 'team7_general') return counts.hasTeam7General ? '✓' : null;
    if (item === 'team8_general') return counts.hasTeam8General ? '✓' : null;
    if (item === 'knight') return counts.knights > 0 ? String(counts.knights) : null;
    if (item === 'wildman') return counts.wildmen > 0 ? String(counts.wildmen) : null;
    if (item === 'fire_giant_spawn') {
      return counts.fireGiantSpawns > 0 ? String(counts.fireGiantSpawns) : null;
    }
    if (item === 'tree') return counts.trees > 0 ? String(counts.trees) : null;
    if (item === 'hut') return counts.huts > 0 ? String(counts.huts) : null;
    if (item === 'building_model') {
      return counts.levelBuildings > 0 ? String(counts.levelBuildings) : null;
    }
    return null;
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.dat,application/json,application/octet-stream"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Subtle directional edge-scroll border indicators */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#f6c959]/35 to-transparent transition-opacity duration-150 ${
          edgeScroll.left ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#f6c959]/35 to-transparent transition-opacity duration-150 ${
          edgeScroll.right ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-[#f6c959]/35 to-transparent transition-opacity duration-150 ${
          edgeScroll.top ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-[#f6c959]/35 to-transparent transition-opacity duration-150 ${
          edgeScroll.bottom ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Compact Top-Left Action Bar */}
      <div
        role="toolbar"
        aria-label="Level editor actions"
        className="fixed top-5 left-6 z-30 flex items-center gap-1.5 rounded-lg border border-white/14 bg-[#0e161ef0] px-2 py-1.5 shadow-xl"
      >
        <button
          type="button"
          onClick={onReturnToMainMenu}
          title="Return to menu"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#162330] px-2.5 py-1.5 text-xs font-medium text-[#e4edf5] hover:bg-[#223548] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959]"
        >
          <Home className="h-3.5 w-3.5 text-[#9fb5c9]" aria-hidden="true" />
          <span>Menu</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-white/12" aria-hidden="true" />

        <button
          type="button"
          onClick={onUndo}
          disabled={!editorState?.canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="inline-flex items-center justify-center rounded-md border border-white/12 bg-[#162330] p-1.5 text-[#e4edf5] hover:bg-[#223548] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959]"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!editorState?.canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className="inline-flex items-center justify-center rounded-md border border-white/12 bg-[#162330] p-1.5 text-[#e4edf5] hover:bg-[#223548] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959]"
        >
          <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-white/12" aria-hidden="true" />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Load exported level (.json) or heightmap (.dat)"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#162330] px-2.5 py-1.5 text-xs font-medium text-[#e4edf5] hover:bg-[#223548] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959]"
        >
          <Upload className="h-3.5 w-3.5 text-[#52d6ff]" aria-hidden="true" />
          <span>Load</span>
        </button>

        <button
          type="button"
          onClick={onExportLevel}
          title="Export full level file (.json) with terrain and placed objects"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#162330] px-2.5 py-1.5 text-xs font-medium text-[#e4edf5] hover:bg-[#223548] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959]"
        >
          <Download className="h-3.5 w-3.5 text-[#6ef0ab]" aria-hidden="true" />
          <span>Export</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-white/12" aria-hidden="true" />

        <button
          type="button"
          onClick={onPlayLevel}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#f6c959] px-3 py-1.5 text-xs font-semibold text-[#111922] hover:bg-[#ffd670] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>Play Level</span>
        </button>
      </div>

      {/* Escape Menu Overlay (Map & Viewport Options) */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Level editor menu"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              setMenuOpen(false);
            }
          }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#091119]/70 p-6"
        >
          <div className="w-72 rounded-xl border border-white/16 bg-[#0e161ef8] p-2 shadow-2xl">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-display text-base font-bold tracking-wide text-[#f4f7fa]">
                Editor Menu
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-1 text-[#9fb5c9] hover:bg-[#1a2a3a] hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="my-1 border-t border-white/10" />

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={edgeScrollEnabled}
              onClick={onToggleEdgeScroll}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-2.5">
                <MousePointer2
                  className="h-4 w-4 text-[#9fb5c9]"
                  aria-hidden="true"
                />
                <span>Edge Scroll</span>
              </span>
              <span
                className={`font-mono-data text-[11px] ${
                  edgeScrollEnabled ? 'text-[#f6c959]' : 'text-[#7c90a4]'
                }`}
              >
                {edgeScrollEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <div className="my-1 border-t border-white/10" />

            <button
              type="button"
              onClick={() => {
                onResetSixPlane();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-4 w-4 text-[#9fb5c9]" aria-hidden="true" />
              <span>Reset to Pressured Point (Level 1)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetBlankOcean();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Waves className="h-4 w-4 text-[#52d6ff]" aria-hidden="true" />
              <span>Blank Ocean Canvas</span>
            </button>

            <div className="my-1 border-t border-white/10" />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-[#52d6ff]" aria-hidden="true" />
              <span>Load Level (.json / .dat)</span>
            </button>

            {onSaveToCampaign && (
              <button
                type="button"
                onClick={() => {
                  onSaveToCampaign();
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#7ae8a8] hover:bg-[#142820] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Compass className="h-4 w-4 text-[#7ae8a8]" aria-hidden="true" />
                <span>
                  {editingCampaignWorldLabel
                    ? `Save to ${editingCampaignWorldLabel}`
                    : 'Save to Campaign Storage'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onSaveAsFirstLevel();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#f6c959] hover:bg-[#232b1c] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Crown className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
              <span>Set as Level 1</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onExportLevel();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#6ef0ab]" aria-hidden="true" />
              <span>Export Level (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onExportDat();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#9fb5c9]" aria-hidden="true" />
              <span>Export Heightmap (.dat)</span>
            </button>

            <div className="my-1 border-t border-white/10" />

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onReturnToMainMenu();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="h-4 w-4 text-[#9fb5c9]" aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      )}

      {/* Transient Top Notice */}
      {notice && (
        <div className="pointer-events-none fixed top-5 left-1/2 z-25 -translate-x-1/2">
          <div className="rounded-lg border border-[#f6c959]/45 bg-[#121c26f2] px-4 py-2 text-xs font-medium text-[#f8e7b8] shadow-xl whitespace-nowrap">
            {notice}
          </div>
        </div>
      )}

      {/* Inline File Import Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="fixed top-20 left-6 z-30 max-w-sm rounded-lg border border-[#e86b6b]/45 bg-[#2a1518f5] px-4 py-3 text-xs text-[#ffdede] shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={onDismissError}
              className="text-[#ffb0b0] hover:text-white font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* WebGL Context-Lost Fallback Notice */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0e1720]/95 p-6"
        >
          <div className="max-w-md rounded-xl border border-white/15 bg-[#15212d] p-6 text-center shadow-xl">
            <h2 className="font-display text-2xl font-bold text-white">
              Graphics Context Paused
            </h2>
            <p className="mt-2 text-sm text-[#b7c7d6]">
              The 3D WebGL context was interrupted by the browser. Waiting for
              automatic restoration, or reload the page to resume.
            </p>
          </div>
        </div>
      )}

      {/* Bottom-Center Level Editor Dock */}
      <aside
        aria-label="Level editor controls"
        className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 w-[min(1120px,96vw)] rounded-xl border border-white/14 bg-[#0e161ef0] px-4 py-2.5 shadow-2xl"
      >
        {/* Mode Switcher Row + Quiet Elevation Readout */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div
            role="tablist"
            aria-label="Editor mode"
            className="flex items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'sculpt'}
              onClick={() => onSetMode('sculpt')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeMode === 'sculpt'
                  ? 'border-[#f6c959] bg-[#332a15] text-[#fff2c2]'
                  : 'border-white/12 bg-[#162330] text-[#c7d8e8] hover:bg-[#223548]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sculpt Terrain</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'place'}
              onClick={() => onSetMode('place')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeMode === 'place'
                  ? 'border-[#52d6ff] bg-[#132c3a] text-[#e0f6ff]'
                  : 'border-white/12 bg-[#162330] text-[#c7d8e8] hover:bg-[#223548]'
              }`}
            >
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Place Objects</span>
              {totalPlacedCount > 0 && (
                <span className="font-mono-data text-[10px] text-[#f6c959] tabular-nums">
                  ({totalPlacedCount})
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'select'}
              onClick={() => onSetMode('select')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeMode === 'select'
                  ? 'border-[#6ef0ab] bg-[#143326] text-[#e6fff1]'
                  : 'border-white/12 bg-[#162330] text-[#c7d8e8] hover:bg-[#223548]'
              }`}
            >
              <BoxSelect className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Select &amp; Copy Land</span>
              {editorState?.clipboardSizeText && (
                <span className="font-mono-data text-[10px] text-[#52d6ff] tabular-nums">
                  ({editorState.clipboardSizeText})
                </span>
              )}
            </button>

            {activeMode === 'place' && totalPlacedCount > 0 && (
              <button
                type="button"
                onClick={onClearEntities}
                title="Clear all placed objects"
                className="ml-1 inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#23191d] px-2 py-1 text-[11px] font-medium text-[#f2a6a6] hover:bg-[#382127] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#9cb0c2] whitespace-nowrap">
            {editorState?.hoveredWord !== null &&
            editorState?.hoveredWord !== undefined ? (
              <>
                <span className="font-mono-data text-[#e6f0fa] tabular-nums">
                  Elev {editorState.hoveredWord}
                </span>
                <span aria-hidden="true">·</span>
                <span>{editorState.hoveredZone ?? 'Terrain'}</span>
              </>
            ) : activeMode === 'select' ? (
              <span>
                {editorState?.pasteMode
                  ? 'Left-click to paste · R rotate · F flip N/S · Right-click cancel'
                  : 'Drag to select land · Ctrl+C copy · Del delete · Ctrl+V paste'}
              </span>
            ) : activeMode === 'place' ? (
              <span>Left-click to place · Right-click to remove · Esc for Menu</span>
            ) : (
              <span>Left-click sculpt · Right-click lower · Esc for Menu</span>
            )}
          </div>
        </div>

        {/* Sculpt Mode Controls */}
        {activeMode === 'sculpt' ? (
          <>
            {(activeTool === 'plane' || activeTool === 'flatten') && (
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-medium text-[#9eb4c8]">
                    {activeTool === 'plane' ? 'Plane Height' : 'Target Elevation'}
                  </span>
                  {FLATTEN_PRESETS.map((preset) => {
                    const selected = flattenPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSetFlattenPreset(preset.id)}
                        aria-pressed={selected}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          selected
                            ? activeTool === 'plane'
                              ? 'border-[#b58cff] bg-[#281d3d] text-[#f2e8ff]'
                              : 'border-[#f6c959] bg-[#332a15] text-[#fff2c2]'
                            : 'border-white/12 bg-[#162330] text-[#dce6f0] hover:bg-[#223548]'
                        }`}
                      >
                        {preset.id === 'sample'
                          ? `${preset.label} (${flattenTargetWord})`
                          : preset.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-[#8fa6bc]">
                  Alt + Right-click to sample height
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Terraform Tool Selector */}
              <div
                role="radiogroup"
                aria-label="Terraform tool"
                className="flex flex-wrap items-center gap-1.5"
              >
                {TOOL_ITEMS.map((item) => {
                  const isSelected = activeTool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => onSetTool(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959] ${
                        isSelected
                          ? item.activeBg
                          : 'border-white/12 bg-[#162330] text-[#dce6f0] hover:bg-[#223548]'
                      }`}
                    >
                      <ToolIcon tool={item.id} color={item.accent} />
                      <span>{item.label}</span>
                      <span className="font-mono-data text-[10px] text-[#8ba2b8]">
                        [{item.hotkey}]
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Brush Size & Strength Sliders */}
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-[#c7d8e8]">
                  <span className="whitespace-nowrap">Size</span>
                  <input
                    type="range"
                    min={2}
                    max={18}
                    step={0.5}
                    value={brushRadius}
                    onChange={(e) =>
                      onSetBrushRadius(parseFloat(e.target.value))
                    }
                    className="h-1.5 w-24 accent-[#f6c959] cursor-pointer"
                    aria-label="Brush size"
                  />
                  <span className="w-8 font-mono-data text-[11px] text-[#f6c959] tabular-nums">
                    {brushRadius.toFixed(1)}
                  </span>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#c7d8e8]">
                  <span className="whitespace-nowrap">Power</span>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={brushStrength}
                    onChange={(e) =>
                      onSetBrushStrength(parseFloat(e.target.value))
                    }
                    className="h-1.5 w-24 accent-[#f6c959] cursor-pointer"
                    aria-label="Brush strength"
                  />
                  <span className="w-9 font-mono-data text-[11px] text-[#f6c959] tabular-nums">
                    {Math.round(brushStrength * 100)}%
                  </span>
                </label>
              </div>
            </div>
          </>
        ) : activeMode === 'place' ? (
          /* Place Objects Mode Controls */
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="radiogroup"
              aria-label="Placeable objects"
              className="flex flex-wrap items-center gap-1.5"
            >
              {PLACE_ITEMS.map((item) => {
                const isSelected = activePlaceItem === item.id;
                const badge = getPlaceBadge(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onSetPlaceItem(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52d6ff] ${
                      isSelected
                        ? item.activeBg
                        : 'border-white/12 bg-[#162330] text-[#dce6f0] hover:bg-[#223548]'
                    }`}
                  >
                    <PlaceItemIcon item={item.id} color={item.accent} />
                    <span>{item.label}</span>
                    {badge && (
                      <span className="font-mono-data text-[10px] text-[#f6c959] tabular-nums">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {activePlaceItem === 'building_model' && (
              <label className="flex items-center gap-2 text-xs font-semibold text-[#dce6f0]">
                <span>Uploaded model</span>
                <select
                  value={editorState?.buildingModel ?? 'hut1_blue'}
                  onChange={(event) => {
                    if (isLevelBuildingModelId(event.target.value)) {
                      onSetBuildingModel(event.target.value);
                    }
                  }}
                  className="max-w-64 rounded-md border border-white/15 bg-[#162330] px-2 py-1.5 text-xs text-[#e6edf3] focus-visible:outline-2 focus-visible:outline-[#52d6ff]"
                  aria-label="Uploaded 3D building model"
                >
                  {LEVEL_BUILDING_MODEL_OPTIONS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        ) : (
          /* Select / Copy / Paste Land Controls */
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSetPasteMode(false)}
                aria-pressed={!editorState?.pasteMode}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  !editorState?.pasteMode
                    ? 'border-[#f6c959] bg-[#332a15] text-[#fff2c2]'
                    : 'border-white/12 bg-[#162330] text-[#dce6f0] hover:bg-[#223548]'
                }`}
              >
                <BoxSelect className="h-3.5 w-3.5 text-[#f6c959]" aria-hidden="true" />
                <span>Select Area</span>
                {editorState?.selectionSizeText && (
                  <span className="font-mono-data text-[10px] text-[#f6c959] tabular-nums">
                    {editorState.selectionSizeText}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onCopyLand}
                disabled={!editorState?.hasLandSelection}
                title="Copy selected land region (Ctrl+C)"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/14 bg-[#162330] px-2.5 py-1.5 text-xs font-semibold text-[#eef4fa] hover:bg-[#223548] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-[#6ef0ab]" aria-hidden="true" />
                <span>Copy Land</span>
                <span className="font-mono-data text-[10px] text-[#8ba2b8]">
                  [Ctrl+C]
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSetPasteMode(!editorState?.pasteMode)}
                disabled={!editorState?.hasLandClipboard}
                aria-pressed={Boolean(editorState?.pasteMode)}
                title="Paste copied land onto map (Ctrl+V)"
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer ${
                  editorState?.pasteMode
                    ? 'border-[#52d6ff] bg-[#132c3a] text-[#e0f6ff]'
                    : 'border-white/14 bg-[#162330] text-[#eef4fa] hover:bg-[#223548]'
                }`}
              >
                <ClipboardPaste
                  className="h-3.5 w-3.5 text-[#52d6ff]"
                  aria-hidden="true"
                />
                <span>Paste Land</span>
                <span className="font-mono-data text-[10px] text-[#8ba2b8]">
                  [Ctrl+V]
                </span>
              </button>

              <button
                type="button"
                onClick={onDeleteLand}
                disabled={!editorState?.hasLandSelection}
                title="Delete selected land to ocean water (Delete / Backspace)"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/14 bg-[#24161a] px-2.5 py-1.5 text-xs font-semibold text-[#ffd9dc] hover:bg-[#381d23] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 text-[#f27474]" aria-hidden="true" />
                <span>Delete Land</span>
                <span className="font-mono-data text-[10px] text-[#c78f96]">
                  [Del]
                </span>
              </button>

              <div className="mx-0.5 h-5 w-px bg-white/12" aria-hidden="true" />

              <button
                type="button"
                onClick={onRotateLand}
                disabled={!editorState?.hasLandClipboard}
                title="Rotate copied land 90° clockwise (R)"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#162330] px-2.5 py-1.5 text-xs font-medium text-[#dce6f0] hover:bg-[#223548] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#f6c959]" aria-hidden="true" />
                <span>Rotate 90°</span>
              </button>

              <button
                type="button"
                onClick={onFlipLand}
                disabled={!editorState?.hasLandClipboard}
                title="Mirror copied land North-to-South for opposing bases (F)"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#162330] px-2.5 py-1.5 text-xs font-medium text-[#dce6f0] hover:bg-[#223548] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <FlipVertical2
                  className="h-3.5 w-3.5 text-[#b58cff]"
                  aria-hidden="true"
                />
                <span>Flip N/S</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#c7d8e8] cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={editorState?.copyIncludeObjects ?? true}
                  onChange={(e) => onSetCopyIncludeObjects(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#6ef0ab] cursor-pointer"
                />
                <span>Include Trees &amp; Huts</span>
              </label>

              {(editorState?.hasLandSelection || editorState?.pasteMode) && (
                <button
                  type="button"
                  onClick={onClearLandSelection}
                  className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#23191d] px-2 py-1 text-[11px] font-medium text-[#f2a6a6] hover:bg-[#382127] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
