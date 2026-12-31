// Shared: a version's release notes, with the headings, lists, bold words and links of their Markdown.
import React, { type ReactNode } from 'react';
import { StyleSheet, type TextStyle } from 'react-native';
import { Renderer, useMarkdown } from 'react-native-marked';

/** With the gap after a bullet that classic has. */
class NotesRenderer extends Renderer {
  listItem(children: ReactNode[]) {
    return super.listItem(children, styles.item);
  }
}
const renderer = new NotesRenderer({ selectable: false });

/** To half a pixel. */
const times = (size: number, by: number) => Math.round(size * by * 2) / 2;

export interface NotesLook {
  body: TextStyle & { fontSize: number; lineHeight: number; color: string };
  link: string;
  code: string;
  border: string;
}

export default function ReleaseNotes({
  text,
  look: { body, link, code, border },
}: {
  text: string;
  look: NotesLook;
}) {
  const heading = (by: number, lineHeight: number) => ({
    ...body,
    fontSize: times(body.fontSize, by),
    lineHeight: body.lineHeight + lineHeight,
    fontWeight: 'bold' as const,
    marginVertical: 4,
    paddingBottom: 0,
    borderBottomWidth: 0,
  });
  const big = heading(1.2, 4);
  return useMarkdown(text, {
    renderer,
    theme: { colors: { text: body.color, link, code, border } },
    styles: {
      text: body,
      li: body,
      strong: { ...body, fontWeight: 'bold' },
      link: { ...body, fontStyle: 'normal', color: link },
      paragraph: { paddingVertical: 4 },
      h1: big,
      h2: big,
      h3: heading(1.1, 2),
    },
  }).map((part, i) => <React.Fragment key={i}>{part}</React.Fragment>);
}

const styles = StyleSheet.create({
  item: { flexShrink: 1, paddingStart: 6 },
});
