// Car: whether OverDrive's service answers at all.
import { create } from 'zustand';

export const useService = create(() => ({
  /** The last request found nobody there. */
  down: false,
  answeredAt: 0,
}));

export function answered() {
  useService.setState({ down: false, answeredAt: Date.now() });
}

export function unreachable() {
  if (!useService.getState().down) useService.setState({ down: true });
}
