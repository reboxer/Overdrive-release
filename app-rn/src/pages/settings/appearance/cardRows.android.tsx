// Car: the switch rows on the cards of Settings > Appearance.
import React from 'react';
import { StyleSheet } from 'react-native';
import CardSwitchRow from '@components/rows/CardSwitchRow';
import { paneStyles as ps } from '@components/layout/paneStyles';

export const SwitchCardRow = (
  row: React.ComponentProps<typeof CardSwitchRow>,
) => (
  <CardSwitchRow
    {...row}
    style={styles.row}
    titleStyle={ps.rowTitle}
    descStyle={ps.rowMeta}
  />
);

const styles = StyleSheet.create({
  row: { minHeight: 60, gap: 14, paddingVertical: 8, paddingHorizontal: 0 },
});
