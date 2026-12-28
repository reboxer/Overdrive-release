// Car: the rows straight inside the Thanks card, as the native About screen builds them.
import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { tr } from '@i18n/useT';
import type { Credit } from '../credits';
import CreditRow, { type CreditLook } from './CreditRow';

export default function CreditList({ people }: { people: Credit[] }) {
  const t = useTheme();
  const look: CreditLook = {
    padV: 10,
    padH: 0,
    gap: 14,
    nameSize: 15,
    nameWeight: '400',
    text: t.onSurface,
    sub: t.onSurfaceVariant,
    surface: t.surfaceContainer,
    divider: null,
    countMono: 'monospace',
  };
  if (people.length === 0) {
    return (
      <Text style={{ color: t.onSurfaceVariant, fontSize: 13 }}>
        {tr('about.thanks_empty')}
      </Text>
    );
  }
  return (
    <View>
      {people.map((p, i) => (
        <CreditRow
          key={`${p.name}-${i}`}
          {...p}
          look={look}
          last={i === people.length - 1}
        />
      ))}
    </View>
  );
}
