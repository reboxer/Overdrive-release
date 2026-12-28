// Browser: one box to jump to any page, tab or setting (search.js, search.css), on the cmdk package:
// it moves through the results with the arrow keys and tells screen readers.
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Command } from 'cmdk';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import LineIcon from '@components/icons/LineIcon';
import { WEB_ICONS } from './icons';
import { searcher, type Found } from './searchPages';

const FIELD: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: '2px 0',
  border: 0,
  outline: 'none',
  background: 'transparent',
  font: 'inherit',
  fontFamily: 'system-ui, sans-serif',
  fontSize: 16,
};

function Result({ found, active }: { found: Found; active: boolean }) {
  const t = useTheme().web;
  return (
    <View style={[styles.item, active && { backgroundColor: t.well2 }]}>
      <View
        style={[styles.icon, { backgroundColor: active ? t.primary : t.well2 }]}
      >
        {found.svg && (
          <LineIcon
            icon={found.svg}
            size={16}
            color={active ? t.onPrimary : t.sub}
          />
        )}
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.label, { color: t.text }]}>
          {found.label}
        </Text>
        {!!found.crumb && (
          <Text numberOfLines={1} style={[styles.crumb, { color: t.muted }]}>
            {found.crumb}
          </Text>
        )}
      </View>
    </View>
  );
}

export default function SearchPalette({
  onOpen,
  onClose,
}: {
  onOpen: (found: Found) => void;
  onClose: () => void;
}) {
  const t = useTheme().web;
  const search = useMemo(searcher, []);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('');
  const results = useMemo(() => search(query), [search, query]);
  return (
    <Modal transparent visible onRequestClose={onClose}>
      <View style={styles.screen}>
        <Pressable
          accessibilityLabel={tr('common.close')}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        />
        <View
          style={[
            styles.panel,
            { backgroundColor: t.hero, borderColor: t.hairline },
          ]}
        >
          <Command
            loop
            shouldFilter={false}
            label={tr('common.search')}
            value={active}
            onValueChange={setActive}
            style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
          >
            <View style={[styles.head, { borderBottomColor: t.hairline }]}>
              <LineIcon icon={WEB_ICONS.search} size={20} color={t.muted} />
              <Command.Input
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder={`${tr('common.search')}…`}
                style={{ ...FIELD, color: t.text }}
              />
              {!!query && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr('common.clear')}
                  onPress={() => setQuery('')}
                  style={styles.clear}
                >
                  <LineIcon icon={WEB_ICONS.close} size={16} color={t.muted} />
                </Pressable>
              )}
            </View>
            <Command.List style={{ overflowY: 'auto', padding: 6 }}>
              <Command.Empty>
                <View style={styles.empty}>
                  <Text style={[styles.label, { color: t.muted }]}>
                    {tr('errors.not_found')}
                  </Text>
                </View>
              </Command.Empty>
              {results.map(found => (
                <Command.Item
                  key={found.id}
                  value={found.id}
                  onSelect={() => onOpen(found)}
                  style={{ cursor: 'pointer' }}
                >
                  <Result found={found} active={found.id === active} />
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: '9vh' as never,
  },
  scrim: { backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  panel: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '72vh' as never,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  clear: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1 },
  label: { fontSize: 14, fontWeight: '500' },
  crumb: { marginTop: 3, fontSize: 12 },
  empty: { alignItems: 'center', paddingVertical: 36 },
});
