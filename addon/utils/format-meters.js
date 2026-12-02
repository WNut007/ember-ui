const grouping = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/**
 * Whole kilometres with thousands separators: 1234567 -> "1,235km". Non-numeric input keeps the old string
 * ("NaNkm", "Infinitykm").
 */
export default function formatMeters(meters) {
    let km = Math.round(meters / 1000);
    if (!Number.isFinite(km)) {
        return `${km}km`;
    }
    if (Object.is(km, -0)) {
        km = 0;
    }
    return `${grouping.format(km)}km`;
}
