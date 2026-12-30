// Shared: small pieces of the Key Mapping page.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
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

export function RoundButton({
  danger,
  ...button
}: RoundButtonProps & { danger?: boolean }) {
  const t = usePageColors();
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
  const t = usePageColors();
  return (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: t.well,
          borderStartColor: off ? t.outlineVariant : t.primary,
        },
      ]}
    >
      {children}
    </View>
  );
}

export function TileText({ text }: { text: string }) {
  const t = usePageColors();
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
  hint: { marginTop: 10 },
});
