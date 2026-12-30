// What the browser's player is given and what it tells.
import type { Segment } from '@api/endpoints/timeline';
import type { EngineEvent } from '../engineTypes';

export interface Elements {
  video: HTMLVideoElement;
  /** The video straightened, and the last picture, over it. */
  lens: HTMLCanvasElement;
  freeze: HTMLCanvasElement;
  /** The dashcam view and its second video. */
  joined: HTMLCanvasElement;
  front: HTMLVideoElement;
}

/** What the picture shows, for the cameras' names. */
export interface Layout {
  cameras: 'standard' | 'dashcam' | 'single';
  ratio: number;
}

export interface PlayerEvents {
  onEvent: (e: EngineEvent) => void;
  /** This clip can't play here. */
  onBroken: (b: { clip: Segment; codec: boolean } | null) => void;
  onLayout: (l: Layout | null) => void;
}
