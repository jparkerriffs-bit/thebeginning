import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  Axe,
  Bell,
  DoorClosed,
  DoorOpen,
  Download,
  Eye,
  Fence,
  Flame,
  Home,
  LogOut,
  Mountain,
  MousePointer2,
  Music,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Timer,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  formatCountdownClock,
  formatSpeedrunTime,
} from '../game/armageddonChallenge';
import type { SubmitArmageddonRunResult } from '../services/armageddonLeaderboardService';
import { EdgeScrollState } from '../game/cameraController';
import {
  FENCE_WOOD_COST,
  FIREWARRIOR_HUT_WOOD_COST,
  GATE_WOOD_COST,
  GUARD_TOWER_WOOD_COST,
  HUT_WOOD_COST,
  SpellId,
  WARRIOR_HUT_WOOD_COST,
} from '../game/constants';
import { GeneralSnapshot, RivalTeamId } from '../game/general';
import {
  BuildingKind,
  BuildingTeam,
  GuardTowerGarrisonRole,
  HutHoverSnapshot,
  SelectedHutSnapshot,
} from '../game/huts';
import { FollowerCategory, TribeSnapshot } from '../game/knight';
import {
  MinimapSnapshot,
  PlacementSnapshot,
  SelectionBoxState,
} from '../game/rtsEngine';
import { WoodHoverSnapshot } from '../game/trees';
import type { MonumentSnapshot } from '../game/worship';
import { BuildPanel } from './BuildPanel';
import { GeneralPortraitSprite } from './GeneralPortraitSprite';
import { Minimap } from './Minimap';
import { PopulationPanel } from './PopulationPanel';
import { SpellPanel } from './SpellPanel';
import { SpellHotkeyEditor } from './SpellHotkeyEditor';
import { UnitSelectorStrip } from './UnitSelectorStrip';

interface GameHudProps {
  tribe: TribeSnapshot | null;
  general: GeneralSnapshot | null;
  minimap: MinimapSnapshot | null;
  hoveredHut: HutHoverSnapshot | null;
  hoveredWood: WoodHoverSnapshot | null;
  selectedHut: SelectedHutSnapshot | null;
  monuments: MonumentSnapshot[];
  onPrayAtMonument: (monumentId: string) => void;
  onFocusMonument: (monumentId: string | null) => void;
  placement: PlacementSnapshot;
  selectionBox: SelectionBoxState | null;
  notice: string | null;
  loadError: string | null;
  edgeScroll: EdgeScrollState;
  gridVisible: boolean;
  edgeScrollEnabled: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  contextLost: boolean;
  onToggleGrid: () => void;
  onToggleEdgeScroll: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onFocusPrimary: () => void;
  onFocusWorld: (x: number, z: number) => void;
  onSelectGeneral: () => void;
  onZoomToGeneral: () => void;
  onSelectSpell: (spellId: SpellId | null) => void;
  onToggleSpellCharging: (spellId: SpellId) => void;
  onTriggerSpellParry?: () => void;
  armageddonSubmitResult?: SubmitArmageddonRunResult | null;
  onOpenArmageddonLeaderboard?: () => void;
  onToggleGuard: () => void;
  onTriggerCallToArms?: () => void;
  onToggleCirclePatrol: () => void;
  onSetPlacementKind: (kind: BuildingKind | null) => void;
  onRotatePlacement: () => void;
  onEjectFromHut: (
    hutId?: string,
    occupantId?: string,
    ejectAll?: boolean,
  ) => void;
  onToggleGateOpen: (buildingId?: string) => void;
  onDismantleHut: (hutId?: string) => void;
  onHoverCardPinChange: (pinned: boolean) => void;
  onSelectFollowersByCategory: (
    category: FollowerCategory,
    mode?: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect',
    additive?: boolean,
  ) => void;
  onFocusFollowersByCategory?: (
    category: FollowerCategory,
    mode?: 'all' | 'selected' | 'idle' | 'inHut' | 'working',
  ) => void;
  onEjectFollowerByCategory: (category: FollowerCategory) => void;
  onToggleTeamAlliance: (team: RivalTeamId) => void;
  onFocusTeam: (team: 1 | RivalTeamId) => void;
  onExportDat: () => void;
  onImportDatFile: (file: File) => void;
  onRestartWorld: () => void;
  onOpenLevelEditor: () => void;
  onReturnToMainMenu: () => void;
  onDismissError: () => void;
  onNotify?: (message: string) => void;
  spectatorInfo?: { playerName: string; mapName: string } | null;
}

const HUT_STAGE_LABELS: Record<0 | 1 | 2 | 3, string> = {
  0: 'Hut Plan',
  1: 'Small Hut',
  2: 'Medium Hut',
  3: 'Large Hut',
};

function getBuildingTitle(
  kind: BuildingKind,
  stage: 0 | 1 | 2 | 3,
  team: BuildingTeam = 1,
): string {
  const teamPrefix =
    team === 2
      ? 'Red Tribe '
      : team === 3
        ? 'Sunlight Tribe '
        : team === 4
          ? 'Green Tribe '
          : team === 5
            ? 'Solar Tribe '
            : team === 6
              ? 'Jade Tribe '
              : team === 7
                ? 'Iron Dreadlord '
                : team === 8
                  ? 'Jotunn Tribe '
                  : '';
  if (kind === 'guard_tower') {
    if (stage === 0) return 'Guard Tower Plan';
    return `${teamPrefix}Guard Tower`;
  }
  if (kind === 'warrior_hut') {
    if (stage === 0) return 'Warrior Hut Plan';
    return `${teamPrefix}Warrior Training Hut`;
  }
  if (kind === 'firewarrior_hut') {
    if (stage === 0) return 'Firewarrior Hut Plan';
    return `${teamPrefix}Firewarrior Training Hut`;
  }
  if (kind === 'fence') return stage === 0 ? 'Fence Plan' : 'Palisade Fence';
  if (kind === 'gate') return stage === 0 ? 'Gate Plan' : 'Tribal Gate';
  const baseHut = HUT_STAGE_LABELS[stage];
  if (stage > 0 && teamPrefix) return `${teamPrefix}${baseHut}`;
  return baseHut;
}

function getRoleLabel(
  role: GuardTowerGarrisonRole | null,
  generalName = 'Black Wizard',
): string {
  if (role === 'general') return generalName;
  if (role === 'warrior') return 'Warrior';
  if (role === 'firewarrior') return 'Firewarrior';
  return 'Knight';
}

export function GameHud({
  tribe,
  general,
  minimap,
  hoveredHut,
  hoveredWood,
  selectedHut,
  monuments,
  onPrayAtMonument,
  onFocusMonument,
  placement,
  selectionBox,
  notice,
  loadError,
  edgeScroll,
  edgeScrollEnabled,
  soundEnabled,
  musicEnabled,
  contextLost,
  onToggleEdgeScroll,
  onToggleSound,
  onToggleMusic,
  onFocusPrimary,
  onFocusWorld,
  onSelectGeneral,
  onZoomToGeneral,
  onSelectSpell,
  onToggleSpellCharging,
  onTriggerSpellParry,
  armageddonSubmitResult = null,
  onOpenArmageddonLeaderboard,
  onToggleGuard,
  onTriggerCallToArms,
  onSetPlacementKind,
  onRotatePlacement,
  onEjectFromHut,
  onToggleGateOpen,
  onDismantleHut,
  onHoverCardPinChange,
  onSelectFollowersByCategory,
  onFocusFollowersByCategory,
  onEjectFollowerByCategory,
  onToggleTeamAlliance,
  onFocusTeam,
  onExportDat,
  onImportDatFile,
  onRestartWorld,
  onOpenLevelEditor,
  onReturnToMainMenu,
  onDismissError,
  onNotify,
  spectatorInfo = null,
}: GameHudProps) {
  const isSpectator = Boolean(spectatorInfo);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeDockTab, setActiveDockTab] = useState<
    'build' | 'spells' | 'population'
  >('spells');
  const [hoveredTribeBar, setHoveredTribeBar] = useState<
    1 | RivalTeamId | null
  >(null);
  const [dismantleArmedId, setDismantleArmedId] = useState<string | null>(null);
  const computeDockLayout = () => {
    if (typeof window === 'undefined') {
      return { dockW: 260, minimapH: 148, uiScale: 1.26 };
    }
    const availH = Math.max(420, window.innerHeight - 8);
    // Exact stacked height at scale s = dockW / 206:
    // minimap (117.4*s) + tabs (26*s) + header (46.5*s + 18) + unitStrip (55*s + 12) + spellPanel (405*s) + 4 gaps (16)
    // = 650*s + 46 — solving for s lets the 3x6 square-tile SpellPanel touch the bottom cleanly at every resolution
    const exactScale = Math.max(0.62, (availH - 46) / 650);
    // Safety cap only for ultra-narrow portrait windows (never clips 16:9, 16:10, or 4:3)
    const maxWidthScale = Math.max(0.75, (window.innerWidth * 0.28) / 206);
    const uiScale = Math.min(exactScale, maxWidthScale);
    const dockW = Math.round(Math.max(150, 206 * uiScale));
    const minimapH = Math.round(Math.max(82, dockW * 0.57));
    return { dockW, minimapH, uiScale };
  };

  const [dockLayout, setDockLayout] = useState(computeDockLayout);

  useEffect(() => {
    const onResize = () => setDockLayout(computeDockLayout());
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
    };
  }, []);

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
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportDatFile(file);
    }
    e.target.value = '';
    setMenuOpen(false);
  };

  const selectedKnight = tribe?.selectedKnight ?? null;
  const generalSelected = Boolean(general?.selected && general.status === 'alive');
  const placementKind = placement.kind;
  const focusedMonument = monuments.find((m) => m.focused) ?? null;
  const visibleMonuments = focusedMonument
    ? [focusedMonument]
    : monuments.filter((m) => m.praying).slice(0, 4);
  const localShaman =
    general?.spriteVariant === 'blue' ||
    general?.spriteVariant === 'black_wizard' ||
    general?.spriteVariant === 'red';

  // Automatically surface the matching tab when arming a building plan or spell via hotkeys,
  // while keeping the dock permanently open and freely switchable via the top tabs.
  useEffect(() => {
    if (placementKind !== null) {
      setActiveDockTab('build');
    }
  }, [placementKind]);

  useEffect(() => {
    if (general?.activeSpell) {
      setActiveDockTab('spells');
    }
  }, [general?.activeSpell]);

  useEffect(() => {
    setDismantleArmedId(null);
  }, [selectedHut?.id]);

  useEffect(() => {
    if (!dismantleArmedId) return;
    const t = window.setTimeout(() => setDismantleArmedId(null), 4000);
    return () => window.clearTimeout(t);
  }, [dismantleArmedId]);

  const { dockW, minimapH, uiScale } = dockLayout;
  const tabFontSize = Math.max(8, Math.round(10.5 * uiScale));
  const tabIconSize = Math.max(10, Math.round(13.5 * uiScale));
  const tabPadY = Math.max(4, Math.round(5.5 * uiScale));
  const portraitSize = Math.max(32, Math.round(42 * uiScale));
  const portraitImgSize = Math.max(28, Math.round(38 * uiScale));
  const globeIconSize = Math.max(20, Math.round(26 * uiScale));
  const hpBarH = Math.max(3, Math.round(4.5 * uiScale));
  const tribeBarH = Math.max(
    8,
    Math.floor((portraitSize + hpBarH + 3 - 6) / 4),
  );
  const tribeBarFontSize = Math.max(6.5, Math.round(7.4 * uiScale));
  const generalHpPct =
    general && general.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((general.hp / general.maxHp) * 100)))
      : 0;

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

      {/* Transparent Left-Click-and-Hold Multi-Unit Drag Selector */}
      {selectionBox && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-30 border border-[#72f2b0]/90 bg-[#5ae69f]/16 shadow-[0_0_14px_rgba(90,230,159,0.28)]"
          style={{
            left: `${Math.round(selectionBox.left)}px`,
            top: `${Math.round(selectionBox.top)}px`,
            width: `${Math.round(selectionBox.width)}px`,
            height: `${Math.round(selectionBox.height)}px`,
          }}
        >
          <span className="absolute -top-px -left-px h-2 w-2 border-t-2 border-l-2 border-[#b9ffd9]" />
          <span className="absolute -top-px -right-px h-2 w-2 border-t-2 border-r-2 border-[#b9ffd9]" />
          <span className="absolute -bottom-px -left-px h-2 w-2 border-b-2 border-l-2 border-[#b9ffd9]" />
          <span className="absolute -bottom-px -right-px h-2 w-2 border-b-2 border-r-2 border-[#b9ffd9]" />
          {selectionBox.matchCount > 0 && (
            <span className="absolute right-1.5 bottom-1 rounded bg-[#0c151de0] px-1.5 py-0.5 font-mono-data text-[10px] font-semibold text-[#8bf7be]">
              {selectionBox.matchCount}{' '}
              {selectionBox.matchCount === 1 ? 'unit' : 'units'}
            </span>
          )}
        </div>
      )}

      {/* Floating Hut / Training Hut / Guard Tower Right-Click Populous-Style Occupants Sprite Bar */}
      {hoveredHut && (
        <div
          onPointerEnter={() => onHoverCardPinChange(true)}
          onPointerLeave={() => onHoverCardPinChange(false)}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="pointer-events-auto fixed z-25 -translate-x-1/2 -translate-y-full select-none"
          style={{
            left: `${Math.round(hoveredHut.screenX)}px`,
            top: `${Math.round(hoveredHut.screenY - 12)}px`,
          }}
        >
          {hoveredHut.team === 1 &&
          (hoveredHut.kind === 'hut' ||
            hoveredHut.kind === 'guard_tower' ||
            hoveredHut.kind === 'warrior_hut' ||
            hoveredHut.kind === 'firewarrior_hut') ? (
            <div className="flex flex-col items-start">
              {/* Classic Populous Golden-Bronze Horizontal Sprite Bar */}
              <div
                className="flex items-stretch rounded-[3px] border-2 border-[#f2c864] bg-gradient-to-b from-[#c99532] via-[#a7761e] to-[#7c5412] p-[2px] shadow-[0_6px_20px_rgba(0,0,0,0.8)]"
                style={{
                  boxShadow:
                    '0 6px 20px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,244,196,0.55)',
                }}
              >
                {/* Left Vertical Progress Bars (Green Breed + Red Upgrade for Huts; Cyan Training for Training Huts) */}
                {hoveredHut.kind === 'hut' && hoveredHut.stage > 0 && (
                  <div className="mr-[3px] flex items-stretch gap-[2px] rounded-[2px] border border-[#52370b] bg-[#2a1c07] p-[2px]">
                    <div
                      className="relative h-[38px] w-[6px] overflow-hidden rounded-[1px] bg-[#1a1306]"
                      title={`Breeding progress (Green): ${Math.round(hoveredHut.breedingPct * 100)}% · ${hoveredHut.occupantMultiplier.toFixed(1)}× speed`}
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 bg-[#3be057] transition-all duration-150"
                        style={{
                          height: `${Math.round(hoveredHut.breedingPct * 100)}%`,
                        }}
                      />
                    </div>
                    <div
                      className="relative h-[38px] w-[6px] overflow-hidden rounded-[1px] bg-[#1a1306]"
                      title={
                        hoveredHut.stage >= 3
                          ? 'Upgrade progress (Red): Max Tier (Large Hut)'
                          : `Upgrade progress (Red): ${Math.round(hoveredHut.upgradePct * 100)}% · Wood ${hoveredHut.frontWoodCount}/${hoveredHut.frontWoodRequired} required to upgrade`
                      }
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 bg-[#ef5350] transition-all duration-150"
                        style={{
                          height: `${Math.round(hoveredHut.upgradePct * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {(hoveredHut.kind === 'warrior_hut' ||
                  hoveredHut.kind === 'firewarrior_hut') &&
                  hoveredHut.stage > 0 && (
                    <div className="mr-[3px] flex items-stretch rounded-[2px] border border-[#52370b] bg-[#2a1c07] p-[2px]">
                      <div
                        className="relative h-[38px] w-[6px] overflow-hidden rounded-[1px] bg-[#1a1306]"
                        title={`Training progress: ${Math.round(hoveredHut.trainingPct * 100)}%`}
                      >
                        <div
                          className="absolute inset-x-0 bottom-0 bg-[#58d2ff] transition-all duration-150"
                          style={{
                            height: `${Math.round(hoveredHut.trainingPct * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                {/* Center Slots: Stage 0 Plan Wood Progress OR Unit Occupant Sprites */}
                {hoveredHut.stage === 0 ? (
                  <div className="flex min-w-[136px] flex-col justify-center gap-1 rounded-[2px] border border-[#614210] bg-gradient-to-b from-[#9c7022] to-[#795314] px-2.5 py-1">
                    <div className="flex items-center gap-1">
                      {Array.from(
                        { length: Math.max(1, hoveredHut.woodRequired) },
                        (_, i) => {
                          const filled = i < hoveredHut.woodDelivered;
                          return (
                            <span
                              key={i}
                              aria-hidden="true"
                              className={`h-2.5 flex-1 rounded-[2px] border ${
                                filled
                                  ? 'border-[#b8ffca] bg-[#3be057]'
                                  : 'border-[#4a320b] bg-[#362409]'
                              }`}
                            />
                          );
                        },
                      )}
                    </div>
                    <div className="font-mono-data text-[10px] font-bold text-[#fff4d1] leading-none">
                      Wood {hoveredHut.woodDelivered}/{hoveredHut.woodRequired}
                      {hoveredHut.woodDelivered >= hoveredHut.woodRequired &&
                        (hoveredHut.blockedByPeople
                          ? ' · Blocked'
                          : ` · ${Math.round(hoveredHut.constructionPct * 100)}%`)}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-[2px] rounded-[2px] border border-[#614210] bg-gradient-to-b from-[#b4832b] to-[#875e18] px-[3px] py-[2px]">
                    {Array.from(
                      {
                        length: Math.max(
                          1,
                          hoveredHut.maxOccupants,
                          hoveredHut.occupantList?.length ?? 0,
                        ),
                      },
                      (_, idx) => {
                        const occ = hoveredHut.occupantList?.[idx] ?? null;
                        const isTrainingBuilding =
                          hoveredHut.kind === 'warrior_hut' ||
                          hoveredHut.kind === 'firewarrior_hut';
                        if (occ) {
                          return (
                            <button
                              key={occ.id}
                              type="button"
                              disabled={isSpectator}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isSpectator) return;
                                onEjectFromHut(
                                  hoveredHut.id,
                                  occ.id,
                                  e.shiftKey,
                                );
                              }}
                              title={
                                isSpectator
                                  ? occ.label
                                  : isTrainingBuilding
                                    ? `Click: Select ${occ.label} (stays inside until ordered) · Shift+Click: Select all`
                                    : `Click: Select / Deselect ${occ.label} (stays in hut until ordered) · Shift+Click: Select all occupants`
                              }
                              className={`group relative flex h-[44px] w-[40px] items-center justify-center rounded-[2px] border active:scale-95 transition-all cursor-pointer ${
                                occ.selected
                                  ? 'border-[#7cf7ff] bg-gradient-to-b from-[#ffe48c] to-[#d49222] ring-2 ring-[#5ce1ff] shadow-[0_0_10px_rgba(92,225,255,0.85)]'
                                  : 'border-[#e8bc5c]/70 bg-gradient-to-b from-[#d8a642]/70 to-[#9e6e1d]/80 hover:from-[#ffe18c] hover:to-[#d99d33] hover:border-[#fff5c8]'
                              }`}
                            >
                              <img
                                src={occ.portraitUrl}
                                alt={occ.label}
                                draggable={false}
                                className="h-[38px] w-[36px] object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] group-hover:scale-105 transition-transform"
                                style={{ imageRendering: 'pixelated' }}
                              />
                              {occ.selected && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-[#5ce1ff] ring-1 ring-black/80"
                                />
                              )}
                              {isTrainingBuilding && (
                                <span className="pointer-events-none absolute right-0.5 bottom-0 rounded-[2px] bg-black/75 px-0.5 font-mono-data text-[8px] font-bold text-[#7ce6ff] leading-tight">
                                  {Math.round(hoveredHut.trainingPct * 100)}%
                                </span>
                              )}
                            </button>
                          );
                        }
                        return (
                          <div
                            key={`empty-${idx}`}
                            title={
                              isTrainingBuilding
                                ? 'Empty training slot — send Knights to train'
                                : 'Empty occupant slot'
                            }
                            className="flex h-[44px] w-[40px] items-center justify-center rounded-[2px] border border-[#6b4913]/60 bg-[#775316]/75"
                          >
                            {hoveredHut.knightPortraitUrl ? (
                              <img
                                src={hoveredHut.knightPortraitUrl}
                                alt=""
                                aria-hidden="true"
                                draggable={false}
                                className="h-[36px] w-[34px] object-contain opacity-35 brightness-0"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="h-5 w-3.5 rounded-full bg-[#412b0a]/60"
                              />
                            )}
                          </div>
                        );
                      },
                    )}

                    {/* Training Hut Outside Queue Counter (Unlimited Knights lined up around the hut) */}
                    {(hoveredHut.kind === 'warrior_hut' ||
                      hoveredHut.kind === 'firewarrior_hut') &&
                      (hoveredHut.queuedTrainees ?? 0) > 0 && (
                        <button
                          type="button"
                          disabled={isSpectator}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isSpectator) return;
                            onEjectFromHut(hoveredHut.id, undefined, true);
                          }}
                          title="Knights lined up outside waiting to train — Click to select all"
                          className="ml-0.5 flex h-[38px] items-center gap-1 rounded-[2px] border border-[#f5d072]/75 bg-[#63430e] px-1.5 text-[#ffeeb8] hover:bg-[#8c6018] transition-colors cursor-pointer"
                        >
                          {hoveredHut.knightPortraitUrl && (
                            <img
                              src={hoveredHut.knightPortraitUrl}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="h-[24px] w-[20px] object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                          <span className="font-mono-data text-[11px] font-bold">
                            +{hoveredHut.queuedTrainees}
                          </span>
                        </button>
                      )}
                  </div>
                )}

                {/* Far-Right Icon: Dismantle Building (Classic Populous broken hut icon) */}
                {!isSpectator && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDismantleHut(hoveredHut.id);
                    }}
                    title={`Dismantle ${getBuildingTitle(hoveredHut.kind, hoveredHut.stage, hoveredHut.team)} (salvage wood)`}
                    className="ml-[3px] flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[2px] border border-[#ffdfa0] bg-gradient-to-b from-[#f0c65c] via-[#d9a238] to-[#b57c1c] hover:from-[#ffe28a] hover:via-[#efb949] hover:to-[#cf9127] active:scale-95 transition-all cursor-pointer shadow-[inset_0_1px_0_rgba(255,250,220,0.75)]"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 24"
                      className="h-[24px] w-[28px]"
                    >
                      {/* Left half: standing mini-hut */}
                      <path
                        d="M3 12 L8.5 6.5 L14 12 Z"
                        fill="#4a2e0b"
                        stroke="#241404"
                        strokeWidth="1"
                        strokeLinejoin="round"
                      />
                      <rect
                        x="4.5"
                        y="12"
                        width="8"
                        height="7.5"
                        fill="#6b4210"
                        stroke="#241404"
                        strokeWidth="1"
                      />
                      <rect x="7.4" y="15" width="2.2" height="4.5" fill="#1e1103" />
                      {/* Right half: crumbling/dismantling debris */}
                      <path
                        d="M17.5 11.5 L21.5 9.5 L23 14.5 L17 15.5 Z"
                        fill="#3b2207"
                        stroke="#1e1103"
                        strokeWidth="0.9"
                      />
                      <path
                        d="M15.5 18.5 L25 18.5 L23.5 16 L17 16.5 Z"
                        fill="#2a1704"
                      />
                      <circle cx="19.5" cy="7.5" r="1.1" fill="#3b2207" />
                      <circle cx="24" cy="12" r="1" fill="#3b2207" />
                      <path
                        d="M15 9.5 L17 7.5"
                        stroke="#2a1704"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
              </div>

              {/* Bottom-Left Classic Populous "OCCUPANTS" Nameplate Tab + Subtle Micro Status */}
              <div className="flex items-center gap-1.5 -mt-[1px] ml-[2px]">
                <div className="rounded-b-[3px] border-x-2 border-b-2 border-[#f2c864] bg-gradient-to-b from-[#b47f23] to-[#7c5211] px-2 py-[2px] font-display text-[10px] font-bold tracking-[0.14em] uppercase text-[#fff3cf] shadow-md leading-none">
                  {hoveredHut.stage === 0
                    ? 'BUILDING'
                    : hoveredHut.kind === 'warrior_hut' ||
                        hoveredHut.kind === 'firewarrior_hut'
                      ? 'TRAINING'
                      : hoveredHut.kind === 'guard_tower'
                        ? 'LOOKOUT'
                        : 'OCCUPANTS'}
                </div>

                <div className="rounded-b-[3px] border-x border-b border-[#e5b856]/60 bg-[#1a1308e6] px-1.5 py-[2px] font-mono-data text-[9px] text-[#f5d78e] leading-none shadow">
                  {getBuildingTitle(
                    hoveredHut.kind,
                    hoveredHut.stage,
                    hoveredHut.team,
                  )}
                  {hoveredHut.kind === 'hut' && hoveredHut.stage > 0 && (
                    <>
                      {' · '}+{hoveredHut.popCapBonus} Pop
                      {' · '}
                      {hoveredHut.occupantMultiplier.toFixed(1)}×
                      {hoveredHut.stage < 3 && (
                        <>
                          {' · '}Wood {hoveredHut.frontWoodCount}/
                          {hoveredHut.frontWoodRequired}
                        </>
                      )}
                      {hoveredHut.restingManaMultiplier > 1.01 && (
                        <span className="ml-1 text-[#7ce6ff]">
                          · +{Math.round((hoveredHut.restingManaMultiplier - 1) * 100)}% Mana
                        </span>
                      )}
                      {hoveredHut.occupantList?.some(
                        (o) => o.role === 'firewarrior' || o.role === 'general',
                      ) && (
                        <span className="ml-1 font-semibold text-[#79f29a]">
                          · Cover
                        </span>
                      )}
                    </>
                  )}
                  {(hoveredHut.onFire ||
                    (hoveredHut.stage > 0 &&
                      hoveredHut.woodHp < hoveredHut.maxWoodHp)) && (
                    <span className="ml-1 font-semibold text-[#ff9357]">
                      {hoveredHut.onFire
                        ? `· Fire ${hoveredHut.woodHp}/${hoveredHut.maxWoodHp}`
                        : `· HP ${hoveredHut.woodHp}/${hoveredHut.maxWoodHp}`}
                    </span>
                  )}
                  {hoveredHut.kind === 'guard_tower' && hoveredHut.alarmActive && (
                    <span className="ml-1 font-bold text-[#66d1ff]">
                      · Alarm [B]
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Gate, Fence, or Rival Building compact hover card */
            <div className="overflow-hidden rounded-lg border border-white/15 bg-[#0e161ef5] shadow-2xl">
              <div className="flex items-stretch gap-2.5 px-3 py-2">
                {hoveredHut.kind === 'hut' && hoveredHut.stage > 0 && (
                  <div className="flex items-stretch gap-[2px] rounded-[2px] border border-white/15 bg-[#0a0f15] p-[2px]">
                    <div
                      className="relative h-[36px] w-[5px] overflow-hidden rounded-[1px] bg-[#19222c]"
                      title={`Breeding (Green): ${Math.round(hoveredHut.breedingPct * 100)}%`}
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 bg-[#3be057] transition-all duration-150"
                        style={{
                          height: `${Math.round(hoveredHut.breedingPct * 100)}%`,
                        }}
                      />
                    </div>
                    <div
                      className="relative h-[36px] w-[5px] overflow-hidden rounded-[1px] bg-[#19222c]"
                      title={
                        hoveredHut.stage >= 3
                          ? 'Upgrade (Red): Max Tier'
                          : `Upgrade (Red): ${Math.round(hoveredHut.upgradePct * 100)}%`
                      }
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 bg-[#ef5350] transition-all duration-150"
                        style={{
                          height: `${Math.round(hoveredHut.upgradePct * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                <div className="flex flex-col justify-between min-w-[144px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold tracking-wide text-[#f4f7fa] leading-none">
                      {getBuildingTitle(
                        hoveredHut.kind,
                        hoveredHut.stage,
                        hoveredHut.team,
                      )}
                    </span>
                    {hoveredHut.kind === 'hut' && hoveredHut.stage > 0 && (
                      <span className="font-mono-data text-[11px] text-[#9eb4c8]">
                        Lv.{hoveredHut.stage}/3
                      </span>
                    )}
                  </div>

                  {hoveredHut.kind === 'gate' ? (
                    <div className="mt-1 font-mono-data text-xs text-[#74c6ff]">
                      {hoveredHut.gateOpen ? 'Open · Passable' : 'Closed · Locked'}
                    </div>
                  ) : hoveredHut.kind === 'fence' ? (
                    <div className="mt-1 font-mono-data text-xs text-[#9cb0c2]">
                      3×3 · {hoveredHut.orientation === 'horizontal' ? 'Horizontal' : 'Vertical'}
                    </div>
                  ) : (
                    <div className="mt-1 font-mono-data text-[11px] text-[#9cb0c2]">
                      {hoveredHut.stage === 0
                        ? `Plan · Wood ${hoveredHut.woodDelivered}/${hoveredHut.woodRequired}`
                        : `Wood HP ${hoveredHut.woodHp}/${hoveredHut.maxWoodHp}`}
                    </div>
                  )}

                  {hoveredHut.onFire && (
                    <div className="mt-1 text-[10px] font-mono-data font-semibold text-[#ff9357]">
                      On Fire · Wood {hoveredHut.woodHp}/{hoveredHut.maxWoodHp}
                    </div>
                  )}
                </div>
              </div>

              {hoveredHut.kind === 'gate' && hoveredHut.stage > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleGateOpen(hoveredHut.id)}
                  className="flex w-full items-center justify-center gap-1.5 bg-[#f6c959] px-3 py-1.5 text-xs font-semibold text-[#151c24] hover:bg-[#ffd773] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {hoveredHut.gateOpen ? (
                    <>
                      <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Close Gate</span>
                    </>
                  ) : (
                    <>
                      <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Gate</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating Tree / Cut Stump / Wood Pile Hover Card (68s Regrowth, 330s Stump, Pile Decay) */}
      {hoveredWood && !hoveredHut && (
        <div
          className="pointer-events-none fixed z-24 -translate-x-1/2 -translate-y-full"
          style={{
            left: `${Math.round(hoveredWood.screenX)}px`,
            top: `${Math.round(hoveredWood.screenY - 8)}px`,
          }}
        >
          <div className="rounded-lg border border-white/15 bg-[#0e161ef2] px-3 py-2 shadow-xl min-w-[168px]">
            {hoveredWood.kind === 'tree' ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wide text-[#f4f7fa]">
                    {tribe?.selectedKnight && !hoveredWood.isStump && hoveredWood.woodRemaining > 0 && (
                      <Axe className="h-3.5 w-3.5 text-[#f6c959]" />
                    )}
                    {hoveredWood.isStump ? 'Cut Stump' : 'Pine Tree'}
                  </span>
                  <span
                    className={`font-mono-data text-xs font-semibold ${
                      hoveredWood.isStump
                        ? 'text-[#ff8a88]'
                        : hoveredWood.woodRemaining === 1
                          ? 'text-[#f6c959]'
                          : 'text-[#6ef0ab]'
                    }`}
                  >
                    {hoveredWood.woodRemaining}/{hoveredWood.maxWood} Logs
                  </span>
                </div>
                {tribe?.selectedKnight && !hoveredWood.isStump && hoveredWood.woodRemaining > 0 && (
                  <div className="mt-1 flex items-center gap-1.5 font-mono-data text-[11px] font-semibold text-[#f6c959]">
                    <Axe className="h-3 w-3 shrink-0" />
                    <span>Click to Chop Timber</span>
                  </div>
                )}
                {hoveredWood.isStump ? (
                  <div className="mt-1 font-mono-data text-[11px] text-[#ffb0b0]">
                    Sprouts in {Math.ceil(hoveredWood.regrowRemaining)}s (330s penalty)
                  </div>
                ) : hoveredWood.woodRemaining < hoveredWood.maxWood ? (
                  <div className="mt-1 font-mono-data text-[11px] text-[#9ecbb5]">
                    +1 log in {Math.ceil(hoveredWood.regrowRemaining)}s (68s cycle)
                  </div>
                ) : (
                  <div className="mt-1 text-[11px] text-[#8fa8be]">
                    Leave 1 log to regrow ~5× faster
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold tracking-wide text-[#f4f7fa]">
                    Wood Pile
                  </span>
                  <span className="font-mono-data text-xs font-semibold text-[#f6c959]">
                    {hoveredWood.woodRemaining} Log
                    {hoveredWood.woodRemaining > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="mt-1 font-mono-data text-[11px] text-[#ffb884]">
                  Decays in {Math.ceil(hoveredWood.decayRemaining)}s if unused
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Monument Query Panel — right-click a monument to Pray / inspect progress */}
      {!isSpectator && visibleMonuments.length > 0 && (
        <div className="pointer-events-auto fixed right-3 top-4 z-25 w-64 rounded-lg border border-[#8dd6ff]/40 bg-[#0b1622f2] px-3 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wide text-[#dff3ff]">
              <Sparkles className="h-3.5 w-3.5 text-[#8dd6ff]" aria-hidden="true" />
              Monument Query
            </span>
            {focusedMonument && (
              <button
                type="button"
                onClick={() => onFocusMonument(null)}
                className="rounded p-0.5 text-[#8fa8be] hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close monument query"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {visibleMonuments.map((m) => {
              const pct = Math.round(Math.min(1, Math.max(0, m.progress)) * 100);
              const status = !m.active
                ? 'Dormant'
                : m.interrupted
                  ? 'Interrupted'
                  : m.praying
                    ? 'Praying'
                    : 'Idle';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onFocusMonument(m.id);
                    onPrayAtMonument(m.id);
                  }}
                  className="w-full rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5 text-left hover:border-[#8dd6ff]/45 hover:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-[#e8f6ff]">
                      {m.label}
                    </span>
                    <span
                      className={`font-mono-data text-[10px] font-bold ${
                        m.interrupted
                          ? 'text-[#ff9b9b]'
                          : m.praying
                            ? 'text-[#8ef0b5]'
                            : 'text-[#9fb5c9]'
                      }`}
                    >
                      {status}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/50">
                    <div
                      className={`h-full rounded-full ${
                        m.interrupted
                          ? 'bg-[#ff6b6b]'
                          : m.praying
                            ? 'bg-[#74e6a1]'
                            : 'bg-[#6ba7d8]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between font-mono-data text-[10px] text-[#9fb5c9]">
                    <span>
                      {m.worshippers}/{m.triggerCount} worshippers · {pct}%
                    </span>
                    <span>
                      {m.requiresShaman && !localShaman
                        ? 'Shaman only'
                        : m.praying
                          ? 'Click to stop'
                          : 'Click to pray'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Escape-Accessible Game Menu (no on-screen gear button) */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game menu"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              setMenuOpen(false);
            }
          }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#091119]/70 p-6"
        >
          <div className="w-80 max-w-[92vw] max-h-[90vh] overflow-y-auto rounded-xl border border-white/16 bg-[#0e161ef8] p-2.5 shadow-2xl">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-display text-base font-bold tracking-wide text-[#f4f7fa]">
                Options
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
              role="menuitemcheckbox"
              aria-checked={soundEnabled}
              onClick={onToggleSound}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-2.5">
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#9fb5c9]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#7c90a4]" aria-hidden="true" />
                )}
                <span>Sound</span>
              </span>
              <span
                className={`font-mono-data text-[11px] ${
                  soundEnabled ? 'text-[#6ef0ab]' : 'text-[#7c90a4]'
                }`}
              >
                {soundEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={musicEnabled}
              onClick={onToggleMusic}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-2.5">
                <Music
                  className={`h-4 w-4 ${
                    musicEnabled ? 'text-[#9fb5c9]' : 'text-[#7c90a4]'
                  }`}
                  aria-hidden="true"
                />
                <span>Music</span>
              </span>
              <span
                className={`font-mono-data text-[11px] ${
                  musicEnabled ? 'text-[#6ef0ab]' : 'text-[#7c90a4]'
                }`}
              >
                {musicEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <div className="my-2 border-t border-white/10" />

            <div className="px-2 py-1">
              <SpellHotkeyEditor compact />
            </div>

            <div className="my-2 border-t border-white/10" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onReturnToMainMenu();
              }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#e4edf5] hover:bg-[#1a2a3a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-2.5">
                <LogOut className="h-4 w-4 text-[#9fb5c9]" aria-hidden="true" />
                <span>MatchMaker</span>
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Armageddon Hut 6 Challenge HUD: 10:00 Speedrun Clock, Fire Giant Boss & Fire Giant Temple HP */}
      {general?.armageddon?.active && !general.gameOver && (
        <div className="fixed top-2.5 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[min(92vw,540px)] pointer-events-auto">
          <div className="w-full rounded-xl border border-rose-500/45 bg-[#120b12]/92 px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.65)] backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 border border-rose-400/40 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  <Flame className="h-3 w-3 text-rose-400" aria-hidden="true" />
                  Hut 6 · {general.armageddon.seedCode}
                </span>
                <span className="text-[10px] font-medium text-amber-200/90">
                  Wave {Math.max(1, general.armageddon.waveNumber)} · Next{' '}
                  <span className="font-mono font-bold text-amber-300">
                    {formatCountdownClock(general.armageddon.nextWaveInSeconds)}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 font-mono text-sm font-black tracking-tight ${
                    general.armageddon.remainingSeconds <= 90
                      ? 'text-rose-400 animate-pulse'
                      : 'text-[#fff3cc]'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  {formatCountdownClock(general.armageddon.remainingSeconds)}
                </span>
                {onOpenArmageddonLeaderboard && (
                  <button
                    type="button"
                    onClick={onOpenArmageddonLeaderboard}
                    title="View Daily Armageddon Leaderboard"
                    className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer"
                  >
                    <Trophy className="h-3 w-3 text-amber-300" aria-hidden="true" />
                    Top
                  </button>
                )}
              </div>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              {/* Fire Giant Boss HP */}
              <div>
                <div className="flex items-center justify-between text-[10px] font-semibold">
                  <span className="text-rose-200 uppercase tracking-wider">
                    Fire Giant
                  </span>
                  <span className="font-mono text-rose-300">
                    {general.armageddon.fireGiantAlive
                      ? `${general.armageddon.fireGiantHp}/${general.armageddon.fireGiantMaxHp}`
                      : general.armageddon.templeDestroyed
                        ? 'SLAIN'
                        : 'REINCARNATING'}
                  </span>
                </div>
                <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-black/60 border border-rose-500/30">
                  <div
                    className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(
                          100,
                          (general.armageddon.fireGiantHp /
                            Math.max(1, general.armageddon.fireGiantMaxHp)) *
                            100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Fire Giant Temple Objective HP (clickable to focus camera on Temple) */}
              <button
                type="button"
                onClick={() =>
                  onFocusWorld(
                    general.armageddon!.templePos.x,
                    general.armageddon!.templePos.z,
                  )
                }
                title="Click to jump camera to the Fire Giant's Temple"
                className="text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between text-[10px] font-semibold">
                  <span className="text-amber-200 uppercase tracking-wider group-hover:text-white transition-colors">
                    Fire Giant Temple
                  </span>
                  <span className="font-mono text-amber-300">
                    {general.armageddon.templeDestroyed
                      ? 'TOPPLED!'
                      : `${general.armageddon.templeHp}/${general.armageddon.templeMaxHp}`}
                  </span>
                </div>
                <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-black/60 border border-amber-400/35">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-300 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(
                          100,
                          (general.armageddon.templeHp /
                            Math.max(1, general.armageddon.templeMaxHp)) *
                            100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spell Parry [TAB] Reflex Button — available in all modes when General is alive */}
      {!isSpectator && general && general.status === 'alive' && !general.gameOver && onTriggerSpellParry && (
        <div className="fixed bottom-3 right-3 z-20 flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={onTriggerSpellParry}
            disabled={general.parryCooldown > 0 && !general.parryActive}
            title="Spell Parry (TAB) — Deflect incoming Blast, Lightning & Earthquake back at the enemy caster (+1 Blast charge). Also counter-sculpt bridges & terrain with Flatten & Erode!"
            className={`relative overflow-hidden inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-xl transition-all cursor-pointer ${
              general.parryActive
                ? 'border-amber-300 bg-amber-500/30 text-amber-100 shadow-[0_0_22px_rgba(251,191,36,0.65)] scale-[1.03]'
                : general.parryCooldown > 0
                  ? 'border-slate-600/60 bg-[#0d1520]/85 text-slate-400 cursor-not-allowed'
                  : 'border-cyan-400/55 bg-[#0e1b2a]/92 text-cyan-100 hover:border-amber-300/75 hover:bg-[#16293f] hover:text-amber-100'
            }`}
          >
            <Sparkles
              className={`h-4 w-4 ${
                general.parryActive
                  ? 'text-amber-300 animate-spin'
                  : general.parryCooldown > 0
                    ? 'text-slate-500'
                    : 'text-cyan-300'
              }`}
              aria-hidden="true"
            />
            <span>
              {general.parryActive
                ? 'PARRY ACTIVE'
                : general.parryCooldown > 0
                  ? `Parry ${general.parryCooldown.toFixed(1)}s`
                  : 'Spell Parry'}
            </span>
            <span className="rounded bg-black/50 border border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
              TAB
            </span>
            {(general.parriesCount > 0 || general.counterSculptCount > 0) && (
              <span className="ml-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                {general.parriesCount}P · {general.counterSculptCount}S
              </span>
            )}
          </button>
        </div>
      )}

      {/* Transient Top Notice / Reincarnation Countdown / Mid-Air Blast Trick / Three-Bell Call to Arms Alert */}
      {(notice ||
        general?.status === 'reincarnating' ||
        (general?.airborne && !general.fallDamageCancelled) ||
        (minimap?.alarmCircles && minimap.alarmCircles.length > 0)) && (
        <div
          className={`pointer-events-none fixed left-1/2 z-25 -translate-x-1/2 flex flex-col items-center gap-1.5 ${
            general?.armageddon?.active ? 'top-[96px]' : 'top-5'
          }`}
        >
          {minimap?.alarmCircles && minimap.alarmCircles.length > 0 && (
            <button
              type="button"
              onClick={onTriggerCallToArms}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#5cc8ff] bg-[#0b233af5] px-4 py-1.5 text-xs font-bold text-[#d7f3ff] shadow-[0_0_16px_rgba(69,184,255,0.45)] hover:bg-[#133859] transition-colors cursor-pointer whitespace-nowrap animate-pulse"
            >
              <Bell className="h-3.5 w-3.5 text-[#66d1ff]" aria-hidden="true" />
              <span>Warrior Guard Tower Alarm — Call to Arms</span>
              <span className="rounded bg-[#66d1ff] px-1.5 py-0.5 font-mono-data text-[10px] font-bold text-[#081624]">
                B
              </span>
            </button>
          )}
          {(notice ||
            general?.status === 'reincarnating' ||
            (general?.airborne && !general.fallDamageCancelled)) && (
            <div
              className={`rounded-lg border px-4 py-2 text-xs font-medium shadow-xl whitespace-nowrap ${
                general?.airborne && !general.fallDamageCancelled
                  ? 'border-[#ff9b42] bg-[#2a150cf5] text-[#ffdcb3] font-semibold'
                  : 'border-[#f6c959]/45 bg-[#121c26f2] text-[#f8e7b8]'
              }`}
            >
              {general?.status === 'reincarnating'
                ? `Reincarnating Black Wizard at the Reincarnation Site · ${general.reincarnateRemaining.toFixed(1)}s`
                : general?.airborne && !general.fallDamageCancelled
                  ? 'Black Wizard Blasted Airborne! Press 1–3 and cast a spell mid-air to cancel 700 fall damage!'
                  : notice}
            </div>
          )}
        </div>
      )}

      {/* Inline File Import Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="fixed top-4 right-3 z-30 max-w-sm rounded-lg border border-[#e86b6b]/45 bg-[#2a1518f5] px-4 py-3 text-xs text-[#ffdede] shadow-xl"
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

      {/* End-Game Modal: Team 1 Defeated or Team 2 Defeated (Victory) */}
      {general?.gameOver && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1118]/90 p-6"
        >
          <div
            className={`max-w-md rounded-xl border bg-[#141e29] p-6 text-center shadow-2xl ${
              general.gameOutcome === 'victory'
                ? 'border-[#f6c959]/55'
                : 'border-[#e86b6b]/45'
            }`}
          >
            <div
              className={`text-xs font-semibold uppercase tracking-[0.18em] ${
                general.gameOutcome === 'victory'
                  ? 'text-[#f6c959]'
                  : 'text-[#f08787]'
              }`}
            >
              {general.armageddon?.active
                ? general.gameOutcome === 'victory'
                  ? `Hut 6 Armageddon Cleared · ${general.armageddon.seedCode}`
                  : `Hut 6 Armageddon Failed · ${general.armageddon.seedCode}`
                : general.gameOutcome === 'victory'
                  ? 'Team 2 Eliminated'
                  : 'Team 1 Eliminated'}
            </div>
            <h2
              className={`mt-1 font-display text-3xl font-bold ${
                general.gameOutcome === 'victory'
                  ? 'text-[#fff3cc]'
                  : 'text-[#ffdede]'
              }`}
            >
              {general.armageddon?.active
                ? general.gameOutcome === 'victory'
                  ? 'Fire Giant Temple Toppled!'
                  : 'Armageddon Overwhelmed'
                : general.gameOutcome === 'victory'
                  ? 'Victory!'
                  : 'Defeat — Game Over'}
            </h2>
            <p className="mt-2.5 text-sm text-[#b9c9d8]">
              {general.armageddon?.active
                ? general.gameOutcome === 'victory'
                  ? 'The Fire Giant and its obsidian Temple have fallen! Your speedrun time has been recorded for today’s daily seed.'
                  : 'Time ran out or your tribe fell before the Fire Giant’s Temple could be destroyed.'
                : general.gameOutcome === 'victory'
                  ? 'All Red Knights and the Red Wizard are gone. Your tribe claims total dominion over the world.'
                  : 'All Team 1 Knights and the Black Wizard are gone. Without followers to anchor the Reincarnation Site, Team 1 has fallen.'}
            </p>
            {general.armageddon?.active && (
              <div className="mt-4 rounded-xl border border-amber-400/25 bg-[#0d141d] p-3.5 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    {general.gameOutcome === 'victory' ? 'Clear Time' : 'Time Survived'}
                  </span>
                  <span className="font-mono text-xl font-black text-amber-300">
                    {formatSpeedrunTime(
                      general.armageddon.clearTimeMs ??
                        Math.round(general.armageddon.elapsedSeconds * 1000),
                    )}
                  </span>
                </div>
                {general.gameOutcome === 'victory' && armageddonSubmitResult?.isNewBest && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    <Trophy className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                    New Daily Personal Best!
                  </div>
                )}
                <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-center text-[11px]">
                  <div>
                    <div className="text-slate-400">Waves</div>
                    <div className="font-mono font-bold text-white">
                      {general.armageddon.waveNumber}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Parries</div>
                    <div className="font-mono font-bold text-cyan-300">
                      {general.parriesCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Sculpts</div>
                    <div className="font-mono font-bold text-amber-300">
                      {general.counterSculptCount}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {general.armageddon?.active && onOpenArmageddonLeaderboard && (
                <button
                  type="button"
                  onClick={onOpenArmageddonLeaderboard}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-[#151c24] hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  Daily Leaderboard
                </button>
              )}
              <button
                type="button"
                onClick={onRestartWorld}
                className="inline-flex items-center justify-center rounded-lg bg-[#f6c959] px-5 py-2.5 text-sm font-semibold text-[#151c24] hover:bg-[#ffd773] transition-colors cursor-pointer"
              >
                {general.armageddon?.active ? 'Retry Seed' : 'Restart World'}
              </button>
              <button
                type="button"
                onClick={onReturnToMainMenu}
                className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-[#1b2937] px-4 py-2.5 text-sm font-medium text-[#dce7f2] hover:bg-[#243649] transition-colors cursor-pointer"
              >
                MatchMaker
              </button>
            </div>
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
              The 3D WebGL context was interrupted by the browser. Waiting for automatic
              restoration, or reload the page to resume.
            </p>
          </div>
        </div>
      )}

      {/* Active Building Placement Banner */}
      {placementKind && (
        <div className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 flex flex-wrap items-center gap-3 rounded-lg bg-[#f6c959] px-4 py-1.5 text-xs font-semibold text-[#151c24] shadow-xl">
          <span>
            Placing{' '}
            {(() => {
              const facingLabel =
                placement.facing.charAt(0).toUpperCase() +
                placement.facing.slice(1);
              if (placementKind === 'hut') {
                return `Hut (3×3 · ${HUT_WOOD_COST} Wood · Front ${facingLabel})`;
              }
              if (placementKind === 'guard_tower') {
                return `Guard Tower (${GUARD_TOWER_WOOD_COST} Wood · Front ${facingLabel})`;
              }
              if (placementKind === 'warrior_hut') {
                return `Warrior Training Hut (3×3 · ${WARRIOR_HUT_WOOD_COST} Wood · Front ${facingLabel})`;
              }
              if (placementKind === 'firewarrior_hut') {
                return `Firewarrior Training Hut (4×4 · ${FIREWARRIOR_HUT_WOOD_COST} Wood · Front ${facingLabel})`;
              }
              if (placementKind === 'fence') {
                return `Fence (3×3 · ${FENCE_WOOD_COST} Wood · ${placement.orientation === 'horizontal' ? 'Horizontal' : 'Vertical'})`;
              }
              return `Gate (3×3 · ${GATE_WOOD_COST} Wood · ${placement.orientation === 'horizontal' ? 'Horizontal' : 'Vertical'})`;
            })()}
          </span>
          <span className="text-[11px] font-medium text-[#151c24]/75">
            Hold Ctrl to place multiple
          </span>
          <button
            type="button"
            onClick={onRotatePlacement}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#151c24] px-3 py-1 text-xs font-semibold text-[#f6c959] hover:bg-[#23303f] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rotate (Space)</span>
          </button>
          <button
            type="button"
            onClick={() => onSetPlacementKind(null)}
            className="rounded-md border border-[#151c24]/30 px-2.5 py-1 text-xs font-semibold text-[#151c24] hover:bg-[#151c24]/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Spectator Mode Top Banner */}
      {spectatorInfo && (
        <div
          role="status"
          aria-label="Spectator Mode"
          className="fixed top-3 left-1/2 z-30 -translate-x-1/2 flex items-center gap-3 rounded-lg border border-[#5ce1ff]/65 bg-[#081524]/92 px-4 py-2 text-xs text-[#e8f6ff] shadow-2xl backdrop-blur-md"
        >
          <span className="inline-flex items-center gap-1.5 rounded bg-[#0f2f47] px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#7ee8ff]">
            <Eye className="h-3.5 w-3.5 text-[#5ce1ff]" aria-hidden="true" />
            <span>Spectator</span>
          </span>
          <span className="font-semibold text-[#f4f9ff] whitespace-nowrap">
            Watching {spectatorInfo.playerName}
          </span>
          <span className="text-[#8cb6cc] whitespace-nowrap">
            · {spectatorInfo.mapName}
          </span>
          <button
            type="button"
            onClick={onReturnToMainMenu}
            className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d6ae55]/70 bg-[#231b0d] px-2.5 py-1 text-[11px] font-bold text-[#ffe399] transition-colors hover:bg-[#352813] whitespace-nowrap"
          >
            <LogOut className="h-3 w-3" aria-hidden="true" />
            <span>Leave Spectator</span>
          </button>
        </div>
      )}

      {/* Always-Open Populous-Style Left Sidebar: Full-Height Minimap + Tabs + General Sprite + Unit Strip + Active Panel */}
      <aside
        aria-label="Tribe command sidebar"
        className="fixed top-1 left-1 bottom-1 z-20 flex flex-col items-stretch gap-1 select-none"
        style={{ width: `${dockW}px` }}
      >
        {/* 1. Minimap Docked Directly Above the Tabbed Panel */}
        <div
          className="relative shrink-0"
          style={{ width: `${dockW}px`, height: `${minimapH}px` }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <Minimap
              snapshot={minimap}
              onFocusWorld={onFocusWorld}
              docked
              width={Math.round(dockW * 0.8396)}
              height={Math.round(minimapH * 0.8616)}
            />
          </div>
          <img
            src="/spellpanel/minimapcover.png"
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        </div>

        {/* 2. Three Switchable Tabs (Build | Spells | Total Population) — hidden in Spectator Mode */}
        {!isSpectator && (
        <div
          role="tablist"
          aria-label="Command panel tabs"
          className="grid w-full shrink-0 grid-cols-[repeat(3,minmax(0,1fr))] gap-1"
        >
          {(
            [
              {
                id: 'build' as const,
                label: 'Build',
                title: 'Build Panel — Huts & Defenses',
                img: '/spellpanel/build.png',
              },
              {
                id: 'spells' as const,
                label: 'Spells',
                title: 'Spell Panel — Black Wizard Magic',
                img: '/spellpanel/spells.png',
              },
              {
                id: 'population' as const,
                label: 'Pop',
                title: 'Total Population — Idle, Selected, In-Hut & Working Followers',
                img: '/spellpanel/pop.png',
              },
            ] as const
          ).map((tab) => {
            const active = activeDockTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                title={tab.title}
                aria-selected={active}
                onClick={() => setActiveDockTab(tab.id)}
                style={{
                  paddingTop: `${tabPadY}px`,
                  paddingBottom: `${tabPadY}px`,
                  fontSize: `${tabFontSize}px`,
                  backgroundColor: 'rgba(6, 9, 15, 0.62)',
                  backgroundImage: active
                    ? 'linear-gradient(180deg, rgba(226, 179, 82, 0.26) 0%, rgba(12, 22, 38, 0.76) 100%)'
                    : 'linear-gradient(180deg, rgba(16, 26, 44, 0.44) 0%, rgba(5, 8, 14, 0.72) 100%)',
                  backdropFilter: 'blur(3px)',
                  boxShadow: active
                    ? '0 0 8px rgba(246, 201, 89, 0.28)'
                    : 'none',
                }}
                className={`relative inline-flex min-w-0 items-center justify-center gap-0.5 overflow-visible whitespace-nowrap rounded-t-[3px] px-0.5 font-bold tracking-wide uppercase opacity-[0.84] transition-[opacity,filter] duration-150 hover:opacity-[0.98] hover:brightness-115 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                  active ? 'text-[#ffe699]' : 'text-[#b5c6d8]'
                }`}
              >
                <img
                  src={tab.img}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
                {tab.id === 'build' && (
                  <Home
                    style={{ width: `${tabIconSize}px`, height: `${tabIconSize}px` }}
                    className={`shrink-0 ${
                      active ? 'text-[#f6c959]' : 'text-[#829db8]'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {tab.id === 'spells' && (
                  <svg
                    aria-hidden="true"
                    width={tabIconSize}
                    height={tabIconSize}
                    viewBox="0 0 20 20"
                    className="shrink-0"
                  >
                    <path
                      d="M10 1.2 L11.4 7.6 L16.2 3.8 L12.4 8.6 L18.8 10 L12.4 11.4 L16.2 16.2 L11.4 12.4 L10 18.8 L8.6 12.4 L3.8 16.2 L7.6 11.4 L1.2 10 L7.6 8.6 L3.8 3.8 L8.6 7.6 Z"
                      fill={active ? '#f6c959' : '#829db8'}
                    />
                  </svg>
                )}
                {tab.id === 'population' && (
                  <svg
                    aria-hidden="true"
                    width={Math.round(tabIconSize * 1.15)}
                    height={tabIconSize}
                    viewBox="0 0 24 20"
                    className="shrink-0"
                  >
                    {[5, 12, 19].map((cx) => (
                      <g key={cx} fill={active ? '#f6c959' : '#829db8'}>
                        <circle cx={cx} cy="4.2" r="2" />
                        <path
                          d={`M${cx - 2.6} 7.2 L${cx + 2.6} 7.2 L${cx + 1.8} 13 L${cx + 2.3} 18.4 L${cx + 0.6} 18.4 L${cx} 13.8 L${cx - 0.6} 18.4 L${cx - 2.3} 18.4 L${cx - 1.8} 13 Z`}
                        />
                      </g>
                    ))}
                  </svg>
                )}
                <span className="shrink-0">{tab.label}</span>
              </button>
            );
          })}
        </div>
        )}

        {/* 3. Header Strip: Globe Focus + 2D General Portrait + Enemy & Ally Tribe Color Bars */}
        {general && (
          <div
            className="relative flex w-full shrink-0 items-center justify-between gap-2 rounded-[3px] p-1.5 opacity-[0.84] transition-opacity duration-150 hover:opacity-[0.96]"
            onPointerLeave={() => setHoveredTribeBar(null)}
            style={{
              backgroundColor: 'rgba(6, 9, 15, 0.64)',
              backgroundImage:
                'linear-gradient(180deg, rgba(16, 30, 52, 0.4) 0%, rgba(7, 10, 16, 0.7) 48%, rgba(4, 6, 11, 0.8) 100%)',
              backdropFilter: 'blur(3px)',
              borderStyle: 'solid',
              borderWidth: '1.5px',
              borderTopColor: generalSelected
                ? 'rgba(247, 210, 106, 0.82)'
                : 'rgba(68, 126, 192, 0.48)',
              borderLeftColor: generalSelected
                ? 'rgba(230, 184, 76, 0.68)'
                : 'rgba(54, 102, 160, 0.36)',
              borderRightColor: 'rgba(3, 5, 10, 0.88)',
              borderBottomColor: 'rgba(2, 4, 8, 0.94)',
              boxShadow: generalSelected
                ? '0 0 10px rgba(246, 201, 89, 0.25), 0 6px 14px rgba(2, 5, 12, 0.52)'
                : 'inset 0 0 0 1px rgba(20, 38, 66, 0.42), 0 6px 14px rgba(2, 5, 12, 0.52)',
            }}
          >
            {/* Left: Globe Focus Button */}
            <button
              type="button"
              onClick={onFocusPrimary}
              title="Center camera on active unit or settlement"
              aria-label="Center camera on tribe"
              className="flex shrink-0 items-center justify-center rounded-[2px] transition-[filter,transform] duration-150 hover:brightness-120 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#7cd6ff]"
              style={{
                width: `${portraitSize}px`,
                height: `${portraitSize}px`,
                backgroundColor: 'rgba(9, 13, 20, 0.88)',
                backgroundImage:
                  'radial-gradient(circle at 42% 38%, rgba(44, 104, 168, 0.32) 0%, rgba(10, 14, 22, 0.95) 75%)',
                borderStyle: 'solid',
                borderWidth: '1.5px',
                borderTopColor: '#7b6745',
                borderLeftColor: '#655438',
                borderRightColor: '#050609',
                borderBottomColor: '#040508',
              }}
            >
              <svg
                aria-hidden="true"
                width={globeIconSize}
                height={globeIconSize}
                viewBox="0 0 28 28"
                className="block"
              >
                <defs>
                  <radialGradient id="hud-globe-sea" cx="38%" cy="32%" r="65%">
                    <stop offset="0%" stopColor="#66d4ff" />
                    <stop offset="52%" stopColor="#1b6db8" />
                    <stop offset="100%" stopColor="#091f3e" />
                  </radialGradient>
                </defs>
                <circle
                  cx="14"
                  cy="14"
                  r="11.2"
                  fill="url(#hud-globe-sea)"
                  stroke="#d9aa43"
                  strokeWidth="1.2"
                />
                <path
                  d="M7.5 10.5 C9.5 8 13.5 7.5 15.2 9.5 C16.4 11 14 13.5 11.8 14 C9.6 14.5 7 13 7.5 10.5 Z"
                  fill="#44c974"
                  opacity="0.9"
                />
                <path
                  d="M15.8 13.8 C18.2 12.6 21.2 14.2 20.6 17 C20 19.6 16.5 21.2 14.4 19.6 C13 18.4 13.6 15 15.8 13.8 Z"
                  fill="#37b867"
                  opacity="0.9"
                />
                <ellipse
                  cx="10.5"
                  cy="9.2"
                  rx="3.4"
                  ry="1.8"
                  fill="#ffffff"
                  opacity="0.26"
                  transform="rotate(-24 10.5 9.2)"
                />
              </svg>
            </button>

            {/* Center: Interactive 2D Black Wizard Sprite Portrait + HP bar */}
            <div className="flex flex-col items-center gap-[3px]">
              <button
                type="button"
                onClick={() => {
                  setActiveDockTab('spells');
                  onSelectGeneral();
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveDockTab('spells');
                  onZoomToGeneral();
                }}
                title={`${general.generalName || 'Black Wizard'} — Left-click: Select & Open Spells · Right-click: Pan Camera & Open Spells`}
                aria-label={`${general.generalName || 'Black Wizard'} portrait — left-click to select General and open Spells, right-click to pan camera to General and open Spells`}
                className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[2px] transition-[filter,transform] duration-150 hover:brightness-115 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                  general.status === 'reincarnating' ? 'opacity-70' : ''
                }`}
                style={{
                  width: `${portraitSize}px`,
                  height: `${portraitSize}px`,
                  backgroundColor: 'rgba(9, 13, 20, 0.86)',
                  backgroundImage: generalSelected
                    ? 'radial-gradient(circle at 50% 45%, rgba(246, 201, 89, 0.34) 0%, rgba(18, 28, 44, 0.92) 72%)'
                    : 'radial-gradient(circle at 50% 45%, rgba(52, 98, 152, 0.26) 0%, rgba(10, 13, 20, 0.94) 74%)',
                  borderStyle: 'solid',
                  borderWidth: '1.5px',
                  borderTopColor: generalSelected ? '#ffe07d' : '#7b6745',
                  borderLeftColor: generalSelected ? '#e6b84c' : '#655438',
                  borderRightColor: '#050609',
                  borderBottomColor: '#040508',
                }}
              >
                <GeneralPortraitSprite
                  variant={general.spriteVariant}
                  animState={general.animState}
                  dir={general.animDir}
                  flipX={general.animFlipX}
                  size={portraitImgSize}
                  fallbackUrl={general.portraitDataUrl}
                />
                {general.status === 'reincarnating' ? (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#120b06]/88 py-0.5 text-center font-mono-data text-[9px] font-bold text-[#f6c959]">
                    {Math.ceil(general.reincarnateRemaining)}s
                  </span>
                ) : general.inGuardTower ? (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0d192c]/90 py-0.5 text-center font-mono-data text-[8px] font-bold tracking-tight text-[#78d2ff]">
                    TOWER +RNG
                  </span>
                ) : null}
              </button>

              {/* Compact Wizard HP bar directly below portrait */}
              <div
                className="overflow-hidden rounded-[1px] bg-[#121822] border border-white/15"
                style={{ width: `${portraitSize}px`, height: `${hpBarH}px` }}
              >
                <div
                  className={`h-full transition-all duration-150 ${
                    general.status === 'reincarnating'
                      ? 'bg-[#f6c959]'
                      : generalHpPct > 45
                        ? 'bg-[#48dc84]'
                        : 'bg-[#ef5350]'
                  }`}
                  style={{
                    width: `${
                      general.status === 'reincarnating' ? 100 : generalHpPct
                    }%`,
                  }}
                />
              </div>
            </div>

            {/* Right: Compact 8-Tribe Ally & Enemy Color Bars (2 cols x 4 rows in same footprint) */}
            {(() => {
              const activeExtras = new Set<number>(
                general.activeExtraTeams ?? [],
              );
              const playerFollowers = tribe?.population ?? 0;
              type TribeBarEntry = {
                team: 1 | RivalTeamId;
                name: string;
                shortName: string;
                status: 'alive' | 'reincarnating' | 'dead';
                followers: number;
                active: boolean;
                isSelf: boolean;
                colorHex: string;
                fill: string;
                topEdge: string;
                bottomEdge: string;
                dimFill: string;
              };
              // Ordered row-by-row for 2-col grid: Left col = Original 4 (1..4), Right col = New 4 (5..8)
              const tribeEntries: TribeBarEntry[] = [
                {
                  team: 1,
                  name: general.generalName || 'Blue Tribe (You)',
                  shortName: 'YOU',
                  status: general.status,
                  followers: playerFollowers,
                  active: true,
                  isSelf: true,
                  colorHex: '#63a8ff',
                  fill: 'linear-gradient(180deg, #5da0ff 0%, #245fd6 52%, #102e75 100%)',
                  topEdge: '#9ec6ff',
                  bottomEdge: '#091b47',
                  dimFill: 'linear-gradient(180deg, #1d3154 0%, #101b30 100%)',
                },
                {
                  team: 5,
                  name: 'Solar Warlord',
                  shortName: 'SOL',
                  status: general.team5GeneralStatus,
                  followers: general.team5FollowersCount,
                  active: activeExtras.has(5),
                  isSelf: false,
                  colorHex: '#ff9d2e',
                  fill: 'linear-gradient(180deg, #ffc163 0%, #e07016 52%, #823206 100%)',
                  topEdge: '#ffdca3',
                  bottomEdge: '#4d1c03',
                  dimFill: 'linear-gradient(180deg, #4f3119 0%, #2b190c 100%)',
                },
                {
                  team: 2,
                  name: 'Red Tribe',
                  shortName: 'RED',
                  status: general.team2GeneralStatus,
                  followers: general.team2FollowersCount,
                  active: true,
                  isSelf: false,
                  colorHex: '#ff6b6b',
                  fill: 'linear-gradient(180deg, #ff6363 0%, #cc2929 52%, #7f1414 100%)',
                  topEdge: '#ff9c9c',
                  bottomEdge: '#4a0b0b',
                  dimFill: 'linear-gradient(180deg, #522424 0%, #2d1212 100%)',
                },
                {
                  team: 6,
                  name: 'Jade Oracle',
                  shortName: 'JAD',
                  status: general.team6GeneralStatus,
                  followers: general.team6FollowersCount,
                  active: activeExtras.has(6),
                  isSelf: false,
                  colorHex: '#1de6b8',
                  fill: 'linear-gradient(180deg, #6ef7d8 0%, #14ad8c 52%, #085746 100%)',
                  topEdge: '#adfce9',
                  bottomEdge: '#043329',
                  dimFill: 'linear-gradient(180deg, #194a40 0%, #0d2923 100%)',
                },
                {
                  team: 3,
                  name: 'Yellow Tribe',
                  shortName: 'YEL',
                  status: general.team3GeneralStatus,
                  followers: general.team3FollowersCount,
                  active: true,
                  isSelf: false,
                  colorHex: '#ffe066',
                  fill: 'linear-gradient(180deg, #ffe578 0%, #d4a624 52%, #805f0d 100%)',
                  topEdge: '#fff1ad',
                  bottomEdge: '#473407',
                  dimFill: 'linear-gradient(180deg, #524722 0%, #2d2611 100%)',
                },
                {
                  team: 7,
                  name: 'Iron Dreadlord',
                  shortName: 'IRN',
                  status: general.team7GeneralStatus,
                  followers: general.team7FollowersCount,
                  active: activeExtras.has(7),
                  isSelf: false,
                  colorHex: '#e84a90',
                  fill: 'linear-gradient(180deg, #ff85bd 0%, #c72870 52%, #660f37 100%)',
                  topEdge: '#ffb8da',
                  bottomEdge: '#3d0821',
                  dimFill: 'linear-gradient(180deg, #4f1d35 0%, #2b0f1c 100%)',
                },
                {
                  team: 4,
                  name: 'Green Tribe',
                  shortName: 'GRN',
                  status: general.team4GeneralStatus,
                  followers: general.team4FollowersCount,
                  active: true,
                  isSelf: false,
                  colorHex: '#5ae69f',
                  fill: 'linear-gradient(180deg, #62f09c 0%, #24a85a 52%, #11592f 100%)',
                  topEdge: '#a6ffca',
                  bottomEdge: '#093019',
                  dimFill: 'linear-gradient(180deg, #1f4c32 0%, #102a1b 100%)',
                },
                {
                  team: 8,
                  name: 'Jotunn God of Ice & Snow',
                  shortName: 'JTN',
                  status: general.team8GeneralStatus,
                  followers: general.team8FollowersCount,
                  active: activeExtras.has(8),
                  isSelf: false,
                  colorHex: '#5ce1ff',
                  fill: 'linear-gradient(180deg, #9ef0ff 0%, #22a7d4 52%, #0a4e6b 100%)',
                  topEdge: '#ccf7ff',
                  bottomEdge: '#052d40',
                  dimFill: 'linear-gradient(180deg, #1b4354 0%, #0e242e 100%)',
                },
              ];

              const hoveredEntry =
                hoveredTribeBar !== null
                  ? (tribeEntries.find((e) => e.team === hoveredTribeBar) ??
                    null)
                  : null;

              return (
                <>
                  <div
                    role="group"
                    aria-label="8 Tribes Diplomacy and Population"
                    className="grid min-w-0 flex-1 grid-cols-2 gap-[2px]"
                  >
                    {tribeEntries.map((entry) => {
                      const isAlly =
                        !entry.isSelf &&
                        Boolean(general.allyTeams?.[entry.team as RivalTeamId]);
                      const isAlive =
                        entry.active &&
                        (entry.status !== 'dead' || entry.followers > 0);
                      return (
                        <button
                          key={entry.team}
                          type="button"
                          aria-pressed={entry.isSelf ? undefined : isAlly}
                          aria-label={`${entry.name} — ${
                            entry.isSelf
                              ? 'Your Tribe'
                              : !entry.active
                                ? 'Inactive on this map'
                                : isAlly
                                  ? 'Ally'
                                  : 'Enemy'
                          }, ${entry.followers} followers`}
                          onPointerEnter={() => setHoveredTribeBar(entry.team)}
                          onFocus={() => setHoveredTribeBar(entry.team)}
                          onBlur={() =>
                            setHoveredTribeBar((curr) =>
                              curr === entry.team ? null : curr,
                            )
                          }
                          onClick={() => {
                            if (isSpectator) {
                              if (entry.isSelf) {
                                onZoomToGeneral();
                              } else if (entry.active) {
                                onFocusTeam(entry.team);
                              }
                              return;
                            }
                            if (entry.isSelf) {
                              onSelectGeneral();
                              onZoomToGeneral();
                            } else if (entry.active) {
                              onToggleTeamAlliance(entry.team as RivalTeamId);
                            }
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            if (entry.isSelf) {
                              onZoomToGeneral();
                            } else if (entry.active) {
                              onFocusTeam(entry.team);
                            }
                          }}
                          style={{
                            height: `${tribeBarH}px`,
                            backgroundImage: isAlive ? entry.fill : entry.dimFill,
                            borderStyle: 'solid',
                            borderWidth: '1px',
                            borderTopColor: isAlly
                              ? '#9ef0ff'
                              : isAlive
                                ? entry.topEdge
                                : '#4a4339',
                            borderLeftColor: isAlly
                              ? '#58bfff'
                              : isAlive
                                ? entry.topEdge
                                : '#3a342c',
                            borderRightColor: isAlly
                              ? '#1d5fa8'
                              : entry.bottomEdge,
                            borderBottomColor: isAlly
                              ? '#14447a'
                              : entry.bottomEdge,
                            boxShadow: isAlly
                              ? '0 0 6px rgba(88, 191, 255, 0.75), inset 0 0 0 1px rgba(255, 255, 255, 0.38)'
                              : '0 1px 1px rgba(0, 0, 0, 0.6)',
                          }}
                          className={`relative flex w-full items-center justify-between overflow-hidden rounded-[2px] px-1 transition-[filter,transform] duration-150 ${
                            entry.active
                              ? 'hover:brightness-115 active:scale-[0.97] cursor-pointer'
                              : 'cursor-default opacity-30'
                          } focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                            entry.active && !isAlive ? 'opacity-45' : ''
                          }`}
                        >
                          <span
                            className="font-mono-data font-extrabold leading-none tracking-tight text-[#080d14]"
                            style={{
                              fontSize: `${tribeBarFontSize}px`,
                              textShadow: '0 1px 0 rgba(255, 255, 255, 0.35)',
                            }}
                          >
                            {!entry.active ? '—' : isAlive ? entry.followers : '×'}
                          </span>
                          <span
                            className="font-mono-data font-extrabold leading-none tracking-tight uppercase"
                            style={{
                              fontSize: `${Math.max(6.5, tribeBarFontSize - 0.5)}px`,
                              color:
                                entry.isSelf || isAlly
                                  ? '#ffffff'
                                  : 'rgba(10, 14, 20, 0.82)',
                              textShadow:
                                entry.isSelf || isAlly
                                  ? '0 1px 2px rgba(0, 0, 0, 0.95)'
                                  : '0 1px 0 rgba(255, 255, 255, 0.25)',
                            }}
                          >
                            {entry.isSelf
                              ? 'YOU'
                              : !entry.active
                                ? entry.shortName
                                : isAlly
                                  ? 'ALLY'
                                  : isAlive
                                    ? 'FOE'
                                    : 'OUT'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Contextual Tooltip for 8-Tribe Color Bars */}
                  {hoveredEntry !== null && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute top-0 left-full z-30 ml-3 w-56 rounded-lg border px-3 py-2 text-left shadow-2xl"
                      style={{
                        backgroundColor: 'rgba(10, 15, 24, 0.95)',
                        borderColor: 'rgba(66, 138, 214, 0.52)',
                        color: '#e5eef6',
                      }}
                    >
                      {(() => {
                        const isAlly =
                          !hoveredEntry.isSelf &&
                          Boolean(
                            general.allyTeams?.[
                              hoveredEntry.team as RivalTeamId
                            ],
                          );
                        return (
                          <>
                            <div className="flex items-baseline justify-between gap-2">
                              <span
                                className="font-display text-sm font-bold tracking-wide"
                                style={{ color: hoveredEntry.colorHex }}
                              >
                                {hoveredEntry.name}
                              </span>
                              <span
                                className="font-mono-data text-[10.5px] font-bold uppercase"
                                style={{
                                  color: hoveredEntry.isSelf
                                    ? '#78c6ff'
                                    : !hoveredEntry.active
                                      ? '#8b9cb0'
                                      : isAlly
                                        ? '#64c2ff'
                                        : '#ff8a88',
                                }}
                              >
                                {hoveredEntry.isSelf
                                  ? 'You'
                                  : !hoveredEntry.active
                                    ? 'Inactive'
                                    : isAlly
                                      ? 'Ally'
                                      : 'Enemy'}
                              </span>
                            </div>
                            <div className="mt-1.5 space-y-0.5 border-t border-white/10 pt-1.5 text-[11px] font-mono-data">
                              <div className="flex justify-between">
                                <span style={{ color: '#9eb4c8' }}>General</span>
                                <span className="capitalize text-[#eef4fa]">
                                  {!hoveredEntry.active
                                    ? 'Not on map'
                                    : hoveredEntry.status === 'dead'
                                      ? 'Eliminated'
                                      : hoveredEntry.status}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span style={{ color: '#9eb4c8' }}>Followers</span>
                                <span style={{ color: hoveredEntry.colorHex }}>
                                  {hoveredEntry.active
                                    ? hoveredEntry.followers
                                    : '—'}
                                </span>
                              </div>
                            </div>
                            <div
                              className="mt-1.5 text-[10px]"
                              style={{ color: '#8ea5ba' }}
                            >
                              {hoveredEntry.isSelf
                                ? 'Click: Select & Focus Your General'
                                : hoveredEntry.active
                                  ? 'Left-click: Toggle Ally/Enemy · Right-click: Focus Camera'
                                  : 'Place this tribe spawn in the Map Editor or host a 5–8p Hut'}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* 4. 6-Column Unit Selector Strip + Segmented Power/Mana Bar */}
        {!isSpectator && (
        <div className="shrink-0">
          <UnitSelectorStrip
            tribe={tribe}
            general={general}
            scale={uiScale}
            width={dockW}
            onSelectCategory={onSelectFollowersByCategory}
            onFocusCategory={onFocusFollowersByCategory}
            onLockedUnitClick={(unitName) =>
              onNotify?.(`${unitName} are not yet unlocked.`)
            }
          />
        </div>
        )}

        {/* 5. Always-Open Active Panel (Build, Spells, or Total Population) — fills remaining vertical area */}
        {!isSpectator ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            {activeDockTab === 'spells' && general ? (
              <SpellPanel
                general={general}
                scale={uiScale}
                fillContainer
                onSelectSpell={onSelectSpell}
                onToggleSpellCharging={onToggleSpellCharging}
                onLockedSpellClick={(spellName) =>
                  onNotify?.(`${spellName} is not yet unlocked.`)
                }
              />
            ) : activeDockTab === 'population' ? (
              <PopulationPanel
                tribe={tribe}
                scale={uiScale}
                fillContainer
                onSelectCategory={onSelectFollowersByCategory}
                onFocusCategory={onFocusFollowersByCategory}
                onEjectCategory={onEjectFollowerByCategory}
                onLockedUnitClick={(unitName) =>
                  onNotify?.(`${unitName} are not yet unlocked.`)
                }
              />
            ) : (
              <BuildPanel
                placement={placement}
                scale={uiScale}
                fillContainer
                onSetPlacementKind={onSetPlacementKind}
                onRotatePlacement={onRotatePlacement}
                onLockedBuildingClick={(buildingName) =>
                  onNotify?.(`${buildingName} is not yet unlocked.`)
                }
              />
            )}
          </div>

          {/* Contextual Guard [G] Quick Button when a Knight is selected */}
          {selectedKnight && (
            <button
              type="button"
              onClick={onToggleGuard}
              aria-pressed={selectedKnight.guarding}
              title="Guard Black Wizard (hotkey G)"
              style={{
                backgroundColor: 'rgba(10, 14, 22, 0.88)',
                backgroundImage: selectedKnight.guarding
                  ? 'linear-gradient(180deg, rgba(46, 128, 206, 0.36) 0%, rgba(12, 18, 28, 0.94) 100%)'
                  : 'linear-gradient(180deg, rgba(22, 28, 40, 0.9) 0%, rgba(10, 13, 19, 0.95) 100%)',
                borderStyle: 'solid',
                borderWidth: '1.5px',
                borderTopColor: selectedKnight.guarding ? '#7cd6ff' : '#69593e',
                borderLeftColor: selectedKnight.guarding ? '#52b8f5' : '#5a4c36',
                borderRightColor: '#06070a',
                borderBottomColor: '#050609',
                boxShadow: selectedKnight.guarding
                  ? '0 0 10px rgba(82, 214, 255, 0.38), 0 6px 14px rgba(2, 5, 12, 0.55)'
                  : '0 6px 14px rgba(2, 5, 12, 0.55)',
              }}
              className="mt-1 inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold text-[#eef4fa] transition-[filter] duration-150 hover:brightness-115 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#7cd6ff]"
            >
              <Shield className="h-3.5 w-3.5 text-[#58bfff]" aria-hidden="true" />
              <span>Guard General</span>
              <span className="font-mono-data text-[10px] text-[#e2b352]">
                [G]
              </span>
            </button>
          )}
        </div>
        ) : (
          <div className="rounded-[3px] border border-[#5ce1ff]/35 bg-[#071220]/82 p-2.5 text-[11px] text-[#a7cce0] shadow-lg backdrop-blur-xs">
            <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#8be9ff]">
              <Eye className="h-3.5 w-3.5 text-[#5ce1ff]" aria-hidden="true" />
              <span>Spectator Camera</span>
            </div>
            <p className="mt-1 leading-snug text-[#8cb4cc]">
              Click any tribe bar above or anywhere on the minimap to jump the
              camera. Use WASD, arrow keys, or edge scroll to explore freely.
            </p>
          </div>
        )}
      </aside>

      {/* Contextual Follower Status Strip when a Knight, Warrior, or Firewarrior is selected */}
      {!isSpectator && selectedKnight && !placementKind && (
        <aside
          aria-label="Selected follower details"
          className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 max-w-[96vw]"
        >
          <div className="flex items-center gap-3 rounded-xl border border-white/14 bg-[#0e161ef0] px-3.5 py-2 shadow-2xl">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#58bfff]/55 bg-[#121a26]">
              <img
                src={selectedKnight.portraitDataUrl}
                alt={`${getRoleLabel(selectedKnight.role)} portrait`}
                draggable={false}
                className="h-9 w-9 object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-sm font-bold tracking-wide text-[#f4f7fa] whitespace-nowrap">
                  {getRoleLabel(selectedKnight.role)}
                  {tribe && tribe.selectedCount > 1
                    ? ` (+${tribe.selectedCount - 1})`
                    : ''}
                </span>
                <span className="font-mono-data text-[11px] text-[#6ef0ab] whitespace-nowrap">
                  Life {selectedKnight.hp}/{selectedKnight.maxHp}
                </span>
                <span className="font-mono-data text-[11px] text-[#f6c959] whitespace-nowrap">
                  Str {selectedKnight.strength} · Weak {selectedKnight.weakScale}
                </span>
                <span className="font-mono-data text-[11px] text-[#64c2ff] whitespace-nowrap">
                  +{selectedKnight.manaRate.toFixed(1)}/m
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#9eb4c8]">
                <span className="truncate max-w-[340px]">
                  {selectedKnight.roleDescription}
                </span>
                {tribe && (
                  <span className="shrink-0 font-mono-data text-[10px] text-[#7ea1bd]">
                    Tribe: {tribe.knightCount}K · {tribe.warriorCount}W ·{' '}
                    {tribe.firewarriorCount}FW
                  </span>
                )}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Contextual Building Controls when a Hut / Training Hut / Guard Tower / Fence / Gate is selected */}
      {!isSpectator && selectedHut && !generalSelected && !selectedKnight && (
        <aside
          aria-label="Building controls"
          className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center gap-2 max-w-[96vw]"
        >
          {(selectedHut.kind === 'hut' ||
            selectedHut.kind === 'guard_tower' ||
            selectedHut.kind === 'warrior_hut' ||
            selectedHut.kind === 'firewarrior_hut') &&
            selectedHut.team === 1 &&
            selectedHut.stage > 0 &&
            selectedHut.occupants > 0 && (
              <div className="flex items-center gap-3 rounded-lg bg-[#f6c959] px-4 py-1.5 text-xs font-semibold text-[#151c24] shadow-xl">
                <span>
                  {getBuildingTitle(
                    selectedHut.kind,
                    selectedHut.stage,
                    selectedHut.team,
                  )}{' '}
                  · {selectedHut.occupants}/{selectedHut.maxOccupants}{' '}
                  {selectedHut.kind === 'guard_tower'
                    ? `${getRoleLabel(selectedHut.garrisonRole)} stationed`
                    : selectedHut.kind === 'warrior_hut' ||
                        selectedHut.kind === 'firewarrior_hut'
                      ? `Training (${Math.round(selectedHut.trainingPct * 100)}%)`
                      : 'Knights inside'}
                </span>
                {selectedHut.kind === 'guard_tower' && selectedHut.alarmActive && (
                  <button
                    type="button"
                    onClick={onTriggerCallToArms}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0e3961] px-3 py-1 text-xs font-semibold text-[#9ef0ff] hover:bg-[#175186] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Call to Arms [B]</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEjectFromHut(selectedHut.id)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#151c24] px-3 py-1 text-xs font-semibold text-[#f6c959] hover:bg-[#23303f] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {selectedHut.kind === 'guard_tower'
                      ? `Eject ${getRoleLabel(selectedHut.garrisonRole)}`
                      : selectedHut.kind === 'warrior_hut' ||
                          selectedHut.kind === 'firewarrior_hut'
                        ? 'Cancel Trainee'
                        : 'Eject Knight'}
                  </span>
                </button>
              </div>
            )}

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/14 bg-[#0e161ef0] px-4 py-2.5 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#f6c959]/60 bg-[#262115] text-[#f6c959]">
                {selectedHut.kind === 'guard_tower' ? (
                  <Shield className="h-5 w-5" aria-hidden="true" />
                ) : selectedHut.kind === 'warrior_hut' ? (
                  <Swords className="h-5 w-5" aria-hidden="true" />
                ) : selectedHut.kind === 'firewarrior_hut' ? (
                  <Flame className="h-5 w-5 text-[#ff9342]" aria-hidden="true" />
                ) : selectedHut.kind === 'fence' ? (
                  <Fence className="h-5 w-5" aria-hidden="true" />
                ) : selectedHut.kind === 'gate' ? (
                  selectedHut.gateOpen ? (
                    <DoorOpen className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <DoorClosed className="h-5 w-5" aria-hidden="true" />
                  )
                ) : (
                  <Home className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-base font-bold tracking-wide text-[#f4f7fa] whitespace-nowrap">
                    {getBuildingTitle(
                      selectedHut.kind,
                      selectedHut.stage,
                      selectedHut.team,
                    )}
                  </span>
                  {selectedHut.stage === 0 ? (
                    <span className="font-mono-data text-xs text-[#f6c959]">
                      Wood {selectedHut.woodDelivered}/{selectedHut.woodRequired}
                      {selectedHut.blockedByPeople
                        ? ' · Move people off plan'
                        : selectedHut.woodDelivered >= selectedHut.woodRequired
                          ? ` · Building ${Math.round(selectedHut.constructionPct * 100)}%`
                          : ' · Needs Wood'}
                    </span>
                  ) : selectedHut.kind === 'hut' ? (
                    <span className="font-mono-data text-xs text-[#6ef0ab]">
                      {selectedHut.occupants}/{selectedHut.maxOccupants} Knights
                    </span>
                  ) : selectedHut.kind === 'warrior_hut' ||
                    selectedHut.kind === 'firewarrior_hut' ? (
                    <span className="font-mono-data text-xs text-[#74c6ff]">
                      {selectedHut.team === 1
                        ? selectedHut.occupants > 0
                          ? `Training ${selectedHut.kind === 'warrior_hut' ? 'Warrior' : 'Firewarrior'} ${Math.round(selectedHut.trainingPct * 100)}% (${selectedHut.occupants}/${selectedHut.maxOccupants})`
                          : `Send a Knight here to train ${selectedHut.kind === 'warrior_hut' ? 'Warriors' : 'Firewarriors'}`
                        : selectedHut.kind === 'warrior_hut'
                          ? 'Rival Warrior Barracks'
                          : 'Rival Firewarrior Sanctuary'}
                    </span>
                  ) : selectedHut.kind === 'guard_tower' ? (
                    <span className="font-mono-data text-xs text-[#74c6ff]">
                      {selectedHut.team === 1
                        ? selectedHut.occupants > 0
                          ? `${getRoleLabel(selectedHut.garrisonRole)} Lookout`
                          : '0/1 Lookout'
                        : selectedHut.team === 2
                          ? 'Red Tribe Defense'
                          : selectedHut.team === 3
                            ? 'Sunlight Tribe Defense'
                            : 'Green Tribe Defense'}
                    </span>
                  ) : selectedHut.kind === 'gate' ? (
                    <span className="font-mono-data text-xs text-[#74c6ff]">
                      {selectedHut.gateOpen ? 'Open' : 'Closed'}
                    </span>
                  ) : null}
                </div>
                {selectedHut.kind === 'hut' && selectedHut.stage > 0 && (
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9cb0c2] whitespace-nowrap font-mono-data">
                    <span>Breed {Math.round(selectedHut.breedingPct * 100)}%</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Upgrade{' '}
                      {selectedHut.stage >= 3
                        ? 'MAX'
                        : `${Math.round(selectedHut.upgradePct * 100)}%`}
                    </span>
                    {selectedHut.stage < 3 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            selectedHut.frontWoodCount >=
                            selectedHut.frontWoodRequired
                              ? 'text-[#6ef0ab]'
                              : 'text-[#f6c959]'
                          }
                        >
                          Wood {selectedHut.frontWoodCount}/
                          {selectedHut.frontWoodRequired}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {selectedHut.kind === 'gate' && selectedHut.stage > 0 && (
              <button
                type="button"
                onClick={() => onToggleGateOpen(selectedHut.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#f6c959] bg-[#f6c959] px-3 py-1.5 text-xs font-semibold text-[#151c24] hover:bg-[#ffd773] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959]"
              >
                {selectedHut.gateOpen ? (
                  <>
                    <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Close Gate</span>
                  </>
                ) : (
                  <>
                    <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Gate</span>
                  </>
                )}
              </button>
            )}

            {selectedHut.team === 1 && (
              <button
                type="button"
                onClick={() => {
                  if (dismantleArmedId === selectedHut.id) {
                    setDismantleArmedId(null);
                    onDismantleHut();
                  } else {
                    setDismantleArmedId(selectedHut.id);
                    onNotify?.(
                      'Careful! Click Dismantle again within 4s to confirm dismantling this building.',
                    );
                  }
                }}
                title={
                  dismantleArmedId === selectedHut.id
                    ? 'Click again to confirm dismantling this building'
                    : 'Dismantle structure and salvage wood'
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f6c959] ${
                  dismantleArmedId === selectedHut.id
                    ? 'border-[#ff6b6b] bg-[#7a1b1f] text-white hover:bg-[#962228]'
                    : 'border-[#e86b6b]/45 bg-[#2c171a] text-[#ffd4d4] hover:bg-[#3d1f23]'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {dismantleArmedId === selectedHut.id
                    ? 'Confirm Dismantle'
                    : 'Dismantle'}
                </span>
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
