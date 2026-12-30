// Browser: what the Widget Builder holds: the open widget, how it is being looked at, and the readings it draws.
import { create } from 'zustand';
import type { Signal } from './customWidgets';
import type { Layer, Look, Readings, Units, WidgetDoc } from './engine/types';
import { Widget } from './engine/widget';
import type { Situation } from './simulation';

export type Section = 'design' | 'mine' | 'community';
/** What shows under the preview on narrow screens. */
export type Panel = 'layers' | 'edit' | 'data';
export type EditTab = 'props' | 'file' | 'checks';

interface State {
  /** The readings are known and a widget is open. */
  ready: boolean;
  failed: boolean;
  signals: Signal[];
  section: Section;
  panel: Panel;
  editTab: EditTab;
  /** Plain choices instead of formulas. */
  simple: boolean;
  look: Look;
  zoom: number;
  narrow: boolean;

  doc: WidgetDoc;
  /** One per layer, kept while layers move. */
  keys: number[];
  /** Layers hidden in the editor only. */
  hidden: number[];
  /** The selected layer; -1 the widget itself. */
  selected: number;
  /** Its id on the car, once saved there. */
  docId: string | null;
  /** The id a save that got no answer used. */
  pendingId: string | null;
  template: string | null;
  /** The file as opened, and as the car holds it. */
  baseJson: string;
  savedJson: string | null;
  saving: boolean;

  /** `doc` as the engine draws it, with the latest readings. */
  widget: Widget;
  /** Goes up each time the widget has new readings or a new shape. */
  beat: number;
  /** Frames drawn in the last second. */
  rate: number;

  carUnits: Units;
  units: Units;
  /** Drawing the car's own readings; `values` are those. */
  live: boolean;
  /** The car can share its readings. */
  canLive: boolean;
  values: Readings;
  /** Reads of the car that failed in a row. */
  fails: number;
  /** The made-up readings; `manual` once one was changed by hand. */
  situation: Situation | 'manual';
  data: Readings;
  /** Readings acted out as missing. */
  missing: string[];
  stale: boolean;
  reduceMotion: boolean;
  channels: { channel: string; value: string | number | null }[];
}

const BLANK: WidgetDoc = { format: 1, size: 'small', layers: [] };

export const useBuilder = create<State>()(() => ({
  ready: false,
  failed: false,
  signals: [],
  section: 'design',
  panel: 'layers',
  editTab: 'props',
  simple: true,
  look: 'night',
  zoom: 1,
  narrow: false,
  doc: BLANK,
  keys: [],
  hidden: [],
  selected: -1,
  docId: null,
  pendingId: null,
  template: null,
  baseJson: '',
  savedJson: null,
  saving: false,
  widget: new Widget(BLANK),
  beat: 0,
  rate: 0,
  carUnits: { distance: 'km', tyre: 'psi' },
  units: { distance: 'km', tyre: 'psi' },
  live: false,
  canLive: false,
  values: {},
  fails: 0,
  situation: 'parked',
  data: {},
  missing: [],
  stale: false,
  reduceMotion: false,
  channels: [],
}));
export type BuilderState = State;

/** The widget as drawn now; re-renders with every new reading. */
export function useWidget(): Widget {
  useBuilder(s => s.beat);
  return useBuilder(s => s.widget);
}

export const useLayer = (): Layer | undefined =>
  useBuilder(s => s.doc.layers[s.selected]);
