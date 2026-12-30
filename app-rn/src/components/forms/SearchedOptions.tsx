// Shared: a drop-down's long list with a search field above it.
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { menuKeys } from '@components/buttons/menuKeys';
import { tr } from '@i18n/useT';
import { matches } from '@lib/search';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';

interface Option {
  value: string | number;
  label: string;
  group?: string;
}

export default function SearchedOptions<O extends Option>({
  options,
  ownScroll,
  startAt,
  onFirst,
  children,
}: {
  options: O[];
  /** The rows scroll by themselves. */
  ownScroll: boolean;
  /** How far down the whole list opens. */
  startAt: number;
  /** Enter takes the first match. */
  onFirst: (option: O) => void;
  children: (shown: O[]) => React.ReactNode;
}) {
  const t = usePageColors();
  const [query, setQuery] = useState('');
  const list = useRef<ScrollView>(null);
  const room = useRef(0);
  const asked = query.trim();
  const shown = asked
    ? options.filter(o =>
        matches(`${o.label} ${o.group ?? ''} ${o.value}`, asked),
      )
    : options;
  const label = tr('automation.picker_search_label');
  return (
    <View {...menuKeys} style={styles.fill}>
      <TextInput
        accessibilityLabel={label}
        placeholder={tr('automation.picker_search_placeholder')}
        placeholderTextColor={t.outline}
        autoCapitalize="none"
        autoCorrect={false}
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={() => {
          if (asked && shown[0]) onFirst(shown[0]);
        }}
        style={[
          styles.field,
          {
            minHeight: sizes.button.height,
            backgroundColor: t.well,
            borderColor: t.outlineVariant,
            color: t.onSurface,
            fontSize: sizes.select.font,
          },
        ]}
      />
      {!shown.length ? (
        <Text
          style={[
            styles.none,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
          ]}
        >
          {tr('automation.picker_no_matches')}
        </Text>
      ) : ownScroll ? (
        <View style={styles.fill}>{children(shown)}</View>
      ) : (
        <ScrollView
          ref={list}
          keyboardShouldPersistTaps="handled"
          onLayout={e => {
            room.current = e.nativeEvent.layout.height;
          }}
          onContentSizeChange={() =>
            list.current?.scrollTo({
              y: asked ? 0 : Math.max(0, startAt - room.current / 2),
              animated: false,
            })
          }
          style={styles.fill}
        >
          {children(shown)}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  field: {
    marginBottom: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  none: { padding: 14 },
});
