// Browser: the widget as a file: to read, copy, save, or open another.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { copyText } from '@platform/clipboard';
import { pickFile } from '@platform/pickFile';
import { saveText } from '@platform/saveText';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { useWebTokens, type WebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import Note from '@components/feedback/Note';
import { openFile } from './actions';
import { useBuilder } from './builderStore';
import { carBytes, cleanDoc, type WidgetDoc } from './engine';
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
function Line({ text, t }: { text: string; t: WebTokens }) {
  const [, name = '', value = '', comma = ''] =
    /^(\s*(?:"[^"]*": )?)(.*?)(,?)$/.exec(text) ?? [];
  const tint = value.startsWith('"=')
    ? t.warning
    : value.startsWith('"')
    ? t.onSurface
    : /^-?\d/.test(value)
    ? t.primary
    : undefined;
  return (
    <>
      <span style={{ color: t.tertiary }}>{name}</span>
      <span style={{ color: tint }}>{value}</span>
      {`${comma}\n`}
    </>
  );
}

export default function FilePane() {
  const t = useWebTokens();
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
      <pre
        dir="ltr"
        style={{
          margin: 0,
          padding: '12px 14px',
          overflow: 'auto',
          borderRadius: 12,
          background: t.cssWell,
          color: t.onSurfaceVariant,
          font: '12px/1.5 monospace',
        }}
      >
        {json.split('\n').map((line, i) => (
          <Line key={i} text={line} t={t} />
        ))}
      </pre>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { gap: 12, marginTop: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
