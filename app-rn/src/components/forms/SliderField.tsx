// Shared: a slider under its name and value, as wide as the card (a form's range input).
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { FormGroup } from './FormField';
import SliderTrack from './SliderTrack';
import { usePageColors } from '@theme/colors';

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
  const t = usePageColors();
  return (
    <FormGroup hint={hint}>
      <Text style={[styles.label, { color: t.onSurfaceVariant }]}>
        {label}
        {': '}
        <Text style={[styles.value, { color: t.onSurface }]}>{text}</Text>
      </Text>
      <SliderTrack {...track} label={label} style={styles.track} />
    </FormGroup>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '500' },
  value: { fontFamily: 'monospace', fontWeight: '400' },
  track: { alignSelf: 'stretch' },
});
