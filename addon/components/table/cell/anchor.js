import Component from '@glimmer/component';
import { action } from '@ember/object';
import { isNewTabClick } from '../../../utils/row-drawer';

export default class TableCellAnchorComponent extends Component {
    /** `column.formatValue(value, row)` gives a readable label (e.g. ISS-ILV9UQ); the raw value then becomes the tooltip. */
    get text() {
        const { column, value, row } = this.args;
        const text = typeof column?.formatValue === 'function' ? column.formatValue(value, row) : value;
        return text || column?.anchorText || '—';
    }

    get tooltip() {
        const { column, value } = this.args;
        if (typeof column?.formatValue !== 'function' || !value) return undefined;
        return this.text === value ? undefined : String(value);
    }

    get href() {
        return this.args.column?.rowHref?.(this.args.row) ?? null;
    }

    @action onClick(event) {
        const { column, row } = this.args;
        if (this.href && isNewTabClick(event)) return;
        event?.preventDefault?.();

        if (typeof column?.action === 'function') {
            column.action(row);
        }

        if (typeof column?.onClick === 'function') {
            column.onClick(row, ...arguments);
        }
    }
}
