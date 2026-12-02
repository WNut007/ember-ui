import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, triggerEvent, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import installScTooltips, { positionTooltip } from 'dummy/utils/sc-tooltip';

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

    test('placement right sits beside the element, and falls back above when there is no room', function (assert) {
        const tip = document.createElement('div');
        tip.style.cssText = 'position: fixed; width: 80px; height: 24px';
        document.body.appendChild(tip);
        tip.dataset.preferred = 'right';
        const rect = { top: 100, bottom: 140, left: 12, right: 52, width: 40, height: 40 };

        assert.strictEqual(positionTooltip(tip, rect, { width: 1000, height: 800 }), 'right');
        assert.strictEqual(tip.style.left, '60px', '8px right of the button');
        assert.strictEqual(parseInt(tip.style.top) + tip.getBoundingClientRect().height / 2, 120, 'centred on the button');

        assert.strictEqual(positionTooltip(tip, { ...rect, left: 900, right: 940 }, { width: 1000, height: 800 }), 'top', 'no room on the right');
        tip.remove();
    });
});
