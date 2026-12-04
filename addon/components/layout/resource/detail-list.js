import Component from '@glimmer/component';
import { inject as service } from '@ember/service';

/** A value counts as empty when blank, "-", "—", "N/A" or an empty array. */
export function isEmptyField(value) {
    if (value === undefined || value === null || value === false) return true;
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'string') {
        const text = value.trim();
        return text === '' || text === '-' || text === '—' || text.toLowerCase() === 'n/a';
    }
    return false;
}

export default class LayoutResourceDetailListComponent extends Component {
    @service intl;

    /** "ยังไม่ระบุ: VIN, สี" — the English text only where the host has no translation (engine test apps). */
    get missingLine() {
        const key = 'ember-ui.components.detail-list.not-specified';
        const fields = this.missingText;
        return this.intl?.exists?.(key) ? this.intl.t(key, { fields }) : `Not specified: ${fields}`;
    }

    get fields() {
        return (this.args.fields ?? []).filter(Boolean);
    }

    get filled() {
        return this.fields.filter((field) => !isEmptyField(field.value));
    }

    get missing() {
        return this.fields.filter((field) => isEmptyField(field.value));
    }

    get missingText() {
        return this.missing.map((field) => field.label).join(', ');
    }
}
