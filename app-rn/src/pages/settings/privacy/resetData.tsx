// Car: the Privacy & data pane's "Reset data" (MainActivity's dialog, dialog_reset_data.xml): pick categories,
// confirm, then /api/performance/reset and a summary that names any category that failed.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { performanceApi, type ResetCategory } from '@api/endpoints/performance';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import Icon from '@components/icons/Icon';

/** In the layout's order: (category, its checkbox text, its description, the confirmation's label). */
const CATEGORIES: [ResetCategory, string, string, string][] = [
  [
    'trips',
    'settings.reset_cat_trips',
    'settings.reset_cat_trips_desc',
    'settings.reset_label_trips',
  ],
  [
    'socHistory',
    'settings.reset_cat_soc_history',
    'settings.reset_cat_soc_history_desc',
    'settings.reset_label_soc_history',
  ],
  [
    'soh',
    'settings.reset_cat_soh',
    'settings.reset_cat_soh_desc',
    'settings.reset_label_soh',
  ],
  [
    'abrpToken',
    'settings.reset_cat_abrp_token',
    'settings.reset_cat_abrp_token_desc',
    'settings.reset_label_abrp_token',
  ],
  [
    'bydCloud',
    'settings.reset_cat_byd_cloud',
    'settings.reset_cat_byd_cloud_desc',
    'settings.reset_label_byd_cloud',
  ],
  [
    'mediaRecordings',
    'settings.reset_cat_recordings',
    'settings.reset_cat_recordings_desc',
    'settings.reset_label_recordings',
  ],
  [
    'mediaSurveillance',
    'settings.reset_cat_sentry_events',
    'settings.reset_cat_sentry_events_desc',
    'settings.reset_label_sentry_events',
  ],
  [
    'mediaProximity',
    'settings.reset_cat_proximity',
    'settings.reset_cat_proximity_desc',
    'settings.reset_label_proximity',
  ],
  [
    'mediaTrips',
    'settings.reset_cat_trip_files',
    'settings.reset_cat_trip_files_desc',
    'settings.reset_label_trip_files',
  ],
];

const label = (cat: ResetCategory) =>
  tr(CATEGORIES.find(c => c[0] === cat)?.[3] ?? cat);

/** The ticked categories, which the dialog's button reads. */
class Picked {
  set = new Set<ResetCategory>();
}

function CategoryList({ picked }: { picked: Picked }) {
  const t = useTheme();
  const [, redraw] = useState(0);
  const setAll = (on: boolean) => {
    picked.set = new Set(on ? CATEGORIES.map(c => c[0]) : []);
    redraw(n => n + 1);
  };
  const toggle = (cat: ResetCategory) => {
    if (picked.set.has(cat)) picked.set.delete(cat);
    else picked.set.add(cat);
    redraw(n => n + 1);
  };
  return (
    <View style={[styles.page, { backgroundColor: t.surfaceContainerHigh }]}>
      <View style={styles.header}>
        <Icon name="delete" size={40} color={t.error} />
        <View style={styles.headerText}>
          <Text
            accessibilityRole="header"
            style={[m3.headlineSmall, { color: t.onSurface }]}
          >
            {tr('settings.reset_title')}
          </Text>
          <Text
            style={[m3.bodySmall, styles.mt2, { color: t.onSurfaceVariant }]}
          >
            {tr('settings.reset_subtitle')}
          </Text>
        </View>
      </View>
      <View style={[styles.warning, { backgroundColor: t.errorContainer }]}>
        <Text style={[m3.bodyMedium, { color: t.onErrorContainer }]}>
          {tr('settings.reset_warning')}
        </Text>
      </View>
      {CATEGORIES.map(([cat, title, desc], i) => {
        const on = picked.set.has(cat);
        return (
          <View key={cat}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(cat)}
              style={styles.check}
            >
              <View style={styles.boxSpot}>
                <View
                  style={[
                    styles.box,
                    on
                      ? { backgroundColor: t.primary, borderColor: t.primary }
                      : { borderColor: t.onSurfaceVariant },
                  ]}
                >
                  {on && <Icon name="check" size={16} color={t.onPrimary} />}
                </View>
              </View>
              <Text style={[m3.bodyLarge, { color: t.onSurface }]}>
                {tr(title)}
              </Text>
            </Pressable>
            <Text
              style={[
                m3.bodySmall,
                styles.desc,
                i === CATEGORIES.length - 1 && styles.lastDesc,
                { color: t.onSurfaceVariant },
              ]}
            >
              {tr(desc)}
            </Text>
          </View>
        );
      })}
      <View style={styles.quick}>
        {(
          [
            ['common.action_select_all', true],
            ['settings.action_clear_plain', false],
          ] as const
        ).map(([text, on], i) => (
          <Button
            key={text}
            mode="outlined"
            onPress={() => setAll(on)}
            textColor={t.primary}
            style={[styles.quickButton, i > 0 && styles.ms12]}
            labelStyle={m3.labelLarge}
            theme={{ colors: { outline: t.outline } }}
          >
            {tr(text)}
          </Button>
        ))}
      </View>
    </View>
  );
}

async function performReset(categories: ResetCategory[]) {
  let reply;
  try {
    reply = await performanceApi.reset(categories);
  } catch {
    showToast(
      tr('settings.toast_reset_failed_with_error', {
        value: tr('common.error_unknown'),
      }),
      'error',
    );
    return;
  }
  const { ok, status, data } = reply;
  if (!ok || !data?.success) {
    const reason = data?.error?.trim() || `HTTP ${status}`;
    showToast(
      tr('settings.toast_reset_failed_with_error', { value: reason }),
      'error',
    );
    return;
  }
  let anyFailed = false;
  const lines = categories.map(cat => {
    const r = data.results?.[cat];
    if (r?.success) {
      const detail =
        r.rowsDeleted != null
          ? ' ' + tr('settings.reset_result_rows', { count: r.rowsDeleted })
          : r.filesDeleted != null
          ? ' ' + tr('settings.reset_result_files', { count: r.filesDeleted })
          : '';
      return `• ${label(cat)}${detail}`;
    }
    anyFailed = true;
    const err = r?.error?.trim() || tr('settings.reset_category_failed');
    return `• ${label(cat)} — ${err}`;
  });
  // A failed category must not read as a completed reset.
  await showDialog({
    icon: anyFailed ? 'warning' : 'check_circle',
    title: tr(
      anyFailed
        ? 'settings.dialog_reset_partial_title'
        : 'settings.dialog_reset_complete_title',
    ),
    message: lines.join('\n'),
    wide: true,
    actions: [{ id: 'ok', label: tr('common.dialog_ok'), primary: true }],
  });
}

/** The whole flow: categories, the confirmation, then the reset and its summary. */
export async function resetData() {
  const picked = new Picked();
  const go = await showDialog({
    content: <CategoryList picked={picked} />,
    wide: true,
    bleed: true,
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      {
        id: 'reset',
        label: tr('settings.dialog_reset_selected'),
        primary: true,
        errorLabel: true,
        onPress: () => {
          if (picked.set.size > 0) return;
          showToast(tr('settings.toast_select_at_least_one_category'), 'error');
          return false;
        },
      },
    ],
  });
  if (go !== 'reset') return;
  // In the layout's order, as the classic one sends them.
  const categories = CATEGORIES.map(c => c[0]).filter(c => picked.set.has(c));
  const confirmed = await showDialog({
    icon: 'warning',
    title: tr('settings.dialog_reset_following_title'),
    message: tr('settings.dialog_reset_following_message', {
      list: categories.map(c => '• ' + label(c)).join('\n'),
    }),
    wide: true,
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'reset', label: tr('common.dialog_reset'), primary: true },
    ],
  });
  if (confirmed === 'reset') await performReset(categories);
}

const styles = StyleSheet.create({
  page: { padding: 24 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  headerText: { flex: 1, marginStart: 14 },
  mt2: { marginTop: 2 },
  warning: { borderRadius: 8, padding: 14, marginBottom: 12 },
  check: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  // MaterialCheckBox: an 18dp box with 2dp corners, drawn here (Paper's needs an icon font).
  boxSpot: { width: 36, alignItems: 'flex-start', justifyContent: 'center' },
  box: {
    width: 18,
    height: 18,
    borderRadius: 2,
    borderWidth: 2,
    marginStart: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desc: { marginStart: 36, marginBottom: 8 },
  lastDesc: { marginBottom: 16 },
  quick: { flexDirection: 'row' },
  quickButton: { flex: 1, borderRadius: 20 },
  ms12: { marginStart: 12 },
});
