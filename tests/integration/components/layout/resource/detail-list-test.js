import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { isEmptyField } from '@fleetbase/ember-ui/components/layout/resource/detail-list';

module('Integration | Component | layout/resource/detail-list', function (hooks) {
    setupRenderingTest(hooks);

    test('filled fields are label/value rows; empty ones are named in one muted line', async function (assert) {
        this.set('fields', [{ label: 'ป้ายทะเบียน', value: 'กข 1234' }, { label: 'VIN', value: '-' }, { label: 'ปี', value: 2024 }, { label: 'สี', value: '' }, null]);

        await render(hbs`<Layout::Resource::DetailList @title="ข้อมูลรถ" @fields={{this.fields}} />`);

        assert.dom('.sc-detail-title').hasText('ข้อมูลรถ');
        assert.dom('.sc-detail-row').exists({ count: 2 });
        assert.dom('[data-test-detail-row="ป้ายทะเบียน"] .sc-detail-value').hasText('กข 1234');
        assert.dom('[data-test-detail-missing]').includesText('VIN, สี');
        assert.dom('.sc-detail-value').doesNotIncludeText('-');
    });

    test('no missing line when everything is filled', async function (assert) {
        this.set('fields', [{ label: 'ชื่อ', value: 'A' }]);
        await render(hbs`<Layout::Resource::DetailList @fields={{this.fields}} />`);

        assert.dom('[data-test-detail-missing]').doesNotExist();
    });

    test('isEmptyField', function (assert) {
        assert.true(isEmptyField('—'));
        assert.true(isEmptyField(' N/A '));
        assert.true(isEmptyField([]));
        assert.false(isEmptyField(0));
        assert.false(isEmptyField('0'));
    });
});
