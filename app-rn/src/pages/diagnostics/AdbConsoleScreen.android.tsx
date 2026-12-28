// Car: runs shell commands on the head unit (AdbConsoleFragment). Leaving it clears it, as in classic.
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { tr } from '@i18n/useT';
import { diagnosticsNative } from '@platform/diagnosticsNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { PRESETS } from './consolePresets';
import { Overline } from './cameraMapping/parts';
import { RADIUS } from './layout';

function Console() {
  const t = useTheme();
  const [command, setCommand] = useState('');
  const [output, setOutput] = useState(() =>
    tr('diagnostics.adb_output_ready'),
  );
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollView>(null);
  useEffect(() => diagnosticsNative.closeConsole, []);

  const add = (text: string) => setOutput(o => `${o}\n${text}`);
  const run = async (typed: string) => {
    const line = typed.trim();
    if (!line || busy) return;
    add(`\n$ ${line}`);
    setBusy(true);
    try {
      add(await diagnosticsNative.runCommand(line));
      setCommand('');
    } catch (e) {
      add(tr('diagnostics.adb_output_error', { error: (e as Error).message }));
    }
    setBusy(false);
  };

  return (
    <View style={[styles.page, { backgroundColor: t.background }]}>
      <Text style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}>
        {tr('diagnostics.adb_console_hero_subtitle')}
      </Text>
      <View style={[styles.input, { backgroundColor: t.surfaceContainer }]}>
        <View style={styles.row}>
          <Text style={[m3.titleMedium, styles.mono, { color: t.primary }]}>
            {tr('diagnostics.adb_prompt')}
          </Text>
          <TextInput
            value={command}
            onChangeText={setCommand}
            // Its own text: right after fast typing, `command` is still behind.
            onSubmitEditing={e => run(e.nativeEvent.text)}
            submitBehavior="submit"
            returnKeyType="send"
            placeholder={tr('diagnostics.adb_command_hint')}
            placeholderTextColor={t.onSurfaceVariant}
            cursorColor={t.primary}
            autoCapitalize="none"
            autoCorrect={false}
            underlineColorAndroid="transparent"
            style={[styles.command, styles.mono, { color: t.onSurface }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => run(command)}
            hitSlop={6}
            android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
            style={[
              styles.run,
              { backgroundColor: busy ? t.surfaceContainerHighest : t.primary },
            ]}
          >
            <Icon
              name="play_circle"
              size={18}
              color={busy ? t.onSurfaceVariant : t.onPrimary}
            />
            <Text
              style={[
                m3.labelLarge,
                { color: busy ? t.onSurfaceVariant : t.onPrimary },
              ]}
            >
              {tr('diagnostics.action_run')}
            </Text>
          </Pressable>
        </View>
        <View style={styles.presetsHead}>
          <Overline text="diagnostics.adb_preset_commands_header" />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {PRESETS.map(([label, preset]) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => setCommand(preset)}
              android_ripple={{ color: t.outlineVariant }}
              style={[
                styles.preset,
                { backgroundColor: t.surfaceContainerHigh },
              ]}
            >
              <Text style={[m3.labelLarge, { color: t.onSurface }]}>
                {tr(label)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <View style={styles.outputHead}>
        <Overline text="diagnostics.adb_output_header" />
        <Pressable
          accessibilityRole="button"
          onPress={() => setOutput(tr('diagnostics.adb_output_ready'))}
          android_ripple={{ color: t.outlineVariant }}
          style={[styles.clear, { borderColor: t.outline }]}
        >
          <Text style={[m3.labelLarge, { color: t.primary }]}>
            {tr('diagnostics.action_clear_output')}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        ref={scroll}
        // Slightly later: at once, it still scrolls to the end of the old text.
        onContentSizeChange={() =>
          setTimeout(
            () => scroll.current?.scrollToEnd({ animated: false }),
            100,
          )
        }
        style={[styles.output, { backgroundColor: t.surfaceContainerLowest }]}
        contentContainerStyle={styles.outputText}
      >
        <Text
          selectable
          style={[styles.mono, styles.lines, { color: t.onSurface }]}
        >
          {output}
        </Text>
      </ScrollView>
    </View>
  );
}

export default function AdbConsoleScreen(_props: { header?: React.ReactNode }) {
  return useIsFocused() ? <Console /> : null;
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingTop: 20,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  mono: { fontFamily: 'monospace' },
  presetsHead: { marginTop: 12, marginBottom: 8 },
  input: { marginTop: 20, padding: 20, borderRadius: RADIUS },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  command: { flex: 1, height: 44, fontSize: 14, padding: 0 },
  run: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingStart: 16,
    paddingEnd: 24,
    borderRadius: 18,
    overflow: 'hidden',
  },
  preset: {
    height: 32,
    justifyContent: 'center',
    marginHorizontal: 4,
    marginVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    overflow: 'hidden',
  },
  outputHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 8,
  },
  clear: {
    height: 40,
    justifyContent: 'center',
    marginVertical: 4,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  output: { flex: 1, borderRadius: RADIUS },
  outputText: { padding: 20 },
  lines: { fontSize: 13 },
});
