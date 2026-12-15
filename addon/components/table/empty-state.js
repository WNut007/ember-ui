import Component from '@glimmer/component';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';

/**
 * Table::EmptyState — the one row a list shows when it has nothing to list.
 *
 * `@context` comes from the table: { searchQuery, isFiltered, onClearSearch, resourceLabel }. `@icon` is the entity's
 * icon; `@title` is the text of a list that has no resource label.
 */
export default class TableEmptyStateComponent extends Component {
    @service intl;

    get query() {
        const query = this.args.context?.searchQuery;
        return typeof query === 'string' ? query.trim() : '';
    }

    get isFiltered() {
        return Boolean(this.query || this.args.context?.isFiltered);
    }

    get resourceLabel() {
        return this.args.context?.resourceLabel || null;
    }

    get icon() {
        return this.isFiltered ? 'magnifying-glass' : (this.args.icon ?? 'inbox');
    }

    /** "ไม่พบคนขับที่ตรงกับ “สมชาย”" · "ไม่พบคนขับที่ตรงกับตัวกรอง" · "ยังไม่มีคนขับ" */
    get text() {
        const prefix = 'ember-ui.components.table.empty-state';
        const resource = this.resourceLabel ?? this.intl.t(`${prefix}.records`);
        if (this.query) return this.intl.t(`${prefix}.no-match`, { resource, query: this.query });
        if (this.isFiltered) return this.intl.t(`${prefix}.no-filter-match`, { resource });
        if (!this.resourceLabel && this.args.title) return this.args.title;
        return this.intl.t(`${prefix}.none-yet`, { resource });
    }

    get canClear() {
        return typeof this.args.context?.onClearSearch === 'function';
    }

    @action clear() {
        this.args.context.onClearSearch();
    }
}
