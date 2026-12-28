// Shared: small pieces of the Key Mapping page.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { SelectRow } from '@components/rows/controlRows';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import Round, { type RoundButtonProps } from '@components/buttons/RoundButton';
import Note from '@components/feedback/Note';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  KeyboardIcon,
  PenLineIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from '@components/icons/lucide';

export const ICON = {
  keyboard: KeyboardIcon,
  plus: PlusIcon,
  edit: PenLineIcon,
  trash: TrashIcon,
  up: ArrowUpIcon,
  down: ArrowDownIcon,
  close: XIcon,
  climate:
    '<path d="M3 12h3l2-7 4 14 2-7h7"/><path d="M4 4h16v16H4z" opacity="0.25"/>',
};

/** A row with a drop-down; all of them are as wide, so the column lines up. */
export function WideSelectRow<V extends string | number>(
  row: React.ComponentProps<typeof SelectRow<V>>,
) {
  const compact = useCompact();
  return <SelectRow {...row} width={compact ? undefined : 240} />;
}

export function RoundButton({
  danger,
  ...button
}: RoundButtonProps & { danger?: boolean }) {
  const t = useWebTokens();
  return (
    <Round
      {...button}
      size={sizes.button.height > 48 ? 56 : 44}
      color={danger ? t.bad : undefined}
      back={danger ? t.badSoft : undefined}
    />
  );
}

/** A tile with a coloured edge (.km-binding, .km-step). */
export function Tile({
  off = false,
  children,
}: {
  off?: boolean;
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: t.cssWell,
          borderStartColor: off ? t.outlineVariant : t.primary,
        },
      ]}
    >
      {children}
    </View>
  );
}

export function TileText({ text }: { text: string }) {
  const t = useWebTokens();
  return (
    <Text
      style={[
        styles.tileText,
        { color: t.onSurface, fontSize: sizes.fs.label },
      ]}
    >
      {text}
    </Text>
  );
}

/** A field with its label above, over the full width. */
export function Labelled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.field}>
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

export const Hint = ({ text, warn }: { text: string; warn?: boolean }) => (
  <Note
    small
    text={text}
    tone={warn ? 'warning' : 'plain'}
    style={styles.hint}
  />
);

const styles = StyleSheet.create({
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderStartWidth: 3,
    borderRadius: 12,
  },
  tileText: { flex: 1, minWidth: 0 },
  field: { gap: 6, marginTop: 16 },
  hint: { marginTop: 10 },
});
