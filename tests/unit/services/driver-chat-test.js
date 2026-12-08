import { module, test } from 'qunit';
import { setupTest } from 'dummy/tests/helpers';
import Service from '@ember/service';
import { settled } from '@ember/test-helpers';

function message(id, sender_type, extra = {}) {
    return { id, type: 'text', text: id, sender_type, created_at: '2026-12-09T03:00:00Z', read_by_driver_at: null, ...extra };
}

class FetchStub extends Service {
    calls = [];
    routes = {};
    failPost = false;

    get(path, query = {}) {
        this.calls.push(['GET', path, query]);
        const handler = this.routes[path];
        return handler ? Promise.resolve(typeof handler === 'function' ? handler(query) : handler) : Promise.reject(new Error('404'));
    }

    post(path, data = {}) {
        this.calls.push(['POST', path, data]);
        if (this.failPost && path.endsWith('/messages')) return Promise.reject(new Error('offline'));
        if (path.endsWith('/messages')) return Promise.resolve({ message: message('chat_message_new', 'office', { text: data.text }) });
        return Promise.resolve({ status: 'ok' });
    }
}

module('Unit | Service | driver-chat', function (hooks) {
    setupTest(hooks);

    hooks.beforeEach(function () {
        this.owner.unregister('service:fetch');
        this.owner.register('service:fetch', FetchStub);
        this.fetch = this.owner.lookup('service:fetch');
        this.fetch.routes['fleet-ops/driver-chats'] = {
            rooms: [
                { id: 'room_a', kind: 'office', unread: 2, driver: { online: true }, last_activity_at: '2026-12-09T03:00:00Z' },
                { id: 'room_b', kind: 'office', unread: 0, driver: { online: false }, last_activity_at: '2026-12-09T02:00:00Z' },
                { id: 'room_c', kind: 'office', unread: 1, driver: { online: true }, last_activity_at: '2026-12-09T01:00:00Z' },
            ],
            unread_rooms: 2,
            online_drivers: 2,
        };
        this.fetch.routes['fleet-ops/driver-chats/room_a/messages'] = {
            messages: [message('m1', 'driver'), message('m2', 'office'), message('m3', 'driver'), message('m4', 'driver')],
            read_only: false,
            has_more: false,
        };
        this.service = this.owner.lookup('service:driver-chat');
    });

    hooks.afterEach(function () {
        this.service.closeRoom();
        clearTimeout(this.service.listTimer);
    });

    test('the badge counts rooms with unread messages (not messages)', async function (assert) {
        await this.service.loadList();
        assert.strictEqual(this.service.unreadRooms, 2);
        assert.strictEqual(this.service.onlineDrivers, 2);
    });

    test('opening a room marks the first unread driver message and reads up to the latest', async function (assert) {
        await this.service.loadList();
        await this.service.openRoom('room_a');
        assert.strictEqual(this.service.firstUnreadId, 'm3', 'the earliest of the last 2 driver messages');
        assert.strictEqual(this.service.newCount, 2);
        const read = this.fetch.calls.find(([method, path]) => method === 'POST' && path.endsWith('/read'));
        assert.deepEqual(read?.[2], { last_id: 'm4' });
        assert.strictEqual(this.service.unreadRooms, 1, 'the opened room no longer counts');
    });

    test('a sent message shows at once, then is replaced by the stored one', async function (assert) {
        await this.service.loadList();
        await this.service.openRoom('room_a');
        this.service.send({ type: 'text', text: 'รับทราบค่ะ' });
        const pending = this.service.messages[this.service.messages.length - 1];
        assert.true(pending.pending);
        assert.strictEqual(pending.text, 'รับทราบค่ะ');
        await settled();
        await new Promise((resolve) => setTimeout(resolve, 0));
        const last = this.service.messages[this.service.messages.length - 1];
        assert.strictEqual(last.id, 'chat_message_new');
        assert.notOk(this.service.messages.some((item) => item.pending));
    });

    test('a failed send stays on the bubble and can be retried', async function (assert) {
        await this.service.loadList();
        await this.service.openRoom('room_a');
        this.fetch.failPost = true;
        this.service.send({ type: 'text', text: 'hello' });
        await new Promise((resolve) => setTimeout(resolve, 0));
        const failed = this.service.messages.find((item) => item.failed);
        assert.ok(failed, 'marked failed, not dropped');
        this.fetch.failPost = false;
        this.service.retry(failed);
        await new Promise((resolve) => setTimeout(resolve, 0));
        assert.notOk(this.service.messages.some((item) => item.failed || item.pending));
    });

    test('a read-only (recipient) room refuses to send', async function (assert) {
        this.fetch.routes['fleet-ops/driver-chats/room_r/messages'] = { messages: [message('r1', 'recipient')], read_only: true, has_more: false };
        await this.service.openRoom('room_r');
        this.service.send({ type: 'text', text: 'x' });
        assert.strictEqual(this.service.messages.length, 1);
        assert.notOk(this.fetch.calls.some(([method]) => method === 'POST'));
    });

    test('older messages load with the before cursor', async function (assert) {
        this.fetch.routes['fleet-ops/driver-chats/room_a/messages'] = (query) =>
            query.before ? { messages: [message('m0', 'driver')], has_more: false } : { messages: [message('m1', 'driver')], read_only: false, has_more: true };
        await this.service.openRoom('room_a');
        await this.service.loadOlder();
        assert.deepEqual(
            this.service.messages.map((item) => item.id),
            ['m0', 'm1']
        );
        assert.false(this.service.hasMore);
    });
});
