// Lists of [start, end]: joined, and taken from each other.
export type Interval = [start: number, end: number];

/** In order, with those at most `slack` apart joined. */
export function merge(list: Interval[], slack: number): Interval[] {
  const out: Interval[] = [];
  const sorted = list.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s <= last[1] + slack) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

/** What of a is not in b; both in order, neither overlapping itself. */
export function subtract(a: Interval[], b: Interval[]): Interval[] {
  const out: Interval[] = [];
  let j = 0;
  for (const [start, end] of a) {
    let s = start;
    while (j < b.length && b[j][1] <= s) j++;
    for (let k = j; k < b.length && b[k][0] < end && s < end; k++) {
      if (b[k][0] > s) out.push([s, b[k][0]]);
      s = Math.max(s, b[k][1]);
    }
    if (s < end) out.push([s, end]);
  }
  return out;
}

export const flat = (list: Interval[]): Float64Array =>
  Float64Array.from(list.flat());
