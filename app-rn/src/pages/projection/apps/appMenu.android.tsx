// Car: everything about one app: its window on the cluster, its tools, favorite, cast or stop.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import SegmentedButtons from '@components/buttons/SegmentedButtons';
import { openAppTools } from './appTools';
import { canEditWindow, cluster, useCluster } from '../clusterSession';
import { PRESETS } from '@lib/windowGeometry';
import { AppIcon, Btn, OFF } from '../parts';
import Overline from '@components/feedback/Overline';

function Row({
  icon,
  title,
  hint,
  disabled,
  onPress,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      android_ripple={t.ripple}
      onPress={onPress}
      style={[styles.row, disabled && { opacity: OFF }]}
    >
      <Icon name={icon} size={24} color={t.onSurfaceVariant} />
      <Text style={[styles.rowTitle, { color: t.onSurface }]}>{title}</Text>
      {!!hint && (
        <Text style={[styles.meta, { color: t.onSurfaceVariant }]}>{hint}</Text>
      )}
    </Pressable>
  );
}

function AppMenu({ pkg, label }: { pkg: string; label: string }) {
  const t = useTheme();
  const s = useCluster();
  const { close } = useDialogControl();
  const [preset, setPreset] = useState(() => cluster.presetOf(pkg));
  const live = s.casting && s.castPackage === pkg;
  const favorite = s.favorites.includes(pkg);
  const editable = canEditWindow(s);
  const leave = (then: () => void) => () => {
    close(null);
    then();
  };
  return (
    <View style={styles.menu}>
      <View style={styles.head}>
        <AppIcon pkg={pkg} size={44} />
        <View style={styles.words}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[m3.titleLarge, { color: t.onSurface }]}
          >
            {label}
          </Text>
          <Text style={[styles.meta, { color: t.onSurfaceVariant }]}>
            {tr(
              live
                ? 'projection.now_on_cluster'
                : 'projection.actions_window_saved',
            )}
          </Text>
        </View>
      </View>
      <View style={styles.window}>
        <Overline text={tr('projection.window_title')} />
        <SegmentedButtons
          options={PRESETS.map(key => ({
            key,
            label: tr(`projection.preset_${key}`),
          }))}
          value={preset}
          disabled={!editable}
          onChange={which => {
            setPreset(which);
            cluster.applyPreset(pkg, which);
          }}
        />
      </View>
      <View style={[styles.line, { backgroundColor: t.outlineVariant }]} />
      <Row
        icon="crop_free"
        title={tr('projection.adjust_bounds')}
        hint={tr('projection.actions_resize_hint')}
        disabled={!editable}
        onPress={leave(() => cluster.resizeApp(pkg))}
      />
      <Row
        icon="settings"
        title={tr('projection.actions_tools')}
        hint={tr('projection.actions_tools_hint')}
        onPress={leave(() => openAppTools(pkg))}
      />
      <Row
        icon={favorite ? 'star_filled' : 'star'}
        title={tr(
          favorite ? 'projection.favorite_remove' : 'projection.favorite_add',
        )}
        onPress={leave(() => cluster.toggleFavorite(pkg))}
      />
      <View style={styles.main}>
        {live ? (
          <Btn
            label={tr('projection.stop_casting')}
            icon="stop"
            primary
            height={56}
            onPress={leave(() => cluster.stop())}
          />
        ) : (
          <Btn
            label={tr('projection.cast')}
            icon="projection"
            primary
            height={56}
            disabled={s.castInFlight || s.modeRequired}
            onPress={leave(() => cluster.cast(pkg))}
          />
        )}
      </View>
    </View>
  );
}

let open = false;

export async function openAppMenu(pkg: string) {
  const app = cluster.state.apps?.find(a => a.package === pkg);
  if (!app || open) return;
  open = true;
  await showDialog({
    bleed: true,
    content: <AppMenu pkg={pkg} label={app.label} />,
  });
  open = false;
}

const styles = StyleSheet.create({
  menu: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  words: { flex: 1 },
  meta: { fontSize: 13, lineHeight: 17 },
  window: { marginTop: 20, gap: 4 },
  line: { height: 1, marginTop: 16, marginBottom: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 56,
    paddingHorizontal: 4,
  },
  rowTitle: { flex: 1, fontSize: 15, lineHeight: 24, ...medium },
  main: { marginTop: 12 },
});
