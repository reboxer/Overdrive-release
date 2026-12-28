// Car: Android's own slider without its track.
import React, { useState } from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import NativeSlider from '@react-native-community/slider';
import type { SliderInputProps } from './sliderTypes';

/** Android's padding beside the track. */
const EDGE = 16;

export default function SliderInput({
  value,
  min,
  max,
  step = 1,
  onChange,
  onRelease,
  onStart,
  disabled = false,
  label,
  thumb,
  color,
}: SliderInputProps) {
  const [touch] = useState(() => ({ down: false }));
  return (
    <NativeSlider
      value={value}
      minimumValue={min}
      maximumValue={max}
      step={step}
      disabled={disabled}
      // It turns itself around in Arabic; what is drawn behind it doesn't.
      inverted={I18nManager.isRTL}
      thumbSize={thumb}
      thumbTintColor={color}
      minimumTrackTintColor="transparent"
      maximumTrackTintColor="transparent"
      accessibilityLabel={label}
      onSlidingStart={() => {
        touch.down = true;
        onStart?.();
      }}
      onValueChange={v => {
        onChange?.(v);
        // A screen reader's step has no release of its own.
        if (!touch.down) onRelease?.(v);
      }}
      onSlidingComplete={v => {
        touch.down = false;
        onRelease?.(v);
      }}
      style={[StyleSheet.absoluteFill, { marginHorizontal: thumb / 2 - EDGE }]}
    />
  );
}
