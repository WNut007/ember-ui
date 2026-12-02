import Component from '@glimmer/component';
import { PHOSPHOR_PATHS } from '../utils/phosphor-paths';

/**
 * Phosphor icon, inlined as one SVG path (no icon font, no extra package). Path data: utils/phosphor-paths.js.
 *
 * <PhIcon @name="truck" />              regular weight
 * <PhIcon @name="dots-three-bold" />    other weights by file name
 * <PhIcon @name="x" @size="20" @label="Close" />  @label makes it a labelled image; decorative (aria-hidden) otherwise
 */
export default class PhIconComponent extends Component {
    get path() {
        return PHOSPHOR_PATHS[this.args.name] ?? null;
    }
}
