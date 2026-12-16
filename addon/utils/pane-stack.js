import { tracked } from '@glimmer/tracking';

/**
 * The side panes that are open on the right, bottom to top (every full-height <Overlay> without a backdrop: record
 * panes of a route, the shared record drawer, forms opened on top of either).
 *
 *  - only the newest pane is seen: the ones under it carry [data-covered], so nothing of them shows beside it;
 *  - <html class="sc-pane-open"> and --sc-pane-w (the pane's width) let a list page make room next to the pane
 *    (layout-c.css "List beside a pane");
 *  - `placeholder` stands for a pane that is still loading: the list makes room once, and the pane that replaces it
 *    appears in its place instead of sliding in ([data-instant]).
 */
export class PaneStack {
    @tracked panes = [];
    @tracked placeholder = null;

    get top() {
        return this.panes[this.panes.length - 1] ?? null;
    }

    has(overlay) {
        return this.panes.some((pane) => pane.overlay === overlay);
    }

    open(overlay, panel) {
        if (!overlay || !panel || this.has(overlay)) return;
        overlay.toggleAttribute('data-instant', Boolean(this.placeholder));
        this.placeholder = null;
        this.panes = [...this.panes, { overlay, panel }];
        this.#sync();
    }

    close(overlay) {
        if (!this.has(overlay)) return;
        overlay.removeAttribute('data-covered');
        this.panes = this.panes.filter((pane) => pane.overlay !== overlay);
        this.#sync();
    }

    /** The record pane right under this one, or null. The live map's order list is a list, not a record. */
    below(overlay) {
        const index = this.panes.findIndex((pane) => pane.overlay === overlay);
        const pane = index > 0 ? this.panes[index - 1] : null;
        return pane?.panel.querySelector('[data-sc-detail-fields]') ? pane : null;
    }

    /** What the back arrow names: the title of the pane under this one. */
    titleBelow(overlay) {
        const title = this.below(overlay)?.panel.querySelector('[data-test-drawer-header-title], .sc-drawer-header-title, .next-content-overlay-panel-title');
        return title?.textContent.trim() || null;
    }

    hold(placeholder) {
        this.placeholder = placeholder;
        this.#sync();
    }

    release() {
        if (!this.placeholder) return;
        this.placeholder = null;
        this.#sync();
    }

    #observer = null;

    #sync() {
        if (typeof document === 'undefined') return;
        const { top } = this;
        for (const pane of this.panes) pane.overlay.toggleAttribute('data-covered', pane !== top);

        this.#observer?.disconnect();
        this.#observer = null;
        const root = document.documentElement;
        root.classList.toggle('sc-pane-open', Boolean(top || this.placeholder));
        if (top) {
            const measure = () => root.style.setProperty('--sc-pane-w', `${top.panel.offsetWidth}px`);
            measure();
            // the pane's left edge can be dragged
            this.#observer = new ResizeObserver(measure);
            this.#observer.observe(top.panel);
        } else if (this.placeholder) {
            root.style.setProperty('--sc-pane-w', this.placeholder.width);
        } else {
            root.style.removeProperty('--sc-pane-w');
        }
    }
}

export default new PaneStack();
