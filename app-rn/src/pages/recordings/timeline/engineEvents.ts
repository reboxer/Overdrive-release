// What the video engine tells, and what follows from it on the page.
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import type { EngineError, EngineEvent } from './engine/engineTypes';
import { camText } from './moments';
import type { Session } from './session';
import { SEC } from './zone';

const ERROR_EVERY = 4 * SEC;
/** Skipping quiet driving, it plays this fast where nothing happens. */
const FAST = 8;

export class EngineEvents {
  /** The clip on screen. */
  clip: string | null = null;
  private pace = { t: 0, at: 0, speed: 1 };
  private errorAt = 0;

  constructor(private s: Session) {}

  on = (e: EngineEvent) => {
    switch (e.type) {
      case 'position':
        if (this.s.view.scrubbing) return;
        this.s.t = e.t;
        this.s.strip?.setPlayback(
          e.t,
          e.playing,
          this.speedNow(e.t, e.playing),
        );
        this.s.playback.onPosition(e.t, e.playing);
        return this.s.shown.showSoon();
      case 'state':
        return this.s.playback.onState(e.state);
      case 'clip':
        this.clip = e.id;
        return this.s.shown.show();
      case 'sources':
        return this.s.source.heard(e);
      case 'gap':
        return this.s.playback.onGap(e.from, e.to);
      case 'held':
        return this.s.playback.hold(e.at, e.next);
      case 'skipped':
        return this.s.playback.skip(e.at, e.next);
      case 'dropped':
        return this.s.playback.onDropped();
      case 'missing':
        return showToast(
          tr('tlview.camNotInClip', { camera: camText(e.cam) }),
          'info',
        );
      case 'error':
        return this.failed(e.code, e.id);
    }
  };

  /** Skipping quiet driving, the player picks its speed itself: the strip follows what it reports. */
  private speedNow(t: number, playing: boolean): number {
    if (!this.s.view.skipQuiet) return this.s.view.speed;
    const at = Date.now();
    const { pace } = this;
    const [moved, passed] = [t - pace.t, at - pace.at];
    if (playing && passed >= 20 && passed <= 500 && moved >= 0)
      pace.speed = moved > passed * 3 ? FAST : 1;
    pace.t = t;
    pace.at = at;
    return pace.speed;
  }

  private failed(code: EngineError, id: string | null) {
    this.s.playback.onError(id);
    const clip = this.s.data.segments.find(s => String(s.id) === id);
    // The strip still draws a clip that is gone.
    if (code === 'gone' && clip) {
      this.s.reader.again(clip.start);
      if (clip.end) this.s.reader.again(clip.end);
    }
    // The next read finds out the same way and asks to sign in.
    if (code === 'auth') return this.s.reader.again(this.s.t);
    if (code === 'unsupported' || Date.now() - this.errorAt < ERROR_EVERY)
      return;
    this.errorAt = Date.now();
    showToast(
      tr(
        code === 'gone'
          ? 'tlview.clipGone'
          : code === 'network'
          ? 'tlview.offline'
          : 'tlview.clipError',
      ),
      'error',
    );
  }
}
