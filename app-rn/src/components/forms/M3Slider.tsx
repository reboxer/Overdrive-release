// Car: a Material slider (com.google.android.material.slider.Slider): 4dp track, the active part in primary,
// a 20dp thumb, the rest of the track in primary at 24%. onChange runs while dragging, onRelease once when the finger lifts (onStopTrackingTouch).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { PLACED } from '@theme/sides';
import SliderInput from './SliderInput';
import { percent, type SliderProps } from './sliderTypes';

const THUMB = 20;

export default function M3Slider(props: SliderProps) {
  const t = useTheme();
  const { value, min, max, disabled } = props;
  return (
    <View style={[styles.box, PLACED, disabled && styles.dim]}>
      <View
        style={[styles.rail, { backgroundColor: t.surfaceContainerHighest }]}
      />
      <View pointerEvents="none" style={styles.ends}>
        <View
          style={[
            styles.active,
            { width: percent(value, min, max), backgroundColor: t.primary },
          ]}
        />
      </View>
      <SliderInput {...props} thumb={THUMB} color={t.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 48, justifyContent: 'center' },
  dim: { opacity: 0.38 },
  rail: {
    height: 4,
    borderRadius: 2,
    marginHorizontal: THUMB / 2,
    opacity: 0.24,
  },
  ends: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    marginHorizontal: THUMB / 2,
  },
  active: { height: 4, borderRadius: 2 },
});
