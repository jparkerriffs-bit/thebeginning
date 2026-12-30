import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Coins,
  Crown,
  Download,
  Flame,
  Globe,
  Map,
  Shield,
  Swords,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import { SPELL_DEFINITIONS, SpellId } from '../game/constants';
import {
  GENERAL_ROSTER,
  GeneralAnimState,
  GeneralSpriteVariant,
} from '../game/generalSprites';
import { AnimatedBoxSprite, BoxSpriteKind } from './AnimatedBoxSprite';
import { GeneralPortraitSprite } from './GeneralPortraitSprite';
import HERO_IMG from '../assets/images/welcome_hero_planet_1798032677881.jpg';
import ARMAGEDDON_IMG from '../assets/images/upgrade_armageddon_boss_1798032679517.jpg';

const CLASSIC_SCREENSHOTS: ReadonlyArray<{
  id: string;
  label: string;
  src: string;
  alt: string;
  caption: string;
}> = [
  {
    id: 'battle',
    label: 'Battle',
    src: '/assets/aistudio/image_763130c9.png',
    alt: 'Actual 1998 gameplay screenshot of Populous: The Beginning showing the classic yellow UI panel, 199 population counter, wooden huts, and Firewarriors',
    caption: 'Classic 1998 UI · 199 pop blue village & Firewarriors',
  },
  {
    id: 'village',
    label: 'Village',
    src: '/assets/aistudio/image_ca696a32.png',
    alt: 'Actual 1998 gameplay screenshot of Populous: The Beginning showing daytime tribal huts, Guard Towers, fences, and Braves',
    caption: 'Daytime huts, fences & classic Shaman panel',
  },
  {
    id: 'lava',
    label: 'Lava',
    src: '/assets/aistudio/image_d5719e79.png',
    alt: 'Actual 1998 gameplay screenshot of Populous: The Beginning showing molten volcanic lava splitting enemy villages',
    caption: 'Classic volcanic terrain & molten lava',
  },
];

const MODERN_SCREENSHOTS: ReadonlyArray<{
  id: string;
  label: string;
  src: string;
  alt: string;
  caption: string;
}> = [
  {
    id: 'village',
    label: 'Ultra HD World',
    src: '/assets/aistudio/image_33b8f4bd.png',
    alt: 'Populous: The Gods Are Watching spherical island village with glowing Reincarnation circle, wooden huts, pine forests, and ocean swells',
    caption: 'Built-in tessellated planet, ocean swells & normal-mapped huts',
  },
  {
    id: 'gameplay',
    label: 'Live Gameplay',
    src: '/assets/aistudio/image_ad47be62.png',
    alt: 'Actual gameplay screenshot of Populous: The Gods Are Watching showing the curved 3D planet, rain, dark modern HUD panel, Shaman, and Reincarnation circle',
    caption: 'Live 3D curved planet · modern dark HUD & weather',
  },
  {
    id: 'matchmaker',
    label: 'Matchmaker',
    src: '/assets/aistudio/image_e83a5dbb.png',
    alt: 'Actual screenshot of the Populous: The Gods Are Watching 3D Matchmaker village lobby with eight player huts and live chat',
    caption: 'Built-in 3D village hub with 8 lobby huts',
  },
];

const SPELL_ICON_BY_ID: Record<SpellId, string> = {
  convert: '/spellpanel/convert.png',
  blast: '/spellpanel/blast.png',
  ghost_army: '/spellpanel/ghostarmy.png',
  swarm: '/spellpanel/swarm.png',
  landbridge: '/spellpanel/landbridge.png',
  lightning: '/spellpanel/lightning.png',
  tornado: '/spellpanel/tornado.png',
  flatten: '/spellpanel/flatten.png',
  earthquake: '/spellpanel/earthquake.png',
  erode: '/spellpanel/erode.png',
  firestorm: '/spellpanel/firestorm.png',
  volcano: '/spellpanel/volcano.png',
};

type FeatureSpriteVisual =
  | {
      kind: 'shaman';
      variant: GeneralSpriteVariant;
      animState: GeneralAnimState;
      fallbackUrl: string;
    }
  | {
      kind: 'unit';
      unit: BoxSpriteKind;
    };

const SHAMAN_SHOWCASE_ORDER: readonly GeneralSpriteVariant[] = [
  'green_wizard', // Loki
  'thor', // Thor
  'black_wizard',
  'red',
  'sunlight_wizard',
  'solar_warlord',
  'jade_oracle',
  'iron_dreadlord',
  'glacier_sovereign',
  'arcane_sage',
  'azure_general',
  'void_sovereign',
];

const FEATURED_SHAMANS = SHAMAN_SHOWCASE_ORDER.map((variant) =>
  GENERAL_ROSTER.find((entry) => entry.variant === variant),
).filter((entry): entry is (typeof GENERAL_ROSTER)[number] => Boolean(entry));

const BRAVE_SPRITE_UPDATES: ReadonlyArray<{
  kind: BoxSpriteKind;
  name: string;
  detail: string;
  accentStyle: string;
}> = [
  {
    kind: 'brave',
    name: 'Water Shaman Brave',
    detail: 'HD2X classic azure warrior',
    accentStyle: 'from-sky-500/20 to-blue-500/5 border-sky-400/25',
  },
  {
    kind: 'brave_yellow',
    name: 'Sunlight Brave',
    detail: 'HD2X golden horned helm',
    accentStyle: 'from-amber-500/20 to-yellow-500/5 border-amber-400/25',
  },
  {
    kind: 'brave_loki',
    name: 'Loki Brave',
    detail: 'HD2X emerald horned armor',
    accentStyle: 'from-emerald-500/20 to-green-500/5 border-emerald-400/25',
  },
  {
    kind: 'brave_frost',
    name: 'Frost Vanguard',
    detail: 'Ice-forged Jotunn helm',
    accentStyle: 'from-cyan-400/20 to-sky-500/5 border-cyan-300/25',
  },
  {
    kind: 'brave_templar',
    name: 'Void Templar',
    detail: 'Obsidian & violet plate',
    accentStyle: 'from-violet-500/20 to-purple-500/5 border-violet-400/25',
  },
  {
    kind: 'wildman',
    name: 'Neutral Wildman',
    detail: 'Classic island recruit',
    accentStyle: 'from-stone-400/20 to-amber-900/10 border-white/15',
  },
];

const BOX_FEATURES: ReadonlyArray<{
  iconImg: string;
  accentClass: string;
  sprite: FeatureSpriteVisual;
  title: string;
  body: string;
}> = [
  {
    iconImg: '/spellpanel/world.png',
    accentClass: 'from-sky-500/20 to-cyan-500/5 border-sky-400/25',
    sprite: {
      kind: 'shaman',
      variant: 'glacier_sovereign',
      animState: 'walk',
      fallbackUrl: '/assets/aistudio/gen_jotunn_hd2x_portrait.png',
    },
    title: 'A Spherical Planet Reforged',
    body: 'Real-time tribe warfare wraps around a live 3D globe with weather, coastal fog, and instant World View scouting via Enter.',
  },
  {
    iconImg: '/spellpanel/people/knight.png',
    accentClass: 'from-cyan-500/20 to-sky-500/5 border-cyan-400/25',
    sprite: { kind: 'unit', unit: 'brave_frost' },
    title: 'Live 3D Matchmaker Village',
    body: 'Every thatched hut in the snowy village hub is a lobby for up to 8 players — no downloads, no IP setup, no port forwarding.',
  },
  {
    iconImg: '/spellpanel/ShamanTeamsSelect.png',
    accentClass: 'from-emerald-500/20 to-green-500/5 border-emerald-400/25',
    sprite: {
      kind: 'shaman',
      variant: 'green_wizard',
      animState: 'walk',
      fallbackUrl: '/assets/aistudio/gen_loki_hd2x_portrait.png',
    },
    title: 'Twelve Legendary Shamans',
    body: 'Command 12 HD2X Shamans including Loki, Thor, Jotunn, Solar Warlord, Iron Dreadlord, Arcane Sage, Azure Shaman, and Void Sovereign.',
  },
  {
    iconImg: '/spellpanel/lightning.png',
    accentClass: 'from-red-500/20 to-amber-500/5 border-red-400/25',
    sprite: {
      kind: 'shaman',
      variant: 'thor',
      animState: 'walk',
      fallbackUrl: '/assets/aistudio/gen_thor_hd2x_portrait.png',
    },
    title: 'The Full 12-Spell Classic Book',
    body: 'Every spell from Convert to Volcano with authentic incantations, Guard Tower range bonuses, and a rebindable hotkey editor.',
  },
  {
    iconImg: '/spellpanel/people/warrior.png',
    accentClass: 'from-amber-500/20 to-yellow-500/5 border-amber-400/25',
    sprite: { kind: 'unit', unit: 'brave_yellow' },
    title: 'Authentic Populous Economy',
    body: 'Hit the 199 population cap for peak mana, upgrade Lv.3 huts for 1.35× resting Brave mana, and queue up to 6 gather orders.',
  },
  {
    iconImg: '/spellpanel/people/firewarrior.png',
    accentClass: 'from-violet-500/20 to-purple-500/5 border-violet-400/25',
    sprite: { kind: 'unit', unit: 'brave_templar' },
    title: 'Tribes, Alliances & Clans',
    body: 'Eight tribe colors, four alliance groups, free-for-all skirmishes, and registered clans wearing [TAG] emblems in every hut.',
  },
  {
    iconImg: '/spellpanel/firestorm.png',
    accentClass: 'from-orange-500/20 to-amber-500/5 border-orange-400/25',
    sprite: {
      kind: 'shaman',
      variant: 'solar_warlord',
      animState: 'walk',
      fallbackUrl: '/assets/aistudio/gen_solar_warlord_hd2x_portrait.png',
    },
    title: 'Spell Parry & Counter-Sculpt',
    body: 'Time a parry against incoming blasts and bolts, or collapse narrow causeways beneath raiding squads with Flatten and Erode.',
  },
  {
    iconImg: '/spellpanel/convert.png',
    accentClass: 'from-emerald-500/20 to-teal-500/5 border-emerald-400/25',
    sprite: { kind: 'unit', unit: 'brave_loki' },
    title: 'Singleplayer Campaign Vault',
    body: 'Battle Standard, Hard, or Master AI with a fair 3-minute peace opening and full expansion across custom saved worlds.',
  },
  {
    iconImg: '/spellpanel/tornado.png',
    accentClass: 'from-indigo-500/20 to-sky-500/5 border-indigo-400/25',
    sprite: {
      kind: 'shaman',
      variant: 'void_sovereign',
      animState: 'walk',
      fallbackUrl: '/assets/aistudio/gen_void_sovereign_hd2x_portrait.png',
    },
    title: 'Built-In 3D Level Editor',
    body: 'Sculpt custom islands, place tribes and trees, import or export classic .dat files, and submit maps for live Matchmaker play.',
  },
];

const COMPARISON_ROWS: ReadonlyArray<{
  pillar: string;
  classic: string;
  reincarnated: string;
}> = [
  {
    pillar: 'Setup & Access',
    classic: '1998 desktop install, CD patches, external MatchMaker tools & port forwarding.',
    reincarnated: 'Instant play in any modern browser with built-in cloud accounts and live 3D village lobbies.',
  },
  {
    pillar: 'Economy & Huts',
    classic: '199 pop cap, 30,000 starting mana, Lv.1–3 huts (1.00× / 1.15× / 1.35× resting mana).',
    reincarnated: '1:1 math preserved, plus right-click occupant sprite bars, unlimited training queues & 6-step wood queues.',
  },
  {
    pillar: 'Spells & Hotkeys',
    classic: '12 classic Shaman spells with original incantations and canonical mana costs.',
    reincarnated: 'Exact same 12 spells & ranges, upgraded with a custom hotkey editor and active Spell Parry timing.',
  },
  {
    pillar: 'Terraforming & Cover',
    classic: 'Landbridge, Flatten, Erode, Earthquake, Volcano, drowning & Guard Tower +4 range.',
    reincarnated: 'All 1:1 physics kept, plus Counter-Sculpt bridge collapses, lava cooling, and instant World View.',
  },
  {
    pillar: 'Game Modes',
    classic: 'Standard campaign worlds and classic skirmish matches.',
    reincarnated: 'Adds Hut 6 Daily Armageddon (1–8P Elder Shaman boss) & Hut 8 Shaman’s Rift MOBA with Elder Dragon.',
  },
  {
    pillar: 'Visuals & Community',
    classic: 'Low-poly 1998 software visuals and separate third-party map sites.',
    reincarnated: 'Curved 3D planet, HD2X animated Shamans, snow-covered festive village, spectator mode, Clans & map sharing.',
  },
];

const SELLING_POINTS: ReadonlyArray<{
  metric: string;
  title: string;
  detail: string;
}> = [
  {
    metric: '0 sec',
    title: 'Zero Install Required',
    detail: 'Launch full 3D multiplayer or singleplayer directly from your browser tab.',
  },
  {
    metric: '1:1',
    title: 'Faithful Classic Rules',
    detail: 'Original 199 pop cap, 12 spell incantations, mana rates, and Guard Tower bonuses.',
  },
  {
    metric: '8 Players',
    title: 'Live 3D Village Lobbies',
    detail: 'Every hut hosts real alliances, free-for-all, spectators, and custom maps.',
  },
  {
    metric: '10:00',
    title: 'Daily Boss Speedrun',
    detail: 'New seeded Hut 6 Armageddon challenge every day with a global leaderboard.',
  },
];

const NEW_UPDATES: ReadonlyArray<{
  title: string;
  summary: string;
  icon: typeof Flame;
}> = [
  {
    icon: Flame,
    title: 'Hut 6: Daily Armageddon Challenge',
    summary:
      'Team up with 1 to 8 players on a daily-seeded archipelago to topple the Elder Temple before the 10-minute clock expires. Ranked daily clear times track parries and counter-sculpts.',
  },
  {
    icon: Swords,
    title: 'Hut 8: Shaman’s Rift MOBA Mode',
    summary:
      'Step into an experimental lane-pushing arena featuring towers, rival waves, and an articulated 3D Elder Dragon boss right inside the Matchmaker village.',
  },
  {
    icon: Shield,
    title: 'Spell Parry & Counter-Sculpting',
    summary:
      'Master defensive timing by parrying incoming hostile spells, and collapse enemy Landbridges underneath invading squads with precision Flatten or Erode plays.',
  },
  {
    icon: Globe,
    title: 'Winter Matchmaker & Header Navigation',
    summary:
      'The persistent Matchmaker village now features drifting mist, snow-covered terrain, and twinkling festive lights on every pine tree — accessible straight from the top bar.',
  },
];

interface WelcomeShowcaseProps {
  onEnterMatchmaker: () => void;
  onOpenTutorial: () => void;
  onOpenCampaign?: () => void;
  onOpenClans: () => void;
  primaryCtaLabel?: string;
  closingCtaLabel?: string;
  isDesktopMode?: boolean;
}

function LazyReveal({
  children,
  minHeight = 320,
}: {
  children: ReactNode;
  minHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} style={visible ? undefined : { minHeight: `${minHeight}px` }}>
      {visible ? children : null}
    </div>
  );
}

function ShowcaseImage({
  src,
  alt,
  className,
  fallbackTitle,
  lazy = true,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  lazy?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#122036] via-[#0c1626] to-[#1a140b] text-center ${className ?? ''}`}
      >
        <Globe className="h-8 w-8 text-[#f6c959]/70" />
        <span className="font-display text-sm font-semibold text-[#e6edf5]/80">
          {fallbackTitle}
        </span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : 'eager'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function WelcomeShowcase({
  onEnterMatchmaker,
  onOpenTutorial,
  onOpenClans,
  primaryCtaLabel = 'Download Desktop .EXE',
  closingCtaLabel = 'Get the Windows .EXE',
  isDesktopMode = false,
}: WelcomeShowcaseProps) {
  const [hoveredShaman, setHoveredShaman] = useState<GeneralSpriteVariant | null>(null);
  const [bravePreviewAction, setBravePreviewAction] = useState<'walk' | 'attack'>('walk');
  const [classicShotId, setClassicShotId] = useState<string>('battle');
  const [modernShotId, setModernShotId] = useState<string>('village');

  const activeClassicShot =
    CLASSIC_SCREENSHOTS.find((s) => s.id === classicShotId) ?? CLASSIC_SCREENSHOTS[0];
  const activeModernShot =
    MODERN_SCREENSHOTS.find((s) => s.id === modernShotId) ?? MODERN_SCREENSHOTS[0];

  return (
    <div className="space-y-12 pb-8">
      {/* ============ CINEMATIC HERO ============ */}
      <section className="relative overflow-hidden rounded-2xl border border-[#d6ae55]/30 bg-[#09111e] shadow-[0_24px_64px_rgba(0,0,0,0.5)]">
        <div className="relative min-h-[440px] sm:min-h-[500px]">
          <ShowcaseImage
            src={HERO_IMG}
            alt="A tribal shaman overlooking a curved 3D spherical island planet at twilight in Populous: The Gods Are Watching"
            fallbackTitle="Populous: The Gods Are Watching"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070d16] via-[#070d16]/72 to-[#070d16]/35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#070d16]/88 via-[#070d16]/45 to-transparent"
          />

          <div className="relative z-10 flex min-h-[440px] flex-col justify-end p-6 sm:min-h-[500px] sm:p-10 lg:p-12">
            <div className="max-w-2xl space-y-5">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#d6ae55]/60 bg-black shadow-[0_0_28px_rgba(246,115,62,0.28)] sm:h-20 sm:w-20">
                  <img
                    src="/assets/aistudio/image_b817c343.png"
                    alt="Populous: The Gods Are Watching Tribal Sun Emblem"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="text-xs font-medium tracking-wide text-[#d8e1ec]">
                  Spherical 3D God-Game Warfare
                  <span className="mx-2 text-[#8ba0b8]" aria-hidden="true">
                    ·
                  </span>
                  {isDesktopMode ? 'Desktop Ultra HD Client' : 'Standalone Windows Desktop .EXE'}
                </div>
              </div>

              <h2
                className="font-display font-bold tracking-[-0.02em] text-[#f7f9fc]"
                style={{
                  fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)',
                  lineHeight: 1.06,
                  textWrap: 'balance',
                }}
              >
                Populous:{' '}
                <span className="bg-gradient-to-r from-[#f6c959] to-[#ffe8ad] bg-clip-text text-transparent">
                  The Gods Are Watching
                </span>
              </h2>

              <p className="max-w-xl text-sm leading-relaxed text-[#cfd9e5] sm:text-base">
                The classic 1998 god-game warfare you remember — rebuilt on a spherical 3D planet
                with built-in Ultra HD tessellated terrain, living ocean swells and caustics,
                normal-mapped tribal villages, 12 HD2X Shamans, Spell Parries, and an 8-player
                3D Matchmaker.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onEnterMatchmaker}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#f6c959]/70 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-6 py-2.5 text-sm font-bold text-[#10141c] shadow-[0_8px_24px_rgba(246,201,89,0.28)] transition-[filter,transform] hover:brightness-110 active:translate-y-px"
                >
                  {!isDesktopMode && <Download className="h-4 w-4" />}
                  <span>{primaryCtaLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenTutorial}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-white/20 bg-[#0d1726]/80 px-5 py-2.5 text-sm font-semibold text-[#eef4fa] transition-colors hover:border-[#f6c959]/50 hover:bg-[#132238]"
                >
                  <BookOpen className="h-4 w-4 text-[#f6c959]" />
                  <span>Tutorial &amp; Tricks</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[#b7c5d6]">
                <span>12 Classic Spells</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">199 Population Cap</span>
                <span aria-hidden="true">·</span>
                <span>12 HD2X Shamans</span>
                <span aria-hidden="true">·</span>
                <span>8-Player Huts</span>
                <span aria-hidden="true">·</span>
                <span>Built-In Ultra HD Engine</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ KEY SELLING POINTS STRIP ============ */}
      <section aria-label="Key Selling Points" className="border-y border-white/10 py-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SELLING_POINTS.map((point) => (
            <div key={point.title} className="space-y-1.5">
              <div className="font-mono text-2xl font-bold tracking-tight text-[#f6c959] tabular-nums">
                {point.metric}
              </div>
              <h3 className="font-display text-sm font-bold text-[#f2f6fb]">
                {point.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#a1a1aa]">
                {point.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ============ 1998 CLASSIC VS REINCARNATED VISUAL COMPARISON ============ */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-medium tracking-wide text-[#f6c959]">
              Faithful Core · Modern Engine
            </p>
            <h3 className="font-display text-2xl font-bold tracking-[-0.015em] text-[#f7f9fc] sm:text-3xl">
              1:1 Populous: The Beginning, Built Better
            </h3>
            <p className="text-sm leading-relaxed text-[#a1a1aa]">
              Veterans immediately recognize the exact mana rates, spell incantations, and hut
              mechanics — while new players skip decades of clunky installs, aging visuals, and
              broken matchmaking.
            </p>
          </div>
        </div>

        {/* Side-by-Side Real Gameplay Screenshots */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 1998 Original Real Screenshot */}
          <figure className="flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a121f] shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
            <div className="relative aspect-[16/9] w-full bg-[#070d16]">
              <ShowcaseImage
                key={activeClassicShot.id}
                src={activeClassicShot.src}
                alt={activeClassicShot.alt}
                fallbackTitle="Populous: The Beginning (1998)"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 sm:px-5">
              <div>
                <div className="text-[11px] font-medium text-[#b7c5d6]">
                  1998 Original
                </div>
                <div className="font-display text-sm font-bold text-[#e6edf5] sm:text-base">
                  Populous: The Beginning
                </div>
                <div className="mt-0.5 text-[11px] text-[#8ba0b8]">
                  {activeClassicShot.caption}
                </div>
              </div>
              <div className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-[#070d16]/85 p-0.5 text-[11px]">
                {CLASSIC_SCREENSHOTS.map((shot) => (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => setClassicShotId(shot.id)}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      shot.id === activeClassicShot.id
                        ? 'bg-white/15 text-[#f7f9fc]'
                        : 'text-[#8ba0b8] hover:text-[#e6edf5]'
                    }`}
                  >
                    {shot.label}
                  </button>
                ))}
              </div>
            </figcaption>
          </figure>

          {/* Populous: The Gods Are Watching Real Screenshot */}
          <figure className="flex flex-col overflow-hidden rounded-2xl border border-[#d6ae55]/40 bg-[#0a121f] shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
            <div className="relative aspect-[16/9] w-full bg-[#070d16]">
              <ShowcaseImage
                key={activeModernShot.id}
                src={activeModernShot.src}
                alt={activeModernShot.alt}
                fallbackTitle="Populous: The Gods Are Watching"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d6ae55]/20 px-4 py-3 sm:px-5">
              <div>
                <div className="text-[11px] font-medium text-[#f6c959]">
                  Modern Reimagining
                </div>
                <div className="font-display text-sm font-bold text-[#f7f9fc] sm:text-base">
                  Populous: The Gods Are Watching
                </div>
                <div className="mt-0.5 text-[11px] text-[#8ba0b8]">
                  {activeModernShot.caption}
                </div>
              </div>
              <div className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-[#070d16]/85 p-0.5 text-[11px]">
                {MODERN_SCREENSHOTS.map((shot) => (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => setModernShotId(shot.id)}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      shot.id === activeModernShot.id
                        ? 'bg-[#f6c959]/20 text-[#f6c959]'
                        : 'text-[#8ba0b8] hover:text-[#e6edf5]'
                    }`}
                  >
                    {shot.label}
                  </button>
                ))}
              </div>
            </figcaption>
          </figure>
        </div>

        {/* Clean Hairline Comparison Table */}
        <div className="overflow-x-auto rounded-2xl border border-white/[0.09] bg-[#0c1625]/75">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-semibold text-[#8ba0b8]">
                <th className="px-5 py-3.5 font-medium">Game Aspect</th>
                <th className="px-5 py-3.5 font-medium">Original Populous (1998)</th>
                <th className="px-5 py-3.5 font-medium text-[#f6c959]">
                  Populous: The Gods Are Watching
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.pillar}
                  className="transition-colors hover:bg-white/[0.02]"
                >
                  <td className="whitespace-nowrap px-5 py-4 font-display font-semibold text-[#f2f6fb]">
                    {row.pillar}
                  </td>
                  <td className="px-5 py-4 leading-relaxed text-[#a1a1aa]">
                    {row.classic}
                  </td>
                  <td className="px-5 py-4 leading-relaxed text-[#e6edf5]">
                    {row.reincarnated}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ============ MAJOR NEW UPDATES SPOTLIGHT ============ */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-2xl border border-[#d6ae55]/30 bg-[#09111e] lg:col-span-7">
          <ShowcaseImage
            src={ARMAGEDDON_IMG}
            alt="The Elder Shaman boss standing before its burning obsidian temple as eight tribal squads push across narrow landbridges"
            fallbackTitle="Hut 6: Daily Armageddon Challenge"
            className="h-full min-h-[280px] w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070d16]/95 via-[#070d16]/40 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
            <p className="text-xs font-medium text-[#f6c959]">
              Major Game Update · Hut 6 Co-Op Boss
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-[#f7f9fc] sm:text-2xl">
              Topple the Elder Temple Before Time Runs Out
            </h3>
            <p className="mt-2 max-w-lg text-xs leading-relaxed text-[#cfd9e5] sm:text-sm">
              Every day generates a brand-new seeded archipelago. Rally 1 to 8 players, hold the
              narrow causeways, parry incoming spells, and shatter the Elder Temple under
              10:00 to claim your spot on the daily leaderboard.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#0c1625]/75 p-6 lg:col-span-5">
          <div>
            <p className="text-xs font-medium text-[#f6c959]">
              What’s New in The Gods Are Watching
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-[#f7f9fc]">
              Fresh Systems Beyond 1998
            </h3>
            <div className="mt-5 divide-y divide-white/[0.07]">
              {NEW_UPDATES.map((update) => {
                const Icon = update.icon;
                return (
                  <div key={update.title} className="flex items-start gap-3.5 py-3.5 first:pt-0 last:pb-0">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#f6c959]/25 bg-[#121e31] text-[#f6c959]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                        {update.title}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
                        {update.summary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-4 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onOpenClans}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#f6c959] hover:underline"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Explore Clans</span>
            </button>
            <button
              type="button"
              onClick={onOpenTutorial}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#cfd9e5] hover:text-white hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Learn Parry &amp; Bridge Tricks</span>
            </button>
          </div>
        </div>
      </section>

      {/* ============ EVERYTHING IN THE BOX (ANIMATED SPRITES) ============ */}
      <LazyReveal minHeight={480}>
      <section className="space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#f6c959]/35 bg-[#121a2a] p-1">
            <img
              src="/spellpanel/spells.png"
              alt=""
              loading="lazy"
              className="h-full w-full object-contain"
            />
          </span>
          <div>
            <h3 className="font-display text-xl font-bold tracking-[-0.01em] text-[#f2f6fb]">
              Everything In The Box
            </h3>
            <p className="text-xs text-[#a1a1aa]">
              Live animated units, Shamans, and gameplay systems straight from the engine.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BOX_FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="group rounded-2xl border border-white/[0.08] bg-[#0c1625]/74 p-5 transition-colors hover:border-[#f6c959]/35"
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-gradient-to-br transition-transform duration-200 group-hover:scale-105 ${feature.accentClass}`}
                >
                  {feature.sprite.kind === 'shaman' ? (
                    <GeneralPortraitSprite
                      variant={feature.sprite.variant}
                      animState={feature.sprite.animState}
                      dir={0}
                      flipX={false}
                      size={46}
                      fallbackUrl={feature.sprite.fallbackUrl}
                    />
                  ) : (
                    <AnimatedBoxSprite
                      kind={feature.sprite.unit}
                      size={46}
                      fps={feature.sprite.unit === 'wildman' ? 6 : 8}
                    />
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#080f1a]/80 p-1">
                  <img
                    src={feature.iconImg}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
              <h4 className="mt-3.5 font-display text-sm font-bold text-[#f2f6fb]">
                {feature.title}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
                {feature.body}
              </p>
            </article>
          ))}
        </div>

        {/* Graphical Updates: All 12 Animated HD2X Shamans (Loki & Thor featured first) */}
        <div className="space-y-4 rounded-2xl border border-[#d6ae55]/25 bg-[#091220]/80 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-[#f6c959]">
                Graphical Updates · Live Roster Preview
              </p>
              <h4 className="font-display text-lg font-bold text-[#f7f9fc]">
                All 12 HD2X Shamans — Featuring Loki &amp; Thor
              </h4>
              <p className="mt-0.5 text-xs text-[#a1a1aa]">
                Hover any Shaman to trigger their spellcasting animation straight from the sprite sheets.
              </p>
            </div>
            <span className="font-mono text-xs text-[#8ba0b8] tabular-nums">
              {FEATURED_SHAMANS.length} animated Shamans
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {FEATURED_SHAMANS.map((shaman) => {
              const isSpotlight =
                shaman.variant === 'green_wizard' || shaman.variant === 'thor';
              const isHovered = hoveredShaman === shaman.variant;
              return (
                <div
                  key={shaman.variant}
                  onMouseEnter={() => setHoveredShaman(shaman.variant)}
                  onMouseLeave={() =>
                    setHoveredShaman((prev) =>
                      prev === shaman.variant ? null : prev,
                    )
                  }
                  className={`group flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
                    isSpotlight
                      ? 'border-[#f6c959]/45 bg-[#111e33]/90 hover:border-[#f6c959]/80'
                      : 'border-white/[0.08] bg-[#0c1625]/70 hover:border-white/25'
                  }`}
                >
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-lg border border-white/10 bg-[#070d16]/85 transition-transform duration-200 group-hover:scale-105"
                    style={{
                      boxShadow: isSpotlight
                        ? `inset 0 0 22px ${shaman.accentHex}33`
                        : undefined,
                    }}
                  >
                    <GeneralPortraitSprite
                      variant={shaman.variant}
                      animState={isHovered ? 'cast' : 'walk'}
                      dir={0}
                      flipX={false}
                      size={56}
                      fallbackUrl={shaman.portraitUrl}
                    />
                  </div>
                  <div className="mt-2.5 font-display text-xs font-bold leading-snug text-[#f2f6fb]">
                    {shaman.name}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-tight text-[#8ba0b8]">
                    {shaman.title}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Graphical Updates: Animated Brave Sprite Variants */}
        <div className="space-y-4 rounded-2xl border border-white/[0.09] bg-[#091220]/80 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-[#f6c959]">
                Graphical Updates · Tribe Unit Sheets
              </p>
              <h4 className="font-display text-lg font-bold text-[#f7f9fc]">
                Rebuilt Animated Brave Sprites
              </h4>
              <p className="mt-0.5 text-xs text-[#a1a1aa]">
                Updated HD2X and armored Brave sprite sheets sliced live for every tribe faction.
              </p>
            </div>
            <div className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-[#070d16]/80 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setBravePreviewAction('walk')}
                className={`cursor-pointer rounded-md px-3 py-1 font-semibold transition-colors ${
                  bravePreviewAction === 'walk'
                    ? 'bg-[#f6c959]/20 text-[#f6c959]'
                    : 'text-[#8ba0b8] hover:text-[#e6edf5]'
                }`}
              >
                March
              </button>
              <button
                type="button"
                onClick={() => setBravePreviewAction('attack')}
                className={`cursor-pointer rounded-md px-3 py-1 font-semibold transition-colors ${
                  bravePreviewAction === 'attack'
                    ? 'bg-[#f6c959]/20 text-[#f6c959]'
                    : 'text-[#8ba0b8] hover:text-[#e6edf5]'
                }`}
              >
                Combat
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {BRAVE_SPRITE_UPDATES.map((unit) => (
              <div
                key={unit.kind}
                className="group flex flex-col items-center rounded-xl border border-white/[0.08] bg-[#0c1625]/70 p-3 text-center transition-colors hover:border-[#f6c959]/35"
              >
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-lg border bg-gradient-to-br transition-transform duration-200 group-hover:scale-105 ${unit.accentStyle}`}
                >
                  <AnimatedBoxSprite
                    kind={unit.kind}
                    action={unit.kind === 'wildman' ? 'walk' : bravePreviewAction}
                    size={54}
                    fps={unit.kind === 'wildman' ? 6 : bravePreviewAction === 'attack' ? 10 : 8}
                  />
                </div>
                <div className="mt-2.5 font-display text-xs font-bold leading-snug text-[#f2f6fb]">
                  {unit.name}
                </div>
                <div className="mt-0.5 text-[11px] leading-tight text-[#8ba0b8]">
                  {unit.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      </LazyReveal>

      {/* ============ ALL 12 CLASSIC SPELLS ============ */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#f6c959]/35 bg-[#121a2a] p-1">
              <img
                src="/spellpanel/lightning.png"
                alt=""
                className="h-full w-full object-contain"
              />
            </span>
            <div>
              <h3 className="font-display text-xl font-bold tracking-[-0.01em] text-[#f2f6fb]">
                The 12 Classic Spells &amp; Incantations
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                Authentic Populous display mana costs, durations, ranges, and default hotkeys.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenTutorial}
            className="inline-flex cursor-pointer items-center gap-1.5 self-start whitespace-nowrap text-xs font-semibold text-[#f6c959] hover:underline sm:self-auto"
          >
            <span>See Spell Tricks &amp; Combos</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SPELL_DEFINITIONS.map((spell) => (
            <div
              key={spell.id}
              className="flex items-start gap-3.5 rounded-xl border border-white/[0.08] bg-[#0c1625]/72 p-4 transition-colors hover:border-[#f6c959]/35"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#070d16] p-1">
                <img
                  src={SPELL_ICON_BY_ID[spell.id]}
                  alt={`${spell.name} spell icon`}
                  loading="lazy"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                    {spell.name}
                  </h4>
                  <span className="font-mono text-[11px] font-semibold text-[#f6c959] tabular-nums">
                    Key {spell.hotkey}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#8ba0b8] tabular-nums">
                  &ldquo;{spell.incantation}&rdquo; ·{' '}
                  {spell.displayManaCost.toLocaleString()} mana · {spell.durationDisplay} · Range{' '}
                  {spell.rangeDisplay}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
                  {spell.summary}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============ CLOSING CTA ============ */}
      <section className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#d6ae55]/30 bg-[#0c1625]/85 p-7 sm:flex-row sm:items-center sm:p-9">
        <div className="max-w-xl space-y-1.5">
          <h3 className="font-display text-2xl font-bold text-[#f7f9fc]">
            Ready to Lead Your Tribe?
          </h3>
          <p className="text-sm leading-relaxed text-[#a1a1aa]">
            {isDesktopMode
              ? 'Jump straight into the snowy 3D Matchmaker village to host a hut, or brush up on every classic spell trick and combat secret inside the Tutorial page.'
              : 'Download the Windows Desktop .EXE to host 8-player Matchmaker huts with our built-in Ultra HD 3D engine, or study every classic spell trick in the Tutorial.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onEnterMatchmaker}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#f6c959]/70 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-6 py-2.5 text-sm font-bold text-[#10141c] shadow-[0_8px_24px_rgba(246,201,89,0.28)] transition-[filter] hover:brightness-110"
          >
            {isDesktopMode ? (
              <Users className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{closingCtaLabel}</span>
          </button>
          <button
            type="button"
            onClick={onOpenTutorial}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-[#eef4fa] transition-colors hover:border-[#f6c959]/45 hover:bg-white/[0.12]"
          >
            <Wand2 className="h-4 w-4 text-[#f6c959]" />
            <span>Read Tutorial</span>
          </button>
        </div>
      </section>
    </div>
  );
}
