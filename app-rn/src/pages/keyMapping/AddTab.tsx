// Shared: the Add tab: a new or edited binding, the dashboard's buttons, and climate presets.
import ActionRow from '@components/buttons/ActionRow';
import FormField from '@components/forms/FormField';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { showToast } from '@platform/toast';
import type { QuickControl } from '@api/endpoints/keymap';
import { tr } from '@i18n/useT';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import ActionPicker from './ActionPicker';
import { describe, km } from './actionText';
import ClimatePreset, { isClimatePreset, presetOf } from './ClimatePreset';
import KeyPicker from './KeyPicker';
import {
  addStep,
  editForm,
  removeQuick,
  saveBinding,
  saveFormAsQuick,
  useKeymap,
} from './keymapStore';
import { Hint, RoundButton, Tile, TileText } from './parts';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  PenLineIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from '@components/icons/lucide';

/** What runs, in order, before the action chosen above. */
function Steps() {
  const { steps, lists } = useKeymap(
    useShallow(s => ({
      steps: s.form.steps,
      lists: s.lists,
    })),
  );
  if (!steps.length) return null;
  const move = (from: number, to: number) =>
    editForm(f => {
      const next = [...f.steps];
      next.splice(to, 0, ...next.splice(from, 1));
      return { ...f, steps: next };
    });
  return (
    <View style={styles.list}>
      {steps.map((s, i) => (
        <Tile key={i}>
          <TileText text={`${i + 1}. ${describe(s, lists)}`} />
          {steps.length > 1 && (
            <>
              <RoundButton
                icon={ArrowUpIcon}
                label={km('move_up')}
                disabled={i === 0}
                onPress={() => move(i, i - 1)}
              />
              <RoundButton
                icon={ArrowDownIcon}
                label={km('move_down')}
                disabled={i === steps.length - 1}
                onPress={() => move(i, i + 1)}
              />
            </>
          )}
          <RoundButton
            danger
            icon={XIcon}
            label={km('delete')}
            onPress={() =>
              editForm(f => ({ ...f, steps: f.steps.filter(x => x !== s) }))
            }
          />
        </Tile>
      ))}
    </View>
  );
}

function QuickControls({
  onEditPreset,
}: {
  onEditPreset: (q: QuickControl) => void;
}) {
  const { quick, failed, busy, lists } = useKeymap(
    useShallow(s => ({
      quick: s.quick,
      failed: s.quickFailed,
      busy: s.quickSaving,
      lists: s.lists,
    })),
  );
  const [label, setLabel] = useState('');
  return (
    <>
      <SettingRow last name={km('qc_title')} desc={km('qc_desc')} />
      <FormField
        inside
        label={km('qc_label')}
        maxLength={40}
        value={label}
        onChangeText={setLabel}
      />
      <View style={styles.list}>
        <WButton
          full
          secondary
          disabled={busy}
          label={km('qc_save')}
          onPress={async () => {
            if (await saveFormAsQuick(label)) setLabel('');
          }}
        />
        {quick?.map(q => (
          <Tile key={q.id}>
            <TileText
              text={`${q.label || q.id} — ${describe(q.action, lists)}`}
            />
            {isClimatePreset(q.action) && (
              <RoundButton
                icon={PenLineIcon}
                label={tr('common.edit')}
                disabled={busy}
                onPress={() => onEditPreset(q)}
              />
            )}
            <RoundButton
              danger
              icon={TrashIcon}
              label={km('qc_delete')}
              disabled={busy}
              onPress={() => removeQuick(q.id)}
            />
          </Tile>
        ))}
      </View>
      {quick?.length === 0 && <Hint text={km('qc_empty')} />}
      {!quick && failed && <Hint warn text={km('qc_not_loaded')} />}
    </>
  );
}

export default function AddTab({
  onPreset,
}: {
  onPreset: (y: number) => void;
}) {
  const { editing, saving } = useKeymap(
    useShallow(s => ({
      editing: !!s.form.editing,
      saving: s.saving,
    })),
  );
  const [preset, setPreset] = useState<QuickControl | null>(null);
  const [presetAt, setPresetAt] = useState(0);
  return (
    <>
      <WCard
        icon={editing ? PenLineIcon : PlusIcon}
        title={km(editing ? 'edit_title' : 'add_title')}
      >
        <KeyPicker />
        <ActionPicker />
        <Steps />
        <ActionRow style={styles.buttons}>
          <WButton
            full
            secondary
            icon={PlusIcon}
            label={km('add_step')}
            disabled={saving}
            onPress={addStep}
          />
          <WButton
            full
            icon={CheckIcon}
            label={km(editing ? 'save_changes' : 'add_binding')}
            disabled={saving}
            onPress={saveBinding}
          />
        </ActionRow>
        <Hint text={km('sequence_hint')} />
        <QuickControls
          onEditPreset={q => {
            const valid = !!presetOf(q);
            if (!valid) showToast(km('climate_preset_edit_invalid'), 'error');
            setPreset(valid ? q : null);
            onPreset(presetAt);
          }}
        />
      </WCard>
      <View onLayout={e => setPresetAt(e.nativeEvent.layout.y)}>
        <ClimatePreset
          key={preset?.id ?? 'new'}
          editing={preset}
          onDone={() => setPreset(null)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginTop: 14 },
  buttons: { marginTop: 16 },
  flex: { flex: 1 },
});
