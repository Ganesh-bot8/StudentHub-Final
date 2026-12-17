import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ModuleKey, UserProfile } from '../types.ts';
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

export interface HackathonItem {
  id: number;
  createdByUserId: number | null;
  title: string;
  organizer: string;
  description: string;
  mode: string;
  location: string;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  submissionDeadline: string;
  officialUrl: string;
  tracks: string[];
  prizePool: string;
  verificationStatus: string;
}

interface HackathonRegistration {
  id: number;
  hackathonId: number;
  status: string;
  externalRegistered: boolean;
  notes: string;
}

interface OfficialPortal {
  name: string;
  url: string;
  focus: string;
}

function getEventPhase(startDate: string, endDate: string): 'Upcoming' | 'Ongoing' | 'Ended' {
  const today = new Date().toISOString().slice(0, 10);
  if (today < startDate) return 'Upcoming';
  if (today > endDate) return 'Ended';
  return 'Ongoing';
}

export function HackathonsView({
  user,
  onNavigate,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onNavigate: (module: ModuleKey) => void;
  onOpenAuth: () => void;
}) {
  const [hackathons, setHackathons] = useState<HackathonItem[]>([]);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [registrations, setRegistrations] = useState<HackathonRegistration[]>([]);
  const [officialPortals, setOfficialPortals] = useState<OfficialPortal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [query, setQuery] = useState('');
  const [filterTab, setFilterTab] = useState<
    'All' | 'Upcoming' | 'Ongoing' | 'Ended' | 'Saved'
  >('All');

  const [selectedHackathon, setSelectedHackathon] = useState<HackathonItem | null>(null);
  const [regStatus, setRegStatus] = useState('Interested');
  const [externalRegistered, setExternalRegistered] = useState(false);
  const [regNotes, setRegNotes] = useState('');
  const [savingReg, setSavingReg] = useState(false);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState('Online');
  const [location, setLocation] = useState('Online');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [submissionDeadline, setSubmissionDeadline] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [prizePool, setPrizePool] = useState('');
  const [tracksText, setTracksText] = useState('');

  const loadHackathons = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        hackathons: HackathonItem[];
        savedIds: number[];
        registrations: HackathonRegistration[];
        officialPortals: OfficialPortal[];
      }>('/api/hackathons');
      setHackathons(res.hackathons);
      setSavedIds(res.savedIds);
      setRegistrations(res.registrations);
      setOfficialPortals(res.officialPortals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load hackathons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHackathons();
  }, [loadHackathons, user?.id]);

  const regMap = useMemo(() => {
    const map = new Map<number, HackathonRegistration>();
    for (const r of registrations) {
      map.set(r.hackathonId, r);
    }
    return map;
  }, [registrations]);

  const filteredHackathons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hackathons.filter((h) => {
      const phase = getEventPhase(h.startDate, h.endDate);
      if (filterTab === 'Saved' && !savedIds.includes(h.id)) return false;
      if (
        (filterTab === 'Upcoming' || filterTab === 'Ongoing' || filterTab === 'Ended') &&
        phase !== filterTab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        h.title.toLowerCase().includes(q) ||
        h.organizer.toLowerCase().includes(q) ||
        h.location.toLowerCase().includes(q) ||
        h.tracks.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [hackathons, query, filterTab, savedIds]);

  const toggleSave = async (hackathonId: number) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setError('');
    try {
      const res = await apiFetch<{ saved: boolean }>(
        `/api/hackathons/${hackathonId}/save`,
        { method: 'POST' }
      );
      setSavedIds((prev) =>
        res.saved ? [...prev, hackathonId] : prev.filter((id) => id !== hackathonId)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bookmark.');
    }
  };

  const openDetailsModal = (hack: HackathonItem) => {
    const existingReg = regMap.get(hack.id);
    setRegStatus(existingReg?.status || 'Interested');
    setExternalRegistered(Boolean(existingReg?.externalRegistered));
    setRegNotes(existingReg?.notes || '');
    setSelectedHackathon(hack);
  };

  const handleSaveRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHackathon) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    setSavingReg(true);
    setError('');
    try {
      const res = await apiFetch<{ registration: HackathonRegistration }>(
        `/api/hackathons/${selectedHackathon.id}/register`,
        {
          method: 'POST',
          body: JSON.stringify({
            status: regStatus,
            externalRegistered,
            notes: regNotes,
          }),
        }
      );
      setRegistrations((prev) => {
        const filtered = prev.filter(
          (r) => r.hackathonId !== selectedHackathon.id
        );
        return [...filtered, res.registration];
      });
      setSuccess(`Updated tracking for "${selectedHackathon.title}".`);
      setSelectedHackathon(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save tracking status.'
      );
    } finally {
      setSavingReg(false);
    }
  };

  const handleCreateHackathon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (endDate && startDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const tracks = tracksText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await apiFetch<{ hackathon: HackathonItem }>('/api/hackathons', {
        method: 'POST',
        body: JSON.stringify({
          title,
          organizer,
          description,
          mode,
          location,
          startDate,
          endDate,
          registrationDeadline,
          submissionDeadline,
          officialUrl,
          prizePool,
          tracks,
        }),
      });
      setHackathons((prev) => [res.hackathon, ...prev]);
      setSuccess(
        res.hackathon.verificationStatus === 'verified'
          ? `Published verified hackathon "${res.hackathon.title}".`
          : `Submitted "${res.hackathon.title}" for admin verification. It is visible in your workspace now.`
      );
      setSubmitOpen(false);
      setTitle('');
      setOrganizer('');
      setDescription('');
      setMode('Online');
      setLocation('Online');
      setStartDate('');
      setEndDate('');
      setRegistrationDeadline('');
      setSubmissionDeadline('');
      setOfficialUrl('');
      setPrizePool('');
      setTracksText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit hackathon.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Competitions & Events"
        title="Hackathon Hub"
        subtitle="Discover verified hackathons, separate official external registration from StudentHub progress tracking, and coordinate team deliverables."
        action={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton type="button" onClick={() => onNavigate('teams')}>
              <Users className="h-4 w-4" />
              Team Workspaces
            </SecondaryButton>
            <PrimaryButton
              type="button"
              onClick={() => {
                if (!user) {
                  onOpenAuth();
                  return;
                }
                setSubmitOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Submit Official Event
            </PrimaryButton>
          </div>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
      <StatusBanner type="success" message={success} onDismiss={() => setSuccess('')} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Panel tone="sand" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716C]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by event name, organizer, location, or track..."
                className={`${inputClass} pl-9`}
                aria-label="Search hackathons"
              />
            </div>
            <div className="flex flex-wrap gap-1 rounded-md border border-[#D4CCB8] bg-[#FAF8F5] p-1">
              {(['All', 'Upcoming', 'Ongoing', 'Ended', 'Saved'] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterTab(tab)}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      filterTab === tab
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
          </Panel>

          {loading ? (
            <LoadingRows count={4} />
          ) : filteredHackathons.length === 0 ? (
            <EmptyState
              title="No matching hackathons listed"
              description="StudentHub never fabricates events or dates. Submit an official event you are entering or explore verified portals on the right."
              action={
                <PrimaryButton
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onOpenAuth();
                      return;
                    }
                    setSubmitOpen(true);
                  }}
                >
                  Submit Official Hackathon
                </PrimaryButton>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredHackathons.map((hack) => {
                const phase = getEventPhase(hack.startDate, hack.endDate);
                const isSaved = savedIds.includes(hack.id);
                const reg = regMap.get(hack.id);

                return (
                  <Panel key={hack.id} className="space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                            {hack.title}
                          </h2>
                          <span
                            className={`font-mono text-[11px] font-semibold uppercase ${
                              phase === 'Ongoing'
                                ? 'text-[#115E59]'
                                : phase === 'Upcoming'
                                  ? 'text-[#C2591C]'
                                  : 'text-[#78716C]'
                            }`}
                          >
                            {phase}
                          </span>
                          {hack.verificationStatus !== 'verified' ? (
                            <span className="font-mono text-[11px] font-medium text-[#C2591C]">
                              ·{' '}
                              {hack.verificationStatus === 'pending'
                                ? 'Pending Verification'
                                : 'Rejected'}
                            </span>
                          ) : null}
                        </div>

                        <p className="mt-1 text-xs text-[#57534E]">
                          Organized by{' '}
                          <span className="font-medium text-[#1C1917]">
                            {hack.organizer}
                          </span>
                          {hack.prizePool ? ` · Prize pool ${hack.prizePool}` : ''}
                        </p>

                        {reg ? (
                          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#115E59]">
                            <span className="font-semibold">
                              Status: {reg.status}
                            </span>
                            {reg.externalRegistered ? (
                              <span className="inline-flex items-center gap-1 text-[#0F4C48]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Official Portal Confirmed
                              </span>
                            ) : (
                              <span className="text-[#C2591C]">
                                · External registration unconfirmed
                              </span>
                            )}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSave(hack.id)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            isSaved
                              ? 'border-[#115E59] bg-[#EEF6F4] text-[#115E59]'
                              : 'border-[#D4CCB8] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                        <SecondaryButton
                          type="button"
                          onClick={() => openDetailsModal(hack)}
                          className="px-3 py-1.5 text-xs"
                        >
                          Details &amp; Track
                        </SecondaryButton>
                      </div>
                    </div>

                    <p className="line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                      {hack.description}
                    </p>

                    <div className="grid gap-2 border-t border-[#E5DFD3] pt-3 text-xs text-[#57534E] sm:grid-cols-3">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
                        <span className="font-mono tabular-nums">
                          {hack.startDate} to {hack.endDate}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
                        <span>
                          {hack.mode} · {hack.location}
                        </span>
                      </div>
                      <div>
                        Reg. closes:{' '}
                        <span className="font-mono font-medium text-[#1C1917] tabular-nums">
                          {hack.registrationDeadline}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="font-mono text-[11px] text-[#78716C]">
                        {hack.tracks.join(' · ')}
                      </p>
                      {hack.officialUrl ? (
                        <a
                          href={hack.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#115E59] hover:underline"
                        >
                          Official Registration Portal{' '}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Panel tone="sand" className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Verified Official Directories
            </h2>
            <p className="text-xs leading-relaxed text-[#57534E]">
              Browse live external hackathon directories directly, then submit any competition you join to manage teammates and deadlines in StudentHub.
            </p>
            <div className="divide-y divide-[#E5DFD3]">
              {officialPortals.map((portal) => (
                <a
                  key={portal.name}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-3 py-3 transition-colors first:pt-1 last:pb-1 hover:text-[#115E59]"
                >
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">
                      {portal.name}
                    </p>
                    <p className="text-xs text-[#57534E]">{portal.focus}</p>
                  </div>
                  <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" />
                </a>
              ))}
            </div>
          </Panel>

          {user ? (
            <Panel className="space-y-3">
              <h2 className="font-display text-base font-semibold text-[#1C1917]">
                Your Event Summary
              </h2>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3">
                  <p className="font-mono text-xl font-semibold text-[#1C1917] tabular-nums">
                    {savedIds.length}
                  </p>
                  <p className="text-xs text-[#57534E]">Saved Events</p>
                </div>
                <div className="rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3">
                  <p className="font-mono text-xl font-semibold text-[#1C1917] tabular-nums">
                    {registrations.length}
                  </p>
                  <p className="text-xs text-[#57534E]">Tracked Statuses</p>
                </div>
              </div>
              <SecondaryButton
                type="button"
                onClick={() => onNavigate('teams')}
                className="w-full"
              >
                Open Team Workspaces
              </SecondaryButton>
            </Panel>
          ) : null}
        </div>
      </div>

      <Modal
        open={Boolean(selectedHackathon)}
        onClose={() => setSelectedHackathon(null)}
        title={selectedHackathon?.title || 'Hackathon Details'}
      >
        {selectedHackathon ? (
          <div className="space-y-5">
            <div className="space-y-2 text-sm text-[#44403C]">
              <p className="text-xs font-medium text-[#57534E]">
                {selectedHackathon.organizer} · {selectedHackathon.mode} ·{' '}
                {selectedHackathon.location}
              </p>
              <p className="leading-relaxed">{selectedHackathon.description}</p>
            </div>

            <div className="grid gap-3 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-3.5 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#57534E]">Event Window</p>
                <p className="mt-0.5 font-mono font-medium text-[#1C1917] tabular-nums">
                  {selectedHackathon.startDate} to {selectedHackathon.endDate}
                </p>
              </div>
              <div>
                <p className="text-[#57534E]">Registration Deadline</p>
                <p className="mt-0.5 font-mono font-medium text-[#1C1917] tabular-nums">
                  {selectedHackathon.registrationDeadline}
                </p>
              </div>
              <div>
                <p className="text-[#57534E]">Submission Deadline</p>
                <p className="mt-0.5 font-mono font-medium text-[#1C1917] tabular-nums">
                  {selectedHackathon.submissionDeadline || selectedHackathon.endDate}
                </p>
              </div>
              <div>
                <p className="text-[#57534E]">Official Portal</p>
                <a
                  href={selectedHackathon.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#115E59] hover:underline"
                >
                  Open External Registration <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <form
              onSubmit={handleSaveRegistration}
              className="space-y-3 border-t border-[#E5DFD3] pt-4"
            >
              <h3 className="text-sm font-semibold text-[#1C1917]">
                StudentHub Progress Tracking
              </h3>
              <div>
                <FieldLabel htmlFor="reg-status">Internal Tracking Stage</FieldLabel>
                <select
                  id="reg-status"
                  value={regStatus}
                  onChange={(e) => setRegStatus(e.target.value)}
                  className={inputClass}
                >
                  <option value="Interested">Interested</option>
                  <option value="Registered">Registered</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="Submitted">Submitted</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 rounded-md border border-[#E5DFD3] bg-white p-3 text-xs">
                <input
                  type="checkbox"
                  checked={externalRegistered}
                  onChange={(e) => setExternalRegistered(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#115E59]"
                />
                <span className="leading-relaxed text-[#44403C]">
                  <strong className="text-[#1C1917]">
                    External Portal Registration Completed:
                  </strong>{' '}
                  Check this once you have formally registered on the organizer&apos;s official website above.
                </span>
              </label>

              <div>
                <FieldLabel htmlFor="reg-notes">Personal / Team Notes</FieldLabel>
                <textarea
                  id="reg-notes"
                  rows={3}
                  value={regNotes}
                  onChange={(e) => setRegNotes(e.target.value)}
                  placeholder="Confirmation ID, chosen track, or mentor check-in time..."
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-2">
                <SecondaryButton
                  type="button"
                  onClick={() => setSelectedHackathon(null)}
                >
                  Close
                </SecondaryButton>
                <PrimaryButton type="submit" loading={savingReg}>
                  {user ? 'Save Tracking Status' : 'Sign in to Track'}
                </PrimaryButton>
              </div>
            </form>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit Official Hackathon"
      >
        <form onSubmit={handleCreateHackathon} className="space-y-3.5">
          <p className="text-xs leading-relaxed text-[#57534E]">
            Provide verified event details and the official registration URL. Student submissions enter the admin verification queue and remain visible in your workspace immediately.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="hack-title">Event Title</FieldLabel>
              <input
                id="hack-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Official Hackathon Name"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-org">Organizer</FieldLabel>
              <input
                id="hack-org"
                type="text"
                required
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
                placeholder="University / Organization"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-mode">Mode</FieldLabel>
              <select
                id="hack-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className={inputClass}
              >
                <option value="Online">Online</option>
                <option value="Hybrid">Hybrid</option>
                <option value="In-Person">In-Person</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="hack-loc">Location</FieldLabel>
              <input
                id="hack-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Online or City, Country"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-start">Start Date</FieldLabel>
              <input
                id="hack-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-end">End Date</FieldLabel>
              <input
                id="hack-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-reg-dl">Registration Deadline</FieldLabel>
              <input
                id="hack-reg-dl"
                type="date"
                required
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-sub-dl">Submission Deadline</FieldLabel>
              <input
                id="hack-sub-dl"
                type="date"
                value={submissionDeadline}
                onChange={(e) => setSubmissionDeadline(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="hack-url">Official Registration URL</FieldLabel>
            <input
              id="hack-url"
              type="url"
              required
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://devpost.com/..."
              className={inputClass}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="hack-tracks">Tracks (comma-separated)</FieldLabel>
              <input
                id="hack-tracks"
                type="text"
                value={tracksText}
                onChange={(e) => setTracksText(e.target.value)}
                placeholder="AI, FinTech, Open Source"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hack-prize">Prize Pool (optional)</FieldLabel>
              <input
                id="hack-prize"
                type="text"
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                placeholder="$10,000 total"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="hack-desc">Event Overview</FieldLabel>
            <textarea
              id="hack-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Eligibility, theme, and judging focus from the official announcement."
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setSubmitOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={submitting}>
              Submit Hackathon
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
