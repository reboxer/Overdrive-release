// Browser: the Events page's filters: what is on, as chips to take off, and the panel with every choice.
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useStateFor } from '@hooks/useStateFor';
import { useTimer } from '@hooks/useTimer';
import { ACTORS, type Place } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { ROWS, type Filters, type Row } from './filters';
import { ACTOR_ICON } from './kindIcons';
import { Chip } from './parts';
import { useTile } from '@theme/surface';
import { SearchIcon, XIcon } from '@components/icons/lucide';

const SEARCH_DELAY = 250;
const LONGEST = 64;
const TITLE: Record<Row, string> = {
  actor: 'events.filter_what',
  severity: 'events.filter_severity',
  proximity: 'events.filter_distance',
  storage: 'events.filter_storage',
  place: 'events.filter_place',
};
const STORAGE: Record<string, string> = {
  INTERNAL: 'events.storage_internal',
  SD_CARD: 'events.storage_sd_card',
  USB: 'events.storage_usb',
};

function choices(
  row: Row,
  places: Place[],
): { value: string; label: string; icon?: LineArt }[] {
  switch (row) {
    case 'actor':
      return ACTORS.map(a => ({
        value: a,
        label: tr(`events.actor_${a}`),
        icon: ACTOR_ICON[a],
      }));
    case 'severity':
      return ['NOTICE', 'ALERT', 'CRITICAL'].map(s => ({
        value: s,
        label: tr(`events.severity_${s.toLowerCase()}`),
      }));
    case 'proximity':
      return ['VERY_CLOSE', 'CLOSE', 'MID', 'FAR'].map(p => ({
        value: p,
        label: tr(`events.proximity_${p.toLowerCase()}`),
      }));
    case 'storage':
      return Object.entries(STORAGE).map(([value, key]) => ({
        value,
        label: tr(key),
      }));
    case 'place':
      return places.map(p => ({
        value: p.key,
        label: `${p.label} (${p.count})`,
      }));
  }
}

interface Props {
  filters: Filters;
  places: Place[];
  onChange: (change: Partial<Filters>) => void;
}

export function ActiveChips({ filters, places, onChange }: Props) {
  const on = ROWS.filter(r => filters[r]);
  if (!on.length && !filters.search) return null;
  const name = (row: Row) =>
    row === 'place'
      ? places.find(p => p.key === filters.place)?.label ?? filters.place
      : choices(row, places).find(c => c.value === filters[row])?.label ??
        filters[row];
  return (
    <View style={styles.active}>
      {on.map(row => (
        <Chip
          key={row}
          on
          closes
          hint={tr('events.filter_remove')}
          label={name(row)}
          onPress={() => onChange({ [row]: '' })}
        />
      ))}
      {!!filters.search && (
        <Chip
          on
          closes
          icon={SearchIcon}
          hint={tr('events.filter_remove')}
          label={filters.search}
          onPress={() => onChange({ search: '' })}
        />
      )}
    </View>
  );
}

function PlaceSearch({
  value,
  hits,
  onChange,
}: {
  value: string;
  hits?: number;
  onChange: (text: string) => void;
}) {
  const t = usePageColors();
  const [text, setText] = useStateFor(value, () => value);
  const timer = useTimer();
  const commit = (v: string, wait = 0) =>
    timer.start(() => {
      if (v.trim() !== value) onChange(v.trim());
    }, wait);
  return (
    <View style={[styles.search, { backgroundColor: t.well }]}>
      <LineIcon icon={SearchIcon} size={16} color={t.onSurfaceVariant} />
      <TextInput
        value={text}
        maxLength={LONGEST}
        accessibilityLabel={tr('events.filter_place_search')}
        placeholder={tr('events.place_search_hint')}
        placeholderTextColor={t.outline}
        onChangeText={v => {
          setText(v);
          commit(v, SEARCH_DELAY);
        }}
        onSubmitEditing={() => commit(text)}
        onKeyPress={e => {
          if (e.nativeEvent.key !== 'Escape') return;
          setText('');
          commit('');
        }}
        style={[styles.input, { color: t.onSurface }]}
      />
      {!!value && hits !== undefined && (
        <Text style={[styles.hits, { color: t.onSurfaceVariant }]}>
          {tr('events.place_search_hits', { count: hits })}
        </Text>
      )}
      {!!text && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('common.clear')}
          onPress={() => {
            setText('');
            commit('');
          }}
          style={styles.clear}
        >
          <LineIcon icon={XIcon} size={14} color={t.onSurfaceVariant} />
        </Pressable>
      )}
    </View>
  );
}

export function FilterPanel({
  filters,
  places,
  hits,
  onChange,
}: Props & { hits?: number }) {
  const t = usePageColors();
  const tile = useTile();
  const { width } = useWindowDimensions();
  const phone = width <= 600;
  const TONE: Record<string, [string, string]> = {
    NOTICE: [t.tertiarySoft, t.tertiary],
    ALERT: [t.warningSoft, t.warning],
    CRITICAL: [t.badSoft, t.bad],
  };
  return (
    <View style={[styles.panel, tile]}>
      {ROWS.map(row => {
        const list = choices(row, places);
        const chips = (
          <>
            <Chip
              label={tr('events.actor_any')}
              on={!filters[row]}
              onPress={() => onChange({ [row]: '' })}
            />
            {list.map(c => (
              <Chip
                key={c.value}
                label={c.label}
                icon={c.icon}
                tone={TONE[c.value]}
                on={filters[row] === c.value}
                onPress={() =>
                  onChange({ [row]: filters[row] === c.value ? '' : c.value })
                }
              />
            ))}
          </>
        );
        return (
          <View key={row} style={[styles.row, width >= 1280 && styles.half]}>
            <Text style={[styles.title, { color: t.onSurfaceVariant }]}>
              {tr(TITLE[row])}
            </Text>
            <View style={styles.choices}>
              {phone ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.strip}
                >
                  {chips}
                </ScrollView>
              ) : (
                <View style={styles.wrap}>{chips}</View>
              )}
              {row === 'place' && (
                <PlaceSearch
                  value={filters.search}
                  hits={hits}
                  onChange={search => onChange({ search })}
                />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  active: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  panel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 20,
    padding: 16,
    marginTop: 10,
    rowGap: 12,
  },
  row: { flexDirection: 'row', width: '100%', gap: 12 },
  half: { width: '50%' },
  title: { width: 76, fontSize: 13, fontWeight: '600', lineHeight: 40 },
  choices: { flex: 1, gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  strip: { gap: 8 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 420,
    height: 40,
    borderRadius: 20,
    paddingStart: 14,
    paddingEnd: 6,
  },
  input: { flex: 1, minWidth: 0, height: 40, fontSize: 13 },
  hits: { fontSize: 12 },
  clear: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
