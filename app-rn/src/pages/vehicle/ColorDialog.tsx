// Shared: picking any colour: saturation and brightness on a square, the hue below it, or typed as hex.
import React, { useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { tr } from '@i18n/useT';
import { formDialog } from '@components/dialog/formDialog';
import SliderTrack from '@components/forms/SliderTrack';
import TextInputField from '@components/forms/TextInputField';
import { useWebTokens } from '@theme/webTokens';
import { PLACED } from '@theme/sides';
import { clamp } from '@lib/values';

interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** #RRGGBB from 3 or 6 digits, with or without the #; null when it isn't a colour. */
function toHex(text: string): string | null {
  const raw = text.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(raw))
    return `#${raw.replace(/./g, '$&$&')}`.toUpperCase();
  return /^[0-9a-f]{6}$/i.test(raw) ? `#${raw}`.toUpperCase() : null;
}

function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function fromHsv({ h, s, v }: Hsv): string {
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    const c = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${part(5)}${part(3)}${part(1)}`.toUpperCase();
}

const HUES = [0, 60, 120, 180, 240, 300, 360].map(h =>
  fromHsv({ h: h % 360, s: 1, v: 1 }),
);
const unit = (n: number) => clamp(n, 0, 1);

function Square({ hsv, onPick }: { hsv: Hsv; onPick: (c: Hsv) => void }) {
  const [size, setSize] = useState({ w: 1, h: 1 });
  const live = React.useRef({ hsv, onPick, size });
  live.current = { hsv, onPick, size };
  const [start] = React.useState(() => ({ x: 0, y: 0 }));
  const [pan] = React.useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        start.x = e.nativeEvent.locationX;
        start.y = e.nativeEvent.locationY;
        pick(0, 0);
      },
      onPanResponderMove: (_, g) => pick(g.dx, g.dy),
    }),
  );
  function pick(dx: number, dy: number) {
    const now = live.current;
    now.onPick({
      h: now.hsv.h,
      s: unit((start.x + dx) / now.size.w),
      v: 1 - unit((start.y + dy) / now.size.h),
    });
  }
  return (
    <View
      {...pan.panHandlers}
      accessibilityRole="adjustable"
      accessibilityLabel={tr('vehicle.color_custom')}
      accessibilityValue={{ text: fromHsv(hsv) }}
      onLayout={e =>
        setSize({
          w: e.nativeEvent.layout.width || 1,
          h: e.nativeEvent.layout.height || 1,
        })
      }
      style={[styles.square, PLACED]}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="sat" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="1" stopColor={fromHsv({ h: hsv.h, s: 1, v: 1 })} />
            </LinearGradient>
            <LinearGradient id="dark" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000000" stopOpacity={0} />
              <Stop offset="1" stopColor="#000000" stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sat)" />
          <Rect width="100%" height="100%" fill="url(#dark)" />
        </Svg>
        <View
          style={[
            styles.thumb,
            {
              left: hsv.s * size.w - 9,
              top: (1 - hsv.v) * size.h - 9,
              backgroundColor: fromHsv(hsv),
            },
          ]}
        />
      </View>
    </View>
  );
}

interface Values {
  hsv: Hsv;
  hex: string;
}

/** Keeps the hue of a grey, which has none of its own. */
const pickHex = (hex: string, before?: Hsv): Values => {
  const next = toHsv(hex);
  return {
    hex,
    hsv: next.s < 0.001 && before ? { ...next, h: before.h } : next,
  };
};

function Picker({
  values: { hsv, hex },
  change,
  presets,
}: {
  values: Values;
  change: (c: Partial<Values>) => void;
  presets: { hex: string; name: string }[];
}) {
  const t = useWebTokens();
  const shown = toHex(hex);
  const pick = (next: Hsv) => change({ hsv: next, hex: fromHsv(next) });
  return (
    <View style={styles.picker}>
      <Square hsv={hsv} onPick={pick} />
      <SliderTrack
        label={tr('vehicle.color_custom')}
        min={0}
        max={359}
        value={Math.round(hsv.h)}
        ramp={HUES}
        onChange={h => pick({ ...hsv, h })}
      />
      <View style={styles.row}>
        <View
          style={[
            styles.preview,
            {
              backgroundColor: shown ?? 'transparent',
              borderColor: t.outlineVariant,
            },
          ]}
        />
        <TextInputField
          stretch
          label="#RRGGBB"
          value={hex}
          maxLength={7}
          invalid={!shown}
          onChangeText={text => {
            const typed = toHex(text);
            change({
              ...(typed && { hsv: pickHex(typed, hsv).hsv }),
              hex: text,
            });
          }}
        />
      </View>
      {presets.length > 0 && (
        <View style={styles.row}>
          {presets.map(p => (
            <Pressable
              key={p.hex}
              accessibilityRole="button"
              accessibilityLabel={p.name}
              accessibilityState={{ selected: p.hex === shown }}
              onPress={() => change(pickHex(p.hex))}
              style={[
                styles.cell,
                {
                  backgroundColor: p.hex,
                  borderColor: p.hex === shown ? t.primary : t.outlineVariant,
                },
                p.hex === shown && styles.chosen,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

/** The chosen colour as #RRGGBB, or null when it was cancelled. */
export async function askColor(
  title: string,
  from: string,
  presets: { hex: string; name: string }[] = [],
): Promise<string | null> {
  let picked: string | null = null;
  const done = await formDialog<Values>({
    title,
    initial: pickHex(toHex(from) ?? '#FFFFFF'),
    confirmLabel: tr('common.apply'),
    render: (values, change) => (
      <Picker values={values} change={change} presets={presets} />
    ),
    submit: ({ hex }) => (picked = toHex(hex)) !== null,
  });
  return done ? picked : null;
}

const styles = StyleSheet.create({
  picker: { gap: 14 },
  square: { height: 150, borderRadius: 12, overflow: 'hidden' },
  thumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  preview: { width: 44, height: 44, borderRadius: 12, borderWidth: 1 },
  cell: { flex: 1, height: 40, borderRadius: 10, borderWidth: 1 },
  chosen: { borderWidth: 3 },
});
