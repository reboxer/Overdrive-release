// Car: what the Vehicle setup card, its report and the assistant say (VehicleSetupCard).
import { tr } from '@i18n/useT';
import type { VehicleSetup } from '@platform/diagnosticsNative';
import type { Dot } from './HealthTiles';

export const say = (key: string, args: Record<string, string> = {}) =>
  tr(`diagnostics.vehicle_setup_${key}`, args);

export function modeLabel(mode: string | null): string {
  if (mode === 'surfacetexture')
    return tr('diagnostics.camera_mode_option_surfacetexture');
  return say(
    mode === 'dilink4' || mode === 'dilink5' || mode === 'camera2'
      ? `mode_${mode}`
      : 'mode_default',
  );
}

export const modelLabel = (id: string, name: string | null) =>
  id.toLowerCase().replace(/[^a-z0-9]/g, '') === 'seagull'
    ? tr('dashboard.vehicle_model_seagull')
    : name ?? id;

export function detectedLine(s: VehicleSetup): string {
  let text = say(`platform_${s.platform.toLowerCase()}`);
  if (s.confidence === 'LOW' && s.platform !== 'UNKNOWN')
    text = say('unconfirmed', { value: text });
  if (s.modelHint) text += ` · ${modelLabel(s.modelHint, s.modelHintName)}`;
  else if (s.sharedFirmwareFamily && !s.modelId)
    text = say('shared_firmware', { value: text });
  return say('detected', { value: text });
}

export function configuredLine(s: VehicleSetup): string {
  const configured = s.configuredCameraMode ?? s.appActiveCameraMode;
  let mode = modeLabel(configured);
  if (s.runningCameraMode && s.runningCameraMode !== configured)
    mode = say('running', { mode, running: modeLabel(s.runningCameraMode) });
  const model = s.modelId
    ? modelLabel(s.modelId, s.modelName)
    : say('no_model');
  const storage = say(
    s.storageSplit
      ? 'storage_mismatch'
      : s.alternateStorage
      ? 'storage_alternate'
      : 'storage_standard',
  );
  return say('configured', { value: `${mode} · ${model} · ${storage}` });
}

/** The card's last line, "" when there is nothing to say, and its dot. */
export function statusLook(s: VehicleSetup): { text: string; dot: Dot } {
  const look = (): [string, Dot] => {
    switch (s.verdict) {
      case 'STORAGE_SPLIT':
        return [say('storage_split'), 'starting'];
      case 'SERVICE_OFFLINE':
        return [say('service_offline'), 'neutral'];
      case 'SUGGEST': {
        const text = say('differs', {
          value: modeLabel(s.recommendedCameraMode),
        });
        return [
          s.serviceReachable ? text : `${text} · ${say('service_offline')}`,
          'starting',
        ];
      }
      case 'MATCH':
        return [say('match'), 'online'];
      default:
        return ['', 'neutral'];
    }
  };
  const [text, dot] = look();
  const hints = [
    s.sharkStorageHint && say('shark_storage_hint'),
    s.pending && say('pending_hint'),
  ].filter(Boolean);
  return {
    text: [text, ...hints].filter(Boolean).join('\n'),
    dot: hints.length ? 'starting' : dot,
  };
}

/** Untranslated on purpose: it is pasted into bug reports. */
export function report(s: VehicleSetup): string {
  const groups: [string, [string, string][]][] = [
    [
      'Head unit',
      [
        ['ro.vehicle.type', s.vehicleType ?? '(not readable)'],
        ['manufacturer', s.manufacturer],
        ['model', s.model],
        ['product', s.product],
        ['device', s.device],
        ['android', `${s.androidRelease} (API ${s.sdkInt})`],
        ['libais_test_util.so', s.di5CameraLibrary ? 'present' : 'absent'],
        ['libais_client.so', s.aisClientVisible ? 'visible' : 'not visible'],
        ['bmmcamera.jar', s.bmmCameraJar ? 'present' : 'absent'],
      ],
    ],
    [
      'Detection',
      [
        [
          'platform',
          `${s.platform.toLowerCase()} (${s.confidence.toLowerCase()})`,
        ],
        ['camera mode', s.recommendedCameraMode ?? '(no suggestion)'],
        [
          'model',
          s.modelHint ??
            (s.sharedFirmwareFamily
              ? '(shared firmware family)'
              : '(not identified)'),
        ],
      ],
    ],
    [
      'Configured',
      [
        ['storage', s.storageDir + (s.alternateStorage ? ' (alternate)' : '')],
        ['alternate marker', s.altMarkerPresent ? 'present' : 'absent'],
        ['camera.cameraMode', s.configuredCameraMode ?? '(not set)'],
        ['app active mode', s.appActiveCameraMode],
        [
          'running mode',
          s.runningCameraMode ??
            (s.serviceReachable ? '(unknown)' : '(service not running)'),
        ],
        [
          'dilink5CameraMapping',
          s.dilink5Mapping === null ? '(not set)' : s.dilink5Mapping || 'auto',
        ],
        ['vehicle.modelId', `${s.modelId ?? '(not set)'} (${s.modelSource})`],
        ['vehicle.nominalKwh', s.nominalKwh?.toFixed(1) ?? '(not set)'],
      ],
    ],
  ];
  return groups
    .map(([title, rows]) =>
      [title, ...rows.map(([k, v]) => `  ${k.padEnd(20)} ${v}`)].join('\n'),
    )
    .join('\n\n');
}
