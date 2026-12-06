import permittedActions, { isPermitted } from 'dummy/utils/permitted-actions';
import { module, test } from 'qunit';

const abilities = (denied = []) => ({ can: (permission) => !denied.includes(permission) });

module('Unit | Utility | permitted-actions', function () {
    test('actions without a permission are always kept', function (assert) {
        assert.deepEqual(permittedActions([{ text: 'Open' }], abilities(['x'])), [{ text: 'Open' }]);
    });

    test('forbidden actions are dropped, and the separators they leave behind', function (assert) {
        const result = permittedActions(
            [
                { separator: true },
                { text: 'Open' },
                { separator: true },
                { text: 'Delete', permission: 'ledger delete invoice' },
                { separator: true },
                { separator: true },
                { text: 'Export' },
                { separator: true },
            ],
            abilities(['ledger delete invoice'])
        );

        assert.deepEqual(
            result.map((a) => a.text ?? '|'),
            ['Open', '|', 'Export']
        );
    });

    test('groups are filtered too; a group left empty is dropped', function (assert) {
        const result = permittedActions(
            [
                { text: 'More', items: [{ text: 'Import', permission: 'fleet-ops import order' }] },
                { text: 'Other', items: [{ text: 'Keep' }, { text: 'Drop', permission: 'p' }] },
            ],
            abilities(['fleet-ops import order', 'p'])
        );

        assert.deepEqual(
            result.map((a) => [a.text, a.items.map((i) => i.text)]),
            [['Other', ['Keep']]]
        );
    });

    test('a group with its own permission is dropped whole', function (assert) {
        assert.deepEqual(permittedActions([{ text: 'Import', permission: 'p', items: [{ text: 'CSV' }] }], abilities(['p'])), []);
    });

    test('null input and empty entries are tolerated', function (assert) {
        assert.deepEqual(permittedActions(null, abilities()), []);
        assert.deepEqual(permittedActions([null, undefined, { text: 'A' }], abilities()), [{ text: 'A' }]);
    });

    test('isPermitted accepts can(), cannot(), or neither', function (assert) {
        assert.true(isPermitted(null, 'p'), 'no service: allowed');
        assert.true(isPermitted(abilities(), null), 'no permission: allowed');
        assert.false(isPermitted({ cannot: () => true }, 'p'));
        assert.true(isPermitted({ cannot: () => false }, 'p'));
        assert.true(isPermitted({}, 'p'), 'a service with neither method allows');
        assert.true(
            isPermitted(
                {
                    can() {
                        throw new Error('unparsable');
                    },
                },
                'p'
            ),
            'an ability that throws allows (the server still checks)'
        );
    });
});
