import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Globe, Mail } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { LoadingRows, Panel, SecondaryButton, StatusBanner } from '../components/ui.tsx';

interface PublicPortfolioResponse {
  portfolio: {
    slug: string;
    template: string;
    displayName: string;
    tagline: string;
    about: string;
    themeColor: string;
    achievements: string[];
    contactEmail: string;
    githubUrl: string;
    linkedinUrl: string;
  };
  owner: {
    fullName: string;
    headline: string;
    university: string;
    graduationYear: string;
    skills: string[];
  } | null;
  projects: Array<{
    id: number;
    title: string;
    description: string;
    techStack: string[];
    status: string;
    repoUrl: string;
    demoUrl: string;
  }>;
}

export function PublicPortfolioView({
  slug,
  onBackToApp,
}: {
  slug: string;
  onBackToApp: () => void;
}) {
  const [data, setData] = useState<PublicPortfolioResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiFetch<PublicPortfolioResponse>(
      `/api/portfolio/public/${encodeURIComponent(slug)}`
    )
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'This public portfolio could not be found.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-[#E5DFD3] bg-[#F3EFE8]/80 px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            StudentHub Workspace
          </button>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#57534E]">
            <Globe className="h-3.5 w-3.5 text-[#115E59]" />
            /#p/{slug}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
        {loading ? (
          <LoadingRows count={4} />
        ) : error || !data ? (
          <Panel className="py-10 text-center">
            <StatusBanner type="error" message={error || 'Portfolio not found.'} />
            <SecondaryButton type="button" onClick={onBackToApp}>
              Return to StudentHub
            </SecondaryButton>
          </Panel>
        ) : (
          <article className="space-y-8">
            <header
              className="rounded-lg border border-[#E5DFD3] bg-white p-8"
              style={{ borderTop: `4px solid ${data.portfolio.themeColor || '#115E59'}` }}
            >
              <p className="text-xs font-semibold tracking-[0.14em] text-[#115E59] uppercase">
                {data.owner?.university
                  ? `${data.owner.university}${data.owner.graduationYear ? ` · Class of ${data.owner.graduationYear}` : ''}`
                  : 'Student Engineering Portfolio'}
              </p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-[#1C1917] sm:text-4xl">
                {data.portfolio.displayName || data.owner?.fullName}
              </h1>
              <p className="mt-2 text-base text-[#57534E]">
                {data.portfolio.tagline || data.owner?.headline}
              </p>
              {data.portfolio.about ? (
                <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[#3F3A36]">
                  {data.portfolio.about}
                </p>
              ) : null}
              <div className="mt-6 flex flex-wrap gap-4 border-t border-[#E5DFD3] pt-4 text-xs font-medium">
                {data.portfolio.contactEmail ? (
                  <a
                    href={`mailto:${data.portfolio.contactEmail}`}
                    className="inline-flex items-center gap-1.5 text-[#115E59] hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {data.portfolio.contactEmail}
                  </a>
                ) : null}
                {data.portfolio.githubUrl ? (
                  <a
                    href={data.portfolio.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#1C1917] hover:text-[#115E59] hover:underline"
                  >
                    GitHub <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {data.portfolio.linkedinUrl ? (
                  <a
                    href={data.portfolio.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#1C1917] hover:text-[#115E59] hover:underline"
                  >
                    LinkedIn <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            </header>

            {data.owner && data.owner.skills.length > 0 ? (
              <section className="rounded-lg border border-[#E5DFD3] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                  Technical Stack
                </h2>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[#57534E]">
                  {data.owner.skills.join(' · ')}
                </p>
              </section>
            ) : null}

            {data.projects.length > 0 ? (
              <section className="space-y-4">
                <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                  Selected Projects
                </h2>
                <div
                  className={
                    data.portfolio.template === 'minimal'
                      ? 'divide-y divide-[#E5DFD3] rounded-lg border border-[#E5DFD3] bg-white'
                      : 'grid gap-4 md:grid-cols-2'
                  }
                >
                  {data.projects.map((p) => (
                    <div
                      key={p.id}
                      className={
                        data.portfolio.template === 'minimal'
                          ? 'p-5'
                          : 'rounded-lg border border-[#E5DFD3] bg-white p-5'
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-semibold text-[#1C1917]">
                          {p.title}
                        </h3>
                        <span className="font-mono text-[11px] text-[#57534E]">
                          {p.status}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                        {p.description}
                      </p>
                      {p.techStack.length > 0 ? (
                        <p className="mt-3 font-mono text-[11px] text-[#78716C]">
                          {p.techStack.join(' · ')}
                        </p>
                      ) : null}
                      {(p.repoUrl || p.demoUrl) && (
                        <div className="mt-3 flex gap-4 text-xs font-medium">
                          {p.repoUrl ? (
                            <a
                              href={p.repoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#115E59] hover:underline"
                            >
                              Source <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                          {p.demoUrl ? (
                            <a
                              href={p.demoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#C2591C] hover:underline"
                            >
                              Live Demo <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {data.portfolio.achievements.length > 0 ? (
              <section className="rounded-lg border border-[#E5DFD3] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                  Achievements &amp; Recognition
                </h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#3F3A36]">
                  {data.portfolio.achievements.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </section>
            ) : null}
          </article>
        )}
      </main>
    </div>
  );
}
