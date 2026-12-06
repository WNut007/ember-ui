/**
 * Part 10 decision (7 Dec): an action the user has no permission for is not shown at all (create / delete / import
 * and any other permission-gated item). "Disabled" stays only for actions the user may do but not right now, with a
 * `disabledReason` tooltip.
 */

/**
 * True when there is no permission to check, or the abilities service grants it. An ability that cannot be parsed
 * counts as granted, as the drawer header always did (the server still checks).
 *
 * @param {Object} abilities the ember-can abilities service
 * @param {String|null} permission e.g. "ledger create invoice"
 * @returns {Boolean}
 */
export function isPermitted(abilities, permission) {
    if (!permission || !abilities) {
        return true;
    }

    try {
        if (typeof abilities.can === 'function') {
            return Boolean(abilities.can(permission));
        }
        if (typeof abilities.cannot === 'function') {
            return !abilities.cannot(permission);
        }
        return true;
    } catch {
        return true;
    }
}

/**
 * Drops the actions whose permission is not held, and the separators left at the start, at the end or next to each
 * other. Items with nested `items` are filtered too; a group left with no items is dropped.
 *
 * @param {Array} actions buttons or menu items ({ permission?, separator?, items? })
 * @param {Object} abilities the abilities service
 * @returns {Array}
 */
export default function permittedActions(actions, abilities) {
    const out = [];
    for (const action of (actions ?? []).filter(Boolean)) {
        if (action.separator) {
            if (out.length && !out[out.length - 1].separator) {
                out.push(action);
            }
            continue;
        }
        if (!isPermitted(abilities, action.permission)) {
            continue;
        }
        if (Array.isArray(action.items)) {
            const items = permittedActions(action.items, abilities);
            if (!items.some((item) => !item.separator)) {
                continue;
            }
            out.push(items.length === action.items.length ? action : { ...action, items });
            continue;
        }
        out.push(action);
    }
    while (out.length && out[out.length - 1].separator) {
        out.pop();
    }

    return out;
}
