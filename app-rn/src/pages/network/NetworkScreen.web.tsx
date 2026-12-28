// Browser: the Network & Hotspot page (network.html, network.js) on its three tabs (Hotspot, Devices,
// Limits). It only renders /api/hotspot and posts intent: the status every 5 s, the uptime every second.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import PageTabs from '@components/layout/PageTabs';
import { useLinkedTab } from '@hooks/savedTab';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useCompact } from '@components/layout/layout';
import { useWebTokens, type WebTokens } from '@theme/webTokens';
import { num } from '@i18n/number';
import { trOr } from '@lib/storageFormat';
import TabPane from '@components/layout/TabPane';
import { END } from '@theme/sides';
import { two } from '@lib/values';
import { SwitchRow } from '@components/rows/controlRows';
import {
  ActivityIcon,
  ClockIcon,
  GlobeIcon,
  MonitorIcon,
  SettingsIcon,
  WifiIcon,
} from '@components/icons/lucide';

type TabId = 'hotspot' | 'devices' | 'limits';
type SwitchKey = keyof Omit<HotspotSettings, 'dataCapMb' | 'warnAck'>;

const KEY = ['hotspot'];
const UI_TICK_MS = 1000;
const POLL_MS = 5000;
const TAB_IDS: TabId[] = ['hotspot', 'devices', 'limits'];
// app-tabs.js remembers the tab per page under this key.
const TAB_KEY = 'ot-active-tab-network.html';

const t_ = (key: string, fallback: string, vars?: Record<string, unknown>) =>
  trOr(`network.${key}`, vars ?? null, fallback);

const message = (e: unknown, fallback: string) =>
  (e instanceof Error && e.message) || fallback;

/** BYD.units.size: a number with a storage.unit_* unit. */
function size(value: number, unit: 'B' | 'KB' | 'MB' | 'GB', d: number) {
  const n = num(value, d);
  return trOr(`storage.unit_${unit.toLowerCase()}`, { n }, `${n} ${unit}`);
}

function fmtBytes(bytes: number): string {
  const b = Number(bytes) || 0;
  if (b < 1024) return size(b, 'B', 0);
  if (b < 1024 * 1024) return size(b / 1024, 'KB', 1);
  if (b < 1024 * 1024 * 1024) return size(b / (1024 * 1024), 'MB', 1);
  return size(b / (1024 * 1024 * 1024), 'GB', 2);
}

function fmtDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  if (total <= 0) return '--';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

function readTab(): TabId {
  try {
    const hash = window.location.hash.replace(/^#/, '');
    const saved = hash || window.localStorage.getItem(TAB_KEY) || '';
    if (saved === 'devices' || saved === 'limits') return saved;
  } catch {
    // Private mode: start on the first tab.
  }
  return 'hotspot';
}

async function copyText(value: string) {
  if (!value) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      // Older or insecure-context browsers.
      const ta = document.createElement('textarea');
      ta.value = value;
      document.body.appendChild(ta);
      try {
        ta.select();
        if (!document.execCommand('copy')) throw new Error('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }
    showToast(t_('copied', 'Copied'), 'success');
  } catch {
    showToast(t_('copy_failed', 'Could not copy'), 'error');
  }
}

/** .hs-readonly: a monospace value on the well that copies on click. */
function Readonly({
  value,
  label,
  t,
}: {
  value: string;
  label: string;
  t: WebTokens;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => copyText(value)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        styles.readonly,
        {
          backgroundColor: t.cssWell,
          borderColor: hovered ? t.primary : t.outlineVariant,
        },
      ]}
    >
      <Text style={[styles.mono, { color: t.onSurface }]}>{label}</Text>
    </Pressable>
  );
}

export default function NetworkScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  const t = useWebTokens();
  const compact = useCompact();
  const [tab, setTab] = useState<TabId>(readTab);
  useLinkedTab(TAB_IDS, setTab);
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

  const changeTab = (id: TabId) => {
    setTab(id);
    try {
      window.localStorage.setItem(TAB_KEY, id);
    } catch {
      // Not remembered in private mode.
    }
  };

  const failed = (e: unknown) =>
    showToast(message(e, trOr('common.error', null, 'Error')), 'error');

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

  const enable = () =>
    post(() => hotspotApi.enable(), t_('starting', 'Starting hotspot…'));

  const onToggle = (on: boolean) => {
    if (!on) {
      if (pendingEnable) return setPendingEnable(false);
      return post(
        () => hotspotApi.disable(),
        t_('stopping', 'Stopping hotspot…'),
      );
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
    save({ [key]: value }, trOr('common.saved', null, 'Saved'));
  };

  const saveLimit = () => {
    const raw = cap.trim();
    const mb = raw === '' ? 0 : Number(raw);
    if (
      (raw !== '' && !/^[0-9]+$/.test(raw)) ||
      !Number.isSafeInteger(mb) ||
      mb < 0
    ) {
      showToast(
        t_('limit_invalid', 'Enter a whole number of megabytes.'),
        'error',
      );
      return;
    }
    save({ dataCapMb: mb }, trOr('common.saved', null, 'Saved'));
  };

  const s = status;
  const on = running || pendingEnable;
  const badge = !s
    ? '--'
    : s.transitioning
    ? t_('state_starting', 'Starting…')
    : s.enabled
    ? t_('state_on', 'On')
    : t_('state_off', 'Off');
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
  const tunnelDesc = t_(
    'client_tunnel_desc_fmt',
    "Sends connected devices' traffic through the encrypted tunnel before it leaves the car's SIM. Point devices at port {tp} instead of {rp}. Slower, since it adds a hop. Turning this off stops that port listening immediately.",
  )
    .replace('{tp}', String(s?.clientTunnelPort || 8122))
    .replace('{rp}', String(s?.relayPort || 8121));
  // The cellular-bound relay port, not the outbound tunnel proxy: only the relay reaches the internet.
  const proxyClientsDesc = s?.gateway
    ? t_(
        'proxy_clients_desc_fmt',
        'This vehicle can\'t route connected devices to the internet on its own, so set a proxy on each device instead: in its Wi-Fi settings choose Manual proxy, host {gw}, port {port}. Browsers then work over the car\'s mobile data. The device will still show "no internet" and keep its own data icon, because that check ignores proxies.',
      )
        .replace('{gw}', s.gateway)
        .replace('{port}', String(s.relayPort || 8121))
    : t_(
        'proxy_clients_desc_static',
        'Connecting to the hotspot is not enough — this vehicle can\'t route devices to the internet on its own, so each device must be pointed at the car\'s proxy. On the device, after joining this hotspot: 1) open its Wi-Fi settings and edit this network, 2) set Proxy to Manual, 3) enter the hostname and port shown here, 4) save, then browse. The device keeps showing "no internet" and its own mobile-data icon even when this is working — that check ignores proxies.',
      );
  const used = fmtBytes((s?.dataUsedBytes || 0) + (s?.sessionBytes || 0));
  const usage = !s
    ? '--'
    : (s.dataCapMb ?? 0) > 0
    ? `${used} / ${size(s.dataCapMb ?? 0, 'MB', 0)}`
    : `${used} — ${t_('no_limit', 'no limit')}`;
  const clients = Array.isArray(s?.clients) ? s?.clients ?? [] : [];
  const clientCount = s?.clientCount || 0;

  const stat = (label: string, value: string) => (
    <View
      style={[
        styles.stat,
        compact ? styles.statHalf : styles.statThird,
        { backgroundColor: t.cssWell },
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
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      <PageTabs
        tabs={[
          { id: 'hotspot', label: t_('tab_hotspot', 'Hotspot') },
          { id: 'devices', label: t_('tab_devices', 'Devices') },
          { id: 'limits', label: t_('tab_limits', 'Limits') },
        ]}
        active={tab}
        onChange={changeTab}
      />
      <TabPane
        id={tab}
        style={{
          paddingHorizontal: sizes.pagePadH,
          paddingTop: compact ? 12 : 16,
          gap: compact ? 16 : 20,
        }}
      >
        {tab === 'hotspot' && (
          <WCard
            icon={WifiIcon}
            title={t_('hotspot', 'WiFi Hotspot')}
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
                  {t_('warn_title', 'The car will leave WiFi')}
                </Text>
                <Text style={[styles.warnBody, { color: t.onSurface }]}>
                  {t_(
                    'warn_body',
                    "This head unit has one WiFi radio, so it cannot host a hotspot and stay on a WiFi network at the same time. While the hotspot is on, the car disconnects from WiFi and uses the built-in SIM's mobile data for itself and for every connected device. WiFi comes back when you turn the hotspot off.",
                  )}
                </Text>
                <View style={styles.actions}>
                  <WButton
                    secondary
                    label={trOr('common.cancel', null, 'Cancel')}
                    onPress={() => setPendingEnable(false)}
                  />
                  <WButton
                    label={t_('warn_continue', 'Turn on hotspot')}
                    onPress={acceptWarn}
                  />
                </View>
              </View>
            )}
            <SwitchRow
              name={t_('enable_label', 'Share mobile data over WiFi')}
              desc={[
                s?.lastError && !s.enabled
                  ? s.lastError
                  : t_(
                      'enable_desc',
                      "Turns the head unit into a WiFi access point that shares the built-in SIM's internet.",
                    ),
              ]}
              value={on}
              onChange={onToggle}
            />
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}>
                {t_('ssid', 'Network name')}
              </Text>
              <Readonly value={ssid} label={ssid || '—'} t={t} />
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}>
                {t_('password', 'Password')}
              </Text>
              <View style={styles.readonlyRow}>
                <Readonly value={password} label={shownPassword} t={t} />
                <WButton
                  secondary
                  label={revealed ? t_('hide', 'Hide') : t_('reveal', 'Show')}
                  onPress={() => setRevealed(r => !r)}
                />
              </View>
            </View>
            <Text style={[styles.note, { color: t.outline }]}>
              {t_(
                'credentials_note',
                "The vehicle sets the hotspot name and password, so they can't be changed here. Tap either one to copy it.",
              )}
            </Text>
          </WCard>
        )}

        {tab === 'devices' && (
          <>
            <WCard icon={ActivityIcon} title={t_('session', 'This session')}>
              <View style={styles.stats}>
                {stat(t_('uptime', 'Uptime'), s ? fmtDuration(uptime) : '--')}
                {stat(
                  t_('rx', 'Received'),
                  s ? fmtBytes(s.rxBytes || 0) : '--',
                )}
                {stat(t_('tx', 'Sent'), s ? fmtBytes(s.txBytes || 0) : '--')}
              </View>
            </WCard>
            <WCard
              icon={MonitorIcon}
              title={t_('clients', 'Connected devices')}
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
                    ? t_('clients_count', '{n} device(s) connected').replace(
                        '{n}',
                        String(clientCount),
                      )
                    : t_('clients_empty', 'No devices connected.')}
                </Text>
              )}
            </WCard>
          </>
        )}

        {tab === 'limits' && (
          <>
            <WCard icon={ClockIcon} title={t_('limit', 'Data limit')}>
              <View style={styles.field}>
                <Text
                  style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}
                >
                  {t_('limit_label', 'Data limit (MB)')}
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
                {t_(
                  'limit_desc',
                  'When the hotspot has passed this much data it turns itself off and you get a notification. Leave empty for no limit. This is a total limit, not a speed limit.',
                )}
              </Text>
              <View style={[styles.usage, { backgroundColor: t.cssWell }]}>
                <Text style={{ color: t.onSurfaceVariant }}>
                  {t_('usage', 'Used')}
                </Text>
                <Text style={[styles.usageValue, { color: t.onSurface }]}>
                  {usage}
                </Text>
              </View>
              <View style={styles.actions}>
                <WButton
                  secondary
                  label={t_('reset_usage', 'Reset counter')}
                  onPress={() =>
                    post(
                      () => hotspotApi.resetUsage(),
                      t_('usage_reset', 'Usage counter reset'),
                    )
                  }
                />
                <WButton
                  label={trOr('common.save', null, 'Save')}
                  onPress={saveLimit}
                />
              </View>
            </WCard>
            <WCard icon={SettingsIcon} title={t_('behaviour', 'Behaviour')}>
              {switchRow(
                'keepAlive',
                t_('keepalive', 'Keep the hotspot up'),
                t_(
                  'keepalive_desc',
                  'If the access point drops on its own, start it again.',
                ),
              )}
              {switchRow(
                'autoStartBoot',
                t_('autostart', 'Start when the car powers on'),
                t_(
                  'autostart_desc',
                  'Turn the hotspot on once at each power-up.',
                ),
                true,
              )}
            </WCard>
            <WCard icon={GlobeIcon} title={t_('proxy', 'Proxy')}>
              {switchRow(
                'proxySystemWide',
                t_(
                  'proxy_system',
                  "Route this car's traffic through the proxy",
                ),
                t_(
                  'proxy_system_desc',
                  'Sets the system-wide HTTP proxy so apps on the head unit use the encrypted tunnel. Needs the proxy service running.',
                ),
              )}
              {switchRow(
                'proxyForClients',
                t_('proxy_clients', 'Give connected devices internet (proxy)'),
                proxyClientsDesc,
              )}
              {switchRow(
                'clientTunnel',
                t_(
                  'client_tunnel_title',
                  "Also encrypt connected devices' traffic",
                ),
                tunnelDesc,
                true,
              )}
            </WCard>
          </>
        )}
      </TabPane>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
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
