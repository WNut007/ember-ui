/**
 * Table dates (phase 3 part 9a.3): "24 พ.ย. 2026 06:46" in Thai, "24 Nov 2026 06:46" in English — Christian-era
 * year, 24-hour time, no comma. Formatters are cached per locale (Intl.DateTimeFormat is costly to build).
 */
const cache = new Map();

function formatterFor(locale, dateOnly = false) {
    const lang = String(locale || 'en').toLowerCase();
    const tag = lang.startsWith('th') ? 'th-TH-u-ca-gregory-nu-latn' : 'en-GB';
    const key = `${tag}|${dateOnly ? 'date' : 'datetime'}`;
    if (!cache.has(key)) {
        const time = dateOnly ? {} : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
        cache.set(key, new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric', ...time }));
    }
    return cache.get(key);
}

export function toDate(value) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(value.trim())) {
        const date = new Date(value.trim().replace(' ', 'T'));
        return Number.isNaN(date.getTime()) ? null : date;
    }
    return null;
}

/** `{ dateOnly: true }` → "23 พ.ย. 2026" (no time; replaces the "23, พ.ย." short format). */
export default function formatTableDate(value, locale = 'en', { dateOnly = false } = {}) {
    const date = toDate(value);
    if (!date) return null;
    return formatterFor(locale, dateOnly)
        .formatToParts(date)
        .map((part) => (part.type === 'literal' ? part.value.replace(',', '') : part.value))
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
}
