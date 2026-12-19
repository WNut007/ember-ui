/* eslint-disable ember/no-get -- records are read by path, so `get` is the point */
import { get } from '@ember/object';
import { getResourceDescriptor, resolveResourceKey, readDescriptor } from './resource-registry';
import { resourceTitle, resourceIdentifier } from './resource-identity';

/** A record number (FLB-1024, order_x1Y2): one word with a digit in it. Names stay in the UI font. */
const CODE = /^(?=.*\d)[\w\-./#]+$/;

/**
 * What a list row already knows about its record, for the header of a pane that is still loading:
 * { title, subtitle, icon, isCode }. The second line is the customer where there is one.
 */
export default function recordHeading(owner, record) {
    if (!record) return null;
    const descriptor = getResourceDescriptor(owner, resolveResourceKey(owner, record));
    const title = resourceTitle(descriptor, record);
    if (!title) return null;
    const subtitle = get(record, 'customer.name') || get(record, 'customer_name') || resourceIdentifier(descriptor, record) || null;
    return {
        title,
        subtitle: subtitle === title ? null : subtitle,
        icon: readDescriptor(descriptor, 'icon') ?? 'cube',
        isCode: CODE.test(String(title)),
    };
}
