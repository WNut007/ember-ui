import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render, click } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import ObjectProxy from '@ember/object/proxy';
import { registerResourceDescriptor, setResourceOpener } from '@fleetbase/ember-ui/utils/resource-registry';

const CELL = '[data-test-identity-cell]';
const LABEL = '[data-test-identity-label]';

module('Integration | Component | table/cell/identity', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.owner.register('template:components/widget/summary', hbs`<span data-test-widget-summary>{{@resource.name}}</span>`);
        this.set('row', { resourceType: 'widget', id: 'w1', name: 'Widget One' });
        this.set('column', {});
    });

    function registerWidget(owner, overrides = {}) {
        return registerResourceDescriptor(owner, {
            key: 'widget',
            icon: 'cube',
            modelNames: ['widget'],
            title: (record) => record.name,
            ...overrides,
        });
    }

    const TEMPLATE = hbs`<Table::Cell::Identity @row={{this.row}} @value={{this.value}} @column={{this.column}} @onClick={{this.onClick}} />`;

    module('choosing the resource', function () {
        test('the row itself is the resource by default', async function (assert) {
            registerWidget(this.owner);

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Widget One');
            assert.dom('[data-resource-type="widget"]').exists();
        });

        test('an object @value is preferred over the row', async function (assert) {
            registerWidget(this.owner);
            this.set('value', { resourceType: 'widget', name: 'From value' });

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('From value');
        });

        test('a plain @value is not a resource, so the row is used', async function (assert) {
            registerWidget(this.owner);
            this.set('value', 'just text');

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Widget One');
        });

        test('column.resourcePath may name a path on the row', async function (assert) {
            registerWidget(this.owner);
            this.set('row', { id: 'r1', widget: { resourceType: 'widget', name: 'Nested widget' } });
            this.set('column', { resourcePath: 'widget' });

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Nested widget');
        });

        test('column.resourcePath may be a function', async function (assert) {
            registerWidget(this.owner);
            this.set('column', { resourcePath: (row) => ({ resourceType: 'widget', name: `Computed from ${row.id}` }) });

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Computed from w1');
        });

        test('a proxied resource is unwrapped', async function (assert) {
            registerWidget(this.owner);
            this.set('row', { widget: ObjectProxy.create({ content: { resourceType: 'widget', name: 'Proxied' } }) });
            this.set('column', { resourcePath: 'widget' });

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Proxied');
        });

        test('a resourcePath is read safely when there is no row at all', async function (assert) {
            registerWidget(this.owner);
            this.set('row', null);
            this.set('column', { resourcePath: 'widget', emptyText: 'Nothing' });

            await render(TEMPLATE);

            assert.dom('[data-test-identity-empty-text]').hasText('Nothing', 'a missing row reads as no resource rather than throwing');
        });

        test('with no resource it shows the empty text', async function (assert) {
            this.set('row', null);

            await render(TEMPLATE);
            assert.dom('[data-test-identity-empty-text]').hasText('—');

            this.set('column', { emptyText: 'None' });
            assert.dom('[data-test-identity-empty-text]').hasText('None');
        });
    });

    module('the label', function () {
        test('column.labelPath reads a path, falling back to the descriptor title', async function (assert) {
            registerWidget(this.owner);
            this.set('row', { resourceType: 'widget', name: 'Widget One', nickname: 'Wodget' });

            this.set('column', { labelPath: 'nickname' });
            await render(TEMPLATE);
            assert.dom(LABEL).hasText('Wodget');

            this.set('column', { labelPath: 'missing' });
            assert.dom(LABEL).hasText('Widget One', 'an empty path falls back to the title');
        });

        test('column.labelPath may be a function', async function (assert) {
            registerWidget(this.owner);
            this.set('column', { labelPath: (resource) => `Fn ${resource.name}` });

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Fn Widget One');
        });

        test('column.labelValue is used literally or called', async function (assert) {
            registerWidget(this.owner);

            this.set('column', { labelValue: 'Literal' });
            await render(TEMPLATE);
            assert.dom(LABEL).hasText('Literal');

            this.set('column', { labelValue: (resource) => `Called ${resource.name}` });
            assert.dom(LABEL).hasText('Called Widget One');
        });

        test('column.labelFormatter wins over everything', async function (assert) {
            registerWidget(this.owner);
            this.set('column', { labelFormatter: () => 'Formatted', labelValue: 'Literal', labelPath: 'name' });

            await render(TEMPLATE);

            assert.dom(LABEL).hasText('Formatted');
        });
    });

    test('a row is one line: the name, without a photo, dot or badges, whatever the column asks for', async function (assert) {
        registerWidget(this.owner, { online: () => true, badges: () => [{ key: 'plate', label: 'กข 1234' }], image: () => ({ url: '/img/a.png' }) });
        this.set('column', { mediaPath: 'photo', showOnlineIndicator: true, badges: [{ label: 'Listed' }] });

        await render(TEMPLATE);

        assert.dom(CELL).hasText('Widget One');
        assert.dom(`${CELL} img, ${CELL} i, ${CELL} svg`).doesNotExist();
        assert.dom(LABEL).hasClass('truncate').hasAttribute('data-sc-tooltip-overflow');
    });

    module('clicking', function () {
        test('with nothing to do the cell is static', async function (assert) {
            registerWidget(this.owner);

            await render(TEMPLATE);

            assert.dom('[data-test-identity-static]').exists();
            assert.dom('[data-test-identity-button]').doesNotExist();
        });

        test('an opener makes it a button that opens the resource', async function (assert) {
            registerWidget(this.owner);
            const opened = [];
            setResourceOpener(this.owner, 'widget', (record) => {
                opened.push(record);
                return true;
            });

            await render(TEMPLATE);
            await click('[data-test-identity-button]');

            assert.deepEqual(opened, [this.row]);
        });

        test('@onClick, column.onClick and column.action all run', async function (assert) {
            registerWidget(this.owner);
            const calls = [];
            this.set('onClick', () => calls.push('arg'));
            this.set('column', { onClick: () => calls.push('column'), action: () => calls.push('action') });

            await render(TEMPLATE);
            await click('[data-test-identity-button]');

            assert.deepEqual(calls, ['arg', 'column', 'action'], 'every handler is given its turn');
        });

        test('a handler stops the resource being opened as well', async function (assert) {
            registerWidget(this.owner);
            const opened = [];
            const calls = [];
            setResourceOpener(this.owner, 'widget', (record) => {
                opened.push(record);
                return true;
            });
            this.set('onClick', () => calls.push('handled'));

            await render(TEMPLATE);
            await click('[data-test-identity-button]');

            assert.deepEqual(calls, ['handled']);
            assert.deepEqual(opened, [], 'the opener is not also run');
        });

        test('column.action alone is enough to make it clickable', async function (assert) {
            registerWidget(this.owner);
            const calls = [];
            this.set('column', { action: () => calls.push('action') });

            await render(TEMPLATE);
            await click('[data-test-identity-button]');

            assert.deepEqual(calls, ['action']);
        });
    });

    module('permissions', function () {
        test('column.permission disables the cell when the ability is refused', async function (assert) {
            registerWidget(this.owner);
            this.owner.register(
                'service:abilities',
                class extends Service {
                    cannot(permission) {
                        return permission === 'refused';
                    }
                }
            );
            this.set('column', { permission: 'refused', action: () => {} });

            await render(TEMPLATE);

            assert.dom('[data-test-identity-button]').isDisabled();
        });

        test('an allowed permission leaves it enabled', async function (assert) {
            registerWidget(this.owner);
            this.owner.register(
                'service:abilities',
                class extends Service {
                    cannot() {
                        return false;
                    }
                }
            );
            this.set('column', { permission: 'allowed', action: () => {} });

            await render(TEMPLATE);

            assert.dom('[data-test-identity-button]').isNotDisabled();
        });

        test('an abilities service that throws leaves the cell enabled', async function (assert) {
            registerWidget(this.owner);
            this.owner.register(
                'service:abilities',
                class extends Service {
                    cannot() {
                        throw new Error('no such ability');
                    }
                }
            );
            this.set('column', { permission: 'explodes', action: () => {} });

            await render(TEMPLATE);

            assert.dom('[data-test-identity-button]').isNotDisabled();
        });
    });

    module('the hover card and wrapper', function () {
        test('a resource with a summary component arms a hover card', async function (assert) {
            registerWidget(this.owner, { components: { summary: 'widget/summary' } });

            await render(TEMPLATE);

            assert.dom('[data-test-resource-hover-card-anchor]').exists();
        });

        test('column.popover={{false}} withholds it', async function (assert) {
            registerWidget(this.owner, { components: { summary: 'widget/summary' } });
            this.set('column', { popover: false });

            await render(TEMPLATE);

            assert.dom('[data-test-resource-hover-card-anchor]').doesNotExist();
        });

        test('column.wrapperClass replaces the default width cap', async function (assert) {
            registerWidget(this.owner);

            await render(TEMPLATE);
            assert.dom('.table-cell-identity').hasClass('max-w-md', 'the default caps the width');

            this.set('column', { wrapperClass: 'w-full' });
            assert.dom('.table-cell-identity').hasClass('w-full');
        });

        test('column.resourceType names the type when the record cannot say', async function (assert) {
            registerWidget(this.owner);
            this.set('row', { name: 'Anonymous' });
            this.set('column', { resourceType: 'widget' });

            await render(TEMPLATE);

            assert.dom('[data-resource-type="widget"]').exists();
        });

        test('it forwards splattributes', async function (assert) {
            registerWidget(this.owner);

            await render(hbs`<Table::Cell::Identity @row={{this.row}} @column={{this.column}} data-test-mine="yes" />`);

            assert.dom('[data-test-mine="yes"]').exists();
        });
    });

    test('the cell copes with no column at all', async function (assert) {
        registerWidget(this.owner);

        await render(hbs`<Table::Cell::Identity @row={{this.row}} />`);

        assert.dom(CELL).exists();
        assert.dom(LABEL).hasText('Widget One');
    });
});
