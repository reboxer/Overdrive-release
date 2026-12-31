// Car: the one-time invitation to try OverDrive Launcher (LauncherOptIn), on the Dashboard of a parked car, in builds
// that carry it. "Not now" and Back are final; Settings > Appearance keeps the way in.
import React from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { onIgnition } from '@platform/ignition';
import { isRemote } from '@platform/interfaceMode';
import {
  launcherNative,
  makeDefaultHome,
  type LauncherPictures,
  type LauncherReport,
} from '@platform/launcherNative';
import { onboardingNative } from '@platform/onboardingNative';
import { setupGuideNative } from '@platform/setupGuideNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import {
  dialogOpen,
  openDialog,
  subscribeDialogs,
} from '@components/dialog/dialog';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import { guideRunning, navigation, useGuide } from './guide/guide';
import { usePinLock } from './pinLock/usePinLock';

/** After the setup guide's own start and the guide that follows it. */
const RESUME_MS = 3500;
const RECHECK_MS = 800;
const DRIVING_RECHECK_MS = 60000;
const SERVICE_WAIT_MS = 60000;

const POINTS: [icon: IconName, name: string][] = [
  ['dashboard', 'data'],
  ['ac_unit', 'climate'],
  ['music_note', 'music'],
  ['directions_car', 'car'],
];

function Invitation({
  icon,
  preview,
  working = false,
}: LauncherPictures & { working?: boolean }) {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  return (
    <View>
      <View style={styles.head}>
        {icon && <Image source={{ uri: icon }} style={styles.icon} />}
        <Text
          accessibilityRole="header"
          style={[m3.headlineSmall, styles.grow, { color: t.onSurface }]}
        >
          {tr('launcher.title')}
        </Text>
      </View>
      <Text style={[m3.bodyMedium, styles.body, sub]}>
        {tr('launcher.body')}
      </Text>
      {preview && (
        <Image
          source={{ uri: preview.uri }}
          resizeMethod="resize"
          accessibilityLabel={tr('launcher.title')}
          style={[
            styles.preview,
            { aspectRatio: preview.width / preview.height },
          ]}
        />
      )}
      <View style={styles.points}>
        {POINTS.map(([name, text]) => (
          <View
            key={name}
            style={[styles.point, { backgroundColor: t.surfaceContainer }]}
          >
            <Icon name={name} size={24} color={t.primary} />
            <Text style={[m3.titleSmall, styles.grow, { color: t.onSurface }]}>
              {tr(`launcher.point_${text}`)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[m3.bodySmall, styles.note, sub]}>
        {tr(working ? 'launcher.working' : 'launcher.note')}
      </Text>
      {working && <ProgressBar indeterminate style={styles.progress} />}
    </View>
  );
}

/** Settings' own steps: on, then the default home. Returns what to say. */
async function turnOn(): Promise<'done' | 'on_not_home' | 'failed'> {
  const on = await launcherNative.request('enable').catch(() => null);
  if (!on?.ok) return 'failed';
  const home = await makeDefaultHome(on.report).catch(() => null);
  return home?.ok ? 'done' : 'on_not_home';
}

async function invite(pictures: LauncherPictures) {
  let outcome: string | undefined;
  let answered = false;
  const answer = (what: string) => {
    answered = true;
    launcherNative.answerInvite(what);
  };
  const dialog = openDialog({
    wide: true,
    backOnly: true,
    content: <Invitation {...pictures} />,
    actions: [
      { id: 'later', label: tr('launcher.not_now') },
      {
        id: 'on',
        label: tr('launcher.turn_on'),
        primary: true,
        onPress: async () => {
          answer('turn on');
          dialog.update({ content: <Invitation {...pictures} working /> });
          outcome = await turnOn();
        },
      },
    ],
  });
  // Never while driving: it closes unanswered and asks again another time.
  let driving = false;
  const stopIgnition = onIgnition(() => {
    if (answered) return;
    driving = true;
    dialog.close();
  });
  await dialog.closed;
  stopIgnition();
  if (driving) return;
  if (!answered) answer('not now');
  showToast(
    tr(`launcher.${outcome ?? 'later'}`),
    outcome === 'failed' ? 'error' : outcome ? 'success' : 'info',
  );
  if (outcome === 'done') launcherNative.openHome();
}

/** Something of the app's own is on screen, or still to be done first. */
async function inTheWay(): Promise<boolean> {
  if (
    AppState.currentState !== 'active' ||
    navigation.getCurrentRoute()?.name !== 'dashboard' ||
    guideRunning() ||
    dialogOpen() ||
    usePinLock.getState().locked !== false
  )
    return true;
  const [guide, setup] = await Promise.all([
    onboardingNative.status(),
    setupGuideNative.due(),
  ]);
  return !guide.complete || setup !== null;
}

/** Looks for a good moment until it was answered. Returns how to stop. */
export function startLauncherInvite(): (() => void) | undefined {
  if (isRemote || !launcherNative.invitePending()) return;
  let live = true;
  let showing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let unfollow: (() => void) | undefined;

  const stopFollowing = () => {
    unfollow?.();
    unfollow = undefined;
  };
  const lookIn = (ms: number) => {
    clearTimeout(timer);
    if (live && !showing) timer = setTimeout(look, ms);
  };
  const show = async () => {
    showing = true;
    const pictures = await launcherNative
      .pictures()
      .catch(() => ({ icon: null, preview: null }));
    if (live && !(await inTheWay())) await invite(pictures);
    showing = false;
    if (launcherNative.invitePending()) lookIn(DRIVING_RECHECK_MS);
    else stop();
  };
  const decide = (s: LauncherReport, since: number) => {
    // The car service can't be reached: another resume tries again rather than waiting on it here.
    if (!s.live) return Date.now() - since > SERVICE_WAIT_MS && stopFollowing();
    // It installs the launcher a little after it starts, and reports when it is done.
    const settled = s.installed && s.phase === 'idle';
    if (!s.everOn && s.bundled && !s.foreign && !settled) return;
    stopFollowing();
    if (s.everOn) {
      launcherNative.answerInvite('it was on before');
      stop();
    } else if (!s.bundled || !s.ours || s.enabled) return;
    else if (s.driving) lookIn(DRIVING_RECHECK_MS);
    else show().catch(() => (showing = false));
  };
  async function look() {
    if (unfollow || (await inTheWay().catch(() => true)) || !live) return;
    const since = Date.now();
    unfollow = launcherNative.watch(s => decide(s, since));
  }

  const soon = () => lookIn(RECHECK_MS);
  const app = AppState.addEventListener('change', state => {
    if (state === 'active') return lookIn(RESUME_MS);
    clearTimeout(timer);
    stopFollowing();
  });
  const others = [
    navigation.addListener('state', soon),
    subscribeDialogs(soon),
    useGuide.subscribe(soon),
    usePinLock.subscribe(soon),
    () => app.remove(),
  ];
  function stop() {
    live = false;
    clearTimeout(timer);
    stopFollowing();
    others.forEach(end => end());
  }
  lookIn(RESUME_MS);
  return stop;
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  icon: { width: 48, height: 48 },
  grow: { flex: 1 },
  body: { marginTop: 12 },
  preview: { width: '100%', marginTop: 16, borderRadius: 12 },
  points: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  point: {
    flexBasis: '45%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 10,
    paddingStart: 14,
    paddingEnd: 12,
    borderRadius: 8,
  },
  note: { marginTop: 16 },
  progress: { marginTop: 16, borderRadius: 2 },
});
