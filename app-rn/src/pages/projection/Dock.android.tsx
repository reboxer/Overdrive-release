// Car: under the mirror: what is on the cluster, its keys, the actions on it and the strip to switch apps.
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import type { IconName } from '@components/icons/Icon';
import { usePageWidth, useUpright } from '@components/layout/pageSize';
import { openAppMenu } from './apps/appMenu';
import { AppStrip, useLivePackage } from './apps/AppTiles';
import { KEY } from './ClusterMirrorView';
import { canResize, cluster, isHosted, useCluster } from './clusterSession';
import { AppIcon, Btn, SquareButton } from './parts';
import Overline from '@components/feedback/Overline';

const KEYS: [icon: IconName, label: string, code: number][] = [
  ['back', 'projection.cluster_back', KEY.BACK],
  ['saved_home', 'projection.cluster_home', KEY.HOME],
  ['volume_down', 'projection.cluster_volume_down', KEY.VOLUME_DOWN],
  ['volume_on', 'projection.cluster_volume_up', KEY.VOLUME_UP],
];

export default function Dock({
  full,
  onFull,
  onSettings,
  onKey,
  onLayout,
}: {
  full: boolean;
  onFull: (on: boolean) => void;
  onSettings: () => void;
  onKey: (code: number) => void;
  onLayout: (e: LayoutChangeEvent) => void;
}) {
  const t = useTheme();
  const s = useCluster();
  const pkg = useLivePackage();
  const name = pkg
    ? s.apps?.find(a => a.package === pkg)?.label ?? pkg
    : tr('projection.cluster_layouts_title');
  const hosted = isHosted(s);
  // Beside the keys there is no room for words on the buttons.
  const upright = useUpright();
  const bare = usePageWidth() <= 820 && !upright;
  const middle = (
    <>
      {!hosted &&
        KEYS.map(([icon, label, code]) => (
          <SquareButton
            key={icon}
            icon={icon}
            label={tr(label)}
            box={56}
            onPress={() => onKey(code)}
          />
        ))}
      {upright && <View style={styles.push} />}
      {!hosted && (
        <Btn
          label={tr(
            s.adjusting
              ? 'projection.done_adjusting'
              : 'projection.adjust_bounds',
          )}
          icon="crop_free"
          tonal
          bare={bare}
          height={56}
          disabled={!canResize(s)}
          onPress={() => cluster.toggleAdjust()}
        />
      )}
      <SquareButton
        icon={full ? 'fullscreen_exit' : 'fullscreen'}
        label={tr(
          full ? 'projection.fullscreen_exit' : 'projection.fullscreen_enter',
        )}
        box={56}
        disabled={!s.casting && !full}
        onPress={() => onFull(!full)}
      />
    </>
  );
  return (
    <View
      onLayout={onLayout}
      style={[styles.dock, { backgroundColor: t.surfaceContainer }]}
    >
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          disabled={!s.casting || !s.castPackage}
          android_ripple={t.ripple}
          onPress={() => openAppMenu(s.castPackage)}
          onLongPress={() => openAppMenu(s.castPackage)}
          style={styles.now}
        >
          <AppIcon pkg={pkg} size={44} />
          <View style={styles.words}>
            <Overline
              text={tr('projection.now_on_cluster')}
              color={t.primary}
            />
            <Text
              numberOfLines={1}
              style={[styles.name, { color: t.onSurface }]}
            >
              {name}
            </Text>
          </View>
        </Pressable>
        {!upright && middle}
        <Btn
          label={tr('projection.stop')}
          icon="stop"
          tonal
          bare={bare}
          height={56}
          disabled={!s.casting && !s.layoutBusy}
          onPress={() => cluster.stop()}
        />
        <SquareButton
          icon="settings"
          label={tr('projection.settings_title')}
          box={56}
          onPress={onSettings}
        />
      </View>
      {upright && <View style={[styles.row, styles.second]}>{middle}</View>}
      <View style={[styles.line, { backgroundColor: t.outlineVariant }]} />
      <View style={styles.row}>
        <View style={styles.switch}>
          <Overline text={tr('projection.switch_app')} />
        </View>
        <View style={styles.strip}>
          <AppStrip />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { alignSelf: 'stretch', borderRadius: 8, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  second: { marginTop: 8 },
  push: { flex: 1 },
  now: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 12,
  },
  words: { flexShrink: 1 },
  name: { fontSize: 16, lineHeight: 24, ...medium },
  line: { height: 1, marginVertical: 12 },
  switch: { maxWidth: 96, marginEnd: 4 },
  strip: { flex: 1 },
});
