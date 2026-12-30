// Browser: what lies behind the widget on the car's screen: a map, the clock and the dock.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { longDay, timeOfDay } from '@i18n/dateText';
import type { StageLook } from './stageLook';

const ROADS: [path: string, width: number][] = [
  ['M-20 300 C 140 250, 220 300, 360 220 S 620 120, 820 150', 16],
  ['M120 -10 C 160 90, 150 180, 260 260 S 420 360, 470 400', 9],
  ['M520 -10 C 500 80, 560 140, 640 200 S 760 260, 820 250', 7],
  ['M-10 120 C 120 140, 260 90, 420 110 S 640 60, 820 70', 5],
  ['M300 -10 L 340 380', 4],
  ['M620 380 C 600 300, 660 260, 820 300', 5],
];
const route = (k: number) => `rgba(47, 240, 189, ${k})`;

function Map({ look }: { look: StageLook }) {
  return (
    <View style={[StyleSheet.absoluteFill, { opacity: look.mapOpacity }]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 800 372"
        preserveAspectRatio="none"
        fill="none"
      >
        {ROADS.map(([d, width]) => (
          <Path key={d} d={d} stroke={look.road} strokeWidth={width} />
        ))}
        <Path d={ROADS[0][0]} stroke={route(0.35)} strokeWidth={4} />
        <Circle cx={360} cy={220} r={7} fill={route(0.9)} />
        <Circle cx={360} cy={220} r={16} fill={route(0.15)} />
      </Svg>
    </View>
  );
}

export default function Backdrop({
  look,
  narrow,
}: {
  look: StageLook;
  narrow: boolean;
}) {
  const now = Date.now();
  const icon = { borderColor: look.text3 };
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, look.screenFace]}
    >
      <Map look={look} />
      {!narrow && (
        <View style={styles.status}>
          <Text style={[styles.clock, { color: look.text }]}>
            {timeOfDay(now)}
          </Text>
          <Text style={[styles.date, { color: look.text2 }]}>
            {longDay(now)}
          </Text>
          <View style={styles.icons}>
            {[0, 1, 2].map(i => (
              <View key={i} style={[styles.icon, icon]} />
            ))}
          </View>
        </View>
      )}
      <View style={[styles.dock, narrow && styles.dockNarrow, look.dockFace]}>
        {[0, 1, 2, 3, 4, 5].map(i => (
          <View
            key={i}
            style={[
              styles.app,
              narrow && styles.appNarrow,
              icon,
              i === 0 && { borderColor: look.accent },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  status: {
    position: 'absolute',
    left: 22,
    right: 22,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  clock: { fontSize: 26, fontWeight: '600', fontVariant: ['tabular-nums'] },
  date: { maxWidth: 117, fontSize: 13, fontWeight: '500', lineHeight: 15.6 },
  icons: { flexDirection: 'row', gap: 9, marginLeft: 'auto' },
  icon: { width: 22, height: 22, borderWidth: 2, borderRadius: 6 },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 26,
  },
  dockNarrow: { height: 40, gap: 18 },
  app: { width: 32, height: 32, borderWidth: 2, borderRadius: 9 },
  appNarrow: { width: 24, height: 24, borderRadius: 7 },
});
