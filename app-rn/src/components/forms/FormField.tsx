// Shared: a labelled field of a form: the label above (.form-group) or inside (.md-field), the help below.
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
import { usePageColors } from '@theme/colors';
import InsideLabel from './InsideLabel';
import { EyeIcon, EyeOffIcon } from '@components/icons/lucide';

/** Any control under a label. */
export function FormGroup({
  label,
  hint,
  error,
  inside = false,
  children,
}: {
  label?: string;
  hint?: string;
  error?: string | null;
  /** The control shows its label itself. */
  inside?: boolean;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <View style={styles.group}>
      {label !== undefined && !inside && (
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
            inside && styles.hintInside,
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
  /** The label inside the box (.md-field). */
  inside?: boolean;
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
  inside = false,
  placeholder,
  onBlur,
  ...input
}: Props) {
  const t = usePageColors();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const up = focused || !!value;
  return (
    <FormGroup label={label} hint={hint} error={error} inside={inside}>
      <View style={disabled && styles.off}>
        <TextInput
          {...input}
          value={value}
          placeholder={inside && !focused ? undefined : placeholder}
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
              fontSize: lines
                ? sizes.fs.label
                : inside
                ? sizes.fs.body
                : sizes.field.font,
              color: t.onSurface,
              backgroundColor: t.well,
              borderColor: error
                ? t.bad
                : focused
                ? t.primary
                : t.outlineVariant,
            },
            !!lines && styles.lines,
            inside && [
              styles.inside,
              { paddingTop: sizes.field.textTop },
              !lines && { height: sizes.field.height },
            ],
            mono && styles.mono,
            secret && { paddingEnd: sizes.button.height + 4 },
          ]}
        />
        {inside && !!label && (
          <InsideLabel text={label} up={up} active={focused} />
        )}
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
  hintInside: { marginHorizontal: 16 },
  inside: { paddingBottom: 6, paddingHorizontal: 15 },
  off: { opacity: 0.5 },
  input: { paddingHorizontal: 14, borderWidth: 1, borderRadius: 14 },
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
