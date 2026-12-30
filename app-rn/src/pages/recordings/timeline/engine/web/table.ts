// The video stream as a table: what time it was (ms) at each of its seconds, and which clip that is. The stream has no
// gaps where nothing was recorded, and clips may overlap a little.
import { clamp } from '@lib/values';
import { SEAM } from '../../gapText';

/** A piece of the stream, a second or two long. */
export interface Piece {
  start: number;
  duration: number;
  /** When it was recorded; null: straight after the one before. */
  at: number | null;
  url: string;
  /** Goes up where a clip doesn't continue the one before. */
  part: number;
  /** Where the clip's header is. */
  init: string | null;
}

/** One clip in the stream: media seconds from/to, and the time it was. */
export interface Item {
  index: number;
  id: string;
  key: string;
  init: string | null;
  from: number;
  to: number;
  start: number;
  end: number;
}

interface Row {
  from: number;
  to: number;
  start: number;
  end: number;
  /** The latest end so far. */
  latest: number;
  item: Item;
}

export interface Table {
  rows: Row[];
  items: Item[];
}

export const keyOf = (id: string | number, fp: string | undefined) =>
  `${id}|${fp ?? ''}`;

/** Which clip a piece of the stream belongs to. */
export function clipOf(url: string | undefined) {
  const m = /\/hls\/id\/([^/?#]+)\/([^/?#]+)\//.exec(url ?? '');
  if (!m) return null;
  const [id, fp] = [m[1], m[2]].map(decodeURIComponent);
  return { id, key: keyOf(id, fp) };
}

/** Only the key frames, this many times as fast; 1: every frame. */
const skimOf = (url: string) =>
  Number(/\/k(\d+)s\d+\.m4s(?:[?#]|$)/.exec(url)?.[1] ?? 1);

export function buildTable(pieces: Piece[]): Table {
  const rows: Row[] = [];
  const items: Item[] = [];
  let part = -1;
  for (const p of pieces) {
    const clip = clipOf(p.url) ?? { id: '', key: '' };
    const length = Math.max(0, p.duration);
    const before = rows[rows.length - 1];
    const start = p.at ?? before?.end ?? 0;
    const end = start + length * 1000 * skimOf(p.url);
    let item = items[items.length - 1];
    const goesOn = item?.key === clip.key && part === p.part;
    if (!goesOn) {
      item = {
        ...clip,
        index: items.length,
        init: p.init,
        from: p.start,
        to: 0,
        start,
        end,
      };
      items.push(item);
    }
    // Inside a clip the next piece's time is the exact end.
    else if (start > before.start) {
      before.end = start;
      before.latest = Math.max(rows[rows.length - 2]?.latest ?? 0, start);
    }
    part = p.part;
    item.to = p.start + length;
    item.end = end;
    rows.push({
      from: p.start,
      to: p.start + length,
      start,
      end,
      latest: Math.max(before?.latest ?? 0, end),
      item,
    });
  }
  return { rows, items };
}

/** The first of a sorted list for which `is` holds, or its length. */
function first<T>(list: T[], is: (x: T) => boolean): number {
  let [low, high] = [0, list.length];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (is(list[mid])) high = mid;
    else low = mid + 1;
  }
  return low;
}

const rowAt = (t: Table, media: number): Row | undefined =>
  t.rows[Math.max(0, first(t.rows, r => r.from > media) - 1)];

export const itemAt = (t: Table, media: number): Item | null =>
  rowAt(t, media)?.item ?? null;

export function timeAt(t: Table, media: number): number | null {
  const r = rowAt(t, media);
  if (!r) return null;
  const length = r.to - r.from;
  if (length <= 0) return r.start;
  const part = clamp((media - r.from) / length, 0, 1);
  return r.start + part * (r.end - r.start);
}

/** Where a time is in the stream: the next piece when nothing was recorded then, null past the end. */
export function placeOf(
  t: Table,
  time: number,
): { media: number; item: Item; start: number; inside: boolean } | null {
  const r = t.rows[first(t.rows, x => x.latest > time)];
  if (!r) return null;
  if (time < r.start)
    return { media: r.from, item: r.item, start: r.start, inside: false };
  const length = r.end - r.start;
  const part = length > 0 ? (time - r.start) / length : 0;
  return {
    media: Math.min(r.to, r.from + part * (r.to - r.from)),
    item: r.item,
    start: r.start,
    inside: true,
  };
}

/** Between two clips that carry straight on. */
export function inSeam(t: Table, time: number): boolean {
  const i = first(t.rows, r => r.latest > time);
  const [before, after] = [t.rows[i - 1], t.rows[i]];
  return (
    !!before &&
    !!after &&
    time < after.start &&
    after.start - before.latest <= SEAM
  );
}

/** For Safari's own player, which doesn't tell: reads the stream's playlist. */
export function readPlaylist(text: string): Piece[] {
  const pieces: Piece[] = [];
  let next: Partial<Piece> = {};
  let [start, part] = [0, 0];
  let init: string | null = null;
  for (const line of text.split(/\r?\n/).map(l => l.trim())) {
    const value = line.slice(line.indexOf(':') + 1);
    if (line.startsWith('#EXTINF:')) next.duration = parseFloat(value) || 0;
    else if (line.startsWith('#EXT-X-PROGRAM-DATE-TIME:'))
      // Not every browser reads "+0100" without the colon.
      next.at = Date.parse(value.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    else if (line === '#EXT-X-DISCONTINUITY') part++;
    else if (line.startsWith('#EXT-X-MAP:'))
      init = /URI="([^"]*)"/.exec(line)?.[1] ?? null;
    else if (line && !line.startsWith('#')) {
      const duration = next.duration ?? 0;
      const at = Number.isFinite(next.at) ? next.at! : null;
      pieces.push({ start, duration, at, url: line, part, init });
      start += duration;
      next = {};
    }
  }
  return pieces;
}
