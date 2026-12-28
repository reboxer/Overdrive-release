// Shared: the buttons over an opened row: back to the list, the one before and after it, and its own.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import HeaderButton, { HEADER_ICON } from '@components/buttons/HeaderButton';
import { useNarrow } from './layout';

export default function DetailHeader({
  back,
  onBack,
  onPrevious,
  onNext,
  style,
  children,
}: {
  back: string;
  onBack: () => void;
  /** Undefined when there is none that way. */
  onPrevious?: () => void;
  onNext?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Its own buttons, at the end. */
  children?: React.ReactNode;
}) {
  // Phones: with the words, the buttons would take two rows.
  const narrow = useNarrow();
  return (
    <View style={[styles.row, { paddingHorizontal: sizes.pagePadH }, style]}>
      <HeaderButton icon={HEADER_ICON.back} label={back} onPress={onBack} />
      <View style={styles.actions}>
        <HeaderButton
          icon={HEADER_ICON.previous}
          label={tr('common.nav_previous')}
          iconOnly={narrow}
          disabled={!onPrevious}
          onPress={() => onPrevious?.()}
        />
        <HeaderButton
          icon={HEADER_ICON.next}
          iconAfter
          label={tr('common.nav_next')}
          iconOnly={narrow}
          disabled={!onNext}
          onPress={() => onNext?.()}
        />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 16,
    paddingBottom: 12,
  },
  actions: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
