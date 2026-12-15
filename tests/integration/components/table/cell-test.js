import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, triggerEvent, triggerKeyEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

function tableContext(owner, table) {
    const service = owner.lookup('service:table-context');
    service.table = table;
    return service;
}

module('Integration | Component | table/cell', function (hooks) {
    setupRenderingTest(hooks);

    module('body cells', function () {
        test('it renders a td around its block', async function (assert) {
            await render(hbs`<table><tbody><tr><Table::Cell>Alex</Table::Cell></tr></tbody></table>`);

            assert.dom('td').hasText('Alex');
            assert.dom('th').doesNotExist();
        });

        test('it forwards splattributes', async function (assert) {
            await render(hbs`<table><tbody><tr><Table::Cell class="truncate" data-test-cell="yes" /></tr></tbody></table>`);

            assert.dom('td').hasClass('truncate');
            assert.dom('td').hasAttribute('data-test-cell', 'yes');
        });
    });

    module('header cells', function (hooks) {
        let sorted;

        hooks.beforeEach(function () {
            sorted = [];
            this.set('column', { label: 'Name', valuePath: 'name', sortable: true });
            tableContext(this.owner, {
                sortColumns: [],
                handleSort: (column, event) => sorted.push({ column, event }),
            });
        });

        test('it renders a th around its block', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('th .th-content').hasText('Name');
            assert.dom('th').doesNotHaveClass('is-sortable');
            assert.dom('.sort-icon-wrapper').doesNotExist('an unsortable column has no sort control');
        });

        test('a sortable column renders sort arrows', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('th').hasClass('is-sortable');
            assert.dom('.sort-icon-wrapper').exists();
            assert.dom('.sort-icon.is-ascending').doesNotExist('nothing is sorted yet');
            assert.dom('.sort-icon.is-descending').doesNotExist();
        });

        test('clicking the sort control asks the table to sort', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);
            await click('.sort-icon-wrapper');

            assert.strictEqual(sorted.length, 1);
            assert.strictEqual(sorted[0].column, this.column);
            assert.ok(sorted[0].event, 'the click event is handed on');
        });

        test('a column that is not itself sortable is never sorted', async function (assert) {
            this.set('column', { label: 'Name', valuePath: 'name', sortable: false });

            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);
            await click('.sort-icon-wrapper');

            assert.deepEqual(sorted, [], 'the column opts out of sorting');
        });

        test('sorting with no column at all is a no-op', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}}>Name</Table::Cell></tr></thead></table>`);
            await click('.sort-icon-wrapper');

            assert.deepEqual(sorted, []);
        });

        test('an ascending sort is marked on the up arrow', async function (assert) {
            tableContext(this.owner, { sortColumns: [{ param: 'name', direction: 'asc' }], handleSort: () => {} });

            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('.sort-icon.is-ascending').exists();
            assert.dom('.sort-icon.is-descending').doesNotExist();
        });

        test('a descending sort is marked on the down arrow', async function (assert) {
            tableContext(this.owner, { sortColumns: [{ param: 'name', direction: 'desc' }], handleSort: () => {} });

            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('.sort-icon.is-descending').exists();
            assert.dom('.sort-icon.is-ascending').doesNotExist();
        });

        test('an explicit sortParam is matched instead of the value path', async function (assert) {
            this.set('column', { label: 'Name', valuePath: 'name', sortParam: 'driver.name', sortable: true });
            tableContext(this.owner, { sortColumns: [{ param: 'driver.name', direction: 'asc' }], handleSort: () => {} });

            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('.sort-icon.is-ascending').exists();
        });

        test('a table with no sort state at all leaves both arrows plain', async function (assert) {
            tableContext(this.owner, undefined);

            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('.sort-icon.is-ascending').doesNotExist();
            assert.dom('.sort-icon.is-descending').doesNotExist();
        });

        test('the sort priority badge is shown on request', async function (assert) {
            await render(hbs`
                <table><thead><tr>
                    <Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}} @showSortPriority={{true}} @sortPriority={{2}}>Name</Table::Cell>
                </tr></thead></table>
            `);

            assert.dom('.sort-priority-badge').hasText('2');
        });

        test('a resizable column renders a resizer', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @resizable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('th .table-cell-resizer, th .resizer').exists('a resize handle is rendered');
        });

        test('clicking the header text sorts; clicking the resize handle does not', async function (assert) {
            await render(hbs`
                <table><thead><tr>
                    <Table::Cell @inHead={{true}} @sortable={{true}} @resizable={{true}} @column={{this.column}}>Name</Table::Cell>
                </tr></thead></table>
            `);

            await click('th .th-content');
            assert.strictEqual(sorted.length, 1, 'the label sorts');
            await click('th');
            assert.strictEqual(sorted.length, 2, 'so does the rest of the cell');

            await click('th .resizer');
            assert.strictEqual(sorted.length, 2, 'the resize handle does not sort');
        });

        test('the click that ends a column resize does not sort', async function (assert) {
            await render(hbs`
                <table><thead><tr>
                    <Table::Cell @inHead={{true}} @sortable={{true}} @resizable={{true}} @column={{this.column}}>Name</Table::Cell>
                </tr></thead></table>
            `);

            await triggerEvent('th .resizer', 'mousedown', { clientX: 100 });
            await triggerEvent(document, 'mousemove', { clientX: 140 });
            await triggerEvent(document, 'mouseup');
            await click('th .th-content');
            assert.deepEqual(sorted, [], 'the drag ends on the header without sorting it');
        });

        test('controls inside a header cell do their own thing', async function (assert) {
            const pressed = [];
            this.set('press', () => pressed.push('menu'));
            await render(hbs`
                <table><thead><tr>
                    <Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name <button type="button" data-test-menu {{on "click" this.press}}>…</button></Table::Cell>
                </tr></thead></table>
            `);

            await click('[data-test-menu]');
            assert.deepEqual(pressed, ['menu']);
            assert.deepEqual(sorted, [], 'a menu button does not sort');
        });

        test('a sortable header is focusable, sorts on Enter and Space, and reports aria-sort', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('th').hasAttribute('tabindex', '0');
            assert.dom('th').hasAttribute('aria-sort', 'none');
            await triggerKeyEvent('th', 'keydown', 'Enter');
            await triggerKeyEvent('th', 'keydown', ' ');
            await triggerKeyEvent('th', 'keydown', 'Tab');
            assert.strictEqual(sorted.length, 2, 'Enter and Space sort, other keys do not');
        });

        test('the sorted column is marked for its label and assistive tech', async function (assert) {
            tableContext(this.owner, { sortColumns: [{ param: 'name', direction: 'desc' }], handleSort: () => {} });

            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}} @sortable={{true}} @column={{this.column}}>Name</Table::Cell></tr></thead></table>`);

            assert.dom('th').hasClass('is-sorted');
            assert.dom('th').hasAttribute('aria-sort', 'descending');
            assert.dom('.sort-icon').exists({ count: 1 });
            assert.dom('.sort-icon.is-descending').hasText('↓', 'one arrow for the active direction');
        });

        test('an unsortable header is not a control', async function (assert) {
            await render(hbs`<table><thead><tr><Table::Cell @inHead={{true}}>Name</Table::Cell></tr></thead></table>`);
            await click('th');

            assert.dom('th').doesNotHaveAttribute('tabindex');
            assert.dom('th').doesNotHaveAttribute('aria-sort');
            assert.deepEqual(sorted, []);
        });
    });
});
