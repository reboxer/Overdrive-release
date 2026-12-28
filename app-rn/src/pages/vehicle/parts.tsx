// Shared: the tiles, steppers, segments and blocks the vehicle control panels are built from.
import React, { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import PillTabs from '@components/buttons/PillTabs';
import { ICON } from './icons';

/** Taps closer together than this are one: a command is never sent twice by a double tap. */
const REPEAT_MS = 500;
function useOnce(run?: () => void) {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    if (now - last.current < REPEAT_MS) return;
    last.current = now;
    run?.();
  };
}

export function Tiles({ children }: { children: React.ReactNode }) {
  return <View style={styles.tiles}>{children}</View>;
}

interface TileProps {
  icon: LineArt;
  label: string;
  /** Read aloud when the label is short. */
  title?: string;
  on?: boolean;
  /** Seat heating and cooling: 1-3 dots in their own colour. */
  level?: number;
  tone?: 'heat' | 'cool' | 'danger';
  disabled?: boolean;
  /** Needs something that isn't connected; a tap says what. */
  muted?: boolean;
  pending?: boolean;
  onPress?: () => void;
}

function useTileLook(p: TileProps) {
  const t = useWebTokens();
  const lit = p.on || !!p.level;
  if (p.disabled || p.muted)
    return {
      t,
      lit: lit && !p.disabled,
      fg: t.onSurfaceVariant,
      bg: 'transparent',
      chip: 'transparent',
      glyph: t.onSurfaceVariant,
    };
  if (lit) {
    const [fg, bg] =
      p.tone === 'heat'
        ? [t.danger, t.dangerBg]
        : p.tone === 'cool'
        ? [t.tertiary, t.tertiarySoft]
        : [t.primary, t.primarySoft];
    return { t, lit, fg, bg, chip: fg, glyph: t.onPrimary };
  }
  return {
    t,
    lit,
    fg: t.onSurface,
    bg: p.tone === 'danger' ? t.dangerBg : t.cssWell,
    chip: p.tone === 'danger' ? t.dangerBg : t.cssWell2,
    glyph: t.onSurface,
  };
}

function TileFace(p: TileProps) {
  const look = useTileLook(p);
  return (
    <>
      {look.lit && (
        <View style={styles.dots}>
          {Array.from({ length: p.level || 1 }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: look.fg }]} />
          ))}
        </View>
      )}
      <View style={[styles.chip, { backgroundColor: look.chip }]}>
        <LineIcon icon={p.icon} size={20} color={look.glyph} />
      </View>
      <Text style={[styles.tileText, { color: look.fg }]}>{p.label}</Text>
    </>
  );
}

export function Tile(p: TileProps) {
  const { t, bg } = useTileLook(p);
  const press = useOnce(p.onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.title ?? p.label}
      accessibilityState={{
        disabled: p.disabled,
        selected: !!(p.on || p.level),
      }}
      disabled={p.disabled || p.pending}
      onPress={press}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: bg },
        (p.disabled || p.muted) && {
          borderColor: t.outlineVariant,
          borderStyle: p.disabled ? 'solid' : 'dashed',
        },
        p.pending && styles.pending,
        pressed && styles.pressed,
      ]}
    >
      <TileFace {...p} />
    </Pressable>
  );
}

const HOLD_MS = 650;

/** A tap does one thing, a hold another; the tile fills while it is held. */
export function HoldTile({ onHold, ...p }: TileProps & { onHold: () => void }) {
  const { t, bg } = useTileLook(p);
  const [fill] = useState(() => new Animated.Value(0));
  const [armed, setArmed] = useState(false);
  const held = useRef(false);
  const tap = useOnce(p.onPress);
  const hold = useOnce(onHold);
  const empty = () => {
    fill.stopAnimation();
    fill.setValue(0);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.title ?? p.label}
      accessibilityState={{ disabled: p.disabled }}
      accessibilityActions={[{ name: 'longpress', label: p.title }]}
      onAccessibilityAction={onHold}
      disabled={p.disabled}
      delayLongPress={HOLD_MS}
      onPressIn={() => {
        held.current = false;
        fill.setValue(0);
        Animated.timing(fill, {
          toValue: 1,
          duration: HOLD_MS,
          useNativeDriver: false,
        }).start();
      }}
      onPressOut={empty}
      onLongPress={() => {
        held.current = true;
        empty();
        setArmed(true);
        setTimeout(() => setArmed(false), 400);
        hold();
      }}
      onPress={() => !held.current && tap()}
      style={[
        styles.tile,
        styles.clip,
        { backgroundColor: bg },
        p.disabled && { borderColor: t.outlineVariant, borderStyle: 'solid' },
        armed && { borderColor: t.primary, borderStyle: 'solid' },
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            backgroundColor: t.secondaryContainer,
            height: fill.interpolate({
              inputRange: [0, 1],
              outputRange: ['0%', '100%'],
            }),
          },
        ]}
      />
      <TileFace {...p} />
    </Pressable>
  );
}

export function RoundButton({
  icon,
  label,
  onPress,
  disabled,
  fill,
}: {
  icon: LineArt;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  fill?: boolean;
}) {
  const t = useWebTokens();
  const press = useOnce(onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        styles.round,
        fill && { backgroundColor: t.cssWell },
        pressed && { backgroundColor: t.cssWell2 },
        disabled && styles.off,
      ]}
    >
      <LineIcon icon={icon} size={18} color={t.onSurface} />
    </Pressable>
  );
}

export function Readout({ text, small }: { text: string; small?: boolean }) {
  const t = useWebTokens();
  return (
    <Text
      style={[
        styles.readout,
        small
          ? { color: t.primary, fontSize: sizes.fs.body }
          : { color: t.onSurface, fontSize: sizes.fs.title },
      ]}
    >
      {text}
    </Text>
  );
}

/** Less, the value, more. */
export function Stepper({
  title,
  less,
  more,
  onStep,
  disabled,
  children,
}: {
  title: string;
  less: string;
  more: string;
  onStep: (by: 1 | -1) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.stepBlock}>
      <Text
        style={[
          styles.small,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {title}
      </Text>
      <View style={[styles.stepper, { backgroundColor: t.cssWell }]}>
        <RoundButton
          icon={ICON.minus}
          label={less}
          disabled={disabled}
          onPress={() => onStep(-1)}
        />
        {children}
        <RoundButton
          icon={ICON.plus}
          label={more}
          disabled={disabled}
          onPress={() => onStep(1)}
        />
      </View>
    </View>
  );
}

/** One of a few, in one pill. */
export function Segments<V extends string | number>({
  fill = false,
  ...props
}: Pick<
  React.ComponentProps<typeof PillTabs<V>>,
  'options' | 'value' | 'onChange' | 'disabled' | 'label'
> & {
  /** Shares the row's whole width. */
  fill?: boolean;
}) {
  const t = useWebTokens();
  return (
    <PillTabs
      {...props}
      plain
      equal={fill}
      stretch={fill}
      height={44}
      padH={fill ? 6 : 16}
      pad={2}
      font={sizes.fs.label}
      back={t.cssWell2}
    />
  );
}

/** A pill that is pressed in while it is on, or a plain or main action. */
export function PillButton({
  label,
  title,
  on,
  main,
  disabled,
  muted,
  pending,
  onPress,
}: {
  label: string;
  title?: string;
  on?: boolean;
  main?: boolean;
  disabled?: boolean;
  muted?: boolean;
  pending?: boolean;
  onPress: () => void;
}) {
  const t = useWebTokens();
  const press = useOnce(onPress);
  const [bg, fg, line] = muted
    ? ['transparent', t.onSurfaceVariant, t.outlineVariant]
    : on
    ? [t.primarySoft, t.primary, t.primary]
    : main
    ? [t.primary, t.onPrimary, t.primary]
    : [t.cssWell2, t.onSurface, 'transparent'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title ?? label}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled || pending}
      onPress={press}
      style={[
        styles.pill,
        {
          backgroundColor: bg,
          borderColor: line,
          borderStyle: muted ? 'dashed' : 'solid',
        },
        disabled && styles.dim,
        pending && styles.pending,
      ]}
    >
      <Text style={[styles.strong, { color: fg, fontSize: sizes.fs.label }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Block({
  title,
  aside,
  divider,
  children,
}: {
  title?: string;
  /** At the end of the heading. */
  aside?: React.ReactNode;
  divider?: boolean;
  children?: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View
      style={[
        styles.block,
        divider && styles.ruled,
        { borderColor: t.hairline },
      ]}
    >
      {(title || aside) && (
        <View style={styles.head}>
          <Text
            style={[
              styles.strong,
              styles.grow,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {title}
          </Text>
          {aside}
        </View>
      )}
      {children}
    </View>
  );
}

/** A setting with its switch (.vc-safety-row). */
export function SwitchLine({
  name,
  desc,
  value,
  onChange,
  disabled,
}: {
  name: string;
  desc?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  const t = useWebTokens();
  return (
    <View style={[styles.line, { borderColor: t.hairline }]}>
      <View style={styles.grow}>
        <Text
          style={[
            styles.strong,
            { color: t.onSurface, fontSize: sizes.fs.label },
          ]}
        >
          {name}
        </Text>
        {!!desc && <Note text={desc} />}
      </View>
      <Toggle
        label={name}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
    </View>
  );
}

export function Note({
  text,
  tone,
  center,
}: {
  text: string;
  tone?: 'bad' | 'good';
  center?: boolean;
}) {
  const t = useWebTokens();
  return (
    <Text
      accessibilityLiveRegion={tone ? 'polite' : 'none'}
      style={[
        {
          color:
            tone === 'bad'
              ? t.bad
              : tone === 'good'
              ? t.primary
              : t.onSurfaceVariant,
          fontSize: sizes.fs.caption,
          lineHeight: sizes.fs.caption * 1.4,
        },
        center && styles.center,
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  tile: {
    minWidth: 96,
    maxWidth: 160,
    minHeight: 76,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  clip: { overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  chip: { padding: 8, borderRadius: 12, marginBottom: 6 },
  tileText: {
    fontSize: sizes.fs.label,
    lineHeight: sizes.fs.label * 1.2,
    fontWeight: '600',
    textAlign: 'center',
  },
  dots: {
    position: 'absolute',
    top: 8,
    end: 8,
    flexDirection: 'row',
    gap: 4,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pending: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.96 }] },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.38 },
  dim: { opacity: 0.45 },
  readout: {
    minWidth: 40,
    paddingHorizontal: 4,
    textAlign: 'center',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepBlock: { flexGrow: 1, minWidth: 150, maxWidth: 220, gap: 6 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    borderRadius: 24,
  },
  pill: {
    minWidth: 64,
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
  },
  block: { width: '100%', gap: 8 },
  ruled: { marginTop: 10, paddingTop: 10, borderTopWidth: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
  },
  grow: { flex: 1 },
  strong: { fontWeight: '600' },
  small: { fontWeight: '600' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  center: { textAlign: 'center' },
});
