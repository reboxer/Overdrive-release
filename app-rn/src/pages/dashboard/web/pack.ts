// Browser: where the Dashboard's cards go: in columns, each in the first room that is free.
export interface Cell<Id extends string = string> {
  id: Id;
  /** Columns. */
  span: number;
  /** Rows; 1, unless given. */
  rows?: number;
  /** Its own place, from 0; the others go around it. */
  at?: { col: number; row: number };
  /** At least this tall. */
  min?: number;
}

export interface Spot {
  col: number;
  row: number;
  span: number;
  rows: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function pack<Id extends string>(
  cells: Cell<Id>[],
  cols: number,
): Map<Id, Spot> {
  const taken = new Set<string>();
  const out = new Map<Id, Spot>();
  const spots = (s: Spot) =>
    Array.from(
      { length: s.span * s.rows },
      (_, i) => `${s.col + (i % s.span)},${s.row + Math.floor(i / s.span)}`,
    );
  const put = (id: Id, s: Spot) => {
    spots(s).forEach(at => taken.add(at));
    out.set(id, s);
  };
  for (const { id, at, span, rows = 1 } of cells)
    if (at) put(id, { ...at, span, rows });
  for (const { id, at, span, rows = 1 } of cells) {
    if (at) continue;
    let place = 0;
    for (; ; place++) {
      const s = {
        col: place % cols,
        row: Math.floor(place / cols),
        span: Math.min(span, cols),
        rows,
      };
      if (s.col + s.span > cols || spots(s).some(x => taken.has(x))) continue;
      put(id, s);
      break;
    }
  }
  return out;
}

/** The boxes of those spots: a row is as tall as its tallest card. `tall` holds how tall each wants to be. */
export function boxes<Id extends string>(
  spots: Map<Id, Spot>,
  tall: (id: Id) => number,
  width: number,
  cols: number,
  gap: number,
): { boxes: Map<Id, Box>; height: number } {
  const rows: number[] = [];
  const list = [...spots].sort((a, b) => a[1].rows - b[1].rows);
  for (const [id, s] of list) {
    const mine = Array.from({ length: s.rows }, (_, i) => s.row + i);
    const have = mine.reduce((sum, r) => sum + (rows[r] ?? 0), 0);
    // What a card over several rows still needs is shared by them.
    const more = (tall(id) - gap * (s.rows - 1) - have) / s.rows;
    mine.forEach(r => (rows[r] = (rows[r] ?? 0) + Math.max(0, more)));
  }
  const used = Array.from(rows, h => h ?? 0);
  const top = (row: number) =>
    used.slice(0, row).reduce((sum, h) => sum + (h && h + gap), 0);
  const col = (width - gap * (cols - 1)) / cols;
  const out = new Map<Id, Box>();
  for (const [id, s] of spots)
    out.set(id, {
      x: s.col * (col + gap),
      y: top(s.row),
      width: s.span * (col + gap) - gap,
      height: top(s.row + s.rows) - top(s.row) - gap,
    });
  return { boxes: out, height: Math.max(0, top(used.length) - gap) };
}
