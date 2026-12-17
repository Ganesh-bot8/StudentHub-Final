import React, { useEffect, useState } from 'react';
import { Plus, Printer, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
  AuthGateCard,
  FieldLabel,
  LoadingRows,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

type ResumeTemplate = 'editorial' | 'compact' | 'technical';

interface ResumeData {
  template?: ResumeTemplate;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  summary: string;
  education: Array<{ school: string; degree: string; period: string; gpa: string }>;
  experience: Array<{ company: string; role: string; period: string; bullets: string }>;
  projects: Array<{ name: string; stack: string; description: string }>;
  skills: string;
}

const TEMPLATE_OPTIONS: Array<{ id: ResumeTemplate; label: string; note: string }> = [
  { id: 'editorial', label: 'Editorial Serif', note: 'Balanced margins & classic hierarchy' },
  { id: 'compact', label: 'Compact 1-Page', note: 'Tight rhythm for experience-heavy CVs' },
  { id: 'technical', label: 'Technical Grid', note: 'Skills-first layout with monospace dates' },
];

export function ResumeView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ resume: ResumeData }>('/api/resume')
      .then((res) =>
        setResume({
          ...res.resume,
          template: (res.resume.template as ResumeTemplate) || 'editorial',
        })
      )
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load resume.')
      )
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (!user) {
    return <AuthGateCard featureName="Resume Builder" onOpenAuth={onOpenAuth} />;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resume) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiFetch<{ resume: ResumeData }>('/api/resume', {
        method: 'PUT',
        body: JSON.stringify(resume),
      });
      setResume({
        ...res.resume,
        template: (res.resume.template as ResumeTemplate) || 'editorial',
      });
      setSuccess('Resume saved to PostgreSQL.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save resume.');
    } finally {
      setSaving(false);
    }
  };

  const activeTemplate: ResumeTemplate = resume?.template || 'editorial';

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          eyebrow="Career Documents"
          title="Resume Builder"
          subtitle="Structure an ATS-readable engineering resume across three print-ready templates and export cleanly to PDF."
          action={
            <div className="flex gap-2">
              <SecondaryButton type="button" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print / Export PDF
              </SecondaryButton>
              <PrimaryButton type="button" loading={saving} onClick={handleSave}>
                <Save className="h-4 w-4" />
                Save Resume
              </PrimaryButton>
            </div>
          }
        />
        <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
        <StatusBanner type="success" message={success} onDismiss={() => setSuccess('')} />
      </div>

      {loading || !resume ? (
        <LoadingRows count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="no-print space-y-5 lg:col-span-6">
            <Panel tone="sand" className="space-y-3">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                Template Style
              </h2>
              <div className="grid gap-2 sm:grid-cols-3">
                {TEMPLATE_OPTIONS.map((tpl) => {
                  const selected = activeTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setResume({ ...resume, template: tpl.id })}
                      className={`rounded-md border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-[#115E59] bg-white'
                          : 'border-[#D4CCB8] bg-[#FAF8F5] hover:bg-white'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">
                        {tpl.label}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#57534E]">
                        {tpl.note}
                      </p>
                    </button>
                  );
                })}
              </div>
            </Panel>

            <Panel className="space-y-3.5">
              <h2 className="font-display text-base font-semibold text-[#1C1917]">
                Contact &amp; Summary
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel>Full Name</FieldLabel>
                  <input
                    type="text"
                    value={resume.fullName}
                    onChange={(e) =>
                      setResume({ ...resume, fullName: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel>Email</FieldLabel>
                  <input
                    type="email"
                    value={resume.email}
                    onChange={(e) =>
                      setResume({ ...resume, email: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel>Phone</FieldLabel>
                  <input
                    type="text"
                    value={resume.phone}
                    onChange={(e) =>
                      setResume({ ...resume, phone: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel>Location</FieldLabel>
                  <input
                    type="text"
                    value={resume.location}
                    onChange={(e) =>
                      setResume({ ...resume, location: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <FieldLabel>Links (GitHub, LinkedIn, Portfolio)</FieldLabel>
                <input
                  type="text"
                  value={resume.links}
                  onChange={(e) => setResume({ ...resume, links: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>Professional Summary</FieldLabel>
                <textarea
                  rows={3}
                  value={resume.summary}
                  onChange={(e) =>
                    setResume({ ...resume, summary: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>Technical Skills</FieldLabel>
                <input
                  type="text"
                  value={resume.skills}
                  onChange={(e) => setResume({ ...resume, skills: e.target.value })}
                  placeholder="TypeScript, React, Node.js, PostgreSQL, Python"
                  className={inputClass}
                />
              </div>
            </Panel>

            <Panel className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Education
                </h2>
                <SecondaryButton
                  type="button"
                  onClick={() =>
                    setResume({
                      ...resume,
                      education: [
                        ...resume.education,
                        { school: '', degree: '', period: '', gpa: '' },
                      ],
                    })
                  }
                  className="px-2.5 py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </SecondaryButton>
              </div>
              {resume.education.map((edu, idx) => (
                <div
                  key={idx}
                  className="space-y-2 border-t border-[#E5DFD3] pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="University / School"
                      value={edu.school}
                      onChange={(e) => {
                        const next = [...resume.education];
                        next[idx] = { ...edu, school: e.target.value };
                        setResume({ ...resume, education: next });
                      }}
                      className={inputClass}
                    />
                    <input
                      type="text"
                      placeholder="Degree (e.g., B.Tech Computer Science)"
                      value={edu.degree}
                      onChange={(e) => {
                        const next = [...resume.education];
                        next[idx] = { ...edu, degree: e.target.value };
                        setResume({ ...resume, education: next });
                      }}
                      className={inputClass}
                    />
                    <input
                      type="text"
                      placeholder="2023 – 2027"
                      value={edu.period}
                      onChange={(e) => {
                        const next = [...resume.education];
                        next[idx] = { ...edu, period: e.target.value };
                        setResume({ ...resume, education: next });
                      }}
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="GPA"
                        value={edu.gpa}
                        onChange={(e) => {
                          const next = [...resume.education];
                          next[idx] = { ...edu, gpa: e.target.value };
                          setResume({ ...resume, education: next });
                        }}
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setResume({
                            ...resume,
                            education: resume.education.filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded p-2 text-[#78716C] hover:text-red-700"
                        aria-label="Remove education"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </Panel>

            <Panel className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Experience
                </h2>
                <SecondaryButton
                  type="button"
                  onClick={() =>
                    setResume({
                      ...resume,
                      experience: [
                        ...resume.experience,
                        { company: '', role: '', period: '', bullets: '' },
                      ],
                    })
                  }
                  className="px-2.5 py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </SecondaryButton>
              </div>
              {resume.experience.map((exp, idx) => (
                <div
                  key={idx}
                  className="space-y-2 border-t border-[#E5DFD3] pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Role"
                      value={exp.role}
                      onChange={(e) => {
                        const next = [...resume.experience];
                        next[idx] = { ...exp, role: e.target.value };
                        setResume({ ...resume, experience: next });
                      }}
                      className={inputClass}
                    />
                    <input
                      type="text"
                      placeholder="Company"
                      value={exp.company}
                      onChange={(e) => {
                        const next = [...resume.experience];
                        next[idx] = { ...exp, company: e.target.value };
                        setResume({ ...resume, experience: next });
                      }}
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Period"
                        value={exp.period}
                        onChange={(e) => {
                          const next = [...resume.experience];
                          next[idx] = { ...exp, period: e.target.value };
                          setResume({ ...resume, experience: next });
                        }}
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setResume({
                            ...resume,
                            experience: resume.experience.filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded p-2 text-[#78716C] hover:text-red-700"
                        aria-label="Remove experience"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Key impact bullets (one per line)"
                    value={exp.bullets}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, bullets: e.target.value };
                      setResume({ ...resume, experience: next });
                    }}
                    className={inputClass}
                  />
                </div>
              ))}
            </Panel>

            <Panel className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Projects
                </h2>
                <SecondaryButton
                  type="button"
                  onClick={() =>
                    setResume({
                      ...resume,
                      projects: [
                        ...resume.projects,
                        { name: '', stack: '', description: '' },
                      ],
                    })
                  }
                  className="px-2.5 py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </SecondaryButton>
              </div>
              {resume.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="space-y-2 border-t border-[#E5DFD3] pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Project Name"
                      value={proj.name}
                      onChange={(e) => {
                        const next = [...resume.projects];
                        next[idx] = { ...proj, name: e.target.value };
                        setResume({ ...resume, projects: next });
                      }}
                      className={inputClass}
                    />
                    <input
                      type="text"
                      placeholder="Tech Stack"
                      value={proj.stack}
                      onChange={(e) => {
                        const next = [...resume.projects];
                        next[idx] = { ...proj, stack: e.target.value };
                        setResume({ ...resume, projects: next });
                      }}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setResume({
                          ...resume,
                          projects: resume.projects.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded p-2 text-[#78716C] hover:text-red-700"
                      aria-label="Remove project"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Concise summary of problem solved and measurable outcome"
                    value={proj.description}
                    onChange={(e) => {
                      const next = [...resume.projects];
                      next[idx] = { ...proj, description: e.target.value };
                      setResume({ ...resume, projects: next });
                    }}
                    className={inputClass}
                  />
                </div>
              ))}
            </Panel>
          </form>

          {/* A4 Live Print Sheet */}
          <Panel
            className={`print-only-surface h-fit lg:col-span-6 ${
              activeTemplate === 'compact'
                ? 'space-y-3.5 p-6'
                : activeTemplate === 'technical'
                  ? 'space-y-4 p-7'
                  : 'space-y-5 p-8'
            }`}
          >
            <header
              className={
                activeTemplate === 'technical'
                  ? 'flex flex-col justify-between gap-2 border-b-2 border-[#1C1917] pb-3 sm:flex-row sm:items-end'
                  : activeTemplate === 'compact'
                    ? 'border-b border-[#D4CCB8] pb-2.5'
                    : 'border-b border-[#115E59]/40 pb-4'
              }
            >
              <div>
                <h2
                  className={
                    activeTemplate === 'editorial'
                      ? 'font-display text-2xl font-semibold text-[#1C1917]'
                      : activeTemplate === 'technical'
                        ? 'font-mono text-xl font-bold tracking-tight text-[#1C1917]'
                        : 'text-xl font-bold text-[#1C1917]'
                  }
                >
                  {resume.fullName || user.fullName}
                </h2>
                {activeTemplate !== 'technical' ? (
                  <>
                    <p className="mt-1 text-xs text-[#57534E]">
                      {[resume.email, resume.phone, resume.location]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {resume.links ? (
                      <p className="mt-0.5 text-xs text-[#115E59]">{resume.links}</p>
                    ) : null}
                  </>
                ) : null}
              </div>

              {activeTemplate === 'technical' ? (
                <div className="font-mono text-[11px] text-[#57534E] sm:text-right">
                  <p>{[resume.email, resume.phone].filter(Boolean).join(' · ')}</p>
                  <p>{[resume.location, resume.links].filter(Boolean).join(' · ')}</p>
                </div>
              ) : null}
            </header>

            {activeTemplate === 'technical' && resume.skills ? (
              <section>
                <h3 className="font-mono text-[11px] font-bold tracking-wider text-[#115E59] uppercase">
                  Technical Stack
                </h3>
                <p className="mt-1 font-mono text-xs text-[#1C1917]">
                  {resume.skills}
                </p>
              </section>
            ) : null}

            {resume.summary ? (
              <section>
                <h3
                  className={`text-[11px] font-bold tracking-wider uppercase ${
                    activeTemplate === 'editorial'
                      ? 'text-[#115E59]'
                      : 'text-[#1C1917]'
                  }`}
                >
                  Summary
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#44403C]">
                  {resume.summary}
                </p>
              </section>
            ) : null}

            {resume.education.length > 0 ? (
              <section>
                <h3 className="border-b border-[#E5DFD3] pb-1 text-[11px] font-bold tracking-wider text-[#1C1917] uppercase">
                  Education
                </h3>
                <div className="mt-2 space-y-2">
                  {resume.education.map((e, i) => (
                    <div key={i} className="flex justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-[#1C1917]">{e.school}</p>
                        <p className="text-[#57534E]">
                          {e.degree}
                          {e.gpa ? ` · GPA ${e.gpa}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                        {e.period}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {resume.experience.length > 0 ? (
              <section>
                <h3 className="border-b border-[#E5DFD3] pb-1 text-[11px] font-bold tracking-wider text-[#1C1917] uppercase">
                  Experience
                </h3>
                <div className={activeTemplate === 'compact' ? 'mt-2 space-y-2' : 'mt-2 space-y-3'}>
                  {resume.experience.map((ex, i) => (
                    <div key={i} className="text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[#1C1917]">
                          {ex.role} — {ex.company}
                        </span>
                        <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                          {ex.period}
                        </span>
                      </div>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#44403C]">
                        {ex.bullets
                          .split('\n')
                          .map((b) => b.trim())
                          .filter(Boolean)
                          .map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {resume.projects.length > 0 ? (
              <section>
                <h3 className="border-b border-[#E5DFD3] pb-1 text-[11px] font-bold tracking-wider text-[#1C1917] uppercase">
                  Projects
                </h3>
                <div className={activeTemplate === 'compact' ? 'mt-2 space-y-1.5' : 'mt-2 space-y-2.5'}>
                  {resume.projects.map((p, i) => (
                    <div key={i} className="text-xs">
                      <p className="font-semibold text-[#1C1917]">
                        {p.name}
                        {p.stack ? (
                          <span className="font-mono text-[11px] font-normal text-[#57534E]">
                            {' '}
                            · {p.stack}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[#44403C]">
                        {p.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {activeTemplate !== 'technical' && resume.skills ? (
              <section>
                <h3 className="border-b border-[#E5DFD3] pb-1 text-[11px] font-bold tracking-wider text-[#1C1917] uppercase">
                  Skills
                </h3>
                <p className="mt-1.5 text-xs text-[#44403C]">{resume.skills}</p>
              </section>
            ) : null}
          </Panel>
        </div>
      )}
    </div>
  );
}
