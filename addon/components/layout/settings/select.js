import Component from '@glimmer/component';
import { action, get } from '@ember/object';

/**
 * cc-review-1 §9: settings select on the shared PowerSelect. @options are strings or objects; @optionLabel /
 * @optionValue pick the label and the stored value from an object (like <Select>). @onSelect receives the value.
 */
export default class LayoutSettingsSelectComponent extends Component {
    get options() {
        const { optionLabel, optionValue } = this.args;
        return [...(this.args.options ?? [])].map((option) => {
            if (option === null || typeof option !== 'object') return { value: option, label: String(option ?? '') };
            const value = optionValue ? get(option, optionValue) : option;
            const label = (optionLabel ? get(option, optionLabel) : null) ?? option.label ?? option.name ?? String(value ?? '');
            // PowerSelect skips options with disabled: true
            return { value, label: String(label ?? ''), option, disabled: option.disabled === true };
        });
    }

    get selected() {
        const value = this.args.value;
        if (value === undefined || value === null || value === '') return null;
        return this.options.find((option) => option.value === value || String(option.value) === String(value)) ?? null;
    }

    get searchEnabled() {
        return this.args.searchEnabled ?? this.options.length > 8;
    }

    @action choose(option) {
        this.args.onSelect?.(option ? option.value : null, option?.option);
    }
}
