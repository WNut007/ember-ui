import { isArray } from '@ember/array';

/** The query params a controller owns; null when it declares none. Entries are names or `{ property: 'urlKey' }`. */
function controllerParams(controller) {
    const declared = controller?.queryParams;
    if (!isArray(declared) || !declared.length) return null;
    return new Set(declared.flatMap((entry) => (typeof entry === 'string' ? [entry] : Object.values(entry).map((value) => value?.as ?? value))));
}

/**
 * True for a route transition that only reloads the list on screen: same route, and at least one of the list's own
 * query params (page, search, sort, filters) changed. Opening a record or leaving the page is not one.
 */
export default function isListReload(transition, controller) {
    const { from, to } = transition ?? {};
    if (!from || !to || from.name !== to.name) return false;
    const before = from.queryParams ?? {};
    const after = to.queryParams ?? {};
    const own = controllerParams(controller);
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].some((key) => (!own || own.has(key)) && String(before[key] ?? '') !== String(after[key] ?? ''));
}
