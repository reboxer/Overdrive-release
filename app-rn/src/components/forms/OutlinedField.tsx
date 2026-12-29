// Shared: the car screens' text field, drawn as TextInputLayout.OutlinedBox: the hint inside while empty, on the
// outline once it is focused or filled, and a hint or an error below. Not Paper's TextInput: that one hides a disabled
// field's outline and, in a dialog, sometimes its label.
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ColorValue,
  type TextInputProps,
} from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';

type Props = Pick<
  TextInputProps,
  'value' | 'onChangeText' | 'secureTextEntry' | 'keyboardType' | 'maxLength'
> & {
  label: string;
  error?: string | null;
  helper?: string;
  disabled?: boolean;
  /** Fixed-width text (tokens, configs). */
  mono?: boolean;
  /** Several lines in small text, scrolling inside this height. */
  multilineHeight?: number;
  /** A button at the end, inside the outline. */
  right?: React.ReactNode;
  /** A field that is chosen, not typed: what opens the choices. */
  onPress?: () => void;
  /** Those choices are open. */
  open?: boolean;
  /** The colour under it, where that isn't a dialog's field colour. */
  surface?: ColorValue;
};

export default function OutlinedField({
  label,
  error,
  helper,
  disabled,
  mono,
  multilineHeight,
  right,
  onPress,
  open = false,
  surface,
  ...input
}: Props) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const active = (focused || open) && !disabled;
  const thick = active || !!error;
  const floating = active || !!input.value;
  const outline = error ? t.error : active ? t.primary : t.outline;
  const back = { backgroundColor: surface ?? t.surfaceContainerHigh };
  const below = error || helper;
  return (
    <View style={styles.field}>
      <View style={[styles.box, back, { height: multilineHeight ?? 56 }]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          accessibilityState={{ disabled: !!disabled }}
          editable={!disabled && !onPress}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={floating ? undefined : label}
          placeholderTextColor={disabled ? t.outline : t.onSurfaceVariant}
          cursorColor={t.primary}
          multiline={!!multilineHeight}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          underlineColorAndroid="transparent"
          style={[
            styles.input,
            multilineHeight ? styles.lines : styles.line,
            mono && styles.mono,
            { color: disabled ? t.outline : t.onSurface },
          ]}
        />
        {right}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.outline,
            { borderColor: outline, borderWidth: thick ? 2 : 1 },
          ]}
        />
        {floating && (
          <Text
            numberOfLines={1}
            style={[
              m3.bodySmall,
              styles.label,
              back,
              {
                color: error
                  ? t.error
                  : active
                  ? t.primary
                  : t.onSurfaceVariant,
              },
            ]}
          >
            {label}
          </Text>
        )}
        {onPress && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[label, input.value].filter(Boolean).join(', ')}
            disabled={disabled}
            onPress={onPress}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>
      {!!below && (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            m3.bodySmall,
            styles.below,
            { color: error ? t.error : t.onSurfaceVariant },
          ]}
        >
          {below}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // TextInputLayout keeps room for the label's upper half.
  field: { paddingTop: 6 },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: 4 },
  outline: { borderRadius: 4 },
  input: { flex: 1, alignSelf: 'stretch', paddingHorizontal: 16 },
  line: { fontSize: 16, paddingVertical: 0 },
  lines: { fontSize: 12, paddingVertical: 16, textAlignVertical: 'top' },
  mono: { fontFamily: 'monospace' },
  label: {
    position: 'absolute',
    top: -8,
    start: 12,
    maxWidth: '90%',
    paddingHorizontal: 4,
  },
  below: { marginTop: 4, marginHorizontal: 16 },
});
