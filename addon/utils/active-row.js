import { tracked } from '@glimmer/tracking';

/** Lists and dialogs a row's controls open elsewhere in the page: a click there is still a click in the row. */
const FLOATING = '.ember-basic-dropdown-content, .ember-power-select-dropdown, .air-datepicker, .ig-float, .flb--modal, .flb--modal-backdrop';
const FOCUSABLE =
    'input:not([type="hidden"]):not([type="checkbox"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), .ember-power-select-trigger:not([aria-disabled="true"])';

/** The first field a person can type in or choose from, inside `root`. */
export function firstField(root) {
    return [...(root?.querySelectorAll?.(FOCUSABLE) ?? [])].find((el) => el.getClientRects().length > 0 && !el.readOnly) ?? null;
}

/**
 * One open row in a grid of line items, as the ShipCode QMS EntryGrid: only the active row shows its controls, a click
 * outside the grid closes it. `key` is whatever the grid names its rows with (an index, a record key); null = none.
 */
export default class ActiveRow {
    @tracked key = null;
    element = null;

    constructor({ onClose } = {}) {
        this.onClose = onClose;
        this.onDocumentClick = this.onDocumentClick.bind(this);
    }

    register(element) {
        this.element = element;
        // capture: the open row is closed before the click does its own work (a save button)
        document.addEventListener('click', this.onDocumentClick, true);
    }

    release() {
        document.removeEventListener('click', this.onDocumentClick, true);
        this.element = null;
    }

    open = (key) => {
        if (key !== this.key) this.close();
        this.key = key;
    };

    close() {
        if (this.key === null) return;
        const { key } = this;
        this.key = null;
        this.onClose?.(key);
    }

    onDocumentClick(event) {
        const { target } = event;
        if (this.key === null || !(target instanceof Element)) return;
        if (this.element?.contains(target) || target.closest(FLOATING)) return;
        this.close();
    }
}
