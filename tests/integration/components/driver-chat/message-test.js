import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

function photo(sender_type, extra = {}) {
    return {
        id: `m_${sender_type}`,
        type: 'photo',
        text: null,
        photo_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
        sender_type,
        sender_name: 'Ann',
        created_at: '2026-12-09T03:00:00Z',
        ...extra,
    };
}

module('Integration | Component | driver-chat/message', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        this.set('noop', () => {});
    });

    test('a driver photo has the proof caption (with its stop); office and staff photos have none', async function (assert) {
        this.set('room', { kind: 'office' });
        this.set('message', photo('driver', { stop: { number: 2, name: 'EMQUARTIER' } }));
        await render(hbs`<DriverChat::Message @message={{this.message}} @room={{this.room}} @onOpenPhoto={{this.noop}} @onRetry={{this.noop}} />`);
        assert.dom('.dc-photo-caption').exists();

        this.set('message', photo('office'));
        assert.dom('.dc-photo-caption').doesNotExist('office photo');

        this.set('room', { kind: 'staff' });
        this.set('message', photo('staff'));
        assert.dom('.dc-photo-caption').doesNotExist('staff photo');
    });

    test('an office message shows read by the driver, a failed one offers retry', async function (assert) {
        this.set('room', { kind: 'office' });
        this.set('message', { id: 'm1', type: 'text', text: 'hi', sender_type: 'office', created_at: '2026-12-09T03:00:00Z', read_by_driver_at: '2026-12-09T03:01:00Z' });
        await render(hbs`<DriverChat::Message @message={{this.message}} @room={{this.room}} @onOpenPhoto={{this.noop}} @onRetry={{this.noop}} />`);
        assert.dom('[data-test-driver-chat-read]').exists();
        this.set('message', { ...this.message, read_by_driver_at: null, failed: true });
        assert.dom('[data-test-driver-chat-retry]').exists();
        assert.dom('[data-test-driver-chat-read]').doesNotExist();
    });
});
