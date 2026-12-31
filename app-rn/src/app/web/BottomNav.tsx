import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { routeById } from '@app/navigation/routes';
import { BOTTOM_ROUTES, MENU } from './menu';
import { tr } from '@i18n/useT';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { MenuIcon } from '@components/icons/lucide';

interface Props {
  current: string;
  onOpen: (routeId: string) => void;
  onMore: () => void;
}

/** Pages without a bottom bar on a phone (app-shell.js BOTTOM_NAV_SKIP). */
export const NO_BOTTOM_BAR = ['vehicle', 'remoteDevView'];

const BOTTOM = MENU.flatMap(g => g.links).filter(l =>
  BOTTOM_ROUTES.includes(l.route),
);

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
      {BOTTOM.map(({ route, icon }) => (
        <Item
          key={route}
          svg={icon}
          label={tr(routeById(route)!.navLabel)}
          active={route === current}
          onPress={() => onOpen(route)}
        />
      ))}
      <Item
        svg={MenuIcon}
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
