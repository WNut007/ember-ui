import Component from '@glimmer/component';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';

/**
 * The dashboard switcher, the ⋯ menu (create / edit layout / add widgets / delete) and the save button while editing.
 * Rendered by <Dashboard> in its header bar, and by a page that draws its own header instead (the fleet-ops overview):
 * `@compact` turns the switcher into an icon button.
 *
 * <Dashboard::Actions @extension="core" />
 * <Dashboard::Actions @extension="core" @compact={{true}} />
 */
export default class DashboardActionsComponent extends Component {
    @service intl;
    @service notifications;
    @service modalsManager;
    @service dashboard;

    /** The built-in dashboard is stored under its English name; show it in the user's language. */
    dashboardName = (name) => (name === 'Default Dashboard' && this.intl.exists('component.dashboard.default-dashboard') ? this.intl.t('component.dashboard.default-dashboard') : name);

    /** The virtual system/default dashboard (not persisted): no edit affordances, save/destroy would 404. */
    get isSystemDashboard() {
        return this.dashboard.currentDashboard?.user_uuid === 'system';
    }

    get currentName() {
        const name = this.dashboard.currentDashboard?.name;
        return name ? this.dashboardName(name) : this.intl.t('component.dashboard.select-dashboard');
    }

    @action selectDashboard(dashboard) {
        this.dashboard.selectDashboard.perform(dashboard);
    }

    @action createDashboard(dashboard, options = {}) {
        this.modalsManager.show('modals/create-dashboard', {
            title: this.intl.t('component.dashboard.create-a-new-dashboard'),
            acceptButtonText: this.intl.t('component.dashboard.confirm-create-dashboard'),
            confirm: async (modal, done) => {
                modal.startLoading();

                const { name } = modal.getOptions();

                await this.dashboard.createDashboard.perform(name, {
                    extension: this.args.extension,
                    options: {
                        widget_source_dashboard_id: this.dashboard.currentWidgetSourceDashboardId,
                    },
                });
                done();
            },
            ...options,
        });
    }

    // The only call site passes the dashboard and nothing else.
    @action deleteDashboard(dashboard, /* istanbul ignore next */ options = {}) {
        if (this.dashboard.dashboards?.length === 1) {
            return this.notifications.error(this.intl.t('component.dashboard.you-cannot-delete-this-dashboard'));
        }

        this.modalsManager.confirm({
            title: this.intl.t('component.dashboard.are-you-sure-you-want-delete-dashboard', { dashboardName: dashboard.name }),
            acceptButtonScheme: 'danger',
            confirm: async (modal, done) => {
                modal.startLoading();
                await this.dashboard.deleteDashboard.perform(dashboard);
                done();
            },
            ...options,
        });
    }

    @action onAddingWidget(state) {
        this.dashboard.onAddingWidget(state);
    }

    @action onChangeEdit(state) {
        this.dashboard.onChangeEdit(state);
    }
}
