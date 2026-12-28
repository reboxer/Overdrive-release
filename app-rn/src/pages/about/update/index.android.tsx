// Car: app updates, as MainActivity did them: one look after the start, and About's "Check for updates".
import React from 'react';
import {
  stopsService,
  updateApi,
  type UpdateProgress,
} from '@api/endpoints/update';
import { wait } from '@api/within';
import { tr } from '@i18n/useT';
import { isRemote } from '@platform/interfaceMode';
import { showToast } from '@platform/toast';
import { openDialog } from '@components/dialog/dialog';
import {
  InstallProgress,
  offerUpdate,
  pickVersion,
  type InstallStep,
} from './dialogs';

const START_AFTER_MS = 10_000;
/** The car service can still be starting. */
const START_TRIES = 6;
const POLL_MS = 1500;

/** What each phase shows; the download's own percent fills the bar from 15 to 75. */
function stepOf({ phase, percent = -1 }: UpdateProgress): InstallStep | null {
  switch (phase) {
    case 'queued':
      return {
        text: tr('about.update_step_queued'),
        icon: 'update',
        percent: 0,
      };
    case 'downloading':
      return {
        text: tr('about.update_step_downloading'),
        icon: 'arrow_down',
        percent:
          percent < 0
            ? undefined
            : 15 + Math.floor(Math.min(percent, 100) * 0.6),
      };
    case 'verifying':
      return {
        text: tr('about.update_step_verifying'),
        icon: 'check_circle',
        percent: 75,
      };
    case 'stopping_daemons':
      return {
        text: tr('about.update_step_stopping'),
        icon: 'update',
        percent: 85,
      };
    case 'installing':
      return {
        text: tr('about.update_step_installing'),
        icon: 'download_log',
        percent: percent === 100 ? 100 : 95,
      };
    default:
      // idle: the car can be ahead of its first report.
      return null;
  }
}

/** The dialog on screen. Hiding it only stops watching: the install goes on in the car service. */
let shown: ReturnType<typeof openDialog> | null = null;

function openProgress(first: InstallStep) {
  shown?.close();
  const dialog = openDialog({
    icon: 'update',
    iconStart: true,
    title: tr('about.update_progress_title'),
    wide: true,
    bleed: true,
    dismissable: false,
    content: <InstallProgress {...first} />,
    actions: [{ id: 'hide', label: tr('about.update_hide') }],
  });
  shown = dialog;
  dialog.closed.then(() => {
    if (shown === dialog) shown = null;
  });
  return {
    open: () => shown === dialog,
    show: (step: InstallStep) =>
      dialog.update({ content: <InstallProgress {...step} /> }),
    fail: (text: string) =>
      dialog.update({
        dismissable: true,
        content: <InstallProgress text={text} icon="error" failed />,
        actions: [{ id: 'ok', label: tr('common.dialog_ok'), primary: true }],
      }),
    close: dialog.close,
  };
}
type Progress = ReturnType<typeof openProgress>;

async function watch(progress: Progress, phase?: string) {
  let last = stopsService(phase);
  let lost = 0;
  while (progress.open()) {
    const now = await updateApi.progress().catch(() => null);
    if (!progress.open()) return;
    if (now) {
      lost = 0;
      last ||= stopsService(now.phase);
      if (now.phase === 'error')
        return progress.fail(
          now.error || now.message || tr('common.errors_network'),
        );
      const step = stepOf(now);
      if (step) progress.show(step);
    } else {
      lost++;
      if (last && lost >= 2) {
        progress.show(stepOf({ phase: 'installing', percent: 100 })!);
        await wait(2000);
        return progress.close();
      }
      if (lost >= 4)
        return progress.fail(tr('about.update_error_lost_headunit'));
    }
    await wait(POLL_MS);
  }
}

/** Opens the dialog of an install that is already running. */
async function watchRunning(): Promise<boolean> {
  const now = await updateApi.progress().catch(() => null);
  const step = now && stepOf(now);
  if (!step) return false;
  watch(openProgress(step), now.phase);
  return true;
}

async function install(tag?: string) {
  const progress = openProgress(stepOf({ phase: 'queued' })!);
  const answer = await updateApi.install(tag).catch(() => null);
  if (!progress.open()) return;
  if (!answer) return progress.fail(tr('about.update_error_daemon_down'));
  if (answer.status !== 'scheduled' && !answer.success) {
    // Started from the browser or Telegram in the meantime: show that one.
    const running = await updateApi.progress().catch(() => null);
    if (!progress.open()) return;
    if (!running || !stepOf(running))
      return progress.fail(
        tr('about.update_error_start_failed', {
          error: answer.error || tr('common.errors_network'),
        }),
      );
  }
  watch(progress);
}

const checkFailed = (error: string) =>
  showToast(tr('about.toast_update_check_failed', { error }), 'error');

let checking = false;

async function check() {
  if (await watchRunning()) return;
  const update = await updateApi.check();
  if (update.error) return checkFailed(update.error);
  if (update.channel === 'alpha') {
    // No single update there: any published version can be picked.
    const { versions = [], error } = await updateApi.versions();
    if (error) return checkFailed(error);
    const tag = await pickVersion(versions);
    if (tag) install(tag);
  } else if (!update.available) {
    showToast(
      tr('about.toast_app_up_to_date', {
        version: update.currentVersion ?? '',
      }),
      'success',
    );
  } else if (await offerUpdate(update)) {
    install();
  }
}

export async function checkForUpdates() {
  if (checking) return;
  checking = true;
  showToast(tr('about.toast_checking_for_updates'));
  try {
    await check();
  } catch {
    checkFailed(tr('about.update_error_daemon_down'));
  } finally {
    checking = false;
  }
}

async function look() {
  for (let i = 0; i < START_TRIES; i++) {
    await wait(START_AFTER_MS);
    const update = await updateApi.check().catch(() => null);
    if (!update) continue;
    if (update.available && !checking && !shown && (await offerUpdate(update)))
      install();
    return;
  }
}

let looked = false;

/** Once per start, and silent unless there is something to install. */
export function lookForUpdate() {
  // A new language starts the shell again.
  if (isRemote || looked) return;
  looked = true;
  look();
}
