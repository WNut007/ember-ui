import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { task } from 'ember-concurrency';
import EmberObject from '@ember/object';

function saveTaskHost(onPerform) {
    return EmberObject.extend({
        save: task(function* (resource, options) {
            onPerform({ resource, options });
            yield Promise.resolve();
        }),
    }).create();
}

module('Integration | Component | layout/resource/panel/header-actions', function (hooks) {
    setupRenderingTest(hooks);

    let pressed;

    hooks.beforeEach(function () {
        pressed = [];
        this.set('resource', { id: 'ord_1', isNew: false });
    });

    module('the save button', function () {
        test('no save button is rendered without a save task', async function (assert) {
            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} />`);

            assert.dom('button.btn').doesNotExist();
        });

        test('an existing record offers "Save Changes"', async function (assert) {
            this.set(
                'host',
                saveTaskHost(() => {})
            );

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} @pojoResource={{true}} />`);

            assert.dom('button.btn').containsText('Save Changes');
            assert.dom('button.btn svg').hasClass('fa-floppy-disk', 'the save icon is used');
        });

        test('a new record offers "Create <ModelName>"', async function (assert) {
            this.set(
                'host',
                saveTaskHost(() => {})
            );
            this.set('resource', { isNew: true });

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} @pojoResource={{true}} @modelName="Purchase Order" />`);

            assert.dom('button.btn').containsText('Create Purchase Order');
            assert.dom('button.btn svg').hasClass('fa-check');
        });

        test('an unnamed new record falls back to "Resource"', async function (assert) {
            this.set(
                'host',
                saveTaskHost(() => {})
            );
            this.set('resource', { isNew: true });

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} @pojoResource={{true}} />`);

            assert.dom('button.btn').containsText('Create Resource');
        });

        test('the model name is derived from the record class and titleized', async function (assert) {
            this.set(
                'host',
                saveTaskHost(() => {})
            );

            class PurchaseOrder {
                static modelName = 'purchase-order';
                isNew = true;
            }
            this.set('resource', new PurchaseOrder());

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} @pojoResource={{true}} />`);

            assert.dom('button.btn').containsText('Create Purchase Order');
        });

        test('saving performs the task with the record and options', async function (assert) {
            const performed = [];
            this.set(
                'host',
                saveTaskHost((payload) => performed.push(payload))
            );
            this.set('saveOptions', { closeAfter: true });

            await render(hbs`
                <Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} @saveOptions={{this.saveOptions}} @pojoResource={{true}} />
            `);
            await click('button.btn');

            assert.strictEqual(performed.length, 1);
            assert.strictEqual(performed[0].resource, this.resource);
            assert.deepEqual(performed[0].options, { closeAfter: true });
        });

        test('the save button can be disabled', async function (assert) {
            this.set(
                'host',
                saveTaskHost(() => {})
            );

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} @pojoResource={{true}} @saveDisabled={{true}} />`);

            assert.dom('button.btn').isDisabled();
        });

        test('a non-pojo resource routes through the permission check', async function (assert) {
            this.set(
                'host',
                saveTaskHost(() => {})
            );

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @saveTask={{this.host.save}} />`);

            assert.dom('button.btn').containsText('Save Changes', 'the save button still renders');
        });

        test('a record the user may not write gets no save button at all (Part 10)', async function (assert) {
            const abilities = this.owner.lookup('service:abilities');
            abilities.can = (permission) => permission !== 'fleet-ops update vehicle';
            class Vehicle {
                static modelName = 'vehicle';
                isNew = false;
            }
            this.set('vehicle', new Vehicle());
            this.set(
                'host',
                saveTaskHost(() => {})
            );

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.vehicle}} @saveTask={{this.host.save}} />`);

            assert.dom('button.btn').doesNotExist();
        });
    });

    module('action buttons', function () {
        test('a plain action button is rendered and clickable', async function (assert) {
            this.set('actionButtons', [{ text: 'Duplicate', type: 'default', onClick: () => pressed.push('duplicate') }]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);
            await click('button.btn');

            assert.deepEqual(pressed, ['duplicate']);
        });

        test('an action button with items becomes a dropdown', async function (assert) {
            this.set('actionButtons', [
                {
                    text: 'More',
                    triggerClass: 'my-trigger',
                    items: [{ text: 'Duplicate', icon: 'copy', fn: () => pressed.push('duplicate') }, { separator: true }, { label: 'Archive', onClick: () => pressed.push('archive') }],
                },
            ]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);
            await click('.my-trigger');

            const items = findAll('.next-dd-item');
            assert.deepEqual(
                items.map((item) => item.textContent.trim()),
                ['Duplicate', 'Archive']
            );
            assert.dom('.next-dd-menu-seperator').exists();

            await click(items[1]);
            assert.deepEqual(pressed, ['archive']);
        });

        test('a component-backed action button is rendered', async function (assert) {
            this.set('actionButtons', [{ component: 'spinner', size: 'lg' }]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);

            assert.dom('.fleetbase-loader').exists();
        });

        test('no action buttons renders none', async function (assert) {
            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} />`);

            assert.deepEqual(findAll('button.btn'), []);
        });
    });

    module('cancelling', function () {
        test('a cancel button appears only when a handler is given', async function (assert) {
            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} />`);

            assert.dom('.next-content-overlay-panel-cancel-button').doesNotExist();
        });

        test('cancelling reports it', async function (assert) {
            this.set('onPressCancel', () => pressed.push('cancel'));

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @onPressCancel={{this.onPressCancel}} @cancelButtonClass="my-cancel" />`);
            await click('.my-cancel');

            assert.deepEqual(pressed, ['cancel']);
            assert.dom('.my-cancel svg').hasClass('ph-x', 'the close icon is the Phosphor cross');
            assert.dom('.my-cancel').hasClass('sc-header-btn', 'shared 34x34 header button');
            assert.dom('.my-cancel').hasAttribute('aria-label', 'Close');
        });
    });

    module('shared header icon buttons', function () {
        test('edit and the more menu are 34x34 header buttons with Phosphor icons and labels, a divider before close', async function (assert) {
            this.set('onPressCancel', () => pressed.push('cancel'));
            this.set('actionButtons', [
                { icon: 'pencil', fn: () => pressed.push('edit') },
                { id: 'more', icon: 'ellipsis-h', iconPrefix: 'fas', items: [{ text: 'Delete', fn: () => pressed.push('delete') }] },
            ]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} @onPressCancel={{this.onPressCancel}} />`);

            const buttons = findAll('.sc-header-btn');
            assert.deepEqual(
                buttons.map((b) => [
                    b
                        .querySelector('svg')
                        .getAttribute('class')
                        .match(/ph-([a-z-]+)$/)[1],
                    b.getAttribute('aria-label'),
                ]),
                [
                    ['pencil-simple', 'Edit'],
                    ['dots-three-bold', 'More'],
                    ['x', 'Close'],
                ]
            );
            // cc-review-1 §6: no vertical separators inside panel / drawer headers
            assert.dom('.sc-header-divider').doesNotExist('no separator before close');
            assert.dom('button.btn').doesNotExist('no old-style buttons left');

            await click(buttons[0]);
            await click('[data-test-header-icon-button="dots-three-bold"]');
            await click(findAll('.next-dd-item')[0]);
            await click('[data-test-header-close]');
            assert.deepEqual(pressed, ['edit', 'delete', 'cancel']);
        });

        // cc-review-1 §5: e.g. the maintenance schedule's ▷ "run now" was a bordered button next to the ghost ones
        test('an icon-only action such as play is a ghost header button labelled by its help text', async function (assert) {
            this.set('actionButtons', [{ icon: 'play', helpText: 'Run now', fn: () => pressed.push('run') }]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);

            assert.dom('button.btn').doesNotExist('no bordered button');
            assert.dom('[data-test-header-icon-button="play"]').hasClass('sc-header-btn').hasAttribute('aria-label', 'Run now');
            await click('[data-test-header-icon-button="play"]');
            assert.deepEqual(pressed, ['run']);
        });

        test('a danger delete button moves into the ⋯ menu as the last red item after a divider', async function (assert) {
            this.set('onPressCancel', () => {});
            this.set('actionButtons', [
                { id: 'edit', icon: 'edit', fn: () => pressed.push('edit') },
                { id: 'delete', icon: 'trash', type: 'danger', fn: () => pressed.push('delete') },
                { id: 'more', icon: 'ellipsis-h', items: [{ text: 'Attach', fn: () => pressed.push('attach') }] },
            ]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} @onPressCancel={{this.onPressCancel}} />`);

            assert.dom('[data-test-header-icon-button="trash"]').doesNotExist('no delete header button');
            assert.dom('button.btn-danger').doesNotExist('no filled danger button');
            assert.strictEqual(findAll('.sc-header-btn').length, 3, 'edit · ⋯ · close');

            await click('[data-test-header-icon-button="dots-three-bold"]');
            const items = findAll('.next-dd-menu .next-dd-item');
            assert.strictEqual(items.length, 2);
            assert.dom(items[1]).hasClass('sc-dd-item-danger');
            assert.dom(items[1]).hasAttribute('data-test-header-menu-danger');
            assert.dom('.next-dd-menu .next-dd-menu-seperator').exists({ count: 1 }, 'divider before the destructive item');

            await click(items[1]);
            assert.deepEqual(pressed, ['delete']);
        });

        test('a labelled danger button (freeze) gets a ⋯ menu of its own when there is none', async function (assert) {
            this.set('actionButtons', [
                { label: 'เติมเงิน', type: 'primary', onClick: () => pressed.push('topup') },
                { label: 'ระงับกระเป๋าเงิน', icon: 'lock', type: 'danger', onClick: () => pressed.push('freeze') },
            ]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);

            assert.dom('button.btn').exists({ count: 1 }, 'only the labelled primary action stays in the header');
            assert.dom('button.btn').containsText('เติมเงิน');

            await click('[data-test-header-icon-button="dots-three-bold"]');
            assert.dom('.next-dd-menu .sc-dd-item-danger').hasText('ระงับกระเป๋าเงิน');
            assert.dom('.next-dd-menu .next-dd-menu-seperator').doesNotExist('nothing to separate from');
        });

        test('a destructive action without permission is left out of the menu', async function (assert) {
            this.owner.lookup('service:abilities').can = () => false;
            this.set('actionButtons', [{ id: 'delete', icon: 'trash', type: 'danger', permission: 'fleet-ops delete part', fn: () => {} }]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);

            assert.dom('[data-test-header-icon-button="dots-three-bold"]').doesNotExist('no empty menu');
            assert.dom('[data-test-header-icon-button="trash"]').doesNotExist();
        });

        test('a button without permission is not shown (Part 10: hide, do not disable)', async function (assert) {
            const abilities = this.owner.lookup('service:abilities');
            abilities.can = () => false;
            abilities.cannot = () => true;
            this.set('actionButtons', [{ icon: 'pencil', permission: 'fleet-ops update vehicle', fn: () => pressed.push('edit') }]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);

            assert.dom('.sc-header-btn').doesNotExist();
            assert.dom('.sc-header-divider').doesNotExist('no close button, no divider');
        });

        test('⋯ menu items without permission are left out; a disabled one explains why', async function (assert) {
            this.owner.lookup('service:abilities').can = (permission) => permission !== 'fleet-ops delete order';
            this.set('actionButtons', [
                {
                    id: 'more',
                    icon: 'ellipsis-h',
                    items: [
                        { text: 'Edit details', disabled: true, disabledReason: 'ออร์เดอร์ปิดแล้ว', permission: 'fleet-ops update order', fn: () => {} },
                        { separator: true },
                        { text: 'Delete order', permission: 'fleet-ops delete order', fn: () => {} },
                    ],
                },
            ]);

            await render(hbs`<Layout::Resource::Panel::HeaderActions @resource={{this.resource}} @actionButtons={{this.actionButtons}} />`);
            await click('[data-test-header-icon-button="dots-three-bold"]');

            assert.deepEqual(
                findAll('.next-dd-menu .next-dd-item').map((el) => el.textContent.trim()),
                ['Edit details']
            );
            assert.dom('.next-dd-menu .next-dd-menu-seperator').doesNotExist('no separator left hanging');
            assert.dom('.next-dd-menu .next-dd-item').hasClass('disabled');
            assert.dom('.ember-attacher').includesText('ออร์เดอร์ปิดแล้ว');
        });
    });

    test('it yields a default block and an end block', async function (assert) {
        await render(hbs`
            <Layout::Resource::Panel::HeaderActions @resource={{this.resource}}>
                <:default><span class="lead">lead</span></:default>
                <:end><span class="trail">trail</span></:end>
            </Layout::Resource::Panel::HeaderActions>
        `);

        assert.dom('.lead').hasText('lead');
        assert.dom('.trail').hasText('trail');
    });
});
