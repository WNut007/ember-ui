import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, triggerEvent, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import installScTooltips, { positionTooltip, tooltipTextFor } from 'dummy/utils/sc-tooltip';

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

    test('overflow cells show their full text only while it is cut off', async function (assert) {
        await render(hbs`<div style="padding: 80px">
            <span data-test-cut data-sc-tooltip-overflow style="display:block;width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">ชัยวัฒน์ เพชรรัตน์ ขนส่ง</span>
            <span data-test-fits data-sc-tooltip-overflow style="display:block;width:300px;overflow:hidden;white-space:nowrap">สั้น</span>
        </div>`);

        await triggerEvent('[data-test-fits]', 'pointerover');
        await new Promise((r) => setTimeout(r, 400));
        assert.notOk(document.querySelector('.sc-tooltip.is-visible'), 'no tooltip when the text fits');
        await triggerEvent('[data-test-fits]', 'pointerout');

        await triggerEvent('[data-test-cut]', 'pointerover');
        await waitUntil(() => document.querySelector('.sc-tooltip.is-visible'), { timeout: 2000 });
        assert.strictEqual(document.querySelector('.sc-tooltip').textContent, 'ชัยวัฒน์ เพชรรัตน์ ขนส่ง', 'the full text');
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

    test('a button whose menu is open has no tooltip; it comes back once the menu closes', function (assert) {
        const button = document.createElement('button');
        button.setAttribute('title', 'Send location');
        button.setAttribute('aria-expanded', 'true');
        assert.strictEqual(tooltipTextFor(button), '');
        assert.notOk(button.hasAttribute('title'), 'no browser tooltip either');
        button.setAttribute('aria-expanded', 'false');
        assert.strictEqual(tooltipTextFor(button), 'Send location');
    });
});
