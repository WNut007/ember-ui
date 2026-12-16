import { module, test } from 'qunit';
import { PaneStack } from 'dummy/utils/pane-stack';

const root = document.documentElement;
const pane = (title, { record = true, width = 500 } = {}) => {
    const overlay = document.createElement('div');
    overlay.innerHTML = `<div class="panel" style="width:${width}px"><h1 class="sc-drawer-header-title">${title}</h1>${record ? '<div data-sc-detail-fields></div>' : ''}</div>`;
    document.getElementById('ember-testing').append(overlay);
    return [overlay, overlay.firstElementChild];
};

module('Unit | Utility | pane-stack', function (hooks) {
    hooks.beforeEach(function () {
        this.stack = new PaneStack();
    });
    hooks.afterEach(function () {
        this.stack.release();
        for (const { overlay } of [...this.stack.panes]) {
            this.stack.close(overlay);
            overlay.remove();
        }
    });

    test('only the newest pane is seen; closing it shows the one under it', function (assert) {
        const order = pane('ORDER-1');
        const driver = pane('Somchai');
        this.stack.open(...order);
        this.stack.open(...driver);
        this.stack.open(...driver);

        assert.strictEqual(this.stack.panes.length, 2, 'opening twice registers once');
        assert.dom(order[0]).hasAttribute('data-covered');
        assert.dom(driver[0]).doesNotHaveAttribute('data-covered');
        assert.strictEqual(this.stack.titleBelow(driver[0]), 'ORDER-1', 'the back arrow names the pane under it');
        assert.strictEqual(this.stack.titleBelow(order[0]), null);

        this.stack.close(driver[0]);
        assert.dom(order[0]).doesNotHaveAttribute('data-covered');
    });

    test('a list pane (the live map order list) is no record to go back to', function (assert) {
        const list = pane('Orders', { record: false });
        const order = pane('ORDER-1');
        this.stack.open(...list);
        this.stack.open(...order);
        assert.strictEqual(this.stack.below(order[0]), null);
    });

    test('the page knows a pane is open and how wide it is', function (assert) {
        const order = pane('ORDER-1', { width: 530 });
        this.stack.open(...order);
        assert.dom(root).hasClass('sc-pane-open');
        assert.strictEqual(root.style.getPropertyValue('--sc-pane-w'), `${order[1].offsetWidth}px`);

        this.stack.close(order[0]);
        assert.dom(root).doesNotHaveClass('sc-pane-open');
        assert.strictEqual(root.style.getPropertyValue('--sc-pane-w'), '');
    });

    test('a loading pane makes room at once; the real one takes its place without sliding in', function (assert) {
        this.stack.hold({ width: '600px' });
        assert.dom(root).hasClass('sc-pane-open');
        assert.strictEqual(root.style.getPropertyValue('--sc-pane-w'), '600px');

        const driver = pane('Somchai');
        this.stack.open(...driver);
        assert.strictEqual(this.stack.placeholder, null);
        assert.dom(driver[0]).hasAttribute('data-instant');

        this.stack.close(driver[0]);
        this.stack.hold({ width: '600px' });
        this.stack.release();
        assert.dom(root).doesNotHaveClass('sc-pane-open', 'an abandoned load gives the room back');
    });
});
