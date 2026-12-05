import { tracked } from '@glimmer/tracking';
import { later, cancel } from '@ember/runloop';

/**
 * Loading feedback that does not flash (review fix 7.5): `visible` turns true only when the work is still running
 * after `delay` ms, and once shown it stays at least `min` ms. Drive it with `set(isRunning)` whenever the state
 * changes; read `visible` in templates.
 *
 *   flag = new DelayedFlag();            // 300 ms / 300 ms
 *   flag.set(true);  ...  flag.set(false);
 */
export default class DelayedFlag {
    @tracked visible = false;

    constructor({ delay = 300, min = 300 } = {}) {
        this.delay = delay;
        this.min = min;
        this._show = null;
        this._hide = null;
        this._shownAt = 0;
        this.active = false;
    }

    set(active) {
        active = Boolean(active);
        if (active === this.active) return;
        this.active = active;

        if (active) {
            if (this._hide) {
                cancel(this._hide);
                this._hide = null;
            }
            if (this.visible || this._show) return;
            this._show = later(() => {
                this._show = null;
                this._shownAt = Date.now();
                this.visible = true;
            }, this.delay);
            return;
        }

        if (this._show) {
            // finished before the delay: never shown
            cancel(this._show);
            this._show = null;
            return;
        }
        if (!this.visible) return;
        const left = this.min - (Date.now() - this._shownAt);
        if (left <= 0) {
            this.visible = false;
            return;
        }
        this._hide = later(() => {
            this._hide = null;
            this.visible = false;
        }, left);
    }

    destroy() {
        cancel(this._show);
        cancel(this._hide);
        this._show = this._hide = null;
    }
}
