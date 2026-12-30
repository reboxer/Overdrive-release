// Shared: the Driving DNA radar (trips.js renderRadar); a tap on a point explains that criterion.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import SvgLabel from '@components/charts/SvgLabel';
import type { DrivingDna } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import type { Units } from '@lib/tripFormat';
import { CRITERIA, criterionTip, valueOf } from './criteria';
import { PLACED, READING } from '@theme/sides';
import { PentagonIcon } from '@components/icons/lucide';
const COLOR = '#00D4AA';
const TIP_WIDTH = 260;
/** The chart grows no more from this width on. */
const WIDEST = 444;
/** The touch area around a point. */
const REACH = 64;
const LABEL_FS = 13;
/** Which way each label runs from its corner: centred, to the right, to the left. */
const SIDE = [0, 1, 1, -1, -1];
/** From the outer ring to the labels. */
const LABEL_GAP = 22;

export default function DnaRadar({
  dna,
  units,
}: {
  dna: DrivingDna | null;
  units: Units;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const [size, setSize] = useState(0);
  const [open, setOpen] = useState(-1);
  const [hovered, setHovered] = useState(-1);
  const centre = size / 2;
  const radius = Math.min(size, WIDEST) * 0.21;
  // A pentagon is shorter below its centre than above it, so the box is not square.
  const middle = radius + LABEL_GAP + 10;
  const height =
    middle + (radius + LABEL_GAP) * Math.sin((54 * Math.PI) / 180) + 10;
  const at = (i: number, r: number) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    return { x: centre + Math.cos(a) * r, y: middle + Math.sin(a) * r };
  };
  const polygon = (r: (i: number) => number) =>
    CRITERIA.map((_, i) => at(i, r(i)))
      .map(p => `${p.x},${p.y}`)
      .join(' ');
  const values = CRITERIA.map(c => (dna ? valueOf(dna, c) : 0));
  const dots = values.map((v, i) => at(i, (v / 100) * radius));

  const shown = hovered >= 0 ? hovered : open;
  const spot = dots[shown];
  const criterion = CRITERIA[shown];
  const small = { fontSize: fs.caption, lineHeight: fs.caption * 1.4 };
  return (
    <WCard icon={PentagonIcon} fold="never" title={tr('trip.dna.title')}>
      <View
        style={[styles.chart, PLACED, { height }]}
        onLayout={e => setSize(e.nativeEvent.layout.width)}
      >
        {size > 0 && (
          <View pointerEvents="none">
            <Svg width={size} height={height}>
              {[1, 2, 3, 4, 5].map(n => (
                <Polygon
                  key={n}
                  points={polygon(() => (radius * n) / 5)}
                  fill="none"
                  stroke={t.hairline}
                  strokeWidth={1}
                />
              ))}
              {CRITERIA.map((c, i) => {
                const end = at(i, radius);
                return (
                  <Line
                    key={c.field}
                    x1={centre}
                    y1={middle}
                    x2={end.x}
                    y2={end.y}
                    stroke={t.hairline}
                    strokeWidth={1}
                  />
                );
              })}
              {dna && (
                <Polygon
                  points={polygon(i => (values[i] / 100) * radius)}
                  fill={COLOR}
                  fillOpacity={0.25}
                  stroke={COLOR}
                  strokeWidth={2}
                />
              )}
              {dna &&
                dots.map((p, i) => (
                  <Circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={5}
                    fill={COLOR}
                    stroke={t.tile}
                    strokeWidth={2}
                  />
                ))}
              {CRITERIA.map((c, i) => {
                const label = tr(`trip.criteria.${c.text}.label`);
                const p = at(i, radius + LABEL_GAP);
                // Kept inside the square; the width is an estimate, Svg can't measure.
                const half = (label.length * LABEL_FS * 0.56) / 2;
                return (
                  <SvgLabel
                    key={c.field}
                    x={Math.min(
                      size - half - 2,
                      Math.max(half + 2, p.x + half * SIDE[i]),
                    )}
                    y={p.y + 4}
                    fontSize={LABEL_FS}
                    fontWeight="600"
                    fill={t.onSurfaceVariant}
                    textAnchor="middle"
                  >
                    {label}
                  </SvgLabel>
                );
              })}
            </Svg>
          </View>
        )}
        {dna &&
          size > 0 &&
          dots.map((p, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`${tr(
                `trip.criteria.${CRITERIA[i].text}.label`,
              )} ${values[i]}`}
              onPress={() => setOpen(o => (o === i ? -1 : i))}
              onHoverIn={() => setHovered(i)}
              onHoverOut={() => setHovered(-1)}
              style={[
                styles.dot,
                { left: p.x - REACH / 2, top: p.y - REACH / 2 },
              ]}
            />
          ))}
        {spot && criterion && (
          <View
            pointerEvents="none"
            style={[
              styles.tip,
              READING,
              {
                backgroundColor: t.tileRaised,
                borderColor: t.hairline,
                left: Math.max(
                  0,
                  Math.min(size - TIP_WIDTH, spot.x - TIP_WIDTH / 2),
                ),
              },
              spot.y > middle
                ? { bottom: height - spot.y + 12 }
                : { top: spot.y + 12 },
            ]}
          >
            <Text
              style={[styles.bold, { color: t.primary, fontSize: fs.label }]}
            >
              {tr(`trip.criteria.${criterion.text}.label`)}
            </Text>
            <Text style={[styles.score, { color: t.onSurface }]}>
              {values[shown]}/100
            </Text>
            <Text style={[small, styles.desc, { color: t.onSurfaceVariant }]}>
              {tr(`trip.criteria.${criterion.text}.desc`)}
            </Text>
            <Text
              style={[
                small,
                styles.advice,
                { color: t.primary, borderTopColor: t.hairline },
              ]}
            >
              {criterionTip(criterion, units)}
            </Text>
          </View>
        )}
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  chart: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 460,
  },
  dot: { position: 'absolute', width: REACH, height: REACH },
  bold: { fontWeight: '600' },
  tip: {
    position: 'absolute',
    width: TIP_WIDTH,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    elevation: 8,
  },
  score: {
    marginTop: 4,
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  desc: { marginTop: 6 },
  advice: { marginTop: 6, paddingTop: 6, borderTopWidth: 1 },
});
