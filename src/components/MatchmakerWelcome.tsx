import { type FormEvent, useState } from 'react';
import {
  ArrowRight,
  MessageSquare,
  Newspaper,
  Plus,
  Shield,
  Sliders,
  Swords,
  X,
} from 'lucide-react';
import type { LobbyPlayer } from '../services/lobbyService';
import type { NewsTagId, SiteNewsRecord } from '../services/communityService';
import { RankIcon } from './RankIcon';
import { ResolutionSelector } from './ResolutionSelector';

interface MatchmakerWelcomeProps {
  profile: LobbyPlayer | null;
  isCreator: boolean;
  news: SiteNewsRecord[];
  forumCount: number;
  clanCount: number;
  busy: boolean;
  onEnterMatchmaker: () => void;
  onOpenForum: () => void;
  onOpenClans: () => void;
  onOpenTraining: () => void;
  onPublishNews: (params: {
    tag: NewsTagId;
    title: string;
    summary: string;
    body: string;
  }) => Promise<boolean>;
}

const NEWS_TAGS: ReadonlyArray<NewsTagId> = [
  'Announcement',
  'Patch',
  'Tournament',
  'Community',
];

const ARENA_MODES: ReadonlyArray<{
  code: string;
  title: string;
  detail: string;
}> = [
  {
    code: '01',
    title: '8-Player Village Huts',
    detail:
      'Host or join open huts in the 3D village, pick alliance teams or free-for-all, and launch into spherical battles.',
  },
  {
    code: '02',
    title: 'Ranked Clan Wars',
    detail:
      'Equip your approved [TAG] in Clans and team up inside a hut to climb the clan standings together.',
  },
  {
    code: '03',
    title: 'Hut 6 · Daily Armageddon',
    detail:
      'Daily seeded co-op boss raid against the Elder Shaman and obsidian temple with a 10-minute speedrun leaderboard.',
  },
  {
    code: '04',
    title: 'Hut 8 · Shaman’s Rift',
    detail:
      'Enter the glowing northern rift portal for fast-paced arena skirmishes and Elder Dragon encounters.',
  },
];

function formatNewsDate(record: SiteNewsRecord): string {
  const ts = record.createdAt;
  if (!ts || typeof ts.toDate !== 'function') {
    return 'Latest';
  }
  try {
    return ts.toDate().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Latest';
  }
}

export function MatchmakerWelcome({
  profile,
  isCreator,
  news,
  forumCount,
  clanCount,
  busy,
  onEnterMatchmaker,
  onOpenForum,
  onOpenClans,
  onOpenTraining,
  onPublishNews,
}: MatchmakerWelcomeProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [tag, setTag] = useState<NewsTagId>('Announcement');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');

  const handleSubmitDispatch = async (event: FormEvent) => {
    event.preventDefault();
    const ok = await onPublishNews({ tag, title, summary, body });
    if (ok) {
      setTitle('');
      setSummary('');
      setBody('');
      setComposerOpen(false);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* 1. Desktop Commander Command Deck Hero (distinct from website showcase) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#d6ae55]/35 bg-[#0a121f] shadow-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-28"
          style={{
            backgroundImage: "url('/assets/aistudio/image_33b8f4bd.png')",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070d16] via-[#0a121f]/92 to-[#0a121f]/75"
        />

        <div className="relative grid gap-6 p-6 md:p-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] lg:items-end">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#b5c4d6]">
              <span>Matchmaker Command Hub</span>
              <span aria-hidden="true">·</span>
              <span>{clanCount} Clans</span>
              <span aria-hidden="true">·</span>
              <span>{forumCount} Forum Topics</span>
            </div>

            {profile ? (
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#f6c959]/45 bg-[#0e1928]">
                  <RankIcon iconId={profile.iconId} size={30} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#9fb3c8]">
                    Welcome back, {profile.rank}
                  </p>
                  <h2 className="truncate font-display text-2xl font-bold tracking-tight text-[#f7f4eb] sm:text-3xl">
                    {profile.clanTag ? `[${profile.clanTag}] ` : ''}
                    {profile.displayName}
                  </h2>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs font-medium text-[#9fb3c8]">
                  Populous: The Gods Are Watching · Desktop Matchmaker
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#f7f4eb] sm:text-3xl">
                  Ready for the Next Battle
                </h2>
              </div>
            )}

            <p className="max-w-xl text-sm leading-relaxed text-[#c6d3e3]">
              Step directly into the 3D Matchmaker Village to host or join
              8-player matches, catch up on live patch dispatches, or coordinate
              strategies and clan recruitment in the Community Forum.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onEnterMatchmaker}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#f6c959]/75 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-5 py-2.5 text-sm font-bold text-[#10151f] shadow-[0_8px_24px_rgba(246,201,89,0.24)] transition-[filter] hover:brightness-110"
              >
                <Swords className="h-4 w-4 shrink-0" />
                <span>Enter Matchmaker Village</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onOpenForum}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-white/18 bg-[#121e30]/90 px-4 py-2.5 text-xs font-semibold text-[#e6edf5] transition-colors hover:border-[#f6c959]/50 hover:text-white"
              >
                <MessageSquare className="h-4 w-4 text-[#f6c959]" />
                <span>Open Forum</span>
              </button>
              <button
                type="button"
                onClick={onOpenClans}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-white/18 bg-[#121e30]/90 px-4 py-2.5 text-xs font-semibold text-[#e6edf5] transition-colors hover:border-[#f6c959]/50 hover:text-white"
              >
                <Shield className="h-4 w-4 text-[#f6c959]" />
                <span>Clans</span>
              </button>
            </div>
          </div>

          {/* Right Quick Graphics & Controls Card */}
          <div className="space-y-3 rounded-xl border border-white/12 bg-[#0b1422]/90 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#f6c959]" />
                <h3 className="font-display text-sm font-bold text-[#f7f4eb]">
                  Client Performance &amp; Shortcuts
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenTraining}
                className="cursor-pointer text-[11px] font-semibold text-[#f6d98a] underline-offset-4 hover:underline"
              >
                Training Education
              </button>
            </div>
            <ResolutionSelector compact />
            <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 px-1 text-[11px]">
              <div>
                <kbd className="font-mono font-semibold text-[#ffe8ad]">
                  Esc
                </kbd>
                <p className="text-[#94a8be]">In-Game Options</p>
              </div>
              <div>
                <kbd className="font-mono font-semibold text-[#ffe8ad]">
                  F11
                </kbd>
                <p className="text-[#94a8be]">Fullscreen</p>
              </div>
              <div>
                <kbd className="font-mono font-semibold text-[#ffe8ad]">
                  Ctrl+Shift+O
                </kbd>
                <p className="text-[#94a8be]">Ultra HD Toggle</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Dispatches (left) + Matchmaker Modes (right) */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.95fr)]">
        {/* Official Dispatches & Patch Notes */}
        <div className="space-y-4 rounded-2xl border border-white/12 bg-[#0b1320]/88 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2.5">
              <Newspaper className="h-4 w-4 text-[#f6c959]" />
              <div>
                <h3 className="font-display text-lg font-bold text-[#f7f4eb]">
                  Matchmaker Dispatches &amp; Updates
                </h3>
                <p className="text-xs text-[#95a9bf]">
                  Live announcements and release notes for desktop players
                </p>
              </div>
            </div>
            {isCreator && (
              <button
                type="button"
                onClick={() => setComposerOpen((prev) => !prev)}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#f6c959]/55 bg-[#f6c959]/15 px-3 py-1.5 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
              >
                {composerOpen ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Post Dispatch</span>
                  </>
                )}
              </button>
            )}
          </div>

          {isCreator && composerOpen && (
            <form
              onSubmit={handleSubmitDispatch}
              className="space-y-3 rounded-xl border border-[#f6c959]/30 bg-[#0e1929] p-4"
            >
              <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                <select
                  value={tag}
                  onChange={(e) => setTag(e.target.value as NewsTagId)}
                  aria-label="Dispatch category"
                  className="rounded-lg border border-white/15 bg-[#09111d] px-3 py-2 text-xs text-[#eef4fa] focus:border-[#f6c959]/60 focus:outline-none"
                >
                  {NEWS_TAGS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  required
                  placeholder="Dispatch headline (max 80 chars)"
                  className="rounded-lg border border-white/15 bg-[#09111d] px-3 py-2 text-xs text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/60 focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                maxLength={180}
                required
                placeholder="One-line summary (max 180 chars)"
                className="w-full rounded-lg border border-white/15 bg-[#09111d] px-3 py-2 text-xs text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/60 focus:outline-none"
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={2000}
                rows={4}
                required
                placeholder="Write announcement details..."
                className="w-full resize-y rounded-lg border border-white/15 bg-[#09111d] px-3 py-2 text-xs leading-relaxed text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/60 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-lg bg-[#f6c959] px-4 py-2 text-xs font-bold text-[#10151f] hover:brightness-110 disabled:opacity-50"
                >
                  {busy ? 'Publishing...' : 'Publish Dispatch'}
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-white/8">
            {news.slice(0, 5).map((item) => (
              <article key={item.id} className="space-y-1.5 py-4 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[#95a9bf]">
                  <span className="font-semibold text-[#f6c959]">
                    {item.tag}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatNewsDate(item)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.authorName}</span>
                </div>
                <h4 className="font-display text-base font-bold text-[#f7f4eb]">
                  {item.title}
                </h4>
                <p className="text-xs leading-relaxed text-[#c6d3e3]">
                  {item.summary}
                </p>
                {item.body && item.body !== item.summary && (
                  <p className="pt-1 text-xs leading-relaxed text-[#9fb3c8]">
                    {item.body}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>

        {/* Active Matchmaker Modes */}
        <div className="space-y-4 rounded-2xl border border-white/12 bg-[#0b1320]/88 p-6">
          <div className="border-b border-white/10 pb-4">
            <h3 className="font-display text-lg font-bold text-[#f7f4eb]">
              Inside the Matchmaker Village
            </h3>
            <p className="text-xs text-[#95a9bf]">
              Every hut in the 3D village connects directly to live matches
            </p>
          </div>

          <ol className="divide-y divide-white/8">
            {ARENA_MODES.map((mode) => (
              <li key={mode.code} className="py-3.5 first:pt-1 last:pb-0">
                <p className="text-xs font-semibold text-[#f6d98a]">
                  {mode.code}. {mode.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#b8c7d8]">
                  {mode.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
