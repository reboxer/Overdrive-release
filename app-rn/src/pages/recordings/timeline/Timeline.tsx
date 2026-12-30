// The Recordings timeline: one picture over every clip of the day, its moments beside or below it, and the time strip.
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Icon from '@components/icons/Icon';
import { useOnMount } from '@hooks/useOnMount';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { medium } from '@theme/fonts';
import Choices from './Choices';
import { useTimelineColours } from './look';
import MomentList from './MomentList';
import { FILTERS, type FilterKey } from './moments';
import Picture from './Picture';
import { useView, type Session } from './session';
import Strip from './strip/Strip';
import { FULL, useFullScreen } from './useFullScreen';
import { useKeys } from './useKeys';
import { DAY, HOUR } from './zone';

const ZOOMS = {
  zoomDay: DAY,
  zoom6h: 6 * HOUR,
  zoom1h: HOUR,
  zoom10m: HOUR / 6,
};
type Zoom = keyof typeof ZOOMS;
const FILTER_TEXT: Record<FilterKey, string> = {
  all: 'filterAll',
  people: 'filterPeople',
  vehicles: 'filterVehicles',
  alerts: 'filterAlerts',
};
/** The most of the row's width the picture takes beside the moments. */
const PICTURE_MAX = 0.58;
/** And of the page's height above them. */
const PICTURE_HIGH = 0.45;
const STRIP = 104;
const STRIP_LOW = 80;

/** The preset within 5 % of the strip's zoom. */
const zoomOf = (span: number) =>
  (Object.keys(ZOOMS) as Zoom[]).find(
    z => Math.abs(span - ZOOMS[z]) <= ZOOMS[z] / 20,
  ) ?? null;

/** low: a phone on its side. */
export function useTimelineLayout() {
  const { width, height } = useWindowDimensions();
  return { narrow: width < 700, low: width > height && height <= 500 };
}

function Offline({ session }: { session: Session }) {
  const t = useTimelineColours();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: t.raised }]}
    >
      <Icon name="signal_disconnected" size={24} color={t.textSoft} />
      <Text style={[styles.bannerText, { color: t.text }]}>
        {tr('tlview.offline')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => session.retry()}
        android_ripple={t.ripple}
        style={styles.retry}
      >
        <Text style={[styles.retryText, medium, { color: t.accent }]}>
          {tr('tlview.retry')}
        </Text>
      </Pressable>
    </View>
  );
}

function Panel({ session, low }: { session: Session; low: boolean }) {
  const t = useTimelineColours();
  const { filter, span } = useView(session, v => ({
    filter: v.filter,
    span: v.span,
  }));
  return (
    <View style={[styles.panel, { backgroundColor: t.panel }]}>
      {/* Narrower than the choices, the row scrolls. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.choices}
      >
        <Choices
          items={(Object.keys(FILTERS) as FilterKey[]).map(id => ({
            id,
            label: tr(`tlview.${FILTER_TEXT[id]}`),
          }))}
          value={filter}
          onChange={id => session.setFilter(id)}
        />
        <Choices
          items={(Object.keys(ZOOMS) as Zoom[]).map(id => ({
            id,
            label: tr(`tlview.${id}`),
          }))}
          value={zoomOf(span)}
          onChange={id => session.setSpan(ZOOMS[id])}
        />
      </ScrollView>
      <View
        onLayout={e => {
          session.width = e.nativeEvent.layout.width || session.width;
        }}
      >
        <Strip
          ref={session.setStrip}
          height={low ? STRIP_LOW : STRIP}
          span={span}
          onEvent={session.onStrip}
        />
      </View>
    </View>
  );
}

export default function Timeline({
  session,
  shown,
  full,
  onFull,
}: {
  session: Session;
  /** False behind the list or another page: it stays as it was, stopped. */
  shown: boolean;
  full: boolean;
  onFull: (full: boolean) => void;
}) {
  const offline = useView(session, v => v.offline);
  const { low } = useTimelineLayout();
  const [page, setPage] = useState({ width: 0, height: 0 });
  const [row, setRow] = useState({ width: 0, height: 0 });

  useOnMount(() => {
    session.open();
    const again = () => session.relabel();
    i18next.on('languageChanged', again);
    return () => {
      i18next.off('languageChanged', again);
      session.close();
    };
  });
  useEffect(() => session.setShown(shown), [session, shown]);
  useFullScreen(full, () => onFull(false));
  useKeys(session, shown, full, onFull);

  // Upright or narrow, the moments go below the strip.
  const stacked = !low && (page.width < 640 || page.height > page.width * 1.1);
  const most = full
    ? row
    : stacked
    ? { width: row.width, height: page.height * PICTURE_HIGH }
    : { width: row.width * PICTURE_MAX, height: row.height };
  const width = Math.floor(Math.min((most.height * 4) / 3, most.width));
  return (
    <View
      style={full ? FULL : styles.page}
      onLayout={e => {
        const { layout } = e.nativeEvent;
        // Behind the list it has no size; it keeps the one it had.
        if (layout.width && !full) setPage(layout);
      }}
    >
      {offline && !full && <Offline session={session} />}
      <View
        style={[
          styles.row,
          stacked && !full ? styles.rowStacked : styles.rowFills,
          full && styles.middle,
        ]}
        onLayout={e =>
          e.nativeEvent.layout.width && setRow(e.nativeEvent.layout)
        }
      >
        <Picture
          session={session}
          width={width}
          height={Math.floor(width * 0.75)}
          shown={shown}
          full={full}
          onFull={onFull}
        />
        {!stacked && !full && (
          <View style={styles.beside}>
            <MomentList session={session} />
          </View>
        )}
      </View>
      {/* Full screen, the strip only goes out of sight: it keeps its size and place. */}
      <View style={full && styles.gone}>
        <Panel session={session} low={low} />
      </View>
      {stacked && !full && (
        <View style={styles.below}>
          <MomentList session={session} />
        </View>
      )}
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
  row: { flexDirection: 'row' },
  rowFills: { flex: 1, minHeight: 0 },
  rowStacked: { justifyContent: 'center' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  beside: { flex: 1, minWidth: 0, marginStart: 16 },
  below: { flex: 1, minHeight: 0, marginTop: 8 },
  panel: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    borderRadius: 20,
  },
  gone: { display: 'none' },
  choices: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    height: 56,
  },
});
