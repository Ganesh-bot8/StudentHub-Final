import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearMemoryCache,
  fetchJsonWithRetryAndCache,
  IntegrationHttpError,
} from '../src/integrations/http-client.ts';
import {
  extractSkillsFromText,
  inferOpportunityCategory,
  inferWorkMode,
  isIndiaOrGlobalRemoteEligible,
  isStudentRelevantTitle,
  stripHtmlToSummary,
} from '../src/integrations/normalizers.ts';
import { fetchGreenhouseBoardJobs } from '../src/integrations/connectors/greenhouse.ts';
import { fetchLeverPostings } from '../src/integrations/connectors/lever.ts';
import {
  fetchAdzunaIndiaJobs,
  isAdzunaConfigured,
} from '../src/integrations/connectors/adzuna.ts';
import {
  fetchGitHubOpenSourceOpportunities,
  searchGitHubLearningRepos,
} from '../src/integrations/connectors/github.ts';
import { searchForemArticles } from '../src/integrations/connectors/forem.ts';
import { searchStackExchangeQuestions } from '../src/integrations/connectors/stackexchange.ts';
import {
  isYouTubeConfigured,
  searchYouTubeLearning,
} from '../src/integrations/connectors/youtube.ts';
import {
  fetchCodeforcesContests,
  fetchCodeforcesOpportunityRecords,
} from '../src/integrations/connectors/codeforces.ts';

function mockJsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Integrations Normalizers, HTTP Client & Connectors', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearMemoryCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('normalizes HTML summaries, India eligibility, work modes, categories, and skills', () => {
    expect(stripHtmlToSummary('<p>Hello &amp; <strong>World</strong></p>')).toBe(
      'Hello & World'
    );
    expect(isIndiaOrGlobalRemoteEligible('Bengaluru, India')).toBe(true);
    expect(isIndiaOrGlobalRemoteEligible('Remote - APAC')).toBe(true);
    expect(isIndiaOrGlobalRemoteEligible('US Only')).toBe(false);

    expect(inferWorkMode('Bengaluru (Hybrid)')).toBe('Hybrid');
    expect(inferWorkMode('Remote')).toBe('Remote');
    expect(inferWorkMode('Pune Office')).toBe('On-site');

    expect(inferOpportunityCategory('Summer Software Intern')).toBe('Internship');
    expect(inferOpportunityCategory('2026 Graduate Engineer')).toBe('Fresher');
    expect(inferOpportunityCategory('Cloud Apprenticeship')).toBe('Apprenticeship');

    expect(isStudentRelevantTitle('Backend Intern')).toBe(true);
    expect(isStudentRelevantTitle('VP of Engineering')).toBe(false);

    const skills = extractSkillsFromText(
      'Looking for TypeScript, React, PostgreSQL and Docker experience.'
    );
    expect(skills).toEqual([
      'TypeScript',
      'React',
      'PostgreSQL',
      'SQL',
      'Docker',
    ]);
  });

  it('caches responses, retries transient 503 errors, and enforces provider rate limits', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockJsonResponse({ error: 'busy' }, 503))
      .mockResolvedValueOnce(mockJsonResponse({ ok: true, count: 42 }, 200));

    vi.stubGlobal('fetch', fetchMock);

    const cacheKey = `test:retry:${Date.now()}:${Math.random()}`;
    const first = await fetchJsonWithRetryAndCache<{ ok: boolean; count: number }>({
      providerKey: 'forem',
      url: 'https://example.test/data',
      cacheKey,
      cacheTtlSeconds: 120,
      maxRetries: 1,
      rateLimitPerMinute: 5,
    });
    expect(first.cached).toBe(false);
    expect(first.data.count).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const second = await fetchJsonWithRetryAndCache<{ ok: boolean; count: number }>({
      providerKey: 'forem',
      url: 'https://example.test/data',
      cacheKey,
      cacheTtlSeconds: 120,
    });
    expect(second.cached).toBe(true);
    expect(second.data.count).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await expect(
      fetchJsonWithRetryAndCache({
        providerKey: 'forem',
        url: 'https://example.test/other',
        rateLimitPerMinute: 1,
      })
    ).rejects.toThrow(IntegrationHttpError);
  });

  it('normalizes Greenhouse and Lever India/Remote student roles', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('greenhouse')) {
        return mockJsonResponse({
          jobs: [
            {
              id: 101,
              title: 'Software Engineering Intern',
              absolute_url: 'https://boards.greenhouse.io/razorpay/jobs/101',
              updated_at: '2026-10-01T00:00:00Z',
              location: { name: 'Bengaluru, India' },
              content: '<p>Build APIs with TypeScript and PostgreSQL.</p>',
            },
            {
              id: 102,
              title: 'VP of Finance',
              absolute_url: 'https://boards.greenhouse.io/razorpay/jobs/102',
              location: { name: 'Bengaluru, India' },
            },
          ],
        });
      }
      return mockJsonResponse([
        {
          id: 'lev-1',
          text: 'Graduate Backend Engineer',
          hostedUrl: 'https://jobs.lever.co/acme/lev-1',
          createdAt: 1760000000000,
          descriptionPlain: 'Node.js and AWS services in Hyderabad.',
          categories: { location: 'Hyderabad', commitment: 'Full-time' },
        },
      ]);
    });
    vi.stubGlobal('fetch', fetchMock);

    const gh = await fetchGreenhouseBoardJobs('razorpay', 'Razorpay');
    expect(gh).toHaveLength(1);
    expect(gh[0].category).toBe('Internship');
    expect(gh[0].indiaEligible).toBe(true);
    expect(gh[0].skills).toContain('TypeScript');

    const lv = await fetchLeverPostings('acme', 'Acme');
    expect(lv).toHaveLength(1);
    expect(lv[0].category).toBe('Fresher');
    expect(lv[0].location).toBe('Hyderabad');
  });

  it('handles optional Adzuna & YouTube keys cleanly when unset and parses when set', async () => {
    delete process.env['ADZUNA_APP_ID'];
    delete process.env['ADZUNA_APP_KEY'];
    delete process.env['YOUTUBE_API_KEY'];

    expect(isAdzunaConfigured()).toBe(false);
    expect(isYouTubeConfigured()).toBe(false);
    expect(await fetchAdzunaIndiaJobs()).toEqual([]);
    expect(await searchYouTubeLearning('dsa')).toEqual({
      items: [],
      configured: false,
    });

    process.env['ADZUNA_APP_ID'] = 'id-1';
    process.env['ADZUNA_APP_KEY'] = 'key-1';
    process.env['YOUTUBE_API_KEY'] = 'yt-1';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('adzuna.com')) {
          return mockJsonResponse({
            results: [
              {
                id: 901,
                title: 'Junior React Intern',
                redirect_url: 'https://www.adzuna.in/details/901',
                salary_min: 20000,
                company: { display_name: 'Bengaluru Startup' },
                location: { display_name: 'Bengaluru' },
                description: 'React and TypeScript internship.',
              },
            ],
          });
        }
        return mockJsonResponse({
          items: [
            {
              id: { videoId: 'abc123' },
              snippet: {
                title: 'Dynamic Programming Masterclass',
                channelTitle: 'CS Channel',
                description: 'Complete DP lecture.',
                publishedAt: '2026-09-01T10:00:00Z',
              },
            },
          ],
        });
      })
    );

    const adzunaItems = await fetchAdzunaIndiaJobs('react intern');
    expect(adzunaItems).toHaveLength(1);
    expect(adzunaItems[0].category).toBe('Internship');

    const yt = await searchYouTubeLearning('dp');
    expect(yt.configured).toBe(true);
    expect(yt.items[0].url).toBe('https://www.youtube.com/watch?v=abc123');
  });

  it('normalizes GitHub, Forem, Stack Exchange, and Codeforces responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('api.github.com')) {
          return mockJsonResponse({
            items: [
              {
                id: 55,
                full_name: 'studenthub/dsa-handbook',
                html_url: 'https://github.com/studenthub/dsa-handbook',
                description: 'Curated DSA patterns',
                stargazers_count: 1200,
                language: 'TypeScript',
                topics: ['dsa', 'good-first-issue'],
                updated_at: '2026-10-01T00:00:00Z',
                owner: { login: 'studenthub' },
              },
            ],
          });
        }
        if (url.includes('dev.to')) {
          return mockJsonResponse([
            {
              id: 77,
              title: 'Mastering PostgreSQL Indexes',
              url: 'https://dev.to/author/pg-indexes',
              reading_time_minutes: 6,
              positive_reactions_count: 85,
              tag_list: ['postgres'],
              user: { name: 'Asha' },
            },
          ]);
        }
        if (url.includes('stackexchange.com')) {
          return mockJsonResponse({
            items: [
              {
                question_id: 88,
                title: 'How to optimize &quot;B-Tree&quot; queries?',
                link: 'https://stackoverflow.com/q/88',
                score: 45,
                answer_count: 3,
                is_answered: true,
                tags: ['sql', 'postgresql'],
              },
            ],
          });
        }
        return mockJsonResponse({
          status: 'OK',
          result: [
            {
              id: 2100,
              name: 'Codeforces Round 999 (Div. 2)',
              type: 'CF',
              phase: 'BEFORE',
              durationSeconds: 7200,
              startTimeSeconds: 1790000000,
            },
          ],
        });
      })
    );

    const ghLearn = await searchGitHubLearningRepos('dsa', 5);
    expect(ghLearn[0].format).toBe('Repository');

    const ghOss = await fetchGitHubOpenSourceOpportunities();
    expect(ghOss[0].category).toBe('Open Source');

    const forem = await searchForemArticles('postgres', 5);
    expect(forem[0].format).toBe('Article');

    const se = await searchStackExchangeQuestions('postgres', 5);
    expect(se[0].title).toBe('How to optimize "B-Tree" queries?');

    const contests = await fetchCodeforcesContests(5);
    expect(contests).toHaveLength(1);
    expect(contests[0].url).toBe('https://codeforces.com/contest/2100');

    const contestOpps = await fetchCodeforcesOpportunityRecords();
    expect(contestOpps[0].category).toBe('Coding Contest');
  });
});
