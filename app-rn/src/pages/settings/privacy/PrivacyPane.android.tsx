// Car: Settings → Privacy & data (SettingsPrivacyFragment): the on-device stance, clips on disk, the log level,
// screenshot privacy and the Reset data dialog.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { queries } from '@api/queries';
import { tr } from '@i18n/useT';
import { carSizeText } from '@i18n/bytes';
import { num } from '@i18n/number';
import {
  settingsNative,
  type ClipStorage,
  type LogLevel,
} from '@platform/settingsNative';
import { showToast } from '@platform/toast';
import { setPrivacy } from '@hooks/carSettings';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import Card from '@components/cards/Card';
import SectionLabel from '@components/cards/SectionLabel';
import SegmentedButtons from '@components/buttons/SegmentedButtons';
import { M3Switch } from '@components/forms/M3SwitchRow';
import { paneStyles } from '@components/layout/paneStyles';
import DebugCard from './DebugCard';
import { resetData } from './resetData';

const LEVELS: LogLevel[] = ['DEBUG', 'INFO', 'WARN', 'ERROR'];

function StorageRow({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  const t = useTheme();
  return (
    <View style={styles.storageRow}>
      <Icon name={icon} size={24} color={t.primary} />
      <Text style={[m3.bodyMedium, styles.grow, { color: t.onSurfaceVariant }]}>
        {label}
      </Text>
      <Text style={[m3.titleMedium, { color: t.onSurface }]}>{value}</Text>
    </View>
  );
}

const LEVEL = ['logLevel'];
function LogLevelCard() {
  const t = useTheme();
  // The website can change it too.
  const { data, again } = useRead(LEVEL, settingsNative.logLevel, {
    every: false,
  });
  const level: LogLevel = data ?? 'INFO';
  const key = level.toLowerCase();
  const note =
    level === 'DEBUG'
      ? 'settings.privacy_log_level_note_verbose'
      : level === 'INFO'
      ? null
      : 'settings.privacy_log_level_note_quiet';
  return (
    <Card style={styles.card}>
      <View style={styles.pad}>
        <View style={styles.titleRow}>
          <Icon name="console" size={24} color={t.primary} />
          <Text style={[m3.titleMedium, styles.grow, { color: t.onSurface }]}>
            {tr('settings.privacy_log_level_label')}
          </Text>
        </View>
        <View style={styles.mt12}>
          <SegmentedButtons
            options={LEVELS.map(l => ({
              key: l,
              label: tr(`settings.privacy_log_level_${l.toLowerCase()}`),
            }))}
            value={level}
            onChange={async l => {
              queries.setQueryData(LEVEL, l);
              if (await settingsNative.setLogLevel(l)) return;
              showToast(tr('common.toast_failed_to_save_short'), 'error');
              again();
            }}
          />
        </View>
        <Text
          style={[m3.bodyMedium, styles.mt12, { color: t.onSurfaceVariant }]}
        >
          {tr(`settings.privacy_log_level_${key}_desc`)}
        </Text>
        {note && (
          <Text style={[m3.bodyMedium, styles.mt8, { color: t.tertiary }]}>
            {tr(note)}
          </Text>
        )}
      </View>
    </Card>
  );
}

function ScreenshotCard() {
  const t = useTheme();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    settingsNative
      .screenshotPrivacy()
      .then(setOn)
      .catch(() => undefined)
      .finally(() => setBusy(false));
  }, []);
  const toggle = () => {
    if (busy) return;
    const next = !on;
    setOn(next);
    setBusy(true);
    settingsNative
      .setScreenshotPrivacy(next)
      .then(saved => {
        setOn(saved);
        setPrivacy(saved);
      })
      .catch(() => setOn(!next))
      .finally(() => setBusy(false));
  };
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        onPress={toggle}
        android_ripple={t.ripple}
        style={[styles.pad, styles.switchRow]}
      >
        <Icon name="security_lock" size={24} color={t.primary} />
        <View style={styles.grow}>
          <Text style={[m3.titleMedium, { color: t.onSurface }]}>
            {tr('settings.screenshot_privacy_title')}
          </Text>
          <Text
            style={[m3.bodyMedium, styles.mt6, { color: t.onSurfaceVariant }]}
          >
            {tr('settings.screenshot_privacy_body')}
          </Text>
        </View>
        <View style={styles.switchGap}>
          <M3Switch value={on} />
        </View>
      </Pressable>
    </Card>
  );
}

function ResetCard() {
  const t = useTheme();
  return (
    <View style={[styles.resetCard, { backgroundColor: t.errorContainer }]}>
      <View style={styles.titleRow}>
        <Icon name="delete" size={24} color={t.onErrorContainer} />
        <Text
          style={[m3.titleMedium, styles.grow16, { color: t.onErrorContainer }]}
        >
          {tr('settings.action_reset_data')}
        </Text>
      </View>
      <Text
        style={[
          m3.bodyMedium,
          styles.mt8,
          styles.soft,
          { color: t.onErrorContainer },
        ]}
      >
        {tr('settings.privacy_reset_subtitle')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={resetData}
        android_ripple={t.ripple}
        style={[styles.resetBtn, { borderColor: t.error }]}
      >
        <Icon name="delete" size={18} color={t.error} />
        <Text style={[m3.labelLarge, { color: t.error }]}>
          {tr('settings.action_reset_data')}
        </Text>
      </Pressable>
    </View>
  );
}

export default function PrivacyPane() {
  const t = useTheme();
  const unavailable = tr('settings.privacy_storage_unavailable');
  // Clips deleted elsewhere show up when the app comes back.
  const { data: storage } = useRead<ClipStorage | null>(
    ['clipStorage', 'privacy'],
    settingsNative.privacyStorage,
    { every: false },
  );
  return (
    <ScrollView contentContainerStyle={paneStyles.page}>
      <Text style={[paneStyles.headline, { color: t.onSurface }]}>
        {tr('settings.privacy_title')}
      </Text>
      <Text style={[m3.bodyMedium, styles.lede, { color: t.onSurfaceVariant }]}>
        {tr('settings.privacy_body')}
      </Text>

      <Card style={styles.card}>
        <View style={[styles.pad, styles.stance]}>
          <View style={styles.mt2}>
            <Icon name="check" size={24} color={t.primary} />
          </View>
          <View style={styles.grow16}>
            <Text style={[m3.titleMedium, { color: t.onSurface }]}>
              {tr('settings.privacy_stance_title')}
            </Text>
            <Text
              style={[m3.bodyMedium, styles.mt6, { color: t.onSurfaceVariant }]}
            >
              {tr('settings.privacy_stance_body')}
            </Text>
          </View>
        </View>
      </Card>

      <SectionLabel
        under
        title={tr('settings.privacy_overline_storage').toUpperCase()}
      />
      <Card style={styles.card}>
        <View style={styles.pad}>
          <StorageRow
            icon="recording"
            label={tr('settings.privacy_storage_clips_label')}
            value={
              storage
                ? tr(
                    storage.clips === 1
                      ? 'settings.privacy_storage_count'
                      : 'settings.privacy_storage_count_plural',
                    { n: num(storage.clips) },
                  )
                : unavailable
            }
          />
          <View
            style={[styles.divider, { backgroundColor: t.outlineVariant }]}
          />
          <StorageRow
            icon="dashboard"
            label={tr('settings.privacy_storage_size_label')}
            value={storage ? carSizeText(storage.bytes) : unavailable}
          />
        </View>
      </Card>

      <SectionLabel
        under
        title={tr('settings.privacy_overline_diagnostics').toUpperCase()}
      />
      <LogLevelCard />

      <SectionLabel
        under
        title={tr('settings.privacy_overline_developer_tools').toUpperCase()}
      />
      <ScreenshotCard />

      <SectionLabel
        under
        title={tr('settings.privacy_overline_reset').toUpperCase()}
      />
      <DebugCard />
      <ResetCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  lede: { marginTop: 4, marginBottom: 20 },
  card: { marginBottom: 20 },
  pad: { padding: 20 },
  stance: { flexDirection: 'row' },
  storageRow: { flexDirection: 'row', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, marginStart: 14 },
  grow16: { flex: 1, marginStart: 16 },
  switchGap: { marginStart: 16 },
  divider: { height: 1, marginVertical: 14 },
  mt2: { marginTop: 2 },
  mt6: { marginTop: 6 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  soft: { opacity: 0.85 },
  resetCard: { borderRadius: 8, padding: 20 },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginTop: 20,
    height: 40,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
  },
});
