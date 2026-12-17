import { fetchJsonWithRetryAndCache } from "../http-client.js";
import { extractSkillsFromText, inferOpportunityCategory, inferWorkMode, stripHtmlToSummary, } from "../normalizers.js";
export function isAdzunaConfigured() {
    return Boolean(process.env['ADZUNA_APP_ID']?.trim() &&
        process.env['ADZUNA_APP_KEY']?.trim());
}
export async function fetchAdzunaIndiaJobs(what = 'software intern OR fresher developer') {
    const appId = process.env['ADZUNA_APP_ID']?.trim();
    const appKey = process.env['ADZUNA_APP_KEY']?.trim();
    if (!appId || !appKey) {
        return [];
    }
    const params = new URLSearchParams({
        app_id: appId,
        app_key: appKey,
        results_per_page: '20',
        what,
        'content-type': 'application/json',
    });
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?${params.toString()}`;
    const { data } = await fetchJsonWithRetryAndCache({
        providerKey: 'adzuna_in',
        url,
        cacheKey: `adzuna:in:${what.toLowerCase()}`,
        cacheTtlSeconds: 1800,
        rateLimitPerMinute: 15,
        validate: (raw) => {
            if (!raw || typeof raw !== 'object' || !Array.isArray(raw.results)) {
                throw new Error('Invalid Adzuna India response');
            }
            return raw;
        },
    });
    return (data.results ?? [])
        .filter((item) => item.title && item.redirect_url)
        .map((item) => {
        const location = item.location?.display_name?.trim() || 'India';
        const summary = stripHtmlToSummary(item.description || '');
        const hasSalary = Boolean(item.salary_min || item.salary_max);
        const salaryText = hasSalary
            ? `₹${Math.round(item.salary_min || item.salary_max || 0).toLocaleString('en-IN')}`
            : 'Listed on Adzuna';
        return {
            providerKey: 'adzuna_in',
            externalId: String(item.id),
            title: item.title.trim(),
            organization: item.company?.display_name?.trim() || 'Employer in India',
            category: inferOpportunityCategory(`${item.title} ${item.contract_time || ''}`, 'Entry-Level'),
            workMode: inferWorkMode(location),
            location,
            indiaEligible: true,
            isPaid: true,
            stipendOrSalary: salaryText,
            skills: extractSkillsFromText(`${item.title} ${summary}`),
            eligibility: 'Open to eligible applicants in India',
            description: summary,
            applyUrl: item.redirect_url,
            sourceName: 'Adzuna India',
            sourceUrl: 'https://www.adzuna.in/',
            deadline: '',
            publishedAt: item.created ? item.created.slice(0, 10) : '',
            expiresAt: null,
            verificationStatus: 'external_api',
        };
    });
}
