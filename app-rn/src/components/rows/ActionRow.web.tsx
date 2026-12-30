// Browser: a link card (about.html .tier-card): line icon, title, one line under it, chevron.
// With href it is an <a> opening a new tab; without, a button.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import LineIcon from '@components/icons/LineIcon';
import type { ActionRowProps } from './actionRowTypes';
import { ChevronRightIcon } from '@components/icons/lucide';
import { usePageColors } from '@theme/colors';

export default function ActionRow({
  icon,
  title,
  value,
  accent = false,
  onPress,
  href,
  busy = false,
}: ActionRowProps) {
  const t = usePageColors();
  // react-native-web renders a View with href as <a>; RN's types don't know these props.
  const link = href
    ? { href, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } }
    : {};
  return (
    <Pressable
      accessibilityRole={href ? 'link' : 'button'}
      disabled={busy}
      onPress={onPress}
      {...(link as object)}
      // react-native-web adds `hovered` to the state; RN's types only know `pressed`.
      style={state => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return [
          styles.card,
          accent
            ? {
                backgroundColor: hovered
                  ? t.primarySoftHover
                  : t.primarySoftCard,
                borderColor: t.primaryRing,
              }
            : {
                backgroundColor: hovered ? t.wellStrong : t.well,
                borderColor: t.hairline,
              },
          busy && styles.busy,
        ];
      }}
    >
      <View style={styles.icon}>
        <LineIcon
          icon={icon.web}
          size={24}
          color={accent ? t.primary : t.onSurfaceVariant}
        />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: t.onSurface }]}>{title}</Text>
        <Text
          style={[
            styles.value,
            accent
              ? { color: t.onSurface, opacity: 0.85 }
              : { color: t.onSurfaceVariant },
          ]}
        >
          {value}
        </Text>
      </View>
      <LineIcon
        icon={ChevronRightIcon}
        size={18}
        color={accent ? t.primary : t.outline}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderRadius: 12,
  },
  busy: { opacity: 0.6 },
  icon: { marginEnd: 8 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '600', lineHeight: 19.5, marginBottom: 2 },
  value: { fontSize: 13, lineHeight: 18.2 },
});
