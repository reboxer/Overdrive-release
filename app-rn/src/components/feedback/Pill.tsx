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
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

export default function Pill({
  text,
  ink,
  back,
  dot,
  style,
  textStyle,
}: {
  text: string;
  /** Grey unless given. */
  ink?: string;
  back?: string;
  /** A dot of this colour before the words. */
  dot?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const t = useWebTokens();
  return (
    <View style={[styles.pill, { backgroundColor: back ?? t.cssWell2 }, style]}>
      {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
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
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontWeight: '600' },
});
