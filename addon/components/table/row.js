import Component from '@glimmer/component';
import { action, set } from '@ember/object';
import { shouldOpenFromClick } from '../../utils/row-drawer';

export default class TableRowComponent extends Component {
    @action onClick(event) {
        const { onRowClick, onClick, onOpen, row } = this.args;

        set(event, 'row', row);

        if (typeof onRowClick === 'function') {
            onRowClick(row);
        }

        if (typeof onClick === 'function') {
            onClick(event, row);
        }

        // 9b: a click on the row itself (not a checkbox, link, button or menu) opens the record's drawer
        if (typeof onOpen === 'function' && row && shouldOpenFromClick(event)) {
            onOpen(row);
        }
    }
}
