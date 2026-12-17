import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Save } from 'lucide-react';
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

type PortfolioTemplate = 'editorial' | 'minimal' | 'showcase';

interface PortfolioData {
  slug: string;
  template: PortfolioTemplate;
  displayName: string;
  tagline: string;
  about: string;
  themeColor: string;
  achievements: string[];
  contactEmail: string;
  githubUrl: string;
  linkedinUrl: string;
  isPublished: boolean;
}

interface FeaturedProject {
  id: number;
  title: string;
  description: string;
  techStack: string[];
  repoUrl: string;
  demoUrl: string;
  featured: boolean;
}

const ACCENT_SWATCHES = [
  { label: 'Forest Teal', hex: '#115E59' },
  { label: 'Warm Ochre', hex: '#C2591C' },
  { label: 'Deep Charcoal', hex: '#1C1917' },
  { label: 'Slate Navy', hex: '#0F4C81' },
];

export function PortfolioView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [projects, setProjects] = useState<FeaturedProject[]>([]);
  const [achievementsText, setAchievementsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ portfolio: PortfolioData; projects: FeaturedProject[] }>(
      '/api/portfolio'
    )
      .then((res) => {
        setPortfolio({
          ...res.portfolio,
          template: (res.portfolio.template as PortfolioTemplate) || 'editorial',
        });
        setProjects(res.projects);
        setAchievementsText((res.portfolio.achievements || []).join('\n'));
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load portfolio.')
      )
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (!user) {
    return (
      <AuthGateCard featureName="Portfolio Builder" onOpenAuth={onOpenAuth} />
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portfolio) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const achievements = achievementsText
        .split('\n')
        .map((a) => a.trim())
        .filter(Boolean);
      const res = await apiFetch<{ portfolio: PortfolioData }>(
        '/api/portfolio',
        {
          method: 'PUT',
          body: JSON.stringify({ ...portfolio, achievements }),
        }
      );
      setPortfolio({
        ...res.portfolio,
        template: (res.portfolio.template as PortfolioTemplate) || 'editorial',
      });
      setSuccess('Portfolio settings and public URL saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save portfolio.');
    } finally {
      setSaving(false);
    }
  };

  const featuredProjects = projects.filter((p) => p.featured);
  const publicHashUrl = portfolio?.slug ? `#p/${portfolio.slug}` : '';
  const fullShareUrl =
    typeof window !== 'undefined' && publicHashUrl
      ? `${window.location.origin}/${publicHashUrl}`
      : publicHashUrl;

  const accent = portfolio?.themeColor || '#115E59';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Public Showcase"
        title="Portfolio Builder"
        subtitle="Publish a clean, shareable engineering showcase at your custom StudentHub URL featuring your selected builds and achievements."
        action={
          portfolio?.slug ? (
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(fullShareUrl);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 1800);
                }}
              >
                {copiedUrl ? (
                  <Check className="h-4 w-4 text-[#115E59]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copiedUrl ? 'Copied Link' : 'Copy Public Link'}
              </SecondaryButton>
              {portfolio.isPublished ? (
                <a
                  href={`/${publicHashUrl}`}
                  className="inline-flex items-center gap-2 rounded-md bg-[#115E59] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D4A46]"
                >
                  <Globe className="h-4 w-4" />
                  View Public Page
                </a>
              ) : null}
            </div>
          ) : null
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
      <StatusBanner type="success" message={success} onDismiss={() => setSuccess('')} />

      {loading || !portfolio ? (
        <LoadingRows count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Panel className="lg:col-span-5">
            <form onSubmit={handleSave} className="space-y-3.5">
              <h2 className="font-display text-base font-semibold text-[#1C1917]">
                Portfolio Configuration
              </h2>

              <div>
                <FieldLabel htmlFor="pf-slug">Public Handle Slug</FieldLabel>
                <div className="flex items-center rounded-md border border-[#D4CCB8] bg-[#FAF8F5] px-3 focus-within:border-[#115E59]">
                  <span className="font-mono text-xs text-[#78716C]">/#p/</span>
                  <input
                    id="pf-slug"
                    type="text"
                    value={portfolio.slug}
                    onChange={(e) =>
                      setPortfolio({
                        ...portfolio,
                        slug: e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, '-'),
                      })
                    }
                    placeholder="your-handle"
                    className="w-full bg-transparent py-2 pl-1 font-mono text-sm text-[#1C1917] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="pf-template">Template</FieldLabel>
                  <select
                    id="pf-template"
                    value={portfolio.template}
                    onChange={(e) =>
                      setPortfolio({
                        ...portfolio,
                        template: e.target.value as PortfolioTemplate,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="editorial">Editorial Essay</option>
                    <option value="minimal">Minimal Index</option>
                    <option value="showcase">Project Showcase</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>Accent Color</FieldLabel>
                  <div className="flex h-[38px] items-center gap-2">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() =>
                          setPortfolio({ ...portfolio, themeColor: sw.hex })
                        }
                        title={sw.label}
                        aria-label={sw.label}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          portfolio.themeColor.toLowerCase() ===
                          sw.hex.toLowerCase()
                            ? 'scale-110 border-[#1C1917]'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex items-center justify-between rounded-md border border-[#E5DFD3] bg-[#FAF8F5] px-3 py-2.5 text-xs">
                <span className="font-medium text-[#1C1917]">
                  Publish Public Portfolio Page
                </span>
                <input
                  type="checkbox"
                  checked={portfolio.isPublished}
                  onChange={(e) =>
                    setPortfolio({ ...portfolio, isPublished: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#115E59]"
                />
              </label>

              <div>
                <FieldLabel htmlFor="pf-name">Display Name</FieldLabel>
                <input
                  id="pf-name"
                  type="text"
                  value={portfolio.displayName}
                  onChange={(e) =>
                    setPortfolio({ ...portfolio, displayName: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <FieldLabel htmlFor="pf-tag">Tagline</FieldLabel>
                <input
                  id="pf-tag"
                  type="text"
                  value={portfolio.tagline}
                  onChange={(e) =>
                    setPortfolio({ ...portfolio, tagline: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <FieldLabel htmlFor="pf-about">About Section</FieldLabel>
                <textarea
                  id="pf-about"
                  rows={4}
                  value={portfolio.about}
                  onChange={(e) =>
                    setPortfolio({ ...portfolio, about: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <FieldLabel htmlFor="pf-ach">Achievements (one per line)</FieldLabel>
                <textarea
                  id="pf-ach"
                  rows={3}
                  value={achievementsText}
                  onChange={(e) => setAchievementsText(e.target.value)}
                  placeholder="Dean's List 2025&#10;Finalist at Campus Hackathon"
                  className={inputClass}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="pf-gh">GitHub URL</FieldLabel>
                  <input
                    id="pf-gh"
                    type="url"
                    value={portfolio.githubUrl}
                    onChange={(e) =>
                      setPortfolio({ ...portfolio, githubUrl: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="pf-li">LinkedIn URL</FieldLabel>
                  <input
                    id="pf-li"
                    type="url"
                    value={portfolio.linkedinUrl}
                    onChange={(e) =>
                      setPortfolio({ ...portfolio, linkedinUrl: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <PrimaryButton type="submit" loading={saving} className="w-full">
                <Save className="h-4 w-4" />
                Save Portfolio
              </PrimaryButton>
            </form>
          </Panel>

          <Panel className="space-y-6 p-8 lg:col-span-7">
            <div className="border-b border-[#E5DFD3] pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className="text-[11px] font-semibold tracking-[0.14em] uppercase"
                  style={{ color: accent }}
                >
                  {portfolio.template} Preview ·{' '}
                  {portfolio.isPublished ? 'Published' : 'Private Draft'}
                </p>
                <span className="font-mono text-xs text-[#78716C]">
                  /#p/{portfolio.slug}
                </span>
              </div>

              <h2
                className={`mt-2.5 text-[#1C1917] ${
                  portfolio.template === 'minimal'
                    ? 'font-mono text-xl font-bold'
                    : 'font-display text-3xl font-semibold'
                }`}
              >
                {portfolio.displayName || user.fullName}
              </h2>
              <p className="mt-1.5 text-base text-[#57534E]">
                {portfolio.tagline}
              </p>

              {portfolio.about ? (
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#44403C]">
                  {portfolio.about}
                </p>
              ) : null}

              <div
                className="mt-4 flex flex-wrap gap-4 text-xs font-medium"
                style={{ color: accent }}
              >
                {portfolio.githubUrl ? (
                  <a
                    href={portfolio.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    GitHub <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
                {portfolio.linkedinUrl ? (
                  <a
                    href={portfolio.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    LinkedIn <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider text-[#57534E] uppercase">
                Selected Work ({featuredProjects.length})
              </h3>
              {featuredProjects.length === 0 ? (
                <p className="mt-2 text-xs text-[#78716C]">
                  Mark projects as Featured in Project Hub to showcase them here.
                </p>
              ) : (
                <div
                  className={
                    portfolio.template === 'showcase'
                      ? 'mt-3 grid gap-3 sm:grid-cols-2'
                      : 'mt-3 divide-y divide-[#E5DFD3]'
                  }
                >
                  {featuredProjects.map((fp) => (
                    <div
                      key={fp.id}
                      className={
                        portfolio.template === 'showcase'
                          ? 'rounded-md border border-[#E5DFD3] bg-[#FAF8F5] p-3.5'
                          : 'py-3 first:pt-0 last:pb-0'
                      }
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917]">
                          {fp.title}
                        </h4>
                        <div className="flex gap-3 text-xs" style={{ color: accent }}>
                          {fp.repoUrl ? (
                            <a
                              href={fp.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              Code
                            </a>
                          ) : null}
                          {fp.demoUrl ? (
                            <a
                              href={fp.demoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              Live
                            </a>
                          ) : null}
                        </div>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                        {fp.description}
                      </p>
                      {fp.techStack.length > 0 ? (
                        <p className="mt-1.5 font-mono text-[11px] text-[#78716C]">
                          {fp.techStack.join(' · ')}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {achievementsText.trim() ? (
              <div className="border-t border-[#E5DFD3] pt-4">
                <h3 className="text-xs font-semibold tracking-wider text-[#57534E] uppercase">
                  Achievements
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#44403C]">
                  {achievementsText
                    .split('\n')
                    .map((a) => a.trim())
                    .filter(Boolean)
                    .map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                </ul>
              </div>
            ) : null}
          </Panel>
        </div>
      )}
    </div>
  );
}
