import {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { RotateCw } from 'lucide-react';
import {
  FENCE_WOOD_COST,
  FIREWARRIOR_HUT_WOOD_COST,
  GATE_WOOD_COST,
  GUARD_TOWER_WOOD_COST,
  HUT_WOOD_COST,
  WARRIOR_HUT_WOOD_COST,
} from '../game/constants';
import { BuildingKind } from '../game/huts';
import { PlacementSnapshot } from '../game/rtsEngine';

// Exact outer dimensions matching SpellPanel so switching tabs stays rock-steady
const SHEET_W = 206;
const SHEET_H = 354;

interface PanelBuildingSlot {
  key: string;
  name: string;
  woodCost: number;
  footprint: string;
  summary: string;
  kind?: BuildingKind;
  hotkey?: string;
  rotatable?: boolean;
  /** Empty decorative tile — renders like an unused SpellPanel slot. */
  blank?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Classic 2-column × 5-row tribal building layout matching the Populous panel grid
const PANEL_BUILDING_SLOTS: PanelBuildingSlot[] = [
  // Row 1: Tribal Hut (left) & Guard Tower (right)
  {
    key: 'hut',
    name: 'Tribal Hut',
    woodCost: HUT_WOOD_COST,
    footprint: '3×3',
    summary:
      'Houses Knights to breed new followers and upgrades up to Stage 3 when supplied with wood.',
    kind: 'hut',
    hotkey: 'V',
    rotatable: true,
    x: 4,
    y: 4,
    w: 97,
    h: 66,
  },
  {
    key: 'guard_tower',
    name: 'Guard Tower',
    woodCost: GUARD_TOWER_WOOD_COST,
    footprint: '3×3',
    summary:
      'Elevated watchtower that expands build territory around its full radius. Warriors gain Call to Arms [B]; Firewarriors gain extended AoE Blast range.',
    kind: 'guard_tower',
    hotkey: 'Z',
    rotatable: true,
    x: 105,
    y: 4,
    w: 97,
    h: 66,
  },
  // Row 2: Warrior Training Hut (left) & Temple (right)
  {
    key: 'warrior_hut',
    name: 'Warrior Training Hut',
    woodCost: WARRIOR_HUT_WOOD_COST,
    footprint: '3×3',
    summary:
      'Trains Knights into Warriors (Life 12, Str 14, Weak 6) for heavy melee, building siege, and Guard Tower Call to Arms.',
    kind: 'warrior_hut',
    hotkey: 'C',
    rotatable: true,
    x: 4,
    y: 74,
    w: 97,
    h: 66,
  },
  {
    key: 'temple',
    name: 'Temple',
    woodCost: 5,
    footprint: '4×4',
    summary:
      'Trains Preachers whose chants convert rival tribe followers to your banner.',
    blank: true,
    x: 105,
    y: 144,
    w: 97,
    h: 66,
  },
  // Row 3: Spy Training Hut (left) & Firewarrior Training Hut (right)
  {
    key: 'spy_hut',
    name: 'Spy Training Hut',
    woodCost: 4,
    footprint: '3×3',
    summary:
      'Trains disguised Spies who infiltrate enemy settlements to sabotage huts and reveal territory.',
    blank: true,
    x: 4,
    y: 144,
    w: 97,
    h: 66,
  },
  {
    key: 'firewarrior_hut',
    name: 'Firewarrior Hut',
    woodCost: FIREWARRIOR_HUT_WOOD_COST,
    footprint: '4×4',
    summary:
      'Trains Knights into Firewarriors (Life 4, Str 3, Weak 4) who hurl ranged AoE Blast fireballs from hills and Guard Towers.',
    kind: 'firewarrior_hut',
    hotkey: 'X',
    rotatable: true,
    x: 105,
    y: 74,
    w: 97,
    h: 66,
  },
  // Row 4: Boat Hut (left) & Balloon Hut (right)
  {
    key: 'boat_hut',
    name: 'Boat Hut',
    woodCost: 5,
    footprint: '4×4',
    summary:
      'Builds coastal craft along shorelines to ferry your tribe across open water.',
    blank: true,
    x: 4,
    y: 214,
    w: 97,
    h: 66,
  },
  {
    key: 'balloon_hut',
    name: 'Balloon Hut',
    woodCost: 6,
    footprint: '4×4',
    summary:
      'Launches airborne war balloons that carry your Shaman and followers over sea and cliffs.',
    blank: true,
    x: 105,
    y: 214,
    w: 97,
    h: 66,
  },
  // Row 5: Palisade Fence (left) & Tribal Gate (right)
  {
    key: 'fence',
    name: 'Palisade Fence',
    woodCost: FENCE_WOOD_COST,
    footprint: '3×3',
    summary:
      'Sharpened wooden barrier that blocks enemy ground movement along your perimeter.',
    kind: 'fence',
    hotkey: 'F',
    rotatable: true,
    x: 4,
    y: 284,
    w: 97,
    h: 66,
  },
  {
    key: 'gate',
    name: 'Tribal Gate',
    woodCost: GATE_WOOD_COST,
    footprint: '3×3',
    summary:
      'Fortified archway that can be opened or sealed to control passage through palisade walls.',
    kind: 'gate',
    hotkey: 'T',
    rotatable: true,
    x: 105,
    y: 284,
    w: 97,
    h: 66,
  },
];

function computePanelScale(): number {
  if (typeof window === 'undefined') return 1.04;
  const maxH = Math.max(240, window.innerHeight - 150);
  const maxW = Math.max(155, window.innerWidth * 0.24);
  const byHeight = maxH / (SHEET_H + Math.round(SHEET_W * 0.56));
  const byWidth = maxW / SHEET_W;
  return Math.max(0.56, Math.min(1.22, Math.min(byHeight, byWidth)));
}

/**
 * Crisp dark-tribal vector SVG glyphs mirroring the classic Populous building
 * silhouettes in SpellPanel's obsidian, carved bronze-gold, and Tribe Blue palette.
 */
function BuildGlyphIcon({
  buildingKey,
  unlocked,
  active,
  width,
  height,
}: {
  buildingKey: string;
  unlocked: boolean;
  active: boolean;
  width: number;
  height: number;
}) {
  // Identical locked carved stone-bronze & unlocked gold/cyan palette to SpellPanel
  const lockedFill = '#776b5a';
  const lockedStroke = '#a19077';
  const lockedDark = '#2d2924';

  const gold = active ? '#ffe27a' : '#e2b352';
  const goldDeep = '#8c6320';
  const timber = active ? '#c88e42' : '#9c6c31';
  const blueGlow = active ? '#9ef0ff' : '#58bfff';
  const blueDeep = '#17385e';
  const obsidian = '#141118';

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 48 36"
      className="pointer-events-none relative z-1 block max-h-full max-w-full shrink-0"
    >
      {/* Row 1 Left: Classic Curved Hut Dome with Seated Brave Silhouette */}
      {buildingKey === 'hut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Thatched curved hut canopy */}
          <path
            d="M8.5 13 C12 5.2 36 5.2 39.5 13 C34.5 10.2 13.5 10.2 8.5 13 Z"
            fill={timber}
            stroke={gold}
            strokeWidth="1.5"
          />
          {/* Thatch rib lines */}
          <path
            d="M15 8.5 L14 11.4 M20.5 7.2 L20 10.8 M24 6.8 L24 10.6 M27.5 7.2 L28 10.8 M33 8.5 L34 11.4"
            fill="none"
            stroke={obsidian}
            strokeWidth="1.15"
          />
          {/* Twin arching hut walls cradling the interior */}
          <path
            d="M13 12.2 C6.8 18.2 8 27.5 15 31.8"
            fill="none"
            stroke={gold}
            strokeWidth="2.3"
          />
          <path
            d="M35 12.2 C41.2 18.2 40 27.5 33 31.8"
            fill="none"
            stroke={gold}
            strokeWidth="2.3"
          />
          {/* Seated tribal brave inside the hut */}
          <circle cx="24" cy="17.2" r="2.6" fill={gold} stroke={obsidian} strokeWidth="0.9" />
          <path
            d="M19.5 24.2 C20.2 20.6 27.8 20.6 28.5 24.2 C26.8 25.5 21.2 25.5 19.5 24.2 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.25"
          />
          {/* Cross-legged base & hearth mat */}
          <path
            d="M17.5 29.8 C20 26.8 28 26.8 30.5 29.8 Z"
            fill={goldDeep}
            stroke={gold}
            strokeWidth="1.3"
          />
        </g>
      )}

      {/* Row 1 Right: Guard Tower — Lookout Brave Raising Arm Atop Rounded Tower Parapet */}
      {buildingKey === 'guard_tower' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Lookout figure standing on the tower */}
          <circle cx="25.5" cy="9.2" r="2.5" fill={gold} stroke={obsidian} strokeWidth="0.9" />
          {/* Raised signal arm & braced arm */}
          <path
            d="M22.5 13.5 L15.5 10.2 L19.5 5.4"
            fill="none"
            stroke={gold}
            strokeWidth="2.1"
          />
          <circle cx="19.5" cy="5.2" r="1.8" fill={blueGlow} />
          <path
            d="M27.8 13.4 L34 16 L30.2 19.2"
            fill="none"
            stroke={gold}
            strokeWidth="1.9"
          />
          {/* Torso */}
          <path
            d="M22 12.6 L28.5 12.6 L27.5 19.5 L23 19.5 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.2"
          />
          {/* Rounded ribbed watchtower basket parapet */}
          <path
            d="M12.5 21 C12.5 18.6 35.5 18.6 35.5 21 L34.2 28.8 C33.4 32.5 14.6 32.5 13.8 28.8 Z"
            fill={obsidian}
            stroke={gold}
            strokeWidth="1.7"
          />
          {/* Top rim & parapet lashing notches */}
          <path
            d="M13 21.6 Q24 23.8 35 21.6"
            fill="none"
            stroke={goldDeep}
            strokeWidth="1.35"
          />
          <path
            d="M18.5 22.8 L18.5 26.4 M24 23.2 L24 27 M29.5 22.8 L29.5 26.4"
            fill="none"
            stroke={timber}
            strokeWidth="1.25"
          />
        </g>
      )}

      {/* Row 2 Left: Warrior Training Hut — Crouched Lunging Warrior with Sword & Shield */}
      {buildingKey === 'warrior_hut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Raised blade swung overhead */}
          <path
            d="M16 11.5 L22.5 6.2 L33 11.8"
            fill="none"
            stroke={gold}
            strokeWidth="2.1"
          />
          <path
            d="M21 5.6 L33.5 12"
            fill="none"
            stroke="#eef6ff"
            strokeWidth="1.6"
          />
          {/* Warrior head & headband */}
          <circle cx="27.2" cy="14.2" r="3" fill={obsidian} stroke={gold} strokeWidth="1.5" />
          <circle cx="27.4" cy="14.2" r="1.2" fill={gold} />
          {/* Crouched athletic torso & bent lunging legs */}
          <path
            d="M14.5 18 L24 16.5 L18.5 24 L25.5 26.5 L20.5 32.2"
            fill="none"
            stroke={gold}
            strokeWidth="2.5"
          />
          <path
            d="M15.5 18.8 L22.5 17.5 L19.5 23.2 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1"
          />
          <line x1="17.5" y1="32.2" x2="24.5" y2="32.2" stroke={gold} strokeWidth="1.8" />
          {/* War shield held forward */}
          <path
            d="M31.5 16.5 L37.8 18.8 L35 27.5 L29.5 23.2 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.5"
          />
          <circle cx="33.5" cy="21.5" r="1.4" fill={gold} />
        </g>
      )}

      {/* Row 2 Right: Temple — Standing Preacher with Outstretched Arms & Conical Cap (Locked) */}
      {buildingKey === 'temple' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Pointed preacher hood / crown */}
          <path
            d="M24 4.2 L28.2 12.2 L19.8 12.2 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.3"
          />
          <circle cx="24" cy="11.8" r="2.3" fill={lockedDark} stroke={lockedStroke} strokeWidth="1.2" />
          {/* Wide outstretched preaching arms with splayed fingers */}
          <path
            d="M9.5 16.2 L38.5 16.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="2.4"
          />
          <path
            d="M11.5 16.2 L8.2 14.2 M11.5 16.2 L8.2 18.2 M36.5 16.2 L39.8 14.2 M36.5 16.2 L39.8 18.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.35"
          />
          {/* Robed hourglass torso */}
          <path
            d="M21 16.5 L27 16.5 L25.4 21.5 L28 26.8 L20 26.8 L22.6 21.5 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.35"
          />
          {/* Bowed legs & feet */}
          <path
            d="M21.2 26.8 Q20.5 30 23.2 31.8 M26.8 26.8 Q27.5 30 24.8 31.8"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.8"
          />
        </g>
      )}

      {/* Row 3 Left: Spy Training Hut — Hooded Masked Crouching Spy (Locked) */}
      {buildingKey === 'spy_hut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Triangular spy hood */}
          <path
            d="M24 5.5 L34.5 21.5 L28.5 24 L24 21.5 L19.5 24 L13.5 21.5 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.4"
          />
          {/* Peering slit eyes */}
          <path
            d="M19.2 17.6 L22.4 16.4 L21.4 19 Z"
            fill={lockedDark}
          />
          <path
            d="M28.8 17.6 L25.6 16.4 L26.6 19 Z"
            fill={lockedDark}
          />
          {/* Creeping crouched arms & fingers */}
          <path
            d="M16.5 23.2 L11 26.2 L12.5 29.8 L19.5 29.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="2.1"
          />
          <path
            d="M31.5 23.2 L37 26.2 L35.5 29.8 L28.5 29.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="2.1"
          />
        </g>
      )}

      {/* Row 3 Right: Firewarrior Hut — Squatting Firewarrior Holding Twin Fireballs Aloft */}
      {buildingKey === 'firewarrior_hut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Horned firewarrior mask & head */}
          <path
            d="M20.2 8.2 L22 12 L26 12 L27.8 8.2 L26.8 14.5 L21.2 14.5 Z"
            fill={obsidian}
            stroke={gold}
            strokeWidth="1.35"
          />
          <circle cx="24" cy="13.5" r="2.2" fill={gold} />
          {/* Raised bent arms supporting twin fireballs */}
          <path
            d="M12.5 14 L12.5 19 L35.5 19 L35.5 14"
            fill="none"
            stroke={gold}
            strokeWidth="2.1"
          />
          {/* Left & right blazing flame orbs */}
          <path
            d="M12.5 5.2 C16.4 9.2 16.8 12.8 12.5 14.8 C8.2 12.8 8.6 9.2 12.5 5.2 Z"
            fill="#ff6b1f"
            stroke="#ffe478"
            strokeWidth="1.25"
          />
          <path
            d="M35.5 5.2 C39.4 9.2 39.8 12.8 35.5 14.8 C31.2 12.8 31.6 9.2 35.5 5.2 Z"
            fill="#ff6b1f"
            stroke="#ffe478"
            strokeWidth="1.25"
          />
          {/* Squatting armored torso & wide stance legs */}
          <path
            d="M19.5 19 L28.5 19 L26.8 25.2 L21.2 25.2 Z"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.25"
          />
          <path
            d="M21 25.2 L14.5 25.5 L15.8 31.6 M27 25.2 L33.5 25.5 L32.2 31.6"
            fill="none"
            stroke={gold}
            strokeWidth="2.2"
          />
        </g>
      )}

      {/* Row 4 Left: Boat Hut — Brave Rowing Canoe Over Rippling Waves (Locked) */}
      {buildingKey === 'boat_hut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Brave rower head & upper body */}
          <circle cx="23.5" cy="9.5" r="2.2" fill={lockedFill} stroke={lockedStroke} strokeWidth="1.2" />
          <path
            d="M18.5 18 L22.5 13.5 L27.5 16.5 L31 20.5"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="2"
          />
          {/* Curved dugout canoe hull */}
          <path
            d="M9.5 16.5 C11.5 22.8 35.5 23.2 38.5 16.8 C35 20.2 13 20.2 9.5 16.5 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.5"
          />
          <path
            d="M11 20.4 Q24 24.4 37 20.4 L34.5 23.6 Q24 25.4 13.5 23.6 Z"
            fill={lockedDark}
            stroke={lockedStroke}
            strokeWidth="1.25"
          />
          {/* Twin rippling water wave rows */}
          <path
            d="M9.5 27.2 Q14 25.2 18.5 27.2 Q24 29.2 29.5 27.2 Q34 25.2 38.5 27.2"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="1.5"
          />
          <path
            d="M12.5 31 Q17.5 29.4 22.5 31 Q27.5 32.6 32.5 31 Q35.5 30 37.5 31"
            fill="none"
            stroke={lockedFill}
            strokeWidth="1.4"
          />
        </g>
      )}

      {/* Row 4 Right: Balloon Hut — Brave Beneath Ribbed Crescent Balloon Canopy (Locked) */}
      {buildingKey === 'balloon_hut' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Billowing crescent balloon canopy */}
          <path
            d="M24 5 C11.5 5 9 18 19.5 22.6 C16 17.5 17 10.5 24 9.5 C31 10.5 32 17.5 28.5 22.6 C39 18 36.5 5 24 5 Z"
            fill={lockedFill}
            stroke={lockedStroke}
            strokeWidth="1.4"
          />
          {/* Interior ribs */}
          <path
            d="M18.5 8.2 Q14 14 19 19.5 M29.5 8.2 Q34 14 29 19.5"
            fill="none"
            stroke={lockedDark}
            strokeWidth="1.25"
          />
          {/* Brave silhouette standing underneath */}
          <circle cx="24" cy="18.2" r="2.2" fill={lockedDark} stroke={lockedStroke} strokeWidth="1.2" />
          <path
            d="M24 21.5 L24 25.5 M24 25.5 L18.5 32 M24 25.5 L29.5 32"
            fill="none"
            stroke={lockedStroke}
            strokeWidth="2.1"
          />
        </g>
      )}

      {/* Row 5 Left: Palisade Fence — Sharpened Wooden Perimeter Stakes */}
      {buildingKey === 'fence' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <rect
            x="6.5"
            y="14"
            width="35"
            height="3.2"
            rx="0.8"
            fill={goldDeep}
            stroke={gold}
            strokeWidth="1.05"
          />
          <rect
            x="6.5"
            y="24"
            width="35"
            height="3.2"
            rx="0.8"
            fill={goldDeep}
            stroke={gold}
            strokeWidth="1.05"
          />
          {[11, 19.5, 28.5, 37].map((cx) => (
            <path
              key={cx}
              d={`M${cx - 2.6} 31.5 L${cx - 2.6} 10.5 L${cx} 5.2 L${cx + 2.6} 10.5 L${cx + 2.6} 31.5 Z`}
              fill="#19161e"
              stroke={gold}
              strokeWidth="1.35"
            />
          ))}
          {[11, 19.5, 28.5, 37].map((cx) => (
            <g key={`bind-${cx}`}>
              <line
                x1={cx - 2.2}
                y1="15.6"
                x2={cx + 2.2}
                y2="15.6"
                stroke={blueGlow}
                strokeWidth="1.25"
              />
              <line
                x1={cx - 2.2}
                y1="25.6"
                x2={cx + 2.2}
                y2="25.6"
                stroke={gold}
                strokeWidth="1.15"
              />
            </g>
          ))}
        </g>
      )}

      {/* Row 5 Right: Tribal Gate — Pointed Guardian Archway with Glowing Tribe Emblem */}
      {buildingKey === 'gate' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Pointed tribal flame-arch outer frame */}
          <path
            d="M11 31.5 C9.2 21.5 14 14 24 5.2 C34 14 38.8 21.5 37 31.5"
            fill="#121722"
            stroke={gold}
            strokeWidth="1.7"
          />
          {/* Fortified inner gate jambs & doors */}
          <rect
            x="14.8"
            y="16.5"
            width="8.4"
            height="14.5"
            fill={obsidian}
            stroke={goldDeep}
            strokeWidth="1.2"
          />
          <rect
            x="24.8"
            y="16.5"
            width="8.4"
            height="14.5"
            fill={obsidian}
            stroke={goldDeep}
            strokeWidth="1.2"
          />
          <line x1="12.5" y1="16.5" x2="35.5" y2="16.5" stroke={gold} strokeWidth="1.5" />
          {/* Glowing Tribe Blue guardian sigil */}
          <polygon
            points="24,14.5 28.5,21.5 24,28.5 19.5,21.5"
            fill={blueDeep}
            stroke={blueGlow}
            strokeWidth="1.4"
          />
          <circle cx="24" cy="21.5" r="1.7" fill="#d9f9ff" />
        </g>
      )}

      {!unlocked && (
        <rect x="0" y="0" width="48" height="36" fill="transparent" />
      )}
    </svg>
  );
}

interface BuildPanelProps {
  placement: PlacementSnapshot;
  scale?: number;
  fillContainer?: boolean;
  onSetPlacementKind: (kind: BuildingKind | null) => void;
  onRotatePlacement: () => void;
  onLockedBuildingClick?: (buildingName: string) => void;
}

export function BuildPanel({
  placement,
  scale,
  fillContainer = false,
  onSetPlacementKind,
  onRotatePlacement,
  onLockedBuildingClick,
}: BuildPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [autoScale, setAutoScale] = useState<number>(computePanelScale);
  const [containerBox, setContainerBox] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    if (scale !== undefined) return;
    const onResize = () => setAutoScale(computePanelScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [scale]);

  const showRotateBar = placement.kind !== null;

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

  const baseScale = scale ?? autoScale;
  const availHForTablet =
    containerBox ? Math.max(120, containerBox.h - (showRotateBar ? 34 : 0)) : 0;
  const panelScale =
    fillContainer && containerBox
      ? Math.max(
          0.52,
          Math.min(containerBox.w / SHEET_W, availHForTablet / SHEET_H),
        )
      : baseScale;
  const panelW = Math.round(SHEET_W * panelScale);
  const panelH = Math.round(SHEET_H * panelScale);

  const hoveredSlot = hoveredKey
    ? PANEL_BUILDING_SLOTS.find((s) => s.key === hoveredKey) ?? null
    : null;

  const blockRightClick = (
    e: ReactMouseEvent | ReactPointerEvent,
  ) => {
    if ('button' in e && e.button !== 2) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Build panel"
      className={`spell-panel-preserve relative flex flex-col items-center gap-1.5 select-none ${
        fillContainer ? 'h-full w-full' : 'items-start'
      }`}
      style={{ forcedColorAdjust: 'none' }}
      onPointerLeave={() => setHoveredKey(null)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerDown={blockRightClick}
    >
      {/* Matching Carved-Stone Rotate Control when placing rotatable structures */}
      {showRotateBar && (
        <button
          type="button"
          onClick={onRotatePlacement}
          title="Rotate building plan front direction (Space)"
          style={{
            ...(fillContainer ? {} : { width: `${panelW}px` }),
            maxWidth: '100%',
            backgroundColor: 'rgba(18, 21, 24, 0.92)',
            backgroundImage:
              'linear-gradient(180deg, rgba(84, 78, 66, 0.34) 0%, rgba(22, 24, 27, 0.94) 100%)',
            borderStyle: 'solid',
            borderWidth: '1.5px',
            borderTopColor: '#9b917c',
            borderLeftColor: '#7a7262',
            borderRightColor: '#221f1a',
            borderBottomColor: '#161411',
            color: '#f5e2a8',
            boxShadow:
              '0 0 10px rgba(246, 201, 89, 0.24), inset 0 1px 0 rgba(255, 240, 200, 0.16), 0 6px 16px rgba(2, 5, 12, 0.55)',
          }}
          className={`inline-flex shrink-0 items-center justify-between rounded-[3px] px-2.5 py-1.5 text-[11px] font-semibold transition-[filter] duration-150 hover:brightness-115 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
            fillContainer ? 'w-full' : ''
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <RotateCw className="h-3.5 w-3.5 text-[#f6c959]" aria-hidden="true" />
            <span>Rotate</span>
          </span>
          <span className="font-mono-data text-[10px] text-[#9ef0ff]">
            {placement.kind === 'fence' || placement.kind === 'gate'
              ? placement.orientation === 'horizontal'
                ? 'Horiz'
                : 'Vert'
              : placement.facing.charAt(0).toUpperCase() +
                placement.facing.slice(1)}{' '}
            [Space]
          </span>
        </button>
      )}

      {/* Carved Stone Tablet Panel Backdrop Matching SpellPanel */}
      <div
        className={`relative overflow-hidden rounded-[3px] opacity-[0.86] transition-opacity duration-150 hover:opacity-[0.96] ${
          fillContainer ? 'min-h-0 w-full flex-1' : 'shrink-0'
        }`}
        style={{
          ...(fillContainer
            ? {}
            : { width: `${panelW}px`, height: `${panelH}px` }),
          maxWidth: '100%',
          backgroundColor: 'rgba(10, 12, 16, 0.82)',
          borderStyle: 'solid',
          borderWidth: '1.5px',
          borderTopColor: 'rgba(118, 112, 98, 0.55)',
          borderLeftColor: 'rgba(92, 88, 78, 0.45)',
          borderRightColor: 'rgba(6, 7, 10, 0.92)',
          borderBottomColor: 'rgba(4, 5, 8, 0.96)',
          boxShadow:
            'inset 0 0 0 1px rgba(42, 46, 52, 0.48), 0 14px 32px rgba(2, 5, 12, 0.65)',
          forcedColorAdjust: 'none',
        }}
      >
        {/* Identical weathered stone wall backdrop from SpellPanel */}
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
              'linear-gradient(180deg, rgba(6, 8, 12, 0.38) 0%, rgba(5, 7, 11, 0.56) 100%)',
          }}
        />
        {PANEL_BUILDING_SLOTS.map((slot) => {
          const isUnlocked = Boolean(slot.kind);
          const isActive = Boolean(slot.kind && placement.kind === slot.kind);

          const leftStyle = `${(slot.x / SHEET_W) * 100}%`;
          const topStyle = `${(slot.y / SHEET_H) * 100}%`;
          const widthStyle = `${(slot.w / SHEET_W) * 100}%`;
          const heightStyle = `${(slot.h / SHEET_H) * 100}%`;

          const iconW = Math.round(52 * panelScale);
          const iconH = Math.round(35 * panelScale);

          if (slot.blank) {
            return (
              <div
                key={slot.key}
                aria-hidden="true"
                style={{
                  left: leftStyle,
                  top: topStyle,
                  width: widthStyle,
                  height: heightStyle,
                  backgroundColor: 'rgba(14, 16, 19, 0.55)',
                  boxShadow:
                    'inset 0 2px 6px rgba(0, 0, 0, 0.62), 0 1px 2px rgba(2, 5, 10, 0.45)',
                  forcedColorAdjust: 'none',
                }}
                className="pointer-events-none absolute overflow-hidden rounded-[2px]"
              >
                <img
                  src="/spellpanel/blank.png"
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  style={{
                    filter: 'brightness(0.54) saturate(0.65) contrast(1.04)',
                    opacity: 0.72,
                    transform: 'scale(1.04)',
                  }}
                />
              </div>
            );
          }

          const tileBoxShadow = isActive
            ? '0 0 0 1.5px rgba(246, 201, 89, 0.92), 0 0 11px rgba(82, 214, 255, 0.48), inset 0 0 12px rgba(246, 201, 89, 0.22)'
            : isUnlocked
              ? '0 0 0 1px rgba(22, 24, 28, 0.82), 0 2px 4px rgba(2, 5, 10, 0.65)'
              : '0 0 0 1px rgba(10, 12, 16, 0.68)';

          const tabletFilter = isActive
            ? 'brightness(1.06) saturate(1.1) contrast(1.08) drop-shadow(0 0 5px rgba(246, 201, 89, 0.35))'
            : isUnlocked
              ? 'brightness(0.88) saturate(0.92) contrast(1.06)'
              : 'brightness(0.58) saturate(0.6)';

          return (
            <button
              key={slot.key}
              type="button"
              aria-pressed={isUnlocked ? isActive : undefined}
              aria-disabled={!isUnlocked}
              aria-label={
                isUnlocked && slot.hotkey
                  ? `${slot.name} (hotkey ${slot.hotkey}), ${slot.woodCost} Wood`
                  : `${slot.name} (Locked)`
              }
              onPointerEnter={() => setHoveredKey(slot.key)}
              onFocus={() => setHoveredKey(slot.key)}
              onBlur={() =>
                setHoveredKey((curr) => (curr === slot.key ? null : curr))
              }
              onClick={() => {
                if (slot.kind) {
                  onSetPlacementKind(slot.kind);
                } else {
                  onLockedBuildingClick?.(slot.name);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onPointerDown={blockRightClick}
              style={{
                left: leftStyle,
                top: topStyle,
                width: widthStyle,
                height: heightStyle,
                backgroundColor: 'rgba(12, 14, 18, 0.88)',
                boxShadow: tileBoxShadow,
                forcedColorAdjust: 'none',
              }}
              className={`absolute flex flex-col items-center justify-between overflow-hidden rounded-[2px] px-[4px] py-[3px] transition-[filter,box-shadow] duration-150 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-[#7cd6ff] ${
                isActive
                  ? 'z-10 brightness-110 cursor-pointer'
                  : isUnlocked
                    ? 'hover:brightness-115 cursor-pointer'
                    : 'cursor-default'
              }`}
            >
              {/* Carved Mossy Stone Tablet Base matching SpellPanel tiles */}
              <img
                src="/spellpanel/blank.png"
                alt=""
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: tabletFilter,
                  transform: 'scale(1.04)',
                }}
              />
              {/* Subtle inner stone lighting & active warm rune glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: isActive
                    ? 'radial-gradient(circle at 50% 45%, rgba(246, 201, 89, 0.24) 0%, rgba(82, 214, 255, 0.12) 48%, rgba(8, 10, 14, 0.35) 100%)'
                    : 'radial-gradient(circle at 50% 44%, rgba(196, 178, 142, 0.08) 0%, rgba(8, 10, 14, 0.32) 100%)',
                }}
              />

              {/* Top-left hotkey stone tag matching SpellPanel */}
              {isUnlocked && slot.hotkey && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[4px] left-[5px] z-2 rounded-[2px] px-[3px] font-mono-data text-[8px] font-bold leading-tight"
                  style={{
                    backgroundColor: 'rgba(10, 12, 16, 0.78)',
                    color: isActive ? '#ffe699' : '#f0c45c',
                    border: '1px solid rgba(112, 100, 78, 0.45)',
                  }}
                >
                  {slot.hotkey}
                </span>
              )}

              {/* Center: Relief-Shadowed Tribal Building Glyph */}
              <div
                className="relative z-1 flex min-h-0 flex-1 w-full items-center justify-center px-1 pt-1"
                style={{
                  filter: isActive
                    ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.92)) drop-shadow(0 0 6px rgba(246,201,89,0.52))'
                    : 'drop-shadow(0 2px 2px rgba(0,0,0,0.9)) drop-shadow(0 -1px 0 rgba(255,244,214,0.16))',
                }}
              >
                <BuildGlyphIcon
                  buildingKey={slot.key}
                  unlocked={isUnlocked}
                  active={isActive}
                  width={iconW}
                  height={iconH}
                />
              </div>

              {/* Bottom Recessed Stone Bar: Wood Cost Readout */}
              <div
                aria-hidden="true"
                className="relative z-1 flex w-[80%] shrink-0 items-center justify-center rounded-[2px]"
                style={{
                  height: `${Math.max(9, Math.round(10.5 * panelScale))}px`,
                  marginBottom: `${Math.max(2, Math.round(2.5 * panelScale))}px`,
                  backgroundColor: 'rgba(10, 12, 15, 0.74)',
                  border: '1px solid rgba(82, 74, 62, 0.55)',
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.72)',
                }}
              >
                {isUnlocked ? (
                  <span
                    className="font-mono-data leading-none tracking-tight whitespace-nowrap"
                    style={{
                      fontSize: `${Math.max(8, Math.round(8.5 * panelScale))}px`,
                      color: isActive ? '#ffe699' : '#d6c193',
                    }}
                  >
                    {slot.woodCost} WOOD
                  </span>
                ) : (
                  <div
                    className="h-[3px] w-[85%]"
                    style={{
                      backgroundColor: '#14171f',
                      borderBottom: '1px solid #3c3429',
                    }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Crisp Contextual Hover Tooltip Matching SpellPanel */}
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
            {hoveredSlot.hotkey ? (
              <span
                className="font-mono-data text-[11px] whitespace-nowrap"
                style={{ color: '#f6c959' }}
              >
                Key [{hoveredSlot.hotkey}]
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

          <div className="mt-2 space-y-1 border-t border-white/10 pt-1.5 text-[11px]">
            <div className="flex items-center justify-between font-mono-data">
              <span>Wood Cost</span>
              <span className="font-semibold" style={{ color: '#64c2ff' }}>
                {hoveredSlot.woodCost} Logs
              </span>
            </div>
            <div
              className="flex items-center justify-between font-mono-data"
              style={{ color: '#b6c7d8' }}
            >
              <span>Footprint</span>
              <span>{hoveredSlot.footprint}</span>
            </div>
            <div className="pt-0.5 text-[10px]" style={{ color: '#8ea5ba' }}>
              {hoveredSlot.kind
                ? hoveredSlot.rotatable
                  ? 'Left-click to place · Hold Ctrl for multiple · Space to rotate'
                  : 'Left-click to place · Hold Ctrl for multiple plans'
                : 'Not yet unlocked for your tribe'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
