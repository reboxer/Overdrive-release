// Browser: an uppercase section heading with an optional line under it (about.html h2 / .about-subhead).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import type { SectionLabelProps } from './sectionLabelTypes';

export default function SectionLabel({
  title,
  sub,
  minor = false,
}: SectionLabelProps) {
  const t = useTheme().web;
  return (
    <View>
      <Text
        style={[
          styles.title,
          minor ? styles.minor : styles.major,
          { color: minor ? t.muted : t.sub },
        ]}
      >
        {title.toUpperCase()}
      </Text>
      {sub && <Text style={[styles.sub, { color: t.muted }]}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '600', marginBottom: 4 },
  major: { fontSize: 12, letterSpacing: 0.96 },
  minor: { fontSize: 11, letterSpacing: 0.88 },
  sub: { fontSize: 13, lineHeight: 19.5, marginBottom: 14 },
});
