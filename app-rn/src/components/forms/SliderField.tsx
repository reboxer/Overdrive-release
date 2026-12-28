// Shared: a slider under its name and value, as wide as the card (a form's range input).
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { FormGroup } from './FormField';
import SliderTrack from './SliderTrack';
import { useWebTokens } from '@theme/webTokens';

export default function SliderField({
  label,
  text,
  hint,
  ...track
}: {
  label: string;
  /** The value as shown. */
  text: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onRelease?: (value: number) => void;
  disabled?: boolean;
}) {
  const t = useWebTokens();
  return (
    <FormGroup hint={hint}>
      <Text
        style={[
          styles.label,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {label}
        {': '}
        <Text style={[styles.value, { color: t.onSurface }]}>{text}</Text>
      </Text>
      <SliderTrack {...track} label={label} style={styles.track} />
    </FormGroup>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: '500' },
  value: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { alignSelf: 'stretch' },
});
