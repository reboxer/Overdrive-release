// Shared: one parking session in the list (parking.js sessionCard).
import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ParkingSession } from '@api/endpoints/parking';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import {
  energyLabel,
  energyText,
  gpsQuality,
  gpsShortRadius,
  levelOf,
  parkedFor,
  placeOf,
  sentryText,
} from '@lib/parkingFormat';
import { Readings, SessionFrame } from '@features/sessions/SessionFrame';
import type { ParkingLayout } from '../parkingLayoutTypes';
import type { LineArt } from '@components/icons/LineIcon';
import { LiveTag } from './Tags';
import {
  BatteryIcon,
  CalendarIcon,
  CarFrontIcon,
  ChevronRightIcon,
  MapPinIcon,
  RadioIcon,
  ShieldIcon,
  SquareLetterPIcon,
  VideoIcon,
} from '@components/icons/lucide';

interface Metric {
  icon: LineArt;
  value: string;
  label: string;
  tone?: 'warn' | 'bad' | 'good' | 'muted';
}

function eventTone(n: number): Metric['tone'] {
  if (n >= 5) return 'bad';
  if (n >= 2) return 'warn';
  return n === 0 ? 'muted' : undefined;
}

function metrics(s: ParkingSession): Metric[] {
  const events = s.eventCount || 0;
  const neighbours = s.neighbourCount || 0;
  const energy = energyText(s);
  const gps = gpsQuality(s);
  const out: Metric[] = [
    {
      icon: CalendarIcon,
      value: timeOfDay(s.startedMs),
      label: tr('parking.started'),
    },
    {
      icon: VideoIcon,
      value: String(events),
      label: tr('parking.events'),
      tone: eventTone(events),
    },
    {
      icon: CarFrontIcon,
      value: String(neighbours),
      label: tr('parking.neighbours'),
      tone: neighbours === 0 ? 'muted' : undefined,
    },
  ];
  if (energy)
    out.push({
      icon: BatteryIcon,
      value: energy,
      label: energyLabel(s),
      tone: s.energy?.charged ? 'good' : undefined,
    });
  out.push({
    icon: RadioIcon,
    value: gpsShortRadius(s),
    label: tr('parking.gps_label'),
    tone: gps === 'STALE' ? 'warn' : gps === 'UNKNOWN' ? 'muted' : undefined,
  });
  return out;
}

function SentryChip({
  session: s,
  layout: L,
}: {
  session: ParkingSession;
  layout: ParkingLayout;
}) {
  const t = usePageColors();
  const armed = s.sentryState === 'armed';
  const warn = !armed && s.sentryState !== 'lock_wait';
  return (
    <View
      style={[
        styles.chip,
        styles.round,
        {
          minHeight: L.chipHeight,
          backgroundColor: warn ? t.warningSoft : t.wellStrong,
        },
      ]}
    >
      <LineIcon
        icon={ShieldIcon}
        size={14}
        color={armed ? t.primary : warn ? t.warning : t.onSurfaceVariant}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.chipText,
          {
            color: warn ? t.onSurface : t.onSurfaceVariant,
            fontSize: L.smallFs,
          },
        ]}
      >
        {sentryText(s)}
      </Text>
    </View>
  );
}

interface Props {
  session: ParkingSession;
  /** The car is parked in it now. */
  current: boolean;
  layout: ParkingLayout;
  onOpen: (id: string) => void;
}

function SessionCard({ session: s, current, layout: L, onOpen }: Props) {
  const t = usePageColors();
  const fs = sizes.fs;
  const level = levelOf(s);
  const tones = {
    warn: { icon: t.warning, value: t.onSurface },
    bad: { icon: t.bad, value: t.bad },
    good: { icon: t.online, value: t.online },
    muted: { icon: t.onSurfaceVariant, value: t.onSurfaceVariant },
    plain: { icon: t.onSurfaceVariant, value: t.onSurface },
  };

  return (
    <SessionFrame
      layout={L}
      role="link"
      border={current ? t.primary : 'transparent'}
      onPress={() => onOpen(s.sessionId)}
      end={
        <LineIcon
          icon={ChevronRightIcon}
          size={20}
          color={t.onSurfaceVariant}
        />
      }
    >
      <View style={L.wide && styles.primary}>
        <View style={styles.wrap}>
          <View
            style={[
              styles.chip,
              {
                minHeight: L.chipHeight,
                backgroundColor: t.primarySoft,
              },
            ]}
          >
            <LineIcon icon={SquareLetterPIcon} size={14} color={t.primary} />
            {level !== '' && (
              <Text
                numberOfLines={1}
                style={[
                  styles.level,
                  { color: t.primary, fontSize: L.smallFs },
                ]}
              >
                {level.toUpperCase()}
              </Text>
            )}
          </View>
          <SentryChip session={s} layout={L} />
        </View>
        <View style={[styles.wrap, styles.durationRow]}>
          <Text
            style={[
              styles.duration,
              {
                color: t.onSurface,
                fontSize: fs.headline,
                lineHeight: Math.ceil(fs.headline * 1.15),
              },
            ]}
          >
            {parkedFor(s)}
          </Text>
          {current && <LiveTag />}
        </View>
        <View style={styles.place}>
          <LineIcon icon={MapPinIcon} size={16} color={t.onSurfaceVariant} />
          <Text
            numberOfLines={2}
            style={[
              styles.shrink,
              {
                color: t.onSurfaceVariant,
                fontSize: L.subFs,
                lineHeight: L.subFs * 1.35,
              },
            ]}
          >
            {placeOf(s)}
          </Text>
        </View>
      </View>
      <View style={[styles.metrics, L.wide && styles.metricsWide]}>
        <Readings
          items={metrics(s).map(m => ({
            ...m,
            color: tones[m.tone ?? 'plain'].value,
            iconColor: tones[m.tone ?? 'plain'].icon,
          }))}
          columns={L.metricCols}
          gap={L.metricColGap}
          iconGap={L.iconGap}
          font={L.metricFs}
          small={L.smallFs}
          labelStyle={{ lineHeight: L.smallFs * 1.3 }}
        />
      </View>
    </SessionFrame>
  );
}

export default memo(SessionCard);

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  // No minWidth: Android would add it to this column's share.
  primary: { flex: 1.2, flexBasis: 0, minWidth: 0 },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  round: { borderRadius: 999 },
  chipText: { flexShrink: 1, fontWeight: '600' },
  level: { flexShrink: 1, fontWeight: '800', letterSpacing: 0.4 },
  durationRow: { marginTop: 8, columnGap: 10 },
  duration: { fontWeight: '700' },
  place: { flexDirection: 'row', gap: 6, marginTop: 8 },
  metrics: { rowGap: 12 },
  metricsWide: { flex: 3, flexBasis: 0, minWidth: 0 },
});
