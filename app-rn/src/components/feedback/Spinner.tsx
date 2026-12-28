// Shared: the circle of a page that is loading.
import React from 'react';
import {
  ActivityIndicator,
  type ActivityIndicatorProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { LOADER_IN } from '@components/motion/motion';

export default function Spinner({
  style,
  ...rest
}: Omit<ActivityIndicatorProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View style={[style, LOADER_IN]}>
      <ActivityIndicator {...rest} />
    </Animated.View>
  );
}
