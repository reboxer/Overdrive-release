// Shared: a charge or a stay in its list: what it was at the start, its readings beside that (or under it), and
// what can be done with it at the end.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ColorValue, StyleProp, TextStyle } from 'react-native';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';

/** The part of the two pages' layouts the cards go by. */
export interface CardLayout {
  /** The readings sit beside the summary. */
  wide: boolean;
  cardMinHeight: number;
  cardPad: { top: number; end: number; bottom: number; start: number };
  colGap: number;
  actionWidth: number;
}

export interface Reading {
  icon: LineArt;
  value: string;
  label: string;
  /** One more line under it. */
  note?: string;
  color?: ColorValue;
  iconColor?: string;
}

export function SessionFrame({
  layout: L,
  role,
  label,
  border,
  onPress,
  end,
  children,
}: {
  layout: CardLayout;
  role: 'button' | 'link';
  label?: string;
  border?: string;
  onPress: () => void;
  end: React.ReactNode | ((hovered: boolean) => React.ReactNode);
  children: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: t.tile,
          minHeight: L.cardMinHeight || undefined,
          paddingTop: L.cardPad.top,
          paddingEnd: L.cardPad.end,
          paddingBottom: L.cardPad.bottom,
          paddingStart: L.cardPad.start,
          columnGap: L.colGap,
        },
        border !== undefined && { borderWidth: 1, borderColor: border },
        pressed && styles.pressed,
      ]}
    >
      {({ hovered }: { hovered?: boolean; pressed: boolean }) => (
        <>
          <View
            style={[
              styles.flex,
              L.wide ? [styles.side, { columnGap: L.colGap }] : styles.stack,
            ]}
          >
            {children}
          </View>
          <View style={[styles.end, { width: L.actionWidth }]}>
            {typeof end === 'function' ? end(!!hovered) : end}
          </View>
        </>
      )}
    </Pressable>
  );
}

/** Readings in rows of `columns`; a short last row keeps their width. */
export function Readings({
  items,
  columns,
  gap,
  iconGap,
  font,
  small,
  labelStyle,
}: {
  items: Reading[];
  columns: number;
  gap: number;
  iconGap: number;
  font: number;
  small: number;
  labelStyle?: StyleProp<TextStyle>;
}) {
  const t = usePageColors();
  const rows: (Reading | undefined)[][] = [];
  for (let i = 0; i < items.length; i += columns)
    rows.push(Array.from({ length: columns }, (_, c) => items[i + c]));
  return (
    <>
      {rows.map((row, r) => (
        <View key={r} style={[styles.row, { columnGap: gap }]}>
          {row.map((m, c) => (
            <View key={c} style={[styles.reading, { columnGap: iconGap }]}>
              {m && (
                <>
                  <LineIcon
                    icon={m.icon}
                    size={16}
                    color={m.iconColor ?? t.onSurfaceVariant}
                  />
                  <View style={styles.flex}>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.value,
                        {
                          color: m.color ?? t.onSurface,
                          fontSize: font,
                          lineHeight: font * 1.3,
                        },
                      ]}
                    >
                      {m.value}
                    </Text>
                    <Text
                      style={[
                        styles.label,
                        { color: t.onSurfaceVariant, fontSize: small },
                        labelStyle,
                      ]}
                    >
                      {m.label}
                    </Text>
                    {!!m.note && (
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.note,
                          { color: t.onSurfaceVariant, fontSize: small },
                        ]}
                      >
                        {m.note}
                      </Text>
                    )}
                  </View>
                </>
              )}
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 2, fontWeight: '600' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    overflow: 'hidden',
  },
  pressed: { transform: [{ scale: 0.99 }] },
  flex: { flex: 1, minWidth: 0 },
  side: { flexDirection: 'row', alignItems: 'center' },
  stack: { rowGap: 14 },
  end: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row' },
  reading: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  value: { fontWeight: '600' },
  label: { marginTop: 2 },
});
