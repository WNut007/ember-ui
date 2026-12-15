import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, find } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | icon-button', function (hooks) {
    setupRenderingTest(hooks);

    test('the three sizes are square with 2px corners and a 16px icon', async function (assert) {
        await render(hbs`
            <IconButton @size="sm" @icon="pencil-simple" @label="แก้ไข" data-test-sm />
            <IconButton @icon="dots-three-bold" @label="เพิ่มเติม" data-test-md />
            <IconButton @size="lg" @icon="x" @label="ปิด" data-test-lg />
        `);
        for (const [selector, px] of [
            ['[data-test-sm]', 30],
            ['[data-test-md]', 38],
            ['[data-test-lg]', 40],
        ]) {
            const el = find(selector); // offset sizes: the test container is scaled
            assert.strictEqual(el.offsetWidth, px, `${selector} width ${px}`);
            assert.strictEqual(el.offsetHeight, px, `${selector} height ${px}`);
            assert.strictEqual(getComputedStyle(find(selector)).borderTopLeftRadius, '2px', `${selector} 2px corners`);
            assert.strictEqual(find(`${selector} svg`).getAttribute('width'), '16', `${selector} 16px icon`);
        }
    });

    test('label is the aria-label and the chip tooltip; FontAwesome names are mapped', async function (assert) {
        await render(hbs`<IconButton @icon="ellipsis-h" @label="เพิ่มเติม" />`);
        const button = find('button');
        assert.strictEqual(button.getAttribute('aria-label'), 'เพิ่มเติม');
        assert.strictEqual(button.getAttribute('data-sc-tooltip'), 'เพิ่มเติม');
        assert.notOk(button.hasAttribute('title'), 'no browser title tooltip');
        assert.strictEqual(button.getAttribute('data-test-icon-button'), 'ellipsis-h');
        assert.dom('button svg').hasClass('bi-three-dots');
        assert.dom('button svg path').exists();
    });

    test('variants, active state and disabled', async function (assert) {
        let clicks = 0;
        this.onClick = () => clicks++;
        this.active = true;
        await render(hbs`
            <IconButton @icon="trash" @label="ลบ" @variant="danger" data-test-danger />
            <IconButton @icon="crosshair" @label="ติดตาม" @active={{this.active}} data-test-active />
            <IconButton @icon="x" @label="ปิด" @variant="ghost" @disabled={{true}} @onClick={{this.onClick}} data-test-disabled />
        `);
        assert.dom('[data-test-danger]').hasClass('sc-icon-btn--danger');
        assert.dom('[data-test-active]').hasClass('is-active').hasAttribute('aria-pressed', 'true');
        assert.dom('[data-test-disabled]').hasClass('sc-icon-btn--ghost').isDisabled();
        await click('[data-test-disabled]').catch(() => {});
        assert.strictEqual(clicks, 0, 'disabled does not click');
        assert.strictEqual(getComputedStyle(find('[data-test-disabled]')).opacity, '0.5');
    });
});
