import { tracked } from '@glimmer/tracking';
import { rowKey } from './row-drawer';
import pendingWork from './pending-work';

const sameRecord = (a, b) => {
    if (!a || !b) return false;
    const key = rowKey(a);
    return a === b || (key !== null && String(key) === String(rowKey(b)));
};

/**
 * The record a row click is opening, from the click until its details are there. The table marks its row, the pane's
 * skeleton (Skeleton::Pane) takes the header from it, the pane's own header shows the spinner.
 *
 *  - start(record, result): the row was clicked. Ends with the route change it causes, or, when it opens no route,
 *    with the answer of the row's action;
 *  - complete(record, promise): the pane is open, but with a light record whose details are still on their way.
 */
export class OpeningRecord {
    @tracked record = null;
    @tracked completing = null;

    #transition = null;

    isOpening(record) {
        return sameRecord(this.record, record);
    }

    isCompleting(record) {
        return sameRecord(this.completing, record);
    }

    /** The click itself: the row is marked before its action runs. */
    mark(record) {
        this.record = record;
    }

    start(record, result) {
        this.record = record;
        const settled = () => {
            // a route change starts inside the click; give it the time to announce itself
            setTimeout(() => {
                if (this.record === record && !this.#transition) this.finish();
            }, 0);
        };
        Promise.resolve(result).then(settled, settled);
    }

    async complete(record, promise) {
        this.record = record;
        this.#setCompleting(record);
        try {
            return await promise;
        } finally {
            // another record may have been opened meanwhile
            if (this.completing === record) {
                this.#setCompleting(null);
                if (this.record === record) this.record = null;
            }
        }
    }

    /** The navigation is over; a pane that is still completing its record keeps the mark. */
    finish() {
        if (this.record && !this.isCompleting(this.record)) this.record = null;
    }

    routeWillChange = (transition) => {
        if (this.#transition === transition) return;
        this.#transition = transition ?? null;
        // an aborted or failed change never reaches routeDidChange
        transition?.finally?.(() => {
            if (this.#transition === transition) this.routeDidChange();
        });
    };

    routeDidChange = () => {
        this.#transition = null;
        this.finish();
    };

    #setCompleting(record) {
        this.completing = record;
        pendingWork.set(this, Boolean(record));
    }
}

export default new OpeningRecord();
