// Car: one of the Diagnostics page's Tools.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { useSpot } from '@hooks/spots';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import { RADIUS } from './layout';

export default function ToolCard({
  icon,
  title,
  summary,
  onPress,
  spot,
}: {
  icon: IconName;
  title: string;
  summary?: string;
  onPress?: () => void;
  spot?: string;
}) {
  const t = useTheme();
  const ref = useSpot(spot);
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: t.outlineVariant }}
      style={[styles.card, { backgroundColor: t.surfaceContainerHigh }]}
    >
      <Icon name={icon} color={t.onSurfaceVariant} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: t.onSurface }]}>{tr(title)}</Text>
        {summary && (
          <Text
            style={[
              m3.bodySmall,
              styles.summary,
              { color: t.onSurfaceVariant },
            ]}
          >
            {tr(summary)}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
    padding: 20,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  text: { flex: 1 },
  title: { fontSize: 14, lineHeight: 20, letterSpacing: 0.1, ...medium },
  summary: { marginTop: 3 },
});
