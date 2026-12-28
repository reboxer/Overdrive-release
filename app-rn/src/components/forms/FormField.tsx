// Shared: a labelled field of a form (.form-group, .md-field): the label above, the help below.
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { EyeIcon, EyeOffIcon } from '@components/icons/lucide';

/** Any control under a label. */
export function FormGroup({
  label,
  hint,
  error,
  children,
}: {
  label?: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.group}>
      {label !== undefined && (
        <Text
          style={[
            styles.label,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
          ]}
        >
          {label}
        </Text>
      )}
      {children}
      {(!!error || !!hint) && (
        <Text
          accessibilityLiveRegion={error ? 'polite' : 'none'}
          style={[
            styles.hint,
            {
              color: error ? t.bad : t.onSurfaceVariant,
              fontSize: sizes.fs.caption,
            },
          ]}
        >
          {error || hint}
        </Text>
      )}
    </View>
  );
}

interface Props
  extends Pick<
    TextInputProps,
    | 'placeholder'
    | 'keyboardType'
    | 'maxLength'
    | 'autoFocus'
    | 'onBlur'
    | 'onSubmitEditing'
    | 'autoComplete'
  > {
  label?: string;
  /** Read aloud when there is no visible label. */
  name?: string;
  value: string;
  onChangeText: (text: string) => void;
  hint?: string;
  error?: string | null;
  disabled?: boolean;
  /** Hidden text, with a button that shows it. */
  secret?: boolean;
  /** Several lines, this tall. */
  lines?: number;
  /** Fixed-width text (configs, URLs). */
  mono?: boolean;
}

export default function FormField({
  label,
  name,
  value,
  hint,
  error,
  disabled = false,
  secret = false,
  lines,
  mono = false,
  onBlur,
  ...input
}: Props) {
  const t = useWebTokens();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <FormGroup label={label} hint={hint} error={error}>
      <View style={disabled && styles.off}>
        <TextInput
          {...input}
          value={value}
          accessibilityLabel={name ?? label}
          // Android focuses a field that becomes editable, and scrolls to it.
          editable={!disabled || Platform.OS !== 'web'}
          pointerEvents={disabled ? 'none' : 'auto'}
          secureTextEntry={secret && !shown}
          multiline={!!lines}
          placeholderTextColor={t.outline}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              minHeight: lines
                ? lines * sizes.fs.label * 1.5 + 24
                : sizes.button.height,
              fontSize: lines ? sizes.fs.label : sizes.fs.body,
              color: t.onSurface,
              backgroundColor: t.cssWell,
              borderColor: error
                ? t.danger
                : focused
                ? t.primary
                : t.outlineVariant,
            },
            !!lines && styles.lines,
            mono && styles.mono,
            secret && { paddingEnd: sizes.button.height },
          ]}
        />
        {secret && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('surveillance.byd_password_toggle_title')}
            accessibilityState={{ selected: shown }}
            onPress={() => setShown(!shown)}
            style={[styles.eye, { width: sizes.button.height }]}
          >
            <LineIcon
              icon={shown ? EyeOffIcon : EyeIcon}
              size={20}
              color={t.onSurfaceVariant}
            />
          </Pressable>
        )}
      </View>
    </FormGroup>
  );
}

const styles = StyleSheet.create({
  group: { alignSelf: 'stretch', marginTop: 16 },
  label: { marginBottom: 6, fontWeight: '500' },
  hint: { marginTop: 6, lineHeight: 18 },
  off: { opacity: 0.5 },
  input: { paddingHorizontal: 14, borderWidth: 1, borderRadius: 8 },
  lines: { paddingVertical: 12, textAlignVertical: 'top' },
  mono: { fontFamily: 'monospace' },
  eye: {
    position: 'absolute',
    end: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
