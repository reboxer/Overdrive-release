// Shared: starts and ends a spoken conversation.
import React from 'react';
import { gt } from '../assistantText';
import RoundButton from '../RoundButton';
import { useGenAi } from '../genAiStore';
import { toggleVoice, useVoice } from './voiceSession';
import { MicIcon } from '@components/icons/lucide';

export const useVoiceReady = () =>
  useGenAi(s => !!s.status?.enabled && !!s.status.nativeRealtimeAudioAvailable);

export default function VoiceButton() {
  const ready = useVoiceReady();
  const state = useVoice(s => s.state);
  return (
    <RoundButton
      icon={MicIcon}
      label={gt(
        state !== 'off'
          ? 'stop_voice'
          : ready
          ? 'start_voice'
          : 'voice_unavailable_short',
      )}
      look={state === 'live' ? 'live' : 'quiet'}
      pressed={state !== 'off'}
      disabled={!ready && state === 'off'}
      onPress={toggleVoice}
    />
  );
}
