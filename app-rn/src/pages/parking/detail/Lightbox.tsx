// Shared: a picture from the car over the whole screen; a tap or Back closes it.
import React from 'react';
import { Modal, Pressable, StyleSheet } from 'react-native';
import { tr } from '@i18n/useT';
import AuthImage from '@components/media/AuthImage';

export default function Lightbox({
  path,
  onClose,
}: {
  /** Null when closed. */
  path: string | null;
  onClose: () => void;
}) {
  if (!path) return null;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('common.close')}
        onPress={onClose}
        style={styles.scrim}
      >
        <AuthImage path={path} style={styles.image} />
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
  },
  image: { width: '96%', height: '92%' },
});
