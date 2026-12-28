// Browser: how the cameras share the picture, per kind of recording.
import type { Cam } from './momentData';

export type Tiles = 'standard' | 'dashcam' | 'single';

interface Tile {
  cam: Cam;
  x: number;
  y: number;
  w: number;
  h: number;
}

const tile = (cam: Cam, x: number, y: number, w: number, h: number): Tile => ({
  cam,
  x,
  y,
  w,
  h,
});

/** Where each camera is in the picture, in parts of it. */
export const TILES: Record<Tiles, Tile[]> = {
  standard: [
    tile('front', 0, 0, 0.5, 0.5),
    tile('right', 0.5, 0, 0.5, 0.5),
    tile('rear', 0, 0.5, 0.5, 0.5),
    tile('left', 0.5, 0.5, 0.5, 0.5),
  ],
  dashcam: [
    tile('front', 0, 0, 1, 0.7),
    tile('left', 0, 0.7, 1 / 3, 0.3),
    tile('rear', 1 / 3, 0.7, 1 / 3, 0.3),
    tile('right', 2 / 3, 0.7, 1 / 3, 0.3),
  ],
  single: [tile('front', 0, 0, 1, 1)],
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
