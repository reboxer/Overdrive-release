// Browser: a layer in plain choices. They write the formulas; one they can't read back is left to Advanced.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import SelectField from '@components/forms/SelectField';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import Note from '@components/feedback/Note';
import { changeLayer, setSimple } from './actions';
import { useWidget } from './builderStore';
import type { Layer } from './engine/types';
import { num } from './engine/values';
import { TYPES } from './engine/layerTypes';
import { NumberInput, Prop, Section, Seg, Swatches } from './fields';
import {
  CONDITIONS,
  firstSteps,
  isFormula,
  readFraction,
  readSignal,
  readSteps,
  readTextReading,
  steps,
  textReading,
  type Steps,
  type TextReading,
} from './formula';
import { GeoEditor } from './layerFields';
import { Feeds, PartsEditor } from './objects';
import {
  channelOptions,
  conversionOf,
  isNumeric,
  readings,
  sampleText,
  signalLabel,
  signalOf,
  signalOptions,
  signalUnit,
} from './signals';
import { NoteLink, rich, say, Strong } from './text';

interface Props {
  layer: Layer;
}

function Custom({ what }: { what: string }) {
  return (
    <Note>
      {say('custom_formula', { what: say(what) })}{' '}
      <NoteLink
        label={say('edit_in_advanced')}
        onPress={() => setSimple(false)}
      />
    </Note>
  );
}

const topOf = (key: string) => signalOf(key)?.max ?? 100;
const levelKey = (type: string) => (type === 'capsule' ? 'level' : 'value');

function FullNow({ reading, full }: { reading: string; full: number }) {
  useWidget();
  const v = num(readings()[reading]);
  const share = clamp((v ?? 0) / (full || 1), 0, 1);
  return (
    <Note>
      {v === null
        ? say('now_no_reading_empty')
        : rich('now_full', {
            pct: <Strong>{`${Math.round(share * 100)}%`}</Strong>,
          })}
    </Note>
  );
}

function Level({ layer }: Props) {
  const t = usePageColors();
  const key = levelKey(layer.type);
  const now = readFraction(layer[key]);
  if (now ? !isNumeric(now.key) : isFormula(layer[key]))
    return <Custom what="what_it_shows" />;
  const reading = now?.key ?? 'soc';
  const full = now?.full ?? topOf(reading);
  const write = (k: string, top: number) =>
    changeLayer({ [key]: `=${k} / ${top || 1}` });
  return (
    <>
      <Prop label={say('shows')}>
        <SelectField
          stretch
          label={say('shows')}
          options={signalOptions(isNumeric)}
          value={reading}
          onChange={k => write(k, topOf(k))}
        />
      </Prop>
      <Prop label={say('full_at')} hint={say('full_at_hint')}>
        <View style={styles.row}>
          <NumberInput
            label={say('full_at')}
            value={full}
            onChange={n => n !== null && n > 0 && write(reading, n)}
          />
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {signalUnit(reading)}
          </Text>
        </View>
      </Prop>
      <FullNow reading={reading} full={full} />
    </>
  );
}

function Reading({ now }: { now: TextReading }) {
  const c = now.key ? conversionOf(now.key) : null;
  const sample = now.key ? num(readings()[now.key]) ?? 72.4 : 0;
  const choose = (v: string) => {
    if (v.startsWith('mqtt:'))
      changeLayer({ text: `{mqtt('${v.slice(5)}')}`, unit: undefined });
    else changeLayer(textReading(v, conversionOf(v)?.decimals ?? now.decimals));
  };
  return (
    <>
      <Prop label={say('reading')}>
        <SelectField
          stretch
          label={say('reading')}
          options={[
            ...signalOptions(isNumeric),
            ...channelOptions(ch => `mqtt:${ch}`, now.channel),
          ]}
          value={now.key ?? `mqtt:${now.channel}`}
          onChange={choose}
        />
      </Prop>
      {!now.key ? (
        <Note>{say('mqtt_note')}</Note>
      ) : c?.fn === 'tyre' ? (
        <Note>{say('tyre_unit_note')}</Note>
      ) : (
        <Prop label={say('shown_as')}>
          <Seg
            options={[0, c?.decimals === 2 ? 2 : 1].map(
              d => [d, sampleText(now.key ?? '', sample, d)] as const,
            )}
            value={now.decimals}
            onChange={d => changeLayer(textReading(now.key ?? '', d))}
          />
        </Prop>
      )}
      {now.key && <Note>{say('reading_note')}</Note>}
    </>
  );
}

function TextContent({ layer }: Props) {
  const { text } = layer;
  const now = readTextReading(text);
  const words = !/^=|\{/.test(String(text ?? ''));
  if (now ? now.key && !isNumeric(now.key) : !words)
    return <Custom what="this_text" />;
  return (
    <>
      <Seg
        options={[
          ['words', say('text_words')],
          ['reading', say('text_reading')],
        ]}
        value={now ? 'reading' : 'words'}
        onChange={v => {
          if (v === 'reading' && !now) changeLayer(textReading('soc', 0));
          if (v === 'words' && now)
            changeLayer({
              text: now.key ? signalLabel(now.key) : now.channel,
              unit: undefined,
            });
        }}
      />
      {now ? (
        <Reading now={now} />
      ) : (
        <TextInputField
          stretch
          label={say('text_words')}
          maxLength={120}
          value={String(text ?? '')}
          onChangeText={v => changeLayer({ text: v })}
        />
      )}
    </>
  );
}

function Trace({ layer }: Props) {
  const reading = readSignal(layer.value);
  if (reading ? !isNumeric(reading) : isFormula(layer.value))
    return <Custom what="this_trace" />;
  return (
    <>
      <Prop label={say('trace_reading')}>
        <SelectField
          stretch
          label={say('trace_reading')}
          options={signalOptions(isNumeric)}
          value={reading ?? 'speed'}
          onChange={k => changeLayer({ value: `=${k}` })}
        />
      </Prop>
      <Prop label={say('trace_window')}>
        <Seg
          options={[
            [60, say('min_1')],
            [120, say('min_2')],
            [300, say('min_5')],
          ]}
          value={num(layer.window) || 60}
          onChange={window => changeLayer({ window })}
        />
      </Prop>
    </>
  );
}

function Road({ layer }: Props) {
  return (
    <>
      <Prop label={say('sign_style')}>
        <Seg
          options={['eu', 'us', 'cn'].map(v => [v, say(`enum.${v}`)] as const)}
          value={String(layer.region ?? 'eu')}
          onChange={region => changeLayer({ region })}
        />
      </Prop>
      <Prop label={say('drives_on')}>
        <Seg
          options={['left', 'right'].map(v => [v, say(`enum.${v}`)] as const)}
          value={String(layer.side ?? 'left')}
          onChange={side => changeLayer({ side })}
        />
      </Prop>
      <Feeds layer={layer} formulas={false} />
    </>
  );
}

function Car({ layer }: Props) {
  return (
    <>
      <PartsEditor layer={layer} />
      <Prop label={say('motors')}>
        <Seg
          options={['awd', 'fwd', 'rwd'].map(
            v => [v, say(`enum.${v}`)] as const,
          )}
          value={String(layer.drive ?? 'awd')}
          onChange={drive => changeLayer({ drive })}
        />
      </Prop>
      <Feeds layer={layer} formulas={false} />
    </>
  );
}

const PulseNote = () => <Note>{say('pulse_note')}</Note>;
const ShapeNote = () => <Note>{say('shape_note')}</Note>;

const CONTENT: Record<string, React.ComponentType<Props>> = {
  ring: Level,
  bar: Level,
  capsule: Level,
  text: TextContent,
  spark: Trace,
  pulse: PulseNote,
  car: Car,
  road: Road,
};

/** The reading a layer's colour would follow. */
function colourReading({ type, ...layer }: Layer): string {
  const key =
    type === 'text'
      ? readTextReading(layer.text)?.key
      : type === 'spark'
      ? readSignal(layer.value) ?? 'speed'
      : readFraction(layer[levelKey(type)])?.key;
  return key && isNumeric(key) ? key : 'soc';
}

function StepsRow({
  now,
  onChange,
}: {
  now: Steps;
  onChange: (s: Steps) => void;
}) {
  const t = usePageColors();
  const unit = signalUnit(now.key);
  const at = (part: 'red' | 'amber', tint: string) => (
    <View style={styles.row}>
      <Text style={[styles.step, { color: tint, fontSize: sizes.fs.caption }]}>
        {say(`steps_${part}`)}
      </Text>
      <NumberInput
        label={say(`steps_${part}`)}
        value={now[part]}
        onChange={n => onChange({ ...now, [part]: n ?? 0 })}
      />
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
        {unit}
      </Text>
    </View>
  );
  return (
    <View style={styles.steps}>
      {at('red', t.bad)}
      {at('amber', t.warning)}
    </View>
  );
}

function Colour({ layer }: Props) {
  const key = layer.type === 'shape' ? 'fill' : 'color';
  const now = readSteps(layer[key]);
  if (!now && isFormula(layer[key])) return <Custom what="the_colour" />;
  return (
    <>
      <Seg
        options={[
          ['fixed', say('colour_one')],
          ['steps', say('colour_steps')],
        ]}
        value={now ? 'steps' : 'fixed'}
        onChange={v => {
          if ((v === 'steps') === !!now) return;
          changeLayer({
            [key]: now ? 'glowAccent' : firstSteps(colourReading(layer)),
          });
        }}
      />
      {now ? (
        <StepsRow now={now} onChange={s => changeLayer({ [key]: steps(s) })} />
      ) : (
        <Swatches
          value={layer[key]}
          onPick={name => changeLayer({ [key]: name })}
        />
      )}
      <Note>
        {say(
          now
            ? now.standard
              ? 'steps_standard_note'
              : 'steps_note'
            : 'theme_colours_note',
        )}
      </Note>
    </>
  );
}

function When({ layer }: Props) {
  const known = CONDITIONS.find(([, v]) => v === layer.visible)?.[0];
  return (
    <SelectField
      stretch
      label={say('h_when_to_show')}
      placeholder={say('cond_custom')}
      options={CONDITIONS.map(([id]) => ({ value: id, label: say(id) }))}
      value={known ?? ''}
      onChange={id =>
        changeLayer({ visible: CONDITIONS.find(c => c[0] === id)?.[1] })
      }
    />
  );
}

/** The sizes worth changing without formulas. */
const SIZE_KEYS = ['scale', 'r', 'w', 'h', 'width'];

export default function SimpleEditor({ layer }: Props) {
  const type = TYPES[layer.type];
  const Content = CONTENT[layer.type] ?? ShapeNote;
  return (
    <>
      <Section title={say('h_what_it_shows')}>
        <Content layer={layer} />
      </Section>
      {!type?.object && (
        <Section title={say('h_colour')}>
          <Colour layer={layer} />
        </Section>
      )}
      <Section title={say('h_when_to_show')}>
        <When layer={layer} />
      </Section>
      {type?.props.motion && !type.object && (
        <Section title={say('h_movement')}>
          <Seg
            options={[
              ['none', say('move_jump')],
              ['number', say('move_glide')],
              ['liquid', say('move_settle')],
            ]}
            value={String(layer.motion ?? 'none')}
            onChange={motion => changeLayer({ motion })}
          />
          <Note>{say('move_note')}</Note>
        </Section>
      )}
      <Section title={say('h_place')}>
        <Note>{say('drag_note')}</Note>
        {layer.type === 'text' ? (
          <Seg
            options={[
              [15, say('text_small')],
              [24, say('text_medium')],
              [34, say('text_large')],
              [46, say('text_huge')],
            ]}
            value={num(layer.size) || 24}
            onChange={size => changeLayer({ size })}
          />
        ) : (
          SIZE_KEYS.filter(k => type?.props[k] === 'geo').map(k => (
            <GeoEditor key={k} layer={layer} name={k} />
          ))
        )}
      </Section>
      <Note>
        {rich('need_more', {
          advanced: <Strong>{say('mode_advanced')}</Strong>,
        })}
      </Note>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  step: { fontWeight: '600' },
});
