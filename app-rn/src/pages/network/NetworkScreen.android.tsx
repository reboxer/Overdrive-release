// Car: Network & Hotspot (NetworkFragment, fragment_network.xml): the hotspot switch and the vehicle's own
// name and password, this session's numbers, connected devices, the data limit, behaviour and proxy. Like
// the classic pane it only renders OverDriveNetwork's snapshot (every 5 s, the uptime every second) and
// forwards what the user does.
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRead } from '@hooks/useRead';
import { useNow } from '@hooks/useNow';
import { readAgain, showNow } from '@api/queries';
import { tr } from '@i18n/useT';
import { carSizeText } from '@i18n/bytes';
import { num } from '@i18n/number';
import {
  networkNative,
  type HotspotSnapshot,
  type HotspotSwitch,
} from '@platform/networkNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { confirm } from '@components/dialog/dialog';
import Card from '@components/cards/Card';
import CardSwitchRow from '@components/rows/CardSwitchRow';
import { two } from '@lib/values';
import Divider from '@components/rows/Divider';

const KEY = ['hotspot'];
const UI_TICK_MS = 1000;
const SNAPSHOT_TICK_MS = 5000;

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '--';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Mask everything but the last two characters, so a glance confirms the value. */
function masked(pw: string, revealed: boolean): string {
  if (!pw) return '—';
  if (revealed) return pw;
  return '•'.repeat(Math.max(0, pw.length - 2)) + pw.slice(-2);
}

function stateOf(s: HotspotSnapshot): string {
  if (s.error && !s.enabled) return s.error;
  if (s.transitioning) return tr('network.network_state_starting');
  return tr(s.enabled ? 'network.state_on' : 'network.network_state_off');
}

function usageOf({ usedBytes, dataCapMb }: HotspotSnapshot): string {
  const used = carSizeText(usedBytes);
  if (!dataCapMb) return tr('network.usage_no_limit', { used });
  const limit = tr('recording.size_mb', { n: num(dataCapMb) });
  return tr('network.usage', { used, limit });
}

/** Section overline: LabelSmall, all caps, primary. */
function Overline({ name }: { name: string }) {
  const t = useTheme();
  return (
    <Text style={[m3.labelSmall, styles.overline, { color: t.primary }]}>
      {tr(name).toUpperCase()}
    </Text>
  );
}

/** Widget.Material3.Button.TextButton. */
function TextButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={styles.textButton}
    >
      <Text style={[m3.labelLarge, { color: t.primary }]}>{label}</Text>
    </Pressable>
  );
}

/** TextInputLayout.OutlinedBox: the hint floats onto the outline once there is text or focus. */
function OutlinedField({
  hint,
  value,
  onChangeText,
}: {
  hint: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const floating = focused || value.length > 0;
  return (
    <View
      style={[
        styles.field,
        {
          borderColor: focused ? t.primary : t.outline,
          borderWidth: focused ? 2 : 1,
        },
      ]}
    >
      <Text
        style={[
          floating ? m3.bodySmall : m3.bodyLarge,
          floating ? styles.hintFloating : styles.hint,
          {
            color: focused ? t.primary : t.onSurfaceVariant,
            backgroundColor: floating ? t.surfaceContainer : 'transparent',
          },
        ]}
        pointerEvents="none"
      >
        {hint}
      </Text>
      <TextInput
        accessibilityLabel={hint}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        selectionColor={t.primary}
        style={[m3.bodyLarge, styles.input, { color: t.onSurface }]}
      />
    </View>
  );
}

export default function NetworkScreen(_props: { header?: React.ReactNode }) {
  const t = useTheme();
  const { data: snap, at: snapAt } = useRead(KEY, networkNative.snapshot, {
    every: SNAPSHOT_TICK_MS,
  });
  const [revealed, setRevealed] = useState(false);
  // null: as the car has it. Once typed in, it belongs to the user.
  const [typed, setCap] = useState<string | null>(null);
  const cap = typed ?? (snap?.dataCapMb ? String(snap.dataCapMb) : '');
  // While the warning is open or a change is on its way, show what the user asked for.
  const [pending, setPending] = useState<boolean>();
  // What the hotspot is about to do, until the next snapshot says it.
  const [soon, setSoon] = useState({ text: '', at: 0 });
  const stateText = soon.at > snapAt ? soon.text : undefined;
  const refresh = () => readAgain(KEY);
  // Drawn again for the times that count on between two snapshots.
  useNow(true, UI_TICK_MS);

  const setHotspot = (on: boolean) => {
    setPending(on);
    // Reflect the pending transition at once; the next snapshot replaces it.
    setSoon({
      text: tr(
        on ? 'network.network_state_starting' : 'network.state_stopping',
      ),
      at: Date.now(),
    });
    networkNative
      .setHotspot(on)
      .then(r => {
        if (!r.ok) {
          showToast(r.message, 'error');
          refresh();
        }
      })
      .catch(() => refresh())
      .finally(() => setPending(undefined));
  };

  const onHotspot = (on: boolean) => {
    if (!on) return setHotspot(false);
    if (snap?.warnAck) return setHotspot(true);
    setPending(true);
    // The classic single-radio warning, once: the acknowledgement is saved before enabling.
    confirm({
      title: tr('network.network_warn_title'),
      message: tr('network.network_warn_body'),
      confirmLabel: tr('network.network_warn_continue'),
      cancelLabel: tr('network.warn_cancel'),
    }).then(ok => {
      if (!ok) return setPending(undefined);
      networkNative.setSwitch('warnAck', true);
      setHotspot(true);
    });
  };

  const onSwitch = (key: HotspotSwitch) => (value: boolean) => {
    showNow<HotspotSnapshot>(KEY, s => ({ ...s, [key]: value }));
    networkNative.setSwitch(key, value);
  };

  const copy = (value: string, label: string) => {
    networkNative
      .copy(value, label)
      .then(ok => ok && showToast(tr('network.network_copied'), 'success'))
      .catch(() => undefined);
  };

  const saveLimit = () => {
    networkNative
      .saveLimit(cap)
      .then(ok =>
        ok
          ? showToast(tr('network.saved'), 'success')
          : showToast(tr('network.network_limit_invalid'), 'error'),
      )
      .catch(() => undefined);
  };

  const resetUsage = () => {
    networkNative.resetUsage();
    showToast(tr('network.network_usage_reset'), 'success');
  };

  const on = pending ?? !!(snap?.enabled || snap?.transitioning);
  // 1 Hz, UI only: extrapolate from the last snapshot instead of reading again.
  const drift = snapAt
    ? Math.max(0, Math.floor((Date.now() - snapAt) / 1000))
    : 0;
  const uptime = snap?.enabled ? snap.uptimeSeconds + drift : 0;
  const placeholder = tr('network.value_placeholder');
  const ssid = snap?.ssid ?? '';
  const password = snap?.password ?? '';
  const muted = { color: t.onSurfaceVariant };

  const stat = (value: string, label: string) => (
    <View style={styles.flex}>
      <Text style={[m3.titleMedium, { color: t.onSurface }]}>{value}</Text>
      <Text style={[m3.bodySmall, muted]}>{tr(label)}</Text>
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[m3.bodyMedium, styles.subtitle, muted]}>
        {tr('network.subtitle')}
      </Text>

      <Card style={styles.card}>
        <View style={styles.cardV}>
          <CardSwitchRow
            icon="hotspot"
            title={tr('network.hotspot_title')}
            desc={
              stateText ??
              (snap ? stateOf(snap) : tr('network.network_state_off'))
            }
            value={on}
            onChange={onHotspot}
          />
          <Divider inset />
          <View style={styles.pad}>
            <Text style={[m3.labelMedium, muted]}>
              {tr('network.ssid_label')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => copy(ssid, tr('network.ssid_label'))}
              android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
            >
              <Text style={[m3.bodyLarge, styles.mono, { color: t.primary }]}>
                {ssid || '—'}
              </Text>
            </Pressable>
            <Text style={[m3.labelMedium, styles.mt10, muted]}>
              {tr('network.password_label')}
            </Text>
            <View style={styles.inline}>
              <Pressable
                accessibilityRole="button"
                onPress={() => copy(password, tr('network.password_label'))}
                android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
                style={styles.flex}
              >
                <Text style={[m3.bodyLarge, styles.mono, { color: t.primary }]}>
                  {masked(password, revealed)}
                </Text>
              </Pressable>
              <TextButton
                label={tr(
                  revealed ? 'network.network_hide' : 'network.network_reveal',
                )}
                onPress={() => setRevealed(r => !r)}
              />
            </View>
            <Text style={[m3.bodySmall, styles.mt6, muted]}>
              {tr('network.network_credentials_note')}
            </Text>
          </View>
        </View>
      </Card>

      <Overline name="network.session_section" />
      <Card style={styles.card}>
        <View style={[styles.pad, styles.inline]}>
          {stat(
            snap ? formatDuration(uptime) : placeholder,
            'network.uptime_label',
          )}
          {stat(
            snap ? carSizeText(snap.rxBytes) : placeholder,
            'network.rx_label',
          )}
          {stat(
            snap ? carSizeText(snap.txBytes) : placeholder,
            'network.tx_label',
          )}
        </View>
      </Card>

      <Overline name="network.clients_section" />
      <Card style={styles.card}>
        <View style={styles.pad}>
          {snap && snap.clients.length > 0 ? (
            snap.clients.map((c, i) => (
              <View key={`${c.mac}-${i}`} style={i > 0 && styles.mt12}>
                <Text style={[m3.labelLarge, { color: t.onSurface }]}>
                  {c.name}
                </Text>
                <Text style={[m3.bodySmall, muted]}>
                  {c.ip
                    ? tr('network.client_meta', { ip: c.ip, mac: c.mac })
                    : c.mac}
                </Text>
              </View>
            ))
          ) : (
            <Text style={[m3.bodyMedium, muted]}>
              {tr('network.network_clients_empty')}
            </Text>
          )}
        </View>
      </Card>

      <Overline name="network.limit_section" />
      <Card style={styles.card}>
        <View style={styles.pad}>
          <OutlinedField
            hint={tr('network.limit_hint')}
            value={cap}
            onChangeText={setCap}
          />
          <Text style={[m3.bodySmall, styles.mt6, muted]}>
            {tr('network.network_limit_desc')}
          </Text>
          <Text style={[m3.bodyMedium, styles.mt10, { color: t.onSurface }]}>
            {snap ? usageOf(snap) : placeholder}
          </Text>
          <View style={styles.actions}>
            <TextButton
              label={tr('network.network_reset_usage')}
              onPress={resetUsage}
            />
            <Pressable
              accessibilityRole="button"
              onPress={saveLimit}
              android_ripple={{ color: 'rgba(255,255,255,0.16)' }}
              style={[styles.filled, { backgroundColor: t.primary }]}
            >
              <Text style={[m3.labelLarge, { color: t.onPrimary }]}>
                {tr('network.save')}
              </Text>
            </Pressable>
          </View>
        </View>
      </Card>

      <Overline name="network.behaviour_section" />
      <Card style={styles.card}>
        <View style={styles.cardV}>
          <CardSwitchRow
            title={tr('network.keepalive_title')}
            desc={tr('network.network_keepalive_desc')}
            value={!!snap?.keepAlive}
            onChange={onSwitch('keepAlive')}
          />
          <Divider inset />
          <CardSwitchRow
            title={tr('network.autostart_title')}
            desc={tr('network.network_autostart_desc')}
            value={!!snap?.autoStartBoot}
            onChange={onSwitch('autoStartBoot')}
          />
        </View>
      </Card>

      <Overline name="network.proxy_section" />
      <Card>
        <View style={styles.cardV}>
          <CardSwitchRow
            title={tr('network.proxy_system_title')}
            desc={tr('network.network_proxy_system_desc')}
            value={!!snap?.proxySystemWide}
            onChange={onSwitch('proxySystemWide')}
          />
          <Divider inset />
          <CardSwitchRow
            title={tr('network.network_proxy_clients_title')}
            desc={
              snap
                ? tr('network.proxy_clients_desc_at', {
                    gateway: snap.gateway,
                    port: snap.relayPort,
                  })
                : tr('network.network_proxy_clients_desc')
            }
            value={!!snap?.proxyForClients}
            onChange={onSwitch('proxyForClients')}
          />
          <CardSwitchRow
            title={tr('network.network_client_tunnel_title')}
            desc={
              snap
                ? tr('network.client_tunnel_desc', {
                    tunnelPort: snap.clientTunnelPort,
                    relayPort: snap.relayPort,
                  })
                : ''
            }
            value={!!snap?.clientTunnel}
            onChange={onSwitch('clientTunnel')}
          />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  subtitle: { marginBottom: 20 },
  card: { marginBottom: 20 },
  cardV: { paddingVertical: 4 },
  pad: { padding: 20 },
  inline: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  overline: { marginBottom: 8 },
  mono: { fontFamily: 'monospace', paddingVertical: 6 },
  textButton: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: {
    minHeight: 40,
    marginStart: 8,
    paddingHorizontal: 24,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  field: { borderRadius: 4, minHeight: 56, justifyContent: 'center' },
  hint: { position: 'absolute', left: 16 },
  hintFloating: {
    position: 'absolute',
    left: 12,
    top: -9,
    paddingHorizontal: 4,
  },
  input: { paddingHorizontal: 16, paddingVertical: 14 },
  mt6: { marginTop: 6 },
  mt10: { marginTop: 10 },
  mt12: { marginTop: 12 },
});
