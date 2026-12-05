import thaiLatinSpacing from '../utils/thai-latin-spacing';

/**
 * Wraps intl.t once: in a Thai locale, a Latin word inside the translated text gets a space on each side
 * (utils/thai-latin-spacing). HTML-safe results and other locales are returned unchanged.
 */
export function initialize(appInstance) {
    // not in the test environment: tests stub intl.t themselves (utils/thai-latin-spacing has its own tests)
    if (appInstance.resolveRegistration?.('config:environment')?.environment === 'test') return;
    const intl = appInstance.lookup('service:intl');
    if (!intl || intl.__scThaiSpacing) return;

    const translate = intl.t.bind(intl);
    intl.t = function (key, options = {}) {
        const result = translate(key, options);
        const locale = options?.locale ?? intl.primaryLocale ?? '';
        return typeof result === 'string' && String(locale).toLowerCase().startsWith('th') ? thaiLatinSpacing(result) : result;
    };
    intl.__scThaiSpacing = true;
}

export default {
    initialize,
};
