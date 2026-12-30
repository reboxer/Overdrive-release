// The browser sidebar (app-shell.js): brand, search, menu and status footer at 260px, or the
// icon rail at 72px between 769 and 1279px.
import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import logoDark from '../../../assets/app-icon-glyph-dark.webp';
import logoLight from '../../../assets/app-icon-glyph-light.webp';
import LineIcon from '@components/icons/LineIcon';
import { WEB_ICONS } from './icons';
import NavList from './NavList';
import SidebarStatus from './SidebarStatus';
import { useWebChrome } from './WebChrome';
import { useDash } from '@pages/dashboard/web/dashStore';
import { tr } from '@i18n/useT';
import { useColorScheme } from '@theme/scheme';
import { ONLINE } from './motion';
import { usePageColors } from '@theme/colors';

interface Props {
  current: string;
  compact: boolean;
  onOpen: (routeId: string) => void;
}

export function Brand({
  compact,
  onOpen,
}: {
  compact: boolean;
  onOpen: (routeId: string) => void;
}) {
  const t = usePageColors();
  const version = useDash(s => s.status?.appVersion);
  const logo = useColorScheme() === 'light' ? logoLight : logoDark;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={tr('nav.brand_home')}
      onPress={() => onOpen('dashboard')}
      style={[styles.brand, compact && styles.brandCompact]}
    >
      <View style={[styles.logo, { backgroundColor: t.well }]}>
        <Image source={{ uri: logo }} style={styles.logoImage} />
        <View
          style={[
            styles.online,
            { backgroundColor: t.online, borderColor: t.sidebar },
            ONLINE,
          ]}
        />
      </View>
      {!compact && (
        <View style={styles.brandText}>
          <Text style={[styles.brandName, { color: t.onSurface }]}>
            OverDrive
          </Text>
          <Text style={[styles.tagline, { color: t.onSurfaceVariant }]}>
            {tr('app.tagline')}
          </Text>
          {!!version && (
            <Text style={[styles.version, { color: t.primary }]}>
              {version}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

function Search({ compact }: { compact: boolean }) {
  const t = usePageColors();
  const { openSearch } = useWebChrome();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('common.search')}
      onPress={openSearch}
      style={[
        styles.search,
        compact && styles.searchCompact,
        { backgroundColor: t.well, borderColor: t.hairline },
      ]}
    >
      <LineIcon icon={WEB_ICONS.search} size={16} color={t.outline} />
      {!compact && (
        <>
          <Text style={[styles.searchLabel, { color: t.outline }]}>
            {tr('common.search')}
          </Text>
          <Text
            style={[styles.kbd, { color: t.outline, borderColor: t.hairline }]}
          >
            Ctrl K
          </Text>
        </>
      )}
    </Pressable>
  );
}

export default function Sidebar({ current, compact, onOpen }: Props) {
  const t = usePageColors();
  return (
    <View
      role="navigation"
      style={[
        styles.sidebar,
        {
          width: compact ? 72 : 260,
          backgroundColor: t.sidebar,
          borderColor: t.sidebarBorder,
        },
      ]}
    >
      <Brand compact={compact} onOpen={onOpen} />
      <Search compact={compact} />
      <ScrollView showsVerticalScrollIndicator={false}>
        <NavList
          current={current}
          look={compact ? 'rail' : 'list'}
          onOpen={onOpen}
        />
        {!compact && <SidebarStatus />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: { borderEndWidth: 1 },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 13,
  },
  brandCompact: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    paddingVertical: 16,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: { width: 37, height: 37 },
  online: {
    position: 'absolute',
    end: -4,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  brandText: { flex: 1 },
  brandName: { fontSize: 18, fontWeight: '700', lineHeight: 27 },
  tagline: { fontSize: 13, lineHeight: 15.6 },
  version: { marginTop: 2, fontSize: 10, fontWeight: '600', opacity: 0.8 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 37,
    marginTop: 6,
    marginHorizontal: 12,
    marginBottom: 12,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  searchCompact: { justifyContent: 'center', paddingHorizontal: 0, height: 40 },
  searchLabel: { flex: 1, marginStart: 8, fontSize: 13 },
  kbd: {
    fontSize: 11,
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
});
