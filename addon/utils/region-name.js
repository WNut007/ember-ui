/**
 * A country's name in the UI language from its ISO 3166 alpha-2 code ("TH" -> "ไทย" / "Thailand"), via
 * Intl.DisplayNames — no request, no data file (cc-review-1 §1: country names in Thai). Null when the code or the
 * runtime is unknown, so callers can fall back to the name they already have.
 */
const cache = new Map();

export default function regionName(code, locale = 'en') {
    // ZZ is "unknown region": Intl names it, but it is not a country
    if (typeof code !== 'string' || !/^[a-z]{2}$/i.test(code) || code.toUpperCase() === 'ZZ') {
        return null;
    }
    const lang = String(locale || 'en').split('-')[0];
    try {
        if (!cache.has(lang)) {
            cache.set(lang, new Intl.DisplayNames([lang], { type: 'region', fallback: 'none' }));
        }
        return cache.get(lang).of(code.toUpperCase()) ?? null;
    } catch {
        return null;
    }
}
