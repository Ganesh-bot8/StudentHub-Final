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

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  descriptionPlain?: string;
  categories?: {
    commitment?: string;
    department?: string;
    location?: string;
    team?: string;
  };
}

export async function fetchLeverPostings(
  siteSlug: string,
  organizationName: string
): Promise<NormalizedOpportunity[]> {
  const safeSite = encodeURIComponent(siteSlug.trim());
  const url = `https://api.lever.co/v0/postings/${safeSite}?mode=json`;

  const { data } = await fetchJsonWithRetryAndCache<LeverPosting[]>({
    providerKey: 'lever',
    url,
    cacheKey: `lever:site:${safeSite}`,
    cacheTtlSeconds: 1800,
    rateLimitPerMinute: 25,
    validate: (raw) => {
      if (!Array.isArray(raw)) {
        throw new Error('Invalid Lever postings payload');
      }
      return raw as LeverPosting[];
    },
  });

  const results: NormalizedOpportunity[] = [];
  for (const job of data) {
    if (!job.text || !job.hostedUrl) continue;
    if (!isStudentRelevantTitle(job.text)) continue;

    const location = job.categories?.location?.trim() || 'Remote';
    const commitment = job.categories?.commitment?.trim() || '';
    const summary = stripHtmlToSummary(job.descriptionPlain || '');
    if (!isIndiaOrGlobalRemoteEligible(location, job.text, summary)) continue;

    results.push({
      providerKey: 'lever',
      externalId: `${siteSlug}:${String(job.id)}`,
      title: job.text.trim(),
      organization: organizationName,
      category: inferOpportunityCategory(`${job.text} ${commitment}`, 'Entry-Level'),
      workMode: inferWorkMode(location, commitment),
      location,
      indiaEligible: true,
      isPaid: true,
      stipendOrSalary: 'Disclosed on official board',
      skills: extractSkillsFromText(`${job.text} ${summary}`),
      eligibility: commitment || 'Check eligibility on official Lever posting',
      description: summary,
      applyUrl: job.applyUrl || job.hostedUrl,
      sourceName: `Lever · ${organizationName}`,
      sourceUrl: `https://jobs.lever.co/${safeSite}`,
      deadline: '',
      publishedAt: job.createdAt
        ? new Date(job.createdAt).toISOString().slice(0, 10)
        : '',
      expiresAt: null,
      verificationStatus: 'external_api',
    });

    if (results.length >= 25) break;
  }

  return results;
}
