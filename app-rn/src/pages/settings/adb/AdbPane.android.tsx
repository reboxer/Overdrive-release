// Car: Settings → ADB (fragment_settings_adb.xml). The connection card, automatic restore, the manual OEM
// tools and the advanced tools; OverDriveAdbSettings runs the classic checks, dialogs and steps and sends
// the state after each change.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { queries } from '@api/queries';
import { tr } from '@i18n/useT';
import { words } from '@i18n/appText';
import {
  adbNative,
  type AdbAction,
  type AdbQuestion,
  type AdbButton,
  type AdbState,
} from '@platform/adbNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { confirm } from '@components/dialog/dialog';
import Card from '@components/cards/Card';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import { paneStyles } from '@components/layout/paneStyles';

/** Asks the module's confirmation in the shared dialog and sends the answer back. */
async function ask(q: AdbQuestion | null) {
  if (!q) return;
  const ok = await confirm({
    title: words(q.title),
    message: words(q.message),
    confirmLabel: words(q.confirmLabel),
    cancelLabel: tr('common.action_cancel'),
  });
  adbNative.answer(q.token, ok);
}

/** MaterialButton, filled or OutlinedButton, full width, od_touch_standard tall. */
function Button({
  label,
  outlined,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  outlined?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  // Disabled M3: the container fades and the label is onSurface at 38%.
  const fill = outlined
    ? { borderWidth: 1, borderColor: disabled ? t.outlineVariant : t.outline }
    : {
        borderRadius: 8,
        backgroundColor: disabled ? t.surfaceContainerHighest : t.primary,
      };
  const color = outlined
    ? disabled
      ? t.onSurface
      : t.primary
    : disabled
    ? t.onSurface
    : t.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={t.ripple}
      style={[styles.button, fill]}
    >
      <Text
        style={[m3.labelLarge, { color }, disabled && styles.disabledLabel]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const STATE = ['adb'];

export default function AdbPane() {
  const t = useTheme();
  const { data: s } = useRead<AdbState>(STATE, adbNative.state, {
    every: false,
  });
  const [advanced, setAdvanced] = useState(false);

  useEffect(() => {
    const sub = adbNative.onState((now: AdbState) =>
      queries.setQueryData(STATE, now),
    );
    return () => sub.remove();
  }, []);

  const muted = { color: t.onSurfaceVariant };
  const body = (key: string, style?: object) => (
    <Text style={[m3.bodyMedium, muted, style]}>{tr(key)}</Text>
  );
  const run = (a: AdbAction) => () => adbNative.action(a).then(ask);
  const off = (b: AdbButton) => !s?.enabled[b];

  return (
    <ScrollView contentContainerStyle={paneStyles.page}>
      <Text
        accessibilityRole="header"
        style={[paneStyles.headline, { color: t.onSurface }]}
      >
        {tr('settings.section_adb')}
      </Text>
      {body('settings.adb_subtitle', styles.subtitle)}

      <Card style={styles.card}>
        <View style={styles.pad}>
          <Text
            accessibilityRole="header"
            style={[paneStyles.rowTitle, { color: t.onSurface }]}
          >
            {tr('settings.adb_connection_title')}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            style={[m3.labelLarge, styles.mt8, { color: t.onSurface }]}
          >
            {s
              ? words(s.status)
              : tr('settings.dilink5_adb_status_disconnected')}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            style={[m3.bodyMedium, styles.mt4, muted]}
          >
            {s ? words(s.summary) : tr('settings.dilink5_adb_no_attempt')}
          </Text>
        </View>
      </Card>

      {s?.permissionNoteVisible &&
        body('settings.adb_recovery_availability', styles.gap)}

      {s?.enablementVisible && (
        <>
          {s.recoveryVisible && (
            <Card style={styles.card}>
              <View style={styles.pad}>
                <Text
                  accessibilityRole="header"
                  style={[paneStyles.rowTitle, { color: t.onSurface }]}
                >
                  {tr('settings.adb_automatic_title')}
                </Text>
                <View style={styles.mt8}>
                  <M3SwitchRow
                    label={tr('settings.adb_automatic_restore')}
                    value={s.autoRestore}
                    disabled={!s.autoRestoreEnabled}
                    onChange={on => adbNative.setAutomaticRestore(on).then(ask)}
                  />
                </View>
                {body('settings.adb_automatic_description', styles.mt4)}
                {s.keysKept && body('settings.adb_keys_kept', styles.mt8)}
                <View style={styles.mt12}>
                  <Button
                    label={tr('settings.adb_recover')}
                    disabled={off('recover')}
                    onPress={run('recover')}
                  />
                </View>
                {s.cancelVisible && (
                  <View style={styles.mt8}>
                    <Button
                      outlined
                      label={tr('settings.adb_cancel_recovery')}
                      onPress={run('cancelRecovery')}
                    />
                  </View>
                )}
              </View>
            </Card>
          )}
          {s.manualVisible && (
            <Card style={styles.card}>
              <View style={styles.pad}>
                <Text
                  accessibilityRole="header"
                  style={[paneStyles.rowTitle, { color: t.onSurface }]}
                >
                  {tr('settings.adb_manual_title')}
                </Text>
                {body('settings.adb_manual_description', styles.mt8)}
                <View style={styles.mt12}>
                  <Button
                    label={tr('settings.adb_enable')}
                    disabled={off('enable')}
                    onPress={run('enable')}
                  />
                </View>
              </View>
            </Card>
          )}
        </>
      )}

      <Button
        outlined
        selected={advanced}
        label={tr(
          advanced
            ? 'settings.adb_hide_advanced'
            : 'settings.adb_advanced_tools',
        )}
        onPress={() => setAdvanced(a => !a)}
      />

      {advanced && (
        <View style={styles.mt8}>
          {body('settings.adb_advanced_description', styles.mb8)}
          <Button
            outlined
            label={tr('settings.adb_open_developer')}
            onPress={run('bydScreen')}
          />
          {s?.manualVisible &&
            (
              [
                ['developerPage', 'settings.adb_developer_page'],
                ['diagnostics', 'settings.adb_diagnostics'],
                ['restore', 'settings.adb_restore'],
                ['export', 'settings.adb_export'],
              ] as const
            ).map(([action, label]) => (
              <View key={action} style={styles.mt8}>
                <Button
                  outlined
                  label={tr(label)}
                  disabled={off(action)}
                  onPress={run(action)}
                />
              </View>
            ))}
          {s?.tlsVisible && (
            <View style={styles.mt12}>
              <M3SwitchRow
                label={tr('settings.adb_dialog_confirm')}
                value={s.dialogConfirm}
                disabled={!s.dialogConfirmEnabled}
                onChange={adbNative.setDialogAutoConfirm}
              />
              {body('settings.adb_dialog_confirm_description', styles.mt4)}
            </View>
          )}
          {s?.classicVisible && (
            <View style={styles.mt12}>
              {body('settings.dilink5_adb_classic_description')}
              <View style={styles.mt8}>
                <Button
                  outlined
                  label={tr('settings.dilink5_adb_classic_restart')}
                  disabled={off('classicRestart')}
                  onPress={run('classicRestart')}
                />
              </View>
            </View>
          )}
          <Text
            accessibilityRole="header"
            style={[paneStyles.rowTitle, styles.mt16, { color: t.onSurface }]}
          >
            {tr('settings.adb_details_title')}
          </Text>
          <Text selectable style={[m3.bodySmall, styles.mt8, muted]}>
            {s ? words(s.details) : tr('settings.dilink5_adb_no_attempt')}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: 4, marginBottom: 20 },
  card: { marginBottom: 20 },
  gap: { marginBottom: 20 },
  pad: { padding: 20 },
  button: {
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  disabledLabel: { opacity: 0.38 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mb8: { marginBottom: 8 },
});
