// Car: BYD's traffic monitor, which keeps other apps off the car's SIM: what it is now, and turning it on or off.
import { tr } from '@i18n/useT';
import {
  diagnosticsNative,
  type TrafficState,
} from '@platform/diagnosticsNative';
import { showToast } from '@platform/toast';
import { alert, openDialog, showDialog } from '@components/dialog/dialog';

const NOT_DONE: Record<TrafficState, string> = {
  enabled: 'diagnostics.toast_traffic_monitor_still_enabled',
  disabled: 'diagnostics.toast_traffic_monitor_still_disabled',
  unknown: 'diagnostics.toast_traffic_monitor_state_unknown',
};

let checking = false;

/** The dialog offers an action, so it waits for a fresh answer. undefined when the check was cancelled. */
async function check(): Promise<TrafficState | undefined> {
  let state: TrafficState | undefined;
  const wait = openDialog({
    message: tr('diagnostics.traffic_monitor_loading'),
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  diagnosticsNative
    .trafficMonitorState()
    .catch((): TrafficState => 'unknown')
    .then(s => {
      state = s;
      wait.close();
    });
  return (await wait.closed) === null ? state : undefined;
}

/** Resolves true when the choice was to change it. */
async function offer(on: boolean): Promise<boolean> {
  // The main button is classic's advice: keep it off.
  const pressed = await showDialog({
    icon: 'traffic_monitor',
    iconStart: true,
    title: tr(`diagnostics.dialog_traffic_${on ? 'disable' : 'enable'}_title`),
    message: tr(
      `diagnostics.dialog_traffic_${on ? 'disable' : 'enable'}_message`,
    ),
    actions: on
      ? [
          { id: 'keep', label: tr('diagnostics.dialog_keep_enabled') },
          {
            id: 'change',
            label: tr('diagnostics.dialog_disable'),
            primary: true,
          },
        ]
      : [
          { id: 'change', label: tr('common.dialog_enable') },
          {
            id: 'keep',
            label: tr('diagnostics.dialog_keep_disabled'),
            primary: true,
          },
        ],
  });
  return pressed === 'change';
}

async function change(enable: boolean) {
  showToast(
    tr(
      `diagnostics.toast_traffic_monitor_${enable ? 'enabling' : 'disabling'}`,
    ),
  );
  const { state, saved, blocked } = await diagnosticsNative.setTrafficMonitor(
    enable,
  );
  if (blocked)
    return alert({
      icon: 'warning',
      title: tr('diagnostics.dialog_traffic_blocked_title'),
      message: tr('diagnostics.dialog_traffic_blocked_message'),
      closeLabel: tr('common.dialog_ok'),
    });
  if (state !== (enable ? 'enabled' : 'disabled'))
    return showToast(tr(NOT_DONE[state]), 'error');
  if (!saved)
    showToast(tr('diagnostics.toast_traffic_monitor_persist_failed'), 'warn');
  await alert({
    icon: 'check_circle',
    title: tr(`diagnostics.dialog_traffic_status_${state}`),
    message: tr('diagnostics.dialog_traffic_reboot_message'),
    closeLabel: tr('common.dialog_ok'),
  });
}

export async function openTrafficMonitor() {
  if (checking) return;
  checking = true;
  try {
    if (!(await diagnosticsNative.hasTrafficMonitor())) return;
    const state = await check();
    if (!state) return;
    if (state === 'unknown')
      await alert({
        icon: 'warning',
        title: tr('diagnostics.dialog_traffic_cannot_check_title'),
        message: tr('diagnostics.dialog_traffic_cannot_check_message'),
        closeLabel: tr('common.dialog_ok'),
      });
    else if (await offer(state === 'enabled'))
      await change(state !== 'enabled');
  } catch (e) {
    showToast(
      tr('diagnostics.toast_failed_with_message_x', {
        error: (e as Error).message,
      }),
      'error',
    );
  } finally {
    checking = false;
  }
}
