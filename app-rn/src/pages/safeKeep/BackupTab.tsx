// Shared: what SafeKeep backs up, where to, and when.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { Route } from '@api/endpoints/safeKeep';
import ChipGrid from '@components/forms/ChipGrid';
import InfoNote from '@components/feedback/InfoNote';
import ModeCards from '@components/forms/ModeCards';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import CustomRule from './CustomRule';
import {
  backfillOf,
  LANES,
  laneName,
  presetOf,
  PRESETS,
  withPreset,
} from './lanes';
import { Sub } from './parts';
import { signsInOnline, sk } from './safeKeepText';
import { saveLanes, setLane, switchLane, useSafeKeep } from './safeKeepStore';
import {
  HouseIcon,
  MoonIcon,
  SlidersVerticalIcon,
  UploadIcon,
  WifiIcon,
  ZapIcon,
} from '@components/icons/lucide';
const PRESET_ICONS = {
  wifi_any: WifiIcon,
  wifi_home: HouseIcon,
  wifi_or_mobile:
    '<line x1="5" y1="20" x2="5" y2="16"/><line x1="10" y1="20" x2="10" y2="12"/><line x1="15" y1="20" x2="15" y2="8"/><line x1="20" y1="20" x2="20" y2="4"/>',
  home_charging: ZapIcon,
  home_night: MoonIcon,
  manual: UploadIcon,
  custom: SlidersVerticalIcon,
};
const INCLUDES = [
  ['includeSentry', 'inc_sentry'],
  ['includeProximity', 'inc_proximity'],
  ['includeReplay', 'inc_replay'],
] as const;

function RouteFields({ route: r }: { route: Route }) {
  const all = useSafeKeep(s => s.config.destinations) ?? [];
  const change = (c: Partial<Route>) => setLane(r.lane, { ...r, ...c });
  const to = r.dest ?? [];
  const preset = presetOf(r);
  const footageOnline =
    r.lane === 'archive' &&
    all.some(d => to.includes(d.id) && signsInOnline(d));
  // The other choices either always use mobile data or set it themselves.
  const canSendSnapshots =
    r.lane === 'evidence' &&
    !['custom', 'manual', 'wifi_or_mobile'].includes(preset);
  return (
    <>
      <Sub text={sk('send_to')} />
      {all.length ? (
        <ChipGrid
          options={all.map(d => ({ key: d.id, label: d.name }))}
          selected={to}
          onToggle={(id, on) =>
            change({ dest: on ? [...to, id] : to.filter(x => x !== id) })
          }
        />
      ) : (
        <Note text={sk('no_storage')} />
      )}
      {footageOnline && <InfoNote warning text={sk('archive_warning')} />}
      {r.lane === 'evidence' && (
        <>
          <Sub text={sk('include')} />
          {INCLUDES.map(([key, name], i) => (
            <SwitchRow
              key={key}
              last={i === INCLUDES.length - 1}
              name={sk(name)}
              value={r[key] !== false}
              onChange={on => change({ [key]: on })}
            />
          ))}
        </>
      )}
      {r.lane === 'archive' && (
        <SwitchRow
          last
          name={sk('inc_dvr')}
          value={r.includeOemDashcam !== false}
          onChange={includeOemDashcam => change({ includeOemDashcam })}
        />
      )}
      <Sub text={sk('when')} />
      <ModeCards
        columns={2}
        options={PRESETS.map(value => ({
          value,
          name: sk(`preset_${value}`),
          desc: sk(`preset_${value}_desc`),
          icon: PRESET_ICONS[value],
        }))}
        value={preset}
        onChange={next => change({ rule: withPreset(r.rule, next) })}
      />
      {canSendSnapshots && (
        <SwitchRow
          last
          name={sk('snapshots_mobile')}
          desc={sk('snapshots_mobile_desc')}
          value={r.rule?.network?.mobile === 'snapshots'}
          onChange={on =>
            change({
              rule: {
                ...r.rule,
                preset,
                network: {
                  ...r.rule?.network,
                  mobile: on ? 'snapshots' : 'off',
                },
              },
            })
          }
        />
      )}
      {preset === 'custom' && (
        <CustomRule
          rule={r.rule ?? { preset }}
          onChange={rule => change({ rule })}
        />
      )}
      {LANES.find(l => l.id === r.lane)?.backfill && (
        <SelectRow
          last
          name={sk('backfill')}
          options={[0, 1, 7, 30].map(value => ({
            value,
            label: value
              ? `${value} ${sk(value === 1 ? 'day' : 'days')}`
              : sk('none'),
          }))}
          value={backfillOf(r)}
          onChange={backfillDays => change({ backfillDays })}
        />
      )}
    </>
  );
}

export default function BackupTab() {
  const { lanes, busy } = useSafeKeep(
    useShallow(s => ({
      lanes: s.lanes,
      busy: s.busy,
    })),
  );
  return (
    <>
      {LANES.map(({ id }) => (
        <WCard key={id}>
          <SwitchRow
            last
            name={laneName(id)}
            desc={sk(`lane_${id}_desc`)}
            value={!!lanes[id]}
            onChange={on => switchLane(id, on)}
          />
          {lanes[id] && <RouteFields route={lanes[id]} />}
        </WCard>
      ))}
      <View style={styles.save}>
        <WButton label={sk('save')} disabled={busy} onPress={saveLanes} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({ save: { alignItems: 'flex-start' } });
