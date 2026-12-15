/* eslint-disable ember/no-get -- records and identity stubs are read by path, so `get` is the point */
import Component from '@glimmer/component';
import { action, get } from '@ember/object';
import { getOwner } from '@ember/application';
import { inject as service } from '@ember/service';
import { getResourceDescriptor, resolveResourceKey, canOpenResource, openResource, resourceComponentName } from '../../../utils/resource-registry';
import { isNewTabClick } from '../../../utils/row-drawer';
import { unwrapRecord, resourceTitle } from '../../../utils/resource-identity';

/**
 * A one-line identity cell driven by the resource registry: the name only,
 * so every table row is one QMS row high. Clicking runs `@onClick`, then
 * `column.onClick`, then `column.action`, and otherwise opens the resource
 * through its descriptor. Hovering shows the resource's summary card.
 *
 * The column keys for an image, a status dot or badges (`mediaPath`,
 * `showOnlineIndicator`, `badges`, ...) are accepted and ignored, so existing
 * column definitions keep working; those details are on the hover card.
 */
export default class TableCellIdentityComponent extends Component {
    @service abilities;

    get owner() {
        return getOwner(this);
    }

    get column() {
        return this.args.column ?? {};
    }

    get row() {
        return this.args.row;
    }

    get resource() {
        const { resourcePath } = this.column;
        let resource;

        if (typeof resourcePath === 'function') {
            resource = resourcePath(this.args.row, this.args.value, this.column);
        } else if (typeof resourcePath === 'string') {
            resource = get(this.args.row ?? {}, resourcePath);
        } else if (this.args.value && typeof this.args.value === 'object') {
            resource = this.args.value;
        } else {
            resource = this.args.row;
        }

        return unwrapRecord(resource) ?? null;
    }

    get resourceType() {
        return this.column.resourceType ?? this.args.resourceType;
    }

    /** The record's own type wins; the column or wrapper type is the fallback. */
    get key() {
        return resolveResourceKey(this.owner, this.resource) ?? resolveResourceKey(this.owner, this.resourceType);
    }

    get descriptor() {
        return getResourceDescriptor(this.owner, this.key);
    }

    get emptyText() {
        // part 9a.3: empty cells read "—" (columns that still pass the old "-" get the dash too)
        const text = this.column.emptyText;
        return text === undefined || text === null || text === '-' ? '—' : text;
    }

    get label() {
        const { labelFormatter, labelValue, labelPath } = this.column;

        if (typeof labelFormatter === 'function') {
            return labelFormatter(this.resource, this.column, this.row);
        }

        if (labelValue !== undefined) {
            return typeof labelValue === 'function' ? labelValue(this.resource, this.column, this.row) : labelValue;
        }

        if (typeof labelPath === 'function') {
            return labelPath(this.resource, this.column, this.row);
        }

        if (typeof labelPath === 'string') {
            return get(this.resource, labelPath) ?? resourceTitle(this.descriptor, this.resource, null);
        }

        return resourceTitle(this.descriptor, this.resource, null);
    }

    get isDisabled() {
        const { permission } = this.column;

        if (!permission) {
            return false;
        }

        try {
            return this.abilities.cannot(permission);
        } catch {
            return false;
        }
    }

    get hasHandler() {
        return typeof this.args.onClick === 'function' || typeof this.column.onClick === 'function' || typeof this.column.action === 'function';
    }

    get hasOpenPath() {
        return this.hasHandler || canOpenResource(this.owner, this.resource, { resourceType: this.resourceType });
    }

    get showPopover() {
        return this.column.popover !== false && Boolean(resourceComponentName(this.owner, 'summary', this.key));
    }

    get wrapperClass() {
        return this.column.wrapperClass ?? 'max-w-md';
    }

    get href() {
        return this.column.rowHref?.(this.row) ?? null;
    }

    /** The record's own link: a plain click opens it here, Ctrl / middle click in a new tab. */
    @action onLinkClick(event) {
        if (isNewTabClick(event)) return;
        event.preventDefault();
        this.onClick(event);
    }

    @action onClick(event) {
        const { column } = this;
        const { onClick } = this.args;
        const resource = this.resource;
        let handled = false;

        if (typeof onClick === 'function') {
            onClick(resource, event);
            handled = true;
        }

        if (typeof column.onClick === 'function') {
            column.onClick(resource, event);
            handled = true;
        }

        if (typeof column.action === 'function') {
            column.action(resource, event);
            handled = true;
        }

        if (!handled) {
            openResource(this.owner, resource, { event, resourceType: this.resourceType });
            handled = true;
        }

        event?.stopPropagation?.();
    }
}
