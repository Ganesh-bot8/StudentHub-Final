import { adminAuth } from "../lib/firebase-admin.js";
import { parseCookieValue, SESSION_COOKIE_NAME, verifyAppBearerToken, } from "../services/auth-tokens.js";
import { getUserAuthById, upsertFirebaseUser, } from "../services/users.js";
function isMutatingMethod(method) {
    const upper = method.toUpperCase();
    return upper !== 'GET' && upper !== 'HEAD' && upper !== 'OPTIONS';
}
function isSameOriginHeader(req, originHeader) {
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
    }
    catch {
        return false;
    }
}
function passesCsrfCheck(req) {
    if (!isMutatingMethod(req.method))
        return true;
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
async function resolveSessionToken(token) {
    if (token.startsWith('sh.')) {
        const payload = verifyAppBearerToken(token);
        if (!payload)
            return null;
        const record = await getUserAuthById(payload.sub);
        if (!record)
            return null;
        if (record.tokenVersion !== payload.ver)
            return null;
        return record.user;
    }
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@studenthub.local`;
    const name = typeof decoded.name === 'string' ? decoded.name : undefined;
    const emailVerified = Boolean(decoded.email_verified);
    const record = await upsertFirebaseUser(decoded.uid, email, name, emailVerified);
    return record.user;
}
async function authenticateRequest(req) {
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
export const optionalAuth = async (req, _res, next) => {
    try {
        const { user, viaCookie } = await authenticateRequest(req);
        if (user && (!viaCookie || passesCsrfCheck(req))) {
            req.dbUser = user;
            req.authViaCookie = viaCookie;
        }
    }
    catch {
        req.dbUser = undefined;
        req.authViaCookie = false;
    }
    next();
};
export const requireAuth = async (req, res, next) => {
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
    }
    catch (error) {
        console.error('Authentication error:', error);
        res
            .status(401)
            .json({ error: 'Session expired or invalid. Please sign in again.' });
    }
};
export const requireAdmin = (req, res, next) => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
        res.status(403).json({ error: 'Administrator privileges required.' });
        return;
    }
    next();
};
