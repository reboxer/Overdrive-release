// Shared: the last arrivals, departures and commands, newest first (.ra-history-card).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import i18next from '@i18n';
import { useWebTokens } from '@theme/webTokens';
import { Card, Hint } from './parts';
import { say } from './proximityDraft';
import { useProximity } from './proximityStore';
import { eventView } from './view/activity';

const clock = (ms?: number) =>
  ms && !isNaN(new Date(ms).getTime())
    ? new Date(ms).toLocaleTimeString(i18next.language, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

export default function ActivityCard() {
  const t = useWebTokens();
  const events = useProximity(s => s.status?.events)?.slice(0, 40) ?? [];
  return (
    <Card
      eyebrow="eyebrow_activity"
      title={say('history_title')}
      end={
        <Text
          style={[
            styles.badge,
            { color: t.onSurfaceVariant, borderColor: t.outlineVariant },
          ]}
        >
          {say('event_count', { count: events.length })}
        </Text>
      }
    >
      <View style={styles.list}>
        {!events.length && (
          <Text style={[styles.empty, { color: t.outline }]}>
            {say('history_empty')}
          </Text>
        )}
        {events.map((e, i) => {
          const v = eventView(e);
          const color = {
            good: t.online,
            warn: t.warning,
            seen: t.primary,
            none: t.outline,
          }[v.tone];
          return (
            <View
              key={`${e.timestampMs}/${i}`}
              style={[
                styles.event,
                i > 0 && [styles.next, { borderTopColor: t.outlineVariant }],
              ]}
            >
              <View style={[styles.mark, { backgroundColor: color }]} />
              <View style={styles.text}>
                <Text style={[styles.title, { color: t.onSurface }]}>
                  {v.title}
                </Text>
                {!!v.detail && <Hint text={v.detail} />}
              </View>
              <Text style={[styles.time, { color: t.outline }]}>
                {clock(e.timestampMs)}
              </Text>
            </View>
          );
        })}
      </View>
      <Hint text={say('history_note')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderRadius: 999,
    fontSize: 10,
    fontWeight: '600',
  },
  list: { marginTop: 20, marginBottom: 18 },
  empty: { paddingVertical: 18, fontSize: 12, textAlign: 'center' },
  event: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
  },
  next: { borderTopWidth: 1 },
  mark: { width: 7, height: 7, marginTop: 4, borderRadius: 4 },
  text: { flex: 1, gap: 5 },
  title: { fontSize: 11, fontWeight: '500' },
  time: { fontSize: 9 },
});
