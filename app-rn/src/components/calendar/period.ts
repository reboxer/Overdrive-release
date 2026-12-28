// Shared: the time a list or its stats cover.

/** The last N days (0 for all time where a page offers it), or a picked range (to = null is open-ended). */
export type Period = { days: number } | { from: number; to: number | null };

export interface FilterLayout {
  filter: { height: number; padH: number; checkGap: number; font: number };
  custom: { height: number; padStart: number; padEnd: number };
}
