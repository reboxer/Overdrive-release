// Car: applies an accepted vehicle setup (VehicleSetupAssistant.runStep). Every step looks at what is there first,
// so running one again, or going on after a restart, changes nothing twice.
import { words } from '@i18n/appText';
import { vehicleSetupApi } from '@api/endpoints/vehicleSetup';
import {
  vehicleSetupNative as native,
  type Car,
  type Setup,
} from '@platform/vehicleSetupNative';
import { restartCamera } from '../cameraMapping/save';
import { say } from '../vehicleSetupText';

export type Step = 'storage' | 'service' | 'model' | 'camera' | 'verify';

export interface Outcome {
  /** stopped: closed meanwhile; restarting: the app is about to restart. */
  state: 'done' | 'skipped' | 'failed' | 'stopped' | 'restarting';
  detail?: string | null;
}

/** Whether the assistant still runs these steps. */
type Live = () => boolean;

const SERVICE_MS = 150000;
const SERVICE_EVERY_MS = 2000;
const MODEL_LIMIT_MS = 120000;
const MODEL_TRIES = 8;
const PIDS_TRIES = 3;
const RESTART_MS = 120000;
const RESTART_EVERY_MS = 3000;

const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));
const failed = (key: string, args: Record<string, string> = {}): Outcome => ({
  state: 'failed',
  detail: say(`fail_${key}`, args),
});
const DONE: Outcome = { state: 'done' };
const SKIPPED: Outcome = { state: 'skipped' };
const STOPPED: Outcome = { state: 'stopped' };

async function switchStorage(storage: Setup['storage']): Promise<Outcome> {
  const { state, detail } = await native.switchStorage(storage);
  return { state, detail: detail && words(detail) };
}

export const stepsOf = (setup: Setup): Step[] => [
  ...(setup.storage === 'NONE' ? [] : ['storage' as const]),
  'service',
  ...(setup.modelId === null ? [] : ['model' as const]),
  'camera',
  'verify',
];

async function waitForService(live: Live): Promise<Outcome> {
  const until = Date.now() + SERVICE_MS;
  while (Date.now() < until) {
    if (!live()) return STOPPED;
    if (await vehicleSetupApi.running()) return DONE;
    await wait(SERVICE_EVERY_MS);
  }
  return failed('service');
}

async function setModel(
  setup: Setup,
  cars: Car[],
  live: Live,
): Promise<Outcome> {
  const { modelId } = setup;
  const isSaved = async () => (await native.saved()).modelId === modelId;
  // Sending a car resets the battery's health, so the one that is set is never sent again.
  if (modelId === null || (await isSaved())) return SKIPPED;
  const kwh = cars.find(c => c.id === modelId)?.nominalKwh ?? null;
  const until = Date.now() + MODEL_LIMIT_MS;
  for (let i = 1; ; i++) {
    if (!live()) return STOPPED;
    const reply = await vehicleSetupApi.saveModel(modelId, kwh);
    // It may have been stored although the answer got lost.
    if (reply.ok || (await isSaved())) {
      // These systems read the car when the camera starts.
      if (setup.cameraMode !== 'default') await native.setRestartOwed(true);
      return DONE;
    }
    const pause = Math.min(i * 2000, 10000);
    if (i >= MODEL_TRIES || Date.now() + pause >= until)
      return reply.error
        ? failed('model_reason', { error: reply.error })
        : failed('model');
    await wait(pause);
  }
}

async function servicePids(live: Live): Promise<string[] | null> {
  for (let i = 0; i < PIDS_TRIES && live(); i++) {
    const pids = await native.cameraPids();
    if (pids) return pids;
    await wait(1000);
  }
  return null;
}

async function switchCamera(setup: Setup, live: Live): Promise<Outcome> {
  const target = setup.cameraMode;
  const [saved, before] = await Promise.all([
    native.saved(),
    vehicleSetupApi.cameraMode(),
  ]);
  if (
    before === target &&
    (saved.cameraMode === null || saved.cameraMode === target) &&
    !saved.restartOwed
  )
    return SKIPPED;
  if (saved.cameraMode !== target) {
    if (!live()) return STOPPED;
    if (!(await vehicleSetupApi.saveCameraMode(target)))
      return failed('camera_save');
  }
  await native.setRestartOwed(true);
  const pids = await servicePids(live);
  if (!live()) return STOPPED;
  // The mode only changes when the service starts, so seeing it change proves a restart. Without that only new
  // process ids do.
  const willChange = before !== null && before !== target;
  if (!pids && !willChange) return failed('restart_unverifiable');
  restartCamera();
  const until = Date.now() + RESTART_MS;
  while (Date.now() < until) {
    await wait(RESTART_EVERY_MS);
    if (!live()) return STOPPED;
    if ((await vehicleSetupApi.cameraMode()) !== target) continue;
    const now = willChange ? null : await native.cameraPids();
    if (willChange || (now?.length && !now.some(p => pids?.includes(p)))) {
      await native.setRestartOwed(false);
      return DONE;
    }
  }
  return failed(before === target ? 'restart' : 'camera_switch');
}

async function verify(setup: Setup): Promise<Outcome> {
  const [running, mode, saved] = await Promise.all([
    vehicleSetupApi.running(),
    vehicleSetupApi.cameraMode(),
    native.saved(),
  ]);
  return running && mode === setup.cameraMode && !saved.restartOwed
    ? DONE
    : failed('camera_switch');
}

export async function runStep(
  step: Step,
  setup: Setup,
  cars: Car[],
  live: Live,
): Promise<Outcome> {
  try {
    switch (step) {
      case 'storage':
        return await switchStorage(setup.storage);
      case 'service':
        return await waitForService(live);
      case 'model':
        return await setModel(setup, cars, live);
      case 'camera':
        return await switchCamera(setup, live);
      case 'verify':
        return await verify(setup);
    }
  } catch (e) {
    return { state: 'failed', detail: (e as Error).message };
  }
}
