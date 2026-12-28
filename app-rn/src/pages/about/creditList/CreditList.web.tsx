// Browser: a bordered card capped at about six rows that scrolls inside (about.html .credits-card).
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTheme } from '@theme/colors';
import { tr } from '@i18n/useT';
import type { Credit } from '../credits';
import CreditRow, { type CreditLook } from './CreditRow';

export default function CreditList({ people }: { people: Credit[] }) {
  const t = useTheme().web;
  const look: CreditLook = {
    padV: 12,
    padH: 14,
    gap: 20,
    nameSize: 15,
    nameWeight: '500',
    text: t.text,
    sub: t.sub,
    surface: t.well2,
    divider: t.hairline,
    countMono: 'ui-monospace, "SF Mono", "Roboto Mono", monospace',
    hover: t.well,
    profileLinks: true,
  };
  return (
    <ScrollView
      nestedScrollEnabled
      style={[
        styles.card,
        { backgroundColor: t.well2, borderColor: t.hairline },
      ]}
      contentContainerStyle={styles.content}
    >
      {people.length === 0 ? (
        <Text style={[styles.empty, { color: t.muted }]}>
          {tr('about.empty')}
        </Text>
      ) : (
        people.map((p, i) => (
          <CreditRow
            key={`${p.name}-${i}`}
            {...p}
            look={look}
            last={i === people.length - 1}
          />
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { maxHeight: 440, borderWidth: 1, borderRadius: 12 },
  content: { paddingVertical: 6, paddingHorizontal: 4 },
  empty: {
    paddingVertical: 18,
    paddingHorizontal: 14,
    fontSize: 13,
    textAlign: 'center',
  },
});
