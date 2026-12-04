import { module, test } from 'qunit';
import isRowActionsColumn, { ROW_ACTIONS_WIDTH } from '@fleetbase/ember-ui/utils/is-row-actions-column';

module('Unit | Utility | is-row-actions-column', function () {
    test('an icon-only ellipsis dropdown column is the row actions column', function (assert) {
        assert.true(isRowActionsColumn({ cellComponent: 'table/cell/dropdown', ddButtonText: false, ddButtonIcon: 'ellipsis-h' }));
        assert.true(isRowActionsColumn({ cellComponent: 'table/cell/dropdown', ddButtonText: false, ddButtonIcon: ['fas', 'ellipsis-v'] }));
        assert.strictEqual(ROW_ACTIONS_WIDTH, 44);
    });

    test('anything else is not', function (assert) {
        assert.false(isRowActionsColumn(null));
        assert.false(isRowActionsColumn({}));
        assert.false(isRowActionsColumn({ cellComponent: 'table/cell/dropdown', ddButtonText: 'Actions', ddButtonIcon: 'ellipsis-h' }), 'has text');
        assert.false(isRowActionsColumn({ cellComponent: 'table/cell/dropdown', ddButtonText: false, ddButtonIcon: 'gear' }), 'other icon');
        assert.false(isRowActionsColumn({ cellComponent: 'table/cell/base', ddButtonText: false, ddButtonIcon: 'ellipsis-h' }), 'other cell');
    });
});
