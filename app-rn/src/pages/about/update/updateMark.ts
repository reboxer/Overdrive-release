// Shared: what the browser menu's "Check for Updates" shows beside it.
import { create } from 'zustand';

export const useUpdateMark = create<{
  /** new: a NEW badge (Braveheart). newer: a quiet dot (a newer version in the Alpha archive). */
  mark: 'new' | 'newer' | null;
  checking: boolean;
}>(() => ({ mark: null, checking: false }));
