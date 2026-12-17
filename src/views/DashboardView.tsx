import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  ExternalLink,
  FolderKanban,
  Map as MapIcon,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { MentorPromptIntent, ModuleKey, UserProfile } from '../types.ts';
import {
  EmptyState,
  FieldLabel,
  LoadingRows,
  Modal,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

interface DashboardData {
  metrics: {
    overallProgressPct: number;
    completedRoadmapSteps: number;
    totalRoadmapSteps: number;
    solvedCodingCount: number;
    totalProjectsCount: number;
    completedProjectsCount: number;
    jobApplicationsCount: number;
    savedHackathonsCount: number;
    registeredHackathonsCount: number;
    openTasksCount: number;
    notesCount: number;
    aptitudeAttemptsCount: number;
    unreadNotificationsCount: number;
    savedOpportunitiesCount?: number;
  };
  weeklyGoal: {
    weekStart: string;
    targetRoadmapSteps: number;
    targetCodingProblems: number;
    targetApplications: number;
    focusNote: string;
  };
  weeklyProgress: {
    roadmapStepsThisWeek: number;
    codingSolvedThisWeek: number;
    applicationsThisWeek: number;
  };
  continueLearning: {
    roadmapKey: string;
    roadmapTitle: string;
    category: string;
    completedSteps: number;
    totalSteps: number;
    nextStep: { id: string; title: string; summary: string } | null;
  };
  onboardingChecklist: Array<{
    key: string;
    label: string;
    done: boolean;
    route: ModuleKey;
  }>;
  mentorSuggestions: Array<{
    label: string;
    prompt: string;
    mode: MentorPromptIntent['mode'];
  }>;
  roadmapBreakdown: Array<{
    key: string;
    title: string;
    completed: number;
    total: number;
    percentage: number;
  }>;
  recentProjects: Array<{
    id: number;
    title: string;
    status: string;
    progress: number;
    techStack: string[];
  }>;
  upcomingEvents: Array<{
    id: number;
    title: string;
    category: string;
    eventDate: string;
    timeSlot: string;
  }>;
  upcomingHackathons: Array<{
    id: number;
    title: string;
    organizer: string;
    startDate: string;
    registrationDeadline: string;
    mode: string;
    registration: { status: string } | null;
  }>;
  upcomingJobDeadlines: Array<{
    id: number;
    company: string;
    role: string;
    stage: string;
    deadline: string;
  }>;
  unifiedDeadlines?: Array<{
    id: string;
    title: string;
    type: string;
    date: string;
    route: ModuleKey;
  }>;
  recommendedOpportunities?: Array<{
    id: number;
    title: string;
    organization: string;
    category: string;
    workMode: string;
    location: string;
    stipendOrSalary: string;
    applyUrl: string;
    verificationStatus: string;
  }>;
  openTasks: Array<{
    id: number;
    title: string;
    priority: string;
    dueDate: string;
  }>;
  jobStages: Record<string, number>;
  recentActivity: Array<{
    id: number;
    action: string;
    module: string;
    details: string;
    createdAt: string;
  }>;
}

export function DashboardView({
  user,
  onNavigate,
  onOpenMentorPrompt,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onNavigate: (module: ModuleKey) => void;
  onOpenMentorPrompt: (
    prompt: string,
    mode?: MentorPromptIntent['mode']
  ) => void;
  onOpenAuth: () => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [goalForm, setGoalForm] = useState({
    targetRoadmapSteps: 3,
    targetCodingProblems: 3,
    targetApplications: 2,
    focusNote: '',
  });
  const [savingGoals, setSavingGoals] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setData(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<DashboardData>('/api/dashboard');
      setData(res);
      setGoalForm({
        targetRoadmapSteps: res.weeklyGoal.targetRoadmapSteps,
        targetCodingProblems: res.weeklyGoal.targetCodingProblems,
        targetApplications: res.weeklyGoal.targetApplications,
        focusNote: res.weeklyGoal.focusNote,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoals(true);
    try {
      await apiFetch('/api/dashboard/goals', {
        method: 'PUT',
        body: JSON.stringify(goalForm),
      });
      setGoalsModalOpen(false);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save weekly goals.');
    } finally {
      setSavingGoals(false);
    }
  };

  if (!user) {
    return (
      <div className="space-y-8">
        <section className="rounded-lg border border-[#E5DFD3] bg-white p-7 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[#115E59] uppercase">
                Learn · Build · Grow · Get Hired
              </p>
              <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
                An engineering workspace built for Indian college builders.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#57534E]">
                Discover verified Indian internships, scholarships, and
                hackathons, follow structured roadmaps, practice algorithms in
                a sandboxed runner, and ship projects with peers.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <PrimaryButton type="button" onClick={onOpenAuth}>
                  Sign in to Save Progress
                </PrimaryButton>
                <SecondaryButton
                  type="button"
                  onClick={() => onNavigate('jobs')}
                >
                  Explore India Opportunity Hub
                </SecondaryButton>
              </div>
            </div>

            <div className="divide-y divide-[#E5DFD3] rounded-md border border-[#E5DFD3] bg-[#FAF8F5] lg:col-span-5">
              <button
                type="button"
                onClick={() => onNavigate('jobs')}
                className="flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-[#F3EFE8]"
              >
                <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    India Opportunity Hub
                  </p>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Internships, NSP scholarships, AICTE, apprenticeships &amp; API feeds.
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('roadmaps')}
                className="flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-[#F3EFE8]"
              >
                <MapIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    Discipline Roadmaps &amp; Live Docs
                  </p>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Full-Stack Web, AI/ML, DSA, and live developer articles.
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('coding')}
                className="flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-[#F3EFE8]"
              >
                <Code2 className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    Coding Lab &amp; Live Contests
                  </p>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Web Worker test runner plus live Codeforces schedules.
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('mentor')}
                className="flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-[#F3EFE8]"
              >
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C2591C]" />
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    AI Career Mentor
                  </p>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Multi-session coaching for resumes, DSA, and placement prep.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const completedChecklistCount = data
    ? data.onboardingChecklist.filter((c) => c.done).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#115E59] uppercase">
            {user.targetRole || user.headline || 'Student Workspace'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#1C1917] sm:text-3xl">
            Welcome back, {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Your live engineering ledger — roadmaps, India Opportunity Hub
            matches, weekly targets, and deadlines.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton type="button" onClick={() => onNavigate('jobs')}>
            India Opportunity Hub
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => onNavigate('mentor')}>
            Open AI Mentor
          </PrimaryButton>
        </div>
      </div>

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />

      {loading || !data ? (
        <LoadingRows count={4} />
      ) : (
        <>
          {/* Continue Learning + Weekly Focus Asymmetric Pair */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Panel className="flex flex-col justify-between lg:col-span-7">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#115E59] uppercase">
                    Continue Learning · {data.continueLearning.category}
                  </p>
                  <span className="font-mono text-xs text-[#57534E] tabular-nums">
                    {data.continueLearning.completedSteps}/
                    {data.continueLearning.totalSteps} steps
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold text-[#1C1917]">
                  {data.continueLearning.roadmapTitle}
                </h2>
                {data.continueLearning.nextStep ? (
                  <div className="mt-3 rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3.5">
                    <p className="text-xs font-semibold text-[#C2591C]">
                      Next Recommended Milestone
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#1C1917]">
                      {data.continueLearning.nextStep.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                      {data.continueLearning.nextStep.summary}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[#115E59]">
                    All steps in this roadmap are complete. Pick another track
                    or create a custom roadmap.
                  </p>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#E5DFD3] pt-3">
                <span className="font-mono text-xs text-[#78716C] tabular-nums">
                  Overall Curriculum: {data.metrics.overallProgressPct}%
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmaps')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#115E59] hover:underline"
                >
                  Resume Roadmap <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </Panel>

            <Panel tone="sand" className="flex flex-col justify-between lg:col-span-5">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Target className="h-4 w-4 text-[#C2591C]" />
                    <h2 className="font-display text-base font-semibold text-[#1C1917]">
                      Weekly Targets
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGoalsModalOpen(true)}
                    className="text-xs font-semibold text-[#115E59] hover:underline"
                  >
                    Edit Goals
                  </button>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#78716C]">
                  Week of {data.weeklyGoal.weekStart}
                </p>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#1C1917]">
                        Roadmap Steps
                      </span>
                      <span className="font-mono text-[#57534E] tabular-nums">
                        {data.weeklyProgress.roadmapStepsThisWeek}/
                        {data.weeklyGoal.targetRoadmapSteps}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DFD3]">
                      <div
                        className="h-full bg-[#115E59]"
                        style={{
                          width: `${Math.min(100, Math.round((data.weeklyProgress.roadmapStepsThisWeek / data.weeklyGoal.targetRoadmapSteps) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#1C1917]">
                        Coding Problems Solved
                      </span>
                      <span className="font-mono text-[#57534E] tabular-nums">
                        {data.weeklyProgress.codingSolvedThisWeek}/
                        {data.weeklyGoal.targetCodingProblems}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DFD3]">
                      <div
                        className="h-full bg-[#115E59]"
                        style={{
                          width: `${Math.min(100, Math.round((data.weeklyProgress.codingSolvedThisWeek / data.weeklyGoal.targetCodingProblems) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#1C1917]">
                        Job Applications Logged
                      </span>
                      <span className="font-mono text-[#57534E] tabular-nums">
                        {data.weeklyProgress.applicationsThisWeek}/
                        {data.weeklyGoal.targetApplications}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DFD3]">
                      <div
                        className="h-full bg-[#C2591C]"
                        style={{
                          width: `${Math.min(100, Math.round((data.weeklyProgress.applicationsThisWeek / data.weeklyGoal.targetApplications) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {data.weeklyGoal.focusNote ? (
                <p className="mt-3 border-t border-[#E5DFD3] pt-2.5 text-xs text-[#57534E]">
                  Focus: {data.weeklyGoal.focusNote}
                </p>
              ) : null}
            </Panel>
          </div>

          {/* 4-column editorial ledger metrics */}
          <div className="grid divide-y divide-[#E5DFD3] rounded-lg border border-[#E5DFD3] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
                <span>Roadmap Completion</span>
                <MapIcon className="h-4 w-4 text-[#115E59]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.metrics.overallProgressPct}%
              </p>
              <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                {data.metrics.completedRoadmapSteps} of{' '}
                {data.metrics.totalRoadmapSteps} milestones
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
                <span>Coding Solved</span>
                <Code2 className="h-4 w-4 text-[#115E59]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.metrics.solvedCodingCount}
              </p>
              <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                {data.metrics.aptitudeAttemptsCount} aptitude checks
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
                <span>Projects &amp; Pipeline</span>
                <FolderKanban className="h-4 w-4 text-[#C2591C]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.metrics.totalProjectsCount}
              </p>
              <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                {data.metrics.completedProjectsCount} shipped ·{' '}
                {data.metrics.jobApplicationsCount} job apps ·{' '}
                {data.metrics.savedOpportunitiesCount ?? 0} saved
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
                <span>Open Tasks &amp; Events</span>
                <Calendar className="h-4 w-4 text-[#115E59]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.metrics.openTasksCount}
              </p>
              <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                {data.metrics.registeredHackathonsCount} hackathons tracked
              </p>
            </div>
          </div>

          {/* Recommended India Hub Opportunities */}
          {data.recommendedOpportunities &&
          data.recommendedOpportunities.length > 0 ? (
            <Panel>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Matched Opportunities (India Hub)
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Ranked by your skills, target role, branch, and verified
                    Indian portals
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('jobs')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#115E59] hover:underline"
                >
                  Open Opportunity Hub <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {data.recommendedOpportunities.map((opp) => (
                  <div
                    key={opp.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1C1917]">
                        {opp.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#115E59]">
                        {opp.organization}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#57534E]">
                        {opp.category} · {opp.workMode}
                        {opp.stipendOrSalary ? ` · ${opp.stipendOrSalary}` : ''}
                      </p>
                    </div>
                    {opp.applyUrl ? (
                      <a
                        href={opp.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 rounded border border-[#D4CCB8] bg-white px-2.5 py-1 text-xs font-medium text-[#115E59] hover:bg-[#EEF6F4]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}

          {/* Onboarding Checklist + AI Mentor Suggestions */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Panel className="lg:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Workspace Readiness Checklist
                </h2>
                <span className="font-mono text-xs text-[#115E59] tabular-nums">
                  {completedChecklistCount}/{data.onboardingChecklist.length}
                </span>
              </div>
              <div className="divide-y divide-[#E5DFD3]">
                {data.onboardingChecklist.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#FAF8F5]"
                  >
                    <span className="flex items-center gap-2.5 text-sm">
                      {item.done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#115E59]" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[#78716C]" />
                      )}
                      <span
                        className={
                          item.done
                            ? 'text-[#78716C] line-through'
                            : 'font-medium text-[#1C1917]'
                        }
                      >
                        {item.label}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
                  </button>
                ))}
              </div>
            </Panel>

            <Panel className="lg:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#115E59]" />
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    AI Mentor Prompt Starters
                  </h2>
                </div>
                <span className="text-xs text-[#78716C]">
                  Tailored to your profile
                </span>
              </div>
              <div className="space-y-2.5">
                {data.mentorSuggestions.map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onOpenMentorPrompt(sug.prompt, sug.mode)}
                    className="flex w-full items-center justify-between gap-3 rounded-md border border-[#E5DFD3] bg-[#FAF8F5] px-3.5 py-2.5 text-left transition-colors hover:border-[#115E59] hover:bg-[#EEF6F4]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1917]">
                        {sug.label}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#57534E]">
                        {sug.prompt}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#115E59]" />
                  </button>
                ))}
              </div>
            </Panel>
          </div>

          {/* Roadmaps & Deadlines */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Panel className="lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Learning Roadmap Breakdown
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Progress across core engineering tracks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmaps')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#115E59] hover:underline"
                >
                  Open Roadmaps <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="divide-y divide-[#E5DFD3]">
                {data.roadmapBreakdown.map((rm) => (
                  <div key={rm.key} className="py-3 first:pt-0 last:pb-0">
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-medium text-[#1C1917]">
                        {rm.title}
                      </span>
                      <span className="font-mono text-xs text-[#57534E] tabular-nums">
                        {rm.completed}/{rm.total} · {rm.percentage}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3EFE8]">
                      <div
                        className="h-full rounded-full bg-[#115E59] transition-all duration-200"
                        style={{ width: `${rm.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Deadlines &amp; Schedule
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Applications, saved opportunities &amp; study blocks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#115E59] hover:underline"
                >
                  Planner <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {(!data.unifiedDeadlines || data.unifiedDeadlines.length === 0) &&
              data.upcomingEvents.length === 0 &&
              data.upcomingJobDeadlines.length === 0 &&
              data.openTasks.length === 0 ? (
                <EmptyState
                  title="Clear schedule ahead"
                  description="Add study blocks, job deadlines, or saved opportunity reminders to keep your week structured."
                  action={
                    <SecondaryButton
                      type="button"
                      onClick={() => onNavigate('planner')}
                    >
                      Open Planner
                    </SecondaryButton>
                  }
                />
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {(data.unifiedDeadlines || []).map((dl) => (
                    <button
                      key={dl.id}
                      type="button"
                      onClick={() => onNavigate(dl.route)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left first:pt-0 hover:bg-[#FAF8F5]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1C1917]">
                          {dl.title}
                        </p>
                        <p className="text-xs text-[#C2591C]">{dl.type}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-[#57534E] tabular-nums">
                        {dl.date}
                      </span>
                    </button>
                  ))}
                  {data.openTasks.slice(0, 3).map((t) => (
                    <div
                      key={`task-${t.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1C1917]">
                          {t.title}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          Task · {t.priority}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-[#78716C] tabular-nums">
                        {t.dueDate || 'Open'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* Projects, Hackathons & Activity */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Panel className="lg:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Active Projects
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="text-xs font-semibold text-[#115E59] hover:underline"
                >
                  Project Hub
                </button>
              </div>
              {data.recentProjects.length === 0 ? (
                <EmptyState
                  title="No projects logged yet"
                  description="Track your engineering builds and share them to your portfolio."
                  action={
                    <SecondaryButton
                      type="button"
                      onClick={() => onNavigate('projects')}
                    >
                      Add Project
                    </SecondaryButton>
                  }
                />
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {data.recentProjects.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1C1917]">
                          {p.title}
                        </p>
                        <p className="truncate text-xs text-[#57534E]">
                          {p.status}
                          {p.techStack.length > 0
                            ? ` · ${p.techStack.slice(0, 2).join(', ')}`
                            : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#115E59] tabular-nums">
                        {p.progress}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel className="lg:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Verified Hackathons
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('hackathons')}
                  className="text-xs font-semibold text-[#115E59] hover:underline"
                >
                  Hackathon Hub
                </button>
              </div>
              {data.upcomingHackathons.length === 0 ? (
                <EmptyState
                  title="No verified events listed"
                  description="Submit an official hackathon or explore partner portals in Hackathon Hub."
                  action={
                    <SecondaryButton
                      type="button"
                      onClick={() => onNavigate('hackathons')}
                    >
                      Browse Hub
                    </SecondaryButton>
                  }
                />
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {data.upcomingHackathons.map((h) => (
                    <div
                      key={h.id}
                      className="py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-[#1C1917]">
                          {h.title}
                        </p>
                        <span className="shrink-0 font-mono text-[11px] text-[#78716C]">
                          {h.startDate}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E]">
                        {h.organizer} · {h.mode}
                        {h.registration ? ` · ${h.registration.status}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel className="lg:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Recent Activity
                </h2>
                <span className="font-mono text-[11px] text-[#78716C]">
                  DB Log
                </span>
              </div>
              {data.recentActivity.length === 0 ? (
                <EmptyState
                  title="No activity yet"
                  description="Your completed milestones, runs, and submissions appear here."
                />
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {data.recentActivity.slice(0, 5).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1C1917]">
                          {act.action}
                        </p>
                        <p className="truncate text-xs text-[#57534E]">
                          {act.module}
                          {act.details ? ` · ${act.details}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[#78716C] tabular-nums">
                        {new Date(act.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}

      <Modal
        open={goalsModalOpen}
        onClose={() => setGoalsModalOpen(false)}
        title="Edit Weekly Learning Targets"
      >
        <form onSubmit={handleSaveGoals} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="goal-rm">Roadmap Steps</FieldLabel>
              <input
                id="goal-rm"
                type="number"
                min={1}
                max={30}
                value={goalForm.targetRoadmapSteps}
                onChange={(e) =>
                  setGoalForm((prev) => ({
                    ...prev,
                    targetRoadmapSteps: Number(e.target.value) || 1,
                  }))
                }
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="goal-code">Coding Solved</FieldLabel>
              <input
                id="goal-code"
                type="number"
                min={1}
                max={30}
                value={goalForm.targetCodingProblems}
                onChange={(e) =>
                  setGoalForm((prev) => ({
                    ...prev,
                    targetCodingProblems: Number(e.target.value) || 1,
                  }))
                }
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="goal-apps">Applications</FieldLabel>
              <input
                id="goal-apps"
                type="number"
                min={1}
                max={30}
                value={goalForm.targetApplications}
                onChange={(e) =>
                  setGoalForm((prev) => ({
                    ...prev,
                    targetApplications: Number(e.target.value) || 1,
                  }))
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="goal-note">Weekly Focus Note</FieldLabel>
            <input
              id="goal-note"
              type="text"
              maxLength={240}
              value={goalForm.focusNote}
              onChange={(e) =>
                setGoalForm((prev) => ({ ...prev, focusNote: e.target.value }))
              }
              placeholder="e.g. Finish PostgreSQL indexing and 3 sliding window problems"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton
              type="button"
              onClick={() => setGoalsModalOpen(false)}
            >
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={savingGoals}>
              Save Targets
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
