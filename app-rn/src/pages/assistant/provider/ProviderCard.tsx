// Shared: the AI provider: on or off, whose, which models and the key.
import FormSelect from '@components/forms/FormSelect';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import AutoGrid from '@components/cards/AutoGrid';
import FormField from '@components/forms/FormField';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { gt, providerName } from '../assistantText';
import {
  editForm,
  pickProvider,
  saveProvider,
  switchEnabled,
  testProvider,
  useGenAi,
} from '../genAiStore';
import { AiButton, Actions } from '../parts';
import { PROVIDERS, TEXT_MODELS, VOICE_MODELS, VOICES } from './providerModels';
import SpeechFields from './SpeechFields';
import { CloudIcon } from '@components/icons/lucide';
const CUSTOM = '__custom__';

function ModelPicker({
  label,
  customLabel,
  hint,
  models,
  value,
  optional = false,
  onChange,
}: {
  label: string;
  customLabel: string;
  hint: string;
  models: string[];
  value: string;
  optional?: boolean;
  onChange: (model: string) => void;
}) {
  // Chosen by hand: an empty field alone doesn't say so.
  const [typing, setTyping] = useState(false);
  const listed = models.includes(value) || (optional && !value);
  const custom = typing || !listed;
  return (
    <FormSelect
      hint={hint}
      label={label}
      options={[
        ...(optional ? [{ value: '', label: gt('no_realtime') }] : []),
        ...models.map(m => ({ value: m, label: m })),
        { value: CUSTOM, label: gt('custom_model_ellipsis') },
      ]}
      value={custom ? CUSTOM : value}
      onChange={v => {
        setTyping(v === CUSTOM);
        onChange(v === CUSTOM ? '' : v);
      }}
    >
      {custom && (
        <FormField
          inside
          label={customLabel}
          value={value}
          maxLength={200}
          onChangeText={onChange}
        />
      )}
    </FormSelect>
  );
}

export default function ProviderCard() {
  const { status, form, saving, testing } = useGenAi(
    useShallow(s => ({
      status: s.status,
      form: s.form,
      saving: s.saving,
      testing: s.testing,
    })),
  );
  const { provider } = form;
  const models = TEXT_MODELS[provider];
  const voices = VOICE_MODELS[provider];
  const speakers = VOICES[provider];
  const keySaved = !!status?.apiKeyConfigured && !form.switched;
  const keyHint = !form.switched
    ? gt(keySaved ? 'key_protected' : 'key_encrypted')
    : provider === 'openai_compatible'
    ? gt('optional_bearer')
    : gt('enter_new_key_full', { provider: providerName(provider) });
  return (
    <WCard icon={CloudIcon} title={gt('provider_title')}>
      <SwitchRow
        name={gt('enable_title')}
        desc={gt('enable_desc')}
        value={form.enabled}
        disabled={!status || saving}
        onChange={switchEnabled}
      />
      {provider === 'gemini' && (
        <SwitchRow
          name={gt('gemini_grounding_title')}
          desc={gt('gemini_grounding_desc')}
          value={form.searchWithGoogle}
          disabled={!status || saving}
          onChange={searchWithGoogle => editForm({ searchWithGoogle })}
        />
      )}
      <AutoGrid min={300} gap={16}>
        <FormSelect
          label={gt('provider')}
          options={PROVIDERS.map(p => ({ value: p, label: providerName(p) }))}
          value={provider}
          onChange={pickProvider}
        />
        <ModelPicker
          key={provider}
          label={gt('text_model')}
          customLabel={gt('custom_model')}
          hint={
            models.length
              ? gt('suggested_models', { list: models.join(', ') })
              : gt('enter_model_id')
          }
          models={models}
          value={form.model}
          onChange={model => editForm({ model })}
        />
      </AutoGrid>
      <FormField
        inside
        label={gt('base_url')}
        value={form.baseUrl}
        keyboardType="url"
        maxLength={2048}
        hint={gt('base_url_hint')}
        onChangeText={baseUrl => editForm({ baseUrl })}
      />
      <FormField
        inside
        label={gt('custom_headers')}
        value={form.headers}
        lines={3}
        maxLength={8192}
        hint={gt('custom_headers_hint')}
        onChangeText={headers => editForm({ headers })}
      />
      <AutoGrid min={300} gap={16}>
        <FormField
          inside
          secret
          label={gt('api_key')}
          value={form.key}
          placeholder={keySaved ? gt('key_saved') : undefined}
          maxLength={8192}
          autoComplete="off"
          hint={keyHint}
          onChangeText={key => editForm({ key })}
        />
        <FormField
          inside
          label={gt('max_tokens')}
          value={form.maxTokens}
          keyboardType="numeric"
          maxLength={5}
          onChangeText={maxTokens => editForm({ maxTokens })}
        />
      </AutoGrid>
      {voices && (
        <ModelPicker
          optional
          key={`voice-${provider}`}
          label={gt('realtime_model')}
          customLabel={gt('custom_realtime_model')}
          hint={gt('realtime_hint')}
          models={voices}
          value={form.realtimeModel}
          onChange={realtimeModel => editForm({ realtimeModel })}
        />
      )}
      {speakers && (
        <FormSelect
          label={gt('realtime_voice')}
          hint={gt('realtime_voice_hint')}
          options={[
            {
              value: '',
              label: gt('realtime_voice_default', { voice: speakers[0] }),
            },
            ...speakers.map(v => ({ value: v, label: v })),
          ]}
          value={
            speakers.includes(form.realtimeVoice) ? form.realtimeVoice : ''
          }
          onChange={realtimeVoice => editForm({ realtimeVoice })}
        />
      )}
      {provider === 'openai_compatible' && <SpeechFields />}
      <View style={styles.buttons}>
        <Actions>
          <AiButton
            label={saving ? gt('saving') : tr('common.save')}
            disabled={!status || saving}
            onPress={saveProvider}
          />
          <AiButton
            secondary
            label={gt(testing ? 'testing' : 'test')}
            disabled={!status || testing}
            onPress={testProvider}
          />
        </Actions>
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({ buttons: { marginTop: 8 } });
