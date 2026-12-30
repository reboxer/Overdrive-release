// Browser: the look's button and its Dark / Light / Auto menu (theme.js).
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Menu } from 'react-native-paper';
import { tr } from '@i18n/useT';
import type { ThemeChoice } from '@platform/appearanceTypes';
import { useThemeChoice } from '@theme/scheme.web';
import DropMenu from '@components/buttons/DropMenu';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { pickTheme } from './appearance';
import { WEB_ICONS } from './icons';
import { usePageColors } from '@theme/colors';

const WIDTH = 180;
const CHOICES: { id: ThemeChoice; icon: LineArt }[] = [
  { id: 'dark', icon: WEB_ICONS.moon },
  { id: 'light', icon: WEB_ICONS.sun },
  { id: 'auto', icon: WEB_ICONS.halfSun },
];

export default function ThemeButton({ plain = false }: { plain?: boolean }) {
  const t = usePageColors();
  const choice = useThemeChoice(s => s.choice);
  return (
    <DropMenu
      width={WIDTH}
      style={{
        backgroundColor: t.well,
        borderColor: t.hairline,
        borderRadius: 12,
      }}
      trigger={open => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('theme.picker_aria')}
          onPress={open}
          style={[styles.button, !plain && { backgroundColor: t.well }]}
        >
          <LineIcon icon={WEB_ICONS.sun} size={20} color={t.onSurface} />
        </Pressable>
      )}
    >
      {close =>
        CHOICES.map(({ id, icon }) => {
          const color = id === choice ? t.primary : t.onSurfaceVariant;
          return (
            <Menu.Item
              key={id}
              title={tr(`theme.${id}`)}
              titleStyle={[styles.title, { color }]}
              leadingIcon={() => (
                <LineIcon icon={icon} size={18} color={color} />
              )}
              style={[
                styles.item,
                id === choice && { backgroundColor: t.successSoft },
              ]}
              onPress={() => {
                close();
                pickTheme(id);
              }}
            />
          );
        })
      }
    </DropMenu>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  item: { minWidth: 0, maxWidth: WIDTH, borderRadius: 8 },
  title: { fontSize: 13, fontWeight: '500' },
});
