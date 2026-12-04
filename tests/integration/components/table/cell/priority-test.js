import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | table/cell/priority', function (hooks) {
    setupRenderingTest(hooks);

    test('the four levels render a 3-bar signal with the level class, no pill', async function (assert) {
        for (const level of ['low', 'medium', 'high', 'critical']) {
            this.set('value', level);
            await render(hbs`<Table::Cell::Priority @value={{this.value}} />`);

            assert.dom(`[data-test-priority="${level}"]`).hasClass(`is-${level}`);
            assert.dom('.sc-priority-bars i').exists({ count: 3 });
            assert.dom('.sc-priority-label').hasAnyText();
            assert.dom('.rounded-full, .badge').doesNotExist();
        }
    });

    test('case and aliases are accepted', async function (assert) {
        await render(hbs`<Table::Cell::Priority @value="HIGH" />`);
        assert.dom('[data-test-priority="high"]').exists();

        await render(hbs`<Table::Cell::Priority @value="urgent" />`);
        assert.dom('[data-test-priority="critical"]').exists();
    });

    test('other values are plain humanized text; empty is a muted em dash', async function (assert) {
        await render(hbs`<Table::Cell::Priority @value="scheduled-maintenance" />`);
        assert.dom('[data-test-priority-other]').hasText('Scheduled Maintenance');

        await render(hbs`<Table::Cell::Priority />`);
        assert.dom('[data-test-priority-other]').hasText('—');
        assert.dom('[data-test-priority-other]').hasClass('sc-cell-empty');
    });
});
