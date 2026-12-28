// Shared: where the messages go.
import { create } from 'zustand';

export const useToastArea = create(() => ({
  /** The car's rail: they are centred on the page beside it. */
  start: 0,
  /** A bar at the bottom of the page: they stay above it. */
  lift: 0,
}));
