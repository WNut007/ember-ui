import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import { tracked } from '@glimmer/tracking';

/** Minimal `dashboard` service: tracked state plus spy tasks (the full contract is covered by dashboard-test). */
class DashboardStubService extends Service {
    calls = [];

    @tracked dashboards = [];
    @tracked currentDashboard = null;
    @tracked isEditingDashboard = false;

    currentWidgetSourceDashboardId = 'widget-source-dashboard';

    selectDashboard = { perform: (...args) => this.calls.push({ method: 'selectDashboard', args }) };
}

module('Integration | Component | dashboard/actions', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.owner.register('service:dashboard', DashboardStubService);
        this.dashboardService = this.owner.lookup('service:dashboard');
        const main = { id: 'dashboard', name: 'Default Dashboard', user_uuid: 'system', widgets: [] };
        this.dashboardService.dashboards = [main, { id: 'mine', name: 'Mine', user_uuid: 'user_1', widgets: [] }];
        this.dashboardService.currentDashboard = main;
    });

    test('compact: the switcher is an icon button without text, and still switches dashboards', async function (assert) {
        await render(hbs`<Dashboard::Actions @extension="core" @compact={{true}} />`);

        assert.dom('.fleetbase-dashboard-actions-group').hasClass('is-compact');
        const [switcher] = findAll('.ember-basic-dropdown-trigger');
        assert.strictEqual(switcher.textContent.trim(), '', 'no dashboard name text in compact mode');
        assert.dom('.sc-dashboard-actions-icon').exists({ count: 2 }, 'switcher and ⋯ are icon buttons');

        await click(switcher);
        await click(findAll('.next-dd-item')[1]);
        const call = this.dashboardService.calls.find((c) => c.method === 'selectDashboard');
        assert.strictEqual(call?.args[0].id, 'mine');
    });

    test('full: the switcher shows the current dashboard name', async function (assert) {
        await render(hbs`<Dashboard::Actions @extension="core" />`);

        assert.dom('.fleetbase-dashboard-actions-group').doesNotHaveClass('is-compact');
        const name = findAll('.ember-basic-dropdown-trigger')[0].textContent.trim();
        assert.ok(/default/i.test(name), `the current dashboard name is shown (${name})`);
    });
});
