// Car: Cloudflared settings (CloudflaredPaidConfig.showSettingsDialog, dialog_cloudflared_settings.xml): free or
// paid, and the paid tunnel's token. The app checks, encrypts and saves it, then restarts a running tunnel.
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { daemonsNative, type CloudflaredResult } from '@platform/daemonsNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import OutlinedField from '@components/forms/OutlinedField';
import { DialogView } from '@components/dialog/DialogHost';
import M3SwitchRow from '@components/forms/M3SwitchRow';

/** What is wrong with the token itself; shown under the field. */
const TOKEN_ERRORS: Partial<Record<CloudflaredResult, string>> = {
  TOKEN_REQUIRED: 'daemons.toast_cloudflared_token_cannot_be_empty',
  TOKEN_INVALID: 'daemons.toast_cloudflared_token_invalid',
};

export default function CloudflaredDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const t = useTheme();
  const [paid, setPaid] = useState(false);
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    daemonsNative
      .cloudflared()
      .then(c => {
        if (!live) return;
        setPaid(c.isPaid);
        setToken(c.token);
        setReady(true);
      })
      // Never save over settings that could not be read.
      .catch(() => {
        if (live)
          showToast(tr('daemons.toast_cloudflared_save_failed'), 'error');
      });
    return () => {
      live = false;
    };
  }, []);

  const save = async () => {
    const result = await daemonsNative
      .saveCloudflared(paid, token)
      .catch((): CloudflaredResult => 'SAVE_FAILED');
    const wrong = TOKEN_ERRORS[result];
    if (wrong) {
      setError(tr(wrong));
      return;
    }
    if (result === 'SAVED') {
      showToast(tr('daemons.toast_cloudflared_saved_settings'), 'success');
      onClose();
      return;
    }
    showToast(
      tr(
        result === 'ENCRYPT_FAILED'
          ? 'daemons.toast_cloudflared_encrypt_failed'
          : 'daemons.toast_cloudflared_save_failed',
      ),
      'error',
    );
  };

  const line = { backgroundColor: t.outlineVariant };
  return (
    <DialogView
      visible
      wide
      bleed
      onDismiss={onClose}
      title={tr('daemons.dialog_cloudflared_settings_title')}
      message={tr('daemons.dialog_cloudflared_settings_message')}
      actions={[
        { id: 'cancel', label: tr('common.action_cancel'), onPress: onClose },
        {
          id: 'save',
          label: tr('daemons.dialog_save'),
          primary: true,
          disabled: !ready,
          onPress: save,
        },
      ]}
      content={
        <View style={[styles.box, { backgroundColor: t.surfaceContainerHigh }]}>
          <View style={styles.row}>
            <M3SwitchRow
              large
              label={tr('daemons.cloudflare_paid_version')}
              value={paid}
              disabled={!ready}
              onChange={on => {
                setPaid(on);
                setError(null);
              }}
            />
          </View>
          <View style={[styles.line, styles.divider, line]} />
          <OutlinedField
            label={tr('daemons.cloudflared_token_hint')}
            value={token}
            onChangeText={v => {
              setToken(v);
              setError(null);
            }}
            disabled={!paid}
            error={error}
            keyboardType="visible-password"
            mono
          />
          <Text
            style={[m3.bodySmall, styles.note, { color: t.onSurfaceVariant }]}
          >
            {tr('daemons.cloudflared_token_storage_note')}
          </Text>
          <View style={[styles.line, styles.end, line]} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  box: { padding: 24 },
  row: { marginTop: 12 },
  line: { height: 1 },
  divider: { marginTop: 15, marginBottom: 15 },
  note: { marginTop: 12 },
  end: { marginTop: 20 },
});
