import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

/**
 * Round 2 K: list toolbar menus open in the shared top layer (the dropdown wormhole), not inside the toolbar, so the
 * sticky table header can never cover them.
 */
module('Integration | Component | layout/resource/bulk-actions', function (hooks) {
    setupRenderingTest(hooks);

    test('the bulk actions menu opens in the top layer', async function (assert) {
        this.set('bulkActions', [{ label: 'Delete selected', fn: () => {} }]);
        await render(hbs`<div class="toolbar-host"><Layout::Resource::BulkActions @actions={{this.bulkActions}} /></div>`);

        await click('.toolbar-host button');

        const item = [...document.querySelectorAll('.ember-basic-dropdown-content .next-dd-item')].find((el) => el.textContent.includes('Delete selected'));
        assert.ok(item, 'the menu opened');
        assert.notOk(item.closest('.toolbar-host'), 'the menu is in the top layer, outside the toolbar');
    });
});
