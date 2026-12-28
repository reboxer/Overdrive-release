// Car: Tailscale setup (DaemonsFragment.showTailscaleSettingsDialog, dialog_tailscale_settings.xml): signing in
// with a QR code, the MQTT proxy, HTTPS and remote ADB. The two that open the car up ask first.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import { tunnelsNative, type TailscaleOptions } from '@platform/tunnelsNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import { DialogView } from '@components/dialog/DialogHost';
import Icon from '@components/icons/Icon';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import QrFrame from './QrFrame';

/** Starting Tailscale can fail without an answer; after this the button works again. */
const LOGIN_TIMEOUT_MS = 90_000;

async function ask(what: string, action: string): Promise<boolean> {
  const answer = await showDialog({
    icon: 'warning',
    title: tr(`daemons.dialog_tailscale_${what}_title`),
    message: tr(`daemons.dialog_tailscale_${what}_message`),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'yes', label: tr(action), primary: true },
    ],
  });
  return answer === 'yes';
}

function report(option: string, on: boolean, saved: boolean) {
  const state = !saved ? 'save_failed' : on ? 'enabled' : 'disabled';
  showToast(
    tr(`daemons.toast_tailscale_${option}_${state}`),
    saved ? 'success' : 'error',
  );
}

/** Saves what changed, one after the other so the two questions never overlap. */
async function save(want: TailscaleOptions) {
  const saved = await tunnelsNative.tailscale().catch(() => null);
  if (!saved) {
    report('proxy', false, false);
    return;
  }
  if (want.https !== saved.https)
    report(
      'https',
      want.https,
      await tunnelsNative.saveTailscaleHttps(want.https).catch(() => false),
    );
  if (
    want.adb !== saved.adb &&
    (!want.adb || (await ask('adb_enable', 'common.dialog_enable')))
  )
    report(
      'adb',
      want.adb,
      await tunnelsNative.saveTailscaleAdb(want.adb).catch(() => false),
    );
  if (
    want.proxy !== saved.proxy &&
    (!want.proxy || (await ask('proxy_enable', 'common.dialog_enable')))
  ) {
    const done = await tunnelsNative
      .saveTailscaleProxy(want.proxy)
      .catch(() => false);
    if (done !== null) report('proxy', want.proxy, done);
  }
}

async function reset() {
  if (!(await ask('reset', 'common.dialog_reset'))) return;
  showToast(tr('daemons.toast_resetting_tailscale'));
  try {
    const error = await tunnelsNative.resetTailscale();
    if (error)
      showToast(
        tr('daemons.toast_tailscale_reset_warnings', { error }),
        'warn',
      );
    else showToast(tr('daemons.toast_tailscale_reset_success'), 'success');
  } catch {
    showToast(
      tr('daemons.toast_tailscale_reset_warnings', { error: '' }),
      'warn',
    );
  }
}

type SignIn =
  | { step: 'idle' | 'waiting' | 'failed' | 'done' }
  | { step: 'scan'; url: string };

/** The sign-in address and its QR code; both go once the car is signed in. */
function SignInCard() {
  const t = useTheme();
  const [state, setState] = useState<SignIn>({ step: 'idle' });
  const attempt = useRef(0);

  useEffect(
    () => () => {
      attempt.current = -1;
      tunnelsNative.stopWaiting();
    },
    [],
  );

  const start = async () => {
    if (state.step === 'waiting' || state.step === 'scan') return;
    const mine = ++attempt.current;
    const show = (s: SignIn) => attempt.current === mine && setState(s);
    show({ step: 'waiting' });
    tunnelsNative
      .tailscaleSignedIn()
      .then(signedIn => {
        if (!signedIn || attempt.current !== mine) return;
        // A late address must not bring the code back.
        attempt.current++;
        setState({ step: 'done' });
      })
      .catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const url = await Promise.race([
        tunnelsNative.tailscaleLogin(),
        new Promise<null>(resolve => {
          timer = setTimeout(() => resolve(null), LOGIN_TIMEOUT_MS);
        }),
      ]);
      show(url ? { step: 'scan', url } : { step: 'failed' });
    } catch {
      show({ step: 'failed' });
    } finally {
      clearTimeout(timer);
    }
  };

  const open = state.step !== 'idle' && state.step !== 'done';
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.surfaceContainer, borderColor: t.outlineVariant },
      ]}
    >
      <Button mode="contained" onPress={start}>
        {tr(
          state.step === 'done'
            ? 'daemons.tailscale_logged_in_relogin'
            : 'daemons.tailscale_generate_login_url',
        )}
      </Button>
      {open && (
        <View style={styles.scan}>
          <View style={styles.scanTitle}>
            <Icon name="dashboard" size={20} color={t.primary} />
            <Text style={[m3.titleMedium, { color: t.onSurface }]}>
              {tr('daemons.tailscale_scan_to_login')}
            </Text>
          </View>
          <QrFrame text={state.step === 'scan' ? state.url : null} />
          <Text
            selectable
            style={[
              m3.bodyMedium,
              styles.url,
              {
                color:
                  state.step === 'scan'
                    ? t.primary
                    : state.step === 'failed'
                    ? t.error
                    : t.onSurfaceVariant,
              },
            ]}
          >
            {state.step === 'scan'
              ? state.url
              : tr(
                  state.step === 'failed'
                    ? 'daemons.tailscale_failed_login_url'
                    : 'daemons.tailscale_qr_waiting',
                )}
          </Text>
        </View>
      )}
    </View>
  );
}

function Option({
  name,
  value,
  disabled,
  onChange,
}: {
  name: keyof TailscaleOptions;
  value: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTheme();
  return (
    <>
      <View style={styles.option}>
        <M3SwitchRow
          large
          label={tr(`daemons.tailscale_enable_${name}`)}
          value={value}
          disabled={disabled}
          onChange={onChange}
        />
      </View>
      <Text
        style={[m3.bodySmall, styles.explainer, { color: t.onSurfaceVariant }]}
      >
        {tr(`daemons.tailscale_${name}_explainer`)}
      </Text>
    </>
  );
}

export default function TailscaleDialog({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  // null until read: never saved over settings that could not be read.
  const [options, setOptions] = useState<TailscaleOptions | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    tunnelsNative
      .tailscale()
      .then(o => live && setOptions(o))
      .catch(() => undefined);
    tunnelsNative
      .tailscaleAdbEndpoint()
      .then(e => live && setEndpoint(e))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const option = (name: keyof TailscaleOptions) => (
    <Option
      name={name}
      value={!!options?.[name]}
      disabled={!options}
      onChange={on => setOptions(o => o && { ...o, [name]: on })}
    />
  );
  const command =
    endpoint && tr('daemons.tailscale_adb_endpoint', { endpoint });
  return (
    <DialogView
      visible
      wide
      bleed
      icon="mqtt"
      iconStart
      onDismiss={onClose}
      title={tr('daemons.dialog_tailscale_settings_title')}
      actions={[
        {
          id: 'delete',
          label: tr('common.dialog_delete'),
          start: true,
          onPress: () => {
            onClose();
            reset();
          },
        },
        { id: 'cancel', label: tr('common.action_cancel'), onPress: onClose },
        {
          id: 'save',
          label: tr('daemons.dialog_save'),
          primary: true,
          disabled: !options,
          onPress: () => {
            onClose();
            if (options) save(options);
          },
        },
      ]}
      content={
        <View style={[styles.box, { backgroundColor: t.surfaceContainerHigh }]}>
          <Text
            style={[
              m3.bodyLarge,
              styles.message,
              { color: t.onSurfaceVariant },
            ]}
          >
            {tr('daemons.dialog_tailscale_settings_message')}
          </Text>
          <SignInCard />
          {option('proxy')}
          {option('https')}
          {option('adb')}
          {!!command && (
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                await copyText(command);
                showToast(
                  tr('daemons.tailscale_adb_endpoint_copied'),
                  'success',
                );
              }}
              android_ripple={{ color: t.outlineVariant }}
              style={styles.endpoint}
            >
              <Text style={[m3.bodySmall, styles.mono, { color: t.primary }]}>
                {command}
              </Text>
            </Pressable>
          )}
          <View style={[styles.warning, { backgroundColor: t.errorContainer }]}>
            <Text style={[m3.bodyMedium, { color: t.onErrorContainer }]}>
              {tr('daemons.tailscale_proxy_warning')}
            </Text>
          </View>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  box: { padding: 24 },
  message: { marginBottom: 12 },
  card: { padding: 20, borderWidth: 1, borderRadius: 8 },
  scan: { alignItems: 'center', marginTop: 20 },
  scanTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  url: { marginTop: 12, textAlign: 'center' },
  option: { marginTop: 20 },
  explainer: { marginStart: 56, marginTop: 4 },
  endpoint: { marginStart: 56, marginTop: 6, paddingVertical: 6 },
  mono: { fontFamily: 'monospace' },
  warning: { marginTop: 12, padding: 14, borderRadius: 8 },
});
