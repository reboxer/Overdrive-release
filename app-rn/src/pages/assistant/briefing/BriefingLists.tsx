// Shared: the routines Trip Briefing found, and the places it has no name for.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { NAV_APPS, type BriefingRoutine } from '@api/endpoints/tripBriefing';
import { shortDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import LineIcon from '@components/icons/LineIcon';
import AutoGrid from '@components/cards/AutoGrid';
import SelectField from '@components/forms/SelectField';
import { SettingDesc } from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import Pill from '@components/feedback/Pill';
import {
  changeRoutine,
  clearName,
  namePlace,
  placeKey,
  typeName,
  useBriefing,
} from './briefingStore';
import {
  appName,
  bt,
  cleanName,
  contextOf,
  endOf,
  isUnnamed,
  NAME_MAX,
  navApp,
  number,
  placeName,
  whenText,
  type Point,
} from './briefingText';
import { Actions, Detail, InlineNote, Meta, ResultCard } from '../parts';
import {
  ArrowRightIcon,
  MapPinIcon,
  RepeatIcon,
} from '@components/icons/lucide';

function NameField({
  start,
  onText,
}: {
  start: string;
  onText: (text: string) => void;
}) {
  const [text, setText] = useState(start);
  return (
    <View style={styles.dialogField}>
      <OutlinedField
        label={bt('name_label')}
        maxLength={NAME_MAX}
        value={text}
        onChangeText={v => {
          setText(v);
          onText(v);
        }}
      />
    </View>
  );
}

/** `current` is the name it goes by now, or null. */
function askName(at: Point, current: string | null) {
  let typed = current ?? '';
  const kind = current === null ? 'name' : 'rename';
  showDialog({
    title: bt(`${kind}_title`),
    message: bt(`${kind}_body`),
    content: <NameField start={typed} onText={v => (typed = v)} />,
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'save',
        label: bt('save'),
        primary: true,
        onPress: () => {
          const name = cleanName(typed);
          // Unchanged, it may only be the app's own word for Home or Work.
          if (current !== null && name === cleanName(current)) return;
          // The dialog stays when it wasn't saved.
          return current !== null && !name
            ? clearName(at)
            : namePlace(at, name);
        },
      },
    ],
  });
}

function Routine({ routine: r }: { routine: BriefingRoutine }) {
  const t = useWebTokens();
  const { data, sent, learning } = useBriefing(
    useShallow(s => ({ data: s.data, sent: s.sent, learning: s.learning })),
  );
  const paused = !r.hidden && (r.pausedUntil ?? 0) > Date.now();
  const score =
    r.score ??
    data?.selfTest?.routines?.find(x => (x.id ?? x.routineId) === r.id);
  const place = (which: 'from' | 'to') => (
    <Text
      style={[
        styles.place,
        {
          color: isUnnamed(r[which]) ? t.onSurfaceVariant : t.onSurface,
          fontSize: sizes.fs.body,
        },
      ]}
    >
      {placeName(r[which])}
    </Text>
  );
  const nameButton = (which: 'from' | 'to') => {
    const at = endOf(r, which);
    if (!at) return null;
    const unnamed = isUnnamed(r[which]);
    return (
      <WButton
        secondary
        disabled={learning}
        label={bt(
          `${unnamed ? 'name' : 'rename'}_${
            which === 'from' ? 'start' : 'end'
          }`,
        )}
        onPress={() => askName(at, unnamed ? null : placeName(r[which]))}
      />
    );
  };
  const about = [
    r.trips != null && bt('trips', { count: r.trips }),
    !!score?.offers &&
      bt('score', {
        correct: number(score.correct ?? 0),
        offers: number(score.offers),
      }),
  ];
  return (
    <ResultCard>
      <View style={styles.head}>
        <View style={[styles.route, r.hidden && styles.hidden]}>
          {place('from')}
          <LineIcon
            icon={ArrowRightIcon}
            size={16}
            color={t.onSurfaceVariant}
          />
          {place('to')}
          {r.hidden && <Pill text={bt('hidden')} />}
          {paused && (
            <Pill text={bt('paused', { date: shortDay(r.pausedUntil!) })} />
          )}
        </View>
        <Toggle
          label={bt('suggest', {
            route: `${placeName(r.from)} → ${placeName(r.to)}`,
          })}
          value={!r.hidden}
          disabled={learning}
          onChange={on => changeRoutine(r, { hidden: !on })}
        />
      </View>
      <Detail text={whenText(r)} />
      {about.some(Boolean) && <Meta text={about.filter(Boolean).join(' · ')} />}
      <View style={styles.app}>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {bt('open_in')}
        </Text>
        <SelectField
          label={bt('open_in')}
          options={[
            {
              value: '',
              label: bt('app_default', {
                app: appName(sent.defaultApp ?? data?.settings.defaultApp),
              }),
            },
            ...NAV_APPS.map(a => ({ value: a as string, label: appName(a) })),
          ]}
          value={navApp(r.app) ?? ''}
          disabled={learning}
          onChange={app => changeRoutine(r, { app: app || null })}
        />
      </View>
      <Actions>
        {paused && (
          <WButton
            secondary
            label={bt('resume')}
            disabled={learning}
            onPress={() => changeRoutine(r, { paused: false })}
          />
        )}
        {nameButton('from')}
        {nameButton('to')}
      </Actions>
    </ResultCard>
  );
}

export function RoutinesCard() {
  const routines = useBriefing(s => s.data?.routines) ?? [];
  return (
    <WCard icon={RepeatIcon} title={bt('routines_title')}>
      <SettingDesc text={bt('routines_desc')} />
      {routines.length ? (
        <AutoGrid min={300} gap={12}>
          {routines.map(r => (
            <Routine key={r.id} routine={r} />
          ))}
        </AutoGrid>
      ) : (
        <InlineNote text={bt('routines_empty')} />
      )}
    </WCard>
  );
}

function Place({ at, trips }: { at: Point; trips?: number }) {
  const routines = useBriefing(s => s.data?.routines) ?? [];
  const learning = useBriefing(s => s.learning);
  const draft = useBriefing(s => s.drafts[placeKey(at)]) ?? '';
  return (
    <ResultCard
      title={bt('unnamed')}
      detail={contextOf(at, routines)}
      meta={trips != null ? bt('trips', { count: trips }) : undefined}
    >
      <View style={styles.naming}>
        <View style={styles.name}>
          <TextInputField
            stretch
            label={bt('name_label')}
            placeholder={bt('name_label')}
            maxLength={NAME_MAX}
            value={draft}
            disabled={learning}
            onChangeText={v => typeName(at, v)}
          />
        </View>
        <WButton
          secondary
          label={bt('save')}
          disabled={learning}
          onPress={() => namePlace(at, draft)}
        />
      </View>
    </ResultCard>
  );
}

export function PlacesCard() {
  const places = useBriefing(s => s.data?.unnamed) ?? [];
  return (
    <WCard icon={MapPinIcon} title={bt('places_title')}>
      <SettingDesc text={bt('places_desc')} />
      <AutoGrid min={300} gap={12}>
        {places.map(({ lat, lng, trips }) => (
          <Place key={`${lat},${lng}`} at={{ lat, lng }} trips={trips} />
        ))}
      </AutoGrid>
    </WCard>
  );
}

const styles = StyleSheet.create({
  dialogField: { marginTop: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  route: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  hidden: { opacity: 0.6 },
  place: { fontWeight: '600' },
  app: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  naming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  name: { flex: 1, minWidth: 0 },
});
