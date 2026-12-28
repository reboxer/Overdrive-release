// Shared: the five driving criteria behind the score and the radar.
import type { DrivingDna } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import type { Units } from '@lib/tripFormat';

/** In the radar's order, clockwise from the top; with each one's strings. */
export const CRITERIA = [
  { field: 'anticipation', text: 'anticipation' },
  { field: 'smoothness', text: 'smoothness' },
  { field: 'speedDiscipline', text: 'speed_discipline' },
  { field: 'efficiency', text: 'efficiency' },
  { field: 'consistency', text: 'consistency' },
] as const;

type Criterion = (typeof CRITERIA)[number];

export const valueOf = (dna: DrivingDna, c: Criterion) =>
  Math.round(dna[c.field] || 0);

export const criterionTip = (c: Criterion, u: Units) =>
  tr(`trip.criteria.${c.text}.tip`, { limit: u.mi ? '3 mph' : '5 km/h' });
