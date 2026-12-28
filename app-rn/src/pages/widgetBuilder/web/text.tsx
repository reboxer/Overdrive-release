// Browser: the builder's words. `rich` puts drawn parts (code, bold) into a sentence's {holes}.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import i18next from 'i18next';
import { tr } from '@i18n/useT';
import { useWebTokens } from '@theme/webTokens';

type Holes = Record<string, string | number>;

export const say = (key: string, holes: Holes = {}): string =>
  tr(`widgetBuilder.${key}`, holes);

/** For words that name something from a widget file, which may have no translation. */
export const sayOr = (key: string, fallback: string): string =>
  i18next.exists(`widgetBuilder.${key}`) ? say(key) : fallback;

const EDGE = '\u0001';

/** The sentence `text` around `parts`; a hole is written between two EDGE marks. */
function fill(text: string, parts: Record<string, React.ReactNode>) {
  return text
    .split(EDGE)
    .map((piece, i) => (
      <React.Fragment key={i}>{i % 2 ? parts[piece] : piece}</React.Fragment>
    ));
}
const holesFor = (parts: Record<string, React.ReactNode>) =>
  Object.fromEntries(Object.keys(parts).map(k => [k, EDGE + k + EDGE]));

export const rich = (
  key: string,
  parts: Record<string, React.ReactNode>,
): React.ReactNode => fill(say(key, holesFor(parts)), parts);

/** "label: value" with the language's spacing around the colon. */
export const labelled = (label: string, value: React.ReactNode) =>
  fill(tr('common.label_value', holesFor({ label, value })), { label, value });

export function Code({ children }: { children: string }) {
  const t = useWebTokens();
  return (
    <Text
      style={[styles.code, { backgroundColor: t.cssWell, color: t.onSurface }]}
    >
      {/* Isolated left to right: names and formulas keep their order in an RTL sentence. */}
      {`\u2066${children}\u2069`}
    </Text>
  );
}

export function Strong({ children }: { children: React.ReactNode }) {
  const t = useWebTokens();
  return <Text style={[styles.strong, { color: t.primary }]}>{children}</Text>;
}

/** A link inside a note. */
export function NoteLink({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const t = useWebTokens();
  return (
    <Text
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.link, { color: t.primary }]}
    >
      {label}
    </Text>
  );
}

/** The page language's decimal mark: ',' in French. */
export const decimalMark = (): string =>
  new Intl.NumberFormat(i18next.language, { numberingSystem: 'latn' })
    .formatToParts(1.5)
    .find(p => p.type === 'decimal')?.value ?? '.';

const styles = StyleSheet.create({
  code: {
    paddingVertical: 1,
    paddingHorizontal: 5,
    borderRadius: 4,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  strong: { fontWeight: '600' },
  link: { fontWeight: '600', textDecorationLine: 'underline' },
});
