// Shared: Sentry in the new interface: one switch, what it does when it sees something, and where it pauses. What stops
// it while parked shows with the button that fixes it. The rest waits behind "Show advanced options".
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import OnePage from '@components/layout/OnePage';
import { BigQuestion } from '@components/rows/BigChoices';
import {
  BigCard,
  BigRow,
  FixRow,
  MainRow,
  NoteLink,
} from '@components/rows/BigRows';
import ParkingSettingsCard from '@features/parking/ParkingSettingsCard';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { ParkedDashcam, ParkedDvr } from './DashcamTab';
import { DetectionCard, DeveloperCard } from './detection/DetectionCard';
import { Dimmed } from './detection/parts';
import { SafeLocationsCard } from './detection/SafeLocationsCard';
import SafePlaces from './detection/SafePlaces';
import { ZonesCard } from './detection/ZonesCard';
import { CloudDeterrentCard } from './general/CloudDeterrentCard';
import { GeoCard } from './general/GeoCard';
import { ImpactCard } from './general/ImpactCard';
import type { SurvLink } from './general/parts';
import { ScheduleCard } from './general/ScheduleCard';
import { ScreenDeterrentCard } from './general/ScreenDeterrentCard';
import { ParkedCard } from './GeneralTab';
import {
  RectifyCard,
  SentryLayout,
  SettingsCard,
  StatusOverlayCard,
  TelemetryCard,
} from './RecordingTab';
import { useChangedSettings } from './survChanged';
import type { Config, DeterrentAction, SurvState } from './survCore';
import { safe, useSafe } from './survDetection';
import { deterrent } from './survGeneral';
import { surv, useSurv } from './survStore';
import {
  HardDriveIcon,
  MapPinIcon,
  ShieldIcon,
  VideoIcon,
} from '@components/icons/lucide';

const t = (key: string, vars?: Record<string, unknown>) =>
  tr(`surveillance.simple_${key}`, vars ?? {});

const PLACES: Record<string, string> = {
  INTERNAL: 'events.storage_internal',
  SD_CARD: 'events.storage_sd_card',
  USB: 'events.storage_usb',
};

/** What stops Sentry while parked: "stop" and "power" have a fix, "cameras" has none. */
function blockOf(c: Config, cameraMode: string | null) {
  if (c.operatingMode === 'onOnly') return 'stop';
  if (cameraMode === 'dilink5' && !c.di5ParkedKeepAlive) return 'power';
  return c.byd100fParkedSentrySupported && !c.byd100fParkedSentry
    ? 'cameras'
    : null;
}

function stateText(
  { config: c, live }: SurvState,
  block: string | null,
  places: boolean,
) {
  if (!c.enabled) return t('state_off');
  if (block) return t('state_blocked');
  if (live.paused && places)
    return live.zone
      ? t('state_paused', { name: live.zone })
      : t('state_paused_here');
  if (live.watching) return t('state_watching');
  if (c.accOffMode === 'continuous') return t('state_always');
  return t(c.armMode === 'power' ? 'state_power' : 'state_lock');
}

function Top({ onOpen }: { onOpen: (l: SurvLink) => void }) {
  const simple = useUiMode(isSimple);
  const places = useSafe(
    useShallow(s => ({
      on: s.enabled,
      known: s.ready,
      busy: !s.ready || s.pending,
    })),
  );
  const s = useSurv(
    useShallow(st => {
      const c = st.config;
      const block = c.enabled ? blockOf(c, st.cameraMode) : null;
      return {
        on: c.enabled,
        block,
        state: st.hydrated
          ? stateText(st, block, places.on || !places.known)
          : '',
        ready: st.hydrated,
        pending: st.pending.enabled,
        always: c.accOffMode === 'continuous',
        action: c.deterrentAction || 'silent',
        trigger: c.deterrentTrigger || 'any',
        people: c.detectPerson !== false,
        cloud: c.bydCloudEnabled === true,
        today: st.today,
        place: PLACES[c.surveillanceStorageType],
      };
    }),
  );
  // Simple limits lights and horn to people; a trigger picked in Advanced, or people not looked for, stays.
  const peopleOnly = simple && s.trigger === 'any' && s.people;
  const person =
    s.trigger === 'person' || (s.action === 'silent' && peopleOnly);
  return (
    <>
      <BigCard on={s.on}>
        <MainRow
          icon={ShieldIcon}
          name={tr('surveillance.mode')}
          state={s.state}
          fault={!!s.block}
          toggle={{
            value: s.on,
            disabled: !s.ready || s.pending,
            onChange: surv.toggleSurveillance,
          }}
        />
        {s.block && (
          <FixRow
            text={t(`fix_${s.block}`)}
            button={s.block === 'cameras' ? undefined : t('fix_button')}
            onPress={() =>
              s.block === 'stop'
                ? surv.setOperatingMode('onAndOff')
                : surv.toggleDi5ParkedKeepAlive(true)
            }
          />
        )}
        {!s.block && !s.always && (
          <BigQuestion<DeterrentAction>
            title={t(person ? 'if_person' : 'if_any')}
            options={[
              { value: 'silent', label: t('record') },
              { value: 'flash_lights', label: t('lights') },
              { value: 'find_car', label: t('horn') },
            ]}
            value={s.action}
            disabled={!s.ready}
            onChange={v =>
              deterrent.setAction(
                v,
                v !== 'silent' && peopleOnly ? 'person' : undefined,
              )
            }
          />
        )}
        {s.on && !s.block && !s.always && s.action !== 'silent' && !s.cloud && (
          <NoteLink
            text={t('need_account')}
            link={t('connect')}
            onPress={() => onOpen('bydCloud')}
          />
        )}
      </BigCard>
      <BigCard>
        <BigRow
          first
          icon={MapPinIcon}
          name={t('safe')}
          toggle={{
            value: places.on,
            disabled: places.busy,
            onChange: safe.toggleFeature,
          }}
        />
        {places.on && <SafePlaces />}
        <BigRow
          icon={VideoIcon}
          name={tr('nav.events')}
          value={
            s.today === null ? '' : tr('recording.simple_today', { n: s.today })
          }
          onPress={() => onOpen('events')}
        />
        <BigRow
          icon={HardDriveIcon}
          name={tr('surveillance.tab_storage')}
          value={s.place ? tr(s.place) : ''}
          onPress={() => onOpen('storage')}
        />
      </BigCard>
    </>
  );
}

export default function OnePageSurveillance({
  onOpen,
}: {
  onOpen: (l: SurvLink) => void;
}) {
  const changed = useChangedSettings();
  const { dirty, saving, continuous, rectify } = useSurv(
    useShallow(s => ({
      dirty: Object.values(s.dirty).some(Boolean),
      saving: s.saving,
      continuous: s.config.accOffMode === 'continuous',
      rectify: s.cameraMode !== 'dilink4',
    })),
  );
  const section = (
    tab: string,
    id: string,
    holds: string[],
    body: React.ReactNode,
    title?: string,
  ) => ({ id, tab, holds, body, title });
  return (
    <OnePage
      top={<Top onOpen={onOpen} />}
      changed={changed}
      sections={[
        section(
          'general',
          'parked',
          [
            'accOffMode',
            'mobileDataKeepAlive',
            'parkedWifiRejoin',
            'bluetoothKeepAlive',
            'di5CloudKeepAlive',
            'di5ParkedKeepAlive',
            'lowPowerWhileParked',
            'lowSocCutoffPercent',
            'keepUsbPowerOnAccOff',
            ...changed.filter(m => m.startsWith('assist.')),
          ],
          <ParkedCard />,
          tr('surveillance.tab_general'),
        ),
        section('general', 'schedule', ['schedule'], <ScheduleCard />),
        section(
          'general',
          'parking',
          changed.filter(m => m.startsWith('parking.')),
          <ParkingSettingsCard onOpenPage={() => onOpen('parking')} />,
        ),
        section(
          'general',
          'screen',
          changed.filter(m => m.startsWith('screenDeterrent')),
          <ScreenDeterrentCard />,
        ),
        section(
          'general',
          'cloud',
          changed.filter(m => m.startsWith('deterrent')),
          <CloudDeterrentCard onOpen={onOpen} />,
        ),
        section(
          'general',
          'impact',
          changed.filter(m => m.startsWith('impact')),
          <ImpactCard onOpen={onOpen} />,
        ),
        section(
          'general',
          'geo',
          changed.filter(m => m.startsWith('geo.')),
          <GeoCard />,
        ),
        section(
          'detection',
          'safe',
          [],
          <SafeLocationsCard />,
          tr('surveillance.tab_detection'),
        ),
        section(
          'detection',
          'objects',
          [
            'environmentPreset',
            'sensitivityLevel',
            'detectionZone',
            'loiteringTime',
            'approachTrigger',
            'criticalDwell',
            'shadowFilter',
            'motionSalienceEnabled',
            'discardEmptyBrightMotionEvents',
            'discardEmptyMotionAtNight',
            'cameras',
            'objects',
            'sideCamBoost',
          ],
          <Dimmed on={continuous}>
            <DetectionCard />
          </Dimmed>,
        ),
        section(
          'detection',
          'developer',
          ['motionHeatmap', 'filterDebugLog'],
          <Dimmed on={continuous}>
            <DeveloperCard />
          </Dimmed>,
        ),
        section(
          'detection',
          'zones',
          ['roiZones'],
          <Dimmed on={continuous}>
            <ZonesCard />
          </Dimmed>,
        ),
        section(
          'recording',
          'clips',
          [
            'preRecordSeconds',
            'postRecordSeconds',
            'tier',
            'codec',
            'fps',
            'clip',
          ],
          <SettingsCard />,
          tr('surveillance.tab_recording'),
        ),
        section(
          'recording',
          'layout',
          ['layout', 'windshield'],
          <SentryLayout />,
        ),
        section(
          'recording',
          'telemetry',
          ['telemetry', 'telemetryFields'],
          <TelemetryCard />,
        ),
        section(
          'recording',
          'overlay',
          changed.filter(m => m.startsWith('overlay.')),
          <StatusOverlayCard />,
        ),
        ...(rectify
          ? [
              section(
                'recording',
                'rectify',
                ['rectifyStrength'],
                <RectifyCard />,
              ),
            ]
          : []),
        section(
          'oem',
          'dashcam',
          ['oemMode'],
          <ParkedDashcam />,
          tr('surveillance.tab_oem'),
        ),
        section('oem', 'dvr', ['nativeDvr'], <ParkedDvr />),
      ]}
      apply={{ enabled: dirty, saving, onPress: surv.apply }}
    />
  );
}
