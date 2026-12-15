import TableCellComponent from './cell';
import { htmlSafe } from '@ember/template';
import { tableCellKindClass } from '../../utils/table-cell-kind';
import isRowActionsColumn, { ROW_ACTIONS_WIDTH } from '../../utils/is-row-actions-column';

export default class TableTdComponent extends TableCellComponent {
    get isSticky() {
        const { column, sticky } = this.args;
        // Support sticky for checkbox column or regular columns
        if (sticky && !column) {
            return true;
        }
        return column?.sticky === true || column?.sticky === 'left' || column?.sticky === 'right';
    }

    get stickyPosition() {
        const { column, sticky } = this.args;
        // Checkbox column defaults to left
        if (sticky && !column) {
            return 'left';
        }
        return column?._stickyPosition || (column?.sticky === 'right' ? 'right' : 'left');
    }

    get stickyOffset() {
        const { column, sticky } = this.args;
        // Checkbox column is always first (offset 0)
        if (sticky && !column) {
            return 0;
        }
        return column?._stickyOffset || 0;
    }

    get stickyZIndex() {
        const { column } = this.args;
        // Body cells have lower z-index than header cells
        return column?._stickyZIndex || 15;
    }

    /** Mono for record numbers, dates and amounts; amounts on the right. */
    get kindClass() {
        return tableCellKindClass(this.args.column);
    }

    get isRowActions() {
        return isRowActionsColumn(this.args.column);
    }

    get width() {
        const { column, width } = this.args;
        if (this.isRowActions) return `${ROW_ACTIONS_WIDTH}px`;
        const value = width || column?.width;
        if (!value) return null;
        return typeof value === 'number' ? `${value}px` : value;
    }

    get stickyClass() {
        return this.isSticky ? ` is-sticky sticky-${this.stickyPosition}` : '';
    }

    get stickyColumnId() {
        return this.isSticky ? this.args.column?.valuePath : undefined;
    }

    /**
     * Rendered as the style attribute. The table re-applies sticky offsets on the element itself
     * once columns are measured (updateStickyCellStyles); those offsets live on the column objects
     * too, so a re-render of this attribute writes the same values.
     */
    get cellStyle() {
        const rules = [];
        if (this.width) rules.push(`width: ${this.width}`);
        if (this.isSticky) {
            // Body cells only stick horizontally (no top).
            rules.push('position: sticky', `${this.stickyPosition}: ${this.stickyOffset}px`, `z-index: ${this.stickyZIndex}`);
        }
        return rules.length ? htmlSafe(rules.join('; ')) : undefined;
    }
}
