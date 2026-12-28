// Shared: the AI provider: on or off, whose, which models and the key.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import AutoGrid from '@components/cards/AutoGrid';
import FormField, { FormGroup } from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import WButton from '@components/buttons/WButton';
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
import { Actions } from '../parts';
import { PROVIDERS, TEXT_MODELS, VOICE_MODELS } from './providerModels';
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
    <FormGroup label={label} hint={hint}>
      <SelectField
        stretch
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
      />
      {custom && (
        <FormField
          label={customLabel}
          value={value}
          maxLength={200}
          onChangeText={onChange}
        />
      )}
    </FormGroup>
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
      <AutoGrid min={300} gap={16}>
        <FormGroup label={gt('provider')}>
          <SelectField
            stretch
            label={gt('provider')}
            options={PROVIDERS.map(p => ({ value: p, label: providerName(p) }))}
            value={provider}
            onChange={pickProvider}
          />
        </FormGroup>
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
        label={gt('base_url')}
        value={form.baseUrl}
        keyboardType="url"
        maxLength={2048}
        hint={gt('base_url_hint')}
        onChangeText={baseUrl => editForm({ baseUrl })}
      />
      <AutoGrid min={300} gap={16}>
        <FormField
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
      <View style={styles.buttons}>
        <Actions>
          <WButton
            label={saving ? gt('saving') : tr('common.save')}
            disabled={!status || saving}
            onPress={saveProvider}
          />
          <WButton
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
