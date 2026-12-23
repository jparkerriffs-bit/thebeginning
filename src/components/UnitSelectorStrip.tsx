import { useState } from 'react';
import {
  MANA_DISPLAY_MULTIPLIER,
  MAX_TRIBE_POPULATION,
} from '../game/constants';
import { GeneralSnapshot } from '../game/general';
import { FollowerCategory, TribeSnapshot } from '../game/knight';

const SHEET_W = 206;
export const UNIT_STRIP_BASE_H = 66;
const SEGMENT_COUNT = 18;

type UnitColumnKey =
  | 'all'
  | 'knight'
  | 'warrior'
  | 'preacher'
  | 'firewarrior'
  | 'spy';

interface UnitColumnDef {
  key: UnitColumnKey;
  label: string;
  category?: FollowerCategory;
  summary: string;
}

export const UNIT_COLUMNS: UnitColumnDef[] = [
  {
    key: 'all',
    label: 'Total Population',
    category: 'all',
    summary:
      'All living followers in your tribe. Repeated left-clicks select one more follower at a time.',
  },
  {
    key: 'knight',
    label: 'Braves',
    category: 'knight',
    summary:
      'Builders, woodchoppers, and hut breeders who power your tribe and train into specialists.',
  },
  {
    key: 'warrior',
    label: 'Warriors',
    category: 'warrior',
    summary:
      'Heavy melee fighters trained at Warrior Huts. Excels at close combat, siege, and Call to Arms.',
  },
  {
    key: 'preacher',
    label: 'Preachers',
    summary: 'Trained at Temples to convert rival followers (not yet unlocked).',
  },
  {
    key: 'firewarrior',
    label: 'Firewarriors',
    category: 'firewarrior',
    summary:
      'Ranged AoE fireball specialists trained at Firewarrior Huts. Gains bonus range in Guard Towers.',
  },
  {
    key: 'spy',
    label: 'Spies',
    summary:
      'Trained at Spy Huts to disguise and sabotage enemy villages (not yet unlocked).',
  },
];

function formatUnitCount(count: number, totalColumn = false): string {
  if (totalColumn) return String(count);
  return count < 10 ? `0${count}` : String(count);
}

interface UnitSelectorStripProps {
  tribe: TribeSnapshot | null;
  general: GeneralSnapshot | null;
  scale: number;
  width?: number;
  onSelectCategory: (
    category: FollowerCategory,
    mode?: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect',
    additive?: boolean,
  ) => void;
  onFocusCategory?: (
    category: FollowerCategory,
    mode?: 'all' | 'selected' | 'idle' | 'inHut' | 'working',
  ) => void;
  onLockedUnitClick?: (unitName: string) => void;
}

export function UnitSelectorStrip({
  tribe,
  general,
  scale,
  width,
  onSelectCategory,
  onFocusCategory,
  onLockedUnitClick,
}: UnitSelectorStripProps) {
  const [hoveredKey, setHoveredKey] = useState<UnitColumnKey | 'meter' | null>(
    null,
  );

  const panelW = width ?? Math.round(SHEET_W * scale);
  // Snug carved stone tablets filling the full dock width with tight stone seams
  const tileW = Math.max(30, (panelW - 14) / 6);
  const tileH = Math.round(Math.min(82, Math.max(44, tileW * 1.92)));
  // ManaBar artwork is 1223x192, fitted flush inside the stone border
  const meterH = Math.max(20, Math.round((panelW - 4) * (192 / 1223)));
  const numFontSize = Math.max(8, Math.round(10 * scale));

  const population = tribe?.population ?? 0;
  const maxPopulation = tribe?.maxPopulation ?? MAX_TRIBE_POPULATION;
  const popRatio = Math.max(
    0,
    Math.min(1, population / Math.max(1, maxPopulation)),
  );

  // Segmented horizontal Mana Bar reflects real live 50/50 mana flow (Spells & Training)
  const manaPerMin = general?.manaPerMinute ?? 0;
  const generalManaPerMin = general?.generalManaPerMinute ?? 0;
  const followerManaPerMin = general?.followerManaPerMinute ?? 0;
  const manaUsedPerMin = general?.manaUsedPerMinute ?? 0;
  const spellManaUsedPerMin = general?.spellManaUsedPerMinute ?? 0;
  const trainingManaUsedPerMin = general?.trainingManaUsedPerMinute ?? 0;
  const spellManaSharePct = general?.spellManaSharePct ?? 0;
  const trainingManaSharePct = general?.trainingManaSharePct ?? 0;
  const chargingSpellCount = general?.chargingSpellIds.length ?? 0;
  const manaWasted = Boolean(general?.manaWasted);
  const isManaStrained = false;

  const displayManaPerMin = Math.round(manaPerMin * MANA_DISPLAY_MULTIPLIER);
  const displayGeneralMana = Math.round(
    generalManaPerMin * MANA_DISPLAY_MULTIPLIER,
  );
  const displayFollowerMana = Math.round(
    followerManaPerMin * MANA_DISPLAY_MULTIPLIER,
  );
  const displayManaUsed = Math.round(manaUsedPerMin * MANA_DISPLAY_MULTIPLIER);
  const displaySpellManaUsed = Math.round(
    spellManaUsedPerMin * MANA_DISPLAY_MULTIPLIER,
  );
  const displayTrainingManaUsed = Math.round(
    trainingManaUsedPerMin * MANA_DISPLAY_MULTIPLIER,
  );

  // Progressive scale against full tribe mana output (~900/min = ~24 active followers + General)
  // Shows actual active mana flow used by Followers & General when charging spells
  const activeFlow = manaWasted ? manaPerMin : manaUsedPerMin;
  const meterRatio =
    activeFlow <= 0
      ? 0
      : Math.max(
          0.05,
          Math.min(1, Math.pow(activeFlow / 900, 0.72)),
        );
  const litSegments = manaWasted ? SEGMENT_COUNT : Math.round(meterRatio * SEGMENT_COUNT);
  const isManaWastedFull = manaWasted && litSegments >= SEGMENT_COUNT;

  const getColumnStats = (key: UnitColumnKey) => {
    if (!tribe) {
      return { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 };
    }
    if (
      key === 'all' ||
      key === 'knight' ||
      key === 'warrior' ||
      key === 'firewarrior'
    ) {
      return tribe.breakdown[key];
    }
    return { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 };
  };

  const isLokiPlayer = general?.spriteVariant === 'green_wizard';
  const isRedTribe = general?.spriteVariant === 'red';
  const getColLabel = (col: UnitColumnDef) =>
    isLokiPlayer && col.key === 'firewarrior' ? 'Archers' : col.label;
  const getColSummary = (col: UnitColumnDef) =>
    isLokiPlayer && col.key === 'firewarrior'
      ? 'Loki forest rangers trained at Archer Lodges. Fires swift feathered arrows with bonus range in Guard Posts.'
      : col.summary;

  const hoveredCol =
    hoveredKey && hoveredKey !== 'meter'
      ? UNIT_COLUMNS.find((c) => c.key === hoveredKey) ?? null
      : null;

  return (
    <div
      role="group"
      aria-label="Tribe unit selector"
      className="spell-panel-preserve relative select-none"
      style={{ width: `${panelW}px`, forcedColorAdjust: 'none' }}
      onPointerLeave={() => setHoveredKey(null)}
    >
      <div
        className="flex flex-col gap-[2px] p-[2px]"
        style={{
          backgroundColor: '#2c2b26',
          backgroundImage:
            "linear-gradient(180deg, rgba(28, 27, 23, 0.14) 0%, rgba(12, 12, 10, 0.28) 100%), url('/spellpanel/background.jpg')",
          backgroundSize: '100% 100%',
          backgroundPosition: 'center',
          borderStyle: 'solid',
          borderWidth: '2px',
          borderTopColor: '#666359',
          borderLeftColor: '#56544b',
          borderRightColor: '#1e1f1b',
          borderBottomColor: '#161714',
          boxShadow:
            'inset 0 1px 0 rgba(218, 212, 194, 0.22), inset 0 -1px 2px rgba(0, 0, 0, 0.72), 0 4px 12px rgba(0, 0, 0, 0.65)',
          forcedColorAdjust: 'none',
        }}
      >
        {/* Top Row: 6 Snug Carved Stone Unit Selector Tablets */}
        <div className="grid grid-cols-6 gap-[2px]">
          {UNIT_COLUMNS.map((col) => {
            const unlocked = Boolean(col.category);
            const stats = getColumnStats(col.key);
            const hasUnits = stats.total > 0;
            const isSelected = stats.selected > 0;
            const colLabel = getColLabel(col);

            return (
              <button
                key={col.key}
                type="button"
                aria-pressed={unlocked ? isSelected : undefined}
                aria-disabled={!unlocked}
                aria-label={
                  unlocked
                    ? `${colLabel}: ${stats.total} total, ${stats.selected} selected`
                    : `${colLabel} (Locked)`
                }
                onPointerEnter={() => setHoveredKey(col.key)}
                onFocus={() => setHoveredKey(col.key)}
                onBlur={() =>
                  setHoveredKey((curr) => (curr === col.key ? null : curr))
                }
                onClick={() => {
                  if (col.category) {
                    onSelectCategory(col.category, 'toggle');
                  } else {
                    onLockedUnitClick?.(col.label);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (col.category) {
                    onFocusCategory?.(col.category, 'all');
                  }
                }}
                style={{
                  height: `${tileH}px`,
                  backgroundColor: '#55584f',
                  backgroundImage: `url(/spellpanel/people/${col.key}.png)`,
                  backgroundSize: '100% 100%',
                  backgroundPosition: 'center',
                  filter: isSelected
                    ? 'brightness(1.15) saturate(1.08)'
                    : !unlocked
                      ? 'brightness(0.7) saturate(0.75)'
                      : hasUnits
                        ? 'none'
                        : 'brightness(0.88) saturate(0.9)',
                  borderStyle: 'solid',
                  borderWidth: '1px',
                  borderColor: isSelected ? '#e2e5d9' : '#262722',
                  borderRadius: '2px',
                  boxShadow: isSelected
                    ? '0 0 8px rgba(226, 232, 214, 0.65), inset 0 0 0 1px rgba(255,255,255,0.4)'
                    : 'inset 0 1px 0 rgba(215, 210, 195, 0.16), 0 1px 3px rgba(0,0,0,0.55)',
                  forcedColorAdjust: 'none',
                }}
                className={`relative flex flex-col items-stretch overflow-hidden transition-[filter,box-shadow] duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                  unlocked
                    ? 'hover:brightness-110 cursor-pointer'
                    : 'opacity-90 cursor-default'
                }`}
              >
                {/* Live overlays on the baked people-panel tablet artwork:
                    dynamic population vial (all column) + count in the slot */}
                {col.key === 'all' && (
                  <div
                    aria-hidden="true"
                    className="absolute overflow-hidden rounded-b-full rounded-t-[3px]"
                    style={{
                      left: '31.5%',
                      top: '10.5%',
                      width: '37%',
                      height: '52.5%',
                      backgroundColor: '#06231a',
                      border: '1.5px solid rgba(20, 26, 18, 0.85)',
                      boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.8)',
                    }}
                  >
                    <div
                      className="absolute inset-x-0 bottom-0 transition-all duration-200"
                      style={{
                        height: `${Math.max(population > 0 ? 10 : 0, Math.round(popRatio * 100))}%`,
                        backgroundImage:
                          'linear-gradient(90deg, #1d8a46 0%, #5cf59a 48%, #1d7a3e 100%)',
                        boxShadow: '0 0 6px rgba(72, 220, 132, 0.75)',
                      }}
                    />
                    <div
                      className="absolute top-[5%] bottom-[10%] left-[16%] w-[15%] rounded-full"
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.3)' }}
                    />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute flex items-center justify-center"
                  style={{ left: '15%', right: '15%', top: '72%', height: '20%' }}
                >
                  <span
                    className="font-mono-data font-bold leading-none tracking-tight tabular-nums"
                    style={{
                      fontSize: `${numFontSize + 2}px`,
                      color: isSelected
                        ? '#ffffff'
                        : unlocked && hasUnits
                          ? '#e8e9e2'
                          : '#9a9d94',
                      textShadow: '0 1px 3px rgba(0, 0, 0, 0.95)',
                    }}
                  >
                    {formatUnitCount(stats.total, col.key === 'all')}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Row: Stone-framed crystal Mana Charge Bar (Followers + General) */}
        <div
          role="img"
          aria-label={
            manaWasted
              ? 'Mana wasted — enable spell charging or train followers'
              : `Mana used: ${displayManaUsed} of ${displayManaPerMin} per minute across ${population} followers and Shaman`
          }
          onPointerEnter={() => setHoveredKey('meter')}
          className={`relative overflow-hidden rounded-[2px] ${
            isManaWastedFull
              ? isRedTribe
                ? 'mana-wasted-glow-red'
                : 'mana-wasted-glow'
              : ''
          }`}
          style={{
            height: `${meterH}px`,
            backgroundColor: '#31302a',
            backgroundImage: 'url(/spellpanel/ManaBar.png)',
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
            border: isManaWastedFull
              ? isRedTribe
                ? '1px solid rgba(255, 92, 82, 0.92)'
                : '1px solid rgba(255, 118, 174, 0.88)'
              : '1px solid #22231e',
          }}
        >
          {isManaWastedFull && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: isRedTribe
                  ? 'radial-gradient(ellipse at 50% 50%, rgba(255, 62, 52, 0.48) 0%, rgba(210, 22, 22, 0.28) 68%, rgba(145, 10, 10, 0.16) 100%)'
                  : 'radial-gradient(ellipse at 50% 50%, rgba(255, 74, 146, 0.42) 0%, rgba(212, 24, 92, 0.24) 68%, rgba(164, 12, 66, 0.14) 100%)',
                mixBlendMode: 'screen',
              }}
            />
          )}

          {/* Live crystal segments aligned over the artwork's baked slots
              (slots start at 6.6% width, 37% height in the 1223x192 art) */}
          <div
            className="absolute flex items-stretch"
            style={{ left: '6.6%', top: '37%', width: '86.4%', height: '28.6%', gap: '1.5px' }}
          >
            {Array.from({ length: SEGMENT_COUNT }, (_, idx) => {
              const filled = idx < litSegments;
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="block flex-1 rounded-[2px]"
                  style={{
                    backgroundImage: manaWasted
                      ? isRedTribe
                        ? 'linear-gradient(135deg, rgba(255,235,232,0.72) 0%, rgba(255,255,255,0) 42%), linear-gradient(180deg, #ff7a70 0%, #dc2626 52%, #991b1b 100%)'
                        : 'linear-gradient(135deg, rgba(255,245,250,0.72) 0%, rgba(255,255,255,0) 42%), linear-gradient(180deg, #ff92bc 0%, #f43f72 52%, #b91c48 100%)'
                      : filled
                        ? isManaStrained
                          ? 'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 40%), linear-gradient(180deg, #fcd34d 0%, #f59e0b 55%, #92400e 100%)'
                          : 'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 40%), linear-gradient(180deg, #7dd3fc 0%, #0ea5e9 55%, #0369a1 100%)'
                        : 'linear-gradient(180deg, #3d4038 0%, #282a24 100%)',
                    border: `1px solid ${
                      manaWasted
                        ? isRedTribe
                          ? '#ff857a'
                          : '#ff8ab6'
                        : filled
                          ? '#05283d'
                          : '#14130f'
                    }`,
                    boxShadow: manaWasted
                      ? isRedTribe
                        ? '0 0 8px rgba(255, 62, 52, 0.96), 0 0 14px rgba(220, 24, 24, 0.78), inset 0 1px 0 rgba(255, 224, 220, 0.9)'
                        : '0 0 8px rgba(255, 72, 138, 0.95), 0 0 14px rgba(244, 38, 108, 0.72), inset 0 1px 0 rgba(255, 232, 242, 0.9)'
                      : filled
                        ? isManaStrained
                          ? '0 0 4px rgba(240, 168, 58, 0.65), inset 0 1px 0 rgba(255,255,255,0.45)'
                          : '0 0 4px rgba(56, 189, 248, 0.65), inset 0 1px 0 rgba(255,255,255,0.45)'
                        : 'inset 0 1px 2px rgba(0,0,0,0.6)',
                  }}
                />
              );
            })}
          </div>

          {manaWasted && (
            <span
              className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono-data font-bold tracking-wider uppercase"
              style={{
                fontSize: `${Math.max(7, Math.round(7.5 * scale))}px`,
                color: '#fff5f5',
                textShadow: isRedTribe
                  ? '0 0 8px rgba(255, 58, 48, 0.98), 0 0 14px rgba(220, 24, 24, 0.95), 0 1px 2px rgba(0, 0, 0, 0.98)'
                  : '0 0 8px rgba(255, 64, 136, 0.98), 0 0 14px rgba(235, 24, 102, 0.92), 0 1px 2px rgba(0, 0, 0, 0.98)',
              }}
            >
              Mana Wasted
            </span>
          )}
        </div>
      </div>

      {/* Contextual Right-Side Tooltip matching SpellPanel */}
      {hoveredKey && (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-0 left-full z-30 ml-3 w-64 rounded-lg border px-3 py-2 text-left shadow-2xl"
          style={{
            backgroundColor: 'rgba(10, 15, 24, 0.95)',
            borderColor: 'rgba(66, 138, 214, 0.52)',
            color: '#e5eef6',
          }}
        >
          {hoveredKey === 'meter' ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="font-display text-sm font-bold tracking-wide"
                  style={{
                    color: manaWasted
                      ? '#ff8b91'
                      : isManaStrained
                        ? '#ffd27d'
                        : '#f9ecc6',
                  }}
                >
                  {manaWasted
                    ? 'Mana Wasted'
                    : isManaStrained
                      ? 'Mana Strained'
                      : 'Tribe Mana Flow'}
                </span>
                <span
                  className="font-mono-data text-[11px]"
                  style={{
                    color: manaWasted
                      ? '#ff6b72'
                      : isManaStrained
                        ? '#f6b94c'
                        : '#64c2ff',
                  }}
                >
                  {displayManaUsed.toLocaleString()}/m used
                </span>
              </div>
              <div className="mt-1.5 space-y-1 border-t border-white/10 pt-1.5 text-[11px] font-mono-data">
                <div className="flex items-center justify-between">
                  <span style={{ color: '#b6c7d8' }}>Shaman Mana</span>
                  <span style={{ color: '#9ed9ff' }}>
                    +{displayGeneralMana.toLocaleString()}/m
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: '#b6c7d8' }}>
                    Followers ({population})
                  </span>
                  <span style={{ color: '#6ef0ab' }}>
                    +{displayFollowerMana.toLocaleString()}/m
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: '#b6c7d8' }}>
                    Spells ({spellManaSharePct}% · {chargingSpellCount})
                  </span>
                  <span style={{ color: '#f6c959' }}>
                    {displaySpellManaUsed.toLocaleString()}/m
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: '#b6c7d8' }}>
                    Training ({trainingManaSharePct}%)
                  </span>
                  <span style={{ color: '#58d2ff' }}>
                    {displayTrainingManaUsed.toLocaleString()}/m
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: '#b6c7d8' }}>Total Live Flow</span>
                  <span style={{ color: '#d7e6f5' }}>
                    +{displayManaPerMin.toLocaleString()}/m
                  </span>
                </div>
              </div>
              {manaWasted ? (
                <p className="mt-1 text-[10px] text-[#ffb0b4]">
                  No spells are charging and no followers are training — excess
                  mana is wasted.
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-[#8ea5ba]">
                  Live 50/50 split between active spells & training (reroutes
                  100% if only one is active).
                </p>
              )}
            </>
          ) : hoveredCol ? (
            (() => {
              const stats = getColumnStats(hoveredCol.key);
              const unlocked = Boolean(hoveredCol.category);
              return (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className="font-display text-sm font-bold tracking-wide"
                      style={{ color: '#f9ecc6' }}
                    >
                      {getColLabel(hoveredCol)}
                    </span>
                    <span
                      className="font-mono-data text-[11px] whitespace-nowrap"
                      style={{ color: unlocked ? '#6ef0ab' : '#9eb1c2' }}
                    >
                      {unlocked
                        ? hoveredCol.key === 'all'
                          ? `${stats.total} / ${maxPopulation} Cap`
                          : `${stats.total} Total`
                        : 'Locked'}
                    </span>
                  </div>
                  <p
                    className="mt-1 text-[11px] leading-snug"
                    style={{ color: '#c8d6e3' }}
                  >
                    {getColSummary(hoveredCol)}
                  </p>
                  {unlocked && (
                    <div className="mt-1.5 space-y-0.5 border-t border-white/10 pt-1.5 text-[10.5px] font-mono-data">
                      <div className="flex justify-between">
                        <span style={{ color: '#9eb4c8' }}>Selected</span>
                        <span style={{ color: '#ffe699' }}>{stats.selected}</span>
                      </div>
                      <div className="flex justify-between">
                        <span style={{ color: '#9eb4c8' }}>Idle</span>
                        <span style={{ color: '#6ef0ab' }}>{stats.idle}</span>
                      </div>
                      <div className="flex justify-between">
                        <span style={{ color: '#9eb4c8' }}>In Hut</span>
                        <span style={{ color: '#f6c959' }}>{stats.inHut}</span>
                      </div>
                      <div className="flex justify-between">
                        <span style={{ color: '#9eb4c8' }}>Working</span>
                        <span style={{ color: '#64c2ff' }}>{stats.working}</span>
                      </div>
                      <div
                        className="pt-1 text-[10px] font-sans"
                        style={{ color: '#8ea5ba' }}
                      >
                        Left-click: Select 1 (keep clicking for more) · Right-click: Go to unit
                      </div>
                    </div>
                  )}
                </>
              );
            })()
          ) : null}
        </div>
      )}
    </div>
  );
}
