// Shared: what the button does: one of the car's actions, an app, or a shell command.
import React, { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ListKind } from '@api/endpoints/keymap';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import InfoNote from '@components/feedback/InfoNote';
import TextInputField from '@components/forms/TextInputField';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import { carAction, km, nameOf } from './actionText';
import { CAR_ACTIONS, ENGINE_ONLY, GROUPS } from './keyActions';
import { CLIP_MAX, CLIPS, valuesOf, withClip } from './keyForm';
import { editAction, editForm, loadList, useKeymap } from './keymapStore';
import { Hint, Labelled, WideSelectRow } from './parts';

const LIST_TEXT: Record<
  ListKind,
  { loading: string; none: string; missing: string }
> = {
  audio: {
    loading: 'loading_audio',
    none: 'no_audio',
    missing: 'audio_missing',
  },
  automation: {
    loading: 'loading_automations',
    none: 'no_automations',
    missing: 'automation_missing',
  },
  actionGroup: {
    loading: 'loading_action_groups',
    none: 'no_action_groups',
    missing: 'action_group_missing',
  },
  apps: { loading: 'loading_apps', none: 'no_apps', missing: 'app_missing' },
};

function ClipWindow() {
  const { clip, before, after } = useKeymap(s => s.form);
  const seconds = (key: 'before' | 'after', last = false) => (
    <SliderRow
      last={last}
      name={km(`clip_${key}`)}
      label={km('clip_seconds', { n: key === 'before' ? before : after })}
      min={0}
      max={CLIP_MAX}
      step={1}
      value={key === 'before' ? before : after}
      onChange={v => editAction({ [key]: v })}
    />
  );
  return (
    <>
      <WideSelectRow
        name={km('clip_window')}
        last={clip !== 'custom'}
        value={clip}
        onChange={v => editForm(f => ({ ...withClip(f, v), touched: true }))}
        options={CLIPS.map(([value, text]) => ({ value, label: km(text) }))}
      />
      {clip === 'custom' && (
        <>
          {seconds('before')}
          {seconds('after', true)}
          <Hint text={km('clip_window_hint')} />
        </>
      )}
    </>
  );
}

function CarActionPicker() {
  const { form, lists, hybrid } = useKeymap(
    useShallow(s => ({
      form: s.form,
      lists: s.lists,
      hybrid: s.hybrid,
    })),
  );
  const { car, value } = form;
  const action = carAction(car);
  const list = action?.list;
  useEffect(() => {
    if (list) loadList(list);
  }, [list]);

  const language = i18next.language;
  const actions = useMemo(
    () =>
      CAR_ACTIONS.filter(
        a => hybrid !== false || a.id === car || !ENGINE_ONLY.includes(a.id),
      )
        .map(a => ({
          value: a.id,
          label: nameOf(a),
          group: tr(`automation.category_${a.group}`),
          rank: GROUPS.indexOf(a.group),
        }))
        .sort(
          (a, b) =>
            a.rank - b.rank ||
            a.label.localeCompare(b.label, language, { numeric: true }),
        ),
    [hybrid, car, language],
  );

  const items = valuesOf(form, lists, km);
  const known = items?.some(i => i.value === value);
  const only = (label: string) => [{ value: '', label }];
  const options =
    list && !items
      ? only(km(LIST_TEXT[list].loading))
      : !items?.length && !value
      ? only(list ? km(LIST_TEXT[list].none) : '')
      : [
          ...(items ?? []),
          ...(value && !known
            ? [
                {
                  value,
                  label: list
                    ? `${form.valueName || value} ${km(
                        LIST_TEXT[list].missing,
                      )}`
                    : value,
                },
              ]
            : []),
        ];
  return (
    <>
      <WideSelectRow
        name={km('curated_action')}
        value={car}
        onChange={v => editAction({ car: v, value: '', valueName: '' })}
        options={actions}
      />
      {action?.kind === 'manualClip' ? (
        <ClipWindow />
      ) : action?.kind === 'voice_assistant' ? (
        <Hint text={km('voice_assistant_hint')} />
      ) : (
        (list || !!action?.choices) && (
          <WideSelectRow
            last
            name={km('value')}
            value={items ? value || options[0].value : options[0].value}
            disabled={!options[0].value}
            onChange={v => editAction({ value: v })}
            options={options}
          />
        )
      )}
    </>
  );
}

function AppPicker() {
  const { app, appName, split } = useKeymap(s => s.form);
  const apps = useKeymap(s => s.lists.apps);
  useEffect(() => {
    loadList('apps');
  }, []);
  return (
    <>
      <WideSelectRow
        name={km('app')}
        value={app}
        onChange={v => editAction({ app: v })}
        options={[
          ...(app
            ? []
            : [{ value: '', label: km(apps ? 'pick_app' : 'loading_apps') }]),
          ...(apps ?? []),
          ...(app && !apps?.some(a => a.value === app)
            ? [{ value: app, label: appName || app }]
            : []),
        ]}
      />
      <SwitchRow
        last
        name={km('split_screen')}
        desc={km('split_screen_desc')}
        value={split}
        onChange={v => editAction({ split: v })}
      />
    </>
  );
}

export default function ActionPicker() {
  const { kind, cmd, advanced } = useKeymap(
    useShallow(s => ({
      kind: s.form.kind,
      cmd: s.form.cmd,
      advanced: s.config.allowAdvanced,
    })),
  );
  return (
    <>
      <WideSelectRow
        name={km('action')}
        value={kind}
        onChange={v => editAction({ kind: v })}
        options={[
          { value: 'curated', label: km('kind_curated') },
          { value: 'openApp', label: km('kind_open_app') },
          ...(advanced || kind === 'shell'
            ? [{ value: 'shell' as const, label: km('kind_shell') }]
            : []),
        ]}
      />
      {kind === 'curated' && <CarActionPicker />}
      {kind === 'openApp' && <AppPicker />}
      {kind === 'shell' && (
        <>
          <Labelled label={km('shell_cmd')}>
            <TextInputField
              stretch
              value={cmd}
              onChangeText={v => editAction({ cmd: v })}
            />
          </Labelled>
          <InfoNote warning text={km('shell_warn')} />
        </>
      )}
    </>
  );
}
