import Component from '@glimmer/component';

const PRIMARY_TYPES = ['primary', 'magic'];
const SECONDARY_IDS = ['import', 'export'];

/**
 * One primary per page (9a-2 review, tables): the first primary button ("ใหม่") keeps it; import / export and any
 * further primary or "magic" button render as secondary (default), the style ส่งออก already had.
 */
export function onePrimary(buttons = []) {
    let primarySeen = false;
    return (buttons ?? []).filter(Boolean).map((button) => {
        if (!PRIMARY_TYPES.includes(button.type)) return button;
        const secondary = SECONDARY_IDS.includes(String(button.id ?? '').toLowerCase()) || primarySeen;
        if (!secondary) {
            primarySeen = true;
            return button;
        }
        return { ...button, type: 'default' };
    });
}

export default class LayoutResourceActionButtonsComponent extends Component {
    get buttons() {
        return onePrimary(this.args.buttons);
    }
}
