// Shared: the Face ID or fingerprint lock, under the Safety tab.
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '@hooks/useNow';
import {
  STEP_UP_ACTIONS,
  type StepUpAction,
  type StepUpPhone,
} from '@api/endpoints/stepUp';
import i18next from 'i18next';
import { tr } from '@i18n/useT';
import { phoneName } from '@platform/passkey';
import { sizes } from '@theme/sizes';
import { FormGroup } from '@components/forms/FormField';
import InfoNote from '@components/feedback/InfoNote';
import TextInputField from '@components/forms/TextInputField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { Block, Note, SwitchLine } from './parts';
import {
  addPhone,
  canPair,
  dropPasskey,
  forgetPhone,
  makePasskey,
  openForm,
  sendCode,
  stopPairing,
  switchAction,
  switchLock,
  useStepUp,
  watchPairing,
} from './stores/stepUpStore';

const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`stepup.${key}`, args);
const NAMES: Record<StepUpAction, string> = {
  unlock: 'action_unlock',
  trunkOpen: 'action_trunk_open',
  powerOff: 'action_power_off',
  powerOn: 'action_power_on',
};
const day = (at: number) =>
  new Date(at).toLocaleDateString(i18next.language, { dateStyle: 'medium' });

function Phone({ phone, busy }: { phone: StepUpPhone; busy: boolean }) {
  const t = useWebTokens();
  const { createdAt, lastUsedAt } = phone;
  const when = [
    createdAt && say('phone_added', { date: day(createdAt) }),
    lastUsedAt && say('phone_last_used', { date: day(lastUsedAt) }),
  ].filter(Boolean);
  return (
    <View style={[styles.phone, { borderColor: t.hairline }]}>
      <View style={styles.grow}>
        <Text
          style={[
            styles.name,
            { color: t.onSurface, fontSize: sizes.fs.label },
          ]}
        >
          {phone.label || phone.rpId}
        </Text>
        <Note text={[phone.rpId, ...when].filter(Boolean).join(' · ')} />
      </View>
      <WButton
        secondary
        danger
        label={say('phone_remove')}
        disabled={busy}
        onPress={() => forgetPhone(phone)}
      />
    </View>
  );
}

/** On the car's screen: the code to type on the new phone. */
function Pairing() {
  const t = useWebTokens();
  const { pair, busy } = useStepUp(
    useShallow(s => ({ pair: s.pair, busy: s.busy })),
  );
  const state = pair?.state;
  const open = state === 'waiting' || state === 'ready';
  const now = useNow(state === 'ready');
  const left = pair ? Math.ceil((pair.expiresAt - now) / 1000) : 0;
  return (
    <View style={styles.box}>
      {!open && (
        <WButton
          label={say('add_phone_car')}
          disabled={busy || state === 'used'}
          onPress={addPhone}
        />
      )}
      {state === 'waiting' && <Note text={say('pair_presence')} />}
      {state === 'ready' && (
        <>
          <Note text={say('pair_code')} />
          <Text
            style={[styles.code, { color: t.onSurface }]}
            accessibilityLiveRegion="polite"
          >
            {pair?.code}
          </Text>
          {left > 0 && <Note text={say('pair_expires', { seconds: left })} />}
        </>
      )}
      {state === 'used' && <Note text={say('waiting')} />}
      {state === 'added' && <Note tone="good" text={say('phone_added_car')} />}
      {state === 'expired' && <Note tone="bad" text={say('pair_expired')} />}
      {(open || state === 'used') && (
        <WButton secondary label={say('cancel')} onPress={stopPairing} />
      )}
    </View>
  );
}

/** In a phone's browser: the car's code, then the phone's own prompt. */
function Register() {
  const { formOpen, passkey, busy, result } = useStepUp(
    useShallow(s => ({
      formOpen: s.formOpen,
      passkey: s.passkey,
      busy: s.busy,
      result: s.result,
    })),
  );
  const [code, setCode] = useState('');
  const [name, setName] = useState(phoneName);
  return (
    <View style={styles.box}>
      <Note text={say('start_on_car')} />
      {passkey ? (
        <View style={styles.row}>
          <WButton
            label={say(passkey.failed ? 'try_again' : 'create_passkey')}
            disabled={busy}
            onPress={makePasskey}
          />
          <WButton
            secondary
            label={say('cancel')}
            disabled={busy}
            onPress={dropPasskey}
          />
        </View>
      ) : formOpen ? (
        <>
          <FormGroup label={say('code_label')}>
            <TextInputField
              stretch
              autoFocus
              label={say('code_label')}
              keyboardType="numeric"
              maxLength={12}
              value={code}
              onChangeText={setCode}
            />
          </FormGroup>
          <FormGroup label={say('phone_name_label')}>
            <TextInputField
              stretch
              label={say('phone_name_label')}
              maxLength={40}
              value={name}
              onChangeText={setName}
            />
          </FormGroup>
          <View style={styles.row}>
            <WButton
              label={say('add')}
              disabled={busy}
              onPress={() => sendCode(code, name).then(() => setCode(''))}
            />
            <WButton
              secondary
              label={say('cancel')}
              disabled={busy}
              onPress={() => openForm(false)}
            />
          </View>
        </>
      ) : (
        <WButton
          label={say('add_this_phone')}
          disabled={busy}
          onPress={() => openForm(true)}
        />
      )}
      {result && <Note tone={result.bad ? 'bad' : 'good'} text={result.text} />}
    </View>
  );
}

export default function StepUpSection() {
  const { status, busy } = useStepUp(
    useShallow(s => ({ status: s.status, busy: s.busy })),
  );
  useEffect(() => {
    watchPairing(true);
    return () => watchPairing(false);
  }, []);
  if (!status) return null;
  const { caller, credentials, enabled } = status;
  const phones = credentials.length;
  return (
    <Block divider title={say('title')}>
      <Note text={say('desc')} />
      {status.remoteAdbOn && (
        <InfoNote warning text={say('remote_adb_warning')} />
      )}
      {status.remoteViewActive && (
        <InfoNote warning text={say('remote_view_warning')} />
      )}
      <SwitchLine
        name={say('enable')}
        desc={phones ? undefined : say('enable_needs_phone')}
        value={enabled}
        disabled={busy || (!phones && !enabled)}
        onChange={switchLock}
      />
      <Heading text={say('actions_title')} />
      {STEP_UP_ACTIONS.map(a => (
        <SwitchLine
          key={a}
          name={say(NAMES[a])}
          desc={a === 'powerOn' ? say('action_power_on_desc') : undefined}
          value={!!status.actions[a]}
          disabled={busy}
          onChange={on => switchAction(a, on)}
        />
      ))}
      <Heading text={say('phones_title')} />
      {credentials.map(c => (
        <Phone key={c.id} phone={c} busy={busy} />
      ))}
      {!phones && <Note text={say('phones_empty')} />}
      {canPair(status) && <Pairing />}
      {status.remoteViewActive && (caller.canPair || caller.inCar) && (
        <Note text={say('pair_blocked_remote_view')} />
      )}
      {caller.canRegister ? (
        <Register />
      ) : (
        !caller.inCar &&
        (caller.remote || caller.lan) && <Note text={say('need_secure_link')} />
      )}
    </Block>
  );
}

function Heading({ text }: { text: string }) {
  const t = useWebTokens();
  return (
    <Text
      style={[
        styles.name,
        styles.heading,
        { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  phone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  name: { fontWeight: '600' },
  heading: { marginTop: 10 },
  box: { gap: 10, marginTop: 10, alignItems: 'flex-start' },
  row: { flexDirection: 'row', gap: 8 },
  code: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: 8,
    fontVariant: ['tabular-nums'],
    writingDirection: 'ltr',
  },
});
