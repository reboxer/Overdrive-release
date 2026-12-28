import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import logoDark from '../../../assets/app-icon-glyph-dark.webp';
import logoLight from '../../../assets/app-icon-glyph-light.webp';
import type { RouteDef } from '@app/navigation/types';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import LineIcon from '@components/icons/LineIcon';
import { WEB_ICONS } from './icons';
import ThemeButton from './ThemeButton';
import { useWebChrome } from './WebChrome';
import { useColorScheme } from '@theme/scheme';

interface Props {
  route: RouteDef;
  /** One of the bottom bar's pages: the app mark leads instead of Back. */
  primary: boolean;
  onBack: () => void;
}

/** Phone layout: lead button, page name, search and theme. */
export default function MobileHeader({ route, primary, onBack }: Props) {
  const t = useTheme().web;
  const { openSearch } = useWebChrome();
  const logo = useColorScheme() === 'light' ? logoLight : logoDark;
  return (
    <View style={styles.header}>
      <Pressable onPress={primary ? undefined : onBack} style={styles.lead}>
        {primary ? (
          <Image source={{ uri: logo }} style={styles.mark} />
        ) : (
          <LineIcon icon={WEB_ICONS.back} size={24} color={t.text} />
        )}
      </Pressable>
      <Text numberOfLines={1} style={[styles.title, { color: t.text }]}>
        {tr(route.navLabel)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('common.search')}
        onPress={openSearch}
        style={styles.search}
      >
        <LineIcon icon={WEB_ICONS.search} size={22} color={t.text} />
      </Pressable>
      <ThemeButton plain />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 73,
    paddingVertical: 12,
    paddingStart: 10,
    paddingEnd: 16,
  },
  lead: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: 32, height: 32 },
  title: {
    flex: 1,
    paddingHorizontal: 8,
    marginStart: 4,
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
  },
  search: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
