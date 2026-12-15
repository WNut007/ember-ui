import isListReload from 'dummy/utils/is-list-reload';
import { module, test } from 'qunit';

const route = (name, queryParams = {}) => ({ name, queryParams });

module('Unit | Utility | is-list-reload', function () {
    const controller = { queryParams: ['page', 'query', { sort: 'order_by' }] };

    test('a page, search or sort change on the same route reloads the list', function (assert) {
        assert.true(isListReload({ from: route('drivers', { page: '1' }), to: route('drivers', { page: '2' }) }, controller));
        assert.true(isListReload({ from: route('drivers'), to: route('drivers', { query: 'a' }) }, controller));
        assert.true(isListReload({ from: route('drivers'), to: route('drivers', { order_by: 'name' }) }, controller));
    });

    test('other params, other routes and the first load do not', function (assert) {
        assert.false(isListReload({ from: route('drivers', { tab: 'a' }), to: route('drivers', { tab: 'b' }) }, controller));
        assert.false(isListReload({ from: route('drivers'), to: route('drivers.details', { page: '2' }) }, controller));
        assert.false(isListReload({ from: null, to: route('drivers') }, controller));
        assert.false(isListReload({ from: route('drivers', { page: 1 }), to: route('drivers', { page: '1' }) }, controller));
        assert.false(isListReload(undefined, controller));
    });

    test('without declared query params any change counts', function (assert) {
        assert.true(isListReload({ from: route('drivers'), to: route('drivers', { anything: '1' }) }, undefined));
    });
});
