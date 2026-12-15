import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { later, cancel } from '@ember/runloop';
import DelayedFlag from '../utils/delayed-flag';

/**
 * SearchInput — the list/table search box (review fix 7.5).
 *
 *   <SearchInput @value={{@searchQuery}} @onSearch={{@onSearch}} @resultCount={{@data.meta.total}} />
 *
 * @onSearch gets the input event (it reads event.target.value, like the keyup it used to get) (ember-core's controllerSearchTask waits 300 ms after typing stops and
 * restarts on every key, so only the latest query loads). While the search's route refresh runs, the magnifier turns
 * into a spinner and the status reads "กำลังค้นหา…"; afterwards "N รายการ" when @resultCount is known. Feedback
 * follows utils/delayed-flag (shown after 300 ms, kept at least 300 ms). A list that searches without a route
 * transition passes @isSearching instead.
 */
export default class SearchInputComponent extends Component {
    @service router;
    @service hostRouter;
    @service intl;
    @tracked pending = false;
    busy = new DelayedFlag();
    _last = '';
    _fallback = null;
    _limit = null;
    _transitionSinceKey = false;

    constructor() {
        super(...arguments);
        this._last = this.args.value ?? '';
        // inside an engine the app's router is hostRouter; the fallback timer covers a missing router
        this._router = this.hostRouter ?? this.router;
        this._router?.on?.('routeWillChange', this.onRouteWillChange);
        this._router?.on?.('routeDidChange', this.onRouteDidChange);
    }

    get searching() {
        return this.args.isSearching === undefined ? this.pending : Boolean(this.args.isSearching);
    }

    get statusText() {
        if (this.busy.visible) return this.intl.t('ember-ui.components.search-input.searching');
        const { resultCount } = this.args;
        const count = Number(resultCount);
        if (resultCount !== undefined && resultCount !== null && Number.isFinite(count)) {
            return this.intl.t('ember-ui.components.pagination.count', { total: new Intl.NumberFormat('en-US').format(count) });
        }
        return null;
    }

    /** `input`, not keyup: paste, cut, autofill and IME (Thai) input count; arrow keys do not restart the search. */
    @action onInput(event) {
        const value = event?.target?.value ?? '';
        if (value !== this._last) {
            this._last = value;
            this._setPending(true);
            this._transitionSinceKey = false;
            cancel(this._fallback);
            // no route refresh followed (same query, or a list that loads without a transition): stop waiting
            this._fallback = later(() => {
                if (!this._transitionSinceKey) this._setPending(false);
            }, 700);
        }
        if (typeof this.args.onSearch === 'function') this.args.onSearch(event);
    }

    /** Enter searches with what is typed. */
    @action onKeydown(event) {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        if (typeof this.args.onSearch === 'function') this.args.onSearch(event);
    }

    @action onRouteWillChange() {
        if (this.pending) this._transitionSinceKey = true;
    }

    @action onRouteDidChange() {
        if (this.pending && this._transitionSinceKey) this._setPending(false);
    }

    @action syncValue() {
        this._last = this.args.value ?? '';
    }

    @action syncSearching() {
        this.busy.set(this.searching);
    }

    _setPending(value) {
        this.pending = value;
        cancel(this._limit);
        if (value) this._limit = later(() => this._setPending(false), 20000);
        this.busy.set(this.searching);
    }

    willDestroy() {
        super.willDestroy(...arguments);
        this._router?.off?.('routeWillChange', this.onRouteWillChange);
        this._router?.off?.('routeDidChange', this.onRouteDidChange);
        cancel(this._fallback);
        cancel(this._limit);
        this.busy.destroy();
    }
}
