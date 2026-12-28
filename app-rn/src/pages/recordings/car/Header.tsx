// Car: the Recordings page's top row: how much there is, the place search and the page's buttons; while choosing
// clips, what to do with them.
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { LibraryStats } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { carFileSize } from '@i18n/carFormat';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import { Pill, Segments } from './parts';
import { useTimeline } from './timeline/native';
import { pickTimelineDay } from './timeline/pickDay';
import Skeleton from '@components/feedback/Skeleton';
import IconButton from '@components/buttons/IconButton';

export type RecordingsView = 'list' | 'timeline';

/** List | Timeline, on both of them. */
export function ViewSwitch({
  value,
  onChange,
}: {
  value: RecordingsView;
  onChange: (view: RecordingsView) => void;
}) {
  return (
    <Segments
      items={[
        { id: 'list', label: tr('recordings.timeline_tab_list') },
        { id: 'timeline', label: tr('recordings.timeline_tab_timeline') },
      ]}
      value={value}
      onChange={onChange}
      spot="recordings.view"
    />
  );
}

/** The timeline's row: the day it is at, and Live. */
export function TimelineHeader({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const navigation = useNavigation();
  const day = useTimeline(s => s.dayText);
  const pill = (
    icon: React.ReactNode,
    text: string,
    onPress: () => void,
    label?: string,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: t.outlineVariant }}
      style={[styles.datePill, { backgroundColor: t.surfaceContainerHigh }]}
    >
      {icon}
      <Text style={[styles.actionText, medium, { color: t.onSurface }]}>
        {text}
      </Text>
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {children}
      <View style={styles.push} />
      {pill(
        <Icon name="events" size={20} color={t.onSurfaceVariant} />,
        day,
        pickTimelineDay,
        `${tr('recordings.timeline_cd_date')}, ${day}`,
      )}
      {pill(<View style={styles.live} />, tr('recordings.timeline_live'), () =>
        navigation.navigate('live' as never),
      )}
      <IconButton
        icon="settings"
        label={tr('recordings.recordings_action_settings')}
        onPress={() => navigation.navigate('recording' as never)}
      />
    </View>
  );
}

export function Header({
  stats,
  search,
  onSearch,
  onSelect,
  watching,
  children,
}: {
  /** undefined while it loads, null when the index is down. */
  stats: LibraryStats | null | undefined;
  search: string;
  onSearch: (text: string) => void;
  onSelect: () => void;
  /** The Surveillance clips are listed: Settings opens theirs. */
  watching: boolean;
  /** List | Timeline. */
  children: React.ReactNode;
}) {
  const t = useTheme();
  const navigation = useNavigation();
  const summary =
    stats === undefined
      ? null
      : stats === null
      ? tr('recordings.recordings_summary_index_down')
      : tr('recordings.recordings_summary_format', {
          today: stats.totalTodayCount ?? 0,
          total: stats.totalCount ?? 0,
          size: carFileSize(stats.totalSize ?? 0),
        });
  return (
    <View style={styles.row}>
      {summary === null ? (
        <Skeleton
          style={[styles.skeleton, { backgroundColor: t.surfaceContainerHigh }]}
        />
      ) : (
        <Text
          numberOfLines={2}
          style={[styles.summary, { color: t.onSurfaceVariant }]}
        >
          {summary}
        </Text>
      )}
      {children}
      <View
        style={[styles.search, { backgroundColor: t.surfaceContainerHigh }]}
      >
        <Icon name="location_pin" size={22} color={t.onSurfaceVariant} />
        <TextInput
          value={search}
          onChangeText={onSearch}
          placeholder={tr('recordings.place_search_hint')}
          placeholderTextColor={t.onSurfaceVariant}
          returnKeyType="search"
          maxLength={64}
          style={[styles.input, { color: t.onSurface }]}
        />
        {!!search && (
          <IconButton
            icon="clear"
            size={20}
            label={tr('recordings.recording_library_clear_search')}
            onPress={() => onSearch('')}
          />
        )}
      </View>
      <Pill
        icon="check_circle"
        label={tr('recordings.rec_action_select')}
        accessibilityLabel={tr('recordings.recording_library_select')}
        onPress={onSelect}
      />
      <IconButton
        icon="sd_card"
        label={tr('recordings.factory_dvr_open')}
        onPress={() => navigation.navigate('factoryDvr' as never)}
      />
      <IconButton
        icon="settings"
        label={tr('recordings.recordings_action_settings')}
        onPress={() =>
          navigation.navigate(
            (watching ? 'surveillance' : 'recording') as never,
          )
        }
      />
    </View>
  );
}

export function SelectionBar({
  count,
  busy,
  onCancel,
  onAll,
  onShare,
  onDelete,
}: {
  count: number;
  busy: boolean;
  onCancel: () => void;
  onAll: () => void;
  onShare: () => void;
  onDelete: () => void;
}) {
  const t = useTheme();
  const ink = t.onPrimaryContainer;
  const none = count === 0 || busy;
  const action = (
    label: string,
    onPress: () => void,
    disabled: boolean,
    icon?: 'share' | 'delete',
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: t.outlineVariant }}
      style={[styles.action, disabled && styles.off]}
    >
      {icon && <Icon name={icon} size={20} color={ink} />}
      <Text style={[styles.actionText, medium, { color: ink }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View
      style={[styles.row, styles.bar, { backgroundColor: t.primaryContainer }]}
    >
      <IconButton
        icon="clear"
        size={22}
        color={ink}
        label={tr('common.action_cancel')}
        onPress={onCancel}
      />
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.count, medium, { color: ink }]}
      >
        {tr('recordings.selected_count', { n: count })}
      </Text>
      {action(tr('common.action_select_all'), onAll, busy)}
      {action(tr('recordings.action_share'), onShare, none, 'share')}
      {action(tr('common.action_delete'), onDelete, none, 'delete')}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 48, gap: 8 },
  skeleton: { width: 196, height: 14, borderRadius: 7 },
  summary: {
    maxWidth: 320,
    marginEnd: 4,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 24,
    paddingStart: 16,
  },
  input: { flex: 1, height: 48, paddingHorizontal: 10, fontSize: 15 },
  bar: { borderRadius: 24, paddingEnd: 12 },
  count: { flex: 1, fontSize: 15 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 12,
  },
  actionText: { fontSize: 14 },
  off: { opacity: 0.38 },
  push: { flex: 1 },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingStart: 10,
    paddingEnd: 12,
    borderRadius: 20,
    overflow: 'hidden',
  },
  live: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF5449',
  },
});
