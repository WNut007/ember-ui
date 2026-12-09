import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { click, findAll, render, triggerKeyEvent, find } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import { tracked } from '@glimmer/tracking';
import Component from '@glimmer/component';
import { setComponentTemplate } from '@ember/component';

class RoomStub extends Component {}
setComponentTemplate(hbs`<div data-test-room-stub></div>`, RoomStub);

const NOW = new Date().toISOString();

function room(id, extra = {}) {
    return {
        id,
        kind: 'office',
        title: id,
        driver: { id: `driver_${id}`, name: `Driver ${id}`, online: false },
        vehicle: { plate: '70-1234' },
        order: null,
        unread: 0,
        last_message: { id: `${id}_m`, type: 'text', text: 'hi', sender_type: 'driver', created_at: NOW },
        last_activity_at: NOW,
        ...extra,
    };
}

class DriverChatStub extends Service {
    @tracked rooms = [];
    @tracked recipientRooms = [];
    @tracked staffRooms = [];
    @tracked staffLoaded = true;
    @tracked staffError = false;
    @tracked unreadRooms = 0;
    @tracked onlineDrivers = 0;
    @tracked listLoaded = true;
    @tracked listError = false;
    @tracked recipientLoaded = true;
    @tracked recipientError = false;
    @tracked openRoomId = null;
    @tracked messages = [];
    started = 0;
    start() {
        this.started++;
    }
    loadList() {}
    loadRecipientRooms() {}
    loadStaffRooms() {}
    openRoom(id) {
        this.openRoomId = id;
    }
    closeRoom() {
        this.openRoomId = null;
    }
    roomById(id) {
        return [...this.rooms, ...this.staffRooms].find((item) => item.id === id) ?? null;
    }
}

module('Integration | Component | driver-chat/tray', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.owner.register('service:driver-chat', DriverChatStub);
        this.chat = this.owner.lookup('service:driver-chat');
        this.chat.rooms = [room('other'), room('active', { order: { id: 'order_1', tracking: 'DSV1' } }), room('unread', { unread: 2, driver: { name: 'Unread', online: true } })];
        this.chat.unreadRooms = 1;
        this.chat.onlineDrivers = 1;
        // the room component is not under test here
        this.owner.register('component:driver-chat/room', RoomStub);
    });

    hooks.afterEach(async function () {
        if (find('[data-test-driver-chat-panel]')) await triggerKeyEvent(document, 'keydown', 'Escape');
    });

    test('the header badge is the number of rooms with unread messages', async function (assert) {
        await render(hbs`<DriverChat::Tray />`);
        assert.strictEqual(this.chat.started, 1, 'polling starts with the button');
        assert.dom('[data-test-driver-chat-badge]').hasText('1');
        this.chat.unreadRooms = 0;
        await render(hbs`<DriverChat::Tray />`);
        assert.dom('[data-test-driver-chat-badge]').doesNotExist();
    });

    test('rooms are grouped: needs a reply, on a job, other', async function (assert) {
        await render(hbs`<DriverChat::Tray />`);
        await click('[data-test-driver-chat-trigger]');
        assert.dom(document.body.querySelector('[data-test-driver-chat-panel]')).exists('rendered on body');
        const rows = [...document.body.querySelectorAll('[data-test-driver-chat-row]')].map((row) => row.dataset.testDriverChatRow);
        assert.deepEqual(rows, ['unread', 'active', 'other']);
        assert.strictEqual(document.body.querySelectorAll('[data-test-driver-chat-unread]').length, 1);
    });

    test('the unread and on-a-job tabs filter the list', async function (assert) {
        await render(hbs`<DriverChat::Tray />`);
        await click('[data-test-driver-chat-trigger]');
        await click(document.body.querySelector('[data-test-driver-chat-tab="unread"]'));
        assert.deepEqual(
            [...document.body.querySelectorAll('[data-test-driver-chat-row]')].map((row) => row.dataset.testDriverChatRow),
            ['unread']
        );
        await click(document.body.querySelector('[data-test-driver-chat-tab="active"]'));
        assert.deepEqual(
            [...document.body.querySelectorAll('[data-test-driver-chat-row]')].map((row) => row.dataset.testDriverChatRow),
            ['active']
        );
    });

    test('Esc closes the panel and stops the room', async function (assert) {
        await render(hbs`<DriverChat::Tray />`);
        await click('[data-test-driver-chat-trigger]');
        await click(document.body.querySelector('[data-test-driver-chat-row="other"]'));
        assert.strictEqual(this.chat.openRoomId, 'other');
        await triggerKeyEvent(document, 'keydown', 'Escape');
        assert.notOk(document.body.querySelector('[data-test-driver-chat-panel]'));
        assert.strictEqual(this.chat.openRoomId, null);
    });

    test('the ทีมงาน tab lists staff rooms; unread staff rooms also need a reply under ทั้งหมด', async function (assert) {
        this.chat.staffRooms = [
            { id: 'staff_a', kind: 'staff', title: 'Dispatch', members: ['Ann'], online: 2, unread: 1, last_message: null, last_activity_at: NOW },
            { id: 'staff_b', kind: 'staff', title: 'Billing', members: ['Bee'], unread: 0, last_message: null, last_activity_at: NOW },
        ];
        await render(hbs`<DriverChat::Tray />`);
        await click('[data-test-driver-chat-trigger]');
        const rows = () => [...document.body.querySelectorAll('[data-test-driver-chat-row]')].map((row) => row.dataset.testDriverChatRow);
        assert.deepEqual(rows(), ['unread', 'staff_a', 'active', 'other', 'staff_b']);
        assert.dom(document.body.querySelector('[data-test-driver-chat-row="unread"] [data-test-driver-chat-online]')).exists('online driver: dot');
        assert.notOk(document.body.querySelector('[data-test-driver-chat-row="staff_a"] [data-test-driver-chat-online]'), 'a group room has no online dot');
        await click(document.body.querySelector('[data-test-driver-chat-tab="staff"]'));
        assert.deepEqual(rows().sort(), ['staff_a', 'staff_b']);
        await click(document.body.querySelector('[data-test-driver-chat-tab="active"]'));
        assert.deepEqual(rows(), ['active'], 'staff rooms are not on a job');
    });

    test('no rooms: the empty state', async function (assert) {
        this.chat.rooms = [];
        this.chat.unreadRooms = 0;
        await render(hbs`<DriverChat::Tray />`);
        await click('[data-test-driver-chat-trigger]');
        assert.ok(document.body.querySelector('[data-test-driver-chat-empty]'));
        assert.strictEqual(findAll('[data-test-driver-chat-row]').length, 0);
    });
});
