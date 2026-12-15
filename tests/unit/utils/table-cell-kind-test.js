import tableCellKind, { tableCellKindClass } from 'dummy/utils/table-cell-kind';
import { module, test } from 'qunit';

module('Unit | Utility | table-cell-kind', function () {
    test('record numbers, dates and amounts are recognised by their value path', function (assert) {
        for (const [valuePath, kind] of [
            ['public_id', 'code'],
            ['order.internal_id', 'code'],
            ['vin', 'code'],
            ['createdAt', 'date'],
            ['scheduled_at', 'date'],
            ['amount', 'number'],
            ['meta.total_cost', 'number'],
            ['name', null],
            ['status', null],
            ['phone_number', null],
            ['postal_code', null],
            [undefined, null],
        ]) {
            assert.strictEqual(tableCellKind({ valuePath }), kind, String(valuePath));
        }
        assert.strictEqual(tableCellKind(null), null);
    });

    test('a currency cell is a number; cellKind on the column wins', function (assert) {
        assert.strictEqual(tableCellKind({ valuePath: 'paid', cellComponent: 'table/cell/currency' }), 'number');
        assert.strictEqual(tableCellKind({ valuePath: 'name', cellKind: 'code' }), 'code');
        assert.strictEqual(tableCellKind({ valuePath: 'amount', cellKind: false }), null);
    });

    test('the class has a leading space and is empty for a plain column', function (assert) {
        assert.strictEqual(tableCellKindClass({ valuePath: 'amount' }), ' sc-cell-number');
        assert.strictEqual(tableCellKindClass({ valuePath: 'name' }), '');
    });
});
