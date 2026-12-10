import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// cc-review-1 §9: settings pages use the shared select, not a native <select>
module('Integration | Component | layout/settings/select', function (hooks) {
    setupRenderingTest(hooks);

    test('object options: shows the label of the stored value and reports the picked value', async function (assert) {
        const picked = [];
        this.setProperties({
            options: [
                { key: 'km', name: 'กิโลเมตร (km)' },
                { key: 'mi', name: 'ไมล์ (mi)' },
            ],
            value: 'km',
            onSelect: (value) => picked.push(value),
        });

        await render(hbs`<Layout::Settings::Select @options={{this.options}} @optionLabel="name" @optionValue="key" @value={{this.value}} @onSelect={{this.onSelect}} />`);

        assert.dom('select').doesNotExist('no native select');
        assert.dom('.ember-power-select-trigger').hasText('กิโลเมตร (km)');
        await click('.ember-power-select-trigger');
        const options = findAll('.ember-power-select-option');
        assert.deepEqual(
            options.map((o) => o.textContent.trim()),
            ['กิโลเมตร (km)', 'ไมล์ (mi)']
        );
        await click(options[1]);
        assert.deepEqual(picked, ['mi']);
    });

    test('string options and an empty value show the placeholder', async function (assert) {
        this.set('options', ['invite', 'button']);

        await render(hbs`<Layout::Settings::Select @options={{this.options}} @placeholder="เลือก" />`);

        assert.dom('.ember-power-select-trigger').hasText('เลือก');
        await click('.ember-power-select-trigger');
        assert.dom('.ember-power-select-search').doesNotExist('no search for a short list');
    });

    test('@triggerClass adds to the trigger without replacing the shared class', async function (assert) {
        this.set('options', ['a', 'b']);
        await render(hbs`<Layout::Settings::Select @options={{this.options}} @value="a" @triggerClass="form-select form-input" />`);
        assert.dom('.ember-power-select-trigger').hasClass('sc-settings-select-trigger');
        assert.dom('.ember-power-select-trigger').hasClass('form-select');
    });
});
