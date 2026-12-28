// Browser: the Events page's top bar: the day, the kinds of clip, the storage they take, and choosing several.
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { recordingsApi, type LibraryStats } from '@api/endpoints/recordings';
import { fullDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { dayStart, pickDay } from '@components/calendar/pickDay';
import { useWebTokens } from '@theme/webTokens';
import { dayFromIso, isoDay } from '@lib/day';
import ProgressBar from '@components/feedback/ProgressBar';
import { ROWS, TYPES, type Filters, type TypeFilter } from './filters';
import { ICON } from './icons';
import { Chip, ToolButton } from './parts';
import { bytesText, typeColor } from './text';

const LABEL: Record<TypeFilter, string> = {
  all: 'events.all',
  sentry: 'events.badge_sentry',
  normal: 'events.badge_normal',
  proximity: 'events.badge_proximity',
  replay: 'events.tab_replays',
};

const marks = () =>
  recordingsApi
    .dates()
    .then(days => days.flatMap(d => dayFromIso(d.date) ?? []));

export default function Toolbar({
  filters,
  stats,
  choosing,
  open,
  onChange,
  onChoose,
  onOpen,
  children,
}: {
  filters: Filters;
  stats: LibraryStats | null | undefined;
  choosing: boolean;
  open: boolean;
  onChange: (change: Partial<Filters>) => void;
  onChoose: () => void;
  onOpen: () => void;
  /** The List | Timeline switch. */
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  const soft = { color: t.onSurfaceVariant };
  const today = dayStart(Date.now());
  const day = filters.date ? dayFromIso(filters.date) : null;
  const pick = async () => {
    const ms = await pickDay(day ?? today, day ?? 0, day ?? 0, marks);
    if (ms !== null) onChange({ date: isoDay(ms) });
  };
  const used =
    stats?.totalSpace && stats.totalSize
      ? Math.min(1, stats.totalSize / stats.totalSpace)
      : 0;
  const counts: [string, number | undefined][] = [
    ['normal', stats?.normalCount],
    ['sentry', stats?.sentryCount],
    ['proximity', stats?.proximityCount],
    ['replay', stats?.replayCount],
  ];
  const on = ROWS.filter(r => filters[r]).length + (filters.search ? 1 : 0);
  return (
    <View style={styles.bar}>
      {children}
      <ToolButton
        icon={ICON.calendar}
        hint={tr('events.select_date')}
        label={day === null ? tr('events.select_date') : fullDay(day)}
        on={day !== null}
        onPress={pick}
      />
      {day !== null && (
        <ToolButton
          icon={ICON.close}
          hint={tr('common.clear')}
          onPress={() => onChange({ date: null })}
        />
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.types}
        contentContainerStyle={styles.strip}
      >
        {TYPES.map(type => (
          <Chip
            key={type}
            label={tr(LABEL[type])}
            on={filters.type === type}
            onPress={() => onChange({ type })}
          />
        ))}
      </ScrollView>
      <View style={styles.stats}>
        <Text style={[styles.used, { color: t.onSurface }]}>
          {bytesText(stats?.totalSize)}
        </Text>
        <ProgressBar percent={used * 100} height={6} style={styles.track} />
        {wide &&
          counts.map(([type, n]) => (
            <View key={type} style={styles.count}>
              <View
                style={[styles.dot, { backgroundColor: typeColor(type) }]}
              />
              <Text style={[styles.small, soft]}>{stats ? n ?? 0 : '--'}</Text>
            </View>
          ))}
      </View>
      <ToolButton
        icon={ICON.card}
        hint={tr('factory_dvr.title')}
        label={width >= 1500 ? tr('factory_dvr.title') : undefined}
        onPress={() => navigation.navigate('factoryDvr')}
      />
      <ToolButton
        icon={ICON.select}
        hint={tr('events.select_multiple')}
        on={choosing}
        onPress={onChoose}
      />
      <ToolButton
        icon={ICON.filters}
        hint={tr('events.filters_toggle')}
        label={tr('events.filters_toggle')}
        on={open}
        expanded={open}
        count={on}
        onPress={onOpen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  types: { flexGrow: 0, flexShrink: 1, maxWidth: '100%' },
  strip: { gap: 6 },
  stats: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    height: 44,
    paddingHorizontal: 8,
  },
  used: { fontSize: 13, fontWeight: '600' },
  track: { width: 72 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  small: { fontSize: 12 },
});
