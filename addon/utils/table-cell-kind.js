/**
 * What a table column holds, so every list aligns and sets it the same way (QMS tables):
 *   'code'   record numbers and codes  → mono
 *   'date'   dates and times           → mono
 *   'number' amounts, counts, measures → mono, right-aligned
 *   null     anything else
 * Read from the column definition; `column.cellKind` states it outright (or `false` for none).
 */
const CODE = /(^|[._])(public_id|internal_id|id|ident|code|number|reference|sku|vin|imei)$/;
const DATE = /(At|_at|_at_before|_at_after|Date|_date|lastLogin|AtShort)$/;
const NUMBER =
    /(^|[._])(amount|balance|balance_after|total|count|volume|odometer|quantity|quantity_on_hand|unit_cost|total_cost|payload_capacity|gvwr|last_value|max_attempts|failed_items|latitude|longitude|altitude|heading|length)$|_(amount|count)$/;

const kinds = new WeakMap();

function kindOf(column) {
    if (column.cellKind !== undefined) return column.cellKind || null;
    const path = typeof column.valuePath === 'string' ? column.valuePath : '';
    if (column.cellComponent === 'table/cell/currency' || NUMBER.test(path)) return 'number';
    if (DATE.test(path)) return 'date';
    if (CODE.test(path) && !/(phone_number|postal_code)$/.test(path)) return 'code';
    return null;
}

export default function tableCellKind(column) {
    if (!column || typeof column !== 'object') return null;
    if (!kinds.has(column)) kinds.set(column, kindOf(column));
    return kinds.get(column);
}

const CLASSES = { code: ' sc-cell-code', date: ' sc-cell-date-column', number: ' sc-cell-number' };

/** The cell class of a column, with a leading space (empty string for none). */
export function tableCellKindClass(column) {
    return CLASSES[tableCellKind(column)] ?? '';
}
