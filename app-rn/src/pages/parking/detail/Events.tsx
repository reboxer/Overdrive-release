// Shared: the sentry clips recorded during the stay (parking.js eventsCard).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ParkingEvent } from '@api/endpoints/parking';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import type { LongRow } from '@components/layout/LongPage';
import LineIcon from '@components/icons/LineIcon';
import AuthImage from '@components/media/AuthImage';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { useParkingLayout } from '../parkingLayout';
import { Tag } from '../sessions/Tags';
import {
  CarFrontIcon,
  ChevronRightIcon,
  PawPrintIcon,
  PersonCyclingIcon,
  UserIcon,
  VideoIcon,
} from '@components/icons/lucide';

const SEVERITIES = ['CRITICAL', 'ALERT', 'NOTICE'];

const severityText = (code: string) =>
  SEVERITIES.includes(code)
    ? tr(`events.severity_${code.toLowerCase()}`)
    : code;

function EventRow({
  event: e,
  onClip,
}: {
  event: ParkingEvent;
  onClip: (file: string) => void;
}) {
  const t = usePageColors();
  const L = useParkingLayout();
  const picture = e.heroThumbnailUrl || e.thumbnailUrl;
  const counts = (
    [
      [UserIcon, 'person', e.personCount],
      [CarFrontIcon, 'vehicle', e.vehicleCount],
      [PersonCyclingIcon, 'bike', e.bikeCount],
      [PawPrintIcon, 'animal', e.animalCount],
    ] as const
  ).filter(([, , n]) => !!n);
  const cameras = (
    Array.isArray(e.cameras) ? e.cameras : (e.cameras || '').split(',')
  )
    .filter(Boolean)
    .map(c => tr(`parking.side_${c}`))
    .join(' · ');
  const small = { color: t.onSurfaceVariant, fontSize: L.smallFs };
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => onClip(e.filename || '')}
      style={[styles.row, { backgroundColor: t.well }]}
    >
      <View style={[styles.picture, { backgroundColor: t.tile }]}>
        {picture && (
          <AuthImage path={picture} resizeMode="cover" style={styles.fill} />
        )}
      </View>
      <View style={styles.main}>
        <View style={styles.line}>
          <Text
            style={[
              styles.time,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {timeOfDay(e.timestamp)}
          </Text>
          {!!e.peakSeverity && (
            <Tag
              onWell
              text={severityText(e.peakSeverity)}
              tone={e.peakSeverity === 'CRITICAL' ? 'bad' : 'warn'}
            />
          )}
        </View>
        <View style={styles.line}>
          {counts.map(([icon, label, n]) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${tr(`parking.${label}`)}: ${n}`}
              style={styles.count}
            >
              <LineIcon icon={icon} size={14} color={t.onSurfaceVariant} />
              <Text style={small}>{n}</Text>
            </View>
          ))}
          {cameras !== '' && <Text style={small}>{cameras}</Text>}
        </View>
      </View>
      <LineIcon icon={ChevronRightIcon} size={18} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

/** The clips' card: its start, then one row each. The page ends it. */
export function eventRows(
  events: ParkingEvent[],
  onClip: (file: string) => void,
): LongRow[] {
  return events.map((e, i) => ({
    key: e.filename || String(i),
    draw: () => (
      <View style={styles.space}>
        <EventRow event={e} onClip={onClip} />
      </View>
    ),
  }));
}

export default function EventsTop({ count }: { count: number }) {
  const t = usePageColors();
  return (
    <WCard
      part={count ? 'top' : undefined}
      icon={VideoIcon}
      title={tr('parking.events')}
      headerEnd={
        count > 0 ? <Tag text={String(count)} tone="good" /> : undefined
      }
    >
      {!count && (
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {tr('parking.no_events')}
        </Text>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  space: { paddingBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    padding: 8,
    paddingEnd: 14,
    borderRadius: 14,
  },
  picture: { width: 88, height: 62, borderRadius: 10, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  main: { flex: 1, minWidth: 0, gap: 4 },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 2,
  },
  time: { fontWeight: '600' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
