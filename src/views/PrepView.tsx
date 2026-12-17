import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AptitudeQuestion } from '../data/catalog.ts';
import type { UserProfile } from '../types.ts';
import {
  EmptyState,
  FieldLabel,
  LoadingRows,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

interface AttemptRow {
  id: number;
  category: string;
  score: number;
  total: number;
  createdAt: string;
}

interface StarRow {
  id: number;
  promptTitle: string;
  situation: string;
  task: string;
  action: string;
  result: string;
}

export function PrepView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [tab, setTab] = useState<'aptitude' | 'soft'>('aptitude');
  const [questions, setQuestions] = useState<AptitudeQuestion[]>([]);
  const [prompts, setPrompts] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [starResponses, setStarResponses] = useState<StarRow[]>([]);
  const [catFilter, setCatFilter] = useState<
    'All' | 'Quantitative' | 'Logical' | 'Verbal'
  >('All');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedScore, setSubmittedScore] = useState<{
    score: number;
    total: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [promptTitle, setPromptTitle] = useState('');
  const [situation, setSituation] = useState('');
  const [task, setTask] = useState('');
  const [action, setAction] = useState('');
  const [result, setResult] = useState('');
  const [savingStar, setSavingStar] = useState(false);

  const loadPrep = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        questions: AptitudeQuestion[];
        behavioralPrompts: string[];
        attempts: AttemptRow[];
        starResponses: StarRow[];
      }>('/api/prep');
      setQuestions(res.questions);
      setPrompts(res.behavioralPrompts);
      if (res.behavioralPrompts[0] && !promptTitle) {
        setPromptTitle(res.behavioralPrompts[0]);
      }
      setAttempts(res.attempts);
      setStarResponses(res.starResponses);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load prep module.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPrep();
  }, [user?.id]);

  const visibleQuestions = questions.filter(
    (q) => catFilter === 'All' || q.category === catFilter
  );

  const handleScoreQuiz = async () => {
    let score = 0;
    for (const q of visibleQuestions) {
      if (answers[q.id] === q.correctIndex) score += 1;
    }
    const total = visibleQuestions.length || 1;
    setSubmittedScore({ score, total });

    if (user) {
      try {
        const res = await apiFetch<{ attempt: AttemptRow }>(
          '/api/aptitude/attempts',
          {
            method: 'POST',
            body: JSON.stringify({ category: catFilter, score, total }),
          }
        );
        setAttempts((prev) => [res.attempt, ...prev]);
        setSuccess(`Quiz score (${score}/${total}) saved to PostgreSQL.`);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to save attempt.'
        );
      }
    }
  };

  const handleSaveStar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setSavingStar(true);
    setError('');
    try {
      const res = await apiFetch<{ response: StarRow }>('/api/soft-skills', {
        method: 'POST',
        body: JSON.stringify({
          promptTitle,
          situation,
          task,
          action,
          result,
        }),
      });
      setStarResponses((prev) => [res.response, ...prev]);
      setSituation('');
      setTask('');
      setAction('');
      setResult('');
      setSuccess('STAR behavioral story saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save story.');
    } finally {
      setSavingStar(false);
    }
  };

  const handleDeleteStar = async (id: number) => {
    try {
      await apiFetch(`/api/soft-skills/${id}`, { method: 'DELETE' });
      setStarResponses((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete story.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Placement Readiness"
        title="Aptitude & Soft Skills"
        subtitle="Practice quantitative, logical, and verbal reasoning tests and compose structured STAR behavioral interview stories."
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

      <div className="flex w-fit gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
        <button
          type="button"
          onClick={() => setTab('aptitude')}
          className={`rounded px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === 'aptitude'
              ? 'bg-white text-[#1C1917] shadow-xs'
              : 'text-[#57534E] hover:text-[#1C1917]'
          }`}
        >
          Aptitude Practice
        </button>
        <button
          type="button"
          onClick={() => setTab('soft')}
          className={`rounded px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === 'soft'
              ? 'bg-white text-[#1C1917] shadow-xs'
              : 'text-[#57534E] hover:text-[#1C1917]'
          }`}
        >
          Soft Skills (STAR Stories)
        </button>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : tab === 'aptitude' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
                {(['All', 'Quantitative', 'Logical', 'Verbal'] as const).map(
                  (c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCatFilter(c);
                        setSubmittedScore(null);
                      }}
                      className={`rounded px-3 py-1 text-xs font-medium ${
                        catFilter === c
                          ? 'bg-white text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {c}
                    </button>
                  )
                )}
              </div>

              <SecondaryButton
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmittedScore(null);
                }}
                className="px-3 py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Answers
              </SecondaryButton>
            </div>

            {visibleQuestions.map((q, idx) => {
              const chosen = answers[q.id];
              return (
                <Panel key={q.id} className="space-y-3">
                  <span className="font-mono text-[11px] font-semibold text-[#115E59] uppercase">
                    Question {idx + 1} · {q.category}
                  </span>
                  <p className="text-sm font-medium text-[#1C1917]">
                    {q.question}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = chosen === optIdx;
                      const isCorrect =
                        submittedScore && optIdx === q.correctIndex;
                      const isWrong =
                        submittedScore &&
                        isSelected &&
                        optIdx !== q.correctIndex;

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={Boolean(submittedScore)}
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: optIdx,
                            }))
                          }
                          className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                            isCorrect
                              ? 'border-[#115E59] bg-[#EEF6F4] font-semibold text-[#0F4C48]'
                              : isWrong
                                ? 'border-red-400 bg-red-50 text-red-900'
                                : isSelected
                                  ? 'border-[#115E59] bg-[#F3EFE8] font-medium text-[#1C1917]'
                                  : 'border-[#E5DFD3] bg-white text-[#57534E] hover:bg-[#FAF8F5]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {submittedScore ? (
                    <p className="rounded bg-[#FAF8F5] px-3 py-2 text-xs text-[#3F3A36]">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  ) : null}
                </Panel>
              );
            })}

            <div className="flex items-center justify-between">
              {submittedScore ? (
                <p className="font-mono text-sm font-semibold text-[#115E59] tabular-nums">
                  Score: {submittedScore.score} / {submittedScore.total}
                </p>
              ) : (
                <span className="text-xs text-[#78716C]">
                  Select an option for each question, then submit to score.
                </span>
              )}
              <PrimaryButton
                type="button"
                disabled={Boolean(submittedScore)}
                onClick={() => void handleScoreQuiz()}
              >
                <CheckCircle2 className="h-4 w-4" />
                Submit &amp; Score
              </PrimaryButton>
            </div>
          </div>

          <Panel tone="sand" className="h-fit space-y-3 lg:col-span-4">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Recent Quiz History
            </h2>
            {!user ? (
              <p className="text-xs text-[#57534E]">
                Sign in to persist your aptitude scores across sessions.
              </p>
            ) : attempts.length === 0 ? (
              <EmptyState
                title="No attempts logged"
                description="Submit a quiz to track your accuracy over time."
              />
            ) : (
              <div className="divide-y divide-[#E5DFD3]">
                {attempts.slice(0, 8).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#1C1917]">
                        {a.category}
                      </p>
                      <p className="text-[#78716C]">
                        {new Date(a.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#115E59] tabular-nums">
                      {a.score}/{a.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Panel className="lg:col-span-6">
            <h2 className="mb-4 font-display text-lg font-semibold text-[#1C1917]">
              STAR Behavioral Story Builder
            </h2>
            <form onSubmit={handleSaveStar} className="space-y-3.5">
              <div>
                <FieldLabel htmlFor="star-prompt">Interview Prompt</FieldLabel>
                <select
                  id="star-prompt"
                  value={promptTitle}
                  onChange={(e) => setPromptTitle(e.target.value)}
                  className={inputClass}
                >
                  {prompts.map((p, i) => (
                    <option key={i} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel htmlFor="star-s">Situation (Context)</FieldLabel>
                <textarea
                  id="star-s"
                  rows={2}
                  required
                  value={situation}
                  onChange={(e) => setSituation(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="star-t">
                  Task (Your Responsibility)
                </FieldLabel>
                <textarea
                  id="star-t"
                  rows={2}
                  required
                  value={task}
                  onChange={(e) => setTask(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="star-a">
                  Action (Steps You Took)
                </FieldLabel>
                <textarea
                  id="star-a"
                  rows={3}
                  required
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="star-r">
                  Result (Measurable Outcome)
                </FieldLabel>
                <textarea
                  id="star-r"
                  rows={2}
                  required
                  value={result}
                  onChange={(e) => setResult(e.target.value)}
                  className={inputClass}
                />
              </div>
              <PrimaryButton type="submit" loading={savingStar}>
                Save STAR Story
              </PrimaryButton>
            </form>
          </Panel>

          <div className="space-y-4 lg:col-span-6">
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Saved Interview Stories ({starResponses.length})
            </h2>
            {!user ? (
              <EmptyState
                title="Sign in to save STAR stories"
                description="Store your behavioral interview stories so you can review them before interviews."
                action={
                  <PrimaryButton type="button" onClick={onOpenAuth}>
                    Sign In
                  </PrimaryButton>
                }
              />
            ) : starResponses.length === 0 ? (
              <EmptyState
                title="No STAR stories saved yet"
                description="Use the builder on the left to prepare clear, concise answers."
              />
            ) : (
              starResponses.map((s) => (
                <Panel key={s.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#1C1917]">
                      {s.promptTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void handleDeleteStar(s.id)}
                      className="rounded p-1 text-[#78716C] hover:bg-red-50 hover:text-red-700"
                      aria-label="Delete story"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#57534E]">
                    <strong className="text-[#1C1917]">Situation:</strong>{' '}
                    {s.situation}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    <strong className="text-[#1C1917]">Task:</strong> {s.task}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    <strong className="text-[#1C1917]">Action:</strong>{' '}
                    {s.action}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    <strong className="text-[#1C1917]">Result:</strong>{' '}
                    {s.result}
                  </p>
                </Panel>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
