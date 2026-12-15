import { module, test } from 'qunit';
import { rowKey, shouldOpenFromClick, primaryRowAction, openRowKeys, neighbourRow, rowHref, isNewTabClick } from 'dummy/utils/row-drawer';

const target = (html, selector) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const el = host.querySelector(selector);
    return { el, done: () => host.remove() };
};

module('Unit | Utility | row-drawer', function () {
    test('a record has an address on its list page', function (assert) {
        const router = { currentRouteName: 'console.fleet-ops.management.places.index.index', urlFor: (name, key) => `/${name}/${key}` };
        assert.strictEqual(rowHref(router, { public_id: 'place_1' }), '/console.fleet-ops.management.places.index.details/place_1');
        assert.strictEqual(rowHref(router, {}), null);
        assert.strictEqual(rowHref({ ...router, currentRouteName: 'console.home' }, { id: 1 }), null);
        router.urlFor = () => {
            throw new Error('no such route');
        };
        assert.strictEqual(rowHref(router, { id: 1 }), null);
        assert.true(isNewTabClick({ ctrlKey: true }));
        assert.false(isNewTabClick({ button: 0 }));
    });

    test('rowKey prefers the public id', function (assert) {
        assert.strictEqual(rowKey({ public_id: 'vehicle_x', id: 'uuid' }), 'vehicle_x');
        assert.strictEqual(rowKey({ id: 7 }), 7);
        assert.strictEqual(rowKey({ get: (k) => (k === 'public_id' ? 'driver_y' : null) }), 'driver_y');
        assert.strictEqual(rowKey(null), null);
    });

    test('clicks on a cell open; clicks on controls, links, menus, the checkbox cell or with modifiers do not', function (assert) {
        const t = target(
            '<table><tr><td data-no-row-click><input type="checkbox"></td><td><span class="txt">x</span><a href="#">a</a><button>b</button></td><td class="sc-row-actions-cell"><span class="i">⋮</span></td></tr></table>',
            'tr'
        );
        const at = (selector, extra = {}) => shouldOpenFromClick({ target: t.el.querySelector(selector), button: 0, ...extra });
        assert.true(at('.txt'), 'plain text in a cell');
        assert.false(at('input'), 'checkbox');
        assert.false(at('td[data-no-row-click]'), 'the checkbox cell around it');
        assert.false(at('a'), 'a link');
        assert.false(at('button'), 'a button');
        assert.false(at('.i'), 'the ⋮ column');
        assert.false(at('.txt', { ctrlKey: true }), 'ctrl-click');
        assert.false(at('.txt', { button: 1 }), 'middle click');
        t.done();
    });

    test('the primary action is the first visible column with an action, not the ⋮ column', function (assert) {
        const open = () => {};
        const other = () => {};
        assert.strictEqual(primaryRowAction([{ label: 'a' }, { hidden: true, action: other }, { action: open }, { action: other }]), open);
        assert.strictEqual(primaryRowAction([{ actions: [{}], action: other }]), null);
        assert.strictEqual(primaryRowAction([]), null);
        assert.strictEqual(primaryRowAction([{ onLinkClick: open }, { action: other }]), open, 'a link-to column (order ID) counts');
    });

    test('open keys come from context-panel overlays and from the record id in the URL', function (assert) {
        const rows = [{ public_id: 'vehicle_a' }, { public_id: 'vehicle_b' }];
        assert.deepEqual([...openRowKeys({ overlays: [{ resource: { public_id: 'driver_z' } }] }, rows)], ['driver_z']);
        assert.deepEqual([...openRowKeys({ url: '/fleet-ops/manage/vehicles/details/vehicle_b/overview?x=1' }, rows)], ['vehicle_b']);
        assert.deepEqual([...openRowKeys({ url: '/fleet-ops/manage/vehicles' }, rows)], []);
    });

    test('neighbourRow moves up and down and stops at the ends', function (assert) {
        const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];
        assert.strictEqual(neighbourRow(rows, rows[1], 1), rows[2]);
        assert.strictEqual(neighbourRow(rows, rows[1], -1), rows[0]);
        assert.strictEqual(neighbourRow(rows, rows[2], 1), null);
        assert.strictEqual(neighbourRow(rows, { id: 2 }, -1), rows[0], 'matches by key');
    });
});
