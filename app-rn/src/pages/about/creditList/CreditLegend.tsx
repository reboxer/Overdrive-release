// Shared: the key under a supporters list: the tiers that occur, ×N, and one line on what they mean.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Credit } from '../credits';
import MedalPip from './MedalPip';
import { tr } from '@i18n/useT';
import { countOf, MEDALS, medalColor, medalLabel, medalOf } from './medals';
import { useColorScheme } from '@theme/scheme';

interface Props {
  people: Credit[];
  color: string;
  chipBg: string;
  mono: string;
}

export default function CreditLegend({ people, color, chipBg, mono }: Props) {
  const dark = useColorScheme() !== 'light';
  const present = MEDALS.filter(m => people.some(p => medalOf(p.tier) === m));
  const hasCount = people.some(p => countOf(p.count) > 0);
  if (!present.length && !hasCount) return null;
  return (
    <View style={styles.legend}>
      {present.map(m => (
        <View key={m} style={styles.item}>
          <MedalPip medal={m} color={medalColor(m, dark)} size={12} />
          <Text style={[styles.text, { color }]}>{medalLabel(m)}</Text>
        </View>
      ))}
      {hasCount && (
        <View style={styles.item}>
          <Text
            style={[
              styles.count,
              { color, backgroundColor: chipBg, fontFamily: mono },
            ]}
          >
            ×2
          </Text>
          <Text style={[styles.text, { color }]}>
            {tr('about.legend_count')}
          </Text>
        </View>
      )}
      <Text style={[styles.note, { color }]}>
        {tr('about.tiers_explainer')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 8,
    columnGap: 16,
    marginTop: 10,
    marginHorizontal: 2,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { fontSize: 12 },
  count: {
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '600',
  },
  note: { flexBasis: '100%', fontSize: 12, lineHeight: 18 },
});
