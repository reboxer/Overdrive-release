// Shared: the form for a new automation, or for changing one.
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import {
  type RunMode,
  type Section,
  type Step,
} from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import FormField, { FormGroup } from '@components/forms/FormField';
import InfoNote from '@components/feedback/InfoNote';
import { useCompact } from '@components/layout/layout';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import {
  canSave,
  change,
  changeMode,
  checkCloud,
  closeForm,
  modeOf,
  save,
  useAutomations,
} from '@features/automations/automationsStore';
import ConditionGroups, { Logic } from './editor/ConditionGroups';
import Field from './editor/fields';
import SignalPoll from './editor/SignalPoll';
import { Steps } from './editor/StepList';
import {
  icon,
  SECTION_HUES,
  useTints,
} from '@features/automations/rules/looks';
import { joiner } from '@features/automations/rules/recipe';
import { clipWrong, usesCloud } from '@features/automations/rules/steps';

const MODES: RunMode[] = ['automatic', 'manual', 'disabled'];
export const modeOptions = () =>
  MODES.map(m => ({ value: m, label: tr(`automation.mode_${m}`) }));

function SectionBlock({
  section,
  first,
}: {
  section: Section;
  first: boolean;
}) {
  const t = usePageColors();
  const compact = useCompact();
  const draft = useAutomations(s => s.draft);
  const { id, options } = section;
  const hue = SECTION_HUES[id] ?? 'other';
  const [tint, soft] = useTints()(hue);
  // "Otherwise" hangs off the actions.
  const branch = id === 'elseActions';
  const indent = compact ? 16 : 28;
  return (
    <View
      style={[
        styles.section,
        { backgroundColor: t.well },
        !first && styles.after,
        branch && { marginStart: indent },
      ]}
    >
      {!first && (
        <View
          style={
            branch
              ? [styles.elbow, { borderColor: tint, start: -indent / 2 }]
              : [styles.link, { backgroundColor: tint }]
          }
        />
      )}
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: soft }]}>
          <LineIcon icon={icon(hue)} size={22} color={tint} />
        </View>
        <View style={styles.flex}>
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {section.label}
          </Text>
          {!!section.description && (
            <Text
              style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}
            >
              {section.description}
            </Text>
          )}
        </View>
      </View>
      {id === 'delay' || !options ? (
        <Field
          spec={{
            id,
            label: section.label,
            type: section.type ?? 'int',
            min: section.min,
            max: section.max,
          }}
          value={draft.delay}
          onChange={delay => change({ delay })}
        />
      ) : (
        <>
          {section.logic && (
            <Logic
              options={section.logic.options}
              value={draft.conditionLogic}
              onChange={conditionLogic => change({ conditionLogic })}
            />
          )}
          <Steps
            hue={hue}
            options={options}
            steps={(draft[id] as Step[] | undefined) ?? []}
            onChange={steps => change({ [id]: steps })}
            least={section.required}
            join={joiner(section, draft)}
          />
          {section.groups && (
            <ConditionGroups
              options={options}
              groups={draft.conditionGroups ?? []}
              onChange={conditionGroups => change({ conditionGroups })}
            />
          )}
        </>
      )}
    </View>
  );
}

export default function AddTab() {
  const { draft, schema, editing, busy, noCloud, failed, ready } =
    useAutomations(
      useShallow(s => ({
        draft: s.draft,
        schema: s.schema,
        editing: s.editing,
        busy: s.busy,
        noCloud: s.noCloud,
        failed: s.failed.schema,
        ready: canSave(s),
      })),
    );
  const cloud = usesCloud(draft);
  useEffect(() => {
    if (cloud) checkCloud();
  }, [cloud]);
  const badClip = clipWrong(draft.actions) || clipWrong(draft.elseActions);
  return (
    <WCard
      title={tr(
        editing === null
          ? 'automation.add_automation'
          : 'automation.edit_automation',
      )}
    >
      <SignalPoll />
      {!schema ? (
        <InfoNote
          warning={failed}
          text={
            failed
              ? tr('automation.failed_to_load_schema')
              : tr('common.loading')
          }
        />
      ) : (
        <>
          {cloud && noCloud && (
            <InfoNote warning text={tr('automation.cloud_required_warning')} />
          )}
          <FormGroup label={tr('automation.mode_label')}>
            <SelectField
              stretch
              label={tr('automation.mode_label')}
              options={modeOptions()}
              value={modeOf(draft)}
              onChange={changeMode}
            />
          </FormGroup>
          <FormField
            label={tr('automation.name_label')}
            placeholder={tr('automation.name_placeholder')}
            maxLength={64}
            value={draft.name ?? ''}
            onChangeText={name => change({ name })}
          />
          <View style={styles.sections}>
            {schema.map((section, i) => (
              <SectionBlock key={section.id} section={section} first={!i} />
            ))}
          </View>
          {badClip && (
            <InfoNote warning text={tr('automation.clip_window_invalid')} />
          )}
        </>
      )}
      <View style={styles.actions}>
        <WButton secondary label={tr('common.cancel')} onPress={closeForm} />
        <WButton
          label={tr('automation.save_automation')}
          disabled={busy || !ready}
          onPress={save}
        />
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  sections: { marginTop: 20 },
  section: { padding: 14, borderRadius: 20 },
  after: { marginTop: 24 },
  link: { position: 'absolute', start: 33, top: -24, width: 2, height: 24 },
  elbow: {
    position: 'absolute',
    top: -24,
    width: 14,
    height: 56,
    borderStartWidth: 2,
    borderBottomWidth: 2,
    borderBottomStartRadius: 12,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  title: { fontWeight: '600' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 20,
  },
});
