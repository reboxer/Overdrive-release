// Browser: joins one of the car's saved Wi-Fi networks from the Dashboard.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  getSavedWifi,
  joinWifi,
  type SavedWifi,
} from '@api/endpoints/browserDashboard.web';
import { readAgain } from '@api/queries';
import { within } from '@api/within';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { confirm } from '@components/dialog/dialog';
import SelectField from '@components/forms/SelectField';
import { WIFI } from './wifi';

const LIMIT_MS = 90000;
const say = (key: string) => tr(`dashboard.wifi_${key}`);
const joinable = (n: SavedWifi) => !n.ambiguous && n.inRange === true;

const nameOf = (n: SavedWifi) =>
  [
    `${n.ssid.replace(/^"|"$/g, '')} (${say(
      n.openOrLegacy ? 'open_legacy' : 'secured',
    )}, #${n.id})`,
    n.ambiguous && say('ambiguous'),
    n.inRange !== true && say('not_in_range'),
  ]
    .filter(Boolean)
    .join(' — ');

export default function WifiPicker({ busy }: { busy: boolean }) {
  const t = usePageColors();
  const [networks, setNetworks] = useState<SavedWifi[] | null>(null);
  const [chosen, setChosen] = useState<number>();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const waits = busy || asking;

  /** What it answered; null when it failed, which is then said. */
  async function ask<
    T extends { success: boolean; code?: string; message?: string },
  >(job: (signal: AbortSignal) => Promise<T>, failed: string) {
    setAsking(true);
    const r = await within(LIMIT_MS, job).catch(() => null);
    setAsking(false);
    readAgain(WIFI);
    if (r?.success) return r;
    setNote((r?.code?.startsWith('step_up_') && r.message) || say(failed));
    return null;
  }
  const load = async () => {
    setOpen(true);
    setNetworks(null);
    setChosen(undefined);
    setNote(say('loading'));
    const r = await ask(getSavedWifi, 'list_failed');
    if (!r) return;
    setNetworks(r.networks ?? []);
    setNote(say(r.networks?.length ? 'choose' : 'empty'));
  };
  const network = networks?.[chosen ?? -1];
  const join = async () => {
    if (!network || !joinable(network)) return;
    const sure = await confirm({
      title: say('connect'),
      message: say('connect_confirm'),
      confirmLabel: say('connect'),
      cancelLabel: tr('common.cancel'),
    });
    if (!sure) return;
    setNote(say('connecting'));
    if (await ask(signal => joinWifi(network, signal), 'connect_failed'))
      setNote(say('requested'));
  };
  return (
    <View style={styles.box}>
      <WButton
        quiet
        full
        label={say('saved')}
        disabled={waits}
        onPress={load}
      />
      {open && (
        <>
          <SelectField
            stretch
            small
            label={say('networks')}
            placeholder={say('networks')}
            disabled={waits || !networks?.length}
            value={chosen ?? -1}
            options={(networks ?? []).map((n, i) => ({
              value: i,
              label: nameOf(n),
              disabled: !joinable(n),
            }))}
            onChange={setChosen}
          />
          <WButton
            full
            label={say('connect')}
            disabled={waits || !network}
            onPress={join}
          />
          <WButton
            secondary
            full
            label={say('cancel')}
            disabled={asking}
            onPress={() => setOpen(false)}
          />
          <Text
            aria-live="polite"
            style={[styles.note, { color: t.onSurfaceVariant }]}
          >
            {note}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6, marginTop: 8 },
  note: { fontSize: 12, lineHeight: 16.8 },
});
