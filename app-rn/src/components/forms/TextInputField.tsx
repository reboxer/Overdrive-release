// Shared: a text field (.text-input); commits on blur or submit, like the change event.
import React, { useState } from 'react';
import { Platform, StyleSheet, TextInput } from 'react-native';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';

interface Props {
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onCommit?: (value: string) => void;
  /** Every keystroke, like the input event. */
  onChangeText?: (value: string) => void;
  keyboardType?: 'url' | 'default' | 'numeric';
  maxLength?: number;
  /** Narrow field (the page's 96px number inputs). */
  width?: number;
  /** A password field (type="password"). */
  secure?: boolean;
  /** Fills the row (width:100%). */
  stretch?: boolean;
  /** Read aloud. */
  label?: string;
  /** Outlined in red. */
  invalid?: boolean;
  /** Several lines, this tall. */
  lines?: number;
  /** Ready to type in as soon as it shows. */
  autoFocus?: boolean;
}

export default function TextInputField({
  value,
  placeholder,
  disabled,
  onCommit,
  onChangeText,
  keyboardType = 'default',
  maxLength,
  width,
  secure = false,
  stretch = false,
  label,
  invalid = false,
  lines,
  autoFocus,
}: Props) {
  const t = useWebTokens();
  const compact = useCompact();
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  const commit = () => {
    if (text !== value && onCommit) onCommit(text);
  };
  return (
    <TextInput
      // What is typed stays until the field is left.
      value={focused ? text : value}
      autoFocus={autoFocus}
      onChangeText={v => {
        setText(v);
        if (onChangeText) onChangeText(v);
      }}
      maxLength={maxLength}
      secureTextEntry={secure}
      placeholder={placeholder}
      placeholderTextColor={t.outline}
      // Android focuses a field that becomes editable, and scrolls to it.
      editable={!disabled || Platform.OS !== 'web'}
      pointerEvents={disabled ? 'none' : 'auto'}
      keyboardType={keyboardType}
      autoCapitalize="none"
      autoCorrect={false}
      onFocus={() => {
        setText(value);
        setFocused(true);
      }}
      onBlur={() => {
        setFocused(false);
        commit();
      }}
      onSubmitEditing={commit}
      accessibilityLabel={label}
      multiline={!!lines}
      style={[
        styles.input,
        {
          minHeight: lines
            ? lines * sizes.fs.body * 1.5 + 24
            : sizes.button.height,
          fontSize: sizes.fs.body,
          color: t.onSurface,
          backgroundColor: t.cssWell,
          borderColor: invalid
            ? t.danger
            : focused
            ? t.primary
            : t.outlineVariant,
        },
        width ? { width } : compact || stretch ? styles.full : styles.fixed,
        !!lines && styles.lines,
        disabled && styles.disabled,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: { paddingHorizontal: 14, borderWidth: 1, borderRadius: 8 },
  fixed: { width: 280 },
  full: { alignSelf: 'stretch' },
  lines: { paddingVertical: 12, textAlignVertical: 'top' },
  disabled: { opacity: 0.5 },
});
