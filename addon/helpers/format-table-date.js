import Helper from '@ember/component/helper';
import { inject as service } from '@ember/service';
import formatTableDate from '../utils/format-table-date';

/**
 * {{format-table-date value}} → "24 พ.ย. 2026 06:46" (Thai) / "24 Nov 2026 06:46"; null when not a date.
 * {{format-table-date value dateOnly=true}} → "24 พ.ย. 2026".
 */
export default class FormatTableDateHelper extends Helper {
    @service intl;

    compute([value], { dateOnly = false } = {}) {
        return formatTableDate(value, this.intl?.primaryLocale, { dateOnly });
    }
}
