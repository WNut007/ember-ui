import Helper from '@ember/component/helper';
import { inject as service } from '@ember/service';
import { get } from '@ember/object';
import { isBlank } from '@ember/utils';
import smartHumanize from '../utils/smart-humanize';
import formatTableDate from '../utils/format-table-date';

export const EMPTY_CELL = '—';

/**
 * The text of a plain table cell (Table::Cell::Base), phase 3 part 9a.3:
 * - empty → "—" (shown muted),
 * - dates → "24 พ.ย. 2026 06:46". A `fooAt` column whose model getter already formatted the value reads the raw
 *   `foo_at` attribute instead, so every engine's date columns look the same without touching their models.
 *   `column.dateFormat: false` keeps the value as given.
 * Returns { text, empty, date }.
 */
export default class TableCellTextHelper extends Helper {
    @service intl;

    compute([column = {}, row, value]) {
        let text;
        if (typeof column.formatValue === 'function') {
            text = column.formatValue(value, row);
        } else if (column.humanize && !isBlank(value)) {
            text = smartHumanize(value);
        } else {
            text = value;
        }

        if (column.dateFormat !== false && !column.formatValue) {
            const raw = rawDateFor(column, row, value);
            const formatted = raw === undefined ? null : formatTableDate(raw, this.intl?.primaryLocale);
            if (formatted) return { text: formatted, empty: false, date: true };
        }

        if (isBlank(text) || text === '-' || text === false) return { text: EMPTY_CELL, empty: true, date: false };
        return { text, empty: false, date: false };
    }
}

function rawDateFor(column, row, value) {
    if (value instanceof Date) return value;
    const path = typeof column.valuePath === 'string' ? column.valuePath : '';
    const match = /^(.*?)([A-Za-z0-9]+)At$/.exec(path);
    if (match && row) {
        const snake = `${match[1]}${match[2].replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}_at`;
        const raw = get(row, snake);
        if (raw !== undefined && raw !== null && raw !== '') return raw;
    }
    if (/_at$/.test(path) || column.dateFormat === true) return value;
    return undefined;
}
