// Browser: the readings the preview draws: the car's own, or made-up ones to try the widget with.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { Signal } from './customWidgets';
import { sizes } from '@theme/sizes';
import InfoBar from './InfoBar';
import { useCompact } from '@components/layout/layout';
import SelectField from '@components/forms/SelectField';
import SliderTrack from '@components/forms/SliderTrack';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { useBuilder } from './builderStore';
import { mqttValue, num } from './engine/values';
import { Chip, Chips, Heading, Seg } from './fields';
import {
  feed,
  goLive,
  setMissing,
  setReading,
  setSituation,
  setUnits,
} from './readings';
import {
  liveText,
  optionLabel,
  optionsOf,
  plainText,
  signalLabel,
  signalOf,
  usedSignals,
  type ReadingText,
} from './signals';
import { setupOf, SITUATIONS } from './simulation';
import { Code, say } from './text';
import { END } from '@theme/sides';
import Note from '@components/feedback/Note';
import { SlidersVerticalIcon } from '@components/icons/lucide';

function Row({
  name,
  code,
  fast = false,
  inline = false,
  children,
}: {
  name: string;
  code?: string;
  /** Sent several times a second. */
  fast?: boolean;
  /** Stays on one line on phones. */
  inline?: boolean;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  const stacked = useCompact() && !inline;
  return (
    <View
      style={[
        styles.row,
        stacked && styles.rowStacked,
        { borderTopColor: t.hairline },
      ]}
    >
      <View style={!stacked && styles.flex}>
        <Text
          style={[styles.name, { color: t.onSurface, fontSize: sizes.fs.body }]}
        >
          {name}
          {fast && (
            <Text style={[styles.fast, { color: t.warning }]}>
              {'  '}
              {say('sim_live')}
            </Text>
          )}
        </Text>
        {code && (
          <Note>
            <Code>{code}</Code>
          </Note>
        )}
      </View>
      <View style={[styles.controls, stacked && styles.controlsStacked]}>
        {children}
      </View>
    </View>
  );
}

function Value({ now, none }: { now: ReadingText | null; none: string }) {
  const t = usePageColors();
  return (
    <Text
      style={[
        styles.value,
        {
          color: now ? t.primary : t.onSurfaceVariant,
          fontSize: sizes.fs.label,
        },
      ]}
    >
      {now ? now.value : none}
      {!!now?.unit && (
        <Text style={{ color: t.onSurfaceVariant }}> {now.unit}</Text>
      )}
    </Text>
  );
}

function LiveRow({ signal }: { signal: Signal }) {
  const v = useBuilder(s => s.values[signal.key]);
  return (
    <Row inline name={signalLabel(signal.key)} code={signal.key}>
      <Value now={liveText(signal, v)} none={say('live_none')} />
    </Row>
  );
}

function Control({ signal: s }: { signal: Signal }) {
  const compact = useCompact();
  const v = useBuilder(b => b.data[s.key]);
  const label = signalLabel(s.key);
  const set = (value: unknown) => setReading(s.key, value);
  if (s.type === 'bool')
    return <Toggle label={label} value={!!v} onChange={set} />;
  const options = optionsOf(s);
  if (options.length)
    return (
      <SelectField
        width={160}
        label={label}
        options={options.map(([o]) => ({
          value: o,
          label: optionLabel(s.key, o),
        }))}
        value={num(v) ?? options[0][0]}
        onChange={set}
      />
    );
  const min = s.min ?? 0;
  return (
    <SliderTrack
      label={label}
      min={min}
      max={s.max ?? min + 100}
      step={s.step || 1}
      value={num(v) ?? min}
      onChange={x => set(Number(x.toFixed(4)))}
      style={compact ? styles.flex : styles.slider}
    />
  );
}

function MadeUpRow({ signal }: { signal: Signal }) {
  const { key } = signal;
  const { v, missing } = useBuilder(
    useShallow(s => ({
      v: s.data[key],
      missing: s.missing.includes(key),
    })),
  );
  const now = missing ? null : plainText(signal, v);
  return (
    <Row name={signalLabel(key)} code={key} fast={signal.live}>
      <View
        style={[styles.control, missing && styles.off]}
        pointerEvents={missing ? 'none' : 'auto'}
      >
        <Control signal={signal} />
      </View>
      <Value now={now} none={`– ${say('sim_no_reading')}`} />
      <Chip
        label={say('sim_unknown')}
        on={missing}
        onPress={() => setMissing(key, !missing)}
      />
    </Row>
  );
}

/** Text readings: the currency of costs, and what Home Assistant sent. */
function TextRow({ name, channel }: { name: string; channel?: string }) {
  const { live, raw } = useBuilder(
    useShallow(s => ({
      live: s.live,
      raw: (s.live ? s.values : s.data)[name],
    })),
  );
  const label = channel
    ? say('mqtt_channel', { channel })
    : say('sim_currency');
  const seen = channel ? mqttValue(raw) : raw;
  const text = seen == null ? '' : String(seen);
  return (
    <Row
      inline={live}
      name={label}
      code={channel ? `mqtt('${channel}')` : name}
    >
      {live ? (
        <Value
          now={text ? { value: text, unit: '' } : null}
          none={say(channel ? 'mqtt_nothing' : 'live_none')}
        />
      ) : (
        <TextInputField
          width={200}
          label={label}
          placeholder={say(channel ? 'mqtt_free' : 'currency_hint')}
          maxLength={channel ? 256 : 8}
          value={raw == null ? '' : String(raw)}
          onChangeText={v => setReading(name, v || null)}
        />
      )}
    </Row>
  );
}

function Rows() {
  const { widget, live } = useBuilder(
    useShallow(s => ({
      widget: s.widget,
      live: s.live,
    })),
  );
  const used = usedSignals(widget)
    .map(signalOf)
    .filter(s => s !== undefined);
  const soc = signalOf('soc');
  const signals = used.length || !soc ? used : [soc];
  const costs =
    widget.names().includes('currency') ||
    signals.some(s => s.unit === 'currency');
  return (
    <View>
      {signals.map(s =>
        live ? (
          <LiveRow key={s.key} signal={s} />
        ) : (
          <MadeUpRow key={s.key} signal={s} />
        ),
      )}
      {costs && <TextRow name="currency" />}
      {widget.mqttChannels().map(c => (
        <TextRow key={c} name={`mqtt:${c}`} channel={c} />
      ))}
    </View>
  );
}

function UnitChoice() {
  const t = usePageColors();
  const units = useBuilder(s => s.units);
  return (
    <View style={styles.units}>
      <Text
        style={[styles.name, { color: t.onSurface, fontSize: sizes.fs.body }]}
      >
        {say('units_title')}
      </Text>
      <Seg
        label={say('units_distance')}
        options={(['km', 'mi'] as const).map(u => [u, say(`unit_${u}`)])}
        value={units.distance}
        onChange={distance => setUnits({ distance })}
      />
      <Seg
        label={say('units_tyres')}
        options={(['bar', 'psi', 'kpa'] as const).map(u => [
          u,
          say(`unit_${u}`),
        ])}
        value={units.tyre}
        onChange={tyre => setUnits({ tyre })}
      />
    </View>
  );
}

export default function DataCard() {
  const { live, canLive, situation, stale, still } = useBuilder(
    useShallow(s => ({
      live: s.live,
      canLive: s.canLive,
      situation: s.situation,
      stale: s.stale,
      still: s.reduceMotion,
    })),
  );
  return (
    <WCard
      icon={SlidersVerticalIcon}
      title={say('tab_data')}
      headerEnd={
        <StatusBadge
          state={live ? 'active' : 'inactive'}
          text={say(live ? 'live_badge' : 'sim_badge')}
        />
      }
    >
      <View style={styles.stack}>
        {canLive && !live && (
          <InfoBar
            text={say('live_paused')}
            action={say('back_to_live')}
            onPress={() => goLive(true)}
          />
        )}
        <Heading>{say('try_situation')}</Heading>
        <Chips>
          {SITUATIONS.map(id => (
            <Chip
              key={id}
              label={say(`scen_${id}`)}
              on={!live && situation === id}
              onPress={() => setSituation(id)}
            />
          ))}
        </Chips>
        {!live && (
          <View>
            <UnitChoice />
            <Row inline name={say('sim_stale')}>
              <Toggle
                label={say('sim_stale')}
                value={stale}
                onChange={on => feed({ stale: on })}
              />
            </Row>
            <Row inline name={say('sim_reduce_motion')}>
              <Toggle
                label={say('sim_reduce_motion')}
                value={still}
                onChange={on => feed({ reduceMotion: on })}
              />
            </Row>
          </View>
        )}
        <Rows />
        <Note>
          {live
            ? say('live_note')
            : say('sim_note') +
              (setupOf(situation)?.charge ? ` ${say('sim_note_charge')}` : '')}
        </Note>
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 6 },
  name: { fontWeight: '600' },
  fast: { fontSize: 10, fontWeight: '700' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  controlsStacked: { justifyContent: 'space-between' },
  control: { flexDirection: 'row', flexGrow: 1 },
  slider: { width: 140 },
  value: { minWidth: 64, fontWeight: '700', textAlign: END },
  off: { opacity: 0.38 },
  units: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginVertical: 8,
  },
});
