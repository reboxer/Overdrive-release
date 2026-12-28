// Browser: Recordings (events.html): the library in numbered pages, its filters, and the player over it.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  useIsFocused,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { recordingsApi, type Clip } from '@api/endpoints/recordings';
import { fullDay, groupByDay } from '@i18n/dateText';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import VideoPlayer from '@components/media/VideoPlayer';
import { mediaUrl } from '@platform/media';
import { remember, remembered } from '@platform/storage';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import SignInCard from '@auth/SignInCard';
import { signedIn, useSignInGate } from '@auth/signInGate';
import { keyOf } from '@lib/clip';
import { opening } from './timelineLink';
import { useLinkedClip } from './useLinkedClip';
import { useClipSafeKeep } from './useClipSafeKeep';
import { remove } from './web/actions';
import ClipCard from './web/ClipCard';
import { ActiveChips, FilterPanel } from './web/FilterPanel';
import { linked, NONE, type Filters } from './web/filters';
import { ICON } from './web/icons';
import { ViewSwitch, type RecordingsView } from './web/parts';
import PlaylistBar from './web/PlaylistBar';
import { detailsText, typeText } from './web/text';
import { Session, type Start } from './web/timeline/session';
import Timeline, {
  DayPill,
  LiveLink,
  useTimelineLayout,
} from './web/timeline/Timeline';
import Toolbar from './web/Toolbar';
import { useClipPage } from './web/useClipPage';
import { useJoin } from './web/useJoin';
import { usePlaylist } from './web/usePlaylist';

const GAP = 12;
const WIDEST = 1440;
const INFLIGHT_EVERY = 2000;
const VIEW = 'byd.events.view';

/** Where a link, or the last choice, opens the timeline; null: the list. */
function timelineStart(
  params: Record<string, unknown> | undefined,
): Start | null {
  const { timeline, at, end } = opening(
    params,
    remembered(VIEW) === 'timeline',
  );
  if (!timeline) return null;
  // A file's name is in the car's time, which the timeline knows.
  return typeof params?.file === 'string' && !params.t
    ? { file: params.file }
    : { at, end };
}

export default function RecordingsScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  const t = useWebTokens();
  const { width: windowWidth } = useWindowDimensions();
  const navigation = useNavigation<any>();
  const params = useRoute().params as Record<string, unknown> | undefined;
  const focused = useIsFocused();
  const { phone, short } = useTimelineLayout();
  const signIn = useSignInGate(s => s.needed);
  const onLive = () => navigation.navigate('live');
  const newSession = (start: Start) => new Session(start, phone, onLive);
  /** Made when the timeline is first shown; behind the list it stays as it was. */
  const [session, setSession] = useState<Session | null>(() => {
    const start = timelineStart(params);
    return start && newSession(start);
  });
  const [view, setView] = useState<RecordingsView>(
    session ? 'timeline' : 'list',
  );
  const [filters, setFilters] = useState<Filters>(() => ({
    ...NONE,
    ...linked(params ?? {}),
  }));
  const [page, setPage] = useState(1);
  const [panel, setPanel] = useState(false);
  const [selected, setSelected] = useState<Map<string, Clip> | null>(null);
  const [open, setOpen] = useState<Clip | null>(null);
  const [inflight, setInflight] = useState<string | null>(null);
  const [hero, setHero] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const library = useClipPage(filters, page, setPage);
  const { rows, places, reload, markWatched } = library;
  const names = useMemo(() => rows.map(c => c.filename), [rows]);
  const safeKeep = useClipSafeKeep(names);
  const join = useJoin(rows);

  const change = useCallback((c: Partial<Filters>) => {
    setPage(1);
    setSelected(null);
    setFilters(f => ({ ...f, ...c }));
  }, []);
  const list = usePlaylist(filters, (clip, at) => {
    setOpen(clip);
    setPage(at);
  });
  const { cancel } = list;
  const show = (clip: Clip | null) => {
    cancel();
    setOpen(clip);
  };
  const close = () => show(null);

  // A place that is no longer offered would hide everything.
  useEffect(() => {
    if (places && filters.place && !places.some(p => p.key === filters.place))
      change({ place: '' });
  }, [places, filters.place, change]);

  // Another page's link: its filters replace the ones on screen, and its clip opens.
  const [seen, setSeen] = useState(params);
  if (params !== seen) {
    setSeen(params);
    setInflight(null);
    if (params) {
      setPage(1);
      setSelected(null);
      setFilters({ ...NONE, ...linked(params) });
    }
  }
  const linkedHero = params?.hero;
  useEffect(() => {
    let live = true;
    setHero(null);
    // Only the car's own pictures: the link can come from anywhere.
    if (typeof linkedHero === 'string' && /^\/(?![/\\])/.test(linkedHero))
      mediaUrl(linkedHero).then(url => live && setHero(url));
    return () => {
      live = false;
    };
  }, [linkedHero]);
  // A link the timeline takes opens no clip over it.
  const forList = useMemo(
    () => (timelineStart(params) ? undefined : params),
    [params],
  );
  useLinkedClip(forList, show, file =>
    recordingsApi
      .inflight(file)
      .then(yes => yes && setInflight(file))
      .catch(() => undefined),
  );
  useRead(
    ['recordings', 'inflight', inflight],
    async () => {
      if (await recordingsApi.inflight(inflight!)) return;
      setInflight(null);
      reload();
    },
    { every: INFLIGHT_EVERY, off: !inflight },
  );

  const followed = useRef(params);
  useEffect(() => {
    if (params === followed.current) return;
    followed.current = params;
    if (!params) return;
    const start = timelineStart(params);
    setView(start ? 'timeline' : 'list');
    if (!start) return;
    close();
    if (session) session.goTo(start);
    else setSession(newSession(start));
    // Only another link moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  const changeView = (next: RecordingsView) => {
    if (next === view) return;
    remember(VIEW, next);
    setView(next);
    if (next === 'timeline') {
      setSelected(null);
      if (!session) setSession(newSession({}));
    }
    // Loading the page again must not follow the old link.
    else if (params?.view)
      navigation.setParams({ view: undefined, t: undefined, end: undefined });
  };
  const viewSwitch = <ViewSwitch value={view} onChange={changeView} />;
  const timeline = view === 'timeline';

  const at = open ? rows.findIndex(c => keyOf(c) === keyOf(open)) : -1;
  const beside = (step: -1 | 1): (() => void) | undefined => {
    if (!open || list.busy) return undefined;
    const near = at >= 0 ? rows[at + step] : undefined;
    if (near) return () => show(near);
    const edge = step < 0 ? page <= 1 : page >= library.pages;
    if (!open.id || (at >= 0 && edge)) return undefined;
    return () => list.beside(open, step);
  };

  const removeClips = async (clips: Clip[]) => {
    if (!(await remove(clips))) return;
    setSelected(null);
    reload();
  };
  const press = (clip: Clip) => {
    if (!selected) return show(clip);
    const next = new Map(selected);
    if (!next.delete(keyOf(clip))) next.set(keyOf(clip), clip);
    setSelected(next);
  };

  const least = windowWidth >= 1600 ? 340 : 280;
  const columns =
    windowWidth < 600
      ? 1
      : Math.max(1, Math.floor((width + GAP) / (least + GAP)));
  const cardWidth = (width - GAP * (columns - 1)) / columns;
  const narrowed =
    !!filters.actor ||
    !!filters.severity ||
    !!filters.proximity ||
    !!filters.place;
  const day = filters.date
    ? fullDay(new Date(`${filters.date}T00:00:00`).getTime())
    : null;
  const kind = filters.type;
  const title = day
    ? tr(
        `events.title_${
          kind === 'all' || kind === 'normal' ? 'recordings' : kind
        }`,
        { prefix: day },
      )
    : tr(
        `events.all_${
          kind === 'all' || kind === 'normal' ? 'recordings' : kind
        }`,
      );
  const soft = { color: t.onSurfaceVariant };
  const notice = (heading: string, text: string, retry?: () => void) => (
    <View style={[styles.notice, { backgroundColor: t.tile }]}>
      <LineIcon icon={ICON.camera} size={40} color={t.onSurfaceVariant} />
      <Text style={[styles.noticeTitle, { color: t.onSurface }]}>
        {tr(heading)}
      </Text>
      <Text style={[styles.noticeText, soft]}>{tr(text)}</Text>
      {retry && <WButton label={tr('common.retry')} onPress={retry} />}
    </View>
  );
  const { warming } = library;
  return (
    <ScrollView
      style={{ backgroundColor: t.body }}
      contentContainerStyle={timeline ? styles.fill : styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      {!(timeline && short) && header}
      {timeline && signIn && (
        <SignInCard
          onSignedIn={() => {
            setSession(newSession({}));
            signedIn();
          }}
        />
      )}
      {session && !signIn && (
        <View
          style={[
            styles.page,
            styles.timeline,
            // A phone's picture and strip reach the edges.
            !phone && { paddingHorizontal: sizes.pagePadH },
            short && styles.timelineShort,
            !timeline && styles.gone,
          ]}
        >
          {!phone && (
            <View style={styles.bar}>
              {viewSwitch}
              <View style={styles.barEnd}>
                <DayPill session={session} />
                <LiveLink onPress={onLive} />
              </View>
            </View>
          )}
          <Timeline
            session={session}
            shown={timeline && focused}
            onList={() => changeView('list')}
            onLive={onLive}
          />
        </View>
      )}
      <View
        style={[
          styles.page,
          { paddingHorizontal: sizes.pagePadH },
          timeline && styles.gone,
        ]}
      >
        {hero && (
          <Image
            source={{ uri: hero }}
            resizeMode="cover"
            onError={() => setHero(null)}
            style={styles.hero}
          />
        )}
        <Toolbar
          filters={filters}
          stats={library.stats}
          choosing={selected !== null}
          open={panel}
          onChange={change}
          onChoose={() => setSelected(s => (s ? null : new Map()))}
          onOpen={() => setPanel(o => !o)}
        >
          {viewSwitch}
        </Toolbar>
        <ActiveChips
          filters={filters}
          places={places ?? []}
          onChange={change}
        />
        {panel && (
          <FilterPanel
            filters={filters}
            places={places ?? []}
            hits={library.status === 'ready' ? library.total : undefined}
            onChange={change}
          />
        )}
        <View style={styles.titleRow}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: t.onSurface }]}
          >
            {title}
          </Text>
          {library.status === 'ready' && (
            <Text style={[styles.total, soft]}>
              {tr('events.video_count', { count: library.total })}
            </Text>
          )}
        </View>
        <PlaylistBar list={list} />
        {selected && (
          <View style={[styles.choose, { backgroundColor: t.tile }]}>
            <Text style={[styles.chosen, { color: t.onSurface }]}>
              {tr('events.n_selected', { n: selected.size })}
            </Text>
            <WButton
              secondary
              label={tr('common.select_all')}
              onPress={() =>
                setSelected(
                  s =>
                    new Map([
                      ...(s ?? []),
                      ...rows.map(c => [keyOf(c), c] as const),
                    ]),
                )
              }
            />
            <WButton
              secondary
              label={tr('events.deselect')}
              onPress={() => setSelected(new Map())}
            />
            <WButton
              danger
              disabled={!selected.size}
              label={tr('common.delete')}
              onPress={() => removeClips([...selected.values()])}
            />
            <WButton
              secondary
              label={tr('common.cancel')}
              onPress={() => setSelected(null)}
            />
          </View>
        )}
        {warming && (
          <View style={[styles.warming, { backgroundColor: t.cssWell }]}>
            <ActivityIndicator size="small" color={t.primary} />
            <Text style={soft}>
              {tr('events.index_warming', {
                ...warming,
                pct: warming.total
                  ? Math.round((warming.done * 100) / warming.total)
                  : 0,
              })}
            </Text>
          </View>
        )}
        <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
          {inflight && !narrowed && (
            <View style={[styles.inflight, { backgroundColor: t.tile }]}>
              <ActivityIndicator color={t.primary} />
              <View style={styles.flex}>
                <Text style={[styles.noticeTitle, { color: t.onSurface }]}>
                  {`${tr('events.recording_badge')} · ${tr(
                    'events.live_badge',
                  )}`}
                </Text>
                <Text style={soft}>{tr('events.available_in_seconds')}</Text>
                <Text numberOfLines={1} style={[styles.file, soft]}>
                  {inflight}
                </Text>
              </View>
            </View>
          )}
          {library.status === 'loading' ? (
            <ActivityIndicator
              size="large"
              color={t.primary}
              style={styles.busy}
            />
          ) : library.status === 'failed' ? (
            notice(
              'events.empty_failed_title',
              'events.empty_failed_text',
              library.retry,
            )
          ) : library.status === 'down' ? (
            notice(
              'events.empty_index_down_title',
              'events.empty_index_down_text',
            )
          ) : rows.length === 0 && !inflight && !warming ? (
            notice('events.empty_none_title', 'events.empty_none_text')
          ) : (
            width > 0 &&
            groupByDay(rows, c => c.timestamp).map(group => (
              <View key={group.day} style={styles.day}>
                <Text
                  accessibilityRole="header"
                  style={[styles.dayName, soft, { backgroundColor: t.body }]}
                >
                  {fullDay(group.items[0].timestamp)}
                </Text>
                <View style={styles.grid}>
                  {group.items.map(clip => (
                    <ClipCard
                      key={keyOf(clip)}
                      clip={clip}
                      width={cardWidth}
                      selected={selected && selected.has(keyOf(clip))}
                      safeKeep={safeKeep}
                      join={join}
                      onPress={() => press(clip)}
                      onDelete={() => removeClips([clip])}
                    />
                  ))}
                </View>
              </View>
            ))
          )}
        </View>
        {library.status === 'ready' && library.pages > 1 && (
          <View style={styles.pager}>
            <WButton
              secondary
              label={tr('events.prev')}
              disabled={page <= 1}
              onPress={() => setPage(page - 1)}
            />
            <Text style={soft}>
              {tr('events.page_of', { page, total: library.pages })}
            </Text>
            <WButton
              secondary
              label={tr('events.next')}
              disabled={page >= library.pages}
              onPress={() => setPage(page + 1)}
            />
          </View>
        )}
      </View>
      {open && (
        <VideoPlayer
          clip={rows[at] ?? open}
          title={typeText(open)}
          details={detailsText(open)}
          onPrevious={beside(-1)}
          onNext={beside(1)}
          onClose={close}
          onEnd={() => list.after(open)}
          onWatched={clip => {
            markWatched(clip);
            setOpen(o =>
              o && keyOf(o) === keyOf(clip) ? { ...o, watched: true } : o,
            );
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 32 },
  fill: { flexGrow: 1 },
  timeline: { flex: 1, gap: 12, paddingBottom: 16 },
  timelineShort: { gap: 8, paddingTop: 8, paddingBottom: 8 },
  gone: { display: 'none' },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  barEnd: { flexDirection: 'row', gap: 8, marginStart: 'auto' },
  page: {
    width: '100%',
    maxWidth: WIDEST,
    alignSelf: 'center',
    paddingTop: 12,
  },
  hero: {
    width: '100%',
    aspectRatio: 21 / 9,
    maxHeight: 420,
    borderRadius: 20,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
    marginTop: 18,
    marginBottom: 8,
  },
  title: { flexShrink: 1, fontSize: 20, fontWeight: '600' },
  total: { fontSize: 13 },
  choose: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  chosen: { flexGrow: 1, fontSize: 14, fontWeight: '600' },
  warming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
  },
  inflight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 20,
    marginBottom: 12,
  },
  file: { fontSize: 11, marginTop: 4 },
  busy: { marginVertical: 80 },
  notice: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 56,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  noticeTitle: { fontSize: 16, fontWeight: '600' },
  noticeText: { fontSize: 13, textAlign: 'center', marginBottom: 8 },
  day: { marginBottom: 16 },
  dayName: {
    position: 'sticky' as 'relative',
    top: 0,
    zIndex: 2,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 8,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 8,
  },
});
