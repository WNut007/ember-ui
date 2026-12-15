import { getOwner } from '@ember/application';

/** For utils/save-guard: the message shown when a save is stopped by a wrong date or number. */
export default function sayBadField(component) {
    const owner = getOwner(component);
    return (kind) => {
        if (owner?.isDestroying || owner?.isDestroyed) return;
        const intl = owner?.lookup('service:intl');
        owner?.lookup('service:notifications')?.error?.(intl?.t(`ember-ui.save-guard.${kind}`));
    };
}
