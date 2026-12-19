import Component from '@glimmer/component';
import { action, set } from '@ember/object';
import { isNewTabClick, shouldOpenFromClick } from '../../utils/row-drawer';

export default class TableRowComponent extends Component {
    /**
     * A plain click on the record's own link opens it the way a click on the row does, so the row is marked before the
     * pane is built. A new-tab click, a link without permission and the row that is open already stay with the link.
     */
    @action onLinkClick(event) {
        const { onOpen, isOpen, row } = this.args;
        if (typeof onOpen !== 'function' || !row || isOpen || isNewTabClick(event)) return;
        const link = event.target?.closest?.('td.sc-cell-link a');
        if (!link || link.matches('[disabled], [aria-disabled="true"], .disabled')) return;
        event.preventDefault();
        event.stopPropagation();
        onOpen(row);
    }

    @action onClick(event) {
        const { onRowClick, onClick, onOpen, onLink, row } = this.args;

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
        } else if (typeof onLink === 'function' && row && !isNewTabClick(event) && event.target?.closest?.('td.sc-cell-link a')) {
            onLink(row);
        }
    }
}
