// Shared: deleting charges, clearing the history and correcting a cost, each asked in a dialog first.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  clearChargingHistory,
  deleteChargingSession,
  getChargingOverview,
  saveChargingCost,
  type ChargingSession,
} from '@api/endpoints/charging';
import { useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';

/** Asks, then runs; true when it was done. */
export async function askDanger(
  title: string,
  message: string,
  confirm: string,
  run: () => Promise<boolean>,
): Promise<boolean> {
  let done = false;
  await showDialog({
    title,
    message,
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'ok',
        label: confirm,
        primary: true,
        danger: true,
        onPress: async () => {
          done = await run();
        },
      },
    ],
  });
  return done;
}

async function told(
  call: Promise<boolean>,
  good: string,
  bad: string,
): Promise<boolean> {
  const ok = await call;
  showToast(tr(ok ? good : bad), ok ? 'success' : 'error');
  return ok;
}

export const askDeleteSession = (id: ChargingSession['id']) =>
  askDanger(
    tr('charge.delete_session_title'),
    tr('charge.delete_confirm'),
    tr('common.delete'),
    () =>
      told(deleteChargingSession(id), 'charge.deleted', 'charge.delete_failed'),
  );

/** The new interface says more of what goes and what stays. */
const question = (id: string) =>
  [
    tr(`charge.simple.${id}_title`),
    tr(`charge.simple.${id}_body`),
    tr(`charge.simple.${id}_yes`),
  ] as const;

export function askClearHistory() {
  const clear = tr('charge.settings_clear');
  const [title, body, yes] = useUiMode.getState().newInterface
    ? question('clear')
    : [clear, tr('charge.settings_clear_confirm'), clear];
  return askDanger(title, body, yes, () =>
    told(clearChargingHistory(), 'charge.cleared', 'charge.clear_failed'),
  );
}

/** Before recording is turned off, which ends the record of a charge under way: the car says whether there is one. */
export async function mayStop(): Promise<boolean> {
  const now = await getChargingOverview({ days: 7 }).catch(() => null);
  if (!now?.summary?.live) {
    showToast(tr('charge.save_failed'), 'error');
    return false;
  }
  return (
    !now.summary.live.charging ||
    askDanger(...question('stop'), async () => true)
  );
}

function CostField({
  start,
  onText,
}: {
  start: string;
  onText: (text: string) => void;
}) {
  const [text, setText] = useState(start);
  return (
    <View style={styles.field}>
      <OutlinedField
        label={tr('charge.edit_cost')}
        keyboardType="numeric"
        value={text}
        onChangeText={v => {
          setText(v);
          onText(v);
        }}
      />
    </View>
  );
}

/** Calls onSaved with the new cost, null when it was reset. */
export async function askCost(
  s: ChargingSession,
  onSaved: (cost: number | null) => void,
): Promise<void> {
  if (s.inProgress || !s.endTime)
    return showToast(tr('charge.cannot_edit_in_progress_cost'), 'error');
  const old = (s.cost ?? -1) >= 0 ? s.cost! : null;
  const start = old === null ? '' : old.toFixed(2);
  let text = start;
  await showDialog({
    title: tr('charge.detail_cost'),
    message: tr('charge.edit_cost_prompt'),
    content: <CostField start={start} onText={v => (text = v)} />,
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'save',
        label: tr('common.save'),
        primary: true,
        onPress: async () => {
          const typed = text.trim().replace(',', '.');
          if (typed === start) return;
          const cost = typed === '' ? null : Number(typed);
          if (cost !== null && !(cost >= 0 && isFinite(cost))) {
            showToast(tr('charge.invalid_cost'), 'error');
            return false;
          }
          const ok = await told(
            saveChargingCost(s.id, cost),
            'charge.cost_updated',
            'charge.cost_update_failed',
          );
          if (ok) onSaved(cost);
          return ok;
        },
      },
    ],
  });
}

const styles = StyleSheet.create({ field: { marginTop: 12 } });
