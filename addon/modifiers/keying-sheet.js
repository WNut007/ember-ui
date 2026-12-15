import Modifier from 'ember-modifier';
import { registerDestructor } from '@ember/destroyable';
import installSaveGuard from '../utils/save-guard';
import sayBadField from '../utils/say-bad-field';

const CELL = 'tbody input:not([type="hidden"]):not([type="checkbox"])';
const NUMERIC = 'input[type="tel"], input[type="number"], input[inputmode="numeric"], input[inputmode="decimal"]';
const SAVE = '[data-test-panel-footer-save], [data-test-settings-save], .flb--modal-footer .btn-primary';

const columnOf = (input) => input.closest('td')?.cellIndex ?? -1;

/** The text of a number cell: empty or a number, commas and a currency sign allowed. */
export function isNumberText(text) {
    const value = String(text ?? '').replace(/[,\s฿$€£]/g, '');
    return value === '' || Number.isFinite(Number(value));
}

/**
 * {{keying-sheet}} on a <table> with one input per cell, typed down a column (ShipCode QMS bulk sheets: Objectives
 * Results, Environment Monitoring). Enter goes to the same column of the next row, Shift+Enter back up, and from the
 * last row to the save button; a focused cell selects its text and lights its row; a number cell with other text gets
 * a red border (.bad) and utils/save-guard stops the save.
 */
export default class KeyingSheetModifier extends Modifier {
    element = null;

    constructor(owner, args) {
        super(owner, args);
        registerDestructor(this, () => this.unwire());
        installSaveGuard(sayBadField(this));
    }

    modify(element) {
        if (this.element === element) return;
        this.unwire();
        this.element = element;
        element.classList.add('sc-sheet');
        element.dataset.noEnterSubmit = '';
        element.addEventListener('keydown', this.onKeydown);
        element.addEventListener('focusin', this.onFocusIn);
        element.addEventListener('focusout', this.onFocusOut);
        element.addEventListener('input', this.onInput);
    }

    unwire() {
        const { element } = this;
        if (!element) return;
        element.removeEventListener('keydown', this.onKeydown);
        element.removeEventListener('focusin', this.onFocusIn);
        element.removeEventListener('focusout', this.onFocusOut);
        element.removeEventListener('input', this.onInput);
        this.element = null;
    }

    onKeydown = (event) => {
        const input = event.target;
        if (event.key !== 'Enter' || event.isComposing || !input.matches?.(CELL)) return;
        event.preventDefault();
        const column = columnOf(input);
        const cells = [...this.element.querySelectorAll(CELL)].filter((cell) => columnOf(cell) === column && !cell.disabled);
        const next = cells[cells.indexOf(input) + (event.shiftKey ? -1 : 1)];
        if (next) next.focus();
        else if (!event.shiftKey) (this.element.closest('.next-content-overlay, .flb--modal, .sc-settings-form') ?? document).querySelector(SAVE)?.focus();
    };

    onFocusIn = (event) => {
        if (!event.target.matches?.(CELL)) return;
        event.target.closest('tr')?.classList.add('focus');
        // after the field's own focus handler (the money field rewrites its text there)
        setTimeout(() => document.activeElement === event.target && event.target.select?.(), 0);
    };

    onFocusOut = (event) => {
        const row = event.target.closest?.('tr');
        if (row && !row.contains(event.relatedTarget)) row.classList.remove('focus');
    };

    onInput = (event) => {
        if (event.target.matches?.(NUMERIC)) event.target.classList.toggle('bad', !isNumberText(event.target.value) || Boolean(event.target.validity?.badInput));
    };
}
