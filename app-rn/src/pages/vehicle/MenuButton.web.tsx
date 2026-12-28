// Browser, phone layout: this page has no header, so it opens the menu itself.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { tr } from '@i18n/useT';
import { useWebChrome } from '@app/web/WebChrome';
import { useWebLayout } from '@hooks/useWebLayout';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { MenuIcon } from '@components/icons/lucide';

export default function MenuButton() {
  const t = useWebTokens();
  const { openMenu } = useWebChrome();
  if (useWebLayout() !== 'phone') return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('vehicle.menu')}
      onPress={openMenu}
      style={[styles.button, { backgroundColor: t.tileRaised }]}
    >
      <LineIcon icon={MenuIcon} size={20} color={t.onSurface} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
