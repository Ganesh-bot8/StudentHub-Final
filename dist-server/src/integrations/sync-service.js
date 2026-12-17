import { and, eq, lt } from 'drizzle-orm';
import { db } from "../db/index.js";
import { apiProviders, apiSyncLogs, opportunityRecords, opportunitySources, } from "../db/schema.js";
import { fetchAdzunaIndiaJobs, isAdzunaConfigured } from "./connectors/adzuna.js";
import { fetchCodeforcesContests, fetchCodeforcesOpportunityRecords, } from "./connectors/codeforces.js";
import { searchForemArticles } from "./connectors/forem.js";
import { fetchGitHubOpenSourceOpportunities, searchGitHubLearningRepos, } from "./connectors/github.js";
import { fetchGreenhouseBoardJobs } from "./connectors/greenhouse.js";
import { fetchLeverPostings } from "./connectors/lever.js";
import { searchStackExchangeQuestions } from "./connectors/stackexchange.js";
import { isYouTubeConfigured, searchYouTubeLearning } from "./connectors/youtube.js";
import { VERIFIED_OFFICIAL_INDIA_PORTAL_RECORDS, ensureProvidersAndSourcesSeeded, isProviderEnabled, listProviderStatuses, } from "./registry.js";
export async function expireOutdatedOpportunities() {
    const now = new Date();
    await db
        .update(opportunityRecords)
        .set({
        isActive: false,
        verificationStatus: 'expired',
        updatedAt: now,
    })
        .where(and(eq(opportunityRecords.isActive, true), lt(opportunityRecords.expiresAt, now)));
}
async function upsertOpportunityBatch(records) {
    let count = 0;
    for (const item of records) {
        await db
            .insert(opportunityRecords)
            .values({
            providerKey: item.providerKey,
            externalId: item.externalId,
            title: item.title,
            organization: item.organization,
            category: item.category,
            workMode: item.workMode,
            location: item.location,
            indiaEligible: item.indiaEligible,
            isPaid: item.isPaid,
            stipendOrSalary: item.stipendOrSalary,
            skills: item.skills,
            eligibility: item.eligibility,
            description: item.description,
            applyUrl: item.applyUrl,
            sourceName: item.sourceName,
            sourceUrl: item.sourceUrl,
            deadline: item.deadline,
            publishedAt: item.publishedAt,
            expiresAt: item.expiresAt,
            verificationStatus: item.verificationStatus,
            isActive: true,
        })
            .onConflictDoUpdate({
            target: [opportunityRecords.providerKey, opportunityRecords.externalId],
            set: {
                title: item.title,
                organization: item.organization,
                category: item.category,
                workMode: item.workMode,
                location: item.location,
                indiaEligible: item.indiaEligible,
                isPaid: item.isPaid,
                stipendOrSalary: item.stipendOrSalary,
                skills: item.skills,
                eligibility: item.eligibility,
                description: item.description,
                applyUrl: item.applyUrl,
                sourceName: item.sourceName,
                sourceUrl: item.sourceUrl,
                deadline: item.deadline,
                publishedAt: item.publishedAt,
                expiresAt: item.expiresAt,
                isActive: true,
                updatedAt: new Date(),
            },
        });
        count++;
    }
    return count;
}
export async function syncProvider(providerKey, triggeredBy = 'manual') {
    await ensureProvidersAndSourcesSeeded();
    const startedAt = Date.now();
    const enabled = await isProviderEnabled(providerKey);
    if (!enabled) {
        const res = {
            providerKey,
            status: 'skipped',
            itemsFetched: 0,
            itemsUpserted: 0,
            durationMs: 0,
            message: 'Provider is currently disabled in Admin Console.',
        };
        await db.insert(apiSyncLogs).values({
            providerKey,
            status: 'skipped',
            itemsFetched: 0,
            itemsUpserted: 0,
            durationMs: 0,
            errorMessage: res.message,
            triggeredBy,
        });
        return res;
    }
    let items = [];
    const errors = [];
    try {
        if (providerKey === 'official_india_portals') {
            items = VERIFIED_OFFICIAL_INDIA_PORTAL_RECORDS;
        }
        else if (providerKey === 'greenhouse') {
            const sources = await db
                .select()
                .from(opportunitySources)
                .where(and(eq(opportunitySources.providerKey, 'greenhouse'), eq(opportunitySources.enabled, true)));
            for (const src of sources) {
                try {
                    const fetched = await fetchGreenhouseBoardJobs(src.endpointOrToken, src.name);
                    items.push(...fetched);
                    await db
                        .update(opportunitySources)
                        .set({ lastFetchedAt: new Date() })
                        .where(eq(opportunitySources.id, src.id));
                }
                catch (err) {
                    errors.push(`${src.name}: ${err instanceof Error ? err.message : 'fetch failed'}`);
                }
            }
        }
        else if (providerKey === 'lever') {
            const sources = await db
                .select()
                .from(opportunitySources)
                .where(and(eq(opportunitySources.providerKey, 'lever'), eq(opportunitySources.enabled, true)));
            for (const src of sources) {
                try {
                    const fetched = await fetchLeverPostings(src.endpointOrToken, src.name);
                    items.push(...fetched);
                    await db
                        .update(opportunitySources)
                        .set({ lastFetchedAt: new Date() })
                        .where(eq(opportunitySources.id, src.id));
                }
                catch (err) {
                    errors.push(`${src.name}: ${err instanceof Error ? err.message : 'fetch failed'}`);
                }
            }
        }
        else if (providerKey === 'adzuna_in') {
            if (!isAdzunaConfigured()) {
                const msg = 'Set ADZUNA_APP_ID and ADZUNA_APP_KEY to sync Adzuna India jobs.';
                await db
                    .update(apiProviders)
                    .set({
                    lastSyncAt: new Date(),
                    lastSyncStatus: 'needs_key',
                    lastSyncMessage: msg,
                    updatedAt: new Date(),
                })
                    .where(eq(apiProviders.providerKey, providerKey));
                await db.insert(apiSyncLogs).values({
                    providerKey,
                    status: 'skipped',
                    itemsFetched: 0,
                    itemsUpserted: 0,
                    durationMs: Date.now() - startedAt,
                    errorMessage: msg,
                    triggeredBy,
                });
                return {
                    providerKey,
                    status: 'skipped',
                    itemsFetched: 0,
                    itemsUpserted: 0,
                    durationMs: Date.now() - startedAt,
                    message: msg,
                };
            }
            items = await fetchAdzunaIndiaJobs();
        }
        else if (providerKey === 'github') {
            items = await fetchGitHubOpenSourceOpportunities();
        }
        else if (providerKey === 'codeforces') {
            items = await fetchCodeforcesOpportunityRecords();
        }
        else {
            // Learning / AI providers checked via live probe or config check
            const statuses = await listProviderStatuses();
            const match = statuses.find((s) => s.providerKey === providerKey);
            const durationMs = Date.now() - startedAt;
            const statusLabel = match?.configStatus === 'needs_api_key' ? 'skipped' : 'success';
            const msg = match?.configStatus === 'needs_api_key'
                ? `Requires ${match.missingEnvVars.join(', ')} in environment.`
                : `${match?.displayName || providerKey} is ready for on-demand queries.`;
            await db
                .update(apiProviders)
                .set({
                lastSyncAt: new Date(),
                lastSyncStatus: statusLabel === 'success' ? 'ok' : 'needs_key',
                lastSyncMessage: msg,
                updatedAt: new Date(),
            })
                .where(eq(apiProviders.providerKey, providerKey));
            await db.insert(apiSyncLogs).values({
                providerKey,
                status: statusLabel,
                itemsFetched: 0,
                itemsUpserted: 0,
                durationMs,
                errorMessage: statusLabel === 'skipped' ? msg : '',
                triggeredBy,
            });
            return {
                providerKey,
                status: statusLabel,
                itemsFetched: 0,
                itemsUpserted: 0,
                durationMs,
                message: msg,
            };
        }
        const upserted = await upsertOpportunityBatch(items);
        await expireOutdatedOpportunities();
        const durationMs = Date.now() - startedAt;
        const status = errors.length > 0 && upserted === 0
            ? 'failed'
            : errors.length > 0
                ? 'partial'
                : 'success';
        const message = errors.length > 0
            ? `Synced ${upserted} items; issues: ${errors.join('; ')}`
            : `Synced ${upserted} verified/external items cleanly.`;
        await db
            .update(apiProviders)
            .set({
            lastSyncAt: new Date(),
            lastSyncStatus: status === 'failed' ? 'error' : status === 'partial' ? 'degraded' : 'ok',
            lastSyncMessage: message.slice(0, 400),
            itemsSynced: upserted,
            updatedAt: new Date(),
        })
            .where(eq(apiProviders.providerKey, providerKey));
        await db.insert(apiSyncLogs).values({
            providerKey,
            status,
            itemsFetched: items.length,
            itemsUpserted: upserted,
            durationMs,
            errorMessage: errors.join('; ').slice(0, 500),
            triggeredBy,
        });
        return {
            providerKey,
            status,
            itemsFetched: items.length,
            itemsUpserted: upserted,
            durationMs,
            message,
        };
    }
    catch (error) {
        const durationMs = Date.now() - startedAt;
        const message = error instanceof Error ? error.message : 'Sync failed';
        await db
            .update(apiProviders)
            .set({
            lastSyncAt: new Date(),
            lastSyncStatus: 'error',
            lastSyncMessage: message.slice(0, 400),
            updatedAt: new Date(),
        })
            .where(eq(apiProviders.providerKey, providerKey));
        await db.insert(apiSyncLogs).values({
            providerKey,
            status: 'failed',
            itemsFetched: 0,
            itemsUpserted: 0,
            durationMs,
            errorMessage: message.slice(0, 500),
            triggeredBy,
        });
        return {
            providerKey,
            status: 'failed',
            itemsFetched: 0,
            itemsUpserted: 0,
            durationMs,
            message,
        };
    }
}
export async function syncAllOpportunityProviders(triggeredBy = 'manual') {
    const keys = [
        'official_india_portals',
        'greenhouse',
        'lever',
        'github',
        'codeforces',
        'adzuna_in',
    ];
    const results = [];
    for (const key of keys) {
        results.push(await syncProvider(key, triggeredBy));
    }
    return results;
}
export async function searchLearningHub(query, providerFilter = 'all') {
    await ensureProvidersAndSourcesSeeded();
    const q = query.trim() || 'dsa typescript';
    const targets = providerFilter === 'all'
        ? ['forem', 'github', 'stackexchange', 'youtube']
        : [providerFilter];
    const items = [];
    const providers = [];
    await Promise.all(targets.map(async (key) => {
        const enabled = await isProviderEnabled(key);
        if (!enabled) {
            providers.push({
                providerKey: key,
                status: 'disabled',
                count: 0,
                message: 'Disabled in Admin Console.',
            });
            return;
        }
        if (key === 'youtube') {
            if (!isYouTubeConfigured()) {
                providers.push({
                    providerKey: 'youtube',
                    status: 'needs_api_key',
                    count: 0,
                    message: 'Add YOUTUBE_API_KEY in server environment to enable live YouTube lectures & playlists.',
                });
                return;
            }
            try {
                const yt = await searchYouTubeLearning(q, 6);
                items.push(...yt.items);
                providers.push({ providerKey: 'youtube', status: 'ok', count: yt.items.length });
            }
            catch (err) {
                providers.push({
                    providerKey: 'youtube',
                    status: 'error',
                    count: 0,
                    message: err instanceof Error ? err.message : 'YouTube search unavailable.',
                });
            }
            return;
        }
        try {
            const fetched = key === 'forem'
                ? await searchForemArticles(q, 6)
                : key === 'github'
                    ? await searchGitHubLearningRepos(q, 6)
                    : await searchStackExchangeQuestions(q, 6);
            items.push(...fetched);
            providers.push({ providerKey: key, status: 'ok', count: fetched.length });
        }
        catch (err) {
            providers.push({
                providerKey: key,
                status: 'error',
                count: 0,
                message: err instanceof Error ? err.message : `${key} search unavailable.`,
            });
        }
    }));
    return { query: q, items, providers };
}
export async function getUpcomingCodingContests() {
    await ensureProvidersAndSourcesSeeded();
    const enabled = await isProviderEnabled('codeforces');
    if (!enabled) {
        return {
            contests: [],
            sourceStatus: 'disabled',
            message: 'Codeforces provider is disabled in Admin Console.',
        };
    }
    try {
        const contests = await fetchCodeforcesContests(12);
        return { contests, sourceStatus: 'ok' };
    }
    catch (err) {
        return {
            contests: [],
            sourceStatus: 'error',
            message: err instanceof Error ? err.message : 'Unable to reach Codeforces API.',
        };
    }
}
