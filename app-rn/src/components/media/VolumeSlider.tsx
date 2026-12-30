// Browser: a player's volume, 0 to 1.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import SliderInput from '@components/forms/SliderInput';
import { percent } from '@components/forms/sliderTypes';
import { PLACED } from '@theme/sides';

const THUMB = 14;

export default function VolumeSlider({
  value,
  width,
  color,
  rail,
  label,
  onChange,
}: {
  value: number;
  width: number;
  color: string;
  /** The part behind the thumb that isn't filled. */
  rail: string;
  label: string;
  onChange: (volume: number) => void;
}) {
  return (
    <View style={[styles.box, PLACED, { width }]}>
      <View style={[styles.rail, { backgroundColor: rail }]}>
        <View
          style={[
            styles.fill,
            { width: percent(value, 0, 1), backgroundColor: color },
          ]}
        />
      </View>
      <SliderInput
        value={value}
        min={0}
        max={1}
        step={0.01}
        onChange={onChange}
        label={label}
        thumb={THUMB}
        color={color}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 32, justifyContent: 'center' },
  rail: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
});
