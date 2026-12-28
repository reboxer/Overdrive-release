// Car: the assistant's last page: runs the accepted setup's steps and shows how they go.
import React, { useEffect, useRef, useState } from 'react';
import { tr } from '@i18n/useT';
import {
  vehicleSetupNative,
  type Car,
  type Setup,
} from '@platform/vehicleSetupNative';
import { modeLabel, modelLabel, say } from '../vehicleSetupText';
import { Page, Row, type RowMark } from './parts';
import { runStep, stepsOf, type Outcome, type Step } from './steps';

type Now = Outcome['state'] | 'pending' | 'running';
type Progress = Partial<Record<Step, { state: Now; detail?: string | null }>>;

const MARKS: Record<Now, RowMark> = {
  pending: 'pending',
  running: 'running',
  done: 'check_circle',
  skipped: 'check_circle',
  failed: 'error',
  stopped: 'pending',
  // The app is about to restart: it stays as it is until then.
  restarting: 'running',
};

function stepTitle(step: Step, setup: Setup, cars: Car[]): string {
  switch (step) {
    case 'storage':
      return say(
        setup.storage === 'CHECK' ? 'step_storage_check' : 'step_storage',
      );
    case 'service':
      return say('step_service');
    case 'model': {
      const id = setup.modelId ?? '';
      return say('step_model', {
        value: modelLabel(id, cars.find(c => c.id === id)?.name ?? null),
      });
    }
    case 'camera':
      return say('step_camera', { value: modeLabel(setup.cameraMode) });
    case 'verify':
      return say('step_verify');
  }
}

/** Runs the steps in order, until one fails. */
function useSteps(setup: Setup, cars: Car[]) {
  const steps = stepsOf(setup);
  const [progress, setProgress] = useState<Progress>({});
  const [finished, setFinished] = useState(false);
  const run = useRef(0);

  const start = async (from: Step) => {
    const mine = ++run.current;
    const live = () => mine === run.current;
    const mark = (step: Step, outcome: Progress[Step]) =>
      setProgress(p => ({ ...p, [step]: outcome }));
    const left = steps.slice(steps.indexOf(from));
    left.forEach(step => mark(step, { state: 'pending' }));
    for (const step of left) {
      mark(step, { state: 'running' });
      const outcome = await runStep(step, setup, cars, live);
      if (!live()) return;
      mark(step, outcome);
      if (outcome.state !== 'done' && outcome.state !== 'skipped') return;
    }
    // Nothing is left to go on with from here, even if the app closes now.
    await vehicleSetupNative.finish(true, setup.fromGuide, setup.cameraMode);
    if (live()) setFinished(true);
  };

  useEffect(() => {
    start(steps[0]);
    return () => {
      // The newest run is the one to stop.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      run.current++;
    };
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { steps, progress, finished, start };
}

export default function Apply({
  setup,
  cars,
  onLeave,
  onDone,
}: {
  setup: Setup;
  cars: Car[];
  onLeave: () => void;
  onDone: () => void;
}) {
  const { steps, progress, finished, start } = useSteps(setup, cars);
  const failed = steps.find(s => progress[s]?.state === 'failed');
  const switching =
    progress.storage?.state === 'running' ||
    progress.storage?.state === 'restarting';

  const startService = () => {
    vehicleSetupNative.startService();
    start('service');
  };

  return (
    <Page
      title={say(finished ? 'done_title' : 'apply_title')}
      subtitle={say(finished ? 'done_subtitle' : 'apply_subtitle')}
      leave={
        finished
          ? undefined
          : {
              label: tr(
                failed ? 'common.dialog_close' : 'common.action_cancel',
              ),
              onPress: onLeave,
              disabled: switching,
            }
      }
      back={
        failed === 'service'
          ? { label: say('start_service'), onPress: startService }
          : undefined
      }
      next={
        finished
          ? { label: say('done'), onPress: onDone }
          : failed && {
              label: say('retry'),
              onPress: () => start(failed === 'verify' ? 'camera' : failed),
            }
      }
    >
      {steps.map(step => {
        const { state, detail } = progress[step] ?? { state: 'pending' };
        return (
          <Row
            key={step}
            mark={MARKS[state]}
            title={stepTitle(step, setup, cars)}
            detail={
              detail ?? (state === 'skipped' ? say('row_unchanged') : null)
            }
          />
        );
      })}
    </Page>
  );
}
