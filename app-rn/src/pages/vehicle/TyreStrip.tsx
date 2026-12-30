// Shared: the four tyres' pressure and temperature.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import {
  CORNERS,
  type Corner,
  type TyreCorner,
  type TyreLimits,
} from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { pressureText, useCarUnits } from '@hooks/useCarUnits';
import { usePageColors } from '@theme/colors';
import { useVehicle } from './stores/vehicleStore';
import { usePageSize } from '@components/layout/pageSize';
import { useTile } from '@theme/surface';

const NAMES: Record<Corner, string> = {
  fl: 'front_left',
  fr: 'front_right',
  rl: 'rear_left',
  rr: 'rear_right',
};
type Look = 'muted' | 'alert' | 'warn' | 'ok';

function judge(
  c: TyreCorner | undefined,
  front: boolean,
  limits: TyreLimits,
): [Look, string] {
  if (!c || c.available === false) return ['muted', 'no_data'];
  if (c.signalState === 1) return ['muted', 'no_signal'];
  const low = front ? limits.frontLow : limits.rearLow;
  const high = front ? limits.frontHigh : limits.rearHigh;
  const has = typeof c.kPa === 'number' && c.kPa > 0;
  const kPa = c.kPa ?? 0;
  const flat = has && kPa <= limits.criticalLow;
  const under = has && kPa < low;
  const over = has && kPa > high;
  const leak = c.airLeakState ?? 0;
  const state = c.pressureState ?? 0;
  const word =
    leak === 2
      ? 'fast_leak'
      : leak === 1
      ? 'slow_leak'
      : state === 1
      ? 'high'
      : state === 2 || flat || under
      ? 'low'
      : over
      ? 'high'
      : 'ok';
  if (leak >= 1 || flat) return ['alert', word];
  return [under || over || state >= 1 ? 'warn' : 'ok', word];
}

export default function TyreStrip() {
  const t = usePageColors();
  const tile = useTile();
  const units = useCarUnits();
  const { width, height } = usePageSize();
  const { tyres, limits } = useVehicle(
    useShallow(s => ({
      tyres: s.tyres,
      limits: s.tyreLimits,
    })),
  );
  const low = height <= 500;
  /** Two rows of two. */
  const half = width <= 640;
  return (
    // Drawn anew: Android keeps the old widths when the screen turns.
    <View key={half ? 'two' : 'four'} style={[styles.strip, tile]}>
      {CORNERS.map(corner => {
        const c = tyres?.[corner];
        const [look, word] = judge(c, corner[0] === 'f', limits);
        const has = look !== 'muted' && typeof c?.kPa === 'number' && c.kPa > 0;
        const [value, unit] = has
          ? pressureText(c.kPa ?? 0, units).split(' ')
          : ['—', ''];
        const [bg, fg] = {
          muted: [t.well, t.onSurfaceVariant],
          ok: [t.well, t.onSurface],
          warn: [t.warningSoft, t.warning],
          alert: [t.dangerBg, t.bad],
        }[look];
        const other = has
          ? pressureText(c.kPa ?? 0, {
              ...units,
              pressure: units.pressure === 'kpa' ? 'psi' : 'kpa',
            })
          : '—';
        const warmth =
          look !== 'muted' && typeof c?.temperatureC === 'number'
            ? String(Math.round(c.temperatureC))
            : '—';
        const name = tr(`vehicle.pos_${NAMES[corner]}`);
        const state = tr(`vehicle.tyre_${word}`);
        return (
          <View
            key={corner}
            accessible
            accessibilityLabel={`${name}, ${value} ${unit}, ${state}`}
            style={[
              styles.cell,
              low && styles.low,
              half ? styles.half : styles.even,
              { backgroundColor: bg },
            ]}
          >
            <View style={styles.head}>
              <View
                style={[
                  styles.dot,
                  look === 'muted'
                    ? { borderWidth: 1.5, borderColor: t.outline }
                    : { backgroundColor: look === 'ok' ? t.primary : fg },
                ]}
              />
              <Text
                numberOfLines={1}
                style={[styles.name, { color: t.onSurfaceVariant }]}
              >
                {name}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.state,
                  { color: look === 'ok' ? t.primary : fg },
                ]}
              >
                {state}
              </Text>
            </View>
            <Text
              style={[
                styles.value,
                { color: fg },
                low && { fontSize: sizes.fs.title },
              ]}
            >
              {value}
              {!!unit && (
                <Text style={[styles.unit, { color: t.onSurfaceVariant }]}>
                  {` ${unit}`}
                </Text>
              )}
            </Text>
            {!low && (
              <View style={styles.sub}>
                <Text style={[styles.name, { color: t.onSurfaceVariant }]}>
                  {other}
                </Text>
                <Text
                  style={[
                    styles.name,
                    styles.warmth,
                    { color: t.onSurfaceVariant },
                  ]}
                >
                  <Text
                    style={{ color: t.onSurface, fontSize: sizes.fs.label }}
                  >
                    {warmth}
                  </Text>
                  {warmth !== '—' && ' °C'}
                </Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 6,
    marginBottom: 8,
    borderRadius: 24,
  },
  cell: {
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  low: { paddingVertical: 6, paddingHorizontal: 10 },
  even: { flex: 1 },
  half: { flexGrow: 1, width: '45%' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontSize: sizes.fs.caption, flexShrink: 1 },
  state: {
    marginLeft: 'auto',
    fontSize: sizes.fs.caption,
    fontWeight: '700',
  },
  value: {
    fontSize: sizes.fs.headline,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  warmth: { fontWeight: '600' },
  unit: { fontSize: sizes.fs.caption, fontWeight: '600' },
  sub: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
