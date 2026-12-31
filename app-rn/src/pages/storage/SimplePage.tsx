// Shared: Storage in the new interface: where new videos go, what takes the space there, and the choices most people
// need.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StorageType } from '@api/endpoints/externalStorage';
import { BigChoiceRow } from '@components/rows/BigChoices';
import { BigCard, BigRow, FixRow, MainRow } from '@components/rows/BigRows';
import { useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { fmtMb, formatSize } from '@lib/storageFormat';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import {
  nowOf,
  placesOf,
  simple,
  sizeName,
  sizesOf,
  volumeOf,
} from './store/simple';
import {
  anyDirty,
  cdrWanted,
  useStorage,
  type StorageState,
} from './store/state';
import { SdCardSlimIcon } from '@components/icons/lineIcons';
import { HardDriveIcon, TrashIcon, VideoIcon } from '@components/icons/lucide';

const t = (key: string, vars?: Record<string, unknown>) =>
  tr(`storage.simple_${key}`, vars ?? {});

/** What takes the space where the drive recordings go; nothing until every part of it is known. */
function SpaceMap({ s, type }: { s: StorageState; type: StorageType }) {
  const c = usePageColors();
  const { free, total } = volumeOf(s, type);
  const by = s.stats?.byVolume?.[type] ?? {};
  const cdr = s.cdr.info;
  if (
    !(total > 0) ||
    !s.stats?.byVolume ||
    s.stats.warming ||
    (type === 'SD_CARD' && !cdr)
  )
    return null;
  const sentry = by.sentry ?? 0;
  const rec =
    (by.normal ?? 0) +
    (by.oemDashcam ?? 0) +
    (by.replay ?? 0) +
    (by.proximity ?? 0);
  const cam = type === 'SD_CARD' ? cdr?.cdrUsage ?? 0 : 0;
  const parts = [
    { name: 'part_sentry', bytes: sentry, color: c.primary },
    { name: 'part_recordings', bytes: rec, color: c.tertiary },
    { name: 'part_dashcam', bytes: cam, color: c.warning },
    {
      name: 'part_other',
      bytes: Math.max(0, total - free - sentry - rec - cam),
      color: c.onSurfaceVariant,
    },
  ].filter(p => p.bytes > 0);
  return (
    <View style={styles.map}>
      <View style={[styles.bar, { backgroundColor: c.wellStrong }]}>
        {parts.map(({ name, bytes, color }) => (
          <View
            key={name}
            style={{
              width: `${Math.min(100, (bytes * 100) / total)}%`,
              backgroundColor: color,
            }}
          />
        ))}
      </View>
      <View style={styles.keys}>
        {parts.map(({ name, bytes, color }) => (
          <View key={name} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text
              style={{ color: c.onSurfaceVariant, fontSize: sizes.fs.body }}
            >
              {`${t(name)} ${formatSize(bytes)}`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function sizeNote(s: StorageState, type: StorageType, options: number[]) {
  const { recordingsLimitMb: rec = 0, surveillanceLimitMb: surv = 0 } = s.saved;
  const custom =
    !(rec === surv && options.includes(rec)) && rec > 0 && surv > 0;
  const most = Math.floor(volumeOf(s, type).total / 1e6);
  return [
    custom && t('size_now', { size: fmtMb(Math.min(rec + surv, most)) }),
    t('size_text'),
  ]
    .filter(Boolean)
    .join(' ');
}

export default function SimplePage() {
  const s = useStorage();
  const navigation = useNavigation();
  const advanced = useUiMode(u => u.advanced);
  const now = nowOf(s);
  const p = placesOf(s);
  const ready = s.loaded.settings && !s.sd.polling;
  const locked = !ready || !s.hydrated || s.simpleBusy || s.applying;
  const { sdCardAvailable, usbAvailable } = s.volumes;
  const uses = (type: StorageType) => p.rec === type || p.surv === type;
  // Without its power setting the page can't say what Sentry would do there.
  const places = [
    { value: 'INTERNAL' as const, shown: true, disabled: false },
    {
      value: 'SD_CARD' as const,
      shown: sdCardAvailable || uses('SD_CARD'),
      disabled: !sdCardAvailable || !s.usbPowerKnown,
    },
    {
      value: 'USB' as const,
      shown: usbAvailable || uses('USB'),
      disabled: !usbAvailable || !s.usbPowerKnown,
    },
  ].filter(o => o.shown);
  const place = ready && places.length > 1;
  // One size for both needs one place that works.
  const options =
    ready && p.rec === p.surv && !p.recLost && !p.survLost
      ? sizesOf(s, p.rec)
      : [];
  const size = options.length > 1;
  const { recordingsLimitMb, surveillanceLimitMb } = s.saved;
  const { cdr } = s;
  const cam =
    ready &&
    sdCardAvailable &&
    cdrWanted(s) &&
    !!cdr.info &&
    (cdr.enabled || (cdr.info.cdrUsage ?? 0) > 0 || advanced);
  const fix = () => {
    if (now.fix === 'retry') simple.retry();
    else if (anyDirty(s)) showToast(t('apply_first'), 'warn');
    else navigation.navigate('surveillance' as never);
  };
  const names = { INTERNAL: 'car', SD_CARD: 'sd', USB: 'usb' };
  return (
    <>
      <BigCard on={!!(now.ok || now.fault || now.strip)}>
        <MainRow
          icon={SdCardSlimIcon}
          name={now.title}
          state={now.text ?? ''}
          on={!!(now.ok || now.fault || now.strip)}
          fault={now.fault}
        />
        {(now.ok || (now.strip && !now.fault)) && (
          <SpaceMap s={s} type={p.recNow} />
        )}
        {now.strip && (
          <FixRow
            text={now.strip}
            button={now.fix === 'retry' ? tr('common.retry') : t('open_sentry')}
            onPress={fix}
          />
        )}
      </BigCard>
      {(place || size || cam) && (
        <BigCard>
          {place && (
            <BigChoiceRow
              first
              icon={HardDriveIcon}
              name={t('place')}
              note={p.choice ? undefined : t('pick_one')}
              options={places.map(({ value, disabled }) => ({
                value,
                disabled,
                label: t(`name_${names[value]}`),
              }))}
              value={p.choice}
              disabled={locked}
              onChange={simple.place}
            />
          )}
          {size && (
            <BigChoiceRow
              first={!place}
              icon={VideoIcon}
              name={t('size')}
              note={sizeNote(s, p.rec, options)}
              options={options.map(value => ({
                value,
                label: sizeName(value),
              }))}
              value={
                recordingsLimitMb === surveillanceLimitMb
                  ? recordingsLimitMb ?? null
                  : null
              }
              disabled={locked}
              onChange={simple.size}
            />
          )}
          {cam && (
            <BigRow
              first={!place && !size}
              icon={TrashIcon}
              name={t('cam')}
              note={
                cdr.protectedHours > 0
                  ? t('cam_text', { hours: cdr.protectedHours })
                  : t('cam_text_all')
              }
              toggle={{
                value: cdr.enabled,
                disabled:
                  locked ||
                  !cdr.ready ||
                  cdr.togglePending ||
                  cdr.cleanupPending ||
                  cdr.writesPending > 0 ||
                  cdr.saveQueued,
                onChange: simple.cam,
              }}
            />
          )}
        </BigCard>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  map: { marginHorizontal: 20, marginBottom: 16 },
  bar: {
    flexDirection: 'row',
    height: 18,
    borderRadius: 9,
    overflow: 'hidden',
  },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, marginTop: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
