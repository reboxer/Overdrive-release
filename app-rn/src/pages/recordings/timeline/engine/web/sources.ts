// Which clip is shown where the 360° cameras and the windshield one both recorded, or both at once.
import { SEAM } from '../../gapText';
import type { EngineEvent } from '../engineTypes';
import type { Offer } from './dashcam';
import { clipKey, isWindshield } from './footage';
import type { Player } from './player';

const LOOK_EVERY = 1000;
/** The dashcam view is for slow playback. */
const JOINED_SPEED = 2;

export class Sources {
  private prefer: 'oemDashcam' | null = null;
  /** The kind the open stream was asked for. */
  applied: 'oemDashcam' | null = null;
  private compose = false;
  private composable = false;
  private sent = '';
  private lookedAt = 0;

  constructor(private p: Player) {}

  set(prefer: 'oemDashcam' | null, compose: boolean, composable: boolean) {
    this.prefer = prefer;
    this.compose = compose;
    this.composable = composable;
    this.p.dashcam.moved();
    this.look(true);
  }

  /** What the dashcam view would show at the playhead. */
  private offer(): Offer | null | 'reading' {
    if (!this.composable || this.p.dashcam.failed) return null;
    if (this.p.skim || this.p.pace.now > JOINED_SPEED) return null;
    // In the view, the short seam between two clips doesn't end it.
    const slack = this.p.dashcam.shown ? SEAM : 0;
    const near = this.p.clips.filter(
      s =>
        s.spanSrc === 'writer' &&
        this.p.t >= s.start - slack &&
        this.p.t < s.end + slack &&
        !this.p.headers.broken.has(clipKey(s)),
    );
    const front = near.some(
      s => isWindshield(s) && !this.p.dashcam.broken.has(clipKey(s)),
    );
    const around = near.filter(s => !isWindshield(s));
    const clip =
      around.find(s => String(s.id) === this.p.item?.id) ?? around[0];
    if (!front || !clip) return null;
    const details = this.p.details.of(clip);
    this.p.details.refresh();
    if (!details || this.p.details.strength === null) return 'reading';
    return (
      details.grid && {
        key: clipKey(clip),
        grid: details.grid,
        strength: this.p.details.strength,
      }
    );
  }

  /** What can be shown changes with the playhead and with what is read. */
  look(now: boolean) {
    const at = performance.now();
    if (this.p.gone || (!now && at - this.lookedAt < LOOK_EVERY)) return;
    this.lookedAt = at;
    const offer = this.offer();
    if (offer !== 'reading') this.choose(offer);
    this.p.screen.tellLayout();
    const windshield = !!this.p.clip && isWindshield(this.p.clip);
    const here = this.p.clips.filter(
      s => this.p.t >= s.start && this.p.t < s.end,
    );
    const event: EngineEvent = {
      type: 'sources',
      several: here.some(isWindshield) && !here.every(isWindshield),
      windshield,
      offered: !!offer && offer !== 'reading',
      composed: this.p.dashcam.shown,
      supported: !this.p.dashcam.failed,
    };
    const text = JSON.stringify(event);
    if (text === this.sent) return;
    this.sent = text;
    this.p.emit(event);
  }

  /** The dashcam view needs the 360° clip's stream; else the chosen kind's is open. */
  private choose(offer: Offer | null) {
    if (this.p.scrub) return;
    const joins =
      this.compose &&
      !!offer &&
      !this.p.dashcam.blocked(offer) &&
      !document.hidden;
    const want = joins ? null : this.prefer;
    if (want !== this.applied) {
      this.applied = want;
      if (this.p.route.span && !this.p.faults.error && !this.p.broken.now) {
        if (joins) {
          // From the windshield clip straight to both, without the 360° picture in between.
          this.p.freeze.hold(this.p.el.video, true);
          this.p.freeze.forDashcam = true;
        }
        return this.p.route.open(this.p.hold?.next ?? this.p.t);
      }
    }
    if (!joins && this.p.freeze.forDashcam) {
      this.p.freeze.forDashcam = false;
    }
    this.p.dashcam.update(
      joins && this.p.item?.key === offer!.key ? offer : null,
    );
  }
}
