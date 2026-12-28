// Shared: the wide red button at the end of an opened row.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';

export default function DeleteButton({
  icon,
  label,
  font = sizes.fs.body,
  onPress,
}: {
  icon: LineArt;
  label: string;
  font?: number;
  onPress: () => void;
}) {
  const t = useWebTokens();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        { minHeight: sizes.button.height, backgroundColor: t.badSoft },
      ]}
    >
      <LineIcon icon={icon} size={18} color={t.bad} />
      <Text style={[styles.label, { color: t.bad, fontSize: font }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
  },
  label: { fontWeight: '600' },
});
