export function sanitizeHttpUrl(raw) {
    if (typeof raw !== 'string')
        return '';
    const trimmed = raw.trim();
    if (!trimmed)
        return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return '';
        }
        return parsed.toString();
    }
    catch {
        return '';
    }
}
export function validateOptionalHttpUrl(raw, fieldLabel = 'URL') {
    if (raw === undefined || raw === null) {
        return { value: '' };
    }
    if (typeof raw !== 'string') {
        return { value: '', error: `${fieldLabel} must be a valid URL string.` };
    }
    const trimmed = raw.trim();
    if (!trimmed) {
        return { value: '' };
    }
    const sanitized = sanitizeHttpUrl(trimmed);
    if (!sanitized) {
        return {
            value: '',
            error: `${fieldLabel} must start with http:// or https:// and be a valid URL.`,
        };
    }
    return { value: sanitized };
}
export function isValidRequiredHttpUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim())
        return false;
    return sanitizeHttpUrl(raw) !== '';
}
export function cleanString(raw, maxLen = 500) {
    if (typeof raw !== 'string')
        return '';
    return raw.trim().slice(0, maxLen);
}
export function cleanStringArray(raw, maxItems = 25, maxItemLen = 60) {
    if (!Array.isArray(raw))
        return [];
    const result = [];
    for (const item of raw) {
        if (typeof item === 'string') {
            const cleaned = item.trim().slice(0, maxItemLen);
            if (cleaned && !result.includes(cleaned)) {
                result.push(cleaned);
            }
        }
        if (result.length >= maxItems)
            break;
    }
    return result;
}
export function sanitizeSlug(raw, fallback = 'student') {
    const base = typeof raw === 'string'
        ? raw
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 64)
        : '';
    return base || fallback;
}
