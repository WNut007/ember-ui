import Component from '@glimmer/component';
import { getOwner } from '@ember/application';
import openingRecord from '../../../../utils/opening-record';
import recordHeading from '../../../../utils/record-heading';

export default class LayoutResourcePanelIdentityComponent extends Component {
    /** The record is still on its way (`@isLoading`, or opened with the light record of a list row). */
    get isLoading() {
        return Boolean(this.args.isLoading) || openingRecord.isCompleting(this.args.resource);
    }

    /** While it loads: what the row knows (number, customer), in the places the real header uses. */
    get heading() {
        return this.isLoading ? recordHeading(getOwner(this), this.args.resource) : null;
    }
}
