// Looks at the headers of the clips to come: one that can't play here, or that has sound where the others have none,
// needs something done before the video gets there.
import { mediaUrl } from '@platform/media';
import { canPlay, readHeader, type Tracks } from './codecs';
import { clipOf, type Item, type Table } from './table';

/** Seconds ahead, and how many at once. */
const AHEAD = 60;
const AT_ONCE = 2;

export class Headers {
  /** The clips that can't play; true: this browser can't read that kind of video. */
  readonly broken = new Map<string, boolean>();
  private tracks = new Map<string, Tracks>();
  private asked = new Set<string>();
  private waiting: Item[] = [];
  private reading = 0;
  /** What this stream is made of. */
  private own: Tracks = '';

  constructor(private onBroken: (key: string, codec: boolean) => void) {}

  newStream() {
    this.own = '';
    this.waiting = [];
  }

  heard(key: string, tracks: Tracks) {
    if (!tracks) return;
    this.tracks.set(key, tracks);
    this.own ||= tracks;
  }

  /** hls.js can't go from clips with sound to clips without in one stream. */
  differs(key: string) {
    const tracks = this.tracks.get(key);
    return !!tracks && !!this.own && tracks !== this.own;
  }

  /** Nothing from this piece on may be read. */
  stops(url: string) {
    const key = clipOf(url)?.key;
    return !!key && (this.broken.has(key) || this.differs(key));
  }

  lookAhead({ items }: Table, from: Item) {
    for (const item of items.slice(from.index)) {
      if (item.from - from.from > AHEAD) break;
      if (!item.init || this.asked.has(item.key)) continue;
      if (this.tracks.has(item.key) || this.broken.has(item.key)) continue;
      this.asked.add(item.key);
      this.waiting.push(item);
    }
    while (this.reading < AT_ONCE && this.waiting.length)
      this.read(this.waiting.shift()!);
  }

  private async read({ init, key }: Item) {
    this.reading++;
    try {
      const r = await fetch(await mediaUrl(init!));
      if (r.ok) {
        const { tracks, codec } = readHeader(await r.arrayBuffer());
        if (codec && !canPlay(codec)) this.onBroken(key, true);
        else if (tracks) this.tracks.set(key, tracks);
      }
    } catch {
      this.asked.delete(key);
    }
    this.reading--;
    const next = this.waiting.shift();
    if (next) this.read(next);
  }
}
