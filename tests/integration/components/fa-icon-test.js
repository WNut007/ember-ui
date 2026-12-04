import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, find } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import phosphorNameFor from 'dummy/utils/fa-to-phosphor';

module('Integration | Component | fa-icon (Phosphor mapping)', function (hooks) {
    setupRenderingTest(hooks);

    test('a mapped FontAwesome name renders the Phosphor glyph with FontAwesome classes', async function (assert) {
        await render(hbs`<FaIcon @icon="truck" @size="sm" @fixedWidth={{true}} class="mr-1" />`);
        const svg = find('svg');
        assert.strictEqual(svg.getAttribute('data-ph'), 'truck');
        assert.strictEqual(svg.getAttribute('viewBox'), '0 0 256 256');
        assert.dom(svg).hasClass('svg-inline--fa').hasClass('fa-sm').hasClass('fa-fw').hasClass('mr-1');
        assert.strictEqual(svg.getAttribute('aria-hidden'), 'true');
    });

    test('names that differ in Phosphor are mapped', function (assert) {
        assert.strictEqual(phosphorNameFor('times'), 'x');
        assert.strictEqual(phosphorNameFor('ellipsis-h'), 'dots-three');
        assert.strictEqual(phosphorNameFor('location-dot'), 'map-pin');
        assert.strictEqual(phosphorNameFor(['fas', 'gear']), 'gear');
        assert.strictEqual(phosphorNameFor('not-an-icon-name'), null);
    });

    test('an unmapped name falls back to FontAwesome', async function (assert) {
        await render(hbs`<FaIcon @icon="github" @prefix="fab" />`);
        assert.notOk(find('svg')?.getAttribute('data-ph'), 'brand icons stay FontAwesome');
    });

    test('spin and title are kept', async function (assert) {
        await render(hbs`<FaIcon @icon="rotate" @spin={{true}} @title="กำลังโหลด" />`);
        assert.dom('svg').hasClass('fa-spin').hasAttribute('role', 'img').hasAttribute('aria-label', 'กำลังโหลด');
    });

    test('FontAwesome aliases use the mapping of their canonical name (part 9a.1)', async function (assert) {
        this.set('icon', 'home');
        await render(hbs`<FaIcon @icon={{this.icon}} />`);
        assert.dom('svg').hasAttribute('data-ph', 'house', 'home is house').hasClass('sc-ph-fa');

        this.set('icon', 'sliders-h');
        assert.dom('svg').hasAttribute('data-ph', 'sliders-horizontal', 'sliders-h is sliders');

        this.set('icon', 'store');
        assert.dom('svg').hasAttribute('data-ph', 'storefront');
    });
});
