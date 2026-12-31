// Shared: battery health in detail: the number, where it comes from, and the pack size it is measured against.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { performanceApi } from '@api/endpoints/performance';
import { timeOfDay, fullDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { capacityDialog, modelTitle } from './capacityDialog';
import { ChartCard } from '../parts';
import { num, say, useSohColor } from '../perfText';
import { readHealth, useHealth } from '../reportStore';
import { BatteryHealthIcon } from '@components/icons/lineIcons';
import { InfoIcon } from '@components/icons/lucide';
/** Where the battery's size comes from, by the end of its text. */
const SOURCES: Record<string, string> = {
  user: 'user',
  auto: 'auto',
  user_model: 'model',
  user_model_variant: 'car',
};

const soh = (key: string, args: Record<string, unknown> = {}) =>
  tr(`soh.${key}`, args);

export default function HealthCard({ onShown }: { onShown?: () => void }) {
  const t = usePageColors();
  const purple = useSohColor();
  const compact = useCompact();
  const h = useHealth();
  const [saving, setSaving] = useState(false);
  const ready = h !== null;
  useEffect(() => {
    if (ready) onShown?.();
  }, [ready, onShown]);

  const nominal = h?.nominalCapacityKwh ?? 0;
  const shown = h?.displaySoh ?? -1;
  const source = h?.displaySource ?? (h?.hasEstimate ? 'live' : 'unavailable');
  // The car's own index needs no pack size; every calculated one does.
  const needsSize = ready && nominal <= 0 && source !== 'oem';
  const has = !needsSize && shown > 0 && source !== 'unavailable';
  const verified = h?.calibration?.soh ?? 0;
  const verifiedOn = h?.calibration?.timestampMs
    ? fullDay(h.calibration.timestampMs)
    : '';
  const pct = (v: number) => num(v, 1);
  const peak = h?.frameAnchor?.mismatch ? h.frameAnchor.peakKwh ?? 0 : 0;
  const caption = !ready
    ? null
    : has
    ? source === 'calibration'
      ? soh('fallback_caption', {
          pct: pct(verified > 0 ? verified : shown),
          date: verifiedOn,
        })
      : null
    : needsSize
    ? null
    : soh('unavailable_caption');
  const hint = needsSize
    ? soh('set_battery_capacity_prompt')
    : ready && !h.hasEstimate
    ? say('soh_no_estimate')
    : null;

  const failed = (e: unknown) =>
    say('reset_failed', {
      error: (e as Error)?.message || tr('errors.generic'),
    });
  const reset = async () => {
    const yes = await confirmDialog({
      title: say('btn_reset'),
      body: say('confirm_reset_soh'),
      confirmLabel: say('btn_reset'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!yes) return;
    setSaving(true);
    try {
      const { data } = await performanceApi.resetBatteryHealth();
      if (!data?.success) throw new Error(data?.error ?? '');
      showToast(say('soh_reset_toast'), 'success');
      await readHealth();
    } catch (e) {
      showToast(failed(e), 'error');
    } finally {
      setSaving(false);
    }
  };
  const useObserved = async () => {
    const kwh = Math.round(peak * 10) / 10;
    setSaving(true);
    try {
      const { ok, data } = await performanceApi.setNominal(kwh);
      if (!ok || data?.success === false) throw new Error(data?.error ?? '');
      showToast(soh('observed_value_saved', { kwh: num(kwh, 1) }), 'success');
      await readHealth();
    } catch (e) {
      showToast(
        soh('observed_value_failed', {
          error: (e as Error)?.message || tr('errors.generic'),
        }),
        'warn',
      );
    } finally {
      setSaving(false);
    }
  };

  const small = { color: t.outline, fontSize: sizes.fs.caption };
  const tile = (label: string, value: string) => (
    <View style={[styles.tile, { backgroundColor: t.well }]}>
      <Text style={[styles.tileLabel, { color: t.outline }]}>
        {label.toUpperCase()}
      </Text>
      <Text
        style={[
          styles.tileValue,
          { color: t.onSurface, fontSize: sizes.fs.caption },
        ]}
      >
        {value}
      </Text>
    </View>
  );
  const origin =
    h?.nominalSource && h.nominalSource in SOURCES
      ? `(${soh(`nominal_source_${SOURCES[h.nominalSource]}`)})`
      : null;

  return (
    <ChartCard
      icon={BatteryHealthIcon}
      iconColor={purple}
      title={say('soh_card_title')}
      tint="168, 85, 247"
      end={
        <WButton
          danger
          label={say('btn_reset')}
          disabled={saving}
          onPress={reset}
        />
      }
    >
      <View style={[styles.main, compact && styles.mainStacked]}>
        <View style={styles.number}>
          {(has || !ready) && (
            <Text style={[styles.percent, { color: purple }]}>
              {has ? `${pct(shown)}%` : '--%'}
            </Text>
          )}
          {needsSize && (
            <Text style={[styles.prompt, { color: purple }]}>
              {soh('set_battery_capacity_prompt')}
            </Text>
          )}
          <Text style={[styles.gap, small]}>{say('active_soh')}</Text>
          {verified > 0 && source !== 'calibration' && (
            <Text style={[styles.gap, styles.centered, small]}>
              {soh('last_verified', { pct: pct(verified), date: verifiedOn })}
            </Text>
          )}
          {caption && (
            <Text style={[styles.gap, styles.centered, small]}>{caption}</Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={async () => {
            if (await capacityDialog()) readHealth();
          }}
          style={[
            styles.capacity,
            !compact && styles.grow,
            { backgroundColor: t.well, borderColor: t.hairline },
          ]}
        >
          <Text style={[styles.tileLabel, { color: t.outline }]}>
            {soh('battery_capacity_label').toUpperCase()}
          </Text>
          <Text
            style={[
              styles.capacityText,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {nominal > 0
              ? [
                  `${num(nominal, 1)} ${soh('kwh_unit')}`,
                  h?.modelId && modelTitle(h.modelId),
                ]
                  .filter(Boolean)
                  .join(' · ')
              : soh('tap_to_set')}
          </Text>
          {origin && <Text style={small}>{origin}</Text>}
        </Pressable>
      </View>
      <View style={styles.tiles}>
        {tile(
          say('meta_nominal'),
          nominal > 0 ? `${num(nominal, 1)} kWh` : '--',
        )}
        {tile(
          say('meta_updated'),
          h?.lastUpdated
            ? `${fullDay(h.lastUpdated)} ${timeOfDay(h.lastUpdated)}`
            : '--',
        )}
      </View>
      {hint && (
        <View style={[styles.hint, { backgroundColor: t.well }]}>
          <LineIcon icon={InfoIcon} size={16} color={t.tertiary} />
          <Text
            style={[
              styles.grow,
              { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
            ]}
          >
            {hint}
          </Text>
        </View>
      )}
      {peak > 0 && nominal > 0 && (
        <View
          style={[
            styles.mismatch,
            { backgroundColor: t.warningSoft, borderColor: t.warning },
          ]}
        >
          <Text
            style={[
              styles.mismatchTitle,
              { color: t.onSurface, fontSize: sizes.fs.label },
            ]}
          >
            {soh('frame_mismatch_title')}
          </Text>
          <Text
            style={[
              styles.mismatchBody,
              { color: t.onSurface, fontSize: sizes.fs.caption },
            ]}
          >
            {soh('frame_mismatch_body', {
              peak: num(peak, 1),
              nominal: num(nominal, 1),
            })}
          </Text>
          <View style={styles.start}>
            <WButton
              label={soh(
                saving ? 'use_observed_value_pending' : 'use_observed_value',
              )}
              disabled={saving}
              onPress={useObserved}
            />
          </View>
        </View>
      )}
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  mainStacked: { flexDirection: 'column', alignItems: 'stretch' },
  number: { alignItems: 'center', minWidth: 140, maxWidth: 420 },
  percent: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  prompt: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  gap: { marginTop: 4 },
  centered: { textAlign: 'center' },
  grow: { flex: 1 },
  capacity: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  capacityText: { marginVertical: 4, fontWeight: '600' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  tileLabel: { fontSize: 11, letterSpacing: 0.5 },
  tileValue: {
    marginTop: 2,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  mismatch: {
    marginTop: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  mismatchTitle: { fontWeight: '700' },
  mismatchBody: { marginTop: 6, lineHeight: 19 },
  start: { alignItems: 'flex-start', marginTop: 10 },
});
