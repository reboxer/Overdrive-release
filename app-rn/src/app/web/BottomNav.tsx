import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { routeForHref } from '@app/navigation/routes';
import { navText } from '@app/navigation/navText';
import { WEB_BOTTOM_NAV, WEB_NAV } from '@generated/webNav';
import { tr } from '@i18n/useT';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { WEB_ICONS } from './icons';
import { usePageColors } from '@theme/colors';

interface Props {
  current: string;
  onOpen: (routeId: string) => void;
  onMore: () => void;
}

/** Pages without a bottom bar on a phone (app-shell.js BOTTOM_NAV_SKIP). */
export const NO_BOTTOM_BAR = ['vehicle', 'remoteDevView'];
export const BOTTOM_ROUTES = WEB_BOTTOM_NAV.map(href => routeForHref(href)?.id);

function Item({
  svg,
  label,
  active,
  onPress,
}: {
  svg: LineArt;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const color = active ? t.onSecondaryContainer : t.onSurfaceVariant;
  return (
    <Pressable onPress={onPress} style={styles.item} accessibilityLabel={label}>
      <View
        style={[
          styles.indicator,
          active && { backgroundColor: t.secondaryContainer },
        ]}
      >
        <LineIcon icon={svg} size={22} color={color} />
      </View>
      <Text numberOfLines={1} style={[styles.label, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Phone layout: four main pages, then More, which opens the whole menu. */
export default function BottomNav({ current, onOpen, onMore }: Props) {
  const t = usePageColors();
  const onPrimary = BOTTOM_ROUTES.includes(current);
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: t.bottomNavBg, borderColor: t.sidebarBorder },
      ]}
    >
      {WEB_BOTTOM_NAV.map(href => {
        const entry = WEB_NAV.find(e => e.href === href);
        const route = routeForHref(href);
        if (!entry?.svg || !route) return null;
        return (
          <Item
            key={href}
            svg={entry.svg}
            label={navText(entry)}
            active={route.id === current}
            onPress={() => onOpen(route.id)}
          />
        );
      })}
      <Item
        svg={WEB_ICONS.menu}
        label={tr('common.more')}
        active={!onPrimary}
        onPress={onMore}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    height: 77,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderTopWidth: 1,
  },
  item: { flex: 1, alignItems: 'center', height: 64, paddingHorizontal: 2 },
  indicator: {
    width: 56,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { marginTop: 3, fontSize: 12, fontWeight: '600', lineHeight: 17 },
});
