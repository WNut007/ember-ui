import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

const STATE = '[data-test-table-empty-state]';

module('Integration | Component | table/empty-state', function (hooks) {
    setupRenderingTest(hooks);

    test('no data at all: the icon of the entity, "none yet" and no button', async function (assert) {
        this.set('context', { resourceLabel: 'drivers', onClearSearch: () => {} });
        await render(hbs`<Table::EmptyState @context={{this.context}} @icon="id-card" @description="Never shown" @primaryText="New" />`);

        assert.dom(STATE).hasAttribute('data-test-table-empty-state', 'empty').hasClass('es');
        assert.dom(`${STATE} svg`).hasClass('fa-id-card');
        assert.dom('.es-text').hasText('No drivers yet');
        assert.dom(`${STATE} button`).doesNotExist();
        assert.dom(STATE).doesNotIncludeText('Never shown');
    });

    test('a search without a match names what was searched, with a hint and one button', async function (assert) {
        let cleared = 0;
        this.set('context', { resourceLabel: 'drivers', searchQuery: ' alpha ', onClearSearch: () => cleared++ });
        await render(hbs`<Table::EmptyState @context={{this.context}} @icon="id-card" />`);

        assert.dom(STATE).hasAttribute('data-test-table-empty-state', 'filtered');
        assert.dom(`${STATE} svg`).hasClass('fa-magnifying-glass');
        assert.dom('.es-text').hasText('No drivers match “alpha”');
        assert.dom('.es-sub').hasText('Try another search or filter');
        assert.strictEqual(findAll(`${STATE} button`).length, 1);
        await click('[data-test-table-clear-search]');
        assert.strictEqual(cleared, 1);
    });

    test('filters without a search text', async function (assert) {
        this.set('context', { resourceLabel: 'drivers', isFiltered: true });
        await render(hbs`<Table::EmptyState @context={{this.context}} />`);

        assert.dom('.es-text').hasText('No drivers match the filters');
        assert.dom('[data-test-table-clear-search]').doesNotExist('nothing to clear with');
    });

    test('a list without a resource label uses the title, else "records"', async function (assert) {
        await render(hbs`<Table::EmptyState @title="Nothing scheduled" />`);
        assert.dom('.es-text').hasText('Nothing scheduled');

        await render(hbs`<Table::EmptyState />`);
        assert.dom('.es-text').hasText('No records yet');
    });
});
