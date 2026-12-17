import { eq, lt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { apiCacheEntries } from '../db/schema.ts';
import type { ProviderKey } from './types.ts';

interface MemoryCacheEntry {
  payload: unknown;
  expiresAtMs: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();
const rateWindowMap = new Map<string, number[]>();

export class IntegrationHttpError extends Error {
  status: number;
  providerKey: ProviderKey;

  constructor(providerKey: ProviderKey, status: number, message: string) {
    super(message);
    this.name = 'IntegrationHttpError';
    this.status = status;
    this.providerKey = providerKey;
  }
}

export function checkProviderRateLimit(
  providerKey: ProviderKey,
  maxPerMinute = 30
): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (rateWindowMap.get(providerKey) || []).filter(
    (t) => t > windowStart
  );
  if (timestamps.length >= maxPerMinute) {
    rateWindowMap.set(providerKey, timestamps);
    return false;
  }
  timestamps.push(now);
  rateWindowMap.set(providerKey, timestamps);
  return true;
}

export async function getCachedPayload<T>(
  cacheKey: string
): Promise<T | null> {
  const now = Date.now();
  const mem = memoryCache.get(cacheKey);
  if (mem && mem.expiresAtMs > now) {
    return mem.payload as T;
  }
  if (mem && mem.expiresAtMs <= now) {
    memoryCache.delete(cacheKey);
  }

  try {
    const rows = await db
      .select()
      .from(apiCacheEntries)
      .where(eq(apiCacheEntries.cacheKey, cacheKey))
      .limit(1);
    if (rows.length === 0) return null;

    const row = rows[0];
    if (row.expiresAt.getTime() <= now) {
      await db
        .delete(apiCacheEntries)
        .where(eq(apiCacheEntries.cacheKey, cacheKey));
      return null;
    }

    memoryCache.set(cacheKey, {
      payload: row.payload,
      expiresAtMs: row.expiresAt.getTime(),
    });
    return row.payload as T;
  } catch {
    return null;
  }
}

export async function setCachedPayload<T>(
  cacheKey: string,
  providerKey: ProviderKey,
  payload: T,
  ttlSeconds: number
): Promise<void> {
  const ttlMs = Math.max(30, ttlSeconds) * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);
  memoryCache.set(cacheKey, {
    payload,
    expiresAtMs: expiresAt.getTime(),
  });

  try {
    await db
      .insert(apiCacheEntries)
      .values({
        cacheKey,
        providerKey,
        payload,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: apiCacheEntries.cacheKey,
        set: {
          payload,
          expiresAt,
        },
      });
  } catch {
    // Non-fatal: in-memory cache still holds value
  }
}

export async function purgeExpiredCacheEntries(): Promise<void> {
  const now = Date.now();
  for (const [k, v] of memoryCache.entries()) {
    if (v.expiresAtMs <= now) memoryCache.delete(k);
  }
  try {
    await db
      .delete(apiCacheEntries)
      .where(lt(apiCacheEntries.expiresAt, new Date(now)));
  } catch {
    // Ignore DB cache cleanup errors in unit test runs without DB
  }
}

export function clearMemoryCache(): void {
  memoryCache.clear();
  rateWindowMap.clear();
}

export interface FetchJsonOptions<T> {
  providerKey: ProviderKey;
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  rateLimitPerMinute?: number;
  cacheKey?: string;
  cacheTtlSeconds?: number;
  validate?: (raw: unknown) => T;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJsonWithRetryAndCache<T>(
  options: FetchJsonOptions<T>
): Promise<{ data: T; cached: boolean }> {
  const {
    providerKey,
    url,
    headers = {},
    timeoutMs = 6000,
    maxRetries = 1,
    rateLimitPerMinute = 30,
    cacheKey,
    cacheTtlSeconds = 900,
    validate,
  } = options;

  if (cacheKey) {
    const cached = await getCachedPayload<T>(cacheKey);
    if (cached !== null) {
      return { data: cached, cached: true };
    }
  }

  if (!checkProviderRateLimit(providerKey, rateLimitPerMinute)) {
    throw new IntegrationHttpError(
      providerKey,
      429,
      `Local rate limit reached for provider ${providerKey}.`
    );
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'StudentHub-API-Client/1.0',
          ...headers,
        },
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        const err = new IntegrationHttpError(
          providerKey,
          response.status,
          `${providerKey} returned HTTP ${response.status}`
        );
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          lastError = err;
          await sleep(250 * (attempt + 1));
          continue;
        }
        throw err;
      }

      const raw = (await response.json()) as unknown;
      const validated = validate ? validate(raw) : (raw as T);

      if (cacheKey) {
        await setCachedPayload(cacheKey, providerKey, validated, cacheTtlSeconds);
      }

      return { data: validated, cached: false };
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (error instanceof IntegrationHttpError && !RETRYABLE_STATUS.has(error.status)) {
        throw error;
      }
      if (attempt < maxRetries) {
        await sleep(250 * (attempt + 1));
        continue;
      }
    }
  }

  if (lastError instanceof IntegrationHttpError) {
    throw lastError;
  }
  throw new IntegrationHttpError(
    providerKey,
    502,
    lastError instanceof Error ? lastError.message : `Request to ${providerKey} failed`
  );
}
