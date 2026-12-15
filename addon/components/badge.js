import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { humanize } from 'ember-cli-string-helpers/helpers/humanize';
import statusCategory from '../utils/status-category';

const BADGE_SIZE_CLASS = {
    xxs: 'status-badge-xxs',
    xs: 'status-badge-xs',
    sm: 'status-badge-sm',
    lg: 'status-badge-lg',
};

const BADGE_ICON_SIZE = {
    xxs: '2xs',
    xs: 'xs',
    sm: 'xs',
    lg: 'sm',
};

const THAI = /[\u0E00-\u0E7F]/;

export default class BadgeComponent extends Component {
    @service intl;

    /**
     * Text shown in the badge. A status value with a translation under
     * `ember-ui.status.<value>` is shown translated, anything else is humanized.
     */
    get displayText() {
        const value = this.args.text || this.args.status;
        if (typeof value === 'string' && value.length) {
            const key = `ember-ui.status.${value
                .trim()
                .toLowerCase()
                .replace(/[\s-]+/g, '_')}`;
            if (this.intl?.exists?.(key)) {
                return this.intl.t(key);
            }
        }
        return humanize([`${value}`]);
    }

    /** Thai labels are set in Anuphan 12px; Latin ones in the mono uppercase tag style. */
    get isThai() {
        const shown = this.args.disableHumanize ? this.args.text || this.args.status : this.displayText;
        if (typeof shown === 'string' && shown.length) return THAI.test(shown);
        return String(this.intl?.primaryLocale ?? '').startsWith('th');
    }

    /** pending | progress | complete | closed | over | neutral — from @type when it names one, else from the status. */
    get category() {
        const fromType = statusCategory(this.args.type);
        return fromType !== 'neutral' ? fromType : statusCategory(this.args.status);
    }

    get sizeClass() {
        return BADGE_SIZE_CLASS[this.args.size];
    }

    get iconSize() {
        return this.args.iconSize ?? BADGE_ICON_SIZE[this.args.size] ?? 'xs';
    }
}
