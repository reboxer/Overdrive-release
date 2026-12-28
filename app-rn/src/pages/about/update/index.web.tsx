// Browser: app updates (update-flow.js): the menu's check, the install with its progress, finding the car again
// afterwards, and a quiet look every six hours.
import React from 'react';
import { SignInRequired } from '@api/client';
import { getCarStatus } from '@api/endpoints/browserDashboard';
import {
  stopsService,
  updateApi,
  type UpdateCheck,
  type UpdateProgress,
  type UpdateVersion,
} from '@api/endpoints/update';
import { wait, within } from '@api/within';
import { tr } from '@i18n/useT';
import { getSession } from '@platform/auth';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';
import { openDialog, type DialogOptions } from '@components/dialog/dialog';
import {
  Catalog,
  Offer,
  Progress,
  Updated,
  UpToDate,
  type CatalogState,
  type Step,
  type Target,
} from './dialogs';
import { useUpdateMark } from './updateMark';

const POLL_MS = 1500;
/** No percent for this long: the download hangs. */
const STALLED_MS = 60_000;
const RECONNECT_MS = 5000;
const RECONNECT_TRIES = 60;
const LOOK_MS = 60_000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

const SEEN = 'upd_lastSeenVersion';
const CHECKED = 'upd_lastAutoCheck';
const NOTIFIED = 'upd_lastNotifiedVersion';
const OFFERED = 'upd_lastModalVersion';

const reason = (e: unknown) =>
  e instanceof SignInRequired ? e.message : tr('errors.network');
const failed = (what: string, error: string) =>
  showToast(tr(`update.${what}`, { error }), 'error');

type Opened = ReturnType<typeof openDialog>;
/** Only one update dialog at a time: a new one takes the place of the last. */
let shown: Opened | null = null;

function open(options: DialogOptions): Opened {
  shown?.close();
  const dialog = openDialog(options);
  shown = dialog;
  dialog.closed.then(() => {
    if (shown === dialog) shown = null;
  });
  return dialog;
}
const closeAction = () => ({ id: 'close', label: tr('common.close') });

const PHASES: Record<string, string> = {
  queued: 'update.phase_queued',
  downloading: 'update.phase_downloading',
  verifying: 'update.phase_verifying',
  stopping_daemons: 'update.phase_stopping',
  installing: 'update.phase_installing',
  error: 'update.phase_error',
};

/** Follows the install, also after its dialog was closed: the page has to load again at the end. */
async function follow(dialog: Opened, target: Target) {
  const show = (step: Step, over = false) =>
    dialog.update({
      content: <Progress target={target} step={step} />,
      actions: over ? [closeAction()] : [],
    });
  const fail = ({ error, message }: UpdateProgress) => {
    const why = error || message || tr('common.unknown');
    show({ text: tr('update.phase_error'), message: why, failed: true }, true);
    failed('install_failed', why);
  };
  const finish = async (version: string) => {
    dialog.update({ content: <Updated version={version} />, actions: [] });
    remember(SEEN, version);
    await wait(1500);
    window.location.reload();
  };

  show({ text: tr('update.starting') });
  let underway = false;
  let lost = 0;
  let downloaded = false;
  let percent: number | undefined;
  let movedAt = Date.now();
  while (lost < (underway ? 2 : 4)) {
    await wait(POLL_MS);
    const now = await updateApi.progress().catch(() => null);
    if (!now) {
      lost++;
      continue;
    }
    lost = 0;
    const { phase } = now;
    // Also what a report that is just being written reads as.
    if (!phase || phase === 'idle') continue;
    if (phase === 'error') return fail(now);
    underway ||= stopsService(phase);
    const known = now.percent !== undefined && now.percent >= 0;
    let { message } = now;
    if (phase !== 'downloading' || now.percent !== percent) {
      percent = now.percent;
      movedAt = Date.now();
    } else if (Date.now() - movedAt > STALLED_MS) {
      message = tr('update.download_stalled');
    }
    if (phase === 'downloading' && known) downloaded = now.percent! >= 100;
    show({
      text: PHASES[phase] ? tr(PHASES[phase]) : phase,
      message,
      // The later steps have no percent: the bar stays full.
      percent: known ? now.percent : downloaded ? 100 : undefined,
    });
  }

  let next = wait(0);
  for (let n = 1; n <= RECONNECT_TRIES; n++) {
    await next;
    show({
      text: tr('update.waiting_for_headunit'),
      attempt: tr('update.attempt_of', {
        n,
        total: RECONNECT_TRIES,
        remaining: ((RECONNECT_TRIES - n) * RECONNECT_MS) / 1000,
      }),
    });
    next = wait(RECONNECT_MS);
    const status = await within(RECONNECT_MS, getCarStatus).catch(() => null);
    if (!status) continue;
    const version = status.appVersion ?? '';
    if (underway) {
      // A failed install starts the old version again, and says so here. The version itself can stay the same.
      const now = await updateApi.progress().catch(() => null);
      return now?.phase === 'error' ? fail(now) : finish(version || target.to);
    }
    if (version && version !== target.from) return finish(version);
    if (version && n > 6)
      return show({ text: tr('update.version_unchanged'), failed: true }, true);
  }
  show({ text: tr('update.cannot_reach_headunit'), failed: true }, true);
}

async function start(tag?: string): Promise<boolean> {
  try {
    const answer = await updateApi.install(tag);
    if (answer.status === 'scheduled') return true;
    if (answer.error || answer.success === false)
      failed('install_rejected', answer.error || tr('common.unknown'));
    else showToast(tr('update.install_failed_start'), 'error');
  } catch (e) {
    failed('install_request_failed', reason(e));
  }
  return false;
}

async function offer(target: Target) {
  const preview = await updateApi.preview().catch(() => ({}));
  const install = (label: string) => [
    { id: 'cancel', label: tr('common.cancel') },
    {
      id: 'install',
      label,
      primary: true,
      onPress: async () => {
        dialog.update({ actions: install(tr('update.starting')) });
        if (await start(target.tag)) follow(dialog, target);
        else dialog.update({ actions });
        return false;
      },
    },
  ];
  const recommendsCar =
    !('recommendInApp' in preview) || preview.recommendInApp !== false;
  const actions = install(
    tr(recommendsCar ? 'update.install_anyway' : 'update.install'),
  );
  const dialog = open({
    content: <Offer target={target} preview={preview} />,
    actions,
  });
}

const newest = (found: UpdateCheck): Target => ({
  from: found.currentVersion ?? '',
  to: found.remoteVersion ?? '',
  notes: found.releaseNotes,
});

/** The Alpha archive: any published version can be picked. */
async function openCatalog(current: string) {
  const content = (state: CatalogState) => (
    <Catalog
      {...state}
      onPick={pick}
      onRetry={load}
      onSwitched={checkForUpdates}
    />
  );
  const pick = (v: UpdateVersion) =>
    offer({
      from: current,
      to: v.version || v.tag,
      notes: v.releaseNotes,
      tag: v.tag,
      older: v.relation === 'older',
    });
  const load = async () => {
    dialog.update({ content: content({}) });
    let state: CatalogState;
    try {
      const { versions = [], error } = await updateApi.versions();
      state = error
        ? { error: tr('update.check_failed', { error }) }
        : { versions };
    } catch (e) {
      state = { error: tr('update.check_failed', { error: reason(e) }) };
    }
    dialog.update({ content: content(state) });
  };
  const dialog = open({ actions: [closeAction()] });
  load();
}

/** The menu's "Check for Updates". */
export async function checkForUpdates() {
  if (useUpdateMark.getState().checking) return;
  shown?.close();
  useUpdateMark.setState({ checking: true });
  showToast(tr('update.checking'));
  try {
    const found = await updateApi.check();
    if (found.error) failed('check_failed', found.error);
    else if (found.channel === 'alpha') openCatalog(found.currentVersion ?? '');
    else if (found.available) await offer(newest(found));
    else
      open({
        content: (
          <UpToDate
            version={found.currentVersion ?? ''}
            onSwitched={checkForUpdates}
          />
        ),
        actions: [closeAction()],
      });
  } catch (e) {
    failed('check_failed', reason(e));
  } finally {
    useUpdateMark.setState({ checking: false });
  }
}

async function lookForUpdate(parked: boolean) {
  const found = await updateApi.check();
  if (found.error) return;
  if (found.channel !== 'braveheart') {
    const { versions = [] } = await updateApi.versions();
    const newer = versions.some(v => v.relation === 'newer');
    return useUpdateMark.setState({ mark: newer ? 'newer' : null });
  }
  useUpdateMark.setState({ mark: found.available ? 'new' : null });
  if (!found.available) return;
  const version = found.remoteVersion ?? '';
  if (remembered(NOTIFIED) !== version) {
    remember(NOTIFIED, version);
    showToast(tr('update.notify_available', { version }));
  }
  // Offered once for each version, and never while driving.
  if (parked && remembered(OFFERED) !== version && !shown) {
    remember(OFFERED, version);
    await offer(newest(found));
  }
}

async function look() {
  if (document.hidden || !(await getSession())) return;
  const status = await getCarStatus();
  const version = status.appVersion;
  if (version) {
    const before = remembered(SEEN);
    if (before && before !== version)
      showToast(tr('update.updated_to', { version }), 'success');
    remember(SEEN, version);
  }
  // A clock set back can leave a time in the future.
  const age = Date.now() - Number(remembered(CHECKED) ?? 0);
  if (age >= 0 && age < CHECK_EVERY_MS) return;
  remember(CHECKED, String(Date.now()));
  await lookForUpdate(!status.acc);
}

/** Says when the car's version changed, and looks for updates now and then. Returns how to stop. */
export function watchUpdates() {
  const run = () => {
    look().catch(() => undefined);
  };
  run();
  const timer = setInterval(run, LOOK_MS);
  document.addEventListener('visibilitychange', run);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', run);
  };
}
