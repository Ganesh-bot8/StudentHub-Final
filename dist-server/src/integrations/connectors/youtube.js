import { fetchJsonWithRetryAndCache } from "../http-client.js";
export function isYouTubeConfigured() {
    return Boolean(process.env['YOUTUBE_API_KEY']?.trim());
}
export async function searchYouTubeLearning(query, limit = 8) {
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
    const { data } = await fetchJsonWithRetryAndCache({
        providerKey: 'youtube',
        url,
        cacheKey: `yt:search:${q.toLowerCase()}:${limit}`,
        cacheTtlSeconds: 3600,
        rateLimitPerMinute: 15,
        validate: (raw) => {
            if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) {
                throw new Error('Invalid YouTube Data API response');
            }
            return raw;
        },
    });
    const items = [];
    for (const item of data.items ?? []) {
        const videoId = item.id?.videoId;
        const playlistId = item.id?.playlistId;
        const snippet = item.snippet;
        if (!snippet?.title || (!videoId && !playlistId))
            continue;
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
