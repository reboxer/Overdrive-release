// Shared: the moment picked on a drive's timeline. The slider, map marker and chart follow it without
// redrawing the rest of the page.
import { useState } from 'react';
import { create, type StoreApi, type UseBoundStore } from 'zustand';

interface ScrubState {
  index: number;
  set: (index: number) => void;
}

export type Scrub = UseBoundStore<StoreApi<ScrubState>>;

export const useNewScrub = (): Scrub =>
  useState(() =>
    create<ScrubState>(set => ({
      index: 0,
      set: index => set({ index }),
    })),
  )[0];
