/**
 * Keydown handler of a searchable select: Tab with text typed picks the highlighted option, as Enter does (QMS lists).
 * The caller's own @onKeydown runs first; false from it stops everything, as in ember-power-select.
 */
export default function pickOnTab(onKeydown, select, event) {
    if (typeof onKeydown === 'function' && onKeydown(select, event) === false) return false;
    if (event.key !== 'Tab' || event.shiftKey || !select.isOpen || !select.searchText || select.highlighted === undefined) return undefined;
    event.preventDefault();
    select.actions.choose(select.highlighted, event);
    return false;
}
