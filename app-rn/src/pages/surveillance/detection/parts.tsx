// Shared: small parts of the Detection tab.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { tr } from '@i18n/useT';
import type { DetectionZone } from '../survCore';
import {
  CodeIcon,
  Grid3x3Icon,
  PenLineIcon,
  ShieldCheckIcon,
  TargetIcon,
  TrashIcon,
} from '@components/icons/lucide';

export const ICON = {
  shield: ShieldCheckIcon,
  target: TargetIcon,
  code: CodeIcon,
  grid: Grid3x3Icon,
  edit: PenLineIcon,
  trash: TrashIcon,
};

export const secs = (n: number) => tr('recording.unit_seconds', { n });

export const zones = (): { value: DetectionZone; label: string }[] => [
  { value: 'close', label: tr('surveillance.det_close') },
  { value: 'normal', label: tr('surveillance.det_normal') },
  { value: 'extended', label: tr('surveillance.det_extended') },
];

export const sensLabel = (n: number) =>
  tr(`surveillance.v2_sens_label.${n}`, { defaultValue: String(n) });

/** One entry of a per-value hint map, or null when the value has none. */
export const pick = (map: string, k: string | number) =>
  tr(`${map}.${k}`, { defaultValue: '' }) || null;

/** The page dims the detection cards while ACC-OFF mode is Continuous (everything records). */
export function Dimmed({
  on,
  children,
}: {
  on: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      style={on ? styles.dim : undefined}
      pointerEvents={on ? 'none' : 'auto'}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
});
