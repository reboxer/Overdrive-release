// Shared: MQTT: the connections, the form that adds or edits one, and the values they publish.
import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addMqtt,
  deleteMqtt,
  getMqttConnections,
  getMqttStatus,
  getMqttTelemetry,
  updateMqtt,
  type MqttConnection,
} from '@api/endpoints/mqtt';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { confirm } from '@components/dialog/dialog';
import LineIcon from '@components/icons/LineIcon';
import { useCarUnits } from '@hooks/useCarUnits';
import InfoNote from '@components/feedback/InfoNote';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import ValueTable from '@components/rows/ValueTable';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { askedToSignIn } from '@auth/signInGate';
import ConnectionCard from './ConnectionCard';
import ConnectionForm, {
  draftOf,
  settingsOf,
  type Draft,
} from './ConnectionForm';
import { useSavedTab } from '@hooks/savedTab';
import { telemetryRows } from './telemetryText';
import { ActivityIcon, WifiIcon } from '@components/icons/lucide';
const say = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`mqtt.${key}`, vars);
const TABS = ['connections', 'add', 'telemetry'] as const;
type TabId = (typeof TABS)[number];

const POLL_MS = 5000;
const KEYS = { all: ['mqtt'], list: ['mqtt', 'list'], live: ['mqtt', 'live'] };

interface Change {
  send: () => ReturnType<typeof addMqtt>;
  /** The list as it will be, shown while the car answers. */
  soon?: (list: MqttConnection[]) => MqttConnection[];
  done?: string;
  failed: string;
}

export default function MqttScreen({ header }: { header: React.ReactNode }) {
  const t = useWebTokens();
  const units = useCarUnits();
  const [tab, setTab, pressTab] = useSavedTab<TabId>('mqtt', TABS);
  const [draft, setDraft] = useState<Draft>(() => draftOf());
  const most = useRef(5);

  const client = useQueryClient();
  const { mutateAsync, isPending: busy } = useMutation({
    mutationFn: (c: Change) => c.send(),
    // An answer from before the change is dropped.
    onMutate: async ({ soon }) => {
      await client.cancelQueries({ queryKey: KEYS.all });
      if (soon)
        client.setQueryData<MqttConnection[]>(KEYS.list, l => l && soon(l));
    },
    onSuccess: (r, c) => {
      if (!r.success) showToast(r.error || c.failed, 'error');
      else if (c.done) showToast(c.done, 'success');
    },
    onError: e => {
      if (!askedToSignIn(e))
        showToast(say('network_error', { message: e.message }), 'error');
    },
    onSettled: () => client.invalidateQueries({ queryKey: KEYS.all }),
  });
  /** Runs one change and reads the list again. True when the car took it. */
  const change = (c: Change) =>
    mutateAsync(c).then(
      r => r.success,
      () => false,
    );

  const polled = {
    subscribed: useIsFocused(),
    refetchInterval: busy ? (false as const) : POLL_MS,
  };
  const { data: list, errorUpdateCount: failures } = useQuery({
    queryKey: KEYS.list,
    queryFn: getMqttStatus,
    ...polled,
  });
  const { data: telemetry = {} } = useQuery({
    queryKey: KEYS.live,
    queryFn: getMqttTelemetry,
    ...polled,
  });

  const openForm = async (c?: MqttConnection) => {
    if (!c) {
      const reply = await getMqttConnections().catch(() => null);
      most.current = reply?.maxConnections || most.current;
      if ((list?.length ?? 0) >= most.current)
        return showToast(say('max_reached', { n: most.current }), 'error');
    }
    setDraft(draftOf(c));
    setTab('add');
  };
  const closeForm = () => {
    setDraft(draftOf());
    setTab('connections');
  };

  const save = async () => {
    const settings = settingsOf(draft);
    if (typeof settings === 'string') return showToast(settings, 'error');
    const { id } = draft;
    const ok = await change({
      send: () => (id ? updateMqtt(id, settings) : addMqtt(settings)),
      done: say(id ? 'toast_updated' : 'toast_added'),
      failed: tr('errors.save_failed'),
    });
    if (ok) closeForm();
  };
  const remove = async (c: MqttConnection) => {
    const ok = await confirm({
      title: tr('common.delete'),
      message: say('confirm_delete', { name: c.name || say('unnamed') }),
      confirmLabel: tr('common.delete'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    const gone = await change({
      send: () => deleteMqtt(c.id),
      done: say('toast_deleted'),
      failed: tr('errors.delete_failed'),
    });
    if (gone && draft.id === c.id) setDraft(draftOf());
  };
  const toggle = (c: MqttConnection, enabled: boolean) =>
    change({
      send: () => updateMqtt(c.id, { enabled }),
      soon: l => l.map(x => (x.id === c.id ? { ...x, enabled } : x)),
      failed: say('toggle_failed'),
    });

  const rows = telemetryRows(telemetry, units);
  const muted = { color: t.onSurfaceVariant, fontSize: sizes.fs.body };
  return (
    <TabbedPage<TabId>
      header={header}
      tabs={TABS.map(id => ({ id, label: say(`tab_${id}`) }))}
      active={tab}
      onChange={pressTab}
    >
      {tab === 'connections' && (
        <>
          {!list && failures > 0 && (
            <InfoNote warning text={tr('errors.load_failed')} />
          )}
          {list?.map(c => (
            <ConnectionCard
              key={c.id}
              connection={c}
              busy={busy}
              onToggle={on => toggle(c, on)}
              onEdit={() => openForm(c)}
              onDelete={() => remove(c)}
            />
          ))}
          {list?.length === 0 && (
            <WCard>
              <View style={styles.empty}>
                <LineIcon
                  icon={WifiIcon}
                  size={40}
                  color={t.onSurfaceVariant}
                />
                <Text style={[styles.centre, muted]}>{say('empty_p')}</Text>
                <WButton
                  label={say('add_connection')}
                  onPress={() => openForm()}
                />
              </View>
            </WCard>
          )}
        </>
      )}
      {tab === 'add' && (
        <ConnectionForm
          draft={draft}
          busy={busy}
          onChange={c => setDraft(d => ({ ...d, ...c }))}
          onCancel={closeForm}
          onSave={save}
        />
      )}
      {tab === 'telemetry' && (
        <WCard icon={ActivityIcon} title={say('live_preview_title')}>
          {rows.length ? (
            <ValueTable rows={rows} />
          ) : (
            <Text style={[styles.centre, muted]}>--</Text>
          )}
        </WCard>
      )}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 16, paddingVertical: 24 },
  centre: { textAlign: 'center' },
});
