// Shared: the Reset tab: deletes the chosen kinds of data, then says what happened to each.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { performanceApi, type ResetCategory } from '@api/endpoints/performance';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { alert } from '@components/dialog/dialog';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { askedToSignIn } from '@auth/signInGate';
import { SwitchRow } from '@components/rows/controlRows';
import { ICON } from './icons';
import { ChartCard } from './parts';
import { labelled, say } from './perfText';
import { readHealth } from './reportStore';

/** The daemon's name, its text, and the longer label some rows have. */
const CATEGORIES: [ResetCategory, string, string?][] = [
  ['trips', 'cat_trips'],
  ['socHistory', 'cat_soc_history', 'cat_soc_history_label'],
  ['soh', 'cat_soh', 'cat_soh_label'],
  ['abrpToken', 'cat_abrp_token'],
  ['bydCloud', 'cat_byd_cloud'],
  ['mediaRecordings', 'cat_recordings', 'cat_recordings_label'],
  ['mediaSurveillance', 'cat_sentry_events'],
  ['mediaProximity', 'cat_proximity'],
  ['mediaTrips', 'cat_trip_telemetry'],
];

const tell = (message: string) =>
  alert({ message, closeLabel: tr('common.close') });

export default function ResetTab() {
  const t = useWebTokens();
  const [chosen, setChosen] = useState<ResetCategory[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    const picked = CATEGORIES.filter(([id]) => chosen.includes(id));
    if (!picked.length) return tell(say('select_one_category'));
    const yes = await confirmDialog({
      title: say('reset_data_title'),
      body: say('confirm_reset_categories', {
        list: picked.map(([, key]) => `• ${say(key)}`).join('\n'),
      }),
      confirmLabel: say('btn_reset'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    try {
      const { data } = await performanceApi.reset(picked.map(([id]) => id));
      if (!data?.success) throw new Error(data?.error || tr('errors.generic'));
      const results = picked.map(([id, key]) => {
        const r = data.results?.[id] ?? {};
        const label = say(key);
        const count =
          r.rowsDeleted !== undefined
            ? ` ${say('rows_paren', { n: r.rowsDeleted })}`
            : r.filesDeleted !== undefined
            ? ` ${say('files_paren', { n: r.filesDeleted })}`
            : '';
        return {
          ok: !!r.success,
          line: r.success
            ? `✓ ${label}${count}`
            : `✗ ${labelled(label, r.error || say('failed'))}`,
        };
      });
      const done = results.every(r => r.ok);
      showToast(
        say(done ? 'reset_complete' : 'reset_partial'),
        done ? 'success' : 'warn',
      );
      setChosen([]);
      readHealth();
      tell(results.map(r => r.line).join('\n'));
    } catch (e) {
      if (!askedToSignIn(e))
        tell(say('reset_failed', { error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ChartCard
      icon={ICON.trash}
      iconColor={t.bad}
      title={say('reset_data_title')}
    >
      {CATEGORIES.map(([id, key, label], i) => (
        <SwitchRow
          key={id}
          last={i === CATEGORIES.length - 1}
          name={say(label ?? key)}
          desc={[say(`${key}_desc`)]}
          value={chosen.includes(id)}
          disabled={busy}
          onChange={on =>
            setChosen(c => (on ? [...c, id] : c.filter(x => x !== id)))
          }
        />
      ))}
      <View style={styles.buttons}>
        <WButton
          secondary
          label={say('btn_select_all')}
          disabled={busy}
          onPress={() => setChosen(CATEGORIES.map(([id]) => id))}
        />
        <WButton
          secondary
          label={say('btn_clear')}
          disabled={busy}
          onPress={() => setChosen([])}
        />
        <WButton
          danger
          label={say('btn_reset_selected')}
          disabled={busy}
          onPress={run}
        />
      </View>
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 12,
  },
});
