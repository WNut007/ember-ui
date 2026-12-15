/**
 * Text a field cannot read must never save the old value silently (ShipCode QMS qms-inputs.js): while a date box or a
 * number cell is marked wrong, a click on a save button goes to that box instead and says why.
 */
const BAD = '.sc-date-text.bad, .sc-sheet input.bad';
const SAVE = '[data-test-panel-footer-save], [data-test-settings-save], button[type="submit"], .btn-primary, .sc-btn--primary';
const OWN = '.air-datepicker, .date-picker-container, .sc-dti, .ember-basic-dropdown-content';
const SCOPE = 'form, .flb--modal, .next-content-overlay, .sc-settings-form';

let notify = null;

export function badField(scope = document) {
    return [...scope.querySelectorAll(BAD)].find((el) => el.getClientRects().length > 0) ?? null;
}

function guard(event) {
    const button = event.target.closest?.('button, a.btn') ?? (event.type === 'submit' ? event.target : null);
    if (!button || button.closest(OWN)) return;
    if (event.type !== 'submit' && !button.matches(SAVE) && !button.closest(SAVE)) return;
    const field = badField(button.closest(SCOPE) ?? document);
    if (!field) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    field.focus();
    field.select?.();
    notify?.(field.matches('.sc-date-text') ? 'date' : 'number');
}

/** Wired once, by the first field that needs it; `say(kind)` shows the message ('date' | 'number'). */
export default function installSaveGuard(say) {
    if (typeof document === 'undefined') return;
    if (!notify) {
        document.addEventListener('click', guard, true);
        document.addEventListener('submit', guard, true);
    }
    notify = say;
}
