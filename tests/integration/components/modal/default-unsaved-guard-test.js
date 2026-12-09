import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, fillIn } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

function buttonWithText(text) {
    return [...document.querySelectorAll('button')].find((button) => button.textContent.trim().includes(text));
}

/** 9b round-A leftover: form modals ask before throwing away what the user typed (same words as side panels). */
module('Integration | Component | modal/default unsaved-changes guard', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.declines = 0;
        this.set('decline', () => this.declines++);
        // the question goes to the shared confirm (round 2 M.65); the test answers it
        const asked = (this.asked = []);
        Object.defineProperty(this.owner.lookup('service:modals-manager'), 'confirm', { value: (options) => asked.push(options), configurable: true });
    });

    test('an untouched form modal closes straight away', async function (assert) {
        this.set('options', { title: 'New place' });
        await render(hbs`<Modal::Default @modalIsOpened={{true}} @options={{this.options}} @decline={{this.decline}}><input data-test-name /></Modal::Default>`);

        await click(buttonWithText('Cancel'));

        assert.strictEqual(this.declines, 1);
        assert.strictEqual(this.asked.length, 0, 'nothing asked');
    });

    test('after typing, Cancel asks first; แก้ไขต่อ stays, ทิ้งการแก้ไข rolls back and closes', async function (assert) {
        const record = {
            isNew: false,
            hasDirtyAttributes: true,
            rolledBack: 0,
            rollbackAttributes() {
                this.rolledBack++;
            },
        };
        this.set('options', { title: 'Edit place', place: record });
        await render(hbs`<Modal::Default @modalIsOpened={{true}} @options={{this.options}} @decline={{this.decline}}><input data-test-name /></Modal::Default>`);

        await fillIn('[data-test-name]', 'Depot 2');
        assert.dom('.flb--modal.is-unsaved, .is-unsaved').exists('the modal is marked unsaved');

        await click(buttonWithText('Cancel'));
        assert.strictEqual(this.declines, 0, 'not closed yet');
        assert.strictEqual(this.asked.length, 1, 'the shared confirm asks');
        assert.strictEqual(this.asked[0].acceptButtonScheme, 'danger', 'discard is the red action');

        await click(buttonWithText('Cancel'));
        assert.strictEqual(this.asked.length, 1, 'no second dialog while one is open');

        this.asked[0].decline();
        assert.strictEqual(this.declines, 0, 'keep editing stays');

        await click('.flb--modal-header .close');
        assert.strictEqual(this.asked.length, 2, 'the ✕ asks too');

        this.asked[1].confirm();
        assert.strictEqual(this.declines, 1, 'closed');
        assert.strictEqual(record.rolledBack, 1, 'the changed record is rolled back');
    });

    test('search boxes do not count as edits, and options.noUnsavedGuard opts out', async function (assert) {
        this.set('options', { title: 'Pick a driver' });
        await render(
            hbs`<Modal::Default @modalIsOpened={{true}} @options={{this.options}} @decline={{this.decline}}><input type="search" data-test-search /><input data-test-name /></Modal::Default>`
        );

        await fillIn('[data-test-search]', 'som');
        await click(buttonWithText('Cancel'));
        assert.strictEqual(this.declines, 1, 'typing in a search box is not an unsaved change');

        this.set('options', { title: 'Quick note', noUnsavedGuard: true });
        await render(hbs`<Modal::Default @modalIsOpened={{true}} @options={{this.options}} @decline={{this.decline}}><input data-test-name /></Modal::Default>`);
        await fillIn('[data-test-name]', 'x');
        await click(buttonWithText('Cancel'));
        assert.strictEqual(this.declines, 2, 'opted out');
    });
});
