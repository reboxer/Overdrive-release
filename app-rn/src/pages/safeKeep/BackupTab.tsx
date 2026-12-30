// Shared: what SafeKeep backs up, where to, and when.
import SmallChips from '@components/forms/SmallChips';
import ActionRow from '@components/buttons/ActionRow';
import React from 'react';
import type { LaneId, Route } from '@api/endpoints/safeKeep';
import InfoNote from '@components/feedback/InfoNote';
import ModeCards from '@components/forms/ModeCards';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import Divider from '@components/rows/Divider';
import { SquarePlayIcon } from '@components/icons/lucide';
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
import { signsInOnline, sk } from '@features/safeKeep/safeKeepText';
import { saveLanes, setLane, switchLane, useSafeKeep } from './safeKeepStore';
const INCLUDES = [
  ['includeSentry', 'inc_sentry'],
  ['includeSentryThumbnails', 'inc_sentry_thumbnails'],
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
        <SmallChips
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
              desc={
                key === 'includeSentryThumbnails'
                  ? sk(`${name}_desc`)
                  : undefined
              }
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
        }))}
        value={preset}
        onChange={next => change({ rule: withPreset(r.rule, next) })}
      />
      {canSendSnapshots && (
        <SwitchRow
          last
          name={sk('snapshots_mobile')}
          desc={sk('snapshots_mobile_selected_desc')}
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

/** One kind of file: the switch, and its rules while it is on. */
function Lane({ id }: { id: LaneId }) {
  const route = useSafeKeep(s => s.lanes[id]);
  return (
    <>
      <SwitchRow
        last
        name={laneName(id)}
        desc={sk(
          id === 'evidence' ? 'lane_evidence_selected_desc' : `lane_${id}_desc`,
        )}
        value={!!route}
        onChange={on => switchLane(id, on)}
      />
      {route && <RouteFields route={route} />}
    </>
  );
}

function Save() {
  const busy = useSafeKeep(s => s.busy);
  return (
    <ActionRow>
      <WButton full label={sk('save')} disabled={busy} onPress={saveLanes} />
    </ActionRow>
  );
}

/** All of it in one card (the new interface's one page). */
export function BackupCard() {
  return (
    <WCard icon={SquarePlayIcon} fold="closed" title={sk('simple_lanes_title')}>
      {LANES.map(({ id }) => (
        <React.Fragment key={id}>
          <Lane id={id} />
          <Divider />
        </React.Fragment>
      ))}
      <Save />
    </WCard>
  );
}

export default function BackupTab() {
  return (
    <>
      {LANES.map(({ id }) => (
        <WCard key={id}>
          <Lane id={id} />
        </WCard>
      ))}
      <WCard>
        <Save />
      </WCard>
    </>
  );
}
