import { fetchJsonWithRetryAndCache } from '../http-client.ts';
import type { NormalizedContestItem, NormalizedOpportunity } from '../types.ts';

interface CodeforcesContest {
  id: number;
  name: string;
  type: string;
  phase: 'BEFORE' | 'CODING' | 'PENDING_SYSTEM_TEST' | 'SYSTEM_TEST' | 'FINISHED';
  durationSeconds: number;
  startTimeSeconds?: number;
}

interface CodeforcesResponse {
  status: string;
  result?: CodeforcesContest[];
}

export async function fetchCodeforcesContests(
  limit = 12
): Promise<NormalizedContestItem[]> {
  const url = 'https://codeforces.com/api/contest.list?gym=false';

  const { data } = await fetchJsonWithRetryAndCache<CodeforcesResponse>({
    providerKey: 'codeforces',
    url,
    cacheKey: 'codeforces:contests:upcoming',
    cacheTtlSeconds: 1800,
    rateLimitPerMinute: 15,
    validate: (raw) => {
      const obj = raw as CodeforcesResponse;
      if (!obj || obj.status !== 'OK' || !Array.isArray(obj.result)) {
        throw new Error('Invalid Codeforces contest.list response');
      }
      return obj;
    },
  });

  const upcomingOrActive = (data.result ?? [])
    .filter((c) => c.phase === 'BEFORE' || c.phase === 'CODING')
    .sort((a, b) => (a.startTimeSeconds || 0) - (b.startTimeSeconds || 0))
    .slice(0, limit);

  return upcomingOrActive.map((c) => ({
    id: `cf-${c.id}`,
    providerKey: 'codeforces',
    platform: 'Codeforces',
    name: c.name,
    phase: c.phase === 'CODING' ? 'CODING' : 'BEFORE',
    type: c.type,
    startTimeIso: c.startTimeSeconds
      ? new Date(c.startTimeSeconds * 1000).toISOString()
      : '',
    durationSeconds: c.durationSeconds,
    url: `https://codeforces.com/contest/${c.id}`,
  }));
}

export async function fetchCodeforcesOpportunityRecords(): Promise<NormalizedOpportunity[]> {
  const contests = await fetchCodeforcesContests(10);
  return contests.map((contest) => {
    const startDate = contest.startTimeIso ? contest.startTimeIso.slice(0, 10) : '';
    const durationHrs = (contest.durationSeconds / 3600).toFixed(1);
    return {
      providerKey: 'codeforces',
      externalId: contest.id,
      title: contest.name,
      organization: 'Codeforces',
      category: 'Coding Contest',
      workMode: 'Online',
      location: 'Online · Open to India',
      indiaEligible: true,
      isPaid: false,
      stipendOrSalary: 'Rated Competitive Programming Contest',
      skills: ['DSA', 'Algorithms', 'C++', 'Python'],
      eligibility: 'Open to all students and competitive programmers',
      description: `Official Codeforces ${contest.type} round (${durationHrs} hours). Phase: ${contest.phase}.`,
      applyUrl: contest.url,
      sourceName: 'Codeforces API',
      sourceUrl: 'https://codeforces.com/contests',
      deadline: startDate,
      publishedAt: startDate,
      expiresAt: contest.startTimeIso
        ? new Date(new Date(contest.startTimeIso).getTime() + contest.durationSeconds * 1000)
        : null,
      verificationStatus: 'external_api',
    };
  });
}
