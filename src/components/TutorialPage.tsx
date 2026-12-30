import { useState } from 'react';
import {
  ArrowRight,
  Coins,
  Compass,
  Crown,
  Flame,
  Hammer,
  Keyboard,
  Shield,
  Swords,
  Users,
  Wand2,
} from 'lucide-react';
import { SPELL_DEFINITIONS, SpellId } from '../game/constants';
import TUTORIAL_ARENA_IMG from '../assets/images/tutorial_tricks_arena_1798032679888.jpg';
import BUILD_GRID_IMG from '../assets/images/tutorial_build_grid_base_1798037107541.jpg';
import MID_GROUND_IMG from '../assets/images/tutorial_mid_ground_battle_1798037108587.jpg';
import TOWER_CHOKE_IMG from '../assets/images/tutorial_guard_tower_choke_1798037109616.jpg';
import LANDBRIDGE_FLANK_IMG from '../assets/images/tutorial_landbridge_flank_1798037109339.jpg';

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

type TutorialSectionId =
  | 'all'
  | 'start'
  | 'midground'
  | 'spells'
  | 'economy'
  | 'combat'
  | 'controls';

const SECTION_TABS: ReadonlyArray<{ id: TutorialSectionId; label: string }> = [
  { id: 'all', label: 'All Guides' },
  { id: 'start', label: 'First 3 Minutes' },
  { id: 'midground', label: 'Building & Mid Ground' },
  { id: 'spells', label: 'Spell Tricks' },
  { id: 'economy', label: 'Economy & Huts' },
  { id: 'combat', label: 'Combat & Modes' },
  { id: 'controls', label: 'Controls & Hotkeys' },
];

type MidGroundPhaseId = 'base' | 'rush' | 'lock' | 'siege';

const MIDGROUND_PHASES: ReadonlyArray<{
  id: MidGroundPhaseId;
  shortLabel: string;
  window: string;
  title: string;
  image: string;
  imageAlt: string;
  goal: string;
  checklist: readonly string[];
  watchOut: string;
}> = [
  {
    id: 'base',
    shortLabel: '1. Base Grid',
    window: '0:00 – 1:30',
    title: 'Flatten Your Shore & Space Your Hut Grid',
    image: BUILD_GRID_IMG,
    imageAlt:
      'Overhead isometric view of a neatly spaced tribal village with Small, Medium, and Large Huts beside pine wood groves and training buildings',
    goal: 'Build a tight, wood-efficient economy before you ever commit units to the center.',
    checklist: [
      'Spend your opening wood on Small Huts (3 wood each) around your Reincarnation circle to chain 15.5 build radius.',
      'Place huts beside pine groves and queue up to 6 gather-and-drop wood runs per Brave so upgrades never stall.',
      'Aim your Warrior Hut (8 wood / 14k mana) and Firewarrior Hut (8 wood / 18k mana) toward the shoreline facing middle ground.',
    ],
    watchOut:
      'Over-crowding huts on uneven hills slows Brave hauling and forces wasteful walking loops.',
  },
  {
    id: 'rush',
    shortLabel: '2. Mid Rush',
    window: '1:30 – 3:00',
    title: 'Claim the Contested Middle Ground Early',
    image: MID_GROUND_IMG,
    imageAlt:
      'Wide twilight view of a contested central island plateau between blue, crimson, and yellow tribal home islands connected by narrow landbridges',
    goal: 'Steal center Wildmen and forward ground before rivals finish crossing their straits.',
    checklist: [
      'Use World View (Enter) to measure the shortest shallow crossing from your shore to the center island.',
      'Send your Shaman with 2–3 Braves first — drop Convert ("Tsunama", Key 1, 10k mana) ahead of Wildmen to swing pop count immediately.',
      'Drop your first forward Small Hut on the center terrace purely to claim a 15.5 build radius anchor for reinforcements.',
    ],
    watchOut:
      'Do not fight solo in the middle against two allied tribes without a quick retreat route or friendly Blast backup.',
  },
  {
    id: 'lock',
    shortLabel: '3. Tower Lock',
    window: '3:00 – 6:00',
    title: 'Fortify Choke Points With Guard Towers',
    image: TOWER_CHOKE_IMG,
    imageAlt:
      'Two wooden Guard Towers linked by a fence line atop a high grassy ridge with a blue Shaman casting Lightning down a narrow bridge',
    goal: 'Turn high ground into a kill zone that protects your economy while pressuring every rival bridge.',
    checklist: [
      'Raise Guard Towers (5 wood, 18.5 build radius) at the crest of ramps or bridge landings, linked by Fences (2 wood) and Gates (3 wood).',
      'Garrison your Shaman inside a completed tower for +4 spell range (+6.5 world units) to snipe approaching Shamans safely.',
      'Keep Firewarriors behind the ridge line and toggle Circle Patrol so defenders earn active mana (11.3/min) while guarding.',
    ],
    watchOut:
      'Watch for Swarm (50k mana) flushing your tower, or 3+ enemies breaking Hut cover within 4.2 units.',
  },
  {
    id: 'siege',
    shortLabel: '4. Bridge Siege',
    window: '6:00+',
    title: 'Flank With Landbridges & Counter-Sculpt',
    image: LANDBRIDGE_FLANK_IMG,
    imageAlt:
      'Tribal Shaman channeling a glowing earthen Landbridge across coastal water toward enemy huts while another sandbar bridge collapses under water magic',
    goal: 'Break deadlocks by opening side flanks while collapsing rival pushes into the ocean.',
    checklist: [
      'Cast Landbridge ("Tuscatsi", Key 4, 70k mana) from your shore or cliff foot to ramp behind heavily towered choke points.',
      'Hold Flatten (Key 0) or Erode (Key =) whenever enemies march onto a narrow span — snapping the center drowns the whole squad.',
      'Once your economy reaches Lv.3 Huts (1.35× mana, 2× breed speed), layer Earthquake (175k) into Erode (210k) to sink rival coasts.',
    ],
    watchOut:
      'Never send your entire army across one narrow unguarded Landbridge while the enemy Shaman still has mana for Erode.',
  },
];

const BUILD_VISUAL_CARDS: ReadonlyArray<{
  step: string;
  image: string;
  imageAlt: string;
  title: string;
  meta: string;
  howToBuild: string;
  proNote: string;
}> = [
  {
    step: 'Blueprint 01',
    image: BUILD_GRID_IMG,
    imageAlt:
      'Well-organized coastal village base with neatly spaced Lv.1 to Lv.3 huts, wood-hauling Braves, and front-facing training huts',
    title: 'Build a Tight Base & Upgrade to Lv.3 Huts',
    meta: 'Small Hut 3 wood · Build radius 15.5 · Lv.3 = 1.35× mana',
    howToBuild:
      'Cluster Small Huts on flat terrain next to pine groves so Braves take short wood runs. Upgrade core huts to Lv.2 (+5 pop, 1.15× mana) and Lv.3 (+7 pop, 1.35× mana, 2× breed speed) while placing Warrior and Firewarrior huts on the front edge.',
    proNote:
      'Use unlimited outside training queues early so idle Braves turn straight into fighters the moment mana fills.',
  },
  {
    step: 'Blueprint 02',
    image: TOWER_CHOKE_IMG,
    imageAlt:
      'High-ground Guard Towers connected by timber fences with a perched Shaman firing Lightning down at advancing enemy units',
    title: 'Lock Down High-Ground Guard Towers',
    meta: 'Guard Tower 5 wood · Fence 2 wood · +4 Shaman spell range',
    howToBuild:
      'Always claim the crest overlooking a bridge or ramp. Place twin Guard Towers (18.5 build radius each) and seal the gap with Fences or a Gate to force melee armies into a narrow funnel while your Shaman snipes from inside.',
    proNote:
      'Guard Towers extend spell reach by +6.5 world units — keep a Blast ready to rescue your Shaman if Swarmed out.',
  },
  {
    step: 'Blueprint 03',
    image: LANDBRIDGE_FLANK_IMG,
    imageAlt:
      'Isometric shoreline showing a Shaman casting a glowing curved Landbridge while an enemy bridge crumbles into ocean waves',
    title: 'Create Side Flanks & Snap Enemy Bridges',
    meta: 'Landbridge 70k mana (Key 4) · Flatten (Key 0) · Erode (Key =)',
    howToBuild:
      'Skip frontal tower walls by extending a curved Landbridge from an unguarded cliff or beach into the enemy’s flank. On defense, wait until rival squads commit halfway across a narrow span, then collapse the middle tile with Flatten or Erode.',
    proNote:
      'Standing closer to the shoreline lets your Landbridge reach farther onto elevated enemy terraces.',
  },
];

const OPENING_STEPS: ReadonlyArray<{
  step: string;
  title: string;
  body: string;
  tip: string;
}> = [
  {
    step: '01',
    title: 'Claim Flat Land & Place Early Huts',
    body: 'Every Small Hut costs 3 wood and expands your build radius (15.5 units around Spawn and each Hut). Keep huts spaced cleanly so Brave wood-haulers have short walking lanes.',
    tip: 'Tip: You start with 30,000 mana and 2 Braves — spend the first 30 seconds expanding huts before training.',
  },
  {
    step: '02',
    title: 'Convert Wildmen Immediately',
    body: 'Convert ("Tsunama", hotkey 1) costs only 10,000 mana and fires a massive 16-range orb that lasts 3 seconds. Grabbing nearby Wildmen snowballs both building speed and mana income.',
    tip: 'Tip: Lead the orb slightly ahead of moving Wildmen — the 3s bubble catches anyone who steps into it.',
  },
  {
    step: '03',
    title: 'Upgrade Huts to Tier 3 for Peak Mana',
    body: 'Resting Braves inside a Lv.1 Small Hut earn 1.00× mana (34.6/min). Lv.2 boosts this to 1.15× (~39.8/min), and Lv.3 hits 1.35× (~46.7/min) while doubling breeding speed and granting +7 max pop.',
    tip: 'Tip: Queue up to 6 gather-and-drop wood orders per Brave to automatically feed your upgrades.',
  },
  {
    step: '04',
    title: 'Build Towers & Training Huts During Peace',
    body: 'AI Shamans wait 3 minutes (180s) before launching offensive raids. Use that window to finish a Warrior Hut (8 wood / 14,000 mana), Firewarrior Hut (8 wood / 18,000 mana), and Guard Towers (5 wood, 18.5 build radius).',
    tip: 'Tip: Training Huts support unlimited outside queues — rally extra Braves early so production never stops.',
  },
  {
    step: '05',
    title: 'Scout With World View Before Pushing',
    body: 'Press Enter at any moment during battle to zoom straight out into the whole-planet World View. Drag the sphere to spot enemy towers, narrow coastal gaps, and undefended hut clusters.',
    tip: 'Tip: Look for shallow straits where one Landbridge opens a flank behind enemy towers.',
  },
];

const PRO_TRICKS: ReadonlyArray<{
  iconImg: string;
  title: string;
  costLine: string;
  howTo: string;
  whyItWins: string;
}> = [
  {
    iconImg: '/spellpanel/blast.png',
    title: '1. The Blast Trick (Mid-Air Fall Cancel)',
    costLine: 'Any Spell Mid-Air · Cancels 700 Fall Damage',
    howTo:
      'When an enemy Shaman or Firewarrior blasts your Shaman into the air, immediately cast ANY spell before touching the ground (Convert, Blast, Ghost Army — whichever is charged and fastest).',
    whyItWins:
      'Casting mid-air triggers "FALL CANCELLED!" and drops incoming 700 fall damage straight to 0, saving your Shaman and keeping your personal 66.6/min mana stream alive.',
  },
  {
    iconImg: '/spellpanel/blast.png',
    title: '2. Blast Drowning & Fall-Damage Finisher',
    costLine: 'Blast · "Ta-ka" · 10,000 mana · Key 2',
    howTo:
      'Aim Blast slightly behind enemies standing near cliffs, ledges, or shorelines so the shockwave sends them flying straight into deep water or off steep terrain.',
    whyItWins:
      'Direct airborne slams inflict 700 fall damage, and any unit tossed into water drowns instantly — trading 10,000 mana for high-cost Warriors or a Shaman.',
  },
  {
    iconImg: '/spellpanel/blast.png',
    title: '3. Friendly Blast Rescue & Speed Boost',
    costLine: 'Blast · "Ta-ka" · Self & Ally Tech',
    howTo:
      'Cast Blast just behind your own Shaman or trapped units when Earthquake or Volcano pools lava underneath them, or launch scouts forward ahead of pursuing squads.',
    whyItWins:
      'Pulls your Shaman out of lethal lava instantly and buys precious seconds to escape or snag a clutch spell cast.',
  },
  {
    iconImg: '/spellpanel/ghostarmy.png',
    title: '4. Ghost Clone Target Trick',
    costLine: 'Ghost Army · "Tusa" · 25,000 mana · Key 3',
    howTo:
      'Cast on empty ground to summon 6 Ghost Braves — OR click directly on a Shaman, Warrior, or Firewarrior to create ghostly copies matching that unit class.',
    whyItWins:
      'Ghost copies soak enemy Firewarrior volleys, waste hostile Lightning bolts, and shove real fighters off cliffs or straight into ocean water.',
  },
  {
    iconImg: '/spellpanel/swarm.png',
    title: '5. Swarm Tower & Hut Flush',
    costLine: 'Swarm · "Vunaga" · 50,000 mana · Key -',
    howTo:
      'Drop Swarm onto a Guard Tower or fortified Hut harboring an enemy Shaman or Firewarriors. The 5-second insect cloud deals no lethal damage, forcing every occupant to flee outside.',
    whyItWins:
      'Strips defenders of cover and their +4 tower spell range bonus — follow immediately with Lightning, Blast, or charging Warriors.',
  },
  {
    iconImg: '/spellpanel/landbridge.png',
    title: '6. Cliff-Climbing Backdoor Landbridge',
    costLine: 'Landbridge · "Tuscatsi" · 70,000 mana · Key 4',
    howTo:
      'Stand your Shaman on the shoreline or at the foot of a sheer plateau and target the far bank or ridge top. An earthen causeway extrudes directly from your Shaman to your click.',
    whyItWins:
      'Bypass heavily defended choke points, surprise enemy economies from the ocean side, or ramp straight onto high-ground hills.',
  },
  {
    iconImg: '/spellpanel/build.png',
    title: '7. Guard Tower Spell-Sniping (+4 Range)',
    costLine: 'Guard Tower · 5 wood · +6.5 world cast radius',
    howTo:
      'Garrison your Shaman inside any completed Guard Tower before casting Lightning, Convert, Landbridge, or Tornado. Leave her perched safely behind friendly Warriors.',
    whyItWins:
      'Adds +4 tactical range display (+6.5 world units) so you can strike enemy Shamans and Firewarriors safely outside their own cast circle.',
  },
  {
    iconImg: '/spellpanel/flatten.png',
    title: '8. Bridge-Snap Counter-Sculpt',
    costLine: 'Flatten · Key 0 · or Erode · Key =',
    howTo:
      'Hold Flatten or Erode while an enemy squad commits to crossing a narrow Landbridge or sandbar. Drop the spell directly on the middle segment once half the army is over water.',
    whyItWins:
      'Collapses narrow landbridges straight back into the ocean, drowning an entire invasion force in a single cast and awarding a Counter-Sculpt trigger.',
  },
  {
    iconImg: '/spellpanel/erode.png',
    title: '9. Earthquake + Erode Combo',
    costLine: 'Earthquake (Key 7) → Erode (Key =)',
    howTo:
      'Open on dense enemy huts or coastal walls with Earthquake ("Lakaii", 175,000 mana), then cast Erode ("Kwa-sa", 210,000 mana) over the fractured zone while it is still raw.',
    whyItWins:
      'Erode compounds dramatically after Earthquake, collapsing damaged hut foundations and sinking shoreline land beneath water permanently.',
  },
  {
    iconImg: '/spellpanel/people/firewarrior.png',
    title: '10. The 3-Attacker Cover Rule',
    costLine: 'Defensive Garrison Mechanics',
    howTo:
      'Keep Firewarriors and your Shaman sheltered inside a Hut while defending against 1 or 2 raiders — they fire and cast safely from inside. Watch carefully for a 3rd close-range attacker.',
    whyItWins:
      'Once 3 or more enemies swarm within 4.2 units of a Hut, cover breaks and occupants are forced out. Pull units early or drop Swarm/Blast at your doorstep!',
  },
  {
    iconImg: '/spellpanel/volcano.png',
    title: '11. Choke-Point Lava Denial',
    costLine: 'Earthquake · 175k · or Volcano · 350k',
    howTo:
      'Fire Earthquake or Volcano ("Paarataankaa", land-only) right across the enemy’s prime flat expansion basin or main bridge landing.',
    whyItWins:
      'Molten lava scorches buildings and leaves land unbuildable until it cools — shutting down enemy economy and buying minutes to hit 199 population.',
  },
];

const ECONOMY_NUMBERS: ReadonlyArray<{
  structure: string;
  cost: string;
  capacity: string;
  bonus: string;
}> = [
  { structure: 'Small Hut (Lv.1)', cost: '3 wood', capacity: '3 occupants', bonus: '+3 pop cap · 1.00× mana (34.6/m)' },
  { structure: 'Medium Hut (Lv.2)', cost: 'Upgrade wood', capacity: '4 occupants', bonus: '+5 pop cap · 1.15× mana (~39.8/m)' },
  { structure: 'Large Hut (Lv.3)', cost: 'Upgrade wood', capacity: '5 occupants', bonus: '+7 pop cap · 1.35× mana (~46.7/m) · 2× breed speed' },
  { structure: 'Guard Tower', cost: '5 wood', capacity: '1 occupant', bonus: '18.5 build radius · +4 Shaman spell range' },
  { structure: 'Warrior Hut', cost: '8 wood', capacity: 'Unlimited queue', bonus: '14,000 mana per Warrior' },
  { structure: 'Firewarrior Hut', cost: '8 wood', capacity: 'Unlimited queue', bonus: '18,000 mana per Firewarrior' },
  { structure: 'Fence / Gate', cost: '2 / 3 wood', capacity: 'Perimeter', bonus: 'Funnel melee & guard huts' },
];

const SPELL_BEST_USE: Record<SpellId, string> = {
  convert: 'Early snowballing: snatch Wildmen fast at range 16.',
  blast: 'Knockback kills, drowning, fall damage & lava rescues.',
  ghost_army: 'Fake Shamans/Firewarriors to bait fire & push foes into water.',
  swarm: 'Flush garrisoned Shamans & Firewarriors out of towers/huts.',
  landbridge: 'Bridge sea gaps or ramp directly up steep enemy cliffs.',
  lightning: 'Instant single-target snipe on enemy Shamans & buildings.',
  tornado: 'Disrupt economies, uproot trees & scatter tight squads.',
  flatten: 'Prepare flat Lv.3 hut grids or snap narrow enemy landbridges.',
  earthquake: 'Split hut foundations, open fissures & coat choke points in lava.',
  erode: 'Sink coastlines, drown armies & chain right after Earthquake.',
  firestorm: 'Wide-area siege barrage over crowded enemy villages.',
  volcano: 'Base-breaking eruption that denies rebuild space until cooled.',
};

const CONTROLS_LIST: ReadonlyArray<{
  keyLabel: string;
  action: string;
  notes: string;
}> = [
  { keyLabel: '1 – 9, 0, -, =', action: 'Cast / Arm Shaman Spells', notes: 'Fully rebindable inside Options → Spell Hotkeys' },
  { keyLabel: 'Enter', action: 'Toggle Whole-Planet World View', notes: 'Click-drag the globe to scout anywhere on the planet' },
  { keyLabel: 'Right-Click Hut', action: 'Open Occupant Sprite Bar', notes: 'Click individual units to select without ejecting them' },
  { keyLabel: 'Shift + Click', action: 'Select All Hut Occupants', notes: 'Grab every unit sheltering inside a hut in one click' },
  { keyLabel: 'Space', action: 'Pause / Confirm Action', notes: 'Quick tactical responsiveness during active commands' },
  { keyLabel: 'M / K', action: 'Everyone Chat / Team Chat', notes: 'Coordinate raids with allies or banter in live multiplayer' },
  { keyLabel: 'Up to 6 Orders', action: 'Brave Wood Gathering Queue', notes: 'Chain gather-and-drop runs to feed Lv.3 Hut upgrades' },
];

interface TutorialPageProps {
  onEnterMatchmaker: () => void;
  onOpenCampaign: () => void;
  primaryCtaLabel?: string;
}

function GuideIllustration({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#102038] via-[#0b1524] to-[#1a140b] p-4 text-center ${className ?? ''}`}
      >
        <Hammer className="h-6 w-6 text-[#f6c959]/75" />
        <span className="font-display text-xs font-semibold text-[#e6edf5]/85">
          {fallbackTitle}
        </span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function TutorialPage({
  onEnterMatchmaker,
  onOpenCampaign,
  primaryCtaLabel = 'Download Desktop .EXE',
}: TutorialPageProps) {
  const [sectionFilter, setSectionFilter] = useState<TutorialSectionId>('all');
  const [activePhase, setActivePhase] = useState<MidGroundPhaseId>('rush');
  const [imgFailed, setImgFailed] = useState(false);

  const show = (id: Exclude<TutorialSectionId, 'all'>) =>
    sectionFilter === 'all' || sectionFilter === id;
  const currentPhase =
    MIDGROUND_PHASES.find((phase) => phase.id === activePhase) ?? MIDGROUND_PHASES[1];

  return (
    <div className="space-y-10 pb-8">
      {/* ============ TUTORIAL HERO ============ */}
      <section className="relative overflow-hidden rounded-2xl border border-[#d6ae55]/30 bg-[#09111e] shadow-[0_20px_54px_rgba(0,0,0,0.45)]">
        <div className="relative min-h-[280px] sm:min-h-[340px]">
          {imgFailed ? (
            <div className="absolute inset-0 bg-gradient-to-br from-[#102038] via-[#0b1524] to-[#1a140b]" />
          ) : (
            <img
              src={TUTORIAL_ARENA_IMG}
              alt="Isometric coastal battle showing a Shaman casting Lightning from a Guard Tower across a Landbridge with a Tornado hitting the flank"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070d16] via-[#070d16]/72 to-[#070d16]/35"
          />
          <div className="relative z-10 flex min-h-[280px] flex-col justify-end p-6 sm:min-h-[340px] sm:p-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium tracking-wide text-[#f6c959]">
                New Player Field Manual · Veteran Spell Tech
              </p>
              <h2
                className="font-display font-bold tracking-[-0.02em] text-[#f7f9fc]"
                style={{
                  fontSize: 'clamp(1.85rem, 3.4vw, 2.9rem)',
                  lineHeight: 1.08,
                  textWrap: 'balance',
                }}
              >
                How to Play &amp; Master Every Trick
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#cfd9e5]">
                From your opening 3 minutes of village building to high-level Blast rescues, Ghost
                clones, Guard Tower snipes, Bridge-Snap Counter-Sculpts, and Spell Parries — every
                real mechanic in Populous: The Gods Are Watching is broken down below.
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Section Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 bg-[#0b1423]/95 px-4 py-3 sm:px-6">
          {SECTION_TABS.map((tab) => {
            const active = sectionFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionFilter(tab.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#f6c959] text-[#10141c]'
                    : 'text-[#a1a1aa] hover:bg-white/[0.06] hover:text-[#eef4fa]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ============ FIRST 3 MINUTES OPENING GUIDE ============ */}
      {show('start') && (
        <section className="space-y-5">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-[#f6c959]" />
            <div>
              <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
                Your First 3 Minutes (Winning Opening)
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                AI rivals observe a 3-minute (180s) peace opening — use every second to surge ahead.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {OPENING_STEPS.map((item) => (
              <article
                key={item.step}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 p-5"
              >
                <div>
                  <div className="font-mono text-xs font-bold text-[#f6c959] tabular-nums">
                    Step {item.step}
                  </div>
                  <h4 className="mt-1.5 font-display text-base font-bold text-[#f2f6fb]">
                    {item.title}
                  </h4>
                  <p className="mt-2 text-xs leading-relaxed text-[#cfd9e5]">
                    {item.body}
                  </p>
                </div>
                <p className="mt-4 border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-[#8ba0b8]">
                  {item.tip}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ============ BUILDING & MIDDLE-GROUND MULTIPLAYER GUIDE ============ */}
      {show('midground') && (
        <section className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="flex items-center gap-3">
              <Hammer className="h-5 w-5 text-[#f6c959]" />
              <div>
                <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
                  How to Build &amp; Hold the Middle Ground (Multiplayer)
                </h3>
                <p className="text-xs text-[#a1a1aa]">
                  Visual blueprints for expanding your base grid, seizing the center island, and breaking deadlocks online.
                </p>
              </div>
            </div>
            <div className="text-[11px] text-[#8ba0b8]">
              4-Phase Playbook
              <span className="mx-1.5" aria-hidden="true">·</span>
              Illustrated Guide
            </div>
          </div>

          {/* Interactive 2-Zone Phase Walkthrough */}
          <div className="overflow-hidden rounded-2xl border border-[#d6ae55]/30 bg-[#0b1423]/90">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-[#080f1a]/90 px-4 py-3 sm:px-5">
              {MIDGROUND_PHASES.map((phase) => {
                const isActive = phase.id === activePhase;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => setActivePhase(phase.id)}
                    className={`cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#f6c959] text-[#10141c]'
                        : 'text-[#a1a1aa] hover:bg-white/[0.06] hover:text-[#eef4fa]'
                    }`}
                  >
                    {phase.shortLabel}
                    <span
                      className={`ml-1.5 font-mono text-[10.5px] tabular-nums ${
                        isActive ? 'text-[#10141c]/80' : 'text-[#6e8299]'
                      }`}
                    >
                      {phase.window}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
              <div className="relative min-h-[260px] bg-[#070d16] lg:col-span-7">
                <GuideIllustration
                  key={currentPhase.id}
                  src={currentPhase.image}
                  alt={currentPhase.imageAlt}
                  fallbackTitle={currentPhase.title}
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#070d16]/90 via-[#070d16]/40 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 sm:p-5">
                  <div>
                    <div className="font-mono text-[11px] font-semibold text-[#f6c959] tabular-nums">
                      Match Window · {currentPhase.window}
                    </div>
                    <div className="font-display text-base font-bold text-[#f7f9fc] sm:text-lg">
                      {currentPhase.title}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4 p-5 sm:p-6 lg:col-span-5">
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#cfd9e5] sm:text-sm">
                    {currentPhase.goal}
                  </p>
                  <ol className="space-y-3 border-t border-white/[0.08] pt-4 text-xs leading-relaxed text-[#cfd9e5]">
                    {currentPhase.checklist.map((item, idx) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span className="mt-0.5 font-mono text-[11px] font-bold text-[#f6c959] tabular-nums shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-xl border border-amber-400/20 bg-[#121d2e]/85 p-3.5 text-xs leading-relaxed text-[#cfd9e5]">
                  <span className="font-semibold text-[#f6c959]">Watch out: </span>
                  {currentPhase.watchOut}
                </div>
              </div>
            </div>
          </div>

          {/* 3 Always-Visible Illustrated Building & Mid-Ground Blueprints */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {BUILD_VISUAL_CARDS.map((card) => (
              <article
                key={card.title}
                className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 transition-colors hover:border-[#f6c959]/35"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#070d16]">
                  <GuideIllustration
                    src={card.image}
                    alt={card.imageAlt}
                    fallbackTitle={card.title}
                    className="h-full w-full object-cover object-center transition-transform duration-300 hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0c1625] to-transparent"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5 pt-3">
                  <div>
                    <div className="font-mono text-[11px] font-semibold text-[#f6c959] tabular-nums">
                      {card.step}
                    </div>
                    <h4 className="mt-1 font-display text-base font-bold text-[#f2f6fb]">
                      {card.title}
                    </h4>
                    <div className="mt-1 text-[11px] text-[#8ba0b8] tabular-nums">
                      {card.meta}
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#cfd9e5]">
                      {card.howToBuild}
                    </p>
                  </div>
                  <p className="mt-4 border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-[#a1a1aa]">
                    <span className="font-semibold text-[#d6ae55]">Pro tip: </span>
                    {card.proNote}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ============ 10 ESSENTIAL PRO TRICKS ============ */}
      {show('spells') && (
        <section className="space-y-5">
          <div className="flex items-center gap-3">
            <Wand2 className="h-5 w-5 text-[#f6c959]" />
            <div>
              <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
                11 Essential Tricks &amp; Spell Combos
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                Real techniques coded straight into the simulation — learn these to outplay stronger armies.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {PRO_TRICKS.map((trick) => (
              <article
                key={trick.title}
                className="flex items-start gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 p-5 transition-colors hover:border-[#f6c959]/35"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#070d16] p-1">
                  <img
                    src={trick.iconImg}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                      {trick.title}
                    </h4>
                    <div className="mt-0.5 text-[11px] font-medium text-[#f6c959] tabular-nums">
                      {trick.costLine}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#cfd9e5]">
                    <span className="font-semibold text-[#f7f9fc]">How: </span>
                    {trick.howTo}
                  </p>
                  <p className="text-xs leading-relaxed text-[#a1a1aa]">
                    <span className="font-semibold text-[#d6ae55]">Why it wins: </span>
                    {trick.whyItWins}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ============ ECONOMY & HUT TIERS + SPELL CHEAT SHEET ============ */}
      {show('economy') && (
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <Coins className="h-5 w-5 text-[#f6c959]" />
            <div>
              <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
                Buildings, Mana &amp; Population Numbers
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                Exact real costs and multipliers used in every match. Maximum population cap: 199.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0c1625]/76">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-[#8ba0b8]">
                  <th className="px-5 py-3 font-medium">Structure</th>
                  <th className="px-5 py-3 font-medium">Wood Cost</th>
                  <th className="px-5 py-3 font-medium">Capacity</th>
                  <th className="px-5 py-3 font-medium">Mana / Tactical Effect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] tabular-nums">
                {ECONOMY_NUMBERS.map((row) => (
                  <tr key={row.structure} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5 font-display font-semibold text-[#f2f6fb]">
                      {row.structure}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[#f6c959]">{row.cost}</td>
                    <td className="px-5 py-3.5 text-[#cfd9e5]">{row.capacity}</td>
                    <td className="px-5 py-3.5 text-[#a1a1aa]">{row.bonus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#0c1625]/70 p-4">
              <div className="font-mono text-lg font-bold text-[#f6c959] tabular-nums">
                66.6 / min
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#f2f6fb]">
                Living Shaman Mana
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
                Keep your Shaman alive — dying halts her personal mana stream until reincarnation completes.
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0c1625]/70 p-4">
              <div className="font-mono text-lg font-bold text-[#f6c959] tabular-nums">
                34.6 / min
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#f2f6fb]">
                Active / Resting Brave Mana
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
                Working or hut-resting Braves earn almost 4× more mana than idle standing units (9.1/min).
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0c1625]/70 p-4">
              <div className="font-mono text-lg font-bold text-[#f6c959] tabular-nums">
                11.3 / min
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#f2f6fb]">
                Active Warrior / Firewarrior
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
                Keep fighters moving or patrolling — idle followers fall back down to 9.1/min.
              </p>
            </div>
          </div>

          {/* The Dismantle Trick (Real Wood Salvage Economy) */}
          <article className="rounded-2xl border border-[#d6ae55]/30 bg-[#0c1625]/82 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f6c959]/30 bg-[#070d16] p-1">
                  <img
                    src="/spellpanel/build.png"
                    alt=""
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <h4 className="font-display text-base font-bold text-[#f7f9fc]">
                    The Dismantle Trick (Instant Wood Salvage)
                  </h4>
                  <p className="mt-0.5 text-xs text-[#a1a1aa]">
                    Click a selected hut’s Dismantle button twice within 4s (or click the broken-hut icon on hover).
                  </p>
                </div>
              </div>
              <div className="text-[11px] font-medium text-[#f6c959] tabular-nums sm:text-right">
                Unfinished: 100% refund
                <span className="mx-1.5 text-[#6e8299]" aria-hidden="true">·</span>
                Finished: Cost − 1 + stacked wood
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 md:grid-cols-2 lg:grid-cols-4 text-xs leading-relaxed">
              <div>
                <div className="font-display font-semibold text-[#f2f6fb]">
                  01. Recycle Wood Anywhere
                </div>
                <p className="mt-1 text-[#cfd9e5]">
                  A completed Small Hut (3 wood) drops 2 wood, Guard Tower (5 wood) drops 4, and Warrior / Firewarrior Huts (8 wood) drop 7 — plus every extra log stacked out front.
                </p>
              </div>
              <div>
                <div className="font-display font-semibold text-[#f2f6fb]">
                  02. Clean Stalled Blueprints
                </div>
                <p className="mt-1 text-[#cfd9e5]">
                  Unfinished building frames refund 100% of delivered wood. Dismantle bad placements right away to free up flat ground for Lv.3 Hut grids or crest towers.
                </p>
              </div>
              <div>
                <div className="font-display font-semibold text-[#f2f6fb]">
                  03. Emergency Unit Eject
                </div>
                <p className="mt-1 text-[#cfd9e5]">
                  Dismantling releases every occupant at the doorway instantly — handy for freeing trapped Braves or repositioning your Shaman when a hut is about to fall.
                </p>
              </div>
              <div>
                <div className="font-display font-semibold text-[#f2f6fb]">
                  04. Deny Enemy Raids
                </div>
                <p className="mt-1 text-[#cfd9e5]">
                  When a forward hut or tower is doomed to Firestorm or Warriors, dismantle it early to salvage the wood pile for your next build instead of losing it completely.
                </p>
              </div>
            </div>
          </article>

          {/* Full Spell Reference Cheat Sheet */}
          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0c1625]/76">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-[#8ba0b8]">
                  <th className="px-4 py-3 font-medium">Spell</th>
                  <th className="px-4 py-3 font-medium">Key</th>
                  <th className="px-4 py-3 font-medium">Mana</th>
                  <th className="px-4 py-3 font-medium">Range</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Best Tactical Use</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] tabular-nums">
                {SPELL_DEFINITIONS.map((spell) => (
                  <tr key={spell.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={SPELL_ICON_BY_ID[spell.id]}
                          alt=""
                          className="h-7 w-7 rounded border border-white/10 bg-[#070d16] object-contain p-0.5"
                        />
                        <div>
                          <div className="font-display font-semibold text-[#f2f6fb]">
                            {spell.name}
                          </div>
                          <div className="text-[10.5px] text-[#8ba0b8]">
                            &ldquo;{spell.incantation}&rdquo;
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#f6c959]">
                      {spell.hotkey}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#e6edf5]">
                      {spell.displayManaCost.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#cfd9e5]">
                      {spell.rangeDisplay}
                    </td>
                    <td className="px-4 py-2.5 text-[#a1a1aa]">
                      {spell.durationDisplay}
                    </td>
                    <td className="px-4 py-2.5 text-[#cfd9e5]">
                      {SPELL_BEST_USE[spell.id]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ============ HIGH-SKILL COMBAT & SPECIAL MODES ============ */}
      {show('combat') && (
        <section className="space-y-5">
          <div className="flex items-center gap-3">
            <Swords className="h-5 w-5 text-[#f6c959]" />
            <div>
              <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
                High-Skill Combat &amp; New Game Modes
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                Exclusive tactical tools that separate veterans in Populous: The Gods Are Watching.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 p-5 space-y-2">
              <div className="flex items-center gap-2.5">
                <Shield className="h-4 w-4 text-[#f6c959]" />
                <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                  Spell Parry Timing
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#cfd9e5]">
                Watch enemy Shamans closely before lethal bolts or blasts land. Triggering your
                Spell Parry in time negates incoming hostile magic and protects high-value pushes,
                turning lost fights into immediate counter-attacks.
              </p>
            </article>

            <article className="rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 p-5 space-y-2">
              <div className="flex items-center gap-2.5">
                <Crown className="h-4 w-4 text-[#f6c959]" />
                <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                  Call to Arms &amp; Circle Patrol
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#cfd9e5]">
                Sound the tribal war-horn (Call to Arms) to rally idle defenders immediately, or
                toggle Circle Patrol so your guards sweep around your Shaman and generate active
                mana instead of idling at 9.1/min.
              </p>
            </article>

            <article className="rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 p-5 space-y-2">
              <div className="flex items-center gap-2.5">
                <Flame className="h-4 w-4 text-[#f6c959]" />
                <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                  Hut 6: Daily Armageddon Boss Tips
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#cfd9e5]">
                All allies unite (Teams 1, 3–8) against the Elder Shaman (Team 2). Use
                narrow sculptable causeways to drop boss wave attackers with Flatten or Erode, keep
                your Shaman alive for mana, and focus down the Elder Temple before the
                10:00 timer hits zero.
              </p>
            </article>

            <article className="rounded-2xl border border-white/[0.08] bg-[#0c1625]/76 p-5 space-y-2">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-[#f6c959]" />
                <h4 className="font-display text-sm font-bold text-[#f2f6fb]">
                  Hut 8: Shaman’s Rift MOBA
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#cfd9e5]">
                Play lanes, pressure towers, and contest the 3D Elder Dragon boss inside the
                Matchmaker village’s experimental MOBA arena — ideal for quick competitive duels
                between full 8-player skirmishes.
              </p>
            </article>
          </div>
        </section>
      )}

      {/* ============ CONTROLS & SHORTCUTS ============ */}
      {show('controls') && (
        <section className="space-y-5">
          <div className="flex items-center gap-3">
            <Keyboard className="h-5 w-5 text-[#f6c959]" />
            <div>
              <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
                Controls &amp; Keyboard Shortcuts
              </h3>
              <p className="text-xs text-[#a1a1aa]">
                Customize any spell key inside Matchmaker → Options → Spell Hotkeys.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0c1625]/76">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-[#8ba0b8]">
                  <th className="px-5 py-3 font-medium">Input</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {CONTROLS_LIST.map((row) => (
                  <tr key={row.keyLabel} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-bold text-[#f6c959]">
                      {row.keyLabel}
                    </td>
                    <td className="px-5 py-3 font-display font-semibold text-[#f2f6fb]">
                      {row.action}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#a1a1aa]">
                      {row.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ============ CLOSING CTA ============ */}
      <section className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-[#d6ae55]/30 bg-[#0c1625]/85 p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-1">
          <h3 className="font-display text-xl font-bold text-[#f7f9fc]">
            Put These Tricks Into Practice
          </h3>
          <p className="text-xs text-[#a1a1aa] sm:text-sm">
            Test openings peacefully against AI in the Campaign, or join a live village hut right now.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onEnterMatchmaker}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#f6c959]/70 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-5 py-2.5 text-sm font-bold text-[#10141c] shadow-[0_8px_24px_rgba(246,201,89,0.28)] transition-[filter] hover:brightness-110"
          >
            <span>{primaryCtaLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenCampaign}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-[#eef4fa] transition-colors hover:border-white/30 hover:bg-white/[0.12]"
          >
            <span>Practice in Campaign</span>
          </button>
        </div>
      </section>
    </div>
  );
}
