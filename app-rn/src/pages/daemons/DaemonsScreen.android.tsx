// Car: Settings → Background services (DaemonsFragment): the running count, the Wi-Fi switch and a card per
// daemon with its status, subprocesses, setup and start/stop switch, all from the app's own DaemonsViewModel.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useOnResume } from '@hooks/useOnResume';
import { change } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { words } from '@i18n/appText';
import { useSpot } from '@hooks/spots';
import {
  daemonsNative,
  type DaemonCard,
  type DaemonTone,
} from '@platform/daemonsNative';
import { useTheme, type Theme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import { showDialog } from '@components/dialog/dialog';
import Card from '@components/cards/Card';
import { M3Switch } from '@components/forms/M3SwitchRow';
import CardSwitchRow from '@components/rows/CardSwitchRow';
import { paneStyles } from '@components/layout/paneStyles';
import CloudflaredDialog from './CloudflaredDialog';
import { sendLog } from './sendLog';
import TailscaleDialog from './TailscaleDialog';
import WireGuardDialog from './WireGuardDialog';
import ZrokDialog from './ZrokDialog';

/** The setup dialog of each tunnel. */
const SETUP: Record<string, React.ComponentType<{ onClose: () => void }>> = {
  CLOUDFLARED_TUNNEL: CloudflaredDialog,
  ZROK_TUNNEL: ZrokDialog,
  TAILSCALE_TUNNEL: TailscaleDialog,
  WIREGUARD_TUNNEL: WireGuardDialog,
};

/** DaemonAdapter.getDaemonIcon. */
const ICONS: Record<string, IconName> = {
  CAMERA_DAEMON: 'camera_select',
  SENTRY_DAEMON: 'sentry',
  ACC_SENTRY_DAEMON: 'directions_car',
  SINGBOX_PROXY: 'vpn_lock',
  CLOUDFLARED_TUNNEL: 'cloud',
  ZROK_TUNNEL: 'link',
  TAILSCALE_TUNNEL: 'mqtt',
  WIREGUARD_TUNNEL: 'vpn_lock',
  TELEGRAM_DAEMON: 'telegram',
};

const nameOf = (id: string) => tr(`daemons.name_${id}`);

/** The classic tunnel-conflict question (warning icon; run both, switch, or cancel). */
async function toggleDaemon(id: string, enabled: boolean) {
  const q = await daemonsNative.toggle(id, enabled);
  if (!q) return;
  const choice = await showDialog({
    icon: 'warning',
    title: tr('daemons.tunnel_conflict_title'),
    message: tr('daemons.tunnel_conflict_message', {
      running: nameOf(q.running),
      next: nameOf(id),
    }),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'switch', label: tr('daemons.tunnel_conflict_switch') },
      {
        id: 'both',
        label: tr('daemons.tunnel_conflict_run_both'),
        primary: true,
      },
    ],
  });
  daemonsNative.answerToggle(
    q.token,
    choice === 'both' || choice === 'switch' ? choice : null,
  );
}

/** status_running / status_stopped / status_error / status_starting. */
function toneColor(t: Theme, tone: DaemonTone): string {
  if (tone === 'running') return t.statusSuccess;
  if (tone === 'error') return t.error;
  if (tone === 'pending') return t.statusWarning;
  return t.outline;
}

const WIFI = ['daemonWifi'];
function WifiCard() {
  // Taken for on when it can't be read.
  const { data: on, reading } = useRead(WIFI, () =>
    daemonsNative.wifi().catch(() => true),
  );
  const [busy, setBusy] = useState(false);
  const value = on ?? true;
  const turn = async () => {
    if (reading || busy) return;
    setBusy(true);
    await change<boolean>(
      WIFI,
      () => !value,
      async () => (await daemonsNative.setWifi(!value)) === !value,
    );
    setBusy(false);
  };
  return (
    <Card style={styles.card}>
      <CardSwitchRow
        icon="signal_disconnected"
        title={tr('daemons.daemons_wifi_auto_enable_title')}
        desc={tr('daemons.wifi_auto_enable_subtitle')}
        value={value}
        onChange={turn}
      />
    </Card>
  );
}

function DaemonRow({
  d,
  expanded,
  onExpand,
  onConfigure,
}: {
  d: DaemonCard;
  expanded: boolean;
  onExpand: () => void;
  onConfigure: () => void;
}) {
  const t = useTheme();
  const hasSubs = d.subprocesses.length > 0;
  const tone = toneColor(t, d.tone);
  // Needs setup: the row opens it; with subprocesses it folds them out.
  const onRow =
    d.needsConfig && d.configurable
      ? onConfigure
      : hasSubs
      ? onExpand
      : undefined;
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={onRow}
        disabled={!onRow}
        android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
        style={styles.row}
      >
        <View style={[styles.dot, { backgroundColor: tone }]} />
        <View style={styles.icon}>
          <Icon name={ICONS[d.id] ?? 'services'} size={24} color={t.primary} />
        </View>
        <View style={styles.text}>
          <Text
            numberOfLines={1}
            style={[m3.titleMedium, { color: t.onSurface }]}
          >
            {nameOf(d.id)}
          </Text>
          <Text
            numberOfLines={2}
            style={[
              m3.bodyMedium,
              styles.sub,
              { color: d.tone === 'stopped' ? t.onSurfaceVariant : tone },
            ]}
          >
            {words(d.line)}
          </Text>
        </View>
        {hasSubs && (
          <View style={[styles.expand, expanded && styles.flipped]}>
            <Icon name="expand" size={24} color={t.onSurfaceVariant} />
          </View>
        )}
        {d.configurable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('daemons.cd_configure')}
            onPress={onConfigure}
            android_ripple={{
              color: 'rgba(255,255,255,0.12)',
              borderless: true,
            }}
            style={styles.gear}
          >
            <Icon name="settings" size={24} color={t.onSurfaceVariant} />
          </Pressable>
        )}
        {d.hasLog && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('daemons.cd_download_log')}
            onPress={() => sendLog(d.id)}
            android_ripple={{
              color: 'rgba(255,255,255,0.12)',
              borderless: true,
            }}
            style={styles.gear}
          >
            <Icon name="download_log" size={24} color={t.onSurfaceVariant} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={nameOf(d.id)}
          accessibilityState={{ checked: d.checked, disabled: !d.enabled }}
          disabled={!d.enabled}
          onPress={() => toggleDaemon(d.id, !d.checked)}
          style={!d.enabled && styles.dim}
        >
          <M3Switch value={d.checked} />
        </Pressable>
      </Pressable>
      {expanded && hasSubs && (
        <View style={styles.subs}>
          <Text
            style={[
              m3.labelMedium,
              styles.subsLabel,
              { color: t.onSurfaceVariant },
            ]}
          >
            {tr('daemons.daemon_card_subprocesses')}
          </Text>
          {d.subprocesses.map(s => (
            <View key={s.pid} style={styles.subItem}>
              <Text style={[styles.subName, { color: t.onSurface }]}>
                {tr('daemons.subprocess_pid', { name: s.name, pid: s.pid })}
              </Text>
              <Text style={[styles.subUptime, { color: t.onSurfaceVariant }]}>
                {tr('daemons.uptime', { uptime: s.uptime })}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

export default function DaemonsScreen(_props: { header?: React.ReactNode }) {
  const t = useTheme();
  const { data: list } = useRead(['daemonList'], daemonsNative.list, {
    every: 1000,
  });
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [setup, setSetup] = useState<string | null>(null);
  useOnResume(() => daemonsNative.refresh());
  const spot = useSpot('daemons.list');
  const Setup = setup && SETUP[setup];

  return (
    <ScrollView contentContainerStyle={paneStyles.page}>
      <Text style={[paneStyles.title, { color: t.onSurface }]}>
        {tr('daemons.hero_title')}
      </Text>
      <Text
        numberOfLines={1}
        style={[paneStyles.lede, { color: t.onSurfaceVariant }]}
      >
        {list?.daemons.length
          ? tr('daemons.count', {
              running: list.running,
              total: list.daemons.length,
            })
          : tr('daemons.count_pending')}
      </Text>
      {!!list?.daemons.some(d => d.hasLog) && (
        <Text
          style={[m3.bodySmall, styles.logHint, { color: t.onSurfaceVariant }]}
        >
          {tr('daemons.logs_section_hint')}
        </Text>
      )}
      <View ref={spot} collapsable={false} style={styles.list}>
        <WifiCard />
        {(list?.daemons ?? []).map(d => (
          <DaemonRow
            key={d.id}
            d={d}
            expanded={!!expanded[d.id]}
            onConfigure={() => setSetup(d.id)}
            onExpand={() => setExpanded(e => ({ ...e, [d.id]: !e[d.id] }))}
          />
        ))}
      </View>
      {Setup && <Setup onClose={() => setSetup(null)} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  logHint: { marginTop: 8, lineHeight: 20 },
  list: { marginTop: 12 },
  card: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  sub: { marginTop: 2 },
  dim: { opacity: 0.38 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  icon: { marginStart: 12 },
  text: { flex: 1, marginStart: 14, marginEnd: 8 },
  expand: { marginEnd: 12 },
  flipped: { transform: [{ rotate: '180deg' }] },
  gear: {
    width: 48,
    height: 48,
    marginEnd: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subs: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  subsLabel: { marginBottom: 8 },
  subItem: { paddingVertical: 6 },
  subName: { fontSize: 13 },
  subUptime: { fontSize: 11, marginTop: 2 },
});
