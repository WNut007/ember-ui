import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import permittedActions from '../../../utils/permitted-actions';

const PRIMARY_TYPES = ['primary', 'magic'];
const SECONDARY_IDS = ['import', 'export'];

/**
 * One primary per page (9a-2 review, tables): the first primary button ("ใหม่") keeps it; import / export and any
 * further primary or "magic" button render as secondary (default), the style ส่งออก already had. The primary one is
 * placed last: it sits at the right end of the toolbar.
 */
export function onePrimary(buttons = []) {
    let primarySeen = false;
    const shown = (buttons ?? []).filter(Boolean).map((button) => {
        if (!PRIMARY_TYPES.includes(button.type)) return button;
        const secondary = SECONDARY_IDS.includes(String(button.id ?? '').toLowerCase()) || primarySeen;
        if (!secondary) {
            primarySeen = true;
            return button;
        }
        return { ...button, type: 'default' };
    });
    const isPrimary = (button) => PRIMARY_TYPES.includes(button.type);
    return [...shown.filter((button) => !isPrimary(button)), ...shown.filter(isPrimary)];
}

export default class LayoutResourceActionButtonsComponent extends Component {
    @service abilities;

    /** The list's own refresh button; a list that passes `@onRefresh` runs it and shows the wait (`@isRefreshing`). */
    isRefresh = (button) => typeof this.args.onRefresh === 'function' && (button.id === 'refresh' || button.icon === 'refresh') && typeof (button.onClick ?? button.fn) === 'function';

    @action refresh(button, ...args) {
        return this.args.onRefresh(button.onClick ?? button.fn, ...args);
    }

    /** Buttons (and dropdown items) the user has the permission for; the rest are not shown (Part 10, 7 Dec). */
    get buttons() {
        return onePrimary(permittedActions(this.args.buttons, this.abilities));
    }
}
