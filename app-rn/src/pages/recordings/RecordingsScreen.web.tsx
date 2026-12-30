// Browser: Recordings (events.html): the library in numbered pages, its filters, and the player over it.
import { usePagePad } from '@components/layout/layout';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { useNavigation, useRoute } from '@react-navigation/native';
import { recordingsApi, type Clip } from '@api/endpoints/recordings';
import { fullDay } from '@i18n/dateText';
import { useImmersiveWhile } from '@hooks/immersive';
import { useInFront } from '@hooks/useInFront';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import VideoPlayer from '@components/media/VideoPlayer';
import { mediaUrl } from '@platform/media';
import { usePageColors } from '@theme/colors';
import { keyOf } from '@lib/clip';
import { DayPill, LivePill } from './timeline/Pills';
import { Session, type Start } from './timeline/session';
import Timeline, { useTimelineLayout } from './timeline/Timeline';
import { keepView, timelineStart } from './timelineLink';
import { useLinkedClip } from './useLinkedClip';
import { useClipSafeKeep } from './useClipSafeKeep';
import { remove } from './web/actions';
import ClipGrid, { GAP } from './web/ClipGrid';
import ListNotice from './web/ListNotice';
import InflightCard from './web/InflightCard';
import { ActiveChips, FilterPanel } from './web/FilterPanel';
import { linked, NONE, queryOf, type Filters } from './web/filters';
import { PAGE_SIZES, savedPageSize, savePageSize } from './web/listPrefs';
import Pager from './web/Pager';
import { ViewSwitch, type RecordingsView } from './web/parts';
import PlaylistBar, { PlaylistSettings } from './web/PlaylistBar';
import SaveRow from './web/SaveRow';
import SelectBar from './web/SelectBar';
import { detailsText } from './web/text';
import Toolbar from './web/Toolbar';
import { useClipPage } from './web/useClipPage';
import { useJoin } from './web/useJoin';
import { useMarkAll } from './web/useMarkAll';
import { usePlaylist } from './web/usePlaylist';
import { useSelection } from './web/useSelection';
import { isEvent, videosOf } from './events';
import { removeEvents, removeOneVideo } from './removeEvents';
import { useListGroup } from './useListGroup';

const WIDEST = 1440;
const INFLIGHT_EVERY = 2000;

export default function RecordingsScreen() {
  const padH = usePagePad();
  const t = usePageColors();
  const { width: windowWidth } = useWindowDimensions();
  const navigation = useNavigation<any>();
  const params = useRoute().params as Record<string, unknown> | undefined;
  const inFront = useInFront();
  const { narrow, low } = useTimelineLayout();
  const onLive = () => navigation.navigate('live');
  const newSession = (start: Start) => new Session(start, onLive);
  /** Made when the timeline is first shown; behind the list it stays as it was. */
  const [session, setSession] = useState<Session | null>(() => {
    const start = timelineStart(params);
    return start && newSession(start);
  });
  const [view, setView] = useState<RecordingsView>(
    session ? 'timeline' : 'list',
  );
  const [full, setFull] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => ({
    ...NONE,
    ...linked(params ?? {}),
  }));
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(savedPageSize);
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState<Clip | null>(null);
  const [inflight, setInflight] = useState<string | null>(null);
  /** The clip that was being recorded a moment ago. */
  const [saved, setSaved] = useState<string | null>(null);
  const [hero, setHero] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const group = useListGroup();
  const { asked, advanced, learn } = group;
  const library = useClipPage(filters, asked, page, size, setPage);
  const { rows, places, grouped, hasDashcam, reload, markWatched } = library;
  useEffect(() => learn(hasDashcam), [learn, hasDashcam]);
  const query = useMemo(
    () => ({ ...queryOf(filters), group: asked }),
    [filters, asked],
  );
  const selection = useSelection(query, grouped);
  const { stop } = selection;
  const names = useMemo(
    () => rows.flatMap(c => videosOf(c).map(v => v.filename)),
    [rows],
  );
  const safeKeep = useClipSafeKeep(names);

  const change = (c: Partial<Filters>) => {
    setPage(1);
    stop();
    setFilters(f => ({ ...f, ...c }));
  };
  const join = useJoin(rows, () => change({ type: 'replay', date: null }));
  const markAll = useMarkAll();
  const list = usePlaylist(
    { ...query, pageSize: size },
    (clip, at) => {
      setOpen(clip);
      setPage(at);
    },
    () => markAll.run(false),
  );
  const { cancel } = list;
  const show = (clip: Clip | null) => {
    cancel();
    setOpen(clip);
  };
  const close = () => show(null);
  // The other list starts at its first page.
  const [listed, setListed] = useState(asked);
  if (listed !== asked) {
    setListed(asked);
    setPage(1);
    stop();
  }

  // A place that is no longer offered would hide everything.
  if (places && filters.place && !places.some(p => p.key === filters.place))
    change({ place: '' });

  // Another page's link: its filters replace the ones on screen, and its clip opens.
  const [seen, setSeen] = useState(params);
  if (params !== seen) {
    setSeen(params);
    setInflight(null);
    if (params) {
      setPage(1);
      stop();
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
  useLinkedClip(
    forList,
    show,
    file =>
      recordingsApi
        .inflight(file)
        .then(yes => yes && setInflight(file))
        .catch(() => undefined),
    asked,
  );
  useRead(
    ['recordings', 'inflight', inflight],
    async () => {
      if (await recordingsApi.inflight(inflight!)) return;
      setInflight(null);
      setSaved(inflight);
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
    keepView(next);
    setView(next);
    if (next === 'timeline') {
      stop();
      if (!session) setSession(newSession({}));
    }
    // Loading the page again must not follow the old link.
    else if (params?.view)
      navigation.setParams({ view: undefined, t: undefined, end: undefined });
  };
  const viewSwitch = (
    <ViewSwitch view={view} group={group} onView={changeView} />
  );
  const timeline = view === 'timeline';
  // A phone on its side has no room for the page around it.
  useImmersiveWhile(timeline && inFront && (low || full));

  const at = open ? rows.findIndex(c => keyOf(c) === keyOf(open)) : -1;
  const beside = (step: -1 | 1): (() => void) | undefined => {
    if (!open || list.busy) return undefined;
    const near = at >= 0 ? rows[at + step] : undefined;
    if (near) return () => show(near);
    const edge = step < 0 ? page <= 1 : page >= library.pages;
    if (!open.id || (at >= 0 && edge)) return undefined;
    return () => list.beside(open, step);
  };

  const removeClip = async (clip: Clip) => {
    const events = isEvent(clip) && clip.id;
    if (await (events ? removeEvents([clip]) : remove([clip]))) reload();
  };
  const press = (clip: Clip) =>
    selection.picked ? selection.toggle(clip) : show(clip);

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
  const { warming } = library;
  return (
    <View style={styles.flex}>
      {/* Not in the page that scrolls: it always fits the window. */}
      {session && (
        <View
          style={[
            styles.page,
            styles.timeline,
            { paddingHorizontal: padH },
            low && styles.timelineShort,
            !timeline && styles.gone,
          ]}
        >
          <View style={styles.bar}>
            {viewSwitch}
            <View style={styles.barEnd}>
              <DayPill session={session} short={narrow} />
              <LivePill onPress={onLive} />
            </View>
          </View>
          <Timeline
            session={session}
            shown={timeline && inFront}
            full={full && timeline}
            onFull={setFull}
          />
        </View>
      )}
      <ScrollView
        style={timeline && styles.gone}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.page, { paddingHorizontal: padH }]}>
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
            choosing={selection.picked !== null}
            open={panel}
            onChange={change}
            onChoose={selection.toggleMode}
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
                {' · '}
                {tr(grouped ? 'events.event_count' : 'events.video_count', {
                  count: library.total,
                })}
              </Text>
            )}
          </View>
          <PlaylistBar list={list} markAll={markAll} />
          <SaveRow join={join} />
          {warming && (
            <View style={[styles.warming, { backgroundColor: t.well }]}>
              <Spinner instant size="small" />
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
            {inflight && !narrowed && width > 0 && (
              <InflightCard file={inflight} width={cardWidth} />
            )}
            {library.status === 'loading' ? (
              <Spinner size="large" style={styles.busy} />
            ) : library.status === 'failed' ? (
              <ListNotice why="failed" onRetry={library.retry} />
            ) : library.status === 'down' ? (
              <ListNotice why="index_down" />
            ) : rows.length === 0 && !inflight && !warming ? (
              <ListNotice why="none" />
            ) : (
              width > 0 && (
                <ClipGrid
                  rows={rows}
                  width={cardWidth}
                  picked={selection.picked}
                  saved={saved}
                  grouped={grouped}
                  advanced={advanced}
                  paused={open !== null}
                  safeKeep={safeKeep}
                  join={join}
                  onPress={press}
                  onDelete={removeClip}
                />
              )
            )}
          </View>
          {/* Also with one page, or 200 a page could never be undone. */}
          {library.status === 'ready' && library.total > PAGE_SIZES[0] && (
            <Pager
              page={page}
              pages={library.pages}
              size={size}
              onPage={setPage}
              onSize={n => {
                savePageSize(n);
                setSize(n);
                setPage(1);
              }}
            />
          )}
          {selection.picked && (
            <SelectBar
              selection={selection}
              rows={rows}
              safeKeep={safeKeep}
              join={join}
            />
          )}
        </View>
        {open && (
          <VideoPlayer
            clip={rows[at] ?? open}
            title={open.filename}
            settings={<PlaylistSettings list={list} />}
            detailsOf={detailsText}
            markedOnly={list.playlist.markedOnly}
            onPrevious={beside(-1)}
            onNext={beside(1)}
            onClose={close}
            onEnd={written => list.after(open, written)}
            onExcerpt={async (file, from, length) => {
              const asks = await join.excerpt(file, from, length);
              if (asks) close();
              return asks;
            }}
            onDeleteOne={
              advanced
                ? async front => {
                    if (await removeOneVideo(open, front, close)) reload();
                  }
                : undefined
            }
            onWatched={clip => {
              markWatched(clip);
              setOpen(o =>
                o && keyOf(o) === keyOf(clip) ? { ...o, watched: true } : o,
              );
            }}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 32 },
  timeline: { flex: 1, minHeight: 0, gap: 12, paddingBottom: 16 },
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
    marginTop: 18,
    marginBottom: 8,
  },
  title: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  total: { fontSize: 13 },
  warming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
  },
  busy: { marginVertical: 80 },
});
