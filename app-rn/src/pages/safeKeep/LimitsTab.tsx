// Shared: how much SafeKeep may use: networks, data, battery, space on the car, and who it tells.
import { useCardFold } from '@components/cards/fold';
import SmallChips from '@components/forms/SmallChips';
import ActionRow from '@components/buttons/ActionRow';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { formDialog } from '@components/dialog/formDialog';
import FormField from '@components/forms/FormField';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { ChoiceRow, SelectRow, SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { RoundButton } from './parts';
import { sk } from '@features/safeKeep/safeKeepText';
import {
  editLimits,
  saveLimits,
  useSafeKeep,
  type LimitsDraft,
} from './safeKeepStore';
import {
  BatteryIcon,
  BellIcon,
  LockIcon,
  SmartphoneIcon,
  WifiIcon,
  LinkInterlockedIcon,
  XIcon,
} from '@components/icons/lucide';
const PARKED = [
  { value: 15, label: 'opt_15min' },
  { value: 30, label: 'opt_30min' },
  { value: 60, label: 'opt_1h' },
  { value: 120, label: 'opt_2h' },
  { value: 240, label: 'opt_4h' },
  { value: 0, label: 'no_limit' },
];
const TELLS = [
  ['needsAuth', 'notify_auth'],
  ['quota', 'notify_quota'],
  ['mobileCap', 'notify_mobile'],
  ['evidenceSaved', 'notify_saved'],
] as const;

type NumberKey = {
  [K in keyof LimitsDraft]: LimitsDraft[K] extends string ? K : never;
}[keyof LimitsDraft];

function NumberRow({
  k,
  name,
  desc,
  last,
}: {
  k: NumberKey;
  name: string;
  desc?: string;
  last?: boolean;
}) {
  const value = useSafeKeep(s => s.limits[k]);
  return (
    <SettingRow
      last={last}
      name={sk(name)}
      desc={[desc && sk(desc)]}
      control={
        <TextInputField
          width={k === 'vehicleName' ? 200 : 96}
          keyboardType={k === 'vehicleName' ? 'default' : 'numeric'}
          maxLength={64}
          value={value}
          onChangeText={text => editLimits({ [k]: text })}
        />
      }
    />
  );
}

function HomeCard({ d }: { d: LimitsDraft }) {
  const [typed, setTyped] = useState('');
  const network = useSafeKeep(s => s.status.network);
  const names = d.homeSsids;
  const fold = useCardFold();
  const add = (name: string) => {
    if (name && !names.includes(name))
      editLimits({ homeSsids: [...names, name] });
  };
  return (
    <WCard icon={WifiIcon} fold={fold} title={sk('home_wifi_title')}>
      <Note text={sk('home_wifi_desc')} />
      <View style={styles.row}>
        {names.length ? (
          <SmallChips
            removable
            options={names.map(n => ({ key: n, label: n }))}
            selected={names}
            onToggle={name =>
              editLimits({ homeSsids: names.filter(n => n !== name) })
            }
          />
        ) : (
          <Note text={sk('no_ssids')} />
        )}
      </View>
      <View style={styles.row}>
        <View style={styles.name}>
          <TextInputField
            stretch
            placeholder={sk('ssid_placeholder')}
            value={typed}
            onChangeText={setTyped}
          />
        </View>
        <WButton
          secondary
          label={sk('add')}
          onPress={() => {
            add(typed.trim());
            setTyped('');
          }}
        />
        <WButton
          secondary
          label={sk('add_current_wifi')}
          onPress={() => {
            if (network?.transport === 'wifi' && network.ssid)
              add(network.ssid);
            else showToast(sk('not_on_wifi'), 'warn');
          }}
        />
      </View>
    </WCard>
  );
}

function addWebhook() {
  return formDialog({
    title: sk('add_webhook'),
    initial: { url: '', trip: true, clip: true, secret: '' },
    confirmLabel: sk('add'),
    render: (v, change) => (
      <>
        <FormField
          inside
          label={sk('hook_url')}
          keyboardType="url"
          value={v.url}
          onChangeText={url => change({ url })}
        />
        <View style={styles.rows}>
          <SwitchRow
            name={sk('hook_trip')}
            value={v.trip}
            onChange={trip => change({ trip })}
          />
          <SwitchRow
            last
            name={sk('hook_clip')}
            value={v.clip}
            onChange={clip => change({ clip })}
          />
        </View>
        <FormField
          inside
          secret
          label={sk('hook_secret')}
          autoComplete="off"
          value={v.secret}
          onChangeText={secret => change({ secret })}
        />
      </>
    ),
    submit: v => {
      const url = v.url.trim();
      if (!/^https?:\/\//.test(url)) {
        showToast(sk('err_url'), 'warn');
        return false;
      }
      editLimits({
        webhooks: [
          ...useSafeKeep.getState().limits.webhooks,
          {
            url,
            events: [
              ...(v.trip ? ['trip.finished'] : []),
              ...(v.clip ? ['evidence.saved'] : []),
            ],
            ...(v.secret && { secret: v.secret }),
          },
        ],
      });
      showToast(sk('hook_added'), 'info');
    },
  });
}

function WebhooksCard({ d }: { d: LimitsDraft }) {
  const t = usePageColors();
  return (
    <WCard
      icon={LinkInterlockedIcon}
      fold="closed"
      title={sk('webhooks_title')}
    >
      <Note text={sk('webhooks_desc')} />
      {d.webhooks.length ? (
        d.webhooks.map((w, i) => (
          <View key={`${i}${w.url}`} style={styles.hook}>
            <View style={styles.flex}>
              <Text style={{ color: t.onSurface, fontSize: sizes.fs.body }}>
                {w.url}
              </Text>
              <Note
                text={(w.events ?? [])
                  .map(e =>
                    sk(e === 'trip.finished' ? 'hook_trip' : 'hook_clip'),
                  )
                  .join(' · ')}
              />
            </View>
            <RoundButton
              danger
              icon={XIcon}
              label={`${sk('remove')}: ${w.url}`}
              onPress={() =>
                editLimits({ webhooks: d.webhooks.filter((_, j) => j !== i) })
              }
            />
          </View>
        ))
      ) : (
        <View style={styles.row}>
          <Note text={sk('no_webhooks')} />
        </View>
      )}
      <ActionRow style={styles.rows}>
        <WButton
          full
          secondary
          label={sk('add_webhook')}
          onPress={addWebhook}
        />
      </ActionRow>
    </WCard>
  );
}

export default function LimitsTab() {
  const {
    limits: d,
    busy,
    status,
  } = useSafeKeep(
    useShallow(s => ({ limits: s.limits, busy: s.busy, status: s.status })),
  );
  const fold = useCardFold();
  return (
    <>
      <HomeCard d={d} />
      <WCard icon={SmartphoneIcon} fold={fold} title={sk('data_title')}>
        <NumberRow k="mobileCapMb" name="mobile_cap" desc="mobile_cap_desc" />
        <SelectRow
          name={sk('reset_day')}
          options={Array.from({ length: 28 }, (_, i) => ({
            value: i + 1,
            label: String(i + 1),
          }))}
          value={d.mobileResetDay}
          onChange={mobileResetDay => editLimits({ mobileResetDay })}
        />
        <NumberRow
          k="drivingMaxMbps"
          name="driving_mbps"
          desc="driving_mbps_desc"
        />
        <NumberRow k="mobileMaxMbps" name="mobile_mbps" />
        <NumberRow k="wifiMaxMbps" name="wifi_mbps" desc="unlimited_hint" />
        <SwitchRow
          name={sk('pause_live')}
          desc={sk('pause_live_desc')}
          value={d.pauseForLiveView}
          onChange={pauseForLiveView => editLimits({ pauseForLiveView })}
        />
        <ChoiceRow
          last
          name={sk('concurrency')}
          options={[1, 2].map(value => ({ value, label: String(value) }))}
          value={d.maxConcurrent}
          onChange={maxConcurrent => editLimits({ maxConcurrent })}
        />
      </WCard>
      <WCard icon={BatteryIcon} fold={fold} title={sk('power_title')}>
        <SelectRow
          name={sk('parked_minutes')}
          desc={sk('parked_minutes_desc')}
          options={PARKED.map(o => ({ ...o, label: sk(o.label) }))}
          value={d.parkedMaxMinutes}
          onChange={parkedMaxMinutes => editLimits({ parkedMaxMinutes })}
        />
        <SelectRow
          last
          name={sk('min_12v')}
          desc={sk('min_12v_desc')}
          options={[118, 120, 122, 124, 126].map(value => ({
            value,
            label: `${(value / 10).toFixed(1)} V`,
          }))}
          value={d.min12vDeci}
          onChange={min12vDeci => editLimits({ min12vDeci })}
        />
        {status.onOnlyMode && <InfoNote text={sk('on_only_note')} />}
      </WCard>
      <WCard icon={LockIcon} fold={fold} title={sk('car_storage_title')}>
        <NumberRow k="vehicleName" name="vehicle_name" />
        <NumberRow k="pinMaxGb" name="pin_cap" desc="pin_cap_desc" />
        <NumberRow last k="lockMaxGb" name="lock_cap" desc="lock_cap_desc" />
      </WCard>
      <WCard icon={BellIcon} fold={fold} title={sk('notify_title')}>
        {TELLS.map(([key, name], i) => (
          <SwitchRow
            key={key}
            last={i === TELLS.length - 1}
            name={sk(name)}
            desc={key === 'evidenceSaved' ? sk('notify_saved_desc') : undefined}
            value={d.notify[key]}
            onChange={on => editLimits({ notify: { ...d.notify, [key]: on } })}
          />
        ))}
      </WCard>
      <WebhooksCard d={d} />
      <WCard>
        <ActionRow>
          <WButton
            full
            label={sk('save')}
            disabled={busy}
            onPress={saveLimits}
          />
        </ActionRow>
      </WCard>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
  rows: { marginTop: 12 },
  hook: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
});
