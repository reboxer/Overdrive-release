// Browser: the Dashboard's Main info card.
import { startSide } from '@theme/sides';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import type { BluetoothRadio } from '@api/endpoints/browserDashboard.web';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';
import { lockFact, onOff } from './carGlance';
import { useDash, type Health } from './dashStore';
import { driveState } from './driveState';
import { above, dist, num, odometer, percent, type Units } from './format';
import { hint } from '@platform/hint';

import { CardHead, DashCard, Figure, Grip, MiniToggle } from './parts';
import AutoGrid from '@components/cards/AutoGrid';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import type { CarRange, LearnedRange } from './range';
import { useWifi } from './wifi';
import WifiPicker from './WifiPicker';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import {
  BatteryIcon,
  BluetoothIcon,
  FuelIcon,
  GaugeIcon,
  InfoIcon,
  LockIcon,
  Plug2Icon,
  RouteIcon,
  SignalIcon,
  ZapIcon,
} from '@components/icons/lucide';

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
  plain = false,
  corner,
  children,
}: {
  icon: LineArt;
  label: string;
  text: string;
  look?: 'good' | 'muted' | 'small' | 'small muted' | '';
  /** The text is a name, not a value with units. */
  plain?: boolean;
  /** At the top end. */
  corner?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const value = [
    styles.value,
    { color: t.onSurface, textAlign: startSide() },
    look?.includes('small') && styles.small,
    look === 'good' && { color: t.primary },
    look?.includes('muted') && { color: t.onSurfaceVariant },
  ];
  return (
    <View style={[styles.metric, { backgroundColor: t.well }]}>
      <View style={[styles.name, !!corner && styles.nameBeside]}>
        <LineIcon icon={icon} size={14} color={t.onSurfaceVariant} />
        <Text style={[styles.nameText, { color: t.onSurfaceVariant }]}>
          {label}
        </Text>
      </View>
      {corner && <View style={styles.corner}>{corner}</View>}
      {plain ? (
        <Text style={value}>{text}</Text>
      ) : (
        <Figure text={text} style={value} unit={styles.unit} />
      )}
      {children}
    </View>
  );
}

function Detail({ children }: { children: React.ReactNode }) {
  const t = usePageColors();
  return (
    <Text style={[styles.detail, { color: t.onSurfaceVariant }]}>
      {children}
    </Text>
  );
}

function Network() {
  const t = usePageColors();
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
  const noteText = [styles.note, { color: t.onSurfaceVariant }];
  const about = tr('dashboard.wifi_note_title');
  return (
    <Metric
      plain
      icon={ICONS.network}
      label={tr('dashboard.metric_network')}
      text={name ?? tr('status.no_network')}
      corner={
        has && (
          <MiniToggle
            value={wifi.on === true}
            disabled={wifi.busy}
            label={tr(`dashboard.wifi_turn_${wifi.on ? 'off' : 'on'}`)}
            onChange={wifi.toggle}
          />
        )
      }
    >
      <View style={styles.net}>
        {name && n.ip && <Detail>{n.ip}</Detail>}
        {n.type === 'wifi' && finite(n.rssiDbm) && n.rssiDbm < 0 && (
          <Detail>{n.rssiDbm} dBm</Detail>
        )}
        {has && (
          <Pressable
            ref={hint(about)}
            accessibilityRole="button"
            accessibilityLabel={about}
            accessibilityState={{ expanded: note }}
            onPress={() => setNote(!note)}
            style={styles.about}
          >
            <LineIcon
              icon={ICONS.info}
              size={16}
              color={note ? t.primary : t.onSurfaceVariant}
            />
          </Pressable>
        )}
      </View>
      {has && wifi.held && (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('daemons' as never)}
        >
          <Text style={noteText}>{tr('dashboard.wifi_keepalive_held')}</Text>
        </Pressable>
      )}
      {has && note && (
        <Text style={noteText}>{tr('dashboard.wifi_cloud_note')}</Text>
      )}
      {wifi.on === true && wifi.joins && <WifiPicker busy={wifi.busy} />}
    </Metric>
  );
}

const RADIO: Record<number, 'off' | 'turning_on' | 'on' | 'turning_off'> = {
  10: 'off',
  11: 'turning_on',
  12: 'on',
  13: 'turning_off',
};

/** What the car's Bluetooth radio reports, never a saved setting (core.js bluetoothStatus). */
function radio(
  r: BluetoothRadio = {},
  health: Health,
): Pick<React.ComponentProps<typeof Metric>, 'text' | 'look'> & {
  detail: string;
} {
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
  const wide = !useCompact();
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
    <DashCard>
      <CardHead
        kicker={tr('dashboard.kicker_vehicle')}
        title={tr('dashboard.card_info')}
        end={<Grip />}
      />
      <AutoGrid min={wide ? 150 : 1} fill={wide} most={2}>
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
          {other && <Detail>{other}</Detail>}
        </Metric>
        {fuel > 0 && (
          <Metric
            icon={FuelIcon}
            label={tr('vehicle.fuel')}
            text={`${Math.round(fuel)}%${
              own.fuelKm > 0 ? ` · ${dist(own.fuelKm, units)}` : ''
            }`}
          />
        )}
        <Metric
          icon={ICONS.plug}
          label={tr('dashboard.metric_12v_battery')}
          text={voltsKnown ? `${num(volts, 1)}V` : '--'}
        />
        <Metric
          icon={ZapIcon}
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
          {bluetooth.detail && <Detail>{bluetooth.detail}</Detail>}
        </Metric>
        <Metric
          icon={LockIcon}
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
              <Detail>
                {tr('automation.mode_ev')} {odometer(evKm!, units)} ·{' '}
                {tr('automation.mode_hev')} {odometer(hevKm!, units)}
              </Detail>
            )}
          </Metric>
        )}
      </AutoGrid>
    </DashCard>
  );
}

const styles = StyleSheet.create({
  metric: {
    flexGrow: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  nameBeside: { paddingEnd: 44 },
  nameText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 15.6,
  },
  corner: { position: 'absolute', top: 2, end: 8 },
  value: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 25.3,
  },
  small: { fontSize: 15, lineHeight: 17.25 },
  unit: { marginStart: 3, fontSize: 13 },
  detail: { marginTop: 4, fontSize: 13, fontWeight: '500', lineHeight: 16.9 },
  net: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
  },
  about: {
    width: 24,
    height: 24,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { marginTop: 8, fontSize: 12, lineHeight: 16.8 },
});
