// Browser: a line of text with a button after it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';

export default function InfoBar({
  text,
  action,
  onPress,
}: {
  text: string;
  action: string;
  onPress: () => void;
}) {
  const t = useWebTokens();
  return (
    <View style={[styles.bar, { backgroundColor: t.cssWell }]}>
      <Text
        style={[
          styles.text,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {text}
      </Text>
      <WButton secondary label={action} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
});
