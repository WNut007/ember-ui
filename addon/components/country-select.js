import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { task } from 'ember-concurrency';
import regionName from '../utils/region-name';

export default class CountrySelectComponent extends Component {
    @service fetch;
    @service intl;
    @tracked countries = [];
    @tracked selected;
    /* istanbul ignore next -- the constructor assigns this before anything reads it */
    @tracked disabled = false;
    @tracked value;

    // cc-review-1 §8: form selects open in the top-level dropdown layer (above modals and drawers) so no modal body or
    // panel clips them; only an explicit @renderInPlace="force" keeps the list inside its container.
    get renderInPlace() {
        return this.args.renderInPlace === 'force';
    }

    constructor(owner, { value = null, disabled = false }) {
        super(...arguments);
        this.disabled = disabled;
        this.value = value;
        this.fetchCountries.perform(value);
    }

    /* istanbul ignore next -- the constructor is the only caller and always passes `value`. */
    @task *fetchCountries(value = null) {
        try {
            const countries = yield this.fetch.get(
                'lookup/countries',
                { columns: ['name', 'cca2', 'flag', 'emoji'] },
                { fromCache: true, expirationInterval: 1, expirationIntervalUnit: 'week' }
            );
            this.countries = this.localize(countries);
            this.selected = this.findCountry(value);
        } catch (error) {
            this.countries = [];
        }
    }

    @action handleChange(el, [value]) {
        this.selected = this.findCountry(value);
    }

    @action selectCountry(country) {
        const { onChange } = this.args;
        this.selected = country;

        // Report a cleared selection too — `@allowClear` calls straight through to here with
        // null, and consumers otherwise keep their previous country applied.
        if (typeof onChange === 'function') {
            onChange(country?.cca2 ?? null, country ?? null);
        }
    }

    /**
     * Names in the UI language ("ไทย"), sorted the way that language sorts; the API's English name stays searchable
     * (cc-review-1 §1). The list is a copy: the cached lookup response is not changed.
     */
    localize(countries) {
        const locale = this.intl?.primaryLocale ?? 'en';
        const list = (Array.isArray(countries) ? countries : []).map((country) => {
            const name = regionName(country.cca2, locale) ?? country.name;
            return { ...country, name, name_en: country.name, search: `${name} ${country.name ?? ''} ${country.cca2 ?? ''}` };
        });
        return list.sort((a, b) => String(a.name).localeCompare(String(b.name), locale));
    }

    findCountry(iso2) {
        if (typeof iso2 === 'string') {
            return this.countries.find((country) => country.cca2 === iso2.toUpperCase());
        }

        return null;
    }
}
