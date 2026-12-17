import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rate-limit.ts';
import { logActivity } from '../services/activity.ts';
import {
  clearSessionCookie,
  issueAppBearerToken,
  isRequestHttps,
  setSessionCookie,
} from '../services/auth-tokens.ts';
import {
  bumpUserTokenVersion,
  registerPasswordUser,
  toSafeUser,
  upsertFirebaseUser,
  verifyPasswordUser,
} from '../services/users.ts';
import {
  cleanString,
  cleanStringArray,
  validateOptionalHttpUrl,
} from '../services/validation.ts';

export const authRouter = Router();

function safeTimingEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

authRouter.post('/register', authRateLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const fullName = cleanString(body['full_name'] ?? body['fullName'], 80);
  const email = cleanString(body['email'], 160).toLowerCase();
  const password = typeof body['password'] === 'string' ? body['password'] : '';

  if (fullName.length < 2 || fullName.length > 80) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }

  if (password.length < 8 || password.length > 128) {
    res
      .status(400)
      .json({ error: 'Password must contain between 8 and 128 characters.' });
    return;
  }

  try {
    const { user, tokenVersion } = await registerPasswordUser(
      fullName,
      email,
      password
    );
    const token = issueAppBearerToken(user.id, user.email, tokenVersion);
    setSessionCookie(res, token, isRequestHttps(req));
    await logActivity(user.id, 'Registered account', 'Auth', user.email);

    res.status(201).json({
      message: 'Account created successfully.',
      user,
    });
  } catch (error) {
    const status = (error as Error & { status?: number }).status || 500;
    const message =
      error instanceof Error ? error.message : 'Registration failed.';
    res.status(status).json({ error: message });
  }
});

authRouter.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email = cleanString(body['email'], 160).toLowerCase();
  const password = typeof body['password'] === 'string' ? body['password'] : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  try {
    const record = await verifyPasswordUser(email, password);
    if (!record) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }

    const token = issueAppBearerToken(
      record.user.id,
      record.user.email,
      record.tokenVersion
    );
    setSessionCookie(res, token, isRequestHttps(req));
    await logActivity(record.user.id, 'Signed in', 'Auth', 'Email & Password');

    res.json({
      message: 'Login successful.',
      user: record.user,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

authRouter.post(
  '/firebase-session',
  authRateLimiter,
  async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const bodyToken =
      typeof (req.body as Record<string, unknown>)?.['idToken'] === 'string'
        ? String((req.body as Record<string, unknown>)['idToken'])
        : '';
    const idToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : bodyToken.trim();

    if (!idToken) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }

    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = decoded.email || `${decoded.uid}@studenthub.local`;
      const name = typeof decoded.name === 'string' ? decoded.name : undefined;
      const emailVerified = Boolean(decoded.email_verified);
      const record = await upsertFirebaseUser(
        decoded.uid,
        email,
        name,
        emailVerified
      );

      const sessionToken = issueAppBearerToken(
        record.user.id,
        record.user.email,
        record.tokenVersion
      );
      setSessionCookie(res, sessionToken, isRequestHttps(req));
      await logActivity(record.user.id, 'Signed in', 'Auth', 'Google');

      res.json({
        message: 'Google session synchronized.',
        user: record.user,
      });
    } catch (error) {
      console.error('Firebase session exchange failed:', error);
      res.status(401).json({ error: 'Invalid or expired Google sign-in token.' });
    }
  }
);

authRouter.post('/logout', optionalAuth, async (req: AuthRequest, res: Response) => {
  if (req.dbUser) {
    await bumpUserTokenVersion(req.dbUser.id);
    await logActivity(req.dbUser.id, 'Signed out', 'Auth', 'Session ended');
  }
  clearSessionCookie(res, isRequestHttps(req));
  res.json({ loggedOut: true });
});

authRouter.post(
  '/admin-bootstrap',
  authRateLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const configuredSecret = process.env['ADMIN_BOOTSTRAP_SECRET']?.trim() || '';
    if (configuredSecret.length < 16) {
      res.status(403).json({
        error: 'Admin bootstrap is disabled on this server.',
      });
      return;
    }

    const supplied =
      typeof (req.body as Record<string, unknown>)?.['secret'] === 'string'
        ? String((req.body as Record<string, unknown>)['secret']).trim()
        : '';

    if (!supplied || !safeTimingEqual(supplied, configuredSecret)) {
      res.status(403).json({ error: 'Invalid bootstrap secret.' });
      return;
    }

    try {
      const updated = await db
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, req.dbUser!.id))
        .returning();

      await logActivity(
        req.dbUser!.id,
        'Elevated via admin bootstrap',
        'Auth',
        req.dbUser!.email
      );
      res.json({ user: toSafeUser(updated[0]) });
    } catch (error) {
      console.error('Admin bootstrap failed:', error);
      res.status(500).json({ error: 'Failed to elevate account.' });
    }
  }
);

authRouter.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

authRouter.put('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  const user = req.dbUser!;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const fullName = cleanString(body['fullName'], 80) || user.fullName;
  const headline = cleanString(body['headline'], 140);
  const university = cleanString(body['university'], 120);
  const graduationYear = cleanString(body['graduationYear'], 20);
  const targetRole = cleanString(body['targetRole'], 100);
  const bio = cleanString(body['bio'], 1000);
  const skills = cleanStringArray(body['skills'], 30, 40);
  const openToTeam = Boolean(body['openToTeam']);
  const preferredTeamRole = cleanString(body['preferredTeamRole'], 80);
  const degree = cleanString(body['degree'], 80);
  const branch = cleanString(body['branch'], 80);
  const currentYear = cleanString(body['currentYear'], 40);
  const interests = cleanStringArray(body['interests'], 20, 40);

  const githubCheck = validateOptionalHttpUrl(body['githubUrl'], 'GitHub URL');
  if (githubCheck.error) {
    res.status(400).json({ error: githubCheck.error });
    return;
  }
  const linkedinCheck = validateOptionalHttpUrl(body['linkedinUrl'], 'LinkedIn URL');
  if (linkedinCheck.error) {
    res.status(400).json({ error: linkedinCheck.error });
    return;
  }
  const portfolioCheck = validateOptionalHttpUrl(body['portfolioUrl'], 'Portfolio URL');
  if (portfolioCheck.error) {
    res.status(400).json({ error: portfolioCheck.error });
    return;
  }

  try {
    const updated = await db
      .update(users)
      .set({
        fullName,
        headline,
        university,
        graduationYear,
        targetRole,
        bio,
        skills,
        githubUrl: githubCheck.value,
        linkedinUrl: linkedinCheck.value,
        portfolioUrl: portfolioCheck.value,
        openToTeam,
        preferredTeamRole,
        degree,
        branch,
        currentYear,
        interests,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    await logActivity(user.id, 'Updated profile', 'Profile', targetRole || fullName);
    res.json({ user: toSafeUser(updated[0]) });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});
