// Shared: one MQTT connection: its broker, its switch, and how it is doing once opened.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MqttConnection } from '@api/endpoints/mqtt';
import { clockTime } from '@i18n/dateText';
import { interval } from '@i18n/interval';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import AutoGrid from '@components/cards/AutoGrid';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import { useTile } from '@theme/surface';
import Dot from '@components/feedback/Dot';
import { STATUS_DOT } from '@components/motion/motion';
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
  const t = usePageColors();
  const tile = useTile();
  const [open, setOpen] = useState(false);
  const s = c.status ?? {};
  const [state, color] = !c.enabled
    ? ['stopped', t.outline]
    : s.connected
    ? ['connected', t.online]
    : s.running
    ? ['reconnecting', t.warning]
    : ['disconnected', t.bad];
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const quiet = { color: t.outline, fontSize: 12 };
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
      hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}
      style={[styles.action, { borderColor: t.outlineVariant }]}
    >
      <LineIcon icon={icon} size={16} color={tint} />
    </Pressable>
  );
  return (
    <View style={[styles.card, tile, !c.enabled && styles.off]}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={styles.head}
        >
          <Dot
            color={color}
            size={10}
            motion={state === 'reconnecting' ? STATUS_DOT : undefined}
            style={styles.dot}
          />
          <View style={styles.flex}>
            <Text
              numberOfLines={1}
              style={[styles.name, { color: t.onSurface }]}
            >
              {c.name || say('unnamed')}
            </Text>
            <Text numberOfLines={1} style={[styles.mono, quiet]}>
              {c.brokerUrl}:{c.port} → {c.topic}
            </Text>
          </View>
        </Pressable>
        {action(tr('common.edit'), PenLineIcon, t.onSurfaceVariant, onEdit)}
        {action(tr('common.delete'), TrashIcon, t.bad, onDelete)}
      </View>
      <View style={[styles.row, styles.switch]}>
        <Dot
          color={c.enabled ? t.online : t.outline}
          motion={c.enabled ? STATUS_DOT : undefined}
        />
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
          <View style={styles.stats}>
            <AutoGrid min={140} most={2} gap={8}>
              {[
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
                  bad: !!s.failedPublishes,
                },
              ].map(({ label, value, bad }) => (
                <View
                  key={label}
                  style={[styles.stat, { backgroundColor: t.well }]}
                >
                  <Text style={[styles.statName, { color: t.outline }]}>
                    {label.toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      styles.statValue,
                      styles.mono,
                      { color: bad ? t.bad : t.onSurface },
                    ]}
                  >
                    {value}
                  </Text>
                </View>
              ))}
            </AutoGrid>
          </View>
          {!!s.lastError && (
            <Text style={[quiet, styles.after, { color: t.bad }]}>
              {s.lastError}
            </Text>
          )}
          <View style={[styles.facts, styles.after]}>
            {facts(c).map(f => (
              <Text key={f} style={quiet}>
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
  dot: { marginEnd: 12 },
  name: { fontSize: 14, fontWeight: '600' },
  mono: { fontFamily: 'monospace' },
  off: { opacity: 0.6 },
  action: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 6,
  },
  stats: { marginTop: 12 },
  stat: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  statName: { fontSize: 11, letterSpacing: 0.5 },
  statValue: { marginTop: 2, fontSize: 16, fontWeight: '600' },
  switch: { marginTop: 12 },
  after: { marginTop: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
});
