// Shared: a note that something couldn't be read, over what is there; with a button unless it tries again by itself.
// LoadState is for a page or list that has nothing else to show.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { tr } from '@i18n/useT';
import WButton from '@components/buttons/WButton';
import InfoNote from './InfoNote';

export default function LoadFailed({
  text = tr('errors.load_failed'),
  onRetry,
}: {
  text?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.box}>
      <InfoNote warning text={text} />
      {onRetry && (
        <View style={styles.start}>
          <WButton secondary label={tr('common.retry')} onPress={onRetry} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  start: { alignItems: 'flex-start' },
});
