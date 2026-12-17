import { fetchJsonWithRetryAndCache } from '../http-client.ts';
import type { NormalizedLearningItem, NormalizedOpportunity } from '../types.ts';

interface GitHubRepo {
  id: number;
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  language: string | null;
  topics?: string[];
  updated_at: string;
  owner?: { login?: string };
}

interface GitHubSearchResponse {
  items?: GitHubRepo[];
}

function githubHeaders(): Record<string, string> {
  const token = process.env['GITHUB_TOKEN']?.trim();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function searchGitHubLearningRepos(
  query: string,
  limit = 10
): Promise<NormalizedLearningItem[]> {
  const q = query.trim() || 'computer science interview roadmap';
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${Math.min(limit, 15)}`;

  const { data } = await fetchJsonWithRetryAndCache<GitHubSearchResponse>({
    providerKey: 'github',
    url,
    headers: githubHeaders(),
    cacheKey: `github:learn:${q.toLowerCase()}:${limit}`,
    cacheTtlSeconds: 1800,
    rateLimitPerMinute: 20,
    validate: (raw) => {
      if (!raw || typeof raw !== 'object' || !Array.isArray((raw as GitHubSearchResponse).items)) {
        throw new Error('Invalid GitHub repository search response');
      }
      return raw as GitHubSearchResponse;
    },
  });

  return (data.items ?? []).map((repo) => ({
    id: `gh-${repo.id}`,
    providerKey: 'github',
    providerName: 'GitHub',
    title: repo.full_name,
    authorOrChannel: repo.owner?.login || 'Open Source',
    format: 'Repository',
    topic: repo.language || repo.topics?.[0] || 'Engineering',
    difficulty: 'All Levels',
    url: repo.html_url,
    summary: repo.description || 'Open-source learning repository on GitHub.',
    metricsLabel: `${repo.stargazers_count.toLocaleString()} stars`,
    publishedAt: repo.updated_at ? repo.updated_at.slice(0, 10) : '',
  }));
}

export async function fetchGitHubOpenSourceOpportunities(): Promise<NormalizedOpportunity[]> {
  const url =
    'https://api.github.com/search/repositories?q=topic:good-first-issue+stars:%3E500&sort=updated&order=desc&per_page=10';

  const { data } = await fetchJsonWithRetryAndCache<GitHubSearchResponse>({
    providerKey: 'github',
    url,
    headers: githubHeaders(),
    cacheKey: 'github:oss:good-first-issue',
    cacheTtlSeconds: 3600,
    rateLimitPerMinute: 15,
    validate: (raw) => {
      if (!raw || typeof raw !== 'object' || !Array.isArray((raw as GitHubSearchResponse).items)) {
        throw new Error('Invalid GitHub open-source response');
      }
      return raw as GitHubSearchResponse;
    },
  });

  return (data.items ?? []).map((repo) => ({
    providerKey: 'github',
    externalId: `repo:${repo.id}`,
    title: `Contribute to ${repo.full_name}`,
    organization: repo.owner?.login || 'Open Source Community',
    category: 'Open Source',
    workMode: 'Remote',
    location: 'Global / India Eligible',
    indiaEligible: true,
    isPaid: false,
    stipendOrSalary: 'Unpaid (Open Source / Portfolio)',
    skills: [repo.language, ...(repo.topics || []).slice(0, 4)].filter(
      (s): s is string => Boolean(s)
    ),
    eligibility: 'Students & contributors worldwide via GitHub PRs',
    description:
      repo.description ||
      'Active open-source repository welcoming first-time student contributors.',
    applyUrl: `${repo.html_url}/contribute`,
    sourceName: 'GitHub Open Source',
    sourceUrl: repo.html_url,
    deadline: '',
    publishedAt: repo.updated_at ? repo.updated_at.slice(0, 10) : '',
    expiresAt: null,
    verificationStatus: 'external_api',
  }));
}
