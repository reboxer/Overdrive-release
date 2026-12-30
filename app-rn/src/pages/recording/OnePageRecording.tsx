// Shared: Recording in the new interface: one Dashcam switch and one question, saved at each tap; the rest waits
// behind "Show advanced options".
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { RecMode } from '@api/endpoints/recordingSettings';
import {
  CameraIcon,
  HardDriveIcon,
  MicIcon,
  VideoIcon,
} from '@components/icons/lucide';
import OnePage from '@components/layout/OnePage';
import { BigQuestion } from '@components/rows/BigChoices';
import { BigCard, BigRow, MainRow } from '@components/rows/BigRows';
import { tr } from '@i18n/useT';
import { GuardCard, LayoutSettings, ListCard, PlacesCard } from './CaptureTab';
import OemTab from './OemTab';
import QualityTab from './QualityTab';
import { recording } from './store/recording';
import { useRecording, type RecordingState } from './store/state';

const WAITING: Partial<Record<RecMode, string>> = {
  DRIVE_MODE: 'simple_state_driving',
  CONTINUOUS: 'simple_state_car_on',
  PROXIMITY_GUARD: 'simple_state_close',
};
const PLACES: Record<string, string> = {
  INTERNAL: 'events.storage_internal',
  SD_CARD: 'events.storage_sd_card',
  USB: 'events.storage_usb',
};

function stateText({ modeLoaded, config, live }: RecordingState) {
  const mode = config.recordingMode;
  if (!modeLoaded) return '';
  if (mode === 'NONE') return tr('recording.simple_state_off');
  // What the car reports counts only for the mode shown: after a tap it is one read behind.
  const now = live.mode === mode ? live.state : 'inactive';
  if (now === 'active') return tr('recording.simple_state_recording');
  if (now === 'errored') return tr('recording.state_problem');
  return tr(`recording.${WAITING[mode]}`);
}

export default function OnePageRecording({
  onOpen,
}: {
  onOpen: (route: 'storage' | 'recordings') => void;
}) {
  const s = useRecording(
    useShallow(st => ({
      state: stateText(st),
      mode: st.config.recordingMode,
      fault:
        st.live.state === 'errored' && st.live.mode === st.config.recordingMode,
      ready: st.hydrated,
      audio: st.audio,
      today: st.today,
      place: PLACES[st.storageType ?? ''],
      dirty: Object.values(st.dirty).some(Boolean),
      saving: st.saving,
    })),
  );
  const on = s.mode !== 'NONE';
  return (
    <OnePage
      top={
        <>
          <BigCard on={on}>
            <MainRow
              icon={CameraIcon}
              name={tr('recording.tab_oem')}
              state={s.state}
              fault={s.fault}
              toggle={{
                value: on,
                disabled: !s.ready,
                onChange: recording.setDashcam,
              }}
            />
            {on && (
              <BigQuestion<RecMode>
                title={tr('recording.simple_when')}
                options={[
                  {
                    value: 'DRIVE_MODE',
                    label: tr('recording.simple_driving'),
                  },
                  {
                    value: 'CONTINUOUS',
                    label: tr('recording.simple_car_on'),
                  },
                  {
                    value: 'PROXIMITY_GUARD',
                    label: tr('recording.simple_close'),
                  },
                ]}
                value={s.mode}
                disabled={!s.ready}
                onChange={recording.saveMode}
              />
            )}
          </BigCard>
          <BigCard>
            {on && (
              <BigRow
                first
                icon={MicIcon}
                name={tr('recording.simple_sound')}
                toggle={{
                  value: s.audio.enabled,
                  disabled: s.audio.busy || !s.ready,
                  onChange: recording.toggleAudio,
                }}
              />
            )}
            <BigRow
              first={!on}
              icon={VideoIcon}
              name={tr('nav.recordings')}
              value={
                s.today === null
                  ? ''
                  : tr('recording.simple_today', { n: s.today })
              }
              onPress={() => onOpen('recordings')}
            />
            <BigRow
              icon={HardDriveIcon}
              name={tr('recording.tab_storage')}
              value={s.place ? tr(s.place) : ''}
              onPress={() => onOpen('storage')}
            />
          </BigCard>
        </>
      }
      sections={[
        ...(s.mode === 'PROXIMITY_GUARD'
          ? [{ id: 'guard', tab: 'capture', body: <GuardCard /> }]
          : []),
        { id: 'quality', body: <QualityTab /> },
        {
          id: 'capture',
          body: (
            <>
              <LayoutSettings />
              <PlacesCard />
              <ListCard />
            </>
          ),
        },
        { id: 'oem', body: <OemTab /> },
      ]}
      apply={{ enabled: s.dirty, saving: s.saving, onPress: recording.apply }}
    />
  );
}
