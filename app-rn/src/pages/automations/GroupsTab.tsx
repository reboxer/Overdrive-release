// Shared: action groups: actions kept together, to run from any automation or key.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import FormField from '@components/forms/FormField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import {
  canSaveGroup,
  changeGroup,
  closeGroup,
  openGroup,
  removeGroup,
  runGroup,
  saveGroup,
  useAutomations,
} from '@features/automations/automationsStore';
import { BackupButtons } from './AutomationsTab';
import SignalPoll from './editor/SignalPoll';
import StepList from './editor/StepList';
import { icon } from '@features/automations/rules/looks';
import { recipe } from '@features/automations/rules/recipe';
import { optionsOf } from '@features/automations/rules/schema';
import RuleCard from './RuleCard';
import { Head, useNames, Waiting } from '@features/automations/shared';
import EmptyState from '@components/feedback/EmptyState';
import { PlusIcon } from '@components/icons/lucide';

function Editor() {
  const { g, schema, busy, ready } = useAutomations(
    useShallow(s => ({
      g: s.groupDraft,
      schema: s.schema,
      busy: s.busy,
      ready: canSaveGroup(s),
    })),
  );
  if (!g) return null;
  return (
    <WCard title={tr('automation.group_editor_title')}>
      <SignalPoll />
      <FormField
        label={tr('automation.group_name')}
        placeholder={tr('automation.group_name_placeholder')}
        value={g.name}
        onChangeText={name => changeGroup({ name })}
      />
      <StepList
        hue="group"
        label={tr('automation.group_actions')}
        options={optionsOf(schema, 'actions')}
        steps={g.actions}
        onChange={actions => changeGroup({ actions })}
        depth={1}
      />
      <View style={styles.actions}>
        <WButton secondary label={tr('common.cancel')} onPress={closeGroup} />
        <WButton
          label={tr('automation.save_group')}
          disabled={busy || !ready}
          onPress={saveGroup}
        />
      </View>
    </WCard>
  );
}

export default function GroupsTab() {
  const { groups, groupDraft, schema, failed } = useAutomations(
    useShallow(s => ({
      groups: s.groups,
      groupDraft: s.groupDraft,
      schema: s.schema,
      failed: s.failed,
    })),
  );
  const names = useNames();
  if (groupDraft) return <Editor />;
  return (
    <>
      <Head title={tr('automation.groups_title')}>
        <BackupButtons of="groups" />
        <WButton
          secondary
          icon={PlusIcon}
          label={tr('automation.new_group')}
          onPress={() => openGroup()}
        />
      </Head>
      {!groups ? (
        <Waiting failed={failed.groups} />
      ) : !groups.length ? (
        <EmptyState
          quiet
          icon={icon('group')}
          title={tr('automation.groups_empty')}
          text={tr('automation.groups_empty_hint')}
        />
      ) : (
        groups.map(g => (
          <RuleCard
            key={g.id}
            name={g.name}
            info={tr('automation.group_action_count', {
              count: g.actions.length,
              n: g.actions.length,
            })}
            lines={
              schema
                ? recipe({ actions: g.actions }, schema, names, 'actions')
                : []
            }
            run={() => runGroup(g.id)}
            copyLabel={tr('automation.copy_group')}
            onCopy={() => openGroup({ name: g.name, actions: g.actions })}
            editLabel={tr('automation.edit_group')}
            onEdit={() => openGroup(g)}
            onDelete={() => removeGroup(g)}
          />
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 20,
  },
});
