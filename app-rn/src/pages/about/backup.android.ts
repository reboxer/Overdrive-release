// Car: About's "Export settings" and "Restore settings".
import { backupApi, type RestoreResult } from '@api/endpoints/configBackup';
import { tr } from '@i18n/useT';
import { pickBackup, readBackup, saveBackup } from '@platform/backupFiles';
import { showToast } from '@platform/toast';
import { alert, confirm, showDialog } from '@components/dialog/dialog';

const fail = (name: string) => showToast(tr(name), 'error');

export async function exportSettings() {
  const choice = await showDialog({
    title: tr('about.settings_backup_export_title'),
    message: tr('about.settings_backup_trips_prompt'),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel'), start: true },
      { id: 'settings', label: tr('about.settings_backup_settings_only') },
      {
        id: 'trips',
        label: tr('about.settings_backup_with_trips'),
        primary: true,
      },
    ],
  });
  if (choice !== 'settings' && choice !== 'trips') return;
  showToast(tr('about.settings_backup_exporting'));
  let text: string | undefined;
  try {
    ({ text } = await backupApi.export(choice === 'trips'));
  } catch {
    return fail('about.settings_backup_daemon_down');
  }
  if (!text) return fail('about.settings_backup_export_failed');
  const { status, path } = await saveBackup(text);
  if (status === 'failed') return fail('about.settings_backup_save_failed');
  if (status === 'saved')
    showToast(
      path
        ? tr('about.settings_backup_saved_to', { path })
        : tr('about.settings_backup_saved'),
      'success',
    );
}

/** The chosen file's text; null when none was chosen, or once the reason was shown. */
async function chooseBackup(): Promise<string | null> {
  let picked = await pickBackup();
  if (picked.status === 'list') {
    if (!picked.files.length) {
      await alert({
        title: tr('about.settings_backup_import_title'),
        message: tr('about.settings_backup_no_files', {
          folder: picked.folder,
        }),
        closeLabel: tr('common.dialog_ok'),
      });
      return null;
    }
    const path = await showDialog({
      title: tr('about.settings_backup_pick_file'),
      items: picked.files.map(f => ({ id: f.path, label: f.label })),
      actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
    });
    if (!path || path === 'cancel') return null;
    picked = await readBackup(path);
  }
  if (picked.status === 'cancelled') return null;
  if (picked.status === 'read' && picked.text.trim()) {
    if (isBackup(picked.text)) return picked.text;
  } else if (picked.status !== 'invalid') {
    fail('about.settings_backup_read_failed');
    return null;
  }
  fail('about.settings_backup_invalid_file');
  return null;
}

function isBackup(text: string): boolean {
  try {
    const { manifest } = JSON.parse(text);
    return !!manifest && typeof manifest === 'object';
  } catch {
    return false;
  }
}

export async function restoreSettings() {
  const text = await chooseBackup();
  if (!text) return;
  const sure = await confirm({
    title: tr('about.settings_backup_restore_confirm_title'),
    message: tr('about.settings_backup_restore_confirm_msg'),
    confirmLabel: tr('about.settings_backup_restore_confirm_btn'),
    cancelLabel: tr('common.action_cancel'),
  });
  if (!sure) return;
  showToast(tr('about.settings_backup_restoring'));
  let done: RestoreResult;
  try {
    done = await backupApi.restore(text);
  } catch {
    return fail('about.settings_backup_daemon_down');
  }
  if (!done.success)
    return showToast(
      done.message || done.error || tr('about.settings_backup_restore_failed'),
      'error',
    );
  showToast(done.message || tr('about.settings_backup_restored'), 'success');
  // Running services read most settings only when they start.
  const warnings = (done.warnings ?? []).filter(Boolean).map(w => `\n• ${w}`);
  await alert({
    title: tr('about.settings_backup_restored'),
    message: [
      tr('about.settings_backup_restart_hint'),
      ...(warnings.length ? ['\n', ...warnings] : []),
    ].join(''),
    closeLabel: tr('common.dialog_ok'),
  });
}
