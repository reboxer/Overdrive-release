// Shared: what the car last heard from the key fob (.ra-keyfob-status).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useWebTokens } from '@theme/webTokens';
import { Hint } from './parts';
import { say, supports } from './proximityDraft';
import { ageText, keyFobView, keyPresenceView } from './view/keyFob';
import { useProximityLive } from './useProximityLive';
import { END } from '@theme/sides';

export default function KeyFobPanel() {
  const t = useWebTokens();
  const live = useProximityLive(true);
  if (!live) return null;
  const { status, draft } = live;
  if (supports(status, 'keyFob') && !draft.keyFob) return null;
  const v = keyFobView(live);
  const mask = v.fob.lastMask;
  const presence = keyPresenceView(live);
  const line = (label: string, value: string, color: string = t.onSurface) => (
    <View style={styles.line}>
      <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
        {say(label)}
      </Text>
      <Text style={[styles.text, styles.value, { color }]}>{value}</Text>
    </View>
  );
  const fact = (label: string, value: string) => (
    <View style={styles.fact}>
      <Text style={[styles.tiny, { color: t.outline }]}>{say(label)}</Text>
      <Text style={[styles.factValue, { color: t.onSurfaceVariant }]}>
        {value}
      </Text>
    </View>
  );
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: t.card, borderColor: t.outlineVariant },
      ]}
    >
      {line(
        'keyfob_signal',
        v.label,
        v.style === 'detected'
          ? t.primary
          : v.style === 'unavailable'
          ? t.bad
          : t.onSurface,
      )}
      <Hint
        text={
          v.fob.keyInsideLocked === true
            ? say('keyfob_key_inside_locked')
            : v.detail
        }
      />
      {draft.keyFob && draft.keyFobLock && (
        <>
          {line('keyfob_departure', presence.departure)}
          {line('keyfob_presence_search', presence.search)}
        </>
      )}
      {draft.advanced && (
        <View style={[styles.facts, { borderTopColor: t.outlineVariant }]}>
          {fact(
            'keyfob_mask',
            Number.isInteger(mask) && (mask as number) >= 0
              ? `0x${(mask as number).toString(16).toUpperCase()}`
              : '—',
          )}
          {fact('keyfob_event_age', ageText(v.age))}
          {fact(
            'keyfob_source',
            v.active
              ? say('keyfob_source_can')
              : v.fob.sourceStatus
              ? v.label
              : '—',
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  text: { fontSize: 11 },
  value: { flexShrink: 1, fontWeight: '500', textAlign: END },
  facts: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  fact: { flex: 1, gap: 5 },
  tiny: { fontSize: 9 },
  factValue: { fontSize: 10, fontWeight: '500' },
});
