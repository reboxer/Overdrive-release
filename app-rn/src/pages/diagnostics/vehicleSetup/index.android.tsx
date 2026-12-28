// Car: the vehicle setup assistant (VehicleSetupAssistant): pick the car, review what changes, apply it. An
// accepted setup is remembered until it is done, so it goes on after the restart its storage step needs.
import React, { useEffect, useState } from 'react';
import { onIgnition } from '@platform/ignition';
import {
  vehicleSetupNative,
  type Car,
  type HeadUnit,
  type PendingSetup,
  type Plan,
  type Setup,
} from '@platform/vehicleSetupNative';
import { openDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { modeLabel, modelLabel, say } from '../vehicleSetupText';
import Apply from './Apply';
import { Page } from './parts';
import PickCar, { type Picked } from './PickCar';
import Review from './Review';

const DONE = 'done';

/** Picking and reviewing; ends with the setup the user accepted. */
function Choose({
  cars,
  fromGuide,
  onAccept,
  onCancel,
}: {
  cars: Car[];
  fromGuide: boolean;
  onAccept: (setup: Setup) => void;
  onCancel: () => void;
}) {
  const [unit, setUnit] = useState<HeadUnit | null>();
  const [picked, setPicked] = useState<Picked>();
  const [mode, setMode] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  useEffect(() => {
    vehicleSetupNative.probe().then(
      u => {
        setUnit(u);
        const known = cars.find(c => c.id === (u.modelId ?? u.modelHint));
        setPicked(p => (p === undefined ? known?.id : p));
      },
      () => setUnit(null),
    );
  }, [cars]);

  if (!unit || !plan || picked === undefined) {
    const pick = (id: string | null) => {
      // A camera system chosen for one car must not carry over to another.
      if (id !== picked) setMode(null);
      setPicked(id);
    };
    return (
      <PickCar
        cars={cars}
        unit={unit}
        picked={picked}
        onPick={pick}
        onNext={async () =>
          setPlan(await vehicleSetupNative.plan(picked ?? null, mode))
        }
        onCancel={onCancel}
      />
    );
  }

  const chooseMode = async (chosen: string) => {
    setMode(chosen);
    setPlan(await vehicleSetupNative.plan(picked, chosen));
  };
  const apply = async () => {
    const setup: Setup = {
      modelId: picked,
      cameraMode: plan.cameraMode,
      storage: plan.storage,
      fromGuide,
    };
    // If it can't be remembered it still runs; it just couldn't go on after a restart.
    await vehicleSetupNative.accept(setup).catch(() => false);
    onAccept(setup);
  };
  return (
    <Review
      cars={cars}
      unit={unit}
      picked={picked}
      plan={plan}
      onMode={chooseMode}
      onBack={() => setPlan(null)}
      onApply={apply}
      onCancel={onCancel}
    />
  );
}

function Assistant({
  cars,
  pending,
  fromGuide,
  onLock,
}: {
  cars: Car[];
  pending: PendingSetup | null;
  fromGuide: boolean;
  /** From here on only the buttons close it. */
  onLock: () => void;
}) {
  const { close } = useDialogControl();
  const [setup, setSetup] = useState<Setup | null>(
    pending?.goOn ? pending : null,
  );
  const cancel = () => close(null);
  const apply = (accepted: Setup) => {
    onLock();
    setSetup(accepted);
  };

  if (setup)
    return (
      <Apply
        setup={setup}
        cars={cars}
        onLeave={cancel}
        onDone={() => close(DONE)}
      />
    );
  if (!pending)
    return (
      <Choose
        cars={cars}
        fromGuide={fromGuide}
        onAccept={apply}
        onCancel={cancel}
      />
    );
  const { modelId } = pending;
  const name =
    modelId === null
      ? say('not_listed')
      : modelLabel(modelId, cars.find(c => c.id === modelId)?.name ?? null);
  return (
    <Page
      title={say('resume_title')}
      subtitle={say('resume_subtitle', {
        car: name,
        mode: modeLabel(pending.cameraMode),
      })}
      leave={{ label: say('discard'), onPress: cancel }}
      next={{
        label: say('continue'),
        onPress: () => {
          vehicleSetupNative.goOn();
          apply(pending);
        },
      }}
    />
  );
}

let open = false;

/**
 * Opens the assistant, or the setup that hasn't finished. Resolves when it closes: false when the car was switched
 * on meanwhile, so that nothing else is put on the screen.
 */
export async function openVehicleSetup(guide = false): Promise<boolean> {
  if (open) return true;
  open = true;
  let ignition = false;
  try {
    const [pending, cars] = await Promise.all([
      vehicleSetupNative.pending(),
      vehicleSetupNative.cars().catch((): Car[] => []),
    ]);
    const fromGuide = pending?.fromGuide ?? guide;
    const dialog = openDialog({
      content: (
        <Assistant
          cars={cars}
          pending={pending}
          fromGuide={fromGuide}
          onLock={() => dialog.update({ dismissable: false })}
        />
      ),
      share: 0.86,
      backOnly: true,
      dismissable: !pending,
    });
    const stopWatching = onIgnition(() => {
      ignition = true;
      dialog.close();
    });
    const result = await dialog.closed;
    stopWatching();
    if (ignition) vehicleSetupNative.interrupt();
    else if (result !== DONE)
      await vehicleSetupNative.finish(false, fromGuide, null);
  } finally {
    open = false;
  }
  return !ignition;
}
