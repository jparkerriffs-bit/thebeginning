import { useState } from 'react';
import {
  MANA_DISPLAY_MULTIPLIER,
  MAX_TRIBE_POPULATION,
} from '../game/constants';
import { GeneralSnapshot } from '../game/general';
import { FollowerCategory, TribeSnapshot } from '../game/knight';

const SHEET_W = 206;
export const UNIT_STRIP_BASE_H = 66;
const SEGMENT_COUNT = 34;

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
    label: 'Braves / Knights',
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

/**
 * Crisp dark-tribal unit silhouettes for the 6-column Populous selector strip.
 */
function UnitGlyphIcon({
  unitKey,
  unlocked,
  hasUnits,
  selected,
  width,
  height,
}: {
  unitKey: Exclude<UnitColumnKey, 'all'>;
  unlocked: boolean;
  hasUnits: boolean;
  selected: boolean;
  width: number;
  height: number;
}) {
  const lockedFill = '#6b6050';
  const lockedStroke = '#94836b';
  const lockedDark = '#27231e';

  const activeMode = unlocked && hasUnits;
  const gold = selected ? '#ffe47e' : activeMode ? '#e2b352' : '#807058';
  const blueGlow = selected ? '#9ef0ff' : activeMode ? '#58bfff' : '#4a647a';
  const blueDeep = activeMode ? '#173a61' : '#181e28';
  const obsidian = '#111016';

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 28 30"
      className="pointer-events-none block shrink-0"
    >
      {/* Brave / Knight: tribal shield-bearer silhouette */}
      {unitKey === 'knight' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle
            cx="14.5"
            cy="6.5"
            r="3.1"
            fill={gold}
            stroke={obsidian}
            strokeWidth="0.9"
          />
          <path
            d="M11 11.2 L18 11.2 L17.2 19.2 L11.8 19.2 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.2"
          />
          {/* Tribal axe / pack & stance */}
          <path
            d="M11 12.2 L7.2 16.5 L9.5 19"
            fill="none"
            stroke={gold}
            strokeWidth="1.8"
          />
          <path
            d="M18 12.2 L21.5 16.2"
            fill="none"
            stroke={gold}
            strokeWidth="1.8"
          />
          <path
            d="M12.5 19.5 L10.2 27.2 M16.5 19.5 L18.8 27.2"
            fill="none"
            stroke={gold}
            strokeWidth="2.1"
          />
        </g>
      )}

      {/* Warrior: sword raised + war shield */}
      {unitKey === 'warrior' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle
            cx="14"
            cy="7"
            r="3"
            fill={gold}
            stroke={obsidian}
            strokeWidth="0.9"
          />
          {/* Raised warblade */}
          <path
            d="M18.2 12 L22.5 6.8 L24.5 3.5"
            fill="none"
            stroke="#eef6ff"
            strokeWidth="1.8"
          />
          <path
            d="M10.8 11.4 L17.4 11.4 L16.6 19.2 L11.6 19.2 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.2"
          />
          {/* War shield */}
          <path
            d="M5.5 12.5 L10.5 13.8 L9.4 20.8 L5.2 18.2 Z"
            fill={blueDeep}
            stroke={gold}
            strokeWidth="1.3"
          />
          <path
            d="M12.3 19.5 L10 27.2 M16 19.5 L18.6 27.2"
            fill="none"
            stroke={gold}
            strokeWidth="2.1"
          />
        </g>
      )}

      {/* Preacher (Locked): conical hood & staff */}
      {unitKey === 'preacher' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M14 2.8 L17.5 8.5 L10.5 8.5 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          <circle
            cx="14"
            cy="8.5"
            r="2.2"
            fill={lockedDark}
            stroke={lockedStroke}
            strokeWidth="1"
          />
          <path
            d="M6.5 12.8 L21.5 12.8"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.9"
          />
          <path
            d="M11 13 L17 13 L18 22.5 L10 22.5 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          <path
            d="M12 22.8 L11.2 27.2 M16 22.8 L16.8 27.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.7"
          />
        </g>
      )}

      {/* Firewarrior: horned mask + glowing flame orb */}
      {unitKey === 'firewarrior' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Horned mask */}
          <path
            d="M10.5 4.2 L12.2 7.2 L15.8 7.2 L17.5 4.2 L16.6 9.5 L11.4 9.5 Z"
            fill={obsidian}
            stroke={gold}
            strokeWidth="1.2"
          />
          <circle cx="14" cy="8.2" r="2.1" fill={gold} />
          {/* Flame orb held out */}
          <path
            d="M22.2 6.8 C25 9.6 25.2 12.2 22.2 13.8 C19.2 12.2 19.4 9.6 22.2 6.8 Z"
            fill={activeMode ? '#ff6b1f' : lockedFill}
            stroke={activeMode ? '#ffe478' : lockedStroke}
            strokeWidth="1.1"
          />
          <path
            d="M7.5 14 L11 12.5 L17 12.5 L20.8 12.8"
            fill="none"
            stroke={gold}
            strokeWidth="1.8"
          />
          <path
            d="M10.8 12.5 L17.2 12.5 L16.5 19.6 L11.5 19.6 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.2"
          />
          <path
            d="M12.2 19.8 L9.8 27.2 M15.8 19.8 L18.2 27.2"
            fill="none"
            stroke={gold}
            strokeWidth="2.1"
          />
        </g>
      )}

      {/* Spy (Locked): crouched hooded mask */}
      {unitKey === 'spy' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M14 4 L21.2 15.8 L14 14.5 L6.8 15.8 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.2"
          />
          <circle cx="12" cy="12" r="1" fill={lockedDark} />
          <circle cx="16" cy="12" r="1" fill={lockedDark} />
          <path
            d="M9.5 16.5 L18.5 16.5 L17.5 22.8 L10.5 22.8 Z"
            fill={lockedDark}
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          <path
            d="M11.5 23 L9.5 27.2 M16.5 23 L18.5 27.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.7"
          />
        </g>
      )}
    </svg>
  );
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
  const tileH = Math.max(30, Math.round(44 * scale));
  const meterH = Math.max(8, Math.round(11 * scale));
  const iconW = Math.max(14, Math.round(22 * scale));
  const iconH = Math.max(15, Math.round(24 * scale));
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
  const litSegments = Math.round(meterRatio * SEGMENT_COUNT);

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
        className="flex flex-col gap-[3px] rounded-[3px] p-[3px] opacity-[0.82] transition-opacity duration-150 hover:opacity-[0.96]"
        style={{
          backgroundColor: 'rgba(6, 9, 15, 0.66)',
          backgroundImage:
            'linear-gradient(180deg, rgba(16, 30, 52, 0.42) 0%, rgba(7, 10, 16, 0.72) 55%, rgba(4, 6, 11, 0.82) 100%)',
          backdropFilter: 'blur(3px)',
          borderStyle: 'solid',
          borderWidth: '1.5px',
          borderTopColor: 'rgba(68, 126, 192, 0.5)',
          borderLeftColor: 'rgba(54, 102, 160, 0.38)',
          borderRightColor: 'rgba(3, 5, 10, 0.88)',
          borderBottomColor: 'rgba(2, 4, 8, 0.94)',
          boxShadow:
            'inset 0 0 0 1px rgba(20, 38, 66, 0.42), 0 6px 14px rgba(2, 5, 12, 0.52)',
          forcedColorAdjust: 'none',
        }}
      >
        {/* Top Row: 6 Slim Vertical Unit Selector Tiles */}
        <div className="grid grid-cols-6 gap-[2px]">
          {UNIT_COLUMNS.map((col) => {
            const unlocked = Boolean(col.category);
            const stats = getColumnStats(col.key);
            const hasUnits = stats.total > 0;
            const isSelected = stats.selected > 0;

            const tileBg = isSelected
              ? 'radial-gradient(circle at 50% 45%, rgba(226, 179, 82, 0.28) 0%, rgba(20, 32, 48, 0.94) 68%, rgba(10, 12, 18, 0.98) 100%)'
              : unlocked && hasUnits
                ? 'radial-gradient(circle at 50% 45%, rgba(44, 66, 98, 0.28) 0%, rgba(16, 20, 29, 0.94) 68%, rgba(9, 11, 16, 0.97) 100%)'
                : 'linear-gradient(180deg, rgba(20, 23, 31, 0.92) 0%, rgba(12, 14, 20, 0.95) 60%, rgba(8, 10, 14, 0.97) 100%)';

            return (
              <button
                key={col.key}
                type="button"
                aria-pressed={unlocked ? isSelected : undefined}
                aria-disabled={!unlocked}
                aria-label={
                  unlocked
                    ? `${col.label}: ${stats.total} total, ${stats.selected} selected`
                    : `${col.label} (Locked)`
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
                  backgroundColor: 'rgba(13, 15, 22, 0.94)',
                  backgroundImage: tileBg,
                  borderStyle: 'solid',
                  borderWidth: '1.5px',
                  borderTopColor: isSelected
                    ? '#f7d26a'
                    : unlocked && hasUnits
                      ? '#6b5a3e'
                      : '#36302a',
                  borderLeftColor: isSelected
                    ? '#e6b84c'
                    : unlocked && hasUnits
                      ? '#5b4c35'
                      : '#2d2822',
                  borderRightColor: isSelected ? '#6d4b18' : '#050609',
                  borderBottomColor: isSelected ? '#593b12' : '#040508',
                  boxShadow: isSelected
                    ? 'inset 0 0 0 1px rgba(246, 201, 89, 0.72), 0 0 7px rgba(82, 214, 255, 0.42)'
                    : 'inset 0 1px 0 rgba(255, 224, 152, 0.08)',
                  forcedColorAdjust: 'none',
                }}
                className={`relative flex flex-col items-center justify-between overflow-hidden px-[1px] py-[2px] transition-[filter,box-shadow] duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                  unlocked
                    ? 'hover:brightness-115 cursor-pointer'
                    : 'opacity-70 cursor-default'
                }`}
              >
                {col.key === 'all' ? (
                  /* Column 1: Vertical Emerald Green Population Fill Bar */
                  <div
                    aria-hidden="true"
                    className="relative mt-[1px] w-[42%] flex-1 overflow-hidden rounded-[1px]"
                    style={{
                      backgroundColor: '#0e131b',
                      border: '1px solid rgba(168, 142, 94, 0.55)',
                      boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.85)',
                    }}
                  >
                    <div
                      className="absolute inset-x-0 bottom-0 transition-all duration-200"
                      style={{
                        height: `${Math.max(population > 0 ? 8 : 0, Math.round(popRatio * 100))}%`,
                        backgroundImage:
                          'linear-gradient(90deg, #279c57 0%, #52eb8f 48%, #228a4c 100%)',
                        boxShadow: '0 0 5px rgba(72, 220, 132, 0.6)',
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-1 items-center justify-center">
                    <UnitGlyphIcon
                      unitKey={col.key}
                      unlocked={unlocked}
                      hasUnits={hasUnits}
                      selected={isSelected}
                      width={iconW}
                      height={iconH}
                    />
                  </div>
                )}

                <span
                  className="font-mono-data font-bold leading-none tracking-tight tabular-nums"
                  style={{
                    fontSize: `${numFontSize}px`,
                    color: isSelected
                      ? '#ffe699'
                      : unlocked && hasUnits
                        ? '#f2e4c4'
                        : '#6f6659',
                    textShadow: '0 1px 2px rgba(0, 0, 0, 0.95)',
                  }}
                >
                  {formatUnitCount(stats.total, col.key === 'all')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Row: Iconic Segmented Horizontal Mana Bar (Followers + General Spell Charging) */}
        <div
          role="img"
          aria-label={
            manaWasted
              ? 'Mana wasted — enable spell charging or train followers'
              : `Mana used: ${displayManaUsed} of ${displayManaPerMin} per minute across ${population} followers and General`
          }
          onPointerEnter={() => setHoveredKey('meter')}
          className="relative flex items-center overflow-hidden rounded-[2px] px-[2px]"
          style={{
            height: `${meterH}px`,
            backgroundColor: manaWasted ? '#3a0d12' : '#0b0e15',
            borderStyle: 'solid',
            borderWidth: '1px',
            borderTopColor: manaWasted
              ? '#ff6b72'
              : isManaStrained
                ? '#e6a23c'
                : '#050609',
            borderLeftColor: manaWasted
              ? '#ff6b72'
              : isManaStrained
                ? '#d4902c'
                : '#06080c',
            borderRightColor: manaWasted
              ? '#ff6b72'
              : isManaStrained
                ? '#a86b1a'
                : '#65553b',
            borderBottomColor: manaWasted
              ? '#ff6b72'
              : isManaStrained
                ? '#a86b1a'
                : '#736043',
            boxShadow: manaWasted
              ? '0 0 8px rgba(255, 59, 71, 0.7)'
              : 'inset 0 1px 2px rgba(0, 0, 0, 0.85)',
          }}
        >
          <div className="flex h-[74%] w-full items-stretch gap-[1.5px]">
            {Array.from({ length: SEGMENT_COUNT }, (_, idx) => {
              const filled = idx < litSegments;
              const isHighTier = idx >= Math.floor(SEGMENT_COUNT * 0.72);
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="block flex-1 rounded-[0.5px]"
                  style={{
                    backgroundColor: manaWasted
                      ? '#e62835'
                      : filled
                        ? isManaStrained
                          ? '#f0a83a'
                          : isHighTier
                            ? '#48dc84'
                            : '#4caee8'
                        : 'rgba(130, 148, 168, 0.22)',
                    boxShadow:
                      filled && !manaWasted
                        ? isManaStrained
                          ? '0 0 3px rgba(240, 168, 58, 0.55)'
                          : isHighTier
                            ? '0 0 3px rgba(72, 220, 132, 0.55)'
                            : '0 0 3px rgba(76, 174, 232, 0.45)'
                        : 'none',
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
                color: '#ffffff',
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.95)',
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
                  <span style={{ color: '#b6c7d8' }}>General Mana</span>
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
                      {hoveredCol.label}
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
                    {hoveredCol.summary}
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
