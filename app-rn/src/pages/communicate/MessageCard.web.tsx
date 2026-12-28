// Browser: puts a message on the car's screen, and says whether it was shown.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  sendCarMessage,
  type CarMessage,
} from '@api/endpoints/remoteCommunication';
import { askedToSignIn } from '@auth/signInGate';
import BtnGroup from '@components/buttons/BtnGroup';
import FormField, { FormGroup } from '@components/forms/FormField';
import InfoNote from '@components/feedback/InfoNote';
import SelectField from '@components/forms/SelectField';
import StatusLine, { type StatusMessage } from '@components/rows/StatusLine';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useCompact } from '@components/layout/layout';
import {
  carStateOf,
  refreshCar,
  say,
  useCommunicate,
} from './communicateStore';
import { END } from '@theme/sides';
import { MessageSquareIcon } from '@components/icons/lucide';
const MAX = 200;
const CHOICES = {
  severity: ['info', 'warning', 'alert'],
  position: ['top', 'center', 'bottom'],
  duration: ['short', 'long'],
};

export default function MessageCard() {
  const compact = useCompact();
  const t = useWebTokens();
  const s = useCommunicate(state => state.status);
  const [m, setM] = useState<CarMessage>({
    kind: 'toast',
    message: '',
    severity: 'info',
    position: 'bottom',
    duration: 'short',
  });
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<StatusMessage | null>(null);
  const change = (c: Partial<CarMessage>) => setM(old => ({ ...old, ...c }));
  const text = m.message.trim();

  const send = async () => {
    setSending(true);
    setResult({ kind: 'info', text: say('sending') });
    try {
      const r = await sendCarMessage({ ...m, message: text });
      if (r.displayed) change({ message: '' });
      setResult(
        r.displayed
          ? {
              kind: 'success',
              text: say(r.downgraded ? 'displayed_moving' : 'displayed'),
            }
          : { kind: 'error', text: r.reason || say('display_failed') },
      );
    } catch (e) {
      askedToSignIn(e);
      setResult({ kind: 'error', text: say('display_no_ack') });
    }
    setSending(false);
    refreshCar();
  };

  const unavailable = () => {
    if (!s || s.messagesReady) return null;
    const car = carStateOf(s);
    const gone = car === 'unreachable';
    return (
      <InfoNote
        warning
        text={[
          say(
            car === 'off'
              ? 'car_off'
              : gone
              ? 'car_unreachable'
              : 'messages_unavailable',
          ),
          s.messageReason ||
            say(gone ? 'offline_reason' : 'remote_messages_unavailable'),
          s.messageGuidance || (gone && say('offline_guidance')),
        ]
          .filter(Boolean)
          .join('\n')}
      />
    );
  };
  return (
    <WCard
      icon={MessageSquareIcon}
      title={say('message')}
      style={!compact && styles.beside}
    >
      {unavailable()}
      <FormGroup label={say('presentation')}>
        <BtnGroup
          options={(['toast', 'dialog'] as const).map(value => ({
            value,
            label: say(value),
          }))}
          value={m.kind}
          onChange={kind => change({ kind })}
        />
      </FormGroup>
      <FormField
        lines={5}
        label={say('message')}
        maxLength={MAX}
        value={m.message}
        onChangeText={message => change({ message })}
      />
      <Text style={[styles.count, { color: t.onSurfaceVariant }]}>
        {m.message.length} / {MAX}
      </Text>
      <View style={styles.options}>
        {(['severity', 'position', 'duration'] as const).map(name => (
          <View key={name} style={styles.option}>
            <FormGroup label={say(name)}>
              <SelectField
                stretch
                label={say(name)}
                options={CHOICES[name].map(value => ({
                  value,
                  label: say(value),
                }))}
                value={m[name]}
                onChange={value => change({ [name]: value })}
              />
            </FormGroup>
          </View>
        ))}
      </View>
      <StatusLine message={result} />
      <View style={styles.send}>
        <WButton
          label={say(sending ? 'sending' : 'send')}
          disabled={!text || sending || !s?.messagesReady}
          onPress={send}
        />
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  beside: { flex: 0.7, minWidth: 0 },
  count: {
    marginTop: 4,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    textAlign: END,
  },
  options: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, minWidth: 0 },
  send: { alignItems: 'flex-end', marginTop: 12 },
});
