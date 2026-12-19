import { module, test } from 'qunit';
import { OpeningRecord } from '@fleetbase/ember-ui/utils/opening-record';
import pendingWork from '@fleetbase/ember-ui/utils/pending-work';

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
const deferred = () => {
    const result = {};
    result.promise = new Promise((resolve, reject) => Object.assign(result, { answer: resolve, fail: reject }));
    return result;
};
const A = { public_id: 'order_a1' };
const B = { public_id: 'order_b2' };

module('Unit | Utility | opening-record', function () {
    test('a row stays marked until its route is there', async function (assert) {
        const opening = new OpeningRecord();
        opening.start(A);
        opening.routeWillChange({});
        await tick();
        assert.true(opening.isOpening({ public_id: 'order_a1' }), 'matched by its key');
        assert.false(opening.isOpening(B));

        opening.routeDidChange();
        assert.false(opening.isOpening(A));
    });

    test('an action without a route ends the mark with its own answer', async function (assert) {
        const opening = new OpeningRecord();
        const answer = deferred();
        opening.start(A, answer.promise);
        await tick();
        assert.true(opening.isOpening(A));

        answer.answer();
        await tick();
        assert.false(opening.isOpening(A));
    });

    test('a failed action or an aborted route change does not leave the mark', async function (assert) {
        const opening = new OpeningRecord();
        opening.start(A, Promise.reject(new Error('no')));
        await tick();
        assert.false(opening.isOpening(A));

        let ended;
        opening.start(B);
        opening.routeWillChange({ finally: (callback) => (ended = callback) });
        await tick();
        assert.true(opening.isOpening(B));
        ended();
        assert.false(opening.isOpening(B));
    });

    test('a pane that is still completing its record keeps the mark after the route change', async function (assert) {
        const opening = new OpeningRecord();
        const details = deferred();
        let changes = 0;
        const stop = pendingWork.onChange(() => changes++);

        opening.start(A);
        const done = opening.complete(A, details.promise);
        opening.routeDidChange();
        await tick();
        assert.true(opening.isOpening(A));
        assert.true(opening.isCompleting(A));

        details.answer('order');
        assert.strictEqual(await done, 'order');
        assert.false(opening.isOpening(A));
        assert.false(opening.isCompleting(A));
        stop();
        assert.strictEqual(changes, 2, 'the top bar is told twice: waiting, done');
    });

    test('the record opened last wins, whichever answer comes first', async function (assert) {
        const opening = new OpeningRecord();
        const first = deferred();
        const second = deferred();
        const a = opening.complete(A, first.promise);
        const b = opening.complete(B, second.promise);

        first.answer();
        await a;
        assert.true(opening.isCompleting(B), 'the late answer for the first one changes nothing');
        assert.true(opening.isOpening(B));

        second.fail(new Error('no'));
        await assert.rejects(b);
        assert.false(opening.isCompleting(B));
    });
});
