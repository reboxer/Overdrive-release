// Shared: the driver's Google account of a position: one on the head unit, or another typed in.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  getGoogleAccounts,
  setPositionAccount,
  type SeatPosition,
} from '@api/endpoints/positions';
import { tr } from '@i18n/useT';
import OutlinedField from '@components/forms/OutlinedField';
import SelectField from '@components/forms/SelectField';
import { ask, tried } from './seatActions';

const OTHER = '*';

function Accounts({
  start,
  accounts,
  onPick,
}: {
  start: string;
  accounts: string[];
  onPick: (account: string) => void;
}) {
  const typed = start !== '' && !accounts.includes(start);
  const [picked, setPicked] = useState(typed ? OTHER : start);
  const [other, setOther] = useState(typed ? start : '');
  return (
    <View style={styles.fields}>
      <SelectField
        stretch
        label={tr('seatpos.google_account')}
        value={picked}
        options={[
          { value: '', label: tr('seatpos.google_keep') },
          ...accounts.map(a => ({ value: a, label: a })),
          { value: OTHER, label: tr('seatpos.google_other') },
        ]}
        onChange={v => {
          setPicked(v);
          onPick(v === OTHER ? other : v);
        }}
      />
      {picked === OTHER && (
        <OutlinedField
          label={tr('seatpos.google_other')}
          keyboardType="email-address"
          value={other}
          onChangeText={v => {
            setOther(v);
            onPick(v);
          }}
        />
      )}
    </View>
  );
}

/** True when it changed. */
export async function askAccount(p: SeatPosition): Promise<boolean> {
  const start = p.googleAccount ?? '';
  const accounts = await getGoogleAccounts().catch(() => []);
  let account = start;
  let changed = false;
  await ask({
    title: tr('seatpos.google_title'),
    message: tr('seatpos.google_body'),
    content: (
      <Accounts start={start} accounts={accounts} onPick={a => (account = a)} />
    ),
    label: tr('seatpos.save'),
    run: async () => {
      if (account.trim() === start) return true;
      changed = await tried(
        setPositionAccount(p.id, account.trim()),
        'seatpos.google_failed',
      );
      return changed;
    },
  });
  return changed;
}

const styles = StyleSheet.create({ fields: { gap: 14, marginTop: 14 } });
