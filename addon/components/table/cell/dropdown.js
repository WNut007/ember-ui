import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action, computed } from '@ember/object';
import { schedule } from '@ember/runloop';
import { inject as service } from '@ember/service';
import isRowActionsColumn from '../../../utils/is-row-actions-column';
import permittedActions from '../../../utils/permitted-actions';

export default class TableCellDropdownComponent extends Component {
    @service abilities;

    /** Row actions the user has the permission for, without stray separators (Part 10, 7 Dec). */
    get permittedColumnActions() {
        return permittedActions(this.args.column?.actions, this.abilities);
    }

    /** The table's ⋮ column (ellipsis icon, no text): a ghost icon trigger instead of the grey pill (part 9a.2). */
    get isRowActions() {
        return isRowActionsColumn(this.args.column);
    }

    @tracked tableCellNode;
    /** The real dropdown is only built once the row's actions are used (see the template). */
    @tracked activated = false;
    #openOnRegister = null;
    defaultButtonText = 'Actions';

    @computed('args.column.ddButtonText', 'defaultButtonText') get buttonText() {
        const { ddButtonText } = this.args.column ?? {};

        if (ddButtonText === undefined) {
            return this.defaultButtonText;
        }

        if (ddButtonText === false) {
            return null;
        }

        return ddButtonText;
    }

    get renderInPlace() {
        return this.args.column?.renderInPlace ?? true;
    }

    @action setupComponent(dropdownWrapperNode) {
        const tableCellNode = this.getOwnerTableCell(dropdownWrapperNode);

        if (tableCellNode) {
            tableCellNode.style.overflow = 'visible';
        }

        this.tableCellNode = tableCellNode;
    }

    @action activate(event) {
        if (this.activated) return;
        event?.preventDefault?.();
        // From the keyboard (keydown on the trigger, or Enter/Space on the inner button = click with
        // detail 0): move focus to the real trigger once it is open.
        this.#openOnRegister = { focus: event?.type === 'keydown' || event?.detail === 0 };
        this.activated = true;
    }

    @action activateFromKeyboard(event) {
        if (event.key === 'Enter' || event.key === ' ') {
            this.activate(event);
        }
    }

    /** The real dropdown has rendered: open it for the click or key press that built it. */
    @action registerAPI(dropdown) {
        const pending = this.#openOnRegister;
        if (!dropdown || !pending) return;
        this.#openOnRegister = null;
        schedule('afterRender', () => {
            if (this.isDestroying || this.isDestroyed) return;
            dropdown.actions.open();
            if (pending.focus) {
                document.querySelector(`[data-ebd-id="${dropdown.uniqueId}-trigger"]`)?.focus();
            }
        });
    }

    @action onOpen() {
        if (!this.tableCellNode) {
            return;
        }

        const currentZIndex = Number.parseInt(this.tableCellNode.style.zIndex, 10) || 0;
        this.tableCellNode.style.zIndex = currentZIndex + 1;
    }

    @action onClose() {
        if (!this.tableCellNode) {
            return;
        }

        /* istanbul ignore next -- onOpen sets the cell's zIndex before onClose can run, so it
           always parses to a number here */
        const currentZIndex = Number.parseInt(this.tableCellNode.style.zIndex, 10) || 1;
        this.tableCellNode.style.zIndex = currentZIndex - 1;
    }

    @action getOwnerTableCell(dropdownWrapperNode) {
        while (dropdownWrapperNode) {
            dropdownWrapperNode = dropdownWrapperNode.parentNode;

            if (dropdownWrapperNode?.tagName?.toLowerCase() === 'td') {
                return dropdownWrapperNode;
            }
        }

        return undefined;
    }

    @action calculatePosition(trigger, content) {
        if (typeof this.args.column?.calculatePosition === 'function') {
            return this.args.column.calculatePosition(trigger, content);
        }

        const triggerRect = trigger.getBoundingClientRect();
        const contentRect = content?.getBoundingClientRect?.();
        /* istanbul ignore next -- calculatePosition is called with the dropdown's own content
           element, which is in the document and has a width by then */
        const contentWidth = contentRect?.width || 224;

        const style = {
            position: 'fixed',
            marginTop: '0px',
            left: triggerRect.left - contentWidth - 3,
            // Level with the trigger; on a row near the bottom edge, as far up as the menu needs to fit the window
            top: Math.max(0, Math.min(triggerRect.top, window.innerHeight - (contentRect?.height ?? 0) - 8)),
        };

        return { style };
    }
}
