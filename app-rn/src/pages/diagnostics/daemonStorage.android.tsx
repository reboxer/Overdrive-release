// Car: which folder the background services share with the app (ScratchRootDialog). Changing it stops them and
// restarts OverDrive; it works without any of them running.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import {
  diagnosticsNative,
  type DaemonStorage,
} from '@platform/diagnosticsNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import {
  alert,
  confirm,
  openDialog,
  showDialog,
} from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import M3SwitchRow from '@components/forms/M3SwitchRow';

const CHANGE = 'change';

function Folders({ storage }: { storage: DaemonStorage }) {
  const t = useTheme();
  const { close } = useDialogControl();
  const [on, setOn] = useState(storage.useAlternate);
  const small = { color: t.onSurfaceVariant };

  const flip = async (to: boolean) => {
    setOn(to);
    const sure = await confirm({
      title: tr('diagnostics.scratch_root_confirm_title'),
      message: tr(
        `diagnostics.scratch_root_confirm_${to ? 'enable' : 'disable'}`,
      ),
      confirmLabel: tr('diagnostics.scratch_root_restart'),
      cancelLabel: tr('common.action_cancel'),
    });
    if (sure) close(CHANGE);
    else setOn(!to);
  };

  return (
    <View>
      <Text style={[m3.bodyMedium, small]}>
        {tr('diagnostics.scratch_root_dialog_intro')}
      </Text>
      <Text
        selectable
        style={[m3.labelMedium, styles.mono, { color: t.onSurface }]}
      >
        {tr('diagnostics.scratch_root_current_folder', {
          folder: storage.folder,
        })}
      </Text>
      <View style={[styles.line, { backgroundColor: t.outlineVariant }]} />
      <M3SwitchRow
        label={tr('diagnostics.scratch_root_switch_label')}
        value={on}
        onChange={flip}
      />
      <Text style={[m3.bodySmall, styles.summary, small]}>
        {tr('diagnostics.scratch_root_switch_summary')}
      </Text>
      <Text style={[m3.labelSmall, styles.mono, small]}>
        {tr('diagnostics.scratch_root_paths', {
          standard: storage.standard,
          alternate: storage.alternate,
        })}
      </Text>
    </View>
  );
}

const failed = (reason: string) =>
  alert({
    title: tr('diagnostics.scratch_root_dialog_title'),
    message: tr('diagnostics.scratch_root_failed', { reason }),
    closeLabel: tr('common.dialog_close'),
  });

export async function showDaemonStorage() {
  const storage = await diagnosticsNative.daemonStorage();
  const pressed = await showDialog({
    title: tr('diagnostics.scratch_root_dialog_title'),
    wide: true,
    content: <Folders storage={storage} />,
    actions: [{ id: 'close', label: tr('common.dialog_close') }],
  });
  if (pressed !== CHANGE) return;
  const progress = openDialog({
    message: tr('diagnostics.scratch_root_working'),
    dismissable: false,
  });
  const reason = await diagnosticsNative
    .switchDaemonStorage(!storage.useAlternate)
    .catch(() => tr('common.error_unknown'));
  progress.close();
  if (reason === null) diagnosticsNative.restartApp();
  else await failed(reason);
}

const styles = StyleSheet.create({
  mono: { marginTop: 12, fontFamily: 'monospace' },
  line: { height: 1, marginTop: 15, marginBottom: 6 },
  summary: { marginTop: 8 },
});
