// Car: Settings > Appearance (fragment_settings_appearance.xml).
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  driveModeWindow,
  readAppearance,
  resetNav,
  setInterfaceFlag,
  setNavVisible,
  setTheme,
} from '@platform/appearance';
import type {
  AppearanceState,
  DriveModeWindow,
} from '@platform/appearanceTypes';
import { switchToClassic } from '@platform/interfaceMode';
import { showToast } from '@platform/toast';
import { bydBar } from '@platform/bydBarNative';
import { launcherNative } from '@platform/launcherNative';
import { refreshRail } from '@app/car/railRows';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import { M3Switch } from '@components/forms/M3SwitchRow';
import { paneStyles as ps } from '@components/layout/paneStyles';
import BarMarginsCard from './BarMarginsCard';
import BarRepairCard from './BarRepairCard';
import { SwitchCardRow } from './cardRows';
import LauncherCard from './LauncherCard';
import { pickLanguage } from './languageSheet';
import { NAV_ICONS } from './navIcons';
import ThemeTiles from './ThemeTiles';
import { tr } from '@i18n/useT';
import Divider from '@components/rows/Divider';

/** Android string names, as the classic pane. */
const DRIVE_MODE_STATUS: Record<DriveModeWindow['status'], string> = {
  OFF: 'settings.drive_mode_window_status_off',
  FLOATING: 'settings.drive_mode_window_status_floating',
  WAITING: 'settings.drive_mode_window_status_waiting',
  NEEDS_RESTART: 'settings.drive_mode_window_status_restart',
  FAILED: 'settings.drive_mode_window_status_failed',
  ERROR: 'settings.drive_mode_window_status_error',
};

const toastFailed = () =>
  showToast(tr('common.toast_failed_to_save_short'), 'error');

function DriveModeCard() {
  const t = useTheme();
  const [state, setState] = useState<{ enabled: boolean; status: string }>({
    enabled: false,
    status: '',
  });
  const [busy, setBusy] = useState(true);
  const apply = (enable?: boolean) => {
    setBusy(true);
    driveModeWindow(enable)
      .then(r =>
        setState(s => ({
          enabled: r.enabled ?? s.enabled,
          status: tr(DRIVE_MODE_STATUS[r.status]),
        })),
      )
      .finally(() => setBusy(false));
  };
  useEffect(() => apply(), []);
  return (
    <View
      style={[ps.card, styles.rowCard, { backgroundColor: t.surfaceContainer }]}
    >
      <SwitchCardRow
        title={tr('settings.drive_mode_window_title')}
        meta={[
          tr('settings.drive_mode_window_desc'),
          ...(state.status ? [state.status] : []),
        ]}
        value={state.enabled}
        disabled={busy}
        onChange={apply}
      />
    </View>
  );
}

function NavigationCard({
  app,
  onChange,
}: {
  app: AppearanceState;
  onChange: (next: AppearanceState) => void;
}) {
  const t = useTheme();
  // @integer/set_nav_columns: two columns from 840dp.
  const columns = useWindowDimensions().width >= 840 ? 2 : 1;
  // The new interface's simple rail never shows advanced rows, so their switches would do nothing.
  const simple = app.newInterface && !app.advanced;
  const pins = app.nav.filter(p => !(simple && p.advanced));
  const toggle = (key: string, visible: boolean) => {
    setNavVisible(key, visible);
    onChange({
      ...app,
      nav: app.nav.map(p => (p.key === key ? { ...p, visible } : p)),
    });
  };
  return (
    <View style={[ps.card, { backgroundColor: t.surfaceContainer }]}>
      <Text
        accessibilityRole="header"
        style={[ps.rowTitle, { color: t.onSurface }]}
      >
        {tr('settings.navigation_title')}
      </Text>
      <Text style={[ps.rowMeta, styles.navSub, { color: t.onSurfaceVariant }]}>
        {tr('settings.navigation_subtitle')}
      </Text>
      <View style={styles.grid}>
        {pins.map((p, i) => (
          <Pressable
            key={p.key}
            accessibilityRole="switch"
            accessibilityState={{ checked: p.visible }}
            accessibilityLabel={p.label}
            onPress={() => toggle(p.key, !p.visible)}
            android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
            style={[
              styles.navRow,
              { borderBottomColor: t.outlineVariant },
              columns === 2 && (i % 2 ? styles.halfEnd : styles.halfStart),
            ]}
          >
            <Icon
              name={NAV_ICONS[p.key] ?? 'dashboard'}
              size={20}
              color={t.onSurfaceVariant}
            />
            <Text
              numberOfLines={2}
              style={[styles.navLabel, { color: t.onSurface }]}
            >
              {p.label}
            </Text>
            <M3Switch value={p.visible} />
          </Pressable>
        ))}
      </View>
      <View style={styles.navFooter}>
        <Text style={[ps.rowMeta, styles.grow, { color: t.onSurfaceVariant }]}>
          {tr('settings.navigation_fixed_hint')}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            resetNav();
            onChange(readAppearance());
            showToast(tr('settings.navigation_reset_done'), 'success');
          }}
          android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
          style={styles.textButton}
        >
          <Text style={[styles.textButtonLabel, { color: t.primary }]}>
            {tr('settings.navigation_reset')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function AppearancePane() {
  const t = useTheme();
  const [app, setShown] = useState<AppearanceState>(readAppearance);
  const setApp = (next: AppearanceState) => {
    setShown(next);
    refreshRail(next);
  };
  const sub = { color: t.onSurfaceVariant };

  const saveFlag = (key: 'newInterface' | 'advanced', on: boolean) => {
    const before = app;
    setApp({ ...app, [key]: on });
    setInterfaceFlag(key, on).catch(() => {
      setApp(before);
      toastFailed();
    });
  };

  return (
    <ScrollView contentContainerStyle={ps.page}>
      <Text
        accessibilityRole="header"
        style={[ps.title, { color: t.onSurface }]}
      >
        {tr('settings.section_appearance')}
      </Text>
      <Text style={[ps.lede, sub]}>{tr('settings.appearance_subtitle')}</Text>

      <View
        style={[
          ps.card,
          styles.rowCard,
          { backgroundColor: t.surfaceContainer },
        ]}
      >
        <SwitchCardRow
          title={tr('settings.new_interface_title')}
          meta={[tr('settings.new_interface_desc')]}
          value={app.newInterface}
          onChange={on => saveFlag('newInterface', on)}
        />
        {app.newInterface && (
          <>
            <Divider />
            <SwitchCardRow
              title={tr('settings.show_advanced_title')}
              meta={[tr('settings.show_advanced_desc')]}
              value={app.advanced}
              onChange={on => saveFlag('advanced', on)}
            />
          </>
        )}
        <Divider />
        <SwitchCardRow
          title={tr('about.settings_react_native_title')}
          meta={[tr('about.settings_react_native_desc')]}
          value
          onChange={switchToClassic}
        />
      </View>

      <ThemeTiles
        value={app.theme}
        onChange={theme => {
          setApp({ ...app, theme });
          setTheme(theme);
        }}
      />

      <Pressable
        accessibilityRole="button"
        onPress={pickLanguage}
        android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
        style={[
          ps.card,
          styles.rowCard,
          { backgroundColor: t.surfaceContainer },
        ]}
      >
        <View style={styles.linkRow}>
          <Icon name="language" size={24} color={t.onSurfaceVariant} />
          <View style={styles.linkCopy}>
            <Text style={[ps.rowTitle, { color: t.onSurface }]}>
              {tr('settings.language_card_title')}
            </Text>
            <View style={styles.metaLine}>
              <Text numberOfLines={1} style={[ps.rowMeta, sub]}>
                {app.language ?? tr('settings.theme_auto').split('(')[0].trim()}
              </Text>
              <View
                style={[styles.dot, { backgroundColor: t.onSurfaceVariant }]}
              />
              <Text numberOfLines={1} style={[ps.rowMeta, styles.grow, sub]}>
                {tr('settings.language_count_format', { n: app.languageCount })}
              </Text>
            </View>
          </View>
          <Icon name="chevron_right" size={24} color={t.onSurfaceVariant} />
        </View>
      </Pressable>

      {app.driveModeWindow && <DriveModeCard />}

      {launcherNative.carried() && <LauncherCard />}
      {bydBar.available() && (
        <>
          <BarRepairCard />
          <BarMarginsCard />
        </>
      )}

      <NavigationCard app={app} onChange={setApp} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rowCard: { paddingVertical: 2 },
  linkRow: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  linkCopy: { flex: 1, marginHorizontal: 14 },
  metaLine: { flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  dot: { width: 4, height: 4, borderRadius: 2, marginHorizontal: 6 },
  grow: { flex: 1 },
  navSub: { marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  navRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 4,
    borderBottomWidth: 1,
  },
  halfStart: { width: '50%', paddingEnd: 8 },
  halfEnd: { width: '50%', paddingStart: 8 },
  navLabel: {
    flex: 1,
    marginHorizontal: 12,
    fontSize: 14,
    lineHeight: 20,
    ...medium,
  },
  navFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  textButton: {
    minHeight: 48,
    marginStart: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 20,
  },
  textButtonLabel: { fontSize: 14, letterSpacing: 0.1, ...medium },
});
