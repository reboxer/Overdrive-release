// Shared: the open tab's cards; they rise into place each time another tab opens.
import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { TAB_IN } from '@components/motion/motion';

export default function TabPane({
  id,
  style,
  children,
}: {
  id: string | undefined;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <Animated.View key={id} style={[style, TAB_IN]}>
      {children}
    </Animated.View>
  );
}
