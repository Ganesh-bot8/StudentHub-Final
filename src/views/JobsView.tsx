import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ExternalLink,
  Flag,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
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

interface JobApp {
  id: number;
  listingId?: number | null;
  opportunityId?: number | null;
  company: string;
  role: string;
  workMode: string;
  location: string;
  applyUrl: string;
  stage: string;
  deadline: string;
  notes: string;
}

interface VerifiedJobListing {
  id: number;
  company: string;
  title: string;
  workMode: string;
  location: string;
  category: string;
  deadline: string;
  applyUrl: string;
  description: string;
}

interface OpportunityRecord {
  id: number;
  providerKey: string;
  externalId: string;
  title: string;
  organization: string;
  category: string;
  workMode: string;
  location: string;
  indiaEligible: boolean;
  isPaid: boolean;
  stipendOrSalary: string;
  skills: string[];
  eligibility: string;
  description: string;
  applyUrl: string;
  sourceName: string;
  sourceUrl: string;
  deadline: string;
  publishedAt: string;
  verificationStatus: string;
}

interface SavedOpportunityRecord {
  id: number;
  opportunityId: number;
  notes: string;
  reminderDate: string;
}

const STAGES = ['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

const HUB_CATEGORIES = [
  'All',
  'Internship',
  'Fresher',
  'Entry-Level',
  'Part-Time',
  'Remote',
  'Hackathon',
  'Scholarship',
  'Apprenticeship',
  'Coding Contest',
  'Research',
  'Open Source',
  'Free Certification',
];

const CAREER_PORTALS = [
  { name: 'National Career Service (Govt)', url: 'https://www.ncs.gov.in/' },
  { name: 'AICTE Internship Portal', url: 'https://internship.aicte-india.org/' },
  { name: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
  { name: 'Smart India Hackathon', url: 'https://www.sih.gov.in/' },
];

export function JobsView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [tab, setTab] = useState<'hub' | 'tracker' | 'listings'>('hub');
  const [jobs, setJobs] = useState<JobApp[]>([]);
  const [listings, setListings] = useState<VerifiedJobListing[]>([]);
  const [stageFilter, setStageFilter] = useState('All');
  const [listingQuery, setListingQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [trackingListingId, setTrackingListingId] = useState<number | null>(null);

  // India Opportunity Hub state
  const [hubItems, setHubItems] = useState<OpportunityRecord[]>([]);
  const [hubLoading, setHubLoading] = useState(true);
  const [hubQuery, setHubQuery] = useState('');
  const [hubSearchSubmitted, setHubSearchSubmitted] = useState('');
  const [hubCategory, setHubCategory] = useState('All');
  const [hubWorkMode, setHubWorkMode] = useState('All');
  const [hubPaid, setHubPaid] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [hubIndiaOnly, setHubIndiaOnly] = useState(true);
  const [hubVerifiedOnly, setHubVerifiedOnly] = useState(false);
  const [hubSavedOnly, setHubSavedOnly] = useState(false);
  const [hubSort, setHubSort] = useState<'latest' | 'deadline' | 'title'>('latest');
  const [hubPage, setHubPage] = useState(1);
  const [hubTotal, setHubTotal] = useState(0);
  const [hubTotalPages, setHubTotalPages] = useState(1);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [savedOpps, setSavedOpps] = useState<SavedOpportunityRecord[]>([]);
  const [trackedOppIds, setTrackedOppIds] = useState<number[]>([]);
  const [trackingOppId, setTrackingOppId] = useState<number | null>(null);
  const [savingOppId, setSavingOppId] = useState<number | null>(null);

  // Save/Notes modal for Opportunity Hub
  const [bookmarkTarget, setBookmarkTarget] = useState<OpportunityRecord | null>(null);
  const [bookmarkNotes, setBookmarkNotes] = useState('');
  const [bookmarkReminder, setBookmarkReminder] = useState('');
  const [bookmarkSaving, setBookmarkSaving] = useState(false);

  // Report modal for Opportunity Hub
  const [reportTarget, setReportTarget] = useState<OpportunityRecord | null>(null);
  const [reportReason, setReportReason] = useState('Expired deadline');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  // Personal application modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JobApp | null>(null);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [workMode, setWorkMode] = useState('Remote');
  const [location, setLocation] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [stage, setStage] = useState('Saved');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const listingsPromise = apiFetch<{ listings: VerifiedJobListing[] }>(
        '/api/jobs/listings'
      );
      const jobsPromise = user
        ? apiFetch<{ jobs: JobApp[] }>('/api/jobs')
        : Promise.resolve({ jobs: [] as JobApp[] });

      const [listingsRes, jobsRes] = await Promise.all([
        listingsPromise,
        jobsPromise,
      ]);
      setListings(listingsRes.listings);
      setJobs(jobsRes.jobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pipeline.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadHub = useCallback(async () => {
    setHubLoading(true);
    try {
      const params = new URLSearchParams({
        q: hubSearchSubmitted,
        category: hubCategory,
        workMode: hubWorkMode,
        paid: hubPaid,
        indiaOnly: String(hubIndiaOnly),
        verifiedOnly: String(hubVerifiedOnly),
        sort: hubSort,
        page: String(hubPage),
        pageSize: '15',
      });
      const res = await apiFetch<{
        items: OpportunityRecord[];
        pagination: { page: number; pageSize: number; total: number; totalPages: number };
        categoryCounts: Record<string, number>;
        saved: SavedOpportunityRecord[];
        trackedOpportunityIds: number[];
      }>(`/api/opportunities?${params.toString()}`);

      setHubItems(res.items);
      setHubTotal(res.pagination.total);
      setHubTotalPages(res.pagination.totalPages);
      setCategoryCounts(res.categoryCounts);
      setSavedOpps(res.saved);
      setTrackedOppIds(res.trackedOpportunityIds);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load India Opportunity Hub.'
      );
    } finally {
      setHubLoading(false);
    }
  }, [
    hubSearchSubmitted,
    hubCategory,
    hubWorkMode,
    hubPaid,
    hubIndiaOnly,
    hubVerifiedOnly,
    hubSort,
    hubPage,
    user?.id,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const savedOppMap = useMemo(() => {
    const map = new Map<number, SavedOpportunityRecord>();
    for (const s of savedOpps) {
      map.set(s.opportunityId, s);
    }
    return map;
  }, [savedOpps]);

  const trackedOppSet = useMemo(() => {
    const set = new Set<number>(trackedOppIds);
    for (const j of jobs) {
      if (j.opportunityId) set.add(j.opportunityId);
    }
    return set;
  }, [trackedOppIds, jobs]);

  const displayedHubItems = useMemo(() => {
    if (!hubSavedOnly) return hubItems;
    return hubItems.filter((item) => savedOppMap.has(item.id));
  }, [hubItems, hubSavedOnly, savedOppMap]);

  const trackedListingIds = useMemo(() => {
    const set = new Set<number>();
    for (const j of jobs) {
      if (j.listingId) set.add(j.listingId);
    }
    return set;
  }, [jobs]);

  const filteredApps = useMemo(
    () => jobs.filter((j) => stageFilter === 'All' || j.stage === stageFilter),
    [jobs, stageFilter]
  );

  const filteredListings = useMemo(() => {
    const q = listingQuery.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.location.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
    );
  }, [listings, listingQuery]);

  const handleHubSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setHubPage(1);
    setHubSearchSubmitted(hubQuery.trim());
  };

  const handleToggleSaveOpp = async (opp: OpportunityRecord) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setSavingOppId(opp.id);
    setError('');
    try {
      const res = await apiFetch<{
        saved: boolean;
        record: SavedOpportunityRecord | null;
      }>(`/api/opportunities/${opp.id}/save`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.saved && res.record) {
        setSavedOpps((prev) => [
          ...prev.filter((s) => s.opportunityId !== opp.id),
          res.record!,
        ]);
        setSuccess(`Bookmarked "${opp.title}".`);
      } else {
        setSavedOpps((prev) => prev.filter((s) => s.opportunityId !== opp.id));
        setSuccess(`Removed "${opp.title}" from saved bookmarks.`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update bookmark.'
      );
    } finally {
      setSavingOppId(null);
    }
  };

  const openBookmarkModal = (opp: OpportunityRecord) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const existing = savedOppMap.get(opp.id);
    setBookmarkTarget(opp);
    setBookmarkNotes(existing?.notes || '');
    setBookmarkReminder(existing?.reminderDate || opp.deadline || '');
  };

  const handleSaveBookmarkDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookmarkTarget) return;
    setBookmarkSaving(true);
    setError('');
    try {
      const res = await apiFetch<{
        saved: boolean;
        record: SavedOpportunityRecord | null;
      }>(`/api/opportunities/${bookmarkTarget.id}/save`, {
        method: 'POST',
        body: JSON.stringify({
          notes: bookmarkNotes,
          reminderDate: bookmarkReminder,
        }),
      });
      if (res.record) {
        setSavedOpps((prev) => [
          ...prev.filter((s) => s.opportunityId !== bookmarkTarget.id),
          res.record!,
        ]);
      }
      setSuccess(`Saved bookmark & reminder for "${bookmarkTarget.title}".`);
      setBookmarkTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save reminder.'
      );
    } finally {
      setBookmarkSaving(false);
    }
  };

  const handleTrackOpportunity = async (opp: OpportunityRecord) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setTrackingOppId(opp.id);
    setError('');
    setSuccess('');
    try {
      const res = await apiFetch<{ job: JobApp; alreadyTracked: boolean }>(
        `/api/opportunities/${opp.id}/track`,
        {
          method: 'POST',
          body: JSON.stringify({ stage: 'Saved' }),
        }
      );
      setTrackedOppIds((prev) =>
        prev.includes(opp.id) ? prev : [...prev, opp.id]
      );
      if (!res.alreadyTracked) {
        setJobs((prev) => [res.job, ...prev]);
        setSuccess(
          `Added "${opp.title}" (${opp.organization}) to My Pipeline.`
        );
      } else {
        setSuccess(`"${opp.title}" is already tracked in My Pipeline.`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to track opportunity.'
      );
    } finally {
      setTrackingOppId(null);
    }
  };

  const openReportModal = (opp: OpportunityRecord) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setReportTarget(opp);
    setReportReason('Expired deadline');
    setReportDetails('');
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setReportSubmitting(true);
    setError('');
    try {
      await apiFetch(`/api/opportunities/${reportTarget.id}/report`, {
        method: 'POST',
        body: JSON.stringify({
          reason: reportReason,
          details: reportDetails,
        }),
      });
      setSuccess(
        `Submitted report for "${reportTarget.title}". Administrators will review it.`
      );
      setReportTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit report.'
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  const openNew = () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setEditing(null);
    setCompany('');
    setRole('');
    setWorkMode('Remote');
    setLocation('');
    setApplyUrl('');
    setStage('Saved');
    setDeadline('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (j: JobApp) => {
    setEditing(j);
    setCompany(j.company);
    setRole(j.role);
    setWorkMode(j.workMode);
    setLocation(j.location);
    setApplyUrl(j.applyUrl);
    setStage(j.stage);
    setDeadline(j.deadline);
    setNotes(j.notes);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      company,
      role,
      workMode,
      location,
      applyUrl,
      stage,
      deadline,
      notes,
    };

    try {
      if (editing) {
        const res = await apiFetch<{ job: JobApp }>(`/api/jobs/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setJobs((prev) => prev.map((j) => (j.id === editing.id ? res.job : j)));
        setSuccess(`Updated "${res.job.role}" at ${res.job.company}.`);
      } else {
        const res = await apiFetch<{ job: JobApp }>('/api/jobs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setJobs((prev) => [res.job, ...prev]);
        setSuccess(`Added "${res.job.role}" to your pipeline.`);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save application.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStageChange = async (job: JobApp, nextStage: string) => {
    try {
      const res = await apiFetch<{ job: JobApp }>(`/api/jobs/${job.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          company: job.company,
          role: job.role,
          workMode: job.workMode,
          location: job.location,
          applyUrl: job.applyUrl,
          stage: nextStage,
          deadline: job.deadline,
          notes: job.notes,
        }),
      });
      setJobs((prev) => prev.map((item) => (item.id === job.id ? res.job : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stage.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/jobs/${id}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete application.');
    }
  };

  const handleTrackListing = async (listingId: number) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setTrackingListingId(listingId);
    setError('');
    setSuccess('');
    try {
      const res = await apiFetch<{ job: JobApp; alreadyTracked: boolean }>(
        `/api/jobs/listings/${listingId}/track`,
        { method: 'POST', body: JSON.stringify({ stage: 'Saved' }) }
      );
      if (!res.alreadyTracked) {
        setJobs((prev) => [res.job, ...prev]);
        setSuccess(`Saved "${res.job.role}" at ${res.job.company} to your personal tracker.`);
      } else {
        setSuccess(`"${res.job.role}" is already in your application tracker.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save listing.');
    } finally {
      setTrackingListingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="India Opportunity Hub & Pipeline"
        title="Opportunities & Jobs"
        subtitle="Discover verified Indian portals, API-synced internships, hackathons, scholarships, and apprenticeships, and track every application in one pipeline."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap rounded-md border border-[#D4CCB8] bg-[#F3EFE8] p-1">
              <button
                type="button"
                onClick={() => setTab('hub')}
                className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'hub'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                India Hub ({hubTotal})
              </button>
              <button
                type="button"
                onClick={() => setTab('tracker')}
                className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'tracker'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                My Pipeline ({jobs.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('listings')}
                className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'listings'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Verified Listings ({listings.length})
              </button>
            </div>
            <PrimaryButton type="button" onClick={openNew}>
              <Plus className="h-4 w-4" />
              Add Application
            </PrimaryButton>
          </div>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
      <StatusBanner type="success" message={success} onDismiss={() => setSuccess('')} />

      {tab === 'hub' ? (
        <div className="space-y-5">
          <Panel tone="sand" className="space-y-4">
            <form
              onSubmit={handleHubSearch}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716C]" />
                <input
                  type="search"
                  value={hubQuery}
                  onChange={(e) => setHubQuery(e.target.value)}
                  placeholder="Search internships, fresher roles, NSP scholarships, SIH hackathons, skills..."
                  className={`${inputClass} pl-9`}
                  aria-label="Search India Opportunity Hub"
                />
              </div>
              <PrimaryButton type="submit" className="px-4 py-2 text-xs">
                Search Hub
              </PrimaryButton>
            </form>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {HUB_CATEGORIES.map((cat) => {
                const count =
                  cat === 'All'
                    ? Object.values(categoryCounts).reduce((a, b) => a + b, 0)
                    : categoryCounts[cat] || 0;
                const active = hubCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setHubCategory(cat);
                      setHubPage(1);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#115E59] bg-[#115E59] text-white'
                        : 'border-[#D4CCB8] bg-white text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {cat}
                    {count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label
                  htmlFor="hub-work-mode"
                  className="mb-1 block text-[11px] font-semibold text-[#57534E] uppercase"
                >
                  Work Mode
                </label>
                <select
                  id="hub-work-mode"
                  value={hubWorkMode}
                  onChange={(e) => {
                    setHubWorkMode(e.target.value);
                    setHubPage(1);
                  }}
                  className={inputClass}
                >
                  <option value="All">All Modes</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="On-site">On-site</option>
                  <option value="Online">Online</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="hub-paid"
                  className="mb-1 block text-[11px] font-semibold text-[#57534E] uppercase"
                >
                  Compensation
                </label>
                <select
                  id="hub-paid"
                  value={hubPaid}
                  onChange={(e) => {
                    setHubPaid(e.target.value as 'all' | 'paid' | 'unpaid');
                    setHubPage(1);
                  }}
                  className={inputClass}
                >
                  <option value="all">Paid &amp; Unpaid</option>
                  <option value="paid">Paid / Stipend / Grant</option>
                  <option value="unpaid">Unpaid / Volunteer</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="hub-sort"
                  className="mb-1 block text-[11px] font-semibold text-[#57534E] uppercase"
                >
                  Sort By
                </label>
                <select
                  id="hub-sort"
                  value={hubSort}
                  onChange={(e) => {
                    setHubSort(e.target.value as 'latest' | 'deadline' | 'title');
                    setHubPage(1);
                  }}
                  className={inputClass}
                >
                  <option value="latest">Latest Synced</option>
                  <option value="deadline">Upcoming Deadline</option>
                  <option value="title">Title (A–Z)</option>
                </select>
              </div>

              <div className="flex flex-col justify-end gap-1.5 text-xs text-[#3F3A36]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hubIndiaOnly}
                    onChange={(e) => {
                      setHubIndiaOnly(e.target.checked);
                      setHubPage(1);
                    }}
                  />
                  India-eligible only
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hubVerifiedOnly}
                    onChange={(e) => {
                      setHubVerifiedOnly(e.target.checked);
                      setHubPage(1);
                    }}
                  />
                  Verified official portals only
                </label>
              </div>

              <div className="flex flex-col justify-end gap-1.5 text-xs text-[#3F3A36]">
                {user ? (
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={hubSavedOnly}
                      onChange={(e) => setHubSavedOnly(e.target.checked)}
                    />
                    Saved bookmarks ({savedOpps.length})
                  </label>
                ) : (
                  <span className="text-[#78716C]">
                    Sign in to bookmark &amp; set reminders.
                  </span>
                )}
              </div>
            </div>
          </Panel>

          {hubLoading ? (
            <LoadingRows count={4} />
          ) : displayedHubItems.length === 0 ? (
            <EmptyState
              title="No matching opportunities"
              description="Try clearing a filter, switching off Verified Portals Only, or asking an administrator to run an API provider sync in the Admin Console."
              action={
                <SecondaryButton
                  type="button"
                  onClick={() => {
                    setHubQuery('');
                    setHubSearchSubmitted('');
                    setHubCategory('All');
                    setHubWorkMode('All');
                    setHubPaid('all');
                    setHubVerifiedOnly(false);
                    setHubSavedOnly(false);
                    setHubPage(1);
                  }}
                >
                  Reset Filters
                </SecondaryButton>
              }
            />
          ) : (
            <>
              <div className="divide-y divide-[#E5DFD3] rounded-lg border border-[#E5DFD3] bg-white">
                {displayedHubItems.map((opp) => {
                  const savedRecord = savedOppMap.get(opp.id);
                  const isSaved = Boolean(savedRecord);
                  const isTracked = trackedOppSet.has(opp.id);

                  return (
                    <article
                      key={opp.id}
                      className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                            {opp.title}
                          </h2>
                          <span className="text-sm font-medium text-[#115E59]">
                            {opp.organization}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-semibold uppercase ${
                              opp.verificationStatus === 'verified'
                                ? 'text-[#115E59]'
                                : 'text-[#C2591C]'
                            }`}
                          >
                            {opp.verificationStatus === 'verified'
                              ? 'Verified Official Portal'
                              : 'External API'}
                          </span>
                        </div>

                        <p className="font-mono text-xs text-[#57534E] tabular-nums">
                          {opp.category} · {opp.workMode}
                          {opp.location ? ` · ${opp.location}` : ''}
                          {opp.stipendOrSalary ? ` · ${opp.stipendOrSalary}` : ''}
                          {opp.deadline ? ` · Deadline ${opp.deadline}` : ''}
                        </p>

                        {opp.eligibility ? (
                          <p className="text-xs font-medium text-[#3F3A36]">
                            Eligibility: {opp.eligibility}
                          </p>
                        ) : null}

                        {opp.description ? (
                          <p className="max-w-3xl text-sm leading-relaxed text-[#57534E]">
                            {opp.description}
                          </p>
                        ) : null}

                        {opp.skills.length > 0 ? (
                          <p className="font-mono text-[11px] text-[#78716C]">
                            Skills: {opp.skills.slice(0, 8).join(' · ')}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#78716C]">
                          <span>
                            Source:{' '}
                            {opp.sourceUrl ? (
                              <a
                                href={opp.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#115E59] hover:underline"
                              >
                                {opp.sourceName}
                              </a>
                            ) : (
                              opp.sourceName
                            )}
                          </span>
                          {savedRecord?.reminderDate ? (
                            <span className="font-mono text-[#115E59] tabular-nums">
                              Reminder: {savedRecord.reminderDate}
                            </span>
                          ) : null}
                          {savedRecord?.notes ? (
                            <span className="text-[#3F3A36]">
                              Note: {savedRecord.notes}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {opp.applyUrl ? (
                          <a
                            href={opp.applyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium whitespace-nowrap text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
                          >
                            Apply Officially
                            <ExternalLink className="h-3.5 w-3.5 text-[#115E59]" />
                          </a>
                        ) : null}

                        <SecondaryButton
                          type="button"
                          disabled={savingOppId === opp.id}
                          onClick={() =>
                            isSaved
                              ? openBookmarkModal(opp)
                              : void handleToggleSaveOpp(opp)
                          }
                          className="px-3 py-1.5 text-xs"
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck className="h-3.5 w-3.5 text-[#115E59]" />
                              Saved / Reminder
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-3.5 w-3.5" />
                              Save
                            </>
                          )}
                        </SecondaryButton>

                        <PrimaryButton
                          type="button"
                          loading={trackingOppId === opp.id}
                          disabled={isTracked}
                          onClick={() => void handleTrackOpportunity(opp)}
                          className="px-3 py-1.5 text-xs"
                        >
                          {isTracked ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              In Pipeline
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3.5 w-3.5" />
                              Track
                            </>
                          )}
                        </PrimaryButton>

                        <button
                          type="button"
                          onClick={() => openReportModal(opp)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-[#78716C] hover:bg-[#F3EFE8] hover:text-[#C2591C]"
                          title="Report expired or inaccurate listing"
                          aria-label={`Report ${opp.title}`}
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {hubTotalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-[#E5DFD3] pt-4 text-xs text-[#57534E]">
                  <span className="font-mono tabular-nums">
                    Page {hubPage} of {hubTotalPages} · {hubTotal} opportunities
                  </span>
                  <div className="flex gap-2">
                    <SecondaryButton
                      type="button"
                      disabled={hubPage <= 1}
                      onClick={() => setHubPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 text-xs"
                    >
                      Previous
                    </SecondaryButton>
                    <SecondaryButton
                      type="button"
                      disabled={hubPage >= hubTotalPages}
                      onClick={() =>
                        setHubPage((p) => Math.min(hubTotalPages, p + 1))
                      }
                      className="px-3 py-1.5 text-xs"
                    >
                      Next
                    </SecondaryButton>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : loading ? (
        <LoadingRows count={4} />
      ) : tab === 'listings' ? (
        <div className="space-y-5">
          <Panel
            tone="sand"
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716C]" />
              <input
                type="search"
                value={listingQuery}
                onChange={(e) => setListingQuery(e.target.value)}
                placeholder="Filter by role, company, location, or category..."
                className={`${inputClass} pl-9`}
                aria-label="Filter verified job listings"
              />
            </div>
            <p className="text-xs text-[#57534E]">
              Verified roles published by StudentHub administrators.
            </p>
          </Panel>

          {filteredListings.length === 0 ? (
            <EmptyState
              title="No curated job listings published yet"
              description="StudentHub never fabricates fake job postings. Administrators can publish verified roles from the Admin Console, or explore the India Opportunity Hub."
              action={
                <SecondaryButton type="button" onClick={() => setTab('hub')}>
                  Open India Hub
                </SecondaryButton>
              }
            />
          ) : (
            <div className="divide-y divide-[#E5DFD3] rounded-lg border border-[#E5DFD3] bg-white">
              {filteredListings.map((item) => {
                const isTracked = trackedListingIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                          {item.title}
                        </h2>
                        <span className="text-sm font-medium text-[#115E59]">
                          {item.company}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-[#57534E] tabular-nums">
                        {item.category} · {item.workMode}
                        {item.location ? ` · ${item.location}` : ''}
                        {item.deadline ? ` · Deadline ${item.deadline}` : ''}
                      </p>
                      {item.description ? (
                        <p className="max-w-2xl text-sm leading-relaxed text-[#57534E]">
                          {item.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {item.applyUrl ? (
                        <a
                          href={item.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
                        >
                          Apply Officially
                          <ExternalLink className="h-3.5 w-3.5 text-[#115E59]" />
                        </a>
                      ) : null}
                      <PrimaryButton
                        type="button"
                        loading={trackingListingId === item.id}
                        disabled={isTracked}
                        onClick={() => handleTrackListing(item.id)}
                        className="px-3 py-1.5 text-xs"
                      >
                        {isTracked ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Saved in Pipeline
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            Save to Tracker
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
      ) : !user ? (
        <Panel className="mx-auto max-w-lg py-10 text-center">
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Sign in to save personal applications
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            Browse the India Opportunity Hub freely, or sign in to maintain your
            personal application pipeline and interview notes.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <SecondaryButton type="button" onClick={() => setTab('hub')}>
              Browse India Hub
            </SecondaryButton>
            <PrimaryButton type="button" onClick={onOpenAuth}>
              Sign in
            </PrimaryButton>
          </div>
        </Panel>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {STAGES.map((st) => {
              const count = jobs.filter((j) => j.stage === st).length;
              const active = stageFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStageFilter(active ? 'All' : st)}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#115E59] bg-[#EEF6F4]'
                      : 'border-[#E5DFD3] bg-white hover:bg-[#F3EFE8]/70'
                  }`}
                >
                  <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                    {st}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                    {count}
                  </p>
                </button>
              );
            })}
          </div>

          {filteredApps.length === 0 ? (
            <EmptyState
              title={
                stageFilter === 'All'
                  ? 'No applications tracked yet'
                  : `No applications in "${stageFilter}"`
              }
              description="Track any role from the India Opportunity Hub or log an external application manually."
              action={
                <div className="flex flex-wrap gap-2">
                  {stageFilter !== 'All' ? (
                    <SecondaryButton
                      type="button"
                      onClick={() => setStageFilter('All')}
                    >
                      Show All Stages
                    </SecondaryButton>
                  ) : null}
                  <PrimaryButton type="button" onClick={openNew}>
                    Track First Opportunity
                  </PrimaryButton>
                </div>
              }
            />
          ) : (
            <Panel className="overflow-x-auto p-0">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5DFD3] bg-[#F3EFE8] text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                    <th className="px-4 py-3">Role &amp; Company</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]/70">
                  {filteredApps.map((j) => (
                    <tr key={j.id} className="hover:bg-[#FAF8F5]">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2 font-medium text-[#1C1917]">
                          <span>{j.role}</span>
                          {j.applyUrl ? (
                            <a
                              href={j.applyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-[#115E59] hover:underline"
                              aria-label="Open application link"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#57534E]">
                          {j.company}
                          {j.location ? ` · ${j.location}` : ''}
                        </p>
                        {j.notes ? (
                          <p className="mt-1 line-clamp-1 max-w-md text-xs text-[#78716C]">
                            {j.notes}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap text-[#57534E]">
                        {j.workMode}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <select
                          aria-label={`Stage for ${j.role}`}
                          value={j.stage}
                          onChange={(e) => handleQuickStageChange(j, e.target.value)}
                          className="rounded border border-[#D4CCB8] bg-white px-2.5 py-1 text-xs font-medium text-[#1C1917] focus:border-[#115E59] focus:outline-none"
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-[#57534E] tabular-nums">
                        {j.deadline || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex gap-2">
                          <SecondaryButton
                            type="button"
                            onClick={() => openEdit(j)}
                            className="px-2.5 py-1 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </SecondaryButton>
                          <DangerButton
                            type="button"
                            onClick={() => handleDelete(j.id)}
                            aria-label={`Delete ${j.role}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </DangerButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>
      )}

      <Panel
        tone="sand"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#1C1917]">
            Verified Official Indian Portals
          </h2>
          <p className="text-xs text-[#57534E]">
            Direct links to government &amp; academic portals for scholarships,
            apprenticeships, and internships.
          </p>
        </div>
        <div className="flex flex-wrap gap-5 text-xs">
          {CAREER_PORTALS.map((portal) => (
            <a
              key={portal.name}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#115E59] hover:underline"
            >
              {portal.name}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ))}
        </div>
      </Panel>

      <Modal
        open={Boolean(bookmarkTarget)}
        onClose={() => setBookmarkTarget(null)}
        title="Bookmark & Reminder"
      >
        <form onSubmit={handleSaveBookmarkDetails} className="space-y-4">
          <p className="text-xs text-[#57534E]">
            Save personal notes and a deadline reminder for{' '}
            <strong className="text-[#1C1917]">{bookmarkTarget?.title}</strong>.
          </p>
          <div>
            <FieldLabel htmlFor="opp-reminder-date">Reminder Date</FieldLabel>
            <input
              id="opp-reminder-date"
              type="date"
              value={bookmarkReminder}
              onChange={(e) => setBookmarkReminder(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="opp-reminder-notes">Personal Notes</FieldLabel>
            <textarea
              id="opp-reminder-notes"
              rows={3}
              value={bookmarkNotes}
              onChange={(e) => setBookmarkNotes(e.target.value)}
              placeholder="Documents needed, referral contact, eligibility check..."
              className={inputClass}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <DangerButton
              type="button"
              onClick={async () => {
                if (!bookmarkTarget) return;
                await handleToggleSaveOpp(bookmarkTarget);
                setBookmarkTarget(null);
              }}
            >
              Remove Bookmark
            </DangerButton>
            <div className="flex gap-2">
              <SecondaryButton
                type="button"
                onClick={() => setBookmarkTarget(null)}
              >
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={bookmarkSaving}>
                Save Reminder
              </PrimaryButton>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Report Opportunity Listing"
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <p className="text-xs text-[#57534E]">
            Flag outdated deadlines, broken official URLs, or inaccurate eligibility for{' '}
            <strong className="text-[#1C1917]">{reportTarget?.title}</strong>.
          </p>
          <div>
            <FieldLabel htmlFor="opp-report-reason">Reason</FieldLabel>
            <select
              id="opp-report-reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className={inputClass}
            >
              <option value="Expired deadline">Expired deadline</option>
              <option value="Broken apply link">Broken apply link</option>
              <option value="Inaccurate eligibility or location">
                Inaccurate eligibility or location
              </option>
              <option value="Suspicious or spam posting">
                Suspicious or spam posting
              </option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="opp-report-details">Additional Details</FieldLabel>
            <textarea
              id="opp-report-details"
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional context to help administrators verify..."
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton
              type="button"
              onClick={() => setReportTarget(null)}
            >
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={reportSubmitting}>
              Submit Report
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Application' : 'Add Opportunity'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="job-company">Company</FieldLabel>
              <input
                id="job-company"
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="job-role">Role</FieldLabel>
              <input
                id="job-role"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Software Engineer Intern"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="job-mode">Work Mode</FieldLabel>
              <select
                id="job-mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className={inputClass}
              >
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="job-stage">Stage</FieldLabel>
              <select
                id="job-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className={inputClass}
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="job-deadline">Deadline</FieldLabel>
              <input
                id="job-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="job-loc">Location</FieldLabel>
              <input
                id="job-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru / Remote"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="job-url">Official Application URL</FieldLabel>
              <input
                id="job-url"
                type="url"
                value={applyUrl}
                onChange={(e) => setApplyUrl(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="job-notes">Notes</FieldLabel>
            <textarea
              id="job-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recruiter contact, OA date, referral note..."
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={saving}>
              Save Application
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
