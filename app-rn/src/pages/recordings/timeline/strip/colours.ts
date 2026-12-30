// The strip in the platform's own colours: fixed greys on dark, the text's colour made thinner on light.
import { useMemo } from 'react';
import { useTimelineColours } from '../look';
import { useColorScheme } from '@theme/scheme';
import type { Colours } from './paint';

const FOOTAGE = '#E2E8E5';

/** A #RRGGBB colour let through. */
const alpha = (hex: string, a: number) =>
  `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))}, ${a})`;

export function useStripColours(): Colours {
  const t = useTimelineColours();
  const dark = useColorScheme() !== 'light';
  return useMemo(() => {
    const ink = dark ? '#DEE4E0' : t.text;
    const footage = dark ? alpha(FOOTAGE, 0.92) : alpha(ink, 0.86);
    const base = dark ? FOOTAGE : ink;
    return {
      panel: t.panel,
      hour: dark ? '#98A49F' : t.textSoft,
      tick: dark ? '#3A4440' : alpha(ink, 0.3),
      grid: dark ? 'rgba(255, 255, 255, 0.05)' : alpha(ink, 0.07),
      armed: alpha(ink, 0.085),
      gap: dark ? '#111614' : alpha(ink, 0.05),
      gapStripe: dark ? 'rgba(255, 255, 255, 0.075)' : alpha(ink, 0.12),
      gapText: dark ? '#A5B0AC' : t.textSoft,
      footage,
      seam: dark ? 'rgba(14, 19, 17, 0.35)' : alpha(t.panel, 0.45),
      driveText: dark ? '#1C2321' : t.panel,
      away: alpha(base, 0.055),
      awayEdge: alpha(base, 0.55),
      live: alpha(base, 0.22),
      liveStripe: alpha(base, 0.57),
      now: dark ? '#FF5449' : t.bad,
      mark: dark ? alpha(ink, 0.1) : alpha(ink, 0.08),
      markAlert: alpha(t.warning, 0.16),
      icon: dark ? '#E6ECE9' : ink,
      iconAlert: dark ? '#FFC98F' : t.warning,
      accent: t.accent,
      onAccent: t.onAccent,
      alert: t.warning,
      line: '#FFFFFF',
      lineEdge: 'rgba(0, 0, 0, 0.5)',
    };
  }, [t, dark]);
}
