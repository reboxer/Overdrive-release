// Shared: the battery's size in kWh and the model it belongs to; picking a model fills in its size.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLatest } from '@hooks/useLatest';
import { apiRaw } from '@api/client';
import { dashboardApi, hasPackChoice } from '@api/endpoints/dashboard';
import { performanceApi } from '@api/endpoints/performance';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { alert } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import { formDialog } from '@components/dialog/formDialog';
import SelectField from '@components/forms/SelectField';
import { labelled } from '../perfText';

const MIN = 5;
const MAX = 120;

interface Values {
  kwh: string;
  model: string;
  /** The model was picked here, so it is saved too. */
  picked: boolean;
  /** What was filled in, exactly: the field shows it rounded. */
  filled?: number;
  /** The model's own size, where the car may have another of several: it picks that itself. */
  carPicks?: boolean;
}

interface Model {
  id: string;
  name: string;
  kwh: number;
  /** Sold with several battery sizes. */
  several: boolean;
}

const filled = (kwh = 0, m?: Model): Partial<Values> => ({
  kwh: kwh ? kwh.toFixed(1) : '',
  filled: kwh || undefined,
  carPicks: !!m?.several && kwh.toFixed(1) === m.kwh.toFixed(1),
});

/** The model under its local name, where a market uses another. */
export function modelTitle(id: string, name?: string): string {
  const key = `vehicle.model_name_${id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')}`;
  if (i18next.exists(key)) return tr(key);
  return name || id.charAt(0).toUpperCase() + id.slice(1);
}

const parse = (text: string) => {
  const s = text.trim().replace(',', '.');
  return /^\d+(\.\d*)?$/.test(s) ? Number(s) : NaN;
};
const fits = (kwh: number) => kwh >= MIN && kwh <= MAX;
const rangeText = () =>
  labelled(tr('soh.modal_capacity_label'), `${MIN} - ${MAX}`);

function Fields({
  values,
  change,
}: {
  values: Values;
  change: (v: Partial<Values>) => void;
}) {
  const [models, setModels] = useState<Model[]>([]);
  const fill = useLatest(change);
  const typed = useRef(false);
  useEffect(() => {
    let live = true;
    const none = () => null;
    Promise.all([
      dashboardApi.nominalCapacity().catch(none),
      dashboardApi.manifest().catch(none),
      dashboardApi.selectedModel().catch(none),
    ]).then(([nominal, manifest, selected]) => {
      if (!live) return;
      const list = (manifest?.models ?? []).flatMap(m =>
        m.id
          ? [
              {
                id: m.id,
                name: modelTitle(m.id, m.name || m.title),
                kwh: m.nominalKwh ?? 0,
                several: hasPackChoice(m),
              },
            ]
          : [],
      );
      setModels(list);
      if (typed.current) return;
      const model = selected?.selectedModelId ?? '';
      const own = list.find(m => m.id === model);
      fill.current({ model, ...filled(nominal?.nominalKwh || own?.kwh, own) });
    });
    return () => {
      live = false;
    };
  }, [fill]);
  return (
    <View style={styles.fields}>
      <OutlinedField
        label={tr('soh.modal_capacity_label')}
        value={values.kwh}
        keyboardType="decimal-pad"
        error={values.kwh && !fits(parse(values.kwh)) ? rangeText() : null}
        onChangeText={kwh => {
          typed.current = true;
          change({ kwh, filled: undefined, carPicks: false });
        }}
      />
      <SelectField
        stretch
        label={tr('soh.modal_model_label')}
        value={values.model}
        options={[
          { value: '', label: tr('charge.filter_custom') },
          ...models.map(m => ({ value: m.id, label: m.name })),
        ]}
        onChange={model => {
          typed.current = true;
          const m = models.find(x => x.id === model);
          change({
            model,
            picked: true,
            carPicks: false,
            ...(m?.kwh ? filled(m.kwh, m) : {}),
          });
        }}
      />
    </View>
  );
}

/** What went wrong, or null. */
async function send(
  request: Promise<{
    ok: boolean;
    status: number;
    data: { ok?: boolean; success?: boolean; error?: string | null } | null;
  }>,
  done: 'ok' | 'success',
): Promise<string | null> {
  try {
    const { ok, status, data } = await request;
    return ok && data?.[done] === true ? null : data?.error || `HTTP ${status}`;
  } catch {
    return tr('errors.network');
  }
}

const selectModel = (body: object) =>
  send(apiRaw('/api/models/selected', { method: 'POST', body }), 'ok');
const setCapacity = (kwh: number | null) =>
  send(performanceApi.setNominal(kwh), 'success');

async function save(v: Values): Promise<string | null> {
  const { model, picked, carPicks } = v;
  const nominalKwh = v.filled ?? parse(v.kwh);
  if (picked && model)
    return selectModel({
      modelId: model,
      nominalKwh: carPicks ? null : nominalKwh,
    });
  if (carPicks && !picked) return null;
  const cleared = picked
    ? await selectModel({ clearModelSelection: true })
    : null;
  return cleared ?? setCapacity(nominalKwh);
}

const problem = async (message: string | null) => {
  if (message === null) return true;
  await alert({ message, closeLabel: tr('common.close') });
  return false;
};

/** True when something was saved. */
export async function capacityDialog(): Promise<boolean> {
  let auto = false;
  const saved = await formDialog<Values>({
    title: tr('soh.modal_title'),
    initial: { kwh: '', model: '', picked: false },
    confirmLabel: tr('soh.modal_save'),
    render: (values, change) => <Fields values={values} change={change} />,
    submit: async values =>
      problem(fits(parse(values.kwh)) ? await save(values) : rangeText()),
    extra: {
      id: 'auto',
      label: tr('soh.modal_reset'),
      onPress: async () => {
        auto = await problem(await setCapacity(null));
        return auto;
      },
    },
  });
  return saved || auto;
}

const styles = StyleSheet.create({ fields: { gap: 14 } });
