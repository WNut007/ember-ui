import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { inject as service } from '@ember/service';
import { getOwner } from '@ember/application';
import { action } from '@ember/object';
import permittedActions from '../utils/permitted-actions';

export default class DropdownButtonComponent extends Component {
    @service abilities;

    // Optional events service; undefined when the host app does not register one.
    get events() {
        return getOwner(this).lookup('service:events');
    }
    /* istanbul ignore next -- the constructor assigns this before anything reads it. */
    @tracked type = 'default';
    /* istanbul ignore next -- the constructor assigns this before anything reads it. */
    @tracked buttonSize = 'md';
    /* istanbul ignore next -- the constructor assigns this before anything reads it. */
    @tracked buttonComponentArgs = {};
    @tracked _onInsertFired = false;
    /* istanbul ignore next -- the constructor assigns this before anything reads it. */
    @tracked disabled = false;

    /**
     * Creates an instance of DropdownButtonComponent.
     * @param {ApplicationInstance} owner
     * @param {Object} { type = 'default', size = 'md', buttonComponentArgs = {}}
     * @memberof DropdownButtonComponent
     */
    constructor(owner, { type = 'default', size = 'md', buttonComponentArgs = {}, disabled = false }) {
        super(...arguments);

        this.type = type;
        this.buttonSize = size;
        this.buttonComponentArgs = buttonComponentArgs;
        this.disabled = disabled;
    }

    /**
     * Without the permission the dropdown is not rendered (Part 10 decision, 7 Dec: hide, do not disable).
     */
    get hiddenByPermission() {
        const { permission } = this.args;

        return Boolean(permission) && this.abilities.cannot(permission);
    }

    get shown() {
        return this.args.visible !== false && !this.hiddenByPermission;
    }

    /** `@items` without the ones whose permission the user lacks. */
    get permittedItems() {
        return permittedActions(this.args.items, this.abilities);
    }

    @action onRegisterAPI(dropdown) {
        if (typeof this.args.registerAPI === 'function') {
            this.args.registerAPI(dropdown);
        }
    }

    /**
     * Tracking hangs off `@onOpen`, which ember-basic-dropdown fires for EVERY open however it
     * was reached. The previous approach monkey-patched `dropdown.actions.open`, but the
     * trigger calls `toggle`, which closes over the original `open` internally — so an
     * ordinary user click was never tracked, only a programmatic `api.actions.open()`.
     */
    @action onOpen() {
        const { eventName, eventArgs, onOpen } = this.args;

        if (eventName && this.events) {
            this.events.trackEvent(eventName, ...(eventArgs || []));
        }

        if (typeof onOpen === 'function') {
            return onOpen(...arguments);
        }
    }

    @action onTriggerInsert() {
        if (typeof this.args.onTriggerInsert === 'function') {
            this.args.onTriggerInsert(...arguments);
        }

        // Fallback for insert, when `renderInPlace=false` Trigger becomes whole node
        /* istanbul ignore else -- onInsert is only ever reached from here, so _onInsertFired is
           still false at this point and the condition is always true */
        if (this.args.renderInPlace === true || this._onInsertFired === false) {
            this.onInsert(...arguments);
        }
    }

    @action onButtonInsert() {
        if (typeof this.args.onButtonInsert === 'function') {
            this.args.onButtonInsert(...arguments);
        }
    }

    @action onInsert() {
        if (typeof this.args.onInsert === 'function') {
            this.args.onInsert(...arguments);
        }

        this._onInsertFired = true;
    }

    @action onArgsChanged(el, [disabled = false, buttonComponentArgs = {}]) {
        this.buttonComponentArgs = buttonComponentArgs;
        this.disabled = disabled;
    }
}
