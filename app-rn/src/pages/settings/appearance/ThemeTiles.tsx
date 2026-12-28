// Car: the Theme card's three preview tiles (set_theme_tile_bg, set_theme_pv_*), Auto / Light / Dark.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { ThemeChoice } from '@platform/appearanceTypes';
import { useTheme } from '@theme/colors';
import { paneStyles as ps } from '@components/layout/paneStyles';
import { tr } from '@i18n/useT';

const BOX =
  'M8,0L152,0A8,8 0,0 1,160 8L160,50A8,8 0,0 1,152 58L8,58A8,8 0,0 1,0 50L0,8A8,8 0,0 1,8 0Z';
const DARK_HALF = 'M109,0L152,0A8,8 0,0 1,160 8L160,50A8,8 0,0 1,152 58L51,58Z';
const BAR = 'M54.2,39L105.8,39A3,3 0,0 1,105.8 45L54.2,45A3,3 0,0 1,54.2 39Z';

/** label and caption are Android string names, as the classic tiles. */
const TILES: { key: ThemeChoice; label: string }[] = [
  { key: 'auto', label: 'settings.theme_auto_short' },
  { key: 'light', label: 'settings.theme_light' },
  { key: 'dark', label: 'settings.theme_dark' },
];

const CAPTION: Record<ThemeChoice, string> = {
  auto: 'settings.theme_active_auto_caption',
  light: 'settings.theme_active_light_caption',
  dark: 'settings.theme_active_dark_caption',
};

/** The drawables' fixed swatches (not theme colours). */
function Preview({ kind }: { kind: ThemeChoice }) {
  return (
    <Svg
      width="100%"
      height={58}
      viewBox="0 0 160 58"
      preserveAspectRatio="none"
    >
      <Path d={BOX} fill={kind === 'dark' ? '#0E241E' : '#ECEFEC'} />
      {kind === 'auto' && <Path d={DARK_HALF} fill="#0E241E" />}
      <Path d={BAR} fill={kind === 'light' ? '#007A62' : '#5DDBB6'} />
    </Svg>
  );
}

export default function ThemeTiles({
  value,
  onChange,
}: {
  value: ThemeChoice;
  onChange: (theme: ThemeChoice) => void;
}) {
  const t = useTheme();
  return (
    <View style={[ps.card, { backgroundColor: t.surfaceContainer }]}>
      <Text
        accessibilityRole="header"
        style={[ps.rowTitle, { color: t.onSurface }]}
      >
        {tr('settings.theme_label')}
      </Text>
      <View style={styles.row}>
        {TILES.map(tile => {
          const on = tile.key === value;
          return (
            <Pressable
              key={tile.key}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(tile.key)}
              android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
              style={[
                styles.tile,
                {
                  backgroundColor: t.surfaceContainerHigh,
                  borderColor: on ? t.primary : t.surfaceContainerHigh,
                },
              ]}
            >
              <Preview kind={tile.key} />
              <Text
                numberOfLines={1}
                style={[ps.rowTitle, styles.label, { color: t.onSurface }]}
              >
                {tr(tile.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[ps.rowMeta, styles.caption, { color: t.onSurfaceVariant }]}>
        {tr(CAPTION[value])}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginTop: 14 },
  // The 2dp ring sits inside the bounds so nothing shifts; 8dp + 2dp keeps the 10dp inset.
  tile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 10,
    overflow: 'hidden',
  },
  label: { marginTop: 10, fontSize: 14, textAlign: 'center' },
  caption: { marginTop: 12 },
});
