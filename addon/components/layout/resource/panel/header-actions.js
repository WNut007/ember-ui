import Component from '@glimmer/component';
import titleize from 'ember-cli-string-helpers/utils/titleize';
import { headerIconFor } from '../../header-icon-button';

/**
 * Header actions of a resource drawer: text buttons (Save, Create ...) as before, then the icon-only buttons
 * (edit, the "more" menu) and the close button as the shared 34x34 header icon buttons (Layout::HeaderIconButton),
 * with a thin divider before close.
 */
export default class LayoutResourcePanelHeaderActionsComponent extends Component {
    get modelName() {
        if (this.args.modelName) return this.args.modelName;
        const model = this.args.resource;
        const modelName = model?.constructor?.modelName ?? model?._internalModel?.modelName;
        if (!modelName) {
            return 'Resource';
        }

        const normalized = modelName.replace(/[-_]/g, ' ');
        return titleize(normalized);
    }

    isIconButton(button) {
        return Boolean(button && !button.component && !(button.text ?? button.label) && (headerIconFor(button.icon) || (button.items && !button.icon)));
    }

    get buttons() {
        return (this.args.actionButtons ?? []).filter(Boolean);
    }

    /** Buttons with text, components and unknown icons: rendered by Layout::Resource::ActionButtons as before. */
    get otherButtons() {
        return this.buttons.filter((button) => !this.isIconButton(button));
    }

    /** Icon-only buttons (edit, more): the shared header icon buttons. */
    get iconButtons() {
        return this.buttons.filter((button) => this.isIconButton(button)).map((button) => ({ ...button, icon: button.items && !button.icon ? 'ellipsis-h' : button.icon }));
    }

    get hasActionsBeforeClose() {
        return Boolean(this.args.saveTask) || this.buttons.length > 0 || Boolean(this.args.hasLeadingActions);
    }
}
