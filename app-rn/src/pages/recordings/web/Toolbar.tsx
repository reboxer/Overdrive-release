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
import { usePageColors } from '@theme/colors';
import { dayFromIso, isoDay } from '@lib/day';
import ProgressBar from '@components/feedback/ProgressBar';
import { ROWS, TYPES, type Filters, type TypeFilter } from './filters';
import PillTabs from '@components/buttons/PillTabs';
import WButton from '@components/buttons/WButton';
import { useCompact } from '@components/layout/layout';
import { ToolButton } from './parts';
import { bytesText } from './text';
import {
  CalendarIcon,
  SquareCheckBigIcon,
  XIcon,
} from '@components/icons/lucide';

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
  const t = usePageColors();
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const compact = useCompact();
  const soft = { color: t.onSurfaceVariant };
  const today = dayStart(Date.now());
  const day = filters.date ? dayFromIso(filters.date) : null;
  const pick = async () => {
    const ms = await pickDay(day ?? today, { marks });
    if (ms !== null) onChange({ date: isoDay(ms) });
  };
  const used =
    stats?.totalSpace && stats.totalSize
      ? Math.min(1, stats.totalSize / stats.totalSpace)
      : 0;
  const colors: Record<string, string> = {
    normal: t.primary,
    sentry: t.bad,
    proximity: t.tertiary,
    replay: t.warning,
  };
  const counts: [string, number | undefined][] = [
    ['normal', stats?.normalCount],
    ['sentry', stats?.sentryCount],
    ['proximity', stats?.proximityCount],
    ['replay', stats?.replayCount],
  ];
  const on = ROWS.filter(r => filters[r]).length + (filters.search ? 1 : 0);
  const types = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.types, compact && styles.typesRow]}
      contentContainerStyle={compact && styles.typesFill}
    >
      <PillTabs<TypeFilter>
        options={TYPES.map(type => ({ value: type, label: tr(LABEL[type]) }))}
        value={filters.type}
        onChange={type => onChange({ type })}
        height={38}
        padH={compact ? 10 : 14}
        font={13}
        checkGap={8}
        stretch={compact}
      />
    </ScrollView>
  );
  return (
    <View style={styles.bar}>
      {children}
      <ToolButton
        icon={CalendarIcon}
        iconColor={t.primary}
        hint={tr('events.select_date')}
        label={day === null ? tr('events.select_date') : fullDay(day)}
        on={day !== null}
        onPress={pick}
      />
      {day !== null && (
        <ToolButton
          icon={XIcon}
          hint={tr('common.clear')}
          onPress={() => onChange({ date: null })}
        />
      )}
      {!compact && types}
      <View style={styles.end}>
        <View style={[styles.stats, { backgroundColor: t.well }]}>
          <Text style={[styles.used, { color: t.onSurface }]}>
            {bytesText(stats?.totalSize)}
          </Text>
          <ProgressBar
            percent={used * 100}
            height={6}
            style={[styles.track, width < 600 && styles.trackShort]}
          />
          {width >= 768 &&
            counts.map(([type, n]) => (
              <View key={type} style={styles.count}>
                <View style={[styles.dot, { backgroundColor: colors[type] }]} />
                <Text style={[styles.small, soft]}>
                  {stats ? n ?? 0 : '--'}
                </Text>
              </View>
            ))}
        </View>
        <WButton
          secondary
          label={tr('factory_dvr.title')}
          onPress={() => navigation.navigate('factoryDvr')}
        />
        <ToolButton
          icon={SquareCheckBigIcon}
          hint={tr('events.select_multiple')}
          on={choosing}
          onPress={onChoose}
        />
        <ToolButton
          hint={tr('events.filters_toggle')}
          label={tr('events.filters_toggle')}
          on={open}
          expanded={open}
          count={on}
          onPress={onOpen}
        />
      </View>
      {compact && types}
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
  types: { flexGrow: 0, flexShrink: 1, maxWidth: '100%', borderRadius: 22 },
  typesRow: { flexBasis: '100%' },
  typesFill: { flexGrow: 1 },
  end: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginStart: 'auto',
    maxWidth: '100%',
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
  },
  used: { fontSize: 13, fontWeight: '600' },
  track: { width: 72 },
  trackShort: { width: 48 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  small: { fontSize: 13 },
});
