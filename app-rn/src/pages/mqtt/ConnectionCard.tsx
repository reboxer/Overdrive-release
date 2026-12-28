// Shared: one MQTT connection: its broker, its switch, and how it is doing once opened.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MqttConnection } from '@api/endpoints/mqtt';
import { clockTime } from '@i18n/dateText';
import { interval } from '@i18n/interval';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import InfoBox from '@components/feedback/InfoBox';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import { PenLineIcon, TrashIcon } from '@components/icons/lucide';
const say = (key: string) => tr(`mqtt.${key}`);
const pair = (label: string, value: string | number) =>
  tr('common.label_value', { label, value });

/** The small facts under the numbers. */
function facts(c: MqttConnection): string[] {
  const yesNo = (v?: boolean) => tr(v ? 'common.yes' : 'common.no');
  const min = c.minIntervalSeconds || c.publishIntervalSeconds || 5;
  const range = `${interval(min)}–${interval(c.maxIntervalSeconds || 300)}`;
  const states = [
    c.parkedIntervalSeconds &&
      `${say('state_parked_short')} ${interval(c.parkedIntervalSeconds)}`,
    c.chargingIntervalSeconds &&
      `${say('state_charging_short')} ${interval(c.chargingIntervalSeconds)}`,
  ].filter(Boolean);
  return [
    pair(say('label_qos'), c.qos ?? 0),
    pair(
      say('label_interval'),
      c.changeOnly === false ? range : `${range} (${say('change_short')})`,
    ),
    states.length ? pair(say('label_state_interval'), states.join(' · ')) : '',
    pair(say('label_retain'), yesNo(c.retainMessages)),
    c.homeAssistantDiscovery
      ? say('ha_short') + (c.allowControl ? ` + ${say('control_short')}` : '')
      : '',
    pair(say('label_proxy'), yesNo(c.status?.proxyActive)),
  ].filter(Boolean);
}

export default function ConnectionCard({
  connection: c,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: {
  connection: MqttConnection;
  busy: boolean;
  onToggle: (on: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useWebTokens();
  const [open, setOpen] = useState(false);
  const s = c.status ?? {};
  const [state, color] = !c.enabled
    ? ['stopped', t.outline]
    : s.connected
    ? ['connected', t.online]
    : s.running
    ? ['reconnecting', t.warning]
    : ['disconnected', t.danger];
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const action = (
    label: string,
    icon: LineArt,
    tint: string,
    onPress: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${c.name || say('unnamed')}`}
      disabled={busy}
      onPress={onPress}
      style={[
        styles.action,
        {
          width: sizes.button.height,
          height: sizes.button.height,
          backgroundColor: t.cssWell,
        },
      ]}
    >
      <LineIcon icon={icon} size={18} color={tint} />
    </Pressable>
  );
  return (
    <View style={[styles.card, { backgroundColor: t.tile }]}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={styles.head}
        >
          <View style={[styles.dot, { backgroundColor: color }]} />
          <View style={styles.flex}>
            <Text
              style={[
                styles.name,
                { color: t.onSurface, fontSize: sizes.fs.title },
              ]}
            >
              {c.name || say('unnamed')}
            </Text>
            <Text style={small}>
              {c.brokerUrl}:{c.port} → {c.topic}
            </Text>
          </View>
        </Pressable>
        {action(tr('common.edit'), PenLineIcon, t.onSurfaceVariant, onEdit)}
        {action(tr('common.delete'), TrashIcon, t.bad, onDelete)}
      </View>
      <View style={[styles.row, styles.switch]}>
        <Text style={[small, styles.flex]}>
          {tr(c.enabled ? 'common.enabled' : 'common.disabled')}
        </Text>
        <Toggle
          label={c.name || say('unnamed')}
          value={!!c.enabled}
          disabled={busy}
          onChange={onToggle}
        />
      </View>
      {open && (
        <>
          <InfoBox
            rows={[
              { label: say('label_status'), value: say(`status_${state}`) },
              {
                label: say('label_last_publish'),
                value: s.lastPublishTime
                  ? clockTime(s.lastPublishTime)
                  : say('never'),
              },
              {
                label: say('label_published'),
                value: String(s.totalPublishes ?? 0),
              },
              {
                label: say('label_failed'),
                value: String(s.failedPublishes ?? 0),
              },
            ]}
          />
          {!!s.lastError && (
            <Text style={[small, styles.after, { color: t.bad }]}>
              {s.lastError}
            </Text>
          )}
          <View style={[styles.facts, styles.after]}>
            {facts(c).map(f => (
              <Text key={f} style={small}>
                {f}
              </Text>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 20 },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  head: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  dot: { width: 10, height: 10, marginEnd: 14, borderRadius: 5 },
  name: { fontWeight: '600' },
  action: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  switch: { marginTop: 12 },
  after: { marginTop: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
});
