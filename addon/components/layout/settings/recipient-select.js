import Component from '@glimmer/component';
import { action } from '@ember/object';

/**
 * cc-review-1 §9: who receives something (notification recipients). @options / @selected are the server's notifiable
 * objects ({ label: "Driver: Somchai", value, definition, … }); @onChange receives the new list of those objects.
 * @labelFor(option) / @hintFor(option) may give the shown name / type hint (e.g. Thai names for dynamic recipients);
 * by default the "Type: " prefix is dropped from the label and the type becomes the hint.
 */
export default class LayoutSettingsRecipientSelectComponent extends Component {
    split(option) {
        const raw = String(option?.label ?? option?.name ?? option?.value ?? '');
        const at = raw.indexOf(': ');
        return at > 0 ? { type: raw.slice(0, at), name: raw.slice(at + 2) } : { type: '', name: raw };
    }

    initials(name) {
        const words = String(name).trim().split(/\s+/).filter(Boolean);
        if (!words.length) return '?';
        const first = Array.from(words[0])[0] ?? '';
        const second = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : (Array.from(words[0])[1] ?? '');
        return `${first}${second}`.toUpperCase();
    }

    view(option) {
        const { type, name } = this.split(option);
        const label = this.args.labelFor?.(option) ?? name;
        const hint = this.args.hintFor?.(option) ?? type;
        return { value: option?.value ?? option?.key, label, hint, initials: this.initials(label), search: `${label} ${hint}`, option };
    }

    get chosen() {
        return (this.args.selected ?? []).filter(Boolean).map((option) => this.view(option));
    }

    get available() {
        const taken = new Set(this.chosen.map((item) => String(item.value)));
        return (this.args.options ?? []).map((option) => this.view(option)).filter((item) => !taken.has(String(item.value)));
    }

    @action add(item) {
        if (!item) return;
        this.args.onChange?.([...(this.args.selected ?? []).filter(Boolean), item.option]);
    }

    @action remove(item) {
        this.args.onChange?.((this.args.selected ?? []).filter((option) => option && String(option.value ?? option.key) !== String(item.value)));
    }
}
