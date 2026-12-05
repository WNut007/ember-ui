import { registerDestructor } from '@ember/destroyable';
import EscLayers from '../utils/esc-layers';

/**
 * Installs the one Esc / save-key handler (utils/esc-layers) for the app instance and removes it with the instance.
 * Not in the test environment: component tests own their key handling (utils/esc-layers has its own tests). The
 * modals service is looked up when a key needs it, never at boot.
 */
export function initialize(appInstance) {
    if (typeof document === 'undefined' || appInstance.__scEscLayers) return;
    const config = appInstance.resolveRegistration?.('config:environment');
    if (config?.environment === 'test') return;
    const layers = new EscLayers({
        document,
        modalsManager: () => {
            try {
                return appInstance.lookup('service:modals-manager');
            } catch {
                return null;
            }
        },
    }).install();
    appInstance.__scEscLayers = layers;
    registerDestructor(appInstance, () => layers.uninstall());
}

export default {
    initialize,
};
