import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, find } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import bootstrapNameFor from 'dummy/utils/icon-names';

module('Integration | Component | fa-icon (Bootstrap Icons mapping)', function (hooks) {
    setupRenderingTest(hooks);

    test('a mapped FontAwesome name renders the Bootstrap icon with FontAwesome classes', async function (assert) {
        await render(hbs`<FaIcon @icon="truck" @size="sm" @fixedWidth={{true}} class="mr-1" />`);
        const svg = find('svg');
        assert.strictEqual(svg.getAttribute('data-bi'), 'truck');
        assert.strictEqual(svg.getAttribute('viewBox'), '0 0 16 16');
        assert.dom(svg).hasClass('svg-inline--fa').hasClass('fa-sm').hasClass('fa-fw').hasClass('mr-1');
        assert.strictEqual(svg.getAttribute('aria-hidden'), 'true');
    });

    test('names that differ in Bootstrap Icons are mapped', function (assert) {
        assert.strictEqual(bootstrapNameFor('times'), 'x-lg');
        assert.strictEqual(bootstrapNameFor('ellipsis-h'), 'three-dots');
        assert.strictEqual(bootstrapNameFor('location-dot'), 'geo-alt');
        assert.strictEqual(bootstrapNameFor(['fas', 'gear']), 'gear');
        assert.strictEqual(bootstrapNameFor('not-an-icon-name'), null);
    });

    test('an unmapped name falls back to FontAwesome', async function (assert) {
        await render(hbs`<FaIcon @icon="github" @prefix="fab" />`);
        assert.notOk(find('svg')?.getAttribute('data-bi'), 'brand icons stay FontAwesome');
    });

    test('spin and title are kept', async function (assert) {
        await render(hbs`<FaIcon @icon="rotate" @spin={{true}} @title="กำลังโหลด" />`);
        assert.dom('svg').hasClass('fa-spin').hasAttribute('role', 'img').hasAttribute('aria-label', 'กำลังโหลด');
    });

    test('FontAwesome aliases use the mapping of their canonical name (part 9a.1)', async function (assert) {
        this.set('icon', 'home');
        await render(hbs`<FaIcon @icon={{this.icon}} />`);
        assert.dom('svg').hasAttribute('data-bi', 'house', 'home is house').hasClass('sc-bi-fa');

        this.set('icon', 'sliders-h');
        assert.dom('svg').hasAttribute('data-bi', 'sliders', 'sliders-h is sliders');

        this.set('icon', 'store');
        assert.dom('svg').hasAttribute('data-bi', 'shop');
    });
});
