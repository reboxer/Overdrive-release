import type { StripModel } from './model';
import type { Emit, Offsets } from './state';

/** What the page tells the strip. */
export interface StripControl {
  /** sameMarks: nothing but the clock and what depends on it is new. */
  setModel(model: StripModel, offsets: Offsets, sameMarks: boolean): void;
  setPlayback(t: number, playing: boolean, speed: number): void;
  glideTo(t: number): void;
  setSpan(span: number, animate: boolean): void;
  setFilter(kinds: number[] | null, alertsOnly: boolean): void;
}

export interface StripProps {
  ref: React.Ref<StripControl>;
  height: number;
  /** What it shows at first, in ms. */
  span: number;
  onEvent: Emit;
}
