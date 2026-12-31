// Shared: cleaning up after the factory dashcam.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import InfoBox from '@components/feedback/InfoBox';
import InfoNote from '@components/feedback/InfoNote';
import StatusBadge from '@components/feedback/StatusBadge';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useUiMode } from '@hooks/uiMode';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { fmtMb, relativeTime } from '@lib/storageFormat';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import { storage } from '../store/storage';
import { useStorage } from '../store/state';
import { TrashIcon } from '@components/icons/lucide';

export function CdrCard() {
  const t = usePageColors();
  const { c, hydrated } = useStorage(
    useShallow(s => ({ c: s.cdr, hydrated: s.hydrated })),
  );
  const toggleLocked =
    !c.ready ||
    c.togglePending ||
    c.cleanupPending ||
    c.writesPending > 0 ||
    c.saveQueued;
  const slidersLocked =
    !hydrated ||
    !c.ready ||
    c.cleanupPending ||
    c.togglePending ||
    c.writesPending > 0;
  const cleanLocked =
    !c.ready ||
    !c.enabled ||
    c.cleanupPending ||
    c.writesPending > 0 ||
    c.saveQueued;
  const i = c.info;
  const monitor = !c.enabled
    ? { text: tr('common.disabled'), color: undefined }
    : i?.monitoringActive
    ? { text: tr('common.running'), color: t.online }
    : { text: tr('common.idle'), color: t.onSurfaceVariant };
  const slider = (
    key: 'reservedSpaceMb' | 'protectedHours' | 'minFilesKeep',
    name: string,
    desc: string,
    min: number,
    max: number,
    step: number,
    label: (n: number) => string,
    last = false,
  ) => (
    <SliderRow
      name={tr(name)}
      desc={tr(desc)}
      mark={key}
      last={last}
      value={c[key]}
      min={min}
      max={max}
      step={step}
      label={label(c[key])}
      disabled={slidersLocked}
      onChange={x => storage.setCdrLimit(key, x)}
    />
  );
  const onePage = useUiMode(s => s.newInterface);
  return (
    <WCard
      icon={TrashIcon}
      title={tr('recording.cdr_title')}
      titleBadge={
        <StatusBadge
          state={c.enabled ? 'active' : 'inactive'}
          text={tr(c.enabled ? 'status.on' : 'status.off')}
        />
      }
    >
      {/* The new interface has it at the top. */}
      {!onePage && (
        <SwitchRow
          name={tr('recording.cdr_auto_delete')}
          desc={tr('recording.cdr_auto_delete_desc')}
          value={c.enabled}
          disabled={toggleLocked}
          onChange={on => storage.toggleCdr(on)}
        />
      )}
      {!onePage && i?.recommendAutoCleanup && (
        <InfoNote
          warning
          text={`${tr('recording.cdr_recommend_label_v2')}: ${tr(
            'recording.cdr_recommend_text',
          )}`}
        />
      )}
      <InfoBox
        rows={[
          {
            label: tr('recording.cdr_path'),
            value: i ? i.cdrPath || tr('recording.not_found') : '--',
          },
          {
            label: tr('recording.cdr_usage'),
            value: i?.cdrUsageFormatted || '--',
          },
          {
            label: tr('recording.cdr_files'),
            value: i?.cdrFileCount == null ? '--' : String(i.cdrFileCount),
          },
          {
            label: tr('recording.cdr_protected'),
            value: i?.cdrProtectedFormatted || '--',
          },
          {
            label: tr('recording.cdr_deletable'),
            value: i?.cdrDeletableFormatted || '--',
          },
          {
            label: tr('recording.cdr_bg_monitor'),
            value: i ? monitor.text : '--',
          },
          {
            label: tr('recording.cdr_last_cleanup'),
            value: i ? relativeTime(i.lastCleanupTime) : '--',
          },
        ]}
      />
      <View style={styles.gap12} />
      {slider(
        'reservedSpaceMb',
        'recording.cdr_reserved',
        'recording.cdr_reserved_desc',
        100,
        20000,
        100,
        fmtMb,
      )}
      {slider(
        'protectedHours',
        'recording.cdr_protect_recent',
        'recording.cdr_protect_recent_desc',
        0,
        168,
        12,
        n => tr('recording.unit_hours', { n }),
      )}
      {slider(
        'minFilesKeep',
        'recording.cdr_min_keep',
        'recording.cdr_min_keep_desc',
        0,
        100,
        5,
        String,
        true,
      )}
      <View style={styles.gap12}>
        <WButton
          danger
          full
          label={tr('recording.cdr_cleanup_now_v2')}
          disabled={cleanLocked}
          onPress={() => storage.cleanCdr()}
        />
      </View>
      <InfoBox
        rows={[
          {
            label: tr('recording.cdr_total_freed'),
            value: i ? i.totalBytesFreedFormatted || '0 B' : '--',
          },
          {
            label: tr('recording.cdr_files_deleted'),
            value:
              i?.totalFilesDeleted == null ? '--' : String(i.totalFilesDeleted),
          },
        ]}
      />
    </WCard>
  );
}

const styles = StyleSheet.create({
  gap12: { marginTop: 12 },
});
