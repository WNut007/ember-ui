import Component from '@glimmer/component';
import FontAwesomeIcon from '@fortawesome/ember-fontawesome/components/fa-icon';
import { findIconDefinition } from '@fortawesome/fontawesome-svg-core';
import phosphorNameFor from '../utils/fa-to-phosphor';
import { PHOSPHOR_PATHS } from '../utils/phosphor-paths';

/**
 * <FaIcon> for the whole console: renders the Phosphor icon mapped to the FontAwesome name (utils/fa-to-phosphor.js,
 * regular weight) as one inline SVG, with FontAwesome's own classes (svg-inline--fa, fa-sm, fa-spin, fa-fw, …) so
 * existing sizing and layout stay the same. Names without a mapping render the original FontAwesome icon.
 * Overrides @fortawesome/ember-fontawesome's component through ember-ui's app tree (package.json ember-addon.after).
 */
export default class FaIconComponent extends Component {
    FontAwesomeIcon = FontAwesomeIcon;

    get phosphorName() {
        if (this.args.mask || this.args.symbol) return null;
        if (this.args.prefix === 'fab') return null; // brand logos stay FontAwesome
        // Aliases (home, sliders-h, …) are looked up under FontAwesome's canonical name too (house, sliders, …).
        const name = phosphorNameFor(this.args.icon) ?? phosphorNameFor(this.faName);
        return name && PHOSPHOR_PATHS[name] ? name : null;
    }

    get path() {
        return PHOSPHOR_PATHS[this.phosphorName];
    }

    /** FontAwesome's canonical name (aliases such as times, save, info-circle resolve to xmark, floppy-disk, circle-info), as FontAwesome's own component would print it. */
    get faName() {
        const icon = this.args.icon;
        const name = Array.isArray(icon) ? icon[icon.length - 1] : (icon?.iconName ?? icon);
        const prefix = Array.isArray(icon) ? icon[0] : (this.args.prefix ?? 'fas');
        try {
            return findIconDefinition({ prefix, iconName: name })?.iconName ?? name;
        } catch {
            return name;
        }
    }

    get classNames() {
        const a = this.args;
        return [
            'svg-inline--fa',
            'sc-ph-fa',
            `fa-${this.faName}`,
            a.size && `fa-${a.size}`,
            a.spin && 'fa-spin',
            a.pulse && 'fa-pulse',
            a.fixedWidth && 'fa-fw',
            a.border && 'fa-border',
            a.listItem && 'fa-li',
            a.rotation && `fa-rotate-${a.rotation}`,
            a.pull && `fa-pull-${a.pull}`,
            (a.flip === 'horizontal' || a.flip === 'both') && 'fa-flip-horizontal',
            (a.flip === 'vertical' || a.flip === 'both') && 'fa-flip-vertical',
        ]
            .filter(Boolean)
            .join(' ');
    }
}
