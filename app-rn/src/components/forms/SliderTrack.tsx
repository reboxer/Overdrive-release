// Shared: the rail and thumb of a range slider (input type="range"); as wide as its style makes it.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import { PLACED } from '@theme/sides';
import SliderInput from './SliderInput';
import { percent, type SliderProps } from './sliderTypes';

interface Props extends SliderProps {
  onChange: (value: number) => void;
  /** A mark behind the thumb at this value. */
  tick?: number;
  /** Colours the rail runs through (a colour picker); the thumb is then an open ring. */
  ramp?: string[];
  style?: StyleProp<ViewStyle>;
}

export default function SliderTrack({ tick, ramp, style, ...props }: Props) {
  const { value, min, max, disabled } = props;
  const t = useWebTokens();
  const car = sizes.button.height > 48;
  const thumb = car ? 24 : 20;
  return (
    <View
      style={[
        styles.track,
        PLACED,
        { height: car ? 56 : 44 },
        style,
        disabled && styles.disabled,
      ]}
    >
      {ramp ? (
        <View
          pointerEvents="none"
          style={[styles.ramp, { borderColor: t.outlineVariant }]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="ramp" x1="0" x2="1" y1="0" y2="0">
                {ramp.map((c, i) => (
                  <Stop
                    key={i}
                    offset={i / Math.max(1, ramp.length - 1)}
                    stopColor={c}
                  />
                ))}
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#ramp)" />
          </Svg>
        </View>
      ) : (
        <View
          pointerEvents="none"
          style={[styles.rail, { backgroundColor: t.cssWell2 }]}
        />
      )}
      <View
        pointerEvents="none"
        style={[styles.ends, { marginHorizontal: thumb / 2 }]}
      >
        {tick !== undefined && (
          <View
            style={[
              styles.tick,
              {
                backgroundColor: t.onSurfaceVariant,
                left: percent(tick, min, max),
              },
            ]}
          />
        )}
        {ramp && (
          <View
            style={[
              styles.ring,
              {
                width: thumb,
                height: thumb,
                borderRadius: thumb / 2,
                marginLeft: -thumb / 2,
                borderColor: t.onSurface,
                left: percent(value, min, max),
              },
            ]}
          />
        )}
      </View>
      <SliderInput
        {...props}
        thumb={thumb}
        color={ramp ? 'transparent' : t.primary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  rail: { height: 6, borderRadius: 3 },
  ramp: { height: 28, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  ends: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 3 },
  tick: {
    position: 'absolute',
    width: 2,
    height: 18,
    marginLeft: -1,
    borderRadius: 1,
    opacity: 0.7,
  },
});
