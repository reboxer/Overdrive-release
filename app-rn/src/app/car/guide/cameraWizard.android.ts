// Car: the guide's camera step (CameraWizardCoach): walks through the real Camera mapping dialog, saves what was
// chosen, restarts the cameras and has the pictures checked.
import { tr } from '@i18n/useT';
import {
  openCameraMapping,
  type GuidedMapping,
} from '@pages/diagnostics/cameraMapping';
import { restartCamera } from '@pages/diagnostics/cameraMapping/save';
import { onboardingNative } from '@platform/onboardingNative';
import {
  guideRunning,
  hideCard,
  wait,
  type GuideCard,
  type ShowCard,
} from './guide';

const STEPS = 7;
/** The camera service may still be starting: it is looked for this long before the dialog opens anyway. */
const SERVICE_MS = 15000;
const LOOK_EVERY_MS = 500;
/** How long the cameras are dark. */
const RESTART_MS = 10000;

const card = (
  name: string,
  step: number | undefined,
  primary?: string,
  secondary?: string,
  spot?: string,
): GuideCard => ({
  title: tr(`onboarding.camera_${name}_title`),
  body: tr(`onboarding.camera_${name}_body`),
  step: step
    ? tr('onboarding.camera_step_label', { step, total: STEPS })
    : undefined,
  primary: primary && tr(`onboarding.${primary}`),
  secondary: secondary && tr(`onboarding.${secondary}`),
  spot: spot && `cameraMapping.${spot}`,
});

/** The dialog once it is on screen; null when the cameras' settings couldn't be read. */
async function openMapping(
  wanted: () => boolean,
): Promise<GuidedMapping | null> {
  const until = Date.now() + SERVICE_MS;
  while (wanted() && Date.now() < until) {
    if (await onboardingNative.serviceRunning()) break;
    await wait(LOOK_EVERY_MS);
  }
  if (!wanted()) return null;
  const dialog = await new Promise<GuidedMapping | null>(resolve => {
    openCameraMapping(resolve).then(() => resolve(null));
  });
  if (wanted()) return dialog;
  dialog?.close();
  return null;
}

type Stop =
  | 'pano'
  | 'dashcam'
  | 'pair'
  | 'panoId'
  | 'dashcamId'
  | 'apply'
  | 'verify'
  | 'windshield';

/** Whether the cameras were set up; false when it was left. */
async function walk(show: ShowCard, dialog: GuidedMapping): Promise<boolean> {
  // Back, or the car being switched on, closes the dialog under the card.
  const ask = (c: GuideCard) =>
    Promise.race([show(c), dialog.closed.then(() => 'closed' as const)]);
  let at: Stop = 'pano';
  for (;;) {
    switch (at) {
      case 'pano': {
        const a = await ask(card('pano', 2, 'next', 'later', 'browse'));
        if (a !== 'primary') return false;
        at = 'dashcam';
        break;
      }
      case 'dashcam': {
        const a = await ask(card('dashcam', 3, 'next', 'back', 'browse'));
        if (a === 'closed') return false;
        at = a === 'primary' ? 'pair' : 'pano';
        break;
      }
      case 'pair': {
        const a = await ask(
          card(
            'pair',
            4,
            'camera_pair_primary',
            'camera_pair_secondary',
            'pair',
          ),
        );
        if (a === 'closed') return false;
        if (a === 'secondary') dialog.showIds();
        at = a === 'primary' ? 'apply' : 'panoId';
        break;
      }
      case 'panoId': {
        const a = await ask(
          card('pick', 4, 'camera_pick_primary', 'back', 'panoId'),
        );
        if (a === 'closed') return false;
        at = a === 'primary' ? 'dashcamId' : 'pair';
        break;
      }
      case 'dashcamId': {
        const a = await ask(
          card('pick_dash', 4, 'camera_save_primary', 'back', 'dashcamId'),
        );
        if (a === 'closed') return false;
        at = a === 'primary' ? 'apply' : 'pair';
        break;
      }
      case 'apply': {
        const closed = ask({ ...card('applying', 5), fills: RESTART_MS });
        // Its toast says why when one of these fails.
        const applied = (async () => {
          if (!(await dialog.save())) return false;
          const dark = wait(RESTART_MS);
          if (!(await restartCamera())) return false;
          await dark;
          return true;
        })();
        const result = await Promise.race([applied, closed]);
        if (result === 'closed') return false;
        at = result ? 'verify' : 'pair';
        break;
      }
      case 'verify': {
        const a = await ask(
          card(
            'verify',
            6,
            'camera_verify_ok',
            'camera_verify_repick',
            'browse',
          ),
        );
        if (a === 'closed') return true;
        at = a === 'primary' ? 'windshield' : 'pano';
        break;
      }
      case 'windshield': {
        if ((await onboardingNative.status()).windshieldDone) return true;
        const a = await ask(
          card(
            'windshield',
            7,
            'camera_windshield_primary',
            'camera_windshield_skip',
            'role',
          ),
        );
        if (a === 'closed') return true;
        onboardingNative.save({ windshieldDone: true });
        if (a === 'primary') {
          // Theirs to pick and save; the guide goes on once they close the dialog.
          hideCard();
          await dialog.closed;
        }
        return true;
      }
    }
  }
}

export async function setUpCameras(show: ShowCard) {
  onboardingNative.save({ cameraStep: 'IN_PROGRESS' });
  let done = false;
  const intro = await show(card('intro', 1, 'camera_intro_primary', 'later'));
  if (intro === 'primary') {
    let left = false;
    const opening = card('opening', undefined, undefined, 'later');
    const dialog = await Promise.race([
      show({ ...opening, fills: SERVICE_MS }).then(() => {
        left = true;
        return null;
      }),
      openMapping(() => !left && guideRunning()),
    ]);
    if (dialog) {
      // The next card opens anew, over the dialog.
      hideCard();
      done = await walk(show, dialog);
      dialog.close();
    }
  }
  onboardingNative.save({ cameraStep: done ? 'SAVED_OK' : 'DEFERRED' });
}
