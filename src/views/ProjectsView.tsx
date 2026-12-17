import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
  AuthGateCard,
  DangerButton,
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

interface ProjectItem {
  id: number;
  title: string;
  description: string;
  techStack: string[];
  status: string;
  progress: number;
  repoUrl: string;
  demoUrl: string;
  featured: boolean;
  isPublic: boolean;
  lookingForCollaborators: boolean;
  collaborationNotes: string;
}

interface DiscoverProjectItem extends ProjectItem {
  userId: number;
  ownerName: string;
  ownerHeadline: string;
  ownerUniversity: string;
  ownerPreferredRole: string;
}

export function ProjectsView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [tab, setTab] = useState<'mine' | 'discover'>(user ? 'mine' : 'discover');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [discoverProjects, setDiscoverProjects] = useState<DiscoverProjectItem[]>(
    []
  );
  const [onlyCollab, setOnlyCollab] = useState(false);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [techText, setTechText] = useState('');
  const [status, setStatus] = useState('In Progress');
  const [progress, setProgress] = useState(40);
  const [repoUrl, setRepoUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [featured, setFeatured] = useState(true);
  const [isPublic, setIsPublic] = useState(false);
  const [lookingForCollaborators, setLookingForCollaborators] = useState(false);
  const [collaborationNotes, setCollaborationNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMine = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ projects: ProjectItem[] }>('/api/projects');
      setProjects(res.projects);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load projects.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadDiscover = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ projects: DiscoverProjectItem[] }>(
        `/api/projects/discover${onlyCollab ? '?collaborators=true' : ''}`
      );
      setDiscoverProjects(res.projects);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load public projects.'
      );
    } finally {
      setLoading(false);
    }
  }, [onlyCollab]);

  useEffect(() => {
    if (tab === 'mine' && user) {
      void loadMine();
    } else if (tab === 'discover') {
      void loadDiscover();
    }
  }, [tab, user, loadMine, loadDiscover]);

  const openNewModal = () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setEditing(null);
    setTitle('');
    setDescription('');
    setTechText('');
    setStatus('In Progress');
    setProgress(25);
    setRepoUrl('');
    setDemoUrl('');
    setFeatured(true);
    setIsPublic(false);
    setLookingForCollaborators(false);
    setCollaborationNotes('');
    setModalOpen(true);
  };

  const openEditModal = (p: ProjectItem) => {
    setEditing(p);
    setTitle(p.title);
    setDescription(p.description);
    setTechText(p.techStack.join(', '));
    setStatus(p.status);
    setProgress(p.progress);
    setRepoUrl(p.repoUrl);
    setDemoUrl(p.demoUrl);
    setFeatured(p.featured);
    setIsPublic(Boolean(p.isPublic));
    setLookingForCollaborators(Boolean(p.lookingForCollaborators));
    setCollaborationNotes(p.collaborationNotes || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      title,
      description,
      techStack: techText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      status,
      progress: status === 'Completed' ? 100 : Number(progress),
      repoUrl,
      demoUrl,
      featured,
      isPublic,
      lookingForCollaborators,
      collaborationNotes,
    };

    try {
      if (editing) {
        const res = await apiFetch<{ project: ProjectItem }>(
          `/api/projects/${editing.id}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setProjects((prev) =>
          prev.map((p) => (p.id === editing.id ? res.project : p))
        );
      } else {
        const res = await apiFetch<{ project: ProjectItem }>('/api/projects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setProjects((prev) => [res.project, ...prev]);
      }
      setModalOpen(false);
      if (tab === 'discover') {
        void loadDiscover();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete project.'
      );
    }
  };

  const visible = projects.filter(
    (p) => statusFilter === 'All' || p.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Engineering Builds"
        title="Project Hub"
        subtitle="Manage your personal portfolio builds, publish showcase projects, and find student collaborators."
        action={
          <PrimaryButton type="button" onClick={openNewModal}>
            <Plus className="h-4 w-4" />
            New Project
          </PrimaryButton>
        }
      />

      <StatusBanner
        type="error"
        message={error}
        onDismiss={() => setError('')}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-fit gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'mine'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            My Projects
          </button>
          <button
            type="button"
            onClick={() => setTab('discover')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'discover'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Globe className="h-3.5 w-3.5 text-[#115E59]" />
            Public Discovery
          </button>
        </div>

        {tab === 'mine' && user ? (
          <div className="flex flex-wrap gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
            {['All', 'Idea', 'In Progress', 'Completed'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  statusFilter === s
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'discover' ? (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1C1917]">
            <input
              type="checkbox"
              checked={onlyCollab}
              onChange={(e) => setOnlyCollab(e.target.checked)}
              className="h-4 w-4 rounded border-[#D4CCB8] accent-[#115E59]"
            />
            Looking for collaborators only
          </label>
        ) : null}
      </div>

      {tab === 'mine' ? (
        !user ? (
          <AuthGateCard featureName="Project Hub" onOpenAuth={onOpenAuth} />
        ) : loading ? (
          <LoadingRows count={3} />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No projects in this view"
            description="Document your engineering builds with repositories, demos, and collaboration options."
            action={
              <PrimaryButton type="button" onClick={openNewModal}>
                Create First Project
              </PrimaryButton>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visible.map((p) => (
              <Panel
                key={p.id}
                className="flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-[#57534E]">
                        {p.status}
                        {p.featured ? ' · Portfolio Featured' : ''}
                        {p.isPublic ? ' · Public' : ''}
                        {p.lookingForCollaborators
                          ? ' · Seeking Collaborators'
                          : ''}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-[#1C1917]">
                        {p.title}
                      </h3>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#115E59] tabular-nums">
                      {p.progress}%
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                    {p.description}
                  </p>
                  {p.techStack.length > 0 ? (
                    <p className="mt-2.5 font-mono text-xs text-[#78716C]">
                      {p.techStack.join(' · ')}
                    </p>
                  ) : null}
                  {p.lookingForCollaborators && p.collaborationNotes ? (
                    <p className="mt-2 rounded bg-[#EEF6F4] px-2.5 py-1.5 text-xs text-[#0F4C48]">
                      Collaboration: {p.collaborationNotes}
                    </p>
                  ) : null}
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F3EFE8]">
                    <div
                      className="h-full rounded-full bg-[#115E59]"
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DFD3] pt-3">
                  <div className="flex gap-3 text-xs">
                    {p.repoUrl ? (
                      <a
                        href={p.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#115E59] hover:underline"
                      >
                        Repository <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                    {p.demoUrl ? (
                      <a
                        href={p.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#C2591C] hover:underline"
                      >
                        Live Demo <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex gap-2">
                    <SecondaryButton
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="px-2.5 py-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </SecondaryButton>
                    <DangerButton
                      type="button"
                      onClick={() => void handleDelete(p.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </DangerButton>
                  </div>
                </div>
              </Panel>
            ))}
          </div>
        )
      ) : loading ? (
        <LoadingRows count={3} />
      ) : discoverProjects.length === 0 ? (
        <EmptyState
          title="No public projects shared yet"
          description="Publish one of your projects in Project Hub to showcase your build or invite student collaborators."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {discoverProjects.map((p) => (
            <Panel key={p.id} className="flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#115E59]">
                      {p.ownerName}
                      {p.ownerUniversity ? ` · ${p.ownerUniversity}` : ''}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-[#1C1917]">
                      {p.title}
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-[#78716C]">
                    {p.status}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  {p.description}
                </p>
                {p.techStack.length > 0 ? (
                  <p className="mt-2.5 font-mono text-xs text-[#78716C]">
                    {p.techStack.join(' · ')}
                  </p>
                ) : null}
                {p.lookingForCollaborators ? (
                  <div className="mt-3 rounded border border-[#B8DCD4] bg-[#EEF6F4] p-2.5 text-xs text-[#0F4C48]">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Users className="h-3.5 w-3.5" />
                      Open for Collaborators
                    </span>
                    {p.collaborationNotes ? (
                      <p className="mt-1">{p.collaborationNotes}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {(p.repoUrl || p.demoUrl) && (
                <div className="flex gap-4 border-t border-[#E5DFD3] pt-3 text-xs font-medium">
                  {p.repoUrl ? (
                    <a
                      href={p.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#115E59] hover:underline"
                    >
                      Repository <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {p.demoUrl ? (
                    <a
                      href={p.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#C2591C] hover:underline"
                    >
                      Live Demo <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Project' : 'New Project'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="proj-title">Project Title</FieldLabel>
            <input
              id="proj-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Campus Study Room Finder"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="proj-desc">Description</FieldLabel>
            <textarea
              id="proj-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="proj-stack">
              Tech Stack (comma-separated)
            </FieldLabel>
            <input
              id="proj-stack"
              type="text"
              value={techText}
              onChange={(e) => setTechText(e.target.value)}
              placeholder="React, TypeScript, Express, PostgreSQL"
              className={inputClass}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="proj-status">Status</FieldLabel>
              <select
                id="proj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={inputClass}
              >
                <option value="Idea">Idea</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="proj-prog">
                Completion ({status === 'Completed' ? 100 : progress}%)
              </FieldLabel>
              <input
                id="proj-prog"
                type="range"
                min={0}
                max={100}
                value={status === 'Completed' ? 100 : progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="mt-2 w-full accent-[#115E59]"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="proj-repo">GitHub URL</FieldLabel>
              <input
                id="proj-repo"
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/..."
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="proj-demo">Live Demo URL</FieldLabel>
              <input
                id="proj-demo"
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-[#E5DFD3] pt-3">
            <label className="flex items-center gap-2 text-sm text-[#1C1917]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-[#D4CCB8] accent-[#115E59]"
              />
              Feature this project in my Portfolio Builder
            </label>
            <label className="flex items-center gap-2 text-sm text-[#1C1917]">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 rounded border-[#D4CCB8] accent-[#115E59]"
              />
              Publish to StudentHub Public Project Discovery
            </label>
            <label className="flex items-center gap-2 text-sm text-[#1C1917]">
              <input
                type="checkbox"
                checked={lookingForCollaborators}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setLookingForCollaborators(checked);
                  if (checked) setIsPublic(true);
                }}
                className="h-4 w-4 rounded border-[#D4CCB8] accent-[#115E59]"
              />
              Open for student collaborators
            </label>
          </div>

          {lookingForCollaborators ? (
            <div>
              <FieldLabel htmlFor="proj-collab">
                Collaboration Notes (roles or skills needed)
              </FieldLabel>
              <input
                id="proj-collab"
                type="text"
                value={collaborationNotes}
                onChange={(e) => setCollaborationNotes(e.target.value)}
                placeholder="Looking for a backend contributor for PostgreSQL schema & REST endpoints"
                className={inputClass}
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton
              type="button"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={saving}>
              Save Project
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
