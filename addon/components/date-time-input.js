import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { parse, parseISO, format, isValid } from 'date-fns';

/** "24/11/2026 06:46", "24/11/2026", "1/2/2026 6:05", also with - or . between the date parts. */
const TYPED = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[\sT,]+(\d{1,2})[:.](\d{2}))?\s*$/;

export function parseTyped(text) {
    const match = TYPED.exec(text ?? '');
    if (!match) return null;
    const [, d, m, y, hh = '0', mm = '0'] = match;
    const date = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm));
    if (date.getDate() !== Number(d) || date.getMonth() !== Number(m) - 1 || Number(hh) > 23 || Number(mm) > 59) return null;
    return { date, hasTime: match[4] !== undefined };
}

const pad = (n) => String(n).padStart(2, '0');

export default class DateTimeInputComponent extends Component {
    @service intl;
    @tracked editing = false;
    @tracked timeFormat = 'HH:mm';
    @tracked dateFormat = 'yyyy-MM-dd';
    @tracked dateTimeFormat = 'yyyy-MM-dd HH:mm';
    @tracked date;
    @tracked time;

    constructor() {
        super(...arguments);

        this.syncValue(this.args.value);
    }

    syncValue(value) {
        const parsedValue = this.parseValue(value);

        this.date = parsedValue ? format(parsedValue, this.dateFormat) : null;
        this.time = parsedValue ? format(parsedValue, this.timeFormat) : null;
    }

    /** The value as one Date, from the date/time parts the inputs hold. */
    get current() {
        if (!this.date) return null;
        const value = parse(`${this.date} ${this.time || '00:00'}`, this.dateTimeFormat, new Date());
        return isValid(value) ? value : null;
    }

    get locale() {
        const primary = String(this.intl?.primaryLocale ?? 'en-us').toLowerCase();
        return primary.startsWith('th') ? 'th-TH-u-ca-gregory-nu-latn' : 'en-GB';
    }

    /** Shown: "24 พ.ย. 2026 06:46" (en: "24 Nov 2026 06:46"); while editing: "24/11/2026 06:46". */
    get displayValue() {
        const value = this.current;
        if (!value) return '';
        if (this.editing) return `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()}${this.time ? ` ${this.time}` : ''}`;
        try {
            const day = new Intl.DateTimeFormat(this.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(value);
            return this.time ? `${day} ${this.time}` : day;
        } catch {
            return `${this.date} ${this.time ?? ''}`.trim();
        }
    }

    @action setNode(name, element) {
        this[name] = element;
    }

    @action startEdit() {
        this.editing = true;
    }

    @action endEdit() {
        this.editing = false;
    }

    /** Typed text: dd/mm/yyyy [HH:mm]. Invalid text is put back to the last good value. */
    @action commitText({ target }) {
        const text = (target.value ?? '').trim();
        if (!text) return;
        const typed = parseTyped(text);
        if (!typed) {
            target.value = this.displayValue;
            return;
        }
        this.date = format(typed.date, this.dateFormat);
        if (typed.hasTime || !this.time) this.time = format(typed.date, this.timeFormat);
        this.emit();
    }

    @action openPicker() {
        const input = this.dateInput;
        if (!input) return;
        try {
            input.showPicker();
        } catch {
            input.focus();
        }
    }

    emit() {
        const { onUpdate, onChange } = this.args;
        const value = this.current;
        if (!value) return;
        const dateTime = format(value, this.dateTimeFormat);
        if (typeof onUpdate === 'function') onUpdate(value, dateTime);
        if (typeof onChange === 'function') onChange(value, dateTime);
    }

    parseValue(value) {
        if (value instanceof Date && isValid(value)) {
            return value;
        }

        if (typeof value === 'string') {
            const dateTimeValue = parse(value, this.dateTimeFormat, new Date());

            if (isValid(dateTimeValue)) {
                return dateTimeValue;
            }

            const isoLocalValue = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);

            if (isoLocalValue) {
                const localDateTimeValue = parse(`${isoLocalValue[1]} ${isoLocalValue[2]}`, this.dateTimeFormat, new Date());

                if (isValid(localDateTimeValue)) {
                    return localDateTimeValue;
                }
            }

            const isoValue = parseISO(value);

            if (isValid(isoValue)) {
                return isoValue;
            }
        }

        return null;
    }

    /**
     * Update component value.
     *
     * @param {*} prop
     * @param {*} { target }
     * @memberof DateTimeInputComponent
     */
    @action update(prop, { target }) {
        const { onUpdate, onChange } = this.args;
        let { dateTimeFormat, date, time } = this;
        let { value } = target;
        let dateTimeInstance;

        this[prop] = value;

        if (prop === 'time') {
            time = value;
            dateTimeInstance = date ? parse(`${date} ${time}`, dateTimeFormat, new Date()) : parse(`${time}`, this.timeFormat, new Date());
        }

        if (prop === 'date') {
            date = value;
            dateTimeInstance = time ? parse(`${date} ${time}`, dateTimeFormat, new Date()) : parse(`${date}`, this.dateFormat, new Date());
        }

        if (!dateTimeInstance || !isValid(dateTimeInstance)) {
            return;
        }

        const dateTime = format(dateTimeInstance, dateTimeFormat);

        if (typeof onUpdate === 'function') {
            onUpdate(dateTimeInstance, dateTime);
        }

        if (typeof onChange === 'function') {
            onChange(dateTimeInstance, dateTime);
        }
    }
}
