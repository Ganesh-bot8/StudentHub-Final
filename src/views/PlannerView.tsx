import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Circle, Clock, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
  AuthGateCard,
  DangerButton,
  EmptyState,
  FieldLabel,
  LoadingRows,
  PageHeader,
  Panel,
  PrimaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

interface PlannerEvent {
  id: number;
  title: string;
  category: string;
  eventDate: string;
  timeSlot: string;
  priority: string;
  completed: boolean;
}

interface UnifiedDeadline {
  id: string;
  title: string;
  source: string;
  date: string;
}

export function PlannerView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [deadlines, setDeadlines] = useState<UnifiedDeadline[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Study');
  const [eventDate, setEventDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [timeSlot, setTimeSlot] = useState('');
  const [priority, setPriority] = useState('Medium');

  const [filterCat, setFilterCat] = useState('All');
  const [showCompleted, setShowCompleted] = useState(true);

  const loadPlanner = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        events: PlannerEvent[];
        deadlines?: UnifiedDeadline[];
      }>('/api/planner');
      setEvents(res.events);
      setDeadlines(res.deadlines || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load planner.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadPlanner();
  }, [loadPlanner]);

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (filterCat !== 'All' && ev.category !== filterCat) return false;
      if (!showCompleted && ev.completed) return false;
      return true;
    });
  }, [events, filterCat, showCompleted]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, PlannerEvent[]>();
    for (const ev of filtered) {
      const list = map.get(ev.eventDate) || [];
      list.push(ev);
      map.set(ev.eventDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  if (!user) {
    return <AuthGateCard featureName="Student Planner" onOpenAuth={onOpenAuth} />;
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !eventDate) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ event: PlannerEvent }>('/api/planner', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          category,
          eventDate,
          timeSlot: timeSlot.trim(),
          priority,
        }),
      });
      setEvents((prev) =>
        [...prev, res.event].sort((a, b) => a.eventDate.localeCompare(b.eventDate))
      );
      setTitle('');
      setTimeSlot('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add event.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (ev: PlannerEvent) => {
    setError('');
    try {
      const res = await apiFetch<{ event: PlannerEvent }>(
        `/api/planner/${ev.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ completed: !ev.completed }),
        }
      );
      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? res.event : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update event.');
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/api/planner/${id}`, { method: 'DELETE' });
      setEvents((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event.');
    }
  };

  const openCount = events.filter((e) => !e.completed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Time & Cadence"
        title="Student Planner"
        subtitle="Schedule study blocks, interview practice, and view unified deadlines from job applications, hackathons, saved opportunities, and tasks."
        action={
          <div className="rounded-md border border-[#D4CCB8] bg-[#F3EFE8] px-3.5 py-2 text-xs text-[#57534E] tabular-nums">
            <span className="font-mono font-semibold text-[#1C1917]">
              {openCount}
            </span>{' '}
            upcoming ·{' '}
            <span className="font-mono font-semibold text-[#C2591C]">
              {deadlines.length}
            </span>{' '}
            synced deadlines
          </div>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Panel className="space-y-4">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Schedule Session or Deadline
            </h2>
            <form onSubmit={handleAdd} className="space-y-3.5">
              <div>
                <FieldLabel htmlFor="pl-title">Title</FieldLabel>
                <input
                  id="pl-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Graphs Mock Interview"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel htmlFor="pl-cat">Category</FieldLabel>
                  <select
                    id="pl-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Study">Study</option>
                    <option value="Interview Prep">Interview Prep</option>
                    <option value="Hackathon">Hackathon</option>
                    <option value="Assignment">Assignment</option>
                    <option value="Career">Career</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="pl-prio">Priority</FieldLabel>
                  <select
                    id="pl-prio"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={inputClass}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel htmlFor="pl-date">Date</FieldLabel>
                  <input
                    id="pl-date"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="pl-time">Time Slot (optional)</FieldLabel>
                  <input
                    id="pl-time"
                    type="text"
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    placeholder="18:00 - 19:30"
                    className={inputClass}
                  />
                </div>
              </div>
              <PrimaryButton type="submit" loading={saving} className="w-full">
                <Plus className="h-4 w-4" />
                Add to Planner
              </PrimaryButton>
            </form>
          </Panel>

          <Panel tone="sand" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#C2591C]" />
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Synced Deadlines
                </h2>
              </div>
              <span className="font-mono text-xs text-[#57534E] tabular-nums">
                {deadlines.length}
              </span>
            </div>
            {deadlines.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#57534E]">
                Deadlines from tracked applications, hackathon registrations,
                saved India Hub reminders, and dated tasks appear here
                automatically.
              </p>
            ) : (
              <div className="divide-y divide-[#E5DFD3]">
                {deadlines.slice(0, 10).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1C1917]">
                        {d.title}
                      </p>
                      <p className="text-[11px] text-[#57534E]">{d.source}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-medium text-[#C2591C] tabular-nums">
                      {d.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <Panel tone="sand" className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Study', 'Interview Prep', 'Hackathon', 'Assignment', 'Career'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      filterCat === cat
                        ? 'bg-[#115E59] text-white'
                        : 'border border-[#D4CCB8] bg-white text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#57534E]">
              <input
                type="checkbox"
                checked={showCompleted}
                onChange={(e) => setShowCompleted(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#115E59]"
              />
              Show completed
            </label>
          </Panel>

          {loading ? (
            <LoadingRows count={4} />
          ) : groupedByDate.length === 0 ? (
            <EmptyState
              title="Your agenda is clear"
              description="Schedule your next study session, hackathon checkpoint, or application deadline using the form."
            />
          ) : (
            <div className="space-y-4">
              {groupedByDate.map(([date, dayEvents]) => (
                <Panel key={date} className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#E5DFD3] pb-2">
                    <Calendar className="h-4 w-4 text-[#115E59]" />
                    <h3 className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums">
                      {date}
                    </h3>
                  </div>
                  <div className="divide-y divide-[#E5DFD3]/70">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <button
                          type="button"
                          onClick={() => void handleToggle(ev)}
                          className="flex min-w-0 flex-1 items-start gap-3 text-left"
                        >
                          {ev.completed ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`truncate text-sm font-medium ${
                                ev.completed
                                  ? 'text-[#78716C] line-through'
                                  : 'text-[#1C1917]'
                              }`}
                            >
                              {ev.title}
                            </p>
                            <p className="text-xs text-[#57534E]">
                              {ev.category} · {ev.priority} priority
                              {ev.timeSlot ? ` · ${ev.timeSlot}` : ''}
                            </p>
                          </div>
                        </button>
                        <DangerButton
                          type="button"
                          onClick={() => void handleDelete(ev.id)}
                          aria-label={`Delete ${ev.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </DangerButton>
                      </div>
                    ))}
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
