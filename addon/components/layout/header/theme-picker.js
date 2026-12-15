import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';

/**
 * Profile menu theme picker: Light Paper / Slate / Midnight / QMS Green (tokens in styles/layout/themes.css).
 * A host theme service that supports the named themes (`supportsUiThemes`, Ship Code console) gets the name;
 * otherwise the choice falls back to Fleetbase's light / dark modes.
 */
export const UI_THEMES = [
    { id: 'light', label: 'Light Paper' },
    { id: 'slate', label: 'Slate' },
    { id: 'midnight', label: 'Midnight' },
    { id: 'green', label: 'QMS Green' },
];

export default class LayoutHeaderThemePickerComponent extends Component {
    @service theme;

    themes = UI_THEMES;

    get current() {
        if (this.theme.supportsUiThemes) {
            return this.theme.uiTheme;
        }

        return this.theme.currentTheme === 'dark' ? 'midnight' : 'slate';
    }

    @action select(themeId, event) {
        event?.preventDefault?.();
        if (this.theme.supportsUiThemes) {
            this.theme.setTheme(themeId);
        } else {
            this.theme.setTheme(themeId === 'midnight' ? 'dark' : 'light');
        }
    }
}
