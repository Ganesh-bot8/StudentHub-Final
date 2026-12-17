import React, { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { RoadmapDef } from '../data/catalog.ts';
import type { UserProfile } from '../types.ts';
import {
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

interface ProgressRecord {
  roadmapKey: string;
  stepId: string;
  completed: boolean;
  notes: string;
}

interface CustomRoadmap {
  id: number;
  title: string;
  description: string;
  steps: Array<{ id: string; title: string; summary: string }>;
}

export function RoadmapsView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [roadmaps, setRoadmaps] = useState<RoadmapDef[]>([]);
  const [progress, setProgress] = useState<ProgressRecord[]>([]);
  const [customRoadmaps, setCustomRoadmaps] = useState<CustomRoadmap[]>([]);
  const [selectedKey, setSelectedKey] = useState('fullstack-web');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStepsText, setNewStepsText] = useState(
    'Foundations & Core Syntax\nBuild Mini Project\nTesting & Deployment'
  );
  const [creating, setCreating] = useState(false);

  const loadRoadmaps = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        roadmaps: RoadmapDef[];
        progress: ProgressRecord[];
        customRoadmaps: CustomRoadmap[];
      }>('/api/roadmaps');
      setRoadmaps(res.roadmaps);
      setProgress(res.progress);
      setCustomRoadmaps(res.customRoadmaps);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load roadmaps.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRoadmaps();
  }, [user?.id]);

  const isCompleted = (roadmapKey: string, stepId: string) =>
    progress.some(
      (p) => p.roadmapKey === roadmapKey && p.stepId === stepId && p.completed
    );

  const toggleStep = async (roadmapKey: string, stepId: string) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const nextCompleted = !isCompleted(roadmapKey, stepId);
    setProgress((prev) => {
      const filtered = prev.filter(
        (p) => !(p.roadmapKey === roadmapKey && p.stepId === stepId)
      );
      return [
        ...filtered,
        { roadmapKey, stepId, completed: nextCompleted, notes: '' },
      ];
    });

    try {
      await apiFetch('/api/roadmaps/progress', {
        method: 'POST',
        body: JSON.stringify({
          roadmapKey,
          stepId,
          completed: nextCompleted,
        }),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save progress.'
      );
      void loadRoadmaps();
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setCreating(true);
    setError('');
    try {
      const steps = newStepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((title, idx) => ({
          id: `step-${idx + 1}`,
          title,
          summary: 'Custom learning milestone',
        }));

      const res = await apiFetch<{ roadmap: CustomRoadmap }>(
        '/api/roadmaps/custom',
        {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle,
            description: newDesc,
            steps,
          }),
        }
      );
      setCustomRoadmaps((prev) => [res.roadmap, ...prev]);
      setSelectedKey(`custom-${res.roadmap.id}`);
      setModalOpen(false);
      setNewTitle('');
      setNewDesc('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create roadmap.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteCustom = async (id: number) => {
    try {
      await apiFetch(`/api/roadmaps/custom/${id}`, { method: 'DELETE' });
      setCustomRoadmaps((prev) => prev.filter((c) => c.id !== id));
      setSelectedKey('fullstack-web');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete roadmap.'
      );
    }
  };

  const activeBuiltin = roadmaps.find((r) => r.key === selectedKey);
  const activeCustom = customRoadmaps.find(
    (c) => `custom-${c.id}` === selectedKey
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Structured Curriculum"
        title="Learning Roadmaps"
        subtitle="Follow curated engineering tracks or compose your own milestone sequence with persistent PostgreSQL completion tracking."
        action={
          <PrimaryButton
            type="button"
            onClick={() => (user ? setModalOpen(true) : onOpenAuth())}
          >
            <Plus className="h-4 w-4" />
            Custom Roadmap
          </PrimaryButton>
        }
      />

      <StatusBanner
        type="error"
        message={error}
        onDismiss={() => setError('')}
      />

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="space-y-2 lg:col-span-4">
            <p className="px-1 text-[11px] font-semibold tracking-[0.14em] text-[#78716C] uppercase">
              Standard Disciplines
            </p>
            {roadmaps.map((rm) => {
              const done = rm.steps.filter((s) =>
                isCompleted(rm.key, s.id)
              ).length;
              const active = selectedKey === rm.key;
              return (
                <button
                  key={rm.key}
                  type="button"
                  onClick={() => setSelectedKey(rm.key)}
                  className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#115E59] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05)]'
                      : 'border-[#E5DFD3] bg-[#F3EFE8]/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#1C1917]">
                      {rm.title}
                    </span>
                    <span className="font-mono text-xs text-[#115E59] tabular-nums">
                      {done}/{rm.steps.length}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#57534E]">{rm.category}</p>
                </button>
              );
            })}

            {customRoadmaps.length > 0 ? (
              <>
                <p className="px-1 pt-3 text-[11px] font-semibold tracking-[0.14em] text-[#78716C] uppercase">
                  Custom Tracks
                </p>
                {customRoadmaps.map((cm) => {
                  const key = `custom-${cm.id}`;
                  const done = cm.steps.filter((s) =>
                    isCompleted(key, s.id)
                  ).length;
                  const active = selectedKey === key;
                  return (
                    <button
                      key={cm.id}
                      type="button"
                      onClick={() => setSelectedKey(key)}
                      className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[#115E59] bg-white'
                          : 'border-[#E5DFD3] bg-[#F3EFE8]/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#1C1917]">
                          {cm.title}
                        </span>
                        <span className="font-mono text-xs text-[#C2591C] tabular-nums">
                          {done}/{cm.steps.length}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#57534E]">
                        Personal Track
                      </p>
                    </button>
                  );
                })}
              </>
            ) : null}
          </aside>

          <Panel className="lg:col-span-8">
            {activeBuiltin ? (
              <div>
                <div className="border-b border-[#E5DFD3] pb-4">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#115E59] uppercase">
                    {activeBuiltin.category}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-[#1C1917]">
                    {activeBuiltin.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                    {activeBuiltin.summary}
                  </p>
                </div>

                <div className="mt-4 divide-y divide-[#E5DFD3]">
                  {activeBuiltin.steps.map((step, idx) => {
                    const done = isCompleted(activeBuiltin.key, step.id);
                    return (
                      <div
                        key={step.id}
                        className="flex items-start gap-4 py-4 first:pt-2 last:pb-0"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            void toggleStep(activeBuiltin.key, step.id)
                          }
                          aria-label={`Mark ${step.title} as ${
                            done ? 'incomplete' : 'complete'
                          }`}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                            done
                              ? 'border-[#115E59] bg-[#115E59] text-white'
                              : 'border-[#D4CCB8] bg-white hover:border-[#115E59]'
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : null}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3
                              className={`font-sans text-sm font-semibold ${
                                done
                                  ? 'text-[#78716C] line-through'
                                  : 'text-[#1C1917]'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}. {step.title}
                            </h3>
                            <span
                              className={`font-mono text-[11px] ${
                                done ? 'text-[#115E59]' : 'text-[#78716C]'
                              }`}
                            >
                              {done ? 'Completed' : 'Pending'}
                            </span>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-[#57534E]">
                            {step.summary}
                          </p>
                          <p className="mt-2 font-mono text-[11px] text-[#78716C]">
                            {step.topics.join(' · ')}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : activeCustom ? (
              <div>
                <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-[#C2591C] uppercase">
                      Custom Track
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-[#1C1917]">
                      {activeCustom.title}
                    </h2>
                    {activeCustom.description ? (
                      <p className="mt-1 text-sm text-[#57534E]">
                        {activeCustom.description}
                      </p>
                    ) : null}
                  </div>
                  <SecondaryButton
                    type="button"
                    onClick={() => void handleDeleteCustom(activeCustom.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </SecondaryButton>
                </div>

                <div className="mt-4 divide-y divide-[#E5DFD3]">
                  {activeCustom.steps.map((step, idx) => {
                    const key = `custom-${activeCustom.id}`;
                    const done = isCompleted(key, step.id);
                    return (
                      <div
                        key={step.id}
                        className="flex items-start gap-4 py-4 first:pt-2 last:pb-0"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleStep(key, step.id)}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                            done
                              ? 'border-[#115E59] bg-[#115E59] text-white'
                              : 'border-[#D4CCB8] bg-white hover:border-[#115E59]'
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : null}
                        </button>
                        <div>
                          <h3
                            className={`font-sans text-sm font-semibold ${
                              done
                                ? 'text-[#78716C] line-through'
                                : 'text-[#1C1917]'
                            }`}
                          >
                            {String(idx + 1).padStart(2, '0')}. {step.title}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-[#78716C]">
                            {done ? 'Completed' : 'In Progress'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </Panel>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Custom Learning Roadmap"
      >
        <form onSubmit={handleCreateCustom} className="space-y-4">
          <div>
            <FieldLabel htmlFor="cm-title">Roadmap Title</FieldLabel>
            <input
              id="cm-title"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Cloud & DevOps Foundations"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cm-desc">Description</FieldLabel>
            <input
              id="cm-desc"
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Personal study sequence for semester break"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cm-steps">
              Milestones (one step per line)
            </FieldLabel>
            <textarea
              id="cm-steps"
              rows={5}
              required
              value={newStepsText}
              onChange={(e) => setNewStepsText(e.target.value)}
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
            <PrimaryButton type="submit" loading={creating}>
              Create Roadmap
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
