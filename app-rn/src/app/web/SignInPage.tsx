// Browser: asks for the car's access code (login.html).
import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import logoDark from '../../../assets/app-icon-glyph-dark.webp';
import logoLight from '../../../assets/app-icon-glyph-light.webp';
import { getDeviceId, signIn } from '@api/endpoints/auth';
import { useColorScheme } from '@theme/scheme';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { tr } from '@i18n/useT';
import WButton from '@components/buttons/WButton';
import { useTile } from '@theme/surface';

/** Older cars have 8 letters and digits, newer ones more. */
const SHORTEST = 8;

export default function SignInPage() {
  const t = usePageColors();
  const tile = useTile();
  const fs = sizes.fs;
  const logo = useColorScheme() === 'light' ? logoLight : logoDark;
  /** undefined: still asking; null: the car doesn't know. */
  const [deviceId, setDeviceId] = useState<string | null>();
  const [unreachable, setUnreachable] = useState(false);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const askDevice = async () => {
    try {
      const id = await getDeviceId();
      setDeviceId(id);
      setUnreachable(false);
      return id;
    } catch {
      setUnreachable(true);
      return null;
    }
  };
  useEffect(() => void askDevice(), []);

  const submit = async () => {
    const typed = code.trim().toLowerCase();
    if (busy) return;
    if (!typed) return setError(tr('login.enter_code'));
    if (typed.length < SHORTEST) return setError(tr('login.invalid_code'));
    setBusy(true);
    setError('');
    try {
      const id = deviceId ?? (await askDevice());
      // Signed in, this page is gone.
      setError(
        id ? (await signIn(id, typed)) ?? '' : tr('login.connection_retry'),
      );
    } catch {
      setError(tr('login.connection_retry'));
    }
    setBusy(false);
  };

  const small = { color: t.outline, fontSize: fs.caption };
  return (
    <ScrollView
      style={[styles.page, { backgroundColor: t.body }]}
      contentContainerStyle={styles.middle}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.card, tile]}>
        <View style={[styles.logo, { backgroundColor: t.wellStrong }]}>
          <Image source={{ uri: logo }} style={styles.glyph} />
        </View>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: t.onSurface }]}
        >
          {tr('app.name')}
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: t.onSurfaceVariant, fontSize: fs.label },
          ]}
        >
          {tr('login.subtitle')}
        </Text>
        <View style={[styles.device, { backgroundColor: t.wellStrong }]}>
          <Text style={[styles.caps, small]}>{tr('login.device_id')}</Text>
          <Text
            selectable
            style={[styles.mono, { color: t.primary, fontSize: fs.label }]}
          >
            {deviceId ??
              tr(
                unreachable
                  ? 'login.connection_error'
                  : deviceId === null
                  ? 'login.unknown_device'
                  : 'common.loading',
              )}
          </Text>
        </View>
        <Text
          style={[
            styles.label,
            { color: t.onSurfaceVariant, fontSize: fs.label },
          ]}
        >
          {tr('login.code_label')}
        </Text>
        {/* For password managers: which car the code is for. */}
        <TextInput
          value={deviceId ?? ''}
          readOnly
          tabIndex={-1}
          aria-hidden
          autoComplete="username"
          style={styles.hidden}
        />
        <TextInput
          value={code}
          onChangeText={v => {
            setCode(v);
            setError('');
          }}
          onSubmitEditing={submit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoFocus
          secureTextEntry
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={32}
          accessibilityLabel={tr('login.code_label')}
          style={[
            styles.code,
            {
              color: t.onSurface,
              backgroundColor: t.wellStrong,
              borderColor: error
                ? t.bad
                : focused
                ? t.primary
                : t.outlineVariant,
            },
          ]}
        />
        <Text style={[styles.hint, small]}>{tr('login.find_hint')}</Text>
        {!!error && (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.hint, { color: t.bad, fontSize: fs.caption }]}
          >
            {error}
          </Text>
        )}
        <View style={styles.button}>
          <WButton
            full
            disabled={busy}
            label={tr(busy ? 'login.signing_in' : 'login.login_btn')}
            onPress={submit}
          />
        </View>
        <Text
          style={[styles.footer, small, { borderTopColor: t.outlineVariant }]}
        >
          {tr('login.privacy')}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  middle: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 12,
    paddingVertical: 40,
    paddingHorizontal: 32,
  },
  logo: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    marginBottom: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { width: 62, height: 62, resizeMode: 'contain' },
  title: { textAlign: 'center', fontSize: 24, fontWeight: '700' },
  subtitle: { textAlign: 'center', marginTop: 8, marginBottom: 32 },
  device: { borderRadius: 8, padding: 12, marginBottom: 20, gap: 4 },
  caps: { textTransform: 'uppercase', letterSpacing: 0.5 },
  mono: { fontFamily: 'monospace' },
  label: { fontWeight: '500', marginBottom: 8 },
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    pointerEvents: 'none',
  },
  code: {
    height: 52,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 10,
    textAlign: 'center',
    fontFamily: 'monospace',
    fontSize: 20,
    letterSpacing: 4,
  },
  hint: { marginTop: 8 },
  button: { marginTop: 20 },
  footer: {
    marginTop: 24,
    paddingTop: 24,
    borderTopWidth: 1,
    textAlign: 'center',
  },
});
