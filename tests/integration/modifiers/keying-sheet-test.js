import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, fillIn, focus, triggerKeyEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Modifier | keying-sheet', function (hooks) {
    setupRenderingTest(hooks);

    test('Enter walks down the column and ends on Save; a wrong number stops the save', async function (assert) {
        let saved = 0;
        this.set('save', () => saved++);
        await render(hbs`
            <div class="sc-settings-form">
                <table {{keying-sheet}}>
                    <tbody>
                        <tr><td><input class="a1" type="tel" /></td><td><input class="b1" type="tel" /></td></tr>
                        <tr><td><input class="a2" type="tel" /></td><td><input class="b2" type="tel" /></td></tr>
                    </tbody>
                </table>
                <button type="button" class="btn-primary" data-test-panel-footer-save {{on "click" this.save}}>Save</button>
            </div>
        `);
        await focus('.b1');
        assert.dom('tr.focus .b1').exists();
        await triggerKeyEvent('.b1', 'keydown', 'Enter');
        assert.dom('.b2').isFocused();
        await triggerKeyEvent('.b2', 'keydown', 'Enter', { shiftKey: true });
        assert.dom('.b1').isFocused();
        await triggerKeyEvent('.b2', 'keydown', 'Enter');
        assert.dom('.btn-primary').isFocused();

        await fillIn('.a1', 'abc');
        assert.dom('.a1').hasClass('bad');
        await click('.btn-primary');
        assert.strictEqual(saved, 0);
        await fillIn('.a1', '1,200');
        await click('.btn-primary');
        assert.strictEqual(saved, 1);
    });
});
