import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';

/** Inputs that filter or search, not edit: typing in them is not an unsaved change. */
const NOT_AN_EDIT = 'input[type="search"], .ember-power-select-search-input, [data-no-unsaved-guard]';

/**
 * Modal::Default. Form modals get the same unsaved-changes guard as side panels (9b round-A leftover): after the user
 * typed or changed a field, Cancel / ✕ / Esc / backdrop first ask "ยกเลิกการแก้ไข?" in the shared confirm (round 2
 * M.65) — ทิ้งการแก้ไข (rolls back the records in the options that changed, then closes) or แก้ไขต่อ (stays).
 * Only modals with the default footer and an accept button are guarded; `options.noUnsavedGuard` opts out.
 */
export default class ModalDefaultComponent extends Component {
    @service modalsManager;
    @service intl;
    @tracked touched = false;
    @tracked confirmingDiscard = false;

    get modalZIndex() {
        return this.args.options?._zIndex ?? this.args.zIndex ?? 1060;
    }

    get guardEnabled() {
        const options = this.args.options ?? {};
        return !options.noUnsavedGuard && !options.footerComponent && !options.hideFooterActions && !options.hideAcceptButton;
    }

    get isUnsaved() {
        return this.guardEnabled && this.touched;
    }

    @action markTouched(event) {
        if (event?.target?.closest?.(NOT_AN_EDIT)) return;
        this.touched = true;
    }

    /** Modal @beforeClose: false keeps it open and shows the footer confirm. */
    @action beforeClose() {
        // the shared confirm while its action runs: Esc / X / backdrop wait for it (M.65)
        if (this.args.options?.isLoading && this.args.options?.holdWhileLoading) return false;
        if (!this.isUnsaved || this.args.options?.isLoading) return true;
        if (this.confirmingDiscard) return false;
        this.confirmingDiscard = true;
        this.modalsManager.confirm({
            title: this.intl.t('common.discard-changes-title'),
            body: this.intl.t('common.discard-changes-prompt'),
            acceptButtonText: this.intl.t('common.discard-changes'),
            acceptButtonScheme: 'danger',
            acceptButtonIcon: 'trash',
            declineButtonText: this.intl.t('common.keep-editing'),
            confirm: () => this.discard(this.args.decline),
            decline: () => this.keepEditing(),
        });
        return false;
    }

    @action keepEditing() {
        this.confirmingDiscard = false;
    }

    @action discard(close) {
        Object.values(this.args.options ?? {}).forEach((value) => {
            try {
                if (value && !value.isNew && value.hasDirtyAttributes && typeof value.rollbackAttributes === 'function') value.rollbackAttributes();
            } catch {
                // a rollback failure must not trap the user in the modal
            }
        });
        this.touched = false;
        this.confirmingDiscard = false;
        if (typeof close === 'function') close();
    }
}
