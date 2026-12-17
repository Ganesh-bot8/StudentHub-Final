import type { NextFunction, Request, Response } from 'express';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
  keyByUserIfAvailable?: boolean;
}

interface BucketEntry {
  timestamps: number[];
}

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, BucketEntry>();
  const {
    windowMs,
    max,
    keyPrefix,
    message = 'Too many requests. Please slow down and try again shortly.',
    keyByUserIfAvailable = false,
  } = options;

  let lastSweep = Date.now();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (now - lastSweep > windowMs) {
      lastSweep = now;
      for (const [k, entry] of buckets.entries()) {
        const recent = entry.timestamps.filter((t) => t > cutoff);
        if (recent.length === 0) {
          buckets.delete(k);
        } else {
          entry.timestamps = recent;
        }
      }
    }

    const dbUserId = (req as Request & { dbUser?: { id: number } }).dbUser?.id;
    const identity =
      keyByUserIfAvailable && dbUserId
        ? `u:${dbUserId}`
        : `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
    const key = `${keyPrefix}:${identity}`;

    const entry = buckets.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

    const remaining = Math.max(0, max - entry.timestamps.length - 1);
    const resetSeconds = Math.ceil(windowMs / 1000);

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.timestamps.length >= max) {
      res.setHeader('RateLimit-Remaining', '0');
      res.status(429).json({ error: message });
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);
    res.setHeader('RateLimit-Remaining', String(remaining));
    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
});

export const aiRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 35,
  keyPrefix: 'ai',
  keyByUserIfAvailable: true,
  message: 'AI assistant rate limit reached. Please wait a few minutes before sending more prompts.',
});

export const apiWriteRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 180,
  keyPrefix: 'write',
  keyByUserIfAvailable: true,
  message: 'Write rate limit exceeded. Please pause briefly and try again.',
});
