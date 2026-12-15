import Component from '@glimmer/component';
import { BOOTSTRAP_ICONS } from '../utils/bootstrap-icons';
import { resolveIconName } from '../utils/icon-names';

/**
 * Icon drawn inline as SVG from Bootstrap Icons 1.11.3 (utils/bootstrap-icons.js). Callers keep the Phosphor names they
 * always passed; utils/icon-names.js maps them, and also takes FontAwesome and Bootstrap names.
 *
 * <PhIcon @name="truck" />
 * <PhIcon @name="x" @size="20" @label="Close" />  @label makes it a labelled image; decorative (aria-hidden) otherwise
 */
export default class PhIconComponent extends Component {
    get iconName() {
        return resolveIconName(this.args.name);
    }

    get shapes() {
        return BOOTSTRAP_ICONS[this.iconName] ?? null;
    }
}
