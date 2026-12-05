import Component from '@glimmer/component';
import { inject as service } from '@ember/service';

export default class LayoutResourcePanelFooterComponent extends Component {
    @service crud;

    /** The model's display label ("Fleet", "อะไหล่"), as the delete confirm uses it. */
    get modelName() {
        if (this.args.modelName) return this.args.modelName;
        const model = this.args.resource;
        const name = model?.constructor?.modelName ?? model?._internalModel?.modelName;
        if (!name) return '';
        return this.crud?.modelLabel ? this.crud.modelLabel(name) : name;
    }
}
