// Shared: the BYD app account OverDrive signs in with.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useStateFor } from '@hooks/useStateFor';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import FormField, { FormGroup } from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import { SettingDesc } from '@components/rows/SettingRow';
import StatusLine from '@components/rows/StatusLine';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import {
  saveAccount,
  testAccount,
  useBydCloud,
  useCloudStatus,
} from './bydCloudStore';
import { countryOf, countryOptions, regionName } from './countries';
import { CloudIcon } from '@components/icons/lucide';

const say = (key: string) => tr(`surveillance.${key}`);
const STEPS = [1, 2, 3, 4, 5, 6, 7, 8];

/** How to use a second BYD profile, folded until tapped. */
function Recommendation() {
  const t = useWebTokens();
  const [open, setOpen] = useState(false);
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <View style={[styles.tip, { backgroundColor: t.primarySoft }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
      >
        <Text
          style={[styles.bold, { color: t.onSurface, fontSize: sizes.fs.body }]}
        >
          {tr('byd_cloud.recommend_title')}
        </Text>
        <Text style={[text, styles.step]}>{tr('byd_cloud.recommend_sub')}</Text>
      </Pressable>
      {open &&
        STEPS.map(n => (
          <Text key={n} style={[text, styles.step]}>
            {n}. {tr(`byd_cloud.recommend_step_${n}`)}
          </Text>
        ))}
    </View>
  );
}

export default function AccountTab() {
  const { data: status } = useCloudStatus();
  const { busy, message } = useBydCloud(
    useShallow(s => ({ busy: s.busy, message: s.message })),
  );
  const verified = !!status?.verified;
  const stored = countryOf(status?.countryCode, status?.region).code;
  const storedEmail = verified ? status?.username ?? '' : '';
  // Follow the car only when what it has stored changes, never over someone's typing.
  const [country, setCountry] = useStateFor(stored, () => stored);
  const [email, setEmail] = useStateFor(storedEmail, () => storedEmail);
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const options = useMemo(countryOptions, []);
  const chosen = countryOf(country);
  const off = busy !== null;
  const save = async () => {
    const done = await saveAccount({
      username: email.trim(),
      region: chosen.region,
      countryCode: chosen.code,
      language: chosen.language,
      password: password.trim() || undefined,
      controlPin: pin.trim() || undefined,
    });
    if (!done) return;
    setPassword('');
    setPin('');
  };
  return (
    <WCard icon={CloudIcon} title={tr('byd_cloud.account_title')}>
      <SettingDesc text={say('byd_cloud_hint')} />
      <Recommendation />
      <FormGroup
        label={tr('byd_cloud.country')}
        hint={tr('byd_cloud.country_supporting')}
      >
        <SelectField
          stretch
          label={tr('byd_cloud.country')}
          options={options}
          value={country}
          disabled={off}
          onChange={setCountry}
        />
      </FormGroup>
      <FormField
        disabled
        label={say('byd_region')}
        value={regionName(chosen.region)}
        onChangeText={() => undefined}
        hint={tr('byd_cloud.region_derived', {
          country: chosen.code,
          region: regionName(chosen.region),
        })}
      />
      <FormField
        label={say('byd_email')}
        placeholder={say('byd_email_placeholder')}
        keyboardType="email-address"
        autoComplete="off"
        value={email}
        disabled={off}
        onChangeText={setEmail}
      />
      <FormField
        secret
        label={say('byd_password')}
        placeholder={say(
          verified ? 'byd_password_placeholder_keep' : 'byd_pwd_placeholder',
        )}
        hint={say(verified ? 'byd_pwd_keep' : 'byd_pwd_hint')}
        autoComplete="off"
        value={password}
        disabled={off}
        onChangeText={setPassword}
      />
      <FormField
        secret
        label={say('byd_pin')}
        placeholder={verified ? say('byd_pin_placeholder_keep') : '123456'}
        hint={say(verified ? 'byd_pin_keep' : 'byd_pin_hint')}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="off"
        value={pin}
        disabled={off}
        onChangeText={text => setPin(text.replace(/\D/g, ''))}
      />
      <View style={styles.buttons}>
        <WButton
          label={say(
            busy === 'save'
              ? 'byd_saving'
              : verified
              ? 'update_credentials'
              : 'save_credentials',
          )}
          disabled={off}
          onPress={save}
        />
        <WButton
          secondary
          label={say(busy === 'test' ? 'byd_test_testing' : 'test_connection')}
          disabled={off || !verified}
          onPress={testAccount}
        />
      </View>
      <StatusLine message={message} />
    </WCard>
  );
}

const styles = StyleSheet.create({
  tip: { marginTop: 14, padding: 16, borderRadius: 12 },
  bold: { fontWeight: '600' },
  step: { marginTop: 6, lineHeight: 20 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
});
