// Car: every filter in one side sheet; nothing changes until Apply.
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ACTORS, type Place } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { ACTOR_ICON } from './clipText';
import { CLEAR, toggled, type Filters } from './filters';
import { parkingLabel } from './FilterStrip';
import { Chip, Pill } from './parts';

const STORAGE = [
  ['INTERNAL', 'internal'],
  ['SD_CARD', 'sd'],
  ['USB', 'usb'],
] as const;

function Sheet({
  start,
  places,
  onApply,
}: {
  start: Filters;
  places: Place[];
  onApply: (f: Partial<Filters>) => void;
}) {
  const t = useTheme();
  const { close } = useDialogControl();
  const [f, setF] = useState(start);
  const change = (c: Partial<Filters>) => setF(old => ({ ...old, ...c }));
  const section = (name: string, chips: React.ReactNode) => (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        style={[styles.name, medium, { color: t.onSurfaceVariant }]}
      >
        {tr(name)}
      </Text>
      <View style={styles.chips}>{chips}</View>
    </View>
  );
  const any = (on: boolean, clear: Partial<Filters>) => (
    <Chip
      key="any"
      on={on}
      label={tr('recordings.chip_any')}
      onPress={() => change(clear)}
    />
  );
  const watching = f.segment === 'surveillance';
  return (
    <View style={styles.sheet}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          style={[styles.title, medium, { color: t.onSurface }]}
        >
          {tr('recordings.filter_sheet_title')}
        </Text>
        <Text
          accessibilityRole="button"
          onPress={() => change(CLEAR)}
          style={[styles.reset, medium, { color: t.primary }]}
        >
          {tr('recordings.filter_reset')}
        </Text>
      </View>
      <ScrollView style={styles.body}>
        {f.segment === 'dashcam' &&
          section(
            'recordings.filter_section_type',
            (['normal', 'proximity'] as const).map(type => (
              <Chip
                key={type}
                on={f.types.includes(type)}
                label={tr(`recordings.chip_type_${type}`)}
                onPress={() => change({ types: toggled(f.types, type) })}
              />
            )),
          )}
        {watching &&
          section('recordings.filter_section_what', [
            any(!f.actors.length, { actors: [] }),
            ...ACTORS.map(kind => (
              <Chip
                key={kind}
                on={f.actors.includes(kind)}
                icon={ACTOR_ICON[kind]}
                label={tr(`recordings.chip_${kind}`)}
                onPress={() => change({ actors: toggled(f.actors, kind) })}
              />
            )),
          ])}
        {watching &&
          section('recordings.filter_section_severity', [
            any(!f.severities.length, { severities: [] }),
            ...(['ALERT', 'CRITICAL'] as const).map(level => (
              <Chip
                key={level}
                on={f.severities.includes(level)}
                icon={level === 'ALERT' ? 'warning' : 'error'}
                label={tr(`recordings.chip_${level.toLowerCase()}`)}
                onPress={() =>
                  change({ severities: toggled(f.severities, level) })
                }
              />
            )),
          ])}
        {places.length > 0 &&
          section('recordings.filter_section_place', [
            any(!f.place, { place: null }),
            ...places.map(p => (
              <Chip
                key={p.key}
                on={f.place === p.key}
                label={`${p.label} · ${p.count}`}
                onPress={() =>
                  change({ place: f.place === p.key ? null : p.key })
                }
              />
            )),
          ])}
        {f.parking &&
          section(
            'recordings.chip_parking_session',
            <Chip
              on
              closes
              icon="parking"
              label={parkingLabel(f.parking)}
              onPress={() => change({ parking: null })}
            />,
          )}
        {section(
          'recordings.filter_section_storage',
          STORAGE.map(([id, name]) => (
            <Chip
              key={id}
              on={f.storage.includes(id)}
              label={tr(`recordings.storage_filter_${name}`)}
              onPress={() => change({ storage: toggled(f.storage, id) })}
            />
          )),
        )}
      </ScrollView>
      <View style={styles.foot}>
        <Pill label={tr('common.action_cancel')} onPress={() => close(null)} />
        <Pill
          filled
          label={tr('recordings.filter_apply')}
          onPress={() => {
            onApply(f);
            close('apply');
          }}
        />
      </View>
    </View>
  );
}

export const openFilterSheet = (
  start: Filters,
  places: Place[],
  onApply: (f: Partial<Filters>) => void,
) =>
  showDialog({
    side: 372,
    content: <Sheet start={start} places={places} onApply={onApply} />,
  });

const styles = StyleSheet.create({
  sheet: { flex: 1, paddingVertical: 16 },
  head: { flexDirection: 'row', alignItems: 'center', paddingStart: 24 },
  title: { flex: 1, fontSize: 18 },
  reset: { padding: 14, paddingEnd: 24, fontSize: 14 },
  body: { flex: 1, paddingHorizontal: 24 },
  section: { marginTop: 12 },
  name: { fontSize: 12, letterSpacing: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 },
  foot: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 24,
  },
});
