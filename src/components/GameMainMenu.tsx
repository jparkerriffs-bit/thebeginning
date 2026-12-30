import { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Film,
  FolderOpen,
  Globe,
  Grid3X3,
  LogOut,
  MousePointerClick,
  Music,
  RotateCcw,
  Settings,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ResolutionSelector } from './ResolutionSelector';
import {
  pauseMenuMusic,
  resumeMenuMusic,
} from '../utils/menuMusic';

interface GameMainMenuProps {
  soundEnabled: boolean;
  musicEnabled: boolean;
  edgeScrollEnabled: boolean;
  gridVisible: boolean;
  customFirstLevelName: string | null;
  loadError: string | null;
  onOpenCampaign: () => void;
  onOpenMatchMaker: () => void;
  onOpenCommunitySite: () => void;
  onOpenTutorial: () => void;
  onReplayIntro: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleEdgeScroll: () => void;
  onToggleGrid: () => void;
  onLoadCustomDat: (file: File) => void;
  onRestoreDefaultFirstLevel: () => void;
  onDismissError: () => void;
}

const MAIN_MENU_BG_VIDEO =
  '/assets/aistudio/seamless-looping-background-for-main-menu_d6a8424c.mp4';

export function GameMainMenu({
  soundEnabled,
  musicEnabled,
  edgeScrollEnabled,
  gridVisible,
  customFirstLevelName,
  loadError,
  onOpenCampaign,
  onOpenMatchMaker,
  onOpenCommunitySite,
  onOpenTutorial,
  onReplayIntro,
  onToggleSound,
  onToggleMusic,
  onToggleEdgeScroll,
  onToggleGrid,
  onLoadCustomDat,
  onRestoreDefaultFirstLevel,
  onDismissError,
}: GameMainMenuProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [exited, setExited] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [logoFallback, setLogoFallback] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExitGame = () => {
    pauseMenuMusic();
    try {
      window.close();
    } catch {
      // Browsers block window.close() on user-opened tabs; show graceful exit screen.
    }
    setExited(true);
  };

  const menuItems = [
    {
      id: 'campaign',
      label: 'Campaign',
      sublabel: '25-world progression and saved realms',
      icon: Globe,
      primary: true,
      action: onOpenCampaign,
    },
    {
      id: 'multiplayer',
      label: 'Multiplayer',
      sublabel: 'Sign in and enter the 3D Matchmaker',
      icon: Users,
      primary: false,
      action: onOpenMatchMaker,
    },
    {
      id: 'options',
      label: 'Options',
      sublabel: 'Resolution quality, audio, controls, and custom maps',
      icon: Settings,
      primary: false,
      action: () => setOptionsOpen(true),
    },
    {
      id: 'exit',
      label: 'Exit',
      sublabel: 'Leave Populous: The Gods Are Watching',
      icon: LogOut,
      primary: false,
      action: handleExitGame,
    },
  ] as const;

  // Ambient main menu theme music is owned by the App-level menuMusic
  // singleton so it keeps playing across Main Menu -> Campaign transitions.

  // Keyboard navigation for the main menu and Escape to close Options.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (exited) return;
      if (optionsOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setOptionsOpen(false);
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % menuItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
      } else if (e.key === 'Enter') {
        const activeEl = document.activeElement;
        if (activeEl && activeEl.tagName === 'BUTTON') return;
        e.preventDefault();
        menuItems[focusedIndex]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exited, focusedIndex, menuItems, optionsOpen]);

  if (exited) {
    return (
      <main className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#060910] px-6 text-center text-[#f3efe6]">
        <div className="max-w-md space-y-5 rounded-xl border border-[#d6ae55]/30 bg-[#0b121e]/95 p-8 shadow-2xl">
          <h1 className="font-display text-2xl font-extrabold tracking-[0.08em] text-[#f7e7bc]">
            POPULOUS
          </h1>
          <p className="text-sm text-[#a6b5c7]">
            Session ended. You can close this browser tab or return to the game at any time.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setExited(false);
                resumeMenuMusic();
              }}
              className="min-h-[42px] cursor-pointer rounded-lg bg-[#f6c959] px-5 py-2 text-xs font-bold tracking-wide text-[#0c1018] transition-colors hover:bg-[#fde08d]"
            >
              Return to Main Menu
            </button>
            <button
              type="button"
              onClick={onReplayIntro}
              className="min-h-[42px] cursor-pointer rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#e2e8f0] transition-colors hover:border-[#f6c959]/60 hover:text-white"
            >
              Replay Intro
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex h-screen w-screen flex-col justify-between overflow-hidden bg-[#060910] text-[#f3efe6]">
      {/* Full-bleed seamless looping dark-mythic video backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <video
          src={MAIN_MENU_BG_VIDEO}
          poster="/assets/reincarnated-bg.jpg"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="h-full w-full object-cover object-[72%_center]"
        />
        {/* Left-weighted contrast scrim keeping right-side Shaman animation unobstructed */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#060910]/94 via-[#060910]/68 to-[#060910]/12" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060910]/88 via-transparent to-[#060910]/40" />
      </div>

      {/* Main Content Area: Left-aligned sculpted title & command list */}
      <div className="relative z-10 flex flex-1 items-center px-6 py-8 sm:px-12 lg:px-20">
        <div className="w-full max-w-[460px]">
          {/* Title Lockup */}
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#d6ae55]/55 bg-[#120f0a] shadow-[0_0_24px_rgba(246,201,89,0.18)]">
              <img
                src={logoFallback ? '/assets/app-icon.png' : '/assets/aistudio/image_b817c343.png'}
                alt="Populous: The Gods Are Watching emblem"
                onError={() => setLogoFallback(true)}
                className="h-full w-full object-contain bg-black"
              />
            </div>
            <div className="min-w-0">
              <h1
                className="font-display text-[clamp(2.35rem,4.2vw,3.65rem)] font-extrabold leading-none tracking-[0.08em] text-[#f7e7bc]"
                style={{ textWrap: 'balance' }}
              >
                POPULOUS
              </h1>
              <p className="mt-1.5 font-display text-xs font-semibold tracking-[0.24em] text-[#d9b25b] sm:text-sm">
                THE GODS ARE WATCHING
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="my-6 h-px w-56 bg-gradient-to-r from-[#f6c959]/75 via-[#f6c959]/25 to-transparent"
          />

          {loadError && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-400/40 bg-red-950/75 px-4 py-2.5 text-xs text-red-100">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={onDismissError}
                className="shrink-0 cursor-pointer text-red-200 hover:text-white"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Vertical Menu Rail: Campaign, Multiplayer, Options, Exit */}
          <nav aria-label="Main Menu" className="flex flex-col gap-3">
            {menuItems.map((item, idx) => {
              const Icon = item.icon;
              const isFocused = focusedIndex === idx;
              if (item.primary) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setFocusedIndex(idx)}
                    onFocus={() => setFocusedIndex(idx)}
                    onClick={item.action}
                    className={`group flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-4 rounded-lg border px-5 py-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c959] ${
                      isFocused
                        ? 'translate-x-1 border-[#fde69a] bg-gradient-to-r from-[#f3cb60] via-[#deb042] to-[#be8b24] text-[#0c1018] shadow-[0_8px_28px_rgba(246,201,89,0.28)]'
                        : 'border-[#f6c959]/80 bg-gradient-to-r from-[#e5bc52] to-[#b98722] text-[#0c1018]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate font-display text-base font-extrabold tracking-[0.04em]">
                          {item.label}
                        </span>
                        <span className="block truncate text-xs font-medium text-[#221a09]/85">
                          {item.sublabel}
                        </span>
                      </span>
                    </span>
                    <ChevronRight
                      className="h-5 w-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setFocusedIndex(idx)}
                  onFocus={() => setFocusedIndex(idx)}
                  onClick={item.action}
                  className={`group flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-4 rounded-lg border px-5 py-2.5 text-left backdrop-blur-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c959] ${
                    isFocused
                      ? 'translate-x-1 border-[#f6c959]/65 bg-[#121a29]/90 text-white'
                      : 'border-white/10 bg-[#0b111c]/72 text-[#e6e1d5] hover:border-[#f6c959]/45 hover:bg-[#101826]/85'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isFocused ? 'text-[#f6c959]' : 'text-[#9aa9bc]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-display text-sm font-bold tracking-[0.04em]">
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-[#9aa9bc]">
                        {item.sublabel}
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-all duration-150 ${
                      isFocused
                        ? 'translate-x-0.5 text-[#f6c959]'
                        : 'text-[#6c7c90] group-hover:translate-x-0.5 group-hover:text-[#f6c959]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Quiet Bottom Action Bar — clean unboxed text controls */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-[#060910]/65 px-6 py-3.5 text-xs text-[#b7c2d0] backdrop-blur-sm sm:px-12 lg:px-20">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onReplayIntro}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium text-[#d8cfb9] transition-colors hover:text-[#f6c959]"
          >
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Replay Intro</span>
          </button>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenCommunitySite}
            className="cursor-pointer whitespace-nowrap font-medium text-[#b7c2d0] transition-colors hover:text-white"
          >
            Community &amp; Forum
          </button>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenTutorial}
            className="cursor-pointer whitespace-nowrap font-medium text-[#b7c2d0] transition-colors hover:text-white"
          >
            Training Education
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleMusic}
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium text-[#d8cfb9] transition-colors hover:text-[#f6c959]"
          aria-label={musicEnabled ? 'Mute menu music' : 'Unmute menu music'}
        >
          {musicEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-[#f6c959]" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[#8a99ad]" aria-hidden="true" />
          )}
          <span>{musicEnabled ? 'Music On' : 'Music Off'}</span>
        </button>
      </footer>

      {/* Options Modal */}
      {optionsOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setOptionsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="main-menu-options-title"
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#d6ae55]/35 bg-[#0b121e] p-6 text-[#edf2f7] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="main-menu-options-title"
                  className="font-display text-lg font-bold tracking-wide text-[#f6e3b4]"
                >
                  Game Options
                </h2>
                <p className="mt-0.5 text-xs text-[#95a6ba]">
                  Adjust graphics quality, audio, camera controls, or load a custom map.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#b5c3d4] transition-colors hover:border-white/25 hover:text-white"
                aria-label="Close options"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {/* High / Middle / Low Resolution Quality */}
              <ResolutionSelector />

              {/* Audio & Gameplay Toggles */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111c2c] px-4 py-2.5 text-sm font-medium text-[#eef4fa] transition-colors hover:border-[#f6c959]/45"
                >
                  <span className="flex items-center gap-2.5">
                    {soundEnabled ? (
                      <Volume2 className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#7c8ea4]" aria-hidden="true" />
                    )}
                    <span>Sound Effects</span>
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      soundEnabled ? 'text-[#f6c959]' : 'text-[#7c8ea4]'
                    }`}
                  >
                    {soundEnabled ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMusic}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111c2c] px-4 py-2.5 text-sm font-medium text-[#eef4fa] transition-colors hover:border-[#f6c959]/45"
                >
                  <span className="flex items-center gap-2.5">
                    <Music
                      className={`h-4 w-4 ${musicEnabled ? 'text-[#f6c959]' : 'text-[#7c8ea4]'}`}
                      aria-hidden="true"
                    />
                    <span>Music</span>
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      musicEnabled ? 'text-[#f6c959]' : 'text-[#7c8ea4]'
                    }`}
                  >
                    {musicEnabled ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleEdgeScroll}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111c2c] px-4 py-2.5 text-sm font-medium text-[#eef4fa] transition-colors hover:border-[#f6c959]/45"
                >
                  <span className="flex items-center gap-2.5">
                    <MousePointerClick
                      className={`h-4 w-4 ${edgeScrollEnabled ? 'text-[#f6c959]' : 'text-[#7c8ea4]'}`}
                      aria-hidden="true"
                    />
                    <span>Edge Scroll</span>
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      edgeScrollEnabled ? 'text-[#f6c959]' : 'text-[#7c8ea4]'
                    }`}
                  >
                    {edgeScrollEnabled ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleGrid}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111c2c] px-4 py-2.5 text-sm font-medium text-[#eef4fa] transition-colors hover:border-[#f6c959]/45"
                >
                  <span className="flex items-center gap-2.5">
                    <Grid3X3
                      className={`h-4 w-4 ${gridVisible ? 'text-[#f6c959]' : 'text-[#7c8ea4]'}`}
                      aria-hidden="true"
                    />
                    <span>Tactical Grid</span>
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      gridVisible ? 'text-[#f6c959]' : 'text-[#7c8ea4]'
                    }`}
                  >
                    {gridVisible ? 'On' : 'Off'}
                  </span>
                </button>
              </div>

              {/* Custom Map Loader */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111c2c] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#eef4fa]">Custom Skirmish Map</p>
                  <p className="truncate text-xs text-[#95a6ba]">
                    {customFirstLevelName
                      ? `Loaded: ${customFirstLevelName}`
                      : 'Load a .dat or .json Populous level file'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".dat,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setOptionsOpen(false);
                        onLoadCustomDat(file);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-[#f6c959]/55 bg-[#f6c959]/15 px-3 py-1.5 text-xs font-semibold text-[#ffe8ad] transition-colors hover:bg-[#f6c959]/25"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load File</span>
                  </button>
                  {customFirstLevelName && (
                    <button
                      type="button"
                      onClick={onRestoreDefaultFirstLevel}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#c5d1e0] transition-colors hover:border-white/30 hover:text-white"
                      title="Restore default skirmish map"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                className="min-h-[40px] cursor-pointer rounded-lg bg-[#f6c959] px-5 py-2 text-xs font-bold tracking-wide text-[#0c1018] transition-colors hover:bg-[#fde08d]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
