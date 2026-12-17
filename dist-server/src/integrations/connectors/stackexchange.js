import { fetchJsonWithRetryAndCache } from "../http-client.js";
function decodeBasicEntities(text) {
    return text
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
}
export async function searchStackExchangeQuestions(query, limit = 10) {
    const q = query.trim() || 'postgresql indexing performance';
    const params = new URLSearchParams({
        order: 'desc',
        sort: 'votes',
        site: 'stackoverflow',
        q,
        pagesize: String(Math.min(limit, 15)),
    });
    const key = process.env['STACKEXCHANGE_KEY']?.trim();
    if (key) {
        params.set('key', key);
    }
    const url = `https://api.stackexchange.com/2.3/search/advanced?${params.toString()}`;
    const { data } = await fetchJsonWithRetryAndCache({
        providerKey: 'stackexchange',
        url,
        cacheKey: `se:qa:${q.toLowerCase()}:${limit}`,
        cacheTtlSeconds: 1800,
        rateLimitPerMinute: 25,
        validate: (raw) => {
            if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) {
                throw new Error('Invalid Stack Exchange response');
            }
            return raw;
        },
    });
    return (data.items ?? []).map((item) => ({
        id: `se-${item.question_id}`,
        providerKey: 'stackexchange',
        providerName: 'Stack Overflow',
        title: decodeBasicEntities(item.title),
        authorOrChannel: item.owner?.display_name || 'Community Q&A',
        format: 'Q&A',
        topic: item.tags?.[0] || 'Engineering',
        difficulty: 'Intermediate',
        url: item.link,
        summary: `Tags: ${(item.tags || []).slice(0, 4).join(', ') || 'programming'} · ${item.is_answered ? 'Accepted/Answered' : 'Open discussion'}`,
        metricsLabel: `${item.score} votes · ${item.answer_count} answers`,
        publishedAt: item.creation_date
            ? new Date(item.creation_date * 1000).toISOString().slice(0, 10)
            : '',
    }));
}
