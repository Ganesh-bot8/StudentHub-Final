import { fetchJsonWithRetryAndCache } from '../http-client.ts';
import {
  extractSkillsFromText,
  inferOpportunityCategory,
  inferWorkMode,
  isIndiaOrGlobalRemoteEligible,
  isStudentRelevantTitle,
  stripHtmlToSummary,
} from '../normalizers.ts';
import type { NormalizedOpportunity } from '../types.ts';

interface GreenhouseJob {
  id: number | string;
  title: string;
  absolute_url: string;
  updated_at?: string;
  content?: string;
  location?: { name?: string };
}

interface GreenhouseResponse {
  jobs?: GreenhouseJob[];
}

export async function fetchGreenhouseBoardJobs(
  boardToken: string,
  organizationName: string
): Promise<NormalizedOpportunity[]> {
  const safeToken = encodeURIComponent(boardToken.trim());
  const url = `https://boards-api.greenhouse.io/v1/boards/${safeToken}/jobs?content=true`;

  const { data } = await fetchJsonWithRetryAndCache<GreenhouseResponse>({
    providerKey: 'greenhouse',
    url,
    cacheKey: `greenhouse:board:${safeToken}`,
    cacheTtlSeconds: 1800,
    rateLimitPerMinute: 25,
    validate: (raw) => {
      if (!raw || typeof raw !== 'object' || !Array.isArray((raw as GreenhouseResponse).jobs)) {
        throw new Error('Invalid Greenhouse jobs payload');
      }
      return raw as GreenhouseResponse;
    },
  });

  const jobs = data.jobs ?? [];
  const results: NormalizedOpportunity[] = [];

  for (const job of jobs) {
    if (!job.title || !job.absolute_url) continue;
    if (!isStudentRelevantTitle(job.title)) continue;

    const location = job.location?.name?.trim() || 'Remote';
    const summary = stripHtmlToSummary(job.content || '');
    if (!isIndiaOrGlobalRemoteEligible(location, job.title, summary)) continue;

    results.push({
      providerKey: 'greenhouse',
      externalId: `${boardToken}:${String(job.id)}`,
      title: job.title.trim(),
      organization: organizationName,
      category: inferOpportunityCategory(job.title, 'Entry-Level'),
      workMode: inferWorkMode(location),
      location,
      indiaEligible: true,
      isPaid: true,
      stipendOrSalary: 'Disclosed on official board',
      skills: extractSkillsFromText(`${job.title} ${summary}`),
      eligibility: 'Check role requirements on official Greenhouse listing',
      description: summary,
      applyUrl: job.absolute_url,
      sourceName: `Greenhouse · ${organizationName}`,
      sourceUrl: `https://boards.greenhouse.io/${safeToken}`,
      deadline: '',
      publishedAt: job.updated_at ? job.updated_at.slice(0, 10) : '',
      expiresAt: null,
      verificationStatus: 'external_api',
    });

    if (results.length >= 25) break;
  }

  return results;
}
