import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useNarrow } from './layout';

interface Props {
  /** Draws the icon at the given size and colour. */
  icon: (size: number, color: string) => React.ReactNode;
  title: string;
  desc: string;
  badge?: string;
  /** The badge in the primary colour. */
  badgeOn?: boolean;
  toggle?: React.ReactNode;
}

/** Revamp hero card (.r-hero): icon tile, title, optional badge, description, optional toggle. */
export default function Hero({
  icon,
  title,
  badge,
  badgeOn = false,
  desc,
  toggle,
}: Props) {
  const t = useTheme().web;
  const h = sizes.hero;
  const narrow = useNarrow();
  const inline = h.descInline && !narrow;
  const tile = narrow ? 48 : h.icon;
  const description = (
    <Text
      style={[
        inline ? styles.descInline : styles.descBelow,
        { color: t.sub, fontSize: h.desc, lineHeight: h.descLine },
      ]}
    >
      {desc}
    </Text>
  );
  return (
    <View
      style={[
        styles.card,
        narrow && styles.cardNarrow,
        {
          backgroundColor: t.hero,
          marginTop: h.marginTop,
          marginHorizontal: sizes.pagePadH,
        },
      ]}
    >
      <View
        style={[
          styles.icon,
          {
            width: tile,
            height: tile,
            borderRadius: narrow ? 16 : h.iconRadius,
            backgroundColor: t.well,
          },
        ]}
      >
        {icon(narrow ? 24 : h.glyph, t.sub)}
      </View>
      <View style={[styles.copy, narrow && styles.copyNarrow]}>
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.title,
              { color: t.text, fontSize: h.title, lineHeight: h.titleLine },
            ]}
          >
            {title}
          </Text>
          {badge && (
            <Text
              style={[
                styles.badge,
                badgeOn
                  ? { color: t.primary, backgroundColor: t.primarySoft }
                  : { color: t.sub, backgroundColor: t.well },
              ]}
            >
              {badge}
            </Text>
          )}
          {inline && description}
        </View>
        {!inline && description}
      </View>
      {toggle}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 20,
  },
  cardNarrow: { padding: 16 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, marginHorizontal: 18 },
  copyNarrow: { marginHorizontal: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { fontWeight: '700', flexShrink: 1 },
  badge: {
    flexShrink: 0,
    marginStart: 12,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.48,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 14,
    overflow: 'hidden',
  },
  descBelow: { marginTop: 11, maxWidth: 543 },
  descInline: { flex: 1, marginStart: 12 },
});
