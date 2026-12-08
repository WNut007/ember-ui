import { module, test } from 'qunit';
import { QUICK_REPLIES, formatListTime, initials, minutesUntil, parsePoint, staticMap } from '@fleetbase/ember-ui/utils/driver-chat';

module('Unit | Utility | driver-chat', function () {
    test('initials: Thai first-name consonants, otherwise first + last initial', function (assert) {
        assert.strictEqual(initials('สมชาย ใจดี'), 'สม');
        assert.strictEqual(initials('ธนา ใจเย็น'), 'ธน');
        assert.strictEqual(initials('เอกชัย'), 'อก', 'a leading vowel is skipped');
        assert.strictEqual(initials('Ada Lovelace'), 'AL');
        assert.strictEqual(initials('Ada'), 'AD');
        assert.strictEqual(initials(''), '?');
    });

    test('list time: 24 h today, short date on older days', function (assert) {
        const now = new Date(2026, 11, 9, 15, 0);
        assert.strictEqual(formatListTime(new Date(2026, 11, 9, 10, 42), 'th-th', now), '10:42');
        assert.strictEqual(formatListTime(new Date(2026, 11, 7, 18, 0), 'th-th', now), '7 ธ.ค.');
        assert.strictEqual(formatListTime(new Date(2026, 11, 7, 18, 0), 'en-us', now), '7 Dec');
        assert.true(formatListTime(new Date(2025, 0, 3), 'en-us', now).includes('2025'), 'another year shows the year');
        assert.strictEqual(formatListTime(null, 'th-th', now), '');
    });

    test('a typed point or a Google Maps link becomes {lat, lng}', function (assert) {
        assert.deepEqual(parsePoint('13.7466, 100.5393'), { lat: 13.7466, lng: 100.5393 });
        assert.deepEqual(parsePoint('https://www.google.com/maps?q=13.75,100.5'), { lat: 13.75, lng: 100.5 });
        assert.strictEqual(parsePoint('0, 0'), null);
        assert.strictEqual(parsePoint('95, 100'), null);
        assert.strictEqual(parsePoint('ไม่ใช่พิกัด'), null);
    });

    test('minutes until a time', function (assert) {
        const now = new Date('2026-12-09T10:00:00Z');
        assert.strictEqual(minutesUntil('2026-12-09T10:12:00Z', now), 12);
        assert.strictEqual(minutesUntil('2026-12-09T09:50:00Z', now), null);
    });

    test('static map: tiles cover the card and every point is inside it', function (assert) {
        const map = staticMap(
            [
                { lat: 13.7649, lng: 100.5383, kind: 'driver' },
                { lat: 13.7456, lng: 100.5341, kind: 'stop' },
            ],
            300,
            120
        );
        assert.ok(map.zoom >= 3 && map.zoom <= 16);
        assert.ok(map.tiles.length >= 2);
        assert.true(map.tiles.every((tile) => tile.url.startsWith('https://tile.openstreetmap.org/')));
        map.points.forEach((point) => {
            assert.ok(point.left >= 0 && point.left <= 300 && point.top >= 0 && point.top <= 120, `${point.kind} inside`);
        });
        assert.strictEqual(staticMap([], 300, 120), null);
    });

    test('quick replies: one list, the call entry last', function (assert) {
        assert.deepEqual(
            QUICK_REPLIES.map((reply) => reply.key),
            ['acknowledged', 'leave-with-juristic', 'please-wait', 'call-driver']
        );
        assert.true(QUICK_REPLIES[3].call);
    });
});
