import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

const TOTAL = '[data-test-pagination-total]';
const PAGE = '[data-test-pagination-page]';
const PREVIOUS = '[data-test-pagination-previous]';
const NEXT = '[data-test-pagination-next]';

module('Integration | Component | pagination', function (hooks) {
    setupRenderingTest(hooks);

    let changes;

    hooks.beforeEach(function () {
        changes = [];
        this.set('meta', { current_page: 1, last_page: 26, total: 1284 });
        this.set('currentPage', 1);
        this.set('onPageChange', (page) => changes.push(page));
    });

    const TEMPLATE = hbs`<Pagination @meta={{this.meta}} @currentPage={{this.currentPage}} @isLoading={{this.isLoading}} @onPageChange={{this.onPageChange}} />`;

    test('the first page shows the total, the page and only "next"', async function (assert) {
        await render(TEMPLATE);

        assert.dom(TOTAL).hasText('1,284 records in all');
        assert.dom(`${TOTAL} .pager-number`).hasText('1,284', 'the number is in mono');
        assert.dom(PAGE).hasText('Page 1 / 26');
        assert.dom(PREVIOUS).doesNotExist();
        assert.dom(NEXT).hasText('Next');
    });

    test('a page in the middle offers both steps and reports them', async function (assert) {
        this.set('currentPage', 3);
        await render(TEMPLATE);

        await click(PREVIOUS);
        await click(NEXT);
        assert.deepEqual(changes, [2, 4]);
    });

    test('the last page offers no "next"', async function (assert) {
        this.set('currentPage', 26);
        await render(TEMPLATE);

        assert.dom(PAGE).hasText('Page 26 / 26');
        assert.dom(NEXT).doesNotExist();
        assert.dom(PREVIOUS).exists();
    });

    test('a single page offers no steps', async function (assert) {
        this.set('meta', { current_page: 1, last_page: 1, total: 7 });
        await render(TEMPLATE);

        assert.dom(TOTAL).hasText('7 records in all');
        assert.dom(PAGE).hasText('Page 1 / 1');
        assert.dom(PREVIOUS).doesNotExist();
        assert.dom(NEXT).doesNotExist();
    });

    test('without @currentPage it follows its own clicks, then the meta', async function (assert) {
        await render(hbs`<Pagination @meta={{this.meta}} @onPageChange={{this.onPageChange}} />`);
        await click(NEXT);

        assert.dom(PAGE).hasText('Page 2 / 26');
        assert.deepEqual(changes, [2]);
    });

    test('@currentPage going back to 1 (a new search) moves the pager back', async function (assert) {
        this.set('currentPage', 4);
        await render(TEMPLATE);
        await click(NEXT);
        this.set('currentPage', 1);

        assert.dom(PAGE).hasText('Page 1 / 26');
    });

    test('the steps wait while a page is loading', async function (assert) {
        this.setProperties({ currentPage: 2, isLoading: true });
        await render(TEMPLATE);

        assert.dom(PREVIOUS).isDisabled();
        assert.dom(NEXT).isDisabled();
    });

    test('a list without a meta counts its rows; nothing at all is zero', async function (assert) {
        await render(hbs`<Pagination @count={{12}} />`);
        assert.dom(TOTAL).hasText('12 records in all');

        await render(hbs`<Pagination />`);
        assert.dom(TOTAL).hasText('0 records in all');
        assert.dom(PAGE).hasText('Page 1 / 1');
    });
});
