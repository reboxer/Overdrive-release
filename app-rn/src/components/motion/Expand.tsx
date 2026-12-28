// Shared: a card that opens: it grows to its content's height while its arrow turns (DashboardFragment's expand).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { EXPAND_HEIGHT, EXPAND_TURN } from './motion';
import Icon from '@components/icons/Icon';

/** As tall as its children, and moves there when they change. */
export function Grow({ children }: { children: React.ReactNode }) {
  const [height, setHeight] = useState<number>();
  return (
    <Animated.View style={[styles.clip, { height }, EXPAND_HEIGHT]}>
      <View
        collapsable={false}
        // Before it is measured it holds its own place.
        style={height !== undefined && styles.free}
        onLayout={e => setHeight(e.nativeEvent.layout.height)}
      >
        {children}
      </View>
    </Animated.View>
  );
}

export function Chevron({ open, color }: { open: boolean; color: string }) {
  return (
    <Animated.View
      style={[
        { transform: [{ rotate: open ? '180deg' : '0deg' }] },
        EXPAND_TURN,
      ]}
    >
      <Icon name="expand" size={24} color={color} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  free: { position: 'absolute', top: 0, left: 0, right: 0 },
});
