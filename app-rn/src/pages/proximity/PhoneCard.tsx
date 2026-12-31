// Shared: the approved phones: which one the live view shows, adding and removing them (.ra-phone-card).
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import LineIcon from '@components/icons/LineIcon';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { Card, Field, Hint, Note } from './parts';
import {
  MAX_PHONES,
  sameAddress,
  say,
  type DraftPhone,
} from './proximityDraft';
import {
  addPhone,
  editPhone,
  keyFobOnly,
  refreshProximity,
  removePhone,
  useProximity,
  viewPhone,
} from './proximityStore';
import { lastLockText } from './view/activity';
import { liveView } from './view/live';
import { beaconLine, phoneLine } from './view/phones';
import type { Live } from './view/common';
import { useProximityLive } from './useProximityLive';
import { END } from '@theme/sides';
import Toggle from '@components/forms/Toggle';
import { BluetoothIcon, XIcon } from '@components/icons/lucide';

const tail = (address: string) => address.slice(-5);

function PhoneRow({
  live,
  phone,
  disabled,
}: {
  live: Live;
  phone: DraftPhone;
  disabled: boolean;
}) {
  const t = usePageColors();
  const name = phone.name || say('approved_phone');
  const shown = sameAddress(phone.address, live.viewAddress);
  const beacon = beaconLine(live, phone);
  return (
    <View style={[styles.row, { borderTopColor: t.outlineVariant }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: shown, disabled }}
        disabled={disabled}
        onPress={() => viewPhone(phone.address)}
        style={styles.rowText}
      >
        <Text
          numberOfLines={1}
          style={[styles.name, { color: shown ? t.primary : t.onSurface }]}
        >
          {name}
        </Text>
        <Text style={[styles.tiny, { color: t.outline }]}>
          {phoneLine(live, phone)}
        </Text>
        {!!beacon && (
          <Text style={[styles.tiny, { color: t.outline }]}>{beacon}</Text>
        )}
      </Pressable>
      <Toggle
        size="small"
        label={say('phone_enable_aria', { name })}
        value={phone.enabled}
        disabled={disabled}
        onChange={enabled => editPhone(phone.address, { enabled })}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={say('phone_remove_aria', { name })}
        disabled={disabled}
        hitSlop={8}
        onPress={() => removePhone(phone.address)}
        style={({ pressed }) => [
          styles.remove,
          pressed && { backgroundColor: t.badSoft },
        ]}
      >
        <LineIcon icon={XIcon} size={16} color={t.outline} />
      </Pressable>
    </View>
  );
}

export default function PhoneCard() {
  const t = usePageColors();
  const live = useProximityLive(true);
  const { saving, refreshing, devices } = useProximity(
    useShallow(s => ({
      saving: s.saving,
      refreshing: s.refreshing,
      devices: s.devices,
    })),
  );
  const [adding, setAdding] = useState('');
  if (!live) return null;
  const { status, draft, viewAddress } = live;
  const v = liveView(live);
  const full = draft.phones.length >= MAX_PHONES;
  const free = (devices ?? []).filter(
    d =>
      d.address && !draft.phones.some(p => sameAddress(p.address, d.address)),
  );
  const chosen = free.some(d => d.address === adding) ? adding : '';
  const line = (label: string, value: string) => (
    <View style={[styles.line, { borderBottomColor: t.outlineVariant }]}>
      <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
        {say(label)}
      </Text>
      <Text style={[styles.text, styles.lineValue, { color: t.onSurface }]}>
        {value}
      </Text>
    </View>
  );
  return (
    <Card
      eyebrow="eyebrow_trusted"
      title={say('phone_title')}
      end={
        <LineIcon
          icon={BluetoothIcon}
          size={30}
          color={t.tertiary}
          strokeWidth={1.8}
        />
      }
    >
      <Field label={say('live_phone')} style={styles.first}>
        <SelectField
          small
          stretch
          label={say('live_phone')}
          disabled={saving || !draft.phones.length}
          value={viewAddress}
          onChange={viewPhone}
          options={[
            ...(viewAddress
              ? []
              : [
                  {
                    value: '',
                    label: say(
                      draft.phones.length
                        ? 'select_approved_phone'
                        : 'add_approved_phone',
                    ),
                  },
                ]),
            ...draft.phones.map(p => ({
              value: p.address,
              label:
                `${p.name || say('approved_phone')} · ${tail(p.address)}` +
                (p.enabled ? '' : ` · ${say('state_disabled')}`),
            })),
          ]}
        />
      </Field>
      <View style={styles.connection}>
        <View
          style={[
            styles.dot,
            { backgroundColor: v.connected ? t.online : t.outline },
          ]}
        />
        <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
          {v.connection}
        </Text>
        {draft.advanced && (
          <Text style={[styles.tiny, styles.address, { color: t.outline }]}>
            {viewAddress || '—'}
          </Text>
        )}
      </View>
      <View style={styles.roster}>
        {draft.phones.length ? (
          draft.phones.map(p => (
            <PhoneRow key={p.address} live={live} phone={p} disabled={saving} />
          ))
        ) : (
          <Hint text={say('roster_empty')} />
        )}
      </View>
      <View style={styles.add}>
        <Field label={say('add_paired_phone')} style={styles.grow}>
          <SelectField
            small
            stretch
            label={say('add_paired_phone')}
            disabled={saving || full || !free.length}
            value={chosen}
            onChange={setAdding}
            options={[
              {
                value: '',
                label: say(
                  devices ? 'choose_paired_phone' : 'loading_paired_devices',
                ),
              },
              ...free.map(d => ({
                value: d.address,
                label: `${d.name || say('paired_device')} · ${tail(d.address)}`,
              })),
            ]}
          />
        </Field>
        <WButton
          secondary
          height={44}
          label={say('add')}
          disabled={saving || full || !chosen}
          onPress={() => {
            addPhone(chosen);
            setAdding('');
          }}
        />
      </View>
      <Hint text={say('roster_hint')} style={styles.hint} />
      <WButton
        full
        secondary
        label={say('keyfob_only_setup')}
        disabled={saving || status.capabilities?.keyFob !== true}
        onPress={keyFobOnly}
      />
      <View style={styles.notes}>
        <Note text={say('keyfob_only_setup_hint')} />
        <Note text={v.radioNote} />
      </View>
      {draft.advanced && line('arrival_detection', v.armed)}
      {line('last_lock_result', lastLockText(status.lastAction))}
      {line('mode', v.mode)}
      <View style={styles.refresh}>
        <WButton
          full
          secondary
          label={say('refresh')}
          disabled={saving || refreshing}
          onPress={refreshProximity}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: 24 },
  connection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  address: { marginStart: 'auto', fontFamily: 'monospace' },
  roster: { marginTop: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  rowText: { flex: 1, gap: 4, paddingVertical: 4 },
  name: { fontSize: 11, fontWeight: '500' },
  tiny: { fontSize: 9, lineHeight: 13.5 },
  small: { fontSize: 10 },
  remove: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 14,
  },
  grow: { flex: 1 },
  hint: { marginTop: 9, marginBottom: 14 },
  notes: { gap: 16, marginVertical: 16 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  text: { fontSize: 11 },
  lineValue: { flexShrink: 1, fontWeight: '500', textAlign: END },
  refresh: { marginTop: 17 },
});
