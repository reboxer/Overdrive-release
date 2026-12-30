// Car: what Settings > Appearance holds, for that page, the rail and the pages that follow the new interface.
import { create } from 'zustand';
import { readAppearance } from '@platform/appearance';
import type { AppearanceState } from '@platform/appearanceTypes';

export const useAppearance = create<AppearanceState>(() => readAppearance());

export const isSimpleLook = (s: AppearanceState) =>
  s.newInterface && !s.advanced;
