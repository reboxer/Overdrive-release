// Browser: the Daemons page (daemons.html): service status, the Wi-Fi radio, running tunnels and the
// Cloudflared token. Start, stop and setup stay in the car's own Background services screen.
import { useNavigation } from '@react-navigation/native';
import Note from '@components/feedback/Note';
import TextLink from '@components/buttons/TextLink';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import {
  daemonsApi,
  type CloudflaredReply,
  type DaemonInfo,
  type DaemonsReply,
  type TunnelInfo,
} from '@api/endpoints/daemons';
import { change, queries, readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { ConfirmHost, confirmDialog } from '@components/dialog/ConfirmDialog';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useCompact, usePagePad } from '@components/layout/layout';
import { usePageColors, type PageColors } from '@theme/colors';
import { trOr } from '@lib/storageFormat';
import { SwitchRow } from '@components/rows/controlRows';
import { openUrl } from '@platform/openUrl';

type DaemonState =
  | 'running'
  | 'user_stopped'
  | 'starting'
  | 'stopped'
  | 'unknown';

const TUNNEL_NAMES: Record<string, string> = {
  cloudflared: 'Cloudflared',
  zrok: 'Zrok',
  tailscale: 'Tailscale',
  wireguard: 'WireGuard',
};

const WG_STATES: Record<string, string> = {
  connected: 'daemons.tunnel_wg_connected',
  connecting: 'daemons.tunnel_wg_connecting',
  reloading: 'daemons.tunnel_wg_connecting',
  error: 'daemons.tunnel_wg_error',
};

function stateOf(d: DaemonInfo): DaemonState {
  if (d.running === true) return 'running';
  if (d.running === null || d.running === undefined) return 'unknown';
  if (d.userStopped) return 'user_stopped';
  return d.starting ? 'starting' : 'stopped';
}

function dotColor(t: PageColors, st: DaemonState): string {
  if (st === 'running') return t.online;
  if (st === 'unknown' || st === 'starting') return t.warning;
  return t.outline;
}

/** The line under a tunnel; '' when the address says it all. */
function tunnelNote(tun: TunnelInfo, urlsHidden: boolean): string {
  if (!tun.running) return tr('daemons.tunnel_reconnecting');
  if (tun.type === 'wireguard') {
    const key = tun.state ? WG_STATES[tun.state] : undefined;
    return key ? tr(key) : '';
  }
  if (tun.url) return '';
  return tr(
    urlsHidden ? 'daemons.tunnel_url_hidden' : 'daemons.tunnel_waiting_url',
  );
}

function Row({
  color,
  name,
  meta,
  link,
  sub,
  end,
  last,
}: {
  color: string;
  name: string;
  meta?: string;
  link?: string;
  sub?: string;
  end?: string;
  last: boolean;
}) {
  const t = usePageColors();
  return (
    <View
      style={[
        styles.row,
        !last && [styles.rowLine, { borderBottomColor: t.hairline }],
      ]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={styles.info}>
        <Text style={[styles.name, { color: t.onSurface }]}>{name}</Text>
        {!!meta && (
          <Text numberOfLines={1} style={[styles.mono, { color: t.outline }]}>
            {meta}
          </Text>
        )}
        {!!link && (
          <Text
            accessibilityRole="link"
            onPress={() => openUrl(link)}
            style={[styles.url, { color: t.primary }]}
          >
            {link}
          </Text>
        )}
        {!!sub && (
          <Text style={[styles.small, { color: t.outline }]}>{sub}</Text>
        )}
      </View>
      {!!end && (
        <Text style={[styles.small, { color: t.onSurfaceVariant }]}>{end}</Text>
      )}
    </View>
  );
}

function ServicesCard({
  data,
  failed,
  onRefresh,
}: {
  data: DaemonsReply | null;
  failed: boolean;
  onRefresh: () => void;
}) {
  const t = usePageColors();
  const known = typeof data?.running === 'number';
  const list = data?.daemons ?? [];
  return (
    <WCard
      title={tr('daemons.nav')}
      titleBadge={
        <StatusBadge
          state={known && (data?.running ?? 0) > 0 ? 'active' : 'inactive'}
          text={
            data == null
              ? '—'
              : known
              ? tr('daemons.summary_running', {
                  running: data.running,
                  total: data.total,
                })
              : tr('daemons.summary_unknown')
          }
        />
      }
    >
      <Note text={tr('daemons.subtitle')} />
      {!!data?.parkedShutdown && <Note text={tr('daemons.parked_shutdown')} />}
      {data != null &&
        (['core', 'optional'] as const).map(g => {
          const rows = list.filter(d => d.group === g);
          return (
            <View key={g}>
              <Text style={[styles.group, { color: t.outline }]}>
                {tr(`daemons.group_${g}`)}
              </Text>
              {rows.map((d, i) => {
                const st = stateOf(d);
                return (
                  <Row
                    key={d.id}
                    color={dotColor(t, st)}
                    name={trOr(`daemons.name_${d.id}`, null, d.name)}
                    meta={d.process}
                    end={tr(`daemons.state_${st}`)}
                    last={i === rows.length - 1}
                  />
                );
              })}
            </View>
          );
        })}
      {failed && <Note text={tr('daemons.load_failed')} />}
      <View style={styles.btnRow}>
        <WButton secondary label={tr('daemons.refresh')} onPress={onRefresh} />
      </View>
    </WCard>
  );
}

const WIFI = ['daemons', 'wifi'];
async function readWifi(): Promise<boolean> {
  const { ok, data } = await daemonsApi.wifi();
  if (!ok || !data?.success || typeof data.autoEnable !== 'boolean')
    throw new Error('unavailable');
  return data.autoEnable;
}

function WifiCard() {
  const { data: on, failed, reading } = useRead(WIFI, readWifi);
  const [busy, setBusy] = useState(false);
  const turn = async (enabled: boolean) => {
    if (
      !enabled &&
      !(await confirmDialog({
        title: tr('daemons.wifi_auto_enable_title'),
        body: tr('daemons.wifi_auto_enable_off_confirm'),
        confirmLabel: tr('common.confirm'),
        cancelLabel: tr('common.cancel'),
      }))
    )
      return;
    setBusy(true);
    const ok = await change<boolean>(
      WIFI,
      () => enabled,
      async () => (await daemonsApi.setWifi(enabled)).data?.success === true,
    );
    setBusy(false);
    if (!ok) showToast(tr('daemons.wifi_auto_enable_failed'), 'error');
  };

  return (
    <WCard title={tr('daemons.wifi_auto_enable_title')}>
      <SwitchRow
        name={tr('daemons.wifi_auto_enable_title')}
        desc={tr('daemons.wifi_auto_enable_desc')}
        last
        value={!!on}
        disabled={on === null || failed || reading || busy}
        onChange={turn}
      />
    </WCard>
  );
}

function MuseNote({ text }: { text: string }) {
  const navigation = useNavigation();
  return (
    <TextLink
      text={`${text} {link}`}
      link={tr('muse.set_up')}
      onPress={() => navigation.navigate(...(['muse'] as never))}
    />
  );
}

function TunnelCard({ data }: { data: DaemonsReply | null }) {
  const t = usePageColors();
  const tunnels = data?.tunnels ?? [];
  return (
    <WCard title={tr('daemons.tunnel_title')}>
      {data == null ? (
        <Note text="—" />
      ) : tunnels.length === 0 ? (
        <Note
          text={tr(
            typeof data.running === 'number'
              ? 'daemons.tunnel_none'
              : 'daemons.summary_unknown',
          )}
        />
      ) : (
        tunnels.map((tun, i) => (
          <Row
            key={tun.type + i}
            color={tun.running ? t.online : t.warning}
            name={TUNNEL_NAMES[tun.type] ?? tun.type}
            link={tun.url}
            sub={tunnelNote(tun, !!data.urlsHidden)}
            last={i === tunnels.length - 1}
          />
        ))
      )}
      <Note text={tr('daemons.service_setup_note')} />
      <MuseNote text={tr('muse.daemons_tunnel_note')} />
    </WCard>
  );
}

const CLOUDFLARED = ['daemons', 'cloudflared'];
async function readCloudflared(): Promise<CloudflaredReply> {
  const { data } = await daemonsApi.cloudflared();
  if (!data?.success) throw new Error('unavailable');
  return data;
}

function CloudflaredCard() {
  const t = usePageColors();
  const { data: cfg, failed } = useRead(CLOUDFLARED, readCloudflared);
  // null: as the car has it.
  const [chosen, setPaid] = useState<boolean | null>(null);
  const paid = chosen ?? !!cfg?.isPaid;
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error: boolean }>();
  // Bumped to clear the field after a save.
  const [fieldKey, setFieldKey] = useState(0);

  const load = () => {
    setPaid(null);
    readAgain(CLOUDFLARED);
  };

  const save = async (clear: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await daemonsApi.saveCloudflared(
        clear ? false : paid,
        token,
        clear,
      );
      if (r.data?.success) {
        setToken('');
        setFieldKey(k => k + 1);
        setStatus({
          text: r.data.message || tr('daemons.cf_saved'),
          error: false,
        });
        queries.setQueryData(CLOUDFLARED, r.data);
        setPaid(null);
      } else {
        setStatus({
          text: r.data?.error || tr('daemons.cf_save_failed'),
          error: true,
        });
        load();
      }
    } catch {
      setStatus({ text: tr('daemons.cf_save_failed'), error: true });
      load();
    }
    setBusy(false);
  };

  const loaded = cfg != null;
  return (
    <WCard
      title={tr('daemons.cf_title')}
      titleBadge={
        <StatusBadge
          state={cfg?.hasToken ? 'active' : 'inactive'}
          text={
            !loaded
              ? '—'
              : tr(
                  cfg?.hasToken
                    ? 'daemons.cf_token_saved'
                    : 'daemons.cf_no_token',
                )
          }
        />
      }
    >
      <SwitchRow
        name={tr('daemons.cf_paid')}
        desc={tr('daemons.cf_paid_desc')}
        value={paid}
        disabled={!loaded}
        onChange={setPaid}
      />
      <Text style={[styles.label, { color: t.onSurface }]}>
        {tr('daemons.cf_token')}
      </Text>
      <View style={styles.field}>
        <TextInputField
          key={fieldKey}
          value=""
          secure
          stretch
          maxLength={4096}
          placeholder={tr('daemons.cf_token_placeholder')}
          onChangeText={setToken}
        />
      </View>
      <View style={styles.btnRow}>
        <WButton
          secondary
          label={tr('daemons.cf_save')}
          disabled={!loaded || busy}
          onPress={() => {
            save(false).catch(() => undefined);
          }}
        />
        <WButton
          secondary
          label={tr('daemons.cf_clear')}
          disabled={!loaded || busy || !cfg?.hasToken}
          onPress={() => {
            save(true).catch(() => undefined);
          }}
        />
      </View>
      {failed && !status && (
        <Note tone="bad" text={tr('daemons.cf_load_failed')} />
      )}
      {!!status && (
        <Note text={status.text} tone={status.error ? 'bad' : 'plain'} />
      )}
      <Note text={tr('daemons.cf_note')} />
      <MuseNote text={tr('muse.daemons_cf_note')} />
    </WCard>
  );
}

export default function DaemonsScreen() {
  const padH = usePagePad();
  const compact = useCompact();
  const {
    data,
    failed,
    again: refresh,
  } = useRead(
    ['daemons'],
    async () => {
      const r = await daemonsApi.status();
      if (!r.ok || !r.data) throw new Error(`HTTP ${r.status}`);
      return r.data;
    },
    { every: 5000 },
  );

  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            { paddingHorizontal: padH },
            compact ? styles.bodyCompact : styles.bodyWide,
          ]}
        >
          <ServicesCard data={data} failed={failed} onRefresh={refresh} />
          <WifiCard />
          <TunnelCard data={data} />
          <CloudflaredCard />
        </View>
      </ScrollView>
      <ConfirmHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  bodyCompact: { paddingTop: 12, gap: 16 },
  bodyWide: { paddingTop: 16, gap: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  rowLine: { borderBottomWidth: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  info: { flex: 1, minWidth: 0 },
  name: { fontWeight: '600', fontSize: 14 },
  mono: { fontSize: 12, fontFamily: 'monospace' },
  url: { fontSize: 13, fontFamily: 'monospace' },
  small: { fontSize: 12 },
  group: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 2,
  },
  label: { fontWeight: '600', marginTop: 8 },
  field: { marginTop: 6 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
});
