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
        if (path === 'chat-messages') {
            return Promise.resolve({
                chat_message: {
                    id: 's_new',
                    content: data.chat_message.content,
                    sender_uuid: data.chat_message.sender_uuid,
                    sender: { id: 'p_me', user_uuid: 'user_me', name: 'Me' },
                    receipts: [],
                    created_at: '2026-12-09T03:05:00Z',
                },
            });
        }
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
        this.fetch.routes['chat-channels'] = {
            chat_channels: [
                {
                    id: 'staff_1',
                    name: 'Dispatch',
                    unread_count: 3,
                    participants: [
                        { id: 'p_me', user_uuid: 'user_me', name: 'Me' },
                        { id: 'p_ann', user_uuid: 'user_ann', name: 'Ann', is_online: true },
                    ],
                    meta: {},
                },
                { id: 'driver_room', name: 'Driver', unread_count: 5, participants: [], meta: { driver_chat: 'office' } },
            ],
        };
        this.fetch.routes['chat-messages'] = {
            chat_messages: [
                { id: 's2', content: 'second', sender_uuid: 'p_ann', sender: { id: 'p_ann', user_uuid: 'user_ann', name: 'Ann' }, receipts: [], created_at: '2026-12-09T03:02:00Z' },
                {
                    id: 's1',
                    content: 'first',
                    sender_uuid: 'p_me',
                    sender: { id: 'p_me', user_uuid: 'user_me', name: 'Me' },
                    receipts: [{ participant_uuid: 'p_ann', read_at: '2026-12-09T03:01:00Z' }],
                    created_at: '2026-12-09T03:00:00Z',
                },
            ],
        };
        this.service = this.owner.lookup('service:driver-chat');
        Object.defineProperty(this.service, 'meId', { get: () => 'user_me' });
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

    test('staff rooms: driver rooms filtered out, the badge counts unread rooms across every tab', async function (assert) {
        await this.service.loadList();
        await this.service.loadStaffRooms();
        assert.deepEqual(
            this.service.staffRooms.map((room) => room.id),
            ['staff_1']
        );
        assert.deepEqual(this.service.staffRooms[0].members, ['Ann']);
        assert.true(this.service.staffRooms[0].online);
        assert.strictEqual(this.service.unreadRooms, 3, '2 driver rooms + 1 staff room');
    });

    test('a staff room: oldest first, who sent what, read by another member, receipts on open, text replies', async function (assert) {
        await this.service.loadStaffRooms();
        await this.service.openRoom('staff_1');
        assert.deepEqual(
            this.service.messages.map((item) => [item.id, item.sender_type]),
            [
                ['s1', 'office'],
                ['s2', 'staff'],
            ]
        );
        assert.ok(this.service.messages[0].read_by_driver_at, 'my message read by Ann');
        assert.strictEqual(this.service.firstUnreadId, 's2');
        const receipts = this.fetch.calls.filter(([method, path]) => method === 'POST' && path === 'chat-receipts');
        assert.deepEqual(receipts[0]?.[2], { chat_receipt: { participant_uuid: 'p_me', chat_message_uuid: 's2' } });
        this.service.send({ type: 'photo', file: null });
        assert.strictEqual(this.service.messages.length, 2, 'staff rooms send text only');
        this.service.send({ type: 'text', text: 'ok' });
        await new Promise((resolve) => setTimeout(resolve, 0));
        const sent = this.fetch.calls.find(([method, path]) => method === 'POST' && path === 'chat-messages');
        assert.deepEqual(sent?.[2], { chat_message: { chat_channel_uuid: 'staff_1', sender_uuid: 'p_me', content: 'ok' } });
        assert.strictEqual(this.service.messages[this.service.messages.length - 1].id, 's_new');
    });
});
