// Shared: which button, by name, by pressing it, or by its code; and how it is pressed.
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useOnFocus } from '@hooks/useOnFocus';
import { captureKeys } from '@platform/hardwareKeys';
import { sizes } from '@theme/sizes';
import TextInputField from '@components/forms/TextInputField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { SwitchRow } from '@components/rows/controlRows';
import { km, pressText } from './actionText';
import { BUTTONS, OWN_FUNCTION, pressTypesOf } from './keyButtons';
import { codeOf, withButton, withKeycode, withPress } from './keyForm';
import { editForm, useKeymap } from './keymapStore';
import { Hint, Labelled, WideSelectRow } from './parts';

function Capture() {
  const t = useWebTokens();
  const form = useKeymap(s => s.form);
  const [on, setOn] = useState(false);
  // The car's buttons are taken only while this is on screen.
  useOnFocus(() => () => setOn(false));
  useEffect(() => {
    if (!on) return;
    const stop = captureKeys(code => {
      setOn(false);
      editForm(f => ({ ...withKeycode(f, String(code)), captured: true }));
    });
    const sub = AppState.addEventListener('change', s => {
      if (s !== 'active') setOn(false);
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [on]);
  return (
    <>
      <Hint text={km('capture_hint')} />
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.box,
          on
            ? { borderColor: t.primary, backgroundColor: t.primarySoft }
            : [
                styles.idle,
                { borderColor: t.outline, backgroundColor: t.cssWell },
              ],
        ]}
      >
        <Text style={[styles.code, { color: t.primary }]}>
          {form.captured ? form.keycode : '—'}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
          {km(
            on ? 'capture_press' : form.captured ? 'captured' : 'capture_idle',
          )}
        </Text>
      </View>
      <WButton
        full
        secondary
        label={km(on ? 'capture_stop' : 'capture')}
        onPress={() => setOn(!on)}
      />
      <Labelled label={km('manual_keycode')}>
        <TextInputField
          stretch
          keyboardType="numeric"
          maxLength={6}
          value={form.keycode}
          onChangeText={v =>
            editForm(f => ({ ...withKeycode(f, v), captured: false }))
          }
        />
      </Labelled>
      <Hint text={km('manual_keycode_help')} />
    </>
  );
}

export default function KeyPicker() {
  const form = useKeymap(s => s.form);
  const code = codeOf(form);
  const types = pressTypesOf(code);
  return (
    <>
      <WideSelectRow
        name={km('known_button')}
        value={form.button}
        onChange={v => editForm(f => withButton(f, v))}
        options={[
          ...(form.button ? [] : [{ value: '', label: km('pick_button') }]),
          ...BUTTONS.map(b => ({
            value: String(b.code),
            label: `${km(b.text)}  (${b.code})`,
          })),
          { value: 'custom', label: km('btn_custom') },
        ]}
      />
      {form.button === 'custom' && <Capture />}
      {OWN_FUNCTION[code] && <Hint warn text={km(OWN_FUNCTION[code])} />}
      <WideSelectRow
        name={km('press_type')}
        value={form.press}
        disabled={types.length < 2}
        onChange={v => editForm(f => withPress(f, v))}
        options={types.map(value => ({ value, label: pressText(value) }))}
      />
      {form.press === 'double' && (
        <SwitchRow
          name={km('block_native_single')}
          desc={km('block_native_single_desc')}
          value={form.blockNative}
          onChange={blockNative => editForm(f => ({ ...f, blockNative }))}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: 6,
    marginVertical: 14,
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  idle: { borderStyle: 'dashed' },
  code: { fontFamily: 'monospace', fontSize: 40, fontWeight: '700' },
});
