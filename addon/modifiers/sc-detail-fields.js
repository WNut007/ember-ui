import Modifier from 'ember-modifier';
import { inject as service } from '@ember/service';
import { registerDestructor } from '@ember/destroyable';

/**
 * Drawer detail fields (phase 3 part 9a.4): inside the element, every old-style `.field-info-container`
 * (`.field-name` + `.field-value`) whose value is empty ("", "-", "—", "N/A", no image/input) gets `.sc-field-empty`
 * (hidden by CSS), and each group of fields gets `data-sc-missing="ยังไม่ระบุ: <labels>"`, shown by CSS as one muted
 * line at the end of the group. Only classes and data attributes change — no nodes are added to Glimmer's DOM — and
 * the pass re-runs (once per frame) when the content changes, so async values that arrive later show up.
 */
const EMPTY = new Set(['', '-', '—', 'n/a']);

export function markEmptyFields(root, format = (labels) => labels.join(', ')) {
    const groups = new Map();
    for (const field of root.querySelectorAll('.field-info-container')) {
        const value = field.querySelector(':scope > .field-value');
        const name = field.querySelector(':scope > .field-name');
        if (!value || !name) continue;
        const text = (value.textContent || '').trim().toLowerCase();
        const empty = EMPTY.has(text) && !value.querySelector('img, input, select, textarea, canvas, svg');
        field.classList.toggle('sc-field-empty', empty);
        const group = field.parentElement;
        if (!groups.has(group)) groups.set(group, []);
        if (empty) groups.get(group).push((name.textContent || '').trim());
    }
    for (const [group, labels] of groups) {
        const named = labels.filter(Boolean);
        if (named.length) group.setAttribute('data-sc-missing', format(named));
        else group.removeAttribute('data-sc-missing');
    }
    return groups.size;
}

export default class ScDetailFieldsModifier extends Modifier {
    @service intl;
    observer = null;
    frame = null;

    modify(element) {
        this.element = element;
        if (this.observer) return this.schedule();
        this.observer = new MutationObserver(() => this.schedule());
        this.observer.observe(element, { childList: true, subtree: true, characterData: true });
        this.schedule();
        registerDestructor(this, () => {
            this.observer?.disconnect();
            if (this.frame) cancelAnimationFrame(this.frame);
        });
    }

    schedule() {
        if (this.frame) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = null;
            if (!this.element?.isConnected) return;
            markEmptyFields(this.element, (labels) => {
                const fields = labels.join(', ');
                const key = 'ember-ui.components.detail-list.not-specified';
                return this.intl?.exists?.(key) ? this.intl.t(key, { fields }) : `Not specified: ${fields}`;
            });
        });
    }
}
