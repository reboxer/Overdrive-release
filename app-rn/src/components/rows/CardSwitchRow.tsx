// Car: a card's row that is a switch: an icon, a title with its description, and the switch.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import type { IconName } from '@generated/icons';
import Icon from '@components/icons/Icon';
import { M3Switch } from '@components/forms/M3SwitchRow';

export default function CardSwitchRow({
  icon,
  title,
  desc,
  value,
  onChange,
  disabled = false,
}: {
  icon?: IconName;
  title: string;
  desc: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={[styles.row, disabled && styles.off]}
    >
      {icon && <Icon name={icon} size={24} color={t.primary} />}
      <View style={styles.words}>
        <Text style={[m3.titleMedium, { color: t.onSurface }]}>{title}</Text>
        <Text
          style={[m3.bodySmall, styles.desc, { color: t.onSurfaceVariant }]}
        >
          {desc}
        </Text>
      </View>
      <M3Switch value={value} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20 },
  off: { opacity: 0.5 },
  words: { flex: 1 },
  desc: { marginTop: 2 },
});
