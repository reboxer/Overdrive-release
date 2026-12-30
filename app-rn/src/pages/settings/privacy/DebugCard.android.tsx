// Car: Settings → Privacy & data: Debug mode, how much it records, and saving a recorded session.
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { debugNative, type DebugState } from '@platform/debugNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Card from '@components/cards/Card';
import { showDialog } from '@components/dialog/dialog';
import { DialogButton } from '@components/dialog/dialogLook';
import M3SwitchRow from '@components/forms/M3SwitchRow';

const say = (name: string, args: Record<string, number> = {}) =>
  tr(`settings.debug_capture_${name}`, args);
const KEY = ['debugMode'];
const DETAILS = ['standard', 'detailed', 'exhaustive'];
const RUNNING = ['LOCAL', 'CONNECTED'];
const BUSY = ['STARTING', 'SAVING', 'EXPORTING'];

async function choose(
  name: 'detail' | 'limit',
  labels: string[],
  now: DebugState,
) {
  const id = await showDialog({
    title: say(name),
    items: labels.map((label, i) => ({ id: String(i), label })),
    selectedItem: String(now[name]),
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  if (!id || id === 'cancel') return;
  debugNative.setOption(name, +id);
  queries.setQueryData(KEY, { ...now, [name]: +id });
}

/** 20261230-101500-ab12cd: day, time and the end of its name. */
const sessionName = (s: string) =>
  s.replace(
    /^(\d{4})(\d\d)(\d\d).(\d\d)(\d\d)(\d\d).*(.{6})$/,
    '$1-$2-$3   $4:$5:$6   ·   $7',
  );

async function save(sessions: string[]) {
  const session = await showDialog({
    title: say('pick'),
    items: sessions.map(id => ({ id, label: sessionName(id) })),
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  if (!session || session === 'cancel') return;
  const what = await showDialog({
    message: say('privacy'),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'full', label: say('full') },
      { id: 'reduced', label: say('reduced'), primary: true },
    ],
  });
  if (what !== 'full' && what !== 'reduced') return;
  if (!(await debugNative.export(session, what === 'full')))
    showToast(say('missing_picker'), 'error');
}

export default function DebugCard() {
  const t = useTheme();
  const { data: s } = useRead(KEY, debugNative.state, { every: false });
  useEffect(() => {
    const sub = debugNative.onState(now => queries.setQueryData(KEY, now));
    return () => sub.remove();
  }, []);
  if (!s) return null;
  const active = RUNNING.includes(s.state);
  const idle = !active && !BUSY.includes(s.state);
  const limits = s.limits.map(n => say('mib', { n }));
  const details = DETAILS.map(d => say(d));
  return (
    <Card style={styles.card}>
      <View style={styles.pad}>
        <M3SwitchRow
          label={say('title')}
          value={active || s.state === 'STARTING'}
          disabled={!idle && !active}
          onChange={debugNative.setOn}
        />
        <Text
          accessibilityLiveRegion="polite"
          style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}
        >
          {say(s.state.toLowerCase())}
        </Text>
        <View style={styles.row}>
          <DialogButton
            label={details[s.detail]}
            disabled={!idle}
            onPress={() => choose('detail', details, s)}
          />
          <DialogButton
            label={limits[s.limit]}
            disabled={!idle}
            onPress={() => choose('limit', limits, s)}
          />
          <DialogButton
            label={say('export')}
            disabled={!idle || !s.sessions.length}
            onPress={() => save(s.sessions)}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 20 },
  pad: { padding: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
