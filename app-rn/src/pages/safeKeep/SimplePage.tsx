// Shared: SafeKeep in the new interface: one switch, one line saying what it does, and three rows, saved at each tap.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { sizeText } from '@i18n/bytes';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import InfoNote from '@components/feedback/InfoNote';
import AdvancedTile from '@components/rows/AdvancedTile';
import { BigCard, BigRow, FixRow, MainRow } from '@components/rows/BigRows';
import { addStorage } from './storageForms';
import { signsInOnline, sk } from '@features/safeKeep/safeKeepText';
import { setEnabled, storages, useSafeKeep } from './safeKeepStore';
import {
  archiveRoute,
  copyDashcam,
  destinationNames,
  mobileMode,
  nowText,
  onMobileData,
  problemOf,
  snapshotsOnMobile,
} from './simple';
import {
  CloudIcon,
  CloudUploadIcon,
  SmartphoneIcon,
  VideoIcon,
} from '@components/icons/lucide';

export default function SimplePage() {
  const { status, config, busy, stale } = useSafeKeep(
    useShallow(s => ({
      status: s.status,
      config: s.config,
      busy: s.busy,
      stale: s.stale,
    })),
  );
  const on = !!status.enabled;
  const all = config.destinations ?? [];
  const problem = problemOf(status, config);
  const mode = mobileMode(config);
  const cap = config.limits?.mobileCapMb ?? 500;
  // A cap of 0 is read two ways (no limit, or none at all): only the advanced options turn it on.
  const fixed = mode === 'custom' || (mode !== 'on' && !(cap > 0));
  const footage = archiveRoute(config);
  const full = on && all.length > 0 && !stale;
  const turn = async (next: boolean) => {
    const done = await setEnabled(next);
    if (done && next && !storages().length) addStorage();
  };
  return (
    <>
      <BigCard on={on}>
        <MainRow
          icon={CloudUploadIcon}
          name={sk('master_title')}
          state={nowText(status, config, problem)}
          // No storage yet is a step, not a fault.
          fault={!!problem && !status.paused && all.length > 0}
          toggle={{ value: on, onChange: turn, disabled: busy || stale }}
        />
        {problem && (
          <FixRow
            text={problem.text}
            button={problem.button}
            onPress={problem.fix}
            disabled={busy}
          />
        )}
      </BigCard>
      <BigCard>
        <BigRow
          first
          icon={CloudIcon}
          name={sk('simple_copy_to')}
          value={destinationNames(config) || sk('simple_not_chosen')}
        />
        {full && !!mode && (
          <BigRow
            icon={SmartphoneIcon}
            name={sk('simple_mobile')}
            note={
              fixed || !(cap > 0)
                ? sk('simple_set_advanced')
                : mode === 'on'
                ? sk('simple_mobile_value', {
                    size: sizeText(cap * 1024 * 1024),
                  })
                : sk(
                    snapshotsOnMobile(config)
                      ? 'simple_wifi_snapshots'
                      : 'simple_wifi_only',
                  )
            }
            toggle={{
              value: mode === 'on',
              disabled: fixed,
              onChange: onMobileData,
            }}
          />
        )}
        {full && (
          <BigRow
            icon={VideoIcon}
            name={sk('simple_dashcam')}
            note={sk('simple_dashcam_hint')}
            toggle={{ value: !!footage, onChange: copyDashcam }}
          />
        )}
      </BigCard>
      {full &&
        footage?.dest?.some(id =>
          all.some(d => d.id === id && signsInOnline(d)),
        ) && <InfoNote text={sk('archive_warning')} />}
      <AdvancedTile />
    </>
  );
}

/** The setup couldn't be read. */
export function NotLoaded({ onRetry }: { onRetry: () => void }) {
  return (
    <WCard>
      <InfoNote warning text={sk('simple_load_failed')} />
      <WButton label={sk('simple_try_again')} onPress={onRetry} />
    </WCard>
  );
}
