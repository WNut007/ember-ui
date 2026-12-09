/**
 * Chip tooltips for buttons and icons (sc-ui.css .sc-tooltip): 12px text on --surface, 1px border, 4px corners,
 * shown 300ms after hover or keyboard focus, above the element with an arrow (below when there is no room).
 *
 * One delegated listener on the document covers the console and every engine. It reads data-sc-tooltip, or the
 * title of a button / link / [role=button], or (data-sc-tooltip-overflow) the element's own text while it is truncated; a title is moved to data-sc-tooltip on first hover so the browser's own
 * tooltip box does not appear as well.
 */
const SHOW_DELAY = 300;
const TARGET = '[data-sc-tooltip], [data-sc-tooltip-overflow], button[title], a[title], [role="button"][title], [role="menuitem"][title], .toolbar-button[title]';

export function tooltipTextFor(el) {
    if (!el) return '';
    // a button whose menu is open (aria-expanded): the menu is showing, its tooltip would cover it
    if (el.getAttribute('aria-expanded') === 'true') {
        if (el.hasAttribute('title')) {
            el.setAttribute('data-sc-tooltip', el.getAttribute('title'));
            el.removeAttribute('title');
        }
        return '';
    }
    // table text cells: the full text, only while it is cut off by the ellipsis
    if (el.hasAttribute('data-sc-tooltip-overflow') && !el.getAttribute('data-sc-tooltip')) {
        return el.scrollWidth > el.clientWidth + 1 ? (el.textContent || '').trim() : '';
    }
    if (el.hasAttribute('title')) {
        const title = el.getAttribute('title');
        el.removeAttribute('title');
        if (title && !el.getAttribute('data-sc-tooltip')) el.setAttribute('data-sc-tooltip', title);
        if (title && !el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', title);
    }
    return (el.getAttribute('data-sc-tooltip') || '').trim();
}

export function positionTooltip(tip, rect, viewport = { width: window.innerWidth, height: window.innerHeight }) {
    const gap = 8;
    const tipRect = tip.getBoundingClientRect();
    // right: beside the element (vertical control stacks), when it fits; otherwise above / below as usual
    if (tip.dataset.preferred === 'right' && rect.right + gap + tipRect.width <= viewport.width - 4) {
        const middle = rect.top + rect.height / 2;
        const topRight = Math.min(Math.max(4, middle - tipRect.height / 2), viewport.height - tipRect.height - 4);
        tip.dataset.placement = 'right';
        tip.style.top = `${Math.round(topRight)}px`;
        tip.style.left = `${Math.round(rect.right + gap)}px`;
        tip.style.setProperty('--sc-tooltip-arrow-y', `${Math.round(middle - topRight)}px`);
        return 'right';
    }
    const preferBelow = tip.dataset.preferred === 'bottom';
    const fitsAbove = rect.top - tipRect.height - gap >= 4;
    const placement = preferBelow || !fitsAbove ? 'bottom' : 'top';
    const top = placement === 'top' ? rect.top - tipRect.height - gap : rect.bottom + gap;
    const centre = rect.left + rect.width / 2;
    const left = Math.min(Math.max(4, centre - tipRect.width / 2), viewport.width - tipRect.width - 4);
    tip.dataset.placement = placement;
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.setProperty('--sc-tooltip-arrow-x', `${Math.round(centre - left)}px`);
    return placement;
}

export default function installScTooltips(doc = typeof document !== 'undefined' ? document : null) {
    if (!doc || doc.__scTooltips) return doc?.__scTooltips ?? null;

    let timer = null;
    let current = null;
    const tip = doc.createElement('div');
    tip.className = 'sc-tooltip';
    tip.setAttribute('role', 'tooltip');
    tip.id = 'sc-tooltip';

    const hide = () => {
        clearTimeout(timer);
        timer = null;
        if (current) current.removeAttribute('aria-describedby');
        current = null;
        tip.classList.remove('is-visible');
        tip.remove();
    };

    const show = (el) => {
        const text = tooltipTextFor(el);
        if (!text || !el.isConnected) return;
        tip.textContent = text;
        tip.dataset.preferred = el.getAttribute('data-sc-tooltip-placement') || 'top';
        doc.body.appendChild(tip);
        positionTooltip(tip, el.getBoundingClientRect());
        el.setAttribute('aria-describedby', tip.id);
        tip.classList.add('is-visible');
    };

    const schedule = (event) => {
        const el = event.target?.closest?.(TARGET);
        if (!el || el === current) return;
        hide();
        // take the title now, before the browser shows its own box
        if (!tooltipTextFor(el)) return;
        current = el;
        timer = setTimeout(() => show(el), SHOW_DELAY);
    };

    const leave = (event) => {
        if (!current) return;
        const to = event.relatedTarget;
        if (to && current.contains(to)) return;
        hide();
    };

    doc.addEventListener('pointerover', schedule, true);
    doc.addEventListener('focusin', schedule, true);
    doc.addEventListener('pointerout', leave, true);
    doc.addEventListener('focusout', leave, true);
    doc.addEventListener('pointerdown', hide, true);
    doc.addEventListener('scroll', hide, true);
    doc.addEventListener('keydown', (event) => event.key === 'Escape' && hide(), true);

    const api = {
        hide,
        element: tip,
        uninstall() {
            hide();
            doc.removeEventListener('pointerover', schedule, true);
            doc.removeEventListener('focusin', schedule, true);
            doc.removeEventListener('pointerout', leave, true);
            doc.removeEventListener('focusout', leave, true);
            doc.removeEventListener('pointerdown', hide, true);
            doc.removeEventListener('scroll', hide, true);
            delete doc.__scTooltips;
        },
    };
    doc.__scTooltips = api;
    return api;
}
