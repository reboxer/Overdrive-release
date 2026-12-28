// Car: the language picker (LanguagePickerDialog, dialog_language_picker.xml + item_language_row.xml), an M3
// bottom sheet in the shared dialog host. A pick saves the language and every screen is redrawn in it.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { languages, setLanguage, type Languages } from '@platform/appearance';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import Icon from '@components/icons/Icon';

function Sheet({ languages: all, chosen, inUse }: Languages) {
  const t = useTheme();
  const { close } = useDialogControl();
  const name = all.find(l => l.tag === inUse)?.name ?? inUse;
  const rows = [
    {
      tag: 'auto',
      name: tr('settings.language_auto_title'),
      subtitle: tr('settings.language_auto_subtitle', { name }),
    },
    ...all.map(l => ({ ...l, subtitle: null })),
  ];
  return (
    <View style={styles.root}>
      <View style={[styles.handle, { backgroundColor: t.outline }]} />
      <View style={styles.titleRow}>
        <View style={styles.grow}>
          <Text
            accessibilityRole="header"
            style={[m3.headlineSmall, styles.bold, { color: t.onSurface }]}
          >
            {tr('settings.language_picker_title')}
          </Text>
          <Text
            style={[m3.bodyMedium, styles.mt2, { color: t.onSurfaceVariant }]}
          >
            {tr('settings.language_picker_subtitle', { n: all.length })}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('settings.cd_close')}
          onPress={() => close(null)}
          android_ripple={{ color: 'rgba(255,255,255,0.12)', radius: 20 }}
          style={styles.close}
        >
          <Icon name="clear" size={24} color={t.onSurfaceVariant} />
        </Pressable>
      </View>
      <ScrollView style={styles.list} contentContainerStyle={styles.listPad}>
        {rows.map(row => (
          <Pressable
            key={row.tag}
            accessibilityRole="button"
            accessibilityState={{ selected: row.tag === chosen }}
            onPress={() => close(row.tag)}
            android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
            style={styles.row}
          >
            <View style={styles.grow}>
              <Text style={[m3.titleMedium, { color: t.onSurface }]}>
                {row.name}
              </Text>
              {!!row.subtitle && (
                <Text
                  style={[
                    m3.bodySmall,
                    styles.mt2,
                    { color: t.onSurfaceVariant },
                  ]}
                >
                  {row.subtitle}
                </Text>
              )}
            </View>
            {row.tag !== 'auto' && (
              <Text
                style={[
                  m3.labelSmall,
                  styles.tag,
                  { color: t.onSurfaceVariant },
                ]}
              >
                {row.tag}
              </Text>
            )}
            <View style={row.tag !== chosen && styles.hidden}>
              <Icon name="check" size={20} color={t.primary} />
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export async function pickLanguage() {
  const all = await languages();
  const tag = await showDialog({
    sheet: true,
    content: <Sheet {...all} />,
  });
  if (tag) setLanguage(tag);
}

const styles = StyleSheet.create({
  root: { paddingBottom: 12, flexShrink: 1 },
  handle: {
    width: 32,
    height: 4,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 24,
    paddingEnd: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },
  bold: { fontWeight: '700' },
  grow: { flex: 1 },
  mt2: { marginTop: 2 },
  close: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { flexShrink: 1 },
  listPad: { paddingHorizontal: 12, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  tag: { marginEnd: 12, fontFamily: 'monospace' },
  hidden: { opacity: 0 },
});
