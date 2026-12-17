import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Trophy,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { CodingProblemDef } from '../data/catalog.ts';
import type { UserProfile } from '../types.ts';
import {
  EmptyState,
  LoadingRows,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

interface SubmissionRecord {
  problemId: string;
  status: 'Attempted' | 'Solved';
  code: string;
  notes: string;
}

interface TestResult {
  index: number;
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
}

interface ContestItem {
  id: string;
  providerKey: string;
  platform: string;
  name: string;
  phase: 'BEFORE' | 'CODING' | 'FINISHED';
  type: string;
  startTimeIso: string;
  durationSeconds: number;
  url: string;
}

function runCodeInWorker(
  code: string,
  functionName: string,
  tests: Array<{ args: unknown[]; expected: unknown }>
): Promise<TestResult[]> {
  return new Promise((resolve, reject) => {
    if (typeof Worker === 'undefined') {
      try {
        const factory = new Function(
          `"use strict";\n${code}\nif (typeof ${functionName} !== 'function') { throw new Error('Function ${functionName} is not defined.'); }\nreturn ${functionName};`
        );
        const fn = factory() as (...args: unknown[]) => unknown;
        const out = tests.map((t, idx) => {
          const clonedArgs = JSON.parse(JSON.stringify(t.args)) as unknown[];
          const actual = fn(...clonedArgs);
          return {
            index: idx + 1,
            passed: JSON.stringify(actual) === JSON.stringify(t.expected),
            input: JSON.stringify(t.args),
            expected: JSON.stringify(t.expected),
            actual: JSON.stringify(actual),
          };
        });
        resolve(out);
      } catch (err) {
        reject(err);
      }
      return;
    }

    const workerSource = `
      self.onmessage = function(ev) {
        const { code, functionName, tests } = ev.data;
        try {
          const factory = new Function(
            '"use strict";\\n' + code + '\\nif (typeof ' + functionName + ' !== "function") { throw new Error("Function ' + functionName + ' is not defined."); }\\nreturn ' + functionName + ';'
          );
          const fn = factory();
          const results = tests.map(function(t, idx) {
            const clonedArgs = JSON.parse(JSON.stringify(t.args));
            const actual = fn.apply(null, clonedArgs);
            return {
              index: idx + 1,
              passed: JSON.stringify(actual) === JSON.stringify(t.expected),
              input: JSON.stringify(t.args),
              expected: JSON.stringify(t.expected),
              actual: JSON.stringify(actual),
            };
          });
          self.postMessage({ ok: true, results });
        } catch (err) {
          self.postMessage({ ok: false, error: err && err.message ? err.message : String(err) });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timeout = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      reject(new Error('Execution timed out after 2000ms (check for infinite loops).'));
    }, 2000);

    worker.onmessage = (ev) => {
      clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(url);
      const payload = ev.data as {
        ok: boolean;
        results?: TestResult[];
        error?: string;
      };
      if (payload.ok && payload.results) {
        resolve(payload.results);
      } else {
        reject(new Error(payload.error || 'Runtime error'));
      }
    };

    worker.onerror = (ev) => {
      clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(url);
      reject(new Error(ev.message || 'Worker execution failed.'));
    };

    worker.postMessage({ code, functionName, tests });
  });
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export function CodingView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [tab, setTab] = useState<'sandbox' | 'contests'>('sandbox');
  const [problems, setProblems] = useState<CodingProblemDef[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [selectedId, setSelectedId] = useState('two-sum');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [runtimeError, setRuntimeError] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Live Codeforces Contests state
  const [contests, setContests] = useState<ContestItem[]>([]);
  const [contestsLoading, setContestsLoading] = useState(false);
  const [contestsLoaded, setContestsLoaded] = useState(false);
  const [contestStatusMsg, setContestStatusMsg] = useState('');

  const loadCoding = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        problems: CodingProblemDef[];
        submissions: SubmissionRecord[];
      }>('/api/coding');
      setProblems(res.problems);
      setSubmissions(res.submissions);
      const first =
        res.problems.find((p) => p.id === selectedId) || res.problems[0];
      if (first) {
        const sub = res.submissions.find((s) => s.problemId === first.id);
        setCode(sub?.code || first.starterCode);
        setNotes(sub?.notes || '');
      }
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : 'Failed to load coding practice.'
      );
    } finally {
      setLoading(false);
    }
  };

  const loadContests = async () => {
    setContestsLoading(true);
    setContestStatusMsg('');
    try {
      const res = await apiFetch<{
        contests: ContestItem[];
        sourceStatus: 'ok' | 'disabled' | 'error';
        message?: string;
      }>('/api/coding/contests');
      setContests(res.contests);
      setContestsLoaded(true);
      if (res.sourceStatus !== 'ok' && res.message) {
        setContestStatusMsg(res.message);
      }
    } catch (err) {
      setContestStatusMsg(
        err instanceof Error ? err.message : 'Unable to fetch live contests.'
      );
    } finally {
      setContestsLoading(false);
    }
  };

  useEffect(() => {
    void loadCoding();
  }, [user?.id]);

  const handleOpenContests = () => {
    setTab('contests');
    if (!contestsLoaded) {
      void loadContests();
    }
  };

  const activeProblem = problems.find((p) => p.id === selectedId);

  const selectProblem = (problem: CodingProblemDef) => {
    setSelectedId(problem.id);
    const sub = submissions.find((s) => s.problemId === problem.id);
    setCode(sub?.code || problem.starterCode);
    setNotes(sub?.notes || '');
    setResults(null);
    setRuntimeError('');
    setMessage('');
    setShowHint(false);
  };

  const saveSubmission = async (
    status: 'Attempted' | 'Solved',
    silent = false
  ) => {
    if (!activeProblem) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ submission: SubmissionRecord }>(
        '/api/coding/submissions',
        {
          method: 'POST',
          body: JSON.stringify({
            problemId: activeProblem.id,
            status,
            language: 'javascript',
            code,
            notes,
          }),
        }
      );
      setSubmissions((prev) => [
        ...prev.filter((s) => s.problemId !== activeProblem.id),
        res.submission,
      ]);
      if (!silent) {
        setMessage(`Saved solution (${status}) to PostgreSQL.`);
      }
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : 'Failed to save submission.'
      );
    } finally {
      setSaving(false);
    }
  };

  const runTests = async () => {
    if (!activeProblem || running) return;
    setRuntimeError('');
    setMessage('');
    setRunning(true);

    try {
      const testOutputs = await runCodeInWorker(
        code,
        activeProblem.functionName,
        activeProblem.tests
      );
      setResults(testOutputs);

      const allPassed = testOutputs.every((r) => r.passed);
      if (user) {
        await saveSubmission(allPassed ? 'Solved' : 'Attempted', true);
        if (allPassed) {
          setMessage('All test cases passed and solution saved as Solved.');
        }
      }
    } catch (err) {
      setResults(null);
      setRuntimeError(
        err instanceof Error ? err.message : 'Syntax or runtime error.'
      );
    } finally {
      setRunning(false);
    }
  };

  const filteredProblems = problems.filter(
    (p) => difficultyFilter === 'All' || p.difficulty === difficultyFilter
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Algorithmic Drills & Contests"
        title="Coding Practice & DSA"
        subtitle="Write JavaScript solutions in a timeout-guarded Web Worker sandbox and check upcoming live competitive programming rounds."
        action={
          <div className="flex rounded-md border border-[#D4CCB8] bg-[#F3EFE8] p-1">
            <button
              type="button"
              onClick={() => setTab('sandbox')}
              className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'sandbox'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              DSA Sandbox
            </button>
            <button
              type="button"
              onClick={handleOpenContests}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'contests'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-[#C2591C]" />
              Live Contests
            </button>
          </div>
        }
      />

      <StatusBanner
        type="success"
        message={message}
        onDismiss={() => setMessage('')}
      />
      <StatusBanner
        type="error"
        message={runtimeError}
        onDismiss={() => setRuntimeError('')}
      />

      {tab === 'contests' ? (
        <div className="space-y-4">
          <Panel
            tone="sand"
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917]">
                Upcoming &amp; Active Codeforces Rounds
              </h2>
              <p className="text-xs text-[#57534E]">
                Fetched from the official public Codeforces API with local
                timezone formatting.
              </p>
            </div>
            <SecondaryButton
              type="button"
              onClick={() => void loadContests()}
              disabled={contestsLoading}
              className="px-3 py-1.5 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${contestsLoading ? 'animate-spin' : ''}`}
              />
              Refresh Schedule
            </SecondaryButton>
          </Panel>

          <StatusBanner
            type="info"
            message={contestStatusMsg}
            onDismiss={() => setContestStatusMsg('')}
          />

          {contestsLoading ? (
            <LoadingRows count={4} />
          ) : contests.length === 0 ? (
            <EmptyState
              title="No upcoming contests loaded"
              description="Codeforces contest schedule could not be retrieved right now, or no upcoming rounds were returned."
              action={
                <SecondaryButton
                  type="button"
                  onClick={() => void loadContests()}
                >
                  Retry Fetch
                </SecondaryButton>
              }
            />
          ) : (
            <Panel className="overflow-x-auto p-0">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5DFD3] bg-[#F3EFE8] text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                    <th className="px-4 py-3">Contest</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Starts (Local)</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3 text-right">Official Page</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]/70">
                  {contests.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF8F5]">
                      <td className="px-4 py-3.5 font-medium text-[#1C1917]">
                        {c.name}
                        <p className="font-mono text-[11px] text-[#78716C]">
                          {c.platform} · {c.type}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                        <span
                          className={
                            c.phase === 'CODING'
                              ? 'font-semibold text-[#C2591C]'
                              : 'text-[#115E59]'
                          }
                        >
                          {c.phase === 'CODING' ? 'LIVE NOW' : 'UPCOMING'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-[#57534E] tabular-nums">
                        {c.startTimeIso
                          ? new Date(c.startTimeIso).toLocaleString()
                          : 'TBA'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-[#57534E] tabular-nums">
                        {formatDuration(c.durationSeconds)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#115E59] hover:underline"
                        >
                          Register
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>
      ) : loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="space-y-3 lg:col-span-4">
            <div className="flex gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
              {['All', 'Easy', 'Medium'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`flex-1 rounded py-1 text-xs font-medium ${
                    difficultyFilter === d
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredProblems.map((prob) => {
                const sub = submissions.find((s) => s.problemId === prob.id);
                const active = prob.id === selectedId;
                return (
                  <button
                    key={prob.id}
                    type="button"
                    onClick={() => selectProblem(prob)}
                    className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[#115E59] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05)]'
                        : 'border-[#E5DFD3] bg-[#F3EFE8]/70 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#1C1917]">
                        {prob.title}
                      </span>
                      {sub?.status === 'Solved' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#115E59]" />
                      ) : null}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#57534E]">
                      {prob.difficulty} · {prob.topic}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {activeProblem ? (
            <div className="space-y-4 lg:col-span-8">
              <Panel className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DFD3] pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold text-[#115E59] uppercase">
                      {activeProblem.difficulty} · {activeProblem.topic}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold text-[#1C1917]">
                      {activeProblem.title}
                    </h2>
                  </div>
                  <SecondaryButton
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="px-3 py-1.5 text-xs"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[#C2591C]" />
                    {showHint ? 'Hide Hint' : 'Show Hint'}
                  </SecondaryButton>
                </div>

                <p className="text-sm leading-relaxed text-[#3F3A36]">
                  {activeProblem.statement}
                </p>

                {showHint ? (
                  <div className="rounded-md border border-[#B8DCD4] bg-[#EEF6F4] p-3 text-xs text-[#0F4C48]">
                    <strong>Hint:</strong> {activeProblem.hint}
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  {activeProblem.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3 font-mono text-xs text-[#3F3A36]"
                    >
                      <p>
                        <strong>Input:</strong> {ex.input}
                      </p>
                      <p className="mt-1">
                        <strong>Output:</strong> {ex.output}
                      </p>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#57534E]">
                    Sandbox · {activeProblem.functionName}()
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <SecondaryButton
                      type="button"
                      onClick={() => {
                        setCode(activeProblem.starterCode);
                        setResults(null);
                      }}
                      className="px-3 py-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </SecondaryButton>
                    <SecondaryButton
                      type="button"
                      onClick={() => void saveSubmission('Attempted')}
                      disabled={saving}
                      className="px-3 py-1.5 text-xs"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Notes
                    </SecondaryButton>
                    <PrimaryButton
                      type="button"
                      loading={running}
                      onClick={() => void runTests()}
                      className="px-3 py-1.5 text-xs"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Run Tests
                    </PrimaryButton>
                  </div>
                </div>

                <textarea
                  rows={12}
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-md border border-[#D4CCB8] bg-[#1C1917] p-3.5 font-mono text-xs leading-relaxed text-[#FAF8F5] focus:border-[#115E59] focus:outline-none"
                />

                <div>
                  <label
                    htmlFor="coding-notes"
                    className="mb-1 block text-xs font-semibold text-[#57534E]"
                  >
                    Time/Space Complexity &amp; Revision Notes
                  </label>
                  <input
                    id="coding-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., O(n) time, O(n) space using hash map"
                    className={inputClass}
                  />
                </div>

                {results ? (
                  <div className="space-y-2 border-t border-[#E5DFD3] pt-3">
                    <p className="text-xs font-semibold text-[#1C1917]">
                      Test Suite Results (
                      {results.filter((r) => r.passed).length}/{results.length}{' '}
                      passed)
                    </p>
                    <div className="space-y-2">
                      {results.map((r) => (
                        <div
                          key={r.index}
                          className={`rounded-md border p-2.5 font-mono text-xs ${
                            r.passed
                              ? 'border-[#B8DCD4] bg-[#EEF6F4] text-[#0F4C48]'
                              : 'border-red-200 bg-red-50 text-red-900'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-semibold">
                            {r.passed ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            Case {r.index}: {r.passed ? 'Passed' : 'Failed'}
                          </div>
                          <p className="mt-1">
                            Input: {r.input} · Expected: {r.expected} · Actual:{' '}
                            {r.actual}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Panel>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
