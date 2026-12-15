import { onePrimary } from 'dummy/components/layout/resource/action-buttons';
import { module, test } from 'qunit';

module('Unit | Component | layout/resource/action-buttons | onePrimary', function () {
    test('New stays primary and goes last; import / export and a second primary become secondary', function (assert) {
        const out = onePrimary([
            { id: 'new', type: 'primary' },
            { id: 'import', type: 'magic' },
            { id: 'export', type: 'primary' },
            { id: 'other', type: 'primary' },
            null,
            { id: 'refresh' },
        ]);
        assert.deepEqual(
            out.map((b) => `${b.id}:${b.type ?? '-'}`),
            ['import:default', 'export:default', 'other:default', 'refresh:-', 'new:primary']
        );
    });

    test('an import listed first does not take the primary slot', function (assert) {
        const out = onePrimary([
            { id: 'import', type: 'primary' },
            { id: 'new', type: 'primary' },
        ]);
        assert.deepEqual(
            out.map((b) => b.type),
            ['default', 'primary']
        );
    });
});
