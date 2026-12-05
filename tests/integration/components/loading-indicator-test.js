import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | loading-indicator', function (hooks) {
    setupRenderingTest(hooks);

    test('the bar appears for slow work and clears when it ends', async function (assert) {
        this.set('active', true);
        await render(hbs`<LoadingIndicator @active={{this.active}} @delay={{50}} @min={{100}} />`);
        // render() waits for run-loop timers, so the delay has already passed here (the unit test covers the delay)
        await waitUntil(() => document.querySelector('[data-test-loading-bar]').dataset.visible === 'true', { timeout: 1000 });
        assert.dom('[data-test-loading-bar]').hasClass('is-visible').hasAttribute('aria-busy', 'true');
        this.set('active', false);
        await waitUntil(() => document.querySelector('[data-test-loading-bar]').dataset.visible === 'false', { timeout: 1000 });
        assert.dom('[data-test-loading-bar]').doesNotHaveClass('is-visible', 'cleared after the work ends');
    });

    test('the pill shows its text over a map and stays hidden for quick work', async function (assert) {
        this.set('active', false);
        await render(hbs`<div style="position:relative;height:200px"><LoadingIndicator @kind="pill" @active={{this.active}} @delay={{50}} @min={{50}} /></div>`);
        assert.dom('[data-test-loading-pill]').hasAttribute('data-visible', 'false');
        this.set('active', true);
        await waitUntil(() => document.querySelector('[data-test-loading-pill]').dataset.visible === 'true', { timeout: 1000 });
        assert.dom('[data-test-loading-pill]').hasText('Loading…');
        this.set('active', false);
        await waitUntil(() => document.querySelector('[data-test-loading-pill]').dataset.visible === 'false', { timeout: 1000 });
        assert.dom('[data-test-loading-pill]').hasNoText();
    });
});
