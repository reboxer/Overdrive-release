// Browser: the switches under the menu, and the strip over every page while the new interface is on (app-shell.js).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import Toggle from '@components/forms/Toggle';
import type { NavLook } from './NavList';
import { setUiMode, useUiMode } from '@hooks/uiMode';
import { EyeIcon, SparkleIcon } from '@components/icons/lucide';
import { usePageColors } from '@theme/colors';

function Row({
  svg,
  label,
  value,
  onChange,
  look,
}: {
  svg: LineArt;
  label: string;
  value: boolean;
  onChange: (on: boolean) => void;
  look: NavLook;
}) {
  const t = usePageColors();
  return (
    <View
      style={[
        styles.row,
        look === 'rail' && styles.rail,
        look === 'tiles' && styles.wide,
      ]}
    >
      <LineIcon icon={svg} size={20} color={t.onSurfaceVariant} />
      {look !== 'rail' && (
        <Text
          onPress={() => onChange(!value)}
          style={[styles.label, { color: t.onSurface }]}
        >
          {label}
        </Text>
      )}
      <Toggle label={label} value={value} onChange={onChange} />
    </View>
  );
}

export function UiModeRows({ look }: { look: NavLook }) {
  const t = usePageColors();
  const { newInterface, advanced } = useUiMode(
    useShallow(s => ({ newInterface: s.newInterface, advanced: s.advanced })),
  );
  return (
    <View>
      <View style={[styles.divider, { backgroundColor: t.sidebarBorder }]} />
      <Row
        svg={SparkleIcon}
        label={tr('ui_mode.new_interface')}
        value={newInterface}
        onChange={on => setUiMode({ newInterface: on })}
        look={look}
      />
      {newInterface && (
        <Row
          svg={EyeIcon}
          label={tr('ui_mode.show_advanced')}
          value={advanced}
          onChange={on => setUiMode({ advanced: on })}
          look={look}
        />
      )}
    </View>
  );
}

export function UiModeStrip() {
  const t = usePageColors();
  const on = useUiMode(s => s.newInterface);
  if (!on) return null;
  return (
    <View
      style={[
        styles.strip,
        { backgroundColor: t.wellStrong, borderBottomColor: t.hairline },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.stripText, { color: t.onSurfaceVariant }]}
      >
        {tr('ui_mode.new_interface')}
      </Text>
      <Pressable
        accessibilityRole="button"
        hitSlop={{ bottom: 16 }}
        onPress={() => setUiMode({ newInterface: false })}
        style={styles.back}
      >
        <Text style={[styles.stripText, styles.bold, { color: t.primary }]}>
          {tr('ui_mode.back_to_classic')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { height: 1, marginVertical: 12, marginHorizontal: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 40,
    paddingHorizontal: 14,
  },
  rail: { flexDirection: 'column', gap: 0, paddingHorizontal: 0 },
  wide: { minHeight: 56, paddingHorizontal: 16 },
  label: { flex: 1, fontSize: 14, fontWeight: '500' },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 32,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  stripText: { flexShrink: 1, fontSize: 13, fontWeight: '500' },
  back: { height: 28, paddingHorizontal: 12, justifyContent: 'center' },
  bold: { fontWeight: '600' },
});
