import Component from '@glimmer/component';
import { action } from '@ember/object';
import { htmlSafe } from '@ember/template';

/**
 * A number with a unit addon ("นาที", "กม.", "฿"). @factor converts the stored value to the shown one: stored
 * seconds shown as minutes = @factor 60 (shown = stored / 60); the stored unit never changes (no DB change).
 */
export default class LayoutSettingsUnitInputComponent extends Component {
    get factor() {
        const factor = Number(this.args.factor ?? 1);
        return Number.isFinite(factor) && factor > 0 ? factor : 1;
    }

    get shown() {
        const value = this.args.value;
        if (value === null || value === undefined || value === '') return '';
        const number = Number(value) / this.factor;
        return Number.isFinite(number) ? String(Math.round(number * 100) / 100) : '';
    }

    get width() {
        const length = Math.max(String(this.shown).length, String(this.args.placeholder ?? '').length, 2);
        return htmlSafe(`width: ${Math.min(length + 4, 14)}ch`);
    }

    @action onInput(event) {
        const raw = event?.target?.value;
        if (typeof this.args.onChange !== 'function') return;
        if (raw === '' || raw === null || raw === undefined) return this.args.onChange(null);
        const number = Number(raw);
        if (!Number.isFinite(number)) return;
        this.args.onChange(Math.round(number * this.factor * 1000) / 1000);
    }
}
