/**
 * What the page is waiting for besides a route change (a list that loads outside its route, a pane completing its
 * record): the console's top bar shows while there is any.
 */
export class PendingWork {
    #work = new Set();
    #listeners = new Set();

    get any() {
        return this.#work.size > 0;
    }

    /** `owner`: whoever waits; setting the same one twice is one wait. */
    set(owner, isPending) {
        if (this.#work.has(owner) === Boolean(isPending)) return;
        if (isPending) this.#work.add(owner);
        else this.#work.delete(owner);
        for (const listener of this.#listeners) listener();
    }

    /** Returns the function that stops listening. */
    onChange(listener) {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    }
}

export default new PendingWork();
