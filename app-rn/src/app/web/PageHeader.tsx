import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RouteDef } from '@app/navigation/types';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import ThemeButton from './ThemeButton';

/** Wide and rail layouts: the page's big title with its badges and the theme button. */
export default function PageHeader({ route }: { route: RouteDef }) {
  const t = useTheme().web;
  if (!route.webTitle) return null;
  return (
    <View style={styles.header}>
      <Text numberOfLines={1} style={[styles.title, { color: t.text }]}>
        {tr(route.webTitle)}
      </Text>
      <View style={styles.actions}>
        {route.webBadges?.()}
        <ThemeButton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 77,
    paddingTop: 17,
    paddingHorizontal: 24,
    paddingBottom: 10,
  },
  title: { flex: 1, fontSize: 30, fontWeight: '700', lineHeight: 40 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
