import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, settled, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { markEmptyFields } from '@fleetbase/ember-ui/modifiers/sc-detail-fields';

module('Integration | Modifier | sc-detail-fields', function (hooks) {
    setupRenderingTest(hooks);

    test('empty fields are hidden and named once per group; filled ones stay', async function (assert) {
        await render(hbs`
            <div data-sc-detail-fields {{sc-detail-fields}}>
                <div class="grid" data-test-group>
                    <div class="field-info-container" data-test-f="name"><div class="field-name">ชื่อ</div><div class="field-value">สมชาย</div></div>
                    <div class="field-info-container" data-test-f="vin"><div class="field-name">VIN</div><div class="field-value">-</div></div>
                    <div class="field-info-container" data-test-f="color"><div class="field-name">สี</div><div class="field-value">—</div></div>
                    <div class="field-info-container" data-test-f="photo"><div class="field-name">รูป</div><div class="field-value"><img alt="" /></div></div>
                </div>
            </div>
        `);
        await waitUntil(() => this.element.querySelector('[data-test-group][data-sc-missing]'), { timeout: 2000 });

        assert.dom('[data-test-f="name"]').doesNotHaveClass('sc-field-empty');
        assert.dom('[data-test-f="photo"]').doesNotHaveClass('sc-field-empty', 'an image counts as a value');
        assert.dom('[data-test-f="vin"]').hasClass('sc-field-empty');
        assert.dom('[data-test-f="vin"]').isNotVisible();
        assert.dom('[data-test-group]').hasAttribute('data-sc-missing', /VIN, สี/);
    });

    test('a value that arrives later un-hides the field', async function (assert) {
        this.set('vin', '-');
        await render(hbs`
            <div data-sc-detail-fields {{sc-detail-fields}}>
                <div class="grid" data-test-group>
                    <div class="field-info-container" data-test-f="vin"><div class="field-name">VIN</div><div class="field-value">{{this.vin}}</div></div>
                </div>
            </div>
        `);
        await waitUntil(() => this.element.querySelector('.sc-field-empty'), { timeout: 2000 });

        this.set('vin', 'JTFSS22P');
        await settled();
        await waitUntil(() => !this.element.querySelector('.sc-field-empty'), { timeout: 2000 });
        assert.dom('[data-test-group]').doesNotHaveAttribute('data-sc-missing');
    });

    test('markEmptyFields returns the number of groups', function (assert) {
        const root = document.createElement('div');
        root.innerHTML = '<div><div class="field-info-container"><div class="field-name">A</div><div class="field-value">N/A</div></div></div>';
        assert.strictEqual(markEmptyFields(root), 1);
        assert.true(root.querySelector('.field-info-container').classList.contains('sc-field-empty'));
    });
});
