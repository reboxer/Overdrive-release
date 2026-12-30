// Browser: the widget on its piece of glass, as the car's screen shows it.
import React, { useId } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';
import { GLASS_FOG, GLASS_IN, GLASS_LIGHT } from '@components/motion/motion';
import { isRtl } from '@theme/sides';
import { useBuilder, useWidget } from '../builderStore';
import Drawing from '../drawing/Drawing';
import { sizeLabel } from '../library';
import { isStale } from '../readings';
import { say } from '../text';
import Selection from './Selection';
import type { StageLook } from './stageLook';
import { useFrames } from './useFrames';

export const GLASS_RADIUS = 26;
/** The outline is lit from the upper left. */
const LIT_FROM = (150 * Math.PI) / 180;

function Outline({ w, h, look }: { w: number; h: number; look: StageLook }) {
  const id = useId();
  const [across, down] = [Math.sin(LIT_FROM), -Math.cos(LIT_FROM)];
  const reach = (w * across + h * down) / 2;
  return (
    <Svg width={w} height={h} style={[StyleSheet.absoluteFill]}>
      <Defs>
        <LinearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1={w / 2 - across * reach}
          y1={h / 2 - down * reach}
          x2={w / 2 + across * reach}
          y2={h / 2 + down * reach}
        >
          {look.outlineStops.map(([at, rgb, opacity]) => (
            <Stop
              key={at}
              offset={at}
              stopColor={`rgb(${rgb})`}
              stopOpacity={opacity}
            />
          ))}
        </LinearGradient>
      </Defs>
      <Rect
        x={0.5}
        y={0.5}
        width={w - 1}
        height={h - 1}
        rx={GLASS_RADIUS - 0.5}
        fill="none"
        stroke={`url(#${id})`}
      />
    </Svg>
  );
}

/** Its readings are old: the widget fades behind the fog. */
function Fog({ look, on }: { look: StageLook; on: boolean }) {
  return (
    <Animated.View
      aria-hidden={!on}
      style={[
        StyleSheet.absoluteFill,
        styles.fog,
        look.glassFog,
        GLASS_FOG,
        { opacity: on ? 1 : 0 },
      ]}
    >
      <View style={[styles.fogLabel, { backgroundColor: look.fogPlate }]}>
        <Text style={[styles.fogText, { color: look.text }]}>
          ◷ {say('stale_label')}
        </Text>
      </View>
    </Animated.View>
  );
}

export default function Glass({
  look,
  scale,
  named,
  entering,
}: {
  look: StageLook;
  scale: number;
  /** Its name stands over it. */
  named: boolean;
  /** The car has just taken it. */
  entering: boolean;
}) {
  const widget = useWidget();
  const { name, size, stale } = useBuilder(
    useShallow(s => ({
      name: s.doc.name,
      size: s.doc.size,
      stale: isStale(s),
    })),
  );
  useFrames();
  const { w, h } = widget;
  return (
    <Animated.View style={[{ width: w, height: h }, entering && GLASS_IN]}>
      <View style={[StyleSheet.absoluteFill, styles.round, look.glassShadow]} />
      <View style={[StyleSheet.absoluteFill, styles.round, styles.clip]}>
        <View style={[StyleSheet.absoluteFill, look.glassBody]} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            GLASS_FOG,
            { opacity: stale ? 0.38 : 1 },
            stale && FADED,
          ]}
        >
          <Svg width={w} height={h}>
            <Drawing widget={widget} />
          </Svg>
        </Animated.View>
        <View style={[StyleSheet.absoluteFill, styles.round, look.glassFront]}>
          <Outline w={w} h={h} look={look} />
        </View>
        <Fog look={look} on={stale} />
        {entering && (
          <Animated.View style={[styles.light, look.glassLight, GLASS_LIGHT]} />
        )}
      </View>
      <Selection widget={widget} scale={scale} />
      {named && (
        <Text
          style={[
            styles.name,
            ONE_LINE,
            { color: look.text2, writingDirection: isRtl() ? 'rtl' : 'ltr' },
          ]}
        >
          {say('badge', {
            name: name || say('untitled'),
            size: sizeLabel(size),
            w,
            h,
          })}
        </Text>
      )}
    </Animated.View>
  );
}

/** However long it is. */
const ONE_LINE: object = { whiteSpace: 'nowrap' };
const FADED = { filter: 'saturate(0.08)' } as ViewStyle;

const styles = StyleSheet.create({
  round: { borderRadius: GLASS_RADIUS },
  clip: { overflow: 'hidden' },
  fog: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingBottom: 12,
  },
  fogLabel: {
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: 999,
  },
  fogText: { fontSize: 15, fontWeight: '600' },
  light: {
    position: 'absolute',
    top: '-30%',
    bottom: '-30%',
    left: 0,
    width: '42%',
  },
  name: {
    position: 'absolute',
    top: -26,
    left: 4,
    fontSize: 11.5,
    fontWeight: '600',
  },
});
