import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, settled } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// The shared confirm (round 2 M.65, confirm.png).
module('Integration | Component | modal/layouts/confirm', function (hooks) {
    setupRenderingTest(hooks);

    test('question + one line naming what is affected, labelled for the dialog', async function (assert) {
        this.set('options', { title: 'Delete 2 items?', body: '"Stretch film" and "Box A4" will be removed.' });

        await render(hbs`<Modal::Layouts::Confirm @modalId="m1" @options={{this.options}} />`);

        assert.dom('[data-test-confirm]').hasAttribute('role', 'alertdialog');
        assert.dom('[data-test-confirm]').hasAttribute('aria-labelledby', 'sc-confirm-title-m1');
        assert.dom('#sc-confirm-title-m1').hasText('Delete 2 items?');
        assert.dom('[data-test-confirm-body]').hasText('"Stretch film" and "Box A4" will be removed.');
    });

    test('no body: no body line', async function (assert) {
        this.set('options', { title: 'Delete?' });

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);

        assert.dom('[data-test-confirm-body]').doesNotExist();
    });

    test('a destructive action is red; anything else is navy', async function (assert) {
        this.set('options', { title: 'Discard?', acceptButtonText: 'Discard', acceptButtonScheme: 'danger' });
        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);
        assert.dom('[data-test-confirm-action]').hasClass('is-danger');
        assert.dom('[data-test-confirm]').hasClass('is-danger');

        this.set('options', { title: 'Dispatch now?', acceptButtonText: 'Dispatch' });
        await settled();
        assert.dom('[data-test-confirm-action]').hasClass('is-primary');
        assert.dom('[data-test-confirm-action]').doesNotHaveClass('is-danger');
    });

    test('the safe button has the focus and names the Esc hint', async function (assert) {
        this.set('options', { title: 'Discard?', declineButtonText: 'Keep editing', acceptButtonScheme: 'danger' });

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);

        assert.dom('[data-test-confirm-safe]').hasText('Keep editing');
        assert.dom('[data-test-confirm-safe]').isFocused('Enter right away presses the safe button');
        assert.dom('.sc-confirm-hint').hasText('Esc = Keep editing');
    });

    test('default texts come from translations', async function (assert) {
        this.set('options', { title: 'x' });

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);

        assert.dom('[data-test-confirm-safe]').hasText('Cancel');
        assert.dom('[data-test-confirm-action]').hasText('Confirm');
    });

    test('the action button runs @onConfirm; the safe button runs @onDecline', async function (assert) {
        let confirms = 0;
        let declines = 0;
        this.set('options', { title: 'x' });
        this.set('onConfirm', () => confirms++);
        this.set('onDecline', () => declines++);

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} @onConfirm={{this.onConfirm}} @onDecline={{this.onDecline}} />`);
        await click('[data-test-confirm-action]');
        assert.strictEqual(confirms, 1);

        await click('[data-test-confirm-safe]');
        assert.strictEqual(declines, 1);
    });

    test('while the action runs: spinner, both buttons disabled', async function (assert) {
        this.set('options', { title: 'x', isLoading: true });

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);

        assert.dom('[data-test-confirm-action] .sc-confirm-spinner').exists();
        assert.dom('[data-test-confirm-action]').isDisabled();
        assert.dom('[data-test-confirm-safe]').isDisabled();
        assert.dom('[data-test-confirm-x]').isDisabled();
    });

    test('a failure shows the error inline and the action becomes "Try again"', async function (assert) {
        this.set('options', { title: 'x', acceptButtonText: 'Delete', confirmError: 'Server said no' });

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);

        assert.dom('[data-test-confirm-error]').hasText('Server said no');
        assert.dom('[data-test-confirm-action]').hasText('Try again');
    });

    test('hideDeclineButton leaves only the action', async function (assert) {
        this.set('options', { title: 'x', hideDeclineButton: true });

        await render(hbs`<Modal::Layouts::Confirm @options={{this.options}} />`);

        assert.dom('[data-test-confirm-safe]').doesNotExist();
        assert.dom('[data-test-confirm-action]').exists();
    });

    test('it renders with no options at all', async function (assert) {
        await render(hbs`<Modal::Layouts::Confirm />`);

        assert.dom('[data-test-confirm]').exists();
    });
});
