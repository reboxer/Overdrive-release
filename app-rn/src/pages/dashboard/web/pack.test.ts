import { boxes, pack, type Cell } from './pack';

const HERO: Cell = { id: 'hero', span: 2, rows: 2 };
const INSIGHT: Cell = { id: 'insight', span: 1, at: { col: 3, row: 0 } };
const CARDS: Cell[] = [
  { id: 'commands', span: 2 },
  { id: 'charging', span: 1 },
  { id: 'location', span: 2 },
  { id: 'info', span: 2 },
];
const place = (cells: Cell[], cols: number) =>
  Object.fromEntries(
    [...pack(cells, cols)].map(([id, s]) => [id, [s.col, s.row]]),
  );

test('a later card fills the room an earlier one was too wide for', () => {
  expect(place([HERO, INSIGHT, ...CARDS], 4)).toEqual({
    hero: [0, 0],
    insight: [3, 0],
    commands: [2, 1],
    charging: [2, 0],
    location: [0, 2],
    info: [2, 2],
  });
});

test('one column keeps the order, around the card with its own place', () => {
  const insight = { ...INSIGHT, at: { col: 0, row: 3 } };
  expect(place([{ ...HERO, rows: 1 }, insight, ...CARDS], 1)).toEqual({
    hero: [0, 0],
    commands: [0, 1],
    charging: [0, 2],
    insight: [0, 3],
    location: [0, 4],
    info: [0, 5],
  });
});

test('a card over two rows is as tall as both, and stretches them when it needs more', () => {
  const spots = pack([HERO, { id: 'a', span: 2 }, { id: 'b', span: 2 }], 4);
  const at = (hero: number) =>
    boxes(spots, id => ({ hero, a: 100, b: 200 }[id]!), 416, 4, 16);
  expect(at(50).boxes.get('hero')).toEqual({
    x: 0,
    y: 0,
    width: 200,
    height: 316,
  });
  expect(at(416).boxes.get('a')).toEqual({
    x: 216,
    y: 0,
    width: 200,
    height: 150,
  });
  expect(at(416).height).toBe(416);
});
