import { module, test } from 'qunit';
import DelayedFlag from '@fleetbase/ember-ui/utils/delayed-flag';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module('Unit | Utility | delayed-flag', function () {
    test('work that finishes within the delay never shows', async function (assert) {
        const flag = new DelayedFlag({ delay: 120, min: 120 });
        flag.set(true);
        await wait(40);
        flag.set(false);
        await wait(200);
        assert.false(flag.visible, 'a quick action does not flash the indicator');
        flag.destroy();
    });

    test('slow work shows after the delay and stays at least the minimum time', async function (assert) {
        const flag = new DelayedFlag({ delay: 80, min: 200 });
        flag.set(true);
        assert.false(flag.visible, 'not shown immediately');
        await wait(130);
        assert.true(flag.visible, 'shown once the work outlasts the delay');
        flag.set(false);
        assert.true(flag.visible, 'still shown right after the work ends');
        await wait(260);
        assert.false(flag.visible, 'hidden after the minimum time');
        flag.destroy();
    });

    test('restarting while visible keeps it on without a flicker', async function (assert) {
        const flag = new DelayedFlag({ delay: 60, min: 150 });
        flag.set(true);
        await wait(100);
        flag.set(false);
        flag.set(true);
        await wait(250);
        assert.true(flag.visible, 'a new request during the minimum time keeps it shown');
        flag.set(false);
        flag.destroy();
    });
});
