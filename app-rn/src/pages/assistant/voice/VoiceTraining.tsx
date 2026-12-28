// Shared: training the wake word to someone's voice, and the voices learned so far.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import FormField from '@components/forms/FormField';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { shortWhen } from '../assistantText';
import {
  forgetAll,
  forgetOne,
  train,
  useHandsFree,
  vt,
} from './handsFreeStore';
import { Actions } from '../parts';

function useProgress(): string {
  const { config, status, training, trained } = useHandsFree(
    useShallow(s => ({
      config: s.config,
      status: s.status,
      training: s.training,
      trained: s.trained,
    })),
  );
  if (training) {
    const report = status?.runtime?.enroll;
    const mine = report?.id === training.id ? report : undefined;
    return mine?.state === 'recording'
      ? vt('enroll_recording', { take: mine.take ?? 1, takes: mine.takes ?? 4 })
      : mine?.state === 'processing'
      ? vt('enroll_processing')
      : vt('enroll_requested');
  }
  if (trained) return trained;
  const { voices = [], maxVoices = 4 } = config?.personalWake ?? {};
  return voices.length
    ? vt('enroll_voices_count', { count: voices.length, max: maxVoices })
    : vt('enroll_untrained');
}

export default function VoiceTraining() {
  const t = useWebTokens();
  const { config, saving, training, trainBusy } = useHandsFree(
    useShallow(s => ({
      config: s.config,
      saving: s.saving,
      training: s.training,
      trainBusy: s.trainBusy,
    })),
  );
  const [name, setName] = useState('');
  const progress = useProgress();
  const locked = !config || saving || trainBusy || !!training;
  const { voices = [], trained } = config?.personalWake ?? {};
  return (
    <SettingRow name={vt('enroll_title')}>
      <SettingDesc text={vt('enroll_desc')} />
      <SettingDesc text={vt('enroll_people_desc')} />
      <SettingDesc text={vt('enroll_music_desc')} />
      <Text
        accessibilityLiveRegion="polite"
        style={[
          styles.progress,
          { color: t.onSurface, fontSize: sizes.fs.label },
        ]}
      >
        {progress}
      </Text>
      {voices.map(v => {
        const who = v.name || vt('enroll_voice_main');
        return (
          <View key={v.id} style={styles.voice}>
            <Text
              style={[
                styles.who,
                { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
              ]}
            >
              {vt(v.music ? 'enroll_voice_music' : 'enroll_voice_trained', {
                name: who,
                when: v.trainedAt ? shortWhen(v.trainedAt, false) : '',
              })}
              {v.match === false && ` · ${vt('enroll_voice_rematch')}`}
            </Text>
            <WButton
              secondary
              label={vt('enroll_voice_forget')}
              disabled={locked}
              onPress={() => forgetOne(v.id, who)}
            />
          </View>
        );
      })}
      <View style={styles.name}>
        <FormField
          label={vt('enroll_name')}
          value={name}
          maxLength={24}
          disabled={locked || !config.enabled}
          onChangeText={setName}
        />
      </View>
      <Actions>
        <WButton
          secondary
          label={vt('enroll_start')}
          disabled={locked || !config.enabled}
          onPress={() => train(false, name)}
        />
        <WButton
          secondary
          label={vt('enroll_music_start')}
          disabled={locked || !config.enabled}
          onPress={() => train(true, name)}
        />
        {trained && (
          <WButton
            secondary
            label={vt('enroll_clear')}
            disabled={locked}
            onPress={forgetAll}
          />
        )}
      </Actions>
    </SettingRow>
  );
}

const styles = StyleSheet.create({
  progress: { marginTop: 8, fontWeight: '600' },
  voice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    maxWidth: 720,
  },
  who: { flex: 1 },
  name: { maxWidth: 420 },
});
