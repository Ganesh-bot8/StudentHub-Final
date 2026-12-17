import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { MentorPromptIntent, UserProfile } from '../types.ts';
import { MarkdownText } from '../components/MarkdownText.tsx';
import {
  LoadingRows,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

type MentorMode = 'career' | 'dsa' | 'resume' | 'interview' | 'hackathon';

interface MentorSession {
  id: number;
  title: string;
  mode: MentorMode;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessage {
  id?: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
}

interface UsageInfo {
  logged_in: boolean;
  unlimited: boolean;
  limit?: number;
  used?: number;
  remaining: number | null;
  geminiConfigured?: boolean;
}

const MODES: Array<{ key: MentorMode; label: string }> = [
  { key: 'career', label: 'Career' },
  { key: 'dsa', label: 'DSA Coach' },
  { key: 'resume', label: 'Resume' },
  { key: 'interview', label: 'Interview' },
  { key: 'hackathon', label: 'Hackathon' },
];

const QUICK_PROMPTS: Array<{ label: string; mode: MentorMode; prompt: string }> = [
  {
    label: '6-week backend roadmap',
    mode: 'career',
    prompt:
      'Create a realistic 6-week backend engineering study plan using TypeScript, PostgreSQL, and REST APIs.',
  },
  {
    label: 'Sliding window intuition',
    mode: 'dsa',
    prompt:
      'Explain how to recognize when a coding problem needs a sliding window versus two pointers, with a clean TypeScript example.',
  },
  {
    label: 'Stronger project bullets',
    mode: 'resume',
    prompt:
      'Give me a repeatable formula for writing concise, metric-driven ATS resume bullets for student engineering projects.',
  },
  {
    label: 'STAR story drill',
    mode: 'interview',
    prompt:
      'Help me structure a strong STAR behavioral answer about debugging a difficult production or demo issue.',
  },
];

export function MentorView({
  user,
  promptIntent,
  onOpenAuth,
}: {
  user: UserProfile | null;
  promptIntent?: MentorPromptIntent | null;
  onOpenAuth: () => void;
}) {
  const [sessions, setSessions] = useState<MentorSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [mode, setMode] = useState<MentorMode>('career');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [usage, setUsage] = useState<UsageInfo | null>(null);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [guestBlocked, setGuestBlocked] = useState(false);

  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastHandledNonce = useRef<number | null>(null);

  const loadSessionMessages = useCallback(async (sessionId: number) => {
    try {
      const res = await apiFetch<{
        session: MentorSession;
        messages: ChatMessage[];
      }>(`/api/mentor/sessions/${sessionId}/messages`);
      setActiveSessionId(sessionId);
      setMode(res.session.mode || 'career');
      setMessages(res.messages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load conversation.'
      );
    }
  }, []);

  const loadMentorState = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const usageRes = await apiFetch<UsageInfo>('/api/mentor/usage');
      setUsage(usageRes);
      if (
        !usageRes.logged_in &&
        usageRes.remaining !== null &&
        usageRes.remaining <= 0
      ) {
        setGuestBlocked(true);
      } else {
        setGuestBlocked(false);
      }

      if (user) {
        const sessRes = await apiFetch<{ sessions: MentorSession[] }>(
          '/api/mentor/sessions'
        );
        setSessions(sessRes.sessions);
        if (sessRes.sessions.length > 0 && !promptIntent) {
          const first = sessRes.sessions[0];
          setActiveSessionId(first.id);
          setMode(first.mode || 'career');
          const msgRes = await apiFetch<{ messages: ChatMessage[] }>(
            `/api/mentor/sessions/${first.id}/messages`
          );
          setMessages(msgRes.messages);
        } else {
          setActiveSessionId(null);
          setMessages([]);
        }
      } else {
        setSessions([]);
        setActiveSessionId(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load AI Career Mentor.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, promptIntent]);

  useEffect(() => {
    void loadMentorState();
  }, [loadMentorState]);

  useEffect(() => {
    if (promptIntent && promptIntent.nonce !== lastHandledNonce.current) {
      lastHandledNonce.current = promptIntent.nonce;
      setActiveSessionId(null);
      setMessages([]);
      if (promptIntent.mode) {
        setMode(promptIntent.mode);
      }
      setInput(promptIntent.prompt);
    }
  }, [promptIntent]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewSession = async () => {
    setError('');
    if (!user) {
      setMessages([]);
      return;
    }
    try {
      const res = await apiFetch<{ session: MentorSession }>(
        '/api/mentor/sessions',
        {
          method: 'POST',
          body: JSON.stringify({ title: 'New Conversation', mode }),
        }
      );
      setSessions((prev) => [res.session, ...prev]);
      setActiveSessionId(res.session.id);
      setMessages([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create conversation.'
      );
    }
  };

  const handleRenameSession = async (sessionId: number) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingSessionId(null);
      return;
    }
    try {
      const res = await apiFetch<{ session: MentorSession }>(
        `/api/mentor/sessions/${sessionId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ title: trimmed }),
        }
      );
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? res.session : s))
      );
      setEditingSessionId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const handleDeleteSession = async (sessionId: number) => {
    try {
      await apiFetch(`/api/mentor/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          await loadSessionMessages(remaining[0].id);
        } else {
          setActiveSessionId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session.');
    }
  };

  const sendMessage = async (text: string, overrideMode?: MentorMode) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const chosenMode = overrideMode || mode;
    if (overrideMode) setMode(overrideMode);

    setError('');
    setSending(true);
    const optimisticUserMsg: ChatMessage = { role: 'user', content: trimmed };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInput('');

    try {
      const res = await apiFetch<{
        reply: string;
        sessionId?: number;
        session?: MentorSession;
        remaining: number | null;
        unlimited: boolean;
      }>('/api/mentor/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          sessionId: user ? activeSessionId : undefined,
          mode: chosenMode,
        }),
      });

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply },
      ]);

      if (res.session && res.sessionId) {
        setActiveSessionId(res.sessionId);
        setSessions((prev) => {
          const exists = prev.some((s) => s.id === res.sessionId);
          if (exists) {
            return [
              res.session!,
              ...prev.filter((s) => s.id !== res.sessionId),
            ];
          }
          return [res.session!, ...prev];
        });
      }

      if (!res.unlimited && res.remaining !== null) {
        setUsage((prev) =>
          prev
            ? { ...prev, remaining: res.remaining }
            : { logged_in: false, unlimited: false, remaining: res.remaining }
        );
        if (res.remaining <= 0) {
          setGuestBlocked(true);
        }
      }
    } catch (err) {
      const typed = err as Error & { code?: string };
      setMessages((prev) => prev.slice(0, -1));
      setInput(trimmed);
      if (typed.code === 'GUEST_LIMIT_REACHED') {
        setGuestBlocked(true);
      } else {
        setError(typed.message || 'AI Career Mentor could not respond.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        eyebrow="Gemini Coaching Studio"
        title="AI Career Mentor"
        subtitle="Multi-session career guidance, DSA problem coaching, resume bullet reviews, and mock interview drills grounded in your StudentHub profile."
        action={
          user ? (
            <SecondaryButton type="button" onClick={handleNewSession}>
              <MessageSquarePlus className="h-4 w-4" />
              New Chat
            </SecondaryButton>
          ) : (
            <PrimaryButton type="button" onClick={onOpenAuth}>
              Sign In for Unlimited Chats
            </PrimaryButton>
          )
        }
      />

      {usage && usage.geminiConfigured === false ? (
        <StatusBanner
          type="info"
          message="GEMINI_API_KEY is not configured yet on the server. Add GEMINI_API_KEY in Settings > Secrets to enable live Gemini responses."
        />
      ) : null}

      {!user && usage ? (
        <StatusBanner
          type="info"
          message={
            guestBlocked
              ? 'You have used your 3 free guest messages. Sign in or create a free StudentHub account to unlock unlimited multi-session mentoring.'
              : `Guest trial active: ${usage.remaining ?? 0} of ${usage.limit ?? 3} free messages remaining.`
          }
        />
      ) : null}

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sessions sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <Panel tone="sand" className="h-full space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-2.5">
              <h2 className="font-display text-sm font-semibold text-[#1C1917]">
                Conversations
              </h2>
              {user ? (
                <button
                  type="button"
                  onClick={handleNewSession}
                  className="text-xs font-semibold text-[#115E59] hover:underline"
                >
                  + New
                </button>
              ) : null}
            </div>

            {!user ? (
              <p className="text-xs leading-relaxed text-[#57534E]">
                Sign in to save multi-turn sessions, rename threads, and retain
                your career context across refreshes.
              </p>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-[#57534E]">
                Start your first conversation using the composer or quick
                starters.
              </p>
            ) : (
              <div className="max-h-[460px] space-y-1 overflow-y-auto">
                {sessions.map((s) => {
                  const active = s.id === activeSessionId;
                  return (
                    <div
                      key={s.id}
                      className={`group rounded-md border px-2.5 py-2 transition-colors ${
                        active
                          ? 'border-[#115E59] bg-white'
                          : 'border-transparent hover:border-[#D4CCB8] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {editingSessionId === s.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                void handleRenameSession(s.id);
                              }
                            }}
                            className="w-full rounded border border-[#D4CCB8] bg-white px-2 py-1 text-xs"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameSession(s.id)}
                            className="rounded p-1 text-[#115E59] hover:bg-[#EEF6F4]"
                            aria-label="Save title"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void loadSessionMessages(s.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="truncate text-xs font-semibold text-[#1C1917]">
                              {s.title}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#78716C] uppercase">
                              {s.mode}
                            </p>
                          </button>
                          <div className="flex shrink-0 items-center gap-0.5 opacity-70 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSessionId(s.id);
                                setEditingTitle(s.title);
                              }}
                              className="rounded p-1 text-[#57534E] hover:bg-[#EDE8DF]"
                              aria-label="Rename conversation"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSession(s.id)}
                              className="rounded p-1 text-[#57534E] hover:bg-red-50 hover:text-red-700"
                              aria-label="Delete conversation"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </aside>

        {/* Active chat thread */}
        <div className="lg:col-span-8 xl:col-span-9">
          <Panel className="flex min-h-[540px] flex-col p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] bg-[#FAF8F5] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {MODES.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMode(m.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      mode === m.key
                        ? 'bg-[#115E59] text-white'
                        : 'border border-[#D4CCB8] bg-white text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-[#78716C]">
                Context: {user?.targetRole || 'General Engineering'}
              </span>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {loading ? (
                <LoadingRows count={3} />
              ) : messages.length === 0 ? (
                <div className="mx-auto max-w-2xl py-6">
                  <div className="mb-5 flex items-center gap-2 text-[#115E59]">
                    <Sparkles className="h-4 w-4" />
                    <p className="text-xs font-semibold tracking-wider uppercase">
                      Start a conversation
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        disabled={guestBlocked || sending}
                        onClick={() => void sendMessage(q.prompt, q.mode)}
                        className="rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3.5 text-left transition-colors hover:border-[#115E59] hover:bg-[#EEF6F4] disabled:opacity-50"
                      >
                        <p className="font-mono text-[10px] font-semibold text-[#115E59] uppercase">
                          {q.mode}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#1C1917]">
                          {q.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                          {q.prompt}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-2xl rounded-lg px-4 py-3 ${
                        msg.role === 'user'
                          ? 'bg-[#115E59] text-white'
                          : 'border border-[#E5DFD3] bg-[#FAF8F5] text-[#1C1917]'
                      }`}
                    >
                      <p
                        className={`mb-1 font-mono text-[10px] font-semibold uppercase ${
                          msg.role === 'user'
                            ? 'text-[#B8DCD4]'
                            : 'text-[#78716C]'
                        }`}
                      >
                        {msg.role === 'user'
                          ? user?.fullName || 'You'
                          : 'AI Career Mentor'}
                      </p>
                      {msg.role === 'user' ? (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      ) : (
                        <MarkdownText content={msg.content} />
                      )}
                    </div>
                  </div>
                ))
              )}

              {sending ? (
                <div className="flex justify-start">
                  <div className="rounded-lg border border-[#E5DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#57534E]">
                    Thinking through your question...
                  </div>
                </div>
              ) : null}
              <div ref={bottomRef} />
            </div>

            {guestBlocked && !user ? (
              <div className="border-t border-[#E5DFD3] bg-[#F3EFE8] p-4 text-center">
                <p className="text-sm font-semibold text-[#1C1917]">
                  Your 3 free AI messages have been used.
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  Sign in or create a free StudentHub account for unlimited
                  sessions and saved history.
                </p>
                <div className="mt-3 flex justify-center">
                  <PrimaryButton type="button" onClick={onOpenAuth}>
                    Sign In / Register Now
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-end gap-2 border-t border-[#E5DFD3] bg-white p-3.5"
              >
                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(input);
                    }
                  }}
                  placeholder="Ask about career strategy, DSA intuition, resume bullets, or interview prep..."
                  aria-label="Message AI Career Mentor"
                  className={`${inputClass} resize-none`}
                  disabled={sending}
                />
                <PrimaryButton
                  type="submit"
                  loading={sending}
                  disabled={!input.trim()}
                  className="shrink-0 py-2.5"
                >
                  <Send className="h-4 w-4" />
                  Send
                </PrimaryButton>
              </form>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
