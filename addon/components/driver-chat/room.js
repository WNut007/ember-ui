import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { next } from '@ember/runloop';
import { htmlSafe } from '@ember/template';
import { QUICK_REPLIES, formatDay, formatTime, initials, isSameDay, parsePoint, toDate } from '../../utils/driver-chat';

const MAX_LINES = 5;
const MAX_PHOTO_MB = 10;

/**
 * The open driver chat room: header, current-job strip, messages (date chips, "ข้อความใหม่ N", older pages on
 * scroll up), quick replies and the composer. Messages and polling live in the driver-chat service.
 */
export default class DriverChatRoomComponent extends Component {
    @service driverChat;
    @service intl;
    @service router;
    @service notifications;

    @tracked text = '';
    @tracked viewerUrl = null;
    @tracked pointOpen = false;
    @tracked pointText = '';
    @tracked pointError = false;
    @tracked listening = false;

    scroller = null;
    textarea = null;
    recognition = null;
    lastRoomId = null;
    lastCount = 0;
    stickToBottom = true;

    get locale() {
        return this.intl.primaryLocale;
    }

    get room() {
        return this.args.room;
    }

    get chat() {
        return this.driverChat;
    }

    get isOffice() {
        return this.room.kind === 'office';
    }

    get isStaff() {
        return this.room.kind === 'staff';
    }

    get isRecipient() {
        return this.room.kind === 'recipient';
    }

    get readOnly() {
        return this.isRecipient || this.chat.readOnly;
    }

    get initials() {
        return initials(this.room.driver?.name ?? this.room.title);
    }

    get statusLine() {
        if (this.isStaff) {
            const count = (this.room.members?.length ?? 0) + 1;
            const online = (this.room.participants ?? []).filter((participant) => participant.is_online).length;
            return [
                this.intl.t('ember-ui.components.driver-chat.members', { count }),
                (this.room.members ?? []).join(', '),
                online ? this.intl.t('ember-ui.components.driver-chat.online-count', { count: online }) : null,
            ]
                .filter(Boolean)
                .join(' · ');
        }
        const driver = this.room.driver ?? {};
        const parts = [];
        if (this.room.vehicle?.plate) parts.push(this.room.vehicle.plate);
        if (driver.online) {
            const seen = driver.last_seen_at ? formatTime(driver.last_seen_at, this.locale) : null;
            parts.push(seen ? this.intl.t('ember-ui.components.driver-chat.online-at', { time: seen }) : this.intl.t('ember-ui.components.driver-chat.online'));
        } else if (driver.last_seen_at) {
            parts.push(this.intl.t('ember-ui.components.driver-chat.last-seen', { time: this.seenText(driver.last_seen_at) }));
        } else {
            parts.push(this.intl.t('ember-ui.components.driver-chat.offline'));
        }
        return parts.join(' · ');
    }

    seenText(value) {
        const date = toDate(value);
        if (!date) return '';
        return isSameDay(date, new Date()) ? formatTime(date, this.locale) : `${formatDay(date, this.locale)} ${formatTime(date, this.locale)}`;
    }

    get order() {
        return this.isOffice ? this.room.order : null;
    }

    get progress() {
        const order = this.order;
        if (!order?.stop_total) return 0;
        return Math.round((Math.min(order.stops_done, order.stop_total) / order.stop_total) * 100);
    }

    get progressStyle() {
        return htmlSafe(`width: ${this.progress}%`);
    }

    get eta() {
        return this.chat.eta ? formatTime(this.chat.eta, this.locale) : null;
    }

    get pendingStops() {
        return (this.order?.stops ?? []).filter((stop) => stop.location && !stop.done);
    }

    get phone() {
        return this.room.driver?.phone ?? null;
    }

    get quickReplies() {
        if (this.isStaff) return [];
        return QUICK_REPLIES.filter((reply) => !reply.call || this.phone).map((reply) => ({
            ...reply,
            text: this.intl.t(`ember-ui.components.driver-chat.quick-replies.${reply.key}`),
            href: reply.call ? `tel:${this.phone}` : null,
        }));
    }

    get speechSupported() {
        return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    }

    get canSend() {
        return this.text.trim().length > 0;
    }

    /** Messages with their date chips and the "ข้อความใหม่ N" divider. */
    get items() {
        const items = [];
        let day = null;
        for (const message of this.chat.messages) {
            const date = toDate(message.created_at);
            const key = date ? `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` : null;
            if (key && key !== day) {
                day = key;
                items.push({ kind: 'day', id: `day-${key}`, label: formatDay(date, this.locale) });
            }
            if (message.id === this.chat.firstUnreadId) {
                items.push({ kind: 'unread', id: 'unread', count: this.chat.newCount });
            }
            items.push({ kind: 'message', id: message.id, message });
        }
        return items;
    }

    // ---------------------------------------------------------------------------------------------
    // Scrolling
    // ---------------------------------------------------------------------------------------------

    @action setupScroller(element) {
        this.scroller = element;
        this.lastRoomId = null;
        this.afterRender();
    }

    /** On open: to "ข้อความใหม่" (else the bottom). New messages: follow when already at the bottom. */
    @action afterRender() {
        const element = this.scroller;
        if (!element) return;
        next(() => {
            if (this.isDestroyed || !this.scroller) return;
            const count = this.chat.messages.length;
            if (this.lastRoomId !== this.room.id && count) {
                this.lastRoomId = this.room.id;
                const divider = element.querySelector('[data-unread-divider]');
                if (divider) {
                    element.scrollTop = Math.max(0, divider.offsetTop - 16);
                } else {
                    element.scrollTop = element.scrollHeight;
                }
            } else if (count > this.lastCount && this.stickToBottom) {
                element.scrollTop = element.scrollHeight;
            }
            this.lastCount = count;
        });
    }

    @action async onScroll(event) {
        const element = event.target;
        this.stickToBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        if (element.scrollTop < 60 && this.chat.hasMore && !this.chat.loadingOlder) {
            const before = element.scrollHeight;
            await this.chat.loadOlder();
            next(() => {
                // keep the message the user was reading in place
                if (this.scroller) this.scroller.scrollTop = this.scroller.scrollHeight - before + element.scrollTop;
            });
        }
    }

    // ---------------------------------------------------------------------------------------------
    // Composer
    // ---------------------------------------------------------------------------------------------

    @action setupTextarea(element) {
        this.textarea = element;
    }

    @action onInput(event) {
        this.text = event.target.value;
        this.grow();
    }

    grow() {
        const element = this.textarea;
        if (!element) return;
        element.style.height = 'auto';
        const line = parseFloat(getComputedStyle(element).lineHeight) || 20;
        const padding = element.offsetHeight - element.clientHeight + 16;
        element.style.height = `${Math.min(element.scrollHeight, line * MAX_LINES + padding)}px`;
    }

    /** Enter = send, Shift+Enter = new line; never while a Thai IME is composing. */
    @action onKeydown(event) {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
            event.preventDefault();
            this.sendText();
        }
    }

    @action sendText() {
        const text = this.text.trim();
        if (!text || this.readOnly) return;
        this.chat.send({ type: 'text', text });
        this.clearComposer();
    }

    /** Empties the text box (the caption went with a photo / the text was sent) and follows the new message. */
    clearComposer() {
        this.text = '';
        this.stickToBottom = true;
        if (this.textarea) {
            this.textarea.value = '';
            this.grow();
            this.textarea.focus();
        }
    }

    @action quickReply(reply) {
        if (reply.call) return;
        this.chat.send({ type: 'text', text: reply.text });
        this.stickToBottom = true;
    }

    @action pickPhoto(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
            this.notifications.warning(this.intl.t('ember-ui.components.driver-chat.photo-type'));
            return;
        }
        if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
            this.notifications.warning(this.intl.t('ember-ui.components.driver-chat.photo-size', { max: MAX_PHOTO_MB }));
            return;
        }
        this.chat.send({ type: 'photo', file, text: this.text.trim() || null });
        this.clearComposer();
    }

    @action sendStop(stop, dd) {
        dd?.actions?.close?.();
        this.chat.send({ type: 'location', lat: stop.location.lat, lng: stop.location.lng, stop: { id: stop.id, number: stop.number, name: stop.name } });
        this.stickToBottom = true;
    }

    @action openPoint(dd) {
        dd?.actions?.close?.();
        this.pointOpen = true;
        this.pointText = '';
        this.pointError = false;
    }

    @action setPointText(event) {
        this.pointText = event.target.value;
        this.pointError = false;
    }

    @action sendPoint(event) {
        event?.preventDefault?.();
        const point = parsePoint(this.pointText);
        if (!point) {
            this.pointError = true;
            return;
        }
        this.chat.send({ type: 'location', lat: point.lat, lng: point.lng });
        this.pointOpen = false;
        this.stickToBottom = true;
    }

    @action cancelPoint() {
        this.pointOpen = false;
    }

    /** Thai speech-to-text (Web Speech API); the words are added to the text box. */
    @action toggleMic() {
        if (this.listening) {
            this.recognition?.stop();
            return;
        }
        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Recognition) return;
        const recognition = new Recognition();
        recognition.lang = String(this.locale).toLowerCase().startsWith('th') ? 'th-TH' : 'en-US';
        recognition.interimResults = false;
        recognition.onresult = (event) => {
            const words = [...event.results]
                .map((result) => result[0]?.transcript ?? '')
                .join(' ')
                .trim();
            if (words) {
                this.text = this.text ? `${this.text} ${words}` : words;
                if (this.textarea) {
                    this.textarea.value = this.text;
                    this.grow();
                }
            }
        };
        recognition.onerror = () => (this.listening = false);
        recognition.onend = () => (this.listening = false);
        this.recognition = recognition;
        this.listening = true;
        recognition.start();
    }

    // ---------------------------------------------------------------------------------------------
    // Header actions
    // ---------------------------------------------------------------------------------------------

    @action showOnMap() {
        const driverId = this.room.driver?.id;
        if (!driverId) return;
        this.go('console.fleet-ops.management.drivers.index.details.positions', driverId);
    }

    @action openOrder() {
        const orderId = this.order?.id ?? this.room.order?.id;
        if (!orderId) return;
        this.go('console.fleet-ops.operations.orders.index.details', orderId);
    }

    go(route, id) {
        try {
            this.router.transitionTo(route, id);
        } catch (error) {
            this.notifications.warning(this.intl.t('ember-ui.components.driver-chat.open-failed'));
        }
    }

    @action openViewer(url) {
        this.viewerUrl = url;
        document.addEventListener('keydown', this.viewerEsc);
    }

    @action closeViewer() {
        this.viewerUrl = null;
        document.removeEventListener('keydown', this.viewerEsc);
    }

    /** Esc closes the viewer first (the panel's own Esc skips while it is open). */
    viewerEsc = (event) => {
        if (event.key === 'Escape') this.closeViewer();
    };

    willDestroy() {
        super.willDestroy(...arguments);
        this.recognition?.abort?.();
        document.removeEventListener('keydown', this.viewerEsc);
    }
}
