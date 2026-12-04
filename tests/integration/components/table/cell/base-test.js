import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module('Integration | Component | table/cell/base', function (hooks) {
    setupRenderingTest(hooks);

    test('it renders a muted em dash for an empty value', async function (assert) {
        await render(hbs`<Table::Cell::Base />`);

        assert.dom('span').hasText('—');
        assert.dom('span').hasClass('sc-cell-empty');
        assert.dom('div').hasAttribute('aria-label', '—', 'the accessible label mirrors the dash');
    });

    test('an old "-" value is shown as the muted em dash too', async function (assert) {
        await render(hbs`<Table::Cell::Base @value="-" />`);

        assert.dom('span').hasText('—');
        assert.dom('span').hasClass('sc-cell-empty');
    });

    test('text cells truncate and offer the full text as a tooltip only when cut', async function (assert) {
        await render(hbs`<div style="width: 90px"><Table::Cell::Base @value="ชัยวัฒน์ เพชรรัตน์ ขนส่งด่วนพิเศษ" /></div>`);

        assert.dom('span').hasClass('sc-cell-text');
        assert.dom('span').hasAttribute('data-sc-tooltip-overflow');
    });

    test('a fooAt column shows the raw foo_at date in the table format', async function (assert) {
        this.set('column', { valuePath: 'createdAt' });
        this.set('row', { created_at: new Date(2026, 10, 24, 6, 46), createdAt: '2026-11-24 06:46' });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @row={{this.row}} @value="2026-11-24 06:46" />`);

        assert.dom('span').hasText('24 Nov 2026 06:46');
        assert.dom('span').hasClass('sc-cell-date');
    });

    test('dateFormat: false keeps the value as given', async function (assert) {
        this.set('column', { valuePath: 'createdAt', dateFormat: false });
        this.set('row', { created_at: new Date(2026, 10, 24, 6, 46) });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @row={{this.row}} @value="vor 2 Tagen" />`);

        assert.dom('span').hasText('vor 2 Tagen');
    });

    test('it renders the value and exposes it as the accessible label', async function (assert) {
        await render(hbs`<Table::Cell::Base @value="Delivered" />`);

        assert.dom('span').hasText('Delivered');
        assert.dom('div').hasAttribute('aria-label', 'Delivered');
    });

    test('it treats an empty string as absent', async function (assert) {
        await render(hbs`<Table::Cell::Base @value="" />`);

        assert.dom('span').hasText('—');
    });

    test('zero is a value; false is an empty cell', async function (assert) {
        await render(hbs`<Table::Cell::Base @value={{0}} />`);
        assert.dom('span').hasText('0');

        await render(hbs`<Table::Cell::Base @value={{false}} />`);
        assert.dom('span').hasText('—');
    });

    test('it humanizes the value when the column asks for it', async function (assert) {
        this.set('column', { humanize: true });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @value="in_transit" />`);

        assert.dom('span').hasText('In Transit');
    });

    test('it leaves the value untouched when humanize is off', async function (assert) {
        this.set('column', { humanize: false });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @value="in_transit" />`);

        assert.dom('span').hasText('in_transit');
    });

    test('it humanizes the dash placeholder without error when the value is missing', async function (assert) {
        this.set('column', { humanize: true });

        await render(hbs`<Table::Cell::Base @column={{this.column}} />`);

        assert.dom('span').exists('an absent value still renders through the humanize branch');
    });

    test('block content replaces the value', async function (assert) {
        await render(hbs`
            <Table::Cell::Base @value="Ignored">
                <b>Custom</b>
            </Table::Cell::Base>
        `);

        assert.dom('span b').hasText('Custom');
        assert.dom('span').doesNotContainText('Ignored');
    });

    test('it applies the column cell class names', async function (assert) {
        this.set('column', { cellClassNames: 'font-bold text-right' });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @value="x" />`);

        assert.dom('span').hasClass('font-bold');
        assert.dom('span').hasClass('text-right');
    });

    test('it hides the online indicator by default', async function (assert) {
        await render(hbs`<Table::Cell::Base @value="x" />`);

        assert.dom('.fa-circle').doesNotExist();
    });

    test('it shows a green indicator for an online row', async function (assert) {
        this.set('column', { showOnlineIndicator: true });
        this.set('row', { online: true });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @row={{this.row}} @value="x" />`);

        assert.dom('.fa-circle').hasClass('text-status-online');
    });

    test('it shows an amber indicator for an offline row', async function (assert) {
        this.set('column', { showOnlineIndicator: true });
        this.set('row', { online: false });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @row={{this.row}} @value="x" />`);

        assert.dom('.fa-circle').hasClass('text-status-offline');
    });

    test('it reads the online flag from a custom column', async function (assert) {
        this.set('column', { showOnlineIndicator: true });
        this.set('row', { online: false, isActive: true });

        await render(hbs`<Table::Cell::Base @column={{this.column}} @row={{this.row}} @onlineColumn="isActive" @value="x" />`);

        assert.dom('.fa-circle').hasClass('text-status-online', 'the custom property is used instead of `online`');
    });
});
