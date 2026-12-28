// Car: what the Home launcher card says and allows for a report (LauncherSettingsCard.render and showResult).
import { tr } from '@i18n/useT';
import type {
  LauncherAction,
  LauncherAnswer,
  LauncherReport,
} from '@platform/launcherNative';

const text = (name: string, args: Record<string, string | number> = {}) =>
  tr(`settings.launcher_${name}`, args);

const version = (name: string | null, code: number) =>
  text('version', { name: name ?? `${code}`, code });

export const isWorking = (s: LauncherReport) =>
  s.phase !== 'idle' && s.phase !== 'retryWait';

const time = (at: number) =>
  new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** The note under the versions, and the name of its button's text. */
export function noteOf(
  s: LauncherReport,
): { note: string; action?: string } | null {
  if (s.phase === 'installing') return { note: text('installing') };
  if (s.phase === 'checking') return { note: text('checking') };
  if (s.foreign) return { note: text('foreign') };
  if (s.phase === 'retryWait' && s.nextRetryAt > 0)
    return {
      note: text('retry_at', { time: time(s.nextRetryAt) }),
      action: 'try_again',
    };
  if (s.updateDue && s.checkRefused)
    return { note: text('refused_plain'), action: 'try_again' };
  if (s.installed && s.bundled && s.installedCode > s.bundledCode)
    return { note: text('newer') };
  if (s.updateDue && s.installed)
    return {
      note: text('update_due', {
        version: s.bundledName ?? `${s.bundledCode}`,
      }),
      action: 'update_now',
    };
  if (s.updateDue) return { note: text('not_yet'), action: 'install_now' };
  return null;
}

/** Installed, carried by the app, and the home screen now. */
export function valuesOf(s: LauncherReport | null) {
  if (!s) {
    const unknown = text('unknown');
    return { installed: unknown, bundled: unknown, home: unknown };
  }
  let installed = text('not_installed');
  if (s.phase === 'installing') installed = text('working');
  else if (s.installed) installed = version(s.installedName, s.installedCode);
  let home = s.homeLabel ?? '';
  if (s.defaultHome) home = text('home_ours');
  else if (!s.homeSet) home = text('home_unset');
  return {
    installed,
    bundled: s.bundled
      ? version(s.bundledName, s.bundledCode)
      : text('none_bundled'),
    home,
  };
}

/** Something took the home, or the launcher keeps stopping. */
export function alertOf(s: LauncherReport): string | null {
  if (s.homeTaken)
    return s.homeLabel
      ? tr('settings.home_notice_taken_text', { app: s.homeLabel })
      : tr('settings.home_notice_taken_text_unset');
  return s.homeFailing ? tr('settings.home_notice_failing_text') : null;
}

/** What went wrong; anything else is told by what was asked (LauncherResultText). */
const WHY: Record<string, string> = {
  invalid: 'too_old',
  noOtherHome: 'no_stock',
  foreign: 'foreign',
  newer: 'newer',
  unavailable: 'failed_core',
  notInstalled: 'failed_not_installed',
};
const FAILED: Partial<Record<LauncherAction, string>> = {
  enable: 'failed_on',
  disable: 'failed_off',
  makeDefault: 'failed_default',
  restore: 'failed_restore',
  check: 'failed_install',
};

export function resultOf(
  action: LauncherAction,
  { ok, failure, report: s }: LauncherAnswer,
  barOk: boolean,
): string {
  if (!ok)
    return text(
      (failure && WHY[failure]) || FAILED[action] || 'failed_generic',
    );
  const stock = s?.stockLabel ?? text('byd_home');
  switch (action) {
    case 'enable':
      return text('done_on');
    case 'disable':
      return text('done_off', { app: stock });
    case 'makeDefault':
      return text('done_default');
    case 'restore':
      return text(barOk ? 'done_restored' : 'done_restored_bar_failed', {
        app: stock,
      });
    default:
      return s?.installed && !s.updateDue && s.installedCode !== s.bundledCode
        ? text('done_installed', { version: s.installedName ?? '' })
        : text('done_checked');
  }
}
