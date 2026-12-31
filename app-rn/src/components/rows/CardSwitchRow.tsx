// Car: a row that is a switch: an icon, a title with its description, and the switch.
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import type { IconName } from '@components/icons/Icon';
import Icon from '@components/icons/Icon';
import { M3Switch } from '@components/forms/M3SwitchRow';

export default function CardSwitchRow({
  icon,
  title,
  desc,
  value,
  onChange,
  disabled = false,
  style,
  titleStyle = m3.titleMedium,
  descStyle = m3.bodySmall,
}: {
  icon?: IconName;
  title: string;
  /** More than one: each on a line of its own. */
  desc?: string | string[];
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  descStyle?: StyleProp<TextStyle>;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      android_ripple={t.ripple}
      style={[styles.row, style, disabled && styles.off]}
    >
      {icon && <Icon name={icon} size={24} color={t.primary} />}
      <View style={styles.words}>
        <Text style={[titleStyle, { color: t.onSurface }]}>{title}</Text>
        {[desc ?? []].flat().map(line => (
          <Text
            key={line}
            style={[descStyle, styles.desc, { color: t.onSurfaceVariant }]}
          >
            {line}
          </Text>
        ))}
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
