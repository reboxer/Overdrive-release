// Shared: a bar over the bottom of a page with its main button (.footer-bar); the page scrolls under it.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { CheckIcon } from '@components/icons/lucide';

/** What a page leaves free under its last card. */
export const FOOTER_ROOM = 104;

export default function FooterBar({
  children,
  ...button
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  /** Beside the button. */
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: t.tabsBg, borderTopColor: t.hairline },
      ]}
    >
      <WButton icon={CheckIcon} {...button} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderTopWidth: 1,
  },
});
