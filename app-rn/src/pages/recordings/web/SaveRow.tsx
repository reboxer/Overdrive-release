// Browser: above the list, the video the car is putting together, or one that had to stop.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { failure, type Join } from './useJoin';

export default function SaveRow({ join }: { join: Join }) {
  const t = usePageColors();
  const { running, kept } = join;
  if (!running && !kept) return null;
  const title = !running
    ? tr('events.dv_kept_title')
    : running.paused
    ? tr('events.dv_export_paused')
    : tr('events.dv_pending', {
        pct: Math.floor((running.progress ?? 0) * 100),
      });
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.row, { borderColor: t.outline }]}
    >
      <View style={styles.words}>
        <Text style={[styles.title, { color: t.onSurface }]}>{title}</Text>
        <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
          {running
            ? tr('events.dv_pending_where')
            : failure(kept, true, kept!.req.layout)}
        </Text>
      </View>
      {running ? (
        <WButton secondary label={tr('common.cancel')} onPress={join.cancel} />
      ) : (
        <>
          <WButton
            secondary
            label={tr('events.dv_discard')}
            onPress={join.discard}
          />
          <WButton label={tr('events.dv_try_now')} onPress={join.tryAgain} />
        </>
      )}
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
    paddingHorizontal: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    marginBottom: 12,
  },
  words: { flex: 1, minWidth: 180 },
  title: { fontSize: 14, fontWeight: '600' },
  text: { fontSize: 13, lineHeight: 19 },
});
