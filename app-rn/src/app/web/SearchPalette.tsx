// Browser: one box to jump to any page, tab or setting (search.js, search.css); the arrow keys go through the results.
import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { tr } from '@i18n/useT';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import LineIcon from '@components/icons/LineIcon';
import { searcher, type Found } from './searchPages';
import { usePageColors } from '@theme/colors';
import { SearchIcon, XIcon } from '@components/icons/lucide';

const LIST = 'search-results';
const optionId = (at: number) => `${LIST}-${at}`;

function Result({ found, active }: { found: Found; active: boolean }) {
  const t = usePageColors();
  return (
    <View style={[styles.item, active && { backgroundColor: t.well }]}>
      <View
        style={[styles.icon, { backgroundColor: active ? t.primary : t.well }]}
      >
        {found.svg && (
          <LineIcon
            icon={found.svg}
            size={16}
            color={active ? t.onPrimary : t.onSurfaceVariant}
          />
        )}
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.label, { color: t.onSurface }]}>
          {found.label}
        </Text>
        {!!found.crumb && (
          <Text numberOfLines={1} style={[styles.crumb, { color: t.outline }]}>
            {found.crumb}
          </Text>
        )}
      </View>
    </View>
  );
}

function Palette({ onOpen }: { onOpen: (found: Found) => void }) {
  const t = usePageColors();
  const { close } = useDialogControl();
  const search = useMemo(searcher, []);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const field = useRef<TextInput>(null);
  const results = useMemo(() => search(query), [search, query]);
  const type = (text: string) => {
    setQuery(text);
    setActive(0);
  };
  const open = (found: Found) => {
    close(null);
    onOpen(found);
  };
  const go = (to: number) => {
    // Past the last one comes the first.
    const next = (to + results.length) % results.length;
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({
      block: 'nearest',
    });
  };
  const press = (e: KeyboardEvent) => {
    // Enter may also choose a word in an input method.
    if (e.isComposing || !results.length) return;
    if (e.key === 'ArrowDown') go(active + 1);
    else if (e.key === 'ArrowUp') go(active - 1);
    else if (e.key === 'Enter') open(results[active]);
    else return;
    e.preventDefault();
  };
  // For screen readers; React Native doesn't know these.
  const combobox: object = {
    role: 'combobox',
    'aria-expanded': true,
    'aria-controls': LIST,
    'aria-activedescendant': results.length ? optionId(active) : undefined,
  };
  const listbox: object = { id: LIST, role: 'listbox' };
  return (
    <>
      <View style={[styles.head, { borderBottomColor: t.hairline }]}>
        <LineIcon icon={SearchIcon} size={20} color={t.outline} />
        <TextInput
          ref={field}
          autoFocus
          aria-label={tr('common.search')}
          value={query}
          onChangeText={type}
          onKeyPress={e => press(e.nativeEvent as unknown as KeyboardEvent)}
          placeholder={`${tr('common.search')}…`}
          placeholderTextColor={t.outline}
          style={[styles.field, { color: t.onSurface }]}
          {...combobox}
        />
        {!!query && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('common.clear')}
            onPress={() => {
              type('');
              field.current?.focus();
            }}
            style={styles.clear}
          >
            <LineIcon icon={XIcon} size={16} color={t.outline} />
          </Pressable>
        )}
      </View>
      <ScrollView
        {...listbox}
        aria-label={tr('common.search')}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        contentContainerStyle={styles.results}
      >
        {!results.length && (
          <View style={styles.empty}>
            <Text style={[styles.label, { color: t.outline }]}>
              {tr('errors.not_found')}
            </Text>
          </View>
        )}
        {results.map((found, i) => (
          <Pressable
            key={found.id}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            // The field keeps the focus.
            tabIndex={-1}
            onPointerMove={() => setActive(i)}
            onPress={() => open(found)}
          >
            <Result found={found} active={i === active} />
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

let shown = false;

/** Does nothing while it is open already. */
export async function openSearch(onOpen: (found: Found) => void) {
  if (shown) return;
  shown = true;
  await showDialog({ top: 560, content: <Palette onOpen={onOpen} /> });
  shown = false;
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    outlineStyle: 'none' as 'solid',
  },
  list: { flexGrow: 0, flexShrink: 1 },
  results: { padding: 6 },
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
