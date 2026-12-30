// Shared: the Recording page's Dashcam tab (OEM dashcam card, native DVR card, storage link).
import React from 'react';
import LinkCard from '@components/cards/LinkCard';
import SettingRow from '@components/rows/SettingRow';
import { NativeDvrCard, OemCard } from '@features/dashcam/cards';
import { OverlayFields } from './QualityTab';
import { ICONS } from '@features/dashcam/recordingIcons';
import { useShallow } from 'zustand/react/shallow';
import { recording } from './store/recording';
import { useRecording } from './store/state';
import { tr } from '@i18n/useT';
import { ChoiceRow, SwitchRow } from '@components/rows/controlRows';

export default function OemTab({
  onStorage,
}: {
  /** Without it the way to Storage is elsewhere on the page. */
  onStorage?: () => void;
}) {
  const {
    config: c,
    oem,
    telemetry: tel,
    nativeDvr: dvr,
  } = useRecording(
    useShallow(s => ({
      config: s.config,
      oem: s.oem,
      telemetry: s.telemetry,
      nativeDvr: s.nativeDvr,
    })),
  );
  const unset = oem.idUnset === true;
  const showFps = oem.fpsLoaded && !unset;
  const follow =
    c.oemFpsMode === 'follow' && oem.followN != null && oem.followN > 0
      ? oem.followP && oem.followP !== oem.followN
        ? tr('oem_dashcam.fps_follow_note_split', {
            n: oem.followN,
            p: oem.followP,
          })
        : tr('oem_dashcam.fps_follow_note', { n: oem.followN })
      : null;
  const showDvr = dvr.loaded && dvr.state !== 'not_installed' && !unset;
  return (
    <>
      <OemCard
        use="recording"
        oem={oem}
        mode={c.oemRecordingMode}
        desc={[
          tr('oem_dashcam.recording_mode_desc'),
          tr('oem_dashcam.load_note'),
        ]}
        onChange={recording.setOemMode}
      >
        {showFps && (
          <ChoiceRow
            name={tr('oem_dashcam.fps_title')}
            desc={[
              tr('oem_dashcam.fps_tradeoff'),
              follow,
              tr('oem_dashcam.fps_next_session'),
            ]}
            options={[
              { value: 'follow', label: tr('oem_dashcam.fps_follow') },
              { value: '15', label: '15' },
              { value: '30', label: '30' },
            ]}
            value={
              c.oemFpsMode === 'follow'
                ? 'follow'
                : (String(c.oemFps) as '15' | '30')
            }
            onChange={v =>
              recording.setOemFps(
                v === 'follow' ? 'follow' : v === '15' ? 15 : 30,
              )
            }
          />
        )}
        {showFps && c.oemRecordingMode === 'smart' && (
          <SwitchRow
            name={tr('oem_dashcam.proximity_idle_title')}
            desc={tr('oem_dashcam.proximity_idle_desc')}
            value={c.oemProximityIdle}
            onChange={v => recording.setOemProxIdle(v)}
          />
        )}
        <SwitchRow
          name={tr('oem_dashcam.telemetry_overlay')}
          desc={tr('oem_dashcam.telemetry_overlay_desc')}
          value={tel.oemEnabled}
          disabled={tel.oemBusy}
          onChange={v => recording.toggleOemTelemetry(v)}
        />
        {tel.oemEnabled && tel.catalog && (
          <SettingRow
            name={tr('recording.telemetry_fields_label')}
            desc={tr('oem_dashcam.telemetry_fields_desc')}
          >
            <OverlayFields flow="oemDashcam" />
          </SettingRow>
        )}
      </OemCard>

      {showDvr && (
        <NativeDvrCard
          state={dvr.state}
          busy={dvr.busy}
          onPress={recording.toggleNativeDvr}
        />
      )}

      {onStorage && (
        <LinkCard
          icon={ICONS.storage}
          title={tr('recording.tab_storage')}
          desc={tr('recording.cdr_reserved')}
          onPress={onStorage}
        />
      )}
    </>
  );
}
