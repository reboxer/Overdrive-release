// Shared: Detection Settings and Developer; both wait for Apply.
import Unsaved from '@components/feedback/Unsaved';
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import ChipGrid from '@components/forms/ChipGrid';
import SettingRow from '@components/rows/SettingRow';
import Toggle from '@components/forms/Toggle';
import WCard from '@components/cards/WCard';
import { tr } from '@i18n/useT';
import {
  detection,
  presetMatch,
  sideBoost,
  type DetectionFlag,
} from '../survDetection';
import { useSurv } from '../survStore';
import {
  ChoiceRow,
  SelectRow,
  SliderRow,
  SwitchRow,
} from '@components/rows/controlRows';
import { pick, sensLabel, zones, secs } from './parts';
import { CodeIcon, TargetIcon } from '@components/icons/lucide';

export function DetectionCard() {
  const { c, dirty, hydrated } = useSurv(
    useShallow(s => ({
      c: s.config,
      dirty: s.dirty.detection,
      hydrated: s.hydrated,
    })),
  );
  const match = presetMatch(c, c.environmentPreset);
  const side = sideBoost(c);
  const flag = (key: DetectionFlag) => ({
    value: c[key] === true,
    disabled: !hydrated,
    onChange: (v: boolean) => detection.setFlag(key, v),
  });
  const cams = [
    { key: 'cameraFront', label: tr('surveillance.camera_front') },
    { key: 'cameraRight', label: tr('surveillance.camera_right') },
    { key: 'cameraLeft', label: tr('surveillance.camera_left') },
    { key: 'cameraRear', label: tr('surveillance.camera_rear') },
  ] as const;
  const objects = [
    { key: 'detectPerson', label: tr('surveillance.detect_person') },
    { key: 'detectCar', label: tr('surveillance.detect_vehicle') },
    { key: 'detectBike', label: tr('surveillance.detect_bike') },
    { key: 'detectAnimal', label: tr('surveillance.detect_animal') },
  ] as const;
  const sens = Number(c.sensitivityLevel) || 3;
  const loiter = Number(c.loiteringTime) || 3;
  const approach = Number(c.approachTrigger) || 0;
  const dwell = Number(c.criticalDwell) || 0;
  const shadow = Number.isFinite(Number(c.shadowFilter))
    ? Number(c.shadowFilter)
    : 2;
  return (
    <WCard
      icon={TargetIcon}
      title={tr('surveillance.detection_settings')}
      headerEnd={dirty ? <Unsaved /> : undefined}
    >
      <ChoiceRow
        stack
        mark="environmentPreset"
        name={tr('surveillance.env_preset')}
        desc={tr('surveillance.env_desc')}
        hint={
          match
            ? pick('surveillance.env_hint', match)
            : tr('surveillance.custom_config')
        }
        options={[
          { value: 'outdoor', label: tr('surveillance.env_outdoor') },
          { value: 'garage', label: tr('surveillance.env_garage') },
          { value: 'street', label: tr('surveillance.env_street') },
          { value: 'custom', label: tr('surveillance.env_custom') },
        ]}
        value={match || 'custom'}
        disabled={!hydrated}
        onChange={v => detection.setPreset(v)}
      />
      <SliderRow
        mark="sensitivityLevel"
        name={tr('surveillance.sensitivity')}
        desc={tr('surveillance.sensitivity_desc')}
        hint={pick('surveillance.v2_sens_hint', sens)}
        min={1}
        max={5}
        value={sens}
        label={sensLabel(sens)}
        disabled={!hydrated}
        onChange={v => detection.setSensitivity(v)}
      />
      <ChoiceRow
        stack
        mark="detectionZone"
        name={tr('surveillance.det_zone')}
        desc={tr('surveillance.det_zone_desc')}
        hint={pick('surveillance.zone_hint', c.detectionZone)}
        options={zones()}
        value={c.detectionZone}
        disabled={!hydrated}
        onChange={v => detection.setZone(v)}
      />
      <SliderRow
        mark="loiteringTime"
        name={tr('surveillance.loitering_time')}
        desc={tr('surveillance.loitering_time_desc')}
        hint={tr('surveillance.loitering_time_hint')}
        min={1}
        max={10}
        value={loiter}
        label={secs(loiter)}
        disabled={!hydrated}
        onChange={v => detection.setLoitering(v)}
      />
      <SliderRow
        mark="approachTrigger"
        name={tr('surveillance.approach_trigger')}
        desc={tr('surveillance.approach_trigger_desc')}
        hint={tr('surveillance.approach_trigger_hint')}
        min={0}
        max={10}
        value={approach}
        label={
          approach === 0 ? tr('surveillance.approach_off') : secs(approach)
        }
        disabled={!hydrated}
        onChange={v => detection.setApproach(v)}
      />
      <SliderRow
        mark="criticalDwell"
        name={tr('surveillance.critical_dwell')}
        desc={tr('surveillance.critical_dwell_desc')}
        hint={tr('surveillance.critical_dwell_hint')}
        min={0}
        max={10}
        value={dwell}
        label={
          dwell === 0 ? tr('surveillance.critical_dwell_instant') : secs(dwell)
        }
        disabled={!hydrated}
        onChange={detection.setDwell}
      />
      <SelectRow
        mark="shadowFilter"
        name={tr('surveillance.shadow_filter')}
        desc={tr('surveillance.shadow_filter_desc')}
        hint={pick('surveillance.shadow_hint', shadow)}
        value={shadow}
        disabled={!hydrated}
        onChange={v => detection.setShadow(v)}
        options={[
          { value: 0, label: tr('surveillance.shadow_off') },
          { value: 1, label: tr('surveillance.shadow_light') },
          { value: 2, label: tr('surveillance.shadow_normal') },
          { value: 3, label: tr('surveillance.shadow_aggressive') },
        ]}
      />
      <SettingRow
        mark="motionSalienceEnabled"
        name={tr('surveillance.motion_salience')}
        desc={tr('surveillance.motion_salience_desc')}
        hint={tr('surveillance.motion_salience_hint')}
        control={
          <Toggle
            {...flag('motionSalienceEnabled')}
            label={tr('surveillance.motion_salience')}
          />
        }
      />
      <SettingRow
        mark="discardEmptyBrightMotionEvents"
        name={tr('surveillance.discard_empty_motion')}
        desc={tr('surveillance.discard_empty_motion_desc')}
        hint={tr('surveillance.discard_empty_motion_hint')}
        control={
          <Toggle
            {...flag('discardEmptyBrightMotionEvents')}
            label={tr('surveillance.discard_empty_motion')}
          />
        }
      />
      <SettingRow
        sub
        dim={c.discardEmptyBrightMotionEvents !== true}
        mark="discardEmptyMotionAtNight"
        name={tr('surveillance.discard_empty_motion_night')}
        desc={tr('surveillance.discard_empty_motion_night_desc')}
        hint={tr('surveillance.discard_empty_motion_night_hint')}
        control={
          <Toggle
            {...flag('discardEmptyMotionAtNight')}
            label={tr('surveillance.discard_empty_motion_night')}
          />
        }
      />
      <SettingRow
        stack
        mark="cameras"
        name={tr('surveillance.camera_controls')}
        desc={tr('surveillance.camera_controls_desc')}
        hint={tr('surveillance.camera_controls_hint')}
        control={
          <ChipGrid
            options={cams.map(o => ({ key: o.key, label: o.label }))}
            selected={cams.filter(o => c[o.key] === true).map(o => o.key)}
            busy={hydrated ? [] : cams.map(o => o.key)}
            onToggle={(k, on) => detection.setFlag(k as DetectionFlag, on)}
          />
        }
      />
      <SwitchRow
        last={!side.on}
        mark="sideCamBoost"
        name={tr('surveillance.sidecam_boost')}
        desc={tr('surveillance.sidecam_boost_desc')}
        value={side.on}
        disabled={!hydrated}
        onChange={v => detection.setSideBoost(v)}
      />
      {side.on && (
        <>
          <SliderRow
            sub
            name={tr('surveillance.sidecam_sens')}
            min={1}
            max={5}
            value={side.sens}
            label={sensLabel(side.sens)}
            onChange={v => detection.setSideSens(v)}
          />
          <ChoiceRow
            sub
            last
            name={tr('surveillance.sidecam_zone')}
            options={zones()}
            value={side.zone}
            onChange={v => detection.setSideZone(v)}
          />
        </>
      )}
      <SettingRow
        stack
        last
        mark="objects"
        name={tr('surveillance.detect_objects')}
        desc={tr('surveillance.detect_objects_desc')}
        hint={tr('surveillance.detect_objects_hint')}
        control={
          <ChipGrid
            options={objects.map(o => ({ key: o.key, label: o.label }))}
            selected={objects.filter(o => c[o.key] === true).map(o => o.key)}
            busy={hydrated ? [] : objects.map(o => o.key)}
            onToggle={(k, on) => detection.setFlag(k as DetectionFlag, on)}
          />
        }
      />
    </WCard>
  );
}

export function DeveloperCard() {
  const { c, hydrated } = useSurv(
    useShallow(s => ({ c: s.config, hydrated: s.hydrated })),
  );
  return (
    <WCard icon={CodeIcon} title={tr('surveillance.developer')}>
      <SwitchRow
        mark="motionHeatmap"
        name={tr('surveillance.motion_heatmap')}
        desc={tr('surveillance.motion_heatmap_desc')}
        value={c.motionHeatmap === true}
        disabled={!hydrated}
        onChange={v => detection.setFlag('motionHeatmap', v)}
      />
      <SwitchRow
        last
        mark="filterDebugLog"
        name={tr('surveillance.filter_debug_log')}
        desc={tr('surveillance.filter_debug_log_desc')}
        value={c.filterDebugLog === true}
        disabled={!hydrated}
        onChange={v => detection.setFlag('filterDebugLog', v)}
      />
    </WCard>
  );
}
