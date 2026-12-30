// Shared: the round gauges on the Stats tab, their tile and the note a tap (or the mouse) brings up over it.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import Pill from '@components/feedback/Pill';
import { gradient, useTile } from '@theme/surface';

const SIZE = 140;
const RADIUS = 58;
const LENGTH = 2 * Math.PI * RADIUS;

export function Ring({
  share,
  color,
  glow,
  children,
}: {
  /** 0 to 1. */
  share: number;
  color: string;
  /** A soft arc behind the bright one, this much wider; without it the ring itself is thicker. */
  glow?: number;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  const arc = clamp(share, 0, 1) * LENGTH;
  const circle = {
    cx: SIZE / 2,
    cy: SIZE / 2,
    r: RADIUS,
    fill: 'none',
    strokeLinecap: 'round' as const,
  };
  return (
    <View style={styles.ring}>
      <Svg width={SIZE} height={SIZE} style={[styles.fromTop]}>
        <Circle {...circle} stroke={t.hairline} strokeWidth={8} />
        {arc > 0 && (
          <>
            {glow && (
              <Circle
                {...circle}
                stroke={color}
                strokeOpacity={0.3}
                strokeWidth={8 + glow}
                strokeDasharray={`${arc},${LENGTH}`}
              />
            )}
            <Circle
              {...circle}
              stroke={color}
              strokeWidth={glow ? 8 : 14}
              strokeDasharray={`${arc},${LENGTH}`}
            />
          </>
        )}
      </Svg>
      <View style={styles.inside}>{children}</View>
    </View>
  );
}

/** A small rounded label under a gauge. */
export const GaugePill = (pill: {
  text: string;
  ink: string;
  back: string;
}) => <Pill {...pill} style={styles.pill} textStyle={styles.pillText} />;

export function GaugeTile({
  icon,
  title,
  tint,
  note,
  width,
  children,
}: {
  icon: LineArt;
  title: string;
  /** Two colours washed over the tile, from corner to corner. */
  tint?: [string, string];
  note?: React.ReactNode;
  width: number;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  const tile = useTile();
  const compact = useCompact();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole={note ? 'button' : undefined}
      accessibilityState={note ? { expanded: open } : undefined}
      disabled={!note}
      onPress={() => setOpen(o => !o)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[styles.tile, { width, padding: compact ? 16 : 20, ...tile }]}
    >
      {tint && (
        <View
          pointerEvents="none"
          style={[
            styles.tint,
            gradient(`linear-gradient(135deg, ${tint[0]} 0%, ${tint[1]} 100%)`),
          ]}
        />
      )}
      <View style={styles.title}>
        <View style={[styles.icon, { backgroundColor: t.well }]}>
          <LineIcon icon={icon} size={20} color={t.onSurfaceVariant} />
        </View>
        <Text
          style={[
            styles.titleText,
            { color: t.onSurface, fontSize: sizes.fs.title },
          ]}
        >
          {title}
        </Text>
      </View>
      {children}
      {note && (open || hovered) && (
        <View
          pointerEvents="none"
          style={[
            styles.note,
            { backgroundColor: t.tileRaised, borderColor: t.hairline },
          ]}
        >
          {note}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: { width: SIZE, height: SIZE, marginBottom: 12 },
  fromTop: { transform: [{ rotate: '-90deg' }] },
  inside: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { marginTop: 8, paddingVertical: 4, paddingHorizontal: 12 },
  pillText: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  tile: { alignItems: 'center', borderRadius: 20 },
  tint: { ...StyleSheet.absoluteFill, borderRadius: 20 },
  title: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  icon: {
    width: 40,
    height: 40,
    marginEnd: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: { flex: 1, fontWeight: '600' },
  note: {
    position: 'absolute',
    start: 12,
    end: 12,
    bottom: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    elevation: 8,
  },
});
