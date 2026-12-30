// Shared: one of Muse's tokens: how long it lives, its last use, whether it may control the car, and taking it back.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MuseScope, MuseToken } from '@api/endpoints/muse';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import Note from '@components/feedback/Note';
import Pill from '@components/feedback/Pill';
import StatusBadge from '@components/feedback/StatusBadge';
import Toggle from '@components/forms/Toggle';
import { expired, say, tokenLabel, tokenLines } from '@features/muse/museText';

export default function TokenRow({
  token,
  asked,
  busy,
  onScope,
  onRevoke,
}: {
  token: MuseToken;
  /** On its way to the car. */
  asked?: MuseScope;
  busy: boolean;
  onScope: (scope: MuseScope) => void;
  onRevoke: () => void;
}) {
  const t = usePageColors();
  const label = tokenLabel(token);
  const text = { color: t.onSurface, fontSize: sizes.fs.body };
  return (
    <View style={[styles.row, { borderBottomColor: t.hairline }]}>
      <View style={styles.main}>
        <View style={styles.head}>
          <Text style={[styles.name, text]}>{label}</Text>
          <Pill
            text={say(`scope_${token.scope}_short`)}
            ink={t.onSurfaceVariant}
            back={t.wellStrong}
          />
          {expired(token) && (
            <StatusBadge state="errored" text={say('token_expired')} />
          )}
        </View>
        {tokenLines(token).map(line => (
          <Note key={line} text={line} />
        ))}
        {!expired(token) && (
          <View style={styles.scope}>
            <Text
              style={[
                styles.name,
                { color: t.onSurface, fontSize: sizes.fs.label },
              ]}
            >
              {say('scope_switch')}
            </Text>
            <Toggle
              label={say('scope_switch_named', { label })}
              value={(asked ?? token.scope) === 'control'}
              disabled={!!asked}
              onChange={on => onScope(on ? 'control' : 'read')}
            />
          </View>
        )}
      </View>
      <WButton
        danger
        secondary
        label={say('revoke')}
        disabled={busy}
        onPress={onRevoke}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  main: { flex: 1, minWidth: 0 },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  name: { flexShrink: 1, fontWeight: '600' },
  scope: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
});
