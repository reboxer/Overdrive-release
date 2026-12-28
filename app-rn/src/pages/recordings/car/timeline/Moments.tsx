// Car: the shown day's moments beside the picture; the one under the playhead stays in view.
import React, { memo, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from 'react-native';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import ClipPicture from '../../ClipPicture';
import { timeline, useTimeline, type Moment } from './native';
import Skeleton from '@components/feedback/Skeleton';

/** Scrolled by hand, the list stays where it is this long. */
const HOLD = 5000;
const ROW = 72;

const Row = memo(function MomentRow({
  moment,
  current,
  running,
}: {
  moment: Moment;
  current: boolean;
  running: boolean;
}) {
  const t = useTheme();
  const playing = current && running;
  const status = playing
    ? { text: tr('recordings.timeline_playing'), color: t.primary }
    : moment.severity === 'CRITICAL'
    ? { text: tr('recordings.timeline_critical'), color: t.error }
    : moment.severity === 'ALERT'
    ? { text: tr('recordings.timeline_alert'), color: t.statusWarning }
    : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: current }}
      accessibilityLabel={[
        moment.time,
        moment.kind,
        moment.detail,
        status?.text,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => timeline.jump(moment.start, true)}
      android_ripple={{ color: t.outlineVariant }}
      style={[
        styles.row,
        current && { backgroundColor: t.surfaceContainerHigh },
      ]}
    >
      <View
        style={[styles.thumb, { backgroundColor: t.surfaceContainerHighest }]}
      >
        <ClipPicture
          clip={{ thumbnailUrl: moment.thumb }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.words}>
        <View style={styles.line}>
          <Text style={[styles.time, { color: t.onSurface }]}>
            {moment.time}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.kind, medium, { color: t.onSurface }]}
          >
            {moment.kind}
          </Text>
        </View>
        {!!moment.detail && (
          <Text
            numberOfLines={1}
            style={[styles.detail, { color: t.onSurfaceVariant }]}
          >
            {moment.detail}
          </Text>
        )}
      </View>
      {status && (
        <View style={styles.status}>
          {playing ? (
            <Icon name="tl_ic_playing" size={16} color={status.color} />
          ) : (
            <View style={[styles.dot, { backgroundColor: status.color }]} />
          )}
          <Text style={[styles.statusText, medium, { color: status.color }]}>
            {status.text}
          </Text>
        </View>
      )}
    </Pressable>
  );
});

export default function Moments() {
  const t = useTheme();
  const moments = useTimeline(s => s.moments);
  const current = useTimeline(s => s.moment);
  const running = useTimeline(s => s.running);
  const scrubbing = useTimeline(s => s.scrubbing);
  const loading = useTimeline(s => s.load === 'LOADING');
  const empty = useTimeline(s => s.empty);
  const list = useRef<FlatList<Moment>>(null);
  const touched = useRef(0);
  const visible = useRef(new Set<string>());
  const [onVisible] = useState(
    () =>
      ({ viewableItems }: { viewableItems: ViewToken[] }) => {
        visible.current = new Set(viewableItems.map(v => v.key));
      },
  );

  useEffect(() => {
    if (!current || visible.current.has(current)) return;
    if (Date.now() - touched.current < HOLD) return;
    const index = moments.findIndex(m => m.id === current);
    if (index >= 0)
      list.current?.scrollToIndex({
        index,
        viewPosition: 0.33,
        animated: true,
      });
  }, [current, moments]);

  return (
    <View style={[styles.pane, scrubbing && styles.dim]}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          style={[styles.title, medium, { color: t.onSurface }]}
        >
          {tr('recordings.timeline_moments')}
        </Text>
        <Text style={[styles.count, { color: t.onSurfaceVariant }]}>
          {tr('recordings.timeline_moments_count', { count: moments.length })}
        </Text>
      </View>
      <View style={styles.body}>
        <FlatList
          ref={list}
          data={moments}
          keyExtractor={m => m.id}
          extraData={running}
          getItemLayout={(_, index) => ({
            length: ROW,
            offset: ROW * index,
            index,
          })}
          onScrollBeginDrag={() => {
            touched.current = Date.now();
          }}
          onViewableItemsChanged={onVisible}
          viewabilityConfig={VIEWABLE}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Row
              moment={item}
              current={item.id === current}
              running={item.id === current && running}
            />
          )}
        />
        {loading && !moments.length && (
          <View importantForAccessibility="no-hide-descendants">
            {[0, 1, 2, 3].map(i => (
              <Skeleton
                key={i}
                style={[
                  styles.skeleton,
                  { backgroundColor: t.surfaceContainerHigh },
                ]}
              />
            ))}
          </View>
        )}
        {empty && (
          <View style={styles.empty} pointerEvents="none">
            <Text style={[styles.emptyText, { color: t.onSurfaceVariant }]}>
              {empty}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const VIEWABLE = { itemVisiblePercentThreshold: 100 };

const styles = StyleSheet.create({
  pane: { flex: 1, marginStart: 16 },
  dim: { opacity: 0.45 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 8,
  },
  title: { fontSize: 17 },
  count: { fontSize: 15, fontVariant: ['tabular-nums'] },
  body: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW - 4,
    marginBottom: 4,
    borderRadius: 16,
    paddingStart: 6,
    paddingEnd: 12,
    overflow: 'hidden',
  },
  thumb: { width: 84, height: 56, borderRadius: 9, overflow: 'hidden' },
  words: { flex: 1, marginStart: 12 },
  line: { flexDirection: 'row', gap: 8 },
  time: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  kind: { flex: 1, fontSize: 16 },
  detail: { marginTop: 4, fontSize: 14, fontVariant: ['tabular-nums'] },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginStart: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 14 },
  skeleton: { height: 64, marginBottom: 8, borderRadius: 8 },
  empty: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: { fontSize: 15, textAlign: 'center' },
});
