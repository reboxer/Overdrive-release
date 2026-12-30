// Browser: a bordered card capped at about six rows that scrolls inside (about.html .credits-card).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import type { Credit } from '../credits';
import CreditRow, { type CreditLook } from './CreditRow';
import { usePageColors } from '@theme/colors';

const PAD_V = 6;
const MOST = 440;
const ROW = 61;

export default function CreditList({ people }: { people: Credit[] }) {
  const t = usePageColors();
  const look: CreditLook = {
    padV: 12,
    padH: 14,
    gap: 20,
    nameSize: 15,
    nameWeight: '500',
    text: t.onSurface,
    sub: t.onSurfaceVariant,
    surface: t.well,
    divider: t.hairline,
    countMono: 'ui-monospace, "SF Mono", "Roboto Mono", monospace',
    hover: t.wellStrong,
    profileLinks: true,
  };
  return (
    <View
      style={[
        styles.card,
        {
          height: Math.min(MOST, people.length * ROW + 2 * PAD_V),
          backgroundColor: t.well,
          borderColor: t.hairline,
        },
      ]}
    >
      <FlashList
        data={people}
        extraData={t}
        keyExtractor={(p, i) => `${p.name}-${i}`}
        renderItem={({ item, index }) => (
          <CreditRow {...item} look={look} last={index === people.length - 1} />
        )}
        contentContainerStyle={styles.content}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  content: { paddingVertical: PAD_V, paddingHorizontal: 4 },
});
