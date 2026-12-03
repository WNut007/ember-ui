import Component from '@glimmer/component';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { next } from '@ember/runloop';

/**
 * DashboardComponent for managing dashboards in an Ember application.
 * It loads the dashboards for its slot, renders the header (title + <Dashboard::Actions>) and the
 * widget grid, and hosts the widget selector panel.
 *
 * @extends Component
 */
export default class DashboardComponent extends Component {
    @service store;
    @service intl;
    @service fetch;
    @service dashboard;

    /** The built-in dashboard is stored under its English name; show it in the user's language. */
    dashboardName = (name) => (name === 'Default Dashboard' && this.intl.exists('component.dashboard.default-dashboard') ? this.intl.t('component.dashboard.default-dashboard') : name);

    /**
     * Creates an instance of DashboardComponent.
     * @memberof DashboardComponent
     */
    // The component always receives an args object, even when the caller passes no arguments.
    constructor(
        owner,
        /* istanbul ignore next */ { defaultDashboardId = 'dashboard', defaultDashboardName = 'Default Dashboard', showPanelWhenZeroWidgets = false, extension = 'core', slot = null } = {}
    ) {
        super(...arguments);
        // reset() queues its store.unloadAll() calls onto the next runloop tick
        // to avoid mutating tracked tags from inside the current render. We
        // mirror that here for loadDashboards.perform() so both happen in the
        // same next-runloop pass IN ORDER (unloads first, then re-query),
        // not interleaved with the synchronous reset().
        this.dashboard.reset();
        next(() => {
            this.dashboard.showPanelWhenZeroWidgets = showPanelWhenZeroWidgets;
            this.dashboard.loadDashboards.perform({ defaultDashboardId, defaultDashboardName, extension, slot });
        });
    }

    /**
     * True when the active dashboard is the virtual system/default record (not persisted).
     * Used to hide edit affordances since save/destroy on these records 404s on the backend.
     */
    get isSystemDashboard() {
        return this.dashboard.currentDashboard?.user_uuid === 'system';
    }

    /**
     * Sets the context for the widget selector panel.
     * @param {Object} widgetSelectorContext - The context object for the widget selector.
     */
    @action setWidgetSelectorPanelContext(widgetSelectorContext) {
        this.widgetSelectorContext = widgetSelectorContext;
    }

    /**
     * Action to handle the addition of a widget.
     * @param {boolean} [state=true] - The state to set for adding a widget.
     */
    // The widget panel closes with an explicit false.
    @action onAddingWidget(/* istanbul ignore next */ state = true) {
        this.dashboard.onAddingWidget(state);
    }
}
