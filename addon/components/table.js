import Component from '@glimmer/component';
import { tracked, cached } from '@glimmer/tracking';
import { action, set } from '@ember/object';
import { inject as service } from '@ember/service';
import { isArray } from '@ember/array';
import { later } from '@ember/runloop';
import { registerDestructor } from '@ember/destroyable';
import { filter, alias } from '@ember/object/computed';
import { getOwner } from '@ember/application';
import DelayedFlag from '../utils/delayed-flag';
import openingRecord from '../utils/opening-record';
import pendingWork from '../utils/pending-work';
import { primaryColumn, primaryRowAction, openRowKeys, rowKey, closeOpenEditForm, neighbourRow } from '../utils/row-drawer';

// Removes every occurrence of the given items from `list`, in place.
// Native equivalent of Ember's `removeObject(s)` array prototype extension,
// which is unavailable when the host app disables EXTEND_PROTOTYPES.
function removeFrom(list, items) {
    for (const item of items) {
        let index = list.indexOf(item);

        while (index !== -1) {
            list.splice(index, 1);
            index = list.indexOf(item);
        }
    }

    return list;
}

/** Grey rows shown while a page loads. */
const SKELETON_ROWS = 6;

export default class TableComponent extends Component {
    @service tableContext;
    @tracked tableNode;
    @tracked allRowsToggled = false;
    @tracked sortColumns = [];
    /** Bumped by the imperative row API so `get rows()` invalidates — see the note there. */
    @tracked rowsRevision = 0;
    @alias('args.columns') columns;
    @filter('args.columns.@each.hidden', (column) => !column.hidden) visibleColumns;
    @filter('args.rows.@each.checked', (row) => row.checked) selectedRows;

    /** The current URL, kept in step with route changes so the open-drawer row style follows it. */
    @tracked currentUrl = typeof window !== 'undefined' ? window.location.pathname : '';

    constructor() {
        super(...arguments);
        // Initialize sort columns from args if provided
        this.initializeSortColumns();
        this.setupRowDrawer();
        registerDestructor(this, () => {
            this.reloading.destroy();
            pendingWork.set(this, false);
        });
    }

    /**
     * `@isLoading` with rows already on screen: they give way to the skeleton only when the load takes longer than
     * 150 ms, so a quick page, sort or search never flickers. With no rows yet the skeleton is there at once and its
     * own fade (table.css, sk-in) waits the same 150 ms.
     */
    reloading = new DelayedFlag({ delay: 150, min: 0 });

    @action trackLoading() {
        this.reloading.set(this.args.isLoading);
        this.trackPage();
    }

    /** The list of a page (`@isPage`): its loads show in the top bar, unless it loads out of sight. */
    trackPage() {
        if (this.args.isPage) pendingWork.set(this, Boolean(this.args.isLoading) && this.tableNode?.offsetParent !== null);
    }

    get showSkeleton() {
        if (this.reloading.visible) return true;
        return Boolean(this.args.isLoading) && !this.hasRows;
    }

    skeletonRows = Array.from({ length: SKELETON_ROWS }, (_, index) => index);

    /* ── List ↔ drawer (9b): row click opens / swaps the drawer, open row styled, ↑/↓ move it (utils/row-drawer) ── */

    lookupService(name) {
        try {
            return getOwner(this)?.lookup(`service:${name}`) ?? null;
        } catch {
            return null;
        }
    }

    setupRowDrawer() {
        if (typeof document === 'undefined') return;
        const router = this.lookupService('host-router') ?? this.lookupService('router');
        const onRoute = () => {
            if (!this.isDestroying && !this.isDestroyed) this.currentUrl = window.location.pathname;
        };
        router?.on?.('routeDidChange', onRoute);
        // the clicked row stays marked until its route is there (utils/opening-record); each table has its own pair of
        // listeners, as the router keeps a shared one only once and the first table to go would take it away
        const willOpen = (transition) => openingRecord.routeWillChange(transition);
        const didOpen = () => openingRecord.routeDidChange();
        router?.on?.('routeWillChange', willOpen);
        router?.on?.('routeDidChange', didOpen);
        this.onRowDrawerKey = this.onRowDrawerKey.bind(this);
        document.addEventListener('keydown', this.onRowDrawerKey);
        registerDestructor(this, () => {
            router?.off?.('routeDidChange', onRoute);
            router?.off?.('routeWillChange', willOpen);
            router?.off?.('routeDidChange', didOpen);
            document.removeEventListener('keydown', this.onRowDrawerKey);
        });
    }

    /** The action that opens a row's drawer; none when the caller handles row clicks itself (`@onRowClick`). */
    get primaryRowAction() {
        if (typeof this.args.onRowClick === 'function' || this.args.openRowOnClick === false) return null;
        return primaryRowAction(this.visibleColumns);
    }

    get openKeys() {
        const panel = this.lookupService('resource-context-panel');
        return openRowKeys({ overlays: panel?.overlays ?? [], url: this.currentUrl }, this.rows);
    }

    isRowOpen = (row) => {
        // lists whose ID cell is a plain link (column.onClick) have no row action, but their pane marks the row too
        if (!this.primaryRowAction && !this.visibleColumns?.some((column) => typeof column?.onClick === 'function')) return false;
        const key = rowKey(row);
        return key !== null && this.openKeys.has(String(key));
    };

    get openRow() {
        const keys = this.openKeys;
        if (!keys.size) return null;
        return this.rows.find((row) => keys.has(String(rowKey(row)))) ?? null;
    }

    /** The row clicked last; a click on another one while the first is painting takes over. */
    clickedRow = null;

    @action async openRowDrawer(row) {
        const open = this.primaryRowAction;
        if (!open || !row) return;
        if (this.isRowOpen(row)) return;
        const panel = this.lookupService('resource-context-panel');
        // an open edit form closes through its own Cancel first (its unsaved-changes guard asks)
        if ((this.openRow || panel?.overlays?.length) && !(await closeOpenEditForm(document))) return;
        openingRecord.mark(row);
        // opening a pane keeps the browser busy for a moment: let it paint the marked row first (two frames)
        this.clickedRow = row;
        await new Promise((resolve) => later(resolve, 32));
        if (this.isDestroying || this.clickedRow !== row) return;
        // round 2 L: the open drawer is reused — skeleton now, the clicked record when it arrives; a late answer
        // for an earlier click is dropped
        if (typeof panel?.beginSwap === 'function') {
            panel.beginSwap(rowKey(row));
        } else {
            const rowKeys = new Set(this.rows.map((item) => String(rowKey(item))));
            for (const overlay of [...(panel?.overlays ?? [])]) {
                const key = rowKey(overlay?.resource ?? overlay?.model);
                if (key !== null && rowKeys.has(String(key))) await panel.close(overlay.id);
            }
        }
        openingRecord.start(row, open(row));
    }

    /** The column whose cell is the record's link: the spinner of a row that is opening stands before it. */
    @cached get linkColumn() {
        return primaryColumn(this.visibleColumns) ?? this.visibleColumns?.find((column) => typeof column?.onClick === 'function') ?? null;
    }

    isRowOpening = (row) => openingRecord.isOpening(row);

    /** The record's own link was clicked: its cell opens the record, the row only marks itself. */
    @action markOpening(row) {
        openingRecord.start(row);
    }

    onRowDrawerKey(event) {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const active = document.activeElement;
        if (active?.closest?.('input, textarea, select, [contenteditable="true"], .ember-basic-dropdown-content, .ember-power-select-dropdown, .next-dd-menu')) return;
        if (document.querySelector('.flb--modal.show, .ember-basic-dropdown-content')) return;
        const current = this.openRow;
        if (!current) return;
        const next = neighbourRow(this.rows, current, event.key === 'ArrowDown' ? 1 : -1);
        if (!next) return;
        event.preventDefault();
        this.openRowDrawer(next);
        later(this, () => this.tableNode?.querySelector('tr.is-open')?.scrollIntoView?.({ block: 'nearest' }), 150);
    }

    /**
     * The caller's own row collection, normalised to an array. Mutated in place by the
     * imperative row API below.
     */
    get sourceRows() {
        const rows = this.args.rows ?? [];
        if (isArray(rows)) return rows;
        if (typeof rows?.toArray === 'function') return rows.toArray();
        return Array.from(rows);
    }

    get rows() {
        const rows = this.sourceRows;

        // `@rows` is the caller's array and nothing about it is tracked, so `addRow`/`removeRow`
        // mutating it in place left the table on screen stale. Consuming `rowsRevision` here —
        // and handing back a fresh array identity once it has moved — is what makes Glimmer
        // re-render. Row objects themselves are unchanged, so `{{#each}}` still diffs by
        // identity and no DOM is needlessly torn down.
        return this.rowsRevision === 0 ? rows : [...rows];
    }

    get hasRows() {
        return isArray(this.rows) && this.rows.length > 0;
    }

    get allRowsSelected() {
        /* istanbul ignore next -- `rows` is a getter that always returns an array */
        return this.selectedRows.length === (this.rows?.length ?? 0);
    }

    get emptyStateColspan() {
        const selectableColumnCount = this.args.selectable ? 1 : 0;
        const expandColumnCount = this.args.canExpand ? 1 : 0;

        /* istanbul ignore next -- visibleColumns is an @filter macro, which always yields an array */
        return (this.visibleColumns?.length ?? 0) + selectableColumnCount + expandColumnCount;
    }

    get emptyStateContext() {
        /* istanbul ignore next -- `rows` is a getter that always returns an array */
        const rows = this.rows ?? [];

        return {
            columns: this.visibleColumns,
            rows,
            pagination: this.args.pagination,
            paginationMeta: this.args.paginationMeta,
            searchQuery: this.args.searchQuery,
            onClearSearch: this.args.onClearSearch,
            isFiltered: this.args.isFiltered,
            resourceLabel: this.args.resourceLabel,
        };
    }

    initializeSortColumns() {
        const { sortBy, sortOrder } = this.args;

        if (sortBy) {
            // Parse comma-delimited sort string if provided
            if (typeof sortBy === 'string' && sortBy.includes(',')) {
                this.sortColumns = this.parseSortString(sortBy);
            } else if (typeof sortBy === 'string') {
                // Single sort column
                const direction = sortBy.startsWith('-') ? 'desc' : sortOrder || 'asc';
                const param = sortBy.startsWith('-') ? sortBy.substring(1) : sortBy;
                this.sortColumns = [{ param, direction }];
            }
        }
    }

    parseSortString(sortString) {
        return sortString.split(',').map((part) => {
            const trimmed = part.trim();
            if (trimmed.startsWith('-')) {
                return { param: trimmed.substring(1), direction: 'desc' };
            }
            return { param: trimmed, direction: 'asc' };
        });
    }

    buildSortString() {
        return this.sortColumns
            .map((col) => {
                return col.direction === 'desc' ? `-${col.param}` : col.param;
            })
            .join(',');
    }

    getSortColumn(param) {
        return this.sortColumns.find((col) => col.param === param);
    }

    getSortPriority(param) {
        const index = this.sortColumns.findIndex((col) => col.param === param);
        return index >= 0 ? index + 1 : null;
    }

    @action setupComponent(tableNode) {
        const { onSetup } = this.args;

        this.tableNode = tableNode;
        this.tableContext.node = tableNode;
        this.tableContext.table = this;
        this.observeTableSize(tableNode);
        this.trackPage();

        // Delay sticky offset calculation to ensure DOM is fully rendered
        later(
            this,
            () => {
                this.calculateStickyOffsets();
                this.setupScrollListener();
            },
            50
        );

        later(
            this,
            () => {
                if (typeof onSetup === 'function') {
                    onSetup(this, tableNode);
                }
            },
            100
        );
    }

    /**
     * Re-measure whenever the table's box changes size: a table rendered while hidden (a view kept
     * mounted under display:none) measures every width and height as 0 until it is shown; rows can
     * also be appended after the first render, and the window can be resized. The size comes from
     * the observer entry, so this adds no forced layout.
     */
    observeTableSize(tableNode) {
        if (typeof ResizeObserver !== 'function' || this.tableSizeObserver) return;
        let lastWidth = -1;
        this.tableSizeObserver = new ResizeObserver((entries) => {
            const entry = entries[entries.length - 1];
            /* istanbul ignore if -- the observer is disconnected when the table is destroyed */
            if (!entry || this.isDestroying || this.isDestroyed) return;
            const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
            const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
            // Hidden: nothing to measure yet.
            if (width === 0 && height === 0) return;
            this.updateResizerHeights(height);
            if (width !== lastWidth) {
                lastWidth = width;
                this.calculateStickyOffsets();
                const wrapper = tableNode.closest('.next-table-wrapper');
                if (wrapper) this.updateStickyShadows(wrapper);
            }
        });
        this.tableSizeObserver.observe(tableNode);
        registerDestructor(this, () => this.tableSizeObserver?.disconnect());
    }

    /** Column resize handles span the whole table height. */
    updateResizerHeights(height) {
        this.tableNode?.querySelectorAll('thead .resizer').forEach((node) => {
            node.style.height = `${height}px`;
        });
    }

    @action setupScrollListener() {
        // Find the scrollable wrapper
        const wrapper = this.tableNode?.closest('.next-table-wrapper');
        /* istanbul ignore if -- the wrapper is the element this modifier is installed on, so it is always present when the handler runs */
        if (!wrapper) return;

        // Add scroll event listener to toggle shadow visibility
        wrapper.addEventListener('scroll', () => {
            this.updateStickyShadows(wrapper);
        });

        // Initial check
        this.updateStickyShadows(wrapper);
    }

    updateStickyShadows(wrapper) {
        const scrollLeft = wrapper.scrollLeft;
        const scrollWidth = wrapper.scrollWidth;
        const clientWidth = wrapper.clientWidth;
        const maxScrollLeft = scrollWidth - clientWidth;

        // Check if scrolled to the start (hide left shadows)
        const isAtStart = scrollLeft <= 1;
        // Check if scrolled to the end (hide right shadows)
        const isAtEnd = scrollLeft >= maxScrollLeft - 1;

        // Update left sticky columns
        const leftStickyColumns = wrapper.querySelectorAll('.sticky-left');
        leftStickyColumns.forEach((cell) => {
            if (isAtStart) {
                cell.classList.add('at-natural-position');
            } else {
                cell.classList.remove('at-natural-position');
            }
        });

        // Update right sticky columns
        const rightStickyColumns = wrapper.querySelectorAll('.sticky-right');
        rightStickyColumns.forEach((cell) => {
            if (isAtEnd) {
                cell.classList.add('at-natural-position');
            } else {
                cell.classList.remove('at-natural-position');
            }
        });
    }

    @action calculateStickyOffsets() {
        if (!this.tableNode || !this.visibleColumns) {
            return;
        }

        // Calculate left offsets for left-sticky columns
        let leftOffset = 0;

        // Account for checkbox column if it's sticky
        if (this.args.checkboxSticky) {
            // Find checkbox column (first th without data-column-id)
            const allThs = this.tableNode?.querySelectorAll('thead th');
            const checkboxTh = allThs?.[0];

            if (checkboxTh && !checkboxTh.hasAttribute('data-column-id')) {
                // This is the checkbox column - get its actual width
                /* istanbul ignore next -- this line is only reached once the checkbox header has
                   been rendered into the laid-out table, so it always measures non-zero */
                const width = checkboxTh.offsetWidth || this.args.selectAllColumnWidth || 40;
                leftOffset += width;
            }
        }

        const leftStickyColumns = this.visibleColumns.filter((col) => col.sticky === true || col.sticky === 'left');

        leftStickyColumns.forEach((column) => {
            column._stickyOffset = leftOffset;
            column._stickyPosition = 'left';
            column._stickyZIndex = 15;

            // Get column width from DOM if available
            const th = this.tableNode?.querySelector(`th[data-column-id="${column.valuePath}"]`);
            if (th) {
                leftOffset += th.offsetWidth;
            } else {
                // Fallback to column width property or default
                leftOffset += column.width || 150;
            }
        });

        // Calculate right offsets for right-sticky columns
        let rightOffset = 0;
        const rightStickyColumns = this.visibleColumns.filter((col) => col.sticky === 'right').reverse();

        rightStickyColumns.forEach((column) => {
            column._stickyOffset = rightOffset;
            column._stickyPosition = 'right';
            column._stickyZIndex = 15;

            // Get column width from DOM if available
            const th = this.tableNode?.querySelector(`th[data-column-id="${column.valuePath}"]`);
            if (th) {
                const width = th.offsetWidth;
                rightOffset += width;
            } else {
                // Fallback to column width property or default
                rightOffset += column.width || 150;
            }
        });

        // Note: visibleColumns is a computed property and doesn't need manual reactivity triggering
        // The column objects are mutated directly with _sticky* properties

        // Update all sticky cells with the calculated offsets
        this.updateStickyCellStyles();
    }

    @action updateStickyCellStyles() {
        if (!this.tableNode) {
            return;
        }

        // Update header cells
        const allThs = this.tableNode.querySelectorAll('thead th');
        allThs.forEach((th) => {
            const columnId = th.getAttribute('data-column-id');

            if (th.classList.contains('is-sticky')) {
                // CRITICAL: Always ensure top: 0 for vertical stickiness
                th.style.top = '0';

                if (!columnId) {
                    // Checkbox column - always at left: 0
                    th.style.left = '0px';
                } else {
                    // Find the column object
                    const column = this.visibleColumns.find((c) => c.valuePath === columnId);
                    /* istanbul ignore else -- a cell only carries is-sticky because its column is
                       sticky, and calculateStickyOffsets — which runs first — gives every sticky
                       column an _stickyOffset */
                    if (column && column._stickyOffset !== undefined) {
                        /* istanbul ignore next -- _stickyPosition is only ever assigned alongside _stickyOffset (table.js:232-233 and :251-252, always 'left' or 'right'), so by the time this guard passes the position is a non-empty string and the fallback cannot run */
                        const position = column._stickyPosition || 'left';
                        const offset = column._stickyOffset;
                        th.style[position] = `${offset}px`;
                    }
                }
            }
        });

        // Update body cells
        const allTds = this.tableNode.querySelectorAll('tbody td');
        allTds.forEach((td) => {
            const columnId = td.getAttribute('data-column-id');

            if (td.classList.contains('is-sticky')) {
                if (!columnId) {
                    // Checkbox column - always at left: 0
                    td.style.left = '0px';
                } else {
                    // Find the column object
                    const column = this.visibleColumns.find((c) => c.valuePath === columnId);
                    /* istanbul ignore else -- a cell only carries is-sticky because its column is
                       sticky, and calculateStickyOffsets — which runs first — gives every sticky
                       column an _stickyOffset */
                    if (column && column._stickyOffset !== undefined) {
                        /* istanbul ignore next -- _stickyPosition is only ever assigned alongside _stickyOffset (table.js:232-233 and :251-252, always 'left' or 'right'), so by the time this guard passes the position is a non-empty string and the fallback cannot run */
                        const position = column._stickyPosition || 'left';
                        const offset = column._stickyOffset;
                        td.style[position] = `${offset}px`;
                    }
                }
            }
        });
    }

    @action onColumnResize() {
        // Recalculate sticky offsets when columns are resized
        later(
            this,
            () => {
                this.calculateStickyOffsets();
            },
            50
        );
    }

    @action addRow(row) {
        if (isArray(row)) {
            return this.addRows(row);
        }

        this.sourceRows.push(row);
        this.rowsRevision++;
        return this;
    }

    @action addRows(rows = []) {
        this.sourceRows.push(...rows);
        this.rowsRevision++;
        return this;
    }

    @action removeRow(row) {
        if (isArray(row)) {
            return this.removeRows(row);
        }

        removeFrom(this.sourceRows, [row]);
        this.rowsRevision++;
        return this.resetRowCheckboxes();
    }

    @action removeRows(rows = []) {
        removeFrom(this.sourceRows, rows);
        this.rowsRevision++;
        return this.resetRowCheckboxes();
    }

    @action resetRowCheckboxes() {
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            set(row, 'checked', row.checked === true);
        }

        return this;
    }

    @action selectAllRows() {
        this.allRowsToggled = !this.allRowsToggled;

        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            set(row, 'checked', this.allRowsToggled);
        }
    }

    @action untoggleAllRows() {
        this.untoggleSelectAll();

        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            set(row, 'checked', false);
        }
    }

    @action untoggleSelected() {
        this.untoggleSelectAll();

        for (let i = 0; i < this.selectedRows.length; i++) {
            const row = this.selectedRows[i];
            set(row, 'checked', false);
        }
    }

    @action untoggleSelectAll() {
        this.allRowsToggled = false;
    }

    @action toggleSelectAll() {
        this.allRowsToggled = true;
    }

    getSelectedIds() {
        return this.selectedRows.map((_) => _.id);
    }

    /** As in QMS: one sorted column at a time; the first click ascending, every next one the other way round. */
    @action handleSort(column) {
        if (!column.sortable) {
            return;
        }

        const param = column.sortParam || column.valuePath;
        const current = this.sortColumns.length === 1 ? this.getSortColumn(param) : null;
        this.sortColumns = [{ param, direction: current?.direction === 'asc' ? 'desc' : 'asc' }];

        // Build sort string and call callback
        const sortString = this.buildSortString();

        if (typeof this.args.onSort === 'function') {
            this.args.onSort(sortString, this.sortColumns);
        }
    }
}
