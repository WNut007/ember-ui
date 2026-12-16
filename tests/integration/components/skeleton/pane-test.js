import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | skeleton/pane', function (hooks) {
    setupRenderingTest(hooks);

    test('a record: photo and name in the header, label / value rows in the body', async function (assert) {
        await render(hbs`<Skeleton::Pane />`);
        assert.dom('[data-test-skeleton-pane="view"]').hasAttribute('aria-busy', 'true');
        assert.dom('[data-test-skeleton-photo]').exists();
        assert.dom('[data-test-skeleton-name]').exists();
        assert.true(findAll('[data-test-skeleton-field]').length >= 6);
        assert.dom('[data-skeleton-tab]').exists();
    });

    test('a form: inputs under the labels, no tabs', async function (assert) {
        await render(hbs`<Skeleton::Pane @form={{true}} />`);
        assert.dom('[data-test-skeleton-pane="form"]').exists();
        assert.dom('.ui-skeleton-pane-fields').hasClass('is-form');
        assert.dom('[data-skeleton-tab]').doesNotExist();
    });
});
