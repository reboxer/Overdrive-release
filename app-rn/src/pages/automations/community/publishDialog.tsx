// Shared: sharing an automation of this car, or updating the copy already shared.
import React from 'react';
import {
  CATEGORIES,
  getShared,
  publish,
  type Category,
  type Publication,
  type SharedDetail,
} from '@api/endpoints/community';
import {
  getActionGroups,
  type ActionGroup,
  type Automation,
  type Step,
} from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { alert } from '@components/dialog/dialog';
import { formDialog } from '@components/dialog/formDialog';
import FormField, { FormGroup } from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import { useAutomations } from '@features/automations/automationsStore';
import { someAction } from '@features/automations/rules/steps';
import { loadPage, loadPublished } from './communityStore';

const say = (key: string) => tr(`community.${key}`);

const runsShell = (a: Automation) =>
  [a.actions, a.elseActions].some(list =>
    someAction(list, s => /shell/i.test(s.type ?? '')),
  );

/** The action groups it runs, and those they run. */
function groupsOf(
  a: Automation,
  groups: ActionGroup[],
): Publication['actionGroups'] {
  const found: Publication['actionGroups'] = {};
  const walk = (list?: Step[]) =>
    list?.forEach(s => {
      const id = s.type === 'actionGroup' ? s.variables?.groupId : undefined;
      const group = groups.find(g => g.id === id);
      if (group && !found[group.id]) {
        found[group.id] = { name: group.name, actions: group.actions };
        walk(group.actions);
      }
      walk(s.childActions);
      walk(s.elseActions);
    });
  walk(a.actions);
  walk(a.elseActions);
  return found;
}

/** `shared`: the copy to update, when it is known already. */
export async function openPublish(localId: string, shared?: SharedDetail) {
  const rules = useAutomations.getState().automations?.[localId];
  if (!rules) {
    showToast(say('publish_no_source'), 'error');
    return;
  }
  if (runsShell(rules)) {
    alert({
      title: say('publish'),
      message: say('publish_shell_blocked'),
      closeLabel: tr('common.ok'),
    });
    return;
  }
  const { author, ids } = await loadPublished();
  const id = shared?.id ?? ids[localId];
  const copy =
    shared ?? (id ? await getShared(id).catch(() => undefined) : undefined);
  const update = id !== undefined;
  await formDialog({
    title: say(update ? 'update_title' : 'publish_title'),
    confirmLabel: say(update ? 'update' : 'publish'),
    initial: {
      authorName: author,
      name: shared?.name || rules.name || copy?.name || '',
      description: copy?.description ?? '',
      category: copy?.category ?? CATEGORIES[0],
    },
    render: (v, change) => (
      <>
        <FormField
          label={say('field_author')}
          maxLength={40}
          value={v.authorName}
          onChangeText={authorName => change({ authorName })}
        />
        <FormField
          autoFocus
          label={say('field_name')}
          maxLength={60}
          value={v.name}
          onChangeText={name => change({ name })}
        />
        <FormField
          label={say('field_desc')}
          lines={3}
          maxLength={500}
          value={v.description}
          onChangeText={description => change({ description })}
        />
        <FormGroup label={say('field_category')}>
          <SelectField<Category>
            stretch
            label={say('field_category')}
            options={CATEGORIES.map(c => ({
              value: c,
              label: say(`cat_${c}`),
            }))}
            value={v.category}
            onChange={category => change({ category })}
          />
        </FormGroup>
      </>
    ),
    submit: async v => {
      const authorName = v.authorName.trim();
      const name = v.name.trim();
      const description = v.description.trim();
      const lacks = !authorName
        ? 'err_author'
        : !name
        ? 'err_name'
        : !description
        ? 'err_description'
        : null;
      if (lacks) {
        showToast(say(lacks), 'error');
        return false;
      }
      try {
        const groups = await getActionGroups().catch(() => []);
        const updated = await publish(id, {
          authorName,
          name,
          description,
          category: v.category,
          rules,
          localId,
          actionGroups: groupsOf(rules, groups),
        });
        showToast(say(updated ? 'updated' : 'published'), 'success');
        loadPublished();
        loadPage(1);
        return true;
      } catch (e) {
        showToast(
          (e as Error).message ||
            say(update ? 'update_failed' : 'publish_failed'),
          'error',
        );
        return false;
      }
    },
  });
}
