// Car: the vehicle capacity dialog the hero's overline opens (DashboardFragment.showVehicleCapacityDialog,
// dialog_vehicle_capacity.xml): a summary, a model picker that fills in its pack size, and the capacity.
import React from 'react';
import { useRead } from '@hooks/useRead';
import { useStateFor } from '@hooks/useStateFor';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  dashboardApi,
  postVehicle,
  type SohStatus,
} from '@api/endpoints/dashboard';
import CarMenu from '@components/buttons/CarMenu';
import { useDialogLook } from '@components/dialog/dialogLook';
import Icon from '@components/icons/Icon';
import M3Dialog from '@components/dialog/M3Dialog';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { tr } from '@i18n/useT';
import { num } from '@i18n/number';
import { showToast } from '@platform/toast';
import { modelName, selectedModelId } from '@lib/dashboardModel';

interface Entry {
  id: string;
  title: string;
  nominalKwh: number;
}

interface Loaded {
  soh: SohStatus | null;
  selected: string | null;
  initialKwh: number;
  models: Entry[];
}

/** "82,5" and "1.234,5" as the classic field reads them: the last separator is the decimal point. */
function parseKwh(raw: string): number | null {
  const s = raw.trim();
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  const normalized =
    last >= 0
      ? s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1)
      : s;
  if (!/^\d*\.?\d+$|^\d+\.$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function sohText(s: SohStatus | null): string {
  const v = s?.displaySoh ?? -1;
  if (v > 0 && s?.displaySource === 'oem')
    return tr('dashboard.vehicle_dialog_soh_vehicle', { n: num(v, 1) });
  if (v > 0 && s?.displaySource === 'live')
    return tr('dashboard.vehicle_dialog_soh_live', { n: num(v, 1) });
  if (v > 0 && s?.displaySource === 'calibration')
    return tr('dashboard.vehicle_dialog_soh_last_charge', { n: num(v, 1) });
  if (v > 0) return `${v.toFixed(1)}%`;
  const u = tr('dashboard.vehicle_dialog_soh_unavailable');
  return u.charAt(0).toUpperCase() + u.slice(1);
}

async function readSetup(): Promise<Loaded> {
  const ignore = () => null;
  const [nominal, soh, manifest, selected] = await Promise.all([
    dashboardApi.nominalCapacity().catch(ignore),
    dashboardApi.soh().catch(ignore),
    dashboardApi.manifest().catch(ignore),
    dashboardApi.selectedModel().catch(ignore),
  ]);
  const models: Entry[] = (manifest?.models ?? []).flatMap(m => {
    const id = m.id ?? '';
    if (!id) return [];
    const title =
      id.toLowerCase() === 'seagull'
        ? tr('dashboard.vehicle_model_seagull')
        : m.name || m.title || id;
    return [{ id, title, nominalKwh: m.nominalKwh ?? 0 }];
  });
  return {
    soh,
    selected: selectedModelId(selected),
    initialKwh: nominal?.nominalKwh ?? 0,
    models,
  };
}

export default function VehicleDialog({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  /** After a save or reset: the hero reads its vehicle line again. */
  onSaved: () => void;
}) {
  const t = useTheme();
  const look = useDialogLook();
  const { data, reading } = useRead(['vehicleSetup'], readSetup, {
    off: !visible,
  });
  // Every time it opens it waits for the car and starts over.
  const loaded = reading ? null : data;
  const [typed, setKwhText] = useStateFor<string | null>(visible, () => null);
  const [chosen, setModel] = useStateFor<string | null>(visible, () => null);
  const [error, setError] = useStateFor<string | null>(visible, () => null);
  const [saving, setSaving] = useStateFor(visible, () => false);
  const modelChanged = chosen !== null;
  const kwhText =
    typed ??
    (loaded && loaded.initialKwh > 0 ? loaded.initialKwh.toFixed(1) : '');
  const model =
    chosen ?? loaded?.models.find(m => m.id === loaded.selected)?.id ?? null;

  const pending = tr('dashboard.vehicle_dialog_value_pending');
  const soh = loaded?.soh ?? null;
  const manual =
    !!loaded && (soh?.nominalSource === 'user' || loaded.selected != null);
  const nominal = soh?.nominalCapacityKwh ?? 0;
  const statusModel = (soh?.modelId || null) ?? loaded?.selected ?? null;
  const effective = soh?.estimatedCapacityKwh ?? 0;
  const cal = soh?.calibration;
  const calDate =
    cal?.soh && cal.soh > 0 && cal.timestampMs && cal.timestampMs > 0
      ? new Date(cal.timestampMs).toISOString().slice(0, 10)
      : null;
  const models = loaded?.models ?? [];
  const modelTitle = models.find(m => m.id === model)?.title ?? '';

  const save = async () => {
    const kwh = parseKwh(kwhText);
    if (kwh == null || kwh < 5 || kwh > 120) {
      setError(tr('dashboard.vehicle_dialog_invalid_capacity'));
      return;
    }
    setSaving(true);
    const network = tr('common.errors_network');
    const err =
      modelChanged && model
        ? await postVehicle(
            '/api/models/selected',
            { modelId: model, nominalKwh: kwh },
            'ok',
            network,
          )
        : await postVehicle(
            '/api/performance/soh/nominal',
            { nominalKwh: kwh },
            'success',
            network,
          );
    setSaving(false);
    if (err == null) {
      onSaved();
      onClose();
    } else {
      showToast(
        tr('dashboard.toast_failed_with_message', { error: err }),
        'error',
      );
    }
  };

  const reset = async () => {
    onClose();
    await postVehicle(
      '/api/performance/soh/nominal',
      { nominalKwh: null },
      'success',
      '',
    );
    await postVehicle(
      '/api/models/selected',
      { clearModelSelection: true },
      'ok',
      '',
    );
    onSaved();
  };

  const sub = { color: t.onSurfaceVariant };
  const label = (key: string) => (
    <Text style={[styles.label, sub]}>{tr(key)}</Text>
  );
  const value = (text: string) => (
    <Text style={[styles.value, { color: t.onSurface }]}>{text}</Text>
  );

  return (
    <M3Dialog
      visible={visible}
      title={tr('dashboard.vehicle_dialog_title')}
      onCancel={onClose}
      busy={saving}
      width={640}
      buttons={[
        { label: tr('common.action_cancel'), onPress: onClose },
        { label: tr('dashboard.vehicle_dialog_save'), onPress: save },
      ]}
    >
      <View
        style={[styles.summary, { backgroundColor: t.surfaceContainerHighest }]}
      >
        <View style={styles.row}>
          <Text style={[styles.detection, { color: t.onSurface }]}>
            {tr('dashboard.vehicle_dialog_detection', {
              source: loaded
                ? tr(
                    manual
                      ? 'dashboard.vehicle_dialog_detection_manual'
                      : 'dashboard.vehicle_dialog_detection_auto',
                  )
                : pending,
            })}
          </Text>
          <Pressable
            onPress={reset}
            disabled={!manual || saving}
            accessibilityRole="button"
            android_ripple={{ color: t.outlineVariant }}
            style={styles.textButton}
          >
            <Text
              style={[
                styles.buttonText,
                { color: t.primary },
                !(manual && !saving) && styles.disabled,
              ]}
            >
              {tr('dashboard.vehicle_dialog_reset')}
            </Text>
          </Pressable>
        </View>
        <View style={[styles.row, styles.gap20]}>
          <View style={styles.col}>
            {label('dashboard.vehicle_dialog_capacity_label')}
            {value(
              !loaded
                ? pending
                : nominal > 0
                ? `${nominal.toFixed(1)} kWh`
                : tr('diagnostics.soh_dialog_capacity_not_detected'),
            )}
          </View>
          <View style={styles.col}>
            {label('diagnostics.section_battery')}
            {value(loaded ? sohText(soh) : pending)}
          </View>
          <View style={styles.col}>
            {label('dashboard.vehicle_dialog_model_label')}
            {value(
              !loaded
                ? pending
                : statusModel
                ? modelName(statusModel)
                : tr('diagnostics.soh_dialog_model_not_selected'),
            )}
          </View>
        </View>
        {effective > 0 && (
          <Text style={[styles.small, styles.gap16, sub]}>
            {tr('dashboard.vehicle_dialog_summary_effective', {
              n: num(effective, 1),
            })}
          </Text>
        )}
        {calDate && (
          <Text style={[styles.small, styles.gap4, sub]}>
            {tr('dashboard.vehicle_dialog_summary_calibration', {
              value: num(cal!.soh!, 1),
              date: calDate,
            })}
          </Text>
        )}
      </View>

      <View style={styles.gap20}>
        <CarMenu
          items={models.map(m => ({ id: m.id, label: m.title }))}
          selected={model}
          maxHeight={200}
          onPick={id => {
            const kwh = models.find(m => m.id === id)?.nominalKwh ?? 0;
            setModel(id);
            if (kwh > 0) setKwhText(kwh.toFixed(1));
          }}
          trigger={(open, isOpen) => (
            <Pressable
              onPress={open}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              style={[
                styles.field,
                { borderColor: isOpen ? t.primary : t.outline },
              ]}
            >
              <Text
                style={[
                  styles.floating,
                  {
                    color: isOpen ? t.primary : t.onSurfaceVariant,
                    backgroundColor: look.frame.backgroundColor,
                  },
                ]}
              >
                {tr('dashboard.vehicle_dialog_model_label')}
              </Text>
              <Text style={[styles.input, styles.grow, { color: t.onSurface }]}>
                {modelTitle}
              </Text>
              <View style={isOpen && styles.flip}>
                <Icon name="expand" size={24} color={t.onSurfaceVariant} />
              </View>
            </Pressable>
          )}
        />
      </View>

      <View
        style={[
          styles.field,
          styles.gap16,
          { borderColor: error ? t.error : t.outline },
        ]}
      >
        <Text
          style={[
            styles.floating,
            {
              color: error ? t.error : t.onSurfaceVariant,
              backgroundColor: look.frame.backgroundColor,
            },
          ]}
        >
          {tr('dashboard.vehicle_dialog_capacity_label')}
        </Text>
        <TextInput
          value={kwhText}
          onChangeText={v => {
            setKwhText(v);
            setError(null);
          }}
          keyboardType="decimal-pad"
          style={[
            styles.input,
            styles.grow,
            styles.textInput,
            { color: t.onSurface },
          ]}
          selectionColor={t.primary}
        />
        <Text style={[styles.input, sub]}>
          {tr('dashboard.vehicle_dialog_capacity_suffix')}
        </Text>
      </View>
      <Text
        style={[
          styles.small,
          styles.helper,
          { color: error ? t.error : t.onSurfaceVariant },
        ]}
      >
        {error ?? tr('dashboard.vehicle_dialog_capacity_helper')}
      </Text>
    </M3Dialog>
  );
}

const styles = StyleSheet.create({
  summary: { borderRadius: 12, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center' },
  detection: { ...medium, flex: 1, fontSize: 14, lineHeight: 20 },
  textButton: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    justifyContent: 'center',
  },
  buttonText: { ...medium, fontSize: 14, letterSpacing: 0.1 },
  gap4: { marginTop: 4 },
  gap16: { marginTop: 16 },
  gap20: { marginTop: 20 },
  col: { flex: 1 },
  label: { ...medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.5 },
  value: { ...medium, fontSize: 16, lineHeight: 24, marginTop: 4 },
  small: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 16,
  },
  floating: {
    position: 'absolute',
    top: -9,
    start: 12,
    paddingHorizontal: 4,
    fontSize: 12,
    lineHeight: 16,
  },
  grow: { flex: 1 },
  input: { fontSize: 16, lineHeight: 24, letterSpacing: 0.5 },
  textInput: { paddingVertical: 0 },
  flip: { transform: [{ rotate: '180deg' }] },
  disabled: { opacity: 0.38 },
  helper: { marginTop: 4, marginLeft: 16 },
});
