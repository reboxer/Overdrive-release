// Shared: the Surveillance page's Dashcam tab (surveillance.html data-tab="oem"): the OEM dashcam's
// parked mode (Apply) with its pipeline status, the native DVR switch and the storage link.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import LinkCard from '@components/cards/LinkCard';
import { ICONS } from '@features/dashcam/recordingIcons';
import { tr } from '@i18n/useT';
import { NativeDvrCard, OemCard } from '@features/dashcam/cards';
import { survRec, useSurvRec } from './survRecording';
import { useSurv } from './survStore';

export default function DashcamTab({ onStorage }: { onStorage: () => void }) {
  const mode = useSurv(s => s.config.oemSurveillanceMode);
  const { oem, dvr } = useSurvRec(
    useShallow(s => ({
      oem: s.oem,
      dvr: s.dvr,
    })),
  );
  const showDvr =
    dvr.loaded && dvr.state !== 'not_installed' && oem.idUnset !== true;
  return (
    <>
      <OemCard
        use="surveillance"
        oem={oem}
        mode={mode}
        desc={[tr('oem_dashcam.surveillance_mode_desc')]}
        onChange={survRec.setOemMode}
      />

      {showDvr && (
        <NativeDvrCard
          state={dvr.state}
          busy={dvr.busy}
          onPress={survRec.toggleDvr}
        />
      )}

      <LinkCard
        icon={ICONS.storage}
        title={tr('recording.tab_storage')}
        desc={tr('recording.cdr_reserved')}
        onPress={onStorage}
      />
    </>
  );
}
