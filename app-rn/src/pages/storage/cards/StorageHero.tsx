// Shared: free space per volume.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useNarrow } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import { ICONS } from '@features/dashcam/recordingIcons';
import { tr } from '@i18n/useT';
import { formatSize } from '@lib/storageFormat';
import { useStorage } from '../store/state';
import { fs, Dot, Bar } from './parts';

export function StorageHero() {
  const t = useWebTokens();
  const narrow = useNarrow();
  const car = sizes.button.height > 48;
  const { loaded, v } = useStorage(
    useShallow(s => ({ loaded: s.loaded, v: s.volumes })),
  );
  const known = loaded.settings || loaded.trips;
  const vols = [
    {
      key: 'int',
      name: tr('events.storage_internal'),
      known: loaded.settings,
      available: true,
      free: v.internalFreeSpace,
      total: v.internalTotalSpace,
    },
    {
      key: 'sd',
      name: tr(
        !known
          ? 'recording.sd_checking'
          : v.sdCardAvailable
          ? 'recording.sd_card_available'
          : 'recording.sd_card_not_detected',
      ),
      known,
      available: v.sdCardAvailable,
      free: v.sdCardFreeSpace,
      total: v.sdCardTotalSpace,
    },
    {
      key: 'usb',
      name: tr(
        !known
          ? 'recording.usb_checking'
          : v.usbAvailable
          ? 'recording.usb_available'
          : 'recording.usb_not_detected',
      ),
      known,
      available: v.usbAvailable,
      free: v.usbFreeSpace,
      total: v.usbTotalSpace,
    },
  ];
  const icon = narrow ? 48 : car ? 72 : 60;
  return (
    <View
      style={[
        styles.hero,
        {
          backgroundColor: t.tile,
          marginHorizontal: sizes.pagePadH,
          marginTop: sizes.hero.marginTop,
        },
        narrow ? styles.heroNarrow : styles.heroWide,
      ]}
    >
      <View style={[styles.heroTop, narrow ? styles.gap14 : styles.gap18]}>
        <View
          style={[
            styles.heroIcon,
            {
              width: icon,
              height: icon,
              borderRadius: narrow ? 16 : car ? 22 : 20,
              backgroundColor: t.primary,
            },
          ]}
        >
          <LineIcon
            icon={ICONS.storage}
            size={narrow ? 24 : car ? 34 : 30}
            color={t.onPrimary}
          />
        </View>
        <Text
          style={[
            styles.heroTitle,
            { color: t.onSurface, fontSize: fs().headline },
          ]}
        >
          {tr('trip.settings.storage_usage')}
        </Text>
      </View>
      <View style={[styles.stats, narrow && styles.statsColumn]}>
        {vols.map(vol => {
          const show = vol.known && vol.available && vol.total > 0;
          return (
            <View
              key={vol.key}
              style={[
                styles.stat,
                narrow && styles.statFull,
                { backgroundColor: t.cssWell },
              ]}
            >
              <View style={styles.volName}>
                <Dot
                  color={
                    vol.known && vol.available ? t.online : t.onSurfaceVariant
                  }
                />
                <Text
                  style={[
                    styles.flex,
                    { color: t.onSurfaceVariant, fontSize: fs().caption },
                  ]}
                >
                  {vol.name}
                </Text>
              </View>
              {(show || !vol.known) && (
                <Text
                  style={[
                    styles.statValue,
                    { color: t.onSurface, fontSize: fs().body },
                  ]}
                >
                  {show
                    ? tr('recording.size_free', { size: formatSize(vol.free) })
                    : '--'}
                </Text>
              )}
              {show && (
                <>
                  <Text
                    style={[
                      styles.volTotal,
                      { color: t.onSurfaceVariant, fontSize: fs().caption },
                    ]}
                  >
                    {tr('recording.size_total', {
                      size: formatSize(vol.total),
                    })}
                  </Text>
                  <Bar
                    thin
                    pct={Math.round(((vol.total - vol.free) * 100) / vol.total)}
                  />
                </>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  hero: { borderRadius: 20, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  heroIcon: { alignItems: 'center', justifyContent: 'center' },
  heroTitle: { flex: 1, fontWeight: '700', lineHeight: 28 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  statsColumn: { flexDirection: 'column' },
  stat: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 96,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  statFull: { flexBasis: 'auto' },
  statValue: { marginTop: 2, fontWeight: '600' },
  volName: { flexDirection: 'row', alignItems: 'center' },
  volTotal: { marginTop: 2 },
  heroNarrow: { padding: 16 },
  heroWide: { padding: 20 },
  gap14: { gap: 14 },
  gap18: { gap: 18 },
});
