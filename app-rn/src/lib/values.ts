// Shared: small checks and changes to values.
export const clamp = (v: number, low: number, high: number) => {
  // Animations call it from the UI thread.
  'worklet';
  return Math.min(high, Math.max(low, v));
};

export const finite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/** At least two digits: "07". */
export const two = (n: number) => String(n).padStart(2, '0');

export const clone = <V>(v: V): V =>
  v === undefined ? v : JSON.parse(JSON.stringify(v));

export const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Without the rows whose key was there before. */
export function uniqueBy<T>(list: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return list.filter(x => !seen.has(key(x)) && seen.add(key(x)));
}
