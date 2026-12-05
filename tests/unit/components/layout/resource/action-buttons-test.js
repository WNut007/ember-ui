import { onePrimary } from 'dummy/components/layout/resource/action-buttons';
import { module, test } from 'qunit';

module('Unit | Component | layout/resource/action-buttons | onePrimary', function () {
    test('New stays primary; import / export and a second primary become secondary', function (assert) {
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
            ['new:primary', 'import:default', 'export:default', 'other:default', 'refresh:-']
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
