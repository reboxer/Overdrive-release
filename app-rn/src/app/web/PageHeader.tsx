import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RouteDef } from '@app/navigation/types';
import { tr } from '@i18n/useT';
import { usePageTitle } from '@hooks/pageTitle';
import ThemeButton from './ThemeButton';
import { usePageColors } from '@theme/colors';

/** Wide and rail layouts: the page's big title with its badges and the theme button. */
export default function PageHeader({ route }: { route: RouteDef }) {
  const t = usePageColors();
  const own = usePageTitle(route.id);
  if (!route.webTitle) return null;
  return (
    <View style={styles.header}>
      <View style={styles.words}>
        <Text numberOfLines={1} style={[styles.title, { color: t.onSurface }]}>
          {own ?? tr(route.webTitle)}
        </Text>
        {route.webSubtitle && (
          <Text style={[styles.subtitle, { color: t.onSurfaceVariant }]}>
            {tr(route.webSubtitle)}
          </Text>
        )}
      </View>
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
  words: { flex: 1 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  title: { fontSize: 30, fontWeight: '700', lineHeight: 40 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
