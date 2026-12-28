// Car: the Recordings timeline (TimelineFragment, layout-land): one picture over every clip of the day, its moments
// beside it, and the time strip below. The picture, the strip and what moves them are native (TimelineSession.kt).
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { MUTED } from '@components/media/VideoPlayer';
import { remembered } from '@platform/storage';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import { Segments } from '../parts';
import Moments from './Moments';
import { listen, timeline, useTimeline, type FilterKey } from './native';
import NativeStrip from './NativeStrip';
import Picture from './Picture';
import { useColorScheme } from '@theme/scheme';

const HOUR = 3600000;
const ZOOMS = { day: 24 * HOUR, '6h': 6 * HOUR, '1h': HOUR, '10m': HOUR / 6 };
type Zoom = keyof typeof ZOOMS;
const FILTERS: FilterKey[] = ['all', 'people', 'vehicles', 'alerts'];
/** The most of the row's width the picture takes. */
const PICTURE_MAX = 0.58;

/** The preset within 5 % of the strip's zoom. */
const zoomOf = (span: number) =>
  (Object.keys(ZOOMS) as Zoom[]).find(
    z => Math.abs(span - ZOOMS[z]) <= ZOOMS[z] / 20,
  ) ?? null;

export default function Timeline({
  at,
  end,
  shown,
  full,
  onFull,
  onLive,
}: {
  /** Where it first opens, playing. */
  at?: number;
  end?: number;
  /** False behind the list or another page: it stays as it was, paused. */
  shown: boolean;
  full: boolean;
  onFull: (full: boolean) => void;
  onLive: () => void;
}) {
  const t = useTheme();
  const scheme = useColorScheme();
  const filter = useTimeline(s => s.filter);
  const span = useTimeline(s => s.span);
  const away = useTimeline(s => s.load === 'OFFLINE' || s.load === 'ERROR');
  const [row, setRow] = useState({ width: 0, height: 0 });
  const [first] = useState({ at: at ?? 0, end: end ?? 0, live: onLive });

  // The strip takes its colours when it is made: another theme opens it again, where it was left.
  useEffect(() => {
    const stop = listen(first.live);
    const muted = remembered(MUTED);
    timeline.open(
      first.at,
      first.end,
      muted === null ? '' : muted === 'false' ? 'on' : 'off',
    );
    first.at = 0;
    first.end = 0;
    return () => {
      stop();
      timeline.close();
    };
  }, [first, scheme]);
  useEffect(() => timeline.setShown(shown), [shown, scheme]);

  const width = Math.floor(
    Math.min((row.height * 4) / 3, row.width * (full ? 1 : PICTURE_MAX)),
  );
  return (
    <View style={styles.page}>
      {away && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.banner, { backgroundColor: t.surfaceContainerHigh }]}
        >
          <Icon
            name="signal_disconnected"
            size={24}
            color={t.onSurfaceVariant}
          />
          <Text style={[styles.bannerText, { color: t.onSurface }]}>
            {tr('recordings.timeline_offline')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => timeline.retry()}
            android_ripple={{ color: t.outlineVariant }}
            style={styles.retry}
          >
            <Text style={[styles.retryText, medium, { color: t.primary }]}>
              {tr('recordings.timeline_retry')}
            </Text>
          </Pressable>
        </View>
      )}
      <View
        style={[styles.row, full && styles.rowFull]}
        onLayout={e => setRow(e.nativeEvent.layout)}
      >
        <Picture width={width} full={full} onFull={onFull} />
        {!full && <Moments />}
      </View>
      {/* Full screen, the strip only goes out of sight: it keeps its size and place. */}
      <View
        style={[
          styles.panel,
          { backgroundColor: t.surfaceContainer },
          full && styles.gone,
        ]}
      >
        <View style={styles.choices}>
          <Segments
            tall
            plain
            items={FILTERS.map(id => ({
              id,
              label: tr(`recordings.timeline_filter_${id}`),
            }))}
            value={filter}
            onChange={id => timeline.setFilter(id)}
          />
          <Segments
            tall
            plain
            items={(Object.keys(ZOOMS) as Zoom[]).map(id => ({
              id,
              label: tr(`recordings.timeline_zoom_${id}`),
            }))}
            value={zoomOf(span)}
            onChange={id => timeline.setSpan(ZOOMS[id])}
          />
        </View>
        <NativeStrip style={styles.strip} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    marginBottom: 12,
    paddingStart: 16,
    paddingEnd: 4,
    borderRadius: 12,
  },
  bannerText: { flex: 1, fontSize: 15 },
  retry: {
    height: 56,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 28,
    overflow: 'hidden',
  },
  retryText: { fontSize: 14 },
  row: { flex: 1, flexDirection: 'row' },
  rowFull: { justifyContent: 'center' },
  panel: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    borderRadius: 20,
  },
  gone: { display: 'none' },
  choices: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
  },
  strip: { height: 104 },
});
