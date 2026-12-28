// Shared: what the tabs have in common: headings, empty lists, and the names of what rules point at.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import { useWebTokens } from '@theme/webTokens';
import { useAutomations } from './automationsStore';
import type { Names } from './rules/recipe';
import Spinner from '@components/feedback/Spinner';

export function useNames(): Names {
  const { lists, groups } = useAutomations(
    useShallow(s => ({
      lists: s.lists,
      groups: s.groups,
    })),
  );
  return {
    apps: lists.app,
    positions: lists.savedSeatPosition,
    groups: groups ?? undefined,
  };
}

export function Head({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.head}>
      <Text
        accessibilityRole="header"
        style={[
          styles.title,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
        ]}
      >
        {title}
      </Text>
      <View style={styles.buttons}>{children}</View>
    </View>
  );
}

/** Not in yet; it is asked for again by itself. */
export function Waiting({ failed }: { failed?: boolean }) {
  const t = useWebTokens();
  return failed ? (
    <InfoNote warning text={tr('errors.load_failed')} />
  ) : (
    <Spinner color={t.primary} style={styles.waiting} />
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: { fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  waiting: { marginVertical: 48 },
});
