import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { htmlSafe } from '@ember/template';
import { formatListTime, initials, minutesUntil } from '../../utils/driver-chat';

export const NARROW_WIDTH = 1100;

/**
 * Header chat button + the docked driver chat panel (cc-web-chat.md): room list on the left, the open room on the
 * right; under 1100 px the list and the room are two steps. Esc / X close it.
 */
export default class DriverChatTrayComponent extends Component {
    @service driverChat;
    @service intl;
    @service resourceContextPanel;

    @tracked isOpen = false;
    @tracked query = '';
    @tracked tab = 'all';
    @tracked narrow = false;
    @tracked top = 56;

    constructor() {
        super(...arguments);
        this.driverChat.start();
    }

    willDestroy() {
        super.willDestroy(...arguments);
        this.unlisten();
        if (this.drawerListener) document.removeEventListener('sc:drawer-open', this.drawerListener);
    }

    get locale() {
        return this.intl.primaryLocale;
    }

    /** The panel renders on <body> so no header overflow / transform clips it. */
    get destination() {
        return document.body;
    }

    get badge() {
        return this.driverChat.unreadRooms;
    }

    get selectedId() {
        return this.driverChat.openRoomId;
    }

    get selectedRoom() {
        return this.selectedId ? this.driverChat.roomById(this.selectedId) : null;
    }

    get showList() {
        return !this.narrow || !this.selectedId;
    }

    get showRoom() {
        return !this.narrow || Boolean(this.selectedId);
    }

    get activeCount() {
        return this.driverChat.rooms.filter((room) => room.order).length;
    }

    get tabs() {
        return [
            { id: 'all', label: this.intl.t('ember-ui.components.driver-chat.tabs.all') },
            { id: 'unread', label: this.intl.t('ember-ui.components.driver-chat.tabs.unread'), count: this.driverChat.unreadRooms },
            { id: 'active', label: this.intl.t('ember-ui.components.driver-chat.tabs.active') },
            { id: 'recipient', label: this.intl.t('ember-ui.components.driver-chat.tabs.recipient') },
            { id: 'staff', label: this.intl.t('ember-ui.components.driver-chat.tabs.staff'), count: this.driverChat.staffRooms.filter((room) => room.unread > 0).length },
        ];
    }

    get isRecipientTab() {
        return this.tab === 'recipient';
    }

    get isStaffTab() {
        return this.tab === 'staff';
    }

    get loading() {
        if (this.isRecipientTab) return !this.driverChat.recipientLoaded;
        if (this.isStaffTab) return !this.driverChat.staffLoaded;
        return !this.driverChat.listLoaded;
    }

    get failed() {
        if (this.isRecipientTab) return this.driverChat.recipientError && !this.driverChat.recipientRooms.length;
        if (this.isStaffTab) return this.driverChat.staffError && !this.driverChat.staffRooms.length;
        return this.driverChat.listError && !this.driverChat.rooms.length;
    }

    /** Rooms of the current tab: ทั้งหมด / ยังไม่อ่าน = driver + staff rooms; ผู้รับ; ทีมงาน. */
    get sourceRooms() {
        if (this.isRecipientTab) return this.driverChat.recipientRooms;
        if (this.isStaffTab) return this.driverChat.staffRooms;
        if (this.tab === 'active') return this.driverChat.rooms;
        return [...this.driverChat.rooms, ...this.driverChat.staffRooms];
    }

    matches(room, query) {
        if (!query) return true;
        const haystack = [room.title, room.driver?.name, room.vehicle?.plate, room.order?.id, room.order?.tracking, room.stop?.name, ...(room.members ?? [])]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return haystack.includes(query);
    }

    sortNewest(rooms) {
        return [...rooms].sort((a, b) => new Date(b.last_activity_at ?? 0) - new Date(a.last_activity_at ?? 0));
    }

    get visibleRooms() {
        const query = this.query.trim().toLowerCase();
        return this.sourceRooms.filter((room) => {
            if (this.tab === 'unread' && !(room.unread > 0)) return false;
            if (this.tab === 'active' && !room.order) return false;
            return this.matches(room, query);
        });
    }

    /** ต้องตอบ (unread) → กำลังวิ่งงาน (active order) → อื่นๆ; newest first inside each. */
    get groups() {
        const rooms = this.visibleRooms.map((room) => this.row(room));
        if (this.isRecipientTab || this.isStaffTab) {
            return rooms.length ? [{ id: this.tab, label: null, rooms: this.sortNewest(rooms) }] : [];
        }
        const reply = rooms.filter((room) => room.unread > 0);
        const active = rooms.filter((room) => !(room.unread > 0) && room.order);
        const other = rooms.filter((room) => !(room.unread > 0) && !room.order && room.kind !== 'staff');
        const staff = rooms.filter((room) => !(room.unread > 0) && room.kind === 'staff');
        return [
            { id: 'reply', label: this.intl.t('ember-ui.components.driver-chat.groups.reply'), rooms: this.sortNewest(reply) },
            { id: 'active', label: this.intl.t('ember-ui.components.driver-chat.groups.active'), rooms: this.sortNewest(active) },
            { id: 'other', label: this.intl.t('ember-ui.components.driver-chat.groups.other'), rooms: this.sortNewest(other) },
            { id: 'staff', label: this.intl.t('ember-ui.components.driver-chat.groups.staff'), rooms: this.sortNewest(staff) },
        ].filter((group) => group.rooms.length);
    }

    get isEmpty() {
        return !this.loading && !this.failed && this.groups.length === 0;
    }

    get emptyText() {
        return this.intl.t(this.sourceRooms.length ? 'ember-ui.components.driver-chat.empty-filtered' : 'ember-ui.components.driver-chat.empty');
    }

    /** A list row's display values. */
    row(room) {
        return {
            ...room,
            initials: initials(room.driver?.name ?? room.title),
            time: formatListTime(room.last_message?.created_at ?? room.last_activity_at, this.locale),
            highlight: room.unread > 0 || Boolean(room.order),
            staff: room.kind === 'staff',
            membersText:
                room.kind === 'staff'
                    ? [this.intl.t('ember-ui.components.driver-chat.members', { count: (room.members?.length ?? 0) + 1 }), (room.members ?? []).join(', ')].filter(Boolean).join(' · ')
                    : null,
            preview: this.preview(room.last_message, room.kind),
            selected: room.id === this.selectedId,
        };
    }

    /** "ส่งรูป 1 รูป", "แชร์ตำแหน่ง", "กำลังแชร์ตำแหน่งสด · ถึงในอีก N นาที", "ออฟฟิศ: …" */
    preview(message, kind) {
        if (!message) return this.intl.t('ember-ui.components.driver-chat.preview.none');
        const t = (key, options) => this.intl.t(`ember-ui.components.driver-chat.preview.${key}`, options);
        let text;
        switch (message.type) {
            case 'photo':
                text = message.text ? `${t('photo', { count: 1 })} · ${message.text}` : t('photo', { count: 1 });
                break;
            case 'location':
                text = t('location');
                break;
            case 'live_location': {
                if (!message.live?.active) {
                    text = t('live-ended');
                    break;
                }
                const minutes = minutesUntil(message.live?.expires_at);
                text = minutes ? `${t('live')} · ${t('live-minutes', { minutes })}` : t('live');
                break;
            }
            default:
                text = message.text ?? '';
        }
        if (kind === 'staff') {
            if (message.sender_type === 'office') return `${t('you-prefix')} ${text}`;
            const first = String(message.sender_name ?? '').split(/\s+/)[0];
            return first ? `${first}: ${text}` : text;
        }
        if (message.sender_type === 'office') return `${t('office-prefix')} ${text}`;
        return text;
    }

    get subtitle() {
        return this.intl.t('ember-ui.components.driver-chat.subtitle', { unread: this.driverChat.unreadRooms, online: this.driverChat.onlineDrivers });
    }

    // ---------------------------------------------------------------------------------------------

    @action toggle() {
        this.isOpen ? this.close() : this.open();
    }

    @action open() {
        // round 2 L: one side panel at a time — the record drawer closes when the chat opens, and the chat closes
        // when a drawer opens (sc:drawer-open)
        this.resourceContextPanel?.closeAll?.();
        if (typeof document !== 'undefined' && !this.drawerListener) {
            this.drawerListener = () => this.isOpen && this.close();
            document.addEventListener('sc:drawer-open', this.drawerListener);
        }
        this.isOpen = true;
        this.measure();
        this.listen();
        this.driverChat.loadList();
        if (this.isRecipientTab) this.driverChat.loadRecipientRooms();
        this.driverChat.loadStaffRooms();
    }

    @action close() {
        if (this.drawerListener) {
            document.removeEventListener('sc:drawer-open', this.drawerListener);
            this.drawerListener = null;
        }
        this.isOpen = false;
        this.unlisten();
        // stop polling the room while the panel is closed
        this.driverChat.closeRoom();
    }

    @action setTab(tab) {
        this.tab = tab;
        if (tab === 'recipient') this.driverChat.loadRecipientRooms();
        if (tab === 'staff') this.driverChat.loadStaffRooms();
    }

    @action setQuery(event) {
        this.query = event.target.value;
    }

    @action select(room) {
        this.driverChat.openRoom(room.id);
    }

    @action back() {
        this.driverChat.closeRoom();
    }

    @action retryList() {
        if (this.isRecipientTab) this.driverChat.loadRecipientRooms();
        else if (this.isStaffTab) this.driverChat.loadStaffRooms();
        else this.driverChat.loadList();
    }

    /** Narrow layout, and the panel's top = under the top bar (whatever height the layout gives it). */
    measure() {
        this.narrow = typeof window !== 'undefined' && window.innerWidth < NARROW_WIDTH;
        const header = document.querySelector('.next-view-header');
        const bottom = header ? Math.round(header.getBoundingClientRect().bottom) : 0;
        this.top = bottom > 0 && bottom < 160 ? bottom : 56;
    }

    get topStyle() {
        return htmlSafe(`top: ${this.top}px`);
    }

    onKeydown = (event) => {
        if (event.key !== 'Escape' || !this.isOpen) return;
        // the photo viewer / a menu closes first
        if (document.querySelector('.dc-viewer, .ember-basic-dropdown-content')) return;
        this.close();
    };

    onResize = () => this.measure();

    listen() {
        document.addEventListener('keydown', this.onKeydown);
        window.addEventListener('resize', this.onResize);
    }

    unlisten() {
        document.removeEventListener('keydown', this.onKeydown);
        window.removeEventListener('resize', this.onResize);
    }
}
