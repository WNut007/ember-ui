import relationCount from 'dummy/utils/relation-count';
import { module, test } from 'qunit';

module('Unit | Utility | relation-count', function () {
    test('a <name>_count attribute wins', function (assert) {
        assert.strictEqual(relationCount({ vehicles_count: 7, vehicles: [] }, 'vehicles'), 7);
        assert.strictEqual(relationCount({ vehicles_count: '3' }, 'vehicles'), 3);
    });

    test('a loaded hasMany is counted; an unloaded one gives no badge (no request)', function (assert) {
        const loaded = { hasMany: () => ({ value: () => [1, 2] }) };
        const unloaded = { hasMany: () => ({ value: () => null }) };
        assert.strictEqual(relationCount(loaded, 'devices'), 2);
        assert.strictEqual(relationCount(unloaded, 'devices'), undefined);
    });

    test('a plain array attribute and missing values', function (assert) {
        assert.strictEqual(relationCount({ sensors: [1, 2, 3] }, 'sensors'), 3);
        assert.strictEqual(relationCount({}, 'sensors'), undefined);
        assert.strictEqual(relationCount(null, 'sensors'), undefined);
    });
});
