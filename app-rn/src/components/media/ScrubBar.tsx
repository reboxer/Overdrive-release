// Shared: a clip's position bar, with what happened when drawn behind it.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Sidecar } from '@api/endpoints/recordings';
import { PLACED } from '@theme/sides';
import SliderInput from '@components/forms/SliderInput';
import { percent } from '@components/forms/sliderTypes';

/** EventTimelineView's colours; the web player uses the same kinds. */
const EVENT_COLOR: Record<string, string> = {
  motion: 'rgba(136, 136, 136, 0.6)',
  person: 'rgba(255, 68, 68, 0.8)',
  car: 'rgba(68, 136, 255, 0.8)',
  bike: 'rgba(68, 204, 68, 0.8)',
  animal: 'rgba(168, 85, 247, 0.8)',
};
/** Motion first, so what was recognised is drawn over it. */
const rank = (type: string) => (type === 'motion' ? 0 : 1);

export interface Mark {
  at: number;
  color: string;
}

export default function ScrubBar({
  position,
  duration,
  sidecar,
  colors = EVENT_COLOR,
  marks = sidecar?.deterrents?.map(d => ({ at: d.tMs, color: '#FFB870' })),
  color,
  height,
  inset = 12,
  label,
  onSeek,
  onHold,
  onMove,
}: {
  position: number;
  duration: number;
  sidecar?: Sidecar | null;
  /** By kind of event. */
  colors?: Record<string, string>;
  /** Single moments; the deterrents, unless given. */
  marks?: Mark[];
  color: string;
  height: number;
  inset?: number;
  label: string;
  onSeek: (ms: number) => void;
  /** True while a finger is on it. */
  onHold?: (held: boolean) => void;
  /** Where the finger is meanwhile. */
  onMove?: (ms: number) => void;
}) {
  const [held, setHeld] = useState<number | null>(null);
  const known = duration > 0;
  const shown = held ?? position;
  const at = (ms: number) => percent(ms, 0, duration);
  const spans = [...(sidecar?.events ?? [])].sort(
    (a, b) => rank(a.type) - rank(b.type),
  );
  return (
    <View style={[styles.bar, PLACED, { height }]}>
      <View
        pointerEvents="none"
        style={[styles.ends, { marginHorizontal: inset }]}
      >
        {known &&
          spans.map((e, i) => (
            <View
              key={i}
              style={[
                styles.span,
                {
                  left: at(e.start),
                  width: percent(e.end - e.start, 0, duration),
                  backgroundColor: colors[e.type] ?? colors.motion,
                },
              ]}
            />
          ))}
        <View style={[styles.rail, styles.whole]} />
        <View
          style={[
            styles.rail,
            { width: known ? at(shown) : 0, backgroundColor: color },
          ]}
        />
        {known &&
          marks?.map((m, i) => (
            <View
              key={i}
              style={[
                styles.pin,
                { top: (height - BAND) / 2 - 4, left: at(m.at) },
                { backgroundColor: m.color },
              ]}
            />
          ))}
        <View
          style={[
            styles.thumb,
            { left: known ? at(shown) : 0, backgroundColor: color },
            held !== null && styles.thumbHeld,
          ]}
        />
      </View>
      <SliderInput
        value={shown}
        min={0}
        max={known ? duration : 1}
        step={known ? duration / STEPS : 1}
        disabled={!known}
        label={label}
        thumb={inset * 2}
        color="transparent"
        onStart={() => {
          setHeld(position);
          onHold?.(true);
        }}
        onChange={ms => {
          setHeld(ms);
          onMove?.(ms);
        }}
        onRelease={ms => {
          setHeld(null);
          onHold?.(false);
          onSeek(Math.round(ms));
        }}
      />
    </View>
  );
}

const STEPS = 1000;
const BAND = 16;

const styles = StyleSheet.create({
  bar: { flex: 1, justifyContent: 'center' },
  ends: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  span: {
    position: 'absolute',
    height: BAND,
    minWidth: 3,
    borderRadius: 2,
  },
  whole: { width: '100%' },
  rail: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.33)',
  },
  pin: {
    position: 'absolute',
    width: 6,
    height: 6,
    marginLeft: -3,
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
  },
  thumbHeld: { transform: [{ scale: 1.4 }] },
});
