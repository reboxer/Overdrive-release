// Car: Recordings (RecordingsFragment, layout-land): the library on the left, the chosen clip's player on the right.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useIsFocused,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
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
import { timeline } from './car/timeline/native';
import Timeline from './car/timeline/Timeline';
import { useLibrary } from './car/useLibrary';
import { keyOf } from '@lib/clip';
import { opening, timeOfFile, type Opening } from './timelineLink';
import { useLinkedClip } from './useLinkedClip';
import { useClipSafeKeep } from './useClipSafeKeep';

const SEARCH_DELAY = 300;
/** A link to a stretch of time shows this many times as much. */
const LINK_ZOOM = 2.2;

/** The car frame passes no header: the rail is the only chrome. */
export default function RecordingsScreen(_props: { header?: React.ReactNode }) {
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
  /** What the timeline opens at; it stays, hidden, once it has been on screen. */
  const [day, setDay] = useState<Opening | null>(() => {
    const first = opening(params, timeline.remembered());
    return first.timeline ? first : null;
  });
  const [view, setView] = useState<RecordingsView>(day ? 'timeline' : 'list');
  const focused = useIsFocused();
  /** Where the clip in the player is, in ms, while it plays. */
  const playhead = useRef<number | null>(null);
  const library = useLibrary(filters);
  const { rows, drop, loadAll } = library;
  const names = useMemo(() => rows.map(c => c.filename), [rows]);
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
    () =>
      opening(params, timeline.remembered()).timeline ? undefined : params,
    [params],
  );
  useLinkedClip(forList, setOpen);

  const showTimeline = useCallback(
    (to: Omit<Opening, 'timeline'>) => {
      setFull(false);
      setSelected(null);
      setOpen(null);
      setView('timeline');
      if (!day) setDay({ timeline: true, ...to });
      else if (to.at) {
        if (to.end) timeline.setSpan((to.end - to.at) * LINK_ZOOM);
        timeline.jump(to.at, true);
      }
    },
    [day],
  );
  const followed = useRef(params);
  useEffect(() => {
    if (params === followed.current) return;
    followed.current = params;
    if (!params) return;
    const next = opening(params, timeline.remembered());
    if (next.timeline) showTimeline(next);
    else setView('list');
  }, [params, showTimeline]);

  const startOf = (clip: Clip) => timeOfFile(clip.filename) ?? clip.timestamp;
  const changeView = (next: RecordingsView) => {
    if (next === view) return;
    timeline.remember(next === 'timeline');
    if (next === 'list') setView('list');
    // A clip playing in the list carries on from the same moment.
    else if (open && playhead.current !== null)
      showTimeline({ at: startOf(open) + playhead.current });
    else showTimeline({});
  };
  const viewSwitch = <ViewSwitch value={view} onChange={changeView} />;

  // The list runs newest first; Next is the newer one.
  const at = open ? rows.findIndex(c => keyOf(c) === keyOf(open)) : -1;
  const older = at >= 0 ? rows[at + 1] : undefined;
  const newer = at > 0 ? rows[at - 1] : undefined;

  useImmersiveWhile(full);
  useEffect(
    () => navigation.addListener('blur', () => setFull(false)),
    [navigation],
  );
  useBackKey(full || !!selected, () =>
    full ? setFull(false) : setSelected(null),
  );

  const choosing = selected !== null;
  const toggle = useCallback(
    (clip: Clip) =>
      setSelected(s => {
        const next = new Set(s);
        if (!next.delete(keyOf(clip))) next.add(keyOf(clip));
        return next;
      }),
    [],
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
      const gone = await remove(clips);
      if (!gone.length) return;
      setSelected(null);
      setOpen(o => (o && gone.includes(keyOf(o)) ? null : o));
      drop(gone);
    },
    [drop],
  );
  const removeOne = useCallback(
    (clip: Clip) => void removeClips([clip]),
    [removeClips],
  );
  const chosen = () => rows.filter(c => selected?.has(keyOf(c)));
  const all = async () => {
    setReading(true);
    const list = await loadAll();
    setReading(false);
    // Unread pages: what is on screen is still chosen.
    setSelected(s => s && new Set((list ?? rows).map(keyOf)));
  };

  const known = library.status === 'ready' || library.status === 'refreshing';
  return (
    <View style={[styles.page, full && styles.pageFull]}>
      {view === 'timeline' && !full && (
        <TimelineHeader>{viewSwitch}</TimelineHeader>
      )}
      {day && (
        <View
          style={[
            styles.timeline,
            full && styles.timelineFull,
            view === 'list' && styles.gone,
          ]}
        >
          <Timeline
            at={day.at}
            end={day.end}
            shown={focused && view === 'timeline'}
            full={full && view === 'timeline'}
            onFull={setFull}
            onLive={() => navigation.navigate('live' as never)}
          />
        </View>
      )}
      <View style={(full || view === 'timeline') && styles.gone}>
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
            stats={library.stats}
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
          total={known ? library.total : undefined}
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
          pointerEvents={full ? 'none' : 'auto'}
          importantForAccessibility={full ? 'no-hide-descendants' : 'auto'}
          onLayout={e => {
            const { width, height } = e.nativeEvent.layout;
            if (!full) setLeft({ width, height });
          }}
          style={full ? [styles.kept, left] : styles.list}
        >
          <ClipList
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
            onDelete={removeOne}
            onClear={() => change({ ...CLEAR, date: null, segment: 'all' })}
          />
        </View>
        <View style={styles.preview}>
          <Preview
            clip={open}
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
            menu={open ? menuFor(open, safeKeep, () => removeOne(open)) : []}
            playhead={playhead}
            onTimeline={() => open && showTimeline({ at: startOf(open) })}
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
