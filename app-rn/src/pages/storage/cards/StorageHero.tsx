// Shared: free space per volume.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import Hero from '@components/layout/Hero';
import { useNarrow } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { formatSize } from '@lib/storageFormat';
import { useStorage } from '../store/state';
import { fs, Dot, Bar } from './parts';
import { HardDriveIcon } from '@components/icons/lucide';

export function StorageHero() {
  const t = usePageColors();
  const narrow = useNarrow();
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
  return (
    <Hero on icon={HardDriveIcon} title={tr('trip.settings.storage_usage')}>
      <View style={[styles.stats, narrow && styles.statsColumn]}>
        {vols.map(vol => {
          const show = vol.known && vol.available && vol.total > 0;
          return (
            <View
              key={vol.key}
              style={[
                styles.stat,
                narrow && styles.statFull,
                { backgroundColor: t.well },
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
    </Hero>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  // Wrapping, a browser would only make the tiles as wide as their text.
  statsColumn: { flexDirection: 'column', flexWrap: 'nowrap' },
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
});
