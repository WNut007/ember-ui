import Component from '@glimmer/component';
import { getOwner } from '@ember/application';
import recordHeading from '../../utils/record-heading';

const field = (label, value) => ({ label, value });

/**
 * The placeholder of a side pane (`@form`: an edit pane). Uneven widths, so it reads as labels and values.
 * `@record`: what the clicked row knows stands in the header at once. `@header={{false}}`: the pane has its own header.
 */
export default class SkeletonPaneComponent extends Component {
    tabs = [1, 2, 3];

    get showHeader() {
        return this.args.header !== false;
    }

    get heading() {
        return recordHeading(getOwner(this), this.args.record);
    }

    sections = [
        { title: '96px', fields: [field('56px', '38%'), field('72px', '52%'), field('48px', '64%'), field('80px', '30%'), field('64px', '46%'), field('72px', '58%')] },
        { title: '120px', fields: [field('72px', '44%'), field('56px', '60%'), field('80px', '36%'), field('64px', '50%')] },
    ];
}
