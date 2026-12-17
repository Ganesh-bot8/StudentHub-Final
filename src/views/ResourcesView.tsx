import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Plus,
  Search,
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

interface ResourceItem {
  id: number;
  userId: number | null;
  title: string;
  category: string;
  resourceType: string;
  url: string;
  description: string;
  isGlobal: boolean;
}

interface ResourceProgress {
  resourceId: number;
  status: string;
}

interface DiscoveredLearningItem {
  id: string;
  providerKey: string;
  providerName: string;
  title: string;
  authorOrChannel: string;
  format: string;
  topic: string;
  difficulty: string;
  url: string;
  summary: string;
  metricsLabel: string;
  publishedAt: string;
}

interface ProviderSearchState {
  providerKey: string;
  status: 'ok' | 'needs_api_key' | 'disabled' | 'error';
  count: number;
  message?: string;
}

const DISCOVER_TOPICS = [
  'DSA Interview',
  'TypeScript React',
  'PostgreSQL',
  'System Design',
  'Python ML',
];

export function ResourcesView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [tab, setTab] = useState<'library' | 'discover'>('library');
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [progress, setProgress] = useState<ResourceProgress[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [resourceType, setResourceType] = useState('Documentation');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live Learning Hub discovery state
  const [discoverQuery, setDiscoverQuery] = useState('DSA Interview');
  const [discoverProvider, setDiscoverProvider] = useState<
    'all' | 'forem' | 'github' | 'stackexchange' | 'youtube'
  >('all');
  const [discoverItems, setDiscoverItems] = useState<DiscoveredLearningItem[]>([]);
  const [providerStates, setProviderStates] = useState<ProviderSearchState[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [hasSearchedDiscover, setHasSearchedDiscover] = useState(false);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  const loadResources = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        resources: ResourceItem[];
        progress: ResourceProgress[];
      }>('/api/resources');
      setResources(res.resources);
      setProgress(res.progress);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load resources.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadResources();
  }, [user?.id]);

  const runDiscovery = async (
    nextQuery = discoverQuery,
    nextProvider = discoverProvider
  ) => {
    setDiscoverLoading(true);
    setError('');
    setHasSearchedDiscover(true);
    try {
      const params = new URLSearchParams({
        q: nextQuery.trim() || 'dsa interview',
        provider: nextProvider,
      });
      const res = await apiFetch<{
        query: string;
        items: DiscoveredLearningItem[];
        providers: ProviderSearchState[];
      }>(`/api/resources/discover?${params.toString()}`);
      setDiscoverItems(res.items);
      setProviderStates(res.providers);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to search external learning providers.'
      );
    } finally {
      setDiscoverLoading(false);
    }
  };

  const handleOpenDiscover = () => {
    setTab('discover');
    if (!hasSearchedDiscover) {
      void runDiscovery(discoverQuery, discoverProvider);
    }
  };

  const categories = [
    'All',
    ...Array.from(new Set(resources.map((r) => r.category))),
  ];

  const savedUrls = new Set(resources.map((r) => r.url));

  const getStatus = (id: number) =>
    progress.find((p) => p.resourceId === id)?.status || '';

  const toggleCompleted = async (id: number) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const nextStatus = getStatus(id) === 'completed' ? 'saved' : 'completed';
    setProgress((prev) => [
      ...prev.filter((p) => p.resourceId !== id),
      { resourceId: id, status: nextStatus },
    ]);

    try {
      await apiFetch(`/api/resources/${id}/progress`, {
        method: 'POST',
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update status.'
      );
      void loadResources();
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ resource: ResourceItem }>('/api/resources', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          resourceType,
          url,
          description,
        }),
      });
      setResources((prev) => [res.resource, ...prev]);
      setModalOpen(false);
      setTitle('');
      setUrl('');
      setDescription('');
      setSuccess(`Saved "${res.resource.title}" to your library.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to add resource.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDiscovered = async (item: DiscoveredLearningItem) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setSavingItemId(item.id);
    setError('');
    try {
      const res = await apiFetch<{ resource: ResourceItem }>('/api/resources', {
        method: 'POST',
        body: JSON.stringify({
          title: item.title.slice(0, 140),
          category: item.topic || 'General',
          resourceType: item.format || 'Article',
          url: item.url,
          description: `${item.providerName} · ${item.authorOrChannel}${item.summary ? ` — ${item.summary}` : ''}`.slice(
            0,
            400
          ),
        }),
      });
      setResources((prev) => [res.resource, ...prev]);
      setSuccess(`Saved "${res.resource.title}" to Curated Library.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save resource.'
      );
    } finally {
      setSavingItemId(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/resources/${id}`, { method: 'DELETE' });
      setResources((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete resource.'
      );
    }
  };

  const filtered = resources.filter((r) => {
    const matchesCat =
      categoryFilter === 'All' || r.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning Hub"
        title="Learning Resources"
        subtitle="Official technical documentation, live articles, repositories, and Q&A from public developer APIs alongside your study bookmarks."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border border-[#D4CCB8] bg-[#F3EFE8] p-1">
              <button
                type="button"
                onClick={() => setTab('library')}
                className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'library'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Curated Library ({resources.length})
              </button>
              <button
                type="button"
                onClick={handleOpenDiscover}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'discover'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Compass className="h-3.5 w-3.5 text-[#115E59]" />
                Discover Live
              </button>
            </div>
            <PrimaryButton
              type="button"
              onClick={() => (user ? setModalOpen(true) : onOpenAuth())}
            >
              <Plus className="h-4 w-4" />
              Add Resource
            </PrimaryButton>
          </div>
        }
      />

      <StatusBanner
        type="error"
        message={error}
        onDismiss={() => setError('')}
      />
      <StatusBanner
        type="success"
        message={success}
        onDismiss={() => setSuccess('')}
      />

      {tab === 'discover' ? (
        <div className="space-y-5">
          <Panel tone="sand" className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runDiscovery(discoverQuery, discoverProvider);
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716C]" />
                <input
                  type="search"
                  value={discoverQuery}
                  onChange={(e) => setDiscoverQuery(e.target.value)}
                  placeholder="Search React, DSA, PostgreSQL, Spring Boot..."
                  className={`${inputClass} pl-9`}
                  aria-label="Search live developer resources"
                />
              </div>
              <select
                aria-label="Filter provider"
                value={discoverProvider}
                onChange={(e) => {
                  const next = e.target.value as
                    | 'all'
                    | 'forem'
                    | 'github'
                    | 'stackexchange'
                    | 'youtube';
                  setDiscoverProvider(next);
                  void runDiscovery(discoverQuery, next);
                }}
                className={`${inputClass} sm:w-52`}
              >
                <option value="all">All Live Providers</option>
                <option value="forem">DEV / Forem Articles</option>
                <option value="github">GitHub Repositories</option>
                <option value="stackexchange">Stack Overflow Q&amp;A</option>
                <option value="youtube">YouTube Lectures</option>
              </select>
              <PrimaryButton type="submit" loading={discoverLoading}>
                Search Providers
              </PrimaryButton>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#57534E]">Quick topics:</span>
              {DISCOVER_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setDiscoverQuery(topic);
                    void runDiscovery(topic, discoverProvider);
                  }}
                  className="rounded border border-[#D4CCB8] bg-white px-2.5 py-0.5 text-xs text-[#1C1917] hover:border-[#115E59] hover:text-[#115E59]"
                >
                  {topic}
                </button>
              ))}
            </div>

            {providerStates.length > 0 ? (
              <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[#E5DFD3] pt-2.5 text-xs text-[#57534E]">
                {providerStates.map((p) => (
                  <span key={p.providerKey} className="font-mono tabular-nums">
                    {p.providerKey}:{' '}
                    {p.status === 'ok' ? (
                      <strong className="text-[#115E59]">{p.count} live</strong>
                    ) : p.status === 'needs_api_key' ? (
                      <span className="text-[#C2591C]">
                        needs YOUTUBE_API_KEY
                      </span>
                    ) : (
                      <span className="text-[#78716C]">{p.status}</span>
                    )}
                  </span>
                ))}
              </div>
            ) : null}
          </Panel>

          {discoverLoading ? (
            <LoadingRows count={4} />
          ) : discoverItems.length === 0 ? (
            <EmptyState
              title="No live results found"
              description="Try another topic keyword or switch provider filters."
            />
          ) : (
            <div className="divide-y divide-[#E5DFD3] rounded-lg border border-[#E5DFD3] bg-white">
              {discoverItems.map((item) => {
                const alreadySaved = savedUrls.has(item.url);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-display text-base font-semibold text-[#1C1917] hover:text-[#115E59]"
                        >
                          {item.title}
                        </a>
                        <span className="font-mono text-[11px] font-semibold text-[#115E59] uppercase">
                          {item.providerName} · {item.format}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-[#57534E] tabular-nums">
                        {item.authorOrChannel}
                        {item.metricsLabel ? ` · ${item.metricsLabel}` : ''}
                      </p>
                      {item.summary ? (
                        <p className="max-w-2xl text-sm leading-relaxed text-[#57534E]">
                          {item.summary}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
                      >
                        Open
                        <ExternalLink className="h-3.5 w-3.5 text-[#115E59]" />
                      </a>
                      <PrimaryButton
                        type="button"
                        disabled={alreadySaved}
                        loading={savingItemId === item.id}
                        onClick={() => void handleSaveDiscovered(item)}
                        className="px-3 py-1.5 text-xs"
                      >
                        {alreadySaved ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            In Library
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            Save to Library
                          </>
                        )}
                      </PrimaryButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    categoryFilter === cat
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter resources..."
              className={`${inputClass} sm:max-w-xs`}
            />
          </div>

          {loading ? (
            <LoadingRows count={4} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching resources"
              description="Try clearing your search filter, explore Discover Live, or add a new study link."
            />
          ) : (
            <Panel className="overflow-x-auto p-0">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5DFD3] bg-[#F3EFE8] text-xs font-semibold text-[#57534E]">
                    <th className="px-4 py-3">Resource</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]">
                  {filtered.map((item) => {
                    const completed = getStatus(item.id) === 'completed';
                    return (
                      <tr key={item.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-4 py-3.5">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-[#1C1917] hover:text-[#115E59]"
                          >
                            {item.title}
                            <ExternalLink className="h-3.5 w-3.5 text-[#78716C]" />
                          </a>
                          {item.description ? (
                            <p className="mt-0.5 text-xs text-[#57534E]">
                              {item.description}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-xs whitespace-nowrap text-[#57534E]">
                          {item.category}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-[#78716C]">
                          {item.resourceType}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void toggleCompleted(item.id)}
                            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                              completed
                                ? 'text-[#115E59]'
                                : 'text-[#57534E] hover:text-[#115E59]'
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {completed ? 'Completed' : 'Mark Done'}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {!item.isGlobal && user && item.userId === user.id ? (
                            <button
                              type="button"
                              onClick={() => void handleDelete(item.id)}
                              className="rounded p-1 text-[#78716C] hover:bg-red-50 hover:text-red-700"
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : (
                            <span className="font-mono text-[11px] text-[#78716C]">
                              Official
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Learning Resource"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <FieldLabel htmlFor="res-title">Title</FieldLabel>
            <input
              id="res-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="PostgreSQL Indexing Deep Dive"
              className={inputClass}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="res-cat">Category</FieldLabel>
              <input
                id="res-cat"
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="res-type">Format</FieldLabel>
              <select
                id="res-type"
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value)}
                className={inputClass}
              >
                <option value="Documentation">Documentation</option>
                <option value="Article">Article</option>
                <option value="Course">Course</option>
                <option value="Video">Video</option>
                <option value="Repository">Repository</option>
                <option value="Q&A">Q&amp;A</option>
                <option value="Practice">Practice</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="res-url">Resource URL</FieldLabel>
            <input
              id="res-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="res-desc">Notes / Summary</FieldLabel>
            <textarea
              id="res-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton
              type="button"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={submitting}>
              Save Resource
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
