import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | layout/resource/panel/identity', function (hooks) {
    setupRenderingTest(hooks);

    test('56px tile, title, status tag, meta chips and header buttons', async function (assert) {
        this.set('onPressCancel', () => {});
        this.set('actionButtons', [{ id: 'edit', icon: 'edit', fn: () => {} }]);

        await render(hbs`
            <Layout::Resource::Panel::Identity @title="GPS-001" @icon="microchip" @status="online" @actionButtons={{this.actionButtons}} @onPressCancel={{this.onPressCancel}}>
                <:meta><MetaChip @icon="link" @text="กข 1234" /></:meta>
            </Layout::Resource::Panel::Identity>
        `);

        // offset sizes: the test container is scaled to 50%, bounding boxes would read 28px
        const tile = this.element.querySelector('[data-test-drawer-header-tile]');
        assert.strictEqual(tile.offsetWidth, 56);
        assert.strictEqual(tile.offsetHeight, 56);
        assert.dom('[data-test-drawer-header-title]').hasText('GPS-001');
        assert.dom('[data-test-drawer-header-status]').hasClass('sc-status-tag');
        assert.dom('[data-test-drawer-header-meta] .sc-meta-chip').hasText('กข 1234');
        assert.dom('.sc-header-btn').exists({ count: 2 }, 'edit + close');
    });

    test('an image replaces the icon; no meta row without meta', async function (assert) {
        await render(hbs`<Layout::Resource::Panel::Identity @title="Truck" @image="/x.png" />`);

        assert.dom('[data-test-drawer-header-tile] img').exists();
        assert.dom('[data-test-drawer-header-meta]').doesNotExist();
        assert.dom('[data-test-drawer-header-status]').doesNotExist();
    });

    test('@round makes a person tile round; objects stay square', async function (assert) {
        await render(hbs`<Layout::Resource::Panel::Identity @title="สมชาย" @icon="user" @round={{true}} />`);
        assert.dom('[data-test-drawer-header-tile]').hasClass('is-round');

        await render(hbs`<Layout::Resource::Panel::Identity @title="Truck" @icon="truck" />`);
        assert.dom('[data-test-drawer-header-tile]').doesNotHaveClass('is-round');
    });
});
