import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import logoDark from '@assets/app-icon-glyph-dark.webp';
import logoLight from '@assets/app-icon-glyph-light.webp';
import type { RouteDef } from '@app/navigation/types';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import { usePageTitle } from '@hooks/pageTitle';
import ThemeButton from './ThemeButton';
import { useWebChrome } from './WebChrome';
import { useColorScheme } from '@theme/scheme';
import { usePageColors } from '@theme/colors';
import { ArrowLeftIcon, MenuIcon, SearchIcon } from '@components/icons/lucide';

interface Props {
  route: RouteDef;
  /** The app mark is for the bottom bar's pages, the menu for pages without that bar. */
  lead: 'mark' | 'menu' | 'back';
  onBack: () => void;
}

/** Phone layout: lead button, page name, search and theme. */
export default function MobileHeader({ route, lead, onBack }: Props) {
  const t = usePageColors();
  const own = usePageTitle(route.id);
  const { openSearch, openMenu } = useWebChrome();
  const logo = useColorScheme() === 'light' ? logoLight : logoDark;
  // Beside the menu button, search comes before the theme.
  const menu = lead === 'menu';
  const search = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('common.search')}
      onPress={openSearch}
      style={styles.search}
    >
      <LineIcon icon={SearchIcon} size={22} color={t.onSurface} />
    </Pressable>
  );
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          {
            mark: undefined,
            menu: tr('vehicle.menu'),
            back: tr('common.back'),
          }[lead]
        }
        disabled={lead === 'mark'}
        onPress={menu ? openMenu : onBack}
        style={styles.lead}
      >
        {lead === 'mark' ? (
          <Image source={{ uri: logo }} style={styles.mark} />
        ) : (
          <LineIcon
            icon={menu ? MenuIcon : ArrowLeftIcon}
            size={24}
            color={t.onSurface}
          />
        )}
      </Pressable>
      <Text numberOfLines={1} style={[styles.title, { color: t.onSurface }]}>
        {own ?? tr(route.navLabel)}
      </Text>
      {menu && search}
      <ThemeButton plain />
      {!menu && search}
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
