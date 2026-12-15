import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { htmlSafe } from '@ember/template';

/**
 * Pagination — the pager row of a table.
 *
 *   <Pagination @meta={{@model.meta}} @currentPage={{this.page}} @onPageChange={{fn (mut this.page)}} />
 *
 * `@meta` is the API's paging meta (total, last_page, current_page). `@count` is the number of rows on screen, the
 * total of a list that has no meta because it holds every row already.
 */
export default class PaginationComponent extends Component {
    @service intl;

    /** The page chosen here, for a caller that does not pass `@currentPage` back. */
    @tracked chosenPage = null;

    get total() {
        return Number(this.args.meta?.total ?? this.args.count ?? 0) || 0;
    }

    /** "ทั้งหมด 1,284 รายการ", the number in mono. */
    get totalText() {
        const total = `<span class="pager-number">${new Intl.NumberFormat('en-US').format(this.total)}</span>`;
        return htmlSafe(String(this.intl.t('ember-ui.components.pagination.total', { total })));
    }

    get totalPages() {
        return Math.max(1, Number(this.args.meta?.last_page) || 1);
    }

    /** `@currentPage` first: it moves with the click, the meta only when the new page has loaded. */
    get page() {
        return Number(this.args.currentPage ?? this.chosenPage ?? this.args.meta?.current_page) || 1;
    }

    get hasPrevious() {
        return this.page > 1;
    }

    get hasNext() {
        return this.page < this.totalPages;
    }

    @action previous() {
        this.goToPage(this.page - 1);
    }

    @action next() {
        this.goToPage(this.page + 1);
    }

    @action goToPage(page) {
        if (page === this.page || page < 1 || page > this.totalPages) return;
        this.chosenPage = page;
        if (typeof this.args.onPageChange === 'function') this.args.onPageChange(page);
    }
}
