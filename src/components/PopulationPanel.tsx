import { useState } from 'react';
import { FollowerCategory, TribeSnapshot } from '../game/knight';
import { UNIT_COLUMNS } from './UnitSelectorStrip';

const SHEET_W = 206;
const SHEET_H = 354;

type StatusRowKey = 'selected' | 'idle' | 'inHut' | 'working';

interface StatusRowDef {
  key: StatusRowKey;
  label: string;
  actionHint: string;
  description: string;
}

const STATUS_ROWS: StatusRowDef[] = [
  {
    key: 'selected',
    label: 'Selected (Deselect)',
    actionHint: 'Left-click: deselect 1 at a time · Right-click: go to selected',
    description:
      'Shows how many followers of this class are selected; left-click deselects 1 at a time.',
  },
  {
    key: 'idle',
    label: 'Idle Followers',
    actionHint: 'Left-click: select 1 at a time · Right-click: go to an idle follower',
    description:
      'Standing outside awaiting orders, patrolling, or ready to be assigned.',
  },
  {
    key: 'inHut',
    label: 'Inside Huts',
    actionHint: 'Left-click: select 1 at a time · Right-click: go to a hut',
    description:
      'Garrisoned inside Tribal Huts, Guard Towers, or Training Huts (step out when ordered).',
  },
  {
    key: 'working',
    label: 'Working / Active',
    actionHint: 'Left-click: select 1 at a time · Right-click: go to a worker',
    description:
      'Chopping timber, hauling wood, constructing plans, marching, guarding, or fighting.',
  },
];

function formatCellCount(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Crisp dark-tribal SVG glyphs matching the 4 Populous follower state rows:
 * 1) Selected / Deselected (figure with downward selection arrow)
 * 2) Idle (stacked Zzz)
 * 3) In Hut (tribal dome hut with chimney smoke)
 * 4) Working (interlocking tribal cog/gear)
 */
function StatusRowGlyph({
  rowKey,
  lit,
  highlighted,
  width,
  height,
}: {
  rowKey: StatusRowKey;
  lit: boolean;
  highlighted: boolean;
  width: number;
  height: number;
}) {
  const strokeMain = highlighted
    ? '#ffe47e'
    : lit
      ? '#e2b352'
      : '#5d5447';
  const accent = highlighted
    ? '#9ef0ff'
    : lit
      ? '#58bfff'
      : '#423c33';
  const fillBody = highlighted
    ? '#1f4f85'
    : lit
      ? '#163559'
      : '#1a1b22';
  const smoke = lit ? '#d7e8f7' : '#575045';

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 28 32"
      className="pointer-events-none block shrink-0"
    >
      {/* Row 1: Selected / Deselected — Figure with downward arrow overhead */}
      {rowKey === 'selected' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Downward selection arrow */}
          <path
            d="M14 2.5 L14 9.5 M10.2 6.4 L14 10.2 L17.8 6.4"
            fill="none"
            stroke={highlighted ? '#ffe47e' : accent}
            strokeWidth="2.1"
          />
          {/* Tribal follower bust & shoulders */}
          <circle
            cx="14"
            cy="14.5"
            r="3"
            fill={strokeMain}
            stroke="#101218"
            strokeWidth="0.8"
          />
          <path
            d="M6.8 25.5 C7.5 19.8 10.4 18.2 14 18.2 C17.6 18.2 20.5 19.8 21.2 25.5"
            fill={fillBody}
            stroke={strokeMain}
            strokeWidth="1.6"
          />
          <path
            d="M10.4 22.8 L10.4 28.5 M17.6 22.8 L17.6 28.5"
            fill="none"
            stroke={strokeMain}
            strokeWidth="1.7"
          />
        </g>
      )}

      {/* Row 2: Idle — Stacked Zzz sleep glyphs */}
      {rowKey === 'idle' && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Top largest Z */}
          <path
            d="M8.5 5.5 L17.5 5.5 L9 12.2 L17.8 12.2"
            stroke={strokeMain}
            strokeWidth="2.2"
          />
          {/* Middle Z */}
          <path
            d="M12.5 15.2 L19.8 15.2 L12.8 20.5 L20 20.5"
            stroke={accent}
            strokeWidth="1.9"
          />
          {/* Small lower Z */}
          <path
            d="M9.5 23.2 L15.2 23.2 L9.8 27.6 L15.5 27.6"
            stroke={strokeMain}
            strokeWidth="1.7"
          />
        </g>
      )}

      {/* Row 3: In Hut — Tribal dome hut with rising chimney smoke */}
      {rowKey === 'inHut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Rising chimney smoke wisps */}
          <path
            d="M14.5 9.2 C13.2 7.4 16.4 6.2 15 4.2 C14.3 3.2 15.8 2.5 16.6 2"
            fill="none"
            stroke={smoke}
            strokeWidth="1.6"
          />
          {/* Thatched hut dome roof */}
          <path
            d="M4.5 19.2 L14 9.6 L23.5 19.2 Z"
            fill={lit ? '#7b5524' : '#24211d'}
            stroke={strokeMain}
            strokeWidth="1.6"
          />
          {/* Hut walls */}
          <path
            d="M7 19.2 L21 19.2 L20 27.8 L8 27.8 Z"
            fill={fillBody}
            stroke={strokeMain}
            strokeWidth="1.5"
          />
          {/* Glowing hearth doorway */}
          <path
            d="M11.6 27.8 L11.6 22.5 C11.6 21.2 16.4 21.2 16.4 22.5 L16.4 27.8 Z"
            fill={lit ? '#101622' : '#121318'}
            stroke={accent}
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Row 4: Working — Interlocking tribal work gears */}
      {rowKey === 'working' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Main lower-left gear */}
          <circle
            cx="12.5"
            cy="19.5"
            r="5.6"
            fill={fillBody}
            stroke={strokeMain}
            strokeWidth="1.7"
          />
          <circle cx="12.5" cy="19.5" r="2.1" fill={accent} />
          {/* Gear teeth */}
          <path
            d="M12.5 11.8 L12.5 13.7 M12.5 25.3 L12.5 27.2 M4.8 19.5 L6.7 19.5 M18.3 19.5 L20.2 19.5 M7.2 14.2 L8.6 15.6 M16.4 23.4 L17.8 24.8 M17.8 14.2 L16.4 15.6 M8.6 23.4 L7.2 24.8"
            stroke={strokeMain}
            strokeWidth="1.8"
          />
          {/* Smaller upper-right meshing gear */}
          <circle
            cx="19.5"
            cy="10.2"
            r="3.4"
            fill={fillBody}
            stroke={accent}
            strokeWidth="1.4"
          />
          <circle cx="19.5" cy="10.2" r="1.2" fill={strokeMain} />
          <path
            d="M19.5 5.3 L19.5 6.8 M19.5 13.6 L19.5 15.1 M14.6 10.2 L16.1 10.2 M22.9 10.2 L24.4 10.2"
            stroke={accent}
            strokeWidth="1.4"
          />
        </g>
      )}
    </svg>
  );
}

interface PopulationPanelProps {
  tribe: TribeSnapshot | null;
  scale: number;
  fillContainer?: boolean;
  onSelectCategory: (
    category: FollowerCategory,
    mode?: 'toggle' | 'idle' | 'inHut' | 'working' | 'deselect',
    additive?: boolean,
  ) => void;
  onFocusCategory?: (
    category: FollowerCategory,
    mode?: 'all' | 'selected' | 'idle' | 'inHut' | 'working',
  ) => void;
  onEjectCategory: (category: FollowerCategory) => void;
  onLockedUnitClick?: (unitName: string) => void;
}

export function PopulationPanel({
  tribe,
  scale,
  fillContainer = false,
  onSelectCategory,
  onFocusCategory,
  onEjectCategory,
  onLockedUnitClick,
}: PopulationPanelProps) {
  const [hoveredCell, setHoveredCell] = useState<{
    colKey: string;
    rowKey: StatusRowKey;
  } | null>(null);

  const panelW = Math.round(SHEET_W * scale);
  const panelH = Math.round(SHEET_H * scale);
  const glyphW = Math.max(18, Math.round(24 * scale));
  const glyphH = Math.max(21, Math.round(28 * scale));
  const countFontSize = Math.max(9.5, Math.round(11 * scale));
  const rowLabelSize = Math.max(8.5, Math.round(9.5 * scale));

  const getStats = (colKey: string) => {
    if (!tribe) {
      return { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 };
    }
    if (
      colKey === 'all' ||
      colKey === 'knight' ||
      colKey === 'warrior' ||
      colKey === 'firewarrior'
    ) {
      return tribe.breakdown[colKey];
    }
    return { total: 0, selected: 0, idle: 0, inHut: 0, working: 0 };
  };

  const hoveredCol = hoveredCell
    ? UNIT_COLUMNS.find((c) => c.key === hoveredCell.colKey) ?? null
    : null;
  const hoveredRow = hoveredCell
    ? STATUS_ROWS.find((r) => r.key === hoveredCell.rowKey) ?? null
    : null;

  return (
    <div
      role="group"
      aria-label="Total population follower breakdown"
      className={`spell-panel-preserve relative select-none ${
        fillContainer ? 'h-full w-full' : ''
      }`}
      style={{ forcedColorAdjust: 'none' }}
      onPointerLeave={() => setHoveredCell(null)}
    >
      {/* Translucent Dark Obsidian Frame matching SpellPanel & BuildPanel */}
      <div
        className={`relative flex flex-col justify-between overflow-hidden rounded-[3px] p-[4px] opacity-[0.8] transition-opacity duration-150 hover:opacity-[0.94] ${
          fillContainer ? 'h-full w-full' : ''
        }`}
        style={{
          ...(fillContainer
            ? {}
            : { width: `${panelW}px`, height: `${panelH}px` }),
          backgroundColor: 'rgba(6, 9, 15, 0.62)',
          backgroundImage:
            'linear-gradient(180deg, rgba(16, 30, 52, 0.38) 0%, rgba(7, 10, 16, 0.68) 42%, rgba(4, 6, 11, 0.78) 100%)',
          backdropFilter: 'blur(3px)',
          borderStyle: 'solid',
          borderWidth: '1.5px',
          borderTopColor: 'rgba(68, 126, 192, 0.48)',
          borderLeftColor: 'rgba(54, 102, 160, 0.36)',
          borderRightColor: 'rgba(3, 5, 10, 0.88)',
          borderBottomColor: 'rgba(2, 4, 8, 0.94)',
          boxShadow:
            'inset 0 0 0 1px rgba(20, 38, 66, 0.42), 0 14px 32px rgba(2, 5, 12, 0.62)',
          forcedColorAdjust: 'none',
        }}
      >
        {/* 4 Status Rows aligned 1:1 beneath the 6 Unit Selector columns */}
        <div className="grid flex-1 grid-rows-4 gap-[4px]">
          {STATUS_ROWS.map((row) => (
            <div key={row.key} className="grid grid-cols-6 gap-[2px]">
              {UNIT_COLUMNS.map((col) => {
                const unlocked = Boolean(col.category);
                const stats = getStats(col.key);
                const value = stats[row.key];
                const hasAnyOfClass = stats.total > 0;
                const isSelectedRow = row.key === 'selected';
                const isHighlighted = isSelectedRow && stats.selected > 0;
                const isLit = unlocked && value > 0;
                const clickable = unlocked && value > 0;

                const tileBg = isHighlighted
                  ? 'radial-gradient(circle at 50% 45%, rgba(226, 179, 82, 0.28) 0%, rgba(20, 32, 48, 0.94) 68%, rgba(10, 12, 18, 0.98) 100%)'
                  : isLit
                    ? 'radial-gradient(circle at 50% 45%, rgba(44, 66, 98, 0.26) 0%, rgba(16, 20, 29, 0.94) 68%, rgba(9, 11, 16, 0.97) 100%)'
                    : 'linear-gradient(180deg, rgba(18, 21, 28, 0.86) 0%, rgba(11, 13, 19, 0.92) 60%, rgba(8, 10, 14, 0.95) 100%)';

                const notchColor = isHighlighted
                  ? '#f6c959'
                  : isLit
                    ? '#8f7547'
                    : '#3d362d';

                return (
                  <button
                    key={`${row.key}-${col.key}`}
                    type="button"
                    aria-pressed={isSelectedRow && unlocked ? isHighlighted : undefined}
                    aria-disabled={!unlocked}
                    aria-label={
                      unlocked
                        ? `${col.label} — ${row.label}: ${value}`
                        : `${col.label} (Locked)`
                    }
                    onPointerEnter={() =>
                      setHoveredCell({ colKey: col.key, rowKey: row.key })
                    }
                    onFocus={() =>
                      setHoveredCell({ colKey: col.key, rowKey: row.key })
                    }
                    onBlur={() =>
                      setHoveredCell((curr) =>
                        curr &&
                        curr.colKey === col.key &&
                        curr.rowKey === row.key
                          ? null
                          : curr,
                      )
                    }
                    onClick={() => {
                      if (!col.category) {
                        onLockedUnitClick?.(col.label);
                        return;
                      }
                      if (row.key === 'selected') {
                        if (stats.selected > 0) {
                          onSelectCategory(col.category, 'deselect');
                        }
                      } else if (row.key === 'idle') {
                        onSelectCategory(col.category, 'idle');
                      } else if (row.key === 'working') {
                        onSelectCategory(col.category, 'working');
                      } else if (row.key === 'inHut') {
                        onSelectCategory(col.category, 'inHut');
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (col.category) {
                        onFocusCategory?.(col.category, row.key);
                      }
                    }}
                    style={{
                      backgroundColor: 'rgba(13, 15, 22, 0.92)',
                      backgroundImage: tileBg,
                      borderStyle: 'solid',
                      borderWidth: '1.5px',
                      borderTopColor: isHighlighted
                        ? '#f7d26a'
                        : isLit
                          ? '#69593e'
                          : '#302b25',
                      borderLeftColor: isHighlighted
                        ? '#e6b84c'
                        : isLit
                          ? '#5a4c36'
                          : '#28241f',
                      borderRightColor: isHighlighted ? '#6d4b18' : '#050609',
                      borderBottomColor: isHighlighted ? '#593b12' : '#040508',
                      boxShadow: isHighlighted
                        ? 'inset 0 0 0 1px rgba(246, 201, 89, 0.78), 0 0 8px rgba(82, 214, 255, 0.45)'
                        : isLit
                          ? 'inset 0 1px 0 rgba(255, 224, 152, 0.1)'
                          : 'inset 0 1px 0 rgba(210, 190, 160, 0.04)',
                      forcedColorAdjust: 'none',
                    }}
                    className={`relative flex flex-col items-center justify-between overflow-hidden px-[1px] py-[4px] transition-[filter,box-shadow] duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                      clickable
                        ? 'hover:brightness-120 cursor-pointer'
                        : unlocked
                          ? 'opacity-72 cursor-default'
                          : 'opacity-45 cursor-default'
                    }`}
                  >
                    {/* Carved Corner Notches matching SpellPanel */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 48"
                      preserveAspectRatio="none"
                      shapeRendering="crispEdges"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <rect x="1" y="1" width="3" height="1" fill={notchColor} opacity="0.7" />
                      <rect x="20" y="1" width="3" height="1" fill={notchColor} opacity="0.7" />
                      <rect x="1" y="46" width="3" height="1" fill={notchColor} opacity="0.55" />
                      <rect x="20" y="46" width="3" height="1" fill={notchColor} opacity="0.55" />
                    </svg>

                    <div className="relative z-1 flex flex-1 items-center justify-center">
                      <StatusRowGlyph
                        rowKey={row.key}
                        lit={isLit}
                        highlighted={isHighlighted}
                        width={glyphW}
                        height={glyphH}
                      />
                    </div>

                    {/* Numeric Readout (Selection row shows selected count when >0 or subtle state indicator) */}
                    <span
                      className="relative z-1 font-mono-data font-bold leading-none tracking-tight tabular-nums"
                      style={{
                        fontSize: `${countFontSize}px`,
                        color: isHighlighted
                          ? '#ffe699'
                          : isLit
                            ? row.key === 'idle'
                              ? '#6ef0ab'
                              : row.key === 'inHut'
                                ? '#f6c959'
                                : row.key === 'working'
                                  ? '#74c6ff'
                                  : '#c9b385'
                            : '#5a5349',
                        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95)',
                      }}
                    >
                      {isSelectedRow
                        ? stats.selected > 0
                          ? formatCellCount(stats.selected)
                          : hasAnyOfClass
                            ? '00'
                            : '—'
                        : hasAnyOfClass || unlocked
                          ? formatCellCount(value)
                          : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Compact Footer Legend Strip inside the frame */}
        <div
          className="mt-[4px] flex items-center justify-between border-t border-white/10 px-1 pt-[3px] font-mono-data uppercase"
          style={{
            fontSize: `${rowLabelSize}px`,
            color: '#9eb4c8',
          }}
        >
          <span>Sel: {tribe?.breakdown.all.selected ?? 0}</span>
          <span style={{ color: '#6ef0ab' }}>
            Idle: {tribe?.breakdown.all.idle ?? 0}
          </span>
          <span style={{ color: '#f6c959' }}>
            Hut: {tribe?.breakdown.all.inHut ?? 0}
          </span>
          <span style={{ color: '#64c2ff' }}>
            Wrk: {tribe?.breakdown.all.working ?? 0}
          </span>
        </div>
      </div>

      {/* Crisp Contextual Hover Tooltip Matching SpellPanel */}
      {hoveredCol && hoveredRow && (
        <div
          role="tooltip"
          className="pointer-events-none absolute bottom-2 left-full z-30 ml-3 w-64 rounded-lg border px-3.5 py-2.5 text-left shadow-2xl"
          style={{
            backgroundColor: 'rgba(10, 15, 24, 0.95)',
            borderColor: 'rgba(66, 138, 214, 0.52)',
            color: '#e5eef6',
          }}
        >
          {(() => {
            const stats = getStats(hoveredCol.key);
            const unlocked = Boolean(hoveredCol.category);
            return (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="font-display text-base font-bold tracking-wide"
                    style={{ color: '#f9ecc6' }}
                  >
                    {hoveredCol.label}
                  </span>
                  <span
                    className="font-mono-data text-[11px] whitespace-nowrap"
                    style={{ color: unlocked ? '#f6c959' : '#9eb1c2' }}
                  >
                    {unlocked ? hoveredRow.label : 'Locked'}
                  </span>
                </div>
                <p
                  className="mt-1 text-[11px] leading-snug"
                  style={{ color: '#c8d6e3' }}
                >
                  {unlocked ? hoveredRow.description : hoveredCol.summary}
                </p>
                {unlocked && (
                  <div className="mt-2 space-y-1 border-t border-white/10 pt-1.5 text-[11px]">
                    <div className="flex items-center justify-between font-mono-data">
                      <span>{hoveredRow.label}</span>
                      <span
                        className="font-semibold"
                        style={{ color: '#64c2ff' }}
                      >
                        {stats[hoveredRow.key]} / {stats.total}
                      </span>
                    </div>
                    <div
                      className="pt-0.5 text-[10px]"
                      style={{ color: '#8ea5ba' }}
                    >
                      {hoveredRow.actionHint}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}
