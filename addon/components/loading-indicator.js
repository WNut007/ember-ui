import Component from '@glimmer/component';
import { action } from '@ember/object';
import DelayedFlag from '../utils/delayed-flag';

/**
 * LoadingIndicator — the shared "this is taking a while" feedback (review fix 7.5).
 *
 *   <LoadingIndicator @active={{this.load.isRunning}} />                       thin 2px accent bar (under a list header)
 *   <LoadingIndicator @active={{this.load.isRunning}} @kind="pill" />          "กำลังโหลด…" pill, top-centre over a map
 *
 * Shown only when the work runs longer than @delay (300 ms), then kept at least @min (300 ms), so quick actions never
 * flash. Code that must follow the same timing (fading the list underneath) uses utils/delayed-flag directly.
 */
export default class LoadingIndicatorComponent extends Component {
    flag = new DelayedFlag({ delay: this.args.delay ?? 300, min: this.args.min ?? 300 });

    get kind() {
        return this.args.kind === 'pill' ? 'pill' : 'bar';
    }

    @action sync() {
        this.flag.set(this.args.active);
    }

    willDestroy() {
        super.willDestroy(...arguments);
        this.flag.destroy();
    }
}
