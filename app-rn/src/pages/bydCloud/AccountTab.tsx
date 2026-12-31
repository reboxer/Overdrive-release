// Shared: the BYD app account OverDrive signs in with.
import ActionRow from '@components/buttons/ActionRow';
import FormSelect from '@components/forms/FormSelect';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useStateFor } from '@hooks/useStateFor';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import FormField from '@components/forms/FormField';
import { SettingDesc } from '@components/rows/SettingRow';
import StatusLine from '@components/rows/StatusLine';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import {
  saveAccount,
  testAccount,
  useBydCloud,
  useCloudStatus,
} from './bydCloudStore';
import { countryOf, countryOptions, regionName } from './countries';
import { Chevron } from '@components/motion/Expand';
import LineIcon from '@components/icons/LineIcon';
import {
  CloudIcon,
  LightbulbIcon,
  SaveIcon,
  ZapIcon,
} from '@components/icons/lucide';

const say = (key: string) => tr(`surveillance.${key}`);
const STEPS = [1, 2, 3, 4, 5, 6, 7, 8];

/** How to use a second BYD profile, folded until tapped. */
function Recommendation() {
  const t = usePageColors();
  const [open, setOpen] = useState(false);
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <View style={[styles.tip, { backgroundColor: t.primarySoft }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.tipHead}
      >
        <LineIcon icon={LightbulbIcon} size={20} color={t.primary} />
        <View style={styles.tipText}>
          <Text
            style={[
              styles.bold,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {tr('byd_cloud.recommend_title')}
          </Text>
          <Text style={[text, styles.step]}>
            {tr('byd_cloud.recommend_sub')}
          </Text>
        </View>
        <Chevron open={open} size={16} color={t.outline} />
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
      <FormSelect
        hint={tr('byd_cloud.country_supporting')}
        label={tr('byd_cloud.country')}
        options={options}
        value={country}
        disabled={off}
        onChange={setCountry}
      />
      <FormField
        inside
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
        inside
        label={say('byd_email')}
        placeholder={say('byd_email_placeholder')}
        keyboardType="email-address"
        autoComplete="off"
        value={email}
        disabled={off}
        onChangeText={setEmail}
      />
      <FormField
        inside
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
        inside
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
      <ActionRow style={styles.buttons}>
        <WButton
          full
          icon={SaveIcon}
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
          full
          secondary
          icon={ZapIcon}
          label={say(busy === 'test' ? 'byd_test_testing' : 'test_connection')}
          disabled={off || !verified}
          onPress={testAccount}
        />
      </ActionRow>
      <StatusLine message={message} />
    </WCard>
  );
}

const styles = StyleSheet.create({
  tipHead: { flexDirection: 'row', gap: 12 },
  tipText: { flex: 1 },
  tip: { marginTop: 14, padding: 16, borderRadius: 12 },
  bold: { fontWeight: '600' },
  step: { marginTop: 6, lineHeight: 20 },
  buttons: { marginTop: 20 },
});
