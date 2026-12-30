// What goes wrong while reading: asks again, opens the stream anew, or gives up and says why.
import { MIN } from '../../zone';
import type { EngineError } from '../engineTypes';
import type { Player } from './player';
import type { StreamError } from './stream';
import { clipOf } from './table';

const RETRY = [1000, 2000, 4000];
/** Streams opened again within a minute because a clip was gone. */
const REOPENS = 3;

export class Faults {
  /** It gave up. */
  error: EngineError | null = null;
  tries = { network: 0, media: 0 };
  retryTimer?: ReturnType<typeof setTimeout>;
  private reopened: number[] = [];

  constructor(private p: Player) {}

  /** The viewer tries again. */
  forget() {
    this.error = null;
    this.tries = { network: 0, media: 0 };
    this.reopened = [];
  }

  heard({ kind, status, url, restart }: StreamError) {
    // Already told; hls.js still tries.
    if (this.error) return;
    const table = this.p.stream.table;
    const item =
      table?.items.find(i => i.key === clipOf(url)?.key) ?? this.p.stream.item;
    if (kind === 'playlist') {
      if (status === 401 || status === 403) return this.fail('auth', null);
      if (status === 404) return this.p.route.atEnd(this.p.route.span!.to);
      return this.again('network', () =>
        this.p.route.open(this.p.route.target),
      );
    }
    if (kind === 'codec' && !item) return this.fail('unsupported', null);
    if (item && (kind === 'codec' || kind === 'broken')) {
      this.p.broken.found(item.key, kind === 'codec');
      this.p.stream.stopReading();
      return this.beforeBroken();
    }
    // Set off by a clip it was already stopped before.
    if (url && this.p.headers.stops(url)) return this.beforeBroken();
    if (kind === 'network') {
      if (status === 401 || status === 403) return this.fail('auth', null);
      if ([404, 409, 410].includes(status)) {
        const now = Date.now();
        this.reopened = this.reopened.filter(t => now - t < MIN);
        if (this.reopened.push(now) > REOPENS)
          return this.fail('gone', item?.id ?? null);
        return this.p.route.open(this.p.whereNow());
      }
      return this.again('network', () =>
        this.p.stream.safari
          ? this.p.route.open(this.p.whereNow())
          : this.p.stream.read(),
      );
    }
    this.again('media', n => {
      if (restart && n === 0) this.p.stream.read();
      else if (n < RETRY.length - 1) this.p.stream.recover();
      else this.p.route.open(this.p.whereNow());
    });
  }

  /** It read ahead into a clip that can't play: what is before that still does. */
  private beforeBroken() {
    const { item } = this.p.stream;
    if (!item || this.p.headers.broken.has(item.key)) return;
    this.again('media', () => {
      if (this.p.el.video.error) this.p.stream.recover();
      else this.p.stream.read();
    });
  }

  private again(what: 'network' | 'media', act: (attempt: number) => void) {
    const n = this.tries[what]++;
    if (n >= RETRY.length) return this.fail(what, this.p.item?.id ?? null);
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => !this.p.gone && act(n), RETRY[n]);
  }

  private fail(code: EngineError, id: string | null) {
    this.error = code;
    clearTimeout(this.retryTimer);
    this.p.stream.stopReading();
    this.p.wants = false;
    this.p.el.video.pause();
    this.p.freeze.drop();
    this.p.update(true);
    this.p.emit({ type: 'error', code, id });
  }
}
