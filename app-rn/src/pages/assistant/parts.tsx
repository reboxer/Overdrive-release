// Shared: what the Assistant's tabs have in common.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import AutoGrid from '@components/cards/AutoGrid';
import { usePageColors } from '@theme/colors';
import Note from '@components/feedback/Note';

/** This page's buttons: their words are larger in the car. */
export const AiButton = (button: React.ComponentProps<typeof WButton>) => (
  <WButton large {...button} />
);

/** A small card inside a card: one answer, routine, pack or place. */
export function ResultCard({
  title,
  detail,
  meta,
  raised = false,
  children,
}: {
  title?: string;
  detail?: string;
  meta?: string;
  /** On a bubble, which already has the card's usual colour. */
  raised?: boolean;
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <View style={[styles.card, { backgroundColor: raised ? t.tile : t.well }]}>
      {!!title && (
        <Text
          style={[
            styles.title,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {title}
        </Text>
      )}
      {!!detail && <Detail text={detail} />}
      {!!meta && <Meta text={meta} />}
      {children}
    </View>
  );
}

export function Detail({ text }: { text: string }) {
  const t = usePageColors();
  const fs = sizes.fs.label;
  return (
    <Text
      style={[
        styles.line,
        { color: t.onSurfaceVariant, fontSize: fs, lineHeight: fs * 1.45 },
      ]}
    >
      {text}
    </Text>
  );
}

export function Meta({ text }: { text: string }) {
  const t = usePageColors();
  const car = sizes.button.height > 48;
  return (
    <Text
      style={[
        styles.line,
        {
          color: t.onSurfaceVariant,
          fontSize: car ? sizes.fs.label : sizes.fs.caption,
        },
      ]}
    >
      {text}
    </Text>
  );
}

/** What an offer will and won't do. */
export function SafetyNote({ text }: { text: string }) {
  const t = usePageColors();
  const fs = sizes.fs.label;
  return (
    <View
      style={[
        styles.safety,
        { backgroundColor: t.warningSoft, borderStartColor: t.warning },
      ]}
    >
      <Text style={{ color: t.onSurface, fontSize: fs, lineHeight: fs * 1.45 }}>
        {text}
      </Text>
    </View>
  );
}

export const Actions = ({ children }: { children: React.ReactNode }) => (
  <View style={styles.actions}>{children}</View>
);

export const InlineNote = ({ text }: { text: string }) => (
  <Note boxed text={text} style={styles.note} />
);

/** Named values side by side. */
export function Facts({ items }: { items: [string, string][] }) {
  const t = usePageColors();
  return (
    <View style={styles.facts}>
      <AutoGrid min={sizes.button.height > 48 ? 220 : 140}>
        {items.map(([name, value]) => (
          <View key={name} style={[styles.fact, { backgroundColor: t.well }]}>
            <Text
              style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}
            >
              {name}
            </Text>
            <Text
              style={[
                styles.value,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {value}
            </Text>
          </View>
        ))}
      </AutoGrid>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    marginTop: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  title: { fontWeight: '600' },
  line: { marginTop: 4 },
  safety: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderStartWidth: 3,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  note: { marginTop: 12 },
  facts: { marginTop: 16 },
  fact: {
    flex: 1,
    gap: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  value: { fontWeight: '600' },
});
