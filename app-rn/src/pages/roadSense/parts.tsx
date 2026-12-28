// Shared: rows the RoadSense tabs repeat.
import { SliderRow } from '@components/rows/controlRows';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { say } from './roadSenseStore';

/** A slider that saves when it is let go; it falls back to `value` if that is refused. */
export function SavedSliderRow({
  text,
  desc,
  value,
  range: [min, max, step],
  format,
  onDrag,
  onSave,
  ends,
  disabled,
  last,
}: {
  text: string;
  desc?: string;
  value: number;
  range: readonly [number, number, number];
  format: (value: number) => string;
  onDrag?: (value: number) => void;
  onSave?: (value: number) => void;
  ends?: [string, string];
  disabled?: boolean;
  last?: boolean;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? value;
  return (
    <SliderRow
      name={text}
      desc={desc}
      last={last}
      value={shown}
      min={min}
      max={max}
      step={step}
      label={format(shown)}
      ends={ends}
      disabled={disabled}
      onChange={v => {
        if (onSave) setDrag(v);
        onDrag?.(v);
      }}
      onRelease={v => {
        setDrag(null);
        if (v !== value) onSave?.(v);
      }}
    />
  );
}

/** Cards that only matter while RoadSense is on. */
export function Gated({
  on,
  children,
}: {
  on: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      pointerEvents={on ? 'auto' : 'none'}
      style={[styles.cards, !on && styles.off]}
    >
      {children}
    </View>
  );
}

export function Buttons({ children }: { children: React.ReactNode }) {
  return <View style={styles.buttons}>{children}</View>;
}

export const percent = (v: number) => `${v}%`;
export const layoutOptions = () => [
  { value: 31, label: say('bs_layout_1025') },
  { value: 30, label: say('bs_layout_123') },
  { value: 29, label: say('bs_layout_88') },
];

const styles = StyleSheet.create({
  cards: { gap: 16 },
  off: { opacity: 0.45 },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
});
