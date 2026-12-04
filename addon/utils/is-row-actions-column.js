/**
 * A table's row-actions column: the `table/cell/dropdown` cell that shows only an ellipsis icon (no text). Every engine
 * declares it the same way (ddButtonText: false, ddButtonIcon: 'ellipsis-h'); the table renders it as a ghost ⋮
 * button in a narrow right-aligned column (phase 3 part 9a.2).
 */
export const ROW_ACTIONS_WIDTH = 44;

const ELLIPSIS_ICONS = new Set(['ellipsis', 'ellipsis-h', 'ellipsis-v', 'ellipsis-vertical', 'ellipsis-horizontal']);

export default function isRowActionsColumn(column) {
    if (!column || typeof column !== 'object') {
        return false;
    }

    const component = typeof column.cellComponent === 'string' ? column.cellComponent : '';
    const iconName = Array.isArray(column.ddButtonIcon) ? column.ddButtonIcon[column.ddButtonIcon.length - 1] : column.ddButtonIcon;

    return /(^|\/)table\/cell\/dropdown$/.test(component) && !column.ddButtonText && ELLIPSIS_ICONS.has(iconName);
}
