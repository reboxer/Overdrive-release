// Car: the assistant's second page: what applying will change. Nothing has changed yet.
import React from 'react';
import { tr } from '@i18n/useT';
import type { Car, HeadUnit, Plan } from '@platform/vehicleSetupNative';
import { showDialog } from '@components/dialog/dialog';
import { modeLabel, modelLabel, say } from '../vehicleSetupText';
import { Page, Row } from './parts';

const nameIn = (cars: Car[], id: string) =>
  modelLabel(id, cars.find(c => c.id === id)?.name ?? null);

function carDetail(
  cars: Car[],
  unit: HeadUnit,
  picked: string | null,
  plan: Plan,
): string | null {
  if (picked === null)
    return unit.modelId
      ? say('row_not_listed_kept', { value: nameIn(cars, unit.modelId) })
      : say('row_not_listed');
  if (!plan.changeModel) return say('row_unchanged');
  const kwh = cars.find(c => c.id === picked)?.nominalKwh;
  return kwh ? say('row_kwh', { value: kwh.toFixed(1) }) : null;
}

function cameraDetail(unit: HeadUnit, plan: Plan): string {
  const restarts =
    plan.changeCameraMode ||
    (plan.changeModel && plan.cameraMode !== 'default') ||
    (unit.runningCameraMode !== null &&
      unit.runningCameraMode !== plan.cameraMode);
  const reason = {
    OVERRIDE: 'row_camera_chosen',
    UNSUPPORTED: 'row_camera_unsupported',
    MODEL: 'row_camera_model',
    DETECTED: plan.changeCameraMode ? 'row_camera_detected' : 'row_unchanged',
    CURRENT: plan.changeCameraMode ? 'row_camera_current' : 'row_unchanged',
    DEFAULT: plan.changeCameraMode ? 'row_camera_default' : 'row_unchanged',
  }[plan.modeSource];
  return restarts
    ? `${say(reason)} · ${say('row_camera_restart')}`
    : say(reason);
}

/** The storage line, only when there is something to say about it. */
function storageDetail(unit: HeadUnit, plan: Plan): string | null {
  if (plan.storage === 'CHECK') return say('row_storage_check');
  if (plan.storage === 'REPAIR') return say('row_storage_repair');
  return unit.storageSplit ? say('row_storage_split') : null;
}

/** The camera system chosen by hand, or null when it stays as it was. */
function askCameraMode(unit: HeadUnit, now: string): Promise<string | null> {
  const modes = [
    'default',
    'dilink4',
    // Can't run without the DiLink 5 camera library.
    ...(unit.di5CameraLibrary ? ['dilink5'] : []),
    'camera2',
    'surfacetexture',
  ];
  return showDialog({
    title: say('camera_choice_title'),
    items: modes.map(id => ({ id, label: modeLabel(id) })),
    selectedItem: now,
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  }).then(id => (id === 'cancel' ? null : id));
}

export default function Review({
  cars,
  unit,
  picked,
  plan,
  onMode,
  onBack,
  onApply,
  onCancel,
}: {
  cars: Car[];
  unit: HeadUnit;
  picked: string | null;
  plan: Plan;
  onMode: (mode: string) => void;
  onBack: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const storage = storageDetail(unit, plan);
  const changeMode = async () => {
    const mode = await askCameraMode(unit, plan.cameraMode);
    if (mode) onMode(mode);
  };
  return (
    <Page
      title={say('review_title')}
      subtitle={say('review_subtitle')}
      leave={{ label: tr('common.action_cancel'), onPress: onCancel }}
      back={{ label: say('back'), onPress: onBack }}
      next={{ label: say('apply'), onPress: onApply }}
    >
      <Row
        mark="directions_car"
        title={picked === null ? say('not_listed') : nameIn(cars, picked)}
        detail={carDetail(cars, unit, picked, plan)}
      />
      <Row
        mark="camera_probe"
        title={say('row_camera', { value: modeLabel(plan.cameraMode) })}
        detail={cameraDetail(unit, plan)}
        action={{ label: say('change'), onPress: changeMode }}
      />
      {plan.cameraMode === 'dilink5' && picked === 'shark' && (
        <Row
          mark="camera_probe"
          title={say('row_order')}
          detail={
            plan.storage === 'NONE' && unit.dilink5Mapping
              ? say('row_order_kept', { value: unit.dilink5Mapping })
              : say('row_order_auto')
          }
        />
      )}
      {!!storage && (
        <Row
          mark={plan.storage === 'NONE' ? 'warning' : 'recording_storage'}
          title={tr('diagnostics.section_daemon_storage')}
          detail={storage}
        />
      )}
    </Page>
  );
}
