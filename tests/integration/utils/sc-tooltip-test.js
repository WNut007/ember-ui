import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, triggerEvent, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import installScTooltips from 'dummy/utils/sc-tooltip';

module('Integration | Utility | sc-tooltip (chip tooltips)', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.api = installScTooltips(document);
    });

    hooks.afterEach(function () {
        this.api?.uninstall();
    });

    test('a button title becomes a chip tooltip after the delay and hides on leave', async function (assert) {
        await render(hbs`<div style="padding: 80px"><button type="button" title="แก้ไข" data-test-btn>x</button></div>`);
        const button = this.element.querySelector('[data-test-btn]');

        await triggerEvent(button, 'pointerover');
        assert.notOk(button.hasAttribute('title'), 'browser title removed at once');
        assert.strictEqual(button.getAttribute('data-sc-tooltip'), 'แก้ไข');
        assert.notOk(document.querySelector('.sc-tooltip.is-visible'), 'not shown before 300ms');

        await waitUntil(() => document.querySelector('.sc-tooltip.is-visible'), { timeout: 2000 });
        const tip = document.querySelector('.sc-tooltip');
        assert.strictEqual(tip.textContent, 'แก้ไข');
        assert.strictEqual(tip.dataset.placement, 'top', 'above the button');
        assert.strictEqual(getComputedStyle(tip).borderTopLeftRadius, '4px');
        assert.strictEqual(button.getAttribute('aria-describedby'), 'sc-tooltip');

        await triggerEvent(button, 'pointerout');
        assert.notOk(document.querySelector('.sc-tooltip'), 'hidden on leave');
        assert.notOk(button.hasAttribute('aria-describedby'));
    });

    test('IconButton labels use the same chip', async function (assert) {
        await render(hbs`<div style="padding: 80px"><IconButton @icon="x" @label="ปิด" /></div>`);
        await triggerEvent('button', 'focusin');
        await waitUntil(() => document.querySelector('.sc-tooltip.is-visible'), { timeout: 2000 });
        assert.strictEqual(document.querySelector('.sc-tooltip').textContent, 'ปิด');
    });
});
