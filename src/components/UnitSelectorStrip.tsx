import { useState, type CSSProperties } from 'react';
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

// Deterministic weathering cracks per tablet: [left%, top%, rotationDeg]
const CRACK_PATTERNS: Array<[number, number, number]> = [
  [12, 14, 38],
  [55, 8, -24],
  [20, 38, 62],
  [48, 30, -48],
  [8, 58, 18],
  [60, 52, -35],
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
  // Stone-carved palette: dull gray-brown figures normally, glowing gold
  // when this follower type is selected (matching the tablet HUD artwork).
  const activeMode = unlocked && hasUnits;
  const gold = selected ? '#f0bc5e' : activeMode ? '#a89371' : '#77694f';
  const blueGlow = selected ? '#ffe08a' : activeMode ? '#c9b48a' : '#8d7c5e';
  const blueDeep = selected ? '#7a5210' : activeMode ? '#6e5a3c' : '#54452f';
  const obsidian = '#3a2f1c';
  const lockedFill = gold;
  const lockedStroke = blueGlow;
  const lockedDark = blueDeep;

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 28 30"
      className="pointer-events-none block shrink-0"
      style={
        selected
          ? { filter: 'drop-shadow(0 0 3.5px rgba(255, 190, 80, 0.85))' }
          : undefined
      }
    >
      {/* Brave / Knight: plain carved follower figure in a loincloth */}
      {unitKey === 'knight' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle
            cx="14"
            cy="6.2"
            r="3.1"
            fill={gold}
            stroke={obsidian}
            strokeWidth="0.9"
          />
          {/* Torso */}
          <path
            d="M11 10.2 L17 10.2 L16.6 17.5 L11.4 17.5 Z"
            fill={gold}
            stroke={obsidian}
            strokeWidth="0.9"
          />
          {/* Arms hanging at sides */}
          <path
            d="M11 11 L8.6 17.2 M17 11 L19.4 17.2"
            fill="none"
            stroke={gold}
            strokeWidth="2"
          />
          {/* Loincloth */}
          <path
            d="M11.2 17.4 L16.8 17.4 L16.2 21.5 L11.8 21.5 Z"
            fill={blueDeep}
            stroke={obsidian}
            strokeWidth="0.8"
          />
          {/* Legs */}
          <path
            d="M12.4 21.5 L11.8 27.4 M15.6 21.5 L16.2 27.4"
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

      {/* Preacher (Locked): hooded robed figure holding a sun staff */}
      {unitKey === 'preacher' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Robe */}
          <path
            d="M10.5 8.5 L17.5 8.5 L18.6 23 L9.4 23 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          {/* Hood + shadowed face */}
          <path
            d="M9.8 8.8 C9.8 4.8 11.4 2.8 14 2.8 C16.6 2.8 18.2 4.8 18.2 8.8 L17 9.6 L11 9.6 Z"
            fill={lockedDark}
            stroke={lockedStroke}
            strokeWidth="1"
          />
          <circle cx="14" cy="7" r="1.9" fill="#241d12" stroke="none" />
          {/* Collar */}
          <path d="M11 11.5 L17 11.5 L16.4 13.4 L11.6 13.4 Z" fill={lockedDark} />
          {/* Staff with sun emblem */}
          <path d="M21.5 6.5 L21.5 23.5" fill="none" stroke={lockedStroke} strokeWidth="1.6" />
          <circle cx="21.5" cy="5.2" r="2.1" fill="none" stroke={lockedStroke} strokeWidth="1.2" />
          <path
            d="M21.5 1.8 L21.5 3 M21.5 7.4 L21.5 8.6 M18.2 5.2 L19.4 5.2 M23.6 5.2 L24.8 5.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          {/* Robe hem feet */}
          <path
            d="M11.5 23 L11 27 M16.5 23 L17 27"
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

      {/* Spy (Locked): crouched hooded figure with a dagger */}
      {unitKey === 'spy' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Hooded head (peak leaning forward) */}
          <path
            d="M12.5 2.8 L19.5 8.5 C18 9.8 15.5 10.2 13.5 9.8 L10 11 C10 7 10.8 4.2 12.5 2.8 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          <path d="M12.8 7.2 L16.8 8.2 L13.8 9.6 L12 8.6 Z" fill="#1c160e" />
          {/* Crouching torso leaning forward */}
          <path
            d="M10.8 10.5 L18.5 11.5 L17.5 18.5 L11.5 18 L9.8 13 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.1"
          />
          {/* Rear arm back, dagger hand forward-low */}
          <path d="M17.5 13 L21 16.5" fill="none" stroke={lockedStroke} strokeWidth="1.7" />
          <path d="M21 16.5 L24.5 20.5" fill="none" stroke={lockedStroke} strokeWidth="1.2" />
          <path d="M11 17.5 L8 21" fill="none" stroke={lockedStroke} strokeWidth="1.7" />
          {/* Mid-stride legs */}
          <path
            d="M12.5 18.5 L10 24 L8.2 26.8 M16.8 18.5 L19.5 23 L21.5 25.5"
            fill="none"
            stroke={lockedFill}
            strokeWidth="2"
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
  // Tall stone tablets (as in the supplied artwork): each tile is roughly
  // 2.85x taller than wide, capped so the dock keeps room for its panels.
  const tileW = Math.max(30, (panelW - 18) / 6);
  const tileH = Math.round(Math.min(190, Math.max(92, tileW * 2.85)));
  const meterH = Math.max(20, Math.round(24 * scale));
  const iconW = Math.max(16, Math.round(tileW * 0.68));
  const iconH = Math.max(20, Math.round(tileH * 0.52));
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
        <div className="grid grid-cols-6 gap-[5px]">
          {UNIT_COLUMNS.map((col, colIndex) => {
            const unlocked = Boolean(col.category);
            const stats = getColumnStats(col.key);
            const hasUnits = stats.total > 0;
            const isSelected = stats.selected > 0;

            // Stone tablet frame: dull weathered stone normally, warm gold
            // stone with a glow when this follower type is selected.
            const tileBg = isSelected
              ? 'linear-gradient(165deg, #dcb87e 0%, #b28f4f 42%, #8a6832 100%)'
              : unlocked && hasUnits
                ? 'linear-gradient(165deg, #a6916c 0%, #857152 48%, #6d5b41 100%)'
                : 'linear-gradient(165deg, #7e7059 0%, #645540 55%, #524636 100%)';
            const innerBg = isSelected
              ? 'radial-gradient(ellipse at 50% 42%, rgba(255, 214, 120, 0.45) 0%, rgba(214, 178, 106, 0.2) 48%, rgba(0,0,0,0) 80%), linear-gradient(180deg, #a5854f 0%, #86683a 55%, #75582e 100%)'
              : unlocked && hasUnits
                ? 'radial-gradient(ellipse at 35% 22%, rgba(255,240,200,0.14) 0%, rgba(0,0,0,0) 55%), radial-gradient(ellipse at 72% 82%, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0) 55%), linear-gradient(180deg, #97835f 0%, #7d6a4c 55%, #6a5940 100%)'
                : 'linear-gradient(180deg, #77694f 0%, #60513d 55%, #524433 100%)';
            const slotH = Math.max(15, Math.round(tileH * 0.17));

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
                  padding: '5px',
                  backgroundColor: '#6d5b41',
                  backgroundImage: tileBg,
                  borderStyle: 'solid',
                  borderWidth: '2px',
                  borderColor: isSelected ? '#7a5210' : '#453826',
                  borderRadius: '7px',
                  boxShadow: isSelected
                    ? '0 0 12px rgba(255, 190, 80, 0.55), inset 0 2px 0 rgba(255, 240, 200, 0.65), inset 0 -3px 0 rgba(90, 60, 10, 0.55), inset 2px 0 0 rgba(255, 240, 200, 0.35), inset -2px 0 0 rgba(60, 40, 5, 0.4)'
                    : 'inset 0 2px 0 rgba(255, 240, 200, 0.28), inset 0 -3px 0 rgba(30, 22, 8, 0.45), inset 2px 0 0 rgba(255, 240, 200, 0.14), inset -2px 0 0 rgba(30, 22, 8, 0.35)',
                  forcedColorAdjust: 'none',
                }}
                className={`relative flex flex-col items-stretch overflow-hidden transition-[filter,box-shadow] duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                  unlocked
                    ? 'hover:brightness-110 cursor-pointer'
                    : 'opacity-85 cursor-default'
                }`}
              >
                {/* Recessed stone inner panel with carved figure / mana vial */}
                <div
                  aria-hidden="true"
                  className="relative w-full min-h-0 flex-1 overflow-hidden rounded-[4px]"
                  style={{
                    backgroundImage: innerBg,
                    border: `1px solid ${isSelected ? 'rgba(255, 224, 140, 0.75)' : 'rgba(56, 44, 26, 0.9)'}`,
                    boxShadow: isSelected
                      ? 'inset 0 4px 10px rgba(50, 35, 5, 0.55), inset 0 0 0 1px rgba(255, 220, 140, 0.45)'
                      : 'inset 0 4px 10px rgba(0, 0, 0, 0.5), inset 0 -1px 0 rgba(255, 240, 200, 0.12)',
                  }}
                >
                  {/* Weathering cracks */}
                  <span
                    className="absolute block h-[1.5px] rounded-full"
                    style={{
                      left: `${CRACK_PATTERNS[colIndex % CRACK_PATTERNS.length][0]}%`,
                      top: `${CRACK_PATTERNS[colIndex % CRACK_PATTERNS.length][1]}%`,
                      width: '42%',
                      backgroundColor: 'rgba(38, 30, 18, 0.5)',
                      transform: `rotate(${CRACK_PATTERNS[colIndex % CRACK_PATTERNS.length][2]}deg)`,
                      transformOrigin: 'left center',
                    }}
                  />
                  <span
                    className="absolute block h-[1.5px] rounded-full"
                    style={{
                      left: `${CRACK_PATTERNS[(colIndex + 2) % CRACK_PATTERNS.length][0]}%`,
                      top: `${CRACK_PATTERNS[(colIndex + 2) % CRACK_PATTERNS.length][1]}%`,
                      width: '30%',
                      backgroundColor: 'rgba(38, 30, 18, 0.42)',
                      transform: `rotate(${CRACK_PATTERNS[(colIndex + 2) % CRACK_PATTERNS.length][2]}deg)`,
                      transformOrigin: 'left center',
                    }}
                  />
                  {col.key === 'all' ? (
                    /* Column 1: Emerald population vial in a stone frame */
                    <div className="absolute inset-0 flex flex-col items-center justify-center py-[6%]">
                      <div
                        className="w-[48%] shrink-0 rounded-t-[3px]"
                        style={{
                          height: '6%',
                          backgroundImage:
                            'linear-gradient(180deg, #c9a86a 0%, #7a5f30 100%)',
                          border: '1px solid #4a3a18',
                        }}
                      />
                      <div
                        className="relative w-[42%] flex-1 overflow-hidden rounded-b-full rounded-t-[2px]"
                        style={{
                          backgroundColor: '#06231a',
                          border: '1.5px solid #3f3319',
                          boxShadow: isSelected
                            ? 'inset 0 2px 6px rgba(0,0,0,0.8), 0 0 8px rgba(72, 220, 132, 0.75)'
                            : 'inset 0 2px 6px rgba(0,0,0,0.8)',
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
                          className="absolute top-[4%] bottom-[8%] left-[18%] w-[16%] rounded-full"
                          style={{ backgroundColor: 'rgba(255, 255, 255, 0.28)' }}
                        />
                      </div>
                      <div
                        className="w-[48%] shrink-0 rounded-b-[3px]"
                        style={{
                          height: '6%',
                          backgroundImage:
                            'linear-gradient(180deg, #7a5f30 0%, #c9a86a 100%)',
                          border: '1px solid #4a3a18',
                        }}
                      />
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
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
                </div>

                {/* Dark recessed count slot at the tablet's foot */}
                <div
                  className="mx-auto flex w-[82%] shrink-0 items-center justify-center rounded-[3px]"
                  style={{
                    height: `${slotH}px`,
                    marginTop: '5px',
                    backgroundImage:
                      'linear-gradient(180deg, #453a2a 0%, #332a1e 100%)',
                    border: '1px solid #241b10',
                    boxShadow:
                      'inset 0 2px 5px rgba(0, 0, 0, 0.7), inset 0 -1px 0 rgba(255, 240, 200, 0.12)',
                  }}
                >
                  <span
                    className="font-mono-data font-bold leading-none tracking-tight tabular-nums"
                    style={{
                      fontSize: `${numFontSize}px`,
                      color: isSelected
                        ? '#ffdf8e'
                        : unlocked && hasUnits
                          ? '#e6d5ae'
                          : '#8d7c5e',
                      textShadow: '0 1px 2px rgba(0, 0, 0, 0.95)',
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
              : `Mana used: ${displayManaUsed} of ${displayManaPerMin} per minute across ${population} followers and General`
          }
          onPointerEnter={() => setHoveredKey('meter')}
          className="relative flex items-center overflow-hidden rounded-[6px]"
          style={{
            height: `${meterH}px`,
            paddingLeft: `${Math.round(meterH * 0.72)}px`,
            paddingRight: `${Math.round(meterH * 0.72)}px`,
            backgroundImage: manaWasted
              ? 'linear-gradient(180deg, #8a5a44 0%, #6b4034 55%, #4a2c22 100%)'
              : 'linear-gradient(180deg, #9a8a68 0%, #7d6c4e 48%, #66553c 100%)',
            border: `1.5px solid ${manaWasted ? '#8a2f36' : '#453826'}`,
            boxShadow: manaWasted
              ? '0 0 8px rgba(255, 59, 71, 0.6), inset 0 1px 0 rgba(255, 240, 200, 0.3), inset 0 -2px 0 rgba(30, 10, 8, 0.45)'
              : 'inset 0 1px 0 rgba(255, 240, 200, 0.35), inset 0 -2px 0 rgba(30, 22, 8, 0.45), inset 0 3px 6px rgba(0, 0, 0, 0.35)',
          }}
        >
          {/* Diamond end caps */}
          {[0, 1].map((cap) => (
            <span
              key={cap}
              aria-hidden="true"
              className="absolute top-1/2 block -translate-y-1/2 rotate-45 rounded-[2px]"
              style={{
                [cap === 0 ? 'left' : 'right']: `${Math.round(meterH * 0.28)}px`,
                width: `${Math.round(meterH * 0.34)}px`,
                height: `${Math.round(meterH * 0.34)}px`,
                backgroundImage:
                  'linear-gradient(135deg, #b3a284 0%, #7d6c4e 100%)',
                border: '1px solid #3d3020',
                boxShadow:
                  'inset 0 1px 0 rgba(255,240,200,0.5), 0 1px 2px rgba(0,0,0,0.5)',
              } as CSSProperties}
            />
          ))}
          <div className="flex h-[68%] w-full items-stretch gap-[3px]">
            {Array.from({ length: SEGMENT_COUNT }, (_, idx) => {
              const filled = idx < litSegments;
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="block flex-1 rounded-[2px]"
                  style={{
                    backgroundImage: manaWasted
                      ? 'linear-gradient(135deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0) 40%), linear-gradient(180deg, #f87171 0%, #dc2626 55%, #7f1d1d 100%)'
                      : filled
                        ? isManaStrained
                          ? 'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 40%), linear-gradient(180deg, #fcd34d 0%, #f59e0b 55%, #92400e 100%)'
                          : 'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 40%), linear-gradient(180deg, #7dd3fc 0%, #0ea5e9 55%, #0369a1 100%)'
                        : 'linear-gradient(180deg, #3d4038 0%, #282a24 100%)',
                    border: `1px solid ${filled ? '#05283d' : '#14130f'}`,
                    boxShadow:
                      filled && !manaWasted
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
