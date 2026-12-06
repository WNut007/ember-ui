import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { render, triggerKeyEvent, settled } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import EscLayers, { topLayer } from 'dummy/utils/esc-layers';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module('Integration | Utility | esc-layers', function (hooks) {
    setupRenderingTest(hooks);

    hooks.afterEach(function () {
        this.layers?.uninstall();
    });

    test('Esc closes only the topmost layer: popover, then modal, then panel', async function (assert) {
        const closed = [];
        this.set('closePanel', () => closed.push('panel'));
        this.set('closeModal', () => closed.push('modal'));
        await render(hbs`
            <button type="button" id="opener">open</button>
            <div class="next-content-overlay is-open" style="width:200px;height:100px"><button type="button" data-test-header-close {{on "click" this.closePanel}}>x</button></div>
            <div class="flb--modal show"><div class="flb--modal-header"><button type="button" class="close" {{on "click" this.closeModal}}>x</button></div></div>
            <div class="ember-basic-dropdown-content" id="pop" style="width:100px;height:40px">menu</div>
        `);
        const pop = document.getElementById('pop');
        let outside = 0;
        const onOutside = (event) => {
            if (!pop.contains(event.target)) {
                outside++;
                pop.remove();
            }
        };
        document.addEventListener('click', onOutside, true);
        this.layers = new EscLayers({ document }).install();
        assert.strictEqual(topLayer().kind, 'popover');

        await triggerKeyEvent(document.body, 'keydown', 'Escape');
        assert.strictEqual(outside, 1, 'the popover got its outside click');
        assert.deepEqual(closed, [], 'nothing under it closed');

        await triggerKeyEvent(document.body, 'keydown', 'Escape');
        assert.deepEqual(closed, ['modal'], 'then the modal, alone');
        document.querySelector('.flb--modal').classList.remove('show');

        await triggerKeyEvent(document.body, 'keydown', 'Escape');
        assert.deepEqual(closed, ['modal', 'panel'], 'then the panel');
        document.removeEventListener('click', onOutside, true);
    });

    test('a modals-manager modal is closed through the manager, keyboard:false is respected', async function (assert) {
        const done = [];
        const manager = { top: { id: 'm1', options: {} }, getTopModal: () => manager.top, done: (id) => done.push(id) };
        await render(hbs`<div class="flb--modal show"></div>`);
        this.layers = new EscLayers({ document, modalsManager: manager }).install();
        await triggerKeyEvent(document.body, 'keydown', 'Escape');
        assert.deepEqual(done, ['m1']);
        manager.top = { id: 'm2', options: { keyboard: false } };
        await triggerKeyEvent(document.body, 'keydown', 'Escape');
        assert.deepEqual(done, ['m1'], 'keyboard:false keeps it open');
    });

    test('focus returns to the element that opened the layer', async function (assert) {
        this.set('panelOpen', false);
        this.set('open', () => this.set('panelOpen', true));
        this.set('close', () => this.set('panelOpen', false));
        await render(hbs`
            <button type="button" id="opener" {{on "click" this.open}}>open</button>
            {{#if this.panelOpen}}
                <div class="next-content-overlay is-open" style="width:200px;height:100px"><input id="field" /><button type="button" data-test-header-close {{on "click" this.close}}>x</button></div>
            {{/if}}
        `);
        this.layers = new EscLayers({ document }).install();
        const opener = document.getElementById('opener');
        opener.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        opener.click();
        await settled();
        document.getElementById('field').focus();
        await triggerKeyEvent('#field', 'keydown', 'Escape');
        await wait(80);
        assert.dom('.next-content-overlay').doesNotExist('panel closed');
        assert.strictEqual(document.activeElement, opener, 'focus is back on the opener');
    });

    test('nothing open: Esc is left alone', async function (assert) {
        await render(hbs`<input id="plain" />`);
        this.layers = new EscLayers({ document }).install();
        let seen = false;
        const spy = (event) => (seen = !event.defaultPrevented);
        document.addEventListener('keydown', spy);
        await triggerKeyEvent('#plain', 'keydown', 'Escape');
        document.removeEventListener('keydown', spy);
        assert.true(seen, 'the event went on, not prevented');
    });

    test('Ctrl+S saves the open form; Enter in an input saves only a valid form', async function (assert) {
        let saves = 0;
        this.set('save', () => saves++);
        this.set('disabled', false);
        await render(hbs`
            <div class="next-content-overlay is-open" style="width:300px;height:200px">
                <button type="button" data-test-header-close>x</button>
                <input id="name" type="text" />
                <textarea id="notes"></textarea>
                <button type="button" data-test-panel-footer-save disabled={{this.disabled}} {{on "click" this.save}}>save</button>
            </div>
        `);
        this.layers = new EscLayers({ document }).install();

        await triggerKeyEvent('#name', 'keydown', 'S', { ctrlKey: true });
        assert.strictEqual(saves, 1, 'Ctrl+S saved');

        await triggerKeyEvent('#name', 'keydown', 'Enter');
        assert.strictEqual(saves, 2, 'Enter in a text input saved');

        await triggerKeyEvent('#notes', 'keydown', 'Enter');
        assert.strictEqual(saves, 2, 'Enter in a textarea is a new line, not a save');

        this.set('disabled', true);
        await triggerKeyEvent('#name', 'keydown', 'Enter');
        await triggerKeyEvent('#name', 'keydown', 'S', { metaKey: true });
        assert.strictEqual(saves, 2, 'an invalid (disabled save) form is not submitted');
    });
    test('↑/↓ move through an open menu, skip disabled items, wrap; Enter activates a non-native item', async function (assert) {
        const picked = [];
        this.set('pick', (name) => picked.push(name));
        await render(hbs`
            <div class="ember-basic-dropdown-content" style="width:200px;height:120px">
                <div class="next-dd-menu">
                    <a class="next-dd-item" id="one" {{on "click" (fn this.pick "one")}}>one</a>
                    <a class="next-dd-item disabled" id="two">two</a>
                    <a class="next-dd-item" id="three" {{on "click" (fn this.pick "three")}}>three</a>
                </div>
            </div>
        `);
        this.layers = new EscLayers({ document }).install();
        await triggerKeyEvent(document.body, 'keydown', 'ArrowDown');
        assert.strictEqual(document.activeElement.id, 'one', 'first item');
        await triggerKeyEvent(document.activeElement, 'keydown', 'ArrowDown');
        assert.strictEqual(document.activeElement.id, 'three', 'the disabled item is skipped');
        await triggerKeyEvent(document.activeElement, 'keydown', 'ArrowDown');
        assert.strictEqual(document.activeElement.id, 'one', 'wraps to the top');
        await triggerKeyEvent(document.activeElement, 'keydown', 'ArrowUp');
        assert.strictEqual(document.activeElement.id, 'three', 'and up wraps to the bottom');
        await triggerKeyEvent(document.activeElement, 'keydown', 'Enter');
        assert.deepEqual(picked, ['three'], 'Enter clicks the focused item');
    });

    test('arrow keys in a field inside a menu are left alone', async function (assert) {
        await render(hbs`
            <div class="ember-basic-dropdown-content" style="width:200px;height:120px">
                <div class="next-dd-menu"><input id="q" /><a class="next-dd-item" id="one">one</a></div>
            </div>
        `);
        this.layers = new EscLayers({ document }).install();
        document.getElementById('q').focus();
        await triggerKeyEvent('#q', 'keydown', 'ArrowDown');
        assert.strictEqual(document.activeElement.id, 'q');
    });
});
