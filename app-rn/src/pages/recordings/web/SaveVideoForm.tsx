// Browser: "Save as one video" and "Save excerpt": how the video looks, which camera, from where to where, and sound.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TILES, type SaveLayout } from '@api/endpoints/recordings';
import { formDialog } from '@components/dialog/formDialog';
import ChoiceCards from '@components/forms/ChoiceCards';
import SelectField from '@components/forms/SelectField';
import TextInputField from '@components/forms/TextInputField';
import { SwitchRow } from '@components/rows/controlRows';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { bytesText } from './text';

export interface Range {
  /** Both in seconds. */
  at: number;
  length: number;
  bytes: number;
}
interface Values {
  layout: SaveLayout;
  camera: string;
  audio: boolean;
  from: string;
  to: string;
}
export type SaveChoice = Omit<Values, 'from' | 'to'> & {
  startMs?: number;
  endMs?: number;
};

const EXCERPT = 15;
const LONGEST = { camera: 900, grid: 3600, dashcam: 3600 };
const tenths = (n: number) => (Math.floor(n * 10) / 10).toFixed(1);
const numberOf = (text: string) =>
  text.trim() ? Number(text.replace(',', '.')) : NaN;

/** What the form says about the choices, and whether they can be saved. */
function check(v: Values, capped: boolean, range?: Range) {
  if (range) {
    const [from, to] = [numberOf(v.from), numberOf(v.to)];
    const seconds = to - from;
    const inside = from >= 0 && to <= range.length + 0.05;
    if (!inside || !(Math.round(seconds * 1000) >= 1000))
      return { ok: false, text: tr('events.clip_range_invalid') };
    if (seconds > LONGEST[v.layout])
      return { ok: false, text: tr(`events.dv_err_range_${v.layout}`) };
    if (v.layout === 'grid')
      return {
        ok: true,
        text: `${tr('events.clip_range_hint')} ≈ ${bytesText(
          (range.bytes * seconds) / range.length,
        )}`,
      };
  }
  if (v.layout !== 'dashcam')
    return { ok: true, text: tr(`events.dv_${v.layout}_hint`) };
  const hint = tr('events.dv_export_hint');
  return {
    ok: true,
    text: capped ? `${hint} ${tr('events.dv_export_capped')}` : hint,
  };
}

function Fields({
  layouts,
  capped,
  range,
  values,
  change,
}: {
  layouts: SaveLayout[];
  capped: boolean;
  range?: Range;
  values: Values;
  change: (c: Partial<Values>) => void;
}) {
  const t = usePageColors();
  const { ok, text } = check(values, capped, range);
  const field = (name: 'from' | 'to') => (
    <View style={styles.half}>
      <Text style={[styles.label, { color: t.onSurface }]}>
        {tr(`events.clip_${name}`)}
      </Text>
      <TextInputField
        label={tr(`events.clip_${name}`)}
        value={values[name]}
        stretch
        keyboardType="numeric"
        onChangeText={v => change({ [name]: v })}
      />
    </View>
  );
  return (
    <View style={styles.form}>
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.hint, { color: ok ? t.onSurfaceVariant : t.bad }]}
      >
        {text}
      </Text>
      {layouts.length > 1 && (
        <ChoiceCards
          across={1}
          options={layouts.map(l => ({
            value: l,
            label: tr(`events.dv_layout_${l}`),
          }))}
          value={values.layout}
          onChange={layout => change({ layout })}
        />
      )}
      {values.layout === 'camera' && (
        <SelectField
          stretch
          label={tr('events.dv_camera')}
          value={values.camera}
          options={TILES.map(c => ({
            value: c,
            label: tr(`events.dv_cam_${c}`),
          }))}
          onChange={camera => change({ camera })}
        />
      )}
      {range && (
        <View style={styles.row}>
          {field('from')}
          {field('to')}
        </View>
      )}
      <SwitchRow
        name={tr('events.dv_audio')}
        value={values.audio}
        onChange={audio => change({ audio })}
      />
    </View>
  );
}

/** Null when nothing should be saved. */
export async function chooseVideo(
  layouts: SaveLayout[],
  { capped = false, range }: { capped?: boolean; range?: Range } = {},
): Promise<SaveChoice | null> {
  const from = range
    ? Math.min(Math.floor(range.at), Math.max(0, range.length - EXCERPT))
    : 0;
  let picked: SaveChoice | null = null;
  await formDialog<Values>({
    title: tr(range ? 'events.clip_excerpt' : 'events.dv_export'),
    initial: {
      layout: layouts[0],
      camera: TILES[0],
      audio: true,
      from: tenths(from),
      to: tenths(range ? Math.min(range.length, from + EXCERPT) : 0),
    },
    confirmLabel: tr('events.dv_export_confirm'),
    render: (values, change) => (
      <Fields {...{ layouts, capped, range, values, change }} />
    ),
    submit: ({ from: start, to: end, ...v }) => {
      if (!check({ ...v, from: start, to: end }, capped, range).ok)
        return false;
      picked = {
        ...v,
        ...(range && {
          startMs: Math.round(numberOf(start) * 1000),
          endMs: Math.round(numberOf(end) * 1000),
        }),
      };
      return true;
    },
  });
  return picked;
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  hint: { fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1, gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
});
