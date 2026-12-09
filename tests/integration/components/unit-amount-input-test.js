import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, fillIn } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | unit-amount-input', function (hooks) {
    setupRenderingTest(hooks);

    test('shows base units in the human unit and stores base units back', async function (assert) {
        const changes = [];
        this.set('value', 28800);
        this.set('onChange', (v) => changes.push(v));

        await render(hbs`<UnitAmountInput @value={{this.value}} @factor={{3600}} @suffix="ชั่วโมง" @placeholder="เช่น 8" @onChange={{this.onChange}} />`);

        assert.dom('[data-test-unit-amount-input]').hasValue('8');
        assert.dom('.sc-unit-amount-suffix').hasText('ชั่วโมง');
        assert.dom('[data-test-unit-amount-input]').hasAttribute('placeholder', 'เช่น 8');

        await fillIn('[data-test-unit-amount-input]', '7.5');
        assert.strictEqual(changes[changes.length - 1], 27000, '7.5 h = 27000 s');
    });

    test('empty is null (no limit), not zero; negatives are ignored', async function (assert) {
        const changes = [];
        this.set('onChange', (v) => changes.push(v));

        await render(hbs`<UnitAmountInput @value={{null}} @factor={{1000}} @suffix="กม." @onChange={{this.onChange}} />`);
        assert.dom('[data-test-unit-amount-input]').hasValue('');

        await fillIn('[data-test-unit-amount-input]', '150');
        await fillIn('[data-test-unit-amount-input]', '');
        assert.deepEqual(changes, [150000, null]);

        await fillIn('[data-test-unit-amount-input]', '-3');
        assert.strictEqual(changes.length, 2, 'no change for a negative number');
    });
});
