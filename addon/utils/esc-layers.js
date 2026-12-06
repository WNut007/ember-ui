/**
 * Esc closes the topmost layer, everywhere (9a-2 review 4). One document-level handler, priority top → bottom:
 *   1. popovers: dropdowns / ⋯ menus / filter popovers (ember-basic-dropdown), the nav "เพิ่มเติม" menu
 *   2. modals (modals-manager stack first, then inline <Modal>s)
 *   3. side panels / drawers (their close button, so the unsaved-changes guard runs)
 * Only the first layer found is closed. Focus goes back to the element that opened it.
 * Components that own their Esc (live map search, resource context panel) keep it while focus is inside them.
 */
export const POPOVER_SELECTOR = '.ember-basic-dropdown-content, .snm-dropdown';
export const MODAL_SELECTOR = '.flb--modal.show';
export const PANEL_SELECTOR = '.next-content-overlay.is-open:not(.minimized)';
const PANEL_CLOSE_SELECTOR = '[data-test-header-close], .next-content-overlay-panel-cancel-button';
const OWN_ESC_SELECTOR = '.sc-lm-search, .resource-context-panel, [data-own-escape]';
const OPENER_SELECTOR = 'button, a, [role="button"], input, select, textarea, [tabindex]';
/** The primary save of a form layer: panel footer save, else a modal footer's primary button. */
const SAVE_SELECTOR = '[data-test-panel-footer-save], .flb--modal-footer .btn-primary, .flb--modal-footer .btn-magic';
const ENTER_INPUT_TYPES = ['text', 'number', 'email', 'tel', 'url', 'password', 'search', ''];
/** Menu items reachable with ↑/↓ in an open dropdown menu (9b menus: ↑/↓, Home/End, Enter, Esc). */
export const MENU_ITEM_SELECTOR = '.next-dd-menu .next-dd-item, [role="menu"] [role="menuitem"]';
const MENU_ITEM_SKIP = '.disabled, [disabled], [aria-disabled="true"]';
const NO_ENTER_SELECTOR = '.ember-basic-dropdown-content, .ember-power-select-search, .sc-lm-search, [data-no-enter-submit]';

const visible = (el) => {
    if (!el?.isConnected) return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};

const last = (list) => list[list.length - 1] ?? null;

export function topLayer(doc = document) {
    const popover = last([...doc.querySelectorAll(POPOVER_SELECTOR)].filter(visible));
    if (popover) return { kind: 'popover', el: popover };
    const modal = last([...doc.querySelectorAll(MODAL_SELECTOR)]);
    if (modal) return { kind: 'modal', el: modal };
    const panel = last([...doc.querySelectorAll(PANEL_SELECTOR)].filter((el) => el.querySelector(PANEL_CLOSE_SELECTOR)));
    if (panel) return { kind: 'panel', el: panel };
    return null;
}

/** An "outside" click on a throwaway node: every popover closes the way it does for a click elsewhere. */
function outsideClick(doc) {
    const node = doc.createElement('div');
    node.setAttribute('aria-hidden', 'true');
    node.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;';
    doc.body.appendChild(node);
    for (const type of ['mousedown', 'mouseup', 'click']) node.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: doc.defaultView }));
    node.remove();
}

export default class EscLayers {
    openers = new WeakMap();
    known = new WeakSet();
    candidate = null;

    constructor({ document: doc = document, modalsManager = null } = {}) {
        this.doc = doc;
        this.modalsManager = modalsManager;
        this.onPointer = this.onPointer.bind(this);
        this.onKeyDown = this.onKeyDown.bind(this);
        this.onSubmitKeys = this.onSubmitKeys.bind(this);
    }

    /** The topmost layer that is a form (has a save button), with that button. */
    formLayer() {
        const layer = topLayer(this.doc);
        if (!layer || layer.kind === 'popover') return null;
        const save = last([...layer.el.querySelectorAll(SAVE_SELECTOR)].filter(visible));
        return save ? { ...layer, save } : null;
    }

    /** Save only when the form can be saved: the button is enabled and the native form (if any) is valid. */
    submit(form, input = null) {
        const { save } = form;
        if (save.disabled || save.getAttribute('aria-disabled') === 'true' || save.classList.contains('disabled')) return false;
        const nativeForm = input?.form ?? form.el.querySelector('form');
        if (nativeForm && typeof nativeForm.checkValidity === 'function' && !nativeForm.checkValidity()) {
            nativeForm.reportValidity?.();
            return false;
        }
        save.click();
        return true;
    }

    /**
     * Ctrl+S / ⌘S saves the open form (and never opens the browser's save dialog while a form is open); Enter in a
     * single-line input submits a valid form. Bubble phase: components that use Enter themselves go first.
     */
    onSubmitKeys(event) {
        if (event.defaultPrevented || event.isComposing) return;
        const isSave = (event.ctrlKey || event.metaKey) && !event.altKey && String(event.key).toLowerCase() === 's';
        const isEnter = event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
        if (!isSave && !isEnter) return;
        const form = this.formLayer();
        if (!form) return;
        if (isSave) {
            event.preventDefault();
            this.submit(form);
            return;
        }
        const input = event.target;
        if (!(input instanceof this.doc.defaultView.HTMLInputElement)) return;
        if (!ENTER_INPUT_TYPES.includes(String(input.getAttribute('type') ?? '').toLowerCase())) return;
        if (!form.el.contains(input) || input.closest(NO_ENTER_SELECTOR)) return;
        if (this.submit(form, input)) event.preventDefault();
    }

    install() {
        this.doc.addEventListener('pointerdown', this.onPointer, true);
        this.doc.addEventListener('keydown', this.onKeyDown, true);
        this.doc.addEventListener('keydown', this.onSubmitKeys);
        return this;
    }

    uninstall() {
        this.doc.removeEventListener('pointerdown', this.onPointer, true);
        this.doc.removeEventListener('keydown', this.onKeyDown, true);
        this.doc.removeEventListener('keydown', this.onSubmitKeys);
    }

    /** Layers that appeared since the last interaction were opened by the last interactive element touched. */
    adopt() {
        for (const el of this.doc.querySelectorAll(`${POPOVER_SELECTOR}, ${MODAL_SELECTOR}, ${PANEL_SELECTOR}`)) {
            if (this.known.has(el)) continue;
            this.known.add(el);
            if (this.candidate?.isConnected && !el.contains(this.candidate)) this.openers.set(el, this.candidate);
        }
    }

    remember(target) {
        this.adopt();
        const opener = target?.closest?.(OPENER_SELECTOR);
        if (opener) this.candidate = opener;
    }

    onPointer(event) {
        this.remember(event.target);
    }

    /** The visible, enabled items of the topmost open menu popover (empty when no menu is open). */
    menuItems() {
        const layer = topLayer(this.doc);
        if (!layer || layer.kind !== 'popover') return [];
        return [...layer.el.querySelectorAll(MENU_ITEM_SELECTOR)].filter((el) => !el.matches(MENU_ITEM_SKIP) && visible(el));
    }

    /** ↑/↓/Home/End move the focus through an open menu; Enter/Space activate an item that is not a native control. */
    onMenuKeys(event) {
        const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
        const active = this.doc.activeElement;
        if ((event.key === 'Enter' || event.key === ' ') && active?.matches?.(MENU_ITEM_SELECTOR) && !active.matches('a[href], button, input, select, textarea')) {
            event.preventDefault();
            active.click();
            return true;
        }
        if (!keys.includes(event.key)) return false;
        // inputs inside a menu (search fields, power-selects) keep their own arrow keys
        if (active?.closest?.('input, textarea, select, .ember-power-select-trigger, .ember-power-select-dropdown')) return false;
        const items = this.menuItems();
        if (!items.length) return false;
        const at = items.indexOf(active?.closest?.(MENU_ITEM_SELECTOR));
        let next;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = items.length - 1;
        else if (event.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % items.length;
        else next = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length;
        const item = items[next];
        if (!item.matches('a[href], button, input, select, textarea, [tabindex]')) item.setAttribute('tabindex', '-1');
        item.focus({ preventScroll: false });
        event.preventDefault();
        return true;
    }

    onKeyDown(event) {
        if (event.key !== 'Escape' && event.key !== 'Esc') {
            if (!event.defaultPrevented && !event.isComposing && this.onMenuKeys(event)) return;
            if (event.key === 'Enter' || event.key === ' ') this.remember(event.target);
            return;
        }
        if (event.defaultPrevented || event.isComposing) return;
        const active = this.doc.activeElement;
        const layer = topLayer(this.doc);
        if (!layer) return;
        // a component with its own Esc (map search) keeps it while focused, unless a layer sits above it
        if (active?.closest?.(OWN_ESC_SELECTOR) && !layer.el.contains(active) && layer.kind !== 'popover') return;
        this.adopt();
        const opener = this.openers.get(layer.el);
        if (!this.close(layer)) return;
        event.preventDefault();
        event.stopPropagation();
        this.restoreFocus(opener, layer);
    }

    close({ kind, el }) {
        if (kind === 'popover') {
            outsideClick(this.doc);
            return true;
        }
        if (kind === 'modal') {
            const manager = typeof this.modalsManager === 'function' ? this.modalsManager() : this.modalsManager;
            const top = manager?.getTopModal?.();
            // a form modal with unsaved input: go through its close button so the "discard changes?" guard runs
            const guarded = el.matches?.('.is-unsaved') || el.querySelector?.('.is-unsaved');
            const guardedClose = guarded ? el.querySelector('.flb--modal-header .close, [data-test-modal-close]') : null;
            if (guardedClose) {
                guardedClose.click();
                return true;
            }
            if (top) {
                if (top.options?.keyboard === false) return false;
                manager.done(top.id);
                return true;
            }
            const close = el.querySelector('.flb--modal-header .close, [data-test-modal-close]');
            if (close) {
                close.click();
                return true;
            }
            return false;
        }
        const close = last([...el.querySelectorAll(PANEL_CLOSE_SELECTOR)]);
        if (!close) return false;
        close.click();
        return true;
    }

    /** Back to the opener once the layer is gone (a guarded panel that stays open keeps the focus where it is). */
    restoreFocus(opener, layer) {
        if (!opener) return;
        const view = this.doc.defaultView;
        let tries = 0;
        const attempt = () => {
            tries++;
            const closed = !layer.el.isConnected || !layer.el.matches(layer.kind === 'panel' ? PANEL_SELECTOR : layer.kind === 'modal' ? MODAL_SELECTOR : '*') || !visible(layer.el);
            if (closed) {
                if (opener.isConnected) opener.focus?.({ preventScroll: true });
                return;
            }
            if (tries < 20) view.setTimeout(attempt, 50);
        };
        view.setTimeout(attempt, 0);
    }
}
