import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, triggerKeyEvent, fillIn, click, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | search-input', function (hooks) {
    setupRenderingTest(hooks);

    test('passes each input change to @onSearch and shows a magnifier when idle', async function (assert) {
        const seen = [];
        this.set('onSearch', (event) => seen.push(event.target.value));
        await render(hbs`<SearchInput @value="" @onSearch={{this.onSearch}} @placeholder="Search vehicles" />`);
        assert.dom('[data-test-search-spinner]').doesNotExist();
        assert.dom('input').hasAttribute('placeholder', 'Search vehicles').hasClass('sc-search-input-field');
        await fillIn('input', 'van');
        await triggerKeyEvent('input', 'keyup', 'ArrowLeft');
        assert.deepEqual(seen, ['van'], 'one call for the change, none for an arrow key');
    });

    test('@isSearching shows the spinner and "Searching…", then the result count', async function (assert) {
        this.setProperties({ searching: false, count: undefined });
        await render(hbs`<SearchInput @value="van" @isSearching={{this.searching}} @resultCount={{this.count}} />`);
        assert.dom('[data-test-search-status]').doesNotExist('no count known yet');
        this.set('searching', true);
        await waitUntil(() => document.querySelector('[data-test-search-spinner]'), { timeout: 2000 });
        assert.dom('[data-test-search-status]').hasText('Searching…');
        this.setProperties({ searching: false, count: 12 });
        await waitUntil(() => !document.querySelector('[data-test-search-spinner]'), { timeout: 2000 });
        assert.dom('[data-test-search-status]').hasText('12 found');
    });

    test('no count is shown when the box is empty', async function (assert) {
        await render(hbs`<SearchInput @value="" @resultCount={{40}} />`);
        assert.dom('[data-test-search-status]').doesNotExist();
    });

    test('the table empty state offers "Clear search" while a search is active', async function (assert) {
        let cleared = 0;
        this.setProperties({ rows: [], columns: [{ label: 'Name', valuePath: 'name' }], clear: () => cleared++ });
        await render(hbs`<Table @rows={{this.rows}} @columns={{this.columns}} @searchQuery="zzz" @onClearSearch={{this.clear}} />`);
        assert.dom('[data-test-table-no-results]').includesText('No results');
        await click('[data-test-table-clear-search]');
        assert.strictEqual(cleared, 1);

        await render(hbs`<Table @rows={{this.rows}} @columns={{this.columns}} @onClearSearch={{this.clear}} />`);
        assert.dom('[data-test-table-no-results]').doesNotExist('the usual empty state without a search');
    });

    test('a page empty state (table/empty-state) also offers "Clear search"', async function (assert) {
        let cleared = 0;
        this.set('context', { searchQuery: 'zzz', onClearSearch: () => cleared++ });
        await render(hbs`<Table::EmptyState @context={{this.context}} @title="No vehicles yet" @filteredTitle="No vehicles match" />`);
        assert.dom('.next-table-empty-state-title').hasText('No vehicles match');
        await click('[data-test-table-clear-search]');
        assert.strictEqual(cleared, 1);
        this.set('context', { searchQuery: '', onClearSearch: () => cleared++ });
        assert.dom('[data-test-table-clear-search]').doesNotExist();
    });

    test('typing does not write into the bound value (the search task decides when to apply it)', async function (assert) {
        this.set('query', 'old');
        await render(hbs`<SearchInput @value={{this.query}} />`);
        await fillIn('input', 'new text');
        assert.strictEqual(this.query, 'old', 'one-way binding');
        this.set('query', null);
        assert.dom('input').hasValue('', 'clearing the query clears the box');
    });
});
