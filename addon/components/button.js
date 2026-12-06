import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { getOwner } from '@ember/application';
import { computed, action } from '@ember/object';
import { not, equal } from '@ember/object/computed';

export default class ButtonComponent extends Component {
    /**
     * Inject abilities service.
     *
     * @memberof ButtonComponent
     */
    @service abilities;

    /**
     * Optional events service for event tracking. Resolved via the owner so
     * host applications that do not register an `events` service still work.
     *
     * @memberof ButtonComponent
     */
    get events() {
        return getOwner(this).lookup('service:events');
    }

    /**
     * Determines if the button should be disabled
     *
     * @var {Boolean}
     */
    @computed('args.{disabled,isLoading}') get isDisabled() {
        const { isLoading, disabled } = this.args;

        return Boolean(disabled || isLoading);
    }

    /**
     * A button whose permission the user lacks is not rendered at all (Part 10 decision, 7 Dec): read-only roles
     * do not see create / delete / import. "Disabled" is kept for actions the user may do but not right now; pass
     * `@disabledReason` to explain why in a tooltip.
     *
     * @var {Boolean}
     */
    get hiddenByPermission() {
        const { permission } = this.args;

        return Boolean(permission) && this.abilities.cannot(permission);
    }

    /**
     * Rendered when `@visible` is not false and the permission (if any) is held.
     *
     * @var {Boolean}
     */
    get shown() {
        return this.args.visible !== false && !this.hiddenByPermission;
    }

    /**
     * Tooltip text: the reason a permitted action is disabled right now, else the help text.
     *
     * @var {String|null}
     */
    get tooltipText() {
        const { disabledReason, helpText } = this.args;
        if (disabledReason && this.isDisabled) {
            return disabledReason;
        }

        return helpText ?? null;
    }

    /**
     * Determines if the button should be disabled
     *
     * @var {Boolean}
     */
    @equal('args.type', 'secondary') isSecondary;

    /**
     * Determines if the button should be disabled
     *
     * @var {Boolean}
     */
    @not('isSecondary') isNotSecondary;

    /**
     * Determines if icon be displayed
     *
     * @var {Boolean}
     */
    @computed('args.{icon,isLoading}') get showIcon() {
        const { icon, isLoading } = this.args;

        return icon && !isLoading;
    }

    /**
     * Setup this component
     *
     * @void
     */
    @action setupComponent() {
        const { onInsert } = this.args;

        if (typeof onInsert === 'function') {
            onInsert();
        }
    }

    /**
     * Dispatches the `onClick` event with all arguments.
     * If button `this.isDisable` then event is not executed.
     *
     * @void
     */
    @action onClick() {
        const { onClick, eventName, eventArgs } = this.args;

        /* istanbul ignore if -- button.hbs sets disabled={{this.isDisabled}} on the button, so a
           disabled one cannot be clicked */
        if (this.isDisabled) {
            return;
        }

        // Trigger analytics event if eventName is provided
        if (eventName && this.events) {
            const args = eventArgs || [];
            this.events.trackEvent(eventName, ...args);
        }

        if (typeof onClick === 'function') {
            onClick(...arguments);
        }
    }
}
