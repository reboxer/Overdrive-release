// Browser: About's "Export settings" and "Restore settings" (backup-flow.js).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { backupApi, type BackupCheck } from '@api/endpoints/configBackup';
import { tr } from '@i18n/useT';
import { saveBlob } from '@platform/downloads';
import { pickFile } from '@platform/pickFile';
import { showToast } from '@platform/toast';
import { openDialog, showDialog } from '@components/dialog/dialog';
import NoticeRows from './NoticeRows';
import { TriangleExclamationPointIcon } from '@components/icons/lucide';

/** The car takes no more. */
const MAX_BYTES = 32 * 1024 * 1024;
const PATIENCE_MS = 5 * 60_000;

const fail = (text: string) => showToast(text, 'error');
const failBecause = (what: string, why?: string) =>
  fail(
    tr('common.label_value', {
      label: tr(what),
      value: why || tr('errors.network'),
    }),
  );

function fileName(text: string): string {
  const { manifest = {} } = JSON.parse(text);
  const parts = [manifest.deviceModel, manifest.appVersion]
    .map(part => String(part ?? '').replace(/[^\w.-]/g, ''))
    .filter(Boolean);
  const day = new Date().toISOString().slice(0, 10);
  return `${['overdrive-backup', ...parts, day].join('-')}.json`;
}

export async function exportSettings(trips: boolean) {
  try {
    const { text, error } = await backupApi.export(trips, PATIENCE_MS);
    if (!text)
      return failBecause('backup.export_failed', error || tr('common.unknown'));
    saveBlob(new Blob([text], { type: 'application/json' }), fileName(text));
    showToast(tr('backup.export_done'), 'success');
  } catch {
    failBecause('backup.export_failed');
  }
}

function Warnings({ warnings }: { warnings?: string[] }) {
  if (!warnings?.length) return null;
  return (
    <View style={styles.warnings}>
      <NoticeRows
        notices={warnings.map(text => ({
          id: text,
          icon: TriangleExclamationPointIcon,
          warn: true,
          text,
        }))}
      />
    </View>
  );
}

async function restored(warnings?: string[]) {
  await showDialog({
    title: tr('backup.restored'),
    message: tr('backup.restart_hint'),
    content: <Warnings warnings={warnings} />,
    actions: [{ id: 'ok', label: tr('common.ok'), primary: true }],
  });
  window.location.reload();
}

function askToRestore(json: string, warnings?: string[]) {
  const actions = (label: string) => [
    { id: 'cancel', label: tr('common.cancel') },
    {
      id: 'restore',
      label,
      danger: true,
      onPress: async () => {
        dialog.update({ actions: actions(tr('backup.restoring')) });
        try {
          const done = await backupApi.restore(json, PATIENCE_MS);
          if (done.success) {
            restored(done.warnings);
            return true;
          }
          fail(done.message || done.error || tr('backup.restore_failed'));
        } catch {
          failBecause('backup.restore_failed');
        }
        dialog.update({ actions: actions(tr('backup.restore_confirm')) });
        return false;
      },
    },
  ];
  const dialog = openDialog({
    title: tr('backup.restore_title'),
    message: tr('backup.restore_sub'),
    content: <Warnings warnings={warnings} />,
    actions: actions(tr('backup.restore_confirm')),
  });
}

/** The file chosen last counts, when one is still being checked. */
let latest: File | null = null;

export async function restoreSettings() {
  const file = await pickFile('application/json,.json');
  if (!file) return;
  latest = file;
  if (file.size > MAX_BYTES) return fail(tr('backup.invalid_file'));
  let json: string;
  try {
    json = await file.text();
  } catch {
    return fail(tr('backup.read_failed'));
  }
  try {
    JSON.parse(json);
  } catch {
    return fail(tr('backup.invalid_file'));
  }
  let check: BackupCheck;
  try {
    check = await backupApi.preview(json, PATIENCE_MS);
  } catch {
    return fail(tr('backup.preview_failed'));
  }
  if (latest !== file) return;
  if (check.valid) askToRestore(json, check.warnings);
  else fail(check.message || tr('backup.invalid_file'));
}

const styles = StyleSheet.create({ warnings: { marginTop: 14 } });
