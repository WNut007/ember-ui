import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// cc-review-1 §9 (notify.png): recipients are chips with initials, no "Type:" prefix, and a "+ เพิ่ม" list
const DRIVER = { label: 'Driver: Somchai Jaidee', value: 'driver:1' };
const FLEET = { label: 'Fleet: North', value: 'fleet:2' };
const CUSTOMER = { label: 'Dynamic: Customer', value: 'dynamic:customer' };

module('Integration | Component | layout/settings/recipient-select', function (hooks) {
    setupRenderingTest(hooks);

    test('chosen recipients are chips with initials and without the type prefix', async function (assert) {
        this.setProperties({ options: [DRIVER, FLEET, CUSTOMER], selected: [DRIVER], changes: [] });
        this.set('onChange', (list) => this.changes.push(list));

        await render(hbs`<Layout::Settings::RecipientSelect @options={{this.options}} @selected={{this.selected}} @onChange={{this.onChange}} @addLabel="+ เพิ่ม" @removeLabel="ลบ" />`);

        assert.dom('[data-test-recipient-chip="driver:1"]').containsText('Somchai Jaidee').doesNotContainText('Driver:');
        assert.dom('[data-test-recipient-chip="driver:1"] .sc-recipient-initials').hasText('SJ');
        assert.dom('.sc-recipient-add-trigger').hasText('+ เพิ่ม');

        await click('.sc-recipient-add-trigger');
        assert.deepEqual(
            findAll('.ember-power-select-option .sc-recipient-name').map((e) => e.textContent.trim()),
            ['North', 'Customer'],
            'only recipients not chosen yet'
        );
        await click(findAll('.ember-power-select-option')[0]);
        assert.deepEqual(this.changes[0], [DRIVER, FLEET]);

        await click('[data-test-recipient-chip="driver:1"] [data-test-recipient-remove]');
        assert.deepEqual(this.changes[1], []);
    });

    test('a caller can name recipients (e.g. Thai names for dynamic recipients)', async function (assert) {
        this.setProperties({ options: [CUSTOMER], selected: [CUSTOMER], labelFor: (o) => (o.value === 'dynamic:customer' ? 'ลูกค้าของออเดอร์' : null) });

        await render(hbs`<Layout::Settings::RecipientSelect @options={{this.options}} @selected={{this.selected}} @labelFor={{this.labelFor}} />`);

        assert.dom('[data-test-recipient-chip="dynamic:customer"]').containsText('ลูกค้าของออเดอร์');
    });
});
