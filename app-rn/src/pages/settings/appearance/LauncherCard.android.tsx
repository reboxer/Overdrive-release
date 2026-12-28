// Car: Settings > Appearance > Home launcher (LauncherSettingsCard), in builds that carry OverDrive Launcher.
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { Button, ProgressBar } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { bydBar } from '@platform/bydBarNative';
import {
  launcherNative,
  makeDefaultHome,
  type LauncherAction,
  type LauncherReport,
} from '@platform/launcherNative';
import { useTheme } from '@theme/colors';
import { paneStyles as ps } from '@components/layout/paneStyles';
import Divider from '@components/rows/Divider';
import { SwitchCardRow } from './cardRows';
import { alertOf, isWorking, noteOf, resultOf, valuesOf } from './launcherView';

interface Result {
  text: string;
  /** When the action it tells about was recorded: a newer one hides it. */
  at: number;
  offerSettings: boolean;
}

/** Also puts BYD's bar back when the launcher that could have changed it goes. */
async function run(action: LauncherAction, before: LauncherReport | null) {
  const answer =
    action === 'makeDefault'
      ? await makeDefaultHome(before)
      : await launcherNative.request(action);
  const gone = action === 'restore' || action === 'disable';
  const barOk =
    !(answer.ok && gone && bydBar.available() && (before?.enabled ?? true)) ||
    (await bydBar.repair().catch(() => 'failed')) !== 'failed';
  return { answer, barOk };
}

function Value({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={styles.value}>
      <Text style={[ps.rowMeta, styles.grow, { color: t.onSurfaceVariant }]}>
        {tr(`settings.launcher_${label}_label`)}
      </Text>
      <Text style={[ps.rowTitle, { color: t.onSurface }]}>{value}</Text>
    </View>
  );
}

export default function LauncherCard() {
  const t = useTheme();
  const [report, setReport] = useState<LauncherReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const stop = launcherNative.watch(setReport);
    // Back from Android's home settings, or anywhere else that may have changed the home.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') launcherNative.refresh();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, []);

  const request = async (action: LauncherAction) => {
    setBusy(true);
    setResult(null);
    const done = await run(action, report).catch(() => null);
    setBusy(false);
    if (!done) return;
    const { answer, barOk } = done;
    const now = answer.report ?? report;
    setReport(now);
    setResult({
      text: resultOf(action, answer, barOk),
      at: now?.lastAt ?? 0,
      offerSettings: action === 'makeDefault' && !answer.ok && answer.reached,
    });
  };

  const s = report;
  const values = valuesOf(s);
  const note = s && noteOf(s);
  const alert = s && alertOf(s);
  const working = busy || (!!s && isWorking(s));
  const ready =
    !!s?.live && !working && !s.foreign && (s.installed || s.bundled);
  const restorable =
    !!s?.live &&
    !working &&
    !s.foreign &&
    (s.enabled || s.defaultHome || s.homeEligible || !s.homeSet);
  const shown = result && (!s?.live || s.lastAt === result.at) && result;
  const meta = [ps.rowMeta, { color: t.onSurfaceVariant }];
  const notice = [ps.rowMeta, styles.gap, { color: t.tertiary }];

  return (
    <View style={[ps.card, { backgroundColor: t.surfaceContainer }]}>
      <Text
        accessibilityRole="header"
        style={[ps.rowTitle, { color: t.onSurface }]}
      >
        {tr('settings.launcher_title')}
      </Text>
      <Text style={[meta, styles.desc]}>{tr('settings.launcher_desc')}</Text>
      {s && !s.live && (
        <Text style={notice}>{tr('settings.launcher_core_missing')}</Text>
      )}
      <View style={styles.values}>
        <Value label="installed" value={values.installed} />
        <Value label="bundled" value={values.bundled} />
        <Value label="home" value={values.home} />
      </View>
      {note && <Text style={notice}>{note.note}</Text>}
      {working && <ProgressBar indeterminate style={styles.progress} />}
      {note?.action && !working && (
        <Button
          mode="contained-tonal"
          disabled={!s?.live}
          onPress={() => request('check')}
          style={[styles.gap, styles.start]}
        >
          {tr(`settings.launcher_${note.action}`)}
        </Button>
      )}
      <View style={styles.rule}>
        <Divider />
      </View>
      <SwitchCardRow
        title={tr('settings.launcher_toggle_title')}
        meta={[
          tr(`settings.launcher_toggle_desc_${s?.enabled ? 'on' : 'off'}`),
        ]}
        value={!!s?.enabled}
        disabled={!ready}
        onChange={on => request(on ? 'enable' : 'disable')}
      />
      <Divider />
      <Text style={[meta, styles.homeDesc]}>
        {tr('settings.launcher_home_desc')}
      </Text>
      <View style={styles.buttons}>
        <Button
          mode="contained"
          disabled={!ready || (s.defaultHome && s.enabled)}
          onPress={() => request('makeDefault')}
        >
          {tr(
            s?.homeTaken
              ? 'settings.home_notice_restore'
              : 'settings.launcher_make_default',
          )}
        </Button>
        <Button
          mode="outlined"
          disabled={!restorable}
          onPress={() => request('restore')}
        >
          {tr('settings.launcher_restore')}
        </Button>
      </View>
      {shown && (
        <Text accessibilityLiveRegion="polite" style={[meta, styles.gap]}>
          {shown.text}
        </Text>
      )}
      {shown && shown.offerSettings && (
        <Button
          mode="text"
          onPress={launcherNative.openHomeSettings}
          style={styles.start}
        >
          {tr('settings.launcher_open_home_settings')}
        </Button>
      )}
      {alert && <Text style={notice}>{alert}</Text>}
      {s?.installed && !s.foreign && (
        <Button
          mode="text"
          onPress={launcherNative.openRecovery}
          style={styles.start}
        >
          {tr('settings.launcher_recovery')}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  desc: { marginTop: 1 },
  gap: { marginTop: 8 },
  start: { alignSelf: 'flex-start' },
  grow: { flex: 1 },
  values: { marginTop: 12, gap: 8 },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  progress: { marginTop: 8, borderRadius: 2 },
  rule: { marginTop: 12 },
  homeDesc: { marginTop: 12 },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
});
