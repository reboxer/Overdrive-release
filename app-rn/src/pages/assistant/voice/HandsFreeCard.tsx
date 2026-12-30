// Shared: the hands-free voice assistant's card.
import FormSelect from '@components/forms/FormSelect';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import type { VoiceConfig, VoiceMode } from '@api/endpoints/voiceAssistant';
import { interval } from '@i18n/interval';
import AutoGrid from '@components/cards/AutoGrid';
import ModeCards from '@components/forms/ModeCards';
import SettingRow from '@components/rows/SettingRow';
import WCard from '@components/cards/WCard';
import { useRead } from '@hooks/useRead';
import { SwitchRow } from '@components/rows/controlRows';
import { useGenAi } from '../genAiStore';
import {
  aiReady,
  loadHandsFree,
  pickMode,
  saveHandsFree,
  switchHandsFree,
  useHandsFree,
  vt,
} from './handsFreeStore';
import { AiButton, Actions, Facts, InlineNote } from '../parts';
import VoiceTraining from './VoiceTraining';
import {
  CpuIcon,
  MicIcon,
  SparkleIcon,
  SplitIcon,
} from '@components/icons/lucide';
import type { LineArt } from '@components/icons/LineIcon';
import { shortWhen } from '@i18n/dateText';
const MODES: { value: VoiceMode; icon: LineArt }[] = [
  {
    value: 'local',
    icon: CpuIcon,
  },
  {
    value: 'hybrid',
    icon: SplitIcon,
  },
  {
    value: 'genai',
    icon: SparkleIcon,
  },
];
const REASONS = [
  'genai_off',
  'genai_incomplete',
  'provider_unsupported',
  'no_realtime_model',
  'no_cloud_voice',
  'unavailable',
];
const DASH = '—';

function stateText(): string {
  const { config, status, failed } = useHandsFree.getState();
  if (failed) return vt('state_unavailable');
  if (!config) return DASH;
  if (!config.enabled) return vt('state_off');
  const runtime = status?.runtime;
  const state = runtime?.state;
  if (!state || state === 'off' || state === 'waiting')
    return vt('state_waiting');
  if (state === 'push_to_talk') {
    if (config.wakeWord === false) return vt('state_push_to_talk_wake_off');
    if (runtime.wakeModelPresent !== false)
      return vt('state_push_to_talk_plain');
    return vt('state_push_to_talk');
  }
  return vt(state === 'listening' ? 'state_listening' : 'state_unavailable');
}

function facts(): [string, string][] {
  const { status } = useHandsFree.getState();
  const {
    counters = {},
    engine,
    echo,
    lastWakeAt = 0,
    ...r
  } = status?.runtime ?? {};
  const presence = (on?: boolean) =>
    on === undefined ? DASH : vt(on ? 'installed' : 'not_installed');
  const items: [string, string][] = [
    [vt('status_label'), stateText()],
    [
      vt('last_wake'),
      lastWakeAt > 0 ? shortWhen(lastWakeAt) : status ? vt('never') : DASH,
    ],
    [vt('wake_model'), presence(r.wakeModelPresent)],
    [vt('local_engine'), presence(r.localEnginePresent)],
    [vt('wakes'), status ? String(counters.wakes ?? 0) : DASH],
    [
      vt('handled'),
      status
        ? vt('handled_fmt', {
            local: counters.localHits ?? 0,
            cloud: counters.cloudTurns ?? 0,
            failures: counters.failures ?? 0,
          })
        : DASH,
    ],
  ];
  if (engine)
    items.push([
      vt('engine_health'),
      vt('engine_health_fmt', {
        lag: engine.maxLagMs ?? engine.lagMs ?? 0,
        drops: engine.dropsPerMin ?? 0,
      }),
    ]);
  if (echo)
    items.push([
      vt('echo_health'),
      echo.state !== 'healthy'
        ? vt('echo_unhealthy')
        : // Under the cabin's own noise the figure says nothing.
        echo.erleDb != null && !echo.belowNoise
        ? vt('echo_healthy_fmt', { erle: echo.erleDb })
        : vt('echo_healthy'),
    ]);
  return items;
}

/** The provider's side is missing something Hybrid and GenAI need. */
function ProviderGate({ onSetUp }: { onSetUp: () => void }) {
  const { genai, config } = useHandsFree(
    useShallow(s => ({
      genai: s.status?.genai,
      config: s.config,
    })),
  );
  if (!genai || genai.ready) return null;
  const text = [
    vt('needs_genai'),
    REASONS.includes(genai.reason ?? '') && vt(`reason_${genai.reason}`),
    config?.enabled && config.mode !== 'local' && vt('mode_unusable'),
  ];
  return (
    <>
      <InlineNote text={text.filter(Boolean).join(' ')} />
      <Actions>
        <AiButton secondary label={vt('setup_genai')} onPress={onSetUp} />
      </Actions>
    </>
  );
}

const options = (prefix: string, values: string[]) =>
  values.map(value => ({ value, label: vt(`${prefix}_${value}`) }));

function Choices() {
  const { config, saving } = useHandsFree(
    useShallow(s => ({ config: s.config, saving: s.saving })),
  );
  const choice = (
    field: keyof VoiceConfig,
    name: string,
    fallback: string | number,
    list: { value: string | number; label: string }[],
    more?: string,
  ) => (
    <FormSelect
      key={field}
      hint={[vt(`${name}_hint`), more && vt(more)].filter(Boolean).join('\n')}
      label={vt(name)}
      options={list}
      value={(config?.[field] as string | number | undefined) ?? fallback}
      disabled={!config || saving}
      onChange={value => saveHandsFree({ [field]: value })}
    />
  );
  return (
    <>
      <AutoGrid min={300} gap={16}>
        {[
          choice(
            'sensitivity',
            'sensitivity',
            'normal',
            options('sensitivity', ['low', 'normal', 'high']),
          ),
          choice(
            'followUpSeconds',
            'follow_up',
            6,
            Array.from({ length: 16 }, (_, n) => ({
              value: n,
              label: n ? interval(n) : vt('follow_up_off'),
            })),
          ),
          choice(
            'endOfSpeechPatience',
            'patience',
            'normal',
            options('patience', ['quick', 'normal', 'relaxed']),
          ),
          choice('commandLanguage', 'command_language', '', [
            { value: '', label: vt('command_language_auto') },
            { value: 'en', label: vt('command_language_en') },
            { value: 'zh-CN', label: vt('command_language_zh_cn') },
            { value: 'zh-TW', label: vt('command_language_zh_tw') },
          ]),
          choice(
            'speaksAs',
            'speaks_as',
            'unspecified',
            options('speaks_as', ['unspecified', 'male', 'female']),
          ),
        ]}
      </AutoGrid>
      {choice(
        'audioChannel',
        'audio_channel',
        'media',
        options('channel', ['media', 'navigation', 'voice']),
      )}
      {choice(
        'micSource',
        'mic_source',
        'mic',
        options('mic_source', [
          'mic',
          'voice_recognition',
          'voice_communication',
          'car_array',
        ]),
        'mic_source_recording_hint',
      )}
    </>
  );
}

function Switch({
  field,
  name,
  on,
  off = false,
}: {
  field: keyof VoiceConfig;
  name: string;
  /** What a car that doesn't know the setting does. */
  on: boolean;
  /** Has no effect with the other settings as they are. */
  off?: boolean;
}) {
  const { config, saving } = useHandsFree(
    useShallow(s => ({ config: s.config, saving: s.saving })),
  );
  return (
    <SwitchRow
      name={vt(`${name}_title`)}
      desc={[vt(`${name}_desc`)]}
      value={(config?.[field] as boolean | undefined) ?? on}
      disabled={!config || saving || off}
      onChange={value => saveHandsFree({ [field]: value })}
    />
  );
}

export default function HandsFreeCard({ onSetUp }: { onSetUp: () => void }) {
  const navigation = useNavigation();
  const { config, status, failed, saving, training } = useHandsFree(
    useShallow(s => ({
      config: s.config,
      status: s.status,
      failed: s.failed,
      saving: s.saving,
      training: s.training,
    })),
  );
  const ready = useHandsFree(aiReady);
  const locked = !config || saving;
  const local = config?.mode === 'local';
  // Off and seen once, nothing changes by itself.
  useRead(['handsFree'], loadHandsFree, {
    every: training ? 1500 : 5000,
    off: !!status && !config?.enabled,
  });
  // The provider card next to this one decides whether Hybrid and GenAI can work.
  const provider = useGenAi(({ status: s }) =>
    s
      ? [
          s.nativeRealtimeAudioAvailable,
          s.enabled,
          s.provider,
          s.sttModel,
          s.ttsModel,
          s.ttsVoice,
        ].join('|')
      : '',
  );
  useEffect(() => {
    if (provider && useHandsFree.getState().status) loadHandsFree();
  }, [provider]);
  const note = failed
    ? vt('status_load_failed')
    : config?.enabled
    ? status?.runtime?.message
    : '';
  return (
    <WCard icon={MicIcon} title={vt('title')}>
      <SwitchRow
        last
        name={vt('enable_title')}
        desc={vt('enable_desc')}
        value={!!config?.enabled}
        disabled={locked}
        onChange={switchHandsFree}
      />
      <Facts items={facts()} />
      {!!note && <InlineNote text={note} />}
      <View style={styles.modes}>
        <SettingRow last name={vt('mode_title')} desc={vt('mode_desc')} />
        <ModeCards
          columns={1}
          options={MODES.map(m => ({
            ...m,
            name: vt(`mode_${m.value}_name`),
            desc: vt(`mode_${m.value}_desc`),
            disabled: m.value !== 'local' && !ready,
          }))}
          value={config?.mode ?? null}
          busy={locked}
          onChange={pickMode}
        />
      </View>
      <ProviderGate onSetUp={onSetUp} />
      <View style={styles.rows}>
        <Switch field="shareVehicleState" name="share" on={false} off={local} />
        <Switch
          field="shareLocationWithAi"
          name="share_location"
          on
          off={local}
        />
      </View>
      <Choices />
      <View style={styles.rows}>
        <VoiceTraining />
        <Switch field="wakeWord" name="wake_word" on />
        <Switch field="pauseMediaWhileListening" name="pause_media" on />
        <Switch
          field="resumeMediaAfterListening"
          name="resume_media"
          on
          off={config?.pauseMediaWhileListening === false}
        />
        <Switch
          field="realtimeDirectFallback"
          name="direct_fallback"
          on={false}
          off={local}
        />
      </View>
      <InlineNote text={vt('ptt_hint')} />
      <Actions>
        <AiButton
          secondary
          label={vt('open_key_mapping')}
          onPress={() =>
            navigation.navigate(...(['keyMapping', { tab: 'add' }] as never))
          }
        />
      </Actions>
    </WCard>
  );
}

const styles = StyleSheet.create({
  modes: { marginTop: 12 },
  rows: { marginTop: 12 },
});
