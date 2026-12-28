// Car: a Settings section the React Native interface doesn't have yet.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { paneStyles } from '@components/layout/paneStyles';
import { tr } from '@i18n/useT';

export default function PendingPane({ title }: { title: string }) {
  const t = useTheme();
  return (
    <View style={paneStyles.page}>
      <Text style={[paneStyles.title, { color: t.onSurface }]}>{title}</Text>
      <Text style={[m3.bodyMedium, styles.note, { color: t.onSurfaceVariant }]}>
        {tr('about.settings_react_native_pending')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ note: { marginTop: 2 } });
