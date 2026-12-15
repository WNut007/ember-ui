import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, find } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | input-label', function (hooks) {
    setupRenderingTest(hooks);

    test('it renders the label text', async function (assert) {
        await render(hbs`<InputLabel @labelText="Driver name" />`);

        assert.dom('label').hasText('Driver name');
        assert.dom('label').doesNotHaveClass('required');
    });

    test('a required field is marked', async function (assert) {
        await render(hbs`<InputLabel @labelText="Driver name" @required={{true}} />`);

        assert.dom('label').hasClass('required');
    });

    test('no help icon is shown without help text', async function (assert) {
        await render(hbs`<InputLabel @labelText="Driver name" />`);

        assert.strictEqual(find('svg'), null, 'nothing extra is rendered');
    });

    test('help text is the tooltip of the label, without an icon', async function (assert) {
        await render(hbs`<InputLabel @labelText="Driver name" @helpText="The name shown on the manifest" />`);

        assert.dom('.sc-has-help > label').hasText('Driver name');
        assert.dom('.sc-has-help > svg').doesNotExist('no icon next to the label');
        assert.dom('.ember-attacher').exists('the help is its tooltip');
    });

    test('the wrapper accepts extra classes and the label takes splattributes', async function (assert) {
        await render(hbs`<InputLabel @labelText="Driver name" @wrapperClass="mb-4" for="driver-name" />`);

        assert.dom('div.mb-4').exists('the wrapper is styled');
        assert.dom('label').hasAttribute('for', 'driver-name');
    });

    test('it renders with no arguments at all', async function (assert) {
        await render(hbs`<InputLabel />`);

        assert.dom('label').hasText('');
        assert.strictEqual(find('svg'), null);
    });
});
