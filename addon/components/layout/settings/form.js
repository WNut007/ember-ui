import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { getOwner } from '@ember/application';
import { registerDestructor } from '@ember/destroyable';

/**
 * One shared settings form (9b, mockup docs/ui-mockups/settingsform.png). Content column max 860px, centred; sections
 * (Layout::Settings::Section) of rows (Layout::Settings::Row). No permanent save button: while the form is dirty a
 * sticky bar at the bottom says "มีการเปลี่ยนแปลง N รายการที่ยังไม่บันทึก" with ยกเลิก + บันทึก. Ctrl/⌘+S saves;
 * leaving the page with unsaved changes asks first; after a save: toast "บันทึกแล้ว" and the bar goes away.
 *
 *   <Layout::Settings::Form @values={{hash a=this.a b=this.b}} @ready={{not this.load.isRunning}}
 *        @onSave={{perform this.save}} @onReset={{perform this.load}} as |form|> … </Layout::Settings::Form>
 *
 * Dirty = keys of @values that differ from the baseline taken when @ready turned true (and after each save).
 * @dirtyCount overrides the count (forms that track their own changes).
 */
const normalise = (value) => {
    if (value === undefined) return null;
    if (value && typeof value === 'object') {
        try {
            return JSON.stringify(value);
        } catch {
            return String(value);
        }
    }
    return value;
};

export default class LayoutSettingsFormComponent extends Component {
    @service intl;
    @service notifications;
    @tracked baseline = null;
    @tracked isSaving = false;

    constructor() {
        super(...arguments);
        if (typeof document === 'undefined') return;
        this.onKeyDown = this.onKeyDown.bind(this);
        document.addEventListener('keydown', this.onKeyDown);
        const router = this.lookup('host-router') ?? this.lookup('router');
        this.onRouteWillChange = this.onRouteWillChange.bind(this);
        router?.on?.('routeWillChange', this.onRouteWillChange);
        this.onBeforeUnload = (event) => {
            if (this.dirtyCount > 0) {
                event.preventDefault();
                event.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', this.onBeforeUnload);
        registerDestructor(this, () => {
            document.removeEventListener('keydown', this.onKeyDown);
            router?.off?.('routeWillChange', this.onRouteWillChange);
            window.removeEventListener('beforeunload', this.onBeforeUnload);
        });
    }

    lookup(name) {
        try {
            return getOwner(this)?.lookup(`service:${name}`) ?? null;
        } catch {
            return null;
        }
    }

    get modalsManager() {
        return this.lookup('modals-manager');
    }

    snapshot() {
        const values = this.args.values ?? {};
        const out = {};
        for (const key of Object.keys(values)) out[key] = normalise(values[key]);
        return out;
    }

    /** The baseline is taken once @ready is true; until then nothing is dirty. */
    @action takeBaseline() {
        if (this.args.ready === false) return;
        this.baseline = this.snapshot();
    }

    get changedKeys() {
        if (!this.baseline || this.args.ready === false) return [];
        const now = this.snapshot();
        return Object.keys(now).filter((key) => now[key] !== this.baseline[key]);
    }

    get dirtyCount() {
        if (typeof this.args.dirtyCount === 'number') return this.args.dirtyCount;
        return this.changedKeys.length;
    }

    get isDirty() {
        return this.dirtyCount > 0;
    }

    @action async save() {
        if (this.isSaving || typeof this.args.onSave !== 'function') return;
        this.isSaving = true;
        try {
            const result = await this.args.onSave();
            if (result === false) return;
            this.baseline = this.snapshot();
            this.notifications?.success?.(this.intl.t('common.settings-saved'));
        } catch (error) {
            this.notifications?.serverError?.(error);
        } finally {
            if (!this.isDestroying && !this.isDestroyed) this.isSaving = false;
        }
    }

    @action async reset() {
        if (typeof this.args.onReset === 'function') await this.args.onReset();
        this.baseline = this.snapshot();
    }

    onKeyDown(event) {
        const isSave = (event.ctrlKey || event.metaKey) && !event.altKey && String(event.key).toLowerCase() === 's';
        if (!isSave || !this.isDirty) return;
        // a modal / panel above the page owns Ctrl+S (utils/esc-layers)
        if (document.querySelector('.flb--modal.show, .next-content-overlay.is-open:not(.minimized)')) return;
        event.preventDefault();
        this.save();
    }

    onRouteWillChange(transition) {
        if (!this.isDirty || this.leaving || transition?.isAborted) return;
        if (transition?.to && transition?.from && transition.to.name === transition.from.name) return;
        const manager = this.modalsManager;
        if (!manager?.confirm) return;
        transition.abort();
        manager.confirm({
            title: this.intl.t('common.unsaved-leave-title'),
            acceptButtonScheme: 'danger',
            body: this.intl.t('common.unsaved-leave-body', { count: this.dirtyCount }),
            acceptButtonText: this.intl.t('common.discard-changes'),
            declineButtonText: this.intl.t('common.keep-editing'),
            confirm: (modal) => {
                modal.done();
                this.leaving = true;
                transition.retry();
            },
        });
    }
}
