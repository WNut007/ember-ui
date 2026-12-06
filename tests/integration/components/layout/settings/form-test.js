import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, fillIn, settled, triggerKeyEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | layout/settings/form', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.saved = [];
        this.set('engine', 'greedy');
        this.set('seconds', 3600);
        this.set('onSave', async () => {
            this.saved.push({ engine: this.engine, seconds: this.seconds });
            return true;
        });
        this.set('onReset', () => {
            this.set('engine', 'greedy');
            this.set('seconds', 3600);
        });
    });

    test('no bar until something changes; the bar counts changes; save hides it; cancel restores', async function (assert) {
        await render(hbs`
            <Layout::Settings::Form @values={{hash engine=this.engine seconds=this.seconds}} @onSave={{this.onSave}} @onReset={{this.onReset}}>
                <Layout::Settings::Section @icon="cpu" @title="Engine" @description="How orders are matched">
                    <Layout::Settings::Row @label="Engine" @help="Greedy or VROOM">
                        <button type="button" id="pick" {{on "click" (fn (mut this.engine) "vroom")}}>vroom</button>
                    </Layout::Settings::Row>
                    <Layout::Settings::Row @label="Max travel" @help="minutes">
                        <Layout::Settings::UnitInput @value={{this.seconds}} @factor={{60}} @unit="min" @onChange={{fn (mut this.seconds)}} />
                    </Layout::Settings::Row>
                </Layout::Settings::Section>
            </Layout::Settings::Form>
        `);
        assert.dom('[data-test-settings-savebar]').doesNotExist('clean form: no bar, no save button anywhere');
        assert.dom('.sc-settings-section-title').hasText('Engine');
        assert.dom('.sc-settings-row-help').exists({ count: 2 });
        assert.dom('.sc-unit-input-field').hasValue('60', '3600 s shown as 60 minutes');
        assert.dom('.sc-unit-input-addon').hasText('min');

        await click('#pick');
        assert.dom('[data-test-settings-savebar]').exists('a change shows the bar');
        await fillIn('.sc-unit-input-field', '45');
        assert.strictEqual(this.seconds, 2700, '45 minutes stored as 2700 seconds');
        assert.dom('[data-test-settings-dirty-count]').exists();

        await click('[data-test-settings-save] button, button[data-test-settings-save]');
        await settled();
        assert.deepEqual(this.saved, [{ engine: 'vroom', seconds: 2700 }], 'saved the new values once');
        assert.dom('[data-test-settings-savebar]').doesNotExist('saved: the bar goes away');

        await click('#pick');
        assert.dom('[data-test-settings-savebar]').doesNotExist('same value again is not a change');
        this.set('engine', 'greedy');
        assert.dom('[data-test-settings-savebar]').exists();
        await click('[data-test-settings-cancel]');
        assert.dom('[data-test-settings-savebar]').doesNotExist('ยกเลิก puts the stored values back');
    });

    test('Ctrl+S saves a dirty form; a clean form ignores it', async function (assert) {
        await render(hbs`
            <Layout::Settings::Form @values={{hash engine=this.engine}} @onSave={{this.onSave}}>
                <button type="button" id="pick" {{on "click" (fn (mut this.engine) "vroom")}}>vroom</button>
            </Layout::Settings::Form>
        `);
        await triggerKeyEvent(document, 'keydown', 'S', { ctrlKey: true });
        assert.strictEqual(this.saved.length, 0, 'nothing to save');
        await click('#pick');
        await triggerKeyEvent(document, 'keydown', 'S', { ctrlKey: true });
        await settled();
        assert.strictEqual(this.saved.length, 1, 'Ctrl+S saved');
    });

    test('a failed save (false) keeps the bar', async function (assert) {
        this.set('onSave', async () => false);
        await render(hbs`
            <Layout::Settings::Form @values={{hash engine=this.engine}} @onSave={{this.onSave}}>
                <button type="button" id="pick" {{on "click" (fn (mut this.engine) "vroom")}}>vroom</button>
            </Layout::Settings::Form>
        `);
        await click('#pick');
        await click('[data-test-settings-save] button, button[data-test-settings-save]');
        await settled();
        assert.dom('[data-test-settings-savebar]').exists();
    });
});
