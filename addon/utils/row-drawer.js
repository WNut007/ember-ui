/**
 * List ↔ drawer behaviour for the shared table (9b, docs/cc-9b-layout-c.md "List ↔ drawer behaviour").
 *  - a click anywhere on a row opens that record's drawer through the row's primary action (the first column with
 *    an `action`, normally the name/ID anchor), unless the click was on a checkbox, link, button, input, ⋮ menu or
 *    anything marked [data-no-row-click];
 *  - a drawer already open for another row of the same list is swapped: an open edit form is closed through its own
 *    Cancel first, so its unsaved-changes guard still asks (and a "keep editing" answer stops the swap);
 *  - the row whose drawer is open gets the selected style; ↑/↓ move the drawer to the previous/next row.
 */
export const ROW_CLICK_IGNORE = [
    'a[href]',
    'button',
    'input',
    'select',
    'textarea',
    'label',
    '[role="button"]',
    '[role="menuitem"]',
    '[role="checkbox"]',
    '[contenteditable="true"]',
    '.ember-basic-dropdown-trigger',
    '.ember-basic-dropdown-content',
    '.sc-row-actions-cell',
    '.table-checkbox',
    '.sc-checkbox',
    '[data-no-row-click]',
].join(', ');

const OPEN_PANEL_SELECTOR = '.next-content-overlay.is-open:not(.minimized)';
const PANEL_CLOSE_SELECTOR = '[data-test-header-close], .next-content-overlay-panel-cancel-button';
const PANEL_SAVE_SELECTOR = '[data-test-panel-footer-save]';

/** The key that identifies a record in URLs and overlays. */
export function rowKey(row) {
    if (!row || typeof row !== 'object') return null;
    const get = (key) => (typeof row.get === 'function' ? row.get(key) : row[key]);
    return get('public_id') ?? get('id') ?? get('uuid') ?? null;
}

/** True when a click on `target` (inside a row) should open the row's drawer. */
export function shouldOpenFromClick(event) {
    const target = event?.target;
    if (!target || typeof target.closest !== 'function') return false;
    if (event.defaultPrevented) return false;
    if (event.button !== undefined && event.button !== 0) return false;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
    if (target.closest(ROW_CLICK_IGNORE)) return false;
    const selection = target.ownerDocument?.defaultView?.getSelection?.();
    if (selection && !selection.isCollapsed && String(selection).trim()) return false;
    return true;
}

/**
 * The action that opens a row: the first visible column with an `action` (anchor cells) or `onLinkClick` (link-to
 * cells, e.g. the order ID) function — not the ⋮ actions column.
 */
export function primaryRowAction(columns = []) {
    const column = primaryColumn(columns);
    return column?.action ?? column?.onLinkClick ?? null;
}

/** The column primaryRowAction takes its action from: its cell is the record's link. */
export function primaryColumn(columns = []) {
    for (const column of columns ?? []) {
        if (!column || column.hidden || Array.isArray(column.actions)) continue;
        if (typeof column.action === 'function' || typeof column.onLinkClick === 'function') return column;
    }
    return null;
}

/**
 * The address of a row's record on the list page that is open ("….places.index" -> "….places.index.details"), so the
 * record can be opened in a new tab. Null where the list has no such page.
 */
export function rowHref(router, row) {
    const key = rowKey(row);
    const list = /^(.*?\.index)(\.|$)/.exec(router?.currentRouteName ?? '')?.[1];
    if (!key || !list || typeof router.urlFor !== 'function') return null;
    try {
        return router.urlFor(`${list}.details`, String(key));
    } catch {
        return null;
    }
}

/** A click the browser should handle itself: open the link in a new tab or window, or download it. */
export function isNewTabClick(event) {
    return Boolean(event && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0));
}

/** Keys of the records whose drawer is open: context-panel overlays + the record id in the current URL. */
export function openRowKeys({ overlays = [], url = '' } = {}, rows = []) {
    const keys = new Set();
    for (const overlay of overlays ?? []) {
        const key = rowKey(overlay?.resource ?? overlay?.model);
        if (key) keys.add(String(key));
    }
    if (url) {
        const path = String(url).split(/[?#]/)[0];
        const segments = new Set(path.split('/').filter(Boolean));
        for (const row of rows ?? []) {
            const key = rowKey(row);
            if (key && segments.has(String(key))) keys.add(String(key));
        }
    }
    return keys;
}

const visible = (el) => {
    if (!el?.isConnected) return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
};

/**
 * Closes an open edit form (a panel with a footer save button) through its own Cancel, so the unsaved-changes guard
 * runs. Resolves true once it is gone (or there was none), false when it stayed open (the user kept editing).
 */
export async function closeOpenEditForm(doc = document, { timeout = 15000, step = 100 } = {}) {
    const panels = [...doc.querySelectorAll(OPEN_PANEL_SELECTOR)].filter((panel) => [...panel.querySelectorAll(PANEL_SAVE_SELECTOR)].some(visible));
    const panel = panels[panels.length - 1];
    if (!panel) return true;
    const close = [...panel.querySelectorAll(PANEL_CLOSE_SELECTOR)].filter(visible).pop();
    if (!close) return true;
    close.click();
    const view = doc.defaultView;
    const started = Date.now();
    while (Date.now() - started < timeout) {
        await new Promise((resolve) => view.setTimeout(resolve, step));
        if (!panel.isConnected || !panel.matches(OPEN_PANEL_SELECTOR)) return true;
        // the guard dialog is up: wait for the answer; without a dialog after a moment, the panel refused to close
        if (!doc.querySelector('.flb--modal.show') && Date.now() - started > 1500) return false;
    }
    return false;
}

/** The row next to `current` in `rows` (delta -1 / +1), or null at the ends. */
export function neighbourRow(rows = [], current, delta) {
    const list = Array.from(rows ?? []);
    const key = rowKey(current);
    const at = list.findIndex((row) => row === current || (key !== null && String(rowKey(row)) === String(key)));
    if (at < 0) return null;
    return list[at + delta] ?? null;
}
