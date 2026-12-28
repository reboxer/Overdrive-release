// Shared: in place of what isn't in yet: a spinner, or why it failed and a way to try again.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import Spinner from './Spinner';

export default function LoadState({
  failed,
  text = tr('errors.load_failed'),
  onRetry,
}: {
  failed: boolean;
  text?: string;
  onRetry: () => void;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.center}>
      {failed ? (
        <>
          <Text style={{ color: t.onSurface, fontSize: sizes.fs.body }}>
            {text}
          </Text>
          <WButton
            secondary
            label={tr('trip_briefing.retry')}
            onPress={onRetry}
          />
        </>
      ) : (
        <Spinner color={t.primary} size="large" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 16, paddingVertical: 48 },
});
