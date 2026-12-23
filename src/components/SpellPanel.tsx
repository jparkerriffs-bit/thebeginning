import { useEffect, useRef, useState } from 'react';
import {
  MANA_DISPLAY_MULTIPLIER,
  SPELL_BY_ID,
  SpellId,
} from '../game/constants';
import { GeneralSnapshot } from '../game/general';
import {
  formatSpellHotkeyLabel,
  loadSpellHotkeys,
  SpellHotkeyMap,
  subscribeSpellHotkeys,
} from '../game/spellHotkeys';

const SHEET_W = 206;
const SHEET_H = 405;

interface PanelSpellSlot {
  key: string;
  name: string;
  maxCharges: number;
  summary: string;
  spellId?: SpellId;
  blank?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

const PANEL_SPELL_SLOTS: PanelSpellSlot[] = [
  // Row 1 (Top: Firestorm [unlocked], Blank, Volcano [unlocked])
  {
    key: 'firestorm',
    name: 'Firestorm',
    maxCharges: 2,
    summary: SPELL_BY_ID.firestorm.summary,
    spellId: 'firestorm',
    x: 3,
    y: 3,
    w: 64,
    h: 64,
  },
  {
    key: 'blank_r1_c2',
    name: '',
    maxCharges: 0,
    summary: '',
    blank: true,
    x: 71,
    y: 3,
    w: 64,
    h: 64,
  },
  {
    key: 'volcano',
    name: 'Volcano',
    maxCharges: 1,
    summary: SPELL_BY_ID.volcano.summary,
    spellId: 'volcano',
    x: 139,
    y: 3,
    w: 64,
    h: 64,
  },
  // Row 2 (Flatten [unlocked], Earthquake [unlocked], Erode)
  {
    key: 'flatten',
    name: 'Flatten',
    maxCharges: SPELL_BY_ID.flatten.maxCharges,
    summary: SPELL_BY_ID.flatten.summary,
    spellId: 'flatten',
    x: 3,
    y: 70,
    w: 64,
    h: 64,
  },
  {
    key: 'earthquake',
    name: 'Earthquake',
    maxCharges: 2,
    summary: SPELL_BY_ID.earthquake.summary,
    spellId: 'earthquake',
    x: 71,
    y: 70,
    w: 64,
    h: 64,
  },
  {
    key: 'erode',
    name: SPELL_BY_ID.erode.name,
    maxCharges: SPELL_BY_ID.erode.maxCharges,
    summary: SPELL_BY_ID.erode.summary,
    spellId: 'erode',
    x: 139,
    y: 70,
    w: 64,
    h: 64,
  },
  // Row 3 (Blank, Tornado [unlocked], Blank)
  {
    key: 'blank_r3_c1',
    name: '',
    maxCharges: 0,
    summary: '',
    blank: true,
    x: 3,
    y: 137,
    w: 64,
    h: 64,
  },
  {
    key: 'tornado',
    name: 'Tornado',
    maxCharges: 3,
    summary: SPELL_BY_ID.tornado.summary,
    spellId: 'tornado',
    x: 71,
    y: 137,
    w: 64,
    h: 64,
  },
  {
    key: 'blank_r3_c3',
    name: '',
    maxCharges: 0,
    summary: '',
    blank: true,
    x: 139,
    y: 137,
    w: 64,
    h: 64,
  },
  // Row 4 (Blank, Landbridge [unlocked], Lightning [unlocked])
  {
    key: 'blank_r4_c1',
    name: '',
    maxCharges: 0,
    summary: '',
    blank: true,
    x: 3,
    y: 204,
    w: 64,
    h: 64,
  },
  {
    key: 'landbridge',
    name: 'Landbridge',
    maxCharges: 4,
    summary: SPELL_BY_ID.landbridge.summary,
    spellId: 'landbridge',
    x: 71,
    y: 204,
    w: 64,
    h: 64,
  },
  {
    key: 'lightning',
    name: 'Lightning',
    maxCharges: 4,
    summary: SPELL_BY_ID.lightning.summary,
    spellId: 'lightning',
    x: 139,
    y: 204,
    w: 64,
    h: 64,
  },
  // Row 5 (Ghost Army [unlocked], Swarm, Blank)
  {
    key: 'ghost_army',
    name: 'Ghost Army',
    maxCharges: 4,
    summary: SPELL_BY_ID.ghost_army.summary,
    spellId: 'ghost_army',
    x: 3,
    y: 271,
    w: 64,
    h: 64,
  },
  {
    key: 'swarm',
    name: 'Swarm',
    maxCharges: SPELL_BY_ID.swarm.maxCharges,
    summary: SPELL_BY_ID.swarm.summary,
    spellId: 'swarm',
    x: 71,
    y: 271,
    w: 64,
    h: 64,
  },
  {
    key: 'blank_r5_c3',
    name: '',
    maxCharges: 0,
    summary: '',
    blank: true,
    x: 139,
    y: 271,
    w: 64,
    h: 64,
  },
  // Row 6 (Bottom: Blank, Blast [unlocked], Convert [unlocked])
  {
    key: 'blank_r6_c1',
    name: '',
    maxCharges: 0,
    summary: '',
    blank: true,
    x: 3,
    y: 338,
    w: 64,
    h: 64,
  },
  {
    key: 'blast',
    name: 'Blast',
    maxCharges: 4,
    summary: SPELL_BY_ID.blast.summary,
    spellId: 'blast',
    x: 71,
    y: 338,
    w: 64,
    h: 64,
  },
  {
    key: 'convert',
    name: 'Convert',
    maxCharges: 4,
    summary: SPELL_BY_ID.convert.summary,
    spellId: 'convert',
    x: 139,
    y: 338,
    w: 64,
    h: 64,
  },
];

// Painted spell icons from the SpellPanel folder — one PNG per spell.
const SPELL_ICON_FILE: Partial<Record<SpellId, string>> = {
  blast: 'blast.png',
  convert: 'convert.png',
  ghost_army: 'ghostarmy.png',
  swarm: 'swarm.png',
  landbridge: 'landbridge.png',
  lightning: 'lightning.png',
  tornado: 'tornado.png',
  flatten: 'flatten.png',
  earthquake: 'earthquake.png',
  erode: 'erode.png',
  firestorm: 'firestorm.png',
  volcano: 'volcano.png',
};

function computePanelScale(): number {
  if (typeof window === 'undefined') return 1.04;
  const maxH = Math.max(240, window.innerHeight - 150);
  const maxW = Math.max(155, window.innerWidth * 0.24);
  const byHeight = maxH / (SHEET_H + Math.round(SHEET_W * 0.56));
  const byWidth = maxW / SHEET_W;
  return Math.max(0.56, Math.min(1.22, Math.min(byHeight, byWidth)));
}

interface SpellPanelProps {
  general: GeneralSnapshot;
  scale?: number;
  fillContainer?: boolean;
  onSelectSpell: (spellId: SpellId | null) => void;
  onToggleSpellCharging: (spellId: SpellId) => void;
  onLockedSpellClick?: (spellName: string) => void;
}

export function SpellPanel({
  general,
  scale,
  fillContainer = false,
  onSelectSpell,
  onToggleSpellCharging,
  onLockedSpellClick,
}: SpellPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [autoScale, setAutoScale] = useState<number>(computePanelScale);
  const [containerBox, setContainerBox] = useState<{ w: number; h: number } | null>(null);
  const [spellHotkeys, setSpellHotkeys] = useState<SpellHotkeyMap>(() =>
    loadSpellHotkeys(),
  );

  useEffect(() => subscribeSpellHotkeys(setSpellHotkeys), []);

  useEffect(() => {
    if (scale !== undefined) return;
    const onResize = () => setAutoScale(computePanelScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [scale]);

  useEffect(() => {
    if (!fillContainer) {
      setContainerBox(null);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setContainerBox((prev) =>
          prev && prev.w === w && prev.h === h ? prev : { w, h },
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fillContainer]);

  // Compute exact 1:1 square tile layout that fills the entire sidebar container height cleanly
  const baseScale = scale ?? autoScale;
  const useMeasuredBox = Boolean(fillContainer && containerBox);
  const panelScale = useMeasuredBox && containerBox
    ? Math.max(
        0.52,
        Math.min(containerBox.w / SHEET_W, containerBox.h / SHEET_H),
      )
    : baseScale;
  const panelW = useMeasuredBox && containerBox
    ? containerBox.w
    : Math.round(SHEET_W * panelScale);
  const panelH = useMeasuredBox && containerBox
    ? containerBox.h
    : Math.round(SHEET_H * panelScale);

  const hoveredSlot = hoveredKey
    ? PANEL_SPELL_SLOTS.find((s) => s.key === hoveredKey) ?? null
    : null;
  const hoveredDef = hoveredSlot?.spellId
    ? SPELL_BY_ID[hoveredSlot.spellId]
    : null;

  const activeSpellCount = general.chargingSpellIds.length;
  const barHeight = Math.max(5, Math.round(6.5 * panelScale));
  const bubbleSize = Math.max(6, Math.round(10 * panelScale));
  const bubbleInner = Math.max(3, Math.round(5.5 * panelScale));

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Spells"
      className={`spell-panel-preserve relative select-none ${
        fillContainer ? 'h-full w-full' : ''
      }`}
      style={{ forcedColorAdjust: 'none' }}
      onPointerLeave={() => setHoveredKey(null)}
    >
      {/* Translucent Dark Obsidian Background Layer with Subtle Tribe Blue Tint */}
      <div
        className={`relative overflow-hidden rounded-[3px] opacity-[0.84] transition-opacity duration-150 hover:opacity-[0.96] ${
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
        {/* Painted panel backdrop from the TerraSphere mockups */}
        <img
          src="/spellpanel/background.jpg"
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4, 6, 11, 0.42) 0%, rgba(4, 6, 11, 0.6) 100%)',
          }}
        />
        {/* CSS grid fills the whole frame edge-to-edge at any panel size */}
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-6 gap-[3px] p-[3px]">
        {PANEL_SPELL_SLOTS.map((slot, slotIdx) => {
          const spellId = slot.spellId;
          const isUnlocked = Boolean(spellId);
          const def = spellId ? SPELL_BY_ID[spellId] : null;
          const isActive = Boolean(spellId && general.activeSpell === spellId);
          const charges = spellId ? (general.spellCharges[spellId] ?? 0) : 0;
          const progress = spellId
            ? (general.spellChargeProgress[spellId] ?? 0)
            : 0;
          const cd = spellId ? (general.spellCooldowns[spellId] ?? 0) : 0;
          const chargingEnabled = spellId
            ? (general.spellChargingEnabled[spellId] ?? true)
            : false;
          const chargeMax = def?.maxCharges ?? slot.maxCharges;
          const chargeRatio =
            isUnlocked && chargeMax > 0
              ? Math.max(0, Math.min(1, charges / chargeMax))
              : 0;
          const isLit = isUnlocked && chargeRatio > 0;
          const isFullyCharged =
            isUnlocked && chargeMax > 0 && charges >= chargeMax;
          const isChargingNow =
            isUnlocked && spellId !== undefined &&
            general.chargingSpellIds.includes(spellId);

          if (slot.blank) {
            return (
              <div
                key={slot.key}
                aria-hidden="true"
                className="h-full w-full min-h-0"
                style={{
                  backgroundColor: 'rgba(8, 10, 15, 0.88)',
                  backgroundImage:
                    'linear-gradient(180deg, rgba(14, 17, 24, 0.9) 0%, rgba(7, 9, 14, 0.95) 100%)',
                  borderStyle: 'solid',
                  borderWidth: '2px',
                  borderTopColor: '#24211e',
                  borderLeftColor: '#1e1c1a',
                  borderRightColor: '#050609',
                  borderBottomColor: '#040508',
                  boxShadow:
                    'inset 0 1px 3px rgba(0, 0, 0, 0.65), 0 1px 2px rgba(2, 6, 12, 0.45)',
                  forcedColorAdjust: 'none',
                }}
              />
            );
          }

          const showBar =
            isUnlocked && def !== null && charges < def.maxCharges;
          const fillRatio = Math.max(0, Math.min(1, progress));

          // Painted spell icon — dimmed while uncharged, brightens as charges build,
          // and lights up ONLY the inner spell symbol in vivid sky-blue once fully charged
          // while keeping the carved stone frame neutral.
          const iconFile = spellId ? SPELL_ICON_FILE[spellId] : undefined;
          const iconUrl = iconFile ? `/spellpanel/${iconFile}` : null;
          const iconFilter = isFullyCharged
            ? 'saturate(1.12) brightness(1.06) contrast(1.06)'
            : isLit
              ? `saturate(${0.7 + 0.42 * chargeRatio}) brightness(${0.75 + 0.32 * chargeRatio})`
              : 'saturate(0.4) brightness(0.62)';
          const tileBoxShadow = isActive
            ? '0 0 0 1.5px rgba(246, 201, 89, 0.92), 0 0 10px rgba(246, 201, 89, 0.45), inset 0 0 10px rgba(246, 201, 89, 0.18)'
            : isLit
              ? '0 0 0 1px rgba(20, 24, 32, 0.72), inset 0 1px 2px rgba(255, 255, 255, 0.08)'
              : '0 0 0 1px rgba(10, 14, 22, 0.55)';

          return (
            <button
              key={slot.key}
              type="button"
              aria-pressed={isUnlocked ? isActive : undefined}
              aria-disabled={!isUnlocked}
              aria-label={
                isUnlocked && def
                  ? `${def.name} (hotkey ${def.hotkey}), ${charges} of ${def.maxCharges} charges`
                  : `${slot.name} (Locked)`
              }
              onPointerEnter={() => setHoveredKey(slot.key)}
              onFocus={() => setHoveredKey(slot.key)}
              onBlur={() =>
                setHoveredKey((curr) => (curr === slot.key ? null : curr))
              }
              onClick={() => {
                if (spellId) {
                  onSelectSpell(spellId);
                } else {
                  onLockedSpellClick?.(slot.name);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                if (spellId) {
                  onToggleSpellCharging(spellId);
                }
              }}
              style={{
                backgroundColor: 'rgba(74, 72, 64, 0.95)',
                boxShadow: tileBoxShadow,
                forcedColorAdjust: 'none',
              }}
              className={`relative h-full w-full min-h-0 overflow-hidden transition-[filter,box-shadow] duration-150 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                isActive
                  ? 'z-10 cursor-pointer'
                  : isUnlocked
                    ? 'hover:brightness-115 cursor-pointer'
                    : 'cursor-default'
              } ${
                isUnlocked && !chargingEnabled && charges < chargeMax
                  ? 'saturate-70 brightness-90'
                  : ''
              }`}
            >
              {/* Painted spell icon — inner symbol glows sky-blue when fully charged while outer stone bezel stays natural */}
              <div
                className={
                  isChargingNow ? 'spell-charge-flicker absolute inset-0' : 'absolute inset-0'
                }
              >
                {iconUrl ? (
                  <img
                    src={iconUrl}
                    alt={def?.name ?? ''}
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    style={{
                      filter: iconFilter,
                      // Crop most of the light margin baked around each
                      // stone slab icon so it fills its tile edge-to-edge.
                      transform: 'scale(1.08)',
                    }}
                  />
                ) : null}
                {isFullyCharged ? (
                  <div
                    aria-hidden="true"
                    className="spell-full-blue-glow pointer-events-none absolute overflow-hidden"
                    style={{
                      top: '20%',
                      bottom: '11%',
                      left: '14%',
                      right: '14%',
                      borderRadius: '18%',
                      WebkitMaskImage:
                        'radial-gradient(ellipse 84% 86% at 50% 52%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 56%, rgba(0,0,0,0) 96%)',
                      maskImage:
                        'radial-gradient(ellipse 84% 86% at 50% 52%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 56%, rgba(0,0,0,0) 96%)',
                    }}
                  >
                    {/* Vivid sky-blue colorization locked tightly to the carved inner spell glyph */}
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(118, 232, 255, 0.92) 0%, rgba(44, 178, 255, 0.94) 52%, rgba(34, 146, 246, 0.92) 100%)',
                        mixBlendMode: 'color',
                      }}
                    />
                    {/* Luminous cyan-blue inner aura illuminating the etched icon lines */}
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(ellipse 78% 80% at 50% 52%, rgba(162, 244, 255, 0.72) 0%, rgba(58, 194, 255, 0.56) 58%, rgba(28, 144, 245, 0.34) 100%)',
                        mixBlendMode: 'screen',
                      }}
                    />
                  </div>
                ) : isLit ? (
                  <div
                    aria-hidden="true"
                    className="spell-rune-glow pointer-events-none absolute"
                    style={{
                      top: '21%',
                      bottom: '12%',
                      left: '16%',
                      right: '16%',
                      background: `radial-gradient(ellipse at 50% 52%, rgba(82, 214, 255, ${0.14 + 0.22 * chargeRatio}) 0%, transparent 76%)`,
                      mixBlendMode: 'screen',
                      opacity: 0.45 + 0.45 * chargeRatio,
                    }}
                  />
                ) : null}
              </div>

              {/* Charge bubbles — one per charge; a glowing blue circle fills
                  the bubble as each charge is earned */}
              {isUnlocked && chargeMax > 0 && (
                <div
                  aria-hidden="true"
                  className="absolute left-1/2 top-0 z-1 flex -translate-x-1/2 items-center"
                  style={{
                    top: `${Math.max(1, Math.round(2 * panelScale))}px`,
                    gap: `${Math.max(2, Math.round(2 * panelScale))}px`,
                  }}
                >
                  {Array.from({ length: chargeMax }, (_, i) => {
                    const filled = i < charges;
                    return (
                      <span
                        key={i}
                        className="flex items-center justify-center rounded-full"
                        style={{
                          width: `${bubbleSize}px`,
                          height: `${bubbleSize}px`,
                          backgroundColor: 'rgba(8, 11, 17, 0.85)',
                          border: `1px solid ${
                            filled ? 'rgba(156, 240, 255, 0.85)' : 'rgba(110, 130, 165, 0.4)'
                          }`,
                          boxShadow: filled
                            ? '0 0 7px rgba(82, 214, 255, 0.75), inset 0 0 4px rgba(82, 214, 255, 0.35)'
                            : 'inset 0 1px 3px rgba(0, 0, 0, 0.65)',
                        }}
                      >
                        {filled && (
                          <span
                            className="rounded-full"
                            style={{
                              width: `${bubbleInner}px`,
                              height: `${bubbleInner}px`,
                              backgroundColor: '#3fa9ff',
                              boxShadow:
                                '0 0 6px rgba(82, 214, 255, 0.9), 0 0 2px rgba(220, 250, 255, 0.9)',
                            }}
                          />
                        )}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Bottom Mana Charging Bar */}
              <div
                aria-hidden="true"
                className="absolute bottom-0 left-1/2 z-1 w-[76%] -translate-x-1/2 overflow-hidden"
                style={{
                  height: `${barHeight}px`,
                  marginBottom: `${Math.max(1, Math.round(1.5 * panelScale))}px`,
                }}
              >
                {showBar && (
                  <svg
                    width="100%"
                    height="100%"
                    viewBox="0 0 100 10"
                    preserveAspectRatio="none"
                    shapeRendering="crispEdges"
                    className="block h-full w-full"
                  >
                    <rect x="0" y="0" width="100" height="10" fill="#4e4334" />
                    <rect x="0" y="0" width="98.5" height="8.5" fill="#06070a" />
                    <rect x="1.5" y="1.5" width="97" height="7" fill="#141822" />
                    {fillRatio > 0.005 && (
                      <>
                        <rect
                          x="1.5"
                          y="1.5"
                          width={Math.max(1.5, fillRatio * 97)}
                          height="7"
                          fill={
                            !chargingEnabled
                              ? '#5c5243'
                              : charges > 0
                                ? '#3489e6'
                                : '#e3b243'
                          }
                        />
                        {chargingEnabled && fillRatio > 0.04 && (
                          <rect
                            x={Math.max(1.5, 1.5 + fillRatio * 97 - 3.5)}
                            y="1.5"
                            width="3.5"
                            height="7"
                            fill={charges > 0 ? '#9cf0ff' : '#fff0a8'}
                          />
                        )}
                      </>
                    )}
                  </svg>
                )}
                {showBar && chargingEnabled && fillRatio > 0.01 && (
                  <div
                    className="spell-charge-sweep pointer-events-none absolute inset-y-0 left-0 w-[34%]"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(190, 240, 255, 0.55) 50%, transparent 100%)',
                    }}
                  />
                )}
              </div>

              {/* Brief Cast Cooldown Overlay */}
              {cd > 0.05 && (
                <span
                  className="pointer-events-none absolute inset-0 z-2 flex items-center justify-center font-mono-data text-xs font-bold"
                  style={{
                    backgroundColor: 'rgba(8, 12, 20, 0.82)',
                    color: '#f6c959',
                  }}
                >
                  {cd.toFixed(1)}s
                </span>
              )}

              {/* Live customizable hotkey tag */}
              {isUnlocked && slot.spellId && spellHotkeys[slot.spellId] && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[2px] left-[3px] z-2 rounded px-[3px] font-mono-data text-[8px] font-bold leading-tight"
                  style={{
                    backgroundColor: 'rgba(8, 12, 20, 0.78)',
                    color: '#f6c959',
                  }}
                >
                  {formatSpellHotkeyLabel(spellHotkeys[slot.spellId])}
                </span>
              )}

              {/* Subtle Paused Charging Indicator */}
              {isUnlocked &&
                def &&
                !chargingEnabled &&
                charges < def.maxCharges && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-[3px] bottom-[13px] z-2 px-[3px] font-mono-data text-[8px] font-bold leading-tight"
                    style={{
                      backgroundColor: 'rgba(10, 14, 22, 0.9)',
                      color: '#f6c959',
                    }}
                  >
                    II
                  </span>
                )}
            </button>
          );
        })}
        </div>
      </div>

      {/* Crisp Contextual Hover Readout */}
      {hoveredSlot && (
        <div
          role="tooltip"
          className="pointer-events-none absolute bottom-2 left-full z-30 ml-3 w-64 rounded-lg border px-3.5 py-2.5 text-left shadow-2xl"
          style={{
            backgroundColor: 'rgba(10, 15, 24, 0.95)',
            borderColor: 'rgba(66, 138, 214, 0.52)',
            color: '#e5eef6',
          }}
        >
          <div className="flex items-baseline justify-between gap-2">
            <span
              className="font-display text-base font-bold tracking-wide"
              style={{ color: '#f9ecc6' }}
            >
              {hoveredSlot.name}
            </span>
            {hoveredDef ? (
              <span
                className="font-mono-data text-[11px] whitespace-nowrap"
                style={{ color: '#f6c959' }}
              >
                Key [
                {formatSpellHotkeyLabel(
                  hoveredSlot?.spellId
                    ? spellHotkeys[hoveredSlot.spellId]
                    : hoveredDef.hotkey,
                )}
                ]
              </span>
            ) : (
              <span
                className="font-mono-data text-[11px] whitespace-nowrap"
                style={{ color: '#9eb1c2' }}
              >
                Locked
              </span>
            )}
          </div>

          <p
            className="mt-1 text-[11px] leading-snug"
            style={{ color: '#c8d6e3' }}
          >
            {hoveredSlot.summary}
          </p>

          {hoveredDef && hoveredSlot.spellId ? (
            (() => {
              const sid = hoveredSlot.spellId;
              const charges = general.spellCharges[sid] ?? 0;
              const chargeMana = general.spellChargeMana[sid] ?? 0;
              const chargingEnabled = general.spellChargingEnabled[sid] ?? true;
              const isCharging = general.chargingSpellIds.includes(sid);
              const perSpellRate =
                isCharging && activeSpellCount > 0
                  ? general.spellChargeRatesPerMinute?.[sid] ??
                    (general.manaPerMinute * (general.spellManaSharePct / 100)) /
                      activeSpellCount
                  : 0;
              const rawEqualShare =
                isCharging && activeSpellCount > 0
                  ? (general.manaPerMinute * (general.spellManaSharePct / 100)) /
                    activeSpellCount
                  : 0;
              const isSlowed =
                isCharging &&
                rawEqualShare > 0.1 &&
                perSpellRate < rawEqualShare * 0.92;

              const displayChargeMana = Math.floor(
                chargeMana * MANA_DISPLAY_MULTIPLIER,
              );
              const displayRatePerMin = Math.round(
                perSpellRate * MANA_DISPLAY_MULTIPLIER,
              );

              return (
                <div className="mt-2 space-y-1 border-t border-white/10 pt-1.5 text-[11px]">
                  <div className="flex items-center justify-between font-mono-data">
                    <span>Charges</span>
                    <span className="font-semibold" style={{ color: '#64c2ff' }}>
                      {charges} / {hoveredDef.maxCharges}
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-between font-mono-data"
                    style={{ color: '#b6c7d8' }}
                  >
                    <span>Mana</span>
                    <span>
                      {charges >= hoveredDef.maxCharges
                        ? 'Full'
                        : !chargingEnabled
                          ? `${displayChargeMana.toLocaleString()}/${hoveredDef.displayManaCost.toLocaleString()} · Paused`
                          : `${displayChargeMana.toLocaleString()}/${hoveredDef.displayManaCost.toLocaleString()}`}
                    </span>
                  </div>
                  {charges < hoveredDef.maxCharges && chargingEnabled && (
                    <div
                      className="flex items-center justify-between font-mono-data text-[10px]"
                      style={{ color: '#7cc7ff' }}
                    >
                      <span>Charge Flow ({general.spellManaSharePct}% ÷ {Math.max(1, activeSpellCount)})</span>
                      <span>+{displayRatePerMin.toLocaleString()}/m</span>
                    </div>
                  )}
                  <div
                    className="flex items-center justify-between font-mono-data text-[10px]"
                    style={{ color: '#c4b89d' }}
                  >
                    <span>
                      Range{' '}
                      {hoveredDef.rangeDisplay + (general.inGuardTower ? general.spellRangeBonus : 0)}
                      {general.inGuardTower && general.spellRangeBonus > 0
                        ? ` (+${general.spellRangeBonus} Tower)`
                        : ''}{' '}
                      · {hoveredDef.durationDisplay}
                    </span>
                    <span style={{ color: '#f6c959' }}>
                      &ldquo;{hoveredDef.incantation}&rdquo;
                    </span>
                  </div>
                  {sid === 'earthquake' && (
                    <div
                      className="font-mono-data text-[10px]"
                      style={{ color: '#ffb973' }}
                    >
                      Axis:{' '}
                      {general.earthquakeOrientation === 'vertical'
                        ? 'Vertical (N–S)'
                        : 'Horizontal (E–W)'}{' '}
                      · Press Space to shift
                    </div>
                  )}
                  {sid === 'erode' && (
                    <div
                      className="font-mono-data text-[10px]"
                      style={{ color: '#8ad0ff' }}
                    >
                      Lvl 7 Stone Head (Unseen Enemy) · Lvl 12 Matak Vault (An Easy Target)
                    </div>
                  )}
                  <div className="pt-0.5 text-[10px]" style={{ color: '#8ea5ba' }}>
                    Left-click to arm · Right-click to{' '}
                    {chargingEnabled ? 'pause' : 'resume'} charging
                  </div>
                </div>
              );
            })()
          ) : (
            <div
              className="mt-1.5 border-t border-white/10 pt-1.5 text-[10px]"
              style={{ color: '#9eb1c2' }}
            >
              Not yet learned by the Water Shaman
            </div>
          )}
        </div>
      )}
    </div>
  );
}
