import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, find, findAll, fillIn, settled, triggerEvent, triggerKeyEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { placeNextToField } from '@fleetbase/ember-ui/components/date-picker';

const INPUT = '.fleetbase-date-picker';
const DAY = '.air-datepicker-cell.-day-:not(.-other-month-)';

function days() {
    return findAll(DAY);
}

module('Integration | Component | date-picker', function (hooks) {
    setupRenderingTest(hooks);

    let selections;
    let changes;
    let dateChanges;

    hooks.beforeEach(function () {
        selections = [];
        changes = [];
        dateChanges = [];
        this.set('onSelect', (selection) => selections.push(selection));
        this.set('onChange', (date) => changes.push(date));
        this.set('onDateChanged', (formatted) => dateChanges.push(formatted));
    });

    const TEMPLATE = hbs`
        <DatePicker
            @value={{this.value}}
            @placeholder={{this.placeholder}}
            @dateFormat={{this.dateFormat}}
            @inline={{this.inline}}
            @class={{this.class}}
            @onSelect={{this.onSelect}}
            @onChange={{this.onChange}}
            @onDateChanged={{this.onDateChanged}}
        />
    `;

    module('rendering', function () {
        test('it renders a date field with the calendar closed', async function (assert) {
            await render(TEMPLATE);

            assert.dom('.date-picker-container').exists();
            assert.dom(INPUT).exists();
            assert.dom(INPUT).hasAttribute('autocomplete', 'off');
            assert.strictEqual(find('.air-datepicker'), null, 'the calendar is not shown yet');
        });

        test('a placeholder can be supplied', async function (assert) {
            this.set('placeholder', 'Pick a date');

            await render(TEMPLATE);

            assert.dom(INPUT).hasAttribute('placeholder', 'Pick a date');
        });

        test('extra classes and splattributes are forwarded to the field', async function (assert) {
            await render(hbs`<DatePicker @class="my-picker" name="delivered_at" />`);

            assert.dom(INPUT).hasClass('my-picker');
            assert.dom(INPUT).hasAttribute('name', 'delivered_at');
        });

        test('an inline picker shows the calendar straight away', async function (assert) {
            this.set('inline', true);

            await render(TEMPLATE);

            assert.ok(find('.air-datepicker'), 'the calendar is always visible');
            assert.true(days().length >= 28);
        });

        // cc-review-1 §8: modal bodies and panels must not clip the calendar
        test('the calendar opens in the top layer, fixed next to the field, not inside the component', async function (assert) {
            await render(hbs`<div style="height: 80px; overflow: hidden;" class="clipping-parent"><DatePicker /></div>`);
            await click(INPUT);

            const calendar = find('.air-datepicker.-active-');
            assert.ok(calendar, 'the calendar is open');
            assert.notOk(calendar.closest('.date-picker-container'), 'not inside the component');
            assert.notOk(calendar.closest('.clipping-parent'), 'not inside a clipping parent');
            assert.strictEqual(calendar.style.position, 'fixed');
        });

        test('inside a dropdown the calendar stays in the dropdown (a click in it is not an outside click)', async function (assert) {
            await render(hbs`<div class="ember-basic-dropdown-content"><DatePicker /></div>`);
            await click(INPUT);

            assert.ok(find('.ember-basic-dropdown-content .date-picker-container .air-datepicker'), 'contained by the picker');
        });

        test('scrolling the page or a modal body closes an open calendar', async function (assert) {
            await render(hbs`<div class="scroller" style="height: 60px; overflow: auto;"><div style="height: 400px;"><DatePicker /></div></div>`);
            await click(INPUT);
            assert.ok(find('.air-datepicker.-active-'), 'open');

            await triggerEvent('.scroller', 'scroll');

            assert.notOk(find('.air-datepicker.-active-'), 'closed after the scroll');
        });
    });

    module('placing the calendar (placeNextToField)', function () {
        const box = (r) => ({ getBoundingClientRect: () => ({ ...r, right: r.left + (r.width ?? 200), bottom: r.top + (r.height ?? 36) }) });
        const calendar = () => {
            const el = document.createElement('div');
            Object.defineProperty(el, 'offsetWidth', { value: 250 });
            Object.defineProperty(el, 'offsetHeight', { value: 300 });
            return el;
        };

        test('below the field when there is room', function (assert) {
            const $datepicker = calendar();
            placeNextToField({ $datepicker, $target: box({ top: 100, left: 40 }) });

            assert.strictEqual($datepicker.style.top, `${100 + 36 + 4}px`);
            assert.strictEqual($datepicker.style.left, '40px');
            assert.false($datepicker.classList.contains('sc-adp-above'));
        });

        test('above the field when there is no room below', function (assert) {
            const $datepicker = calendar();
            const top = window.innerHeight - 60;
            placeNextToField({ $datepicker, $target: box({ top, left: 40 }) });

            assert.strictEqual($datepicker.style.top, `${Math.max(8, top - 300 - 4)}px`);
            assert.true($datepicker.classList.contains('sc-adp-above'));
        });

        test('kept inside the viewport horizontally', function (assert) {
            const $datepicker = calendar();
            placeNextToField({ $datepicker, $target: box({ top: 100, left: window.innerWidth - 50 }) });

            assert.strictEqual($datepicker.style.left, `${window.innerWidth - 250 - 8}px`);
        });
    });

    module('reading the incoming value', function () {
        test('a single date is shown and preselected', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);

            assert.dom(INPUT).hasValue('12 Mar 2026');

            await click(INPUT);
            assert.dom('.air-datepicker-cell.-selected-').exists('the day is marked in the calendar');
        });

        test('a Date value is shown as a readable date, not as a datetime string', async function (assert) {
            this.set('value', new Date(2026, 2, 12, 15, 45));

            await render(TEMPLATE);

            assert.dom(INPUT).hasValue('12 Mar 2026');
        });

        // A picker that is not a range (or multi-date) picker keeps only one selected day,
        // so these cases pass @range through to prove both parsed dates arrive.
        const RANGE_TEMPLATE = hbs`<DatePicker @value={{this.value}} @range={{true}} />`;

        test('a comma separated pair is parsed into two dates', async function (assert) {
            this.set('value', '2026-03-12,2026-03-15');

            await render(RANGE_TEMPLATE);
            await click(INPUT);

            assert.strictEqual(findAll('.air-datepicker-cell.-selected-').length, 2, 'both days are marked');
        });

        test('a list of dates is used as given', async function (assert) {
            this.set('value', [new Date(2026, 2, 12), new Date(2026, 2, 15)]);

            await render(RANGE_TEMPLATE);
            await click(INPUT);

            assert.strictEqual(findAll('.air-datepicker-cell.-selected-').length, 2);
        });

        test('a single date without a range keeps only that day selected', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);
            await click(INPUT);

            assert.strictEqual(findAll('.air-datepicker-cell.-selected-').length, 1);
        });
    });

    module('choosing a date', function () {
        test('it reports the choice three ways', async function (assert) {
            await render(TEMPLATE);
            await click(INPUT);
            await click(days()[9]);

            assert.strictEqual(selections.length, 1, 'onSelect receives the whole selection');
            assert.true(selections[0].date instanceof Date);

            assert.strictEqual(changes.length, 1, 'onChange receives the date');
            assert.true(changes[0] instanceof Date);

            assert.strictEqual(dateChanges.length, 1, 'onDateChanged receives the formatted date');
            assert.true(/^\d{4}-\d{2}-\d{2}$/.test(dateChanges[0]), 'formatted as yyyy-MM-dd by default');
        });

        test('the date format can be changed', async function (assert) {
            this.set('dateFormat', 'dd/MM/yyyy');

            await render(TEMPLATE);
            await click(INPUT);
            await click(days()[9]);

            assert.true(/^\d{2}\/\d{2}\/\d{4}$/.test(dateChanges[0]), 'the chosen format is used');
            assert.dom(INPUT).hasValue(dateChanges[0], 'and shown in the field');
        });

        test('it picks happily with no handlers at all', async function (assert) {
            await render(hbs`<DatePicker />`);
            await click(INPUT);
            await click(days()[9]);

            assert.dom('.air-datepicker-cell.-selected-').exists('the day is still marked');
        });

        test('it reports through onChange alone', async function (assert) {
            await render(hbs`<DatePicker @onChange={{this.onChange}} />`);
            await click(INPUT);
            await click(days()[9]);

            assert.strictEqual(changes.length, 1);
            assert.deepEqual(selections, [], 'no other handler is invoked');
            assert.deepEqual(dateChanges, []);
        });
    });

    module('typing a date', function () {
        test('a complete date in the picker format is selected and reported like a click', async function (assert) {
            this.set('dateFormat', 'dd/MM/yyyy');

            await render(TEMPLATE);
            await fillIn(INPUT, '28/12/1990');

            assert.strictEqual(changes.length, 1, 'onChange receives the typed date');
            assert.strictEqual(changes[0].getFullYear(), 1990);
            assert.strictEqual(changes[0].getMonth(), 11);
            assert.strictEqual(changes[0].getDate(), 28);
            assert.deepEqual(dateChanges, ['28/12/1990'], 'onDateChanged receives it formatted');
            assert.strictEqual(selections.length, 1);
            assert.dom(INPUT).hasValue('28/12/1990');

            await click(INPUT);
            assert.dom('.air-datepicker-cell.-selected-').hasText('28', 'the calendar opens on the typed day');
        });

        test('text that is not a date stays, marked wrong, and is not reported', async function (assert) {
            await render(TEMPLATE);
            await fillIn(INPUT, 'yesterday');

            assert.deepEqual(changes, []);
            assert.dom(INPUT).hasValue('yesterday').hasClass('bad').hasAria('invalid', 'true');
        });

        test('a wrong date is fixed by typing a good one', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);
            await new Promise((resolve) => setTimeout(resolve, 20)); // air-datepicker writes its first value in a timer
            await fillIn(INPUT, '2026-13-45');
            assert.deepEqual(changes, []);
            assert.dom(INPUT).hasValue('2026-13-45').hasClass('bad');

            await fillIn(INPUT, '15/01/2570');
            assert.dom(INPUT).hasValue('15 Jan 2027').doesNotHaveClass('bad');
        });

        test('a wrong date stops the save button and takes the focus', async function (assert) {
            let saved = 0;
            const shown = [];
            this.owner.lookup('service:notifications').error = (message) => shown.push(message);
            this.set('save', () => saved++);
            await render(hbs`<form><DatePicker @value={{this.value}} /><button type="button" class="btn-primary" {{on "click" this.save}}>Save</button></form>`);
            await fillIn(INPUT, '31/02/2026');
            await click('.btn-primary');
            assert.strictEqual(saved, 0);
            assert.dom(INPUT).isFocused();
            assert.strictEqual(shown.length, 1);

            await fillIn(INPUT, '28/02/2026');
            await click('.btn-primary');
            assert.strictEqual(saved, 1);
        });

        test('Alt+↓ opens the calendar', async function (assert) {
            await render(TEMPLATE);
            await triggerKeyEvent(INPUT, 'keydown', 'ArrowDown', { altKey: true });
            assert.dom(DAY).exists();
        });

        test('emptying the field clears the selection and reports it', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);
            await fillIn(INPUT, '');

            assert.strictEqual(changes.length, 1, 'the clearing is reported');
            assert.strictEqual(changes[0], undefined, 'with no date');
            assert.deepEqual(dateChanges, ['']);

            await click(INPUT);
            assert.strictEqual(find('.air-datepicker-cell.-selected-'), null, 'no day is marked any more');
        });

        test('leaving the field after picking in the calendar does not report the pick again', async function (assert) {
            await render(TEMPLATE);
            await click(INPUT);
            await click(days()[9]);
            await triggerEvent(INPUT, 'change');

            assert.strictEqual(changes.length, 1, 'the text the picker wrote is not a second choice');
        });

        test('emptying an already empty field reports nothing', async function (assert) {
            await render(TEMPLATE);
            await fillIn(INPUT, '');

            assert.deepEqual(changes, []);
        });
    });

    module('a consumer that stores the picked Date', function () {
        test('the field keeps showing the formatted date after a pick', async function (assert) {
            this.set('value', null);
            this.set('store', (date) => this.set('value', date));

            await render(hbs`<DatePicker @value={{this.value}} @onChange={{this.store}} />`);
            await click(INPUT);
            await click(days()[9]);

            assert.true(this.value instanceof Date, 'the consumer holds a Date');
            assert.true(/^10 [A-Z][a-z]{2} \d{4}$/.test(find(INPUT).value), `shown as "10 Mon yyyy", got "${find(INPUT).value}"`);
        });
    });

    module('a value that changes later', function () {
        test('the new date is shown and selected without being reported', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);
            this.set('value', '2026-03-20');
            await settled();

            assert.dom(INPUT).hasValue('20 Mar 2026');
            assert.deepEqual(changes, [], 'a change made by the consumer is not echoed back');

            await click(INPUT);
            assert.dom('.air-datepicker-cell.-selected-').hasText('20');
        });

        test('a Date object is accepted', async function (assert) {
            this.set('value', null);

            await render(TEMPLATE);
            this.set('value', new Date(2026, 2, 20));
            await settled();

            assert.dom(INPUT).hasValue('20 Mar 2026');
        });

        test('clearing the value clears the field', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);
            this.set('value', null);
            await settled();

            assert.dom(INPUT).hasValue('');

            await click(INPUT);
            assert.strictEqual(find('.air-datepicker-cell.-selected-'), null);
        });

        test('the same date again changes nothing', async function (assert) {
            this.set('value', '2026-03-12');

            await render(TEMPLATE);
            this.set('value', new Date(2026, 2, 12));
            await settled();

            assert.dom(INPUT).hasValue('12 Mar 2026');
            assert.deepEqual(changes, []);
        });

        test('a timestamp is accepted', async function (assert) {
            this.set('value', null);

            await render(TEMPLATE);
            this.set('value', new Date(2026, 2, 20).getTime());
            await settled();

            assert.dom(INPUT).hasValue('20 Mar 2026');
        });

        test('an ISO string is accepted', async function (assert) {
            this.set('value', null);

            await render(TEMPLATE);
            this.set('value', new Date(2026, 2, 20, 9, 30).toISOString());
            await settled();

            assert.dom(INPUT).hasValue('20 Mar 2026');
        });

        test('an invalid Date, a blank string and unparseable text all clear the field', async function (assert) {
            for (const value of [new Date('not a date'), '   ', 'yesterday']) {
                this.set('value', '2026-03-12');
                await render(TEMPLATE);
                this.set('value', value);
                await settled();

                assert.dom(INPUT).hasValue('', `${String(value)} is not a date`);
            }

            assert.deepEqual(changes, [], 'none of it is reported');
        });
    });

    test('the calendar follows the app language and keeps C.E. years', async function (assert) {
        this.owner.lookup('service:intl').setLocale(['th-th']);
        this.set('value', new Date(2026, 10, 24));
        this.set('inline', true);
        await render(TEMPLATE);

        const title = find('.air-datepicker-nav--title').textContent;
        assert.ok(title.includes('พฤศจิกายน'), `Thai month name (${title})`);
        assert.ok(title.includes('2026'), 'C.E. year, not B.E.');
        assert.dom(INPUT).hasValue('24 พ.ย. 2026', 'readable Thai date, C.E. year');

        this.owner.lookup('service:intl').setLocale(['en-us']);
    });

    module('readable dates (cc-review-1 §1)', function () {
        test('the field shows "11 ก.ค. 2030" in Thai, with the C.E. year', async function (assert) {
            this.owner.lookup('service:intl').setLocale(['th-th']);
            this.set('value', '2030-07-11');
            await render(hbs`<DatePicker @value={{this.value}} />`);

            assert.dom(INPUT).hasValue('11 ก.ค. 2030');
        });

        test('a readable date can be typed, and the consumer still gets yyyy-MM-dd', async function (assert) {
            const changes = [];
            this.set('onDateChanged', (formatted) => changes.push(formatted));
            await render(hbs`<DatePicker @onDateChanged={{this.onDateChanged}} />`);

            await fillIn(INPUT, '28 Dec 1990');
            await triggerEvent(INPUT, 'change');

            assert.deepEqual(changes, ['1990-12-28']);
            assert.dom(INPUT).hasValue('28 Dec 1990');
        });

        test('ISO text typed into the field is accepted too', async function (assert) {
            const changes = [];
            this.set('onDateChanged', (formatted) => changes.push(formatted));
            await render(hbs`<DatePicker @onDateChanged={{this.onDateChanged}} />`);

            await fillIn(INPUT, '1990-12-28');
            await triggerEvent(INPUT, 'change');

            assert.deepEqual(changes, ['1990-12-28']);
        });
    });
});
