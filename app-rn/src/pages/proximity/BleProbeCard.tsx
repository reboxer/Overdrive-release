// Shared: Advanced mode: looks for a phone that only advertises over Bluetooth LE. It never locks or unlocks.
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnFocus } from '@hooks/useOnFocus';
import {
  probeBle,
  ProximityError,
  type BleProbeStatus,
} from '@api/endpoints/remoteAccess';
import Checkbox from '@components/forms/Checkbox';
import TextInputField from '@components/forms/TextInputField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { Card, Field, Note } from './parts';
import { say } from './proximityDraft';
import { useProximity, type ProximityState } from './proximityStore';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** The car allows a scan every ten seconds. */
const AGAIN = 11000;

const RESULT: Record<BleProbeStatus, string> = {
  observed: 'ble_probe_observed',
  no_signal: 'ble_probe_no_signal',
  invalid_uuid: 'ble_probe_invalid_uuid',
  monitoring_on: 'ble_probe_phone_collector_blocked',
  busy: 'ble_probe_busy',
  unavailable: 'ble_probe_unavailable',
  failed: 'ble_probe_failed',
};

/** Not while the car listens for phones itself. */
const allowed = ({ status, saving }: ProximityState) => {
  const c = status?.config;
  if (!c || saving) return false;
  return (
    !c.enabled ||
    (c.keyFobEnabled === true && !!c.phones?.every(p => p.enabled === false))
  );
};

export default function BleProbeCard() {
  const t = useWebTokens();
  const free = useProximity(allowed);
  const [uuid, setUuid] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [running, setRunning] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(say('ble_probe_idle'));
  /** The current run; an answer for an older one is dropped. */
  const run = useRef<{ timer?: ReturnType<typeof setTimeout> } | null>(null);

  const stop = () => {
    if (!run.current) return;
    clearTimeout(run.current.timer);
    run.current = null;
    setRunning(false);
    setResult(say('ble_probe_stopped'));
  };
  // Leaving the page, the card going, and monitoring turned on: each ends the run.
  useOnFocus(() => stop, [free]);

  const scan = async (id: string, again: boolean) => {
    const mine = run.current;
    if (!mine) return;
    setScanning(true);
    setResult(say('ble_probe_running'));
    let text: string;
    let useful = false;
    try {
      const { status = 'failed', rssi, sampleCount } = await probeBle(id);
      text = say(RESULT[status] ?? RESULT.failed, { rssi, count: sampleCount });
      useful = status === 'observed' || status === 'no_signal';
    } catch (e) {
      text = say(
        e instanceof ProximityError && e.status === 403
          ? 'ble_probe_local_only'
          : 'ble_probe_failed',
      );
    }
    setScanning(false);
    if (run.current !== mine) return;
    setResult(text);
    if (again && useful) mine.timer = setTimeout(() => scan(id, true), AGAIN);
    else {
      run.current = null;
      setRunning(false);
    }
  };

  const press = () => {
    if (running) return stop();
    const id = uuid.trim();
    if (!UUID.test(id)) return setResult(say(RESULT.invalid_uuid));
    if (!free) return setResult(say(RESULT.monitoring_on));
    run.current = {};
    setRunning(true);
    scan(id, repeat);
  };
  const locked = running || scanning;
  return (
    <Card title={say('ble_probe_title')}>
      <View style={styles.body}>
        <Note text={say('ble_probe_fob_only_hint')} />
        <View style={styles.row}>
          <Field label={say('ble_probe_uuid')} style={styles.grow}>
            <TextInputField
              stretch
              maxLength={36}
              value={uuid}
              onChangeText={setUuid}
              disabled={locked}
            />
          </Field>
          <WButton
            secondary
            label={say(
              running
                ? 'ble_probe_stop'
                : repeat
                ? 'ble_probe_monitor'
                : 'ble_probe_start',
            )}
            disabled={scanning && !running}
            onPress={press}
          />
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: repeat, disabled: locked }}
          disabled={locked}
          onPress={() => setRepeat(!repeat)}
          style={styles.check}
        >
          <Checkbox checked={repeat} />
          <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
            {say('ble_probe_repeat')}
          </Text>
        </Pressable>
        <View accessibilityLiveRegion="polite">
          <Note text={result} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, marginTop: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  grow: { flex: 1 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1, fontSize: 11 },
});
