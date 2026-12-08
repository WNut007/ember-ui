/**
 * Console driver chat helpers (cc-web-chat.md): quick replies (one list, edit here), times, initials, the message
 * preview line and a static OpenStreetMap card (tiles + projected points, no map library).
 */

/**
 * Quick replies above the composer. `key` = translation under ember-ui.components.driver-chat.quick-replies;
 * `call: true` = a tel: link to the driver instead of a message.
 */
export const QUICK_REPLIES = [{ key: 'acknowledged' }, { key: 'leave-with-juristic' }, { key: 'please-wait' }, { key: 'call-driver', call: true }];

const cache = new Map();
function formatter(locale, options) {
    const lang = String(locale || 'en').toLowerCase();
    const tag = lang.startsWith('th') ? 'th-TH-u-ca-gregory-nu-latn' : 'en-GB';
    const key = `${tag}|${JSON.stringify(options)}`;
    if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat(tag, options));
    return cache.get(key);
}

export function toDate(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "10:42" */
export function formatTime(value, locale) {
    const date = toDate(value);
    return date ? formatter(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date) : '';
}

/** List time: "10:42" today, "7 ธ.ค." on older days (with the year when not this year). */
export function formatListTime(value, locale, now = new Date()) {
    const date = toDate(value);
    if (!date) return '';
    if (isSameDay(date, now)) return formatTime(date, locale);
    const options = date.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' };
    return formatter(locale, options).format(date).replace(',', '');
}

/** Date separator chip: "8 ธ.ค. 2026" */
export function formatDay(value, locale) {
    const date = toDate(value);
    return date ? formatter(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(date).replace(',', '') : '';
}

const THAI_LEADING_VOWELS = /[เ-ไ]/;
const THAI_CONSONANT = /[ก-ฮ]/;

/** Avatar initials: Thai = the first two consonants of the first name ("สมชาย" → "สม"); else first + last initial. */
export function initials(name) {
    const text = String(name ?? '').trim();
    if (!text) return '?';
    const words = text.split(/\s+/);
    if (THAI_CONSONANT.test(text[0]) || THAI_LEADING_VOWELS.test(text[0])) {
        const consonants = [...words[0]].filter((char) => THAI_CONSONANT.test(char));
        return consonants.slice(0, 2).join('') || text[0];
    }
    const first = words[0][0] ?? '';
    const last = words.length > 1 ? words[words.length - 1][0] : (words[0][1] ?? '');
    return `${first}${last}`.toUpperCase();
}

/** Minutes until an ISO time (null when past / missing). */
export function minutesUntil(value, now = new Date()) {
    const date = toDate(value);
    if (!date) return null;
    const minutes = Math.round((date.getTime() - now.getTime()) / 60000);
    return minutes > 0 ? minutes : null;
}

// -------------------------------------------------------------------------------------------------
// Static map (OpenStreetMap tiles, Web Mercator)
// -------------------------------------------------------------------------------------------------

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE = 256;

function project(lat, lng, zoom) {
    const scale = TILE * 2 ** zoom;
    const sin = Math.sin((lat * Math.PI) / 180);
    return {
        x: ((lng + 180) / 360) * scale,
        y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
    };
}

/**
 * Tiles and point positions for a width × height card showing `points` ([{lat, lng, kind}]). The zoom is the
 * largest (≤ 16) that fits every point with `padX` / `padY` px around them.
 */
export function staticMap(points, width, height, { maxZoom = 16, minZoom = 3, padX = 28, padY = 16 } = {}) {
    const valid = (points ?? []).filter((point) => point && Number.isFinite(Number(point.lat)) && Number.isFinite(Number(point.lng)));
    if (!valid.length) return null;

    let zoom = maxZoom;
    for (; zoom > minZoom; zoom--) {
        const projected = valid.map((point) => project(Number(point.lat), Number(point.lng), zoom));
        const xs = projected.map((p) => p.x);
        const ys = projected.map((p) => p.y);
        if (Math.max(...xs) - Math.min(...xs) <= width - padX * 2 && Math.max(...ys) - Math.min(...ys) <= height - padY * 2) break;
    }

    const projected = valid.map((point) => ({ ...point, ...project(Number(point.lat), Number(point.lng), zoom) }));
    const xs = projected.map((p) => p.x);
    const ys = projected.map((p) => p.y);
    const centerX = (Math.max(...xs) + Math.min(...xs)) / 2;
    const centerY = (Math.max(...ys) + Math.min(...ys)) / 2;
    const left = centerX - width / 2;
    const top = centerY - height / 2;
    const max = 2 ** zoom;

    const tiles = [];
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
        for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
            if (ty < 0 || ty >= max) continue;
            const wrapped = ((tx % max) + max) % max;
            tiles.push({
                url: TILE_URL.replace('{z}', zoom).replace('{x}', wrapped).replace('{y}', ty),
                left: Math.round(tx * TILE - left),
                top: Math.round(ty * TILE - top),
            });
        }
    }

    return {
        zoom,
        tiles,
        points: projected.map((point) => ({ ...point, left: Math.round(point.x - left), top: Math.round(point.y - top) })),
    };
}

export function mapsLink(point) {
    return point ? `https://www.google.com/maps?q=${point.lat},${point.lng}` : null;
}

/** "13.75, 100.5" or a Google Maps link → {lat, lng}; null when it is not a point. */
export function parsePoint(text) {
    const match = String(text ?? '').match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
    if (!match) return null;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
    return { lat, lng };
}
