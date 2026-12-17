import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Pin, Plus, Trash2 } from 'lucide-react';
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

interface NoteItem {
  id: number;
  title: string;
  subject: string;
  content: string;
  pinned: boolean;
  updatedAt: string;
}

interface TaskItem {
  id: number;
  title: string;
  dueDate: string;
  priority: string;
  completed: boolean;
}

export function NotesTasksView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Note modal state
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState('General');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState('All');

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [addingTask, setAddingTask] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ notes: NoteItem[]; tasks: TaskItem[] }>(
        '/api/notes'
      );
      setNotes(res.notes);
      setTasks(res.tasks);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load notes and tasks.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const subjects = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const n of notes) {
      if (n.subject) set.add(n.subject);
    }
    return Array.from(set);
  }, [notes]);

  const visibleNotes = useMemo(() => {
    if (subjectFilter === 'All') return notes;
    return notes.filter((n) => n.subject === subjectFilter);
  }, [notes, subjectFilter]);

  if (!user) {
    return <AuthGateCard featureName="Notes & Tasks" onOpenAuth={onOpenAuth} />;
  }

  const openCreateNote = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteSubject('General');
    setNoteContent('');
    setNotePinned(false);
    setNoteModalOpen(true);
  };

  const openEditNote = (note: NoteItem) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteSubject(note.subject);
    setNoteContent(note.content);
    setNotePinned(note.pinned);
    setNoteModalOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    setSavingNote(true);
    setError('');
    try {
      if (editingNoteId) {
        const res = await apiFetch<{ note: NoteItem }>(
          `/api/notes/${editingNoteId}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              title: noteTitle.trim(),
              subject: noteSubject.trim() || 'General',
              content: noteContent.trim(),
              pinned: notePinned,
            }),
          }
        );
        setNotes((prev) =>
          prev.map((n) => (n.id === editingNoteId ? res.note : n))
        );
      } else {
        const res = await apiFetch<{ note: NoteItem }>('/api/notes', {
          method: 'POST',
          body: JSON.stringify({
            title: noteTitle.trim(),
            subject: noteSubject.trim() || 'General',
            content: noteContent.trim(),
            pinned: notePinned,
          }),
        });
        setNotes((prev) => [res.note, ...prev]);
      }
      setNoteModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleTogglePin = async (note: NoteItem) => {
    try {
      const res = await apiFetch<{ note: NoteItem }>(`/api/notes/${note.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: note.title,
          subject: note.subject,
          content: note.content,
          pinned: !note.pinned,
        }),
      });
      setNotes((prev) =>
        prev
          .map((n) => (n.id === note.id ? res.note : n))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to pin note.');
    }
  };

  const handleDeleteNote = async (id: number) => {
    try {
      await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setAddingTask(true);
    setError('');
    try {
      const res = await apiFetch<{ task: TaskItem }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle.trim(),
          dueDate: taskDue,
          priority: taskPriority,
        }),
      });
      setTasks((prev) => [res.task, ...prev]);
      setTaskTitle('');
      setTaskDue('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add task.');
    } finally {
      setAddingTask(false);
    }
  };

  const handleToggleTask = async (task: TaskItem) => {
    try {
      const res = await apiFetch<{ task: TaskItem }>(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ completed: !task.completed }),
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? res.task : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task.');
    }
  };

  const handleDeleteTask = async (id: number) => {
    try {
      await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Notebook"
        title="Notes & Tasks"
        subtitle="Capture technical study notes organized by subject alongside your daily action checklist."
        action={
          <PrimaryButton type="button" onClick={openCreateNote}>
            <Plus className="h-4 w-4" />
            New Study Note
          </PrimaryButton>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#1C1917]">
                Study Notes ({visibleNotes.length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {subjects.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubjectFilter(subj)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      subjectFilter === subj
                        ? 'bg-[#115E59] text-white'
                        : 'border border-[#D4CCB8] bg-white text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>

            {visibleNotes.length === 0 ? (
              <EmptyState
                title="No notes saved yet"
                description="Store system design concepts, DSA patterns, or lecture summaries."
                action={
                  <PrimaryButton type="button" onClick={openCreateNote}>
                    Create First Note
                  </PrimaryButton>
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleNotes.map((note) => (
                  <Panel key={note.id} className="flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openEditNote(note)}
                          className="text-left font-display text-base font-semibold text-[#1C1917] hover:text-[#115E59]"
                        >
                          {note.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTogglePin(note)}
                          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                          className={`rounded p-1 ${
                            note.pinned
                              ? 'bg-[#EEF6F4] text-[#115E59]'
                              : 'text-[#78716C] hover:text-[#1C1917]'
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] font-medium text-[#78716C]">
                        {note.subject}
                      </p>
                      <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-[#44403C]">
                        {note.content}
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E5DFD3] pt-2.5">
                      <button
                        type="button"
                        onClick={() => openEditNote(note)}
                        className="text-xs font-medium text-[#115E59] hover:underline"
                      >
                        Edit Note
                      </button>
                      <DangerButton
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        aria-label={`Delete ${note.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </DangerButton>
                    </div>
                  </Panel>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <Panel tone="sand" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Action Checklist
                </h2>
                <span className="font-mono text-xs text-[#57534E] tabular-nums">
                  {tasks.filter((t) => !t.completed).length} open
                </span>
              </div>

              <form onSubmit={handleAddTask} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Add a task..."
                  className={inputClass}
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className={inputClass}
                    aria-label="Due date"
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className={inputClass}
                    aria-label="Priority"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                  <PrimaryButton
                    type="submit"
                    loading={addingTask}
                    className="w-full"
                  >
                    Add
                  </PrimaryButton>
                </div>
              </form>

              {tasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#78716C]">
                  No checklist tasks yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-medium ${
                              task.completed
                                ? 'text-[#78716C] line-through'
                                : 'text-[#1C1917]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="font-mono text-[11px] text-[#57534E]">
                            {task.priority}
                            {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                          </p>
                        </div>
                      </button>
                      <DangerButton
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </DangerButton>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNoteId ? 'Edit Study Note' : 'New Study Note'}
      >
        <form onSubmit={handleSaveNote} className="space-y-3.5">
          <div>
            <FieldLabel htmlFor="note-title">Title</FieldLabel>
            <input
              id="note-title"
              type="text"
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="e.g. PostgreSQL Indexing Notes"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="note-subject">Subject</FieldLabel>
            <input
              id="note-subject"
              type="text"
              value={noteSubject}
              onChange={(e) => setNoteSubject(e.target.value)}
              placeholder="Databases, DSA, System Design..."
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="note-content">Content</FieldLabel>
            <textarea
              id="note-content"
              required
              rows={7}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write your notes here..."
              className={inputClass}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input
              type="checkbox"
              checked={notePinned}
              onChange={(e) => setNotePinned(e.target.checked)}
              className="h-4 w-4 accent-[#115E59]"
            />
            Pin this note to the top
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton
              type="button"
              onClick={() => setNoteModalOpen(false)}
            >
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={savingNote}>
              Save Note
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
