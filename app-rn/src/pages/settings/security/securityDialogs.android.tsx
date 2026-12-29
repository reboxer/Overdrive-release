// Car: the Security pane's dialogs (SettingsSecurityFragment's): set, change and turn off the PIN, auto-lock,
// the BYD country code tool and the native vehicle profile. They ask in the shared dialog; the work is
// OverDriveSettings' (SecurityActions). reload re-reads the pane after a change was saved.
import React, { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tr } from '@i18n/useT';
import { settingsNative } from '@platform/settingsNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { confirm, showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';

type Field = 'pin' | 'confirm';

/** The PIN fields' text and errors, which the dialog's buttons read and set. */
class PinForm {
  values: Record<Field, string> = { pin: '', confirm: '' };
  errors: Partial<Record<Field, string>> = {};
  private version = 0;
  private listeners = new Set<() => void>();

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  snapshot = () => this.version;

  private changed() {
    this.version++;
    this.listeners.forEach(l => l());
  }

  set(field: Field, value: string) {
    this.values = { ...this.values, [field]: value };
    // Editing clears that field's error, so the dialog never looks stuck red.
    this.errors = { ...this.errors, [field]: undefined };
    this.changed();
  }

  fail(field: Field, message: string) {
    this.errors = { [field]: message };
    this.changed();
  }
}

const EYE =
  'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z';
const EYE_OFF =
  'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z';

/** TextInputLayout.OutlinedBox with the password toggle: digits only, up to the PIN's length. */
function PinField({
  form,
  field,
  hint,
  maxLength,
}: {
  form: PinForm;
  field: Field;
  hint: string;
  maxLength: number;
}) {
  const t = useTheme();
  const [shown, setShown] = useState(false);
  useSyncExternalStore(form.subscribe, form.snapshot);
  return (
    <OutlinedField
      label={hint}
      value={form.values[field]}
      onChangeText={v => form.set(field, v.replace(/\D/g, ''))}
      error={form.errors[field]}
      secureTextEntry={!shown}
      keyboardType="number-pad"
      maxLength={maxLength}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hint}
          onPress={() => setShown(v => !v)}
          android_ripple={{ color: t.outlineVariant, borderless: true }}
          style={styles.eye}
        >
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path d={shown ? EYE_OFF : EYE} fill={t.onSurfaceVariant} />
          </Svg>
        </Pressable>
      }
    />
  );
}

function PinFields({
  form,
  withConfirm,
  maxLength,
}: {
  form: PinForm;
  withConfirm: boolean;
  maxLength: number;
}) {
  return (
    <View style={styles.fields}>
      <PinField
        form={form}
        field="pin"
        hint={tr('settings.security_pin_hint')}
        maxLength={maxLength}
      />
      {withConfirm && (
        <View style={styles.mt12}>
          <PinField
            form={form}
            field="confirm"
            hint={tr('settings.security_pin_confirm_hint')}
            maxLength={maxLength}
          />
        </View>
      )}
    </View>
  );
}

interface PinLimits {
  pinMin: number;
  pinMax: number;
}

function verifyError(result: string): string | null {
  if (result === 'wrong') return tr('settings.security_error_wrong');
  if (result === 'locked') return tr('settings.security_error_locked_out');
  return null;
}

async function promptSetPin(limits: PinLimits, reload: () => void) {
  const form = new PinForm();
  await showDialog({
    title: tr('settings.security_dialog_set_title'),
    message: tr('settings.security_dialog_set_body'),
    content: <PinFields form={form} withConfirm maxLength={limits.pinMax} />,
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      {
        id: 'set',
        label: tr('settings.security_action_set'),
        primary: true,
        onPress: async () => {
          const { pin, confirm: again } = form.values;
          if (pin.length < limits.pinMin || pin.length > limits.pinMax) {
            form.fail('pin', tr('settings.security_error_length'));
            return false;
          }
          if (!/^\d+$/.test(pin)) {
            form.fail('pin', tr('settings.security_error_numeric'));
            return false;
          }
          if (pin !== again) {
            form.fail('confirm', tr('settings.security_error_mismatch'));
            return false;
          }
          if ((await settingsNative.setPin(pin)) !== 'ok') {
            form.fail('pin', tr('settings.security_error_persist'));
            return false;
          }
          showToast(tr('settings.security_toast_set_ok'), 'success');
          reload();
        },
      },
    ],
  });
}

async function confirmDisable(limits: PinLimits, reload: () => void) {
  const form = new PinForm();
  await showDialog({
    title: tr('settings.security_dialog_disable_title'),
    message: tr('settings.security_dialog_disable_body'),
    content: (
      <PinFields form={form} withConfirm={false} maxLength={limits.pinMax} />
    ),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      {
        id: 'disable',
        label: tr('settings.security_action_disable'),
        primary: true,
        onPress: async () => {
          const result = await settingsNative.disablePin(form.values.pin);
          if (result === 'not_enabled') return;
          if (result === 'ok') {
            showToast(tr('settings.security_toast_disable_ok'), 'success');
            reload();
            return;
          }
          form.fail(
            'pin',
            verifyError(result) ?? tr('settings.security_error_persist'),
          );
          return false;
        },
      },
    ],
  });
}

/** The lock row: set a PIN when it is off, otherwise confirm with it to turn it off (read fresh). */
export async function onToggleLock(limits: PinLimits, reload: () => void) {
  const enabled = await settingsNative.pinEnabled().catch(() => false);
  if (enabled) await confirmDisable(limits, reload);
  else await promptSetPin(limits, reload);
}

/** Change PIN: the current one first, then the set dialog. */
export async function onChangePin(limits: PinLimits, reload: () => void) {
  const form = new PinForm();
  let verified = false;
  await showDialog({
    title: tr('settings.security_dialog_change_step1_title'),
    message: tr('settings.security_dialog_change_step1_body'),
    content: (
      <PinFields form={form} withConfirm={false} maxLength={limits.pinMax} />
    ),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      {
        id: 'continue',
        label: tr('settings.security_action_continue'),
        primary: true,
        onPress: async () => {
          const result = await settingsNative.verifyPin(form.values.pin);
          if (result === 'ok') verified = true;
          const error = verifyError(result);
          if (!error) return;
          form.fail('pin', error);
          return false;
        },
      },
    ],
  });
  if (verified) await promptSetPin(limits, reload);
}

const AUTO_LOCK = [
  { ms: 0, label: 'settings.security_autolock_immediate' },
  { ms: 60_000, label: 'settings.security_autolock_1min' },
  { ms: 300_000, label: 'settings.security_autolock_5min' },
  { ms: 900_000, label: 'settings.security_autolock_15min' },
  { ms: -1, label: 'settings.security_autolock_never' },
];

/** The saved choice, or 5 minutes for any other value. */
export const autoLockOf = (ms: number) =>
  AUTO_LOCK.find(o => o.ms === ms) ?? AUTO_LOCK[2];

/** The single-choice auto-lock list; the choice shows at once, the save runs after. */
export async function onAutoLock(now: number, show: (ms: number) => void) {
  const id = await showDialog({
    title: tr('settings.security_autolock_title'),
    items: AUTO_LOCK.map(o => ({ id: String(o.ms), label: tr(o.label) })),
    selectedItem: String(autoLockOf(now).ms),
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  const chosen = AUTO_LOCK.find(o => String(o.ms) === id);
  if (!chosen) return;
  show(chosen.ms);
  settingsNative.setAutoLock(chosen.ms).catch(() => undefined);
}

export async function onCountryCode() {
  const ok = await confirm({
    title: tr('settings.security_country_code_title'),
    message: tr('settings.security_country_code_warning'),
    confirmLabel: tr('settings.security_country_code_open'),
    cancelLabel: tr('common.action_cancel'),
  });
  if (ok && !(await settingsNative.openCountryCodeTool())) {
    showToast(tr('settings.security_country_code_unavailable'), 'error');
  }
}

/** On: turn it off at once. Off: confirm first. */
export async function onNativeProfile(reload: () => void) {
  const state = await settingsNative.nativeProfile();
  if (!state?.available) return;
  if (!state.enabled) {
    const ok = await confirm({
      title: tr('settings.native_vehicle_enable_title'),
      message: tr('settings.native_vehicle_enable_body'),
      confirmLabel: tr('settings.native_vehicle_enable_action'),
      cancelLabel: tr('common.action_cancel'),
    });
    if (!ok) return;
  }
  if (!(await settingsNative.setNativeProfile(!state.enabled))) {
    showToast(tr('settings.native_vehicle_save_failed'), 'error');
  }
  reload();
}

/** The vehicle action list, then a confirmation for the one picked. */
export async function onNativeActions() {
  const ids = await settingsNative.nativeActions();
  if (!ids) return;
  const actions = ids.map(name => ({
    id: name,
    label: tr(`settings.native_vehicle_${name}`),
  }));
  const id = await showDialog({
    title: tr('settings.native_vehicle_actions_title'),
    items: actions,
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  const action = actions.find(a => a.id === id);
  if (!action) return;
  const ok = await confirm({
    title: tr('settings.native_vehicle_confirm_title'),
    message: tr('settings.native_vehicle_confirm_body', {
      action: action.label,
    }),
    confirmLabel: tr('settings.native_vehicle_send_action'),
    cancelLabel: tr('common.action_cancel'),
  });
  if (!ok) return;
  const result = await settingsNative.runNativeAction(action.id);
  if (result) showToast(tr(`settings.native_vehicle_result_${result}`), 'info');
}

const styles = StyleSheet.create({
  eye: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fields: { paddingTop: 12 },
  mt12: { marginTop: 12 },
});
