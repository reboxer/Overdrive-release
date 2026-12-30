// Shared: the performance page's texts, numbers and colours.
import { num } from '@i18n/number';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';

export const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`performance.${key}`, args);

export { num };

/** A measured value, or "--" while there is none. */
export const orDash = (
  v: number | null | undefined,
  unit = '',
  min = 0,
  max = min,
) => (Number.isFinite(v) ? num(v!, min, max) : '--') + unit;

export const labelled = (label: string, value: string) =>
  tr('common.label_value', { label, value });

/** The page's own accents; the others come from the theme. */
export const LINE = {
  gpu: '#A855F7',
  volt: '#F0A81C',
  low: '#22C55E',
  avg: '#3B82F6',
  high: '#EF4444',
};

/** Battery health's purple, readable on both backgrounds. */
export const useSohColor = () =>
  usePageColors().tile === '#FFFFFF' ? '#7C3AED' : '#C59CFA';

export type Level = 'ok' | 'warning' | 'danger';
export const levelOf = (percent: number): Level =>
  percent > 90 ? 'danger' : percent > 70 ? 'warning' : 'ok';
