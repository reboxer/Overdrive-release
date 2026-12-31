// Shared: the form for a new or an existing MQTT connection.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { MqttConnection, MqttSettings } from '@api/endpoints/mqtt';
import { interval } from '@i18n/interval';
import { tr } from '@i18n/useT';
import SelectField from '@components/forms/SelectField';
import FormField, { FormGroup } from '@components/forms/FormField';
import { useCompact } from '@components/layout/layout';
import { SettingDesc } from '@components/rows/SettingRow';
import SliderField from '@components/forms/SliderField';
import TextLink from '@components/buttons/TextLink';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { SettingsIcon } from '@components/icons/lucide';
const say = (key: string) => tr(`mqtt.${key}`);

export type Draft = Omit<
  MqttSettings,
  'port' | 'password' | 'accessClientSecret'
> & {
  /** The connection being edited; none for a new one. */
  id?: string;
  /** As typed. */
  port: string;
  password: string;
  accessClientSecret: string;
};

export function draftOf(c?: MqttConnection): Draft {
  return {
    id: c?.id,
    name: c?.name ?? '',
    brokerUrl: c?.brokerUrl ?? '',
    port: String(c?.port || 1883),
    topic: c ? c.topic ?? '' : 'overdrive/vehicle/telemetry',
    username: c?.username ?? '',
    password: '',
    accessClientId: c?.accessClientId ?? '',
    accessClientSecret: '',
    clientId: c?.clientId ?? '',
    qos: c?.qos ?? 0,
    minIntervalSeconds: c?.minIntervalSeconds || c?.publishIntervalSeconds || 5,
    maxIntervalSeconds: c?.maxIntervalSeconds || 300,
    parkedIntervalSeconds: c?.parkedIntervalSeconds ?? 0,
    chargingIntervalSeconds: c?.chargingIntervalSeconds ?? 0,
    changeOnly: c?.changeOnly !== false,
    homeAssistantDiscovery: !!c?.homeAssistantDiscovery,
    discoveryPrefix: c?.discoveryPrefix || 'homeassistant',
    heartbeatSendAll: !!c?.heartbeatSendAll,
    flushOnStateChange: c?.flushOnStateChange !== false,
    homeAssistantEvents: !!c?.homeAssistantEvents,
    allowControl: !!c?.allowControl,
    retainMessages: !!c?.retainMessages,
    enabled: c ? !!c.enabled : true,
  };
}

/** What to send, or the text of what is missing. */
export function settingsOf(d: Draft): MqttSettings | string {
  const { id, password, accessClientSecret, ...rest } = d;
  const secret = accessClientSecret.trim();
  const out: MqttSettings = {
    ...rest,
    name: d.name.trim(),
    brokerUrl: d.brokerUrl.trim(),
    port: parseInt(d.port, 10) || 1883,
    topic: d.topic.trim(),
    username: d.username.trim(),
    accessClientId: d.accessClientId.trim(),
    clientId: d.clientId.trim(),
    discoveryPrefix: d.discoveryPrefix.trim() || 'homeassistant',
    maxIntervalSeconds: Math.max(d.maxIntervalSeconds, d.minIntervalSeconds),
  };
  if (!out.name) return say('err_name_required');
  if (!out.brokerUrl) return say('err_broker_required');
  if (!out.topic) return say('err_topic_required');
  // Left empty on an existing connection, the stored ones stay.
  if (!id || password) out.password = password;
  if (!id || secret) out.accessClientSecret = secret;
  return out;
}

type Flag = {
  [K in keyof Draft]: Draft[K] extends boolean ? K : never;
}[keyof Draft] &
  string;
type TextKey =
  | 'name'
  | 'brokerUrl'
  | 'port'
  | 'topic'
  | 'username'
  | 'password'
  | 'accessClientId'
  | 'accessClientSecret'
  | 'clientId'
  | 'discoveryPrefix';

/** Side by side, two to a row. */
const PAIRED: TextKey[] = [
  'brokerUrl',
  'port',
  'username',
  'password',
  'accessClientId',
  'accessClientSecret',
  'clientId',
];

export default function ConnectionForm({
  draft: d,
  busy,
  onChange,
  onCancel,
  onSave,
}: {
  draft: Draft;
  busy: boolean;
  onChange: (change: Partial<Draft>) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const navigation = useNavigation();
  const compact = useCompact();
  const field = (
    key: TextKey,
    label: string,
    more: Partial<React.ComponentProps<typeof FormField>> = {},
  ) => (
    <View style={!compact && PAIRED.includes(key) && styles.half}>
      <FormField
        label={say(label)}
        value={d[key]}
        onChangeText={text => onChange({ [key]: text })}
        {...more}
      />
    </View>
  );
  const flag = (key: Flag, label: string, desc: string, last = false) => (
    <SwitchRow
      last={last}
      name={say(label)}
      desc={say(desc)}
      value={d[key]}
      onChange={on => onChange({ [key]: on })}
    />
  );
  const heartbeat = (
    key: 'parkedIntervalSeconds' | 'chargingIntervalSeconds',
    label: string,
  ) => (
    <SliderField
      label={say(label)}
      text={d[key] ? interval(d[key]) : say('interval_off')}
      hint={say(`${label}_desc`)}
      value={d[key]}
      min={0}
      max={3600}
      step={30}
      onChange={v => onChange({ [key]: v })}
    />
  );
  const row = compact ? undefined : styles.pair;
  const optional = { placeholder: say('opt_placeholder') };
  return (
    <WCard
      icon={SettingsIcon}
      title={say(d.id ? 'edit_connection' : 'add_connection')}
    >
      <SettingDesc text={say('tailscale_hint')} />
      <TextLink
        text={`${say('wireguard_hint')} {link}`}
        link={say('wireguard_link')}
        onPress={() => navigation.navigate('wireguard' as never)}
      />
      {field('name', 'field_name', { placeholder: say('name_placeholder') })}
      <View style={row}>
        {field('brokerUrl', 'field_broker', {
          placeholder: 'tcp://broker.hivemq.com',
          keyboardType: 'url',
        })}
        {field('port', 'field_port', { keyboardType: 'numeric', maxLength: 5 })}
      </View>
      {field('topic', 'field_topic', {
        placeholder: 'overdrive/vehicle/telemetry',
      })}
      <View style={row}>
        {field('username', 'field_user', { ...optional, autoComplete: 'off' })}
        {field('password', 'field_pass', {
          placeholder: d.id ? '••••••••' : optional.placeholder,
          secret: true,
          autoComplete: 'off',
        })}
      </View>
      <View style={row}>
        {field('accessClientId', 'field_access_id', {
          placeholder: say('access_placeholder'),
          autoComplete: 'off',
        })}
        {field('accessClientSecret', 'field_access_secret', {
          placeholder: say('access_placeholder'),
          secret: true,
          autoComplete: 'off',
        })}
      </View>
      <View style={row}>
        {field('clientId', 'field_client_id', { placeholder: say('auto_gen') })}
        <View style={!compact && styles.half}>
          <FormGroup label={say('label_qos')}>
            <SelectField
              stretch
              label={say('label_qos')}
              options={['0', '1'].map(value => ({
                value,
                label: say(`qos_${value}`),
              }))}
              value={String(d.qos)}
              onChange={qos => onChange({ qos: Number(qos) })}
            />
          </FormGroup>
        </View>
      </View>
      <SliderField
        label={say('field_min_interval')}
        text={interval(d.minIntervalSeconds)}
        value={d.minIntervalSeconds}
        min={1}
        max={60}
        onChange={v => onChange({ minIntervalSeconds: v })}
      />
      <SliderField
        label={say('field_max_interval')}
        text={interval(d.maxIntervalSeconds)}
        value={d.maxIntervalSeconds}
        min={30}
        max={3600}
        step={30}
        onChange={v => onChange({ maxIntervalSeconds: v })}
      />
      {heartbeat('parkedIntervalSeconds', 'field_parked_interval')}
      {heartbeat('chargingIntervalSeconds', 'field_charging_interval')}
      <View style={styles.flags}>
        {flag('changeOnly', 'change_only', 'change_only_desc')}
        {flag('homeAssistantDiscovery', 'ha_discovery', 'ha_discovery_desc')}
        {d.homeAssistantDiscovery && (
          <>
            {field('discoveryPrefix', 'ha_prefix', {
              placeholder: 'homeassistant',
            })}
            {flag(
              'heartbeatSendAll',
              'heartbeat_send_all',
              'heartbeat_send_all_desc',
            )}
            {flag(
              'flushOnStateChange',
              'flush_on_state_change',
              'flush_on_state_change_desc',
            )}
            {flag('homeAssistantEvents', 'ha_events', 'ha_events_desc')}
            {flag('allowControl', 'allow_control', 'allow_control_desc')}
          </>
        )}
        {flag('retainMessages', 'retain', 'retain_desc')}
        {flag('enabled', 'enable_conn', 'enable_desc', true)}
      </View>
      <View style={styles.buttons}>
        <WButton
          secondary
          label={tr('common.cancel')}
          disabled={busy}
          onPress={onCancel}
        />
        <WButton
          label={say('save_connection')}
          disabled={busy}
          onPress={onSave}
        />
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  half: { flex: 1, minWidth: 0 },
  flags: { marginTop: 16 },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
});
