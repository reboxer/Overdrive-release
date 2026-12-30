// Car: "Getting Started" (SetupGuideDialog): what the car has to allow after an install or an update.
import React, { useEffect } from 'react';
import {
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { tr } from '@i18n/useT';
import { openTrafficMonitor } from '@pages/diagnostics/trafficMonitor';
import { pickLanguage } from '@pages/settings/appearance/languageSheet';
import {
  setupGuideNative,
  type SetupGuideInfo,
} from '@platform/setupGuideNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { dialogOpen, showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { DialogButton } from '@components/dialog/dialogLook';
import Icon from '@components/icons/Icon';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import { guideRunning, navigation } from '@app/car/guide/guide';
import { usePinLock } from '@app/car/pinLock/usePinLock';
import { StepCard, Tip } from './parts';

type Shown = Omit<SetupGuideInfo, 'autoStart'> & {
  autoStart: SetupGuideInfo['autoStart'] | 'busy';
  /** Why the last try failed (DiLink 5). */
  failure: string | null;
};
/** Outside the dialog: a new language builds that again, and what was done has to stay done. */
const useGuideState = create<Shown>(() => ({
  updatedTo: null,
  autoStart: 'open',
  reapply: null,
  overlay: false,
  diLink5: false,
  failure: null,
}));
const set = useGuideState.setState;

async function enableAutoStart() {
  set({ autoStart: 'busy' });
  const { ok, reason } = await setupGuideNative
    .enableAutoStart()
    .catch(() => ({ ok: false, reason: null }));
  const { diLink5 } = useGuideState.getState();
  set({
    autoStart: ok ? 'done' : 'open',
    failure: !ok && diLink5 ? reason ?? 'unknown' : null,
  });
  if (!ok)
    showToast(
      tr(`setup_guide.autostart_failed${diLink5 ? '_di5' : ''}`),
      'error',
    );
}

function setReapply(on: boolean) {
  set({ reapply: on });
  setupGuideNative.setReapply(on);
  // Doing it again is of no use before it was done once.
  if (on && useGuideState.getState().autoStart === 'open') enableAutoStart();
}

function AutoStartStep() {
  const t = useTheme();
  const { state, reapply, diLink5, failure } = useGuideState(
    useShallow(s => ({
      state: s.autoStart,
      reapply: s.reapply,
      diLink5: s.diLink5,
      failure: s.failure,
    })),
  );

  const car = diLink5 ? '_di5' : '';
  const todo = failure
    ? tr('setup_guide.autostart_failed_body_di5', { reason: failure })
    : tr(`setup_guide.autostart_body${car}`);
  const bodies = {
    open: todo,
    busy: todo,
    done: tr('setup_guide.autostart_enabled'),
    notNeeded: tr('setup_guide.autostart_not_needed'),
  };
  return (
    <StepCard
      number="setup_guide.step_two_label"
      title={`setup_guide.autostart_title${car}`}
      body={bodies[state]}
      done={state === 'done' || state === 'notNeeded'}
      button={
        state === 'busy'
          ? 'setup_guide.autostart_enabling'
          : failure
          ? 'setup_guide.autostart_retry_di5'
          : `setup_guide.autostart_button${car}`
      }
      busy={state === 'busy'}
      onPress={enableAutoStart}
    >
      {reapply !== null && (
        <View style={styles.reapply}>
          <M3SwitchRow
            label={tr('setup_guide.autostart_reapply')}
            value={reapply}
            onChange={setReapply}
          />
          <Text
            style={[m3.bodySmall, styles.hint, { color: t.onSurfaceVariant }]}
          >
            {tr('setup_guide.autostart_reapply_hint')}
          </Text>
        </View>
      )}
    </StepCard>
  );
}

function OverlayStep() {
  const allowed = useGuideState(s => s.overlay);
  // It is allowed in the car's settings: look again on the way back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', now => {
      if (now === 'active')
        setupGuideNative.overlayAllowed().then(
          overlay => set({ overlay }),
          () => undefined,
        );
    });
    return () => sub.remove();
  }, []);
  return (
    <StepCard
      number="setup_guide.step_three_label"
      title="setup_guide.overlay_title"
      body={
        allowed
          ? tr('setup_guide.overlay_already_granted')
          : tr('setup_guide.overlay_body')
      }
      done={allowed}
      button="setup_guide.overlay_button"
      onPress={setupGuideNative.openOverlaySettings}
    />
  );
}

function SetupGuide() {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const { close } = useDialogControl();
  const updatedTo = useGuideState(s => s.updatedTo);
  // The language can be changed from here.
  useTranslation();
  const finish = () => {
    setupGuideNative.finish();
    close('done');
  };
  const openDiagnostics = () => {
    navigation.navigate('diagnostics');
    close(null);
  };
  return (
    <ScrollView
      style={{
        maxHeight: height - INSETS,
        backgroundColor: t.surfaceContainerHigh,
      }}
      contentContainerStyle={styles.page}
    >
      <Text
        accessibilityRole="header"
        style={[m3.headlineSmall, { color: t.onSurface }]}
      >
        {tr('setup_guide.guide_title')}
      </Text>
      <Text
        style={[m3.bodyMedium, styles.subtitle, { color: t.onSurfaceVariant }]}
      >
        {tr('setup_guide.guide_subtitle')}
      </Text>
      {updatedTo !== null && (
        <View
          style={[
            styles.banner,
            { backgroundColor: t.surfaceContainerHighest },
          ]}
        >
          <Icon name="update" color={t.primary} />
          <Text
            style={[m3.bodySmall, styles.flex, { color: t.onSurfaceVariant }]}
          >
            {tr('setup_guide.version_banner', { version: updatedTo })}
          </Text>
        </View>
      )}
      <View style={styles.steps}>
        {/* Done from the start: following the car's language is a fine choice. */}
        <StepCard
          number="setup_guide.step_one_label"
          title="setup_guide.language_title"
          body={tr('setup_guide.language_body')}
          done
          button="setup_guide.language_button"
          keepButton
          onPress={pickLanguage}
        />
        <AutoStartStep />
        <OverlayStep />
      </View>
      <View style={[styles.line, { backgroundColor: t.outlineVariant }]} />
      <Text
        style={[m3.labelMedium, styles.tips, { color: t.onSurfaceVariant }]}
      >
        {tr('setup_guide.tips_header')}
      </Text>
      <Tip
        icon="traffic_monitor"
        title="setup_guide.traffic_title"
        body="setup_guide.traffic_body"
        button="setup_guide.traffic_button"
        onPress={openTrafficMonitor}
      />
      <Tip
        icon="camera_probe"
        title="setup_guide.camera_fix_title"
        body="setup_guide.camera_fix_body"
        button="rail.diagnostics"
        leaves
        onPress={openDiagnostics}
      />
      <View style={styles.actions}>
        <DialogButton
          label={tr('onboarding.action_remind_me_later')}
          onPress={() => close(null)}
        />
        <DialogButton
          label={tr('onboarding.action_done')}
          primary
          onPress={finish}
        />
      </View>
    </ScrollView>
  );
}

/** What a MaterialAlertDialog keeps free above and below, less the system bars. */
const INSETS = 146;

let open: Promise<unknown> | undefined;
let later: ReturnType<typeof setTimeout> | undefined;
const LOOK_AGAIN_MS = 5000;

const inTheWay = () =>
  AppState.currentState !== 'active' ||
  guideRunning() ||
  dialogOpen() ||
  usePinLock.getState().locked !== false;

/** While the app may do the step by itself nothing waits for this, and it can still turn out to be due. */
function lookLater() {
  clearTimeout(later);
  later = setTimeout(
    () => (inTheWay() ? lookLater() : openSetupGuide()),
    LOOK_AGAIN_MS,
  );
}

async function show() {
  const info = await setupGuideNative.due();
  if (!info) return;
  if ('waiting' in info) return lookLater();
  set({ ...info, failure: null });
  await showDialog({ content: <SetupGuide />, share: 0.68 });
}

/** Resolves once it is closed, or right away when it isn't due. "Remind me later" brings it back on the next start. */
export function openSetupGuide(): Promise<unknown> {
  // A new language starts the shell again while it is open.
  open ??= show()
    .catch(() => undefined)
    .finally(() => {
      open = undefined;
    });
  return open;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 20 },
  subtitle: { marginTop: 6 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
  },
  steps: { marginTop: 20, gap: 10 },
  reapply: { marginTop: 8 },
  hint: { marginTop: 2 },
  line: { height: 1, marginTop: 24 },
  tips: { marginTop: 16, letterSpacing: 0.96, textTransform: 'uppercase' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    marginTop: 24,
    marginEnd: -4,
    rowGap: 8,
  },
});
