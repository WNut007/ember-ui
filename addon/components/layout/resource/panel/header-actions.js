import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import titleize from 'ember-cli-string-helpers/utils/titleize';
import { headerIconFor } from '../../header-icon-button';
import permittedActions from '../../../../utils/permitted-actions';

/**
 * Header actions of a resource drawer: text buttons (Save, Create ...) as before, then the icon-only buttons
 * (edit, the "more" menu) and the close button as the shared 34x34 header icon buttons (Layout::HeaderIconButton),
 * with a thin divider before close.
 *
 * Phase 3 part 9a.5 (drawerbtn.png): a destructive or locking button (type "danger", or id delete/freeze/lock/
 * suspend) is never a header button. It becomes the last item of the ⋯ menu, after a divider, in red with its icon
 * (a ⋯ menu is added when the drawer has none). The action keeps its own confirm dialog (ResourceActionService
 * delete asks "ลบ…?" / "ย้อนกลับไม่ได้"). Order: [labelled actions] · edit · ⋯ · | · close.
 */
const DESTRUCTIVE_IDS = ['delete', 'remove', 'freeze', 'lock', 'suspend', 'archive'];

export function isDestructiveButton(button) {
    if (!button || button.component || button.items) return false;
    return button.type === 'danger' || DESTRUCTIVE_IDS.includes(String(button.id ?? '').toLowerCase());
}

export default class LayoutResourcePanelHeaderActionsComponent extends Component {
    @service intl;
    @service abilities;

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

    /** Action buttons and their menu items the user has the permission for; the rest are not shown (Part 10). */
    get buttons() {
        return permittedActions(this.args.actionButtons, this.abilities);
    }

    get headerButtons() {
        return this.buttons.filter((button) => !isDestructiveButton(button));
    }

    can(permission) {
        if (!permission) return true;
        try {
            return this.abilities.can(permission);
        } catch {
            return true;
        }
    }

    /** Destructive buttons as menu items: red, with their icon, hidden without the permission. */
    get destructiveItems() {
        return this.buttons
            .filter(isDestructiveButton)
            .filter((button) => button.visible !== false && this.can(button.permission))
            .map((button) => ({
                text: button.text ?? button.label ?? this.intl.t('common.delete'),
                icon: button.icon ?? 'trash',
                fn: button.perform?.perform ? () => button.perform.perform() : (button.fn ?? button.onClick),
                disabled: button.disabled,
                class: 'sc-dd-item-danger',
                destructive: true,
            }));
    }

    /** Buttons with text, components and unknown icons: rendered by Layout::Resource::ActionButtons as before. */
    get otherButtons() {
        return this.headerButtons.filter((button) => !this.isIconButton(button));
    }

    /** Icon-only buttons (edit, more): the shared header icon buttons; destructive actions close the ⋯ menu. */
    get iconButtons() {
        const icons = this.headerButtons.filter((button) => this.isIconButton(button)).map((button) => ({ ...button, icon: button.items && !button.icon ? 'ellipsis-h' : button.icon }));
        const danger = this.destructiveItems;
        if (!danger.length) return icons;

        const menuIndex = icons.findIndex((button) => Array.isArray(button.items));
        if (menuIndex === -1) {
            return [...icons, { id: 'more', icon: 'ellipsis-h', helpText: this.intl.t('common.more-actions'), renderInPlace: true, items: danger }];
        }
        const menu = icons[menuIndex];
        const items = (menu.items ?? []).filter(Boolean);
        const merged = { ...menu, items: items.length ? [...items, { separator: true }, ...danger] : danger };
        return icons.map((button, index) => (index === menuIndex ? merged : button));
    }

    get hasActionsBeforeClose() {
        return Boolean(this.args.saveTask) || this.buttons.length > 0 || Boolean(this.args.hasLeadingActions);
    }
}
