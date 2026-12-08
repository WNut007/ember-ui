import Service, { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';

/**
 * Console chat panel (cc-web-chat.md): driver office rooms, read-only recipient rooms and the staff ("ทีมงาน") rooms,
 * for the header badge and the panel, plus the open room. Until the socket token exists everything polls: the lists
 * every 20 s (while the console is open), the open room every 5 s (only while the panel shows it). One place to swap
 * for the socket later.
 *
 * Driver rooms: int/v1/fleet-ops/driver-chats (fleetops OfficeDriverChat).
 * Staff rooms: core int/v1/chat-channels / chat-messages / chat-receipts (channels without meta.driver_chat).
 */
export const LIST_INTERVAL = 20000;
export const ROOM_INTERVAL = 5000;
export const PAGE_SIZE = 50;
const BASE = 'fleet-ops/driver-chats';
const INCOMING = ['driver', 'staff'];

let pendingSeq = 0;

export default class DriverChatService extends Service {
    @service fetch;
    @service currentUser;

    @tracked rooms = [];
    @tracked staffRooms = [];
    @tracked unreadRooms = 0;
    @tracked onlineDrivers = 0;
    @tracked listLoaded = false;
    @tracked listError = false;
    @tracked staffLoaded = false;
    @tracked staffError = false;
    @tracked recipientRooms = [];
    @tracked recipientLoaded = false;
    @tracked recipientError = false;

    @tracked openRoomId = null;
    @tracked messages = [];
    @tracked roomLoading = false;
    @tracked roomError = false;
    @tracked readOnly = false;
    @tracked hasMore = false;
    @tracked loadingOlder = false;
    @tracked firstUnreadId = null;
    @tracked newCount = 0;
    @tracked eta = null;

    listTimer = null;
    roomTimer = null;
    started = false;
    destroyed = false;
    lastUnreadTotal = null;
    notificationSound = null;
    staffPage = 1;

    /** Starts the list polling once (the header button calls it). */
    start() {
        if (this.started) return;
        this.started = true;
        this.pollList();
    }

    willDestroy() {
        super.willDestroy(...arguments);
        this.destroyed = true;
        clearTimeout(this.listTimer);
        clearTimeout(this.roomTimer);
    }

    get meId() {
        return this.currentUser?.id ?? this.currentUser?.user?.id ?? null;
    }

    async pollList() {
        clearTimeout(this.listTimer);
        if (this.destroyed) return;
        if (typeof document === 'undefined' || !document.hidden || !this.listLoaded) {
            await Promise.all([this.loadList(), this.loadStaffRooms()]);
            this.chimeOnNewMessages();
        }
        if (!this.destroyed) {
            this.listTimer = setTimeout(() => this.pollList(), LIST_INTERVAL);
        }
    }

    @action async loadList() {
        try {
            const response = await this.fetch.get(BASE);
            if (this.destroyed) return;
            this.rooms = response?.rooms ?? [];
            this.onlineDrivers = response?.online_drivers ?? 0;
            this.listError = false;
            this.recount();
        } catch (error) {
            this.listError = true;
        } finally {
            this.listLoaded = true;
        }
    }

    @action async loadRecipientRooms() {
        try {
            const response = await this.fetch.get(`${BASE}/recipient-rooms`);
            if (this.destroyed) return;
            this.recipientRooms = response?.rooms ?? [];
            this.recipientError = false;
        } catch (error) {
            this.recipientError = true;
        } finally {
            this.recipientLoaded = true;
        }
    }

    /** The signed-in user's staff chat channels (the core chat channels that are not driver rooms). */
    @action async loadStaffRooms() {
        try {
            const response = await this.fetch.get('chat-channels', { limit: 100, sort: '-updated_at' });
            if (this.destroyed) return;
            const channels = Array.isArray(response) ? response : (response?.chat_channels ?? response?.chatChannels ?? []);
            this.staffRooms = channels.filter((channel) => !channel?.meta?.driver_chat).map((channel) => this.staffRoom(channel));
            this.staffError = false;
            this.recount();
        } catch (error) {
            this.staffError = true;
        } finally {
            this.staffLoaded = true;
        }
    }

    /** A staff channel as a list row (same shape as a driver room, kind "staff"). */
    staffRoom(channel) {
        const me = this.meId;
        const participants = channel.participants ?? [];
        const others = participants.filter((participant) => participant.user_uuid !== me);
        const names = others.map((participant) => participant.name).filter(Boolean);
        const last = channel.last_message ? this.staffMessage(channel.last_message, participants) : null;
        return {
            id: channel.id ?? channel.uuid,
            kind: 'staff',
            read_only: false,
            title: channel.name || channel.title || names.join(', ') || '-',
            driver: null,
            vehicle: null,
            order: null,
            members: names,
            online: others.some((participant) => participant.is_online),
            participants,
            unread: channel.unread_count ?? 0,
            last_message: last,
            last_activity_at: last?.created_at ?? channel.updated_at ?? channel.created_at,
        };
    }

    /** A core chat message in the panel's message shape. "Read" = another participant has a receipt. */
    staffMessage(message, participants = []) {
        const me = this.meId;
        const sender = message.sender ?? participants.find((participant) => participant.id === message.sender_uuid) ?? null;
        const senderUser = sender?.user_uuid ?? null;
        const mine = Boolean(me) && senderUser === me;
        const myParticipant = participants.find((participant) => participant.user_uuid === me);
        const image = (message.attachments ?? []).find((attachment) => /^image\//.test(attachment?.content_type ?? ''));
        const receipts = message.receipts ?? [];
        const otherRead = receipts.find((receipt) => receipt.participant_uuid && receipt.participant_uuid !== message.sender_uuid);
        return {
            id: message.id ?? message.uuid,
            type: image ? 'photo' : 'text',
            text: message.content || null,
            photo_url: image?.url ?? null,
            location: null,
            live: null,
            stop: null,
            sender_type: message.system ? 'system' : mine ? 'office' : 'staff',
            sender_name: sender?.name ?? participants.find((participant) => participant.id === message.sender_uuid)?.name ?? null,
            created_at: message.created_at,
            read_by_driver_at: mine ? (otherRead?.read_at ?? null) : null,
            pending: false,
            seen: !mine && Boolean(myParticipant) && receipts.some((receipt) => receipt.participant_uuid === myParticipant.id),
        };
    }

    /** The header badge and the list subtitle: rooms with unread messages across every tab (one number for both). */
    recount() {
        this.unreadRooms = [...this.rooms, ...this.staffRooms].filter((room) => room.unread > 0).length;
    }

    chimeOnNewMessages() {
        const total = [...this.rooms, ...this.staffRooms].reduce((sum, room) => sum + (room.unread ?? 0), 0);
        if (this.lastUnreadTotal !== null && total > this.lastUnreadTotal) {
            try {
                this.notificationSound ??= new Audio('/sounds/message-notification-sound.mp3');
                this.notificationSound.play()?.catch?.(() => {});
            } catch (error) {
                // no audio (tests, blocked autoplay): the badge still shows it
            }
        }
        this.lastUnreadTotal = total;
    }

    roomById(id) {
        return this.rooms.find((room) => room.id === id) ?? this.staffRooms.find((room) => room.id === id) ?? this.recipientRooms.find((room) => room.id === id) ?? null;
    }

    isStaff(id) {
        return this.staffRooms.some((room) => room.id === id);
    }

    // ---------------------------------------------------------------------------------------------
    // Open room
    // ---------------------------------------------------------------------------------------------

    @action async openRoom(id) {
        clearTimeout(this.roomTimer);
        this.openRoomId = id;
        this.messages = [];
        this.hasMore = false;
        this.roomError = false;
        this.firstUnreadId = null;
        this.newCount = 0;
        this.eta = null;
        this.staffPage = 1;
        this.roomLoading = true;

        const room = this.roomById(id);
        const unread = room?.unread ?? 0;
        try {
            if (this.isStaff(id)) {
                const page = await this.fetchStaffPage(id, 1);
                if (this.openRoomId !== id || this.destroyed) return;
                this.messages = page;
                this.readOnly = false;
                this.hasMore = page.length >= PAGE_SIZE;
            } else {
                const response = await this.fetch.get(`${BASE}/${id}/messages`, { limit: PAGE_SIZE });
                if (this.openRoomId !== id || this.destroyed) return;
                this.messages = response?.messages ?? [];
                this.readOnly = response?.read_only === true;
                this.hasMore = response?.has_more === true;
            }
            this.markFirstUnread(unread);
            this.markRead();
        } catch (error) {
            if (this.openRoomId === id) this.roomError = true;
        } finally {
            if (this.openRoomId === id) this.roomLoading = false;
        }
        this.loadEta(room);
        this.scheduleRoomPoll();
    }

    /** One page of a staff room, oldest first (page 1 = the latest). */
    async fetchStaffPage(id, page) {
        const response = await this.fetch.get('chat-messages', { chat_channel_uuid: id, limit: PAGE_SIZE, page, sort: '-created_at' });
        const list = Array.isArray(response) ? response : (response?.chat_messages ?? response?.chatMessages ?? []);
        const participants = this.roomById(id)?.participants ?? [];
        return list.map((message) => this.staffMessage(message, participants)).reverse();
    }

    @action closeRoom() {
        clearTimeout(this.roomTimer);
        this.openRoomId = null;
        this.messages = [];
    }

    /** "ข้อความใหม่ N": the earliest of the other side's last `unread` messages. */
    markFirstUnread(unread) {
        if (!unread) return;
        const incoming = this.messages.filter((message) => INCOMING.includes(message.sender_type));
        const first = incoming[Math.max(0, incoming.length - unread)];
        this.firstUnreadId = first?.id ?? null;
        this.newCount = Math.min(unread, incoming.length);
    }

    scheduleRoomPoll() {
        clearTimeout(this.roomTimer);
        if (!this.openRoomId || this.destroyed) return;
        this.roomTimer = setTimeout(() => this.pollRoom(), ROOM_INTERVAL);
    }

    async pollRoom() {
        const id = this.openRoomId;
        if (!id) return;
        try {
            if (this.isStaff(id)) {
                await this.pollStaffRoom(id);
            } else {
                await this.pollDriverRoom(id);
            }
            this.roomError = false;
            if (this.messages.some((message) => INCOMING.includes(message.sender_type) && !message.seen)) {
                this.markRead();
            }
        } catch (error) {
            // keep the messages on screen; the next poll retries
        }
        this.scheduleRoomPoll();
    }

    async pollDriverRoom(id) {
        const last = this.lastStoredMessage();
        if (!last) {
            const response = await this.fetch.get(`${BASE}/${id}/messages`, { limit: PAGE_SIZE });
            if (this.openRoomId !== id) return;
            this.messages = [...(response?.messages ?? []), ...this.messages.filter((message) => message.pending)];
            return;
        }
        const response = await this.fetch.get(`${BASE}/${id}/messages`, { after: last.id, limit: 100 });
        if (this.openRoomId !== id) return;
        const incoming = (response?.messages ?? []).filter((message) => !this.messages.some((known) => known.id === message.id));
        if (incoming.length) {
            const pending = this.messages.filter((message) => message.pending || message.failed);
            const stored = this.messages.filter((message) => !message.pending && !message.failed);
            this.messages = [...stored, ...incoming, ...pending];
        }
        // refresh what changes on stored messages: "อ่านแล้ว" and live shares
        await this.refreshTail(id);
    }

    /** Staff rooms have no cursor: re-read the latest page and merge (new messages, read receipts). */
    async pollStaffRoom(id) {
        const latest = await this.fetchStaffPage(id, 1);
        if (this.openRoomId !== id) return;
        const fresh = new Map(latest.map((message) => [message.id, message]));
        const stored = this.messages
            .filter((message) => !message.pending && !message.failed)
            .map((message) => {
                const update = fresh.get(message.id);
                return update ? { ...update, seen: message.seen || update.seen } : message;
            });
        const added = latest.filter((message) => !stored.some((known) => known.id === message.id));
        const pending = this.messages.filter((message) => message.pending || message.failed);
        const next = [...stored, ...added, ...pending];
        const changed = added.length > 0 || stored.some((message, index) => message.read_by_driver_at !== this.messages[index]?.read_by_driver_at);
        if (changed) this.messages = next;
    }

    /** Re-reads the latest page and updates read marks / live cards of messages already shown. */
    async refreshTail(id) {
        const needsRefresh = this.messages.some(
            (message) => (message.sender_type === 'office' && !message.read_by_driver_at && !message.pending) || (message.type === 'live_location' && message.live?.active)
        );
        if (!needsRefresh) return;
        const response = await this.fetch.get(`${BASE}/${id}/messages`, { limit: PAGE_SIZE });
        if (this.openRoomId !== id) return;
        const fresh = new Map((response?.messages ?? []).map((message) => [message.id, message]));
        let changed = false;
        const next = this.messages.map((message) => {
            const update = fresh.get(message.id);
            if (
                update &&
                (update.read_by_driver_at !== message.read_by_driver_at ||
                    JSON.stringify(update.live) !== JSON.stringify(message.live) ||
                    JSON.stringify(update.location) !== JSON.stringify(message.location))
            ) {
                changed = true;
                return { ...message, ...update };
            }
            return message;
        });
        if (changed) this.messages = next;
    }

    lastStoredMessage() {
        for (let i = this.messages.length - 1; i >= 0; i--) {
            if (!this.messages[i].pending && !this.messages[i].failed) return this.messages[i];
        }
        return null;
    }

    @action async loadOlder() {
        const id = this.openRoomId;
        const first = this.messages.find((message) => !message.pending && !message.failed);
        if (!id || !first || !this.hasMore || this.loadingOlder) return;
        this.loadingOlder = true;
        try {
            if (this.isStaff(id)) {
                const page = await this.fetchStaffPage(id, this.staffPage + 1);
                if (this.openRoomId !== id) return;
                this.staffPage += 1;
                const older = page.filter((message) => !this.messages.some((known) => known.id === message.id));
                this.messages = [...older, ...this.messages];
                this.hasMore = page.length >= PAGE_SIZE;
            } else {
                const response = await this.fetch.get(`${BASE}/${id}/messages`, { before: first.id, limit: PAGE_SIZE });
                if (this.openRoomId !== id) return;
                const older = response?.messages ?? [];
                this.messages = [...older, ...this.messages];
                this.hasMore = older.length >= PAGE_SIZE;
            }
        } catch (error) {
            // the spinner goes away; scrolling up again retries
        } finally {
            this.loadingOlder = false;
        }
    }

    /** The office read the other side's messages up to the latest one. */
    async markRead() {
        const id = this.openRoomId;
        if (!id || this.readOnly) return;
        const unseen = this.messages.filter((message) => INCOMING.includes(message.sender_type) && !message.seen && !message.pending);
        const latest = [...this.messages].reverse().find((message) => INCOMING.includes(message.sender_type));
        if (!latest) return;
        this.messages.forEach((message) => {
            if (INCOMING.includes(message.sender_type)) message.seen = true;
        });
        const staff = this.isStaff(id);
        const list = staff ? 'staffRooms' : 'rooms';
        if (this[list].some((item) => item.id === id && item.unread)) {
            this[list] = this[list].map((item) => (item.id === id ? { ...item, unread: 0 } : item));
            this.recount();
            this.lastUnreadTotal = [...this.rooms, ...this.staffRooms].reduce((sum, item) => sum + (item.unread ?? 0), 0);
        }
        try {
            if (staff) {
                const me = this.roomById(id)?.participants?.find((participant) => participant.user_uuid === this.meId);
                if (!me) return;
                await Promise.all(unseen.map((message) => this.fetch.post('chat-receipts', { chat_receipt: { participant_uuid: me.id, chat_message_uuid: message.id } })));
            } else {
                await this.fetch.post(`${BASE}/${id}/read`, { last_id: latest.id });
            }
        } catch (error) {
            // the next list poll shows the room unread again; nothing is lost
        }
    }

    async loadEta(room) {
        const orderId = room?.order?.id;
        if (!orderId || room.kind !== 'office') return;
        try {
            const response = await this.fetch.get(`fleet-ops/orders/${orderId}/eta`);
            if (this.openRoomId === room.id) this.eta = response?.active_stop_at ?? null;
        } catch (error) {
            this.eta = null;
        }
    }

    // ---------------------------------------------------------------------------------------------
    // Send
    // ---------------------------------------------------------------------------------------------

    /**
     * Shows the message at once (sending), then sends it; a failure stays on the bubble ("ส่งไม่สำเร็จ · ลองใหม่").
     * input: { type: text | photo | location, text?, file?, lat?, lng?, stop? }. Staff rooms: text only.
     */
    @action send(input) {
        const id = this.openRoomId;
        if (!id || this.readOnly) return;
        if (this.isStaff(id) && input.type !== 'text') return;
        const draft = {
            id: `pending-${++pendingSeq}`,
            type: input.type,
            text: input.text || null,
            photo_url: input.file ? URL.createObjectURL(input.file) : null,
            location: input.type === 'location' ? { lat: input.lat, lng: input.lng } : null,
            live: null,
            stop: input.stop ?? null,
            sender_type: 'office',
            sender_name: this.currentUser?.user?.name ?? this.currentUser?.name ?? null,
            created_at: new Date().toISOString(),
            read_by_driver_at: null,
            pending: true,
            failed: false,
            input,
            roomId: id,
        };
        this.messages = [...this.messages, draft];
        this.deliver(draft);
    }

    @action retry(draft) {
        this.replaceMessage(draft.id, { ...draft, pending: true, failed: false });
        this.deliver({ ...draft, pending: true, failed: false });
    }

    async deliver(draft) {
        const { input, roomId } = draft;
        try {
            let message;
            if (this.isStaff(roomId)) {
                message = await this.postStaffMessage(roomId, input.text);
            } else {
                const response = input.type === 'photo' ? await this.postPhoto(roomId, input) : await this.fetch.post(`${BASE}/${roomId}/messages`, this.payloadOf(input));
                message = response?.message;
            }
            if (!message) throw new Error('no message');
            if (this.openRoomId === roomId) {
                const known = this.messages.some((item) => item.id === message.id);
                this.messages = known ? this.messages.filter((item) => item.id !== draft.id) : this.messages.map((item) => (item.id === draft.id ? message : item));
            }
            if (draft.photo_url) URL.revokeObjectURL(draft.photo_url);
            this.touchRoom(roomId, message);
        } catch (error) {
            if (this.openRoomId === roomId) {
                this.replaceMessage(draft.id, { ...draft, pending: false, failed: true });
            }
        }
    }

    async postStaffMessage(roomId, text) {
        const room = this.roomById(roomId);
        const me = room?.participants?.find((participant) => participant.user_uuid === this.meId);
        if (!me) throw new Error('not a participant');
        const response = await this.fetch.post('chat-messages', { chat_message: { chat_channel_uuid: roomId, sender_uuid: me.id, content: text } });
        const stored = response?.chat_message ?? response?.chatMessage;
        return stored ? this.staffMessage(stored, room.participants) : null;
    }

    payloadOf(input) {
        if (input.type === 'location') return { type: 'location', lat: input.lat, lng: input.lng, stop: input.stop ?? undefined };
        return { type: 'text', text: input.text };
    }

    /** Multipart: the fetch service always sends JSON. */
    async postPhoto(roomId, input) {
        const body = new FormData();
        body.append('type', 'photo');
        body.append('photo', input.file);
        if (input.text) body.append('text', input.text);
        const headers = { ...this.fetch.getHeaders() };
        delete headers['Content-Type'];
        const url = [this.fetch.host, this.fetch.namespace, `${BASE}/${roomId}/messages`].filter(Boolean).join('/');
        const response = await fetch(url, { method: 'POST', headers, body, credentials: this.fetch.credentials, mode: 'cors' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    }

    replaceMessage(draftId, next) {
        this.messages = this.messages.map((message) => (message.id === draftId ? next : message));
    }

    touchRoom(roomId, message) {
        const list = this.isStaff(roomId) ? 'staffRooms' : 'rooms';
        this[list] = this[list].map((room) => (room.id === roomId ? { ...room, last_message: message, last_activity_at: message.created_at, unread: 0 } : room));
        this.recount();
    }
}
