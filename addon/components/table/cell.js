import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';

export default class TableCellComponent extends Component {
    @service tableContext;
    @tracked tableCellNode;

    get sortColumn() {
        const column = this.args.column ?? {};
        const sortParam = column.sortParam || column.valuePath;
        const sortColumns = this.tableContext.table?.sortColumns ?? [];
        return sortColumns.find((c) => c.param === sortParam);
    }

    // `Th` resolves the direction through `table.getSortColumn(param)` and passes it down; it
    // always sends a boolean, so honour a truthy one and otherwise fall back to the local
    // `sortColumns` computation. That covers a table implementing only `getSortColumn`, a table
    // populating only `sortColumns`, and body cells, which get no argument at all.
    get isAscending() {
        return this.args.isAscending || this.sortColumn?.direction === 'asc';
    }

    get isDescending() {
        return this.args.isDescending || this.sortColumn?.direction === 'desc';
    }

    get isSorted() {
        return Boolean(this.isAscending || this.isDescending);
    }

    /** aria-sort of a sortable header: ascending / descending / none; nothing on other cells. */
    get ariaSort() {
        if (!this.args.inHead || !this.args.sortable) return undefined;
        if (this.isAscending) return 'ascending';
        if (this.isDescending) return 'descending';
        return 'none';
    }

    @action setupComponent(tableCellNode) {
        this.tableCellNode = tableCellNode;
    }

    @action triggerSort(event) {
        const { column } = this.args;
        if (column && column.sortable) {
            this.tableContext.table.handleSort(column, event);
        }
    }

    /** A click anywhere on a sortable header sorts, except on its resizer, its controls, or just after a resize. */
    @action onHeaderClick(event) {
        if (!this.args.sortable || isHeaderControl(event?.target, event?.currentTarget)) return;
        if (justResized(event?.currentTarget)) return;
        this.triggerSort(event);
    }

    @action onHeaderKeydown(event) {
        if (!this.args.sortable || (event.key !== 'Enter' && event.key !== ' ')) return;
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        this.triggerSort(event);
    }
}

/** Elements inside a header cell that do their own thing on click (the resizer, menus, checkboxes, links). */
const HEADER_CONTROLS =
    '.resizer, button, a[href], input, select, textarea, label, [role="button"], [role="menu"], [data-no-sort], .ember-basic-dropdown-trigger, .ember-basic-dropdown-content';

export function isHeaderControl(target, cell) {
    const control = target?.closest?.(HEADER_CONTROLS);
    return Boolean(control && control !== cell && (!cell || cell.contains(control)));
}

/** The click that ends a column resize lands on the header: Table::Cell::Resizer stamps the cell when it lets go. */
export const RESIZE_CLICK_GUARD_MS = 300;

export function justResized(cell, now = Date.now()) {
    const at = Number(cell?.dataset?.resizedAt);
    return Number.isFinite(at) && now - at < RESIZE_CLICK_GUARD_MS;
}
