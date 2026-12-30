// The timeline's playback rules: the button, the card over time without footage, and waiting for a clip to be saved.
import { tr } from '@i18n/useT';
import { playable, unread } from './clips';
import type { EngineState } from './engine/engineTypes';
import { gapText, SEAM, stretchAt, type Model } from './gapText';
import type { Session } from './session';
import { SEC, spanText } from './zone';

const BUFFERING_AFTER = 300;
const FLASH = 2500;
/** The card goes this long before the footage it promised. */
const NEXT_SLACK = 1500;
/** A gap told this far from the playhead is about a place it has left. */
const FAR = 10 * SEC;

interface Card {
  at: number;
  next: number | null;
  /** On a clip that is still being recorded. */
  live: boolean;
  /** The unread clip its words are about: once read, the playhead goes there. */
  clip: string | null;
}

export class Playback {
  state: EngineState = 'idle';
  private card: Card | null = null;
  /** It plays, or is about to. */
  private going = false;
  /** It waits for a clip to be saved. */
  private waiting = false;
  /** Playing, not a move, ran into the end or an error. */
  private ranOut = false;
  /** The clip that just failed is not footage still to come. */
  private failed: string | null = null;
  private slow?: ReturnType<typeof setTimeout>;
  private flash?: ReturnType<typeof setTimeout>;

  constructor(private s: Session) {}

  close() {
    clearTimeout(this.slow);
    clearTimeout(this.flash);
  }

  get isPlaying() {
    return this.going || this.waiting;
  }

  private showButton(change: { going?: boolean; waiting?: boolean }) {
    Object.assign(this, change);
    this.s.set({ playing: this.isPlaying });
  }

  // ---- what the player says

  onState(state: EngineState) {
    const before = this.state;
    this.state = state;
    const running = state === 'playing';
    const { scrubbing } = this.s.view;
    if (!scrubbing) {
      this.s.set({ running });
      this.showButton({
        going: running || (state === 'buffering' && this.going),
      });
    }
    if (state !== before)
      this.ranOut =
        (state === 'ended' || state === 'error') &&
        (before === 'playing' || before === 'buffering');
    this.waitAtTail();
    clearTimeout(this.slow);
    if (state === 'buffering')
      this.slow = setTimeout(
        () => this.s.set({ buffering: true }),
        BUFFERING_AFTER,
      );
    else this.s.set({ buffering: false });
    // Its cause is gone.
    if (running && (this.card || this.waiting)) this.hide();
  }

  onPosition(t: number, playing: boolean) {
    const { next } = this.s.view;
    if (next && t >= next.at - NEXT_SLACK) this.hide();
    // A press on Play that led nowhere.
    if (!playing && this.going && this.state === 'paused')
      this.showButton({ going: false });
  }

  onError(id: string | null) {
    this.failed = id;
    if (!this.waiting) this.waitAtTail();
  }

  /** The player gave up waiting. */
  onDropped() {
    this.showButton({ waiting: false });
  }

  onGap(from: number, to: number) {
    const { t, view } = this.s;
    if (Math.abs(t - from) > FAR && Math.abs(t - to) > FAR) return;
    // Opened again at such a place, without playing: it stays there.
    if (view.continueNext && !this.isPlaying) return this.hold(from, to);
    if (view.continueNext) {
      this.s.strip?.glideTo(to);
      this.hide();
    } else this.s.set({ next: this.nextAt(from, to) });
  }

  // ---- the card

  private nextAt = (from: number, at: number) => ({
    at,
    text: tr('tlview.nextEventIn', { duration: spanText(at - from) }),
  });

  private words(m: Model, at: number, known: string | null) {
    // A finger's width on the strip.
    const { span } = this.s.view;
    const slop = Math.max(2 * SEC, (span / Math.max(1, this.s.width)) * 12);
    return gapText(this.s.data.segments, m, at, slop, known);
  }

  /** Holds the playhead where nothing was recorded, and says why. */
  hold(at: number, next: number | null) {
    const m = this.s.feed.model();
    const known = this.s.knows(at);
    const { text, clip } = this.words(m, at, null);
    this.card = { at, next, live: stretchAt(m.live, at) >= 0, clip };
    this.showButton({ going: false });
    this.s.set({
      // The day may still be on its way.
      gap: known ? text : null,
      stale: true,
      next: known && next !== null && next > at ? this.nextAt(at, next) : null,
    });
  }

  /** A move while playing skipped time without footage: says why, for a moment. */
  skip(at: number, next: number) {
    this.hide();
    const { text } = this.words(this.s.feed.model(), at, null);
    this.s.set({ gap: text });
    this.flash = setTimeout(() => {
      if (!this.card) this.s.set({ gap: null });
    }, FLASH);
    this.s.strip?.glideTo(next);
  }

  hide() {
    clearTimeout(this.flash);
    this.card = null;
    this.showButton({ waiting: false });
    this.s.set({ gap: null, next: null, stale: false });
  }

  /** New data may bring footage where there was none, or another reason. */
  refresh() {
    const { card, s } = this;
    if (!card) return;
    const { segments } = s.data;
    const { at } = card;
    const land = (t: number) => {
      const { waiting } = this;
      this.hide();
      s.t = t;
      if (waiting) s.engine?.playFrom(t);
      else s.engine?.seek(t);
      s.place();
    };
    const named = segments.find(x => String(x.id) === card.clip);
    const skipped = this.waiting && named && String(named.id) === this.failed;
    if (named && playable(named) && !skipped)
      if (at < named.start || at >= named.end) return land(named.start);
    const here = segments.filter(
      x => playable(x) && at >= x.start && at < x.end,
    );
    // While it waits past a clip that failed, that one is no footage.
    const failed = this.waiting && here.some(x => String(x.id) === this.failed);
    if (here.length && !failed) return land(at);
    const m = s.feed.model();
    const { text, clip } = this.words(m, at, card.clip);
    card.clip = clip;
    card.live = stretchAt(m.live, at) >= 0;
    s.set({ gap: s.knows(at) ? text : null });
    // The recording stopped, and nothing it saved is still to come.
    if (
      this.waiting &&
      !m.live.length &&
      !segments.some(
        x =>
          x.available !== false &&
          (x.start >= at - SEAM || (x.indexing && unread(x))),
      )
    ) {
      this.showButton({ waiting: false });
      s.engine?.pause();
    }
  }

  // ---- waiting for the clip being recorded

  /** Where to wait when playing ran out at t; null: nothing is being recorded, or there is more footage. */
  private tailAt(t: number): number | null {
    const m = this.s.feed.model();
    if (!m.live.length) return null;
    const more = this.s.data.segments.some(
      x => playable(x) && String(x.id) !== this.failed && x.end > t + SEAM,
    );
    if (more) return null;
    const since = m.live[0];
    if (since >= t && since - t <= SEAM) return since;
    // One that starts later only follows with "continue to next event".
    return this.s.view.continueNext ? t : null;
  }

  private waitAtTail() {
    if (!this.ranOut || this.s.view.scrubbing || this.card) return;
    const at = this.tailAt(this.s.t);
    if (at === null) return;
    this.hold(at, null);
    this.showButton({ waiting: true });
  }

  // ---- what the viewer does

  toggle() {
    const { engine, t } = this.s;
    if (this.waiting) {
      // Nothing starts by itself; the card stays as a note.
      this.showButton({ waiting: false });
      return engine?.pause();
    }
    if (this.going) {
      this.showButton({ going: false });
      return engine?.pause();
    }
    if (this.card?.live) {
      this.showButton({ waiting: true });
      return engine?.follow(this.card.at, true);
    }
    if (this.state === 'ended') {
      const at = this.tailAt(t);
      if (at !== null) {
        this.hold(at, null);
        this.showButton({ waiting: true });
        return engine?.follow(t, false);
      }
    }
    this.hide();
    this.play();
  }

  play() {
    // The player's answer can take a moment.
    if (this.state !== 'ended' && this.state !== 'error')
      this.showButton({ going: true });
    this.s.engine?.play();
  }

  stop() {
    this.showButton({ going: false, waiting: false });
    this.s.engine?.pause();
  }

  beginScrub() {
    const { waiting } = this;
    this.hide();
    // Waiting showed Pause: it plays afterwards, as after a drag while playing.
    if (waiting) this.showButton({ going: true });
    this.s.engine?.beginScrub(waiting);
  }
}
