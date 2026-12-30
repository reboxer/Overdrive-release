// Shared: the keys that end a hidden visit from the car, and their editor.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import SelectField from '@components/forms/SelectField';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import { buttonsOf } from '@features/keys/keyButtons';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import {
  loadMapped,
  MOST_KEYS,
  saveExitKeys,
  USUAL_KEYS,
  useHide,
} from './hideStore';
import { keyName, say } from './texts';

/** The same key pressed again and again is one chip. */
export function KeyChips({ keys }: { keys: number[] }) {
  const t = usePageColors();
  const runs: { code: number; times: number }[] = [];
  for (const code of keys) {
    const last = runs[runs.length - 1];
    if (last?.code === code) last.times++;
    else runs.push({ code, times: 1 });
  }
  if (!runs.length) return null;
  return (
    <View accessibilityLiveRegion="polite" style={styles.row}>
      {runs.map(({ code, times }, i) => (
        <Text
          key={i}
          style={[
            styles.key,
            {
              backgroundColor: t.wellStrong,
              color: t.onSurface,
              fontSize: sizes.fs.caption,
            },
          ]}
        >
          {keyName(code)}
          {times > 1 && (
            <Text style={{ color: t.onSurfaceVariant }}>{` ×${times}`}</Text>
          )}
        </Text>
      ))}
    </View>
  );
}

function Editor({ onDone }: { onDone: () => void }) {
  const saved = useHide(s => s.exitKeys);
  const mapped = useHide(s => s.mapped);
  const [keys, setKeys] = useState(saved);
  const [busy, setBusy] = useState(false);
  const known = buttonsOf(false).map(b => b.code);
  const [next, setNext] = useState(known[0]);
  const codes = [...new Set([...known, ...(mapped ?? [])])];
  const save = async () => {
    setBusy(true);
    const ok = await saveExitKeys(keys);
    setBusy(false);
    if (ok) onDone();
  };
  return (
    <View style={styles.editor}>
      <SettingDesc text={say('hide_combo_editor_desc')} />
      <KeyChips keys={keys} />
      <View style={styles.row}>
        <SelectField
          label={say('hide_combo_pick')}
          options={codes.map(code => ({ value: code, label: keyName(code) }))}
          value={next}
          onChange={setNext}
        />
        <WButton
          secondary
          label={say('hide_combo_add')}
          disabled={keys.length >= MOST_KEYS}
          onPress={() => setKeys([...keys, next])}
        />
        <WButton
          secondary
          label={say('hide_combo_undo')}
          disabled={!keys.length}
          onPress={() => setKeys(keys.slice(0, -1))}
        />
        <WButton
          secondary
          label={say('hide_combo_default')}
          onPress={() => setKeys(USUAL_KEYS)}
        />
      </View>
      <View style={styles.row}>
        <WButton
          label={say('hide_combo_save')}
          disabled={busy}
          onPress={save}
        />
        <WButton bare label={tr('common.cancel')} onPress={onDone} />
      </View>
    </View>
  );
}

/** Without an owner PIN the keys alone end a visit. */
export function PinNote() {
  const pin = useHide(s => s.ownerPin);
  return pin === false ? <SettingDesc text={say('hide_combo_no_pin')} /> : null;
}

export default function ExitKeys() {
  const keys = useHide(s => s.exitKeys);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <SettingRow
        name={say('hide_combo')}
        desc={say('hide_combo_desc')}
        last
        control={
          !editing && (
            <WButton
              secondary
              label={say('hide_combo_change')}
              onPress={() => {
                setEditing(true);
                loadMapped();
              }}
            />
          )
        }
      />
      <KeyChips keys={keys} />
      <PinNote />
      {editing && <Editor onDone={() => setEditing(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginVertical: 6,
  },
  key: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '600',
  },
  editor: { gap: 6, paddingVertical: 8 },
});
