// Shared: the saved positions, what the car is in now, and the automations that use them. The live reading
// repeats while the page is open and the car is on: with it off the seat cannot move.
import { useState } from 'react';
import { useRead } from '@hooks/useRead';
import { apiGet, SignInRequired } from '@api/client';
import {
  getCurrentPosition,
  getPositions,
  type Ambient,
  type Axes,
  type CurrentReply,
  type PositionsReply,
  type SeatPosition,
} from '@api/endpoints/positions';
import type { Gate } from './seatModel';

const REFRESH = 5000;

type Automations = Record<string, { name?: string; actions?: unknown }>;

interface State {
  status: 'loading' | 'ready' | 'signin' | 'error';
  positions: SeatPosition[];
  modelId: string | null;
  modelConfirmed: boolean;
  modelAcknowledged: boolean;
  gate: Gate;
  axes: Axes | null;
  ambient: Ambient | null;
  unsupported: boolean;
  palette: string[];
  colourMax: number;
  automations: Automations;
}

const UNKNOWN_GATE: Gate = {
  acc: false,
  movementBlocked: true,
  movementBlockReason: 'state_unknown',
  positioningBlocked: true,
  geometryReadOnly: false,
};

const initial: State = {
  status: 'loading',
  positions: [],
  modelId: null,
  modelConfirmed: false,
  modelAcknowledged: false,
  gate: UNKNOWN_GATE,
  axes: null,
  ambient: null,
  unsupported: false,
  palette: [],
  colourMax: 30,
  automations: {},
};

/** Anything the car left out counts as blocked; it leaves the ignition out when the seat could not be read. */
function gateFrom(r: PositionsReply | CurrentReply, before: Gate): Gate {
  const movementBlocked = r.movementBlocked ?? true;
  return {
    acc: r.acc ?? before.acc,
    movementBlocked,
    movementBlockReason:
      r.movementBlockReason ?? (movementBlocked ? 'not_park' : null),
    positioningBlocked: r.positioningBlocked ?? true,
    geometryReadOnly: r.geometryReadOnly ?? before.geometryReadOnly,
  };
}

const withCurrent = (s: State, r: CurrentReply | null): State => ({
  ...s,
  // A refused reading carries no gate: the list's, just read, stands.
  gate: !r
    ? { ...UNKNOWN_GATE, acc: s.gate.acc }
    : r.movementBlocked === undefined && r.acc === undefined
    ? s.gate
    : gateFrom(r, s.gate),
  axes: r?.axes ?? null,
  ambient: r?.ambient ?? null,
  unsupported: r?.seatUnsupported === true,
  palette: r?.ambientPalette ?? s.palette,
  colourMax: r?.ambientColourMax || s.colourMax,
});

export function useSeatPositions() {
  const [state, setState] = useState<State>(initial);

  const readCurrent = async () => {
    const r = await getCurrentPosition().catch(() => null);
    // A refused reading says nothing about the gear, so the list is asked for that.
    const gate =
      r?.movementBlocked === undefined
        ? await getPositions().catch(() => null)
        : null;
    setState(s =>
      withCurrent(
        gate ? { ...s, gate: gateFrom(gate, s.gate) } : s,
        gate ? r ?? {} : r,
      ),
    );
  };

  const load = async () => {
    try {
      const [list, automations, current] = await Promise.all([
        getPositions(),
        apiGet<Automations>('/api/automations/list').catch(() => ({})),
        getCurrentPosition().catch(() => null),
      ]);
      setState(s =>
        withCurrent(
          {
            ...s,
            status: 'ready',
            positions: list.positions ?? [],
            modelId: list.modelId ?? null,
            modelConfirmed: !!list.modelConfirmed,
            modelAcknowledged: !!list.modelAcknowledged,
            gate: gateFrom(list, UNKNOWN_GATE),
            automations: automations ?? {},
          },
          current,
        ),
      );
    } catch (e) {
      setState(s => ({
        ...s,
        status: e instanceof SignInRequired ? 'signin' : 'error',
        gate: UNKNOWN_GATE,
        axes: null,
        ambient: null,
      }));
    }
  };

  useRead(['seats', 'list'], load);
  useRead(['seats', 'current'], readCurrent, {
    every: REFRESH,
    off: !state.gate.acc,
  });

  return { ...state, load, readCurrent };
}

export type SeatPositions = ReturnType<typeof useSeatPositions>;
