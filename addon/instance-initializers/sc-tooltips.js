import installScTooltips from '../utils/sc-tooltip';

/** Chip tooltips for buttons and icons, once per document (utils/sc-tooltip.js). Not in tests: no global listeners there. */
export function initialize(appInstance) {
    const config = appInstance.resolveRegistration?.('config:environment');
    if (config?.environment === 'test') return;
    installScTooltips();
}

export default {
    initialize,
};
