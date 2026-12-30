// Shared: a card that opens another page (.r-link-card): icon tile, title, description, chevron.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { ChevronRightIcon } from '@components/icons/lucide';
import { useTile } from '@theme/surface';

export default function LinkCard({
  icon,
  title,
  desc,
  onPress,
}: {
  icon: LineArt;
  title: string;
  desc: string;
  onPress: () => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          ...tile,
          minHeight: sizes.button.height > 48 ? 88 : 72,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: t.well }]}>
        <LineIcon icon={icon} size={20} color={t.onSurfaceVariant} />
      </View>
      <View style={styles.text}>
        <Text
          style={[
            styles.title,
            { color: t.onSurface, fontSize: sizes.fs.title },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.desc,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
          ]}
        >
          {desc}
        </Text>
      </View>
      <LineIcon icon={ChevronRightIcon} size={20} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  icon: {
    width: 40,
    height: 40,
    marginEnd: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0, marginEnd: 12 },
  title: { fontWeight: '600', lineHeight: 22 },
  desc: { marginTop: 2, lineHeight: 19 },
});
