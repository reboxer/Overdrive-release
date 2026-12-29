// Car: WireGuard setup (WireGuardSettingsDialog, dialog_wireguard_settings.xml): the live status, the dashboard
// option, and a config that is pasted, imported (.conf or a QR picture) or sent from a phone. The config only
// goes to the daemon (/api/wireguard/config); the saved private key is never read back.
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnMount } from '@hooks/useOnMount';
import { wireGuardApi, type WireGuardReply } from '@api/endpoints/wireGuard';
import { readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { daemonsNative, type ReadConfig } from '@platform/daemonsNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { confirm, showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import { DialogView } from '@components/dialog/DialogHost';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import { tunnelStatus } from '@lib/tunnelStatus';
import QrFrame from './QrFrame';

const POLL_MS = 5000;
const STATUS = ['wireguard'];
const PICK_QR = 'qr-picture';

interface Shown {
  title: string;
  handshake?: string;
  detail?: string;
  /** Where the dashboard answers inside the tunnel. */
  dashboard?: string;
}

/** The status card and the dashboard line, worded as WireGuardSettingsDialog.renderStatus does. */
function describe(r: WireGuardReply): Shown {
  const s = tunnelStatus(r);
  const detail = [
    s.addresses.length &&
      tr('daemons.wgsetup_detail_address', {
        addresses: s.addresses.join(', '),
      }),
    s.routes.length &&
      tr('daemons.wgsetup_detail_routes', { routes: s.routes.join(', ') }),
  ].filter(Boolean);
  const title = {
    none: () => tr('daemons.wgsetup_status_none'),
    stopped: () => tr('daemons.wgsetup_status_stopped'),
    starting: () => tr('daemons.wgsetup_status_loading'),
    connecting: () =>
      tr('daemons.wgsetup_status_connecting', { endpoint: s.endpoint }),
    connected: () =>
      tr('daemons.wgsetup_status_connected', { endpoint: s.endpoint }),
    reloading: () => tr('daemons.wgsetup_status_reloading'),
    error: () => tr('daemons.wgsetup_status_error', { error: s.error }),
  }[s.state]();
  const h = s.handshake;
  return {
    title,
    handshake:
      h &&
      (h.key === 'none'
        ? tr('daemons.wgsetup_handshake_none')
        : tr(`daemons.wgsetup_handshake_${h.key}`, { n: h.n })),
    detail: r.configured && detail.length ? detail.join('\n') : undefined,
    dashboard: s.dashboard.length
      ? tr('daemons.wgsetup_expose_url', { url: s.dashboard.join(', ') })
      : undefined,
  };
}

const READ_ERRORS: Record<Exclude<ReadConfig['result'], 'text'>, string> = {
  too_large: 'daemons.wgsetup_import_too_large',
  no_qr: 'daemons.wgsetup_import_no_qr',
  unreadable: 'daemons.wgsetup_import_failed',
  no_picker: 'daemons.wgsetup_import_no_picker',
};

/** A file through the system picker, or from the in-app list where that one only shows pictures. */
async function pickFile(): Promise<ReadConfig | null> {
  const files = await daemonsNative.wireGuardFiles();
  if (!files) return daemonsNative.pickWireGuardFile('*/*');
  const cancel = { id: 'cancel', label: tr('common.action_cancel') };
  const title = tr('daemons.wgsetup_import_pick_title');
  const qrPicture = tr('daemons.wgsetup_import_qr_picture');
  const id = await showDialog(
    files.length
      ? {
          title,
          items: [
            ...files.map(f => ({
              id: f.path,
              label: `${f.name}\n${f.folder}`,
            })),
            { id: PICK_QR, label: qrPicture },
          ],
          actions: [cancel],
        }
      : {
          title,
          message: tr('daemons.wgsetup_import_none_found'),
          actions: [cancel, { id: PICK_QR, label: qrPicture, primary: true }],
        },
  );
  if (id === PICK_QR) return daemonsNative.pickWireGuardFile('image/*');
  const file = files.find(f => f.path === id);
  return file ? daemonsNative.readWireGuardFile(file.path) : null;
}

function Outlined({
  label,
  onPress,
  grow,
}: {
  label: string;
  onPress: () => void;
  grow?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: t.outlineVariant }}
      style={[styles.outlined, grow && styles.flex, { borderColor: t.outline }]}
    >
      <Text style={[m3.labelLarge, { color: t.primary }]}>{label}</Text>
    </Pressable>
  );
}

/** The car's own setup page for a phone: its address and QR code. */
function PhoneSetup() {
  const t = useTheme();
  const { data: base, reading } = useRead(['dashboardUrl'], () =>
    daemonsNative.dashboardUrl().catch(() => null),
  );
  if (reading) return null;
  const url = base && `${base}/wireguard.html`;
  const small = [m3.bodySmall, styles.centred, { color: t.onSurfaceVariant }];
  return (
    <View style={styles.phone}>
      <Text style={[m3.titleMedium, { color: t.onSurface }]}>
        {tr('daemons.wgsetup_phone_title')}
      </Text>
      {url && (
        <View style={styles.mt12}>
          <QrFrame text={url} />
        </View>
      )}
      <Text
        selectable
        style={[
          m3.bodyMedium,
          styles.centred,
          styles.mt12,
          { color: url ? t.primary : t.error },
        ]}
      >
        {url ?? tr('daemons.wgsetup_phone_no_url')}
      </Text>
      {url?.startsWith('http://') && (
        <Text style={[small, styles.mt6]}>
          {tr('daemons.wgsetup_phone_lan_note')}
        </Text>
      )}
      <Text style={[small, styles.mt8]}>
        {tr('daemons.wgsetup_phone_steps')}
      </Text>
    </View>
  );
}

export default function WireGuardDialog({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const { data: reply, failed } = useRead(
    STATUS,
    async () => {
      const r = await wireGuardApi.status();
      if (!r) throw new Error('no answer');
      return r;
    },
    { every: POLL_MS },
  );
  const last: Shown = reply
    ? describe(reply)
    : { title: tr('daemons.wgsetup_status_loading') };
  const shown: Shown = failed
    ? {
        title: tr('daemons.wgsetup_status_unavailable'),
        dashboard: last.dashboard,
      }
    : last;
  const configured = !!reply?.configured;
  // While a change is saved: what was asked for.
  const [asked, setExposed] = useState<boolean | null>(null);
  const exposed = asked ?? !!reply?.expose_dashboard;
  const [exposing, setExposing] = useState(false);
  const [config, setConfig] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Each press reads the car's address again, as the classic button does.
  const [phone, setPhone] = useState(0);
  /** Closed while a file was being picked: nothing to put it in. */
  const alive = useRef(true);
  useOnMount(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  });

  const isRunning = () =>
    wireGuardApi
      .status()
      .then(r => !!r?.running)
      .catch(() => false);

  const setConfigText = (text: string) => {
    setConfig(text);
    setError(null);
  };

  const toggleExposed = async () => {
    if (exposing) return;
    const next = !exposed;
    setExposing(true);
    setExposed(next);
    try {
      const r = await wireGuardApi.setExposed(next).catch(() => null);
      if (!r?.success) {
        showToast(tr('daemons.wgsetup_expose_failed'), 'error');
        return;
      }
      // wgproxy takes its launch options at start, so a running tunnel restarts.
      if (await isRunning()) daemonsNative.restartWireGuard();
    } finally {
      await readAgain(STATUS);
      setExposed(null);
      setExposing(false);
    }
  };

  const paste = async () => {
    const text = await daemonsNative.pasteWireGuard();
    if (text) setConfigText(text);
    else showToast(tr('daemons.wgsetup_clipboard_empty'), 'warn');
  };

  const importFile = async () => {
    const file = await pickFile();
    if (!file || !alive.current) return;
    if (file.result === 'text') {
      setConfigText(file.text ?? '');
      showToast(tr('daemons.wgsetup_imported'), 'success');
    } else {
      showToast(tr(READ_ERRORS[file.result]), 'error');
    }
  };

  const save = async () => {
    if (!config.trim()) {
      setError(tr('daemons.wgsetup_empty'));
      return;
    }
    setError(null);
    let failure = tr('daemons.wgsetup_status_unavailable');
    try {
      const r = await wireGuardApi.save(config);
      if (r?.success) {
        // Whether the daemon is up decides if it must be started or reloads itself.
        daemonsNative.wireGuardSaved(await isRunning());
        showToast(tr('daemons.wgsetup_saved'), 'success');
        onClose();
        return;
      }
      if (r?.error) failure = r.error;
    } catch {
      // Not reachable.
    }
    setError(failure);
  };

  const remove = async () => {
    const ok = await confirm({
      title: tr('daemons.wgsetup_delete_title'),
      message: tr('daemons.wgsetup_delete_message'),
      confirmLabel: tr('common.action_delete'),
      cancelLabel: tr('common.action_cancel'),
    });
    if (!ok) return;
    const r = await wireGuardApi.remove().catch(() => null);
    if (!r?.success) {
      showToast(tr('daemons.wgsetup_delete_failed'), 'error');
      return;
    }
    daemonsNative.wireGuardDeleted();
    showToast(tr('daemons.wgsetup_deleted'), 'success');
    onClose();
  };

  const sub = { color: t.onSurfaceVariant };
  return (
    <DialogView
      visible
      wide
      bleed
      icon="link"
      iconStart
      onDismiss={onClose}
      title={tr('daemons.wgsetup_title')}
      actions={[
        ...(configured
          ? [
              {
                id: 'delete',
                label: tr('daemons.wgsetup_delete'),
                start: true,
                onPress: remove,
              },
            ]
          : []),
        { id: 'cancel', label: tr('common.action_cancel'), onPress: onClose },
        {
          id: 'save',
          label: tr('daemons.dialog_save'),
          primary: true,
          onPress: save,
        },
      ]}
      content={
        <View style={[styles.box, { backgroundColor: t.surfaceContainerHigh }]}>
          <Text style={[m3.bodyMedium, sub]}>
            {tr('daemons.wgsetup_explainer')}
          </Text>
          <View
            style={[
              styles.card,
              {
                backgroundColor: t.surfaceContainer,
                borderColor: t.outlineVariant,
              },
            ]}
          >
            <Text style={[m3.titleMedium, { color: t.onSurface }]}>
              {shown.title}
            </Text>
            {!!shown.handshake && (
              <Text style={[m3.bodySmall, styles.mt2, sub]}>
                {shown.handshake}
              </Text>
            )}
            {!!shown.detail && (
              <Text style={[m3.bodySmall, styles.mono, styles.mt6, sub]}>
                {shown.detail}
              </Text>
            )}
          </View>

          <View style={styles.mt12}>
            <M3SwitchRow
              large
              label={tr('daemons.wgsetup_expose')}
              value={exposed}
              disabled={exposing}
              onChange={toggleExposed}
            />
          </View>
          <Text style={[m3.bodySmall, sub]}>
            {tr('daemons.wgsetup_expose_warning')}
          </Text>
          {!!shown.dashboard && (
            <Text style={[m3.bodySmall, styles.mono, styles.mt4, sub]}>
              {shown.dashboard}
            </Text>
          )}

          <View style={styles.mt6}>
            <OutlinedField
              label={tr('daemons.wgsetup_config_hint')}
              value={config}
              onChangeText={setConfigText}
              error={error}
              mono
              multilineHeight={128}
            />
          </View>
          <Text style={[m3.bodySmall, styles.mt6, sub]}>
            {tr('daemons.wgsetup_key_note')}
          </Text>
          <View style={styles.pair}>
            <Outlined
              grow
              label={tr('daemons.wgsetup_paste')}
              onPress={paste}
            />
            <Outlined
              grow
              label={tr('daemons.wgsetup_import')}
              onPress={importFile}
            />
          </View>
          <Outlined
            label={tr('daemons.wgsetup_phone')}
            onPress={() => setPhone(n => n + 1)}
          />
          {phone > 0 && <PhoneSetup key={phone} />}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  box: { padding: 24 },
  flex: { flex: 1 },
  mono: { fontFamily: 'monospace' },
  centred: { textAlign: 'center' },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  card: { marginTop: 12, padding: 20, borderWidth: 1, borderRadius: 8 },
  pair: { flexDirection: 'row', gap: 8 },
  outlined: {
    height: 40,
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phone: { alignItems: 'center', marginTop: 16 },
});
