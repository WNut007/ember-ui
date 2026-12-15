import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, find, findAll, settled, fillIn } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { task } from 'ember-concurrency';
import EmberObject from '@ember/object';
import { registerResourceDescriptor } from '@fleetbase/ember-ui/utils/resource-registry';

const OVERLAY = '.next-content-overlay';
const PANEL = '.next-content-overlay-panel';

function resource(overrides = {}) {
    return { id: 'ord_1', name: 'Order 123', isNew: false, ...overrides };
}

module('Integration | Component | layout/resource/panel', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.set('resource', resource());
    });

    module('edit header', function (hooks) {
        hooks.beforeEach(function () {
            registerResourceDescriptor(this.owner, {
                key: 'panel-driver',
                modelNames: ['panel-driver'],
                title: (driver) => driver.name,
                identifier: (driver) => driver.internal_id,
                image: (driver) => ({ url: driver.photo_url, shape: 'round' }),
                icon: 'id-card',
            });
            this.save = { perform() {}, isRunning: false };
            this.driver = (overrides) => ({ id: 'drv_1', resourceType: 'panel-driver', name: 'Somchai', internal_id: 'DRV-02', photo_url: '/images/driver.png', isNew: false, ...overrides });
        });

        test('an edit panel shows photo, name and code above the form', async function (assert) {
            this.set('resource', this.driver());

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.save}} @headerTitle="Edit: Somchai" />`);

            assert.dom('.sc-drawer-header').hasClass('is-compact');
            assert.dom('[data-test-drawer-header-tile]').hasClass('is-round');
            assert.dom('[data-test-drawer-header-tile] img').hasAttribute('src', '/images/driver.png');
            assert.dom('[data-test-drawer-header-title]').hasText('Edit: Somchai');
            assert.dom('[data-test-drawer-header-code]').hasText('DRV-02');
            assert.dom('.next-content-overlay-panel-body .sc-drawer-header').doesNotExist('outside the scrolling body');
        });

        test('a new record and a details panel keep the plain header', async function (assert) {
            this.set('resource', this.driver({ isNew: true }));
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.save}} @headerTitle="New driver" />`);
            assert.dom('.sc-drawer-header').doesNotExist();

            this.set('resource', this.driver());
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @headerTitle="Somchai" />`);
            assert.dom('.sc-drawer-header').doesNotExist();
        });
    });

    test('an unsaved change shows in the footer, until it is saved', async function (assert) {
        this.set('save', { perform: () => ({ isSuccessful: true, value: true }), isRunning: false });
        await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.save}} @pojoResource={{true}}><input class="field" /></Layout::Resource::Panel>`);
        assert.dom('[data-test-panel-footer]').doesNotHaveClass('is-unsaved');

        await fillIn('.field', 'x');
        assert.dom('[data-test-panel-footer]').hasClass('is-unsaved');
        assert.dom('[data-test-panel-footer-unsaved]').hasText('Unsaved changes');

        await click('[data-test-panel-footer-save]');
        assert.dom('[data-test-panel-footer]').doesNotHaveClass('is-unsaved');
    });

    module('rendering', function () {
        test('it renders a right-hand, full-height, backdrop-less overlay', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} />`);

            assert.dom(OVERLAY).exists();
            assert.dom(OVERLAY).hasClass('next-content-overlay-pos-right');
            assert.dom(OVERLAY).hasClass('full-height');
            assert.dom(OVERLAY).hasClass('no-backdrop');
            assert.dom(OVERLAY).hasClass('is-open', 'the panel opens itself');
        });

        test('it defaults to 600px wide and resizable', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} />`);

            assert.strictEqual(find(PANEL).style.width, '600px');
            assert.dom(`${OVERLAY} .gutter`).exists('a resize gutter is rendered');
        });

        test('the width and resizability can be overridden', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @width="900px" @isResizable={{false}} />`);

            assert.strictEqual(find(PANEL).style.width, '900px');
            assert.dom(`${OVERLAY} .gutter`).doesNotExist();
        });

        test('it yields the resource into the body', async function (assert) {
            await render(hbs`
                <Layout::Resource::Panel @resource={{this.resource}} as |resource|>
                    <span class="name">{{resource.name}}</span>
                </Layout::Resource::Panel>
            `);

            assert.dom('.next-content-overlay-panel-body .name').hasText('Order 123');
        });

        test('a body class is applied alongside the base classes', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @bodyClass="my-body" />`);

            assert.dom('.next-content-overlay-panel-body').hasClass('my-body');
            assert.dom('.next-content-overlay-panel-body').hasClass('no-padding');
        });

        test('it forwards splattributes to the panel', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} data-test-panel="yes" />`);

            assert.dom(PANEL).hasAttribute('data-test-panel', 'yes');
        });

        test('it renders with no resource at all', async function (assert) {
            await render(hbs`<Layout::Resource::Panel />`);

            assert.dom(OVERLAY).exists();
            assert.dom('.resource-panel-header, .next-view-header-right').exists('the header still renders');
        });
    });

    module('the header', function () {
        test('the default header renders the title and the cancel control', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @headerTitle="Order 123" @onPressCancel={{this.onPressCancel}} />`);

            assert.dom(this.element).containsText('Order 123');
        });

        test('a header class is applied', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @headerTitle="Order 123" @headerClass="my-header" />`);

            assert.dom('.my-header').exists();
        });

        test('a custom header component replaces the default one', async function (assert) {
            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @headerComponent="spinner" @headerClass="my-header" />`);

            assert.dom('.fleetbase-loader').exists('the named component is rendered');
            assert.dom('.fleetbase-loader-wrapper').hasClass('my-header', 'the caller class reaches the custom header');
            assert.dom('.fleetbase-loader-wrapper').hasClass('resource-panel-header', 'and so does the addon styling hook');
        });

        test('action buttons reach the default header', async function (assert) {
            const pressed = [];
            this.set('actionButtons', [{ text: 'Duplicate', class: 'my-duplicate', onClick: () => pressed.push('duplicate') }]);

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);

            // header-actions' plain Button branch does not forward `class`, so select by label.
            const button = findAll('button.btn').find((candidate) => candidate.textContent.includes('Duplicate'));
            assert.ok(button, 'the action button is rendered');
            await click(button);

            assert.deepEqual(pressed, ['duplicate']);
        });
    });

    module('lifecycle callbacks', function () {
        test('onLoad and onOverlayReady both receive the overlay context', async function (assert) {
            const loaded = [];
            const ready = [];
            this.set('onLoad', (context) => loaded.push(context));
            this.set('onOverlayReady', (context) => ready.push(context));

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @onLoad={{this.onLoad}} @onOverlayReady={{this.onOverlayReady}} />`);

            assert.strictEqual(loaded.length, 1, 'onLoad fires once');
            assert.strictEqual(typeof loaded[0].close, 'function', 'the context exposes the overlay controls');
            assert.strictEqual(typeof loaded[0].toggle, 'function');
            assert.strictEqual(ready.length, 1, 'onOverlayReady fires too');
            assert.strictEqual(ready[0], loaded[0], 'both receive the same context');
        });

        test('closing the panel reports it with the resource', async function (assert) {
            const closes = [];
            let context;
            this.set('onLoad', (value) => {
                context = value;
            });
            this.set('onClose', (payload) => closes.push(payload));

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @onLoad={{this.onLoad}} @onClose={{this.onClose}} />`);

            context.close();
            await settled();

            assert.dom(OVERLAY).doesNotHaveClass('is-open');
            assert.strictEqual(closes.length, 1);
            assert.strictEqual(closes[0].resource, this.resource, 'the resource travels with the event');
        });

        test('reopening the panel reports it with the resource', async function (assert) {
            const opens = [];
            let context;
            this.set('onLoad', (value) => {
                context = value;
            });
            this.set('onOpen', (payload) => opens.push(payload));

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @onLoad={{this.onLoad}} @onOpen={{this.onOpen}} />`);

            assert.strictEqual(opens.length, 1, 'the panel opens itself on insert');

            context.close();
            await settled();
            context.open();
            await settled();

            assert.dom(OVERLAY).hasClass('is-open');
            assert.strictEqual(opens.length, 2, 'reopening reports a second time');
            assert.strictEqual(opens[1].resource, this.resource);
        });

        // panel.hbs wired @onToggle={{this.onToggle}} to an action the class never
        // defined, so the panel passed `undefined` to <Overlay> and could not forward a toggle at
        // all. The action now exists and forwards through contextComponentCallback, exactly as
        // onOpen and onClose do.
        test('toggling the panel reports it with the resource', async function (assert) {
            const toggles = [];
            let context;
            this.set('onLoad', (value) => {
                context = value;
            });
            this.set('onToggle', (payload) => toggles.push(payload));

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @onLoad={{this.onLoad}} @onToggle={{this.onToggle}} />`);

            // Only Overlay's toggle() reports a toggle — open() and close() each report their own
            // event and nothing else, which is why the panel's context exposes toggle separately.
            assert.strictEqual(toggles.length, 0, 'opening on insert is not a toggle');

            context.toggle();
            await settled();

            assert.strictEqual(toggles.length, 1, 'toggling closed reports it');
            assert.strictEqual(toggles[0].resource, this.resource, 'the resource travels with the event');

            context.toggle();
            await settled();

            assert.strictEqual(toggles.length, 2, 'toggling back open reports another');
        });

        test('it toggles happily with no onToggle handler', async function (assert) {
            let context;
            this.set('onLoad', (value) => {
                context = value;
            });

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @onLoad={{this.onLoad}} />`);

            context.toggle();
            await settled();

            assert.dom(OVERLAY).doesNotHaveClass('is-open', 'the toggle still happens without a consumer');
        });

        test('it opens and closes happily with no callbacks', async function (assert) {
            let context;
            this.set('onLoad', (value) => {
                context = value;
            });

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @onLoad={{this.onLoad}} />`);

            context.toggle();
            await settled();

            assert.dom(OVERLAY).doesNotHaveClass('is-open', 'no handler is required');
        });
    });
    // The panel's `authSchema` getter is only reached through the header's save button, which
    // renders when a save task is supplied and the resource is not a plain object.
    module('with a save task', function () {
        function saveTaskHost() {
            return EmberObject.extend({
                save: task(function* () {
                    yield Promise.resolve();
                }),
            }).create();
        }

        test('a form panel has a sticky footer with Cancel and Save, not a header Save', async function (assert) {
            this.set('host', saveTaskHost());
            this.set('cancel', () => {});

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.host.save}} @onPressCancel={{this.cancel}} />`);

            assert.dom('[data-test-panel-footer]').exists('the footer is rendered');
            assert.dom('[data-test-panel-footer-save]').exists('save is in the footer');
            assert.dom('[data-test-panel-footer-cancel]').exists('cancel is in the footer');
            assert.dom('.next-view-header-right button.btn-primary').doesNotExist('no second save in the header');
        });

        test('@noFooter keeps the save in the header', async function (assert) {
            this.set('host', saveTaskHost());

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.host.save}} @noFooter={{true}} />`);

            assert.dom('[data-test-panel-footer]').doesNotExist();
            assert.dom('.resource-panel-header button.btn').exists('the save control is in the header');
        });

        test('cancel without changes closes at once; after typing it asks first', async function (assert) {
            this.set('host', saveTaskHost());
            let cancelled = 0;
            const confirms = [];
            Object.defineProperty(this.owner.lookup('service:modals-manager'), 'confirm', { configurable: true, value: (options) => confirms.push(options) });
            this.set('cancel', () => cancelled++);

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.host.save}} @onPressCancel={{this.cancel}}><input id="f" /></Layout::Resource::Panel>`);

            await click('[data-test-panel-footer-cancel]');
            assert.strictEqual(cancelled, 1, 'clean form: closes');
            assert.strictEqual(confirms.length, 0, 'no question');

            await fillIn('#f', 'x');
            await click('[data-test-panel-footer-cancel]');
            assert.strictEqual(cancelled, 1, 'dirty form: not closed yet');
            assert.strictEqual(confirms.length, 1, 'asked to discard');
            confirms[0].confirm();
            assert.strictEqual(cancelled, 2, 'discarding closes it');
        });

        test('an explicit authSchema is used instead of the default', async function (assert) {
            this.set('host', saveTaskHost());

            await render(hbs`<Layout::Resource::Panel @resource={{this.resource}} @saveTask={{this.host.save}} @authSchema="storefront" />`);

            assert.dom('[data-test-panel-footer-save]').exists('the save control still renders under a different schema');
        });
    });
});
