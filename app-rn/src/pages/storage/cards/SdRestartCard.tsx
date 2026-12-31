// Shared: restarting the head unit when the card reader hangs; only on cars where that helps, off by default.
import React from 'react';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { tr } from '@i18n/useT';
import { useStorage } from '../store/state';
import { storage } from '../store/storage';
import { RotateCcwIcon } from '@components/icons/lucide';

export function SdRestartCard() {
  const { on, pending } = useStorage(s => s.sdRestart);
  return (
    <WCard icon={RotateCcwIcon} title={tr('storage.sd_restart_title')}>
      <SwitchRow
        mark="sdRestart"
        name={tr('storage.sd_restart_name')}
        desc={tr('storage.sd_restart_desc')}
        value={on}
        disabled={pending}
        last
        onChange={storage.setSdRestart}
      />
    </WCard>
  );
}
