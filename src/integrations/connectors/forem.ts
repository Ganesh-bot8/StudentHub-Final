import { fetchJsonWithRetryAndCache } from '../http-client.ts';
import type { NormalizedLearningItem } from '../types.ts';

interface ForemArticle {
  id: number;
  title: string;
  description?: string;
  url: string;
  published_at?: string;
  reading_time_minutes?: number;
  positive_reactions_count?: number;
  tag_list?: string[];
  user?: { name?: string };
}

export async function searchForemArticles(
  query: string,
  limit = 10
): Promise<NormalizedLearningItem[]> {
  const tag = query
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const params = new URLSearchParams({
    per_page: String(Math.min(limit, 15)),
  });
  if (tag) {
    params.set('tag', tag);
  } else {
    params.set('top', '7');
  }

  const headers: Record<string, string> = {};
  const apiKey = process.env['FOREM_API_KEY']?.trim();
  if (apiKey) {
    headers['api-key'] = apiKey;
  }

  const url = `https://dev.to/api/articles?${params.toString()}`;

  const { data } = await fetchJsonWithRetryAndCache<ForemArticle[]>({
    providerKey: 'forem',
    url,
    headers,
    cacheKey: `forem:articles:${tag || 'top'}:${limit}`,
    cacheTtlSeconds: 1800,
    rateLimitPerMinute: 25,
    validate: (raw) => {
      if (!Array.isArray(raw)) {
        throw new Error('Invalid Forem articles response');
      }
      return raw as ForemArticle[];
    },
  });

  return data
    .filter((a) => a.title && a.url)
    .map((article) => ({
      id: `forem-${article.id}`,
      providerKey: 'forem',
      providerName: 'DEV / Forem',
      title: article.title,
      authorOrChannel: article.user?.name || 'Developer Author',
      format: 'Article',
      topic: article.tag_list?.[0] || tag || 'Engineering',
      difficulty: 'All Levels',
      url: article.url,
      summary: article.description || 'Engineering tutorial and technical write-up on DEV.',
      metricsLabel: `${article.reading_time_minutes || 4} min read · ${article.positive_reactions_count || 0} reactions`,
      publishedAt: article.published_at ? article.published_at.slice(0, 10) : '',
    }));
}
