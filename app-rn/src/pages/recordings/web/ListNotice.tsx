// Browser: why there are no clips to show.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import LineIcon from '@components/icons/LineIcon';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { useTile } from '@theme/surface';
import { VideoIcon } from '@components/icons/lucide';

export default function ListNotice({
  why,
  onRetry,
}: {
  why: 'failed' | 'index_down' | 'none';
  onRetry?: () => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  return (
    <View style={[styles.notice, tile]}>
      <LineIcon icon={VideoIcon} size={40} color={t.onSurfaceVariant} />
      <Text style={[styles.title, { color: t.onSurface }]}>
        {tr(`events.empty_${why}_title`)}
      </Text>
      <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
        {tr(`events.empty_${why}_text`)}
      </Text>
      {onRetry && <WButton label={tr('common.retry')} onPress={onRetry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 56,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  title: { fontSize: 16, fontWeight: '600' },
  text: { fontSize: 13, textAlign: 'center', marginBottom: 8 },
});
