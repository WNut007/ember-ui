/**
 * A date as people key it, the rules of ShipCode QMS (wwwroot/js/qms-inputs.js parseTyped): วว/ดด/ปปปป with / - . or a
 * space, 8 or 6 digits in a row, day + month, or the day alone (this month). A year over 2400 is พ.ศ.; a two-digit year
 * is 25xx in Thai, 20xx otherwise. Returns a Date, or null when the text is not a date.
 */
export default function parseTypedDate(text, { thai = false, now = new Date() } = {}) {
    const value = String(text ?? '').trim();
    const parts = value.split(/[/\-. ]+/).filter(Boolean);
    let day;
    let month;
    let year;
    if (!/^[\d/\-. ]+$/.test(value)) return null;
    if (parts.length === 3) [day, month, year] = parts.map(Number);
    else if (/^\d{8}$/.test(value) || /^\d{6}$/.test(value)) [day, month, year] = [value.slice(0, 2), value.slice(2, 4), value.slice(4)].map(Number);
    else if (/^\d{1,2}$/.test(value)) [day, month, year] = [Number(value), now.getMonth() + 1, now.getFullYear()];
    else if (parts.length === 2) [day, month, year] = [...parts.map(Number), now.getFullYear()];
    else return null;
    if (year < 100) year += thai ? 2500 : 2000;
    if (year > 2400) year -= 543;
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
