// Browser: the Recordings timeline (timeline-view.js): the picture with the day's moments beside it and the time
// strip below; on a phone the strip runs down the page with the moments along it.
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { setImmersive } from '@hooks/immersive';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens, type WebTokens } from '@theme/webTokens';
import { ICON } from './icons';
import { MomentFeed, MomentList } from './Moments';
import Picture from './Picture';
import { DayPopover, FILTER_KEYS, FilterPopover, filterText } from './popovers';
import { Session, titleOf, useView } from './session';
import { DAY, HOUR, MIN, SEC } from './zone';

const ZOOMS: [string, number][] = [
  ['zoomDay', DAY],
  ['zoom6h', 6 * HOUR],
  ['zoom1h', HOUR],
  ['zoom10m', 10 * MIN],
];
/** The most of the width the picture takes beside the moments. */
const PICTURE_MAX = 0.58;
const GAP = 12;

/** How the timeline is laid out; short: a phone on its side. */
export function useTimelineLayout() {
  const { width, height } = useWindowDimensions();
  const phone = width <= 700 && height > width;
  return { phone, short: !phone && width > height && height <= 500 };
}

/** The strip takes its colours from these names (timeline-strip.js). */
const colours = (t: WebTokens, background: string) => ({
  '--tlv-strip-bg': background,
  '--surface': t.body,
  '--on-surface': t.onSurface,
  '--on-surface-variant': t.onSurfaceVariant,
  '--outline': t.outline,
  '--outline-variant': t.outlineVariant,
  '--primary': t.primary,
  '--on-primary': t.onPrimary,
  '--status-warning': t.warning,
  '--status-danger': t.bad,
});

function StripHost({
  session,
  upright,
  background,
  height,
}: {
  session: Session;
  upright: boolean;
  background: string;
  height?: number;
}) {
  const t = useWebTokens();
  const host = useRef<View>(null);
  const names = JSON.stringify(colours(t, background));
  useEffect(() => {
    const el = host.current as unknown as HTMLElement;
    for (const [name, value] of Object.entries(JSON.parse(names)))
      el.style.setProperty(name, value as string);
    return session.mountStrip(el, upright);
  }, [session, upright, names]);
  return (
    <View
      ref={host}
      style={upright ? StyleSheet.absoluteFill : { height, minWidth: 0 }}
    />
  );
}

function Choice({
  label,
  on,
  short,
  onPress,
}: {
  label: string;
  on: boolean;
  short: boolean;
  onPress: () => void;
}) {
  const t = useWebTokens();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      style={[
        styles.choice,
        short && styles.choiceShort,
        on && { backgroundColor: t.cssWell2 },
      ]}
    >
      <Text
        style={[
          styles.choiceText,
          on && styles.strong,
          { color: on ? t.onSurface : t.onSurfaceVariant },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function StripPanel({
  session,
  short,
  onHeight,
}: {
  session: Session;
  short: boolean;
  onHeight: (height: number) => void;
}) {
  const t = useWebTokens();
  const filter = useView(session, v => v.filter);
  const span = useView(session, v => v.span);
  return (
    <View
      onLayout={e => onHeight(e.nativeEvent.layout.height)}
      style={[
        styles.panel,
        short && styles.panelShort,
        { backgroundColor: t.tile },
      ]}
    >
      <View style={[styles.choices, short && styles.choicesShort]}>
        <View style={styles.group}>
          {FILTER_KEYS.map(key => (
            <Choice
              key={key}
              label={filterText(key)}
              on={key === filter}
              short={short}
              onPress={() => session.setFilter(key)}
            />
          ))}
        </View>
        <View style={styles.group}>
          {ZOOMS.map(([key, ms]) => (
            <Choice
              key={key}
              label={tr(`tlview.${key}`)}
              on={Math.abs(span - ms) <= ms * 0.02}
              short={short}
              onPress={() => session.setSpan(ms)}
            />
          ))}
        </View>
      </View>
      <StripHost
        session={session}
        upright={false}
        background={t.tile}
        height={short ? 72 : 88}
      />
    </View>
  );
}

export function LiveLink({
  wide,
  onPress,
}: {
  wide?: boolean;
  onPress: () => void;
}) {
  const t = useWebTokens();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.pill, { backgroundColor: t.cssWell }, wide && styles.wide]}
    >
      <View style={styles.live} />
      <Text style={[styles.pillText, { color: t.onSurface }]}>
        {tr('tlview.live')}
      </Text>
    </Pressable>
  );
}

/** The day shown, which opens the day picker. */
export function DayPill({ session }: { session: Session }) {
  const t = useWebTokens();
  const day = useView(session, v => v.day);
  const today = useView(session, v => v.today);
  const title = day && today ? titleOf(session.view) : null;
  return (
    <DayPopover
      session={session}
      trigger={open => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('tlview.ariaDate')}
          onPress={() => title && open()}
          style={[styles.pill, { backgroundColor: t.cssWell }]}
        >
          <LineIcon icon={ICON.day} size={16} color={t.onSurfaceVariant} />
          <Text style={[styles.pillText, { color: t.onSurface }]}>
            {title && (
              <>
                <Text style={styles.strong}>{title.near ?? title.date}</Text>
                {title.near && ` · ${title.date}`}
              </>
            )}
          </Text>
          <LineIcon icon={ICON.caret} size={16} color={t.onSurfaceVariant} />
        </Pressable>
      )}
    />
  );
}

/** A phone's bar: the day, the filter, and back to the list. */
function PhoneBar({
  session,
  onList,
  onLive,
}: {
  session: Session;
  onList: () => void;
  onLive: () => void;
}) {
  const t = useWebTokens();
  const day = useView(session, v => v.day);
  const today = useView(session, v => v.today);
  const filter = useView(session, v => v.filter);
  const title = day && today ? titleOf(session.view) : null;
  return (
    <View style={styles.phoneBar}>
      <View style={styles.phoneFill}>
        <DayPopover
          session={session}
          trigger={open => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('tlview.ariaDate')}
              onPress={() => title && open()}
              style={styles.phoneDay}
            >
              <Text style={[styles.phoneTitle, { color: t.onSurface }]}>
                {title?.near ?? title?.date}
              </Text>
              {title?.near && (
                <Text
                  numberOfLines={1}
                  style={[styles.phoneDate, { color: t.onSurfaceVariant }]}
                >
                  {title.date}
                </Text>
              )}
              <LineIcon
                icon={ICON.caret}
                size={16}
                color={t.onSurfaceVariant}
              />
            </Pressable>
          )}
        >
          <View style={styles.phoneLive}>
            <LiveLink wide onPress={onLive} />
          </View>
        </DayPopover>
      </View>
      <FilterPopover
        session={session}
        trigger={open => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('tlview.ariaFilter')}
            onPress={() => title && open()}
            style={styles.phoneButton}
          >
            <LineIcon icon={ICON.filter} size={20} color={t.onSurface} />
            {filter !== 'all' && (
              <View style={[styles.mark, { backgroundColor: t.primary }]} />
            )}
          </Pressable>
        )}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('tlview.ariaListView')}
        onPress={onList}
        style={styles.phoneButton}
      >
        <LineIcon icon={ICON.list} size={20} color={t.onSurface} />
      </Pressable>
    </View>
  );
}

export default function Timeline({
  session,
  shown,
  onList,
  onLive,
}: {
  session: Session;
  /** False behind the list or another page: it stays as it was, stopped. */
  shown: boolean;
  onList: () => void;
  onLive: () => void;
}) {
  const t = useWebTokens();
  const win = useWindowDimensions();
  const { phone, short } = useTimelineLayout();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [panel, setPanel] = useState(136);
  const [feed, setFeed] = useState(0);
  const [full, setFull] = useState(false);
  const picture = useRef<View>(null);

  useEffect(() => {
    // Hidden from the start, there is nothing to read yet.
    session.setActive(shown);
    return () => session.setActive(false);
  }, [session, shown]);
  useEffect(() => {
    const again = () => session.relabel();
    i18next.on('languageChanged', again);
    return () => i18next.off('languageChanged', again);
  }, [session]);
  // A phone on its side has no room for the page around it.
  useEffect(() => {
    setImmersive(shown && (short || full));
    return () => setImmersive(false);
  }, [shown, short, full]);

  // The browser's own full screen where it is given; the picture fills the window either way.
  const toggleFull = React.useCallback(() => {
    if (full) {
      if (document.fullscreenElement) document.exitFullscreen();
      setFull(false);
      return;
    }
    setFull(true);
    const el = picture.current as unknown as HTMLElement | null;
    el?.requestFullscreen?.().catch(() => undefined);
  }, [full]);
  useEffect(() => {
    const left = () => !document.fullscreenElement && setFull(false);
    document.addEventListener('fullscreenchange', left);
    return () => document.removeEventListener('fullscreenchange', left);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const at = e.target as HTMLElement | null;
      if (at?.closest?.('input, textarea, select, [role="dialog"]')) return;
      const onButton = !!at?.closest?.('button, a, [role="button"]');
      switch (e.key) {
        case 'Escape':
          if (!full) return;
          toggleFull();
          break;
        case 'ArrowLeft':
        case 'ArrowRight':
          session.nudge(
            (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? MIN : 10 * SEC),
          );
          break;
        case 'ArrowUp':
          session.step(-1, false);
          break;
        case 'ArrowDown':
          session.step(1, false);
          break;
        case ' ':
          if (onButton) return;
          session.togglePlay();
          break;
        case '1':
        case '2':
        case '4':
        case '8':
          session.setSpeed(Number(e.key));
          break;
        case 'f':
        case 'F':
          if (onButton) return;
          toggleFull();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [session, shown, full, toggleFull]);

  const { width: W, height: H } = size;
  const stacked = !phone && !short && (W < 640 || win.height > win.width * 1.1);
  let width: number;
  if (phone) width = Math.min(W, (H * 0.5 * 4) / 3);
  else if (stacked)
    width = (Math.min(W * 0.75, Math.max(200, H * 0.5)) * 4) / 3;
  else
    width = Math.min(
      W * PICTURE_MAX,
      (Math.max(short ? 120 : 220, H - panel - GAP) * 4) / 3,
    );
  // On a phone the picture keeps the whole width, with black beside a low one.
  const height = Math.round(phone ? Math.min(W * 0.75, H * 0.5) : width * 0.75);
  const player = (
    <Picture
      box={picture}
      session={session}
      width={Math.round(phone ? W : width)}
      height={height}
      small={phone || short}
      round={phone ? 0 : short ? 14 : 20}
      full={full}
      onFull={toggleFull}
    />
  );
  return (
    <View
      onLayout={e => {
        const { layout } = e.nativeEvent;
        // Behind the list it has no size; it keeps the one it had.
        if (layout.width) setSize(layout);
      }}
      style={[
        styles.root,
        { minHeight: phone ? 360 : stacked ? 560 : short ? 232 : 420 },
      ]}
    >
      {/* Out of the flow, so a picture sized for a taller window can't hold the page open. */}
      <View style={styles.inside}>
        {phone && (
          <PhoneBar session={session} onList={onList} onLive={onLive} />
        )}
        <View
          style={[
            phone || stacked ? styles.stack : styles.row,
            stacked && styles.gap,
            full && styles.front,
          ]}
        >
          {player}
          {phone ? (
            <View
              key="feed"
              style={styles.feed}
              onLayout={e => {
                const { height: h } = e.nativeEvent.layout;
                if (h) setFeed(h);
              }}
            >
              <StripHost session={session} upright background={t.body} />
              <MomentFeed session={session} height={feed} />
            </View>
          ) : stacked ? (
            <>
              <StripPanel session={session} short={false} onHeight={setPanel} />
              <View style={styles.below}>
                <MomentList session={session} />
              </View>
            </>
          ) : (
            <View key="beside" style={styles.beside}>
              <MomentList session={session} />
            </View>
          )}
        </View>
        {!phone && !stacked && (
          <StripPanel session={session} short={short} onHeight={setPanel} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  inside: {
    ...StyleSheet.absoluteFill,
    gap: GAP,
    ...({ userSelect: 'none' } as object),
  },
  row: { flex: 1, minHeight: 0, flexDirection: 'row' },
  stack: { flex: 1, minHeight: 0, alignItems: 'center' },
  gap: { gap: GAP },
  front: { zIndex: 1 },
  beside: { flex: 1, minWidth: 0, marginStart: 16 },
  below: { flex: 1, minHeight: 0, width: '100%' },
  feed: { flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' },
  panel: {
    width: '100%',
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  panelShort: { paddingTop: 4, paddingBottom: 6, borderRadius: 16 },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  choicesShort: { marginBottom: 4 },
  group: { flexDirection: 'row', gap: 4 },
  choice: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  choiceShort: { height: 26, paddingHorizontal: 10 },
  choiceText: { fontSize: 13, fontWeight: '500' },
  strong: { fontWeight: '600' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  wide: { justifyContent: 'center' },
  pillText: { fontSize: 14.5 },
  live: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF5449' },
  phoneBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    marginBottom: -GAP,
    paddingHorizontal: 8,
  },
  phoneFill: { flex: 1, minWidth: 0 },
  phoneDay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 8,
  },
  phoneTitle: { fontSize: 17, fontWeight: '600' },
  phoneDate: { flexShrink: 1, fontSize: 14, fontWeight: '500' },
  phoneButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneLive: { marginTop: 10 },
  mark: {
    position: 'absolute',
    top: 11,
    end: 10,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
