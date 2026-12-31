// Browser: the sidebar's language button and its list (lang-picker.js).
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import i18n from '@i18n';
import { LANGUAGES } from '@i18n/locale.web';
import { tr } from '@i18n/useT';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import LineIcon from '@components/icons/LineIcon';
import TextInputField from '@components/forms/TextInputField';
import { pickLanguage } from './appearance';
import { usePageColors } from '@theme/colors';
import { CheckIcon, GlobeIcon } from '@components/icons/lucide';

const AUTO = 'auto';
/** Where the first two letters say little. */
const SHORT: Record<string, string> = {
  'zh-CN': '中',
  'zh-TW': '繁',
  nb: 'NO',
  ja: '日',
  ko: '한',
  th: 'ไทย',
  hi: 'हि',
  ru: 'РУ',
  ar: 'ع',
  he: 'עב',
};

function Row({ tag, name, code }: { tag: string; name: string; code: string }) {
  const t = usePageColors();
  const { close } = useDialogControl();
  const auto = tag === AUTO;
  const current = tag === i18n.language;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: current }}
      onPress={() => close(tag)}
      style={state => [
        styles.row,
        (state as { hovered?: boolean }).hovered && {
          backgroundColor: t.well,
        },
        current && { backgroundColor: t.primarySoft },
        auto && [styles.auto, { borderBottomColor: t.hairline }],
      ]}
    >
      <Text style={[styles.name, { color: auto ? t.primary : t.onSurface }]}>
        {name}
      </Text>
      <Text style={[styles.code, { color: t.outline }]}>{code}</Text>
      {current && (
        <LineIcon
          icon={CheckIcon}
          size={18}
          strokeWidth={3}
          color={t.primary}
        />
      )}
    </Pressable>
  );
}

function List() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = [
    { tag: AUTO, name: tr('common.follow_system'), code: tr('common.auto') },
    ...Object.entries(LANGUAGES).map(([tag, name]) => ({
      tag,
      name,
      code: tag,
    })),
  ].filter(r => `${r.name} ${r.tag}`.toLowerCase().includes(q));
  return (
    <View>
      <TextInputField
        stretch
        autoFocus={!('ontouchstart' in window)}
        value={query}
        onChangeText={setQuery}
        placeholder={tr('common.search')}
        label={tr('common.search')}
      />
      <View style={styles.rows}>
        {rows.map(r => (
          <Row key={r.tag} {...r} />
        ))}
      </View>
    </View>
  );
}

async function choose() {
  const tag = await showDialog({
    title: tr('common.select_language'),
    content: <List />,
    actions: [{ id: 'close', label: tr('common.close') }],
  });
  if (tag === AUTO) pickLanguage(null);
  else if (tag && tag in LANGUAGES) pickLanguage(tag);
}

export default function LanguageMenu() {
  const t = usePageColors();
  const lang = i18n.language;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('common.select_language')}
      onPress={choose}
      style={[
        styles.chip,
        { backgroundColor: t.well, borderColor: t.hairline },
      ]}
    >
      <LineIcon icon={GlobeIcon} size={16} color={t.onSurfaceVariant} />
      <Text style={[styles.chipText, { color: t.onSurfaceVariant }]}>
        {SHORT[lang] ?? lang.slice(0, 2).toUpperCase()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 39,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  rows: { marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginVertical: 2,
    borderRadius: 14,
  },
  auto: { borderBottomWidth: 1 },
  name: { flex: 1, fontSize: 15, fontWeight: '500' },
  code: { fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
});
