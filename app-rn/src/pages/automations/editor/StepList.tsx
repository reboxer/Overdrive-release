// Shared: steps in order, which can be moved, removed and added.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Step, StepOption } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { useAutomations } from '@features/automations/automationsStore';
import { icon, useTints, type Hue } from '@features/automations/rules/looks';
import { maxDepth } from '@features/automations/rules/schema';
import { keyOf } from '@features/automations/rules/steps';
import { AddButton, RoundIcon } from './parts';
import StepRow from './StepRow';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  TrashIcon,
} from '@components/icons/lucide';

const simple = new WeakMap<StepOption[], StepOption[]>();
/** Without those that hold other actions: it can't go deeper. */
function withoutInner(options: StepOption[]): StepOption[] {
  let list = simple.get(options);
  if (!list) {
    list = options.filter(o => !o.hasChildActions);
    simple.set(options, list);
  }
  return list;
}

/** The rows and the add button, without a frame. */
export function Steps({
  options,
  steps,
  onChange,
  hue,
  depth = 0,
  least = 0,
  join,
  fixed = false,
}: {
  options: StepOption[];
  steps: Step[];
  onChange: (steps: Step[]) => void;
  hue: Hue;
  depth?: number;
  /** This many can't be removed. */
  least?: number;
  /** The word between two rows. */
  join?: string;
  /** Their order doesn't matter. */
  fixed?: boolean;
}) {
  const t = usePageColors();
  const [tint, soft] = useTints()(hue);
  const deepest = useAutomations(s => depth >= maxDepth(s.schema));
  const swap = (i: number, j: number) => {
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const many = steps.length > 1;
  return (
    <>
      {steps.map((step, i) => (
        <React.Fragment key={keyOf(step)}>
          {i > 0 && join !== undefined && (
            <View style={[styles.join, { backgroundColor: soft }]}>
              <Text
                style={[
                  styles.joinText,
                  { color: t.onSurface, fontSize: sizes.fs.caption },
                ]}
              >
                {join}
              </Text>
            </View>
          )}
          <StepRow
            options={deepest ? withoutInner(options) : options}
            step={step}
            hue={hue}
            depth={depth}
            onChange={next => onChange(steps.map(s => (s === step ? next : s)))}
            end={
              (many || steps.length > least) && (
                <View style={styles.buttons}>
                  {many && !fixed && (
                    <>
                      <RoundIcon
                        svg={ChevronUpIcon}
                        label={tr('automation.move_up')}
                        disabled={i === 0}
                        onPress={() => swap(i, i - 1)}
                      />
                      <RoundIcon
                        svg={ChevronDownIcon}
                        label={tr('automation.move_down')}
                        disabled={i === steps.length - 1}
                        onPress={() => swap(i, i + 1)}
                      />
                    </>
                  )}
                  {steps.length > least && (
                    <RoundIcon
                      danger
                      svg={TrashIcon}
                      label={tr('automation.delete_row')}
                      onPress={() => onChange(steps.filter(s => s !== step))}
                    />
                  )}
                </View>
              )
            }
          />
        </React.Fragment>
      ))}
      <AddButton
        color={tint}
        label={`${tr('automation.add_row')} +`}
        onPress={() => onChange([...steps, {}])}
      />
    </>
  );
}

/** The actions inside another, or of a group. */
export default function StepList({
  label,
  hue,
  ...steps
}: { label: string } & React.ComponentProps<typeof Steps>) {
  const t = usePageColors();
  const [tint, soft] = useTints()(hue);
  return (
    <View
      style={[styles.inner, { borderStartColor: tint, backgroundColor: soft }]}
    >
      <View style={styles.heading}>
        <LineIcon icon={icon(hue)} size={16} color={tint} />
        <Text
          style={[
            styles.headingText,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
          ]}
        >
          {label}
        </Text>
      </View>
      <Steps hue={hue} {...steps} />
    </View>
  );
}

const styles = StyleSheet.create({
  join: {
    alignSelf: 'flex-start',
    marginStart: 10,
    paddingVertical: 2,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  joinText: {
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  buttons: { flexDirection: 'row', gap: 6, marginStart: 'auto' },
  inner: {
    marginTop: 8,
    padding: 10,
    borderStartWidth: 2,
    borderTopEndRadius: 12,
    borderBottomEndRadius: 12,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headingText: { fontWeight: '600' },
});
