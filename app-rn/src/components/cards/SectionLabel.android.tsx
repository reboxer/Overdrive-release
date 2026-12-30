// Car: a section overline between cards (LabelMedium, 0.06em tracking).
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import type { SectionLabelProps } from './sectionLabelTypes';

export default function SectionLabel({ title, under }: SectionLabelProps) {
  const t = useTheme();
  return (
    <Text
      style={[
        m3.labelMedium,
        styles.label,
        under && styles.under,
        { color: t.onSurfaceVariant },
      ]}
    >
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 12, marginBottom: 8, letterSpacing: 0.72 },
  under: { marginTop: 0 },
});
