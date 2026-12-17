import { fetchJsonWithRetryAndCache } from '../http-client.ts';
import type { NormalizedLearningItem } from '../types.ts';

interface YouTubeSearchItem {
  id?: {
    kind?: string;
    videoId?: string;
    playlistId?: string;
  };
  snippet?: {
    title?: string;
    description?: string;
    channelTitle?: string;
    publishedAt?: string;
  };
}

interface YouTubeSearchResponse {
  items?: YouTubeSearchItem[];
}

export function isYouTubeConfigured(): boolean {
  return Boolean(process.env['YOUTUBE_API_KEY']?.trim());
}

export async function searchYouTubeLearning(
  query: string,
  limit = 8
): Promise<{ items: NormalizedLearningItem[]; configured: boolean }> {
  const apiKey = process.env['YOUTUBE_API_KEY']?.trim();
  if (!apiKey) {
    return { items: [], configured: false };
  }

  const q = `${query.trim() || 'computer science'} tutorial course`;
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video,playlist',
    maxResults: String(Math.min(limit, 12)),
    q,
    relevanceLanguage: 'en',
    safeSearch: 'strict',
    key: apiKey,
  });

  const url = `https://www.googleapis.com/youtube/v3/search?${params.toString()}`;

  const { data } = await fetchJsonWithRetryAndCache<YouTubeSearchResponse>({
    providerKey: 'youtube',
    url,
    cacheKey: `yt:search:${q.toLowerCase()}:${limit}`,
    cacheTtlSeconds: 3600,
    rateLimitPerMinute: 15,
    validate: (raw) => {
      if (!raw || typeof raw !== 'object' || !Array.isArray((raw as YouTubeSearchResponse).items)) {
        throw new Error('Invalid YouTube Data API response');
      }
      return raw as YouTubeSearchResponse;
    },
  });

  const items: NormalizedLearningItem[] = [];
  for (const item of data.items ?? []) {
    const videoId = item.id?.videoId;
    const playlistId = item.id?.playlistId;
    const snippet = item.snippet;
    if (!snippet?.title || (!videoId && !playlistId)) continue;

    const isPlaylist = Boolean(playlistId);
    const targetUrl = isPlaylist
      ? `https://www.youtube.com/playlist?list=${playlistId}`
      : `https://www.youtube.com/watch?v=${videoId}`;

    items.push({
      id: `yt-${playlistId || videoId}`,
      providerKey: 'youtube',
      providerName: 'YouTube',
      title: snippet.title,
      authorOrChannel: snippet.channelTitle || 'YouTube Educator',
      format: isPlaylist ? 'Playlist' : 'Video',
      topic: query.trim() || 'Programming',
      difficulty: 'All Levels',
      url: targetUrl,
      summary: snippet.description || 'Educational video or playlist on YouTube.',
      metricsLabel: isPlaylist ? 'Full Playlist' : 'Video Lesson',
      publishedAt: snippet.publishedAt ? snippet.publishedAt.slice(0, 10) : '',
    });
  }

  return { items, configured: true };
}
