// Shared: says that a card's changes still wait for Apply.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';

export default function Unsaved() {
  const t = usePageColors();
  return (
    <Text
      style={[styles.text, { color: t.warning, fontSize: sizes.fs.caption }]}
    >
      {tr('surveillance.unsaved')}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { fontWeight: '600' } });
