import { module, test } from 'qunit';
import { setupRenderingTest } from 'dummy/tests/helpers';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { clearCountryNameCache } from '@fleetbase/ember-ui/components/country-name';

module('Integration | Component | country-name', function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
        clearCountryNameCache();
    });

    test('a code the runtime has no name for is looked up', async function (assert) {
        const fetch = this.owner.lookup('service:fetch');
        fetch.responses['lookup/country/XQ'] = { name: 'Test Land' };

        await render(hbs`<CountryName @country="XQ" />`);

        assert.dom(this.element).hasText('Test Land');

        const lookupCall = fetch.calls.find((call) => call.args[0] === 'lookup/country/XQ');
        assert.ok(lookupCall, 'country lookup was requested');
    });

    test('it renders the argument directly when it is not a 2-letter code', async function (assert) {
        await render(hbs`<CountryName @country="Singapore" />`);

        assert.dom(this.element).hasText('Singapore');

        const fetch = this.owner.lookup('service:fetch');
        assert.strictEqual(fetch.calls.length, 0, 'no lookup performed');
    });

    test('it falls back to the code when the lookup returns no name', async function (assert) {
        await render(hbs`<CountryName @country="XX" />`);

        assert.dom(this.element).hasText('XX');
    });

    test('it renders a dash when no country is provided', async function (assert) {
        await render(hbs`<CountryName />`);

        assert.dom(this.element).hasText('-');
    });

    test('one lookup per country however many cells show it', async function (assert) {
        const fetch = this.owner.lookup('service:fetch');
        fetch.responses['lookup/country/XR'] = { name: 'Test Land' };

        await render(hbs`<CountryName @country="XR" /> <CountryName @country="XR" /> <CountryName @country="xr" />`);

        assert.dom(this.element).hasText('Test Land Test Land Test Land');
        assert.strictEqual(fetch.calls.filter((call) => /lookup\/country\/xr/i.test(call.args[0])).length, 1, 'asked once');
    });

    test('a failed lookup is retried by the next cell', async function (assert) {
        const fetch = this.owner.lookup('service:fetch');
        const originalGet = fetch.get;
        let fail = true;
        fetch.get = function (...args) {
            if (fail) {
                fail = false;
                this.calls.push({ method: 'get', args });
                return Promise.reject(new Error('offline'));
            }
            return originalGet.apply(this, args);
        };
        fetch.responses['lookup/country/XS'] = { name: 'Test Land' };

        await render(hbs`<CountryName @country="XS" />`);
        await render(hbs`<CountryName @country="XS" />`);

        assert.dom(this.element).hasText('Test Land');
        assert.strictEqual(fetch.calls.filter((call) => call.args[0] === 'lookup/country/XS').length, 2, 'asked again after the failure');
    });

    test('a known code is named in the UI language without a request (cc-review-1 §1)', async function (assert) {
        this.owner.lookup('service:intl').setLocale(['th-th']);
        const fetch = this.owner.lookup('service:fetch');

        await render(hbs`<CountryName @country="TH" /> <CountryName @country="us" />`);

        assert.dom(this.element).hasText('ไทย สหรัฐอเมริกา');
        assert.strictEqual(fetch.calls.length, 0, 'no lookup');
    });
});
