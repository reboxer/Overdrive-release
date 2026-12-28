// Browser: the shown day's moments beside the picture; on a phone, every moment beside its time on the strip.
import React, { memo, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import ClipPicture from '../../ClipPicture';
import { ICON } from './icons';
import { detailOf, passes, type Moment } from './momentData';
import { useView, type Session } from './session';
import { MIN, timeText } from './zone';

/** Scrolled by hand, the list stays where it is this long. */
const HOLD = 5000;
const ROW = 64;
const FEED_ROW = 56;
const FEED_GAP = 4;
/** A finger that moves further than this drags the strip. */
const SLOP = 8;

const Row = memo(function MomentRow({
  session,
  moment,
  on,
  small = false,
}: {
  session: Session;
  moment: Moment;
  on: boolean;
  small?: boolean;
}) {
  const t = useWebTokens();
  const [over, setOver] = useState(false);
  const status = on
    ? { text: tr('tlview.playing'), color: t.primary }
    : moment.level === 'critical'
    ? { text: tr('tlview.critical'), color: t.bad }
    : moment.level === 'alert'
    ? { text: tr('tlview.alert'), color: t.warning }
    : null;
  return (
    <Pressable
      accessibilityRole="button"
      aria-current={on || undefined}
      onPress={() => session.openMoment(moment)}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={[
        styles.row,
        small && styles.rowSmall,
        (on || over) && { backgroundColor: t.cssWell },
        over && !on && styles.over,
      ]}
    >
      <View
        style={[
          styles.picture,
          small && styles.pictureSmall,
          { backgroundColor: t.cssWell },
        ]}
      >
        <ClipPicture
          clip={{ thumbnailUrl: moment.seg.thumbUrl ?? '' }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.words}>
        <View style={styles.line}>
          <Text
            style={[
              styles.time,
              small && styles.timeSmall,
              { color: t.onSurface },
            ]}
          >
            {timeText(moment.t, session.zone)}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.kind,
              small && styles.timeSmall,
              { color: t.onSurface },
            ]}
          >
            {moment.label}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.detail,
            small && styles.detailSmall,
            { color: t.onSurfaceVariant },
          ]}
        >
          {detailOf(moment)}
        </Text>
      </View>
      {status && (
        <View style={styles.status}>
          {on ? (
            <LineIcon icon={ICON.playing} size={12} color={status.color} />
          ) : (
            <View style={[styles.dot, { backgroundColor: status.color }]} />
          )}
          <Text
            style={[
              styles.statusText,
              small && styles.detailSmall,
              { color: status.color },
            ]}
          >
            {status.text}
          </Text>
        </View>
      )}
    </Pressable>
  );
});

export function MomentList({ session }: { session: Session }) {
  const t = useWebTokens();
  const all = useView(session, v => v.moments);
  const day = useView(session, v => v.day);
  const filter = useView(session, v => v.filter);
  const current = useView(session, v => v.moment);
  const scrubbing = useView(session, v => v.scrubbing);
  const list = useRef<ScrollView>(null);
  const touched = useRef(0);
  const moments = all.filter(m => m.day === day && passes(m, filter));
  const at = moments.findIndex(m => m.id === current);

  useEffect(() => {
    const el = list.current?.getScrollableNode() as HTMLElement | undefined;
    if (!el) return;
    const note = () => {
      touched.current = Date.now();
    };
    const events = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
    events.forEach(e => el.addEventListener(e, note, { passive: true }));
    return () => events.forEach(e => el.removeEventListener(e, note));
  }, []);
  useEffect(() => {
    const el = list.current?.getScrollableNode() as HTMLElement | undefined;
    if (!el || at < 0 || Date.now() - touched.current < HOLD) return;
    const top = at * ROW;
    if (top >= el.scrollTop && top + ROW <= el.scrollTop + el.clientHeight)
      return;
    list.current?.scrollTo({
      y: Math.max(0, top - (el.clientHeight - ROW) / 2),
      animated: true,
    });
  }, [at]);

  return (
    <View style={[styles.pane, scrubbing && styles.dim]}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: t.onSurface }]}
        >
          {tr('tlview.moments')}
        </Text>
        {!!moments.length && (
          <Text
            accessibilityLabel={tr('tlview.momentsCount', {
              count: moments.length,
            })}
            style={[styles.count, { color: t.onSurfaceVariant }]}
          >
            {moments.length}
          </Text>
        )}
      </View>
      <ScrollView
        ref={list}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      >
        {moments.map(m => (
          <Row key={m.id} session={session} moment={m} on={m.id === current} />
        ))}
      </ScrollView>
    </View>
  );
}

interface Placed {
  moment: Moment;
  top: number;
}

/** Rows at their moment on the strip, each pushed below the one before. */
function placed(session: Session, height: number): Placed[] {
  const { moments, filter } = session.view;
  const rows: { moment: Moment; pos: number }[] = [];
  for (const moment of moments) {
    if (!passes(moment, filter)) continue;
    const pos = session.posOf(moment.t);
    // Rows above the edge still push the ones below them.
    if (pos === null || pos < -8 * FEED_ROW || pos > height + FEED_ROW)
      continue;
    rows.push({ moment, pos });
  }
  let bottom = -Infinity;
  return rows
    .sort((a, b) => a.pos - b.pos)
    .map(({ moment, pos }) => {
      const top = Math.max(pos - FEED_ROW / 2, bottom + FEED_GAP);
      bottom = top + FEED_ROW;
      return { moment, top: Math.round(top) };
    })
    .filter(r => r.top <= height && r.top + FEED_ROW >= 0);
}

/** Lies over the upright strip; a drag that begins on a row moves the strip. */
export function MomentFeed({
  session,
  height,
}: {
  session: Session;
  height: number;
}) {
  const current = useView(session, v => v.moment);
  const scrubbing = useView(session, v => v.scrubbing);
  const moments = useView(session, v => v.moments);
  const [rows, setRows] = useState<Placed[]>([]);
  const box = useRef<View>(null);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      setRows(placed(session, height));
    };
    const soon = () => {
      frame ||= requestAnimationFrame(draw);
    };
    soon();
    const stop = session.onMove(soon);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [session, height, moments]);

  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!el) return;
    let drag: { id: number; y: number; t: number; moved: boolean } | null =
      null;
    const down = (e: PointerEvent) => {
      if (e.button > 0) return;
      drag = {
        id: e.pointerId,
        y: e.clientY,
        t: session.playhead,
        moved: false,
      };
    };
    const move = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      const by = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(by) < SLOP) return;
        drag.moved = true;
        el.setPointerCapture(e.pointerId);
        session.beginScrub();
      }
      const a = session.posOf(drag.t);
      const b = session.posOf(drag.t + MIN);
      if (a !== null && b !== null && a !== b)
        session.drag(drag.t - (by * MIN) / (b - a));
    };
    const up = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      const { moved } = drag;
      drag = null;
      if (moved) session.endScrub();
      moved && window.addEventListener('click', swallow, { capture: true });
      setTimeout(
        () => window.removeEventListener('click', swallow, { capture: true }),
        0,
      );
    };
    // The drag's own release is not a press on the row.
    const swallow = (e: MouseEvent) => e.stopPropagation();
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [session]);

  return (
    <View
      ref={box}
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, scrubbing && styles.dim]}
    >
      {rows.map(({ moment, top }) => (
        <View
          key={moment.id}
          style={[styles.fed, { transform: [{ translateY: top }] }]}
        >
          <Row
            small
            session={session}
            moment={moment}
            on={moment.id === current}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, minWidth: 0, minHeight: 0 },
  dim: { opacity: 0.45 },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    minHeight: 30,
    paddingHorizontal: 8,
  },
  title: { fontSize: 15, fontWeight: '600' },
  count: { fontSize: 13, fontWeight: '500' },
  list: { flex: 1, minHeight: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW - 2,
    marginBottom: 2,
    paddingStart: 4,
    paddingEnd: 10,
    borderRadius: 14,
  },
  rowSmall: {
    height: FEED_ROW,
    marginBottom: 0,
    // A drag that begins here is the strip's, not the page's.
    ...({ touchAction: 'none' } as object),
  },
  over: { opacity: 0.85 },
  picture: { width: 72, height: 54, borderRadius: 9, overflow: 'hidden' },
  pictureSmall: { width: 64, height: 48, borderRadius: 8 },
  words: { flex: 1, minWidth: 0, marginHorizontal: 12 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 9 },
  time: { fontSize: 15.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
  timeSmall: { fontSize: 14.5 },
  kind: { flex: 1, minWidth: 0, fontSize: 15.5, fontWeight: '500' },
  detail: { marginTop: 3, fontSize: 12.5 },
  detailSmall: { fontSize: 11.5 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { fontSize: 12.5, fontWeight: '600' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  fed: { position: 'absolute', top: 0, start: 76, end: 12 },
});
