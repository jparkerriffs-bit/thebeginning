import { TribalWorldIcon } from './TribalTechIcons';

/**
 * Custom miniature tribal thatched Hut icon used for the MatchMaker Options button.
 */
export function TribalHutIcon({
  className = 'h-4 w-4',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Roof peak spire */}
      <path
        d="M12 2.2L13.3 4.6H10.7L12 2.2Z"
        fill="#f6c959"
      />
      {/* Conical thatched roof */}
      <path
        d="M12 4.2L3.2 12.2H20.8L12 4.2Z"
        fill="#d9a853"
        stroke="#ffe59b"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Subtle thatch ribs */}
      <path
        d="M12 4.6L8.2 12M12 4.6L15.8 12"
        stroke="#8a5c1d"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      {/* Circular timber/clay hut body */}
      <path
        d="M5.4 12.2H18.6V19.6C18.6 20.2 18.1 20.6 17.5 20.6H6.5C5.9 20.6 5.4 20.2 5.4 19.6V12.2Z"
        fill="#6e4b2a"
        stroke="#c99b56"
        strokeWidth="1.15"
      />
      {/* Arched wooden doorway */}
      <path
        d="M10.1 20.6V15.9C10.1 14.8 10.95 14 12 14C13.05 14 13.9 14.8 13.9 15.9V20.6H10.1Z"
        fill="#1a120a"
        stroke="#f6c959"
        strokeWidth="0.9"
      />
      {/* Palisade base line */}
      <path
        d="M3.5 20.8H20.5"
        stroke="#d6ae55"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface MatchMakerLauncherDockProps {
  variant: 'hut-bar' | 'compact-bar';
  busyAction?: boolean;
  pendingInboxCount?: number;
  onOpenCommunitySite: () => void;
  onOpenInbox?: () => void;
  onOpenOptions: () => void;
}

/**
 * Right-aligned MatchMaker launcher panel housing Reincarnated The Ending portal
 * and the Tribal Hut icon button for Options.
 */
export function MatchMakerLauncherDock({
  variant,
  busyAction = false,
  pendingInboxCount = 0,
  onOpenCommunitySite,
  onOpenInbox,
  onOpenOptions,
}: MatchMakerLauncherDockProps) {
  if (variant === 'compact-bar') {
    return (
      <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/70 px-4 py-2 shadow-xl backdrop-blur-md">
        <span className="text-xs text-slate-300 truncate">
          Click any empty Hut to host Pressured Point, Hut 7 for Singleplayer, or Hut 8 for Shamans Rift MOBA.
        </span>

        <div className="flex items-center gap-2 shrink-0">

          <button
            type="button"
            onClick={
              pendingInboxCount > 0 && onOpenInbox
                ? onOpenInbox
                : onOpenCommunitySite
            }
            disabled={busyAction}
            title={
              pendingInboxCount > 0
                ? `${pendingInboxCount} map submission${pendingInboxCount === 1 ? '' : 's'} waiting in Staff Inbox — click to review`
                : 'Open Populous: The Gods Are Watching — Welcome, Matchmaker, Forum, Training Education & Clans'
            }
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-slate-800/75 px-3 text-xs font-semibold text-sky-200 transition-all hover:border-sky-400/65 hover:bg-slate-800 hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <TribalWorldIcon className="h-3.5 w-3.5 text-sky-400" />
            <span>The Gods Are Watching</span>
            {pendingInboxCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-extrabold text-slate-950 tabular-nums">
                {pendingInboxCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            title="Options"
            aria-label="Options"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/35 bg-slate-800/75 transition-all hover:border-amber-400/70 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <TribalHutIcon className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ml-auto flex w-[192px] shrink-0 flex-col justify-between gap-1.5 rounded-xl border border-white/10 bg-slate-950/45 p-2.5">
      <div className="flex items-center justify-between gap-1.5">
        <span className="font-display text-[11px] font-bold tracking-wide text-slate-200">
          Game Launcher
        </span>
        <button
          type="button"
          onClick={onOpenOptions}
          title="Options"
          aria-label="Options"
          className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-amber-400/35 bg-slate-800/75 transition-all hover:border-amber-400/70 hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <TribalHutIcon className="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={
          pendingInboxCount > 0 && onOpenInbox
            ? onOpenInbox
            : onOpenCommunitySite
        }
        disabled={busyAction}
        title={
          pendingInboxCount > 0
            ? `${pendingInboxCount} map submission${pendingInboxCount === 1 ? '' : 's'} waiting in Staff Inbox — click to review`
            : 'Open Populous: The Gods Are Watching — Welcome, Matchmaker, Forum, Training Education & Clans'
        }
        className="inline-flex h-7 w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-slate-800/70 px-2 text-[11px] font-semibold text-sky-200 transition-all hover:border-sky-400/65 hover:bg-slate-800 hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
      >
        <TribalWorldIcon className="h-3.5 w-3.5 text-sky-400" />
        <span className="truncate">The Gods Are Watching</span>
        {pendingInboxCount > 0 && (
          <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9.5px] font-extrabold text-slate-950 tabular-nums">
            {pendingInboxCount}
          </span>
        )}
      </button>
    </div>
  );
}
