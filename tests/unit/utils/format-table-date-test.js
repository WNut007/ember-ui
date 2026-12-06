import formatTableDate, { toDate } from '@fleetbase/ember-ui/utils/format-table-date';
import { module, test } from 'qunit';

module('Unit | Utility | format-table-date', function () {
    const date = new Date(2026, 10, 24, 6, 46);

    test('Thai: day, short Thai month, C.E. year, 24-hour time', function (assert) {
        assert.strictEqual(formatTableDate(date, 'th-th'), '24 พ.ย. 2026 06:46');
    });

    test('English: no comma, 24-hour time', function (assert) {
        assert.strictEqual(formatTableDate(date, 'en-us'), '24 Nov 2026 06:46');
    });

    test('dateOnly: day, short month, year — no comma, no time (fleet created date 23 พ.ย. 2026)', function (assert) {
        assert.strictEqual(formatTableDate(date, 'th-th', { dateOnly: true }), '24 พ.ย. 2026');
        assert.strictEqual(formatTableDate(date, 'en-us', { dateOnly: true }), '24 Nov 2026');
        assert.strictEqual(formatTableDate(date, 'th-th'), '24 พ.ย. 2026 06:46', 'the default still has the time');
    });

    test('ISO and MySQL strings are read; other text is not a date', function (assert) {
        assert.strictEqual(formatTableDate('2026-11-24 06:46:00', 'en-us'), '24 Nov 2026 06:46');
        assert.ok(toDate('2026-11-24T06:46:00.000Z') instanceof Date);
        assert.strictEqual(formatTableDate('2 days ago', 'en-us'), null);
        assert.strictEqual(formatTableDate('1234', 'en-us'), null);
        assert.strictEqual(formatTableDate(null, 'th-th'), null);
        assert.strictEqual(formatTableDate(new Date('x'), 'th-th'), null);
    });
});
