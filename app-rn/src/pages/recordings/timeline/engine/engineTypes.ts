// What plays the timeline: each platform has its own Engine with the same props, commands and events. Times are ms.
import type { StyleProp, ViewStyle } from 'react-native';
import type { Mark, Segment, TimelineData } from '@api/endpoints/timeline';
import type { Cam } from '../moments';

export interface EngineData {
  segments: Segment[];
  marks: Mark[];
  road: TimelineData['road'];
  /** A clip is being recorded: an end waits for it. */
  live: boolean;
  /** The stretches whose clips are all known. */
  loaded: [from: number, to: number][];
}

/** Commands run in the order they are given. */
export interface EngineControl {
  setData(data: EngineData): void;
  seek(t: number): void;
  play(): void;
  pause(): void;
  /**
   * The strip is dragged: the picture stays until it ends, as a new one for every move slows the car down.
   * resume: what waited for a clip plays on afterwards.
   */
  beginScrub(resume: boolean): void;
  endScrub(t: number): void;
  /** Plays the clip that is saved over t (inside), or the first one after t, once it is there. */
  follow(t: number, inside: boolean): void;
  /** Plays from t, unless it already does. */
  playFrom(t: number): void;
}

export type EngineState =
  | 'idle'
  | 'buffering'
  | 'playing'
  | 'paused'
  | 'scrubbing'
  | 'ended'
  | 'error';

export type EngineError =
  /** The clip was deleted or replaced. */
  | 'gone'
  | 'media'
  /** This browser can't play it; the picture says so. */
  | 'unsupported'
  | 'network'
  /** The car asks to sign in again. */
  | 'auth';

export type EngineEvent =
  | { type: 'position'; t: number; playing: boolean }
  | { type: 'state'; state: EngineState }
  | { type: 'clip'; id: string | null }
  | {
      type: 'sources';
      /** Both the 360° and the windshield clip are there. */
      several: boolean;
      windshield: boolean;
      /** The dashcam view, which shows both: possible here, and on screen. */
      offered: boolean;
      composed: boolean;
      /** This device can show it at all. */
      supported: boolean;
    }
  /** Playing stopped at time without footage, or crosses it. */
  | { type: 'gap'; from: number; to: number }
  /** A move ended where there is none; next: where it starts again. */
  | { type: 'held'; at: number; next: number | null }
  /** The same while playing: it goes on from next. */
  | { type: 'skipped'; at: number; next: number }
  | { type: 'error'; code: EngineError; id: string | null }
  /** It no longer waits for a clip to be saved. */
  | { type: 'dropped' }
  /** The picture was touched. */
  | { type: 'touch' }
  /** The one camera on screen isn't in this clip. */
  | { type: 'missing'; cam: Cam };

export interface EngineProps {
  ref: React.Ref<EngineControl>;
  onEvent: (e: EngineEvent) => void;
  /** Not behind the list or another page. */
  shown: boolean;
  speed: number;
  skipQuiet: boolean;
  continueNext: boolean;
  /** The kind of clip shown where there are several. */
  prefer: 'oemDashcam' | null;
  /** The dashcam view: chosen now, and allowed in the settings. */
  compose: boolean;
  composable: boolean;
  muted: boolean;
  volume: number;
  /** The cameras' names over the picture. */
  names: boolean;
  /** Without them, a tap on the picture only brings them back. */
  controls: boolean;
  style: StyleProp<ViewStyle>;
}
