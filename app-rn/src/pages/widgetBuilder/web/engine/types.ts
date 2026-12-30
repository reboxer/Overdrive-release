// Browser: a widget file and what is said about it.
export interface Layer {
  type: string;
  name?: string;
  [prop: string]: unknown;
}
export interface WidgetDoc {
  format?: number;
  name?: string;
  about?: string;
  size?: string;
  layers: Layer[];
}
export type Look = 'night' | 'day';
export interface Units {
  distance: 'km' | 'mi';
  tyre: 'bar' | 'psi' | 'kpa';
}
export type Readings = Record<string, unknown>;
/** Finds what a name in a formula stands for. */
export type Lookup = (name: string) => unknown;
/** How shown text is written; never stored. */
export interface Shown {
  mark?: string;
  unitLabel?: (unit: string) => string;
}

/** For tables looked up with words from a file: "constructor" finds nothing. */
export const table = <T>(entries: Record<string, T>): Record<string, T> =>
  Object.assign(Object.create(null), entries);
