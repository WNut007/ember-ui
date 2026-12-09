import Component from '@glimmer/component';
import { action } from '@ember/object';

/** See unit-amount-input.hbs. Empty input = null (no limit), never 0. */
export default class UnitAmountInputComponent extends Component {
    get factor() {
        const factor = Number(this.args.factor);
        return factor > 0 ? factor : 1;
    }

    get shown() {
        const base = this.args.value;
        if (base === null || base === undefined || base === '') return '';
        const number = Number(base);
        if (!Number.isFinite(number)) return '';
        const decimals = this.args.decimals ?? 2;
        return String(Number((number / this.factor).toFixed(decimals)));
    }

    @action onInput(event) {
        const text = String(event.target.value ?? '').trim();
        if (text === '') return this.args.onChange?.(null);
        const number = Number(text);
        if (!Number.isFinite(number) || number < 0) return;
        this.args.onChange?.(Math.round(number * this.factor));
    }
}
