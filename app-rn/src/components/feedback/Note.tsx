// Shared: a line or two of small text that explains something.
import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';

export default function Note({
  text,
  tone = 'plain',
  small = false,
  boxed = false,
  spoken = false,
  selectable,
  style,
  children,
}: {
  text?: string;
  tone?: 'plain' | 'good' | 'warning' | 'bad';
  /** A caption instead of a label. */
  small?: boolean;
  /** On a patch of its own. */
  boxed?: boolean;
  /** Read aloud when it changes. */
  spoken?: boolean;
  selectable?: boolean;
  style?: StyleProp<TextStyle>;
  /** In place of the text, when it has links or marked words. */
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const fs = small ? sizes.fs.caption : sizes.fs.label;
  const color = {
    plain: t.onSurfaceVariant,
    good: t.online,
    warning: t.warning,
    bad: t.bad,
  }[tone];
  return (
    <Text
      accessibilityLiveRegion={spoken ? 'polite' : 'none'}
      selectable={selectable}
      style={[
        { color, fontSize: fs, lineHeight: fs * 1.5 },
        boxed && [styles.box, { backgroundColor: t.well }],
        style,
      ]}
    >
      {children ?? text}
    </Text>
  );
}

const styles = StyleSheet.create({
  box: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    overflow: 'hidden',
  },
});
