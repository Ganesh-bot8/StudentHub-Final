import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  parseCookieValue,
  SESSION_COOKIE_NAME,
  verifyAppBearerToken,
} from '../services/auth-tokens.ts';
import {
  getUserAuthById,
  upsertFirebaseUser,
  type SafeUser,
} from '../services/users.ts';

export interface AuthRequest extends Request {
  dbUser?: SafeUser;
  authViaCookie?: boolean;
}

function isMutatingMethod(method: string): boolean {
  const upper = method.toUpperCase();
  return upper !== 'GET' && upper !== 'HEAD' && upper !== 'OPTIONS';
}

function isSameOriginHeader(req: Request, originHeader: string): boolean {
  try {
    const originUrl = new URL(originHeader);
    const reqHost = req.get('host');
    if (reqHost && originUrl.host === reqHost) {
      return true;
    }
    const appUrl = process.env['APP_URL']?.trim();
    if (appUrl) {
      const parsedApp = new URL(appUrl);
      if (originUrl.origin === parsedApp.origin) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function passesCsrfCheck(req: Request): boolean {
  if (!isMutatingMethod(req.method)) return true;

  const origin = req.get('origin');
  if (origin && !isSameOriginHeader(req, origin)) {
    return false;
  }

  const xRequestedWith = req.get('x-requested-with');
  if (xRequestedWith === 'StudentHub') {
    return true;
  }

  if (origin && isSameOriginHeader(req, origin)) {
    return true;
  }

  return false;
}

async function resolveSessionToken(token: string): Promise<SafeUser | null> {
  if (token.startsWith('sh.')) {
    const payload = verifyAppBearerToken(token);
    if (!payload) return null;
    const record = await getUserAuthById(payload.sub);
    if (!record) return null;
    if (record.tokenVersion !== payload.ver) return null;
    return record.user;
  }

  const decoded = await adminAuth.verifyIdToken(token);
  const email = decoded.email || `${decoded.uid}@studenthub.local`;
  const name = typeof decoded.name === 'string' ? decoded.name : undefined;
  const emailVerified = Boolean(decoded.email_verified);
  const record = await upsertFirebaseUser(decoded.uid, email, name, emailVerified);
  return record.user;
}

async function authenticateRequest(
  req: AuthRequest
): Promise<{ user: SafeUser | null; viaCookie: boolean }> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      const user = await resolveSessionToken(token);
      return { user, viaCookie: false };
    }
  }

  const cookieToken = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    const user = await resolveSessionToken(cookieToken);
    return { user, viaCookie: true };
  }

  return { user: null, viaCookie: false };
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user, viaCookie } = await authenticateRequest(req);
    if (user && (!viaCookie || passesCsrfCheck(req))) {
      req.dbUser = user;
      req.authViaCookie = viaCookie;
    }
  } catch {
    req.dbUser = undefined;
    req.authViaCookie = false;
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user, viaCookie } = await authenticateRequest(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (viaCookie && !passesCsrfCheck(req)) {
      res.status(403).json({
        error: 'Security check failed. Missing valid origin or request header.',
      });
      return;
    }
    req.dbUser = user;
    req.authViaCookie = viaCookie;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res
      .status(401)
      .json({ error: 'Session expired or invalid. Please sign in again.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
};
