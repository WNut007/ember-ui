/**
 * Table dates (phase 3 part 9a.3): "24 พ.ย. 2026 06:46" in Thai, "24 Nov 2026 06:46" in English — Christian-era
 * year, 24-hour time, no comma. Formatters are cached per locale (Intl.DateTimeFormat is costly to build).
 */
const cache = new Map();

function formatterFor(locale) {
    const lang = String(locale || 'en').toLowerCase();
    const tag = lang.startsWith('th') ? 'th-TH-u-ca-gregory-nu-latn' : 'en-GB';
    if (!cache.has(tag)) {
        cache.set(tag, new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
    }
    return cache.get(tag);
}

export function toDate(value) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(value.trim())) {
        const date = new Date(value.trim().replace(' ', 'T'));
        return Number.isNaN(date.getTime()) ? null : date;
    }
    return null;
}

export default function formatTableDate(value, locale = 'en') {
    const date = toDate(value);
    if (!date) return null;
    return formatterFor(locale)
        .formatToParts(date)
        .map((part) => (part.type === 'literal' ? part.value.replace(',', '') : part.value))
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
}
