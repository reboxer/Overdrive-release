// Browser: an uppercase section heading with an optional line under it (about.html h2 / .about-subhead).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SectionLabelProps } from './sectionLabelTypes';
import { usePageColors } from '@theme/colors';

export default function SectionLabel({
  title,
  sub,
  minor = false,
}: SectionLabelProps) {
  const t = usePageColors();
  return (
    <View>
      <Text
        style={[
          styles.title,
          minor ? styles.minor : styles.major,
          { color: minor ? t.outline : t.onSurfaceVariant },
        ]}
      >
        {title.toUpperCase()}
      </Text>
      {sub && <Text style={[styles.sub, { color: t.outline }]}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '600', marginBottom: 4 },
  major: { fontSize: 12, letterSpacing: 0.96 },
  minor: { fontSize: 11, letterSpacing: 0.88 },
  sub: { fontSize: 13, lineHeight: 19.5, marginBottom: 14 },
});
