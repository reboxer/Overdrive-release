// Car: the native timeline (OverDriveTimeline, TimelineSession.kt): its actions, and what it says to show.
import { useSyncExternalStore } from 'react';
import { DeviceEventEmitter, NativeModules } from 'react-native';
import { showToast } from '@platform/toast';

export type FilterKey = 'all' | 'people' | 'vehicles' | 'alerts';

export interface Moment {
  id: string;
  start: number;
  thumb: string;
  time: string;
  kind: string;
  /** Camera · place · length. */
  detail: string;
  severity: string | null;
}

interface SpeedState {
  rate: number;
  skipQuiet: boolean;
  continueNext: boolean;
  dashcam: boolean;
  dashcamOffered: boolean;
}

/** Days are written 2026-12-23. */
interface DayList {
  /** False: the list couldn't be read, so any day may have footage. */
  known: boolean;
  min: string;
  footage: string[];
  alerts: string[];
}

interface TimelineState {
  /** The button shows Pause: it plays, or waits for a clip to be saved. */
  playing: boolean;
  /** The picture is moving. */
  running: boolean;
  buffering: boolean;
  controls: boolean;
  scrubbing: boolean;
  source: string | null;
  chip: { kind: string; text: string } | null;
  gap: string | null;
  gapNext: string | null;
  empty: string | null;
  load: 'LOADING' | 'READY' | 'OFFLINE' | 'ERROR';
  day: string;
  dayText: string;
  days: DayList | null;
  moments: Moment[];
  moment: string | null;
  filter: FilterKey;
  span: number;
  speed: SpeedState;
}

const START: TimelineState = {
  playing: false,
  running: false,
  buffering: false,
  controls: true,
  scrubbing: false,
  source: null,
  chip: null,
  gap: null,
  gapNext: null,
  empty: null,
  load: 'LOADING',
  day: '',
  dayText: '',
  days: null,
  moments: [],
  moment: null,
  filter: 'all',
  span: 0,
  speed: {
    rate: 1,
    skipQuiet: false,
    continueNext: true,
    dashcam: false,
    dashcamOffered: false,
  },
};

interface Native {
  open(at: number, end: number, sound: 'on' | 'off' | ''): void;
  close(): void;
  setShown(on: boolean): void;
  jump(at: number, play: boolean): void;
  pickDay(day: string): void;
  refreshDays(): void;
  togglePlay(): void;
  step(by: 1 | -1): void;
  toNextFootage(): void;
  switchSource(): void;
  setFilter(key: FilterKey): void;
  setSpan(ms: number): void;
  setSpeed(speed: number): void;
  setSkipQuiet(on: boolean): void;
  setContinueNext(on: boolean): void;
  setDashcamDefault(on: boolean): void;
  setMenuOpen(open: boolean): void;
  keepControls(): void;
  retry(): void;
  share(
    title: string,
  ): Promise<'' | 'unavailable' | 'recording' | 'busy' | 'failed'>;
  remembered(): boolean;
  remember(timeline: boolean): void;
}
export const timeline: Native = NativeModules.OverDriveTimeline;

let state = START;
const listeners = new Set<() => void>();
const publish = (next: TimelineState) => {
  state = next;
  listeners.forEach(l => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useTimeline<T>(pick: (s: TimelineState) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state));
}

interface Event {
  state?: Partial<TimelineState>;
  toast?: { text: string; kind: 'info' | 'error' };
  live?: true;
}

/** Listens until the returned function is called; onLive: the strip's Live edge was tapped. */
export function listen(onLive: () => void): () => void {
  publish(START);
  const sub = DeviceEventEmitter.addListener(
    'OverDriveTimeline',
    (e: Event) => {
      if (e.state) publish({ ...state, ...e.state });
      if (e.toast) showToast(e.toast.text, e.toast.kind);
      if (e.live) onLive();
    },
  );
  return () => sub.remove();
}
