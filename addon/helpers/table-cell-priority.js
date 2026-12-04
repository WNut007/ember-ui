import Helper from '@ember/component/helper';
import { inject as service } from '@ember/service';
import { isBlank } from '@ember/utils';
import smartHumanize from '../utils/smart-humanize';

export const PRIORITY_LEVELS = ['low', 'medium', 'high', 'critical'];
const ALIASES = { normal: 'medium', moderate: 'medium', urgent: 'critical', highest: 'critical', lowest: 'low' };

/** Table::Cell::Priority: { level, label, empty } — level is one of low / medium / high / critical, or null. */
export default class TableCellPriorityHelper extends Helper {
    @service intl;

    compute([value]) {
        if (isBlank(value)) return { level: null, label: '—', empty: true };
        const key = String(value).trim().toLowerCase();
        const level = PRIORITY_LEVELS.includes(key) ? key : (ALIASES[key] ?? null);
        if (!level) return { level: null, label: smartHumanize(String(value)), empty: false };
        const id = `common.priority-${level}`;
        const label = this.intl?.exists?.(id) ? this.intl.t(id) : smartHumanize(level);
        return { level, label, empty: false };
    }
}
