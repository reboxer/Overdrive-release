// Car: Recordings (RecordingsFragment): the library on the left, the chosen clip's player on the right. On an upright screen the
// player takes the library's place.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useInFront } from '@hooks/useInFront';
import { useImmersiveWhile } from '@hooks/immersive';
import { useBackKey } from '@hooks/useBackKey';
import type { Clip } from '@api/endpoints/recordings';
import ClipList from './car/ClipList';
import { menuFor, remove, share } from './car/clipActions';
import { openFilterSheet } from './car/FilterSheet';
import FilterStrip from './car/FilterStrip';
import {
  CLEAR,
  countFilters,
  linked,
  START,
  type Filters,
} from './car/filters';
import {
  Header,
  SelectionBar,
  TimelineHeader,
  ViewSwitch,
  type RecordingsView,
} from './car/Header';
import Preview from './car/Preview';
import { useLibrary } from './car/useLibrary';
import { videosOf } from './events';
import {
  asEvents,
  MOST_EVENTS,
  removeEvents,
  removeOneVideo,
} from './removeEvents';
import { readLibrary } from './useLibraryInfo';
import { useListGroup } from './useListGroup';
import { showToast } from '@platform/toast';
import { tr } from '@i18n/useT';
import { keyOf } from '@lib/clip';
import { Session, type Start } from './timeline/session';
import Timeline from './timeline/Timeline';
import { keepView, timelineStart, timeOfFile } from './timelineLink';
import { useLinkedClip } from './useLinkedClip';
import { useClipSafeKeep } from './useClipSafeKeep';
import { useUpright } from '@components/layout/pageSize';
import { useLatest } from '@hooks/useLatest';

const SEARCH_DELAY = 300;
const startOf = (clip: Clip) => timeOfFile(clip.filename) ?? clip.timestamp;

export default function RecordingsScreen() {
  const navigation = useNavigation();
  const params = useRoute().params as Record<string, unknown> | undefined;
  const [filters, setFilters] = useState<Filters>(() => ({
    ...START,
    ...linked(params ?? {}),
  }));
  /** What is typed; the list follows once typing stops. */
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Clip | null>(null);
  const [full, setFull] = useState(false);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [reading, setReading] = useState(false);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [left, setLeft] = useState({ width: 0, height: 0 });
  const onLive = () => navigation.navigate('live' as never);
  /** Made when the timeline is first shown; behind the list it stays as it was. */
  const [session, setSession] = useState<Session | null>(() => {
    const start = timelineStart(params);
    return start && new Session(start, onLive);
  });
  const [view, setView] = useState<RecordingsView>(
    session ? 'timeline' : 'list',
  );
  const inFront = useInFront();
  const upright = useUpright();
  /** The player takes the whole page; the list waits behind it. */
  const alone = full || (upright && open !== null);
  /** Where the clip in the player is, in ms, while it plays. */
  const playhead = useRef<number | null>(null);
  const group = useListGroup();
  const { asked, advanced, learn } = group;
  const library = useLibrary(filters, asked);
  const { rows, drop, loadAll, grouped, hasDashcam } = library;
  useEffect(() => learn(hasDashcam), [learn, hasDashcam]);
  const names = useMemo(
    () => rows.flatMap(videosOf).map(c => c.filename),
    [rows],
  );
  const safeKeep = useClipSafeKeep(names);

  const change = useCallback((c: Partial<Filters>) => {
    if (c.search !== undefined) setSearch(c.search);
    setSelected(null);
    setFilters(f => ({ ...f, ...c }));
  }, []);
  useEffect(() => {
    if (search === filters.search) return;
    const timer = setTimeout(() => change({ search }), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [search, filters.search, change]);

  // Another page's link: its filters replace the ones on screen, and its clip opens.
  const [seen, setSeen] = useState(params);
  if (params !== seen) {
    setSeen(params);
    if (params) {
      setSearch('');
      setSelected(null);
      setFilters({ ...START, ...linked(params) });
    }
  }
  // A link the timeline takes leaves the list's player alone.
  const forList = useMemo(
    () => (timelineStart(params) ? undefined : params),
    [params],
  );
  useLinkedClip(forList, setOpen, undefined, asked);

  const showTimeline = (to: Start) => {
    setFull(false);
    setSelected(null);
    setOpen(null);
    setView('timeline');
    if (session) session.goTo(to);
    else setSession(new Session(to, onLive));
  };
  const followed = useRef(params);
  useEffect(() => {
    if (params === followed.current) return;
    followed.current = params;
    if (!params) return;
    const next = timelineStart(params);
    if (next) showTimeline(next);
    else setView('list');
    // Only another link moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const changeView = (next: RecordingsView) => {
    if (next === view) return;
    keepView(next);
    if (next === 'list') setView('list');
    // A clip playing in the list carries on from the same moment.
    else if (open && playhead.current !== null)
      showTimeline({ at: startOf(open) + playhead.current });
    else showTimeline({});
  };
  const viewSwitch = (
    <ViewSwitch value={view} group={group} onChange={changeView} />
  );

  // The list runs newest first; Next is the newer one.
  const at = open ? rows.findIndex(c => keyOf(c) === keyOf(open)) : -1;
  const older = at >= 0 ? rows[at + 1] : undefined;
  const newer = at > 0 ? rows[at - 1] : undefined;
  /** As the list has it now: an event knows its windshield videos. */
  const shown = at >= 0 ? rows[at] : open;

  useImmersiveWhile(full);
  useEffect(
    () => navigation.addListener('blur', () => setFull(false)),
    [navigation],
  );
  useBackKey(full || !!selected || (alone && view === 'list'), () => {
    if (full) setFull(false);
    else if (selected) setSelected(null);
    else setOpen(null);
  });

  const choosing = selected !== null;
  const choose = useCallback(
    (keys: string[]) => {
      const over = grouped && keys.length > MOST_EVENTS;
      if (over) showToast(tr('events.select_limit', { max: MOST_EVENTS }));
      setSelected(new Set(over ? keys.slice(0, MOST_EVENTS) : keys));
    },
    [grouped],
  );
  const chosenNow = useLatest(selected);
  const toggle = useCallback(
    (clip: Clip) => {
      const now = [...(chosenNow.current ?? [])];
      const others = now.filter(k => k !== keyOf(clip));
      choose(others.length < now.length ? others : [...now, keyOf(clip)]);
    },
    [chosenNow, choose],
  );
  const press = useCallback(
    (clip: Clip) => (choosing ? toggle(clip) : setOpen(clip)),
    [choosing, toggle],
  );
  const hold = useCallback(
    (clip: Clip) => setSelected(s => (s ? s : new Set([keyOf(clip)]))),
    [],
  );
  const shareOne = useCallback((clip: Clip) => void share([clip]), []);
  const removeClips = useCallback(
    async (clips: Clip[]) => {
      const events = asEvents(clips);
      const gone = !events
        ? await remove(clips)
        : (await removeEvents(clips))
        ? clips.map(keyOf)
        : [];
      if (!gone.length) return;
      setSelected(null);
      setOpen(o => (o && gone.includes(keyOf(o)) ? null : o));
      // A windshield video that couldn't go is a row of its own now.
      if (events) readLibrary();
      else drop(gone);
    },
    [drop],
  );
  const removeVideo = async (event: Clip, front: boolean) => {
    if (!(await removeOneVideo(event, front))) return;
    setOpen(o => (o && keyOf(o) === keyOf(event) ? null : o));
    readLibrary();
  };
  const entriesOf = (clip: Clip) =>
    menuFor(clip, {
      safeKeep,
      advanced,
      onDelete: c => removeClips([c]),
      onDeleteOne: removeVideo,
    });
  // The row has its own share button. Upright, there is no player beside it with the way to the timeline.
  const kept = useLatest({ entriesOf, upright, showTimeline });
  const menuOf = useCallback(
    (clip: Clip) => {
      const now = kept.current;
      const own = now.entriesOf(clip).filter(e => e.id !== 'share');
      if (now.upright)
        own.unshift({
          id: 'timeline',
          label: 'recordings.timeline_show_in_timeline',
          onPress: () => now.showTimeline({ at: startOf(clip) }),
        });
      return own;
    },
    [kept],
  );
  const chosen = () => rows.filter(c => selected?.has(keyOf(c)));
  const all = async () => {
    setReading(true);
    const list = await loadAll();
    setReading(false);
    // Unread pages: what is on screen is still chosen.
    if (chosenNow.current) choose((list ?? rows).map(keyOf));
  };

  return (
    <View style={[styles.page, full && styles.pageFull]}>
      {session && view === 'timeline' && !full && (
        <TimelineHeader counts={library} session={session} onLive={onLive}>
          {viewSwitch}
        </TimelineHeader>
      )}
      {session && (
        <View
          style={[
            styles.timeline,
            full && styles.timelineFull,
            view === 'list' && styles.gone,
          ]}
        >
          <Timeline
            session={session}
            shown={inFront && view === 'timeline'}
            full={full && view === 'timeline'}
            onFull={setFull}
          />
        </View>
      )}
      <View style={(alone || view === 'timeline') && styles.gone}>
        {selected ? (
          <SelectionBar
            count={selected.size}
            busy={reading}
            onCancel={() => setSelected(null)}
            onAll={all}
            onShare={async () => {
              if (await share(chosen())) setSelected(null);
            }}
            onDelete={() => removeClips(chosen())}
          />
        ) : (
          <Header
            counts={library}
            search={search}
            onSearch={setSearch}
            onSelect={() => setSelected(new Set())}
            watching={filters.segment === 'surveillance'}
          >
            {viewSwitch}
          </Header>
        )}
        <FilterStrip
          filters={filters}
          onChange={change}
          stats={library.stats}
          places={library.places}
          onOpenSheet={() => openFilterSheet(filters, library.places, change)}
        />
      </View>
      <View
        style={[
          styles.panes,
          full && styles.panesFull,
          view === 'timeline' && styles.gone,
        ]}
      >
        {/* Full screen, the list keeps its size out of sight, so it is where it was afterwards. */}
        <View
          pointerEvents={alone ? 'none' : 'auto'}
          importantForAccessibility={alone ? 'no-hide-descendants' : 'auto'}
          onLayout={e => {
            const { width, height } = e.nativeEvent.layout;
            if (!alone) setLeft({ width, height });
          }}
          style={alone ? [styles.kept, left] : styles.list}
        >
          <ClipList
            key={asked}
            library={library}
            oneDay={filters.date !== null}
            filtered={
              countFilters(filters) > 0 ||
              filters.date !== null ||
              filters.segment !== 'all'
            }
            active={open && keyOf(open)}
            selected={selected}
            durations={durations}
            safeKeep={safeKeep}
            onPress={press}
            onHold={hold}
            onShare={shareOne}
            menuOf={menuOf}
            onClear={() => change({ ...CLEAR, date: null, segment: 'all' })}
          />
        </View>
        <View style={upright && !open ? styles.gone : styles.preview}>
          <Preview
            clip={shown}
            advanced={advanced}
            full={full}
            onFull={setFull}
            onPrevious={older && (() => setOpen(older))}
            onNext={newer && (() => setOpen(newer))}
            duration={open ? durations[keyOf(open)] : undefined}
            onDuration={ms =>
              open &&
              setDurations(d =>
                d[keyOf(open)] === ms ? d : { ...d, [keyOf(open)]: ms },
              )
            }
            menu={shown ? entriesOf(shown) : []}
            playhead={playhead}
            onTimeline={() => open && showTimeline({ at: startOf(open) })}
            onBack={upright ? () => setOpen(null) : undefined}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 24, paddingTop: 16 },
  pageFull: { paddingHorizontal: 0, paddingTop: 0, backgroundColor: '#000000' },
  gone: { display: 'none' },
  timeline: { flex: 1, paddingTop: 12, paddingBottom: 16 },
  timelineFull: { paddingTop: 0, paddingBottom: 0 },
  panes: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    paddingTop: 12,
    paddingBottom: 16,
  },
  panesFull: { paddingTop: 0, paddingBottom: 0 },
  list: { flex: 10 },
  kept: { position: 'absolute', opacity: 0 },
  preview: { flex: 11 },
});
