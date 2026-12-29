// Shared: the circle of whatever is loading or under way.
import React from 'react';
import {
  ActivityIndicator,
  type ActivityIndicatorProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { LOADER_IN } from '@components/motion/motion';
import { useWebTokens } from '@theme/webTokens';

export default function Spinner({
  style,
  instant = false,
  ...rest
}: Omit<ActivityIndicatorProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** For something just pressed or a picture that stopped: at once, not after a moment. */
  instant?: boolean;
}) {
  const { primary } = useWebTokens();
  return (
    <Animated.View style={[style, !instant && LOADER_IN]}>
      <ActivityIndicator color={primary} {...rest} />
    </Animated.View>
  );
}
