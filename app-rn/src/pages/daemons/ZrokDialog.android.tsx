// Car: the Zrok enable token (DaemonsFragment.showZrokTokenDialog, dialog_zrok_token.xml), and resetting Zrok.
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { tunnelsNative } from '@platform/tunnelsNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import { DialogView } from '@components/dialog/DialogHost';

async function reset() {
  const answer = await showDialog({
    icon: 'warning',
    title: tr('daemons.dialog_zrok_reset_title'),
    message: tr('daemons.dialog_zrok_reset_message'),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'reset', label: tr('common.dialog_reset'), primary: true },
    ],
  });
  if (answer !== 'reset') return;
  showToast(tr('daemons.toast_resetting_zrok'));
  const done = await tunnelsNative.resetZrok().catch(() => null);
  if (!done) showToast(tr('daemons.toast_zrok_reset_partial'), 'warn');
  else if (done.error)
    showToast(
      tr('daemons.toast_zrok_reset_warnings', { error: done.error }),
      'warn',
    );
  else if (!done.tokenDeleted)
    showToast(tr('daemons.toast_zrok_reset_partial'), 'warn');
  else showToast(tr('daemons.toast_zrok_reset_success'), 'success');
}

export default function ZrokDialog({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    tunnelsNative
      .zrokToken()
      // Not over what was typed while it was read.
      .then(saved => live && setToken(typed => typed || saved))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const save = async () => {
    const value = token.trim();
    if (!value) {
      setError(tr('daemons.toast_token_cannot_be_empty'));
      return;
    }
    if (await tunnelsNative.saveZrokToken(value).catch(() => false)) {
      showToast(tr('daemons.toast_zrok_token_saved'), 'success');
      onClose();
    } else showToast(tr('daemons.toast_zrok_token_save_failed'), 'error');
  };

  const remove = async () => {
    if (await tunnelsNative.deleteZrokToken().catch(() => false)) {
      showToast(tr('daemons.toast_zrok_token_deleted'), 'success');
      onClose();
    } else showToast(tr('daemons.toast_zrok_token_delete_failed'), 'error');
  };

  const small = [m3.bodySmall, { color: t.onSurfaceVariant }];
  return (
    <DialogView
      visible
      wide
      bleed
      icon="link"
      iconStart
      onDismiss={onClose}
      title={tr('daemons.dialog_zrok_token_title')}
      actions={[
        {
          id: 'delete',
          label: tr('common.dialog_delete'),
          start: true,
          onPress: remove,
        },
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
          <Text
            style={[
              m3.bodyLarge,
              styles.message,
              { color: t.onSurfaceVariant },
            ]}
          >
            {tr('daemons.dialog_zrok_token_message')}
          </Text>
          <OutlinedField
            label={tr('daemons.zrok_enable_token_hint')}
            value={token}
            onChangeText={v => {
              setToken(v);
              setError(null);
            }}
            error={error}
            keyboardType="visible-password"
            mono
          />
          <Text style={[small, styles.note]}>
            {tr('daemons.zrok_token_storage_note')}
          </Text>
          <View style={[styles.line, { backgroundColor: t.outlineVariant }]} />
          <Button
            mode="outlined"
            textColor={t.error}
            style={[styles.reset, { borderColor: t.error }]}
            onPress={() => {
              onClose();
              reset();
            }}
          >
            {tr('daemons.zrok_reset_environment')}
          </Button>
          <Text style={[small, styles.resetNote]}>
            {tr('daemons.zrok_reset_environment_desc')}
          </Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  box: { padding: 24 },
  message: { marginBottom: 12 },
  note: { marginTop: 12 },
  line: { height: 1, marginTop: 20 },
  reset: { marginTop: 16, borderRadius: 20 },
  resetNote: { marginTop: 10, marginStart: 4 },
});
