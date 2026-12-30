// Browser: the widget as a file: to read, copy, save, or open another.
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { copyText } from '@platform/clipboard';
import { pickFile } from '@platform/pickFile';
import { saveText } from '@platform/saveText';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { usePageColors, type PageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import Note from '@components/feedback/Note';
import { openFile } from './actions';
import { useBuilder } from './builderStore';
import type { WidgetDoc } from './engine/types';
import { carBytes, cleanDoc } from './engine/checks';
import { useMine } from './mine';
import { shownNumber } from './signals';
import { say } from './text';

const MOST_BYTES = 64 * 1024;

const fileName = (name?: string) =>
  `${
    (name ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'widget'
  }.json`;

async function chooseFile() {
  const file = await pickFile('.json,application/json');
  if (!file) return;
  if (file.size > MOST_BYTES) return showToast(say('file_too_big'), 'error');
  let doc: WidgetDoc | null = null;
  try {
    doc = JSON.parse(await file.text());
  } catch {
    // said below
  }
  if (!Array.isArray(doc?.layers)) showToast(say('file_bad'), 'error');
  else openFile(doc);
}

/** One line of the file: names, formulas, words and numbers in their own colours. */
function Line({ text, t }: { text: string; t: PageColors }) {
  const [, name = '', value = '', comma = ''] =
    /^(\s*(?:"[^"]*": )?)(.*?)(,?)$/.exec(text) ?? [];
  const tint = value.startsWith('"=')
    ? t.warning
    : value.startsWith('"')
    ? t.onSurface
    : /^-?\d/.test(value)
    ? t.primary
    : t.onSurfaceVariant;
  return (
    <>
      <Text style={{ color: t.tertiary }}>{name}</Text>
      <Text style={{ color: tint }}>{value}</Text>
      {`${comma}\n`}
    </>
  );
}

export default function FilePane() {
  const t = usePageColors();
  const maxBytes = useMine(s => s.limits.maxBytes);
  const doc = cleanDoc(useBuilder(s => s.doc));
  const json = JSON.stringify(doc, null, 2);
  const copy = async () => {
    const ok = await copyText(json);
    showToast(
      say(ok ? 'file_copied' : 'file_copy_failed'),
      ok ? 'success' : 'error',
    );
  };
  return (
    <View style={styles.pane}>
      <Note>{say('file_intro')}</Note>
      <View style={styles.row}>
        <WButton secondary label={say('file_copy')} onPress={copy} />
        <WButton
          secondary
          label={say('file_download')}
          onPress={() => saveText(fileName(doc.name), json)}
        />
        <WButton secondary label={say('file_open')} onPress={chooseFile} />
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
          {say('file_size', {
            kb: shownNumber((carBytes(doc) / 1024).toFixed(1)),
            max: Math.round(maxBytes / 1024),
          })}
        </Text>
      </View>
      <ScrollView
        horizontal
        style={[styles.file, { backgroundColor: t.well }]}
        contentContainerStyle={styles.code}
      >
        <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
          {json.split('\n').map((line, i) => (
            <Line key={i} text={line} t={t} />
          ))}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { gap: 12, marginTop: 14 },
  // A file reads left to right in every language.
  file: { borderRadius: 12, direction: 'ltr' },
  code: { paddingVertical: 12, paddingHorizontal: 14 },
  text: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
