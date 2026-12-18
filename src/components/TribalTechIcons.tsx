import { TribeColorId } from '../services/lobbyService';

const TRIBE_EMBLEM_COLORS: Record<
  TribeColorId,
  { primary: string; secondary: string; glow: string }
> = {
  blue: { primary: '#60a5fa', secondary: '#bfdbfe', glow: 'rgba(59,130,246,0.75)' },
  red: { primary: '#f87171', secondary: '#fecaca', glow: 'rgba(239,68,68,0.75)' },
  yellow: { primary: '#facc15', secondary: '#fef08a', glow: 'rgba(250,204,21,0.8)' },
  green: { primary: '#4ade80', secondary: '#bbf7d0', glow: 'rgba(34,197,94,0.75)' },
  solar: { primary: '#fb923c', secondary: '#fed7aa', glow: 'rgba(255,157,46,0.8)' },
  jade: { primary: '#2dd4bf', secondary: '#99f6e4', glow: 'rgba(29,230,184,0.75)' },
  dread: { primary: '#f472b6', secondary: '#fbcfe8', glow: 'rgba(232,74,144,0.75)' },
  glacier: { primary: '#38bdf8', secondary: '#e0f2fe', glow: 'rgba(92,225,255,0.8)' },
};

/**
 * Distinct, glowing SVG tribal-sun / totem emblem tinted to each of the 8 tribe colors.
 */
export function TribeEmblemIcon({
  colorId,
  className = 'h-4 w-4',
}: {
  colorId: TribeColorId;
  className?: string;
}) {
  const palette = TRIBE_EMBLEM_COLORS[colorId] ?? TRIBE_EMBLEM_COLORS.blue;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      style={{ filter: `drop-shadow(0 0 5px ${palette.glow})` }}
    >
      {colorId === 'blue' && (
        <>
          {/* Azure Shaman Sun-Star */}
          <path
            d="M12 2L14.2 7.4L19.8 5.8L16.8 10.8L22 12L16.8 13.2L19.8 18.2L14.2 16.6L12 22L9.8 16.6L4.2 18.2L7.2 13.2L2 12L7.2 10.8L4.2 5.8L9.8 7.4L12 2Z"
            fill={palette.primary}
            fillOpacity="0.28"
            stroke={palette.primary}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3.4" fill={palette.secondary} />
          <circle cx="12" cy="12" r="1.4" fill="#0f172a" />
        </>
      )}

      {colorId === 'red' && (
        <>
          {/* Crimson Ember Crest */}
          <path
            d="M12 2.2C14.8 5.6 18.8 7.8 18.8 12.6C18.8 16.5 15.8 20 12 21.5C8.2 20 5.2 16.5 5.2 12.6C5.2 7.8 9.2 5.6 12 2.2Z"
            fill={palette.primary}
            fillOpacity="0.28"
            stroke={palette.primary}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 7.2L14.8 12.2L12 17.2L9.2 12.2L12 7.2Z"
            fill={palette.secondary}
          />
          <path d="M5.5 6L8.2 8.2M18.5 6L15.8 8.2" stroke={palette.secondary} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {colorId === 'yellow' && (
        <>
          {/* Sunlight Radiant Crown Totem */}
          <path
            d="M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5M5.2 5.2L7.5 7.5M16.5 16.5L18.8 18.8M18.8 5.2L16.5 7.5M7.5 16.5L5.2 18.8"
            stroke={palette.primary}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle
            cx="12"
            cy="12"
            r="5.2"
            fill={palette.primary}
            fillOpacity="0.25"
            stroke={palette.secondary}
            strokeWidth="1.5"
          />
          <path
            d="M8.8 12C9.8 10.4 14.2 10.4 15.2 12C14.2 13.6 9.8 13.6 8.8 12Z"
            fill={palette.secondary}
          />
        </>
      )}

      {colorId === 'green' && (
        <>
          {/* Forest Spirit Horned Mask Totem */}
          <path
            d="M5 5.5C6.8 3.6 9.2 4.6 10.2 6.8H13.8C14.8 4.6 17.2 3.6 19 5.5C18.2 8.2 17.8 10 17.8 12.6C17.8 16.6 15.2 19.8 12 21.2C8.8 19.8 6.2 16.6 6.2 12.6C6.2 10 5.8 8.2 5 5.5Z"
            fill={palette.primary}
            fillOpacity="0.26"
            stroke={palette.primary}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <circle cx="9.6" cy="11.6" r="1.25" fill={palette.secondary} />
          <circle cx="14.4" cy="11.6" r="1.25" fill={palette.secondary} />
          <path d="M10 15.6H14M12 13.8V17.4" stroke={palette.secondary} strokeWidth="1.35" strokeLinecap="round" />
        </>
      )}

      {colorId === 'solar' && (
        <>
          {/* Solar Warlord Spiked Sun-Wheel */}
          <polygon
            points="12,2 14.6,6.8 20,6.2 17.4,11 21.6,14.8 16.2,16.2 15.2,21.5 12,17.8 8.8,21.5 7.8,16.2 2.4,14.8 6.6,11 4,6.2 9.4,6.8"
            fill={palette.primary}
            fillOpacity="0.28"
            stroke={palette.primary}
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3.1" fill={palette.secondary} />
        </>
      )}

      {colorId === 'jade' && (
        <>
          {/* Jade Oracle Lotus-Diamond Totem */}
          <path
            d="M12 2.4L19.6 12L12 21.6L4.4 12L12 2.4Z"
            fill={palette.primary}
            fillOpacity="0.24"
            stroke={palette.primary}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 6.4L15.6 12L12 17.6L8.4 12L12 6.4Z"
            fill={palette.secondary}
            fillOpacity="0.85"
          />
          <path d="M2.5 12H5.8M18.2 12H21.5" stroke={palette.secondary} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {colorId === 'dread' && (
        <>
          {/* Iron Dreadlord Monolith Crest */}
          <path
            d="M6.2 3.8L12 7.2L17.8 3.8L16.2 11.4L19.4 14.6L12 21.4L4.6 14.6L7.8 11.4L6.2 3.8Z"
            fill={palette.primary}
            fillOpacity="0.26"
            stroke={palette.primary}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d="M12 8.2V16.8M9 12.2H15"
            stroke={palette.secondary}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}

      {colorId === 'glacier' && (
        <>
          {/* Glacier Sovereign Frost Totem */}
          <path
            d="M12 2.2V21.8M3.5 7.1L20.5 16.9M20.5 7.1L3.5 16.9"
            stroke={palette.primary}
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <polygon
            points="12,6.2 17,9.1 17,14.9 12,17.8 7,14.9 7,9.1"
            fill={palette.primary}
            fillOpacity="0.3"
            stroke={palette.secondary}
            strokeWidth="1.35"
          />
          <circle cx="12" cy="12" r="1.8" fill={palette.secondary} />
        </>
      )}
    </svg>
  );
}

/**
 * Tribal-tech hybrid vector icon for cycling Tribe Colors.
 */
export function TribalColorsIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" opacity="0.7" />
      <path d="M12 4.5L18.4 15.5H5.6L12 4.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="6.2" r="2.1" fill="#38bdf8" />
      <circle cx="7.4" cy="14.6" r="2.1" fill="#facc15" />
      <circle cx="16.6" cy="14.6" r="2.1" fill="#f87171" />
    </svg>
  );
}

/**
 * Tribal-tech hybrid vector icon for rotating Spawn Areas (Reincarnation Compass Reticle).
 */
export function TribalSpawnsIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <polygon
        points="12,2.5 21.5,12 12,21.5 2.5,12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M12 2.5V6.8M12 17.2V21.5M2.5 12H6.8M17.2 12H21.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
    </svg>
  );
}

/**
 * Tribal-tech hybrid vector icon for Alliance / FFA presets (Crossed Spears & Shield).
 */
export function TribalAllianceIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path
        d="M4.5 4.5L19.5 19.5M19.5 4.5L4.5 19.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M4.5 4.5L8.2 5.2L5.2 8.2L4.5 4.5Z" fill="currentColor" />
      <path d="M19.5 4.5L15.8 5.2L18.8 8.2L19.5 4.5Z" fill="currentColor" />
      <path
        d="M12 6.8L16.5 9V13.4C16.5 16.1 14.5 18.2 12 19.2C9.5 18.2 7.5 16.1 7.5 13.4V9L12 6.8Z"
        fill="#0f172a"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12.5" r="1.5" fill="currentColor" />
    </svg>
  );
}

/**
 * Tribal-tech hybrid vector icon for Launch Single Player (Monolith Portal + Sun Crest).
 */
export function TribalLaunchSinglePlayerIcon({
  className = 'h-3.5 w-3.5',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path
        d="M5 19.5V10.5C5 6.6 8.1 3.5 12 3.5C15.9 3.5 19 6.6 19 10.5V19.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <path d="M3 19.5H21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <polygon points="10.2,8.8 15.8,12.2 10.2,15.6" fill="currentColor" />
      <path d="M12 1.4V3.5M6.2 3.6L7.4 5M17.8 3.6L16.6 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Tribal-tech orbital world icon for Reincarnated The Ending portal.
 */
export function TribalWorldIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.5" />
      <ellipse cx="12" cy="12" rx="3.8" ry="8.2" stroke="currentColor" strokeWidth="1.35" />
      <path d="M4.2 12H19.8" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

/**
 * Custom golden Shaman mask & staff avatar icon for DEV / Creator nameplates.
 */
export function DevShamanMaskIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      style={{ filter: 'drop-shadow(0 0 6px rgba(245, 158, 11, 0.45))' }}
    >
      <defs>
        <linearGradient id="devGoldGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="devStaffGrad" x1="28" y1="6" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
      </defs>

      {/* Radiant Tribal Halo Ring */}
      <circle cx="18" cy="20" r="14.5" stroke="url(#devGoldGrad)" strokeWidth="1.1" strokeDasharray="3 2.5" opacity="0.55" />

      {/* Feathered / Horned Shaman Headdress */}
      <path
        d="M9.5 14L6.5 6.8L13.4 10.6L18 4.2L22.6 10.6L29.5 6.8L26.5 14"
        fill="url(#devGoldGrad)"
        fillOpacity="0.28"
        stroke="url(#devGoldGrad)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Sculpted Golden Shaman Mask */}
      <path
        d="M10.2 14.2H25.8L24.5 24.4C24.1 28 21.4 31.2 18 32.6C14.6 31.2 11.9 28 11.5 24.4L10.2 14.2Z"
        fill="#1e1509"
        stroke="url(#devGoldGrad)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />

      {/* Forehead Sun Rune */}
      <polygon points="18,15.5 19.6,17.8 18,19.4 16.4,17.8" fill="#fef08a" />

      {/* Glowing Spirit Eyes */}
      <path d="M13.2 21.2L16.4 22.1L13.5 23.2Z" fill="#34d399" />
      <path d="M22.8 21.2L19.6 22.1L22.5 23.2Z" fill="#34d399" />

      {/* Ritual Mask Cheek & Jaw Markings */}
      <path
        d="M14.8 26.6H21.2M16.2 28.8H19.8"
        stroke="#fbbf24"
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      {/* Shaman Staff on Right Flank */}
      <path
        d="M32.4 10.5L29.6 35.5"
        stroke="url(#devStaffGrad)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="32.7" cy="9.2" r="3.1" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
      <circle cx="32.7" cy="9.2" r="1.4" fill="#34d399" />
    </svg>
  );
}
