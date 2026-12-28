// Car: the first-start guide (OnboardingHost): access to the car service, when OverDrive runs, which car
// this is, its cameras, the Dashboard.
import { operatingModeApi } from '@api/endpoints/operatingMode';
import { tr } from '@i18n/useT';
import { isRemote } from '@platform/interfaceMode';
import {
  onboardingNative,
  type OperatingMode,
} from '@platform/onboardingNative';
import { showToast } from '@platform/toast';
import { vehicleSetupNative } from '@platform/vehicleSetupNative';
import { openVehicleSetup } from '@pages/diagnostics/vehicleSetup';
import { openSetupGuide } from '@app/car/setupGuide';
import { setUpCameras } from './cameraWizard';
import { startExpertTour } from './expertTour';
import {
  guideRunning,
  hideCard,
  navigation,
  startGuide,
  wait,
  type GuideCard,
  type ShowCard,
} from './guide';

const START_AFTER_MS = 2000;
const ACCESS_WAIT_MS = 20000;
const LOOK_EVERY_MS = 1000;

const card = (
  name: string,
  primary?: string,
  secondary?: string,
): GuideCard => ({
  title: tr(`onboarding.${name}_title`),
  body: tr(`onboarding.${name}_body`),
  primary: primary && tr(`onboarding.${primary}`),
  secondary: secondary && tr(`onboarding.${secondary}`),
});

/** Resolves once Android's debugging popup was accepted; only looks while the guide is up. */
async function accessGiven(): Promise<'given' | undefined> {
  while (guideRunning()) {
    if (await onboardingNative.authorized()) return 'given';
    await wait(LOOK_EVERY_MS);
  }
}

/** The popup is Android's own and comes up by itself: this explains it and waits. False when dismissed. */
async function askForAccess(show: ShowCard): Promise<boolean> {
  const given = accessGiven();
  for (;;) {
    const asked = await Promise.race([
      given,
      show(card('authorize', 'authorize_button', 'dismiss')),
    ]);
    if (asked === 'given') return true;
    if (asked === 'secondary') return false;
    const waited = await Promise.race([
      given,
      show(card('authorize_waiting', undefined, 'dismiss')),
      wait(ACCESS_WAIT_MS),
    ]);
    if (waited === 'given') return true;
    if (waited === 'secondary') return false;
    const again = await Promise.race([
      given,
      show(card('authorize_retry', 'authorize_retry_button', 'dismiss')),
    ]);
    if (again === 'given') return true;
    if (again === 'secondary') return false;
  }
}

/** Not waited for: the app keeps a choice the car hasn't stored and sends it again on later starts. */
async function storeMode(mode: OperatingMode) {
  // On & Off is what the car does anyway.
  onboardingNative.save(
    mode === 'onAndOff'
      ? { modeChosen: true, pendingMode: null }
      : { pendingMode: mode },
  );
  if (await operatingModeApi.save(mode))
    onboardingNative.save({ modeChosen: true, pendingMode: null });
}

async function showDashboard(show: ShowCard) {
  navigation.navigate('dashboard');
  const tiles = await show({
    ...card('dash_tiles', 'next', 'skip'),
    spot: 'dashboard.live',
  });
  if (tiles === 'primary')
    await show({ ...card('dash_chips', 'done_short'), spot: 'dashboard.chip' });
  onboardingNative.save({ dashboardDone: true });
}

async function firstRun(show: ShowCard, replay: boolean) {
  await onboardingNative.serviceRunning();
  const s = await onboardingNative.status();
  if (!s.authorized && !(await askForAccess(show))) return;
  if (!s.modeChosen) {
    const mode = await show(
      card('mode', 'mode_on_off_button', 'mode_on_only_button'),
    );
    storeMode(mode === 'primary' ? 'onAndOff' : 'onOnly');
  }
  if (!s.vehicleDone) {
    hideCard();
    if (!(await openVehicleSetup(true))) return;
  }
  // Setting up the car can have settled the cameras too.
  if (!(await onboardingNative.status()).cameraDone) await setUpCameras(show);
  if (!s.dashboardDone || replay) await showDashboard(show);
  const next = await show(card('done', 'done_primary', 'done_secondary'));
  onboardingNative.save({ complete: true });
  if (next === 'secondary') startExpertTour();
}

/** Once the app has settled: what the car has to allow, then the guide unless it was finished before. Returns how to call it off. */
export function startFirstRun(): (() => void) | undefined {
  if (isRemote) return;
  let live = true;
  const timer = setTimeout(async () => {
    await openSetupGuide();
    if (!live) return;
    // An accepted vehicle setup goes first; one that the ignition interrupted waits to be asked for.
    const setup = await vehicleSetupNative.pending().catch(() => null);
    if (setup && !setup.deferred && !(await openVehicleSetup())) return;
    const s = await onboardingNative.status().catch(() => null);
    if (s && !s.complete && !guideRunning())
      startGuide(show => firstRun(show, false));
  }, START_AFTER_MS);
  return () => {
    live = false;
    clearTimeout(timer);
  };
}

/** Forgets everything the guide knows and runs it again. */
export function replayFirstRun() {
  onboardingNative.reset();
  operatingModeApi.forgetChoice();
  startGuide(show => firstRun(show, true));
  showToast(tr('onboarding.reset_toast'));
}
