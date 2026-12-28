// Shared: the message field with its voice and send buttons.
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import { gt } from '../assistantText';
import { send, stopAnswer, typeMessage, useChat } from './chatStore';
import { useGenAi } from '../genAiStore';
import RoundButton from '../RoundButton';
import VoiceButton, { useVoiceReady } from './VoiceButton';
import { useVoice } from './voiceSession';
import { SendIcon } from '@components/icons/lucide';
const TALLEST = 132;
const WEB = Platform.OS === 'web';

export const useCanAsk = () => {
  const ready = useGenAi(s => !!s.status?.enabled && !!s.status.configured);
  const busy = useChat(s => s.busy);
  const talking = useVoice(s => s.state !== 'off');
  return ready && !busy && !talking;
};

function VoiceNote() {
  const t = useWebTokens();
  const ready = useVoiceReady();
  const { state, phase, transcript } = useVoice(
    useShallow(s => ({
      state: s.state,
      phase: s.phase,
      transcript: s.transcript,
    })),
  );
  const text =
    state === 'starting'
      ? gt('connecting_realtime')
      : state === 'live'
      ? `${gt(phase)} · ${transcript || gt('tap_to_stop')}`
      : gt(ready ? 'voice_tap_hint' : 'voice_note');
  const on = state !== 'off';
  return (
    <Text
      style={[
        styles.note,
        on && styles.noteOn,
        { color: on ? t.bad : t.onSurfaceVariant, fontSize: sizes.fs.caption },
      ]}
    >
      {text}
    </Text>
  );
}

export default function Composer() {
  const t = useWebTokens();
  const { input, focus, busy, stoppable } = useChat(
    useShallow(s => ({
      input: s.input,
      focus: s.focus,
      busy: s.busy,
      stoppable: s.stoppable,
    })),
  );
  const can = useCanAsk();
  const field = useRef<TextInput>(null);
  const [height, setHeight] = useState(0);
  const asked = useRef(focus);
  useEffect(() => {
    if (focus === asked.current) return;
    asked.current = focus;
    field.current?.focus();
  }, [focus]);
  // The keyboard would cover the answer.
  useEffect(() => {
    if (!can) field.current?.blur();
  }, [can]);
  const least = sizes.button.height;
  const fs = sizes.fs.body;
  return (
    <View style={[styles.dock, { borderTopColor: t.hairline }]}>
      <View style={styles.row}>
        <VoiceButton />
        <TextInput
          ref={field}
          multiline
          value={input}
          onChangeText={typeMessage}
          // Android focuses a field that becomes editable, and scrolls to it.
          editable={can || !WEB}
          pointerEvents={can ? 'auto' : 'none'}
          maxLength={12000}
          placeholder={gt('input_placeholder')}
          placeholderTextColor={t.onSurfaceVariant}
          accessibilityLabel={gt('input_placeholder')}
          onContentSizeChange={e => setHeight(e.nativeEvent.contentSize.height)}
          // Enter sends; Shift+Enter starts a new line.
          submitBehavior="submit"
          onSubmitEditing={WEB ? undefined : send}
          onKeyPress={e => {
            const key = e.nativeEvent as unknown as {
              key: string;
              shiftKey?: boolean;
              isComposing?: boolean;
            };
            if (!WEB || key.key !== 'Enter' || key.shiftKey || key.isComposing)
              return;
            e.preventDefault();
            send();
          }}
          style={[
            styles.field,
            {
              height: Math.min(
                TALLEST,
                Math.max(least, input ? height : least),
              ),
              color: t.onSurface,
              backgroundColor: t.cssWell,
              fontSize: fs,
              paddingVertical: (least - fs * 1.4) / 2,
              lineHeight: fs * 1.4,
            },
            !can && styles.off,
          ]}
        />
        {busy && stoppable ? (
          <RoundButton
            label={gt('stop_response')}
            look="main"
            onPress={() => stopAnswer()}
          />
        ) : (
          <RoundButton
            icon={SendIcon}
            label={gt('send')}
            look="main"
            disabled={!can}
            onPress={send}
          />
        )}
      </View>
      <VoiceNote />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  field: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 18,
    borderRadius: 26,
    textAlignVertical: 'top',
  },
  off: { opacity: 0.6 },
  note: { marginTop: 8, textAlign: 'center' },
  noteOn: { fontWeight: '600' },
});
