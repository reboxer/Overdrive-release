// Shared: an answer's simple formatting: headings, lists, quotes, bold, code and web links. Nothing else is drawn
// as anything but text.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { openUrl } from '@platform/openUrl';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';

interface Block {
  kind: 'heading' | 'quote' | 'paragraph' | 'ol' | 'ul';
  /** One, or a list's items. */
  items: string[];
}

function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null as Block | null;
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    const quote = /^>\s*(.*)$/.exec(line);
    const ordered = /^\d+[.)]\s+(.+)$/.exec(line);
    const item = ordered ?? /^[-*]\s+(.+)$/.exec(line);
    if (!line) {
      open = null;
    } else if (heading || quote) {
      blocks.push({
        kind: heading ? 'heading' : 'quote',
        items: [(heading ?? quote)![1]],
      });
      open = null;
    } else if (item) {
      const kind = ordered ? 'ol' : 'ul';
      if (open?.kind === kind) open.items.push(item[1]);
      else blocks.push((open = { kind, items: [item[1]] }));
    } else if (open?.kind === 'paragraph') {
      open.items[0] += ` ${line}`;
    } else {
      blocks.push((open = { kind: 'paragraph', items: [line] }));
    }
  }
  return blocks;
}

const MARKS = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

function Inline({ text }: { text: string }) {
  const t = usePageColors();
  return (
    <>
      {text.split(MARKS).map((part, i) => {
        // Every second part is a mark.
        if (i % 2 === 0) return part;
        if (part.startsWith('**'))
          return (
            <Text key={i} style={styles.bold}>
              {part.slice(2, -2)}
            </Text>
          );
        if (part.startsWith('`'))
          return (
            <Text
              key={i}
              style={[styles.code, { backgroundColor: t.wellStrong }]}
            >
              {part.slice(1, -1)}
            </Text>
          );
        const cut = part.indexOf('](');
        return (
          <Text
            key={i}
            accessibilityRole="link"
            onPress={() => openUrl(part.slice(cut + 2, -1))}
            style={[styles.link, { color: t.primary }]}
          >
            {part.slice(1, cut)}
          </Text>
        );
      })}
    </>
  );
}

export default function RichText({ text }: { text: string }) {
  const t = usePageColors();
  const fs = sizes.fs.body;
  const base = { color: t.onSurface, fontSize: fs, lineHeight: fs * 1.5 };
  return (
    <View style={styles.blocks}>
      {blocksOf(text).map((b, i) => {
        if (b.kind === 'ol' || b.kind === 'ul')
          return (
            <View key={i} style={styles.list}>
              {b.items.map((item, n) => (
                <View key={n} style={styles.item}>
                  <Text style={[base, styles.bullet]}>
                    {b.kind === 'ol' ? `${n + 1}.` : '•'}
                  </Text>
                  <Text selectable style={[base, styles.flex]}>
                    <Inline text={item} />
                  </Text>
                </View>
              ))}
            </View>
          );
        const words = (
          <Text
            selectable
            style={[
              base,
              b.kind === 'heading' && styles.bold,
              b.kind === 'quote' && { color: t.onSurfaceVariant },
            ]}
          >
            <Inline text={b.items[0]} />
          </Text>
        );
        return b.kind === 'quote' ? (
          <View key={i} style={[styles.quote, { borderStartColor: t.primary }]}>
            {words}
          </View>
        ) : (
          <View key={i}>{words}</View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: 10 },
  list: { gap: 8 },
  item: { flexDirection: 'row' },
  bullet: { width: 22 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  code: {
    fontFamily: 'monospace',
    fontSize: sizes.fs.body * 0.9,
  },
  link: { textDecorationLine: 'underline' },
  quote: { borderStartWidth: 3, paddingStart: 12 },
});
