// Car: Settings → Security (SettingsSecurityFragment): the PIN lock, auto-lock, the BYD service menus, the
// native vehicle profile where the head unit has one, and PIN recovery. Its dialogs are in securityDialogs;
// the pane re-reads when one saves.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { readAgain, showNow } from '@api/queries';
import { tr } from '@i18n/useT';
import { settingsNative, type SecurityState } from '@platform/settingsNative';
import { useSpot } from '@hooks/spots';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import Card from '@components/cards/Card';
import SectionLabel from '@components/cards/SectionLabel';
import { M3Switch } from '@components/forms/M3SwitchRow';
import { paneStyles } from '@components/layout/paneStyles';
import Divider from '@components/rows/Divider';
import {
  autoLockOf,
  onAutoLock,
  onChangePin,
  onCountryCode,
  onNativeActions,
  onNativeProfile,
  onToggleLock,
} from './securityDialogs';

function Row({
  icon,
  title,
  sub,
  onPress,
  end,
  spot,
}: {
  icon?: IconName;
  title: string;
  sub: string;
  onPress: () => void;
  end: React.ReactNode;
  spot?: string;
}) {
  const t = useTheme();
  const ref = useSpot(spot);
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={t.ripple}
      style={styles.row}
    >
      {icon && <Icon name={icon} size={24} color={t.primary} />}
      <View style={[styles.grow, !icon && styles.noIcon]}>
        <Text style={[m3.titleMedium, { color: t.onSurface }]}>{title}</Text>
        <Text
          style={[m3.bodyMedium, styles.mt2, { color: t.onSurfaceVariant }]}
        >
          {sub}
        </Text>
      </View>
      <View style={styles.end}>{end}</View>
    </Pressable>
  );
}

/** MaterialButton: filled, full width. */
function FilledButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={t.ripple}
      style={[styles.button, { backgroundColor: t.primary }]}
    >
      <Text style={[m3.labelLarge, { color: t.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const STATE = ['security'];

export default function SecurityPane() {
  const t = useTheme();
  const { data: s } = useRead<SecurityState>(STATE, settingsNative.security, {
    every: false,
  });
  const load = () => readAgain(STATE);
  const limits = { pinMin: s?.pinMin ?? 4, pinMax: s?.pinMax ?? 8 };
  const setAutoLock = (autoLockMs: number) =>
    showNow<SecurityState>(STATE, now => ({ ...now, autoLockMs }));

  const on = !!s?.pinEnabled;
  const chevron = (
    <Icon name="chevron_right" size={24} color={t.onSurfaceVariant} />
  );
  return (
    <ScrollView contentContainerStyle={paneStyles.page}>
      <Text style={[paneStyles.headline, { color: t.onSurface }]}>
        {tr('settings.security_title')}
      </Text>
      <Text style={[m3.bodyMedium, styles.mt4, { color: t.onSurfaceVariant }]}>
        {tr('settings.security_subtitle')}
      </Text>

      <View style={styles.mt20}>
        <SectionLabel
          under
          title={tr('settings.security_overline_lock').toUpperCase()}
        />
      </View>
      <Text style={[m3.bodyMedium, styles.mb8, { color: t.onSurfaceVariant }]}>
        {tr('settings.security_stance_body')}
      </Text>
      <Card style={styles.card}>
        <Row
          icon="security_lock"
          title={tr('settings.security_toggle_title')}
          sub={tr(
            on
              ? 'settings.security_toggle_subtitle_on'
              : 'settings.security_toggle_subtitle_off',
          )}
          onPress={() => onToggleLock(limits, load)}
          end={<M3Switch value={on} />}
          spot="security.pin"
        />
        {on && (
          <>
            <Divider inset />
            <Row
              icon="security_change"
              title={tr('settings.security_change_title')}
              sub={tr('settings.security_change_subtitle')}
              onPress={() => onChangePin(limits, load)}
              end={chevron}
            />
            <Divider inset />
            <Row
              icon="security_timer"
              title={tr('settings.security_autolock_title')}
              sub={s ? tr(autoLockOf(s.autoLockMs).label) : ''}
              onPress={() => s && onAutoLock(s.autoLockMs, setAutoLock)}
              end={chevron}
            />
          </>
        )}
      </Card>

      <SectionLabel
        under
        title={tr('settings.security_byd_tools_title').toUpperCase()}
      />
      <Card style={styles.card}>
        <View style={styles.pad}>
          <Text style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}>
            {tr('settings.security_byd_tools_description')}
          </Text>
          <FilledButton
            label={tr('settings.security_country_code_title')}
            onPress={onCountryCode}
          />
        </View>
      </Card>

      {s?.nativeAvailable && (
        <>
          <SectionLabel
            under
            title={tr('settings.native_vehicle_overline').toUpperCase()}
          />
          <Card style={styles.card}>
            <Row
              title={tr('settings.native_vehicle_profile_title')}
              sub={tr(
                s.nativeEnabled
                  ? 'settings.native_vehicle_profile_on'
                  : 'settings.native_vehicle_profile_off',
              )}
              onPress={() => onNativeProfile(load)}
              end={<M3Switch value={s.nativeEnabled} />}
            />
            {s.nativeEnabled && (
              <View style={styles.padX}>
                <FilledButton
                  label={tr('settings.native_vehicle_actions_title')}
                  onPress={onNativeActions}
                />
              </View>
            )}
          </Card>
        </>
      )}

      <SectionLabel
        under
        title={tr('settings.security_overline_recovery').toUpperCase()}
      />
      <View style={[styles.outlined, { borderColor: t.outlineVariant }]}>
        <View style={[styles.pad, styles.recovery]}>
          <View style={styles.mt2}>
            <Icon
              name="security_recovery"
              size={24}
              color={t.onSurfaceVariant}
            />
          </View>
          <View style={styles.grow}>
            <Text style={[m3.titleMedium, { color: t.onSurface }]}>
              {tr('settings.security_recovery_title')}
            </Text>
            <Text
              style={[m3.bodyMedium, styles.mt6, { color: t.onSurfaceVariant }]}
            >
              {tr('settings.security_recovery_body')}
            </Text>
            <Text
              selectable
              style={[
                styles.command,
                {
                  color: t.onSurfaceVariant,
                  backgroundColor: t.surfaceContainerHighest,
                },
              ]}
            >
              {s?.recoveryCommand ?? tr('settings.security_recovery_command')}
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 20 },
  outlined: { borderRadius: 8, borderWidth: 1 },
  pad: { padding: 20 },
  padX: { paddingHorizontal: 20, paddingBottom: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
  },
  grow: { flex: 1, marginStart: 16 },
  noIcon: { marginStart: 0 },
  end: { marginStart: 16 },
  // MaterialButton keeps 4 above and below its 40 for the touch.
  button: {
    marginTop: 12,
    marginBottom: 4,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  recovery: { flexDirection: 'row' },
  command: {
    alignSelf: 'flex-start',
    marginTop: 8,
    padding: 8,
    borderRadius: 4,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'monospace',
  },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt20: { marginTop: 20 },
  mb8: { marginBottom: 8 },
});
