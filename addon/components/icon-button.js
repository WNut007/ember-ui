import Component from '@glimmer/component';
import { action } from '@ember/object';

const SIZES = ['sm', 'md', 'lg'];
const VARIANTS = ['default', 'ghost', 'primary', 'danger'];

/**
 * Icon-only button, the one shape for the whole console: square, 2px corners, 16px icon (sc-ui.css .sc-icon-btn).
 *
 *   <IconButton @icon="pencil-simple" @label="แก้ไข" @onClick={{this.edit}} />
 *   @size     sm 30x30 (row actions, chips) | md 38x38 (headers, toolbars, search bars; default) | lg 40x40 (map controls)
 *   @variant  default | ghost | primary | danger
 *   @active   pressed / selected state (accent background and icon)
 *   @icon     a Phosphor or FontAwesome name (mapped through utils/icon-names.js)
 *   @label    required: aria-label and the chip tooltip (data-sc-tooltip, see utils/sc-tooltip.js)
 */
export default class IconButtonComponent extends Component {
    get size() {
        return SIZES.includes(this.args.size) ? this.args.size : 'md';
    }

    get variant() {
        return VARIANTS.includes(this.args.variant) ? this.args.variant : 'default';
    }

    get tooltip() {
        return this.args.tooltip === false ? null : this.args.label;
    }

    @action click(event) {
        if (this.args.disabled) return;
        this.args.onClick?.(event);
    }
}
