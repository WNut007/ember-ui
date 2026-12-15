import parseTypedDate from '@fleetbase/ember-ui/utils/typed-date';
import { isNumberText } from '@fleetbase/ember-ui/modifiers/keying-sheet';
import { module, test } from 'qunit';

const now = new Date(2026, 11, 16);
const iso = (text, options) => {
    const date = parseTypedDate(text, { now, ...options });
    return date && [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
};

module('Unit | Utility | typed-date', function () {
    test('it reads the ways people key a date', function (assert) {
        for (const text of ['15/01/2027', '15-1-2027', '15.01.2570', '15012570', '15 1 2570']) assert.strictEqual(iso(text), '2027-1-15', text);
        assert.strictEqual(iso('150170', { thai: true }), '2027-1-15', 'a two-digit พ.ศ. year');
        assert.strictEqual(iso('15/1/27'), '2027-1-15');
        assert.strictEqual(iso('20'), '2026-12-20', 'a day alone is this month');
        assert.strictEqual(iso('3/4'), '2026-4-3');
    });

    test('anything else is no date', function (assert) {
        for (const text of ['', 'yesterday', '31/02/2027', '15/13/2027', '1/2/3/4', '2026-13-45']) assert.strictEqual(iso(text), null, text);
    });

    test('number cells', function (assert) {
        for (const text of ['', '12', '1,250.50', '฿12.00']) assert.true(isNumberText(text), text);
        for (const text of ['abc', '1.2.3']) assert.false(isNumberText(text), text);
    });
});
