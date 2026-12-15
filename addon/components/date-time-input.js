import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { parse, parseISO, format, isValid } from 'date-fns';
import parseTypedDate from '../utils/typed-date';
import installSaveGuard from '../utils/save-guard';
import sayBadField from '../utils/say-bad-field';

/** A time at the end of the text, after the date: " 06:46", ", 6.05". */
const TIME = /[\sT,]+(\d{1,2})[:.](\d{2})\s*$/;

/** "24/11/2026 06:46", "24/11/2569", "1-2-26 6:05": a date as utils/typed-date reads it, with an optional time. */
export function parseTyped(text, options) {
    const time = /[/.-].*[/.-]/.test(text ?? '') || /[:]/.test(text ?? '') ? TIME.exec(text) : null;
    const date = parseTypedDate(time ? text.slice(0, time.index) : text, options);
    if (!date) return null;
    if (!time) return { date, hasTime: false };
    const [hours, minutes] = [Number(time[1]), Number(time[2])];
    if (hours > 23 || minutes > 59) return null;
    date.setHours(hours, minutes);
    return { date, hasTime: true };
}

const pad = (n) => String(n).padStart(2, '0');

export default class DateTimeInputComponent extends Component {
    @service intl;
    @tracked editing = false;
    @tracked bad = false;
    @tracked timeFormat = 'HH:mm';
    @tracked dateFormat = 'yyyy-MM-dd';
    @tracked dateTimeFormat = 'yyyy-MM-dd HH:mm';
    @tracked date;
    @tracked time;

    constructor() {
        super(...arguments);

        this.syncValue(this.args.value);
        installSaveGuard(sayBadField(this));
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
        // wrong text stays to be fixed; the readable text comes back with a good date
        if (!this.bad) this.editing = false;
    }

    /** Typed text: dd/mm/yyyy [HH:mm]. Text that is no date stays, with a red border, and blocks saving (as QMS). */
    @action commitText({ target }) {
        const text = (target.value ?? '').trim();
        this.bad = false;
        if (!text || text === this.displayValue) return;
        const typed = parseTyped(text, { thai: this.locale.startsWith('th') });
        if (!typed) {
            this.bad = true;
            return;
        }
        this.date = format(typed.date, this.dateFormat);
        if (typed.hasTime || !this.time) this.time = format(typed.date, this.timeFormat);
        this.emit();
    }

    /** Enter checks the typed date (a wrong one keeps Enter from saving); Alt+↓ opens the calendar. */
    @action onKeydown(event) {
        if (event.key === 'Enter') {
            this.commitText(event);
            if (this.bad) event.preventDefault();
        } else if (event.key === 'ArrowDown' && event.altKey) {
            event.preventDefault();
            this.openPicker();
        }
    }

    /** A day chosen in the calendar: the focus goes back to the text. */
    @action onPicked(event) {
        this.bad = false;
        this.update('date', event);
        this.textInput?.focus();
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
