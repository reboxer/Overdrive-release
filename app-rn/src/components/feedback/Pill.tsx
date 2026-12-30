// Shared: a word or two on a rounded patch of colour.
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type { CSSStyle } from 'react-native-reanimated';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import Dot from '@components/feedback/Dot';

export default function Pill({
  text,
  ink,
  back,
  dot,
  beat,
  style,
  textStyle,
}: {
  text: string;
  /** Grey unless given. */
  ink?: string;
  back?: string;
  /** A dot of this colour before the words. */
  dot?: string;
  /** How the dot beats. */
  beat?: CSSStyle<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const t = usePageColors();
  return (
    <View
      style={[styles.pill, { backgroundColor: back ?? t.wellStrong }, style]}
    >
      {dot && <Dot color={dot} motion={beat} />}
      <Text
        style={[
          styles.text,
          { color: ink ?? t.onSurfaceVariant, fontSize: sizes.fs.caption },
          textStyle,
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  text: { fontWeight: '600' },
});
