import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { queueResizerHeight } from '../../../utils/table-resizer-heights';

export default class TableCellResizerComponent extends Component {
    @tracked tableCellNode;
    @tracked resizerNode;
    @tracked x;
    @tracked w;

    @action setupComponent(resizerNode) {
        const { parentNode } = resizerNode;

        this.resizerNode = resizerNode;
        this.tableCellNode = parentNode;
        this.setupResizerNode(resizerNode);
        this.setupTableCellNode(parentNode);
    }

    @action setupTableCellNode(tableCellNode) {
        tableCellNode.style.position = 'sticky';
        tableCellNode.setAttribute('nowrap', '');
    }

    @action setupResizerNode(resizerNode) {
        const table = this.getOwnerTable(resizerNode);

        if (table) {
            // Measured once per table after render, not here (that was one forced layout per column).
            queueResizerHeight(table, resizerNode);
        }
    }

    @action getOwnerTable(resizerNode) {
        while (resizerNode) {
            resizerNode = resizerNode.parentNode;

            if (resizerNode && typeof resizerNode.tagName === 'string' && resizerNode.tagName.toLowerCase() === 'table') {
                return resizerNode;
            }
        }

        return undefined;
    }

    @action onMouseDown(e) {
        this.resizerNode.classList.add('resizing');
        this.x = e.clientX;

        const styles = window.getComputedStyle(this.tableCellNode);
        this.w = parseInt(styles.width, 10);

        document.addEventListener('mousemove', this.onMouseMove);
        document.addEventListener('mouseup', this.onMouseUp);
    }

    @action onMouseMove(e) {
        const dx = e.clientX - this.x;

        this.tableCellNode.style.width = `${this.w + dx}px`;
    }

    /** A click on the handle never reaches the header (it would sort the column). */
    @action onClick(e) {
        e.stopPropagation();
    }

    @action onMouseUp() {
        this.resizerNode.classList.remove('resizing');
        // the click that follows a drag lands on the header cell: Table::Cell ignores it (justResized)
        if (this.tableCellNode?.dataset) this.tableCellNode.dataset.resizedAt = String(Date.now());

        document.removeEventListener('mousemove', this.onMouseMove);
        document.removeEventListener('mouseup', this.onMouseUp);
    }
}
