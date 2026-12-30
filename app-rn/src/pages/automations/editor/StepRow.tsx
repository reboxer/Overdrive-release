// Shared: one trigger, condition or action: what it is, its fields, and the actions inside it.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  FieldSpec,
  Step,
  StepOption,
  Value,
} from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { alert } from '@components/dialog/dialog';
import LineIcon from '@components/icons/LineIcon';
import InfoNote from '@components/feedback/InfoNote';
import { usePageColors } from '@theme/colors';
import { useAutomations } from '@features/automations/automationsStore';
import {
  icon,
  iconOf,
  hueOf,
  useTints,
  type Hue,
} from '@features/automations/rules/looks';
import {
  categoryLabel,
  optionsOf,
  stepChoices,
  withCurrent,
} from '@features/automations/rules/schema';
import {
  edit,
  fieldNow,
  newStep,
  setVariable,
} from '@features/automations/rules/steps';
import Field, { Cell, isWide, Select } from './fields';
import { SignalField, ValueField } from './SignalFields';
import StepList from './StepList';
import { InfoIcon } from '@components/icons/lucide';
/** A signal that only starts things: it has no value to read. */
const NOT_READ = ['mqttTrigger'];

const HELP: Record<string, string[]> = {
  variable: ['intro', 'unset', 'mutex'].map(k => `variables_help_${k}`),
  operatingMode: ['intro', 'on_only', 'on_and_off'].map(
    k => `operating_mode_help_${k}`,
  ),
};
HELP.setVariable = HELP.variable;

const explain = (o: StepOption) =>
  alert({
    title: o.label,
    message: o.mqtt
      ? `${o.description}\n\n${tr('automation.mqtt_topic')} ${o.mqtt}`
      : o.description,
    closeLabel: tr('common.close'),
  });

interface StepRowProps {
  options: StepOption[];
  step: Step;
  onChange: (step: Step) => void;
  /** Its colour until something is chosen. */
  hue: Hue;
  /** Its buttons. */
  end?: React.ReactNode;
  /** How many actions it is inside of. */
  depth?: number;
}

export default function StepRow({
  options,
  step,
  onChange,
  hue,
  end,
  depth = 0,
}: StepRowProps) {
  const t = usePageColors();
  const signals = useAutomations(s => optionsOf(s.schema, 'conditions'));
  const option = options.find(o => o.id === step.type);
  const [tint, soft] = useTints()(option ? hueOf(option) : hue);
  const tile = sizes.button.height > 48 ? 40 : 36;
  const top = depth === 0;

  const field = (v: FieldSpec) => {
    if (!option) return null;
    const spec = fieldNow(v, option, step, signals);
    const value = step.variables?.[v.id];
    const set = (next: Value) => onChange(setVariable(step, v.id, next));
    if (v.signalAddress) {
      const list = signals.filter(s => !NOT_READ.includes(s.id));
      return (
        <Cell wide key={v.id}>
          <SignalField
            options={
              option.nameField && !list.some(s => s.id === 'variable')
                ? [
                    ...list,
                    {
                      id: 'variable',
                      label: tr('automation.cond_mode_var'),
                      variables: [option.nameField],
                    },
                  ]
                : list
            }
            address={String(value ?? '')}
            onChange={set}
          />
        </Cell>
      );
    }
    return (
      <Cell key={v.id} wide={isWide(spec)}>
        {v.dynamic ? (
          <ValueField
            spec={spec}
            value={value}
            onChange={set}
            signals={readable(signals)}
          />
        ) : (
          <Field spec={spec} value={value} onChange={set} />
        )}
      </Cell>
    );
  };

  const inner = (
    key: 'childActions' | 'elseActions',
    label: string,
    h: Hue,
  ) => (
    <StepList
      options={options}
      steps={step[key] ?? []}
      onChange={list => onChange(edit(step, { [key]: list }))}
      label={tr(`automation.${label}`)}
      hue={h}
      depth={depth + 1}
    />
  );
  const help = top && option ? HELP[option.id] : undefined;

  return (
    <View
      style={[styles.row, { borderStartColor: tint, backgroundColor: t.tile }]}
    >
      <View style={styles.main}>
        <View
          style={[
            styles.icon,
            { width: tile, height: tile, backgroundColor: soft },
          ]}
        >
          <LineIcon
            icon={icon(option ? iconOf(option) : hue)}
            size={tile * 0.55}
            color={tint}
          />
        </View>
        <View style={styles.fields}>
          {!!option?.category && (
            <Text
              style={[
                styles.tag,
                { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
              ]}
            >
              {categoryLabel(option.category)}
            </Text>
          )}
          <View style={styles.cells}>
            <Cell>
              <View style={styles.type}>
                <View style={styles.grow}>
                  <Select
                    search
                    label={tr('automation.select')}
                    options={withCurrent(
                      stepChoices(options),
                      step.type,
                      v => `${v} ${tr('automation.option_unavailable')}`,
                    )}
                    value={step.type}
                    invalid={!step.type}
                    onChange={type =>
                      onChange(edit(step, blank(newStep(type, options))))
                    }
                  />
                </View>
                {top &&
                  !!option?.description &&
                  option.id !== 'operatingMode' && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={option.description}
                      hitSlop={10}
                      onPress={() => explain(option)}
                    >
                      <LineIcon icon={InfoIcon} size={20} color={t.outline} />
                    </Pressable>
                  )}
              </View>
            </Cell>
            {option?.variables?.map(field)}
            {option?.comparator && option.value && (
              <>
                <Cell>
                  <Field
                    spec={option.comparator}
                    value={step.comparator}
                    onChange={comparator =>
                      onChange(edit(step, { comparator }))
                    }
                  />
                </Cell>
                <Cell>
                  <ValueField
                    spec={option.value}
                    value={step.value}
                    onChange={value => onChange(edit(step, { value }))}
                    signals={readable(options).filter(o => o.id !== option.id)}
                    self={option.id}
                  />
                </Cell>
              </>
            )}
          </View>
          {help && (
            <InfoNote text={help.map(k => tr(`automation.${k}`)).join('\n')} />
          )}
        </View>
        {end}
      </View>
      {option?.hasChildActions &&
        (option.id === 'if'
          ? inner('childActions', 'then_actions', 'then')
          : inner('childActions', 'loop_body', 'loop'))}
      {option?.hasElseActions && inner('elseActions', 'else_actions', 'else')}
    </View>
  );
}

const lists = new WeakMap<StepOption[], StepOption[]>();
/** Those a value can be compared with. The same list each time, so it is sorted once. */
function readable(signals: StepOption[]): StepOption[] {
  let list = lists.get(signals);
  if (!list) {
    list = signals.filter(o => ![...NOT_READ, 'variable'].includes(o.id));
    lists.set(signals, list);
  }
  return list;
}

/** A step of another kind keeps nothing of the last one. */
const blank = (step: Step): Step => ({
  comparator: undefined,
  value: undefined,
  childActions: undefined,
  elseActions: undefined,
  ...step,
});

const styles = StyleSheet.create({
  row: {
    marginVertical: 4,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderStartWidth: 3,
    borderRadius: 12,
  },
  main: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  icon: { alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  fields: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 6 },
  tag: { fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  type: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
});
