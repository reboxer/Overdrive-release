// Car: a tappable settings card row (SettingsRow.Inner): icon, title, one line under it, chevron.
// With href and no onPress it opens the page in the car's browser.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openUrl } from '@platform/openUrl';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { ActionRowProps } from './actionRowTypes';
import Card from '@components/cards/Card';

export default function ActionRow({
  icon,
  title,
  value,
  accent = false,
  mono = false,
  onPress,
  href,
}: ActionRowProps) {
  const t = useTheme();
  const press = onPress ?? (href ? () => openUrl(href) : undefined);
  const ink = accent ? t.onPrimaryContainer : t.onSurface;
  const sub = accent ? t.onPrimaryContainer : t.onSurfaceVariant;
  return (
    <Card accent={accent}>
      <Pressable
        accessibilityRole="button"
        onPress={press}
        android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
        style={styles.row}
      >
        <Icon
          name={icon.car}
          size={24}
          color={accent ? t.onPrimaryContainer : t.primary}
        />
        <View style={styles.copy}>
          <Text style={[m3.titleMedium, { color: ink }]}>{title}</Text>
          <Text
            style={[
              m3.bodySmall,
              styles.value,
              { color: sub },
              accent && styles.soft,
              mono && styles.mono,
            ]}
          >
            {value}
          </Text>
        </View>
        <Icon
          name="chevron_right"
          size={20}
          color={accent ? t.onPrimaryContainer : t.onSurfaceVariant}
        />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    padding: 20,
  },
  copy: { flex: 1, marginStart: 16 },
  value: { marginTop: 2 },
  soft: { opacity: 0.85 },
  mono: { fontFamily: 'monospace' },
});
