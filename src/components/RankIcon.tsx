export type RankTitle =
  | 'Creator'
  | 'Admin'
  | 'Map Pack Admin'
  | 'Tribal Admin'
  | 'Moderator'
  | 'Yellow Shaman'
  | 'High Shaman'
  | 'Fire Warrior'
  | 'Firewarrior'
  | 'Preacher'
  | 'Warrior'
  | 'Spy'
  | 'Shaman'
  | 'Wildman'
  | 'Brave'
  | 'Initiate';

export type RankIconId =
  | 'creator'
  | 'admin'
  | 'map_pack_admin'
  | 'tribal_admin'
  | 'moderator'
  | 'yellow_shaman'
  | 'high_shaman'
  | 'firewarrior'
  | 'preacher'
  | 'warrior'
  | 'spy'
  | 'brave'
  | 'initiate';

export const CREATOR_EMAIL = 'jparkerriffs@gmail.com';
export const YELLOW_SHAMAN_EMAIL = CREATOR_EMAIL;
export const WILDMAN_PLACEMENT_GAMES = 10;

export const RANK_PRIORITY: Record<RankIconId, number> = {
  creator: 120,
  admin: 110,
  map_pack_admin: 105,
  tribal_admin: 104,
  moderator: 102,
  yellow_shaman: 100,
  high_shaman: 80, // Shaman (2000+ MMR)
  firewarrior: 65, // Fire Warrior (1750 - 1999 MMR)
  preacher: 55,    // Preacher (1500 - 1749 MMR)
  warrior: 45,     // Warrior (1250 - 1499 MMR)
  spy: 38,         // Spy (1000 - 1249 MMR)
  brave: 30,       // Brave (< 1000 MMR after 10 games)
  initiate: 15,    // Wildman (Unranked — first 10 games)
};

export const RANK_TEXT_COLOR: Record<RankIconId, string> = {
  creator: 'text-[#ffe27a]',
  admin: 'text-[#ffb84d]',
  map_pack_admin: 'text-[#5eead4]',
  tribal_admin: 'text-[#60a5fa]',
  moderator: 'text-[#ff7b7b]',
  yellow_shaman: 'text-[#ffd84d]',
  high_shaman: 'text-[#89d4ff]',
  firewarrior: 'text-[#ff8a6b]',
  preacher: 'text-[#d4a5ff]',
  warrior: 'text-[#84e6b0]',
  spy: 'text-[#d5dae3]',
  brave: 'text-[#d6e2ef]',
  initiate: 'text-[#a8bacd]',
};

export const RANK_BAR_COLOR: Record<RankIconId, string> = {
  creator: 'from-amber-400 to-yellow-300',
  admin: 'from-amber-400 to-orange-400',
  map_pack_admin: 'from-teal-400 to-cyan-300',
  tribal_admin: 'from-sky-400 to-blue-400',
  moderator: 'from-rose-400 to-red-400',
  yellow_shaman: 'from-yellow-400 to-amber-300',
  high_shaman: 'from-sky-400 via-cyan-300 to-amber-300',
  firewarrior: 'from-orange-500 to-amber-400',
  preacher: 'from-violet-400 to-purple-300',
  warrior: 'from-emerald-400 to-teal-300',
  spy: 'from-slate-300 to-sky-300',
  brave: 'from-blue-400 to-sky-300',
  initiate: 'from-slate-400 to-amber-300/80',
};

export interface LadderProgress {
  rank: RankTitle;
  iconId: RankIconId;
  mmr: number;
  gamesPlayed: number;
  isPlacement: boolean;
  isTopTier: boolean;
  nextRank: RankTitle | null;
  nextRankMmr: number | null;
  /** 0..100 bar fill width */
  barFillPct: number;
  /** Wildman displays "X/10 Games"; Brave..Fire Warrior displays "XX%"; Shaman displays "Top X% · YYYY MMR" or "YYYY MMR" */
  progressLabel: string;
  /** Longer human-readable tooltip/detail text */
  detailLabel: string;
}

/**
 * Exact MMR Ladder Tiers after 10 placement games:
 * - Unranked (first 10 games): Wildman (shows X/10 Games)
 * - 2000+ MMR: Shaman (Top ~2% / MMR)
 * - 1750 - 1999 MMR: Fire Warrior
 * - 1500 - 1749 MMR: Preacher
 * - 1250 - 1499 MMR: Warrior
 * - 1000 - 1249 MMR: Spy
 * - < 1000 MMR: Brave
 */
export function computeLadderProgress(
  wins: number,
  losses: number,
  gamesPlayedOverride?: number,
  topPercentile?: number | null,
): LadderProgress {
  const safeWins = Math.max(0, Math.floor(wins));
  const safeLosses = Math.max(0, Math.floor(losses));
  const gamesPlayed = Math.max(
    safeWins + safeLosses,
    Math.max(0, Math.floor(gamesPlayedOverride ?? 0)),
  );
  const mmr = Math.max(100, Math.round(1000 + safeWins * 25 - safeLosses * 18));

  if (gamesPlayed < WILDMAN_PLACEMENT_GAMES) {
    const barFillPct = Math.round((gamesPlayed / WILDMAN_PLACEMENT_GAMES) * 100);
    return {
      rank: 'Wildman',
      iconId: 'initiate',
      mmr,
      gamesPlayed,
      isPlacement: true,
      isTopTier: false,
      nextRank: 'Brave',
      nextRankMmr: null,
      barFillPct,
      progressLabel: `${gamesPlayed}/${WILDMAN_PLACEMENT_GAMES} Games`,
      detailLabel: `Unranked Placement · ${gamesPlayed}/${WILDMAN_PLACEMENT_GAMES} Games`,
    };
  }

  if (mmr >= 2000) {
    const topStr =
      topPercentile != null && Number.isFinite(topPercentile)
        ? `Top ${Math.max(1, Math.round(topPercentile))}% · ${mmr} MMR`
        : `${mmr} MMR`;
    return {
      rank: 'Shaman',
      iconId: 'high_shaman',
      mmr,
      gamesPlayed,
      isPlacement: false,
      isTopTier: true,
      nextRank: null,
      nextRankMmr: null,
      barFillPct: 100,
      progressLabel: topStr,
      detailLabel: `Shaman · ${topStr}`,
    };
  }

  const tiers: ReadonlyArray<{
    rank: RankTitle;
    iconId: RankIconId;
    min: number;
    max: number;
    nextRank: RankTitle;
  }> = [
    { rank: 'Fire Warrior', iconId: 'firewarrior', min: 1750, max: 2000, nextRank: 'Shaman' },
    { rank: 'Preacher', iconId: 'preacher', min: 1500, max: 1750, nextRank: 'Fire Warrior' },
    { rank: 'Warrior', iconId: 'warrior', min: 1250, max: 1500, nextRank: 'Preacher' },
    { rank: 'Spy', iconId: 'spy', min: 1000, max: 1250, nextRank: 'Warrior' },
    { rank: 'Brave', iconId: 'brave', min: 750, max: 1000, nextRank: 'Spy' },
  ];

  const matched =
    tiers.find((t) => mmr >= t.min) ?? tiers[tiers.length - 1];
  const pct = Math.max(
    0,
    Math.min(99, Math.round(((mmr - matched.min) / (matched.max - matched.min)) * 100)),
  );

  return {
    rank: matched.rank,
    iconId: matched.iconId,
    mmr,
    gamesPlayed,
    isPlacement: false,
    isTopTier: false,
    nextRank: matched.nextRank,
    nextRankMmr: matched.max,
    barFillPct: pct,
    progressLabel: `${pct}%`,
    detailLabel: `${matched.rank} · ${pct}% to ${matched.nextRank} (${mmr}/${matched.max} MMR)`,
  };
}

export function isStaffOrOwnerIcon(
  iconId: RankIconId,
  staffRole?: string | null,
): boolean {
  return (
    iconId === 'creator' ||
    iconId === 'yellow_shaman' ||
    staffRole === 'admin' ||
    staffRole === 'map_pack_admin' ||
    staffRole === 'tribal_admin' ||
    staffRole === 'moderator'
  );
}

/** Set to true to re-enable ladder ranks and staff emblem overrides in MatchMaker. */
export const RANKING_SYSTEM_ENABLED = false;

export function resolveDisplayIconId(
  iconId: RankIconId,
  staffRole?: string | null,
): RankIconId {
  if (!RANKING_SYSTEM_ENABLED) return 'brave';
  if (iconId === 'creator') return 'creator';
  if (staffRole === 'admin') return 'admin';
  if (staffRole === 'map_pack_admin') return 'map_pack_admin';
  if (staffRole === 'tribal_admin') return 'tribal_admin';
  if (staffRole === 'moderator') return 'moderator';
  return iconId;
}

export function resolveDisplayRankLabel(
  rank: RankTitle,
  displayIconId: RankIconId,
): string {
  if (!RANKING_SYSTEM_ENABLED) return 'Brave';
  if (displayIconId === 'admin') return 'Admin';
  if (displayIconId === 'map_pack_admin') return 'Map Pack Admin';
  if (displayIconId === 'tribal_admin') return 'Tribal Admin';
  if (displayIconId === 'moderator') return 'Moderator';
  if (displayIconId === 'initiate') return 'Wildman';
  if (displayIconId === 'high_shaman') return 'Shaman';
  if (displayIconId === 'firewarrior') return 'Fire Warrior';
  return rank;
}

export function getDefaultRankForEmail(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
): { rank: RankTitle; iconId: RankIconId } {
  if (
    emailVerified &&
    email &&
    email.toLowerCase() === CREATOR_EMAIL
  ) {
    return { rank: 'Creator', iconId: 'creator' };
  }
  return { rank: 'Wildman', iconId: 'initiate' };
}

interface RankIconProps {
  iconId: RankIconId;
  rankLabel?: string;
  size?: number;
  className?: string;
}

export function RankIcon({
  iconId,
  rankLabel,
  size = 40,
  className = '',
}: RankIconProps) {
  const title = rankLabel ?? iconId.replace('_', ' ');

  switch (iconId) {
    case 'admin':
      return (
        <img
          src="/assets/admin-icon.png?v=4"
          alt={title}
          title={title}
          width={size}
          height={size}
          draggable={false}
          style={{ width: size, height: size }}
          className={`shrink-0 rounded-sm object-contain opacity-60 transition-opacity hover:opacity-100 ${className}`}
        />
      );

    case 'map_pack_admin':
      return (
        <img
          src="/assets/map-pack-admin-icon.png?v=4"
          alt={title}
          title={title}
          width={size}
          height={size}
          draggable={false}
          style={{ width: size, height: size }}
          className={`shrink-0 rounded-sm object-contain opacity-60 transition-opacity hover:opacity-100 ${className}`}
        />
      );

    case 'tribal_admin':
      return (
        <img
          src="/assets/tribal-admin-icon.png?v=4"
          alt={title}
          title={title}
          width={size}
          height={size}
          draggable={false}
          style={{ width: size, height: size }}
          className={`shrink-0 rounded-sm object-contain opacity-60 transition-opacity hover:opacity-100 ${className}`}
        />
      );

    case 'moderator':
      return (
        <img
          src="/assets/moderator-icon.png?v=4"
          alt={title}
          title={title}
          width={size}
          height={size}
          draggable={false}
          style={{ width: size, height: size }}
          className={`shrink-0 rounded-sm object-contain opacity-60 transition-opacity hover:opacity-100 ${className}`}
        />
      );

    case 'creator':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          {/* Solid black circular emblem with crisp rim for dark UI legibility */}
          <circle
            cx="32"
            cy="32"
            r="30.5"
            fill="#000000"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.5"
          />
          {/* 4 fanned rounded white upper fingers */}
          <rect
            x="16.5"
            y="18.2"
            width="5.6"
            height="13.5"
            rx="2.8"
            transform="rotate(-29 19.3 25)"
            fill="#FFFFFF"
          />
          <rect
            x="24.2"
            y="10.2"
            width="5.8"
            height="16.2"
            rx="2.9"
            transform="rotate(-14 27.1 18.3)"
            fill="#FFFFFF"
          />
          <rect
            x="33.8"
            y="10.8"
            width="5.8"
            height="15.8"
            rx="2.9"
            transform="rotate(7 36.7 18.7)"
            fill="#FFFFFF"
          />
          <rect
            x="42.2"
            y="18.2"
            width="5.4"
            height="12.8"
            rx="2.7"
            transform="rotate(24 44.9 24.6)"
            fill="#FFFFFF"
          />
          {/* Left-pointing rounded white thumb */}
          <rect
            x="11.5"
            y="40.2"
            width="14.5"
            height="5.4"
            rx="2.7"
            transform="rotate(6 18.8 42.9)"
            fill="#FFFFFF"
          />
          {/* White rounded palm */}
          <ellipse cx="33.8" cy="40.8" rx="11.8" ry="12.8" fill="#FFFFFF" />
          {/* Bold black concentric spiral / eye inside palm */}
          <path
            d="M34.2 31.2C28.8 31.2 25.4 35.4 25.4 40.6C25.4 46.2 29.2 50.2 34.4 50.2C39.2 50.2 42.6 46.4 42.6 41.2C42.6 36.6 39.4 33.4 35.2 33.4C31.6 33.4 29 36.4 29 40.4C29 44.2 31.4 46.8 34.4 46.8C37.2 46.8 39 44.4 39 41.2C39 38.4 37.2 36.4 34.6 36.4C32.6 36.4 31.5 38.2 31.5 40.5C31.5 42.6 32.7 44 34.2 44"
            stroke="#000000"
            strokeWidth="2.7"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );

    case 'yellow_shaman':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          {/* Radiant golden-yellow headdress plumes */}
          <path
            d="M4 13L9 7L12 12L16 3L20 12L23 7L28 13L24 16H8L4 13Z"
            fill="#FACC15"
            stroke="#593B04"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Inner sunburst crest highlight */}
          <path
            d="M16 5.2L18.4 11.8H13.6L16 5.2Z"
            fill="#FEF08A"
          />
          {/* Sculpted Shaman head & mask */}
          <path
            d="M8.5 13.5C8.5 11.2 11.6 10 16 10C20.4 10 23.5 11.2 23.5 13.5L22.5 22.8C22.2 25.8 19.3 29 16 29C12.7 29 9.8 25.8 9.5 22.8L8.5 13.5Z"
            fill="#EAB308"
            stroke="#4A2F03"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Brow ritual band */}
          <path
            d="M9 14.5H23"
            stroke="#92400E"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="16" cy="14.5" r="1.7" fill="#FEF9C3" stroke="#78350F" strokeWidth="0.9" />
          {/* Dark eye sockets with glowing shaman eyes */}
          <path d="M10.5 18.2L14.5 19.3L11.2 20.6L10.5 18.2Z" fill="#2A1702" />
          <path d="M21.5 18.2L17.5 19.3L20.8 20.6L21.5 18.2Z" fill="#2A1702" />
          <circle cx="12.5" cy="19.3" r="1.05" fill="#FFFBEB" />
          <circle cx="19.5" cy="19.3" r="1.05" fill="#FFFBEB" />
          {/* Tribal cheek war-paint marks & jaw chin totem */}
          <path
            d="M11 23L13.5 24M21 23L18.5 24M16 21.5V26.2"
            stroke="#713F12"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path
            d="M13.5 26.5H18.5"
            stroke="#FEF08A"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'high_shaman':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          <path
            d="M5 10C6.5 6 9.5 5 12 9L16 4L20 9C22.5 5 25.5 6 27 10L23 15H9L5 10Z"
            fill="#38BDF8"
            stroke="#0C2D48"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M9 13.5H23L21.8 23.2C21.4 26.2 18.9 28.6 16 28.6C13.1 28.6 10.6 26.2 10.2 23.2L9 13.5Z"
            fill="#1D4ED8"
            stroke="#0F172A"
            strokeWidth="1.4"
          />
          <circle cx="13" cy="19.2" r="1.4" fill="#E0F2FE" />
          <circle cx="19" cy="19.2" r="1.4" fill="#E0F2FE" />
          <path d="M16 14.5V25" stroke="#93C5FD" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'firewarrior':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          <path
            d="M16 3C18.5 7 22 8.5 22.5 13.5C24.5 11.5 25.5 14 24.5 17.5L22.5 24C21.6 27 18.9 29 16 29C13.1 29 10.4 27 9.5 24L7.5 17.5C6.5 14 7.5 11.5 9.5 13.5C10 8.5 13.5 7 16 3Z"
            fill="#DC2626"
            stroke="#450A0A"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M16 8.5C17.8 11 19 13 18.8 15.2H13.2C13 13 14.2 11 16 8.5Z"
            fill="#FDBA74"
          />
          <path d="M11.5 19.2L14.5 20.4H11.5V19.2Z" fill="#FEF08A" />
          <path d="M20.5 19.2L17.5 20.4H20.5V19.2Z" fill="#FEF08A" />
          <path d="M13.5 24.8H18.5" stroke="#FCA5A5" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'preacher':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          <path
            d="M16 4L25 13L22.5 26.5L16 29L9.5 26.5L7 13L16 4Z"
            fill="#6D28D9"
            stroke="#2E1065"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M11.2 15.5C11.2 13 13.3 11.2 16 11.2C18.7 11.2 20.8 13 20.8 15.5V22.5C20.8 24.6 18.6 26.2 16 26.2C13.4 26.2 11.2 24.6 11.2 22.5V15.5Z"
            fill="#1E1B4B"
          />
          <polygon points="16,12.8 18.2,15.6 16,18.4 13.8,15.6" fill="#E9D5FF" />
          <circle cx="13.8" cy="21" r="1" fill="#C4B5FD" />
          <circle cx="18.2" cy="21" r="1" fill="#C4B5FD" />
        </svg>
      );

    case 'spy':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-label={title} className={`shrink-0 ${className}`}>
          <title>{title}</title>
          <path d="M5 13L8 6L16 3L24 6L27 13L23 25L16 29L9 25L5 13Z" fill="#263244" stroke="#080D16" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M8 15L13 13.7L16 15L19 13.7L24 15L22.5 20H9.5L8 15Z" fill="#111827" stroke="#64748B" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M11 16.7L14.2 16L13.4 17.8L11 18.4L11 16.7ZM21 16.7L17.8 16L18.6 17.8L21 18.4V16.7Z" fill="#E2E8F0" />
          <path d="M12 23H20" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'warrior':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          <path
            d="M16 4L18.2 10.5H13.8L16 4Z"
            fill="#34D399"
            stroke="#064E3B"
            strokeWidth="1.2"
          />
          <path
            d="M8.5 14C8.5 10.4 11.8 8.5 16 8.5C20.2 8.5 23.5 10.4 23.5 14V22.5C23.5 25.8 20.1 28.5 16 28.5C11.9 28.5 8.5 25.8 8.5 22.5V14Z"
            fill="#475569"
            stroke="#0F172A"
            strokeWidth="1.4"
          />
          <path d="M9.5 16.8H22.5" stroke="#10B981" strokeWidth="2.4" />
          <path d="M16 14.5V27" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="11.2" y="19" width="3.2" height="1.8" rx="0.6" fill="#0F172A" />
          <rect x="17.6" y="19" width="3.2" height="1.8" rx="0.6" fill="#0F172A" />
        </svg>
      );

    case 'brave':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          <path
            d="M14 5L16.5 10.5H12.5L14 5ZM18.5 6.5L19.8 11H16.5L18.5 6.5Z"
            fill="#60A5FA"
            stroke="#1E3A8A"
            strokeWidth="1.1"
          />
          <circle
            cx="16"
            cy="18.8"
            r="8.2"
            fill="#D99B66"
            stroke="#4A2C14"
            strokeWidth="1.4"
          />
          <path
            d="M8.6 16.2C11 15 21 15 23.4 16.2"
            stroke="#2563EB"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="13.2" cy="19.6" r="1.15" fill="#1E293B" />
          <circle cx="18.8" cy="19.6" r="1.15" fill="#1E293B" />
          <path d="M13.8 23.2H18.2" stroke="#6B3E1C" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'initiate':
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={title}
          className={`shrink-0 ${className}`}
        >
          <title>{title}</title>
          <path d="M5.5 13L8 7L16 4L24 7L26.5 13L23 25L16 29L9 25L5.5 13Z" fill="#52634B" stroke="#1D2A1A" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 15C10.5 13.5 21.5 13.5 24 15L22 22.5C20.8 26 18.5 27.5 16 27.5C13.5 27.5 11.2 26 10 22.5L8 15Z" fill="#B9784C" stroke="#4A2C14" strokeWidth="1.3" />
          <path d="M8 15C11 16.2 21 16.2 24 15L23 18.2C20 19.4 12 19.4 9 18.2L8 15Z" fill="#354A31" />
          <circle cx="13" cy="21" r="1.1" fill="#17202B" />
          <circle cx="19" cy="21" r="1.1" fill="#17202B" />
        </svg>
      );
  }
}
