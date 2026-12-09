import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import { next } from '@ember/runloop';
import faToPhosphor from '../../../utils/fa-to-phosphor';

/** The shared confirm dialog (round 2 M.65). Options keep their old names so every existing caller works:
    title, body, acceptButtonText / declineButtonText, acceptButtonScheme|Type "danger", acceptButtonIcon, icon. */
export default class ModalLayoutsConfirmComponent extends Component {
    @service intl;

    get options() {
        return this.args.options ?? {};
    }

    get isDanger() {
        const o = this.options;
        return [o.acceptButtonScheme, o.acceptButtonType, o.type].includes('danger');
    }

    get safeText() {
        return this.options.declineButtonText ?? this.intl.t('ember-ui.components.confirm.cancel');
    }

    get actionText() {
        return this.options.acceptButtonText ?? this.intl.t('ember-ui.components.confirm.confirm');
    }

    get actionIcon() {
        const icon = this.options.acceptButtonIcon;
        if (icon === false || icon === null) return null;
        if (icon) return faToPhosphor(icon) ?? icon;
        return this.isDanger ? null : 'check';
    }

    get iconName() {
        if (this.options.icon) return faToPhosphor(this.options.icon) ?? this.options.icon;
        if (this.isDanger) return faToPhosphor(this.options.acceptButtonIcon) === 'trash' ? 'trash' : 'warning';
        return 'question';
    }

    /** the safe button has the focus, so Enter right after opening never runs the action */
    @action focusSafe(element) {
        // after the dialog's own focus handling (it runs in next() too)
        next(() => next(() => element.isConnected && element.focus({ preventScroll: true })));
    }
}
