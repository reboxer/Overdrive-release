// Car: the clips under their day, more of them on reaching the end, and what shows while there are none.
import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import type { Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { fullDay } from '@i18n/dateText';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { keyOf } from '@lib/clip';
import { keptState } from '../events';
import type { SafeKeep } from '../useClipSafeKeep';
import ClipRow from './ClipRow';
import { EmptyPane, Pill, type MenuEntry } from './parts';
import type { Library } from './useLibrary';
import Skeleton from '@components/feedback/Skeleton';

/** All days: a header per day. One day: per part of it. */
function sectionOf(c: Clip, oneDay: boolean): string {
  if (oneDay) {
    const hour = new Date(c.timestamp).getHours();
    const part =
      hour >= 5 && hour < 12
        ? 'morning'
        : hour >= 12 && hour < 17
        ? 'afternoon'
        : hour >= 17 && hour < 21
        ? 'evening'
        : 'night';
    return tr(`recordings.section_${part}`);
  }
  if (c.bucketLabel === 'Today') return tr('recordings.date_today');
  if (c.bucketLabel === 'Yesterday') return tr('recordings.date_yesterday');
  return fullDay(c.timestamp);
}

type Item = { header: string; key: string } | { clip: Clip; key: string };

export default function ClipList({
  library,
  oneDay,
  filtered,
  active,
  selected,
  durations,
  safeKeep,
  onPress,
  onHold,
  onShare,
  menuOf,
  onClear,
}: {
  library: Library;
  oneDay: boolean;
  filtered: boolean;
  /** The key of the clip in the player. */
  active: string | null;
  /** Null while not choosing. */
  selected: Set<string> | null;
  durations: Record<string, number>;
  safeKeep: SafeKeep;
  onPress: (clip: Clip) => void;
  onHold: (clip: Clip) => void;
  onShare: (clip: Clip) => void;
  menuOf: (clip: Clip) => MenuEntry[];
  onClear: () => void;
}) {
  const t = useTheme();
  const { rows, status, more, progress, loadMore, refresh } = library;
  const items = useMemo(() => {
    const list: Item[] = [];
    let last = '';
    for (const clip of rows) {
      const header = sectionOf(clip, oneDay);
      if (header !== last) {
        list.push({ header, key: `h-${header}-${keyOf(clip)}` });
        last = header;
      }
      list.push({ clip, key: keyOf(clip) });
    }
    return list;
  }, [rows, oneDay]);
  const sticky = useMemo(
    () => items.flatMap((it, i) => ('header' in it ? [i] : [])),
    [items],
  );
  const render: ListRenderItem<Item> = useCallback(
    ({ item }) =>
      'header' in item ? (
        <Text
          accessibilityRole="header"
          style={[
            styles.header,
            medium,
            { color: t.onSurfaceVariant, backgroundColor: t.background },
          ]}
        >
          {item.header.toUpperCase()}
        </Text>
      ) : (
        <ClipRow
          clip={item.clip}
          active={item.key === active}
          selecting={selected !== null}
          selected={selected?.has(item.key) ?? false}
          duration={durations[item.key]}
          safeKeep={
            safeKeep.on ? keptState(item.clip, safeKeep.states) : undefined
          }
          onPress={onPress}
          onHold={onHold}
          onShare={onShare}
          menuOf={menuOf}
        />
      ),
    [
      t,
      active,
      selected,
      durations,
      safeKeep.on,
      safeKeep.states,
      onPress,
      onHold,
      onShare,
      menuOf,
    ],
  );

  if (!rows.length) {
    const retry = (
      <Pill label={tr('recordings.action_retry')} onPress={refresh} />
    );
    if (status === 'loading' || status === 'refreshing')
      return (
        <View accessibilityLabel={tr('recordings.recording_library_loading')}>
          {[0, 1, 2, 3, 4].map(i => (
            <Skeleton
              key={i}
              style={[
                styles.skeleton,
                { backgroundColor: t.surfaceContainerLow },
              ]}
            />
          ))}
        </View>
      );
    if (status === 'warming')
      return (
        <EmptyPane
          icon="recording_file"
          title={tr('recordings.building_index_title')}
          body={
            progress?.total
              ? tr('recordings.building_index_progress', {
                  done: progress.done,
                  total: progress.total,
                })
              : tr('recordings.building_index_body')
          }
        >
          <Spinner instant />
        </EmptyPane>
      );
    if (status === 'down')
      return (
        <EmptyPane
          icon="recording_file"
          title={tr('recordings.index_down_title')}
          body={tr('recordings.index_down_body')}
        >
          {retry}
        </EmptyPane>
      );
    if (status === 'failed' || status === 'stale')
      return (
        <EmptyPane
          icon="error"
          title={tr('recordings.recording_library_fatal_title')}
          body={tr('recordings.recording_library_fatal_body')}
        >
          {retry}
        </EmptyPane>
      );
    return filtered ? (
      <EmptyPane
        icon="recording_file"
        title={tr('recordings.empty_title')}
        body={tr('recordings.empty_body')}
      >
        <Pill label={tr('recordings.empty_clear_filters')} onPress={onClear} />
      </EmptyPane>
    ) : (
      <EmptyPane
        icon="recording_file"
        title={tr('recordings.empty_disk_title')}
        body={tr('recordings.empty_disk_body')}
      />
    );
  }

  const bar =
    status === 'refreshing'
      ? { text: 'recordings.recording_library_refreshing', busy: true }
      : status === 'stale'
      ? {
          text: 'recordings.recording_library_refresh_error',
          busy: false,
          retry: refresh,
        }
      : more === 'loading'
      ? { text: 'recordings.recording_library_loading_more', busy: true }
      : more === 'failed'
      ? {
          text: 'recordings.recording_library_page_error',
          busy: false,
          retry: loadMore,
        }
      : null;
  return (
    <View style={styles.flex}>
      <FlashList
        data={items}
        renderItem={render}
        keyExtractor={i => i.key}
        getItemType={i => ('header' in i ? 'header' : 'clip')}
        stickyHeaderIndices={sticky}
        onEndReached={loadMore}
        onEndReachedThreshold={1}
        contentContainerStyle={styles.list}
      />
      {bar && (
        <View pointerEvents="box-none" style={styles.barSpot}>
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.bar,
              {
                backgroundColor: t.surfaceContainerHigh,
                borderColor: t.outlineVariant,
              },
            ]}
          >
            {bar.busy && <Spinner instant size={24} />}
            <Text style={[styles.barText, { color: t.onSurface }]}>
              {tr(bar.text)}
            </Text>
            {bar.retry && (
              <Text
                accessibilityRole="button"
                onPress={bar.retry}
                style={[styles.retry, medium, { color: t.primary }]}
              >
                {tr('recordings.action_retry')}
              </Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingBottom: 72 },
  header: {
    paddingHorizontal: 6,
    paddingVertical: 8,
    fontSize: 12,
    letterSpacing: 0.96,
  },
  skeleton: { height: 96, marginVertical: 2, borderRadius: 12 },
  barSpot: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 8,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 28,
    borderWidth: 1,
  },
  barText: { maxWidth: 320, flexShrink: 1, fontSize: 14 },
  retry: { paddingVertical: 14, paddingHorizontal: 8, fontSize: 14 },
});
