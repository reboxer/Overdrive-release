// Car: the Battery health report (MainActivity.showBatteryHealthDialog, dialog_battery_health.xml), its reset, and
// taking the capacity seen at a full charge.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { performanceApi, type BatteryHealth } from '@api/endpoints/performance';
import { within } from '@api/within';
import { tr } from '@i18n/useT';
import { num } from '@i18n/number';
import {
  diagnosticsNative,
  type BatteryFile,
} from '@platform/diagnosticsNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import Icon from '@components/icons/Icon';
import { modelName } from '@lib/dashboardModel';
import { two } from '@lib/values';
import { isoDay } from '@lib/day';
import { healthPercent } from './batteryLook';
import { GAP, RADIUS } from './layout';

const READ_MS = 5000;
const SAVE_MS = 8000;
const RESET_MS = 20000;

const dayAndMinute = (ms: number) => {
  const d = new Date(ms);
  return `${isoDay(ms)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};
const kwh = (n: number) => `${n.toFixed(1)} kWh`;

/** Where the battery's size comes from, by the end of its text. */
const PACK_SOURCES: Record<string, string> = {
  user: 'user',
  auto: 'auto',
  user_model: 'model',
  user_model_variant: 'car',
};
const SOURCES = ['oem', 'frame_anchor', 'calibration', 'live'];

/** One report's texts; null hides its row. */
function describe(b: BatteryHealth | null, file: BatteryFile | null) {
  const none = tr('diagnostics.battery_health_dashes');
  const soh = healthPercent(b);
  const source = b?.displaySource ?? '';
  const nominal = b?.nominalCapacityKwh ?? file?.nominalKwh ?? 0;
  const nominalSource = b?.nominalSource ?? file?.nominalSource;
  const estimated = b?.estimatedCapacityKwh ?? 0;
  const cal = b?.calibration;
  const calibration = file?.calibration ?? cal?.soh ?? 0;
  const frame = b?.frameAnchor;
  const peak = frame?.peakKwh ?? 0;
  const samples = frame?.samples ?? 0;
  const required = frame?.requiredSamples ?? 3;
  return {
    soh,
    source:
      soh === null
        ? none
        : SOURCES.includes(source)
        ? tr(`diagnostics.soh_dialog_display_source_${source}`)
        : source,
    method:
      soh === null
        ? none
        : tr(
            `diagnostics.soh_dialog_method_${
              source === 'oem' ? 'vehicle' : 'estimated'
            }`,
          ),
    capacity: nominal > 0 ? kwh(nominal) : none,
    samples:
      calibration > 0
        ? tr('diagnostics.soh_dialog_samples_calibration', {
            n: num(calibration, 1),
          })
        : '—',
    updated:
      soh !== null
        ? dayAndMinute(Date.now())
        : file?.updatedMs
        ? dayAndMinute(file.updatedMs)
        : none,
    model: b?.modelId
      ? modelName(b.modelId)
      : tr('diagnostics.soh_dialog_model_not_selected'),
    pack:
      nominal > 0
        ? kwh(nominal)
        : tr('diagnostics.soh_dialog_capacity_not_detected'),
    packSource:
      nominal > 0 && nominalSource && nominalSource in PACK_SOURCES
        ? `(${tr(
            `diagnostics.soh_dialog_source_${PACK_SOURCES[nominalSource]}`,
          )})`
        : null,
    estimated: estimated > 0 ? kwh(estimated) : null,
    calibrated:
      cal?.soh && cal.soh > 0 && cal.timestampMs && cal.timestampMs > 0
        ? tr('diagnostics.soh_dialog_calibration_format', {
            value: num(cal.soh, 1),
            date: isoDay(cal.timestampMs),
          })
        : null,
    frame:
      peak > 0
        ? tr(
            samples < required
              ? 'diagnostics.soh_dialog_frame_anchor_pending_format'
              : 'diagnostics.soh_dialog_frame_anchor_format',
            { peak: num(peak, 2), samples, required },
          )
        : null,
    /** The capacity set doesn't fit what a full charge holds: this is the one to use. */
    observedKwh: frame?.mismatch && peak > 0 && nominal > 0 ? peak : null,
    mismatch: tr('diagnostics.soh_dialog_frame_mismatch_format', {
      peak: num(peak, 1),
      nominal: num(nominal, 1),
    }),
  };
}

function Fact({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string | null;
}) {
  const t = useTheme();
  return (
    <View style={styles.flex}>
      <Text style={[m3.labelSmall, styles.caps, { color: t.onSurfaceVariant }]}>
        {tr(label)}
      </Text>
      <Text style={[m3.bodyLarge, styles.mt4, { color: t.onSurface }]}>
        {value}
      </Text>
      {!!note && (
        <Text
          style={[m3.labelSmall, styles.mt2, { color: t.onSurfaceVariant }]}
        >
          {note}
        </Text>
      )}
    </View>
  );
}

async function saveObserved(observed: number) {
  let failure: string | null;
  try {
    const { ok, status, data } = await within(SAVE_MS, signal =>
      performanceApi.setNominal(Math.round(observed * 10) / 10, signal),
    );
    failure = !ok
      ? `HTTP ${status}`
      : data?.success === false
      ? data.error ?? ''
      : null;
  } catch {
    failure = tr('common.errors_network');
  }
  showToast(
    failure === null
      ? tr('diagnostics.toast_soh_observed_value_saved', {
          n: num(observed, 1),
        })
      : tr('diagnostics.toast_soh_observed_value_failed', { failure }),
    failure === null ? 'success' : 'error',
  );
}

function Report({ r }: { r: ReturnType<typeof describe> }) {
  const t = useTheme();
  const { close } = useDialogControl();
  const [saving, setSaving] = useState(false);
  const line = (
    <View style={[styles.rule, { backgroundColor: t.outlineVariant }]} />
  );
  return (
    <View style={[styles.page, { backgroundColor: t.surfaceContainerHigh }]}>
      <View style={styles.header}>
        <Icon name="battery_health" size={40} color={t.primary} />
        <View style={styles.flex}>
          <Text style={[m3.headlineSmall, { color: t.onSurface }]}>
            {tr('diagnostics.battery_health_title')}
          </Text>
          <Text
            style={[m3.bodySmall, styles.mt2, { color: t.onSurfaceVariant }]}
          >
            {tr('diagnostics.battery_health_subtitle')}
          </Text>
        </View>
      </View>
      <View
        style={[
          styles.hero,
          {
            backgroundColor: t.surfaceContainer,
            borderColor: t.outlineVariant,
          },
        ]}
      >
        <Text
          style={[
            styles.percent,
            {
              color:
                r.soh === null || r.soh >= 85
                  ? t.primary
                  : r.soh >= 70
                  ? t.statusWarning
                  : t.error,
            },
          ]}
        >
          {r.soh === null
            ? tr('diagnostics.battery_health_dashes')
            : `${r.soh.toFixed(1)}%`}
        </Text>
        <Text
          style={[
            m3.bodyMedium,
            styles.mt6,
            { color: r.soh === null ? t.outline : t.primary },
          ]}
        >
          {tr(
            r.soh === null
              ? 'diagnostics.soh_no_estimate_yet'
              : 'diagnostics.soh_estimation_active',
          )}
        </Text>
      </View>
      <View style={styles.facts}>
        <View style={styles.pair}>
          <Fact label="diagnostics.battery_health_source" value={r.source} />
          <Fact label="diagnostics.battery_health_method" value={r.method} />
        </View>
        <View style={styles.pair}>
          <Fact
            label="diagnostics.battery_health_capacity"
            value={r.capacity}
          />
          <Fact label="diagnostics.battery_health_samples" value={r.samples} />
        </View>
        <Fact
          label="diagnostics.battery_health_last_updated"
          value={r.updated}
        />
      </View>
      {line}
      <View style={styles.facts}>
        <View style={styles.pair}>
          <Fact label="diagnostics.soh_dialog_model_label" value={r.model} />
          <Fact
            label="diagnostics.soh_dialog_pack_capacity_label"
            value={r.pack}
            note={r.packSource}
          />
        </View>
        {r.estimated && (
          <Fact
            label="diagnostics.soh_dialog_estimated_capacity_label"
            value={r.estimated}
          />
        )}
        {r.calibrated && (
          <Fact
            label="diagnostics.soh_dialog_calibration_anchor_label"
            value={r.calibrated}
          />
        )}
        {r.frame && (
          <Fact
            label="diagnostics.soh_dialog_frame_anchor_label"
            value={r.frame}
          />
        )}
      </View>
      {r.observedKwh !== null && (
        <View style={[styles.warning, { backgroundColor: t.errorContainer }]}>
          <Text
            style={[m3.labelSmall, styles.caps, { color: t.onErrorContainer }]}
          >
            {tr('diagnostics.soh_dialog_frame_mismatch_title')}
          </Text>
          <Text
            style={[m3.bodyMedium, styles.mt4, { color: t.onErrorContainer }]}
          >
            {r.mismatch}
          </Text>
          <Button
            mode="contained"
            disabled={saving}
            onPress={async () => {
              setSaving(true);
              await saveObserved(r.observedKwh!);
              close('observed');
            }}
            buttonColor={t.secondaryContainer}
            textColor={t.onSecondaryContainer}
            style={[styles.button, styles.mt12]}
            contentStyle={styles.tall}
            labelStyle={m3.labelLarge}
          >
            {tr(
              `diagnostics.soh_dialog_use_observed_value${
                saving ? '_pending' : ''
              }`,
            )}
          </Button>
        </View>
      )}
      {line}
      <Button
        mode="outlined"
        disabled={saving}
        onPress={() => close('reset')}
        textColor={t.error}
        style={[styles.button, { borderColor: t.error }]}
        contentStyle={styles.tall}
        labelStyle={m3.labelLarge}
      >
        {tr('diagnostics.battery_health_reset')}
      </Button>
      <Text
        style={[m3.bodySmall, styles.resetNote, { color: t.onSurfaceVariant }]}
      >
        {tr('diagnostics.battery_health_reset_desc')}
      </Text>
    </View>
  );
}

async function confirmReset() {
  const sure = await showDialog({
    icon: 'warning',
    title: tr('diagnostics.dialog_reset_soh_title'),
    message: tr('diagnostics.dialog_reset_soh_message'),
    wide: true,
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'reset', label: tr('common.dialog_reset'), primary: true },
    ],
  });
  if (sure !== 'reset') return;
  let slow = false;
  try {
    const { ok, status, data } = await within(RESET_MS, signal => {
      signal.addEventListener('abort', () => (slow = true));
      return performanceApi.resetBatteryHealth(signal);
    });
    if (ok && data?.success)
      return showToast(tr('diagnostics.toast_soh_reset_success'), 'success');
    const reason = data?.error?.trim() || `HTTP ${status}`;
    showToast(
      tr('diagnostics.toast_soh_reset_failed_with_message', { reason }),
      'error',
    );
  } catch {
    // A slow reset can still be running, so it is not called a failure.
    showToast(
      tr(
        slow
          ? 'diagnostics.toast_soh_reset_slow_reply'
          : 'diagnostics.toast_soh_reset_failed_daemon_unreachable',
      ),
      slow ? 'warn' : 'error',
    );
  }
}

let open = false;

/** Reads the report, shows it and does what its buttons ask. Resolves once it is all over. */
export async function showBatteryHealth() {
  if (open) return;
  open = true;
  try {
    const [health, file] = await Promise.all([
      within(READ_MS, performanceApi.batteryHealth).catch(() => null),
      diagnosticsNative.batteryFile().catch(() => null),
    ]);
    const r = describe(health, file);
    const pressed = await showDialog({
      content: <Report r={r} />,
      wide: true,
      bleed: true,
      actions: [
        { id: 'close', label: tr('common.dialog_close'), primary: true },
      ],
    });
    if (pressed === 'reset') await confirmReset();
  } finally {
    open = false;
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 20,
  },
  hero: {
    alignItems: 'center',
    marginBottom: GAP,
    padding: 20,
    borderWidth: 1,
    borderRadius: RADIUS,
  },
  percent: { fontSize: 36, lineHeight: 44 },
  facts: { gap: 12, marginBottom: 16 },
  pair: { flexDirection: 'row' },
  caps: { textTransform: 'uppercase' },
  rule: { height: 1, marginBottom: 16 },
  warning: { marginBottom: GAP, padding: 20, borderRadius: RADIUS },
  button: { borderRadius: 20 },
  tall: { minHeight: 48 },
  resetNote: { marginTop: 6, marginStart: 4 },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt12: { marginTop: 12 },
});
