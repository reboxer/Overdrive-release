// Shared: short effects on the 3D car. Nothing happens while the 3D view is off.
import type { Area } from '@api/endpoints/vehicleControl';

export type SceneEffect =
  | { kind: 'sonar'; at: [number, number, number]; color: string }
  | { kind: 'flash'; color: string; intensity: number; count: number }
  | { kind: 'lock' | 'unlock' | 'lights' }
  | { kind: 'trunk'; open: boolean }
  | { kind: 'window'; area: Area; open: boolean };

const listeners = new Set<(e: SceneEffect) => void>();

export function onEffect(listener: (e: SceneEffect) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const effect = (e: SceneEffect) => listeners.forEach(l => l(e));
export const sonar = (x: number, y: number, z: number, color: string) =>
  effect({ kind: 'sonar', at: [x, y, z], color });
