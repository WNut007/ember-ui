import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import { getOwner } from '@ember/application';
import { later } from '@ember/runloop';
import { registerDestructor } from '@ember/destroyable';
import contextComponentCallback from '@fleetbase/ember-core/utils/context-component-callback';
import applyContextComponentArguments from '@fleetbase/ember-core/utils/apply-context-component-arguments';
import { getResourceDescriptor, resolveResourceKey, readDescriptor } from '../../../utils/resource-registry';
import { resourceTitle, resourceIdentifier, resourceImage } from '../../../utils/resource-identity';
import { firstField } from '../../../utils/active-row';
import lookupResourceView, { mergeHeaderButtons } from '../../../utils/resource-view';
import paneStack from '../../../utils/pane-stack';
import openingRecord from '../../../utils/opening-record';

export default class LayoutResourcePanelComponent extends Component {
    /**
     * A form panel (it has a save task): Save and Cancel live in a sticky footer (9a-2 review), not in the header.
     * Custom headers keep their own buttons; @noFooter opts out.
     */
    get hasFooter() {
        return Boolean(this.args.saveTask) && !this.args.headerComponent && !this.args.noFooter;
    }

    @service store;
    @service fetch;
    @service intl;
    @service currentUser;
    @service notifications;
    @service hostRouter;
    @service contextPanel;
    @service modalsManager;
    @tracked overlayContext;

    /** Unsaved-changes guard (9a-2 review 4): set once the user types/toggles in the form, baseline at first touch. */
    @tracked _touched = false;
    @tracked _saving = null;
    _openedAt = Date.now();
    _baseline = null;

    snapshot() {
        try {
            const resource = this.resource;
            if (!resource) return null;
            return JSON.stringify(typeof resource.serialize === 'function' ? resource.serialize() : resource);
        } catch {
            return null;
        }
    }

    /** First pointer/focus inside the body: remember the form as it was set up (defaults, onOpen setup). */
    @action takeBaseline() {
        if (this._baseline === null || this.wasSaved) this._baseline = this.snapshot();
    }

    /** Not while the form is still filling itself in, nor for a search box inside it (QMS trackDirty). */
    @action markTouched(event) {
        if ((this._touched && !this.wasSaved) || (event?.isTrusted && Date.now() - this._openedAt < 800)) return;
        if (event?.target?.matches?.('input[type="search"], .ember-power-select-search-input, .sc-search-input-field')) return;
        this._saving = null;
        this._touched = true;
    }

    /** "มีการแก้ไขที่ยังไม่บันทึก" in the footer. */
    get showsUnsaved() {
        return this._touched && !this.wasSaved && !this.args.noUnsavedGuard;
    }

    /** The save task, remembered while it runs: a panel that stays open after a save has nothing unsaved. */
    get saveTask() {
        const { saveTask } = this.args;
        if (!saveTask) return saveTask;
        const component = this;
        return {
            get isRunning() {
                return saveTask.isRunning;
            },
            perform: (...args) => (component._saving = saveTask.perform(...args)),
        };
    }

    get wasSaved() {
        return Boolean(this._saving?.isSuccessful && this._saving.value);
    }

    /** A form panel (save task) whose record or fields changed since it opened. Details drawers are never dirty. */
    get isDirty() {
        if (!this.args.saveTask || this.args.noUnsavedGuard || this.wasSaved) return false;
        if (this._touched) return true;
        const resource = this.resource;
        if (resource && !resource.isNew && resource.hasDirtyAttributes) return true;
        return this._baseline !== null && this.snapshot() !== this._baseline;
    }

    // Mirror args (reactive)
    get resource() {
        return this.args.resource;
    }

    /**
     * Photo, name and code for the header of an edit panel (a save task on a saved, registered resource). Null for a
     * new record and for resources without a descriptor: they keep the plain title header.
     */
    get editIdentity() {
        const resource = this.resource;
        if (!this.args.saveTask || !resource || resource.isNew) return null;

        const owner = getOwner(this);
        const descriptor = getResourceDescriptor(owner, resolveResourceKey(owner, resource));
        if (!descriptor) return null;

        const image = resourceImage(descriptor, resource);
        const code = resource.internal_id || resourceIdentifier(descriptor, resource) || resource.public_id || null;
        const title = resourceTitle(descriptor, resource);

        return {
            title,
            code: code === title ? null : code,
            image: image.url,
            fallback: image.fallback,
            round: image.shape === 'round',
            icon: image.icon ?? readDescriptor(descriptor, 'icon') ?? 'cube',
        };
    }

    /** Opened with the light record of a list row, the rest is on its way: header at once, skeleton in the body. */
    get isCompleting() {
        return openingRecord.isCompleting(this.resource);
    }

    get openingResource() {
        return this.args.opening ?? (this.isCompleting ? this.resource : null);
    }

    get width() {
        return this.args.width ?? '600px';
    }

    /** Opened on top of another record pane (order, then its driver): "←" goes back to that one. */
    get hasPaneBelow() {
        return Boolean(paneStack.below(this.bodyNode?.closest('.next-content-overlay')));
    }

    get canGoBack() {
        return Boolean(this.args.onBack) || this.hasPaneBelow;
    }

    get backLabel() {
        if (this.args.onBack) return this.args.backLabel;
        return paneStack.titleBelow(this.bodyNode?.closest('.next-content-overlay'));
    }

    /** Back inside the pane's own history, or close this pane (its unsaved-changes guard asks) to show the one under it. */
    @action goBack() {
        return this.args.onBack ? this.args.onBack() : this.onPressCancel();
    }

    get isResizable() {
        return this.args.isResizable ?? true;
    }

    get authSchema() {
        return this.args.authSchema ?? 'fleet-ops';
    }

    /**
     * `@actionButtons` with what extensions registered under `@registry`
     * (a details prefix such as `ledger:invoice:details`) merged in: header
     * buttons from its `actions` slot and dropdown items from its `menu` slot.
     */
    get actionButtons() {
        const component = this;
        const context = {
            resource: this.resource,
            get panel() {
                return component.context;
            },
        };

        return mergeHeaderButtons(lookupResourceView(getOwner(this)), this.args.registry, this.args.actionButtons, context, { withMenu: true });
    }

    constructor() {
        super(...arguments);
        applyContextComponentArguments(this);
        if (typeof window === 'undefined') return;
        const onBeforeUnload = (event) => {
            if (!this.hasFooter || !this.showsUnsaved) return;
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        registerDestructor(this, () => window.removeEventListener('beforeunload', onBeforeUnload));
    }

    @action setOverlayContext(overlayContext) {
        this.context = overlayContext;
        contextComponentCallback(this, 'onLoad', ...arguments);
        contextComponentCallback(this, 'onOverlayReady', ...arguments);
    }

    /**
     * Close / Cancel / Esc. With unsaved changes it asks first: "ยกเลิกการแก้ไข?" · ทิ้งการแก้ไข (rolls the record back,
     * then closes as before) · แก้ไขต่อ (stays).
     */
    @action onPressCancel() {
        if (!this.isDirty || !this.modalsManager?.confirm) {
            return contextComponentCallback(this, 'onPressCancel', this.resource);
        }
        return this.modalsManager.confirm({
            title: this.intl.t('common.discard-changes-title'),
            body: this.intl.t('common.discard-changes-prompt'),
            acceptButtonText: this.intl.t('common.discard-changes'),
            acceptButtonScheme: 'danger',
            acceptButtonIcon: 'trash',
            declineButtonText: this.intl.t('common.keep-editing'),
            modalClass: 'sc-discard-changes-modal',
            confirm: () => {
                const resource = this.resource;
                try {
                    if (resource && !resource.isNew && typeof resource.rollbackAttributes === 'function') resource.rollbackAttributes();
                } catch {
                    // a rollback failure must not trap the user in the panel
                }
                this._touched = false;
                this._baseline = null;
                return contextComponentCallback(this, 'onPressCancel', resource);
            },
        });
    }

    /** A new record starts in its first field. */
    #focusFirst() {
        const body = this.bodyNode;
        if (body && !body.contains(document.activeElement)) firstField(body)?.focus({ preventScroll: true });
    }

    @action setBody(element) {
        this.bodyNode = element;
        if (this.args.saveTask && this.resource?.isNew) later(this, this.#focusFirst, 60);
    }

    @action onOpen() {
        return contextComponentCallback(this, 'onOpen', { resource: this.resource, panel: this.context });
    }

    @action onToggle() {
        return contextComponentCallback(this, 'onToggle', { resource: this.resource, panel: this.context });
    }

    @action onClose() {
        return contextComponentCallback(this, 'onClose', { resource: this.resource, panel: this.context });
    }
}
