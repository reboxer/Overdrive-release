// Car: the Dashboard's Quick actions card and Today's recordings card (layout-land/fragment_dashboard.xml).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { useSpot } from '@hooks/spots';
import { tr } from '@i18n/useT';
import { CardTitle, DashCard } from './DashCard';
import {
  pending,
  storageText,
  type Services,
  type Storage,
} from '@lib/dashboardModel';

function Tile({
  icon,
  label,
  detail,
  detailAlert,
  onPress,
  spot,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  detailAlert?: boolean;
  onPress: () => void;
  spot?: string;
}) {
  const t = useTheme();
  const ref = useSpot(spot);
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      android_ripple={{ color: t.outlineVariant }}
      style={[styles.tile, { backgroundColor: t.surfaceContainerHigh }]}
    >
      <Icon name={icon} size={24} color={t.primary} />
      <View style={styles.tileText}>
        <Text
          style={[styles.tileLabel, { color: t.onSurface }]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {detail != null && (
          <Text
            style={[
              styles.tileDetail,
              { color: detailAlert ? t.statusWarning : t.onSurfaceVariant },
            ]}
            numberOfLines={1}
          >
            {detail}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export function QuickActions({
  services,
  go,
}: {
  services: Services | null;
  go: (route: string) => void;
}) {
  return (
    <DashCard>
      <CardTitle>{tr('dashboard.modern_quick_actions')}</CardTitle>
      <View style={[styles.row, styles.firstRow]}>
        <Tile
          icon="live"
          label={tr('dashboard.action_live')}
          onPress={() => go('live')}
          spot="dashboard.live"
        />
        <Tile
          icon="services"
          label={tr('dashboard.metric_services')}
          detail={
            services
              ? tr('dashboard.dash_services_running', {
                  running: services.running,
                  total: services.total,
                })
              : pending()
          }
          detailAlert={services?.alert}
          onPress={() => go('daemons')}
        />
      </View>
      <View style={styles.row}>
        <Tile
          icon="trips"
          label={tr('dashboard.action_trips')}
          onPress={() => go('trips')}
        />
        <Tile
          icon="vehicle_control"
          label={tr('dashboard.action_vehicle_control')}
          onPress={() => go('vehicle')}
        />
      </View>
    </DashCard>
  );
}

/** Today's clip count ("● 3" while recording) and the recordings volume's use. */
export function RecordingsCard({
  clips,
  recording,
  storage,
  onPress,
}: {
  /** undefined while loading; null when unknown. */
  clips: number | null | undefined;
  recording: boolean;
  storage: Storage | null | undefined;
  onPress: () => void;
}) {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  let count: React.ReactNode = (
    <Text style={[styles.clips, { color: t.onSurface }]}>{pending()}</Text>
  );
  if (clips != null) {
    const full = recording
      ? tr('dashboard.recordings_value_live', { n: clips })
      : tr('dashboard.dash_clip_count', { count: clips });
    const n = String(clips);
    const at = full.indexOf(n);
    count =
      at < 0 ? (
        <Text style={[styles.clips, { color: t.onSurface }]}>{full}</Text>
      ) : (
        <Text style={[styles.clips, { color: t.onSurface }]}>
          <Text style={[styles.clipsUnit, sub]}>{full.slice(0, at)}</Text>
          {n}
          <Text style={[styles.clipsUnit, sub]}>
            {full.slice(at + n.length)}
          </Text>
        </Text>
      );
  }
  const used = storage ? Math.round((storage.used / storage.total) * 100) : 0;
  return (
    <DashCard onPress={onPress} label={tr('dashboard.metric_recordings')}>
      <View style={styles.header}>
        <Icon name="recording" size={24} color={t.onSurfaceVariant} />
        <View style={styles.headerTitle}>
          <CardTitle>{tr('dashboard.metric_recordings')}</CardTitle>
        </View>
        <Icon name="arrow_outward" size={20} color={t.onSurfaceVariant} />
      </View>
      <View style={styles.countRow}>{count}</View>
      <View
        style={[
          styles.track,
          { backgroundColor: t.surfaceContainerHighest },
          !storage && styles.hidden,
        ]}
      >
        <View
          style={[
            styles.bar,
            { width: `${used}%`, backgroundColor: t.primary },
          ]}
        />
      </View>
      <Text style={[styles.meta, sub]}>
        {storage === undefined
          ? pending()
          : storage
          ? storageText(storage)
          : tr('dashboard.modern_storage_unavailable')}
      </Text>
    </DashCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  firstRow: { marginTop: 12 },
  tile: {
    flex: 1,
    minHeight: 76,
    borderRadius: 12,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 17,
    gap: 16,
  },
  tileText: { flex: 1 },
  tileLabel: { ...medium, fontSize: 16, lineHeight: 24 },
  tileDetail: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { flex: 1 },
  countRow: { marginTop: 12 },
  clips: { fontSize: 34, lineHeight: 40 },
  clipsUnit: { fontSize: 15 },
  track: { height: 4, borderRadius: 2, marginTop: 12, overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2 },
  hidden: { opacity: 0 },
  meta: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4, marginTop: 8 },
});
