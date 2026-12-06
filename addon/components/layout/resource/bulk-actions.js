import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import permittedActions from '../../../utils/permitted-actions';

/**
 * Bulk actions menu of a table. Actions without the permission are not listed, and the menu itself is not shown when
 * none is left (Part 10, 7 Dec: hide, do not disable).
 */
export default class LayoutResourceBulkActionsComponent extends Component {
    @service abilities;

    get actions() {
        return permittedActions(this.args.actions, this.abilities);
    }
}
