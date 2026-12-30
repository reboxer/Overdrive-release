// Shared: what the Seat Positions page works out from the car's answers.
import type { Axes, SeatPosition } from '@api/endpoints/positions';
import { tr } from '@i18n/useT';

/** In display order. */
const AXES: { key: string; group: 'seat' | 'mirror' }[] = [
  { key: 'HORIZONTAL', group: 'seat' },
  { key: 'BACKREST', group: 'seat' },
  { key: 'HEIGHT', group: 'seat' },
  { key: 'SITPOINT', group: 'seat' },
  { key: 'LEGHOLDER', group: 'seat' },
  { key: 'HEADREST_H', group: 'seat' },
  { key: 'HEADREST_V', group: 'seat' },
  { key: 'LEFT_H', group: 'mirror' },
  { key: 'LEFT_V', group: 'mirror' },
  { key: 'RIGHT_H', group: 'mirror' },
  { key: 'RIGHT_V', group: 'mirror' },
  { key: 'ST_H', group: 'mirror' },
  { key: 'ST_V', group: 'mirror' },
];

export const axisName = (key: string) =>
  tr(`seatpos.axis_${key.toLowerCase()}`);

/** Stored for an axis the car does not have. */
const ABSENT = 127.5;
export const equipped = (axes: Axes | undefined) =>
  AXES.filter(a => axes?.[a.key] !== undefined && axes[a.key] !== ABSENT);

export const hasAxes = (p: SeatPosition) =>
  Object.keys(p.axes ?? {}).length > 0;

/** The seat stops a few steps off what it was sent; still far below the gap between two positions. */
const TOLERANCE = 5;

/** The saved position the car is in now; the nearest when several fit. */
export function matching(
  axes: Axes | null,
  positions: SeatPosition[],
): SeatPosition | null {
  if (!axes) return null;
  let best: SeatPosition | null = null;
  let bestTotal = Infinity;
  for (const p of positions) {
    if (!p.axes) continue;
    const off = AXES.map(a =>
      Math.abs((p.axes?.[a.key] ?? 0) - (axes[a.key] ?? 0)),
    );
    const total = off.reduce((a, b) => a + b, 0);
    if (off.every(d => d <= TOLERANCE) && total < bestTotal) {
      best = p;
      bestTotal = total;
    }
  }
  return best;
}

/** The stored light colour, front first. */
export const colourOf = (p: SeatPosition): number | null =>
  p.ambient?.front?.colour || p.ambient?.rear?.colour || null;

export interface AutomationUse {
  id: string;
  name: string;
}

/** Automations that apply this position, also inside If branches, loops and action groups. */
export function usesOf(
  id: string,
  automations: Record<string, { name?: string; actions?: unknown }>,
): AutomationUse[] {
  const applies = (node: unknown): boolean => {
    if (!node || typeof node !== 'object') return false;
    const n = node as { type?: unknown; variables?: { id?: unknown } };
    return (
      (n.type === 'applySeatPosition' && n.variables?.id === id) ||
      Object.values(node).some(applies)
    );
  };
  return Object.entries(automations)
    .filter(([, a]) => applies(a?.actions))
    .map(([key, a]) => ({ id: key, name: a.name || key }));
}

export const usesLabel = (n: number) =>
  n === 1 ? tr('seatpos.used_by_one') : tr('seatpos.used_by_many', { 0: n });

export interface Gate {
  acc: boolean;
  movementBlocked: boolean;
  movementBlockReason: string | null;
  positioningBlocked: boolean;
  geometryReadOnly: boolean;
}

/** One line, the most blocking reason first: without power a write is accepted and moves nothing. */
export function gateLine(
  g: Gate,
  modelId: string | null,
  modelConfirmed: boolean,
  seatRead: boolean,
): { state: 'ok' | 'info' | 'warn' | 'off'; text: string } {
  if (g.geometryReadOnly && g.acc)
    return { state: 'info', text: tr('seatpos.gate_geometry_read_only') };
  if (!g.acc) return { state: 'off', text: tr('seatpos.gate_acc_off') };
  if (g.movementBlocked)
    return {
      state: 'warn',
      text: tr(
        g.movementBlockReason === 'not_park'
          ? 'seatpos.gate_moving'
          : g.movementBlockReason === 'moving'
          ? 'seatpos.gate_car_moving'
          : 'seatpos.gate_state_unavailable',
      ),
    };
  // Apply needs a live reading, so it isn't promised without one.
  if (!seatRead)
    return { state: 'info', text: tr('seatpos.gate_parked_powered') };
  if (!modelConfirmed)
    return {
      state: 'info',
      text: tr(
        modelId ? 'seatpos.unconfirmed_note' : 'seatpos.unconfirmed_note_unset',
      ),
    };
  return { state: 'ok', text: tr('seatpos.gate_ready') };
}

const applyUnavailable = (p: SeatPosition, g: Gate) =>
  hasAxes(p) && (g.geometryReadOnly || !!p.geometryReadOnly);

export const canApply = (p: SeatPosition, g: Gate, seatRead: boolean) =>
  seatRead && g.acc && !g.positioningBlocked && !applyUnavailable(p, g);

export const canAutomate = (p: SeatPosition, g: Gate) =>
  !applyUnavailable(p, g);
