import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';

/**
 * Font Awesome names the header buttons are registered with, mapped to their Phosphor icon and label key.
 * Anything else falls back to the given name (a Phosphor name) and the button's own help text.
 */
export const HEADER_ICONS = {
    pencil: { icon: 'pencil-simple', label: 'edit' },
    'pencil-alt': { icon: 'pencil-simple', label: 'edit' },
    pen: { icon: 'pencil-simple', label: 'edit' },
    edit: { icon: 'pencil-simple', label: 'edit' },
    'pencil-simple': { icon: 'pencil-simple', label: 'edit' },
    ellipsis: { icon: 'dots-three-bold', label: 'more' },
    'ellipsis-h': { icon: 'dots-three-bold', label: 'more' },
    'dots-three': { icon: 'dots-three-bold', label: 'more' },
    'dots-three-bold': { icon: 'dots-three-bold', label: 'more' },
    times: { icon: 'x', label: 'close' },
    xmark: { icon: 'x', label: 'close' },
    x: { icon: 'x', label: 'close' },
    // cc-review-1 §5: other icon-only header actions are ghost header buttons too (Font Awesome → Phosphor); their label
    // is the action's helpText
    play: { icon: 'play' },
    sync: { icon: 'arrows-clockwise' },
    refresh: { icon: 'arrows-clockwise' },
    download: { icon: 'download-simple' },
    print: { icon: 'printer' },
    copy: { icon: 'copy' },
    'external-link': { icon: 'arrow-square-out' },
    'external-link-alt': { icon: 'arrow-square-out' },
};

export function headerIconFor(name) {
    return HEADER_ICONS[name] ?? null;
}

/**
 * Works both with angle brackets (@icon, @label, @onClick, @disabled, @permission) and as a DropdownButton
 * @buttonComponent (curly args: class, disabled, helpText; the click is handled by the dropdown trigger).
 */
const FALLBACK_LABELS = { edit: 'Edit', more: 'More', close: 'Close' };

export default class LayoutHeaderIconButtonComponent extends Component {
    @service intl;
    @service abilities;

    get known() {
        return headerIconFor(this.args.icon ?? this.args.buttonComponentArgs?.icon);
    }

    get icon() {
        return this.known?.icon ?? this.args.icon ?? this.args.buttonComponentArgs?.icon ?? 'dots-three-bold';
    }

    get label() {
        if (this.args.label) return this.args.label;
        if (this.known?.label) {
            // the console translates these (th: แก้ไข / เพิ่มเติม / ปิด); English when an app has no translation
            const key = `ember-ui.components.layout.resource.panel.header-actions.${this.known.label}`;
            return this.intl.exists?.(key) ? this.intl.t(key) : FALLBACK_LABELS[this.known.label];
        }
        return this.args.helpText ?? this.args.text ?? null;
    }

    /** @size="sm" (or buttonComponentArgs.size): 28x28 for tree rows and table row actions; default 34x34. */
    get isSmall() {
        return (this.args.buttonComponentArgs?.size ?? this.args.size) === 'sm';
    }

    /** Hidden when @visible is false or the user lacks @permission (Part 10, 7 Dec: hide, do not disable). */
    get visible() {
        if (this.args.visible === false) return false;
        return !(this.args.permission && this.abilities.cannot(this.args.permission));
    }

    get isDisabled() {
        return Boolean(this.args.disabled);
    }

    @action click(event) {
        if (this.isDisabled) return;
        const fn = this.args.onClick;
        if (typeof fn === 'function') fn(event);
    }
}
