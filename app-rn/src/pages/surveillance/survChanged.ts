// Shared: the settings Simple has no control for that differ from their default (surveillance.js reportCustomized), by
// the mark of their row. One this car doesn't show, or that does nothing as things are set, is left out.
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ParkingConfig, ParkingGeocoding } from '@api/endpoints/parking';
import { useParking } from '@features/parking/parkingStore';
import { assistRows } from './survAssist';
import type { SurvState } from './survCore';
import { sideBoost, useRoi } from './survDetection';
import { useSurvRec, type RecState } from './survRecording';
import { useSurv } from './survStore';

type Surv = Pick<
  SurvState,
  'saved' | 'config' | 'cameraMode' | 'geo' | 'driving'
>;
type Rec = Pick<RecState, 'layout' | 'overlay' | 'tel' | 'oem' | 'dvr'>;
interface Park {
  config?: ParkingConfig;
  geo: ParkingGeocoding | null;
}

const TIERS = ['ECONOMY', 'STANDARD', 'HIGH', 'PREMIUM', 'MAX'];
const tier = (q?: string) => {
  const name = String(q ?? '').toUpperCase();
  return TIERS.includes(name) ? name : 'STANDARD';
};

function changedOf(
  { saved: c, config: live, cameraMode, geo, driving }: Surv,
  rec: Rec,
  park: Park,
  zones: boolean,
): string[] {
  if (!c) return [];
  const out: string[] = [];
  const add = (on: boolean | undefined, mark: string) => on && out.push(mark);
  /** Fields kept under their own name, against their default; one that is missing has it. */
  const differ = (fields: Record<string, unknown>) =>
    Object.entries(fields).forEach(([key, usual]) =>
      add(String(c[key] ?? usual).trim() !== String(usual), key),
    );

  if (c.operatingMode !== 'onOnly') {
    differ({
      accOffMode: 'smart',
      mobileDataKeepAlive: false,
      parkedWifiRejoin: false,
      di5ParkedKeepAlive: false,
      lowPowerWhileParked: false,
      lowSocCutoffPercent: 10,
    });
    if (live.di5CloudKeepAliveSupported) differ({ di5CloudKeepAlive: false });
  }
  differ({ bluetoothKeepAlive: false, keepUsbPowerOnAccOff: true });

  const { rows, dmsMode } = assistRows(live);
  const off = rows.filter(r => r.works && c.assistOff[r.control]);
  // "Even when already driving" does nothing alone.
  if (off.some(r => r.control !== 'whileDriving'))
    off.forEach(r => add(true, `assist.${r.control}`));
  add(
    dmsMode && c.assistOff.dms && c.assistOff.dmsMode === 'distraction',
    'assist.dmsMode',
  );

  // Continuous recording looks for nothing.
  if (c.accOffMode !== 'continuous') {
    differ({
      environmentPreset: 'outdoor',
      sensitivityLevel: 3,
      detectionZone: 'normal',
      loiteringTime: 3,
      approachTrigger: 2,
      criticalDwell: 0,
      shadowFilter: 2,
      motionSalienceEnabled: false,
      discardEmptyBrightMotionEvents: false,
      motionHeatmap: false,
      filterDebugLog: false,
    });
    if (c.discardEmptyBrightMotionEvents)
      differ({ discardEmptyMotionAtNight: false });
    add(
      !(c.cameraFront && c.cameraRight && c.cameraLeft && c.cameraRear),
      'cameras',
    );
    add(
      !c.detectPerson || !c.detectCar || c.detectBike || c.detectAnimal,
      'objects',
    );
    add(sideBoost(c).on, 'sideCamBoost');
    add(zones, 'roiZones');
  }

  add(c.scheduleEnabled === true, 'schedule');
  differ({ screenDeterrentEnabled: false });
  if (c.screenDeterrentEnabled) {
    differ({
      screenDeterrentDurationSeconds: 8,
      screenDeterrentTrigger: 'any',
      screenDeterrentZone: 'follow',
      screenDeterrentMaxSessionSeconds: 0,
      screenDeterrentCooldownSeconds: 0,
    });
    add(live.screenDeterrentHasImage, 'screenDeterrentImage');
    if (!live.screenDeterrentHasImage) differ({ screenDeterrentMessage: '' });
  }
  if (c.deterrentAction !== 'silent') {
    // "Person only" is what Simple itself picks, and says.
    if (c.deterrentTrigger !== 'person') differ({ deterrentTrigger: 'any' });
    differ({ deterrentZone: 'follow', deterrentScheduleEnabled: false });
    add(
      c.deterrentScheduleEnabled &&
        (c.deterrentScheduleStartMin !== 1200 ||
          c.deterrentScheduleEndMin !== 360),
      'deterrentHours',
    );
  }
  differ({ impactDetection: false });
  if (c.impactDetection)
    differ({ impactSensitivity: 'medium', impactDeterrentAction: 'silent' });

  const p = park.config;
  add(p?.enabled, 'parking.enabled');
  if (p?.enabled) {
    add(p.snapshots === false, 'parking.snapshots');
    add(p.neighbours === false, 'parking.neighbours');
    add(p.signage === false, 'parking.signage');
    add((p.retentionDays || 90) !== 90, 'parking.retentionDays');
    add((p.storageCapMb || 300) !== 300, 'parking.storageCapMb');
    // An inherited choice is counted where it is made.
    if (park.geo && !park.geo.inherited) {
      add(park.geo.enabled, 'parking.geo');
      add(park.geo.enabled && park.geo.allowOnline, 'parking.geoOnline');
    }
  }

  add(geo.enabled, 'geo.enabled');
  add(geo.embedLocation, 'geo.embed');
  if (geo.enabled) {
    add(geo.allowOnline, 'geo.online');
    add(!!geo.url.trim(), 'geo.url');
  }

  differ({ preRecordSeconds: 5, postRecordSeconds: 10 });
  add((c.recordingCodec || 'H264') !== 'H264', 'codec');
  add((c.segmentDurationMinutes || 2) !== 2, 'clip');
  if (cameraMode !== 'dilink4') differ({ rectifyStrength: 0 });
  // Until set here these follow the driving settings.
  if (driving) {
    add(tier(c.surveillanceQuality) !== tier(driving.quality), 'tier');
    add(Number(c.surveillanceCameraFps) !== driving.fps, 'fps');
    if (rec.layout.loaded) {
      add(rec.layout.layout !== driving.layout, 'layout');
      add(
        rec.layout.layout === 'dashcam' &&
          rec.layout.windshieldAvailable &&
          rec.layout.useWindshield !== driving.windshield,
        'windshield',
      );
    }
  }
  add(rec.tel.enabled, 'telemetry');
  if (rec.tel.enabled && rec.tel.catalog) {
    const usual = rec.tel.catalog.filter(f => f.legacyDefault).map(f => f.key);
    const { fields } = rec.tel;
    add(
      fields.length !== usual.length || usual.some(k => !fields.includes(k)),
      'telemetryFields',
    );
  }
  const o = rec.overlay.s;
  if (o) {
    add(!o.cameraVisible, 'overlay.cameraVisible');
    add(o.cameraVisible && !o.replayVisible, 'overlay.replayVisible');
    add(!o.tripVisible, 'overlay.tripVisible');
    add(o.chipOpacity !== 100, 'overlay.chipOpacity');
    add(o.iconOpacity !== 100, 'overlay.iconOpacity');
    add(o.iconSizeDp !== 18, 'overlay.iconSizeDp');
  }
  if (rec.oem.idUnset !== true) {
    add((c.oemSurveillanceMode || 'off') !== 'off', 'oemMode');
    add(rec.dvr.loaded && rec.dvr.state === 'disabled', 'nativeDvr');
  }
  return out;
}

export function useChangedSettings(): string[] {
  const surv = useSurv(
    useShallow(({ saved, config, cameraMode, geo, driving }) => ({
      saved,
      config,
      cameraMode,
      geo,
      driving,
    })),
  );
  const rec = useSurvRec(
    useShallow(({ layout, overlay, tel, oem, dvr }) => ({
      layout,
      overlay,
      tel,
      oem,
      dvr,
    })),
  );
  const park = useParking(
    useShallow(s => ({ config: s.status?.config, geo: s.geo })),
  );
  const zones = useRoi(s => s.savedEnabled.some(Boolean));
  const list = changedOf(surv, rec, park, zones).join();
  // The same list stays the same array, so the cards aren't drawn again.
  return useMemo(() => (list ? list.split(',') : []), [list]);
}
