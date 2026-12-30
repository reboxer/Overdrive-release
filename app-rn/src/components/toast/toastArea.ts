// Shared: where the messages go.
import { create } from 'zustand';

interface ToastArea {
  start: number;
  lift: number;
  top: number | null;
}

export const useToastArea = create<ToastArea>(() => ({
  /** The car's rail: they are centred on the page beside it. */
  start: 0,
  /** A bar at the bottom of the page: they stay above it. */
  lift: 0,
  /** Browser: from the top of the window instead, for a page that needs its lower part free. */
  top: null,
}));
