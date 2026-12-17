import crypto from 'node:crypto';
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex');
let warnedMissingSecret = false;
export const SESSION_COOKIE_NAME = 'sh_session';
export const GUEST_COOKIE_NAME = 'sh_guest';
function getSigningSecret() {
    const configured = process.env['SESSION_SECRET']?.trim() ||
        process.env['FLASK_SECRET_KEY']?.trim();
    if (!configured && process.env['NODE_ENV'] === 'production' && !warnedMissingSecret) {
        warnedMissingSecret = true;
        console.warn('Warning: SESSION_SECRET is not set; using ephemeral signing key (sessions will reset on server restart).');
    }
    return configured || EPHEMERAL_FALLBACK_KEY;
}
export function issueAppBearerToken(userId, email, tokenVersion = 0) {
    const payload = {
        sub: userId,
        email,
        ver: tokenVersion,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(encoded)
        .digest('base64url');
    return `sh.${encoded}.${sig}`;
}
export function verifyAppBearerToken(token) {
    if (!token.startsWith('sh.'))
        return null;
    const parts = token.split('.');
    if (parts.length !== 3)
        return null;
    const encoded = parts[1];
    const signature = parts[2];
    if (!encoded || !signature)
        return null;
    const expected = crypto
        .createHmac('sha256', getSigningSecret())
        .update(encoded)
        .digest('base64url');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length)
        return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf))
        return null;
    try {
        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (typeof parsed.sub !== 'number' ||
            typeof parsed.email !== 'string' ||
            typeof parsed.exp !== 'number' ||
            parsed.exp < Date.now()) {
            return null;
        }
        return {
            sub: parsed.sub,
            email: parsed.email,
            ver: typeof parsed.ver === 'number' ? parsed.ver : 0,
            exp: parsed.exp,
        };
    }
    catch {
        return null;
    }
}
export function signGuestId(guestId) {
    const sig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(guestId)
        .digest('base64url');
    return `${guestId}.${sig}`;
}
export function verifySignedGuestId(rawValue) {
    if (!rawValue)
        return null;
    const dotIdx = rawValue.lastIndexOf('.');
    if (dotIdx <= 0)
        return null;
    const guestId = rawValue.slice(0, dotIdx);
    const sig = rawValue.slice(dotIdx + 1);
    if (!guestId || !sig)
        return null;
    const expected = crypto
        .createHmac('sha256', getSigningSecret())
        .update(guestId)
        .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length)
        return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf))
        return null;
    return guestId;
}
export function isRequestHttps(req) {
    const proto = req.headers['x-forwarded-proto'];
    if (typeof proto === 'string') {
        return proto.split(',')[0].trim().toLowerCase() === 'https';
    }
    return Boolean(req.secure);
}
function buildCookieAttributes(isHttps, maxAgeSeconds) {
    const parts = ['Path=/', 'HttpOnly', `Max-Age=${maxAgeSeconds}`];
    if (isHttps) {
        parts.push('Secure', 'SameSite=None', 'Partitioned');
    }
    else {
        parts.push('SameSite=Lax');
    }
    return parts;
}
export function setSessionCookie(res, token, isHttps) {
    const attrs = buildCookieAttributes(isHttps, 60 * 60 * 24 * 7);
    res.append('Set-Cookie', `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs.join('; ')}`);
}
export function clearSessionCookie(res, isHttps) {
    const attrs = buildCookieAttributes(isHttps, 0);
    res.append('Set-Cookie', `${SESSION_COOKIE_NAME}=; ${attrs.join('; ')}`);
}
export function setGuestCookie(res, signedValue, isHttps) {
    const attrs = buildCookieAttributes(isHttps, 60 * 60 * 24 * 30);
    res.append('Set-Cookie', `${GUEST_COOKIE_NAME}=${encodeURIComponent(signedValue)}; ${attrs.join('; ')}`);
}
export function parseCookieValue(cookieHeader, name) {
    if (!cookieHeader)
        return undefined;
    const pairs = cookieHeader.split(';');
    for (const pair of pairs) {
        const idx = pair.indexOf('=');
        if (idx === -1)
            continue;
        const key = pair.slice(0, idx).trim();
        if (key === name) {
            try {
                return decodeURIComponent(pair.slice(idx + 1).trim());
            }
            catch {
                return pair.slice(idx + 1).trim();
            }
        }
    }
    return undefined;
}
