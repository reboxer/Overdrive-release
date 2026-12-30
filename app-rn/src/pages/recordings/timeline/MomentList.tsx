// The shown day's moments beside the picture; the one under the playhead stays in view.
import React, { memo, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from 'react-native';
import Skeleton from '@components/feedback/Skeleton';
import Icon from '@components/icons/Icon';
import { tr } from '@i18n/useT';
import { medium } from '@theme/fonts';
import ClipPicture from '../ClipPicture';
import { useTimelineColours } from './look';
import { detailOf, type Moment } from './moments';
import { useView, type Session } from './session';
import { timeText } from './zone';

/** Scrolled by hand, the list stays where it is this long. */
const HOLD = 5000;
const ROW = 72;
const VIEWABLE = { itemVisiblePercentThreshold: 100 };

const Row = memo(function MomentRow({
  moment,
  session,
  current,
  running,
}: {
  moment: Moment;
  session: Session;
  current: boolean;
  running: boolean;
}) {
  const t = useTimelineColours();
  const time = timeText(moment.start, session.zone);
  const detail = detailOf(moment);
  const status = running
    ? { text: tr('tlview.playing'), color: t.accent }
    : moment.level === 'critical'
    ? { text: tr('tlview.critical'), color: t.bad }
    : moment.level === 'alert'
    ? { text: tr('tlview.alert'), color: t.warning }
    : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: current }}
      accessibilityLabel={[time, moment.label, detail, status?.text]
        .filter(Boolean)
        .join(', ')}
      onPress={() => session.openMoment(moment)}
      android_ripple={t.ripple}
      style={[styles.row, current && { backgroundColor: t.raised }]}
    >
      <View style={[styles.thumb, { backgroundColor: t.chosen }]}>
        <ClipPicture
          clip={{ thumbnailUrl: moment.seg.thumbUrl }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.words}>
        <View style={styles.line}>
          <Text style={[styles.time, { color: t.text }]}>{time}</Text>
          <Text
            numberOfLines={1}
            style={[styles.kind, medium, { color: t.text }]}
          >
            {moment.label}
          </Text>
        </View>
        {!!detail && (
          <Text
            numberOfLines={1}
            style={[styles.detail, { color: t.textSoft }]}
          >
            {detail}
          </Text>
        )}
      </View>
      {status && (
        <View style={styles.status}>
          {running ? (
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

export default function MomentList({ session }: { session: Session }) {
  const t = useTimelineColours();
  const { moments, current, running, scrubbing, loading, empty } = useView(
    session,
    v => ({
      moments: v.moments,
      current: v.moment,
      running: v.running,
      scrubbing: v.scrubbing,
      loading: v.loading,
      empty: v.empty,
    }),
  );
  const list = useRef<FlatList<Moment>>(null);
  const touched = useRef(0);
  const visible = useRef(new Set<string>());
  const [onVisible] = useState(
    () =>
      ({ viewableItems }: { viewableItems: ViewToken[] }) => {
        visible.current = new Set(viewableItems.map(v => v.key));
      },
  );
  const touch = () => {
    touched.current = Date.now();
  };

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
          style={[styles.title, medium, { color: t.text }]}
        >
          {tr('tlview.moments')}
        </Text>
        <Text style={[styles.count, { color: t.textSoft }]}>
          {tr('tlview.momentsCount', { count: moments.length })}
        </Text>
      </View>
      <View style={styles.body}>
        <FlatList
          ref={list}
          style={StyleSheet.absoluteFill}
          data={moments}
          keyExtractor={m => m.id}
          extraData={running}
          getItemLayout={(_, index) => ({
            length: ROW,
            offset: ROW * index,
            index,
          })}
          onScrollBeginDrag={touch}
          {...{ onWheel: touch }}
          onViewableItemsChanged={onVisible}
          viewabilityConfig={VIEWABLE}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Row
              moment={item}
              session={session}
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
                style={[styles.skeleton, { backgroundColor: t.raised }]}
              />
            ))}
          </View>
        )}
        {empty && (
          <View style={styles.empty} pointerEvents="none">
            <Text style={[styles.emptyText, { color: t.textSoft }]}>
              {empty}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, minWidth: 0, minHeight: 0 },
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
  body: { flex: 1, overflow: 'hidden' },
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
  words: { flex: 1, minWidth: 0, marginStart: 12 },
  line: { flexDirection: 'row', gap: 8 },
  time: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  kind: { flex: 1, minWidth: 0, fontSize: 16 },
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
