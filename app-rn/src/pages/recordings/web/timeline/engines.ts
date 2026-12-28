// Browser: the car's own timeline player and strip (web/shared), loaded when the timeline first opens. They draw on a
// canvas and play a video stream; everything around them is this app's.
import { getSession } from '@platform/auth';
import { carScript } from '@platform/carScript';
import { mediaUrl } from '@platform/media';
import type { Mark, Segment, TimelineData } from '@api/endpoints/timeline';

type On<E> = <K extends keyof E>(event: K, fn: (x: E[K]) => void) => unknown;

export interface GapEvent {
  from?: number;
  to?: number | null;
  /** The viewer moved there; skip: playing, so it goes on by itself. */
  user?: boolean;
  skip?: boolean;
  /** Play was pressed with nothing after it that day. */
  play?: boolean;
  cont?: boolean;
}

export interface PlayerError {
  code?: 'auth' | 'gone' | 'unsupported' | 'media' | 'network' | 'range';
  status?: number | null;
  message?: string;
  segment?: Segment | null;
}

export interface Item {
  segment?: Segment | null;
  spec?: { single?: boolean; layout?: string } | null;
}

export interface Sources {
  families?: string[];
  active?: string | null;
  dashcam?: { offered?: boolean; active?: boolean; on?: boolean };
}

export interface Player {
  on: On<{
    position: { wall?: number; playing?: boolean };
    state: string;
    item: Item;
    sources: Sources;
    gap: GapEvent;
    error: PlayerError;
  }>;
  load(win: { from: number; to: number }, prefer: string | null): void;
  seekWall(ms: number, keepIntent?: boolean): void;
  play(): void;
  pause(): void;
  suspend(): void;
  beginScrub(): void;
  scrubWall(ms: number): void;
  endScrub(ms: number): void;
  setSpeed(x: number): void;
  setSkipQuiet(on: boolean): void;
  setContinue(on: boolean): void;
  setPrefer(type: string | null): void;
  setMuted(on: boolean): void;
  setVolume(x: number): void;
  setDashcamView(on: boolean, allowed: boolean): boolean;
  destroy(): void;
  readonly state: string;
  readonly intent: string;
  readonly lastWall: number | null;
}

/** What the strip draws, worked out once: pairs of start and end in flat arrays. */
export interface StripModel {
  live: ArrayLike<number>;
  nLive: number;
  unav: ArrayLike<number>;
  nUnav: number;
  armed: ArrayLike<number>;
  nArmed: number;
  gaps: ArrayLike<number>;
  nGaps: number;
  gapKey: (string | null)[];
}

export interface StripData extends TimelineData {
  now: number;
  minMs: number;
  maxMs: number;
}

interface Range {
  from: number;
  to: number;
}

export interface Strip {
  on: On<{
    scrubstart: unknown;
    scrub: number;
    scrubend: number;
    tapmark: Mark & { t?: number };
    taplive: unknown;
    span: number;
    range: Range;
    viewport: Range;
  }>;
  setData(
    data: StripData & {
      reuseStatic: boolean;
      moments: { t: number; rec: string; label: string }[];
    },
  ): void;
  setPlayback(ms: number, playing: boolean, speed: number): void;
  glideTo(ms: number): void;
  setSpan(ms: number, animate: boolean): void;
  setFilter(f: { kinds: string[] | null; alertsOnly: boolean }): void;
  timeToPos(ms: number): number;
  resize(): void;
  destroy(): void;
}

type Words = (key: string, vars?: Record<string, unknown>) => string | null;

export interface Engines {
  tlplayer: {
    create(
      host: HTMLElement,
      o: {
        tz?: string;
        muted: boolean;
        t: Words;
        data: (win: {
          from: number;
          to: number;
          fresh?: boolean;
        }) => Promise<TimelineData> | null;
      },
    ): Player;
  };
  tlstrip: {
    create(
      host: HTMLElement,
      o: {
        orientation: 'vertical' | 'horizontal';
        tz?: string;
        reducedMotion: boolean;
        t: Words;
      },
    ): Strip;
    _internals: { buildModel(d: StripData): StripModel };
  };
}

// The versions the classic page asks for, so a browser keeps one copy.
const FILES = [
  'lens-dewarp.js?v=5',
  'dashcam-view.js?v=1',
  'timeline-strip.js?v=5',
  'timeline-player.js?v=7',
];

let loading: Promise<Engines> | null = null;

export async function loadEngines(): Promise<Engines> {
  // The player reads clips by itself: the car takes the session from the cookie or from this.
  await mediaUrl('');
  const page = window as unknown as {
    BYD?: Engines;
    BYDAuth?: { getToken: () => string | null };
  };
  const session = await getSession();
  page.BYDAuth = { getToken: () => session };
  loading ??= Promise.all(FILES.map(carScript)).then(() => page.BYD!);
  try {
    return await loading;
  } catch (e) {
    loading = null;
    throw e;
  }
}
