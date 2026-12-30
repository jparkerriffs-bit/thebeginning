import { type FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  FORUM_CATEGORIES,
  type ForumCategoryId,
  type ForumPostRecord,
  type ForumReplyRecord,
} from '../services/communityService';
import type { LobbyPlayer } from '../services/lobbyService';
import { RankIcon } from './RankIcon';

interface ForumPageProps {
  profile: LobbyPlayer | null;
  isCreator: boolean;
  posts: ForumPostRecord[];
  selectedPost: ForumPostRecord | null;
  replies: ForumReplyRecord[];
  loading: boolean;
  loadingReplies: boolean;
  busy: boolean;
  onSelectPost: (post: ForumPostRecord | null) => void;
  onCreateTopic: (params: {
    category: ForumCategoryId;
    title: string;
    body: string;
  }) => Promise<boolean>;
  onPostReply: (body: string) => Promise<boolean>;
  onDeletePost: (post: ForumPostRecord) => Promise<void>;
  onDeleteReply: (postId: string, reply: ForumReplyRecord) => Promise<void>;
  onGoToMatchmaker: () => void;
}

function formatTimestamp(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return 'Just now';
  }
  try {
    return ts.toDate().toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function ForumPage({
  profile,
  isCreator,
  posts,
  selectedPost,
  replies,
  loading,
  loadingReplies,
  busy,
  onSelectPost,
  onCreateTopic,
  onPostReply,
  onDeletePost,
  onDeleteReply,
  onGoToMatchmaker,
}: ForumPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<
    ForumCategoryId | 'All'
  >('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [topicCategory, setTopicCategory] =
    useState<ForumCategoryId>('General');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicBody, setTopicBody] = useState('');
  const [replyDraft, setReplyDraft] = useState('');

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (categoryFilter !== 'All' && post.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.body.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q)
      );
    });
  }, [posts, categoryFilter, searchQuery]);

  const handleSubmitTopic = async (event: FormEvent) => {
    event.preventDefault();
    const created = await onCreateTopic({
      category: topicCategory,
      title: topicTitle,
      body: topicBody,
    });
    if (created) {
      setTopicTitle('');
      setTopicBody('');
      setComposerOpen(false);
    }
  };

  const handleSubmitReply = async (event: FormEvent) => {
    event.preventDefault();
    const sent = await onPostReply(replyDraft);
    if (sent) {
      setReplyDraft('');
    }
  };

  if (selectedPost) {
    const canDeleteThread =
      Boolean(profile) &&
      (profile?.uid === selectedPost.authorUid || isCreator);

    return (
      <div className="space-y-6 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectPost(null)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-[#0f1a2a] px-3.5 py-2 text-xs font-semibold text-[#dbe5f0] hover:border-[#f6c959]/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Forum</span>
          </button>

          {canDeleteThread && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onDeletePost(selectedPost)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Topic</span>
            </button>
          )}
        </div>

        {/* Thread Body */}
        <article className="space-y-4 rounded-2xl border border-[#d6ae55]/30 bg-[#0b1320]/92 p-6 shadow-xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9cb0c7]">
            <span className="font-semibold text-[#f6c959]">
              {selectedPost.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatTimestamp(selectedPost.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {selectedPost.replyCount}{' '}
              {selectedPost.replyCount === 1 ? 'reply' : 'replies'}
            </span>
          </div>

          <h2 className="font-display text-2xl font-bold text-[#f7f4eb]">
            {selectedPost.title}
          </h2>

          <div className="flex items-center gap-2.5 border-y border-white/8 py-3">
            <RankIcon iconId={selectedPost.authorIconId} size={20} />
            <span className="text-xs font-semibold text-[#eef4fa]">
              {selectedPost.authorClanTag
                ? `[${selectedPost.authorClanTag}] `
                : ''}
              {selectedPost.authorName}
            </span>
            <span aria-hidden="true" className="text-xs text-[#60758c]">
              ·
            </span>
            <span className="text-xs text-[#95a9bf]">
              {selectedPost.authorRank}
            </span>
          </div>

          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#d4dfec]">
            {selectedPost.body}
          </p>
        </article>

        {/* Replies List */}
        <section className="space-y-4 rounded-2xl border border-white/12 bg-[#0b1320]/86 p-6">
          <h3 className="font-display text-base font-bold text-[#f7f4eb]">
            Replies ({replies.length})
          </h3>

          {loadingReplies ? (
            <p className="py-6 text-center text-xs text-[#95a9bf]">
              Loading replies...
            </p>
          ) : replies.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#95a9bf]">
              No replies yet. Start the conversation below.
            </p>
          ) : (
            <div className="divide-y divide-white/8">
              {replies.map((reply) => {
                const canDeleteReply =
                  Boolean(profile) &&
                  (profile?.uid === reply.authorUid || isCreator);
                return (
                  <div key={reply.id} className="space-y-2 py-4 first:pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <RankIcon iconId={reply.authorIconId} size={18} />
                        <span className="font-semibold text-[#eef4fa]">
                          {reply.authorClanTag
                            ? `[${reply.authorClanTag}] `
                            : ''}
                          {reply.authorName}
                        </span>
                        <span aria-hidden="true" className="text-[#60758c]">
                          ·
                        </span>
                        <span className="text-[#95a9bf]">
                          {reply.authorRank}
                        </span>
                        <span aria-hidden="true" className="text-[#60758c]">
                          ·
                        </span>
                        <span className="text-[#8297ae]">
                          {formatTimestamp(reply.createdAt)}
                        </span>
                      </div>
                      {canDeleteReply && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void onDeleteReply(selectedPost.id, reply)
                          }
                          aria-label="Delete reply"
                          className="cursor-pointer rounded p-1 text-[#8da1b8] hover:bg-rose-950/50 hover:text-rose-200 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#cfdbe8]">
                      {reply.body}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Reply Composer */}
          {profile ? (
            <form
              onSubmit={handleSubmitReply}
              className="space-y-3 border-t border-white/10 pt-4"
            >
              <textarea
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                maxLength={800}
                rows={3}
                required
                placeholder="Write a reply (max 800 characters)..."
                className="w-full resize-y rounded-xl border border-white/15 bg-[#09111d] px-3.5 py-2.5 text-xs leading-relaxed text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/60 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#8095ac]">
                  {replyDraft.length} / 800
                </span>
                <button
                  type="submit"
                  disabled={busy || !replyDraft.trim()}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-4 py-2 text-xs font-bold text-[#10151f] hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{busy ? 'Posting...' : 'Post Reply'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-[#9cb0c7]">
              <span>Sign in inside Matchmaker to post replies.</span>
              <button
                type="button"
                onClick={onGoToMatchmaker}
                className="cursor-pointer rounded-lg border border-[#f6c959]/55 bg-[#f6c959]/15 px-3 py-1.5 font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
              >
                Sign In via Matchmaker
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Forum Header */}
      <section className="rounded-2xl border border-[#d6ae55]/30 bg-[#0b1320]/92 p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#9cb0c7]">
              <span>Matchmaker Community</span>
              <span aria-hidden="true">·</span>
              <span>
                {posts.length} {posts.length === 1 ? 'Topic' : 'Topics'}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#f7f4eb] sm:text-3xl">
              Community Forum
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[#b9c8d9]">
              Organize matches, share spell combos and build orders, recruit for
              your clan, discuss custom maps, and report feedback directly with
              other players.
            </p>
          </div>

          {profile ? (
            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#f6c959]/75 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-4 py-2 text-xs font-bold text-[#10151f] shadow-md hover:brightness-110"
            >
              {composerOpen ? (
                <>
                  <X className="h-4 w-4" />
                  <span>Close Composer</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>New Topic</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToMatchmaker}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#f6c959]/60 bg-[#f6c959]/15 px-4 py-2 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
            >
              <span>Sign In to Post</span>
            </button>
          )}
        </div>

        {/* New Topic Composer */}
        {profile && composerOpen && (
          <form
            onSubmit={handleSubmitTopic}
            className="mt-5 space-y-3 border-t border-white/10 pt-5"
          >
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <select
                value={topicCategory}
                onChange={(e) =>
                  setTopicCategory(e.target.value as ForumCategoryId)
                }
                aria-label="Topic category"
                className="rounded-lg border border-white/15 bg-[#09111d] px-3 py-2 text-xs text-[#eef4fa] focus:border-[#f6c959]/60 focus:outline-none"
              >
                {FORUM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                maxLength={80}
                required
                placeholder="Topic title (max 80 characters)"
                className="rounded-lg border border-white/15 bg-[#09111d] px-3.5 py-2 text-xs text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/60 focus:outline-none"
              />
            </div>

            <textarea
              value={topicBody}
              onChange={(e) => setTopicBody(e.target.value)}
              maxLength={1500}
              rows={5}
              required
              placeholder="Write your discussion post (max 1500 characters)..."
              className="w-full resize-y rounded-lg border border-white/15 bg-[#09111d] px-3.5 py-2.5 text-xs leading-relaxed text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/60 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#8095ac]">
                {topicBody.length} / 1500
              </span>
              <button
                type="submit"
                disabled={busy || !topicTitle.trim() || !topicBody.trim()}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#f6c959] px-4 py-2 text-xs font-bold text-[#10151f] hover:brightness-110 disabled:opacity-50"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{busy ? 'Publishing...' : 'Publish Topic'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar & Search */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div
            role="tablist"
            aria-label="Forum categories"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#08101b] p-1"
          >
            {(['All', ...FORUM_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(cat)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#f6c959]/20 text-[#ffe8ad]'
                      : 'text-[#9cb0c7] hover:bg-white/6 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#768ba3]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics..."
              className="w-full rounded-lg border border-white/12 bg-[#08101b] py-1.5 pl-8 pr-3 text-xs text-[#eef4fa] placeholder:text-[#70859c] focus:border-[#f6c959]/55 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Topics List */}
      <section className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b1320]/88 shadow-xl">
        {loading ? (
          <p className="px-6 py-12 text-center text-xs text-[#95a9bf]">
            Loading forum discussions...
          </p>
        ) : !profile && posts.length === 0 ? (
          <div className="space-y-3 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#eef4fa]">
              Sign in inside Matchmaker to view and join forum discussions
            </p>
            <button
              type="button"
              onClick={onGoToMatchmaker}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#f6c959]/60 bg-[#f6c959]/15 px-4 py-2 text-xs font-semibold text-[#ffe8ad] hover:bg-[#f6c959]/25"
            >
              Open Matchmaker Sign-In
            </button>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="space-y-2 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#eef4fa]">
              No topics match this filter yet
            </p>
            <p className="text-xs text-[#95a9bf]">
              Start the first discussion in this category using the New Topic
              button above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/8">
            {visiblePosts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onSelectPost(post)}
                className="flex w-full cursor-pointer items-start justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-white/[0.035]"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[#95a9bf]">
                    <span className="font-semibold text-[#f6c959]">
                      {post.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 text-[#d4dfec]">
                      <RankIcon iconId={post.authorIconId} size={16} />
                      <span>
                        {post.authorClanTag ? `[${post.authorClanTag}] ` : ''}
                        {post.authorName}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestamp(post.createdAt)}</span>
                  </div>
                  <h3 className="truncate font-display text-base font-bold text-[#f7f4eb]">
                    {post.title}
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#a8bacd]">
                    {post.body}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end justify-center pt-1 text-right">
                  <span className="font-mono text-sm font-bold tabular-nums text-[#f6d98a]">
                    {post.replyCount}
                  </span>
                  <span className="text-[11px] text-[#8397ae]">
                    {post.replyCount === 1 ? 'reply' : 'replies'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
