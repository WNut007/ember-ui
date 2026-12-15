import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, find, findAll, triggerEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

const ROW = '[data-test-entry-grid-row]';
const names = () => findAll('[data-test-entry-grid-cell="name"]').map((cell) => cell.querySelector('input')?.value ?? cell.textContent.trim());

module('Integration | Component | entry-grid', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.set('columns', [
            { key: 'name', label: 'Name' },
            { key: 'qty', label: 'Qty', align: 'right' },
        ]);
        this.set('rows', [
            { name: 'ส้ม 10', qty: 1 },
            { name: 'กล้วย', qty: 2 },
            { name: 'ส้ม 9', qty: 3 },
        ]);
        this.set('add', () => this.set('rows', [...this.rows, { name: '', qty: 0 }]));
        this.set('remove', (row) =>
            this.set(
                'rows',
                this.rows.filter((item) => item !== row)
            )
        );
        this.set('reorder', (rows) => this.set('rows', rows));
    });

    const TEMPLATE = hbs`
        <p class="outside">x</p>
        <EntryGrid @rows={{this.rows}} @columns={{this.columns}} @readOnly={{this.readOnly}} @fixedRows={{this.fixedRows}} @onAdd={{this.add}} @onRemove={{this.remove}} @onReorder={{this.reorder}} as |row column active|>
            {{#if active}}<input value={{get row column.key}} />{{else}}{{get row column.key}}{{/if}}
        </EntryGrid>
    `;

    test('one row is open at a time and a click outside closes it', async function (assert) {
        await render(TEMPLATE);
        assert.dom('tbody input').doesNotExist();
        await click(findAll(ROW)[1]);
        assert.dom('tr.active input').exists({ count: 2 });
        assert.dom('tr.active input').isFocused();
        await click(findAll(ROW)[2]);
        assert.dom('tr.active').exists({ count: 1 });
        await click('.outside');
        assert.dom('tbody input').doesNotExist();
    });

    test('adding opens the new row; deleting removes the row', async function (assert) {
        await render(TEMPLATE);
        await click('[data-test-entry-grid-add]');
        assert.dom(ROW).exists({ count: 4 });
        assert.dom(findAll(ROW)[3]).hasClass('active');
        await click('[data-test-entry-grid-delete="0"]');
        assert.deepEqual(names(), ['กล้วย', 'ส้ม 9', '']);
    });

    test('a header sorts the rows themselves, the Thai way and by number', async function (assert) {
        await render(TEMPLATE);
        await click('[data-test-entry-grid-head="name"] button');
        assert.deepEqual(names(), ['กล้วย', 'ส้ม 9', 'ส้ม 10']);
        await click('[data-test-entry-grid-head="name"] button');
        assert.deepEqual(
            this.rows.map((row) => row.name),
            ['ส้ม 10', 'ส้ม 9', 'กล้วย']
        );
    });

    test('a dragged row lands before the row it is dropped on', async function (assert) {
        await render(TEMPLATE);
        await triggerEvent(findAll(ROW)[2], 'dragstart');
        await triggerEvent(findAll(ROW)[0], 'dragover');
        assert.dom(findAll(ROW)[0]).hasClass('drop-before');
        await triggerEvent(findAll(ROW)[0], 'drop');
        assert.deepEqual(names(), ['ส้ม 9', 'ส้ม 10', 'กล้วย']);
    });

    test('read-only and fixed rows', async function (assert) {
        this.set('readOnly', true);
        await render(TEMPLATE);
        await click(find(ROW));
        assert.dom('tbody input').doesNotExist();
        assert.dom('[data-test-entry-grid-add]').doesNotExist();
        this.set('readOnly', false);
        this.set('fixedRows', true);
        await click(find(ROW));
        assert.dom('tr.active').exists();
        assert.dom('[data-test-entry-grid-add], [data-test-entry-grid-delete]').doesNotExist();
    });

    test('an empty grid says so', async function (assert) {
        this.set('rows', []);
        await render(TEMPLATE);
        assert.dom('[data-test-entry-grid-empty]').exists();
    });
});
