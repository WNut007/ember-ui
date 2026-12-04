import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | stat-strip', function (hooks) {
    setupRenderingTest(hooks);

    test('cells with icon, label, value, meta and tone; 2 per row in drawers', async function (assert) {
        this.set('cells', [
            { label: 'เซนเซอร์', value: 3, meta: 'ใช้งาน 2', icon: 'gauge-high' },
            { label: 'เหตุการณ์', value: 0, tone: 'warning', icon: 'bolt' },
            null,
            { label: 'รถ', value: null, tone: 'empty' },
        ]);

        await render(hbs`<StatStrip @cells={{this.cells}} @columns={{2}} />`);

        assert.dom('[data-test-stat-strip]').hasClass('sc-stat-strip-cols-2');
        assert.dom('.sc-stat-cell').exists({ count: 3 });
        assert.dom('[data-test-stat-cell="เหตุการณ์"]').hasAttribute('data-tone', 'warning');
        assert.dom('[data-test-stat-cell="เหตุการณ์"] .sc-stat-value').hasText('0', 'zero is a value');
        assert.dom('[data-test-stat-cell="รถ"] .sc-stat-value').hasText('—');
        assert.dom('[data-test-stat-cell="เซนเซอร์"] .sc-stat-meta').hasText('ใช้งาน 2');
        assert.dom('.sc-stat-label').doesNotHaveStyle({ textTransform: 'uppercase' });
    });
});
