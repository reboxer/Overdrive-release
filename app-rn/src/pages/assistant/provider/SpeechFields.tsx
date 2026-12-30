// Shared: hands-free speech and web search through an OpenAI-compatible provider.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SearchProvider } from '@api/endpoints/genAi';
import AutoGrid from '@components/cards/AutoGrid';
import FormField from '@components/forms/FormField';
import FormSelect from '@components/forms/FormSelect';
import { Chevron } from '@components/motion/Expand';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { gt } from '../assistantText';
import { editForm, useGenAi } from '../genAiStore';
import { needsSearchKey, type ProviderForm } from './providerForm';

type TextName = {
  [K in keyof ProviderForm]: ProviderForm[K] extends string ? K : never;
}[keyof ProviderForm];

function Field({
  name,
  label,
  hint,
  maxLength,
  ...input
}: {
  name: TextName;
  label: string;
  hint?: string;
  maxLength: number;
} & Pick<
  React.ComponentProps<typeof FormField>,
  'keyboardType' | 'lines' | 'secret' | 'placeholder'
>) {
  const value = useGenAi(s => s.form[name]);
  return (
    <FormField
      inside
      autoComplete="off"
      {...input}
      label={gt(label)}
      hint={hint && gt(hint)}
      value={value}
      maxLength={maxLength}
      onChangeText={text => editForm({ [name]: text })}
    />
  );
}

/** A key is never shown, only whether one is saved. */
const KeyField = ({
  name,
  label,
  saved,
}: {
  name: TextName;
  label: string;
  saved?: boolean;
}) => (
  <Field
    secret
    name={name}
    label={label}
    hint={saved ? 'key_protected' : 'key_encrypted'}
    placeholder={saved ? gt('key_saved') : undefined}
    maxLength={8192}
  />
);

export default function SpeechFields() {
  const t = usePageColors();
  const status = useGenAi(s => s.status);
  const search = useGenAi(s => s.form.searchProvider);
  const [other, setOther] = useState(false);
  const hint = [styles.hint, { color: t.onSurfaceVariant }];
  return (
    <>
      <View style={[styles.box, { borderColor: t.hairline }]}>
        <Text
          style={[
            styles.title,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {gt('voice_title')}
        </Text>
        <AutoGrid min={220} gap={16}>
          <Field name="sttModel" label="voice_stt_model" maxLength={200} />
          <Field name="ttsModel" label="voice_tts_model" maxLength={200} />
          <Field name="ttsVoice" label="voice_name" maxLength={80} />
        </AutoGrid>
        <Field
          name="ttsInstructions"
          label="voice_style"
          hint="voice_style_hint"
          lines={3}
          maxLength={500}
        />
        <Field
          name="chatTemperature"
          label="chat_temperature"
          hint="chat_temperature_hint"
          keyboardType="decimal-pad"
          maxLength={4}
        />
        <Text style={[hint, { fontSize: sizes.fs.caption }]}>
          {gt('voice_hint')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: other }}
          onPress={() => setOther(!other)}
          style={styles.more}
        >
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {gt('voice_other_provider')}
          </Text>
          <Chevron open={other} color={t.onSurfaceVariant} size={20} />
        </Pressable>
        {other && (
          <>
            <Field
              name="sttBaseUrl"
              label="voice_stt_url"
              hint="voice_url_hint"
              keyboardType="url"
              maxLength={2048}
            />
            <KeyField
              name="sttKey"
              label="voice_stt_key"
              saved={status?.sttApiKeyConfigured}
            />
            <Field
              name="ttsBaseUrl"
              label="voice_tts_url"
              hint="voice_url_hint"
              keyboardType="url"
              maxLength={2048}
            />
            <KeyField
              name="ttsKey"
              label="voice_tts_key"
              saved={status?.ttsApiKeyConfigured}
            />
          </>
        )}
      </View>
      <AutoGrid min={300} gap={16}>
        <FormSelect<SearchProvider>
          label={gt('voice_search')}
          hint={gt('voice_search_hint')}
          options={[
            { value: '', label: gt('voice_search_off') },
            { value: 'openai', label: 'OpenAI' },
            { value: 'gemini', label: 'Google Gemini' },
            { value: 'searxng', label: 'SearXNG' },
          ]}
          value={search}
          // One provider's key is never used for another.
          onChange={searchProvider =>
            editForm({ searchProvider, searchKey: '' })
          }
        />
        {needsSearchKey(search) && (
          <KeyField
            name="searchKey"
            label="voice_search_key"
            saved={
              status?.searchApiKeyConfigured && status.searchProvider === search
            }
          />
        )}
        {search === 'searxng' && (
          <Field
            name="searchBaseUrl"
            label="voice_search_url"
            hint="voice_search_url_hint"
            keyboardType="url"
            maxLength={2048}
          />
        )}
      </AutoGrid>
    </>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 16, padding: 16, borderWidth: 1, borderRadius: 16 },
  title: { fontWeight: '600' },
  hint: { marginTop: 8, lineHeight: 18 },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 8,
  },
});
