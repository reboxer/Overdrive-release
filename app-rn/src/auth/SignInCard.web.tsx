// Browser: asks for the car's access code when the API needs a session (like web/login.html).
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { signIn } from '@api/endpoints/auth';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { tr } from '@i18n/useT';

export default function SignInCard({ onSignedIn }: { onSignedIn: () => void }) {
  const t = useTheme().web;
  const fs = sizes.fs;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await signIn(code);
      setCode('');
      onSignedIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr('login.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.tile, marginHorizontal: sizes.pagePadH },
      ]}
    >
      <Text style={[styles.title, { color: t.text, fontSize: fs.title }]}>
        {tr('login.car_title')}
      </Text>
      <Text style={[styles.desc, { color: t.sub, fontSize: fs.label }]}>
        {tr('login.car_desc')}
      </Text>
      <TextInput
        value={code}
        onChangeText={setCode}
        onSubmitEditing={submit}
        placeholder={tr('login.code_label')}
        placeholderTextColor={t.muted}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          styles.input,
          {
            color: t.text,
            backgroundColor: t.well2,
            borderColor: t.hairline,
            fontSize: fs.body,
          },
        ]}
      />
      {error !== '' && (
        <Text style={[styles.error, { color: t.bad, fontSize: fs.label }]}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={submit}
        style={[
          styles.button,
          {
            backgroundColor: t.primary,
            height: sizes.button.height,
            opacity: busy ? 0.6 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.buttonText,
            { color: t.onPrimary, fontSize: fs.label },
          ]}
        >
          {busy ? tr('login.signing_in') : tr('login.sign_in')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { maxWidth: 480, padding: 24, borderRadius: 20, marginTop: 8 },
  title: { fontWeight: '700' },
  desc: { marginTop: 8, lineHeight: 19 },
  input: {
    marginTop: 16,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  error: { marginTop: 10 },
  button: {
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  buttonText: { fontWeight: '600' },
});
