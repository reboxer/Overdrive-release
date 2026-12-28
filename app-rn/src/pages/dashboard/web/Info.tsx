// Browser: the Dashboard's Main info card.
import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import type { BluetoothRadio } from '@api/endpoints/browserDashboard.web';
import { tr } from '@i18n/useT';
import Toggle from '@components/forms/Toggle';
import { finite } from '@lib/values';
import { lockFact, onOff } from './carGlance';
import { useDash, type Health } from './dashStore';
import { driveState } from './driveState';
import { above, dist, num, odometer, percent, type Units } from './format';
import { Figure, ICON, Ico } from './parts';
import type { CarRange, LearnedRange } from './range';
import { useWifi } from './wifi';
import {
  BatteryIcon,
  BluetoothIcon,
  GaugeIcon,
  InfoIcon,
  Plug2Icon,
  RouteIcon,
  SignalIcon,
} from '@components/icons/lucide';
import type { LineArt } from '@components/icons/LineIcon';

const ICONS = {
  battery: BatteryIcon,
  range: RouteIcon,
  plug: Plug2Icon,
  network: SignalIcon,
  bluetooth: BluetoothIcon,
  odometer: GaugeIcon,
  info: InfoIcon,
};

function Metric({
  icon,
  label,
  text,
  look,
  className = '',
  children,
}: {
  icon: LineArt;
  label: string;
  text: string;
  look?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`db-metric ${className}`}>
      <span>
        <Ico d={icon} size={14} />
        {label}
      </span>
      <strong className={look}>
        <Figure text={text} />
      </strong>
      {children}
    </div>
  );
}

function Network() {
  const navigation = useNavigation();
  const n = useDash(s => s.status?.network) ?? {};
  const wifi = useWifi();
  const [note, setNote] = useState(false);
  const has = wifi.on !== null;
  const name =
    n.type === 'wifi'
      ? n.ssid || tr('status.wifi')
      : n.type === 'cellular'
      ? tr('status.mobile_data')
      : n.type === 'ethernet'
      ? tr('dashboard.chip_ethernet')
      : null;
  return (
    <div className="db-metric wifi">
      <span>
        <Ico d={ICONS.network} size={14} />
        {tr('dashboard.metric_network')}
      </span>
      {has && (
        <div className="db-mini-switch">
          <Toggle
            value={wifi.on === true}
            disabled={wifi.busy}
            label={tr(`dashboard.wifi_turn_${wifi.on ? 'off' : 'on'}`)}
            onChange={wifi.toggle}
          />
        </div>
      )}
      <strong>{name ?? tr('status.no_network')}</strong>
      <div className="db-net">
        {name && n.ip && <small>{n.ip}</small>}
        {n.type === 'wifi' && finite(n.rssiDbm) && n.rssiDbm < 0 && (
          <small>{n.rssiDbm} dBm</small>
        )}
        {has && (
          <button
            type="button"
            aria-expanded={note}
            aria-label={tr('dashboard.wifi_note_title')}
            title={tr('dashboard.wifi_note_title')}
            onClick={() => setNote(!note)}
          >
            <Ico d={ICONS.info} size={16} />
          </button>
        )}
      </div>
      {has && wifi.held && (
        <button
          type="button"
          className="db-note"
          onClick={() => navigation.navigate('daemons' as never)}
        >
          {tr('dashboard.wifi_keepalive_held')}
        </button>
      )}
      {has && note && (
        <p className="db-note">{tr('dashboard.wifi_cloud_note')}</p>
      )}
    </div>
  );
}

const RADIO: Record<number, 'off' | 'turning_on' | 'on' | 'turning_off'> = {
  10: 'off',
  11: 'turning_on',
  12: 'on',
  13: 'turning_off',
};

/** What the car's Bluetooth radio reports, never a saved setting (core.js bluetoothStatus). */
function radio(r: BluetoothRadio = {}, health: Health) {
  const own = r.state === undefined ? undefined : RADIO[r.state];
  const name = (s: string) =>
    s === 'on' || s === 'off' ? onOff(s === 'on') : tr(`status.bluetooth_${s}`);
  const fresh =
    health === 'live' &&
    r.available === true &&
    r.fresh === true &&
    finite(r.ageMs) &&
    r.ageMs >= 0 &&
    r.ageMs <= (above(r.maxAgeMs) || 15000);
  if (own && fresh) {
    const plain = own === 'on' || own === 'off';
    return {
      text: name(own),
      look: own === 'on' ? 'good' : plain ? '' : 'small',
      detail: plain ? '' : tr('status.bluetooth_radio'),
    };
  }
  if (own)
    return {
      text: tr('status.stale'),
      look: 'muted',
      detail: tr('status.bluetooth_last_reported', { state: name(own) }),
    };
  if (r.status === 'unavailable')
    return {
      text: tr('status.unavailable'),
      look: 'small muted',
      detail: tr('status.bluetooth_unavailable'),
    };
  return {
    text: tr('status.unknown'),
    look: 'muted',
    detail: tr('status.bluetooth_waiting'),
  };
}

export default function Info({
  units,
  own,
  learned,
}: {
  units: Units;
  own: CarRange;
  learned: LearnedRange | null;
}) {
  const { status, health, car, learnedFirst } = useDash(
    useShallow(s => ({
      status: s.status,
      health: s.health,
      car: s.car,
      learnedFirst: s.learnedFirst,
    })),
  );
  const soc = status?.soc?.percent;
  const fuel = above(status?.range?.fuelPercent);
  const battery = status?.battery;
  const volts = Number(battery?.voltage);
  const voltsKnown =
    battery?.available !== false && battery?.isStale !== true && volts > 0;

  const learnedName = tr('trip.card.personalized_range');
  const carName = tr('dashboard.kicker_vehicle');
  const ownText = own.totalKm > 0 ? dist(own.totalKm, units) : '--';
  const ownLeads = !learned || (!learnedFirst && own.totalKm > 0);
  const other = learned
    ? ownLeads
      ? `${learnedName} · ${dist(learned.km, units)}`
      : own.totalKm > 0 && `${carName} · ${ownText}`
    : own.hybrid &&
      own.evKm > 0 &&
      own.fuelKm > 0 &&
      tr('dashboard.range_breakdown', {
        ev: dist(own.evKm, units),
        fuel: dist(own.fuelKm, units),
      });

  const bluetooth = radio(status?.bluetooth, health);
  const total = car.odometer?.totalKm;
  const { evKm, hevKm } = car.odometer ?? {};
  const split =
    finite(total) &&
    finite(evKm) &&
    evKm >= 0 &&
    evKm <= total + 1 &&
    above(hevKm) > 0 &&
    hevKm! <= total + 1;
  return (
    <div className="db-metrics">
      <Metric
        icon={ICONS.battery}
        label={tr('dashboard.metric_battery')}
        text={finite(soc) ? percent(soc) : '--'}
      />
      <Metric
        icon={ICONS.range}
        label={
          !ownLeads
            ? learnedName
            : learned || !learnedFirst
            ? carName
            : tr('dashboard.metric_range')
        }
        text={learned && !ownLeads ? dist(learned.km, units) : ownText}
      >
        {other && <small>{other}</small>}
      </Metric>
      {fuel > 0 && (
        <Metric
          icon={ICON.fuel}
          label={tr('vehicle.fuel')}
          text={`${Math.round(fuel)}%${
            own.fuelKm > 0 ? ` · ${dist(own.fuelKm, units)}` : ''
          }`}
        />
      )}
      <Metric
        icon={ICONS.plug}
        label="12V"
        text={voltsKnown ? `${num(volts, 1)}V` : '--'}
      />
      <Metric
        icon={ICON.bolt}
        label={tr('dashboard.metric_power')}
        text={status ? onOff(driveState(status).on) : '--'}
      />
      <Network />
      <Metric
        icon={ICONS.bluetooth}
        label={tr('dashboard.metric_bluetooth')}
        text={bluetooth.text}
        look={bluetooth.look}
      >
        {bluetooth.detail && <small>{bluetooth.detail}</small>}
      </Metric>
      <Metric
        icon={ICON.lock}
        label={tr('dashboard.metric_lock')}
        text={lockFact(car).text}
      />
      {finite(total) && total >= 0 && (
        <Metric
          icon={ICONS.odometer}
          label={tr('charge.detail_odometer')}
          text={odometer(total, units)}
        >
          {split && (
            <small>
              {tr('automation.mode_ev')} {odometer(evKm!, units)} ·{' '}
              {tr('automation.mode_hev')} {odometer(hevKm!, units)}
            </small>
          )}
        </Metric>
      )}
    </div>
  );
}
