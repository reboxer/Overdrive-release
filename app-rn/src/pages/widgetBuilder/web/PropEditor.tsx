// Browser: one property in Advanced: a fixed value, or a formula over the car's readings with what it gives now.
import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { sizes } from '@theme/sizes';
import SelectField from '@components/forms/SelectField';
import TextInputField from '@components/forms/TextInputField';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import { clamp } from '@lib/values';
import Note from '@components/feedback/Note';
import { changeLayer } from './actions';
import { useBuilder, useWidget } from './builderStore';
import {
  collect,
  color,
  MAX_EXPR,
  parse,
  template,
  truthy,
  UNIT_WORDS,
  type BuiltLayer,
  type Layer,
  type Widget,
} from './engine';
import { NumberSlider, PALETTE, Prop, Seg, Swatches } from './fields';
import { freeze, insert, isFormula, suggest } from './formula';
import { errorWords, unknownWords } from './problems';
import { propLabel, VALUES } from './propNames';
import {
  channelOptions,
  isUnknown,
  signalLabel,
  signalOf,
  signalOptions,
} from './signals';
import { Code, rich, say, sayOr, Strong } from './text';

/** These start without a colour. */
const COLOURLESS = ['track', 'fill', 'stroke'];
const FUNCTIONS = [
  'fmt',
  'round',
  'min',
  'max',
  'clamp',
  'ramp',
  'known',
  'ifknown',
  'dist',
  'near',
  'height',
  'consumption',
  'tyre',
];

/** The names a formula, or the holes in a text, read. */
function namesIn(v: unknown): string[] {
  const names = new Set<string>();
  try {
    if (isFormula(v)) collect(parse(v.slice(1)), names);
    else if (typeof v === 'string')
      for (const part of template(v))
        if (typeof part !== 'string') collect(part.node, names);
  } catch {
    // The formula's own error is shown instead.
  }
  return [...names];
}

function valueText(
  w: Widget,
  l: BuiltLayer,
  name: string,
  kind: string,
): string {
  const v = l.vals[name];
  if (kind === 'txt') return `“${w.str(l, name)}”`;
  if (kind === 'bool')
    return say(
      v == null ? 'res_bool_none' : truthy(v) ? 'res_shown' : 'res_hidden',
    );
  if (kind === 'col') {
    if (v && typeof v === 'object')
      return color.hex((v as { col: number }).col);
    return typeof v === 'string' ? v : say('res_col_none');
  }
  if (v == null) return say('res_num_none');
  return typeof v === 'number' ? String(Number(v.toFixed(3))) : String(v);
}

function Result({ name, kind }: { name: string; kind: string }) {
  const t = useWebTokens();
  const w = useWidget();
  const l = w.layers[useBuilder(s => s.selected)];
  if (!l) return null;
  const fontSize = sizes.fs.caption;
  if (l.errors[name])
    return (
      <Text style={[styles.result, { color: t.danger, fontSize }]}>
        ✕ {errorWords(l.errors[name])}
      </Text>
    );
  const names = namesIn(l.src[name]);
  const known = names.filter(signalOf);
  const unknown = names.find(isUnknown);
  const v = l.vals[name];
  return (
    <Text style={[styles.result, { color: t.onSurfaceVariant, fontSize }]}>
      {rich('right_now', {
        value: (
          <>
            {kind === 'col' && !!v && typeof v === 'object' && (
              <span
                style={{
                  display: 'inline-block',
                  width: 13,
                  height: 13,
                  marginInlineEnd: 4,
                  borderRadius: 4,
                  verticalAlign: -2,
                  background: color.css((v as { col: number }).col),
                }}
              />
            )}
            <Strong>{valueText(w, l, name, kind)}</Strong>
          </>
        ),
      })}
      {known.length > 0 &&
        ` · ${say('from_signals', {
          list: known.map(signalLabel).join(', '),
        })}`}
      {unknown && (
        <Text style={{ color: t.warning }}> · {unknownWords(unknown)}</Text>
      )}
    </Text>
  );
}

const insertable = () => {
  const functions = say('ins_functions');
  const units = say('ins_units');
  return [
    ...signalOptions().map(o => ({ ...o, label: `${o.label} · ${o.value}` })),
    ...[...UNIT_WORDS, 'currency'].map(w => ({
      value: w,
      label: `${w} · ${say(`unitw_${w}`)}`,
      group: units,
    })),
    ...FUNCTIONS.map(f => ({
      value: `${f}()`,
      label: `${f}(…) · ${say(`fn_${f}`)}`,
      group: functions,
    })),
    {
      value: "mqtt('')",
      label: `mqtt('…') · ${say('mqtt_any')}`,
      group: say('mqtt_group'),
    },
    ...channelOptions(c => `mqtt('${c}')`),
  ];
};

function FormulaField({
  label,
  text,
  invalid,
  onChange,
}: {
  label: string;
  text: string;
  invalid: boolean;
  onChange: (text: string) => void;
}) {
  const t = useWebTokens();
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  const put = (what: string) => {
    const el = input.current as unknown as HTMLTextAreaElement | null;
    const from = el?.selectionStart ?? text.length;
    const next = insert(text, what, from, el?.selectionEnd ?? from);
    onChange(next.text);
    // Once the list has closed and given the focus back.
    setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(next.caret, next.caret);
    }, 350);
  };
  return (
    <>
      <TextInput
        ref={input}
        multiline
        value={text}
        maxLength={MAX_EXPR}
        numberOfLines={clamp(Math.ceil(text.length / 34), 1, 4)}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        accessibilityLabel={label}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.formula,
          {
            color: t.onSurface,
            backgroundColor: t.cssWell,
            borderColor: invalid
              ? t.danger
              : focused
              ? t.primary
              : t.outlineVariant,
          },
        ]}
      />
      <SelectField
        stretch
        label={say('insert_reading')}
        placeholder={say('insert_reading')}
        options={insertable()}
        value=""
        onChange={put}
      />
    </>
  );
}

function FixedValue({
  layer,
  name,
  kind,
  label,
}: {
  layer: Layer;
  name: string;
  kind: string;
  label: string;
}) {
  const t = useWebTokens();
  const v = layer[name];
  if (kind === 'num')
    return (
      <NumberSlider
        label={label}
        range={VALUES[name] ?? [0, 1, 0.01]}
        value={typeof v === 'number' ? v : undefined}
        rest={name === 'opacity' ? 1 : 0}
        onChange={n => changeLayer({ [name]: n ?? undefined })}
      />
    );
  if (kind === 'col') {
    const custom =
      typeof v === 'string' && v !== 'none' && !PALETTE.includes(v);
    return (
      <>
        <Swatches
          value={v}
          none={
            COLOURLESS.includes(name)
              ? v === 'none' || (v === undefined && name !== 'track')
              : undefined
          }
          onPick={c => changeLayer({ [name]: c })}
        />
        <Note>
          {custom
            ? rich('colour_custom', { c: <Code>{v}</Code> })
            : say('theme_colours_note')}
        </Note>
      </>
    );
  }
  if (kind === 'bool')
    return (
      <View style={styles.row}>
        <Toggle
          label={label}
          value={v === undefined || !!v}
          onChange={on => changeLayer({ [name]: on ? undefined : false })}
        />
        <Text style={{ color: t.onSurface, fontSize: sizes.fs.label }}>
          {say(v === undefined ? 'always_shown' : 'fixed_word')}
        </Text>
      </View>
    );
  return (
    <>
      <TextInputField
        stretch
        label={label}
        maxLength={200}
        value={v === undefined ? '' : String(v)}
        onChangeText={text =>
          changeLayer({ [name]: text || name !== 'unit' ? text : undefined })
        }
      />
      <Result name={name} kind={kind} />
    </>
  );
}

export default function PropEditor({
  layer,
  name,
  kind,
}: {
  layer: Layer;
  name: string;
  /** What it holds: num, col, txt or bool. */
  kind: string;
}) {
  const widget = useBuilder(s => s.widget);
  const built = widget.layers[useBuilder(s => s.selected)];
  const v = layer[name];
  const live = isFormula(v);
  const label = propLabel(name);
  const setLive = (on: boolean) =>
    on !== live &&
    changeLayer({
      [name]: on ? suggest(name, kind, v) : freeze(widget, built, name, kind),
    });
  return (
    <Prop
      label={label}
      hint={
        name === 'text'
          ? rich('prop.text_hint', { example: <Code>{'{soc}'}</Code> })
          : sayOr(`prop.${name}_hint`, '')
      }
      end={
        <Seg
          small
          label={label}
          options={[
            ['fixed', say(kind === 'txt' ? 'mode_words' : 'mode_fixed')],
            ['live', say('mode_live')],
          ]}
          value={live ? 'live' : 'fixed'}
          onChange={m => setLive(m === 'live')}
        />
      }
    >
      {live ? (
        <>
          <FormulaField
            label={label}
            text={v.slice(1)}
            invalid={!!built?.errors[name]}
            onChange={text => changeLayer({ [name]: `=${text}` })}
          />
          <Result name={name} kind={kind} />
        </>
      ) : (
        <FixedValue layer={layer} name={name} kind={kind} label={label} />
      )}
    </Prop>
  );
}

const styles = StyleSheet.create({
  result: { lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  formula: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 8,
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
