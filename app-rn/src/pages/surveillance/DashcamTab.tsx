// Shared: Sentry's Dashcam tab: when the windshield camera records while parked (Apply), the switch of the recorder that
// came with the car, and the way to Storage.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import LinkCard from '@components/cards/LinkCard';
import { tr } from '@i18n/useT';
import { NativeDvrCard, OemCard } from '@features/dashcam/cards';
import { survRec, useSurvRec } from './survRecording';
import { useSurv } from './survStore';
import { HardDriveIcon } from '@components/icons/lucide';

export function ParkedDashcam() {
  const mode = useSurv(s => s.config.oemSurveillanceMode);
  const oem = useSurvRec(s => s.oem);
  return (
    <OemCard
      use="surveillance"
      oem={oem}
      mode={mode}
      desc={[tr('oem_dashcam.surveillance_mode_desc')]}
      onChange={survRec.setOemMode}
    />
  );
}

export function ParkedDvr() {
  const { dvr, unset } = useSurvRec(
    useShallow(s => ({ dvr: s.dvr, unset: s.oem.idUnset === true })),
  );
  if (!dvr.loaded || dvr.state === 'not_installed' || unset) return null;
  return (
    <NativeDvrCard
      state={dvr.state}
      busy={dvr.busy}
      onPress={survRec.toggleDvr}
    />
  );
}

export default function DashcamTab({ onStorage }: { onStorage: () => void }) {
  return (
    <>
      <ParkedDashcam />
      <ParkedDvr />
      <LinkCard
        icon={HardDriveIcon}
        title={tr('recording.tab_storage')}
        desc={tr('recording.cdr_reserved')}
        onPress={onStorage}
      />
    </>
  );
}
