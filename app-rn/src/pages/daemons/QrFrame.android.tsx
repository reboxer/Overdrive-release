// Car: a QR code in the classic frame (qr_code_frame).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import PrivateCover from '@components/privacy/PrivateCover';

const SIZE = 164;

export default function QrFrame({ text }: { text: string | null }) {
  const t = useTheme();
  return (
    <View style={[styles.frame, { backgroundColor: t.primary }]}>
      <View style={styles.qr} accessibilityLabel={tr('common.cd_qr_code')}>
        {text ? (
          <QRCode value={text} size={SIZE} quietZone={5} ecl="L" />
        ) : (
          <View style={styles.empty} />
        )}
        <PrivateCover />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { padding: 4, borderRadius: 8 },
  qr: { padding: 8, backgroundColor: '#FFFFFF' },
  empty: { width: SIZE, height: SIZE },
});
