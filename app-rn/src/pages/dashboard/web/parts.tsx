// Browser: the small pieces the Dashboard's cards share.
import { isRtl, startSide } from '@theme/sides';
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import Toggle, { type ToggleProps } from '@components/forms/Toggle';
import Loop from '@components/motion/Loop';
import { SOC_FILL, SOC_SWEEP, STILL } from '@components/motion/motion';
import { clamp } from '@lib/values';
import {
  FuelIcon,
  GripVerticalIcon,
  LockIcon,
  ZapIcon,
} from '@components/icons/lucide';
import { tr } from '@i18n/useT';
import { gradient, useTile } from '@theme/surface';
import { usePageColors } from '@theme/colors';
import { Slack, useCell } from './CardGrid';
import { TOUCH, useDashColors, useDashSize, type Press } from './look';

export const ICON = {
  lock: LockIcon,
  bolt: ZapIcon,
  fuel: FuelIcon,
};

/** A card of the grid. Its content says with a <Slack /> where it stretches; else it does at the bottom. */
export function DashCard({
  face,
  stretches = false,
  style,
  children,
}: {
  /** Over the card's usual face. */
  face?: ViewStyle;
  stretches?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const tile = useTile();
  const { pad, radius } = useDashSize();
  const { height, measure } = useCell();
  return (
    <View
      onLayout={e => measure('card', e.nativeEvent.layout.height)}
      style={[
        tile,
        face,
        { minHeight: height, padding: pad, borderRadius: radius },
        style,
      ]}
    >
      {children}
      {!stretches && <Slack />}
    </View>
  );
}

const PLAIN = /^\d+(\.\d+)?$/;

/** Counts from the last number to the new one. */
function Counted({ to }: { to: string }) {
  const [shown, setShown] = useState(to);
  const now = useRef(to);
  useEffect(() => {
    const show = (v: string) => {
      now.current = v;
      setShown(v);
    };
    const from = now.current;
    if (from === to) return;
    if (!PLAIN.test(from) || !PLAIN.test(to) || document.hidden || STILL)
      return show(to);
    const decimals = (to.split('.')[1] ?? '').length;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(at) {
      const p = clamp((at - start) / 600, 0, 1);
      const v = +from + (+to - +from) * (1 - (1 - p) ** 3);
      show(p < 1 ? v.toFixed(decimals) : to);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{shown}</>;
}

/** A value with its units set smaller: "72%", "3h 5m", "58% · 640 km". */
export function Figure({
  text,
  count,
  style,
  unit,
}: {
  text: string;
  count?: boolean;
  style?: StyleProp<TextStyle>;
  /** The units' size and the room before them. */
  unit: TextStyle;
}) {
  const { onSurfaceVariant } = usePageColors();
  const parts = /^[~+]?\d/.test(text)
    ? text.match(/[~+]?\d[\d.,\s]*|[^\d]+/g) ?? [text]
    : null;
  return (
    <Text style={[styles.figure, { textAlign: startSide() }, style]}>
      {parts?.map((part, i) => {
        if (!/\d/.test(part))
          return (
            <Text
              key={i}
              style={[
                styles.unit,
                // Its own, or the number's would push the line taller.
                { color: onSurfaceVariant, lineHeight: unit.fontSize },
                unit,
              ]}
            >
              {part.trim()}
            </Text>
          );
        const number = part.trim();
        return (
          <React.Fragment key={i}>
            {i > 0 && ' '}
            {count ? <Counted to={number} /> : number}
          </React.Fragment>
        );
      }) ?? text}
    </Text>
  );
}

/** A bar filled to `percent`. */
export function Bar({
  percent,
  height,
  face,
  sweep = false,
  style,
}: {
  percent: number;
  height: number;
  /** The filled part. */
  face: ViewStyle;
  /** A light runs along it. */
  sweep?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = usePageColors();
  return (
    <View
      aria-hidden
      style={[
        styles.clip,
        { height, borderRadius: height / 2, backgroundColor: t.wellStrong },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.clip,
          {
            height,
            borderRadius: height / 2,
            width: `${clamp(percent, 0, 100)}%`,
          },
          face,
          SOC_FILL,
        ]}
      >
        {sweep && <Loop motion={SOC_SWEEP} style={styles.sweep} />}
      </Animated.View>
    </View>
  );
}

export function CardHead({
  kicker,
  title,
  start,
  end,
  style,
}: {
  kicker: string;
  title: string;
  start?: React.ReactNode;
  end?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = usePageColors();
  return (
    <View style={[styles.head, style]}>
      {start}
      <View style={styles.fill}>
        <Text style={[styles.kicker, { color: t.onSurfaceVariant }]}>
          {kicker}
        </Text>
        <Text
          role="heading"
          aria-level={2}
          style={[styles.title, { color: t.onSurface }]}
        >
          {title}
        </Text>
      </View>
      {end}
    </View>
  );
}

/** What moves its card to another place. */
export function Grip() {
  const t = useDashColors();
  const { grip } = useCell();
  const [over, setOver] = useState(false);
  return (
    <View
      {...grip}
      role="button"
      aria-label={tr('dashboard.drag_to_reorder')}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      style={[styles.grip, over && { backgroundColor: t.hover }]}
    >
      <LineIcon icon={GripVerticalIcon} size={18} color={t.onSurfaceVariant} />
    </View>
  );
}

/** Children in rows of these many equal parts. */
export function Rows({
  of,
  gap,
  first = 1,
  children,
}: {
  of: number[];
  gap: number;
  /** How wide the first one of a row is beside the others. */
  first?: number;
  children: React.ReactNode[];
}) {
  let from = 0;
  return (
    <View style={{ gap }}>
      {of.map((n, r) => (
        <View key={r} style={[styles.row, { gap }]}>
          {children.slice(from, (from += n)).map((child, i) => (
            <View
              key={i}
              style={[styles.cell, i === 0 && first !== 1 && { flex: first }]}
            >
              {child}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Coloured words that lead somewhere. */
export function Link({
  label,
  size,
  icon,
  style,
  onPress,
}: {
  label: string;
  size: number;
  /** After the words. */
  icon?: LineArt;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  const { primary } = usePageColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.link, style]}
    >
      {({ hovered }: Press) => (
        <>
          <Text
            style={[
              styles.linkText,
              { color: primary, fontSize: size },
              hovered && styles.under,
            ]}
          >
            {label}
          </Text>
          {icon && (
            <View style={isRtl() && styles.mirrored}>
              <LineIcon icon={icon} size={16} color={primary} />
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}

/** The app's switch, at the size these cards have room for. */
export const MiniToggle = (props: ToggleProps) => (
  <View style={[styles.mini, { transformOrigin: isRtl() ? 'left' : 'right' }]}>
    <Toggle {...props} />
  </View>
);

/** Something that needs a look: the colour over the well. */
export const tinted = (well: string, tint: string): ViewStyle => ({
  backgroundColor: well,
  ...gradient(`linear-gradient(${tint}, ${tint})`),
});

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  clip: { overflow: 'hidden' },
  figure: { fontVariant: ['tabular-nums'] },
  unit: { fontWeight: '500', ...({ whiteSpace: 'nowrap' } as object) },
  sweep: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '40%',
    ...gradient(
      'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.45), transparent)',
    ),
  },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  kicker: {
    marginBottom: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 15.6,
  },
  title: { fontSize: 17, fontWeight: '600', lineHeight: 21.25 },
  grip: {
    width: TOUCH ? 44 : 40,
    height: TOUCH ? 44 : 40,
    marginVertical: -8,
    marginStart: 12,
    marginEnd: -10,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    // A finger on it moves the card, not the page.
    ...({ cursor: 'grab', touchAction: 'none', userSelect: 'none' } as object),
  },
  row: { flexDirection: 'row' },
  cell: { flex: 1, minWidth: 0 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkText: { fontWeight: '600' },
  under: { textDecorationLine: 'underline' },
  mirrored: { transform: [{ scaleX: -1 }] },
  mini: {
    height: 32,
    justifyContent: 'center',
    transform: [{ scale: 0.8 }],
  },
});
