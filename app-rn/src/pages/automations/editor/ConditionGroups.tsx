// Shared: conditions in brackets: each group has its own AND or OR.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ConditionGroup, StepOption } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import BtnGroup from '@components/buttons/BtnGroup';
import { usePageColors } from '@theme/colors';
import { useTints } from '@features/automations/rules/looks';
import { AddButton, RoundIcon } from './parts';
import { Steps } from './StepList';
import { TrashIcon } from '@components/icons/lucide';

const andOr = () => [
  { value: 'AND', label: tr('automation.logic_and') },
  { value: 'OR', label: tr('automation.logic_or') },
];

export function Logic({
  options,
  value,
  onChange,
}: {
  /** The car's words for them. */
  options?: { value: string; label: string }[];
  value: string | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.logic}>
      <BtnGroup
        options={options ?? andOr()}
        value={value || 'AND'}
        onChange={onChange}
      />
    </View>
  );
}

export default function ConditionGroups({
  options,
  groups,
  onChange,
}: {
  options: StepOption[];
  groups: ConditionGroup[];
  /** Undefined when none is left. */
  onChange: (groups: ConditionGroup[] | undefined) => void;
}) {
  const t = usePageColors();
  const [tint, soft] = useTints()('if');
  const change = (i: number, c: Partial<ConditionGroup>) =>
    onChange(groups.map((g, j) => (i === j ? { ...g, ...c } : g)));
  const remove = (i: number) =>
    onChange(groups.length > 1 ? groups.filter((_, j) => j !== i) : undefined);
  return (
    <>
      {groups.map((g, i) => (
        <View
          key={i}
          style={[
            styles.group,
            { borderStartColor: tint, backgroundColor: soft },
          ]}
        >
          <View style={styles.head}>
            <Text
              style={[
                styles.title,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {`${tr('automation.condition_group')} ${i + 1}`}
            </Text>
            <RoundIcon
              danger
              svg={TrashIcon}
              label={tr('automation.delete_group')}
              onPress={() => remove(i)}
            />
          </View>
          <Logic value={g.logic} onChange={logic => change(i, { logic })} />
          <Steps
            fixed
            hue="if"
            least={g.groups?.length ? 0 : 1}
            options={options}
            steps={g.conditions ?? []}
            onChange={conditions => change(i, { conditions })}
          />
        </View>
      ))}
      <AddButton
        color={tint}
        label={`${tr('automation.add_group')} +`}
        onPress={() =>
          onChange([...groups, { logic: 'AND', conditions: [{}], groups: [] }])
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  logic: { marginVertical: 6 },
  group: {
    marginTop: 10,
    padding: 12,
    borderStartWidth: 2,
    borderTopEndRadius: 12,
    borderBottomEndRadius: 12,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontWeight: '500' },
});
