import { landing, nextStart, type Clip } from './footage';
import {
  buildTable,
  inSeam,
  itemAt,
  placeOf,
  readPlaylist,
  timeAt,
} from './table';

const T = Date.parse('2026-12-29T10:00:00Z');
const at = (s: number) => new Date(T + s * 1000).toISOString();
const piece = (id: string, s: number, name = 's0') =>
  `#EXT-X-PROGRAM-DATE-TIME:${at(s)}\n#EXTINF:2,\n/hls/id/${id}/f/${name}.m4s`;

/** Two clips of 4 s, 60 s apart. */
const table = buildTable(
  readPlaylist(
    ['#EXTM3U', piece('a', 0), piece('a', 2), '#EXT-X-DISCONTINUITY']
      .concat(piece('b', 64), piece('b', 66))
      .join('\n'),
  ),
);

test('time without footage is not in the stream', () => {
  expect(table.items.map(i => [i.id, i.from, i.to])).toEqual([
    ['a', 0, 4],
    ['b', 4, 8],
  ]);
  expect(timeAt(table, 3)).toBe(T + 3000);
  expect(timeAt(table, 5)).toBe(T + 65_000);
  expect(itemAt(table, 5)?.id).toBe('b');
});

test('a time without footage leads to the next clip', () => {
  expect(placeOf(table, T + 65_000)).toMatchObject({ media: 5, inside: true });
  expect(placeOf(table, T + 30_000)).toMatchObject({
    media: 4,
    start: T + 64_000,
    inside: false,
  });
  expect(placeOf(table, T + 70_000)).toBeNull();
  expect(inSeam(table, T + 30_000)).toBe(false);
});

test('key frames only: two seconds of the stream are more of the day', () => {
  const fast = buildTable(readPlaylist(piece('a', 0, 'k8s0')));
  expect(timeAt(fast, 1)).toBe(T + 8000);
});

test('landing passes over clips that cannot play', () => {
  const clip = (id: string, start: number, end: number) =>
    ({ id, fp: 'f', type: 'normal', start, end } as Clip);
  const clips = [clip('a', 0, 100), clip('b', 5000, 9000)];
  const none = new Set<string>();
  expect(landing(clips, 50, none)).toMatchObject({ at: 50, broken: null });
  expect(landing(clips, 200, none)).toMatchObject({ at: 5000, broken: null });
  expect(landing(clips, 9000, none)).toBeNull();
  const broken = new Set(['a|f']);
  expect(landing(clips, 50, broken)).toMatchObject({
    at: 5000,
    broken: clips[0],
  });
  expect(nextStart(clips, 100, none)).toBe(5000);
});
