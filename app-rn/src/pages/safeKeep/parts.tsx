// Shared: the small pieces SafeKeep's cards and dialogs are made of.
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import { SelectRow } from '@components/rows/controlRows';
import Round, { type RoundButtonProps } from '@components/buttons/RoundButton';
import Note from '@components/feedback/Note';
import ProgressBar from '@components/feedback/ProgressBar';
import { sk } from './safeKeepText';

/** A heading inside a card. */
export function Sub({ text }: { text: string }) {
  const t = useWebTokens();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.sub, { color: t.onSurface, fontSize: sizes.fs.body }]}
    >
      {text}
    </Text>
  );
}

/** Something is under way. */
export function Waiting({ text }: { text: string }) {
  const t = useWebTokens();
  return (
    <View accessibilityLiveRegion="polite" style={styles.waiting}>
      <ActivityIndicator color={t.primary} />
      <View style={styles.flex}>
        <Note text={text} />
      </View>
    </View>
  );
}

export const Bar = ({ part }: { part: number }) => (
  <ProgressBar percent={part * 100} style={styles.bar} />
);

/** A key, code or fingerprint, for copying by eye. */
export function Code({ text, big }: { text: string; big?: boolean }) {
  const t = useWebTokens();
  return (
    <Text
      selectable
      style={[
        styles.code,
        big && styles.big,
        { color: t.onSurface, backgroundColor: t.cssWell },
      ]}
    >
      {text}
    </Text>
  );
}

export function RoundButton({
  danger,
  ...button
}: RoundButtonProps & { danger?: boolean }) {
  const t = useWebTokens();
  return (
    <Round {...button} color={danger ? t.bad : undefined} back={t.cssWell} />
  );
}

/** How the car reaches a storage. */
export function ConnectionRow({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <SelectRow
      last
      name={sk('proxy')}
      options={[
        { value: 'auto', label: sk('proxy_auto') },
        { value: 'proxy', label: sk('proxy_always') },
        { value: 'direct', label: sk('proxy_direct') },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sub: { marginTop: 16, marginBottom: 6, fontWeight: '600' },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
  },
  bar: { marginVertical: 8 },
  code: {
    alignSelf: 'stretch',
    marginVertical: 8,
    padding: 12,
    borderRadius: 8,
    overflow: 'hidden',
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
  },
  big: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: 3,
    textAlign: 'center',
  },
});
