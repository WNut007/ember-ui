import Component from '@glimmer/component';
import { action } from '@ember/object';
import phosphorNameFor from '../utils/fa-to-phosphor';
import { PHOSPHOR_PATHS } from '../utils/phosphor-paths';

const SIZES = ['sm', 'md', 'lg'];
const VARIANTS = ['default', 'ghost', 'primary', 'danger'];

/**
 * Icon-only button, the one shape for the whole console: square, 4px corners (sc-ui.css .sc-icon-btn).
 *
 *   <IconButton @icon="pencil-simple" @label="แก้ไข" @onClick={{this.edit}} />
 *   @size     sm 28x28 (row actions, chips) | md 34x34 (headers, toolbars, search bars; default) | lg 40x40 (map controls)
 *   @variant  default | ghost | primary | danger
 *   @active   pressed / selected state (accent background and icon)
 *   @icon     a Phosphor name, or a FontAwesome name (mapped through utils/fa-to-phosphor.js)
 *   @label    required: aria-label and the chip tooltip (data-sc-tooltip, see utils/sc-tooltip.js)
 */
export default class IconButtonComponent extends Component {
    get size() {
        return SIZES.includes(this.args.size) ? this.args.size : 'md';
    }

    get variant() {
        return VARIANTS.includes(this.args.variant) ? this.args.variant : 'default';
    }

    get icon() {
        const name = this.args.icon;
        if (PHOSPHOR_PATHS[name]) return name;
        return phosphorNameFor(name) ?? name;
    }

    get iconSize() {
        return this.size === 'sm' ? 16 : 18;
    }

    get tooltip() {
        return this.args.tooltip === false ? null : this.args.label;
    }

    @action click(event) {
        if (this.args.disabled) return;
        this.args.onClick?.(event);
    }
}
