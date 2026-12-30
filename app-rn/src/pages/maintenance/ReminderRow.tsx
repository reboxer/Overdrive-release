// Shared: one reminder: when it is due next, how it stands, and what to do with it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Reminder } from '@api/endpoints/maintenance';
import { dateFormat } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';

export default function ReminderRow({
  item,
  first,
  busy,
  distance,
  onDone,
  onRemove,
}: {
  item: Reminder;
  first: boolean;
  busy: boolean;
  distance: (km: number) => string;
  onDone: () => void;
  onRemove: () => void;
}) {
  const t = usePageColors();
  const due = [
    item.nextDueKm >= 0 &&
      tr('maintenance.due_at', { distance: distance(item.nextDueKm) }),
    item.nextDueMs > 0 &&
      tr('maintenance.due_on', {
        date: dateFormat({}).format(item.nextDueMs),
      }),
  ].filter(Boolean);
  const [bg, fg] = {
    due: [t.badSoft, t.bad],
    soon: [t.warningSoft, t.warning],
    ok: [t.wellStrong, t.onSurfaceVariant],
  }[item.state];
  return (
    <View
      style={[
        styles.row,
        !first && [styles.line, { borderTopColor: t.hairline }],
      ]}
    >
      <View style={styles.main}>
        <Text
          style={[styles.name, { color: t.onSurface, fontSize: sizes.fs.body }]}
        >
          {item.name}
        </Text>
        {due.length > 0 && (
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {due.join(' · ')}
          </Text>
        )}
      </View>
      <Text
        style={[
          styles.badge,
          { backgroundColor: bg, color: fg, fontSize: sizes.fs.caption },
        ]}
      >
        {tr(`maintenance.state_${item.state}`)}
      </Text>
      <View style={styles.actions}>
        <WButton
          secondary
          label={tr('maintenance.mark_done')}
          disabled={busy}
          onPress={onDone}
        />
        <WButton
          quiet
          label={tr('maintenance.remove')}
          disabled={busy}
          onPress={onRemove}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  line: { borderTopWidth: 1 },
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: 2 },
  name: { fontWeight: '600' },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '700',
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
