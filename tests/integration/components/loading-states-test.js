import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, settled } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import Evented from '@ember/object/evented';
import openingRecord from '@fleetbase/ember-ui/utils/opening-record';

const ORDER = { public_id: 'order_x1Y2', tracking: 'FLB-1024', customer_name: 'ACME' };

module('Integration | Component | loading states', function (hooks) {
    setupRenderingTest(hooks);

    hooks.afterEach(function () {
        openingRecord.routeDidChange();
        openingRecord.record = null;
        openingRecord.completing = null;
    });

    test('the clicked row is marked at once, with the spinner on its link cell, until the action answers', async function (assert) {
        let answer;
        this.rows = [ORDER, { public_id: 'order_z9' }];
        this.columns = [
            { label: 'Type', valuePath: 'type' },
            { label: 'ID', valuePath: 'public_id', cellComponent: 'table/cell/anchor', action: () => new Promise((resolve) => (answer = resolve)) },
        ];
        await render(hbs`<Table @rows={{this.rows}} @columns={{this.columns}} />`);
        await click('tbody tr:first-child td:first-child');

        assert.dom('tbody tr:first-child').hasClass('is-opening');
        assert.dom('tbody tr:first-child').hasAttribute('aria-busy', 'true');
        assert.dom('tbody tr:first-child td.sc-cell-link').exists({ count: 1 });
        assert.dom('tbody tr:last-child').doesNotHaveClass('is-opening');

        answer();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await settled();
        assert.dom('tbody tr:first-child').doesNotHaveClass('is-opening');
    });

    test('the record link marks the row before its action runs; a second click on another row takes over', async function (assert) {
        const opened = [];
        this.rows = [ORDER, { public_id: 'order_z9' }];
        this.columns = [{ label: 'ID', valuePath: 'public_id', cellComponent: 'table/cell/anchor', action: (row) => opened.push(row.public_id) }];
        await render(hbs`<Table @rows={{this.rows}} @columns={{this.columns}} />`);
        const links = this.element.querySelectorAll('tbody td.sc-cell-link a');

        links[0].click();
        assert.true(openingRecord.isOpening(ORDER), 'marked in the click itself');
        assert.deepEqual(opened, [], 'the pane is built after the row is painted');
        links[1].click();
        await settled();
        assert.deepEqual(opened, ['order_z9'], 'opened once, and only the row clicked last');
    });

    test('a second table on the page can go without taking the route listeners of the first', async function (assert) {
        // the app's router keeps its listeners with Ember's events
        this.owner.unregister('service:host-router');
        this.owner.register('service:host-router', class extends Service.extend(Evented) {});
        this.rows = [ORDER];
        this.columns = [{ label: 'ID', valuePath: 'public_id' }];
        this.both = true;
        await render(hbs`<Table @rows={{this.rows}} @columns={{this.columns}} />{{#if this.both}}<Table @rows={{this.rows}} @columns={{this.columns}} />{{/if}}`);
        this.set('both', false);
        await settled();

        openingRecord.mark(ORDER);
        this.owner.lookup('service:host-router').trigger('routeDidChange');
        assert.strictEqual(openingRecord.record, null, 'the table that is left still follows the route');
    });

    test('a refresh button keeps its label and is not disabled; a second click does nothing', async function (assert) {
        let clicks = 0;
        this.onClick = () => clicks++;
        await render(hbs`<Button @icon="refresh" @text="Refresh" @isBusy={{this.busy}} @isLoading={{this.loading}} @onClick={{this.onClick}} />`);
        await click('button');

        this.set('busy', true);
        assert.dom('[data-test-button-busy]').exists();
        assert.dom('button').hasText('Refresh');
        assert.dom('button').isNotDisabled();
        await click('button');
        assert.strictEqual(clicks, 1);

        this.setProperties({ busy: false, loading: true });
        assert.dom('[data-test-button-busy]').exists('@isLoading on a refresh button looks the same');
    });

    test('the refresh button of a list shows the wait until its handler answers', async function (assert) {
        let answer;
        this.columns = [{ label: 'ID', valuePath: 'public_id' }];
        this.buttons = [{ icon: 'refresh', class: 'test-refresh', onClick: () => new Promise((resolve) => (answer = resolve)) }];
        this.data = Object.assign([ORDER], { meta: { total: 1 } });
        await render(hbs`<Layout::Resource::Tabular @title="Orders" @columns={{this.columns}} @data={{this.data}} @actionButtons={{this.buttons}} />`);
        await click('button.test-refresh');
        assert.dom('[data-test-button-busy]').exists();

        answer();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await settled();
        assert.dom('[data-test-button-busy]').doesNotExist();
    });

    test('the pager says it is loading where the count stands', async function (assert) {
        this.meta = { total: 120, last_page: 3 };
        this.set('reloading', true);
        await render(hbs`<Pagination @meta={{this.meta}} @currentPage={{1}} @isReloading={{this.reloading}} />`);
        assert.dom('[data-test-pagination-loading] .sc-spinner').exists();
        assert.dom('[data-test-pagination-total]').doesNotExist();

        this.set('reloading', false);
        assert.dom('[data-test-pagination-total]').containsText('120');
    });

    test('the skeleton of a pane shows what the row knows, and only the body is grey', async function (assert) {
        this.order = ORDER;
        await render(hbs`<Skeleton::Pane @record={{this.order}} />`);
        assert.dom('[data-test-skeleton-title]').hasText('FLB-1024');
        assert.dom('[data-test-skeleton-title]').hasClass('is-code');
        assert.dom('[data-test-skeleton-subtitle]').hasText('ACME');
        assert.dom('[data-test-loading-tag]').exists();
        assert.dom('[data-test-skeleton-photo]').doesNotExist();
        assert.dom('[data-test-skeleton-field]').exists();
    });

    test('the header of an open pane has the spinner instead of the status while its record is completed', async function (assert) {
        this.order = ORDER;
        let answer;
        openingRecord.complete(ORDER, new Promise((resolve) => (answer = resolve)));
        await render(hbs`
            <Layout::Resource::Panel::Identity @resource={{this.order}} @title="FLB-1024" @status="created">
                <:meta><span data-test-chip></span></:meta>
            </Layout::Resource::Panel::Identity>`);
        assert.dom('[data-test-loading-tag]').exists();
        assert.dom('[data-test-drawer-header-status]').doesNotExist();
        assert.dom('[data-test-drawer-header-known]').hasText('ACME');

        answer();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await settled();
        assert.dom('[data-test-loading-tag]').doesNotExist();
        assert.dom('[data-test-drawer-header-status]').exists();
        assert.dom('[data-test-chip]').exists();
    });
});
