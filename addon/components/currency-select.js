import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import getCurrency from '../utils/get-currency';

export default class CurrencySelectComponent extends Component {
    @service currentUser;
    @service intl;
    @tracked currencies = getCurrency();
    @tracked currency;
    @tracked currencyData;

    constructor() {
        super(...arguments);

        let whois = this.currentUser.getOption('whois');

        this.currency = this.args.currency ?? this.args.value ?? this.currentUser.company?.currency ?? whois?.currency?.code ?? 'USD';
        this.currencyData = this.args.currencyData ?? getCurrency(this.currency);
    }

    @action onChange(currency) {
        const { onChange, onCurrencyChange, onSelect } = this.args;

        this.currency = currency.code;
        this.currencyData = currency;

        if (typeof onCurrencyChange === 'function') {
            onCurrencyChange(currency.code, currency);
        }

        if (typeof onSelect === 'function') {
            onSelect(currency.code, currency);
        }

        if (typeof onChange === 'function') {
            onChange(currency);
        }
    }

    /**
     * cc-review-1 §5: the currency's name in the UI language ("บาทไทย", "Thai Baht"), from Intl.DisplayNames (no request);
     * falls back to the bundled English name.
     */
    @action localName(currency) {
        try {
            const locale = String(this.intl?.primaryLocale ?? 'en').split('-')[0];
            return new Intl.DisplayNames([locale], { type: 'currency' }).of(currency.code) || currency.name || currency.title;
        } catch {
            return currency.name || currency.title;
        }
    }

    @action searchCurrencies(currency, term) {
        /* istanbul ignore if -- power-select only calls a @matcher with the string the user has
           typed, and only once there is something to match */
        if (!term || typeof term !== 'string') {
            return -1;
        }

        let name = `${currency.title} ${currency.code} ${currency.iso2} ${this.localName(currency)}`.toLowerCase();

        return name.indexOf(term.toLowerCase());
    }
}
