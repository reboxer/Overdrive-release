// Browser: the pages of the list, and how many clips each has.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import SelectField from '@components/forms/SelectField';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { PAGE_SIZES } from './listPrefs';

export default function Pager({
  page,
  pages,
  size,
  onPage,
  onSize,
}: {
  page: number;
  pages: number;
  size: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
}) {
  const t = usePageColors();
  const soft = { color: t.onSurfaceVariant };
  return (
    <View style={styles.pager}>
      <WButton
        secondary
        label={tr('events.prev')}
        disabled={page <= 1}
        onPress={() => onPage(page - 1)}
      />
      <Text style={soft}>{tr('events.page_of', { page, total: pages })}</Text>
      <WButton
        secondary
        label={tr('events.next')}
        disabled={page >= pages}
        onPress={() => onPage(page + 1)}
      />
      <View style={styles.size}>
        <Text style={soft}>{tr('events.per_page')}</Text>
        <SelectField
          label={tr('events.per_page')}
          width={84}
          value={size}
          options={PAGE_SIZES.map(n => ({ value: n, label: String(n) }))}
          onChange={onSize}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pager: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 8,
  },
  size: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
