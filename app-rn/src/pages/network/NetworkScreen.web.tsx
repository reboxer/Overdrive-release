// Browser: the Network & Hotspot page (network.html, network.js) on its three tabs (Hotspot, Devices,
// Limits). It only renders /api/hotspot and posts intent: the status every 5 s, the uptime every second.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { useStateFor } from '@hooks/useStateFor';
import { useNow } from '@hooks/useNow';
import {
  hotspotApi,
  type HotspotSettings,
  type HotspotStatus,
} from '@api/endpoints/hotspot';
import { readAgain, showNow } from '@api/queries';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { useSavedTab } from '@hooks/savedTab';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useCompact } from '@components/layout/layout';
import { usePageColors, type PageColors } from '@theme/colors';
import { num } from '@i18n/number';
import { clockAt } from '@lib/clip';
import { tr } from '@i18n/useT';
import { carSizeText } from '@i18n/bytes';
import { copyText } from '@platform/clipboard';
import { END } from '@theme/sides';
import { SwitchRow } from '@components/rows/controlRows';
import {
  ActivityIcon,
  ClockIcon,
  GlobeIcon,
  MonitorIcon,
  SettingsIcon,
  WifiIcon,
} from '@components/icons/lucide';
import TabbedPage from '@components/layout/TabbedPage';

type TabId = 'hotspot' | 'devices' | 'limits';
type SwitchKey = keyof Omit<HotspotSettings, 'dataCapMb' | 'warnAck'>;

const KEY = ['hotspot'];
const UI_TICK_MS = 1000;
const POLL_MS = 5000;
const TAB_IDS: TabId[] = ['hotspot', 'devices', 'limits'];

const t_ = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`network.${key}`, vars);

const message = (e: unknown, fallback: string) =>
  (e instanceof Error && e.message) || fallback;

const uptimeText = (seconds: number) =>
  seconds > 0 ? clockAt(seconds * 1000) : '--';

async function copy(value: string) {
  if (!value) return;
  const ok = await copyText(value);
  showToast(t_(ok ? 'copied' : 'copy_failed'), ok ? 'success' : 'error');
}

/** .hs-readonly: a monospace value on the well that copies on click. */
function Readonly({
  value,
  label,
  t,
}: {
  value: string;
  label: string;
  t: PageColors;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => copy(value)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        styles.readonly,
        {
          backgroundColor: t.well,
          borderColor: hovered ? t.primary : t.outlineVariant,
        },
      ]}
    >
      <Text style={[styles.mono, { color: t.onSurface }]}>{label}</Text>
    </Pressable>
  );
}

export default function NetworkScreen() {
  const t = usePageColors();
  const compact = useCompact();
  const [tab, , changeTab] = useSavedTab('network', TAB_IDS);
  const { data: status, at: statusAt } = useRead(KEY, hotspotApi.status, {
    every: POLL_MS,
  });
  const [revealed, setRevealed] = useState(false);
  // null: as the car has it. Once typed in, it belongs to the user.
  const [typed, setCap] = useState<string | null>(null);
  const cap = typed ?? (status?.dataCapMb ? String(status.dataCapMb) : '');
  // The single-radio warning is open; the switch shows on meanwhile. Closed once the hotspot starts.
  const running = !!(status?.enabled || status?.transitioning);
  const [pendingEnable, setPendingEnable] = useStateFor(running, () => false);
  // Drawn again for the times that count on between two answers.
  useNow(true, UI_TICK_MS);

  const failed = (e: unknown) =>
    showToast(message(e, tr('common.error')), 'error');

  const post = (work: () => Promise<object>, doneText: string) => {
    work()
      .then(() => showToast(doneText, 'success'))
      .catch(failed)
      // Give the radio a moment to change before reading it again.
      .finally(() => setTimeout(() => readAgain(KEY), 1500));
  };

  const save = (values: HotspotSettings, doneText: string | null) => {
    hotspotApi
      .settings(values)
      .then(() => doneText && showToast(doneText, 'success'))
      .catch(failed)
      .finally(() => readAgain(KEY));
  };

  const enable = () => post(() => hotspotApi.enable(), t_('starting'));

  const onToggle = (on: boolean) => {
    if (!on) {
      if (pendingEnable) return setPendingEnable(false);
      return post(() => hotspotApi.disable(), t_('stopping'));
    }
    // The warning is acknowledged once and remembered by the daemon.
    if (status?.warnAck) return enable();
    setPendingEnable(true);
  };

  const acceptWarn = () => {
    setPendingEnable(false);
    save({ warnAck: true }, null);
    enable();
  };

  const onSwitch = (key: SwitchKey) => (value: boolean) => {
    showNow<HotspotStatus>(KEY, s => ({ ...s, [key]: value }));
    save({ [key]: value }, tr('common.saved'));
  };

  const saveLimit = () => {
    const raw = cap.trim();
    const mb = raw === '' ? 0 : Number(raw);
    if (
      (raw !== '' && !/^[0-9]+$/.test(raw)) ||
      !Number.isSafeInteger(mb) ||
      mb < 0
    ) {
      showToast(t_('limit_invalid'), 'error');
      return;
    }
    save({ dataCapMb: mb }, tr('common.saved'));
  };

  const s = status;
  const on = running || pendingEnable;
  const badge = !s
    ? '--'
    : s.transitioning
    ? t_('state_starting')
    : s.enabled
    ? t_('state_on')
    : t_('state_off');
  const ssid = s?.activeSsid || s?.ssid || '';
  const password = s?.activePassword || '';
  const shownPassword = !password
    ? '—'
    : revealed
    ? password
    : '•'.repeat(Math.max(0, password.length - 2)) + password.slice(-2);
  const drift = s?.enabled
    ? Math.max(0, Math.floor((Date.now() - statusAt) / 1000))
    : 0;
  const uptime = s?.enabled ? (s.uptimeSeconds || 0) + drift : 0;
  const tunnelDesc = t_('client_tunnel_desc_fmt')
    .replace('{tp}', String(s?.clientTunnelPort || 8122))
    .replace('{rp}', String(s?.relayPort || 8121));
  // The cellular-bound relay port, not the outbound tunnel proxy: only the relay reaches the internet.
  const proxyClientsDesc = s?.gateway
    ? t_('proxy_clients_desc_fmt')
        .replace('{gw}', s.gateway)
        .replace('{port}', String(s.relayPort || 8121))
    : t_('proxy_clients_desc_static');
  const used = carSizeText((s?.dataUsedBytes || 0) + (s?.sessionBytes || 0));
  const usage = !s
    ? '--'
    : (s.dataCapMb ?? 0) > 0
    ? `${used} / ${tr('storage.unit_mb', { n: num(s.dataCapMb ?? 0) })}`
    : `${used} — ${t_('no_limit')}`;
  const clients = Array.isArray(s?.clients) ? s?.clients ?? [] : [];
  const clientCount = s?.clientCount || 0;

  const stat = (label: string, value: string) => (
    <View
      style={[
        styles.stat,
        compact ? styles.statHalf : styles.statThird,
        { backgroundColor: t.well },
      ]}
    >
      <Text
        style={[
          styles.statLabel,
          { color: t.outline, fontSize: sizes.fs.caption - 1 },
        ]}
      >
        {label.toUpperCase()}
      </Text>
      <Text style={[styles.statValue, { color: t.onSurface }]}>{value}</Text>
    </View>
  );

  const switchRow = (
    key: SwitchKey,
    name: string,
    desc: string,
    last = false,
  ) => (
    <SwitchRow
      name={name}
      desc={desc}
      last={last}
      value={!!s?.[key]}
      onChange={onSwitch(key)}
    />
  );

  return (
    <TabbedPage
      tabs={[
        { id: 'hotspot', label: t_('tab_hotspot') },
        { id: 'devices', label: t_('tab_devices') },
        { id: 'limits', label: t_('tab_limits') },
      ]}
      active={tab}
      onChange={changeTab}
    >
      {tab === 'hotspot' && (
        <WCard
          icon={WifiIcon}
          title={t_('hotspot')}
          headerEnd={
            <StatusBadge
              state={s?.enabled ? 'active' : 'inactive'}
              text={badge}
            />
          }
        >
          {pendingEnable && (
            <View
              style={[
                styles.warn,
                {
                  backgroundColor: t.warningSoft,
                  borderColor: t.warning,
                },
              ]}
            >
              <Text style={[styles.warnTitle, { color: t.onSurface }]}>
                {t_('warn_title')}
              </Text>
              <Text style={[styles.warnBody, { color: t.onSurface }]}>
                {t_('warn_body')}
              </Text>
              <View style={styles.actions}>
                <WButton
                  secondary
                  label={tr('common.cancel')}
                  onPress={() => setPendingEnable(false)}
                />
                <WButton label={t_('warn_continue')} onPress={acceptWarn} />
              </View>
            </View>
          )}
          <SwitchRow
            name={t_('enable_label')}
            desc={[
              s?.lastError && !s.enabled ? s.lastError : t_('enable_desc'),
            ]}
            value={on}
            onChange={onToggle}
          />
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}>
              {t_('ssid')}
            </Text>
            <Readonly value={ssid} label={ssid || '—'} t={t} />
          </View>
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}>
              {t_('password')}
            </Text>
            <View style={styles.readonlyRow}>
              <Readonly value={password} label={shownPassword} t={t} />
              <WButton
                bare
                label={revealed ? t_('hide') : t_('reveal')}
                onPress={() => setRevealed(r => !r)}
              />
            </View>
          </View>
          <Text style={[styles.note, { color: t.outline }]}>
            {t_('credentials_note')}
          </Text>
        </WCard>
      )}

      {tab === 'devices' && (
        <>
          <WCard icon={ActivityIcon} title={t_('session')}>
            <View style={styles.stats}>
              {stat(t_('uptime'), s ? uptimeText(uptime) : '--')}
              {stat(t_('rx'), s ? carSizeText(s.rxBytes || 0) : '--')}
              {stat(t_('tx'), s ? carSizeText(s.txBytes || 0) : '--')}
            </View>
          </WCard>
          <WCard
            icon={MonitorIcon}
            title={t_('clients')}
            headerEnd={
              <StatusBadge state="inactive" text={String(clientCount)} />
            }
          >
            {clients.length > 0 ? (
              clients.map((c, i) => (
                <View
                  key={`${c.mac}-${i}`}
                  style={[
                    styles.client,
                    i < clients.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: t.hairline,
                    },
                  ]}
                >
                  <View style={[styles.dot, { backgroundColor: t.online }]} />
                  <View style={styles.flex}>
                    <Text
                      numberOfLines={1}
                      style={[styles.clientName, { color: t.onSurface }]}
                    >
                      {c.name || c.mac || ''}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.clientMeta, { color: t.outline }]}
                    >
                      {c.ip ? `${c.ip} · ${c.mac || ''}` : c.mac || ''}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={[styles.empty, { color: t.onSurfaceVariant }]}>
                {clientCount > 0
                  ? t_('clients_count').replace('{n}', String(clientCount))
                  : t_('clients_empty')}
              </Text>
            )}
          </WCard>
        </>
      )}

      {tab === 'limits' && (
        <>
          <WCard icon={ClockIcon} title={t_('limit')}>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}>
                {t_('limit_label')}
              </Text>
              <TextInputField
                value={cap}
                placeholder="0"
                keyboardType="numeric"
                stretch
                onChangeText={setCap}
              />
            </View>
            <Text style={[styles.note, { color: t.outline }]}>
              {t_('limit_desc')}
            </Text>
            <View style={[styles.usage, { backgroundColor: t.well }]}>
              <Text style={{ color: t.onSurfaceVariant }}>{t_('usage')}</Text>
              <Text style={[styles.usageValue, { color: t.onSurface }]}>
                {usage}
              </Text>
            </View>
            <View style={styles.actions}>
              <WButton
                secondary
                label={t_('reset_usage')}
                onPress={() =>
                  post(() => hotspotApi.resetUsage(), t_('usage_reset'))
                }
              />
              <WButton label={tr('common.save')} onPress={saveLimit} />
            </View>
          </WCard>
          <WCard icon={SettingsIcon} title={t_('behaviour')}>
            {switchRow('keepAlive', t_('keepalive'), t_('keepalive_desc'))}
            {switchRow(
              'autoStartBoot',
              t_('autostart'),
              t_('autostart_desc'),
              true,
            )}
          </WCard>
          <WCard icon={GlobeIcon} title={t_('proxy')}>
            {switchRow(
              'proxySystemWide',
              t_('proxy_system'),
              t_('proxy_system_desc'),
            )}
            {switchRow(
              'proxyForClients',
              t_('proxy_clients'),
              proxyClientsDesc,
            )}
            {switchRow(
              'clientTunnel',
              t_('client_tunnel_title'),
              tunnelDesc,
              true,
            )}
          </WCard>
        </>
      )}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  warn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  warnTitle: { fontSize: 13, fontWeight: '700', lineHeight: 20 },
  warnBody: { fontSize: 13, lineHeight: 20, marginTop: 6 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
  },
  field: { marginTop: 14, gap: 4 },
  fieldLabel: { fontSize: 12 },
  readonlyRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  readonly: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 8,
    // @ts-expect-error web-only cursor
    cursor: 'copy',
  },
  mono: { fontFamily: 'monospace', fontSize: 14 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12 },
  statThird: { flexBasis: 0, flexGrow: 1, minWidth: 0 },
  statHalf: { flexBasis: '45%', flexGrow: 1, minWidth: 0 },
  statLabel: { letterSpacing: 0.5 },
  statValue: {
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'monospace',
    marginTop: 2,
  },
  client: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  clientName: { fontWeight: '600', fontSize: 14 },
  clientMeta: { fontSize: 12, fontFamily: 'monospace' },
  empty: { fontSize: 13, paddingVertical: 8 },
  usage: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
  },
  usageValue: { flexShrink: 1, marginStart: 16, textAlign: END },
});
