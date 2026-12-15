import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { htmlSafe } from '@ember/template';
import { scheduleOnce } from '@ember/runloop';
import { registerDestructor } from '@ember/destroyable';
import ActiveRow, { firstField } from '../utils/active-row';

/**
 * EntryGrid — a table of line items, as the ShipCode QMS one (wwwroot/js/app.js EntryGrid): rows read as text, a click
 * opens one row for editing, a click outside closes it; ⋮⋮ drags a row before another; a header sorts the rows
 * themselves (the order is saved); "+ เพิ่มแถว" adds a row at the end and opens it.
 *
 *   <EntryGrid @rows={{this.items}} @columns={{this.columns}} @onAdd={{this.add}} @onRemove={{this.remove}}
 *        @onReorder={{this.setItems}} as |row column active|>
 *       {{#if active}}<Input …/>{{else}}{{get row column.key}}{{/if}}
 *   </EntryGrid>
 *
 * @columns [{ key, label, width, align: 'right', sortable: false, sortValue(row) }]; @readOnly: text only;
 * @fixedRows: rows can be edited but not added, moved or removed; @fixedOrder: not moved or sorted;
 * @onClose(row) when the open row closes. <:foot> adds <tr>s under the rows (totals).
 */
export default class EntryGridComponent extends Component {
    active = new ActiveRow({ onClose: (index) => this.args.onClose?.(this.rows[index]) });
    @tracked sort = null; // { key, ascending }
    @tracked dragging = null;
    @tracked dropBefore = null;

    constructor() {
        super(...arguments);
        registerDestructor(this, () => this.active.release());
    }

    get rows() {
        return Array.from(this.args.rows ?? []);
    }

    get locked() {
        return Boolean(this.args.readOnly || this.args.fixedRows);
    }

    get canReorder() {
        return !this.locked && !this.args.fixedOrder;
    }

    get columns() {
        return (this.args.columns ?? []).map((column) => {
            const sorted = this.sort?.key === column.key ? (this.sort.ascending ? 'ascending' : 'descending') : null;
            return {
                ...column,
                sortable: column.sortable !== false && !this.args.readOnly && !this.args.fixedOrder && typeof this.args.onReorder === 'function',
                ariaSort: sorted ?? 'none',
                className: [column.align === 'right' ? 'num' : null, sorted ? `sort-${sorted === 'ascending' ? 'asc' : 'desc'}` : null].filter(Boolean).join(' '),
                style: column.width ? htmlSafe(`width: ${column.width}`) : undefined,
            };
        });
    }

    get colspan() {
        return this.columns.length + (this.locked ? 2 : 3);
    }

    @action register(element) {
        this.active.register(element);
    }

    /** The form around the grid hears a normal change event, so it knows there is something to save. */
    #changed() {
        this.active.element?.dispatchEvent(new Event('change', { bubbles: true }));
    }

    #focusActive() {
        firstField(this.active.element?.querySelector('tr.active'))?.focus();
    }

    @action open(index) {
        if (this.args.readOnly || this.active.key === index) return;
        this.active.open(index);
        scheduleOnce('afterRender', this, this.#focusActive);
    }

    @action add() {
        this.active.close();
        this.args.onAdd?.();
        this.active.open(this.rows.length - 1);
        scheduleOnce('afterRender', this, this.#focusActive);
        this.#changed();
    }

    @action remove(row, event) {
        event.stopPropagation();
        if (this.rows[this.active.key] === row) this.active.key = null;
        else this.active.close();
        this.args.onRemove?.(row);
        this.#changed();
    }

    @action sortBy(column) {
        if (!column.sortable) return;
        const ascending = this.sort?.key === column.key ? !this.sort.ascending : true;
        this.sort = { key: column.key, ascending };
        const value = (row) => String((typeof column.sortValue === 'function' ? column.sortValue(row) : row?.[column.key]) ?? '');
        this.active.close();
        this.args.onReorder?.(this.rows.sort((a, b) => value(a).localeCompare(value(b), 'th', { numeric: true }) * (ascending ? 1 : -1)));
        this.#changed();
    }

    @action onDragStart(index, event) {
        this.dragging = index;
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    }

    @action onDragEnd() {
        this.dragging = null;
        this.dropBefore = null;
    }

    @action onDragOver(index, event) {
        if (this.dragging === null) return;
        event.preventDefault();
        if (this.dropBefore !== index) this.dropBefore = index;
    }

    @action onDrop(index, event) {
        const from = this.dragging;
        if (from === null) return;
        event.preventDefault();
        this.onDragEnd();
        if (from === index) return;
        const rows = this.rows;
        const [moved] = rows.splice(from, 1);
        rows.splice(from < index ? index - 1 : index, 0, moved);
        this.active.close();
        this.args.onReorder?.(rows);
        this.#changed();
    }
}
