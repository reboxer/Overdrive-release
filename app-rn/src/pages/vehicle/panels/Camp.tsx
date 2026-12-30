// Shared: the charging tab's camp mode: what goes off, where the power comes from, and the lowest battery level.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Camp as CampData } from '@api/endpoints/vehicleControl';
import SelectField from '@components/forms/SelectField';
import SliderTrack from '@components/forms/SliderTrack';
import { useStateFor } from '@hooks/useStateFor';
import { carOn, saveCamp, useCamp } from '../stores/campStore';
import { Block, Note, Readout, SwitchLine } from '../parts';
import { vc } from './words';

const SOURCES = ['v2l', 'socket', 'both'] as const;
const NOT_READY = ['car_off', 'not_park', 'moving'];

function statusOf({ camp, v2l, socket }: CampData): string {
  const state = camp.active
    ? 'status_on'
    : !camp.enabled
    ? 'status_off'
    : !carOn(camp)
    ? 'status_waiting_v2l'
    : socket?.parked
    ? 'socket_parked'
    : NOT_READY.includes(socket?.parkReason ?? '')
    ? `socket_${socket?.parkReason}`
    : 'socket_waiting';
  const parts = [vc(`camp_${state}`)];
  if (typeof v2l.socPercent === 'number')
    parts.push(vc('camp_battery', { pct: v2l.socPercent }));
  return parts.join(', ');
}

type Switch = {
  [K in keyof CampData['camp']]-?: CampData['camp'][K] extends
    | boolean
    | undefined
    ? K
    : never;
}[keyof CampData['camp']];

export function Camp() {
  const { data, busy, failed, seen } = useCamp(
    useShallow(s => ({
      data: s.data,
      busy: s.busy,
      failed: s.failed,
      seen: s.seen,
    })),
  );
  const saved = data?.camp.minSocPercent ?? 25;
  const [level, setLevel] = useStateFor(data, () => saved);
  if (!seen || !data) return null;
  const { camp } = data;
  const source = (carOn(camp) && camp.source) || 'v2l';
  const more = source === 'v2l' ? '' : `_${source}`;
  const line = (key: Switch, text: string, desc?: string) => (
    <SwitchLine
      name={vc(`camp_${text}`)}
      desc={desc && vc(desc)}
      value={camp[key] === true}
      disabled={busy}
      onChange={on => saveCamp({ [key]: on })}
    />
  );
  return (
    <Block
      divider
      title={vc('camp_title')}
      aside={<Readout small text={statusOf(data)} />}
    >
      {line('enabled', 'enabled', `camp_mode_desc${more}`)}
      <Block title={vc('camp_source')}>
        <SelectField
          stretch
          label={vc('camp_source')}
          options={SOURCES.map(value => ({
            value,
            label: vc(`camp_source_${value}`),
          }))}
          value={source}
          disabled={busy}
          onChange={picked => saveCamp({ source: picked })}
        />
      </Block>
      {line('lightsOff', 'lights_off', 'camp_lights_off_desc')}
      {line('interiorOff', 'interior_off', 'camp_interior_off_desc')}
      {line('welcomeOff', 'welcome_off')}
      {source === 'v2l' && line('screenOff', 'screen_off')}
      {source !== 'v2l' &&
        line('climateOff', 'climate_off', 'camp_climate_off_desc')}
      {source !== 'socket' && line('keepV2lOn', 'keep_on', 'camp_keep_on_desc')}
      <Block
        title={vc(`camp_min_soc${more}`)}
        aside={<Readout small text={`${level}%`} />}
      >
        <SliderTrack
          label={vc(`camp_min_soc${more}`)}
          min={10}
          max={90}
          step={5}
          value={level}
          disabled={busy}
          onChange={setLevel}
          onRelease={minSocPercent => saveCamp({ minSocPercent })}
        />
      </Block>
      {!!camp.note && <Note text={camp.note} />}
      {failed && <Note tone="bad" text={vc('camp_unavailable')} />}
    </Block>
  );
}
