import express from 'express';
import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { BACKUP_TABLES } from '../src/db/backup-port.ts';
import { createRateLimiter } from '../src/middleware/rate-limit.ts';
import {
  issueAppBearerToken,
  parseCookieValue,
  signGuestId,
  verifyAppBearerToken,
  verifySignedGuestId,
} from '../src/services/auth-tokens.ts';
import {
  cleanString,
  cleanStringArray,
  isValidRequiredHttpUrl,
  sanitizeHttpUrl,
  sanitizeSlug,
  validateOptionalHttpUrl,
} from '../src/services/validation.ts';

describe('Validation helpers', () => {
  it('sanitizes valid http/https URLs and rejects unsafe protocols', () => {
    expect(sanitizeHttpUrl('https://github.com/studenthub')).toBe(
      'https://github.com/studenthub'
    );
    expect(sanitizeHttpUrl('http://localhost:3000/demo')).toBe(
      'http://localhost:3000/demo'
    );
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('ftp://example.com/file')).toBe('');
    expect(sanitizeHttpUrl('not a url')).toBe('');
  });

  it('validates optional URLs with clear field errors', () => {
    expect(validateOptionalHttpUrl('', 'GitHub URL')).toEqual({ value: '' });
    expect(validateOptionalHttpUrl(null, 'GitHub URL')).toEqual({ value: '' });
    expect(
      validateOptionalHttpUrl('https://github.com/a', 'GitHub URL')
    ).toEqual({
      value: 'https://github.com/a',
    });
    const invalid = validateOptionalHttpUrl('javascript:void(0)', 'GitHub URL');
    expect(invalid.error).toContain('GitHub URL');
  });

  it('checks required URLs and normalizes strings, arrays, and slugs', () => {
    expect(isValidRequiredHttpUrl('https://devpost.com/hack')).toBe(true);
    expect(isValidRequiredHttpUrl('')).toBe(false);
    expect(cleanString('  hello world  ', 5)).toBe('hello');
    expect(cleanStringArray([' React ', 'React', '', 'PostgreSQL'], 5, 20)).toEqual([
      'React',
      'PostgreSQL',
    ]);
    expect(sanitizeSlug('  My Portfolio! #2026 ', 'fallback')).toBe(
      'my-portfolio-2026'
    );
    expect(sanitizeSlug('!!!', 'student-1')).toBe('student-1');
  });
});

describe('Auth token and signed cookie primitives', () => {
  it('issues and verifies bearer session tokens with tokenVersion', () => {
    const token = issueAppBearerToken(42, 'student@example.edu', 3);
    const decoded = verifyAppBearerToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe(42);
    expect(decoded?.email).toBe('student@example.edu');
    expect(decoded?.ver).toBe(3);

    const tampered = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    expect(verifyAppBearerToken(tampered)).toBeNull();
    expect(verifyAppBearerToken('not.a.token')).toBeNull();
  });

  it('signs and verifies guest identifiers and parses Cookie headers', () => {
    const signed = signGuestId('guest_abc123');
    expect(verifySignedGuestId(signed)).toBe('guest_abc123');
    expect(verifySignedGuestId(`${signed}tamper`)).toBeNull();
    expect(
      parseCookieValue('foo=bar; sh_session=abc%20123; baz=qux', 'sh_session')
    ).toBe('abc 123');
  });
});

describe('Rate limiting middleware', () => {
  it('enforces max requests and returns HTTP 429 with RateLimit headers', async () => {
    const app = express();
    app.get(
      '/limited',
      createRateLimiter({ windowMs: 60_000, max: 2, keyPrefix: 'test' }),
      (_req, res) => res.json({ ok: true })
    );

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      server.close();
      throw new Error('Failed to bind ephemeral server');
    }
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const r1 = await fetch(`${baseUrl}/limited`);
      expect(r1.status).toBe(200);
      expect(r1.headers.get('ratelimit-remaining')).toBe('1');

      const r2 = await fetch(`${baseUrl}/limited`);
      expect(r2.status).toBe(200);
      expect(r2.headers.get('ratelimit-remaining')).toBe('0');

      const r3 = await fetch(`${baseUrl}/limited`);
      expect(r3.status).toBe(429);
      const body = (await r3.json()) as { error: string };
      expect(body.error).toBeTruthy();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('Backup DBMS isolation port', () => {
  it('exposes the decoupled table registry without runtime coupling', () => {
    expect(BACKUP_TABLES).toContain('users');
    expect(BACKUP_TABLES).toContain('mentor_sessions');
    expect(BACKUP_TABLES).toContain('team_submissions');
    expect(BACKUP_TABLES).toContain('job_listings');
  });
});
