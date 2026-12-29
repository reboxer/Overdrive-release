// Car: Settings > Appearance > Bottom margin (BarMarginsCard), on Android 10 head units: the space apps leave above
// OverDrive's bar, for all of them and for single ones.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import { useRead } from '@hooks/useRead';
import { queries } from '@api/queries';
import { compareText } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { ALL_APPS, bydBar, type BarMargins } from '@platform/bydBarNative';
import { useTheme } from '@theme/colors';
import { showDialog } from '@components/dialog/dialog';
import Icon from '@components/icons/Icon';
import { paneStyles as ps } from '@components/layout/paneStyles';

const STEP = 2;
const MOST = 200;

function describe(offset: number) {
  if (!offset) return tr('settings.bar_margins_same');
  const way = offset > 0 ? 'more' : 'less';
  return tr(`settings.bar_margins_${way}_fmt`, { n: Math.abs(offset) });
}

const removeIcon = ({ size, color }: { size: number; color: string }) => (
  <Icon name="delete" size={size} color={color} />
);

function MarginRow({
  label,
  offset,
  onChange,
  onRemove,
}: {
  label: string;
  offset: number;
  onChange: (offset: number) => void;
  onRemove?: () => void;
}) {
  const t = useTheme();
  const step = (way: 'less' | 'more', by: number) => (
    <Button
      mode="outlined"
      compact
      accessibilityLabel={tr(`settings.bar_margins_${way}`)}
      onPress={() => onChange(Math.max(-MOST, Math.min(MOST, offset + by)))}
      style={styles.step}
      contentStyle={styles.stepContent}
    >
      {tr(`settings.bar_margins_${way}_glyph`)}
    </Button>
  );
  return (
    <View style={styles.row}>
      <Text
        numberOfLines={1}
        style={[ps.rowTitle, styles.app, { color: t.onSurface }]}
      >
        {label}
      </Text>
      <Text style={[ps.rowMeta, styles.value, { color: t.onSurfaceVariant }]}>
        {describe(offset)}
      </Text>
      {step('less', -STEP)}
      {step('more', STEP)}
      {onRemove ? (
        <IconButton
          icon={removeIcon}
          size={24}
          iconColor={t.onSurfaceVariant}
          accessibilityLabel={tr('settings.bar_margins_remove')}
          onPress={onRemove}
          style={styles.remove}
        />
      ) : (
        <View style={styles.remove} />
      )}
    </View>
  );
}

const MARGINS = ['barMargins'];
const NONE: BarMargins = { all: 0, apps: [] };

export default function BarMarginsCard() {
  const t = useTheme();
  const { data } = useRead(MARGINS, bydBar.margins);
  const margins = data ?? NONE;
  const [note, setNote] = useState('settings.bar_margins_note');
  const meta = [ps.rowMeta, { color: t.onSurfaceVariant }];

  const save = async (next: BarMargins, key: string, offset: number | null) => {
    queries.setQueryData(MARGINS, next);
    const ok = await bydBar.setMargin(key, offset).catch(() => false);
    setNote(ok ? 'settings.bar_margins_note' : 'settings.bar_margins_failed');
  };
  const { all, apps } = margins;

  const add = async () => {
    const left = (await bydBar.apps().catch(() => []))
      .filter(a => !apps.some(b => b.key === a.key))
      .sort((a, b) => compareText(a.label, b.label));
    if (!left.length) {
      setNote('settings.bar_margins_none_left');
      return;
    }
    const key = await showDialog({
      title: tr('settings.bar_margins_pick'),
      items: left.map(a => ({ id: a.key, label: a.label })),
      actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
    });
    const app = left.find(a => a.key === key);
    if (app)
      save({ all, apps: [...apps, { ...app, offset: all }] }, app.key, all);
  };

  return (
    <View
      style={[ps.card, styles.card, { backgroundColor: t.surfaceContainer }]}
    >
      <Text
        accessibilityRole="header"
        style={[ps.rowTitle, { color: t.onSurface }]}
      >
        {tr('settings.bar_margins_title')}
      </Text>
      <Text style={[meta, styles.desc]}>{tr('settings.bar_margins_desc')}</Text>
      <View style={styles.rows}>
        <MarginRow
          label={tr('settings.bar_margins_all')}
          offset={all}
          onChange={offset => save({ all: offset, apps }, ALL_APPS, offset)}
        />
        {apps.map(app => (
          <MarginRow
            key={app.key}
            label={app.label}
            offset={app.offset}
            onChange={offset =>
              save(
                {
                  all,
                  apps: apps.map(a => (a === app ? { ...a, offset } : a)),
                },
                app.key,
                offset,
              )
            }
            onRemove={() =>
              save({ all, apps: apps.filter(a => a !== app) }, app.key, null)
            }
          />
        ))}
      </View>
      <Button mode="text" onPress={add} style={styles.add}>
        {tr('settings.bar_margins_add')}
      </Button>
      <Text accessibilityLiveRegion="polite" style={meta}>
        {tr(note)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingBottom: 8 },
  desc: { marginTop: 1 },
  rows: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  app: { flex: 1 },
  value: { minWidth: 120, marginEnd: 12, textAlign: 'right' },
  step: { width: 48, minWidth: 48, marginEnd: 8 },
  stepContent: { height: 48 },
  remove: { width: 48, height: 48, margin: 0 },
  add: { alignSelf: 'flex-start' },
});
