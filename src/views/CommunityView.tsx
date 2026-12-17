import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
  EmptyState,
  FieldLabel,
  LoadingRows,
  Modal,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

interface CommunityPost {
  id: number;
  userId: number;
  title: string;
  category: string;
  tags: string[];
  body: string;
  linkUrl: string;
  projectId: number | null;
  isPinned: boolean;
  createdAt: string;
  authorName: string;
  authorHeadline: string;
  authorUniversity: string;
  authorDegree: string;
  authorBranch: string;
  commentCount: number;
  isBookmarked: boolean;
}

interface CommunityComment {
  id: number;
  postId: number;
  userId: number;
  body: string;
  createdAt: string;
  authorName: string;
  authorHeadline: string;
  authorRole: string;
}

interface StudentProjectRef {
  id: number;
  title: string;
}

const CATEGORIES = [
  'All',
  'Discussion',
  'Question',
  'Project Share',
  'Placement Prep',
  'Hackathon Team',
  'Resource',
];

export function CommunityView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Active thread
  const [activePostId, setActivePostId] = useState<number | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [postCategory, setPostCategory] = useState('Discussion');
  const [tagsText, setTagsText] = useState('');
  const [body, setBody] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [userProjects, setUserProjects] = useState<StudentProjectRef[]>([]);
  const [creating, setCreating] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (query.trim()) params.set('q', query.trim());
      if (bookmarkedOnly && user) params.set('bookmarked', 'true');

      const res = await apiFetch<{ posts: CommunityPost[] }>(
        `/api/community?${params.toString()}`
      );
      setPosts(res.posts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load community.');
    } finally {
      setLoading(false);
    }
  }, [category, query, bookmarkedOnly, user]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const openCreateModal = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setCreateOpen(true);
    try {
      const res = await apiFetch<{ projects: StudentProjectRef[] }>('/api/projects');
      setUserProjects(res.projects);
    } catch {
      setUserProjects([]);
    }
  };

  const openThread = async (postId: number) => {
    if (activePostId === postId) {
      setActivePostId(null);
      return;
    }
    setActivePostId(postId);
    setLoadingComments(true);
    setReplyText('');
    try {
      const res = await apiFetch<{ comments: CommunityComment[] }>(
        `/api/community/${postId}`
      );
      setComments(res.comments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load replies.');
    } finally {
      setLoadingComments(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await apiFetch('/api/community', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category: postCategory,
          tags,
          body,
          linkUrl,
          projectId: projectId ? Number(projectId) : null,
        }),
      });
      setCreateOpen(false);
      setTitle('');
      setTagsText('');
      setBody('');
      setLinkUrl('');
      setProjectId('');
      setSuccess('Published post to Student Community.');
      await loadFeed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setCreating(false);
    }
  };

  const handleReply = async (e: React.FormEvent, postId: number) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!replyText.trim()) return;
    setSendingReply(true);
    setError('');
    try {
      const res = await apiFetch<{ comment: CommunityComment }>(
        `/api/community/${postId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ body: replyText.trim() }),
        }
      );
      setComments((prev) => [...prev, res.comment]);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p
        )
      );
      setReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleBookmark = async (postId: number) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    try {
      const res = await apiFetch<{ bookmarked: boolean }>(
        `/api/community/${postId}/bookmark`,
        { method: 'POST' }
      );
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, isBookmarked: res.bookmarked } : p
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bookmark.');
    }
  };

  const handleDeletePost = async (postId: number) => {
    try {
      await apiFetch(`/api/community/${postId}`, { method: 'DELETE' });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      if (activePostId === postId) setActivePostId(null);
      setSuccess('Post removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete post.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Peer Network · India Campus Builders"
        title="Student Community"
        subtitle="Ask placement & DSA questions, share shipped projects for peer review, find hackathon teammates, and bookmark study threads."
        action={
          <PrimaryButton type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Post
          </PrimaryButton>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
      <StatusBanner
        type="success"
        message={success}
        onDismiss={() => setSuccess('')}
      />

      <Panel tone="sand" className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1 rounded-md border border-[#D4CCB8] bg-white p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  category === cat
                    ? 'bg-[#115E59] text-white'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716C]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search posts, tags, authors..."
                className={`${inputClass} pl-9`}
                aria-label="Search community posts"
              />
            </div>
            {user ? (
              <SecondaryButton
                type="button"
                onClick={() => setBookmarkedOnly((v) => !v)}
                className={`px-3 py-2 text-xs ${
                  bookmarkedOnly ? 'border-[#115E59] bg-[#EEF6F4] text-[#115E59]' : ''
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                Saved
              </SecondaryButton>
            ) : null}
          </div>
        </div>
      </Panel>

      {loading ? (
        <LoadingRows count={4} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No community posts match your filter"
          description="Start a placement prep thread, ask an engineering question, or share a project build with fellow students."
          action={
            <PrimaryButton type="button" onClick={openCreateModal}>
              Create First Post
            </PrimaryButton>
          }
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const expanded = activePostId === post.id;
            const canDelete =
              user && (user.role === 'admin' || user.id === post.userId);
            return (
              <Panel key={post.id} className="space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#57534E]">
                      {post.isPinned ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#C2591C]">
                          <Pin className="h-3 w-3" />
                          PINNED
                        </span>
                      ) : null}
                      <span className="font-semibold text-[#115E59] uppercase">
                        {post.category}
                      </span>
                      <span>·</span>
                      <span>{post.authorName}</span>
                      {post.authorUniversity ? (
                        <>
                          <span>·</span>
                          <span>{post.authorUniversity}</span>
                        </>
                      ) : null}
                      <span>·</span>
                      <span className="tabular-nums">
                        {new Date(post.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                      {post.title}
                    </h2>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <SecondaryButton
                      type="button"
                      onClick={() => void handleBookmark(post.id)}
                      className={`px-2.5 py-1 text-xs ${
                        post.isBookmarked
                          ? 'border-[#115E59] bg-[#EEF6F4] text-[#115E59]'
                          : ''
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {post.isBookmarked ? 'Saved' : 'Save'}
                    </SecondaryButton>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => void handleDeletePost(post.id)}
                        className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                        aria-label={`Delete ${post.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <p className="whitespace-pre-line text-sm leading-relaxed text-[#3F3A36]">
                  {post.body}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DFD3] pt-3">
                  <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#78716C]">
                    {post.tags.length > 0 ? (
                      <span>{post.tags.map((t) => `#${t}`).join(' ')}</span>
                    ) : null}
                    {post.linkUrl ? (
                      <a
                        href={post.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-sans font-medium text-[#115E59] hover:underline"
                      >
                        Reference Link <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => void openThread(post.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#115E59] hover:underline"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="font-mono tabular-nums">
                      {post.commentCount}
                    </span>{' '}
                    {expanded ? 'Hide Discussion' : 'View & Reply'}
                  </button>
                </div>

                {expanded ? (
                  <div className="mt-3 space-y-3 rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-4">
                    {loadingComments ? (
                      <LoadingRows count={2} />
                    ) : comments.length === 0 ? (
                      <p className="text-xs text-[#57534E]">
                        No replies yet. Be the first student to respond.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E5DFD3]">
                        {comments.map((c) => (
                          <div key={c.id} className="py-2.5 first:pt-0 last:pb-0">
                            <p className="text-xs font-semibold text-[#1C1917]">
                              {c.authorName}{' '}
                              <span className="font-mono font-normal text-[#78716C]">
                                · {new Date(c.createdAt).toLocaleString()}
                              </span>
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm text-[#3F3A36]">
                              {c.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => void handleReply(e, post.id)}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={
                          user
                            ? 'Write a helpful reply...'
                            : 'Sign in to reply to this thread...'
                        }
                        className={inputClass}
                      />
                      <PrimaryButton
                        type="submit"
                        loading={sendingReply}
                        className="px-3.5 py-2 text-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Reply
                      </PrimaryButton>
                    </form>
                  </div>
                ) : null}
              </Panel>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Publish Community Post"
      >
        <form onSubmit={handleCreatePost} className="space-y-3.5">
          <div>
            <FieldLabel htmlFor="comm-title">Title</FieldLabel>
            <input
              id="comm-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="How are you preparing for product-based campus OAs?"
              className={inputClass}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="comm-cat">Category</FieldLabel>
              <select
                id="comm-cat"
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value)}
                className={inputClass}
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="comm-tags">Tags (comma separated)</FieldLabel>
              <input
                id="comm-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="dsa, internships, backend"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="comm-body">Message</FieldLabel>
            <textarea
              id="comm-body"
              rows={5}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share context, what you tried, or invite feedback on your build..."
              className={inputClass}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="comm-link">Reference URL (optional)</FieldLabel>
              <input
                id="comm-link"
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://github.com/..."
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="comm-proj">Attach Project (optional)</FieldLabel>
              <select
                id="comm-proj"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className={inputClass}
              >
                <option value="">None</option>
                {userProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton
              type="button"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={creating}>
              Publish Post
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
