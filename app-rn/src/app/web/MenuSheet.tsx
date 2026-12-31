// Phone layout: the whole menu as a bottom sheet (the sidebar restyled at 768px and under).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import LineIcon from '@components/icons/LineIcon';
import NavList from './NavList';
import { Brand } from './Sidebar';
import SidebarStatus from './SidebarStatus';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { XIcon } from '@components/icons/lucide';

interface Props {
  current: string;
  onOpen: (routeId: string) => void;
  onClose: () => void;
}

export default function MenuSheet({ current, onOpen, onClose }: Props) {
  const t = usePageColors();
  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <Pressable
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={onClose}
        accessibilityLabel={tr('nav.close_menu')}
      />
      <View style={[styles.sheet, { backgroundColor: t.sidebar }]}>
        <View style={[styles.handle, { backgroundColor: t.outline }]} />
        <View style={styles.head}>
          <View style={styles.grow}>
            <Brand compact={false} onOpen={onOpen} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('nav.close_menu')}
            onPress={onClose}
            style={styles.close}
          >
            <LineIcon icon={XIcon} size={22} color={t.onSurface} />
          </Pressable>
        </View>
        <ScrollView>
          <SidebarStatus carFirst />
          <NavList
            current={current}
            look="tiles"
            onOpen={onOpen}
            onCheck={onClose}
          />
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { justifyContent: 'flex-end' },
  scrim: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: {
    height: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    boxShadow: '0 -12px 40px rgba(0, 0, 0, 0.35)',
  },
  handle: {
    alignSelf: 'center',
    width: 32,
    height: 4,
    marginTop: 10,
    marginBottom: 2,
    borderRadius: 2,
    opacity: 0.5,
  },
  head: { flexDirection: 'row', alignItems: 'center', paddingEnd: 12 },
  grow: { flex: 1 },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
