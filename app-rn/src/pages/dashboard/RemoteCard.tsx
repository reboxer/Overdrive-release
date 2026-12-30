// Car: the Remote access card (metricTunnel). Opened: the device ID, a chip per tunnel when there are several, the
// selected tunnel's QR code and URL, and the access code with show, copy and regenerate.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { useStateFor } from '@hooks/useStateFor';
import Svg, { Path } from 'react-native-svg';
import { useTimer } from '@hooks/useTimer';
import { useOnMount } from '@hooks/useOnMount';
import Icon from '@components/icons/Icon';
import QRCode from 'react-native-qrcode-svg';
import M3Dialog, { DialogText } from '@components/dialog/M3Dialog';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { tr } from '@i18n/useT';
import { dashboardNative, type AuthInfo } from '@platform/dashboardNative';
import { showToast } from '@platform/toast';
import {
  onlineSummary,
  remoteTile,
  tunnelName,
  type Tunnel,
} from '@lib/dashboardModel';
import { toneColor } from './HeroCard';
import Animated from 'react-native-reanimated';
import { Chevron, Grow } from '@components/motion/Expand';
import { EXPAND_IN, EXPAND_OUT } from '@components/motion/motion';
import PrivateCover from '@components/privacy/PrivateCover';

const QR_SIZE = 104;
/** TunnelDisplayPolicy's order when several tunnels are online. */
const SUMMARY_ORDER = ['zrok', 'cloudflared', 'tailscale'];

interface Props {
  kind: 'online' | 'connecting' | 'failed' | 'off';
  available: Tunnel[];
  placeholder: string;
}

export default function RemoteCard({ kind, available, placeholder }: Props) {
  const t = useTheme();
  // The rail's remote access card leads here.
  const { remote } = (useRoute().params ?? {}) as { remote?: number };
  const [open, setOpen] = useStateFor(remote, () => !!remote);
  const sub = { color: t.onSurfaceVariant };
  const summary =
    kind === 'online'
      ? onlineSummary(
          [...available].sort(
            (a, b) =>
              SUMMARY_ORDER.indexOf(a.type) - SUMMARY_ORDER.indexOf(b.type),
          )[0],
        )
      : remoteTile(kind);
  const dot =
    kind === 'online'
      ? t.statusSuccess
      : kind === 'connecting'
      ? t.statusWarning
      : toneColor(t, 'idle');

  return (
    <View style={[styles.card, { backgroundColor: t.surfaceContainer }]}>
      <Pressable
        onPress={() => setOpen(o => !o)}
        accessibilityRole="button"
        accessibilityLabel={tr(
          open
            ? 'dashboard.modern_collapse_remote'
            : 'dashboard.modern_expand_remote',
        )}
        android_ripple={t.ripple}
        style={styles.head}
      >
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <View style={styles.grow}>
          <Text style={[styles.title, { color: t.onSurface }]}>
            {tr('dashboard.metric_tunnel')}
          </Text>
          <Text style={[styles.small, sub]} numberOfLines={1}>
            {summary}
          </Text>
        </View>
        <Chevron open={open} color={t.onSurfaceVariant} />
      </Pressable>
      <Grow>
        {open && (
          <Animated.View entering={EXPAND_IN} exiting={EXPAND_OUT}>
            <Details available={available} placeholder={placeholder} />
          </Animated.View>
        )}
      </Grow>
    </View>
  );
}

function Details({
  available,
  placeholder,
}: {
  available: Tunnel[];
  placeholder: string;
}) {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  const [selected, setSelected] = useState<string | null>(null);
  const tunnel =
    available.find(x => x.type === selected) ?? available[0] ?? null;
  const url = tunnel?.url ?? null;
  const [auth, setAuth] = useState<AuthInfo | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  // The daemon writes the code within a second or two of a fresh install: retry for about ten seconds.
  const again = useTimer();
  const loadAuth = (tries = 10) => {
    dashboardNative.auth().then(
      a => {
        setAuth(a);
        if (a.secret == null && tries)
          again.start(() => loadAuth(tries - 1), 1000);
      },
      () => undefined,
    );
  };
  useOnMount(() => loadAuth());

  const regenerate = async () => {
    setBusy(true);
    try {
      const r = await dashboardNative.regenerateToken();
      showToast(
        tr(`dashboard.toast_token_${r.outcome}`),
        r.kind === 'success' ? 'success' : 'warn',
      );
    } finally {
      setBusy(false);
      setConfirm(false);
      loadAuth();
    }
  };

  const masked = tr('dashboard.token_masked');
  return (
    <View style={styles.details}>
      <Text style={[styles.overline, sub]}>
        {tr('dashboard.modern_remote_details')}
      </Text>
      <View>
        <Text
          selectable
          style={[styles.mono, styles.gap4, { color: t.onSurface }]}
        >
          {auth?.deviceId ?? tr('dashboard.device_id_loading')}
        </Text>
        <PrivateCover />
      </View>

      {available.length > 1 && (
        <View style={styles.chips}>
          {available.map(x => {
            const on = x.type === tunnel?.type;
            return (
              <Pressable
                key={x.type}
                onPress={() => setSelected(x.type)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[
                  styles.chip,
                  on
                    ? {
                        backgroundColor: t.secondaryContainer,
                        borderColor: t.secondaryContainer,
                      }
                    : { borderColor: t.outlineVariant },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: on ? t.onSecondaryContainer : t.onSurfaceVariant },
                  ]}
                >
                  {tunnelName(x.type)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {url ? (
        <>
          <View style={styles.qrRow}>
            <View
              style={styles.qrBox}
              accessibilityLabel={tr('common.cd_qr_code')}
            >
              <QRCode value={url} size={QR_SIZE} quietZone={4} ecl="L" />
              <PrivateCover />
            </View>
            <View style={styles.qrText}>
              <Text style={[styles.overline, sub]}>
                {tr('dashboard.scan_to_connect')}
              </Text>
              <Pressable
                onPress={() => {
                  dashboardNative.copy(tr('dashboard.clip_label_url'), url);
                  showToast(tr('common.toast_url_copied_short'), 'success');
                }}
                accessibilityRole="button"
                android_ripple={t.ripple}
                style={styles.textButton}
              >
                <Icon name="copy" size={18} color={t.primary} />
                <Text style={[styles.textButtonLabel, { color: t.primary }]}>
                  {tr('dashboard.cd_copy_url')}
                </Text>
              </Pressable>
            </View>
          </View>
          <Text selectable style={[styles.url, sub]}>
            {url}
          </Text>
        </>
      ) : (
        <Text style={[styles.body, styles.gap12, sub]}>{placeholder}</Text>
      )}

      <Text style={[styles.overline, styles.gap16, sub]}>
        {tr('dashboard.access_code')}
      </Text>
      <View style={styles.codeRow}>
        <Text
          style={[styles.code, { color: t.onSurface }]}
          selectable={showCode}
        >
          {showCode && auth?.secret ? auth.secret : masked}
        </Text>
        <Pressable
          onPress={() => setShowCode(v => !v)}
          accessibilityRole="button"
          accessibilityLabel={tr('dashboard.cd_show_hide_token')}
          android_ripple={{ ...t.ripple, borderless: true }}
          style={styles.iconButton}
        >
          {showCode ? (
            <Icon name="clear" size={24} color={t.onSurfaceVariant} />
          ) : (
            <Eye color={t.onSurfaceVariant} />
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            if (!auth?.secret) return;
            dashboardNative.copy(
              tr('dashboard.clip_label_access_code'),
              auth.secret,
            );
            showToast(tr('dashboard.toast_access_code_copied'), 'success');
          }}
          accessibilityRole="button"
          accessibilityLabel={tr('dashboard.cd_copy_token')}
          android_ripple={{ ...t.ripple, borderless: true }}
          style={[styles.iconButton, styles.gapLeft8]}
        >
          <Icon name="copy" size={24} color={t.onSurfaceVariant} />
        </Pressable>
      </View>
      <Pressable
        onPress={() => setConfirm(true)}
        accessibilityRole="button"
        android_ripple={t.ripple}
        style={[styles.outlined, { borderColor: t.outline }]}
      >
        <Text style={[styles.textButtonLabel, { color: t.primary }]}>
          {tr('dashboard.regenerate_token')}
        </Text>
      </Pressable>

      <M3Dialog
        visible={confirm}
        icon="warning"
        title={tr('dashboard.dialog_regenerate_token_title')}
        onCancel={() => setConfirm(false)}
        busy={busy}
        width={480}
        buttons={[
          {
            label: tr('common.action_cancel'),
            onPress: () => setConfirm(false),
          },
          { label: tr('dashboard.dialog_regenerate'), onPress: regenerate },
        ]}
      >
        <DialogText>
          {tr('dashboard.dialog_regenerate_token_message')}
        </DialogText>
      </M3Dialog>
    </View>
  );
}

/** The "show" eye the classic card takes from the platform (ic_menu_view). */
function Eye({ color }: { color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, overflow: 'hidden', marginTop: 12 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 2,
    marginRight: 14,
  },
  grow: { flex: 1 },
  title: { ...medium, fontSize: 16, lineHeight: 24 },
  small: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  details: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  overline: {
    ...medium,
    fontSize: 12,
    letterSpacing: 0.96,
    textTransform: 'uppercase',
  },
  gap4: { marginTop: 4 },
  gap12: { marginTop: 12 },
  gap16: { marginTop: 16 },
  gapLeft8: { marginLeft: 8 },
  mono: { fontFamily: 'monospace', fontSize: 14, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  chip: {
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 32,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  chipText: { ...medium, fontSize: 14 },
  qrRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  qrBox: { padding: 8, borderRadius: 8, backgroundColor: '#FFFFFF' },
  qrText: { flex: 1, marginLeft: 16 },
  textButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 12,
    marginLeft: -12,
    marginTop: 4,
    borderRadius: 20,
  },
  textButtonLabel: { ...medium, fontSize: 14, letterSpacing: 0.1 },
  url: { fontFamily: 'monospace', fontSize: 12, lineHeight: 16, marginTop: 8 },
  body: { fontSize: 14, lineHeight: 20 },
  codeRow: { flexDirection: 'row', alignItems: 'center' },
  code: { flex: 1, fontFamily: 'monospace', fontSize: 16, lineHeight: 24 },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlined: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 20,
    minHeight: 48,
    paddingHorizontal: 24,
    justifyContent: 'center',
    marginTop: 12,
  },
});
