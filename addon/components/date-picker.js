import Component from '@glimmer/component';
import AirDatepicker from 'air-datepicker';
import localeEn from 'air-datepicker/locale/en';
import localeTh from 'air-datepicker/locale/th';
import { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { getOwner } from '@ember/application';
import { isArray } from '@ember/array';
import { parse, format, isValid } from 'date-fns';
import parseTypedDate from '../utils/typed-date';
import installSaveGuard from '../utils/save-guard';
import sayBadField from '../utils/say-bad-field';

// Calendar texts per app language (air-datepicker keeps Gregorian/C.E. years). The field's own
// dateFormat still comes from the component, not from the locale.
const VALUE_FORMAT = 'yyyy-MM-dd';
const READABLE_FORMAT = 'd MMM yyyy'; // air-datepicker tokens
const LOCALES = { th: localeTh, en: localeEn };
const GAP = 4;
const EDGE = 8;

/**
 * air-datepicker `position` function: below the field, or above it when there is no room below (and more above);
 * kept inside the viewport horizontally. Fixed positioning, so page and modal scroll offsets do not matter.
 */
export function placeNextToField({ $datepicker, $target, $pointer }) {
    const field = $target.getBoundingClientRect();
    const width = $datepicker.offsetWidth;
    const height = $datepicker.offsetHeight;
    const below = window.innerHeight - field.bottom;
    const above = field.top;
    const up = below < height + GAP + EDGE && above > below;
    const top = up ? field.top - height - GAP : field.bottom + GAP;
    const left = Math.max(EDGE, Math.min(field.left, window.innerWidth - width - EDGE));
    $datepicker.style.position = 'fixed';
    $datepicker.style.top = `${Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE))}px`;
    $datepicker.style.left = `${left}px`;
    $datepicker.classList.toggle('sc-adp-above', up);
    if ($pointer) $pointer.style.display = 'none';
}

export default class DatePickerComponent extends Component {
    @service intl;
    @tracked nodeRef;
    @tracked airDatePickerRef;

    defaultOptions = {
        inline: false,
        locale: localeEn,
        dateFormat: VALUE_FORMAT,
    };

    /**
     * The format of the values handed to the consumer (`formattedDate`, `@onDateChanged`): `@dateFormat` or
     * yyyy-MM-dd, as before. Without `@dateFormat` the FIELD shows the date for people instead — "11 ก.ค. 2030" /
     * "11 Jul 2030" (day, short month of the picker's language, C.E. year; cc-review-1 §1) — and typing accepts that,
     * ISO and yyyy-MM-dd.
     */
    get dateFormat() {
        return this.args.dateFormat || VALUE_FORMAT;
    }

    get readable() {
        return !this.args.dateFormat;
    }

    /** The text the field shows for a date. */
    displayText(date) {
        if (!this.readable) {
            return format(date, this.dateFormat);
        }
        const months = this.calendarLocale.monthsShort ?? localeEn.monthsShort;
        return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
    }

    /**
     * The field's text: the value's dates in the picker's format, whatever shape `@value` has
     * (a Date, a timestamp, a list, an ISO or formatted string). Binding `@value` itself would
     * show a Date's full `toString()`, e.g. right after a pick while the field still has focus.
     */
    get displayValue() {
        const separator = this.airDatePickerRef?.opts.multipleDatesSeparator ?? ', ';
        return this.toDates(this.args.value)
            .map((date) => this.displayText(date))
            .join(separator);
    }

    /** The app's root element (document.body in the console, #ember-testing in tests): the calendar's top layer. */
    get topLayer() {
        const root = getOwner(this)?.rootElement;
        return (typeof root === 'string' ? document.querySelector(root) : root) || document.body;
    }

    /**
     * While the calendar is open in the top layer, scrolling the page or a modal body closes it (it does not follow),
     * and Esc closes it as one layer: the key stops here, so the page / panel / modal below stays open.
     */
    watchScroll(on) {
        if (on && !this.onScroll) {
            this.onScroll = (event) => {
                const picker = this.airDatePickerRef;
                if (picker?.visible && !picker.$datepicker.contains(event.target)) picker.hide();
            };
            this.onEscape = (event) => {
                const picker = this.airDatePickerRef;
                if ((event.key !== 'Escape' && event.key !== 'Esc') || !picker?.visible) return;
                event.preventDefault();
                event.stopPropagation();
                picker.hide();
            };
            document.addEventListener('scroll', this.onScroll, true);
            window.addEventListener('keydown', this.onEscape, true);
        } else if (!on && this.onScroll) {
            document.removeEventListener('scroll', this.onScroll, true);
            window.removeEventListener('keydown', this.onEscape, true);
            this.onScroll = null;
            this.onEscape = null;
        }
    }

    willDestroy() {
        super.willDestroy(...arguments);
        this.watchScroll(false);
        // a calendar in document.body would outlive the field
        this.airDatePickerRef?.destroy?.();
    }

    @action setupComponent(node) {
        installSaveGuard(sayBadField(this));
        this.nodeRef = node;
        this.airDatePickerRef = new AirDatepicker(node, this.getOptions());
    }

    /**
     * The field accepts typing as well as picking. A complete, valid date in the picker's format
     * is selected and reported exactly like a click in the calendar; an empty field clears the
     * selection; anything else stays as typed with a red border, and nothing can be saved until it is fixed (as QMS).
     */
    @action handleTypedValue(event) {
        const picker = this.airDatePickerRef;
        /* istanbul ignore if -- the listener is attached to the element the picker was created on */
        if (!picker) {
            return;
        }

        const text = event.target.value.trim();
        this.mark(event.target, false);

        // The picker writes its own selection into the field, so leaving the field after picking in
        // the calendar fires `change` with text the picker already holds. That is not a new choice.
        if (text === this.selectionText(picker)) {
            return;
        }

        // Reaching here with an empty field means there was a selection to clear.
        if (text === '') {
            picker.clear({ silent: true });
            this.report({ date: undefined, formattedDate: '', datepicker: picker });
            return;
        }

        const date = this.parseText(text);
        if (date) {
            picker.setViewDate(date);
            picker.selectDate(date);
            return;
        }

        this.mark(event.target, true);
    }

    mark(input, bad) {
        input.classList.toggle('bad', bad);
        if (bad) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
        input.title = bad ? this.intl.t('ember-ui.components.date-picker.type-as') : '';
    }

    /** Enter checks the typed date (a wrong one keeps Enter from saving); Alt+↓ opens the calendar; Esc: onEscape. */
    @action onKeydown(event) {
        if (event.key === 'Enter') {
            this.handleTypedValue(event);
            if (event.target.classList.contains('bad')) event.preventDefault();
        } else if (event.key === 'ArrowDown' && event.altKey) {
            event.preventDefault();
            this.airDatePickerRef?.show();
        }
    }

    /**
     * Keeps the picker in step with a value that changes after the field was set up (a record that
     * finishes loading, a reset). Silent: the change came from the consumer, so it is not reported.
     */
    @action syncValue(element, [value]) {
        const picker = this.airDatePickerRef;
        /* istanbul ignore if -- `did-update` only runs after `did-insert` created the picker */
        if (!picker) {
            return;
        }

        // While the field has focus the text may still be being typed; `handleTypedValue` settles it
        // on change.
        if (document.activeElement === element) {
            return;
        }

        const dates = this.toDates(value);
        const current = picker.selectedDates;
        const same = dates.length === current.length && dates.every((date, index) => date.getTime() === current[index].getTime());
        if (same) {
            return;
        }
        this.mark(element, false);

        picker.clear({ silent: true });
        if (dates.length) {
            picker.setViewDate(dates[0]);
            picker.selectDate(dates, { silent: true });
        }
        element.value = dates.map((date) => this.format(date)).join(', ');
    }

    get calendarLocale() {
        const primary = String(this.intl?.primaryLocale ?? 'en').toLowerCase();
        return LOCALES[primary.split('-')[0]] ?? localeEn;
    }

    getOptions() {
        // the calendar's own tokens give the same "11 ก.ค. 2030" text as displayText (MMM = the locale's short month);
        // a format function would make range pickers write only the first date into the field
        const options = { ...this.defaultOptions, locale: this.calendarLocale, dateFormat: this.readable ? READABLE_FORMAT : this.dateFormat };
        const { value, dateFormat, inline } = this.args;

        if (inline) {
            options.inline = inline;
        }

        if (dateFormat) {
            options.dateFormat = dateFormat;
        }

        if (value) {
            options.selectedDates = this.toDates(value);
        }

        // cc-review-1 §8: the calendar opens in the top layer (the app root = document.body in the console; fixed,
        // z-index above modals) so no modal body, drawer or panel clips it, and flips above the field when there is no
        // room below. Inline calendars and calendars inside a dropdown (e.g. a table filter) stay in their parent: a
        // calendar outside that dropdown would count as an outside click and close it.
        const inDropdown = !!this.nodeRef?.closest('.ember-basic-dropdown-content');
        options.container = inDropdown || inline ? this.nodeRef?.parentNode : this.topLayer;

        Object.keys(this.args).forEach((key) => {
            if (key === 'value' || key === 'onSelect') {
                return;
            }

            if (this.args[key]) {
                options[key] = this.args[key];
            }
        });

        options.onSelect = (selection) => this.report(selection);

        if (!options.inline && !inDropdown && typeof options.position !== 'function') {
            options.position = (args) => placeNextToField(args);
            const { onShow, onHide } = options;
            options.onShow = (done) => {
                if (!done) this.watchScroll(true);
                if (typeof onShow === 'function') onShow(done);
            };
            options.onHide = (done) => {
                if (!done) this.watchScroll(false);
                if (typeof onHide === 'function') onHide(done);
            };
        }

        return options;
    }

    /** Reports a selection through every handler the consumer gave, as the calendar does. */
    report(selection, ...rest) {
        // the consumer keeps getting values in the value format, whatever the field shows
        if (this.readable && selection && selection.date !== undefined) {
            const toValue = (date) => (date instanceof Date ? format(date, VALUE_FORMAT) : date);
            selection = { ...selection, formattedDate: isArray(selection.date) ? selection.date.map(toValue) : toValue(selection.date) };
        }

        if (typeof this.args.onSelect === 'function') {
            this.args.onSelect(selection, ...rest);
        }

        if (typeof this.args.onChange === 'function') {
            this.args.onChange(selection.date, selection, ...rest);
        }

        if (typeof this.args.onDateChanged === 'function') {
            this.args.onDateChanged(selection.formattedDate, selection, ...rest);
        }
    }

    parseValue(value) {
        if (isArray(value)) {
            return value;
        }

        if (typeof value === 'string' && value.includes(',')) {
            return value.split(',');
        }

        return [value];
    }

    /** The incoming value as Date objects: Dates, timestamps, strings in the picker's format or ISO. */
    toDates(value) {
        return this.parseValue(value)
            .map((item) => this.toDate(item))
            .filter(Boolean);
    }

    toDate(value) {
        if (value instanceof Date) {
            return isValid(value) ? value : null;
        }

        if (typeof value === 'number') {
            return new Date(value);
        }

        if (typeof value === 'string' && value.trim() !== '') {
            return this.parseText(value.trim()) ?? this.nativeDate(value);
        }

        return null;
    }

    nativeDate(value) {
        const date = new Date(value);
        return isValid(date) ? date : null;
    }

    /** Text in the picker's format -> Date, or null when it is not a complete valid date. */
    parseText(text) {
        if (this.readable) {
            const readable = this.parseReadable(text);
            if (readable) {
                return readable;
            }
        }
        const date = parse(text, this.dateFormat, new Date());
        if (isValid(date)) return date;
        return this.readable ? parseTypedDate(text, { thai: this.calendarLocale === localeTh }) : null;
    }

    /** "11 ก.ค. 2030" / "11 กรกฎาคม 2030" / "11 Jul 2030" in the picker's language (or English). */
    parseReadable(text) {
        const match = /^(\d{1,2})\s+(.+?)\s+(\d{4})$/.exec(String(text).trim());
        if (!match) {
            return null;
        }
        const name = match[2].toLowerCase();
        for (const locale of [this.calendarLocale, localeEn]) {
            const index = [locale.monthsShort, locale.months].map((list) => (list ?? []).findIndex((month) => month.toLowerCase() === name)).find((i) => i >= 0);
            if (index !== undefined && index >= 0) {
                const date = new Date(Number(match[3]), index, Number(match[1]));
                return date.getMonth() === index ? date : null;
            }
        }
        return null;
    }

    /** The selection as the picker writes it into the field. */
    selectionText(picker) {
        return picker.selectedDates.map((date) => this.format(date)).join(picker.opts.multipleDatesSeparator);
    }

    format(date) {
        return this.displayText(date);
    }
}
