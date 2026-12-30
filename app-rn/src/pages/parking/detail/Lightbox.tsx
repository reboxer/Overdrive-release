// Shared: a picture from the car over the whole screen; a tap or Back closes it.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { tr } from '@i18n/useT';
import { DialogView } from '@components/dialog/DialogHost';
import AuthImage from '@components/media/AuthImage';

export default function Lightbox({
  path,
  onClose,
}: {
  /** Null when closed. */
  path: string | null;
  onClose: () => void;
}) {
  return (
    <DialogView
      visible={!!path}
      onDismiss={onClose}
      full="rgba(0, 0, 0, 0.88)"
      content={
        path && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('common.close')}
            onPress={onClose}
            style={styles.around}
          >
            <AuthImage path={path} style={styles.image} />
          </Pressable>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  around: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '96%', height: '92%' },
});
