// Shared: what the 3D car is told and answers.
import type { CarModel } from '@api/endpoints/models';
import type { Area } from '@api/endpoints/vehicleControl';
import type { SceneEffect } from './effects';

export interface SceneSet {
  model: Pick<CarModel, 'file' | 'displayScale' | 'paintMeshHint'> | null;
  color: string;
  background?: string;
  /** Marked in amber and in blue. */
  doors?: Area[];
  windows?: Area[];
  ac?: boolean;
  /** Left, right: the colour of the rings over each front seat. */
  seats?: (string | null)[];
  /** Not on screen: nothing moves. */
  still?: boolean;
}

export type SceneMessage =
  /** Only what changed. */
  | { set: Partial<SceneSet> }
  | { effect: SceneEffect }
  | { surround: string | null };

export type SceneState =
  | { state: 'ready' | 'loaded' }
  /** What was drawn, as a data address. */
  | { state: 'picture'; url: string }
  | { state: 'progress'; percent: number }
  | { state: 'error'; why: 'engine' | 'load' | 'timeout' }
  | {
      state: 'surround';
      is: 'active' | 'connected' | 'off' | 'silent' | 'unsupported' | 'failed';
      message?: string;
    };

export interface CarSceneProps {
  /** One still picture on nothing, from above or from the side (browser only). */
  picture?: 'top' | 'side';
  set: SceneSet;
  /** The live stream's address while the surround view is on (browser only). */
  surround?: string | null;
  onState?: (s: SceneState) => void;
}
