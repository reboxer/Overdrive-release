// Car: the rows that narrow the list: whose clips, which day, and the quick chips.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ACTORS,
  recordingsApi,
  type LibraryStats,
  type Place,
} from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { fullDay } from '@i18n/dateText';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import { dayStart, pickDay } from '@components/calendar/pickDay';
import { dayFromIso, isoDay } from '@lib/day';
import { useUpright } from '@components/layout/pageSize';
import IconButton from '@components/buttons/IconButton';
import { ACTOR_ICON } from './clipText';
import {
  CLEAR,
  countFilters,
  toggled,
  type Filters,
  type Segment,
} from './filters';
import { Chip, Segments } from './parts';

/** "Park 14:05", from an id like park_20261223_140512. */
export function parkingLabel(id: string): string {
  const m = /^park_\d{8}_(\d{2})(\d{2})\d{2}/.exec(id);
  return m
    ? tr('recordings.chip_parking_session_at', { time: `${m[1]}:${m[2]}` })
    : tr('recordings.chip_parking_session');
}

const marks = () =>
  recordingsApi
    .dates()
    .then(list => list.flatMap(d => dayFromIso(d.date) ?? []));

interface Props {
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  stats: LibraryStats | null | undefined;
  places: Place[];
  onOpenSheet: () => void;
}

function DateControl({ filters, onChange }: Props) {
  const t = useTheme();
  const upright = useUpright();
  const today = dayStart(Date.now());
  const day = filters.date ? dayFromIso(filters.date) : null;
  const go = (ms: number) => onChange({ date: isoDay(ms) });
  const label =
    day === null
      ? tr('recordings.date_all_days')
      : day === today
      ? tr('recordings.date_today')
      : day === dayStart(today, -1)
      ? tr('recordings.date_yesterday')
      : fullDay(day);
  const pick = async () => {
    const ms = await pickDay(day ?? today, { marks });
    if (ms !== null) go(ms);
  };
  return (
    <View
      style={[
        styles.date,
        upright && styles.grow,
        { backgroundColor: t.surfaceContainerHigh },
      ]}
    >
      {day !== null && (
        <IconButton
          icon="chevron_left"
          label={tr('recordings.cd_previous_day')}
          onPress={() => go(dayStart(day, -1))}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr('recordings.pick_date')}, ${label}`}
        onPress={pick}
        style={[
          styles.day,
          upright && styles.grow,
          day === null && styles.dayAlone,
        ]}
      >
        <Icon name="events" size={18} color={t.onSurfaceVariant} />
        <Text
          numberOfLines={1}
          style={[styles.dayText, medium, { color: t.onSurface }]}
        >
          {label}
        </Text>
      </Pressable>
      {day !== null && (
        <>
          <IconButton
            icon="clear"
            size={18}
            label={tr('recordings.cd_clear_date_filter')}
            onPress={() => onChange({ date: null })}
          />
          <IconButton
            icon="chevron_right"
            label={tr('recordings.cd_next_day')}
            disabled={day >= today}
            onPress={() => go(dayStart(day, 1))}
          />
        </>
      )}
    </View>
  );
}

export default function FilterStrip(props: Props) {
  const { filters: f, onChange, stats, places, onOpenSheet } = props;
  const t = useTheme();
  const upright = useUpright();
  const counted = (name: string, count: number | undefined) =>
    count === undefined
      ? tr(`recordings.recordings_segment_${name}`)
      : tr(`recordings.recordings_segment_${name}_count`, { n: count });
  const s = stats ?? undefined;
  const segments: { id: Segment; label: string }[] = [
    { id: 'all', label: counted('all', s?.totalCount) },
    {
      id: 'dashcam',
      label: counted(
        'dashcam',
        s &&
          (s.normalCount ?? 0) +
            (s.oemDashcamCount ?? 0) +
            (s.proximityCount ?? 0),
      ),
    },
    { id: 'replays', label: counted('replays', s?.replayCount) },
    { id: 'surveillance', label: counted('surveillance', s?.sentryCount) },
  ];
  const count = countFilters(f);
  // A chosen place stays to be turned off even when nothing listed is there.
  const shown =
    f.place && !places.some(p => p.key === f.place)
      ? [{ key: f.place, label: f.place, count: 0 }, ...places]
      : places;
  const chips: React.ReactNode[] = [];
  if (f.parking)
    chips.push(
      <Chip
        key="parking"
        on
        closes
        icon="parking"
        label={parkingLabel(f.parking)}
        onPress={() => onChange({ parking: null })}
      />,
    );
  if (f.segment === 'dashcam')
    for (const type of ['normal', 'proximity'] as const)
      chips.push(
        <Chip
          key={type}
          on={f.types.includes(type)}
          label={tr(`recordings.chip_type_${type}`)}
          onPress={() => onChange({ types: toggled(f.types, type) })}
        />,
      );
  if (f.segment === 'surveillance') {
    for (const kind of ACTORS)
      chips.push(
        <Chip
          key={kind}
          on={f.actors.includes(kind)}
          icon={ACTOR_ICON[kind]}
          label={tr(`recordings.chip_${kind}`)}
          onPress={() => onChange({ actors: toggled(f.actors, kind) })}
        />,
      );
    for (const level of ['ALERT', 'CRITICAL'] as const)
      chips.push(
        <Chip
          key={level}
          on={f.severities.includes(level)}
          icon={level === 'ALERT' ? 'warning' : 'error'}
          label={tr(`recordings.chip_${level.toLowerCase()}`)}
          onPress={() => onChange({ severities: toggled(f.severities, level) })}
        />,
      );
  }
  if (shown.length)
    chips.push(
      <Chip
        key="place-any"
        plain
        on={!f.place}
        label={tr('recordings.chip_any')}
        onPress={() => onChange({ place: null })}
      />,
    );
  for (const p of shown)
    chips.push(
      <Chip
        key={`place-${p.key}`}
        on={f.place === p.key}
        plain
        label={p.label}
        onPress={() => onChange({ place: f.place === p.key ? null : p.key })}
      />,
    );
  const sources = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={upright ? styles.grow : styles.shrink}
      contentContainerStyle={[styles.segments, upright && styles.fill]}
    >
      <Segments
        items={segments}
        spot="recordings.source"
        value={f.segment}
        fill={upright}
        onChange={segment => onChange({ segment })}
      />
    </ScrollView>
  );
  const reset = count > 0 && (
    <Pressable
      accessibilityRole="button"
      onPress={() => onChange(CLEAR)}
      style={styles.reset}
    >
      <Text style={[styles.dayText, medium, { color: t.primary }]}>
        {tr('recordings.filter_reset')}
      </Text>
    </Pressable>
  );
  return (
    <View>
      {upright && <View style={styles.row}>{sources}</View>}
      <View style={styles.row}>
        {!upright && sources}
        <DateControl {...props} />
        {upright && reset}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('recordings.recording_library_open_filters')}
          onPress={onOpenSheet}
          style={styles.filterTouch}
        >
          <View
            style={[styles.filter, { backgroundColor: t.surfaceContainerHigh }]}
          >
            <Icon name="filter_list" size={20} color={t.onSurface} />
            <Text style={[styles.dayText, medium, { color: t.onSurface }]}>
              {tr('recordings.filter_button')}
            </Text>
            {count > 0 && (
              <View style={[styles.badge, { backgroundColor: t.primary }]}>
                <Text
                  style={[styles.badgeText, medium, { color: t.onPrimary }]}
                >
                  {count}
                </Text>
              </View>
            )}
          </View>
        </Pressable>
      </View>
      {(chips.length > 0 || (count > 0 && !upright)) && (
        <View style={styles.row}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.shrink}
            contentContainerStyle={styles.chips}
          >
            {chips}
          </ScrollView>
          {!upright && reset}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    marginTop: 4,
    gap: 8,
  },
  shrink: { flexGrow: 0, flexShrink: 1 },
  grow: { flex: 1 },
  segments: { alignItems: 'center' },
  fill: { flexGrow: 1 },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 24,
  },
  day: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48 },
  dayAlone: { paddingHorizontal: 16 },
  dayText: { fontSize: 14, maxWidth: 160 },
  filterTouch: { height: 48, justifyContent: 'center' },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 14,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, lineHeight: 16 },
  chips: { gap: 6 },
  reset: { height: 48, paddingHorizontal: 12, justifyContent: 'center' },
});
