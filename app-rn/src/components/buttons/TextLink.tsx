// Shared: a link inside a sentence. `text` holds {link} where it goes.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

export default function TextLink({
  text,
  link,
  onPress,
}: {
  text: string;
  link: string;
  onPress: () => void;
}) {
  const t = useWebTokens();
  const [before, after = ''] = text.split('{link}');
  return (
    <Text
      style={{
        color: t.onSurfaceVariant,
        fontSize: sizes.fs.label,
        lineHeight: sizes.fs.label * 1.5,
      }}
    >
      {before}
      <Text
        accessibilityRole="link"
        onPress={onPress}
        style={[styles.link, { color: t.primary }]}
      >
        {link}
      </Text>
      {after}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
});
