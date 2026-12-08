import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { htmlSafe } from '@ember/template';
import { formatTime, mapsLink, staticMap } from '../../utils/driver-chat';

const MAP_WIDTH = 300;
const MAP_HEIGHT = 120;

/** One driver chat message: text / photo / location / live location / system, from the driver, office or recipient. */
export default class DriverChatMessageComponent extends Component {
    @service intl;

    get message() {
        return this.args.message;
    }

    get type() {
        return this.message.type;
    }

    get mine() {
        return this.message.sender_type === 'office';
    }

    get isSystem() {
        return this.type === 'system' || this.message.sender_type === 'system';
    }

    get time() {
        return formatTime(this.message.created_at, this.intl.primaryLocale);
    }

    /** "สมปอง · 09:48" above the driver's / recipient's bubble. */
    get authorLine() {
        const name = this.message.sender_name ?? (this.message.sender_type === 'driver' ? this.args.room?.driver?.name : null);
        return [name ? String(name).split(/\s+/)[0] : null, this.time].filter(Boolean).join(' · ');
    }

    /** "ออฟฟิศ · คุณแอน · 10:02" under the office's bubble. */
    get officeLine() {
        if (this.args.room?.kind === 'staff') return [this.message.sender_name, this.time].filter(Boolean).join(' · ');
        return [this.intl.t('ember-ui.components.driver-chat.office'), this.message.sender_name, this.time].filter(Boolean).join(' · ');
    }

    get photoCaption() {
        // proof photos are the driver's; the office's / staff photos have no caption
        if (this.args.room?.kind === 'staff' || this.message.sender_type !== 'driver') return null;
        const stop = this.message.stop;
        const parts = [this.intl.t('ember-ui.components.driver-chat.photo-proof')];
        if (stop) parts.push(this.intl.t('ember-ui.components.driver-chat.stop-item', { number: stop.number ?? '-', name: stop.name ?? '' }).trim());
        return parts.join(' · ');
    }

    get live() {
        return this.type === 'live_location' ? (this.message.live ?? {}) : null;
    }

    get liveStop() {
        return this.live?.until_stop ?? null;
    }

    get liveText() {
        const live = this.live;
        if (!live) return null;
        if (!live.active) return this.intl.t('ember-ui.components.driver-chat.live-stopped');
        const stop = live.until_stop;
        if (stop) {
            const until = this.intl.t('ember-ui.components.driver-chat.live-until-stop', { number: stop.number ?? '-' });
            return live.distance_km !== null && live.distance_km !== undefined ? `${until} · ${this.intl.t('ember-ui.components.driver-chat.live-km', { km: live.distance_km })}` : until;
        }
        if (live.expires_at) {
            return this.intl.t('ember-ui.components.driver-chat.live-until-time', { time: formatTime(live.expires_at, this.intl.primaryLocale) });
        }
        return this.intl.t('ember-ui.components.driver-chat.live-sharing');
    }

    get map() {
        const location = this.message.location;
        if (!location) return null;
        const points = [{ ...location, kind: this.live ? 'driver' : 'pin' }];
        if (this.live?.active && this.liveStop?.location) points.push({ ...this.liveStop.location, kind: 'stop', label: this.liveStop.number });
        const map = staticMap(points, MAP_WIDTH, MAP_HEIGHT);
        if (!map) return null;
        const style = (left, top) => htmlSafe(`left: ${left}px; top: ${top}px`);
        const [first, second] = map.points;
        return {
            tiles: map.tiles.map((tile) => ({ ...tile, style: style(tile.left, tile.top) })),
            points: map.points.map((point) => ({ ...point, style: style(point.left, point.top) })),
            route: second ? { x1: first.left, y1: first.top, x2: second.left, y2: second.top } : null,
            width: MAP_WIDTH,
            height: MAP_HEIGHT,
            link: mapsLink(location),
        };
    }
}
